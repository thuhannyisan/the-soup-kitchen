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
  const walk=(kind,id)=>{
    const target=equipmentApproaches(kind,id)[0];assert.ok(player.moveTo(target));
    for(let frame=0;frame<4000&&player.moving;frame++){
      const before={...player.position};player.update(1/30);assert.ok(clearWalk(before,player.position));
    }
    assert.deepEqual(player.position,target);assert.ok(canUseEquipment(player.position,kind,id));
  };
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

test('carried bowls reserve the original station, reject silent hand replacement and return unchanged on Escape',()=>{
  const {w,i,fill}=setup();fill();i.touchBowl('1');
  const before=JSON.stringify(w.carriedBowl);
  assert.equal(w.ladle().ok,false);assert.equal(w.clearStation().ok,false);
  for(const res of [i.takeIngredient('onion'),i.stock('1'),i.equip('ladle'),i.touchBowl('1'),i.touchBowl('2')])assert.equal(res.ok,false);
  assert.equal(JSON.stringify(w.carriedBowl),before);assert.equal(i.carriedItem().kind,'bowl');
  assert.ok(i.putDown().ok);assert.equal(i.hand,null);assert.equal(w.carriedBowl,null);
  assert.deepEqual(w.stations[0].portion.items,['carrot']);assert.equal(w.stations[1].portion,null);
  assert.ok(i.touchBowl('1').ok);assert.equal(w.stations[0].portion,null);
});

test('trash discards only the nearby carried bowl, releases its station and never counts as serving',()=>{
  let nearby=true;const {w,i,fill}=setup(()=>nearby);
  fill();i.touchBowl('1');i.deliver('counter-chair-1');fill('2');fill('3');i.touchBowl('2');
  const seated=JSON.stringify(w.diningSpots),pot=JSON.stringify(w.pots),other=JSON.stringify(w.stations[2]);
  nearby=false;const before=JSON.stringify(w);assert.equal(i.trash().ok,false);assert.equal(JSON.stringify(w),before);
  nearby=true;assert.ok(i.trash().ok);assert.equal(i.hand,null);assert.equal(w.carriedBowl,null);
  assert.equal(w.stations[1].portion,null);assert.equal(w.servedCount,1);assert.equal(w.discardedCount,1);
  assert.equal(JSON.stringify(w.diningSpots),seated);assert.equal(JSON.stringify(w.pots),pot);assert.equal(JSON.stringify(w.stations[2]),other);
  assert.equal(i.trash().ok,false);assert.equal(w.discardedCount,1);fill('2');assert.ok(w.stations[1].portion);
});

test('chair and trash targets resolve to their exact IDs at overview and cooking zoom',()=>{
  for(const zoom of [.36,.7,1.5]){
    for(const spot of SERVING_SPOTS)assert.deepEqual(workstationAt(spot.position,zoom),{kind:'seat',id:spot.id});
    assert.deepEqual(workstationAt(TRASH_CAN.position,zoom),{kind:'trash',id:'trash'});
  }
});
