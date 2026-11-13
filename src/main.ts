import {ingredients} from './state.js';
import {KitchenWorkspace,ingredientName} from './KitchenWorkspace.js';
import {KitchenScene} from './KitchenScene.js';
import {PointerGesture} from './geometry.js';
import {assetUrl} from './assets.js';
const workspace=new KitchenWorkspace();
const $=(id:string)=>document.getElementById(id)!;
const labels=['Off','Low','Medium','High'];
let message='Open the pantry or fridge, or drag a stocked prep bin into either pot.';
let ghost:HTMLImageElement|null=null;
const trayGesture=new PointerGesture();
const list=(ids:string[])=>ids.length?ids.map(ingredientName).join(', '):'none';
const scene=new KitchenScene(workspace,event=>{
  message=event.message||({selected:`${ingredientName(event.id||null)} selected. Drag to either pot or use Add ingredient.`,returned:'Ingredient returned. Nothing added.'}[event.kind]||message);render();
});
function announce(res:{message:string}){message=res.message;render()}
function render(){
  const pot=workspace.activePot,s=pot.state,portion=workspace.activeStation.portion;
  $('status').textContent=message;$('pot-heading').textContent=`At the stove · ${pot.label}`;$('count').textContent=`${s.items.length} / 24 additions`;
  $('heat').innerHTML=`Heat <strong>${labels[s.heat]}</strong>`;$('heat').setAttribute('aria-label',`${pot.label} heat: ${labels[s.heat]}. Change heat`);
  $('heat-indicator').textContent=`${pot.label} · ${['Resting','A gentle simmer','Slowly bubbling','A rolling boil'][s.heat]}`;$('heat-indicator').dataset.heat=String(s.heat);
  $('reset').textContent=`Empty ${pot.label}`;$('pot-contents').textContent=s.items.length?`${pot.label}: ${list(s.items)}.`:'Clear broth. Add at least one ingredient before ladling.';
  $('selected-ingredient').textContent=workspace.selectedIngredient?`In hand: ${ingredientName(workspace.selectedIngredient)} · choose a pot or finish a filled bowl.`:'No ingredient selected. Open storage or use a stocked bin.';
  ($('inventory-panel') as HTMLElement).hidden=!workspace.openStorage;$('inventory-title').textContent=workspace.openStorage==='fridge'?'Refrigerator · chilled ingredients':'Pantry · cupboard ingredients';
  for(const kind of ['pantry','fridge'])$('open-'+kind).setAttribute('aria-expanded',String(workspace.openStorage===kind));
  document.querySelectorAll<HTMLButtonElement>('.ingredient').forEach(b=>{b.hidden=b.dataset.storage!==workspace.openStorage;b.setAttribute('aria-pressed',String(b.dataset.id===workspace.selectedIngredient))});
  document.querySelectorAll<HTMLButtonElement>('[data-pot]').forEach(b=>{const p=workspace.pots.find(p=>p.id===b.dataset.pot)!;b.textContent=`${p.label} · ${p.state.items.length} additions · ${labels[p.state.heat]}`;b.setAttribute('aria-pressed',String(p.id===workspace.selectedPot))});
  for(const slot of workspace.buffer){
    const use=$('use-'+slot.id) as HTMLButtonElement;use.innerHTML=slot.ingredient?`<img alt="" draggable="false" src="${assetUrl(slot.ingredient)}"><strong>${ingredientName(slot.ingredient)}</strong>`:'<strong>Empty bin</strong>';
    use.setAttribute('aria-label',`Use bin ${slot.id}: ${slot.ingredient?ingredientName(slot.ingredient):'empty'}`);use.setAttribute('aria-pressed',String(!!slot.ingredient&&slot.ingredient===workspace.selectedIngredient));
    const stock=$('stock-'+slot.id) as HTMLButtonElement;stock.textContent=slot.ingredient?'Replace':'Stock';stock.disabled=!workspace.selectedIngredient;($('clear-'+slot.id) as HTMLButtonElement).disabled=!slot.ingredient;
  }
  document.querySelectorAll<HTMLButtonElement>('[data-station]').forEach(b=>{const st=workspace.stations.find(s=>s.id===b.dataset.station)!;b.textContent=`${st.id} · ${st.portion?'Filled':'Empty'}`;b.setAttribute('aria-pressed',String(st.id===workspace.selectedStation))});
  $('portion-inspect').textContent=portion?`Bowl ${workspace.selectedStation} · from ${portion.source} (${labels[portion.heat]} at ladling). Soup: ${list(portion.items)}. Finish: ${list(portion.garnishes)}.`:`Bowl ${workspace.selectedStation} is empty. Select a main pot, then ladle a portion.`;
  $('ladle').textContent=`Ladle from ${pot.label}`;($('ladle') as HTMLButtonElement).disabled=!!portion||!s.items.length;($('garnish') as HTMLButtonElement).disabled=!portion||!workspace.selectedIngredient||portion.garnishes.length>=8;($('serve') as HTMLButtonElement).disabled=!portion;($('clear-station') as HTMLButtonElement).disabled=!portion;
  ($('add') as HTMLButtonElement).disabled=!scene.ready||!workspace.selectedIngredient||s.items.length>=24;($('stir') as HTMLButtonElement).disabled=!scene.ready;
  $('log-heading').textContent=`Completed servings · ${workspace.servedCount}`;
  if(workspace.completed.length)$('serving-log').replaceChildren(...workspace.completed.slice(0,3).map(entry=>{const li=document.createElement('li');li.textContent=`#${entry.number} · Bowl ${entry.station} · ${entry.portion.source}: ${list(entry.portion.items)}; finish: ${list(entry.portion.garnishes)}.`;return li}));
}
function cancelTrayDrag(){trayGesture.cancel();ghost?.remove();ghost=null;scene.dropTarget=false;scene.dropTargetPot=null;scene.externalDrag=false}
function bindIngredientDrag(b:HTMLButtonElement,getId:()=>string|null){
  b.addEventListener('pointerdown',ev=>{const id=getId();if(!id||!scene.ready||scene.gesture.active||scene.pinch||(ev.pointerType==='mouse'&&ev.button!==0))return;if(!trayGesture.begin(ev.pointerId,id,ev.clientX,ev.clientY))return;scene.externalDrag=true;workspace.selectIngredient(id);b.setPointerCapture(ev.pointerId)});
  b.addEventListener('pointermove',ev=>{const a=trayGesture.move(ev.pointerId,ev.clientX,ev.clientY);if(!a?.dragged)return;if(!ghost){ghost=document.createElement('img');ghost.id='drag-ghost';ghost.alt='';ghost.src=assetUrl(a.id);document.body.append(ghost)}ghost.style.left=`${ev.clientX-30}px`;ghost.style.top=`${ev.clientY-72}px`;scene.dropTargetPot=scene.potAtClient(ev.clientX,ev.clientY)?.id||null;scene.dropTarget=!!scene.dropTargetPot});
  b.addEventListener('pointerup',ev=>{const a=trayGesture.finish(ev.pointerId);if(!a)return;if(a.dragged){const pot=scene.potAtClient(ev.clientX,ev.clientY);if(pot){workspace.selectIngredient(a.id);const p=scene.worldPoint(ev.clientX,ev.clientY);scene.addIngredient({x:p.x,y:p.y-48/scene.zoom},pot.id)}else announce({message:'Ingredient returned to storage. Nothing added.'})}cancelTrayDrag();if(b.hasPointerCapture(ev.pointerId))b.releasePointerCapture(ev.pointerId);if(a.dragged)b.addEventListener('click',ev=>ev.stopImmediatePropagation(),{once:true,capture:true})});
  b.addEventListener('pointercancel',cancelTrayDrag);b.addEventListener('lostpointercapture',cancelTrayDrag);
}
for(const item of ingredients){const b=document.createElement('button');b.className='ingredient';b.dataset.id=item.id;b.dataset.storage=item.storage;b.innerHTML=`<img src="${assetUrl(item.id)}" alt="" draggable="false"><strong>${item.name}</strong><small>${item.note}</small>`;b.addEventListener('click',()=>announce(workspace.selectIngredient(item.id)));bindIngredientDrag(b,()=>item.id);$('ingredients').append(b)}
for(const slot of workspace.buffer){
  const card=document.createElement('div');card.className='buffer-card';card.innerHTML=`<span>BIN ${slot.id}</span><button id="use-${slot.id}" class="bin-use"></button><div><button id="stock-${slot.id}" aria-label="Stock or replace bin ${slot.id}">Stock</button><button id="clear-${slot.id}" aria-label="Clear bin ${slot.id}">Clear</button></div>`;$('buffer').append(card);
  const use=$('use-'+slot.id) as HTMLButtonElement;use.addEventListener('click',()=>announce(workspace.useSlot(slot.id)));bindIngredientDrag(use,()=>slot.ingredient);$('stock-'+slot.id).addEventListener('click',()=>announce(workspace.stock(slot.id,!!slot.ingredient)));$('clear-'+slot.id).addEventListener('click',()=>announce(workspace.clearSlot(slot.id)));
}
for(const p of workspace.pots){const b=document.createElement('button');b.dataset.pot=p.id;b.addEventListener('click',()=>announce(workspace.selectPot(p.id)));$('pot-tabs').append(b)}
for(const s of workspace.stations){const b=document.createElement('button');b.dataset.station=s.id;b.addEventListener('click',()=>announce(workspace.selectStation(s.id)));$('station-tabs').append(b)}
for(const kind of ['pantry','fridge'] as const)$('open-'+kind).addEventListener('click',()=>{scene.ensureKitchen();announce(workspace.storage(kind))});
$('close-storage').addEventListener('click',()=>{cancelTrayDrag();workspace.openStorage=null;render();$('open-pantry').focus()});
$('heat').addEventListener('click',()=>{workspace.activePot.state.cycleHeat();announce({message:`${workspace.activePot.label} heat: ${labels[workspace.activePot.state.heat]}. Other pot unchanged.`})});
$('stir').addEventListener('click',()=>scene.stir());$('add').addEventListener('click',()=>{scene.ensureKitchen();scene.addIngredient()});
for(const [id,fn] of Object.entries({ladle:()=>workspace.ladle(),garnish:()=>workspace.garnish(),serve:()=>workspace.serve(),'clear-station':()=>workspace.clearStation()}))$(id).addEventListener('click',()=>announce(fn()));
for(const [id,action] of Object.entries({'view-all':()=>scene.camera.overview(),'view-kitchen':()=>scene.camera.kitchen(),'zoom-in':()=>scene.zoomBy(1.25),'zoom-out':()=>scene.zoomBy(1/1.25)}))$(id).addEventListener('click',()=>{cancelTrayDrag();scene.cancelDrag();action()});
$('show-geometry').addEventListener('click',()=>{scene.showGeometry=!scene.showGeometry;$('show-geometry').setAttribute('aria-pressed',String(scene.showGeometry))});
$('reset').addEventListener('click',()=>{cancelTrayDrag();workspace.activePot.state.reset();scene.reset();announce({message:`${workspace.activePot.label} emptied. Other pot, prepared bowls and bins are unchanged.`})});
window.addEventListener('blur',()=>{cancelTrayDrag();scene.cancelDrag()});window.addEventListener('keydown',ev=>{if(ev.key==='Escape'){cancelTrayDrag();scene.cancelDrag();workspace.openStorage=null;render()}});render();
