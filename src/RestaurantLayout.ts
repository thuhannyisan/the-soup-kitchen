import {planToWorld} from './IsoGeometry.js';
import type {WorldPoint} from './worldTypes.js';

export type PlanRect={x:number;y:number;width:number;depth:number};
export type PlanProp=PlanRect & {
  id:string;kind:'table'|'dining-counter'|'chair'|'bench'|'stool'|'counter'|'fridge'|'sink'|'range'|'storage'|'hood'|'heater'|'cupboard'|'trash';
  height:number;zone:string;solid:boolean;facing?:'north'|'south'|'east'|'west';label?:string;communal?:boolean;
};
export type Seat={id:string;tableId:string;position:WorldPoint;approach:WorldPoint;facing:string;capacity:1};
export function seatSurfaceHeight(kind:PlanProp['kind']){return kind==='bench'?29:kind==='stool'?39:28;}

export const ROOM={width:27.75,depth:17.0625,wallHeight:145,entrance:{left:11.8,right:14.2}};
export const INTERIOR_OUTLINE=[
  planToWorld({x:0,y:0},ROOM.wallHeight),
  planToWorld({x:ROOM.width,y:0},ROOM.wallHeight),
  planToWorld({x:ROOM.width,y:0}),
  planToWorld({x:ROOM.width,y:ROOM.depth}),
  planToWorld({x:0,y:ROOM.depth}),
  planToWorld({x:0,y:ROOM.depth},ROOM.wallHeight),
];
const [,,rightCorner,frontCorner,leftCorner]=INTERIOR_OUTLINE;
export const WORLD_BOUNDS={x:leftCorner.x-34,y:0,
  width:Math.ceil(rightCorner.x-leftCorner.x+84),height:Math.ceil(frontCorner.y+68)};
export const WORLD_SIZE={width:Math.ceil(WORLD_BOUNDS.x+WORLD_BOUNDS.width+100),height:WORLD_BOUNDS.height+50};
export const NAV_RADIUS=.28;
export const CUSTOMER_SPACE={x:1.5,y:10.35,width:8.4,depth:.7};
export const SINGLE_CHAIR_X=[3.6,5.2,6.8,8.4];
export const zones=[
  {id:'kitchen',label:'KITCHEN',x:0,y:0,width:11,depth:7.6},
  {id:'entrance',label:'ENTRANCE',x:11.8,y:0,width:2.4,depth:4},
  {id:'booths',label:'BOOTHS',x:14.5,y:.6,width:11,depth:3.4},
  {id:'communal',label:'COMMUNAL',x:12,y:4.5,width:11,depth:4.5},
  {id:'regular',label:'DINING',x:.7,y:11.1,width:24.6,depth:4.7},
  {id:'counter-dining',label:'CUSTOMER COUNTER',x:0,y:7.6,width:10.5,depth:2.4},
  {id:'collection',label:'COUNTER AISLE',...CUSTOMER_SPACE}
];
export const props:PlanProp[]=[];
export const seats:Seat[]=[];
function prop(id:string,kind:PlanProp['kind'],x:number,y:number,width:number,depth:number,height:number,zone:string,extra:Partial<PlanProp>={}){
  const p:PlanProp={id,kind,x,y,width,depth,height,zone,solid:true,...extra};props.push(p);return p;
}
function seat(id:string,tableId:string,x:number,y:number,facing:'north'|'south'|'east'|'west',kind:PlanProp['kind']='chair'){
  prop(id,kind,x,y,kind==='bench'?.65:.8,kind==='bench'?1.85:.8,kind==='stool'?40:46,tableId.startsWith('booth')?'booths':tableId==='customer-counter'?'counter-dining':tableId==='counter-front'?'counter':'dining',{facing});
  // Side approaches avoid forcing a future customer through the table or wall.
  const approach={x:x+(facing==='north'||facing==='south'?.86:0),y:y+(facing==='east'||facing==='west'?(kind==='bench'?1.4:.9):0)};
  seats.push({id,tableId,position:{x,y},approach,facing,capacity:1});
}

