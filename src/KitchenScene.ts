import {KitchenState, ingredients} from './state.js';
import {POT, pantrySpots, pointInPot, pantryAt, PointerGesture} from './geometry.js';
import {Simmer} from './Simmer.js';
import {assetUrl} from './assets.js';
import {WorldCamera} from './WorldCamera.js';
import {Restaurant, WORLD_BOUNDS} from './Restaurant.js';
import {COOKING_TRANSFORM,COOKING_POSITION,worldToCooking} from './RestaurantLayout.js';
import type {WorldPoint} from './worldTypes.js';

type Point = WorldPoint;
type KitchenEvent = {kind:string;id?:string};
type Drop = {id:string;start:number;from:Point;to:Point;revision:number};
type Morsel = {id:string;angle:number;r:number;phase:number};
type Splash = {start:number;x:number;y:number};

/** Fixed world coordinates; draw order is background -> food -> pot -> soup -> effects. */
export class KitchenScene {
  state:KitchenState;
  changed:(event:KitchenEvent)=>void;
  canvas:HTMLCanvasElement;
  ctx:CanvasRenderingContext2D;
  images = new Map<string,HTMLImageElement>();
  simmer = new Simmer();
  gesture = new PointerGesture();
  camera = new WorldCamera(WORLD_BOUNDS);
  restaurant = new Restaurant();
  pointers = new Map<number,Point>();
  pinch:{distance:number;mid:Point}|null=null;
  particles:Morsel[] = [];
  drops:Drop[] = [];
  splashes:Splash[] = [];
  held:{id:string;point:Point}|null = null;
  dropTarget = false;
  hoverId:string|null = null;
  ready = false;
  showGeometry=false;
  get zoom(){return this.camera.zoom}
  get offsetX(){return this.camera.offsetX}
  get offsetY(){return this.camera.offsetY}
  width = 0; height = 0; dpr = 1;
  time = 0; last = 0; stirUntil = 0;
  reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(state:KitchenState, changed:(event:KitchenEvent)=>void) {
    this.state = state;
    this.changed = changed;
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role','img');
    this.canvas.setAttribute('aria-label','One continuous restaurant. Drag empty floor to pan; scroll or pinch to zoom. Pick ingredients from the kitchen counter and drop them in the pot. Equivalent camera and cooking buttons follow.');
    this.canvas.tabIndex=0;
    this.ctx = this.canvas.getContext('2d')!;
    document.getElementById('game')!.append(this.canvas);
    this.bindInput();
    new ResizeObserver(()=>this.fit()).observe(this.canvas.parentElement!);
    this.load();
  }

  async load() {
    try {
      await Promise.all(['pot',...ingredients.map(i=>i.id)].map(key=>new Promise<void>((resolve,reject)=>{
        const img = new Image();
        img.onload = ()=>{this.images.set(key,img);resolve()};
        img.onerror = ()=>reject(new Error(`Could not load ${key}. Refresh to try again.`));
        img.src = assetUrl(key);
      })));
      this.ready = true;
      this.fit();
      this.changed({kind:'ready'});
      requestAnimationFrame(t=>this.frame(t));
    } catch (error) {
      document.getElementById('status')!.textContent = (error as Error).message;
    }
  }

