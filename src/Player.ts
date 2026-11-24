import {Navigation,clearWalk} from './Navigation.js';
import {planToWorld} from './IsoGeometry.js';
import {drawHeldItem} from './HeldItems.js';
import type {HeldItem} from './HeldItems.js';
import type {WorldPoint} from './worldTypes.js';

/** Plan-space movement is independent of camera position, zoom and rendering. */
export class Player {
  position:WorldPoint={x:4.2,y:5.8};
  navigation=new Navigation(this.position);
  route:WorldPoint[]=[];
  destination:WorldPoint|null=null;
  speed=4;
  heading:WorldPoint={x:1,y:0};
  stride=0;
  get moving(){return this.route.length>0;}
  moveTo(point:WorldPoint){
    const route=this.navigation.path(this.position,point);
    if(!route)return false;
    this.route=route;this.destination={...route[route.length-1]};return true;
  }
  stop(){this.route=[];this.destination=null;}
  handPoint(reducedMotion=false){
    const p=planToWorld(this.position),side=this.heading.x*50-this.heading.y*36<0?-1:1;
    const bob=this.moving&&!reducedMotion?Math.abs(Math.sin(this.stride))*1.7:0;
    return {x:p.x+side*19,y:p.y-37-bob};
  }
  update(seconds:number){
    if(!Number.isFinite(seconds)||seconds<=0)return;
    const frameStart=this.position;
    let remaining=Math.min(seconds,.1)*this.speed;
    while(remaining>0&&this.route.length){
      const next=this.route[0],dx=next.x-this.position.x,dy=next.y-this.position.y,distance=Math.hypot(dx,dy);
      if(distance<1e-8){this.route.shift();continue;}
      const step=Math.min(distance,remaining),heading={x:dx/distance,y:dy/distance};
      const position=step===distance?{...next}:{x:this.position.x+heading.x*step,y:this.position.y+heading.y*step};
      // Finish this frame at a turn if the next step would cut across furniture.
      if(this.position!==frameStart&&!clearWalk(frameStart,position))break;
      this.heading=heading;this.position=position;
      this.stride+=step*7;remaining-=step;
      if(step===distance)this.route.shift();
    }
    if(!this.route.length)this.destination=null;
  }
  drawRoute(c:CanvasRenderingContext2D){
    if(!this.destination)return;
    c.save();c.strokeStyle='#f0d79888';c.lineWidth=2;c.setLineDash([3,9]);c.beginPath();
    const from=planToWorld(this.position,2);c.moveTo(from.x,from.y);
    for(const point of this.route){const p=planToWorld(point,2);c.lineTo(p.x,p.y);}c.stroke();c.setLineDash([]);
    const p=planToWorld(this.destination,3);c.lineWidth=2.5;c.strokeStyle='#f3d394';
    c.beginPath();c.ellipse(p.x,p.y,15,8,0,0,Math.PI*2);c.stroke();c.restore();
  }
  draw(c:CanvasRenderingContext2D,reducedMotion=false,held:HeldItem|null=null,images=new Map<string,HTMLImageElement>(),hideHeld=false){
    const p=planToWorld(this.position),walk=this.moving&&!reducedMotion?Math.sin(this.stride):0;
    const facingX=this.heading.x*50-this.heading.y*36;
    const facingY=this.heading.x*22+this.heading.y*30;
    const heldSide=facingX<0?-1:1;
    const secondBowl=held?.kind==='bowl'?held.secondPortion:undefined;
    c.save();c.translate(p.x,p.y);
    const oval=(x:number,y:number,rx:number,ry:number,color:string)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();};
    oval(0,1,16,8,'#172a2355');
    // Ground ring, shoes and two swinging legs make the footprint easy to read.
    c.strokeStyle='#efcf8c99';c.lineWidth=1.5;c.beginPath();c.ellipse(0,0,18,10,0,0,Math.PI*2);c.stroke();
    for(const side of [-1,1]){
      const leg=side*walk*5;
      c.strokeStyle='#394539';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(side*6,-25);c.lineTo(side*7+leg,-6-Math.max(0,side*walk)*3);c.stroke();
      oval(side*7+leg,-3-Math.max(0,side*walk)*3,7,4,'#33382d');
    }
    const bob=Math.abs(walk)*1.7;c.translate(0,-bob);
    // Plain shirt and apron; this is a replaceable model, not a final character design.
    c.fillStyle='#dbcca6';c.beginPath();c.moveTo(-13,-58);c.quadraticCurveTo(0,-64,13,-58);c.lineTo(14,-28);c.quadraticCurveTo(0,-20,-14,-28);c.closePath();c.fill();
    for(const side of [-1,1]){
      const y=secondBowl||(held&&side===heldSide)?-40:-34+side*walk*5;
      c.strokeStyle='#dbcca6';c.lineWidth=8;c.beginPath();c.moveTo(side*12,-54);c.lineTo(side*17,y);c.stroke();
      oval(side*17,y+3,4,5,'#ba8961');
    }
    c.fillStyle='#6d8067';c.beginPath();c.moveTo(-8,-55);c.lineTo(8,-55);c.lineTo(12,-27);c.quadraticCurveTo(0,-22,-12,-27);c.closePath();c.fill();
    c.strokeStyle='#bac49c';c.lineWidth=2;c.beginPath();c.moveTo(-7,-55);c.lineTo(-9,-60);c.moveTo(7,-55);c.lineTo(9,-60);c.moveTo(-6,-39);c.lineTo(6,-39);c.stroke();
    oval(0,-65,5,6,'#ba8961');oval(0,-75,11,13,'#ce9e74');
    oval(-1,-83,12,7,'#494334');oval(-5,-78,7,7,'#494334');
    if(facingY>0){oval(facingX>0?5:0,-75,1.2,1.5,'#393d30');oval(facingX>0?9:-5,-75,1.2,1.5,'#393d30');}
    oval(0,-88,12,4,'#e8d9b7');
    if(held&&!hideHeld){c.save();c.translate(heldSide*19,-37);drawHeldItem(c,held,images);c.restore();}
    if(secondBowl&&!hideHeld){
      c.save();c.translate(-heldSide*19,-37);
      drawHeldItem(c,{kind:'bowl',portion:secondBowl},images);
      c.restore();
    }
    c.restore();
  }
}