// Deeper work area: two generous aisles and an open route into the dining room.
prop('fridge','fridge',3.2,1.65,1.5,2.3,132,'kitchen',{label:'COLD'});
prop('wash','sink',.9,4,1.1,1.4,58,'kitchen');
prop('trash','trash',.6,5.95,.7,.7,40,'kitchen');
prop('range','range',6.5,1.25,4.6,1.8,64,'kitchen');
prop('hood','hood',6.5,.55,4.7,.45,175,'kitchen',{solid:false});
prop('back-prep','storage',9.6,1.15,1.25,1.7,62,'kitchen',{label:'PREP'});
prop('pantry','storage',.85,.95,1.35,1.4,112,'kitchen',{label:'PANTRY'});
prop('cupboard','cupboard',9.6,1.7,1.8,1.2,185,'kitchen',{solid:false,label:'SPICES'});
prop('buffer-rack','counter',6.7,4.65,4.1,1.8,58,'kitchen');
const finishingCounter=prop('counter-front','counter',5.25,7.1,10.5,1,62,'kitchen');
export const COUNTER_DEVICES=[
  {id:'laptop',label:'Laptop',x:.47,y:7.05,width:.70,depth:.70,hitHeight:73,approach:{x:1.30,y:6.10}},
  {id:'register',label:'Cash register',x:1.20,y:7.25,width:.62,depth:.60,hitHeight:71,approach:{x:1.63,y:6.13}}
].map(device=>({...device,base:finishingCounter.height,position:planToWorld(device,device.hitHeight)}));
prop('customer-counter','dining-counter',5.25,8.2,10.5,1.2,53,'counter-dining');
prop('counter-return','counter',10.7,2.65,.6,5.3,92,'counter');
// Customer chairs face an empty eating ledge, separate from the kitchen finishing worktop.
for(const [i,x] of SINGLE_CHAIR_X.entries())seat(`counter-chair-${i+1}`,'customer-counter',x,9.55,'north');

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
  const id=`regular-${i+1}`;prop(id,'table',x,13.6,2.2,2.2,53,'regular');
  seat(`${id}-n`,id,x,11.95,'south');seat(`${id}-s`,id,x,15.25,'north');
  seat(`${id}-w`,id,x-1.65,13.6,'east');seat(`${id}-e`,id,x+1.65,13.6,'west');
}
prop('wall-heater','heater',25.1,6.4,1.0,1.15,73,'wall',{label:'HEATER'});

// One place setting per seat, on the table edge directly in its facing direction.
// The player's working position is beside the chair, never inside a table/chair.
export const SERVING_SPOTS=seats.map((s,index)=>{
  const table=props.find(p=>p.id===s.tableId)!,b=footprint(table),inset=.32;
  const clamp=(v:number,min:number,max:number)=>Math.max(min+inset,Math.min(max-inset,v));
  const x=s.facing==='east'?b.minX+inset:s.facing==='west'?b.maxX-inset:clamp(s.position.x,b.minX,b.maxX);
  const y=s.facing==='south'?b.minY+inset:s.facing==='north'?b.maxY-inset:clamp(s.position.y,b.minY,b.maxY);
  return {id:s.id,seatId:s.id,tableId:s.tableId,label:`Seat ${index+1}`,number:index+1,x,y,
    position:planToWorld({x,y},table.height+8),approach:s.approach};
});
export const TRASH_CAN={id:'trash',position:planToWorld(props.find(p=>p.id==='trash')!,40),approach:{x:1.4,y:5.95}};

