import {Navigation} from './Navigation.js';
import {anchors,seats} from './RestaurantLayout.js';
import {planToWorld} from './IsoGeometry.js';
import type {Seat} from './RestaurantLayout.js';
import type {KitchenWorkspace} from './KitchenWorkspace.js';
import type {WorldPoint} from './worldTypes.js';

export type Customer={id:string;seat:Seat;position:WorldPoint;route:WorldPoint[];phase:'walking'|'sitting'|'seated';stride:number;sit:number;style:number};
export const ARRIVAL_INTERVAL={min:3,max:8};
const customerDirections={north:{x:0,y:-1},south:{x:0,y:1},east:{x:1,y:0},west:{x:-1,y:0}};
const customerClothes=['#718a85','#b38361','#8c7894','#a39b65','#687da0','#a56f6b'];

/** One arrival uses the aisles at a time; seats are reserved before entering.
 * The next randomized countdown starts after seating, so no two guests can
 * cross paths or deadlock. Chair footprints protect already seated guests. */
export class Customers {
  guests:Customer[]=[];
  navigation:Navigation;
  untilArrival:number;
  workspace:KitchenWorkspace;
  random:()=>number;
  constructor(workspace:KitchenWorkspace,random= Math.random,navigation=new Navigation(anchors.entrance)){
    this.workspace=workspace;this.random=random;this.navigation=navigation;this.untilArrival=this.interval();
  }
  interval(){return ARRIVAL_INTERVAL.min+this.random()*(ARRIVAL_INTERVAL.max-ARRIVAL_INTERVAL.min);}
  arrive(){
    if(this.guests.some(g=>g.phase!=='seated'))return false;
    const free=seats.filter(s=>{const place=this.workspace.diningSpots.find(p=>p.id===s.id)!;return !place.customerId&&!place.portion&&!this.guests.some(g=>g.seat.id===s.id);});
    if(!free.length)return false;
    // Try each free seat once if a later layout edit makes one unreachable.
    while(free.length){
      const [seat]=free.splice(Math.min(free.length-1,Math.floor(this.random()*free.length)),1);
      const route=this.navigation.path(anchors.entrance,seat.approach);if(!route)continue;
      this.guests.push({id:`customer-${this.guests.length+1}`,seat,position:{...anchors.entrance},route,phase:'walking',stride:0,sit:0,style:Math.floor(this.random()*customerClothes.length)});
      return true;
    }
    return false;
  }
  update(seconds:number){
    if(!Number.isFinite(seconds)||seconds<=0)return false;
    let changed=false;const remaining=Math.min(seconds,.1);
    const guest=this.guests.find(g=>g.phase!=='seated');
    if(!guest){
      this.untilArrival-=remaining;
      if(this.untilArrival<=0){this.arrive();this.untilArrival=this.interval();}
      return false;
    }
    if(guest.phase==='walking'){
      let travel=remaining*2.5;
      while(travel>0&&guest.route.length){
        const target=guest.route[0],dx=target.x-guest.position.x,dy=target.y-guest.position.y,d=Math.hypot(dx,dy);
        if(d<1e-8){guest.route.shift();continue;}
        const step=Math.min(travel,d);guest.position={x:guest.position.x+dx/d*step,y:guest.position.y+dy/d*step};guest.stride+=step*7;travel-=step;
        if(step===d){guest.position={...target};guest.route.shift();}
      }
      if(!guest.route.length)guest.phase='sitting';
    }else{
      guest.sit=Math.min(1,guest.sit+remaining/.65);
      const t=guest.sit*guest.sit*(3-2*guest.sit),a=guest.seat.approach,b=guest.seat.position;
      guest.position={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
      if(guest.sit===1){
        guest.phase='seated';guest.position={...b};
        this.workspace.diningSpots.find(s=>s.id===guest.seat.id)!.customerId=guest.id;
        this.untilArrival=this.interval();changed=true;
      }
    }
    return changed;
  }
  draw(c:CanvasRenderingContext2D,g:Customer,reducedMotion=false){
    const p=planToWorld(g.position),sitting=g.phase!=='walking',t=sitting?g.sit:0;
    const walk=!sitting&&!reducedMotion?Math.sin(g.stride):0,direction=customerDirections[g.seat.facing as keyof typeof customerDirections];
    const f=planToWorld(direction),o=planToWorld({x:0,y:0}),dx=(f.x-o.x)*.2,dy=(f.y-o.y)*.2;
    const oval=(x:number,y:number,rx:number,ry:number,color:string)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
    c.save();c.translate(p.x,p.y);oval(0,1,14,7,'#172a2344');
    c.lineCap='round';
    for(const side of [-1,1]){
      c.strokeStyle='#444c43';c.lineWidth=7;c.beginPath();c.moveTo(side*5,-26-t*2);c.lineTo(side*6+dx*t,-14+dy*t);c.lineTo(side*6+dx*t+side*walk*4,-3+dy*t);c.stroke();
      oval(side*6+dx*t+side*walk*4,-2+dy*t,6,3,'#363b32');
    }
    c.translate(0,-Math.abs(walk)*1.4-t*5);
    c.fillStyle=customerClothes[g.style];c.beginPath();c.moveTo(-11,-56);c.quadraticCurveTo(0,-62,11,-56);c.lineTo(12,-29);c.quadraticCurveTo(0,-23,-12,-29);c.closePath();c.fill();
    for(const side of [-1,1]){
      c.strokeStyle=customerClothes[g.style];c.lineWidth=7;c.beginPath();c.moveTo(side*10,-53);c.lineTo(side*14+dx*t,-34+dy*t+side*walk*4);c.stroke();
      oval(side*14+dx*t,-33+dy*t+side*walk*4,3.5,4,'#c49773');
    }
    oval(0,-63,4,5,'#c49773');oval(0,-74,10,12,['#c49773','#a97a57','#dbb48e'][g.style%3]);
    oval(-1,-82,11,6,['#494237','#615448','#343a35'][g.style%3]);
    if(!sitting||dy>0){oval(dx>=0?3:-3,-74,1,1.3,'#393a31');oval(dx>=0?7:-7,-74,1,1.3,'#393a31');}
    c.restore();
  }
}
