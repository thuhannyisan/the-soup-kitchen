import {MAIN_POTS,BUFFER_SLOTS,FINISHING_STATIONS,STORAGE_UNITS,props} from './RestaurantLayout.js';
import {planToWorld} from './IsoGeometry.js';
import {workstationAt} from './geometry.js';
import {KitchenScene} from './KitchenScene.js';
import {KitchenInteraction,heatNames} from './KitchenInteraction.js';
import {ingredientName} from './KitchenWorkspace.js';
import type {WorldPoint} from './worldTypes.js';

const utensil=(kind:string)=>`<svg viewBox="0 0 44 44" aria-hidden="true">${kind==='spoon'?'<path d="M29 6L19 30" stroke="#705137" stroke-width="6" stroke-linecap="round"/><ellipse cx="17" cy="33" rx="7" ry="5" fill="#bd9564" transform="rotate(-26 17 33)"/>':kind==='ladle'?'<path d="M30 5L21 29" stroke="#c0c9b6" stroke-width="5" stroke-linecap="round"/><path d="M9 28Q10 42 24 36L28 29Z" fill="#aab9a3" stroke="#dee2cb" stroke-width="1.5"/>':'<circle cx="22" cy="22" r="15" fill="#343b30" stroke="#c1b68c" stroke-width="2"/><path class="dial-pointer" d="M22 22V11" stroke="#f2d59a" stroke-width="3" stroke-linecap="round"/>'}</svg>`;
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
      this.add('spoon',p.id,{x:p.position.x-42,y:p.position.y-62});
      this.add('ladle',p.id,{x:p.position.x+36,y:p.position.y-51});
    }
    for(const s of BUFFER_SLOTS)this.add('buffer',s.id,s.position);
    for(const s of FINISHING_STATIONS)this.add('station',s.id,s.position);
    this.add('pass','pass',planToWorld({x:9.8,y:props.find(p=>p.id==='counter-front')!.y},78));
    const sink=props.find(p=>p.id==='wash')!;this.add('sink','sink',planToWorld(sink,62));
    scene.useBin=id=>this.activate('buffer',id);
    scene.cancelBinTap=()=>interaction.cancelBinTap();
    scene.takeBin=id=>{const slot=scene.workspace.buffer.find(s=>s.id===id);return !!slot?.ingredient&&interaction.takeIngredient(slot.ingredient,{kind:'buffer',id}).ok;};
    scene.onFrame=()=>this.position();this.refresh();
  }
  add(kind:string,id:string,position:WorldPoint,existing?:HTMLButtonElement){
    const b=existing||document.createElement('button');
    b.className=`equipment-target equipment-${kind}`;b.dataset.equipment=kind;b.dataset.equipmentId=id;
    if(!existing)this.root.append(b);
    if(['knob','spoon','ladle'].includes(kind))b.innerHTML=utensil(kind);
    if(kind==='pass')b.innerHTML='<span class="pass-tray">↗</span><span class="equipment-caption">SERVING PASS</span>';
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
      }else if(kind==='spoon'){
        this.scene.workspace.selectPot(id);this.scene.stir();
      }else{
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
        if(kind==='ladle'){
          const res=this.interaction.scoop(id);this.announce(res);
          if(res.ok&&target?.kind==='station')this.pourBowl(target.id);
        }else if(kind==='buffer'){
          const slot=this.scene.workspace.buffer.find(s=>s.id===id);
          if(slot?.ingredient){const res=this.interaction.takeIngredient(slot.ingredient,{kind:'buffer',id});if(res.ok){if(target?.kind==='pot')this.scene.addIngredient(undefined,target.id);else if(target?.kind==='station')this.announce(this.interaction.touchBowl(target.id));else this.announce({message:'Ingredient in hand. Walk to nearby equipment to use it.'});}else this.announce(res);}
        }else if(kind==='station'){
          const pass=this.entries.find(e=>e.kind==='pass')!,screen=this.scene.camera.worldToScreen(pass.position),rect=this.scene.canvas.getBoundingClientRect();
          if(Math.hypot(ev.clientX-rect.left-screen.x,ev.clientY-rect.top-screen.y)<42){
            if(this.scene.requireNearby('pass','pass')){this.interaction.putDown();const res=this.interaction.touchBowl(id);if(res.ok)this.announce(this.interaction.deliver());else this.announce(res);}
          }
        }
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
    const hand=this.interaction.hand,source=hand?.kind==='ladle'?hand.portion.source:null;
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
    if(kind==='spoon'){w.selectPot(id);this.scene.stir();return;}
    if(kind==='ladle')res=this.interaction.scoop(id);
    if(kind==='station'){this.pourBowl(id);return;}
    if(kind==='buffer')res=this.interaction.stock(id);
    if(kind==='pass')res=this.interaction.deliver();
    if(kind==='sink')res=this.interaction.sink();
    if(kind==='pot'){
      w.selectPot(id);
      if(this.interaction.hand?.kind==='rinse'){
        w.activePot.state.reset();this.scene.reset();this.interaction.putDown();res={message:`${w.activePot.label} emptied and rinsed.`};
      }else if(w.selectedIngredient){this.scene.addIngredient(undefined,id);return;}
      else res={message:`${w.activePot.label}: ${w.activePot.state.items.map(ingredientName).join(', ')||'clear broth'}. Use the spoon to stir, the round knob for heat, or the ladle to scoop.`};
    }
    if(res)this.announce(res);
  }
  refresh(){
    const w=this.scene.workspace;
    for(const {button:b,kind,id} of this.entries){
      const pot=w.pots.find(p=>p.id===id);let label='';
      if(kind==='storage'){label=`Open ${id==='fridge'?'refrigerator':id==='cupboard'?'ceiling cupboard':'pantry'}`;b.setAttribute('aria-expanded',String(w.openStorage===id));}
      if(kind==='pot')label=`${pot!.label}: ${pot!.state.items.length} ingredient${pot!.state.items.length===1?'':'s'}. ${w.selectedIngredient?'Tap to add '+ingredientName(w.selectedIngredient):'Tap to inspect or add held ingredient'}`;
      if(kind==='knob'){
        const heat=pot!.state.heat;label=`${pot!.label} burner knob`;
        b.setAttribute('aria-valuenow',String(heat));b.setAttribute('aria-valuetext',heatNames[heat]);b.style.setProperty('--dial-angle',`${-135+heat*90}deg`);
        b.dataset.heat=String(heat);b.dataset.caption=heatNames[heat];
      }
      if(kind==='spoon')label=`Stir ${pot!.label} with wooden spoon`;
      if(kind==='ladle'){label=`Scoop ${pot!.label} with ladle`;b.classList.toggle('is-held',this.interaction.hand?.kind==='ladle'&&this.interaction.hand.portion.source===pot!.label);}
      if(kind==='buffer'){const slot=w.buffer.find(s=>s.id===id)!;label=`Prep bin ${id}: ${slot.ingredient?ingredientName(slot.ingredient):'empty'}. Tap to take; double tap or Shift+Enter to place or swap`;}
      if(kind==='station'){
        const bowl=w.stations.find(s=>s.id===id)!;label=`Clay bowl ${id}: ${bowl.portion?'filled':'empty'}. ${bowl.portion&&w.selectedIngredient?'Tap to finish with '+ingredientName(w.selectedIngredient):'Pour, finish or pick up'}`;
        b.classList.toggle('is-held',this.interaction.hand?.kind==='bowl'&&this.interaction.hand.station===id);
      }
      if(kind==='pass')label='Serving pass: deliver carried bowl';
      if(kind==='sink')label='Sink: rinse a carried bowl or choose a pot to empty';
      b.setAttribute('aria-label',label);b.title=label;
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
      const nearby=s.canUseEquipment(e.kind,e.id);
      e.button.dataset.nearby=String(nearby);
      e.button.setAttribute('aria-description',nearby?'Within reach. Ready to use.':'Out of reach. Activate to walk closer, then tap again to use.');
      e.button.hidden=p.x<0||p.x>s.width||p.y<90||p.y>s.height-(s.width<356?166:120)||(s.zoom<.5&&['knob','spoon','ladle'].includes(e.kind));
    }
  }
}