  fit() {
    const host = this.canvas.parentElement!;
    this.width = host.clientWidth;
    this.height = host.clientHeight;
    this.dpr = Math.min(devicePixelRatio,2);
    this.canvas.width = Math.round(this.width*this.dpr);
    this.canvas.height = Math.round(this.height*this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.camera.resize(this.width,this.height);
  }

  worldPoint(x:number,y:number):Point {
    const rect = this.canvas.getBoundingClientRect();
    return this.camera.screenToWorld({x:x-rect.left,y:y-rect.top});
  }

  isPot(x:number,y:number) {return pointInPot(this.worldPoint(x,y))}

  bindInput() {
    const screen=(ev:PointerEvent):Point=>{
      const r=this.canvas.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top};
    };
    const pinchInfo=()=>{
      const [a,b]=[...this.pointers.values()];
      return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
    };
    this.canvas.addEventListener('pointerdown',ev=>{
      if (!this.ready || (ev.pointerType==='mouse' && ev.button!==0)) return;
      if(this.pointers.size){
        // A second finger can turn a floor pan into a pinch, but cannot steal food.
        if(this.pointers.size===1 && this.gesture.active?.id==='pan' && ev.pointerType==='touch'){
          this.pointers.set(ev.pointerId,screen(ev));this.gesture.cancel();this.pinch=pinchInfo();
          this.canvas.setPointerCapture(ev.pointerId);
        }
        return;
      }
      this.camera.stop();this.pointers.set(ev.pointerId,screen(ev));
      const p = this.worldPoint(ev.clientX,ev.clientY);
      const spot = pantryAt(p,this.zoom);
      const id = spot?.id || (pointInPot(p)?'pot':'pan');
      if (!this.gesture.begin(ev.pointerId,id,ev.clientX,ev.clientY)) return;
      this.canvas.setPointerCapture(ev.pointerId);
      if (spot) {
        this.state.select(spot.id);
        this.changed({kind:'selected',id:spot.id});
        this.held = {id:spot.id,point:p};
      }
    });
    this.canvas.addEventListener('pointermove',ev=>{
      const previous=this.pointers.get(ev.pointerId),current=screen(ev);
      if(previous)this.pointers.set(ev.pointerId,current);
      if(this.pinch && previous && this.pointers.size===2){
        const next=pinchInfo();this.camera.zoomAt(next.distance/this.pinch.distance,this.pinch.mid,true);
        this.camera.pan(next.mid.x-this.pinch.mid.x,next.mid.y-this.pinch.mid.y);this.pinch=next;
        return;
      }
      const p = this.worldPoint(ev.clientX,ev.clientY);
      this.hoverId = pantryAt(p,this.zoom)?.id || null;
      this.canvas.style.cursor = this.gesture.active?'grabbing':pointInPot(p)?'pointer':'grab';
      const a = this.gesture.move(ev.pointerId,ev.clientX,ev.clientY);
      if(a?.id==='pan' && a.dragged && previous){this.camera.pan(current.x-previous.x,current.y-previous.y);return}
      if (a && a.id!=='pot' && a.id!=='pan' && a.dragged) {
        this.held = {id:a.id,point:p};
        this.dropTarget = pointInPot(p);
      }
    });
    this.canvas.addEventListener('pointerup',ev=>{
      if(!this.pointers.has(ev.pointerId))return;
      this.pointers.delete(ev.pointerId);
      if(this.pinch){this.cancelDrag();return}
      const a = this.gesture.finish(ev.pointerId);
      if (!a) return;
      const p = this.worldPoint(ev.clientX,ev.clientY);
      this.held = null;
      this.dropTarget = false;
      if (a.id==='pot') {
        if (!a.dragged && pointInPot(p)) this.addIngredient();
      } else if (a.id!=='pan' && a.dragged) {
        if (pointInPot(p)) {this.state.select(a.id);this.addIngredient({x:p.x,y:p.y-45/this.zoom})}
        else this.changed({kind:'returned',id:a.id});
      }
      if (this.canvas.hasPointerCapture(ev.pointerId)) this.canvas.releasePointerCapture(ev.pointerId);
    });
    this.canvas.addEventListener('pointercancel',()=>this.cancelDrag());
    this.canvas.addEventListener('lostpointercapture',ev=>{if(this.pointers.has(ev.pointerId))this.cancelDrag()});
    this.canvas.addEventListener('pointerleave',()=>{this.hoverId=null});
    this.canvas.addEventListener('wheel',ev=>{
      ev.preventDefault();if(this.gesture.active || this.pinch)return;
      const r=this.canvas.getBoundingClientRect();
      const delta=ev.deltaY*(ev.deltaMode===1?16:ev.deltaMode===2?this.height:1);
      this.camera.zoomAt(Math.exp(-Math.max(-100,Math.min(100,delta))*.002),{x:ev.clientX-r.left,y:ev.clientY-r.top});
    },{passive:false});
    this.canvas.addEventListener('keydown',ev=>{
      if(this.gesture.active || this.pinch)return;
      const actions:Record<string,()=>void>={ArrowLeft:()=>this.camera.pan(60,0),ArrowRight:()=>this.camera.pan(-60,0),ArrowUp:()=>this.camera.pan(0,60),ArrowDown:()=>this.camera.pan(0,-60),'+':()=>this.zoomBy(1.2),'=':()=>this.zoomBy(1.2),'-':()=>this.zoomBy(1/1.2),'0':()=>this.camera.overview()};
      if(actions[ev.key]){ev.preventDefault();actions[ev.key]()}
    });
  }

