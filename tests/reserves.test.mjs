import {seatedWorkspace} from './customer-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ingredients,storedIngredients} from '../src/ingredients.js';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {Simmer,soupColor} from '../src/Simmer.js';

test('every stocked ingredient can simmer without stopping animation or producing invalid colors',()=>{
 for(const item of ingredients){const simmer=new Simmer();for(let frame=0;frame<120;frame++)simmer.update(1/60,3,[item.id]);for(const value of [...simmer.color,...soupColor([item.id])])assert.ok(Number.isFinite(value)&&value>=0&&value<=255,item.id)}
 const simmer=new Simmer();assert.doesNotThrow(()=>simmer.update(1/60,1,['unknown']));assert.deepEqual(soupColor(['unknown']),[142,121,63]);
});

test('each physical storage has an accessible opener and the overlay has its required controls',async()=>{
 const html=await readFile('dist/index.html','utf8');
 for(const id of ['open-pantry','open-fridge','open-cupboard','inventory-search','inventory-categories','inventory-feedback','inventory-empty','inventory-count','close-storage'])assert.ok(html.includes(`id="${id}"`),id);
 assert.match(html,/<dialog id="inventory-panel"[^>]* aria-labelledby="inventory-title">/);
});

test('32 Earth ingredients have valid unique identities and packaged SVG artwork',async()=>{
 assert.equal(ingredients.length,32);assert.equal(new Set(ingredients.map(i=>i.id)).size,32);
 for(const item of ingredients){assert.ok(item.category&&item.family);assert.ok(['pantry','fridge'].includes(item.storage));assert.match(await readFile(`dist/assets/${item.id}.svg`,'utf8'),/<svg/)}
 for(const id of ['carrot','herbs','mushroom','onion','tomato'])assert.equal(ingredients.find(i=>i.id===id).storage,'pantry');
 for(const id of ['chicken','fish','milk'])assert.equal(ingredients.find(i=>i.id===id).storage,'fridge');
 assert.deepEqual(storedIngredients('cupboard').map(i=>i.id),['sesame','black-pepper']);
});
test('bulk refill makes the same spice usable through cupboard, bin, both pots and serving snapshots',()=>{
 const w=seatedWorkspace();assert.equal(w.storage('cupboard').ok,true);assert.equal(w.openStorage,'cupboard');
 assert.equal(w.selectIngredient('black-pepper').ok,false);assert.equal(w.refillSpice('milk').ok,false);
 assert.equal(w.refillSpice('black-pepper').ok,true);assert.equal(w.refillSpice('black-pepper').ok,true);
 assert.equal(w.selectIngredient('black-pepper').ok,true);assert.equal(w.stock('3').ok,true);
 for(const pot of ['a','b'])assert.equal(w.addToPot(pot).ok,true);
 w.ladle();w.garnish();w.pickUpBowl(w.selectedStation);w.serve('counter-chair-1');w.activePot.state.reset();
 assert.deepEqual(w.completed[0].portion.items,['black-pepper']);assert.deepEqual(w.completed[0].portion.garnishes,['black-pepper']);
 assert.equal(w.buffer[2].ingredient,'black-pepper');assert.equal(w.storage('unknown').ok,false);assert.equal(w.openStorage,'cupboard');
});
test('every stocked ingredient passes through a pot and an independent finished serving',()=>{
 for(const item of ingredients){const w=seatedWorkspace();if(item.spice)w.refillSpice(item.id);assert.ok(w.selectIngredient(item.id).ok);assert.ok(w.addToPot().ok);assert.ok(w.ladle().ok);assert.ok(w.garnish().ok);assert.ok(w.pickUpBowl(w.selectedStation).ok);assert.ok(w.serve('counter-chair-1').ok);assert.deepEqual(w.completed[0].portion.items,[item.id])}
});
