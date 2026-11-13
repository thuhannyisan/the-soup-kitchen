import {planToWorld} from './IsoGeometry.js';
import type {WorldPoint} from './worldTypes.js';

export type PlanRect={x:number;y:number;width:number;depth:number};
export type PlanProp=PlanRect & {
  id:string;kind:'table'|'chair'|'bench'|'stool'|'counter'|'fridge'|'sink'|'range'|'storage'|'hood'|'heater';
  height:number;zone:string;solid:boolean;facing?:'north'|'south'|'east'|'west';label?:string;communal?:boolean;
};
export type Seat={id:string;tableId:string;position:WorldPoint;approach:WorldPoint;facing:string};

export const ROOM={width:26,depth:14,wallHeight:145,entrance:{left:11.8,right:14.2}};
export const WORLD_BOUNDS={x:100,y:0,width:1900,height:1250};
export const WORLD_SIZE={width:2100,height:1350};
export const NAV_RADIUS=.28;
export const zones=[
  {id:'kitchen',label:'KITCHEN',x:0,y:0,width:11,depth:6.1},
  {id:'entrance',label:'ENTRANCE',x:11.8,y:0,width:2.4,depth:4},
  {id:'booths',label:'BOOTHS',x:14.5,y:.6,width:11,depth:3.4},
  {id:'communal',label:'COMMUNAL',x:12,y:4.5,width:11,depth:4.5},
  {id:'regular',label:'DINING',x:.7,y:9.1,width:24.6,depth:4.7}
];
export const props:PlanProp[]=[];
export const seats:Seat[]=[];
function prop(id:string,kind:PlanProp['kind'],x:number,y:number,width:number,depth:number,height:number,zone:string,extra:Partial<PlanProp>={}){
  const p:PlanProp={id,kind,x,y,width,depth,height,zone,solid:true,...extra};props.push(p);return p;
}
function seat(id:string,tableId:string,x:number,y:number,facing:'north'|'south'|'east'|'west',kind:PlanProp['kind']='chair'){
  prop(id,kind,x,y,kind==='bench'?.65:.8,kind==='bench'?1.85:.8,kind==='stool'?40:46,tableId.startsWith('booth')?'booths':tableId==='counter-front'?'counter':'dining',{facing});
  // Side approaches avoid forcing a future customer through the table or wall.
  const approach={x:x+(facing==='north'||facing==='south'?.86:0),y:y+(facing==='east'||facing==='west'?(kind==='bench'?1.4:.9):0)};
  seats.push({id,tableId,position:{x,y},approach,facing});
}

// Upper-left work area. The L-shaped boundary has a deliberate 1.3-unit side opening.
prop('fridge','fridge',2.45,1.65,1.75,2.3,132,'kitchen',{label:'COLD'});
prop('wash','sink',.95,3.1,1.1,2.0,58,'kitchen');
prop('range','range',6,1.7,3.1,1.65,64,'kitchen');
prop('hood','hood',6,.65,3.3,.5,175,'kitchen',{solid:false});
prop('back-prep','storage',9,1.7,2.3,1.7,62,'kitchen');
prop('counter-front','counter',5.25,5.6,10.5,1,62,'counter');
prop('counter-return','counter',10.7,2.05,.6,4.1,92,'counter');
for(const [i,x] of [3.6,5.2,6.8,8.4].entries())seat(`stool-${i+1}`,'counter-front',x,6.75,'north','stool');

