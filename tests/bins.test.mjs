import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction,BIN_DOUBLE_TAP_MS} from '../dist/src/KitchenInteraction.js';

const unique=w=>{const ids=w.buffer.map(s=>s.ingredient).filter(Boolean);assert.equal(new Set(ids).size,ids.length);};

test('eight bins keep their contents when tapping a stocked bin with an ingredient already in hand',()=>{
  const w=new KitchenWorkspace(),i=new KitchenInteraction(w);assert.equal(w.buffer.length,8);
  i.takeIngredient('tomato');const before=structuredClone(w.buffer);
  assert.ok(i.stock('1',0).ok);assert.equal(w.selectedIngredient,'onion');assert.deepEqual(w.buffer,before);
  i.stock('2',100);assert.equal(w.selectedIngredient,'carrot');assert.deepEqual(w.buffer,before);unique(w);
});

test('double tapping swaps the originally held ingredient with its existing bin without duplicates',()=>{
  const w=new KitchenWorkspace(),i=new KitchenInteraction(w);i.takeIngredient('onion');
  i.stock('2',1000);assert.equal(w.selectedIngredient,'carrot');assert.equal(w.buffer[0].ingredient,'onion');assert.equal(w.buffer[1].ingredient,'carrot');
  assert.ok(i.stock('2',1200).ok);
  assert.equal(w.buffer[0].ingredient,'carrot');assert.equal(w.buffer[1].ingredient,'onion');assert.equal(w.selectedIngredient,'onion');unique(w);
  i.stock('2',1250);assert.equal(w.buffer[1].ingredient,'onion');unique(w);
});

test('stocking an empty bin moves an existing ingredient and explicit placement swaps occupied bins',()=>{
  const w=new KitchenWorkspace(),i=new KitchenInteraction(w);i.takeIngredient('onion');
  assert.ok(i.stock('8',0).ok);assert.equal(w.buffer[0].ingredient,null);assert.equal(w.buffer[7].ingredient,'onion');unique(w);
  assert.ok(i.placeInBin('2').ok);assert.equal(w.buffer[7].ingredient,'carrot');assert.equal(w.buffer[1].ingredient,'onion');unique(w);
  assert.ok(i.placeInBin('2').ok);assert.equal(w.buffer[1].ingredient,'onion');unique(w);
  i.takeIngredient('tomato');assert.ok(i.placeInBin('7').ok);assert.equal(w.buffer[6].ingredient,'tomato');unique(w);
});

test('slow taps, returning a held ingredient and cancelled gestures do not turn into bin replacements',()=>{
  const w=new KitchenWorkspace(),i=new KitchenInteraction(w);i.takeIngredient('tomato');
  const before=structuredClone(w.buffer);i.stock('1',0);i.stock('1',BIN_DOUBLE_TAP_MS+1);assert.deepEqual(w.buffer,before);
  i.takeIngredient('tomato');i.stock('1',1000);i.putDown();i.stock('1',1100);assert.deepEqual(w.buffer,before);
  i.takeIngredient('tomato');i.stock('2',2000);i.cancelBinTap();i.stock('2',2050);assert.deepEqual(w.buffer,before);
});

test('double taps and explicit placement still require nearby equipment and leave invalid input unchanged',()=>{
  const w=new KitchenWorkspace();let near=true;const i=new KitchenInteraction(w,()=>near);i.takeIngredient('onion');i.stock('2',100);
  const before=structuredClone(w.buffer),held=w.selectedIngredient;near=false;
  assert.equal(i.stock('2',200).ok,false);assert.deepEqual(w.buffer,before);assert.equal(w.selectedIngredient,held);
  assert.equal(i.placeInBin('8').ok,false);assert.deepEqual(w.buffer,before);
  near=true;assert.equal(i.placeInBin('missing').ok,false);assert.deepEqual(w.buffer,before);
  i.putDown();assert.equal(i.placeInBin('8').ok,false);unique(w);
});

test('all explicit stock operations preserve uniqueness through repeated swaps and moves',()=>{
  const w=new KitchenWorkspace();
  for(let n=0;n<80;n++){
    const ingredient=['onion','carrot','tomato','herbs','chicken','mushroom','potato','garlic'][n%8];
    w.selectIngredient(ingredient);assert.ok(w.stock(String(1+(n*3)%8),true).ok);unique(w);
  }
});
