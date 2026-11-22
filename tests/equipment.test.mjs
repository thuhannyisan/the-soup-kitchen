import {seatedWorkspace} from './customer-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';

test('one scoop fills two independently finishable bowls from the same broth snapshot',()=>{
  const w=seatedWorkspace(),i=new KitchenInteraction(w);
  assert.equal(i.scoop('a').ok,false);
  i.takeIngredient('onion');w.addToPot('a');i.turnHeat('a',3);assert.ok(i.equip('ladle').ok);assert.ok(i.scoop('a').ok);
  w.selectIngredient('carrot');w.addToPot('a');w.selectIngredient('herbs');w.addToPot('b');
  assert.ok(i.touchBowl('3').ok);
  assert.match(i.describe(),/1 pour left/);
  assert.equal(i.touchBowl('3').ok,false,'a filled bowl cannot use the remaining pour');
  assert.ok(i.touchBowl('4').ok);
  assert.deepEqual(i.hand,{kind:'ladle',portion:null});
  assert.equal(i.touchBowl('5').ok,false);
  assert.equal(w.stations[4].portion,null);
  const broth={source:'Pot A',items:['onion'],garnishes:[],heat:3};
  assert.deepEqual(w.stations[2].portion,broth);
  assert.deepEqual(w.stations[3].portion,broth);
  assert.ok(i.takeIngredient('lemon').ok);
  assert.ok(i.touchBowl('3').ok);
  assert.deepEqual(w.stations[2].portion.garnishes,['lemon']);
  assert.deepEqual(w.stations[3].portion,broth);
  assert.ok(i.equip('ladle').ok);
  assert.ok(i.scoop('b').ok);
  assert.ok(i.touchBowl('5').ok);
  assert.deepEqual(w.stations[4].portion.items,['herbs']);
});

test('a finished bowl is carried to its chair, served once, and leaves other bowls and pots intact',()=>{
  const w=seatedWorkspace(),i=new KitchenInteraction(w);
  assert.equal(i.deliver().ok,false);i.takeIngredient('carrot');w.addToPot('b');i.equip('ladle');i.scoop('b');i.touchBowl('2');
  i.takeIngredient('herbs');assert.ok(i.touchBowl('2').ok);assert.equal(i.hand,null);
  i.putDown();i.touchBowl('2');assert.equal(i.hand.kind,'bowl');assert.equal(i.scoop('a').ok,false);
  assert.equal(w.stations[1].portion,null);assert.deepEqual(i.carriedItem().portion.garnishes,['herbs']);
  w.selectStation('5');assert.ok(i.deliver('counter-chair-1').ok);assert.equal(i.deliver('counter-chair-1').ok,false);
  assert.equal(w.servedCount,1);assert.equal(w.completed[0].station,'2');assert.deepEqual(w.completed[0].portion.garnishes,['herbs']);
  assert.equal(w.stations[1].portion,null);assert.deepEqual(w.pots[1].state.items,['carrot']);
  assert.deepEqual(w.diningSpots.find(s=>s.id==='counter-chair-1').portion.garnishes,['herbs']);
});

test('putting down returns equipment without discarding bowls and sink targets only the carried bowl',()=>{
  const w=seatedWorkspace(),i=new KitchenInteraction(w);
  i.takeIngredient('tomato');w.addToPot();i.equip('ladle');i.scoop('a');i.touchBowl('1');i.touchBowl('2');
  i.putDown();i.touchBowl('1');i.putDown();assert.ok(w.stations[0].portion);
  i.touchBowl('2');i.sink();assert.equal(w.stations[1].portion,null);assert.ok(w.stations[0].portion);
  assert.equal(w.servedCount,0);i.sink();i.touchBowl('1');assert.equal(w.stations[0].portion,null);
  i.sink();i.stock('1');assert.equal(w.buffer[0].ingredient,null);
  i.takeIngredient('tomato');i.stock('1');assert.equal(w.buffer[0].ingredient,'tomato');
});

test('burner endpoints clamp and remain independent; returning ingredients clears the hand',()=>{
  const w=seatedWorkspace(),i=new KitchenInteraction(w);
  i.turnHeat('a',20);i.turnHeat('b',-10);assert.equal(w.pots[0].state.heat,3);assert.equal(w.pots[1].state.heat,0);
  assert.equal(i.turnHeat('unknown',2).ok,false);
  i.takeIngredient('onion');assert.match(i.describe(),/Onion/);i.putDown();assert.equal(w.selectedIngredient,null);
});

test('main page presents equipment and storage in the scene with no detached cooking dashboard',async()=>{
  const html=await readFile('dist/index.html','utf8');
  assert.match(html,/id="equipment"/);assert.match(html,/id="hand-description"/);
  for(const id of ['pot-tabs','station-tabs','heat','stir','add','ladle','garnish','serve','workbench'])assert.ok(!html.includes(`id="${id}"`));
});
