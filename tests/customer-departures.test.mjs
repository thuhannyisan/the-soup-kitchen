import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Customers} from '../dist/src/Customers.js';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {Navigation,clearWalk} from '../dist/src/Navigation.js';
import {anchors,isWalkable} from '../dist/src/RestaurantLayout.js';

const nav=new Navigation(anchors.entrance);
function setup(size=1){
  const w=new KitchenWorkspace(),c=new Customers(w,()=>0,nav);c.clock.minutes=420;
  // Exercise the real party and seat lifecycle without unrelated future arrivals.
  c.nextArrival=Infinity;c.schedule=()=>{c.nextArrival=Infinity;c.scheduledRush=c.clock.rush;};
  assert.ok(c.arrive(size));
  for(let tick=0;tick<2000&&c.guests.some(g=>g.phase!=='seated');tick++)c.update(.1);
  assert.ok(c.guests.every(g=>g.phase==='seated'));
  w.selectIngredient('carrot');w.addToPot();w.selectedIngredient=null;
  const serve=g=>{assert.ok(w.ladle().ok);assert.ok(w.pickUpBowl('1').ok);assert.ok(w.serve(g.seat.id).ok);return w.diningSpots.find(s=>s.id===g.seat.id).servedAt;};
  return {w,c,serve,spot:g=>w.diningSpots.find(s=>s.id===g.seat.id)};
}
function walkOut(c,g){
  for(let tick=0;tick<1000&&g.phase!=='gone';tick++){
    c.update(.1);
    if(g.phase==='leaving')assert.ok(isWalkable(g.position),'departure crosses furniture');
  }
  assert.equal(g.phase,'gone');assert.ok(!c.visibleGuests.includes(g));
}

test('an unserved customer waits indefinitely, then gets a full 45 minutes from the successful serving',()=>{
  const {w,c,serve,spot}=setup(),g=c.guests[0];
  c.update(900);assert.equal(g.phase,'seated');assert.equal(spot(g).servedAt,null);
  const served=serve(g);assert.equal(served,c.clock.timelineMinutes);
  c.update(224.99);assert.equal(g.phase,'seated');assert.ok(spot(g).portion);
  c.update(.01);assert.equal(g.phase,'standing');
  walkOut(c,g);assert.equal(spot(g).customerId,null);assert.equal(spot(g).portion,null);assert.equal(spot(g).servedAt,null);
  assert.equal(w.servedCount,1);assert.equal(w.completed[0].seatId,g.seat.id);
});

test('duplicate and rejected serving cannot restart or assign a dining timer',()=>{
  const {w,c,serve,spot}=setup(2),[a,b]=c.guests;
  const served=serve(a);c.update(25);assert.ok(w.ladle().ok);assert.ok(w.pickUpBowl('1').ok);
  const carried=JSON.stringify(w.carriedBowl);
  assert.equal(w.serve(a.seat.id).ok,false);assert.equal(w.serve('missing').ok,false);
  assert.equal(spot(a).servedAt,served);assert.equal(spot(b).servedAt,null);assert.equal(JSON.stringify(w.carriedBowl),carried);
  c.update(200);assert.equal(a.phase,'seated');assert.equal(b.phase,'seated');assert.equal(c.parties[0].diningStartedAt,null);
  assert.ok(w.serve(b.seat.id).ok);const last=spot(b).servedAt;c.update(224.99);
  assert.equal(a.phase,'seated');assert.equal(b.phase,'seated');assert.equal(c.parties[0].diningStartedAt,last);
  c.update(.01);assert.equal(a.phase,'standing');assert.equal(b.phase,'ready-to-leave');
});

test('a party starts its shared timer at the last serving and keeps the table until the last member exits',()=>{
  const {c,serve,spot}=setup(2),[a,b]=c.guests,table=c.parties[0].tableId;
  const first=serve(b);c.update(50);const second=serve(a);assert.ok(Math.abs(second-first-10)<1e-7);
  c.update(175);assert.equal(a.phase,'seated');assert.equal(b.phase,'seated');assert.ok(c.tableClaims.has(table));
  c.update(49.99);assert.equal(a.phase,'seated');assert.equal(b.phase,'seated');
  c.update(.01);assert.equal(c.parties[0].diningStartedAt,second);assert.equal(a.phase,'standing');assert.equal(b.phase,'ready-to-leave');
  walkOut(c,a);assert.equal(b.phase,'ready-to-leave');assert.ok(spot(b).portion);assert.ok(c.tableClaims.has(table));
  walkOut(c,b);assert.equal(c.tableClaims.has(table),false);
});

