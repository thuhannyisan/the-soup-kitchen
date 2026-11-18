import {seatedWorkspace} from './customer-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ingredients,storedIngredients,inventoryActions,cupboardRefillFrom} from '../dist/src/ingredients.js';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';
import {soupColor} from '../dist/src/Simmer.js';

test('pantry refill and taking to cook are separate actions, and ready cupboard spices can be carried',()=>{
  for(const item of storedIngredients('cupboard')){
    const w=seatedWorkspace(),i=new KitchenInteraction(w);w.storage('pantry');
    const before=inventoryActions(item,'pantry',w.cupboardReady(item.id));
    assert.deepEqual(before.map(a=>a.id),['take','refill']);assert.equal(before[0].disabled,true);
    assert.equal(i.useStorageItem(item.id,'take').ok,false);assert.ok(i.useStorageItem(item.id,'refill').ok);
    assert.equal(w.selectedIngredient,null,'refilling does not silently take an ingredient');
    assert.equal(inventoryActions(item,'pantry',w.cupboardReady(item.id))[0].disabled,false);
    assert.ok(i.useStorageItem(item.id,'take').ok);assert.equal(w.selectedIngredient,item.id);
    i.putDown();w.storage('cupboard');assert.ok(i.useStorageItem(item.id,'take').ok);assert.equal(w.selectedIngredient,item.id);
    assert.deepEqual(inventoryActions(item,'cupboard',true).map(a=>a.id),['take']);
  }
});

test('future spices and non-spice cupboard items use the same refill, bin, pot and bowl flow',()=>{
  const examples=[
    {id:'test-future-spice',storage:'pantry',spice:true},
    {id:'test-cupboard-condiment',storage:'pantry',spice:false,cupboard:true,refillFrom:'pantry'},
    {id:'test-ready-cupboard-item',storage:'cupboard',spice:false},
    {id:'test-ready-spice',storage:'cupboard',spice:true,refillFrom:null}
  ].map(item=>({name:item.id,category:'Test cupboard items',family:item.id,color:0xc8ab71,note:'Test fixture',...item}));
  ingredients.push(...examples);
  try{
    for(const item of examples){
      const w=seatedWorkspace(),i=new KitchenInteraction(w),source=cupboardRefillFrom(item);
      assert.ok(storedIngredients('cupboard').includes(item));
      if(source){w.storage(source);assert.equal(i.useStorageItem(item.id,'take').ok,false);assert.ok(i.useStorageItem(item.id,'refill').ok);}
      w.storage('cupboard');assert.ok(i.useStorageItem(item.id,'take').ok);
      assert.ok(i.stock('8',0).ok);assert.equal(w.buffer[7].ingredient,item.id);
      assert.ok(w.addToPot('a').ok);assert.ok(w.addToPot('b').ok);
      assert.ok(i.equip('ladle').ok);assert.ok(i.scoop('a').ok);assert.ok(i.touchBowl('1').ok);
      assert.ok(i.useStorageItem(item.id,'take').ok);assert.ok(i.touchBowl('1').ok);
      i.putDown();assert.ok(i.touchBowl('1').ok);assert.ok(i.deliver('counter-chair-1').ok);
      assert.deepEqual(w.completed[0].portion.items,[item.id]);assert.deepEqual(w.completed[0].portion.garnishes,[item.id]);
      assert.ok(soupColor([item.id]).every(Number.isFinite));
    }
  }finally{ingredients.splice(ingredients.length-examples.length,examples.length);}
});

test('storage membership, refill source, readiness and proximity protect cupboard actions',()=>{
  const w=seatedWorkspace();let nearby=true;const i=new KitchenInteraction(w,()=>nearby);
  assert.equal(i.useStorageItem('sesame','take').ok,false);
  w.storage('cupboard');assert.equal(i.useStorageItem('milk','take').ok,false);assert.equal(i.useStorageItem('sesame','refill').ok,false);
  assert.equal(i.useStorageItem('sesame','take').ok,false);assert.equal(w.readyCupboard.size,0);
  w.storage('pantry');nearby=false;assert.equal(i.useStorageItem('sesame','refill').ok,false);assert.equal(w.readyCupboard.size,0);
  nearby=true;assert.ok(i.useStorageItem('sesame','refill').ok);w.storage('cupboard');nearby=false;
  assert.equal(i.useStorageItem('sesame','take').ok,false);assert.equal(w.selectedIngredient,null);
  nearby=true;assert.equal(i.useStorageItem('missing','take').ok,false);assert.ok(i.useStorageItem('sesame','take').ok);
});
