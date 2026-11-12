import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {KitchenState} from '../src/state.js';
test('built renderer loads assets, fits desktop/mobile, adds, animates and resets',async()=>{
 const calls=[];const ctx=new Proxy({},{get:(_,key)=>(...args)=>calls.push([key,...args]),set:()=>true});
 const host={clientWidth:1200,clientHeight:690,append(canvas){canvas.parentElement=this}};
 const canvas={setAttribute(){},addEventListener(){},style:{},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0})};
 globalThis.document={createElement:()=>canvas,getElementById:id=>id==='game'?host:{textContent:''}};
 globalThis.ResizeObserver=class{observe(){}};globalThis.Image=class{set src(v){this.url=v;queueMicrotask(()=>this.onload())}};globalThis.devicePixelRatio=1;globalThis.requestAnimationFrame=()=>0;
 const {KitchenScene}=await import('../dist/src/KitchenScene.js');const state=new KitchenState();let changed=0;const scene=new KitchenScene(state,()=>changed++);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(scene.ready,true);assert.equal(scene.images.size,7);assert.equal(scene.isPot(632,350),true);assert.equal(scene.isPot(5,5),false);
 state.select('tomato');scene.addIngredient();scene.frame(600);assert.equal(changed,1);assert.equal(scene.particles.length,1);scene.stir();scene.frame(700);assert.ok(calls.some(c=>c[0]==='drawImage'));assert.ok(calls.some(c=>c[0]==='stroke'));
 host.clientWidth=360;host.clientHeight=403;scene.fit();assert.equal(canvas.width,360);assert.equal(scene.isPot(scene.offsetX+632*scene.zoom,scene.offsetY+350*scene.zoom),true);
 state.reset();scene.reset();assert.equal(scene.particles.length,0);assert.equal(scene.drops.length,0);
});
test('standalone build is valid JavaScript and embeds all seven assets',async()=>{const html=await readFile('Kitchen-001.html','utf8');const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];assert.doesNotThrow(()=>new vm.Script(script));assert.equal((script.match(/data:image\/svg\+xml;base64,/g)||[]).length,7);assert.equal(/(?:src|href)="https?:/.test(html),false);assert.equal(script.includes('`assets/'),false);assert.equal(script.includes('src="assets/'),false);const files=await readdir('dist/assets');assert.equal(files.length,7)});