// Three opposing-bench booths along the upper-right wall.
for(const [i,x] of [16.2,19.7,23.2].entries()){
  const id=`booth-${i+1}`;prop(id,'table',x,2.35,1.55,1.55,53,'booths');
  seat(`${id}-left`,id,x-1.18,2.35,'east','bench');seat(`${id}-right`,id,x+1.18,2.35,'west','bench');
}
prop('communal','table',17.5,6.7,7.6,1.8,55,'communal',{communal:true});
for(const [i,x] of [14.6,16.55,18.5,20.45].entries()){
  seat(`communal-n-${i+1}`,'communal',x,5.1,'south');seat(`communal-s-${i+1}`,'communal',x,8.3,'north');
}
seat('communal-west','communal',12.85,6.7,'east');seat('communal-east','communal',22.15,6.7,'west');
for(const [i,x] of [3.5,9.8,16.1,22.4].entries()){
  const id=`regular-${i+1}`;prop(id,'table',x,11.6,2.2,2.2,53,'regular');
  seat(`${id}-n`,id,x,9.95,'south');seat(`${id}-s`,id,x,13.25,'north');
  seat(`${id}-w`,id,x-1.65,11.6,'east');seat(`${id}-e`,id,x+1.65,11.6,'west');
}
prop('wall-heater','heater',25.1,6.4,1.0,1.15,73,'wall',{label:'HEATER'});

export const windows=[
  ...[16.2,19.7,23.2].map(x=>({edge:'north',at:x,span:1.7})),
  ...[6.1,8.5,10.9].map(at=>({edge:'west',at,span:1.4})),
  ...[5.8,8.1,10.5].map(at=>({edge:'east',at,span:1.4})),
  ...[2.8,7,11.2,15.4,19.6,23.8].map(at=>({edge:'south',at,span:1.7}))
];
export const anchors={entrance:{x:13,y:.9},pickup:{x:9.5,y:6.85},kitchenPassage:{x:11.15,y:4.7},rangeApproach:{x:6,y:3.2},prepApproach:{x:6,y:4.45},fridgeApproach:{x:2.45,y:3.4},washApproach:{x:2.3,y:3.3},storageApproach:{x:9,y:3.2}};
export const aisle=[anchors.entrance,{x:12,y:4.7},{x:11.6,y:8.95},{x:2,y:9.1}];

// Existing pot effects keep their local coordinates; one transform places them on the range.
const rangeFloor=planToWorld({x:6,y:1.7});
export const COOKING_POSITION={x:rangeFloor.x,y:rangeFloor.y-160};
export const COOKING_SCALE=.8;
export const COOKING_TRANSFORM={x:COOKING_POSITION.x-632*COOKING_SCALE,y:COOKING_POSITION.y-339*COOKING_SCALE,scale:COOKING_SCALE};
export function cookingToWorld(p:WorldPoint):WorldPoint{return {x:COOKING_TRANSFORM.x+p.x*COOKING_SCALE,y:COOKING_TRANSFORM.y+p.y*COOKING_SCALE}}
export function worldToCooking(p:WorldPoint):WorldPoint{return {x:(p.x-COOKING_TRANSFORM.x)/COOKING_SCALE,y:(p.y-COOKING_TRANSFORM.y)/COOKING_SCALE}}
export const ingredientPositions=['onion','carrot','mushroom','tomato','herbs'].map((id,i)=>({id,...planToWorld({x:3.2+i*1.3,y:5.45},64)}));
export const KITCHEN_VIEW={center:{x:820,y:310},width:850,height:660};

export function footprint(p:PlanRect){return {minX:p.x-p.width/2,maxX:p.x+p.width/2,minY:p.y-p.depth/2,maxY:p.y+p.depth/2}}
export function isWalkable(p:WorldPoint,radius=NAV_RADIUS){
  if(p.x<radius||p.x>ROOM.width-radius||p.y<radius||p.y>ROOM.depth-radius)return false;
  return !props.some(o=>{if(!o.solid)return false;const b=footprint(o);return p.x>b.minX-radius&&p.x<b.maxX+radius&&p.y>b.minY-radius&&p.y<b.maxY+radius});
}
export const restaurantLayout={room:ROOM,zones,props,seats,windows,anchors,aisle,
  entrance:planToWorld(anchors.entrance),pickup:planToWorld(anchors.pickup),kitchenPassage:planToWorld(anchors.kitchenPassage),
  floor:[{x:0,y:0},{x:26,y:0},{x:26,y:14},{x:0,y:14}].map(p=>planToWorld(p))};
