import {Navigation} from './Navigation.js';
import {anchors,seats,props,ROOM,NAV_RADIUS,seatSurfaceHeight} from './RestaurantLayout.js';
import {planToWorld} from './IsoGeometry.js';
import {ServiceClock,SERVICE_DAY,arrivalDelay} from './ServiceClock.js';
import type {Seat} from './RestaurantLayout.js';
import type {KitchenWorkspace} from './KitchenWorkspace.js';
import type {WorldPoint} from './worldTypes.js';

export type Customer={id:string;partyId:string;seat:Seat;position:WorldPoint;route:WorldPoint[];phase:'queued'|'entering'|'walking'|'sitting'|'seated'|'ready-to-leave'|'standing'|'leaving'|'exiting'|'gone';stride:number;sit:number;style:number};
export const DINING_MINUTES=45;
const doorwayInside=ROOM.top+NAV_RADIUS;
export type Party={id:string;size:number;tableId:string;arrivedAt:number;customerIds:string[];diningStartedAt:number|null};
export const PARTY_WEIGHTS=[{size:1,weight:.45},{size:2,weight:.35},{size:3,weight:.13},{size:4,weight:.07}];
export function partySize(random=Math.random){let r=random();for(const p of PARTY_WEIGHTS){r-=p.weight;if(r<0)return p.size;}return 4;}
const customerDirections={north:{x:0,y:-1},south:{x:0,y:1},east:{x:1,y:0},west:{x:-1,y:0}};
const customerClothes=['#718a85','#b38361','#8c7894','#a39b65','#687da0','#a56f6b'];

/** A party reserves its entire table atomically. Members arrive in one event
 * and file through the entrance, keeping the aisles collision-free. Arrival
 * scheduling runs on the service clock independently of seating duration. */