export const windows=[
  ...[16.2,19.7,23.2].map(x=>({edge:'north',at:x,span:1.7})),
  ...[6.1,8.5,10.9].map(at=>({edge:'west',at,span:1.4})),
  ...[5.8,8.1,10.5].map(at=>({edge:'east',at,span:1.4})),
  ...[2.8,7,11.2,15.4,19.6,23.8].map(at=>({edge:'south',at,span:1.7}))
];
export const anchors={entrance:{x:13,y:.9},pickup:{x:11.4,y:8.2},kitchenPassage:{x:11.15,y:6.1},rangeApproach:{x:6.3,y:3.1},prepApproach:{x:6,y:6.1},pantryApproach:{x:1,y:2.35},bufferApproach:{x:6.7,y:6.1},finishingApproach:{x:5.4,y:6.1},fridgeApproach:{x:3.2,y:3.4},washApproach:{x:2,y:4},storageApproach:{x:9.6,y:3.2}};
export const aisle=[anchors.entrance,{x:12,y:4.7},{x:11.6,y:10.7},{x:2,y:10.7}];

// Workstation surfaces and transforms share the same plan as collision geometry.
export const MAIN_POTS=[{id:'a',label:'Pot A',x:5.35,y:1.25},{id:'b',label:'Pot B',x:7.65,y:1.25}].map(p=>{
  const position=planToWorld(p,130),scale=.62;
  return {...p,position,scale,transform:{x:position.x-632*scale,y:position.y-339*scale,scale}};
});
export const WALL_TOOLS=[
  {id:'ladle',label:'Ladle',x:.05,y:2.15,approach:{x:.8,y:2.25}},
  {id:'spatula',label:'Spatula',x:.05,y:3.1,approach:{x:.8,y:2.8}}
].map(tool=>({...tool,position:planToWorld(tool,100)}));
export const FINISHING_STATIONS=Array.from({length:5},(_,i)=>({id:String(i+1),x:2.2+i*1.6,y:7.05,position:planToWorld({x:2.2+i*1.6,y:7.05},78),approach:{x:2.2+i*1.6,y:6.1}}));
export const BUFFER_SLOTS=Array.from({length:8},(_,i)=>{
  const x=5.2+i%4,y=i<4?4.1:5.2;
  return {id:String(i+1),x,y,position:planToWorld({x,y},65),approach:{x,y:i<4?3.1:6.1}};
});
export const STORAGE_UNITS=['pantry','fridge','cupboard'].map(id=>{const p=props.find(p=>p.id===id)!;return {id,position:planToWorld(p,p.id==='cupboard'?p.height-15:p.height*.65),width:p.width,depth:p.depth,height:p.height}});
export const COOKING_POSITION=MAIN_POTS[0].position;
export const COOKING_SCALE=MAIN_POTS[0].scale;
export const COOKING_TRANSFORM=MAIN_POTS[0].transform;
export function cookingToWorld(p:WorldPoint,potId='a'):WorldPoint{const t=MAIN_POTS.find(s=>s.id===potId)!.transform;return {x:t.x+p.x*t.scale,y:t.y+p.y*t.scale}}
export function worldToCooking(p:WorldPoint,potId='a'):WorldPoint{const t=MAIN_POTS.find(s=>s.id===potId)!.transform;return {x:(p.x-t.x)/t.scale,y:(p.y-t.y)/t.scale}}
export function footprint(p:PlanRect){return {minX:p.x-p.width/2,maxX:p.x+p.width/2,minY:p.y-p.depth/2,maxY:p.y+p.depth/2}}
export function isWalkable(p:WorldPoint,radius=NAV_RADIUS){
  if(p.x<radius||p.x>ROOM.width-radius||p.y<radius||p.y>ROOM.depth-radius)return false;
  return !props.some(o=>{if(!o.solid)return false;const b=footprint(o);return p.x>b.minX-radius&&p.x<b.maxX+radius&&p.y>b.minY-radius&&p.y<b.maxY+radius});
}
export const restaurantLayout={room:ROOM,zones,props,seats,windows,anchors,aisle,
  entrance:planToWorld(anchors.entrance),pickup:planToWorld(anchors.pickup),kitchenPassage:planToWorld(anchors.kitchenPassage),
  floor:[{x:0,y:0},{x:ROOM.width,y:0},{x:ROOM.width,y:ROOM.depth},{x:0,y:ROOM.depth}].map(p=>planToWorld(p))};
