import {MAIN_POTS,FINISHING_STATIONS,BUFFER_SLOTS,SERVING_SPOTS,TRASH_CAN,props,worldToCooking,footprint} from './RestaurantLayout.js';
import {planToWorld} from './IsoGeometry.js';
export const POT={x:632,y:339,rx:74,ry:24};
export function potAt(p){
  return MAIN_POTS.map(pot=>{const q=worldToCooking(p,pot.id);return {...pot,distance:((q.x-POT.x)/100)**2+((q.y-POT.y)/65)**2}}).filter(p=>p.distance<1).sort((a,b)=>a.distance-b.distance)[0]||null;
}
export function pointInPot(p){return !!potAt(p)}
function nearest(p,stations,zoom){return stations.map(s=>({...s,distance:Math.hypot(p.x-s.position.x,p.y-s.position.y)})).filter(s=>s.distance<Math.max(24,20/zoom)).sort((a,b)=>a.distance-b.distance)[0]||null}
function inside(p,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes}return yes}
export function workstationAt(p,zoom=1){
  // The bin is close to bowl 1 in projection; broad overview bowl hit areas
  // must never steal taps on the actual trash-can opening.
  if(Math.hypot(p.x-TRASH_CAN.position.x,p.y-TRASH_CAN.position.y)<24)return {kind:'trash',id:TRASH_CAN.id};
  const pot=potAt(p);if(pot)return {kind:'pot',id:pot.id};
  const bin=nearest(p,BUFFER_SLOTS,zoom);if(bin)return {kind:'buffer',id:bin.id};
  const bowl=nearest(p,FINISHING_STATIONS,zoom);if(bowl)return {kind:'station',id:bowl.id};
  const seat=nearest(p,SERVING_SPOTS,1);if(seat)return {kind:'seat',id:seat.id};
  for(const id of ['cupboard','pantry','fridge']){
    const o=props.find(o=>o.id===id),b=footprint(o);
    const poly=[planToWorld({x:b.minX,y:b.minY},o.height),planToWorld({x:b.maxX,y:b.minY},o.height),planToWorld({x:b.maxX,y:b.maxY},o.height),planToWorld({x:b.maxX,y:b.maxY},id==='cupboard'?140:0),planToWorld({x:b.minX,y:b.maxY},id==='cupboard'?140:0),planToWorld({x:b.minX,y:b.maxY},o.height)];
    if(inside(p,poly))return {kind:'storage',id};
  }
  return null;
}

export class PointerGesture {
  active=null;
  begin(pointerId,id,x,y){if(this.active)return false;this.active={pointerId,id,x,y,dragged:false};return true}
  move(pointerId,x,y){const a=this.active;if(!a||a.pointerId!==pointerId)return null;a.dragged ||= Math.hypot(x-a.x,y-a.y)>7;return a}
  finish(pointerId){if(this.active?.pointerId!==pointerId)return null;const a=this.active;this.active=null;return a}
  cancel(){this.active=null}
}
