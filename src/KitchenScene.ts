import {ingredients} from './state.js';
import {POT, potAt, workstationAt, PointerGesture} from './geometry.js';
import {Simmer,soupColor} from './Simmer.js';
import {assetUrl} from './assets.js';
import {WorldCamera} from './WorldCamera.js';
import {Restaurant} from './Restaurant.js';
import {COOKING_POSITION,MAIN_POTS,FINISHING_STATIONS,BUFFER_SLOTS,STORAGE_UNITS,WALL_TOOLS,SERVING_SPOTS,worldToCooking} from './RestaurantLayout.js';
import {drawUtensil} from './HeldItems.js';
import type {HeldItem} from './HeldItems.js';
import {KitchenWorkspace} from './KitchenWorkspace.js';
import type {Portion} from './KitchenWorkspace.js';
import {Player} from './Player.js';
import {Customers} from './Customers.js';
import {planToWorld,worldToPlan} from './IsoGeometry.js';
import {canUseEquipment,equipmentApproaches} from './EquipmentReach.js';
import type {WorldPoint} from './worldTypes.js';

type Point = WorldPoint;
type KitchenEvent = {kind:string;id?:string;message?:string};
type PotEffects={simmer:Simmer;particles:Morsel[];drops:Drop[];splashes:Splash[];stirUntil:number};
type Drop = {id:string;start:number;from:Point;to:Point;revision:number};
type Morsel = {id:string;angle:number;r:number;phase:number};
type Splash = {start:number;x:number;y:number};