export class Customers {
  guests:Customer[]=[];
  // The room has no exterior floor. Keep the off-scene waiting line out of
  // both rendering and furniture depth sorting until a guest steps inside.
  get visibleGuests(){return this.guests.filter(g=>g.phase!=='queued'&&g.phase!=='gone'&&g.position.y>=doorwayInside);}
  navigation:Navigation;
  parties:Party[]=[];
  clock:ServiceClock;
  nextArrival=SERVICE_DAY.open;
  lastArrival:number|null=null;
  scheduledRush=false;
  tableClaims=new Map<string,string>();
  workspace:KitchenWorkspace;
  random:()=>number;
  constructor(workspace:KitchenWorkspace,random= Math.random,navigation=new Navigation(anchors.entrance),clock=new ServiceClock()){
    this.workspace=workspace;this.random=random;this.navigation=navigation;this.clock=clock;
    this.workspace.serviceMinute=()=>this.clock.timelineMinutes;
  }
  schedule(){
    const now=this.clock.minutes;let due=now+arrivalDelay(now,this.random);
    if(!this.clock.rush&&this.lastArrival!==null)due=Math.max(due,this.lastArrival+5);
    if(this.lastArrival!==null&&this.lastArrival+60>=now-1e-7)due=Math.min(due,Math.max(now,this.lastArrival+60));
    this.nextArrival=due;this.scheduledRush=this.clock.rush;
  }
  arrive(size=partySize(this.random)){
    if(!this.clock.open||![1,2,3,4].includes(size))return false;
    // Each counter chair is an independent single place; dining tables belong
    // exclusively to one party, including unused chairs on that table.
    const groups=new Map<string,Seat[]>();
    for(const seat of seats){const key=seat.tableId==='customer-counter'?seat.id:seat.tableId;groups.set(key,[...(groups.get(key)||[]),seat]);}
    let options=[...groups].filter(([key,places])=>!this.tableClaims.has(key)&&places.length>=size&&places.every(s=>{const p=this.workspace.diningSpots.find(p=>p.id===s.id)!;return !p.customerId&&!p.portion;}));
    // Prefer a table that fits, preserving larger tables for bigger parties.
    if(options.length){const capacity=Math.min(...options.map(([,s])=>s.length));options=options.filter(([,s])=>s.length===capacity);}
    while(options.length){
      const [[key,places]]=options.splice(Math.min(options.length-1,Math.floor(this.random()*options.length)),1);
      const available=[...places],chosen:Seat[]=[];
      while(chosen.length<size){const [seat]=available.splice(Math.min(available.length-1,Math.floor(this.random()*available.length)),1);chosen.push(seat);}
      const routes=chosen.map(s=>this.navigation.path(anchors.entrance,s.approach));if(routes.some(r=>!r))continue;
      const party:Party={id:`party-${this.parties.length+1}`,size,tableId:key,arrivedAt:this.clock.minutes,customerIds:[],diningStartedAt:null};
      this.tableClaims.set(key,party.id);
      let queueY=Math.min(ROOM.top-.5,...this.guests.filter(g=>g.phase==='queued'||g.phase==='entering').map(g=>g.position.y-.8));
      for(const [i,seat] of chosen.entries()){
        const id=`customer-${this.guests.length+1}`;party.customerIds.push(id);
        this.guests.push({id,partyId:party.id,seat,position:{x:anchors.entrance.x,y:queueY},route:routes[i]!,phase:'queued',stride:0,sit:0,style:Math.floor(this.random()*customerClothes.length)});queueY-=.8;
      }
      this.parties.push(party);this.lastArrival=this.clock.minutes;return true;
    }
    return false;
  }
  update(seconds:number){
    if(!Number.isFinite(seconds)||seconds<=0)return false;
    let changed=false;
    // Substeps preserve navigation and arrival timing even on slower frames.
    for(let left=seconds;left>1e-8;left-=.1)changed=this.step(Math.min(left,.1))||changed;
    return changed;
  }
  step(remaining:number){
    this.clock.update(remaining);
    if(this.clock.open){
      if(this.clock.rush!==this.scheduledRush)this.schedule();
      if(this.clock.minutes+1e-7>=this.nextArrival){this.arrive();this.schedule();}
    }
    let changed=false;
    for(const party of this.parties){
      const members=this.guests.filter(g=>g.partyId===party.id);
      if(!members.some(g=>g.phase==='seated'))continue;
      if(party.diningStartedAt===null){
        const spots=members.map(g=>this.workspace.diningSpots.find(s=>s.id===g.seat.id)!);
        if(members.length===party.size&&spots.every((spot,i)=>spot.customerId===members[i].id&&spot.servedAt!==null)){
          // Latch the last successful serving before departures clear individual
          // places. Spare chairs on a party's table do not count as members.
          party.diningStartedAt=Math.max(...spots.map(spot=>spot.servedAt!));
        }
      }
      if(party.diningStartedAt!==null&&this.clock.timelineMinutes-party.diningStartedAt>=DINING_MINUTES-1e-7){
        for(const g of members)if(g.phase==='seated'){g.phase='ready-to-leave';changed=true;}
      }
    }
    // Each party finishes together; departures and arrivals share a clear aisle
    // so members walk out in a line without overlapping each other.
    let guest=this.guests.find(g=>['entering','walking','sitting','standing','leaving','exiting'].includes(g.phase));
    if(!guest){
      const finished=this.guests.find(g=>g.phase==='ready-to-leave');
      if(finished){
        const route=this.navigation.path(finished.seat.approach,anchors.entrance);
        if(route){finished.route=route;finished.phase='standing';guest=finished;}
      }
    }
    guest ||= this.guests.find(g=>g.phase==='queued');
    if(!guest)return changed;
    if(guest.phase==='queued')guest.phase='entering';
    if(guest.phase==='entering'){
      const step=Math.min(remaining*2.5,anchors.entrance.y-guest.position.y);
      guest.position.y+=step;guest.stride+=step*7;
      if(guest.position.y>=anchors.entrance.y-1e-8){guest.position={...anchors.entrance};guest.phase='walking';}
      return changed;
    }
    if(guest.phase==='standing'){
      guest.sit=Math.max(0,guest.sit-remaining/.65);
      const t=guest.sit*guest.sit*(3-2*guest.sit),a=guest.seat.approach,b=guest.seat.position;
      guest.position={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
      if(guest.sit===0){
        guest.phase='leaving';guest.position={...a};
        const spot=this.workspace.diningSpots.find(s=>s.id===guest!.seat.id)!;
        if(spot.customerId===guest.id){spot.customerId=null;spot.portion=null;spot.servedAt=null;}
        changed=true;
      }
      return changed;
    }
    if(guest.phase==='exiting'){
      guest.position.y=Math.max(doorwayInside,guest.position.y-remaining*2.5);guest.stride+=remaining*2.5*7;
      if(guest.position.y<=doorwayInside){
        guest.phase='gone';changed=true;
        const party=this.parties.find(p=>p.id===guest!.partyId)!;
        if(party.customerIds.every(id=>this.guests.some(g=>g.id===id&&g.phase==='gone'))&&this.tableClaims.get(party.tableId)===party.id)this.tableClaims.delete(party.tableId);
      }
      return changed;
    }
    if(guest.phase==='walking'||guest.phase==='leaving'){
      let travel=remaining*2.5;
      while(travel>0&&guest.route.length){
        const target=guest.route[0],dx=target.x-guest.position.x,dy=target.y-guest.position.y,d=Math.hypot(dx,dy);
        if(d<1e-8){guest.route.shift();continue;}
        const step=Math.min(travel,d);guest.position={x:guest.position.x+dx/d*step,y:guest.position.y+dy/d*step};guest.stride+=step*7;travel-=step;
        if(step===d){guest.position={...target};guest.route.shift();}
      }
      if(!guest.route.length)guest.phase=guest.phase==='leaving'?'exiting':'sitting';
    }else{
      guest.sit=Math.min(1,guest.sit+remaining/.65);
      const t=guest.sit*guest.sit*(3-2*guest.sit),a=guest.seat.approach,b=guest.seat.position;
      guest.position={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
      if(guest.sit===1){
        guest.phase='seated';guest.position={...b};
        this.workspace.diningSpots.find(s=>s.id===guest.seat.id)!.customerId=guest.id;
        changed=true;
      }
    }
    return changed;
  }
  draw(c:CanvasRenderingContext2D,g:Customer,reducedMotion=false){
    if(g.phase==='queued'||g.phase==='gone'||g.position.y<doorwayInside)return;
    const p=planToWorld(g.position),sitting=['sitting','seated','ready-to-leave','standing'].includes(g.phase),t=sitting?g.sit:0;
    const walk=!sitting&&!reducedMotion?Math.sin(g.stride):0,direction=customerDirections[g.seat.facing as keyof typeof customerDirections];
    const f=planToWorld(direction),o=planToWorld({x:0,y:0}),dx=(f.x-o.x)*.35,dy=(f.y-o.y)*.35;
    const surface=seatSurfaceHeight(props.find(p=>p.id===g.seat.id)!.kind);
    const hip=27+(surface-27)*t,shoulder=hip+31+3*t,head=hip+47+6*t;
    const oval=(x:number,y:number,rx:number,ry:number,color:string)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
    c.save();c.translate(p.x,p.y);oval(0,1,14,7,'#172a2344');
    c.lineCap='round';
    for(const side of [-1,1]){
      const knee=14+(surface-3-14)*t;
      c.strokeStyle='#444c43';c.lineWidth=7;c.beginPath();c.moveTo(side*5,-hip);c.lineTo(side*6+dx*t,-knee+dy*t);c.lineTo(side*6+dx*t+side*walk*4,-3+dy*t);c.stroke();
      oval(side*6+dx*t+side*walk*4,-2+dy*t,6,3,'#363b32');
    }
    c.translate(0,-Math.abs(walk)*1.4);
    c.fillStyle=customerClothes[g.style];c.beginPath();c.moveTo(-11,-shoulder);c.quadraticCurveTo(0,-shoulder-6,11,-shoulder);c.lineTo(12,-hip);c.quadraticCurveTo(0,-hip+3,-12,-hip);c.closePath();c.fill();
    for(const side of [-1,1]){
      c.strokeStyle=customerClothes[g.style];c.lineWidth=7;c.beginPath();c.moveTo(side*10,-shoulder+3);c.lineTo(side*14+dx*t*.5,-hip-12+dy*t+side*walk*4);c.stroke();
      oval(side*14+dx*t*.5,-hip-11+dy*t+side*walk*4,3.5,4,'#c49773');
    }
    oval(0,-head+11,4,5,'#c49773');oval(0,-head,10,12,['#c49773','#a97a57','#dbb48e'][g.style%3]);
    oval(-1,-head-8,11,6,['#494237','#615448','#343a35'][g.style%3]);
    if(!sitting||dy>0){oval(dx>=0?3:-3,-head,1,1.3,'#393a31');oval(dx>=0?7:-7,-head,1,1.3,'#393a31');}
    c.restore();
  }
}