test('a partially served trio waits for its last member, counting people rather than unused table chairs',()=>{
  const {c,serve,spot}=setup(3),[a,b,last]=c.guests;
  serve(a);c.update(50);serve(b);c.update(300);
  assert.ok(c.guests.every(g=>g.phase==='seated'));assert.equal(c.parties[0].diningStartedAt,null);assert.equal(spot(last).servedAt,null);
  const finalServing=serve(last);c.update(224.99);assert.ok(c.guests.every(g=>g.phase==='seated'));
  c.update(.01);assert.equal(c.parties[0].diningStartedAt,finalServing);
  assert.equal(a.phase,'standing');assert.equal(b.phase,'ready-to-leave');assert.equal(last.phase,'ready-to-leave');
  for(const member of [a,b,last])walkOut(c,member);
  assert.equal(c.tableClaims.size,0);
});

test('a cleared seat can host a new customer without inheriting the old timer or bowl',()=>{
  const {w,c,serve,spot}=setup(),old=c.guests[0],table=c.parties[0].tableId;
  serve(old);c.update(225);assert.ok(c.tableClaims.has(table));walkOut(c,old);assert.equal(c.tableClaims.has(table),false);
  assert.ok(c.arrive(1));const next=c.guests.at(-1);assert.notEqual(next.id,old.id);assert.equal(next.seat.id,old.seat.id);
  for(let tick=0;tick<1000&&next.phase!=='seated';tick++)c.update(.1);
  assert.equal(spot(next).servedAt,null);assert.equal(spot(next).portion,null);c.update(300);assert.equal(next.phase,'seated');
  assert.equal(w.servedCount,1);
});

test('a final party serving after midnight still starts a full shared timer while arrivals remain closed',()=>{
  const {c,serve}=setup(2),[a,b]=c.guests;c.clock.minutes=23*60+50;serve(a);
  c.update(50);assert.equal(c.clock.label,'24:00');assert.equal(a.phase,'seated');assert.equal(c.arrive(1),false);serve(b);
  c.update(224.99);assert.equal(a.phase,'seated');assert.equal(b.phase,'seated');
  c.update(.01);assert.equal(a.phase,'standing');assert.equal(b.phase,'ready-to-leave');
  walkOut(c,a);walkOut(c,b);assert.equal(c.clock.label,'24:00');assert.equal(c.clock.open,false);
});

test('finished diners wait for the active walker and leave without overlapping another customer',()=>{
  const {c,serve}=setup(4);for(const g of c.guests)serve(g);
  assert.ok(c.arrive(2));c.update(.1);
  // Expire the timers while a newly arrived party is using the aisle.
  c.clock.timelineMinutes+=45;c.update(.1);
  for(let tick=0;tick<3000&&c.guests.some(g=>!['seated','gone'].includes(g.phase));tick++){
    c.update(.1);const visible=c.visibleGuests;
    assert.ok(c.guests.filter(g=>['entering','walking','sitting','standing','leaving','exiting'].includes(g.phase)).length<=1);
    for(let a=0;a<visible.length;a++)for(let b=a+1;b<visible.length;b++)assert.ok(Math.hypot(visible[a].position.x-visible[b].position.x,visible[a].position.y-visible[b].position.y)>=.56);
    for(const g of visible.filter(g=>g.phase==='leaving')){assert.ok(isWalkable(g.position));let from=g.position;for(const step of g.route){assert.ok(clearWalk(from,step));from=step;}}
  }
  assert.ok(c.guests.filter(g=>g.partyId==='party-1').every(g=>g.phase==='gone'));
  assert.ok(c.guests.filter(g=>g.partyId==='party-2').every(g=>g.phase==='seated'));
});