/** Fixed world coordinates; draw order is background -> food -> pot -> soup -> effects. */
export class KitchenScene {
  workspace:KitchenWorkspace;
  renderingPot:string|null=null;
  effects=new Map<string,PotEffects>(MAIN_POTS.map(p=>[p.id,{simmer:new Simmer(),particles:[],drops:[],splashes:[],stirUntil:0}]));
  get effect(){return this.effects.get(this.renderingPot||this.workspace.selectedPot)!}
  get state(){return this.workspace.pots.find(p=>p.id===(this.renderingPot||this.workspace.selectedPot))!.state}
  get simmer(){return this.effect.simmer}
  get particles(){return this.effect.particles} set particles(v:Morsel[]){this.effect.particles=v}
  get drops(){return this.effect.drops}
  get splashes(){return this.effect.splashes} set splashes(v:Splash[]){this.effect.splashes=v}
  get stirUntil(){return this.effect.stirUntil} set stirUntil(v:number){this.effect.stirUntil=v}
  get bufferIngredients(){return BUFFER_SLOTS.filter(s=>this.workspace.buffer.find(b=>b.id===s.id)?.ingredient).map(s=>({id:this.workspace.buffer.find(b=>b.id===s.id)!.ingredient!,...s.position}))}
  changed:(event:KitchenEvent)=>void;
  canvas:HTMLCanvasElement;
  ctx:CanvasRenderingContext2D;
  images = new Map<string,HTMLImageElement>();
  gesture = new PointerGesture();
  camera = new WorldCamera();
  restaurant = new Restaurant();
  player = new Player();
  customers:Customers;
  get clock(){return this.customers.clock;}
  followPlayer=false;
  pointers = new Map<number,Point>();
  pinch:{distance:number;mid:Point}|null=null;
  held:{id:string;point:Point}|null = null;
  dropTarget = false;
  dropTargetPot:string|null=null;
  hoverId:string|null = null;
  ready = false;
  showGeometry=false;
  externalDrag=false;
  onFrame:(()=>void)|null=null;
  useBin:(id:string)=>void=id=>{const res=this.workspace.useSlot(id);this.changed({kind:'workstation',message:res.message});};
  usePot:(id:string)=>void=id=>{const res=this.workspace.selectPot(id);this.changed({kind:'workstation',message:res.message});};
  getCarried:()=>HeldItem|null=()=>null;
  useEquipment:((kind:string,id:string)=>void)|null=null;
  takeBin:(id:string)=>boolean=id=>this.workspace.useSlot(id).ok;
  cancelBinTap:()=>void=()=>{};
  pourEffect:{from:Point;to:Point;start:number}|null=null;
  stirAction:{potId:string;start:number;until:number}|null=null;
  get zoom(){return this.camera.zoom}
  get offsetX(){return this.camera.offsetX}
  get offsetY(){return this.camera.offsetY}
  width = 0; height = 0; dpr = 1;
  time = 0; last = 0;
  reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(workspace:KitchenWorkspace, changed:(event:KitchenEvent)=>void) {
    this.workspace = workspace;
    this.customers = new Customers(workspace,Math.random,this.player.navigation);
    document.addEventListener?.('visibilitychange',()=>{this.last=0;});
    this.changed = changed;
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role','img');
    this.canvas.setAttribute('aria-label','One continuous restaurant. Tap floor to walk. Drag floor to pan; scroll or pinch to zoom. Equipment, storage and clay bowls have interactive controls directly over their positions.');
    this.canvas.setAttribute('aria-description','Use W A S D to choose walking destinations, Space to stop. Arrow keys pan the camera.');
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

  potAtClient(x:number,y:number){return potAt(this.worldPoint(x,y))}
  isPot(x:number,y:number) {return !!this.potAtClient(x,y)}

  bindInput() {
    const screen=(ev:PointerEvent):Point=>{
      const r=this.canvas.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top};
    };
    const pinchInfo=()=>{
      const [a,b]=[...this.pointers.values()];
      return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
    };
    this.canvas.addEventListener('pointerdown',ev=>{
      if (!this.ready || this.externalDrag || (ev.pointerType==='mouse' && ev.button!==0)) return;
      if(this.pointers.size){
        // A second finger can turn a floor pan into a pinch, but cannot steal food.
        if(this.pointers.size===1 && this.gesture.active?.id==='pan' && ev.pointerType==='touch'){
          this.followPlayer=false;this.pointers.set(ev.pointerId,screen(ev));this.gesture.cancel();this.pinch=pinchInfo();
          this.canvas.setPointerCapture(ev.pointerId);
        }
        return;
      }
      this.camera.stop();this.pointers.set(ev.pointerId,screen(ev));
      const p = this.worldPoint(ev.clientX,ev.clientY);
      const target=workstationAt(p,this.zoom);
      if(target&&!this.requireNearby(target.kind,target.id)){this.pointers.delete(ev.pointerId);this.approachEquipment(target.kind,target.id);return;}
      const food=target?.kind==='buffer'?this.workspace.buffer.find(s=>s.id===target.id)?.ingredient:null;
      const id=food?`food:${food}:${target!.id}`:target?`${target.kind}:${target.id}`:'pan';
      if (!this.gesture.begin(ev.pointerId,id,ev.clientX,ev.clientY)) return;
      this.canvas.setPointerCapture(ev.pointerId);
      if(food)this.held={id:food,point:p};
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
      this.hoverId=workstationAt(p,this.zoom)?.id||null;
      this.canvas.style.cursor=this.gesture.active?'grabbing':workstationAt(p,this.zoom)?'pointer':'crosshair';
      const a = this.gesture.move(ev.pointerId,ev.clientX,ev.clientY);
      if(a?.id==='pan' && a.dragged && previous){this.cancelBinTap();this.followPlayer=false;this.camera.pan(current.x-previous.x,current.y-previous.y);return}
      if (a?.id.startsWith('food:') && a.dragged) {
        const [,id,slot]=a.id.split(':');if(!this.takeBin(slot))return;
        this.held = {id,point:p};
        const target=potAt(p);this.dropTargetPot=target&&this.canUseEquipment('pot',target.id)?target.id:null;this.dropTarget=!!this.dropTargetPot;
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
      if(a.id.startsWith('food:')){
        const [,id,slot]=a.id.split(':'),target=potAt(p);
        if(!a.dragged)this.useBin(slot);
        else if(target){this.workspace.selectIngredient(id);this.addIngredient({x:p.x,y:p.y-45/this.zoom},target.id)}
        else if(a.dragged)this.changed({kind:'returned',id});
      }else if(!a.dragged&&a.id==='pan'){
        this.movePlayer(worldToPlan(p));
      }else if(!a.dragged&&a.id!=='pan'){
        const [kind,id]=a.id.split(':');let res;
        if(!this.requireNearby(kind,id)){if(this.canvas.hasPointerCapture(ev.pointerId))this.canvas.releasePointerCapture(ev.pointerId);return;}
        if(kind==='pot')this.usePot(id);
        if(kind==='storage')res=this.workspace.storage(id as 'pantry'|'fridge'|'cupboard');
        if(['station','seat','trash'].includes(kind)){
          if(this.useEquipment)this.useEquipment(kind,id);
          else if(kind==='station')res=this.workspace.selectStation(id);
        }
        if(kind==='buffer')this.useBin(id);
        this.changed({kind:'workstation',message:res?.message});
      }
      if (this.canvas.hasPointerCapture(ev.pointerId)) this.canvas.releasePointerCapture(ev.pointerId);
    });
    this.canvas.addEventListener('pointercancel',()=>this.cancelDrag());
    this.canvas.addEventListener('lostpointercapture',ev=>{if(this.pointers.has(ev.pointerId))this.cancelDrag()});
    this.canvas.addEventListener('pointerleave',()=>{this.hoverId=null});
    this.canvas.addEventListener('wheel',ev=>{
      ev.preventDefault();if(this.gesture.active || this.pinch || this.externalDrag)return;
      const r=this.canvas.getBoundingClientRect();
      const delta=ev.deltaY*(ev.deltaMode===1?16:ev.deltaMode===2?this.height:1);
      this.followPlayer=false;
      this.camera.zoomAt(Math.exp(-Math.max(-100,Math.min(100,delta))*.002),{x:ev.clientX-r.left,y:ev.clientY-r.top});
    },{passive:false});
    this.canvas.addEventListener('keydown',ev=>{
      if(this.gesture.active || this.pinch || this.externalDrag)return;
      const walk:Record<string,Point>={w:{x:0,y:-1},a:{x:-1,y:0},s:{x:0,y:1},d:{x:1,y:0}};
      if(walk[ev.key.toLowerCase()]){
        ev.preventDefault();const direction=walk[ev.key.toLowerCase()],origin=this.player.destination||this.player.position;
        this.movePlayer({x:origin.x+direction.x,y:origin.y+direction.y});return;
      }
      if(ev.code==='Space'){ev.preventDefault();this.player.stop();return;}
      const actions:Record<string,()=>void>={ArrowLeft:()=>this.camera.pan(60,0),ArrowRight:()=>this.camera.pan(-60,0),ArrowUp:()=>this.camera.pan(0,60),ArrowDown:()=>this.camera.pan(0,-60),'+':()=>this.zoomBy(1.2),'=':()=>this.zoomBy(1.2),'-':()=>this.zoomBy(1/1.2),'0':()=>this.camera.overview()};
      if(actions[ev.key]){ev.preventDefault();this.followPlayer=false;actions[ev.key]()}
    });
  }

  cancelDrag() {
    this.cancelBinTap();
    const ids=[...this.pointers.keys()];this.pointers.clear();this.pinch=null;
    this.gesture.cancel();this.held=null;this.dropTarget=false;this.dropTargetPot=null;
    for(const id of ids)if(this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id);
  }
  movePlayer(point:Point){
    this.cancelBinTap();
    const accepted=this.player.moveTo(point);
    if(accepted){this.followPlayer=true;this.changed({kind:'walking',message:'Walking to the floor marker. Tap another spot to change direction.'});}
    else this.changed({kind:'notice',message:'Choose reachable floor inside the restaurant.'});
    return accepted;
  }
  canUseEquipment(kind:string,id:string){return canUseEquipment(this.player.position,kind,id);}
  requireNearby(kind:string,id:string){
    if(this.canUseEquipment(kind,id)){this.player.stop();return true;}
    this.changed({kind:'notice',message:'Walk closer to this equipment before using it.'});return false;
  }
  approachEquipment(kind:string,id:string){
    let best:Point|null=null,distance=Infinity;
    for(const point of equipmentApproaches(kind,id)){
      const route=this.player.navigation.path(this.player.position,point);if(!route)continue;
      let from=this.player.position,total=0;
      for(const step of route){total+=Math.hypot(step.x-from.x,step.y-from.y);from=step;}
      if(total<distance){best=point;distance=total;}
    }
    if(best&&this.movePlayer(best))this.changed({kind:'notice',message:'Walking closer. Tap the equipment again when you arrive to use it.'});
    return !!best;
  }
  showPlayer(){this.followPlayer=true;this.camera.view='free';this.camera.focus(planToWorld(this.player.position,35),Math.max(this.zoom,.65));}
  zoomBy(factor:number){this.followPlayer=false;this.camera.zoomAt(factor,{x:this.width/2,y:this.height/2})}
  ensureKitchen(){
    const p=this.camera.worldToScreen(COOKING_POSITION);
    if(this.zoom<.4 || p.x<80 || p.x>this.width-80 || p.y<110 || p.y>this.height-110)this.camera.kitchen();
  }

  addIngredient(from?:Point,potId=this.workspace.selectedPot) {
    if(!this.ready)return false;
    if(!this.requireNearby('pot',potId))return false;
    const res=this.workspace.addToPot(potId);
    if(!res.ok){this.changed({kind:'notice',message:res.message});return false}
    const id=this.workspace.selectedIngredient!,state=this.state,n=state.items.length;
    this.drops.push({id,start:this.time,from:worldToCooking(from||this.player.handPoint(this.reducedMotion),potId),to:{x:POT.x+Math.sin(n*2.4)*30,y:POT.y+Math.cos(n*2.4)*6},revision:state.revision});
    this.changed({kind:'added',id,message:res.message});return true;
  }
  stir(){
    if(!this.requireNearby('pot',this.workspace.selectedPot))return;
    this.stirUntil=this.time+3200;this.stirAction={potId:this.workspace.selectedPot,start:this.time,until:this.stirUntil};
    this.changed({kind:'stirred',message:`Stirring ${this.workspace.activePot.label}.`});
  }
  getStirPose(time=this.time){
    const action=this.stirAction;
    if(!action||time>=action.until||this.getCarried()?.kind!=='spatula'||this.player.moving||!this.canUseEquipment('pot',action.potId))return null;
    const pot=MAIN_POTS.find(p=>p.id===action.potId)!,phase=this.reducedMotion?0:(time-action.start)*.006;
    const tip={x:pot.position.x+Math.cos(phase)*17,y:pot.position.y+Math.sin(phase)*6};
    const angle=.32,scale=1.15;
    return {potId:action.potId,tip,angle,scale,grip:{x:tip.x+Math.sin(angle)*24*scale,y:tip.y-Math.cos(angle)*24*scale}};
  }
  drawStirringSpatula(time:number){
    const pose=this.getStirPose(time);if(!pose)return;
    const c=this.ctx;c.save();c.translate(pose.grip.x,pose.grip.y);c.rotate(pose.angle);c.scale(pose.scale,pose.scale);
    drawUtensil(c,'spatula');c.restore();
  }
  pour(source:string,stationId:string){
    const station=FINISHING_STATIONS.find(s=>s.id===stationId)!;
    this.pourEffect={from:this.player.handPoint(this.reducedMotion),to:station.position,start:this.time};
  }
  drawPour(time:number){
    if(!this.pourEffect)return;
    const {from,to,start}=this.pourEffect,t=Math.min(1,(time-start)/(this.reducedMotion?160:650));
    if(t>=1){this.pourEffect=null;return;}
    const c=this.ctx;c.save();c.lineCap='round';c.strokeStyle='#d9b370';c.lineWidth=3;c.globalAlpha=Math.sin(t*Math.PI);
    c.beginPath();c.moveTo(from.x,from.y);c.quadraticCurveTo((from.x+to.x)/2,Math.min(from.y,to.y)-12,to.x,to.y);c.stroke();
    c.restore();
  }
  reset(){
    this.cancelDrag();const e=this.effect;e.particles=[];e.drops=[];e.splashes=[];e.stirUntil=0;e.simmer.reset();
    if(this.stirAction?.potId===this.workspace.selectedPot)this.stirAction=null;
  }

  ellipse(x:number,y:number,rx:number,ry:number,color:string,stroke=false) {
    const c = this.ctx;
    c.beginPath(); c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,Math.PI*2);
    if (stroke) {c.strokeStyle=color;c.stroke()} else {c.fillStyle=color;c.fill()}
  }