  cancelDrag() {
    const ids=[...this.pointers.keys()];this.pointers.clear();this.pinch=null;
    this.gesture.cancel();this.held=null;this.dropTarget=false;
    for(const id of ids)if(this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id);
  }
  zoomBy(factor:number){this.camera.zoomAt(factor,{x:this.width/2,y:this.height/2})}
  ensureKitchen(){
    const p=this.camera.worldToScreen(COOKING_POSITION);
    if(this.zoom<.4 || p.x<80 || p.x>this.width-80 || p.y<110 || p.y>this.height-110)this.camera.kitchen();
  }

  addIngredient(from?:Point) {
    if (!this.ready) return false;
    if (!this.state.add()) {this.changed({kind:this.state.selected?'full':'empty'});return false}
    const id = this.state.selected!;
    const spot = pantrySpots.find(s=>s.id===id)!;
    const n = this.state.items.length;
    this.drops.push({id,start:this.time,from:worldToCooking(from || {x:spot.x,y:spot.y-25}),
      to:{x:POT.x+Math.sin(n*2.4)*30,y:POT.y+Math.cos(n*2.4)*6},revision:this.state.revision});
    this.changed({kind:'added',id});
    return true;
  }

  stir() {this.stirUntil=this.time+3200;this.changed({kind:'stirred'})}

  reset() {
    this.cancelDrag(); this.particles=[]; this.drops=[]; this.splashes=[];
    this.stirUntil=0; this.simmer.reset();
  }

