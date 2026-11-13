import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {KitchenState} from '../src/state.js';
import {pantrySpots} from '../dist/src/geometry.js';
import {COOKING_POSITION} from '../dist/src/RestaurantLayout.js';

async function makeScene(width=1200,height=690){
  const calls=[],listeners={},events=[];
  const gradient={addColorStop(){}};
  const ctx=new Proxy({createRadialGradient:()=>gradient},{
    get:(obj,key)=>key in obj?obj[key]:(...args)=>calls.push([key,...args]),
    set:(obj,key,value)=>{obj[key]=value;return true}
  });
  const host={clientWidth:width,clientHeight:height,append(canvas){canvas.parentElement=this}};
  const captured=new Set();
  const canvas={setAttribute(){},addEventListener(name,fn){listeners[name]=fn},style:{},getContext:()=>ctx,
    getBoundingClientRect:()=>({left:17,top:23}),setPointerCapture(id){captured.add(id)},hasPointerCapture:id=>captured.has(id),releasePointerCapture(id){captured.delete(id)}};
  globalThis.document={createElement:()=>canvas,getElementById:id=>id==='game'?host:{textContent:''}};
  globalThis.ResizeObserver=class{observe(){}};
  globalThis.Image=class{set src(v){this.url=v;queueMicrotask(()=>this.onload())}};
  globalThis.devicePixelRatio=2;globalThis.requestAnimationFrame=()=>0;
  const {KitchenScene}=await import('../dist/src/KitchenScene.js');
  const state=new KitchenState(),scene=new KitchenScene(state,event=>events.push(event));
  await new Promise(resolve=>setImmediate(resolve));
  const point=(x,y,pointerId=1)=>({clientX:17+scene.offsetX+x*scene.zoom,clientY:23+scene.offsetY+y*scene.zoom,pointerId,pointerType:'touch',button:0});
  const food=(id,pid=1)=>{const p=pantrySpots.find(p=>p.id===id);return point(p.x,p.y,pid)};
  const pot=(pid=1)=>point(COOKING_POSITION.x,COOKING_POSITION.y,pid);
  return {scene,state,canvas,host,listeners,calls,events,point,food,pot};
}

test('renderer loads local assets, maps nonzero canvas offsets and high-DPI mobile coordinates',async()=>{
  const {scene,canvas,host,point,pot}=await makeScene();
  assert.equal(scene.ready,true);assert.equal(scene.images.size,6);
  let p=pot();assert.ok(scene.isPot(p.clientX,p.clientY));assert.equal(scene.isPot(5,5),false);
  for(const width of [320,360,390,600,760,1200]){
    host.clientWidth=width;host.clientHeight=width<700?width*1.12:width*690/1200;scene.fit();
    p=pot();assert.ok(scene.isPot(p.clientX,p.clientY),`pot at ${width}px`);
    assert.equal(canvas.width,width*2);
    for(const {x,y} of [pantrySpots[0],pantrySpots[4],COOKING_POSITION]){
      const screen=point(x,y);const world=scene.worldPoint(screen.clientX,screen.clientY);
      assert.ok(Math.abs(world.x-x)<1e-8);assert.ok(Math.abs(world.y-y)<1e-8);
      assert.ok(screen.clientX>=17&&screen.clientX<=17+width,'interactive props fit mobile camera');
    }
  }
});

test('counter drag creates exactly one addition, from the release point, with a splash on impact',async()=>{
  const {scene,state,listeners,food,pot}=await makeScene(360,403);
  listeners.pointerdown(food('onion'));assert.equal(state.selected,'onion');
  listeners.pointermove(pot());assert.equal(scene.dropTarget,true);
  listeners.pointerup(pot());assert.deepEqual(state.items,['onion']);assert.equal(scene.drops.length,1);
  assert.equal(scene.held,null);assert.equal(scene.dropTarget,false);
  assert.ok(scene.drops[0].from.y<339);
  scene.frame(600);assert.equal(scene.particles.length,1);assert.equal(scene.drops.length,0);assert.equal(scene.splashes.length,1);
  scene.stir();scene.frame(700);assert.ok(scene.stirUntil>scene.time);
  scene.frame(1800);assert.equal(scene.splashes.length,0);
});

test('tap selects, off-target release and cancellation do not cook, secondary pointer is ignored',async()=>{
  const {scene,state,listeners,point,food,pot}=await makeScene();
  listeners.pointerdown(food('carrot'));listeners.pointerup(food('carrot'));assert.equal(state.selected,'carrot');assert.equal(state.items.length,0);
  listeners.pointerdown(food('carrot'));listeners.pointermove(point(200,500));listeners.pointerup(point(200,500));assert.equal(state.items.length,0);
  listeners.pointerdown(food('carrot'));listeners.pointermove(pot());listeners.pointercancel();listeners.pointerup(pot());assert.equal(state.items.length,0);
  listeners.pointerdown(food('carrot',1));listeners.pointerdown(pot(2));listeners.pointerup(pot(2));assert.equal(state.items.length,0);
  listeners.pointermove(pot());listeners.pointerup(pot());assert.equal(state.items.length,1);
  scene.reset();state.reset();listeners.pointerdown(pot());listeners.pointerup(pot());assert.equal(state.items.length,0);
});

test('reset in mid-flight clears all effects and restores the fresh broth',async()=>{
  const {scene,state}=await makeScene();state.select('tomato');scene.addIngredient();scene.frame(200);
  state.reset();scene.reset();scene.frame(800);assert.equal(scene.particles.length,0);assert.equal(scene.drops.length,0);assert.equal(scene.splashes.length,0);assert.equal(scene.held,null);assert.deepEqual(scene.simmer.color,[142,121,63]);
});

test('floor pans and pinch zoom never cook, and kitchen drops work after moving the camera',async()=>{
  const {scene,state,listeners,point,food,pot}=await makeScene(360,486);
  const before=scene.offsetX;
  const down=point(700,550);listeners.pointerdown(down);
  listeners.pointermove({...down,clientX:down.clientX+35,clientY:down.clientY-10});
  listeners.pointerup({...down,clientX:down.clientX+35,clientY:down.clientY-10});
  assert.notEqual(scene.offsetX,before);assert.equal(state.items.length,0);
  const zoom=scene.zoom;
  listeners.pointerdown(point(700,550,1));listeners.pointerdown(point(780,550,2));
  listeners.pointermove(point(830,550,2));assert.ok(scene.zoom>zoom);
  listeners.pointerup(point(830,550,2));listeners.pointerup(point(700,550,1));
  assert.equal(scene.pointers.size,0);assert.equal(state.items.length,0);
  scene.camera.kitchen(true);scene.camera.zoomAt(1.2,{x:180,y:243},true);scene.camera.pan(10,-10);
  listeners.pointerdown(food('carrot'));listeners.pointermove(pot());listeners.pointerup(pot());
  assert.deepEqual(state.items,['carrot']);
});

test('standalone build parses and embeds every asset without unresolved imports',async()=>{
  const html=await readFile('Kitchen-001.html','utf8');const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new vm.Script(script));
  assert.equal((script.match(/data:image\/svg\+xml;base64,/g)||[]).length,7);
  assert.equal(/(?:src|href)="https?:/.test(html),false);assert.equal(/^import /m.test(script),false);
  assert.equal(script.includes('`assets/'),false);assert.equal(script.includes('src="assets/'),false);
  assert.equal((await readdir('dist/assets')).length,7);
});
