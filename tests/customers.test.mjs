import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Customers,partySize} from '../dist/src/Customers.js';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';
import {Navigation,clearWalk} from '../dist/src/Navigation.js';
import {anchors,seats,SERVING_SPOTS,props,footprint,isWalkable} from '../dist/src/RestaurantLayout.js';
import {planToWorld} from '../dist/src/IsoGeometry.js';
import {Restaurant} from '../dist/src/Restaurant.js';

const nav=new Navigation(anchors.entrance);
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}

test('parties reserve one table each and all members seat without furniture crossings or customer collisions',()=>{
  for(const seed of [1,42,2026]){
    const w=new KitchenWorkspace(),c=new Customers(w,seeded(seed),nav);c.clock.minutes=7*60;c.nextArrival=Infinity;
    for(const size of [1,1,1,1,2,2,2,3,4,4,4,4])assert.ok(c.arrive(size));
    assert.equal(c.parties.length,12);assert.equal(c.guests.length,29);assert.equal(c.arrive(1),false,'claimed tables cannot be shared with strangers');
    assert.equal(new Set(c.guests.map(g=>g.seat.id)).size,c.guests.length);
    for(const p of c.parties){
      const members=c.guests.filter(g=>g.partyId===p.id);assert.equal(members.length,p.size);
      assert.equal(new Set(members.map(g=>g.seat.tableId)).size,1);assert.equal(p.arrivedAt,7*60);
      for(const g of members){let from=anchors.entrance;for(const step of g.route){assert.ok(clearWalk(from,step));from=step;}}
    }
    const seatingBudget=c.guests.reduce((total,g)=>{
      let from=anchors.entrance,distance=from.y-g.position.y;
      for(const step of g.route){distance+=Math.hypot(step.x-from.x,step.y-from.y);from=step;}
      return total+distance/2.5+1;
    },0);
    for(let tick=0;tick<Math.ceil(seatingBudget*10)&&c.guests.some(g=>g.phase!=='seated');tick++){
      c.update(.1);
      for(const g of c.guests.filter(g=>g.phase==='walking'))assert.ok(isWalkable(g.position));
      assert.ok(c.guests.filter(g=>['entering','walking','sitting'].includes(g.phase)).length<=1);
      for(let a=0;a<c.guests.length;a++)for(let b=a+1;b<c.guests.length;b++){
        const x=c.guests[a],y=c.guests[b];assert.ok(Math.hypot(x.position.x-y.position.x,x.position.y-y.position.y)>=.56,x.seat.id+' clashes with '+y.seat.id);
      }
    }
    assert.ok(c.guests.every(g=>g.phase==='seated'));
    for(const g of c.guests){assert.deepEqual(g.position,g.seat.position);assert.equal(w.diningSpots.find(p=>p.id===g.seat.id).customerId,g.id);}
    w.selectIngredient('carrot');w.addToPot();w.selectedIngredient=null;
    for(const guest of c.guests){assert.ok(w.ladle().ok);assert.ok(w.pickUpBowl('1').ok);assert.ok(w.serve(guest.seat.id).ok);}
    assert.equal(w.servedCount,29);
  }
});

test('party arrives as one event, can reserve while others walk, and becomes serveable only after sitting',()=>{
  const w=new KitchenWorkspace(),c=new Customers(w,()=>.5,nav);
  assert.equal(c.arrive(4),false);c.update(299.9);assert.equal(c.guests.length,0);
  c.update(.2);assert.equal(c.parties.length,1);assert.equal(c.parties[0].size,2);assert.equal(c.guests.length,2);
  assert.equal(c.arrive(3),true);assert.equal(c.parties.length,2);assert.equal(c.guests.length,5);
  const guest=c.guests[0];assert.equal(w.diningSpots.find(p=>p.id===guest.seat.id).customerId,null);
  w.selectIngredient('carrot');w.addToPot();w.ladle();w.selectedIngredient=null;const i=new KitchenInteraction(w);i.touchBowl('1');
  const before=JSON.stringify(w);assert.equal(i.deliver(guest.seat.id).ok,false);assert.equal(JSON.stringify(w),before);assert.equal(i.hand.kind,'bowl');
  for(let tick=0;tick<1000&&guest.phase!=='seated';tick++)c.update(.1);
  assert.equal(guest.phase,'seated');assert.ok(i.deliver(guest.seat.id).ok);assert.equal(i.hand,null);
  w.ladle();i.touchBowl('1');const carried=JSON.stringify(w.carriedBowl);
  assert.equal(i.deliver(guest.seat.id).ok,false);assert.equal(JSON.stringify(w.carriedBowl),carried);
  assert.equal(i.deliver(seats.find(s=>!w.diningSpots.find(p=>p.id===s.id).customerId).id).ok,false);assert.equal(JSON.stringify(w.carriedBowl),carried);
  assert.equal(w.servedCount,1);
});

test('singles and duos dominate party arrivals while triples and groups of four both remain possible',()=>{
  const random=seeded(24),counts=[0,0,0,0,0];for(let i=0;i<10000;i++)counts[partySize(random)]++;
  assert.ok(counts[1]>counts[2]&&counts[2]>counts[3]&&counts[3]>counts[4]);
  assert.ok(counts[1]+counts[2]>7500);assert.ok(counts[4]>500);
});

test('a group is never split across tables or partially reserved when no suitable reachable table exists',()=>{
  const c=new Customers(new KitchenWorkspace(),seeded(1),nav);c.clock.minutes=420;
  for(const key of ['regular-1','regular-2','regular-3','regular-4','communal'])c.tableClaims.set(key,'previous-party');
  const before=[...c.tableClaims];assert.equal(c.arrive(4),false);assert.equal(c.guests.length,0);assert.equal(c.parties.length,0);assert.deepEqual([...c.tableClaims],before);
  const unreachable=new Customers(new KitchenWorkspace(),seeded(4),{path:()=>null});unreachable.clock.minutes=420;
  assert.equal(unreachable.arrive(2),false);assert.equal(unreachable.tableClaims.size,0);assert.equal(unreachable.guests.length,0);
});

test('fresh seeded sessions respect prep and closure and never mix parties at dining tables',()=>{
  for(const seed of [7,18,61]){
    const c=new Customers(new KitchenWorkspace(),seeded(seed),nav);c.update(300-1e-3);assert.equal(c.parties.length,0);
    c.update(5100.001);assert.equal(c.clock.label,'24:00');assert.ok(c.parties.length>0);
    const byTable=new Map();for(const g of c.guests){if(g.seat.tableId==='customer-counter')continue;byTable.set(g.seat.tableId,new Set([...(byTable.get(g.seat.tableId)||[]),g.partyId]));}
    for(const parties of byTable.values())assert.equal(parties.size,1);
    assert.ok(c.parties.every(p=>p.arrivedAt>=420&&p.arrivedAt<1440));
    const count=c.parties.length;assert.equal(c.arrive(1),false);c.update(60);assert.equal(c.parties.length,count);
  }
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
