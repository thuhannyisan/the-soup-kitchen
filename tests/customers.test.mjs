import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Customers,ARRIVAL_INTERVAL} from '../dist/src/Customers.js';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';
import {Navigation,clearWalk} from '../dist/src/Navigation.js';
import {anchors,seats,SERVING_SPOTS,props,footprint,isWalkable} from '../dist/src/RestaurantLayout.js';
import {planToWorld} from '../dist/src/IsoGeometry.js';
import {Restaurant} from '../dist/src/Restaurant.js';

const nav=new Navigation(anchors.entrance);
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}

test('random sessions seat all 36 guests without duplicate reservations, furniture crossings or customer collisions',()=>{
  const orders=[];
  for(const seed of [1,42,2026]){
    const w=new KitchenWorkspace(),customers=new Customers(w,seeded(seed),nav);
    assert.equal(customers.guests.length,0);assert.ok(w.diningSpots.every(p=>p.customerId===null));
    let ticks=0;
    while(w.diningSpots.some(p=>!p.customerId)&&ticks++<20000){
      const count=customers.guests.length;
      customers.update(.1);
      if(customers.guests.length>count){let from=anchors.entrance;for(const step of customers.guests.at(-1).route){assert.ok(clearWalk(from,step));from=step;}}
      for(const moving of customers.guests.filter(g=>g.phase==='walking'))assert.ok(isWalkable(moving.position),`${moving.seat.id} crossed furniture`);
      const guests=customers.guests;
      assert.equal(new Set(guests.map(g=>g.seat.id)).size,guests.length);
      assert.ok(guests.filter(g=>g.phase!=='seated').length<=1);
      for(let a=0;a<guests.length;a++)for(let b=a+1;b<guests.length;b++)assert.ok(Math.hypot(guests[a].position.x-guests[b].position.x,guests[a].position.y-guests[b].position.y)>=.56,`${guests[a].seat.id} clashes with ${guests[b].seat.id}`);
    }
    assert.equal(customers.guests.length,36);assert.ok(customers.guests.every(g=>g.phase==='seated'));
    assert.equal(new Set(w.diningSpots.map(p=>p.customerId)).size,36);
    for(const g of customers.guests){assert.deepEqual(g.position,g.seat.position);assert.equal(w.diningSpots.find(p=>p.id===g.seat.id).customerId,g.id);}
    w.selectIngredient('carrot');w.addToPot();w.selectedIngredient=null;
    for(const guest of customers.guests){assert.ok(w.ladle().ok);assert.ok(w.pickUpBowl('1').ok);assert.ok(w.serve(guest.seat.id).ok);}
    assert.equal(w.servedCount,36);assert.ok(w.diningSpots.every(p=>p.portion?.items[0]==='carrot'));
    for(let i=0;i<100;i++)customers.update(.1);assert.equal(customers.guests.length,36);assert.equal(customers.arrive(),false);
    orders.push(customers.guests.map(g=>g.seat.id).join(','));
  }
  assert.equal(new Set(orders).size,3,'seat assignments vary between sessions');
});

test('arrivals wait random intervals, reserve immediately and become serveable only after sitting',()=>{
  const w=new KitchenWorkspace(),c=new Customers(w,()=>.5,nav);
  assert.equal(c.untilArrival,(ARRIVAL_INTERVAL.min+ARRIVAL_INTERVAL.max)/2);
  c.update(NaN);c.update(-1);assert.equal(c.guests.length,0);
  for(let i=0;i<54;i++)c.update(.1);assert.equal(c.guests.length,0);
  for(let i=0;i<2;i++)c.update(.1);assert.equal(c.guests.length,1);
  const guest=c.guests[0];assert.equal(c.arrive(),false);assert.equal(w.diningSpots.find(p=>p.id===guest.seat.id).customerId,null);
  w.selectIngredient('carrot');w.addToPot();w.ladle();w.selectedIngredient=null;const i=new KitchenInteraction(w);i.touchBowl('1');
  const before=JSON.stringify(w);assert.equal(i.deliver(guest.seat.id).ok,false);assert.equal(JSON.stringify(w),before);assert.equal(i.hand.kind,'bowl');
  for(let tick=0;tick<1000&&guest.phase!=='seated';tick++)c.update(.1);
  assert.equal(guest.phase,'seated');assert.ok(i.deliver(guest.seat.id).ok);assert.equal(i.hand,null);
  w.ladle();i.touchBowl('1');const carried=JSON.stringify(w.carriedBowl);
  assert.equal(i.deliver(guest.seat.id).ok,false);assert.equal(JSON.stringify(w.carriedBowl),carried);
  assert.equal(i.deliver(seats.find(s=>s.id!==guest.seat.id).id).ok,false);assert.equal(JSON.stringify(w.carriedBowl),carried);
  assert.equal(w.servedCount,1);
});

test('all places fit a bowl inside the table with clearance from other bowls and seated bodies',()=>{
  for(const spot of SERVING_SPOTS){
    const seat=seats.find(s=>s.id===spot.id),b=footprint(props.find(p=>p.id===spot.tableId));
    assert.ok(spot.x-.28>=b.minX&&spot.x+.28<=b.maxX&&spot.y-.28>=b.minY&&spot.y+.28<=b.maxY);
    const head=planToWorld(seat.position,79),body=planToWorld(seat.position,48);
    assert.ok(Math.abs(head.x-spot.position.x)>29||Math.abs(head.y-spot.position.y)>27,`${seat.id} head obscures bowl`);
    assert.ok(Math.abs(body.x-spot.position.x)>29||Math.abs(body.y-spot.position.y)>30,`${seat.id} body obscures bowl`);
    for(const other of SERVING_SPOTS){if(spot===other)continue;
      assert.ok(Math.hypot(spot.x-other.x,spot.y-other.y)>.56);
      assert.ok(Math.abs(spot.position.x-other.position.x)>34||Math.abs(spot.position.y-other.position.y)>18,`${spot.id} bowls overlap ${other.id}`);
    }
  }
});

test('multiple seated customers render once each on the correct sides of a wide communal table',()=>{
  const restaurant=new Restaurant(),order=[];
  restaurant.drawStatic=()=>{};restaurant.drawCachedProp=(_,p)=>order.push(p.id);
  const guests=seats.filter(s=>s.tableId==='communal').map(s=>({position:s.position,draw:()=>order.push(`guest:${s.id}`)}));
  restaurant.draw({},undefined,guests);
  assert.equal(order.length,props.length+guests.length);
  for(const seat of seats.filter(s=>s.tableId==='communal')){
    const guest=order.indexOf(`guest:${seat.id}`),table=order.indexOf('communal');
    assert.ok(seat.facing==='north'||seat.facing==='west'?guest>table:guest<table,seat.id);
  }
});
