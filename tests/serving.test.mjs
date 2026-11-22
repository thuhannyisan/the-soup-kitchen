import {seatedWorkspace} from './customer-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';
import {Player} from '../dist/src/Player.js';
import {seats,props,footprint,SERVING_SPOTS,TRASH_CAN} from '../dist/src/RestaurantLayout.js';
import {canUseEquipment,equipmentApproaches} from '../dist/src/EquipmentReach.js';
import {clearWalk} from '../dist/src/Navigation.js';
import {workstationAt} from '../dist/src/geometry.js';

function setup(canUse=()=>true){
  const w=seatedWorkspace(),i=new KitchenInteraction(w,canUse);
  w.selectIngredient('carrot');w.addToPot('a');w.selectedIngredient=null;
  const fill=(id='1')=>{w.selectStation(id);assert.ok(w.ladle().ok);};
  return {w,i,fill};
}

function walkToEquipment(player,kind,id){
  const target=equipmentApproaches(kind,id)[0];assert.ok(player.moveTo(target));
  for(let frame=0;frame<4000&&player.moving;frame++){
    const before={...player.position};player.update(1/30);assert.ok(clearWalk(before,player.position));
  }
  assert.ok(Math.hypot(player.position.x-target.x,player.position.y-target.y)<1e-8);
  assert.ok(canUseEquipment(player.position,kind,id));
}

test('every chair has capacity one and one distinct spot directly in front on its own table',()=>{
  assert.equal(SERVING_SPOTS.length,36);
  assert.equal(new Set(SERVING_SPOTS.map(s=>s.id)).size,36);
  assert.equal(new Set(SERVING_SPOTS.map(s=>`${s.x},${s.y}`)).size,36);
  for(const seat of seats){
    assert.equal(seat.capacity,1);
    const matches=SERVING_SPOTS.filter(s=>s.seatId===seat.id);assert.equal(matches.length,1);
    const spot=matches[0],table=props.find(p=>p.id===seat.tableId),b=footprint(table);
    assert.equal(spot.tableId,table.id);
    assert.ok(spot.x>b.minX&&spot.x<b.maxX&&spot.y>b.minY&&spot.y<b.maxY);
    if(seat.facing==='north'){assert.equal(spot.x,seat.position.x);assert.ok(spot.y<seat.position.y);}
    if(seat.facing==='south'){assert.equal(spot.x,seat.position.x);assert.ok(spot.y>seat.position.y);}
    if(seat.facing==='east'){assert.equal(spot.y,seat.position.y);assert.ok(spot.x>seat.position.x);}
    if(seat.facing==='west'){assert.equal(spot.y,seat.position.y);assert.ok(spot.x<seat.position.x);}
    assert.deepEqual(spot.approach,seat.approach);
  }
});

test('a real walking player can carry and place one bowl at every chair without crossing furniture',()=>{
  const player=new Player(),{w,i,fill}=setup((kind,id)=>canUseEquipment(player.position,kind,id));
  const walk=(kind,id)=>walkToEquipment(player,kind,id);
  for(const spot of SERVING_SPOTS){
    walk('station','1');fill();assert.ok(i.touchBowl('1').ok);
    assert.equal(w.stations[0].portion,null);assert.ok(w.carriedBowl);
    assert.equal(i.deliver(spot.id).ok,false,'cannot place from the prep counter');
    walk('seat',spot.id);assert.ok(i.deliver(spot.id).ok);
    assert.equal(w.diningSpots.find(s=>s.id===spot.id).portion.source,'Pot A');
    assert.equal(i.hand,null);assert.equal(w.carriedBowl,null);
  }
  assert.equal(w.servedCount,36);assert.equal(w.diningSpots.filter(s=>s.portion).length,36);
  assert.equal(w.completed.length,8,'history cap does not clear occupied seat bowls');
  assert.deepEqual(w.pots[0].state.items,['carrot']);
});

test('occupied, unknown and repeated placement cannot replace a bowl or consume the carried soup',()=>{
  const {w,i,fill}=setup();fill();i.touchBowl('1');
  const original=w.carriedBowl.portion;
  assert.ok(i.deliver('regular-1-n').ok);
  assert.equal(i.deliver('regular-1-n').ok,false);
  assert.equal(w.serve('regular-1-s').ok,false,'serving requires a carried bowl');
  original.items.push('tomato');assert.deepEqual(w.diningSpots.find(s=>s.id==='regular-1-n').portion.items,['carrot']);
  w.selectIngredient('herbs');w.addToPot('a');w.selectedIngredient=null;fill('2');i.touchBowl('2');
  const before=JSON.stringify(w),hand=JSON.stringify(i.hand);
  for(const target of ['regular-1-n','missing',undefined])assert.equal(i.deliver(target).ok,false);
  assert.equal(JSON.stringify(w),before);assert.equal(JSON.stringify(i.hand),hand);
  assert.ok(i.deliver('regular-1-s').ok,'another chair at the same table is independent');
  assert.deepEqual(w.diningSpots.find(s=>s.id==='regular-1-s').portion.items,['carrot','herbs']);
  assert.equal(w.servedCount,2);assert.equal(w.completed[0].seatId,'regular-1-s');
});

