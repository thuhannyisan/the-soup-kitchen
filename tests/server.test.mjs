import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';

test('preview serves this checkout from any working directory and identifies the equipment build',async t=>{
 const child=spawn(process.execPath,[resolve('server.mjs'),'0'],{cwd:tmpdir(),windowsHide:true,env:{...process.env,PORT:'0'}});
 t.after(()=>child.kill());let output='';
 const port=await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(new Error('Preview did not start: '+output)),5000);child.stdout.on('data',chunk=>{output+=chunk;const m=output.match(/localhost:(\d+)/);if(m){clearTimeout(timer);res(Number(m[1]))}});child.on('error',err=>{clearTimeout(timer);rej(err)});child.on('exit',code=>{if(code){clearTimeout(timer);rej(new Error('Preview exited '+code))}})});
 const response=await fetch(`http://localhost:${port}/`);assert.equal(response.status,200);assert.equal(response.headers.get('x-soup-kitchen-build'),'hands-on-equipment');assert.equal(response.headers.get('cache-control'),'no-cache');
 const html=await response.text();assert.match(html,/<dialog id="inventory-panel"/);assert.match(html,/open-cupboard/);assert.match(html,/<section class="stage" aria-label="The living kitchen">/);
 const catalogue=await fetch(`http://localhost:${port}/src/ingredients.js`);assert.equal(catalogue.status,200);assert.match(await catalogue.text(),/"milk"/);
 const asset=await fetch(`http://localhost:${port}/assets/chicken.svg`);assert.equal(asset.status,200);assert.match(await asset.text(),/<svg/);
});
