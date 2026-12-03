import {MAIN_POTS,BUFFER_SLOTS,FINISHING_STATIONS,STORAGE_UNITS,WALL_TOOLS,SERVING_SPOTS,TRASH_CAN,COUNTER_DEVICES,props} from './RestaurantLayout.js';
import {planToWorld} from './IsoGeometry.js';
import {workstationAt} from './geometry.js';
import {KitchenScene} from './KitchenScene.js';
import {KitchenInteraction,heatNames} from './KitchenInteraction.js';
import {ingredientName} from './KitchenWorkspace.js';
import type {WorldPoint} from './worldTypes.js';

const utensil=()=>'<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="15" fill="#343b30" stroke="#c1b68c" stroke-width="2"/><path class="dial-pointer" d="M22 22V11" stroke="#f2d59a" stroke-width="3" stroke-linecap="round"/></svg>';

type Equipment={button:HTMLButtonElement;position:WorldPoint;kind:string;id:string};

/** Accessible hit areas follow the same camera transform as the physical objects. */
export class EquipmentControls {
  entries:Equipment[]=[];
  root:HTMLElement;
  cancellations:(()=>void)[]=[];
  scene:KitchenScene;
  interaction:KitchenInteraction;
  announce:(res:{message:string})=>void;
  constructor(scene:KitchenScene,interaction:KitchenInteraction,announce:(res:{message:string})=>void){
    this.scene=scene;this.interaction=interaction;this.announce=announce;
    this.root=document.getElementById('equipment')!;
    for(const unit of STORAGE_UNITS){
      const b=document.getElementById('open-'+unit.id) as HTMLButtonElement;
      this.add('storage',unit.id,unit.position,b);
    }
    for(const p of MAIN_POTS){
      this.add('pot',p.id,p.position);
      this.add('knob',p.id,{x:p.position.x+4,y:p.position.y+68});
    }
    for(const tool of WALL_TOOLS)this.add('tool',tool.id,tool.position);
    for(const s of BUFFER_SLOTS)this.add('buffer',s.id,s.position);
    for(const s of FINISHING_STATIONS)this.add('station',s.id,s.position);
    for(const s of SERVING_SPOTS)this.add('seat',s.id,s.position);
    this.add('trash',TRASH_CAN.id,TRASH_CAN.position);
    for(const device of COUNTER_DEVICES)this.add('counter-device',device.id,device.position);
    const sink=props.find(p=>p.id==='wash')!;this.add('sink','sink',planToWorld(sink,62));
    scene.useBin=id=>this.activate('buffer',id);
    scene.usePot=id=>this.activate('pot',id);
    scene.useEquipment=(kind,id)=>this.activate(kind,id);
    scene.getCarried=()=>interaction.carriedItem();
    scene.cancelBinTap=()=>interaction.cancelBinTap();
    scene.takeBin=id=>{const slot=scene.workspace.buffer.find(s=>s.id===id);return !!slot?.ingredient&&interaction.takeIngredient(slot.ingredient,{kind:'buffer',id}).ok;};
    scene.onFrame=()=>this.position();this.refresh();
  }
  add(kind:string,id:string,position:WorldPoint,existing?:HTMLButtonElement){
    const b=existing||document.createElement('button');
    b.className=`equipment-target equipment-${kind}`;b.dataset.equipment=kind;b.dataset.equipmentId=id;
    if(!existing)this.root.append(b);
    if(kind==='knob')b.innerHTML=utensil();
    if(kind==='trash')b.innerHTML='<span class="equipment-caption">DISCARD BOWL</span>';
    if(kind==='sink')b.innerHTML='<span class="equipment-caption">RINSE</span>';
    this.entries.push({button:b,position,kind,id});
    let drag:{x:number;y:number;moved:boolean;pointerId:number}|null=null,suppress=false;
    b.addEventListener('pointerdown',ev=>{
      if(ev.button!==0||!this.scene.ready)return;
      if(this.scene.externalDrag||this.scene.gesture.active||this.scene.pinch){ev.preventDefault();return;}
      if(!this.scene.canUseEquipment(kind,id)){this.interaction.cancelBinTap();suppress=true;this.scene.approachEquipment(kind,id);return;}
      this.scene.requireNearby(kind,id);
      drag={x:ev.clientX,y:ev.clientY,moved:false,pointerId:ev.pointerId};suppress=false;
      this.scene.camera.stop();b.setPointerCapture(ev.pointerId);this.scene.externalDrag=true;
    });
    b.addEventListener('pointermove',ev=>{
      if(!drag||drag.pointerId!==ev.pointerId)return;
      if(!this.scene.canUseEquipment(kind,id))return;
      drag.moved ||= Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)>7;
      if(!drag.moved)return;
      this.interaction.cancelBinTap();
      if(kind==='knob'){
        const r=b.getBoundingClientRect(),angle=Math.atan2(ev.clientY-r.top-r.height/2,ev.clientX-r.left-r.width/2);
        // The gap under the dial maps to the nearest end stop.
        const degrees=(angle*180/Math.PI+585)%360;
        const value=degrees<=270?Math.round(degrees/90):degrees<315?3:0;
        this.announce(this.interaction.turnHeat(id,value));
      }else if(kind==='buffer'){
        b.classList.add('is-dragging');b.style.translate=`${ev.clientX-drag.x}px ${ev.clientY-drag.y}px`;
      }
    });
    const cancel=()=>{if(!drag)return;const pointerId=drag.pointerId;drag=null;b.classList.remove('is-dragging');b.style.translate='';this.scene.externalDrag=false;if(b.hasPointerCapture(pointerId))b.releasePointerCapture(pointerId);};
    this.cancellations.push(cancel);
    b.addEventListener('pointerup',ev=>{
      if(!drag||drag.pointerId!==ev.pointerId)return;const moved=drag.moved;suppress=moved;
      if(!this.scene.canUseEquipment(kind,id)){suppress=true;cancel();return;}
      if(moved){
        const p=this.scene.worldPoint(ev.clientX,ev.clientY),target=workstationAt(p,this.scene.zoom);
        if(kind==='buffer'){
          const slot=this.scene.workspace.buffer.find(s=>s.id===id);
          if(slot?.ingredient){const res=this.interaction.takeIngredient(slot.ingredient,{kind:'buffer',id});if(res.ok){if(target?.kind==='pot')this.scene.addIngredient(undefined,target.id);else if(target?.kind==='station')this.announce(this.interaction.touchBowl(target.id));else this.announce({message:'Ingredient in hand. Walk to nearby equipment to use it.'});}else this.announce(res);}
        }else if(kind==='station')this.announce({message:'Tap a filled bowl to pick it up, walk to a chair, then tap its empty bowl spot.'});
      }
      cancel();if(b.hasPointerCapture(ev.pointerId))b.releasePointerCapture(ev.pointerId);
    });
    const cancelGesture=()=>{if(drag){this.interaction.cancelBinTap();cancel();}};
    b.addEventListener('pointercancel',cancelGesture);b.addEventListener('lostpointercapture',cancelGesture);
    b.addEventListener('click',()=>{if(suppress){suppress=false;return}this.activate(kind,id);});
    if(kind==='buffer')b.addEventListener('keydown',ev=>{
      if(ev.shiftKey&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();this.announce(this.interaction.placeInBin(id));}
    });
    if(kind==='knob'){
      b.setAttribute('role','slider');b.setAttribute('aria-valuemin','0');b.setAttribute('aria-valuemax','3');
      b.addEventListener('keydown',ev=>{
        const current=this.scene.workspace.pots.find(p=>p.id===id)!.state.heat;
        const values:Record<string,number>={ArrowUp:current+1,ArrowRight:current+1,ArrowDown:current-1,ArrowLeft:current-1,Home:0,End:3};
        if(ev.key in values){ev.preventDefault();if(this.scene.requireNearby(kind,id))this.announce(this.interaction.turnHeat(id,values[ev.key]));}
      });
    }
  }
  cancel(){this.interaction.cancelBinTap();for(const cancel of this.cancellations)cancel();}
  pourBowl(id:string){
    const hand=this.interaction.hand,source=hand?.kind==='ladle'?hand.portion?.source:null;
    const res=this.interaction.touchBowl(id);
    if(res.ok&&source)this.scene.pour(source,id);
    this.announce(res);
  }
  activate(kind:string,id:string){
    if(kind!=='buffer')this.interaction.cancelBinTap();
    if(!this.scene.canUseEquipment(kind,id)){this.interaction.cancelBinTap();this.scene.approachEquipment(kind,id);return;}
    if(!this.scene.requireNearby(kind,id))return;
    if(this.scene.zoom<(kind==='buffer' ? .8 : .5)&&kind!=='storage'){
      this.interaction.cancelBinTap();
      const target=this.entries.find(e=>e.kind===kind&&e.id===id)!;
      this.scene.camera.view='free';this.scene.camera.focus(target.position,kind==='buffer'?1.05:.7);
      this.announce({message:'Moving closer to the equipment. Tap it again to use it.'});return;
    }
    const w=this.scene.workspace;let res;
    if(kind==='storage')res=w.storage(id as 'pantry'|'fridge'|'cupboard');
    if(kind==='knob'){const p=w.pots.find(p=>p.id===id)!;res=this.interaction.turnHeat(id,(p.state.heat+1)%4);}
    if(kind==='tool')res=this.interaction.equip(id as 'ladle'|'spatula');
    if(kind==='station'){this.pourBowl(id);return;}
    if(kind==='buffer')res=this.interaction.stock(id);
    if(kind==='seat')res=this.interaction.deliver(id);
    if(kind==='trash')res=this.interaction.trash();
    if(kind==='sink')res=this.interaction.sink();
    if(kind==='counter-device'){
      if(id==='laptop')res={message:this.scene.restaurant.toggleLaptop()?'Laptop screen on.':'Laptop screen off.'};
      else res={message:`Cash register · ${w.servedCount} ${w.servedCount===1?'bowl':'bowls'} served today.`};
    }
    if(kind==='pot'){
      w.selectPot(id);
      if(this.interaction.hand?.kind==='spatula'){
        res=this.interaction.stir(id);if(res.ok)this.scene.stir();
      }else if(this.interaction.hand?.kind==='ladle')res=this.interaction.scoop(id);
      else if(this.interaction.hand?.kind==='rinse'){
        w.activePot.state.reset();this.scene.reset();this.interaction.putDown();res={message:`${w.activePot.label} emptied and rinsed.`};
      }else if(w.selectedIngredient){this.scene.addIngredient(undefined,id);return;}
      else res={message:`${w.activePot.label}: ${w.activePot.state.items.map(ingredientName).join(', ')||'clear broth'}. Equip the wall spatula or ladle, then tap either pot.`};
    }
    if(res)this.announce(res);
  }
  refresh(){
    const w=this.scene.workspace;
    for(const {button:b,kind,id} of this.entries){
      const pot=w.pots.find(p=>p.id===id);let label='';
      if(kind==='storage'){label=`Open ${id==='fridge'?'refrigerator':id==='cupboard'?'ceiling cupboard':'pantry'}`;b.setAttribute('aria-expanded',String(w.openStorage===id));}
      if(kind==='pot')label=`${pot!.label}: ${pot!.state.items.length} ingredient${pot!.state.items.length===1?'':'s'}. ${this.interaction.hand?.kind==='spatula'?'Tap to stir':this.interaction.hand?.kind==='ladle'?'Tap to scoop with equipped ladle':w.selectedIngredient?'Tap to add '+ingredientName(w.selectedIngredient):'Tap to inspect'}`;
      if(kind==='knob'){
        const heat=pot!.state.heat;label=`${pot!.label} burner knob`;
        b.setAttribute('aria-valuenow',String(heat));b.setAttribute('aria-valuetext',heatNames[heat]);b.style.setProperty('--dial-angle',`${-135+heat*90}deg`);
        b.dataset.heat=String(heat);b.dataset.caption=heatNames[heat];
      }
      if(kind==='tool'){const held=this.interaction.hand?.kind===id;label=`${held?'Return':'Equip'} wall ${id}. Equip first, then tap either pot`;b.classList.toggle('is-held',held);}
      if(kind==='buffer'){const slot=w.buffer.find(s=>s.id===id)!;label=`Prep bin ${id}: ${slot.ingredient?ingredientName(slot.ingredient):'empty'}. Tap to take; double tap or Shift+Enter to place or swap`;}
      if(kind==='station'){
        const bowl=w.stations.find(s=>s.id===id)!,carried=w.isCarryingBowl(id);
        label=`Clay bowl ${id}: ${carried?'being carried':bowl.portion?'filled':'empty'}.`;
        if(!carried)label+=bowl.portion&&w.selectedIngredient
          ?` Tap to finish with ${ingredientName(w.selectedIngredient)}.`
          :' Pour, finish or pick up.';
        b.classList.toggle('is-held',carried);
      }
      if(kind==='seat'){
        const spot=SERVING_SPOTS.find(s=>s.id===id)!,place=w.diningSpots.find(s=>s.id===id)!,occupied=!!place.portion;
        label=`${spot.label} (${id}): ${occupied?'bowl placed; cannot replace':place.customerId?'seated customer; carry a bowl here to serve':'empty chair; wait for a customer to sit'}`;
        b.dataset.occupied=String(occupied);
        b.dataset.customer=String(!!place.customerId);
      }
      if(kind==='trash')label='Trash can: discard the carried bowl';
      if(kind==='counter-device')label=COUNTER_DEVICES.find(d=>d.id===id)!.label;
      if(kind==='sink')label='Sink: rinse a carried bowl or choose a pot to empty';
      b.setAttribute('aria-label',label);
      b.title=kind==='seat'?(b.dataset.occupied==='true'?'A bowl is already in front of this chair.':b.dataset.customer==='true'?'Serve the customer seated here.':'Wait for a customer to sit here.'):label;
    }
  }
  position(){
    const s=this.scene;
    this.root.hidden=false;
    this.root.dataset.zoom=s.zoom<.45?'overview':'close';
    for(const e of this.entries){
      const p=s.camera.worldToScreen(e.position);
      e.button.style.left=`${p.x}px`;e.button.style.top=`${p.y}px`;
      if(e.kind==='buffer'){e.button.style.width=`${Math.max(12,48*s.zoom)}px`;e.button.style.height=`${Math.max(12,24*s.zoom)}px`;e.button.style.minHeight='0';}
      if(e.kind==='seat'){e.button.style.width=`${Math.max(12,36*s.zoom)}px`;e.button.style.height=`${Math.max(12,28*s.zoom)}px`;e.button.style.minHeight='0';}
      if(e.kind==='counter-device'){e.button.style.width=`${40*s.zoom}px`;e.button.style.height=`${32*s.zoom}px`;e.button.style.minHeight='0';}
      const nearby=s.canUseEquipment(e.kind,e.id);
      e.button.dataset.nearby=String(nearby);
      e.button.setAttribute('aria-description',nearby?'Within reach. Ready to use.':'Out of reach. Activate to walk closer, then tap again to use.');
      e.button.hidden=p.x<0||p.x>s.width||p.y<0||p.y>s.height||(s.zoom<.5&&e.kind==='knob');
    }
  }
}
