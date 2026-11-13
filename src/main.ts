import {KitchenState, ingredients} from './state.js';
import {KitchenScene} from './KitchenScene.js';
import {PointerGesture} from './geometry.js';
import {assetUrl} from './assets.js';

const state=new KitchenState();
const $=(id:string)=>document.getElementById(id)!;
const labels=['Off','Low','Medium','High'];
let message='Pick something from the counter. Drag it to the pot, or tap to select.';
let ghost:HTMLImageElement|null=null;
const trayGesture=new PointerGesture();

function render() {
  document.querySelectorAll<HTMLButtonElement>('.ingredient').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.id===state.selected));
  });
  const heatButton=$('heat') as HTMLButtonElement;
  heatButton.innerHTML=`Heat <strong>${labels[state.heat]}</strong>`;
  heatButton.setAttribute('aria-label',`Heat: ${labels[state.heat]}. Change heat`);
  $('count').textContent=`${state.items.length} / 24 additions`;
  $('heat-indicator').textContent=['Resting','A gentle simmer','Slowly bubbling','A rolling boil'][state.heat];
  $('heat-indicator').dataset.heat=String(state.heat);
  $('status').textContent=message;
  ($('add') as HTMLButtonElement).disabled=!scene.ready || !state.selected || state.items.length>=24;
  ($('stir') as HTMLButtonElement).disabled=!scene.ready;
}

const scene=new KitchenScene(state,event=>{
  const name=ingredients.find(i=>i.id===(event.id||state.selected))?.name;
  switch(event.kind) {
    case 'selected': message=`${name} in hand. Drag to the pot, or tap the pot to add.`;break;
    case 'added': message=`${name} falls into the broth. Watch it settle, then give it a stir.`;break;
    case 'returned': message=`${name} returned to the counter. Nothing added.`;break;
    case 'full': message='A generous potful. Stir it, or start fresh for another experiment.';break;
    case 'empty': message='Choose an ingredient from the counter or the board first.';break;
    case 'stirred': message='A slow wooden spoon. Everything comes together.';break;
  }
  render();
});

function cancelTrayDrag() {
  trayGesture.cancel();ghost?.remove();ghost=null;scene.dropTarget=false;
}

for (const item of ingredients) {
  const b=document.createElement('button');
  b.className='ingredient';b.dataset.id=item.id;b.setAttribute('aria-pressed','false');
  b.innerHTML=`<img src="${assetUrl(item.id)}" alt="" draggable="false"><strong>${item.name}</strong><small>${item.note}</small>`;
  // Native click also handles keyboard and assistive input. It only selects.
  b.addEventListener('click',()=>{
    state.select(item.id);scene.ensureKitchen();message=`${item.name} selected. Tap the pot or Add to pot.`;render();
  });
  b.addEventListener('pointerdown',ev=>{
    if (!scene.ready || (ev.pointerType==='mouse' && ev.button!==0)) return;
    if (!trayGesture.begin(ev.pointerId,item.id,ev.clientX,ev.clientY)) return;
    state.select(item.id);b.setPointerCapture(ev.pointerId);render();
  });
  b.addEventListener('pointermove',ev=>{
    const a=trayGesture.move(ev.pointerId,ev.clientX,ev.clientY);
    if (!a?.dragged) return;
    if (!ghost) {ghost=document.createElement('img');ghost.id='drag-ghost';ghost.alt='';ghost.src=assetUrl(item.id);document.body.append(ghost)}
    ghost.style.left=`${ev.clientX-30}px`;ghost.style.top=`${ev.clientY-72}px`;
    scene.dropTarget=scene.isPot(ev.clientX,ev.clientY);
  });
  b.addEventListener('pointerup',ev=>{
    const a=trayGesture.finish(ev.pointerId);
    if (!a) return;
    if (a.dragged) {
      if (scene.isPot(ev.clientX,ev.clientY)) {
        const p=scene.worldPoint(ev.clientX,ev.clientY);
        state.select(item.id);
        scene.addIngredient({x:p.x,y:p.y-48/scene.zoom});
      } else {message=`${item.name} returned to the board. Nothing added.`;render()}
    }
    ghost?.remove();ghost=null;scene.dropTarget=false;
    if (b.hasPointerCapture(ev.pointerId)) b.releasePointerCapture(ev.pointerId);
    // Prevent a synthetic click after dragging from replacing the cooking feedback.
    if (a.dragged) b.addEventListener('click',ev=>ev.stopImmediatePropagation(),{once:true,capture:true});
  });
  b.addEventListener('pointercancel',cancelTrayDrag);
  b.addEventListener('lostpointercapture',cancelTrayDrag);
  $('ingredients').append(b);
}

$('heat').addEventListener('click',()=>{
  state.cycleHeat();
  message=state.heat?`${labels[state.heat]} heat. Give the broth a moment to respond.`:'Heat off. The bubbles and steam slowly settle.';
  render();
});
$('stir').addEventListener('click',()=>scene.stir());
$('add').addEventListener('click',()=>{scene.ensureKitchen();scene.addIngredient()});
for(const [id,action] of Object.entries({
  'view-all':()=>scene.camera.overview(),
  'view-kitchen':()=>scene.camera.kitchen(),
  'zoom-in':()=>scene.zoomBy(1.25),
  'zoom-out':()=>scene.zoomBy(1/1.25)
}))$(id).addEventListener('click',()=>{cancelTrayDrag();scene.cancelDrag();action()});
$('show-geometry').addEventListener('click',()=>{
  scene.showGeometry=!scene.showGeometry;
  $('show-geometry').setAttribute('aria-pressed',String(scene.showGeometry));
});
$('reset').addEventListener('click',()=>{
  cancelTrayDrag();state.reset();scene.reset();
  message='A fresh pot of broth. Make yourself at home.';render();
});
window.addEventListener('blur',()=>{cancelTrayDrag();scene.cancelDrag()});
window.addEventListener('keydown',ev=>{if(ev.key==='Escape'){cancelTrayDrag();scene.cancelDrag()}});
render();
