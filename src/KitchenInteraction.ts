import {KitchenWorkspace,ingredientName} from './KitchenWorkspace.js';
import type {Portion,Result} from './KitchenWorkspace.js';

export const heatNames=['Off','Low','Medium','High'];
type Hand={kind:'ladle';portion:Portion}|{kind:'bowl';station:string}|{kind:'rinse'}|null;
const reply=(ok:boolean,message:string):Result=>({ok,message});
/** Things in the player's hand belong to equipment, never to a remote control panel. */
export class KitchenInteraction {
  hand:Hand=null;
  workspace:KitchenWorkspace;
  constructor(workspace:KitchenWorkspace){this.workspace=workspace;}
  putDown(){this.hand=null;this.workspace.selectedIngredient=null;return reply(true,'Hands free. Tools returned to their places.');}
  takeIngredient(id:string){const res=this.workspace.selectIngredient(id);if(res.ok)this.hand=null;return res;}
  turnHeat(id:string,value:number){
    const pot=this.workspace.pots.find(p=>p.id===id);
    if(!pot)return reply(false,'Choose a burner.');
    pot.state.heat=Math.max(0,Math.min(3,Math.round(value)));this.workspace.selectedPot=id;
    return reply(true,`${pot.label} burner: ${heatNames[pot.state.heat]}.`);
  }
  scoop(id:string){
    const w=this.workspace,p=w.pots.find(p=>p.id===id);
    if(!p?.state.items.length)return reply(false,'Add an ingredient to this pot before scooping.');
    if(this.hand?.kind==='bowl')return reply(false,'Put the bowl on the serving pass or put it down first.');
    w.selectPot(id);w.selectedIngredient=null;
    this.hand={kind:'ladle',portion:{source:p.label,items:[...p.state.items],garnishes:[],heat:p.state.heat}};
    return reply(true,`Ladle filled from ${p.label}. Tap an empty clay bowl to pour.`);
  }
  touchBowl(id:string){
    const w=this.workspace;w.selectStation(id);const bowl=w.activeStation;
    if(this.hand?.kind==='ladle'){
      if(bowl.portion)return reply(false,`Bowl ${id} is full. Pour into an empty bowl.`);
      const p=this.hand.portion;bowl.portion={...p,items:[...p.items],garnishes:[...p.garnishes]};this.hand=null;
      return reply(true,`Poured ${p.source} into bowl ${id}. Add a finishing ingredient, or pick up the bowl.`);
    }
    if(this.hand?.kind==='bowl')return reply(false,'Carry this bowl to the serving pass, or put it down first.');
    if(this.hand?.kind==='rinse'){w.clearStation();this.hand=null;return reply(true,`Bowl ${id} rinsed.`);}
    if(w.selectedIngredient)return w.garnish();
    if(!bowl.portion)return reply(false,`Bowl ${id} is empty. Take a ladle from a pot first.`);
    this.hand={kind:'bowl',station:id};return reply(true,`Carrying bowl ${id}. Tap the serving pass to send it out.`);
  }
  deliver(){
    if(this.hand?.kind!=='bowl')return reply(false,'Pick up a filled clay bowl, then bring it to the serving pass.');
    this.workspace.selectStation(this.hand.station);const res=this.workspace.serve();
    if(res.ok){this.hand=null;return reply(true,`Bowl sent to the serving pass. ${this.workspace.servedCount} served.`);}return res;
  }
  sink(){
    if(this.hand?.kind==='bowl'){this.workspace.selectStation(this.hand.station);this.workspace.clearStation();this.hand=null;return reply(true,'Bowl rinsed and returned to the counter.');}
    this.workspace.selectedIngredient=null;this.hand={kind:'rinse'};return reply(true,'Rinse ready. Tap the pot or bowl you want to empty. Escape puts it down.');
  }
  stock(id:string){
    const w=this.workspace,slot=w.buffer.find(s=>s.id===id);
    if(this.hand?.kind==='rinse'){this.hand=null;return w.clearSlot(id);}
    if(w.selectedIngredient&&slot?.ingredient!==w.selectedIngredient)return w.stock(id,true);
    const res=w.useSlot(id);if(res.ok)this.hand=null;return res;
  }
  describe(){
    if(this.hand?.kind==='ladle')return `Ladle · ${this.hand.portion.source} → empty bowl`;
    if(this.hand?.kind==='bowl')return `Bowl ${this.hand.station} → serving pass`;
    if(this.hand?.kind==='rinse')return 'Rinse → tap a pot, bowl or prep bin';
    return this.workspace.selectedIngredient?`${ingredientName(this.workspace.selectedIngredient)} → pot, bowl or prep bin`:'Hands free';
  }
}
