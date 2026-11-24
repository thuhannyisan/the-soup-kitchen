import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Customers} from '../dist/src/Customers.js';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {Restaurant} from '../dist/src/Restaurant.js';
import {seats,props,ROOM,NAV_RADIUS,seatSurfaceHeight} from '../dist/src/RestaurantLayout.js';

function guest(seat,phase='seated'){
  return {id:seat.id,partyId:'fixture',seat,position:{...seat.position},route:[],phase,stride:0,sit:phase==='seated'?1:0,style:0};
}
function context(){
  const calls=[];
  return {calls,c:new Proxy({}, {get:(_,name)=>(...args)=>calls.push([name,...args]),set:()=>true})};
}

test('off-scene waiting customers never draw above the entrance wall, and become visible on interior floor',()=>{
  const customers=new Customers(new KitchenWorkspace()),g=guest(seats[0],'queued');
  g.position={x:13,y:ROOM.top-.5};customers.guests=[g];
  const {calls,c}=context();customers.draw(c,g);assert.equal(calls.length,0);assert.equal(customers.visibleGuests.length,0);
  g.phase='entering';customers.draw(c,g);assert.equal(calls.length,0);assert.equal(customers.visibleGuests.length,0);
  g.position.y=ROOM.top+NAV_RADIUS-.001;customers.draw(c,g);assert.equal(calls.length,0);
  g.position.y=ROOM.top+NAV_RADIUS;assert.equal(customers.visibleGuests.length,1);customers.draw(c,g);assert.ok(calls.length>0);
});

test('every seated body is anchored to its cushion, with a horizontal thigh and a raised torso',()=>{
  const customers=new Customers(new KitchenWorkspace());
  for(const seat of seats){
    const g=guest(seat),{calls,c}=context(),height=seatSurfaceHeight(props.find(p=>p.id===seat.id).kind);
    customers.draw(c,g,true);
    assert.ok(calls.some(([name,x,y])=>name==='moveTo'&&x===-5&&y===-height),seat.id+' pelvis must align with cushion');
    assert.ok(calls.some(([name,x,y,rx,ry])=>name==='ellipse'&&x===0&&y===-height-53&&rx===10&&ry===12),seat.id+' head must clear the table');
    assert.ok(calls.some(([name,x,y])=>name==='ellipse'&&x===0&&y===1),'ground shadow remains on the floor');
  }
});

test('far-side chair backs render behind their sitter; near-side backs render in front without hiding the head',()=>{
  const restaurant=new Restaurant(),order=[];
  restaurant.drawStatic=()=>{};restaurant.drawCachedProp=(_,p)=>order.push(p.id);
  restaurant.draw({},undefined,seats.map(seat=>({position:seat.position,seatId:seat.id,draw:()=>order.push('guest:'+seat.id)})));
  for(const seat of seats){
    const body=order.indexOf('guest:'+seat.id),chair=order.indexOf(seat.id);
    assert.ok(body>=0&&chair>=0);
    if(seat.facing==='south'||seat.facing==='east')assert.ok(chair<body,seat.id+' backrest incorrectly covers torso');
    else assert.ok(body<chair,seat.id+' near backrest must stay in front');
  }
  assert.equal(order.length,props.length+seats.length);
});