test('one trip serves two independently finished bowls in pickup order',()=>{
  const player=new Player(),{w,i}=setup((kind,id)=>canUseEquipment(player.position,kind,id));
  const walk=(kind,id)=>walkToEquipment(player,kind,id);
  walk('tool','ladle');assert.ok(i.equip('ladle').ok);
  walk('pot','a');assert.ok(i.scoop('a').ok);
  walk('station','1');assert.ok(i.touchBowl('1').ok);
  walk('station','2');assert.ok(i.touchBowl('2').ok);
  assert.ok(i.putDown().ok);
  assert.ok(i.takeIngredient('lemon').ok);
  assert.ok(i.touchBowl('2').ok);
  assert.ok(i.putDown().ok);
  assert.ok(i.touchBowl('2').ok);
  walk('station','1');assert.ok(i.touchBowl('1').ok);
  assert.deepEqual(w.carriedBowls.map(bowl=>bowl.station),['2','1']);
  assert.equal(i.deliver('regular-1-n').ok,false,'both bowls require walking to the table');
  walk('seat','regular-1-n');assert.ok(i.deliver('regular-1-n').ok);
  assert.equal(i.hand.kind,'bowl');
  assert.equal(i.deliver('regular-1-n').ok,false);
  assert.deepEqual(w.carriedBowls.map(bowl=>bowl.station),['1']);
  walk('seat','regular-1-s');assert.ok(i.deliver('regular-1-s').ok);
  assert.equal(i.hand,null);
  assert.equal(w.servedCount,2);
  assert.deepEqual(w.completed.map(entry=>[entry.station,entry.seatId,entry.portion.garnishes]),[
    ['1','regular-1-s',[]],['2','regular-1-n',['lemon']]
  ]);
});

test('carried bowls reserve the original station, reject silent hand replacement and return unchanged on Escape',()=>{
  const {w,i,fill}=setup();fill();fill('2');fill('3');
  assert.ok(i.touchBowl('2').ok);assert.ok(i.touchBowl('1').ok);
  const portions=w.carriedBowls.map(bowl=>bowl.portion);
  for(const id of ['1','2']){
    w.selectStation(id);
    assert.equal(w.ladle().ok,false);assert.equal(w.clearStation().ok,false);
  }
  for(const res of [i.takeIngredient('onion'),i.stock('1'),i.equip('ladle'),i.touchBowl('1'),i.touchBowl('2'),i.touchBowl('3')])assert.equal(res.ok,false);
  assert.deepEqual(w.carriedBowls.map(bowl=>bowl.portion),portions);
  assert.equal(i.carriedItem().secondPortion,portions[1]);
  assert.ok(w.stations[2].portion,'third bowl stays on the counter');
  assert.ok(i.putDown().ok);assert.equal(i.hand,null);assert.equal(w.carriedBowl,null);
  assert.equal(w.stations[0].portion,portions[1]);assert.equal(w.stations[1].portion,portions[0]);
  assert.ok(i.touchBowl('1').ok);assert.equal(w.stations[0].portion,null);
});

test('trash and sink clear one nearby carried bowl at a time',()=>{
  let nearby=true;const {w,i,fill}=setup(()=>nearby);
  fill();i.touchBowl('1');i.deliver('counter-chair-1');fill('2');fill('3');fill('4');
  assert.ok(i.touchBowl('2').ok);assert.ok(i.touchBowl('4').ok);
  const seated=JSON.stringify(w.diningSpots),pot=JSON.stringify(w.pots),other=JSON.stringify(w.stations[2]);
  nearby=false;const before=JSON.stringify(w);assert.equal(i.trash().ok,false);assert.equal(JSON.stringify(w),before);
  nearby=true;assert.ok(i.trash().ok);assert.equal(i.hand.kind,'bowl');assert.equal(w.carriedBowl.station,'4');
  assert.equal(w.stations[1].portion,null);assert.equal(w.servedCount,1);assert.equal(w.discardedCount,1);
  fill('2');assert.ok(w.stations[1].portion);assert.ok(i.touchBowl('2').ok);
  assert.ok(i.sink().ok);assert.equal(w.carriedBowl.station,'2');assert.equal(w.stations[3].portion,null);
  assert.ok(i.sink().ok);assert.equal(i.hand,null);assert.equal(w.carriedBowl,null);
  assert.equal(JSON.stringify(w.diningSpots),seated);assert.equal(JSON.stringify(w.pots),pot);assert.equal(JSON.stringify(w.stations[2]),other);
  assert.equal(i.trash().ok,false);assert.equal(w.discardedCount,3);assert.equal(w.servedCount,1);
});

test('chair and trash targets resolve to their exact IDs at overview and cooking zoom',()=>{
  for(const zoom of [.36,.7,1.5]){
    for(const spot of SERVING_SPOTS)assert.deepEqual(workstationAt(spot.position,zoom),{kind:'seat',id:spot.id});
    assert.deepEqual(workstationAt(TRASH_CAN.position,zoom),{kind:'trash',id:'trash'});
  }
});
