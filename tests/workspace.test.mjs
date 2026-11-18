import {seatedWorkspace} from './customer-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {ingredients} from '../src/state.js';
import {MAIN_POTS,FINISHING_STATIONS,BUFFER_SLOTS,STORAGE_UNITS} from '../dist/src/RestaurantLayout.js';
import {workstationAt,potAt} from '../dist/src/geometry.js';

test('two independent pots keep contents, heat and resets isolated',()=>{
  const w=seatedWorkspace();assert.equal(w.pots.length,2);
  assert.equal(w.addToPot().ok,false);w.selectIngredient('tomato');w.addToPot('a');w.activePot.state.cycleHeat();
  w.selectIngredient('herbs');w.addToPot('b');assert.deepEqual(w.pots[0].state.items,['tomato']);
  assert.deepEqual(w.pots[1].state.items,['herbs']);assert.equal(w.pots[0].state.heat,2);assert.equal(w.pots[1].state.heat,1);
  w.activePot.state.reset();assert.deepEqual(w.pots[0].state.items,['tomato']);assert.deepEqual(w.pots[1].state.items,[]);
  assert.equal(w.selectPot('missing').ok,false);assert.equal(w.selectedPot,'b');
});
test('five reusable bowls accept snapshots from either pot and isolate garnishes and serving',()=>{
  const w=seatedWorkspace();assert.equal(w.stations.length,5);
  assert.equal(w.ladle().ok,false);assert.equal(w.garnish().ok,false);assert.equal(w.serve().ok,false);
  w.selectIngredient('carrot');w.addToPot('a');w.ladle();
  w.selectIngredient('onion');w.addToPot('a');assert.deepEqual(w.stations[0].portion.items,['carrot']);
  w.selectIngredient('herbs');w.garnish();w.selectStation('2');w.selectIngredient('mushroom');w.addToPot('b');w.ladle();
  assert.equal(w.stations[1].portion.source,'Pot B');assert.deepEqual(w.stations[1].portion.garnishes,[]);
  w.selectStation('1');assert.equal(w.ladle().ok,false);assert.ok(w.pickUpBowl('1').ok);assert.equal(w.serve('counter-chair-1').ok,true);
  assert.equal(w.stations[0].portion,null);assert.ok(w.stations[1].portion);assert.equal(w.completed[0].portion.garnishes[0],'herbs');
  w.ladle();w.selectIngredient('tomato');w.garnish();assert.deepEqual(w.completed[0].portion.garnishes,['herbs']);
  for(const id of ['3','4','5']){w.selectStation(id);assert.equal(w.ladle().ok,true);assert.ok(w.pickUpBowl(id).ok);assert.equal(w.serve(`regular-${Number(id)-2}-n`).ok,true);assert.equal(w.activeStation.portion,null)}
  assert.equal(w.selectStation('missing').ok,false);assert.equal(w.selectedStation,'5');
});
test('every ingredient has one storage category and buffer replacements require explicit intent',()=>{
  const w=seatedWorkspace();assert.equal(w.buffer.length,8);
  assert.equal(ingredients.filter(i=>i.storage==='pantry').length,25);assert.equal(ingredients.filter(i=>i.storage==='fridge').length,7);
  assert.equal(new Set(ingredients.map(i=>i.id)).size,ingredients.length);assert.equal(w.selectIngredient('missing').ok,false);
  assert.equal(w.useSlot('3').ok,false);assert.equal(w.stock('3').ok,false);
  w.storage('fridge');w.selectIngredient('mushroom');assert.equal(w.stock('3').ok,true);
  w.selectIngredient('tomato');assert.equal(w.stock('3').ok,false);assert.equal(w.buffer[2].ingredient,'mushroom');
  assert.equal(w.stock('3',true).ok,true);assert.equal(w.buffer[2].ingredient,'tomato');w.useSlot('3');w.addToPot('a');w.addToPot('a');
  assert.equal(w.buffer[2].ingredient,'tomato');w.clearSlot('3');assert.equal(w.useSlot('3').ok,false);
});
test('all physical workstation targets route consistently at different zoom levels',()=>{
  for(const zoom of [.36,.7,1.5]){
    for(const p of MAIN_POTS)assert.equal(potAt(p.position).id,p.id);
    for(const s of FINISHING_STATIONS)assert.deepEqual(workstationAt(s.position,zoom),{kind:'station',id:s.id});
    for(const s of BUFFER_SLOTS)assert.deepEqual(workstationAt(s.position,zoom),{kind:'buffer',id:s.id});
    for(const s of STORAGE_UNITS)assert.deepEqual(workstationAt(s.position,zoom),{kind:'storage',id:s.id});
  }
  assert.equal(workstationAt({x:1700,y:1000}),null);
});
