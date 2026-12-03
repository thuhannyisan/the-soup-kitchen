import {MAIN_POTS,BUFFER_SLOTS,FINISHING_STATIONS,WALL_TOOLS,SERVING_SPOTS,TRASH_CAN,COUNTER_DEVICES,anchors} from './RestaurantLayout.js';
import {clearWalk} from './Navigation.js';
import type {WorldPoint} from './worldTypes.js';

export const INTERACTION_REACH=.85;

/** Reach is measured on usable floor, never from the elevated screen-space artwork. */
export function equipmentApproaches(kind:string,id:string):WorldPoint[]{
  if(kind==='tool'){const tool=WALL_TOOLS.find(t=>t.id===id);return tool?[tool.approach]:[];}
  if(['pot','knob','spoon','ladle'].includes(kind)){
    const pot=MAIN_POTS.find(p=>p.id===id);return pot?[{x:pot.x,y:2.7}]:[];
  }
  if(kind==='buffer'){
    const bin=BUFFER_SLOTS.find(p=>p.id===id);return bin?[bin.approach]:[];
  }
  if(kind==='station'){
    const bowl=FINISHING_STATIONS.find(p=>p.id===id);return bowl?[bowl.approach]:[];
  }
  if(kind==='storage'){
    const point=id==='pantry'?anchors.pantryApproach:id==='fridge'?anchors.fridgeApproach:id==='cupboard'?anchors.storageApproach:null;
    return point?[point]:[];
  }
  if(kind==='sink')return [anchors.washApproach];
  if(kind==='trash')return id===TRASH_CAN.id?[TRASH_CAN.approach]:[];
  if(kind==='counter-device'){const device=COUNTER_DEVICES.find(d=>d.id===id);return device?[device.approach]:[];}
  if(kind==='seat'){const spot=SERVING_SPOTS.find(s=>s.id===id);return spot?[spot.approach]:[];}
  return [];
}

export function canUseEquipment(position:WorldPoint,kind:string,id:string){
  return equipmentApproaches(kind,id).some(p=>Math.hypot(position.x-p.x,position.y-p.y)<=INTERACTION_REACH+1e-8&&clearWalk(position,p));
}
