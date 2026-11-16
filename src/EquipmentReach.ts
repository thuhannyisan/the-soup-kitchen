import {MAIN_POTS,BUFFER_SLOTS,FINISHING_STATIONS,WALL_TOOLS,anchors,props,isWalkable} from './RestaurantLayout.js';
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
    const bowl=FINISHING_STATIONS.find(p=>p.id===id);return bowl?[bowl.approach,{x:bowl.x,y:8.05},{x:bowl.x+.65,y:8.05}].filter(p=>isWalkable(p)):[];
  }
  if(kind==='storage'){
    const point=id==='pantry'?anchors.pantryApproach:id==='fridge'?anchors.fridgeApproach:id==='cupboard'?anchors.storageApproach:null;
    return point?[point]:[];
  }
  if(kind==='sink')return [anchors.washApproach,{x:.9,y:5.9}];
  if(kind==='pass'){
    const counter=props.find(p=>p.id==='counter-front')!;
    return [{x:9.8,y:counter.y-1},{x:9.8,y:counter.y+1}];
  }
  return [];
}

export function canUseEquipment(position:WorldPoint,kind:string,id:string){
  return equipmentApproaches(kind,id).some(p=>Math.hypot(position.x-p.x,position.y-p.y)<=INTERACTION_REACH+1e-8&&clearWalk(position,p));
}
