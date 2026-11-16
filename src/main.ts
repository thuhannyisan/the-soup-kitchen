import {storageNames,storedIngredients} from './ingredients.js';
import {ingredients} from './state.js';
import {KitchenWorkspace} from './KitchenWorkspace.js';
import {KitchenScene} from './KitchenScene.js';
import {KitchenInteraction} from './KitchenInteraction.js';
import {EquipmentControls} from './EquipmentControls.js';
import {assetUrl} from './assets.js';
const workspace=new KitchenWorkspace();
const interaction=new KitchenInteraction(workspace,(kind,id)=>scene.requireNearby(kind,id));
const $=(id:string)=>document.getElementById(id)!;
const inventory=$('inventory-panel') as HTMLDialogElement;
let inventoryKind:string|null=null,category='All';
let inventoryOpener:HTMLElement|null=null;
let message='Tap floor to walk. Walk close to equipment to use it, or tap distant equipment to walk over first. Drag floor to pan.';
let equipment:EquipmentControls|null=null;
const scene=new KitchenScene(workspace,event=>{if(event.message)message=event.message;render();});
equipment=new EquipmentControls(scene,interaction,announce);
function announce(res:{message:string}){message=res.message;render();}
function closeInventory(){workspace.openStorage=null;if(inventory.open)inventory.close();inventoryOpener?.focus();render();}
function render(){
  $('status').textContent=message;
  $('hand-description').textContent=interaction.describe();
  ($('put-down') as HTMLButtonElement).hidden=!interaction.hand&&!workspace.selectedIngredient;
  $('served-count').textContent=String(workspace.servedCount);
  const kind=workspace.openStorage;
  if(kind){
    if(kind!==inventoryKind){
      inventoryKind=kind;category='All';($('inventory-search') as HTMLInputElement).value='';
      $('inventory-categories').replaceChildren(...['All',...new Set(storedIngredients(kind).map(i=>i.category))].map(name=>{
        const b=document.createElement('button');b.textContent=name;b.dataset.category=name;b.addEventListener('click',()=>{category=name;render();});return b;
      }));
    }
    $('inventory-title').textContent=storageNames[kind];
    $('inventory-help').textContent=kind==='cupboard'?'Ready-to-use spice jars. Refill them from the pantry.':kind==='fridge'?'Meat, seafood, eggs and milk, kept chilled.':'Vegetables, fruits, dry goods and bulk spice refills.';
    const query=($('inventory-search') as HTMLInputElement).value.trim().toLowerCase();let count=0;
    document.querySelectorAll<HTMLElement>('.inventory-item').forEach(card=>{
      const item=ingredients.find(i=>i.id===card.dataset.id)!;
      const visible=storedIngredients(kind).includes(item)&&(category==='All'||item.category===category)&&`${item.name} ${item.category}`.toLowerCase().includes(query);
      card.hidden=!visible;if(visible)count++;
      const b=card.querySelector('button')!;b.disabled=!!(item.spice&&kind==='cupboard'&&!workspace.readySpices.has(item.id));
      b.textContent=item.spice?(kind==='pantry'?'Refill cupboard':workspace.readySpices.has(item.id)?'Take spice':'Refill from pantry'):'Take ingredient';
    });
    document.querySelectorAll<HTMLButtonElement>('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
    $('inventory-count').textContent=`${count} ingredient${count===1?'':'s'}`;$('inventory-empty').hidden=count>0;
    if(!inventory.open){inventoryOpener=document.activeElement as HTMLElement;scene.player.stop();scene.cancelDrag();$('inventory-feedback').textContent='';inventory.showModal();}
  }else if(inventory.open)inventory.close();
  equipment?.refresh();
}
for(const item of ingredients){
  const card=document.createElement('article');card.className='inventory-item';card.dataset.id=item.id;
  card.innerHTML=`<img src="${assetUrl(item.id)}" alt="" draggable="false"><h3>${item.name}</h3><small>${item.note}</small>`;
  const b=document.createElement('button');b.addEventListener('click',()=>{
    if(!workspace.openStorage||!scene.requireNearby('storage',workspace.openStorage))return;
    if(item.spice&&workspace.openStorage==='pantry'){const res=workspace.refillSpice(item.id);$('inventory-feedback').textContent=res.message;announce(res);}
    else{const res=interaction.takeIngredient(item.id);announce(res);if(res.ok)closeInventory();}
  });card.append(b);$('ingredients').append(card);
}
$('put-down').addEventListener('click',()=>announce(interaction.putDown()));
$('close-storage').addEventListener('click',closeInventory);
inventory.addEventListener('cancel',ev=>{ev.preventDefault();closeInventory();});
inventory.addEventListener('click',ev=>{if(ev.target===inventory){const r=inventory.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)closeInventory();}});
$('inventory-search').addEventListener('input',render);
for(const [id,action] of Object.entries({'view-all':()=>scene.camera.overview(),'view-kitchen':()=>scene.camera.kitchen(),'view-player':()=>scene.showPlayer(),'zoom-in':()=>scene.zoomBy(1.25),'zoom-out':()=>scene.zoomBy(1/1.25)}))$(id).addEventListener('click',()=>{scene.cancelDrag();scene.followPlayer=false;action();});
window.addEventListener('blur',()=>{scene.cancelDrag();equipment?.cancel();});
window.addEventListener('keydown',ev=>{if(ev.key==='Escape'){scene.cancelDrag();equipment?.cancel();if(inventory.open)closeInventory();else announce(interaction.putDown());}});
render();
