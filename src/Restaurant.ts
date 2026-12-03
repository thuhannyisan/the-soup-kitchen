import {planToWorld} from './IsoGeometry.js';
import {ROOM,INTERIOR_OUTLINE,props,windows,zones,seats,anchors,footprint,aisle,WORLD_SIZE,seatSurfaceHeight,COUNTER_DEVICES} from './RestaurantLayout.js';
import type {PlanProp,PlanRect} from './RestaurantLayout.js';
export {WORLD_BOUNDS,WORLD_SIZE,restaurantLayout} from './RestaurantLayout.js';

/** Simple placeholders rendered from the same plan-space footprints used by navigation checks. */
export class Restaurant {
  cache:OffscreenCanvas|null=null;
  layers=new Map<string,{image:OffscreenCanvas;x:number;y:number}>();
  laptopAwake=false;
  toggleLaptop(){
    this.laptopAwake=!this.laptopAwake;
    this.layers.delete('counter-front');
    return this.laptopAwake;
  }
  sortedProps=[...props].sort((a,b)=>this.depth(a)-this.depth(b));
  depth(p:PlanProp){return planToWorld({x:p.x+p.width/2,y:p.y+p.depth/2}).y;}
  polygon(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,points:{x:number;y:number}[],fill:string,stroke?:string){
    c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}
  }
  rect(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,r:PlanRect,z:number,fill:string,stroke?:string){
    const b=footprint(r);this.polygon(c,[{x:b.minX,y:b.minY},{x:b.maxX,y:b.minY},{x:b.maxX,y:b.maxY},{x:b.minX,y:b.maxY}].map(p=>planToWorld(p,z)),fill,stroke);
  }
  box(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,r:PlanRect,height:number,color:string,side='#65583f',base=0){
    const b=footprint(r),a={x:b.minX,y:b.minY},d={x:b.maxX,y:b.minY},e={x:b.maxX,y:b.maxY},f={x:b.minX,y:b.maxY};
    this.polygon(c,[planToWorld(d,base),planToWorld(e,base),planToWorld(e,height),planToWorld(d,height)],side,'#29372b');
    this.polygon(c,[planToWorld(f,base),planToWorld(e,base),planToWorld(e,height),planToWorld(f,height)],side,'#29372b');
    this.rect(c,r,height,color,'#c4b69455');
  }
  line(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,a:{x:number;y:number},b:{x:number;y:number},z:number,color:string,width=2){
    const p=planToWorld(a,z),q=planToWorld(b,z);c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();
  }
  label(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,text:string,x:number,y:number,z=0){
    const p=planToWorld({x,y},z);c.fillStyle='#d8c8a5';c.font='12px Georgia';c.textAlign='center';c.fillText(text,p.x,p.y);c.textAlign='start';
  }
  draw(c:CanvasRenderingContext2D,actor?:{position:{x:number;y:number};draw:()=>void;drawRoute:()=>void},guests:{position:{x:number;y:number};draw:()=>void;seatId?:string}[]=[]){
    if(typeof OffscreenCanvas!=='undefined'){
      if(!this.cache){this.cache=new OffscreenCanvas(WORLD_SIZE.width,WORLD_SIZE.height);this.drawStatic(this.cache.getContext('2d')!,false)}
      c.drawImage(this.cache,0,0);
    }else this.drawStatic(c,false);
    actor?.drawRoute();
    // Compare plan axes, not an object's distant corner: a wide stove must not
    // cover a person standing in front of its middle.
    // Each person must be compared with each prop. Sorting people by screen Y
    // alone lets a guest at the far end of a wide table paint over its front.
    const actors=[...(actor?[actor]:[]),...guests];
    const items=[...this.sortedProps.map(prop=>({depth:this.depth(prop),draw:()=>this.drawCachedProp(c,prop)})),
      ...actors.map(person=>({depth:planToWorld(person.position).y,draw:person.draw}))];
    const links=items.map(()=>[] as number[]),incoming=items.map(()=>0),count=this.sortedProps.length;
    for(const [a,person] of actors.entries())for(const [p,prop] of this.sortedProps.entries()){
      const b=footprint(prop),point=planToWorld(person.position);
      const corners=[{x:b.minX,y:b.minY},{x:b.maxX,y:b.minY},{x:b.maxX,y:b.maxY},{x:b.minX,y:b.maxY}].map(v=>planToWorld(v));
      // Distant objects cannot occlude this actor. Constraining them anyway can
      // create false cycles between guests at opposite ends of long tables.
      if(point.x+22<Math.min(...corners.map(v=>v.x))||point.x-22>Math.max(...corners.map(v=>v.x))||point.y+8<Math.min(...corners.map(v=>v.y))-prop.height||point.y-95>Math.max(...corners.map(v=>v.y)))continue;
      const ownSeat='seatId' in person&&person.seatId===prop.id;
      // A backrest on the far side of the cushion is behind its sitter. The
      // near-facing backrest still covers the lower body as it should.
      const ahead=ownSeat?prop.facing==='north'||prop.facing==='west':person.position.x<b.maxX&&person.position.y<b.maxY;
      const from=ahead?count+a:p,to=ahead?p:count+a;links[from].push(to);incoming[to]++;
    }
    const pending=new Set(items.map((_,i)=>i));
    while(pending.size){
      let next:number|undefined;
      for(const i of pending)if(incoming[i]===0&&(next===undefined||items[i].depth<items[next].depth))next=i;
      // A deterministic depth fallback also tolerates future overlapping props.
      if(next===undefined)next=[...pending].sort((a,b)=>items[a].depth-items[b].depth)[0];
      pending.delete(next);items[next].draw();for(const to of links[next])incoming[to]--;
    }
  }
  drawCachedProp(c:CanvasRenderingContext2D,prop:PlanProp){
      if(typeof OffscreenCanvas==='undefined'){this.drawProp(c,prop);return;}
      // Each static object is cached separately so the player can pass behind it.
      if(!this.layers.has(prop.id)){
        const b=footprint(prop),corners=[{x:b.minX,y:b.minY},{x:b.maxX,y:b.minY},{x:b.maxX,y:b.maxY},{x:b.minX,y:b.maxY}].map(p=>planToWorld(p));
        const top=prop.id==='counter-front'?prop.height+27:prop.kind==='heater'?176:prop.height;
        const x=Math.floor(Math.min(...corners.map(p=>p.x))-20),y=Math.floor(Math.min(...corners.map(p=>p.y))-top-20);
        const width=Math.ceil(Math.max(...corners.map(p=>p.x))-x+20),height=Math.ceil(Math.max(...corners.map(p=>p.y))-y+20);
        const image=new OffscreenCanvas(width,height),ctx=image.getContext('2d')!;ctx.translate(-x,-y);this.drawProp(ctx,prop);this.layers.set(prop.id,{image,x,y});
      }
      const layer=this.layers.get(prop.id)!;c.drawImage(layer.image,layer.x,layer.y);
  }
  drawStatic(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,includeProps=true){
    // The wall backing closes the view behind the door and covers the floor/wall seams.
    this.polygon(c,INTERIOR_OUTLINE,'#465c4c');
    this.rect(c,{x:ROOM.width/2,y:ROOM.depth/2,width:ROOM.width,depth:ROOM.depth},0,'#777e63','#b4aa80');
    this.rect(c,{x:5.5,y:3.8,width:11,depth:7.6},.1,'#636f5c');
    for(let x=0;x<=ROOM.width;x+=1)this.line(c,{x,y:0},{x,y:ROOM.depth},0,'#cad0a622',1);
    for(let y=0;y<=ROOM.depth;y+=1)this.line(c,{x:0,y},{x:ROOM.width,y},0,'#243d2a33',1);
    // Full rear walls, low cutaway near walls. Entrance is a real gap in the north wall.
    this.box(c,{x:5.9,y:-.15,width:11.8,depth:.3},ROOM.wallHeight,'#7f8b70','#465c4c');
    const rightWallWidth=ROOM.width-ROOM.entrance.right;
    this.box(c,{x:ROOM.entrance.right+rightWallWidth/2,y:-.15,width:rightWallWidth,depth:.3},ROOM.wallHeight,'#7f8b70','#465c4c');
    this.box(c,{x:-.15,y:ROOM.depth/2,width:.3,depth:ROOM.depth},ROOM.wallHeight,'#7f8b70','#50634e');
    for(const w of windows){
      const near=w.edge==='east'||w.edge==='south';
      const a=w.edge==='north'?{x:w.at-w.span/2,y:0}:w.edge==='west'?{x:0,y:w.at-w.span/2}:w.edge==='south'?{x:w.at-w.span/2,y:ROOM.depth}:{x:ROOM.width,y:w.at-w.span/2};
      const b=w.edge==='north'||w.edge==='south'?{x:a.x+w.span,y:a.y}:{x:a.x,y:a.y+w.span};
      this.polygon(c,[planToWorld(a,near?9:57),planToWorld(b,near?9:57),planToWorld(b,near?40:118),planToWorld(a,near?40:118)],'#a5b69b','#d7ceb0');
      const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      const p=planToWorld(mid,near?10:58),q=planToWorld(mid,near?39:117);c.strokeStyle='#66775b';c.lineWidth=3;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();
    }
    this.rect(c,{x:13,y:.45,width:2.2,depth:.8},.3,'#b9b591');
    for(const x of [11.8,14.2])this.box(c,{x,y:0,width:.16,depth:.3},150,'#afa37e','#697a5d');
    // A simple open door leaf, deliberately not a closed-door collision obstacle.
    this.box(c,{x:11.95,y:.8,width:.15,depth:1.6},121,'#a39571','#758465');
    this.label(c,'ENTRANCE',13,1.3);
    this.label(c,'KITCHEN ACCESS',11.5,6.1);
    if(includeProps)for(const p of this.sortedProps)this.drawProp(c,p);
    this.line(c,{x:0,y:ROOM.depth},{x:ROOM.width,y:ROOM.depth},4,'#b3a781',6);this.line(c,{x:ROOM.width,y:0},{x:ROOM.width,y:ROOM.depth},4,'#b3a781',6);
    this.label(c,'DINING',12.8,ROOM.depth-.25);
  }
  drawProp(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,p:PlanProp){
    const r:PlanRect={x:p.x,y:p.y,width:p.width,depth:p.depth};
    if(p.kind==='cupboard'){
      this.box(c,r,p.height,'#b8a17a','#786648',140);
      const f=footprint(p);this.line(c,{x:p.x,y:f.maxY},{x:p.x,y:f.maxY},165,'#e4ce9b',5);
      this.label(c,'SPICES',p.x,p.y,p.height+5);return;
    }
    this.rect(c,{...r,width:r.width+.18,depth:r.depth+.18},1,'#21332635');
    if(p.kind==='table'||p.kind==='dining-counter'){
      for(const dx of [-p.width*.36,p.width*.36])for(const dy of [-p.depth*.32,p.depth*.32])this.box(c,{x:p.x+dx,y:p.y+dy,width:.12,depth:.12},p.height,'#87704b','#4c4834');
      this.box(c,r,p.height,p.kind==='dining-counter'?'#c5a472':'#b29460','#705c3d',p.height-6);
      if(p.kind==='dining-counter')for(const x of [4.4,6,7.6])this.line(c,{x,y:p.y-p.depth/2+.08},{x,y:p.y+p.depth/2-.08},p.height+.1,'#8c704c66',1);
      if(p.communal)this.rect(c,{...r,width:p.width-.5,depth:.25},p.height+.5,'#9ca782');
      return;
    }
    if(p.kind==='chair'||p.kind==='stool'||p.kind==='bench'){
      const seatHeight=seatSurfaceHeight(p.kind);
      for(const dx of [-p.width*.32,p.width*.32])for(const dy of [-p.depth*.3,p.depth*.3])this.box(c,{x:p.x+dx,y:p.y+dy,width:.1,depth:.1},seatHeight,'#8d7952','#4b4935');
      this.box(c,r,seatHeight,p.kind==='bench'?'#899477':'#a48c5d','#686a4d',seatHeight-5);
      if(p.kind!=='stool'){
        const horizontal=p.facing==='north'||p.facing==='south';
        const back={x:p.x+(p.facing==='east'?-p.width/2:p.facing==='west'?p.width/2:0),y:p.y+(p.facing==='south'?-p.depth/2:p.facing==='north'?p.depth/2:0),width:horizontal?p.width:.12,depth:horizontal?.12:p.depth};
        this.box(c,back,p.kind==='bench'?65:47,'#9fa482','#69775b',seatHeight);
      }return;
    }
    if(p.kind==='hood'){this.box(c,r,p.height,'#9ca28a','#657460',p.height-25);return}
    if(p.kind==='trash'){
      this.box(c,r,p.height,'#879383','#4b5d50');
      this.rect(c,{...r,width:r.width*.72,depth:r.depth*.72},p.height+1,'#263a30','#b4bd9b');
      const q=planToWorld({x:p.x,y:p.y+p.depth/2},20);
      c.fillStyle='#d7d0a5';c.font='bold 11px Arial';c.textAlign='center';c.fillText('BIN',q.x,q.y);c.textAlign='start';return;
    }
    this.box(c,r,p.height,p.id==='counter-front'?'#a8afa0':p.kind==='fridge'?'#9ba795':p.kind==='counter'?'#b09c73':p.kind==='heater'?'#5e6d60':'#a9afa0',p.kind==='counter'?'#69785a':'#657561');
    if(p.id==='counter-front')this.drawCounterDevices(c);
    if(p.kind==='range')for(const dx of [-1.15,1.15]){
      const q=planToWorld({x:p.x+dx,y:p.y},p.height+1);c.fillStyle='#2e4335';c.beginPath();c.ellipse(q.x,q.y,22,10,0,0,Math.PI*2);c.fill();
    }
    if(p.kind==='sink')this.rect(c,{...r,width:r.width*.7,depth:r.depth*.75},p.height+1,'#4c675a','#d1d5b8');
    if(p.kind==='fridge'){
      const f=footprint(p);
      const a=planToWorld({x:p.x,y:f.maxY},20),b=planToWorld({x:p.x,y:f.maxY},p.height-10);c.strokeStyle='#55695c';c.lineWidth=3;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
    }
    if(p.kind==='heater')this.box(c,{x:p.x,y:p.y,width:.25,depth:.25},176,'#7b8879','#4c5f50',p.height);
    if(p.label)this.label(c,p.label,p.x,p.y,p.height+3);
  }
  drawCounterDevices(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D){
    const [laptop,register]=COUNTER_DEVICES;
    const {x,y,base}=laptop;
    this.rect(c,{...laptop,width:laptop.width+.08,depth:laptop.depth+.08},base+.1,'#24332a40');
    this.box(c,laptop,base+3,'#7d8984','#495951',base);
    this.rect(c,{x:x+.08,y,width:.29,depth:.53},base+3.1,'#46524b');
    for(const dx of [-.01,.05,.11,.17])this.line(c,{x:x+dx,y:y-.24},{x:x+dx,y:y+.24},base+3.2,'#939e8e',1);
    this.rect(c,{x:x+.28,y,width:.08,depth:.20},base+3.2,'#a1a998');
    const screen=(lo:number,hi:number,halfDepth:number,fill:string,stroke?:string)=>{
      const screenPoint=(height:number,side:number)=>planToWorld({x:x-.23-height*.005,y:y+side},base+3+height);
      this.polygon(c,[screenPoint(lo,-halfDepth),screenPoint(hi,-halfDepth),screenPoint(hi,halfDepth),screenPoint(lo,halfDepth)],fill,stroke);
    };
    screen(0,24,.35,'#43514b','#a3ae9e');
    screen(3,21,.30,this.laptopAwake?'#95b9a7':'#30483f');
    if(this.laptopAwake){
      screen(16,18,.24,'#d9e6ce');
      screen(6,13,.24,'#678e7e');
    }

    const z=register.base;
    this.rect(c,{...register,width:register.width+.08,depth:register.depth+.08},z+.1,'#24332a40');
    this.box(c,register,z+9,'#5f6452','#434c40',z);
    this.line(c,{x:register.x-.19,y:register.y+.30},{x:register.x+.19,y:register.y+.30},z+4,'#ada487',1.5);
    const display={x:register.x-.20,y:register.y,width:.18,depth:.42};
    this.box(c,display,z+20,'#707661','#3c4a40',z+9);
    const faceX=display.x+display.width/2+.01;
    this.polygon(c,[planToWorld({x:faceX,y:display.y-.17},z+17),planToWorld({x:faceX,y:display.y+.17},z+17),
      planToWorld({x:faceX,y:display.y+.17},z+12),planToWorld({x:faceX,y:display.y-.17},z+12)],'#aaba89');
    for(const dx of [.04,.15,.24])for(const dy of [-.14,0,.14]){
      this.rect(c,{x:register.x+dx,y:register.y+dy,width:.065,depth:.09},z+9.1,dx===.24&&dy===.14?'#ba9b64':'#a39f88');
    }
  }
  drawGeometry(c:CanvasRenderingContext2D){
    for(const z of zones)this.rect(c,{x:z.x+z.width/2,y:z.y+z.depth/2,width:z.width,depth:z.depth},1,'#8db69416','#d5d8a480');
    for(const p of props.filter(p=>p.solid))this.rect(c,p,2,'#de8a602b','#edb07b');
    c.strokeStyle='#b8dd8d';c.lineWidth=4;c.beginPath();aisle.forEach((p,i)=>{const q=planToWorld(p,3);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y)});c.stroke();
    for(const s of seats){const p=planToWorld(s.approach,3);c.fillStyle='#d2e6ab';c.beginPath();c.arc(p.x,p.y,4,0,Math.PI*2);c.fill()}
    for(const [name,p] of Object.entries(anchors))this.label(c,name,p.x,p.y,7);
  }
}
