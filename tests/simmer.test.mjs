import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Simmer} from '../src/Simmer.js';
import {PointerGesture,pantryAt,pantrySpots} from '../dist/src/geometry.js';

test('heat builds gradually, cools when off and behaves consistently across frame rates',()=>{
  const a=new Simmer(),b=new Simmer();a.update(1/60,3,[]);assert.ok(a.temperature>.23&&a.temperature<.3);
  a.reset();for(let i=0;i<600;i++)a.update(1/60,3,[]);for(let i=0;i<300;i++)b.update(1/30,3,[]);
  assert.ok(Math.abs(a.temperature-b.temperature)<1e-10);assert.ok(a.intensity>.99);
  for(let i=0;i<600;i++)a.update(1/60,0,[]);assert.ok(a.intensity<.00001);
});
test('broth appearance blends all additions and reset restores the clear base',()=>{
  const s=new Simmer();for(let i=0;i<300;i++)s.update(1/60,1,['tomato','carrot','herbs']);
  assert.notDeepEqual(s.color,[142,121,63]);assert.match(s.cssColor,/^rgb\(/);s.reset();assert.deepEqual(s.color,[142,121,63]);
});
test('drag threshold, capture ownership and cancellation support touch without accidental additions',()=>{
  const g=new PointerGesture();assert.ok(g.begin(1,'carrot',50,100));assert.equal(g.begin(2,'onion',50,100),false);
  assert.equal(g.move(2,500,500),null);assert.equal(g.move(1,53,103).dragged,false);assert.equal(g.finish(2),null);
  assert.equal(g.move(1,70,100).dragged,true);assert.equal(g.finish(1).id,'carrot');assert.equal(g.finish(1),null);
  g.begin(3,'herbs',1,1);g.cancel();assert.equal(g.finish(3),null);
  assert.equal(pantryAt(pantrySpots[0],.5).id,'onion');assert.equal(pantryAt(pantrySpots[4],.5).id,'herbs');
});