  drawWorkstations(){
    const c=this.ctx;
    // Open metal bins sit in the prep rack. Contents are clipped below their rims.
    for(const slot of BUFFER_SLOTS){
      const p=slot.position,stored=this.workspace.buffer.find(s=>s.id===slot.id)!.ingredient;
      this.ellipse(p.x,p.y+5,22,10,'#293f33');
      if(stored){c.save();c.beginPath();c.ellipse(p.x,p.y+1,20,9,0,0,Math.PI*2);c.clip();c.drawImage(this.images.get(stored)!,p.x-19,p.y-15,38,32);c.restore()}
      c.lineWidth=3;this.ellipse(p.x,p.y,24,12,'#a8b3a0',true);
      this.worldLabel(`BIN ${slot.id}`,p.x,p.y+27,10);
    }
    for(const station of FINISHING_STATIONS){
      const p=station.position,portion=this.workspace.stations.find(s=>s.id===station.id)!.portion;
      if(this.workspace.isCarryingBowl(station.id)){
        c.lineWidth=1;this.ellipse(p.x,p.y,25,12,'#c7b78655',true);
        this.worldLabel('CARRIED',p.x,p.y+30,9);continue;
      }
      this.drawBowl(p,portion);
      if(this.workspace.selectedStation===station.id){c.lineWidth=2;this.ellipse(p.x,p.y,30,17,'#ebd19a',true)}
      this.worldLabel(`BOWL ${station.id}`,p.x,p.y+38,11);
    }
    for(const spot of SERVING_SPOTS){
      const portion=this.workspace.diningSpots.find(s=>s.id===spot.id)!.portion;
      // Place settings stay invisible until an actual bowl is put on the table.
      if(portion)this.drawBowl(spot.position,portion,.65);
    }
    for(const unit of STORAGE_UNITS){const p=unit.position;if(this.workspace.openStorage===unit.id){c.lineWidth=2;this.ellipse(p.x,p.y,32,14,'#e4c589',true)}}
  }
  drawBowl(p:Point,portion:Portion|null,scale=1){
    const c=this.ctx;c.save();c.translate(p.x,p.y);c.scale(scale,scale);
    this.ellipse(0,17,26,10,'#263c2c55');
    this.ellipse(0,6,24,16,'#805039');this.ellipse(0,0,26,13,'#bd8b61');
    this.ellipse(0,0,21,9,'#513e2d');
    if(portion){
      this.ellipse(0,0,20,8,`rgb(${soupColor([...portion.items,...portion.garnishes]).map(Math.round).join(',')})`);
      portion.garnishes.forEach((id,i)=>{const color=ingredients.find(a=>a.id===id)!.color;this.ellipse(Math.cos(i*2.4)*12,Math.sin(i*2.4)*4,3,2,'#'+color.toString(16));});
    }
    c.restore();
  }
  worldLabel(text:string,x:number,y:number,size=12){const c=this.ctx;c.font=`${size}px Arial`;c.textAlign='center';c.fillStyle='#f0e4c8';c.fillText(text,x,y);c.textAlign='start'}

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
    const target=this.dropTarget&&this.dropTargetPot===this.renderingPot;
    if (this.renderingPot===this.workspace.selectedPot || target) {
      c.lineWidth=target?3:1;
      this.ellipse(POT.x,POT.y,81,29,target?'#f3d695':'#c1b87c66',true);
    }
    if (stirring>0) this.drawStirRipples(time,stirring);
  }

  drawStirRipples(time:number,strength:number) {
    const c=this.ctx,a=this.reducedMotion?0:time*.005;
    const x=POT.x+Math.cos(a)*40*strength,y=POT.y+Math.sin(a)*12*strength;
    c.save();c.lineWidth=2;c.globalAlpha=strength*.6;this.ellipse(x,y,18,6,'#f3d49a',true);c.restore();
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

  drawWallTools(){
    const c=this.ctx,held=this.getCarried();c.save();c.lineCap='round';c.lineWidth=7;c.strokeStyle='#8b7856';
    c.beginPath();c.moveTo(WALL_TOOLS[0].position.x+10,WALL_TOOLS[0].position.y-29);c.lineTo(WALL_TOOLS[1].position.x-10,WALL_TOOLS[1].position.y-22);c.stroke();
    for(const tool of WALL_TOOLS){
      const p=tool.position;c.strokeStyle='#c7cbb2';c.lineWidth=2;c.beginPath();c.arc(p.x,p.y-24,4,0,Math.PI*1.5);c.stroke();
      if(held?.kind!==tool.id){c.save();c.translate(p.x,p.y);drawUtensil(c,tool.id as 'ladle'|'spatula');c.restore();}
    }
    c.restore();
  }

  refreshClock(){
    const clockReadout=document.getElementById('service-clock'),phaseReadout=document.getElementById('service-phase'),openButton=document.getElementById('open-shop');
    if(clockReadout&&clockReadout.textContent!==this.clock.label)clockReadout.textContent=this.clock.label;
    if(phaseReadout&&phaseReadout.textContent!==this.clock.phase)phaseReadout.textContent=this.clock.phase;
    if(openButton)openButton.hidden=!this.clock.canOpenShop;
  }
  openShop(){
    if(!this.clock.openShop())return false;
    this.refreshClock();
    this.changed({kind:'shop-open',message:'Shop open. It is 07:00.'});
    return true;
  }
  frame(time:number) {
    this.time=time;
    const elapsed=this.last===0?0:Math.max(0,time-this.last)/1000;
    const dt=Math.min(Math.max(time-this.last,0),50);this.last=time;
    this.player.update(dt/1000);
    if(this.customers.update(document.hidden?0:elapsed))this.changed({kind:'customers-changed'});
    this.refreshClock();
    const stirPose=this.getStirPose(time);if(!stirPose)this.stirAction=null;
    if(this.followPlayer&&this.player.moving&&!this.gesture.active&&!this.externalDrag){
      const world=planToWorld(this.player.position,40),p=this.camera.worldToScreen(world);
      // Keep the avatar in view without taking over an intentional pan or overview.
      if(p.x<70||p.x>this.width-70||p.y<150||p.y>this.height-160){
        this.camera.view='free';this.camera.focus(world,this.camera.targetZoom);
      }
    }
    this.camera.update(dt/1000,this.reducedMotion);
    const c=this.ctx;
    c.setTransform(this.dpr,0,0,this.dpr,0,0);c.globalAlpha=1;
    c.clearRect(0,0,this.canvas.width/this.dpr,this.canvas.height/this.dpr);
    c.translate(this.offsetX,this.offsetY);c.scale(this.zoom,this.zoom);
    this.restaurant.draw(c,{position:this.player.position,draw:()=>this.player.draw(c,this.reducedMotion,this.getCarried(),this.images,!!stirPose),drawRoute:()=>{this.player.drawRoute(c);this.drawWallTools();}},this.customers.visibleGuests.map(g=>({position:g.position,seatId:['sitting','seated','ready-to-leave','standing'].includes(g.phase)?g.seat.id:undefined,draw:()=>this.customers.draw(c,g,this.reducedMotion)})));
    if(this.showGeometry)this.restaurant.drawGeometry(c);
    for(const pot of MAIN_POTS){
      this.renderingPot=pot.id;this.simmer.update(dt/1000,this.state.heat,this.state.items);
      const t=pot.transform;c.save();c.translate(t.x,t.y);c.scale(t.scale,t.scale);
      this.drawLighting(time);c.drawImage(this.images.get('pot')!,517,289.5,230,175);
      this.drawSoup(time,dt);this.drawDrops(time);this.drawAtmosphere(time);c.restore();
      this.worldLabel(pot.label+(this.workspace.selectedPot===pot.id?' •':''),pot.position.x,pot.position.y+87,13);
    }
    this.renderingPot=null;this.drawWorkstations();this.drawStirringSpatula(time);this.drawHeldIngredient();this.drawPour(time);
    this.restaurant.drawFrontBackdrop(c,this.camera.screenToWorld({x:0,y:0}),this.camera.screenToWorld({x:this.width,y:this.height}));
    this.onFrame?.();
    const readout=document.getElementById('zoom-readout');
    if(readout){const text=`${Math.round(this.zoom*100)}%`;if(readout.textContent!==text)readout.textContent=text}
    requestAnimationFrame(t=>this.frame(t));
  }
}