  ellipse(x:number,y:number,rx:number,ry:number,color:string,stroke=false) {
    const c = this.ctx;
    c.beginPath(); c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,Math.PI*2);
    if (stroke) {c.strokeStyle=color;c.stroke()} else {c.fillStyle=color;c.fill()}
  }

  drawPantry() {
    const c = this.ctx;
    for (const spot of pantrySpots) {
      const selected = this.state.selected===spot.id || this.hoverId===spot.id;
      this.ellipse(spot.x,spot.y+10,20,7,'#14251b55');
      if (selected) {
        c.lineWidth=1.5;
        this.ellipse(spot.x,spot.y+9,24,9,'#dfc78b99',true);
      }
      c.globalAlpha=this.held?.id===spot.id ? .28 : 1;
      c.drawImage(this.images.get(spot.id)!,spot.x-24,spot.y-34,48,48);
      c.globalAlpha=1;
    }
  }

  drawLighting(time:number) {
    const c = this.ctx;
    // Soft, low-contrast pools remain behind the food and pot.
    const light = c.createRadialGradient(570,230,10,570,230,240);
    light.addColorStop(0,`rgba(255,218,153,${this.reducedMotion ? .045 : .045+Math.sin(time*.0006)*.008})`);
    light.addColorStop(1,'rgba(255,218,153,0)');
    c.fillStyle=light;c.fillRect(220,0,630,570);
    if (this.state.heat) {
      const glow = c.createRadialGradient(632,440,5,632,440,100);
      glow.addColorStop(0,`rgba(233,141,61,${.08+this.simmer.intensity*.16})`);
      glow.addColorStop(1,'rgba(233,141,61,0)');
      c.fillStyle=glow;c.fillRect(520,370,230,140);
    }
  }

  drawSoup(time:number,dt:number) {
    const c = this.ctx, intensity=this.simmer.intensity;
    const stirring = Math.max(0,(this.stirUntil-time)/3200);
    this.ellipse(POT.x,POT.y,POT.rx,POT.ry,this.simmer.cssColor);
    c.save();c.beginPath();c.ellipse(POT.x,POT.y,POT.rx-1,POT.ry-1,0,0,Math.PI*2);c.clip();
    this.ellipse(616,333,57,16,'#e9c98e20');
    for (let i=0;i<4;i++) {
      c.globalAlpha=.1+intensity*.17;c.lineWidth=1;
      const phase=this.reducedMotion?i:(time*.0008+i*1.6);
      this.ellipse(POT.x+Math.sin(phase)*7,POT.y,50+i*9,12+i*3,'#efcd8f',true);
    }
    c.globalAlpha=1;
    for (const p of this.particles) {
      if (!this.reducedMotion) p.angle+=dt*(.0001+intensity*.00035+stirring*.003);
      const x=POT.x+Math.cos(p.angle)*p.r, y=POT.y+Math.sin(p.angle)*p.r*.28;
      const item=ingredients.find(i=>i.id===p.id)!;
      c.save();c.translate(x,y);c.rotate(p.angle*.3);
      c.fillStyle='#'+item.color.toString(16);c.globalAlpha=.9;
      if (p.id==='carrot') {c.fillRect(-4,-2.5,9,5);this.ellipse(-1,-1,2,1,'#efb16a')}
      else if (p.id==='herbs') {this.ellipse(0,0,6,2.5,'#859e5b');this.ellipse(5,-3,3,2,'#6f8e50')}
      else {this.ellipse(0,0,6,3,c.fillStyle as string);this.ellipse(-2,-1,2,1,'#e5c59466')}
      c.restore();
    }
    if (!this.reducedMotion) for (let i=0;i<30;i++) {
      if (i>=Math.ceil(intensity*30) || intensity<.002) break;
      const t=(time*(.0003+intensity*.0007)+i*.173)%1;
      const x=POT.x+Math.sin(i*17.31)*62,y=POT.y+Math.cos(i*31.7)*17;
      c.globalAlpha=Math.sin(t*Math.PI)*(.25+intensity*.45);
      this.ellipse(x,y,1+t*3.5,1+t*1.7,'#efd3a1',true);
      if (t>.83) this.ellipse(x,y,4+(t-.83)*17,2+(t-.83)*5,'#e0be85',true);
    }
    c.globalAlpha=1;
    for (const splash of this.splashes) {
      const age=(time-splash.start)/1000;
      c.globalAlpha=Math.max(0,1-age);c.lineWidth=1.5;
      this.ellipse(splash.x,splash.y,8+age*58,3+age*18,'#f6d9a2',true);
    }
    c.restore();
    if (this.state.selected || this.dropTarget) {
      c.lineWidth=this.dropTarget?3:1;
      this.ellipse(POT.x,POT.y,81,29,this.dropTarget?'#f3d695':'#c1b87c66',true);
    }
    if (stirring>0) this.drawSpoon(time,stirring);
  }

  drawSpoon(time:number,strength:number) {
    const c=this.ctx,a=this.reducedMotion?0:time*.005;
    const x=POT.x+Math.cos(a)*40*strength,y=POT.y+Math.sin(a)*12*strength;
    c.lineCap='round';c.lineWidth=7;c.strokeStyle='#66472c';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+28,y-81);c.stroke();
    c.lineWidth=2;c.strokeStyle='#b39965';c.beginPath();c.moveTo(x+1,y-9);c.lineTo(x+28,y-80);c.stroke();
    this.ellipse(x,y,8,4,'#927046');
  }

  drawDrops(time:number) {
    const c=this.ctx,duration=this.reducedMotion?160:560;
    for (let i=this.drops.length-1;i>=0;i--) {
      const drop=this.drops[i],t=Math.min(1,(time-drop.start)/duration);
      if (t>=1) {
        if (drop.revision===this.state.revision) {
          const n=this.particles.length;
          this.particles.push({id:drop.id,angle:n*2.4,r:20+(n*13)%39,phase:n});
          this.splashes.push({start:time,x:drop.to.x,y:drop.to.y});
        }
        this.drops.splice(i,1);continue;
      }
      const x=drop.from.x+(drop.to.x-drop.from.x)*t;
      const y=drop.from.y+(drop.to.y-drop.from.y)*t*t-(this.reducedMotion?0:Math.sin(t*Math.PI)*75);
      this.ellipse(drop.to.x,drop.to.y,9+8*(1-t),3+2*(1-t),'#25331e55');
      const size=46-t*24;c.save();c.translate(x,y);c.rotate(t*.7);c.drawImage(this.images.get(drop.id)!,-size/2,-size/2,size,size);c.restore();
    }
  }

  drawAtmosphere(time:number) {
    const c=this.ctx,intensity=this.simmer.intensity;
    for (const splash of this.splashes) {
      const age=(time-splash.start)/1000;
      if (this.reducedMotion) continue;
      for (let i=0;i<7;i++) {
        c.globalAlpha=Math.max(0,1-age*1.8);
        const x=splash.x+Math.sin(i*2.4)*age*45,y=splash.y-100*age+170*age*age;
        this.ellipse(x,y,1.5,2.6,'#d9b67c');
      }
    }
    this.splashes=this.splashes.filter(s=>time-s.start<1000);
    if (!this.reducedMotion) for (let i=0;i<18;i++) {
      const t=(time*(.00017+intensity*.0001)+i*.197)%1;
      const x=582+(i%6)*19+Math.sin(t*7+i)*14,y=321-t*(72+intensity*78);
      c.globalAlpha=Math.sin(t*Math.PI)*this.simmer.temperature*.09;
      const mist=c.createRadialGradient(x,y,0,x,y,12+t*23);
      mist.addColorStop(0,'#f0ead9');mist.addColorStop(1,'#f0ead900');
      this.ellipse(x,y,12+t*23,19+t*26,mist as unknown as string);
    }
    c.globalAlpha=1;
    if (!this.reducedMotion) for (let i=0;i<9;i++) this.ellipse(270+((time*.007+i*83)%490),195+Math.sin(time*.0004+i)*70,1,1,'#f6dfa629');
  }

  drawHeldIngredient(){
    const c=this.ctx;
    if (this.held && this.gesture.active?.dragged) {
      const {id,point}=this.held,size=Math.max(48,44/this.zoom),lift=28/this.zoom;
      this.ellipse(point.x,point.y+5,22,8,'#13231955');
      c.drawImage(this.images.get(id)!,point.x-size/2,point.y-lift-size/2,size,size);
    }
  }

  frame(time:number) {
    this.time=time;
    const dt=Math.min(Math.max(time-this.last,0),50);this.last=time;
    this.simmer.update(dt/1000,this.state.heat,this.state.items);
    this.camera.update(dt/1000,this.reducedMotion);
    const c=this.ctx;
    c.setTransform(this.dpr,0,0,this.dpr,0,0);c.globalAlpha=1;
    c.fillStyle='#293127';c.fillRect(0,0,this.width,this.height);
    c.translate(this.offsetX,this.offsetY);c.scale(this.zoom,this.zoom);
    this.restaurant.draw(c);
    if(this.showGeometry)this.restaurant.drawGeometry(c);
    this.drawPantry();
    c.save();c.translate(COOKING_TRANSFORM.x,COOKING_TRANSFORM.y);c.scale(COOKING_TRANSFORM.scale,COOKING_TRANSFORM.scale);
    this.drawLighting(time);
    c.drawImage(this.images.get('pot')!,517,289.5,230,175);
    this.drawSoup(time,dt);this.drawDrops(time);this.drawAtmosphere(time);
    c.restore();this.drawHeldIngredient();
    const readout=document.getElementById('zoom-readout');
    if(readout){const text=`${Math.round(this.zoom*100)}%`;if(readout.textContent!==text)readout.textContent=text}
    requestAnimationFrame(t=>this.frame(t));
  }
}
