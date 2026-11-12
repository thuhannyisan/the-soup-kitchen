import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KitchenState} from '../src/state.js';
test('selection required, valid ingredients only, repeated additions allowed',()=>{const s=new KitchenState();assert.equal(s.add(),false);s.select('unknown');assert.equal(s.selected,null);s.select('carrot');assert.equal(s.add(),true);s.add();assert.deepEqual(s.items,['carrot','carrot'])});
test('pot capacity is bounded and reset invalidates in-flight additions',()=>{const s=new KitchenState();s.select('onion');for(let i=0;i<30;i++)s.add();assert.equal(s.items.length,24);assert.equal(s.add(),false);const r=s.revision;s.reset();assert.equal(s.revision,r+1);assert.equal(s.items.length,0);assert.equal(s.selected,null);assert.equal(s.heat,1)});
test('heat cycles through low, medium, high, off, low',()=>{const s=new KitchenState();assert.deepEqual(Array.from({length:4},()=>s.cycleHeat()),[2,3,0,1])});
