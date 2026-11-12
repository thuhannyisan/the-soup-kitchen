import {KitchenState,ingredients} from './state.js';
import {KitchenScene} from './KitchenScene.js';
const state=new KitchenState();
const $=(id:string)=>document.getElementById(id)!;
const labels=['Off','Low','Medium','High'];
let message='Choose something from the board. There is no wrong recipe.';
function render(){document.querySelectorAll<HTMLButtonElement>('.ingredient').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===state.selected)));$('heat').innerHTML=`Heat <strong>${labels[state.heat]}</strong>`;$('count').textContent=`${state.items.length} / 24 additions`;$('status').textContent=message}
const scene=new KitchenScene(state,()=>{message=state.items.length>=24?'A generous potful. Stir, or start fresh for another experiment.':state.selected?`${ingredients.find(i=>i.id===state.selected)!.name} meets the broth. A little more, perhaps?`:'Select an ingredient first, then tap the pot.';render()});
for(const item of ingredients){const b=document.createElement('button');b.className='ingredient';b.dataset.id=item.id;b.setAttribute('aria-pressed','false');b.innerHTML=`<img src="assets/${item.id}.svg" alt="" draggable="false"><strong>${item.name}</strong><small>${item.note}</small>`;
 b.addEventListener('click',()=>{state.select(item.id);message=`${item.name} selected. Tap the pot or “Add to pot”.`;render()});
 let start:{x:number;y:number}|null=null,ghost:HTMLImageElement|null=null;
 b.addEventListener('pointerdown',ev=>{start={x:ev.clientX,y:ev.clientY};state.select(item.id);render();b.setPointerCapture(ev.pointerId)});
 b.addEventListener('pointermove',ev=>{if(!start)return;if(Math.hypot(ev.clientX-start.x,ev.clientY-start.y)>8&&!ghost){ghost=document.createElement('img');ghost.id='drag-ghost';ghost.src=`assets/${item.id}.svg`;document.body.append(ghost)}if(ghost){ghost.style.left=`${ev.clientX-32}px`;ghost.style.top=`${ev.clientY-32}px`}});
 b.addEventListener('pointerup',ev=>{if(ghost&&scene.isPot(ev.clientX,ev.clientY))scene.addIngredient();ghost?.remove();ghost=null;start=null});b.addEventListener('pointercancel',()=>{ghost?.remove();ghost=null;start=null});$('ingredients').append(b)}
$('heat').addEventListener('click',()=>{state.cycleHeat();message=state.heat?`${labels[state.heat]} heat. Watch the steam and bubbles.`:'Heat off. The broth settles.';render()});
$('stir').addEventListener('click',()=>{scene.stir();message='A slow circle. Everything comes together.';render()});
$('add').addEventListener('click',()=>scene.addIngredient());
$('reset').addEventListener('click',()=>{state.reset();scene.reset();message='A fresh pot of broth. Make yourself at home.';render()});
render();
