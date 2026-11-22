import {KitchenWorkspace,ingredientName} from './KitchenWorkspace.js';
import {ingredients,inventoryActions} from './ingredients.js';
import type {Portion,Result} from './KitchenWorkspace.js';
import type {HeldItem} from './HeldItems.js';

export const heatNames=['Off','Low','Medium','High'];
export const BIN_DOUBLE_TAP_MS=350;
type HeldTool=
  |{kind:'ladle';portion:null}
  |{kind:'ladle';portion:Portion;poursRemaining:1|2}
  |{kind:'spatula'}|{kind:'rinse'}|null;
const reply=(ok:boolean,message:string):Result=>({ok,message});
/** Things in the player's hand belong to equipment, never to a remote control panel. */
export class KitchenInteraction {
  private heldTool:HeldTool=null;
  lastBinTap:{id:string;time:number;ingredient:string|null;after:string|null;contents:string}|null=null;
  workspace:KitchenWorkspace;
  canUse:(kind:string,id:string)=>boolean;
  constructor(workspace:KitchenWorkspace,canUse:(kind:string,id:string)=>boolean=()=>true){this.workspace=workspace;this.canUse=canUse;}
  get hand():HeldTool|{kind:'bowl'}{return this.workspace.carriedBowl?{kind:'bowl'}:this.heldTool;}
  tooFar(){return reply(false,'Walk closer to this equipment before using it.');}
  cancelBinTap(){this.lastBinTap=null;}
  putDown(){
    this.cancelBinTap();
    if(this.workspace.carriedBowl)return this.workspace.returnBowls();
    this.heldTool=null;this.workspace.selectedIngredient=null;return reply(true,'Hands free. Tools returned to their places.');
  }
  takeIngredient(id:string,source?:{kind:string;id:string}){
    this.cancelBinTap();
    const target=source||(this.workspace.openStorage?{kind:'storage',id:this.workspace.openStorage}:null);
    if(target&&!this.canUse(target.kind,target.id))return this.tooFar();
    if(this.workspace.carriedBowl)return reply(false,'Serve or put down the bowls you are carrying before taking an ingredient.');
    const res=this.workspace.selectIngredient(id);if(res.ok)this.heldTool=null;return res;
  }
  useStorageItem(id:string,action:'take'|'refill'){
    this.cancelBinTap();const w=this.workspace,kind=w.openStorage,item=ingredients.find(i=>i.id===id);
    if(!kind||!item)return reply(false,'Open the storage that contains this ingredient first.');
    if(!this.canUse('storage',kind))return this.tooFar();
    const option=inventoryActions(item,kind,w.cupboardReady(id)).find(a=>a.id===action);
    if(!option)return reply(false,'This action is unavailable in this storage.');
    if(option.disabled)return reply(false,'Refill this cupboard ingredient from its reserve storage first.');
    if(action==='refill')return w.refillCupboardItem(id);
    const res=this.takeIngredient(id,{kind:'storage',id:kind});
    return res.ok?reply(true,`${ingredientName(id)} in hand. Walk to a pot, prep bin or filled bowl, then tap it to add.`):res;
  }
  equip(tool:'ladle'|'spatula'){
    this.cancelBinTap();
    if(!['ladle','spatula'].includes(tool))return reply(false,'Choose a wall utensil.');
    if(!this.canUse('tool',tool))return this.tooFar();
    if(this.hand?.kind===tool)return this.putDown();
    if(this.workspace.carriedBowl)return reply(false,'Serve or put down the bowls you are carrying before taking a utensil.');
    this.workspace.selectedIngredient=null;this.heldTool=tool==='ladle'?{kind:'ladle',portion:null}:{kind:'spatula'};
    return reply(true,`${tool==='ladle'?'Ladle':'Spatula'} equipped. Tap either pot nearby to ${tool==='ladle'?'scoop':'stir'}.`);
  }
  stir(id:string){
    this.cancelBinTap();
    if(this.hand?.kind!=='spatula')return reply(false,'Equip the spatula from the wall first.');
    if(!this.canUse('pot',id))return this.tooFar();
    const res=this.workspace.selectPot(id);if(!res.ok)return res;
    return reply(true,`Stirring ${this.workspace.activePot.label} with the spatula.`);
  }
  turnHeat(id:string,value:number){
    this.cancelBinTap();
    const pot=this.workspace.pots.find(p=>p.id===id);
    if(!pot)return reply(false,'Choose a burner.');
    if(!this.canUse('knob',id))return this.tooFar();
    pot.state.heat=Math.max(0,Math.min(3,Math.round(value)));this.workspace.selectedPot=id;
    return reply(true,`${pot.label} burner: ${heatNames[pot.state.heat]}.`);
  }
  scoop(id:string){
    this.cancelBinTap();
    if(this.hand?.kind!=='ladle')return reply(false,'Equip the ladle from the wall first.');
    if(!this.canUse('pot',id))return this.tooFar();
    const w=this.workspace,p=w.pots.find(p=>p.id===id);
    if(!p?.state.items.length)return reply(false,'Add an ingredient to this pot before scooping.');
    w.selectPot(id);w.selectedIngredient=null;
    this.heldTool={kind:'ladle',portion:{source:p.label,items:[...p.state.items],garnishes:[],heat:p.state.heat},poursRemaining:2};
    return reply(true,`Ladle filled from ${p.label}. Enough for two clay bowls.`);
  }
  touchBowl(id:string){
    this.cancelBinTap();
    if(!this.canUse('station',id))return this.tooFar();
    const w=this.workspace,selection=w.selectStation(id);if(!selection.ok)return selection;
    if(w.isCarryingBowl(id))return reply(false,'You are already carrying this bowl.');
    const bowl=w.activeStation;
    if(this.hand?.kind==='ladle'){
      if(!this.hand.portion)return reply(false,'The ladle is empty. Tap a pot to scoop first.');
      if(bowl.portion)return reply(false,`Bowl ${id} is full. Pour into an empty bowl.`);
      const {portion,poursRemaining}=this.hand;
      bowl.portion={...portion,items:[...portion.items],garnishes:[...portion.garnishes]};
      const message=`Poured ${portion.source} into bowl ${id}.`;
      if(poursRemaining===2){
        this.heldTool={kind:'ladle',portion,poursRemaining:1};
        return reply(true,`${message} One pour left. Tap another empty clay bowl.`);
      }
      this.heldTool={kind:'ladle',portion:null};
      return reply(true,`${message} The ladle is empty. Scoop again or put it down.`);
    }
    if(this.hand?.kind==='spatula')return reply(false,'Use the spatula on a pot, or put it down to finish a bowl.');
    if(this.hand?.kind==='rinse'){w.clearStation();this.heldTool=null;return reply(true,`Bowl ${id} rinsed.`);}
    if(w.selectedIngredient)return w.garnish();
    if(!bowl.portion)return reply(false,`Bowl ${id} is empty. Take a ladle from a pot first.`);
    return w.pickUpBowl(id);
  }
  deliver(seatId:string){
    this.cancelBinTap();
    if(!this.canUse('seat',seatId))return this.tooFar();
    if(this.workspace.diningSpots.find(s=>s.id===seatId)?.portion)return reply(false,'This seat already has a bowl. It cannot be replaced. Choose an empty spot.');
    if(this.hand?.kind!=='bowl')return reply(false,'Pick up a filled clay bowl, then carry it to this chair\'s bowl spot.');
    return this.workspace.serve(seatId);
  }
  trash(){
    this.cancelBinTap();
    if(!this.canUse('trash','trash'))return this.tooFar();
    return this.workspace.discardBowl();
  }
  sink(){
    this.cancelBinTap();
    if(!this.canUse('sink','sink'))return this.tooFar();
    const bowl=this.workspace.carriedBowl;
    if(bowl){
      this.workspace.discardBowl();
      const next=this.workspace.carriedBowl;
      return reply(true,`Bowl ${bowl.station} rinsed and returned to the counter.${next?` Still carrying bowl ${next.station}.`:''}`);
    }
    this.workspace.selectedIngredient=null;this.heldTool={kind:'rinse'};return reply(true,'Rinse ready. Tap the pot or bowl you want to empty. Escape puts it down.');
  }
  stock(id:string,time=performance.now()){
    if(!this.canUse('buffer',id)){this.cancelBinTap();return this.tooFar();}
    if(this.workspace.carriedBowl)return reply(false,'Serve or put down the bowls you are carrying before taking ingredients.');
    const w=this.workspace,slot=w.buffer.find(s=>s.id===id);
    if(!slot){this.cancelBinTap();return reply(false,'Choose a prep bin.');}
    const pending=this.lastBinTap;this.cancelBinTap();
    if(pending&&pending.id===id&&time>=pending.time&&time-pending.time<=BIN_DOUBLE_TAP_MS&&pending.after===w.selectedIngredient&&pending.contents===JSON.stringify(w.buffer)&&!this.hand){
      return this.placeInBin(id,pending.ingredient);
    }
    if(this.hand?.kind==='rinse'){this.heldTool=null;return w.clearSlot(id);}
    const ingredient=w.selectedIngredient;
    // A normal tap always takes from an occupied bin, even with another ingredient in hand.
    const res=slot.ingredient?w.useSlot(id):w.stock(id);
    if(res.ok){this.heldTool=null;this.lastBinTap={id,time,ingredient,after:w.selectedIngredient,contents:JSON.stringify(w.buffer)};}
    return res;
  }
  placeInBin(id:string,ingredient=this.workspace.selectedIngredient){
    this.cancelBinTap();
    if(!this.canUse('buffer',id))return this.tooFar();
    if(!this.workspace.buffer.some(slot=>slot.id===id))return reply(false,'Choose a prep bin.');
    if(!ingredient)return reply(false,'Hold an ingredient, then double tap a bin to place or swap it.');
    if(this.hand)return reply(false,'Put down the tool or bowl before arranging ingredients.');
    const res=this.workspace.selectIngredient(ingredient);if(!res.ok)return res;
    return this.workspace.stock(id,true);
  }
  carriedItem():HeldItem|null{
    const [first,second]=this.workspace.carriedBowls;
    if(first)return {kind:'bowl',portion:first.portion,secondPortion:second?.portion};
    if(this.heldTool)return this.heldTool;
    return this.workspace.selectedIngredient?{kind:'ingredient',id:this.workspace.selectedIngredient}:null;
  }
  describe(){
    if(this.hand?.kind==='ladle'){
      const ladle=this.hand;
      return ladle.portion?`Ladle · ${ladle.portion.source} · ${ladle.poursRemaining} ${ladle.poursRemaining===1?'pour':'pours'} left`:'Empty ladle → tap either pot';
    }
    if(this.hand?.kind==='spatula')return 'Spatula → tap either pot to stir';
    const [first,second]=this.workspace.carriedBowls;
    if(second)return `Carrying bowls ${first.station} and ${second.station}. Bowl ${first.station} serves first.`;
    if(first)return `Carrying bowl ${first.station}. Tap the table in front of a seated customer to serve.`;
    if(this.hand?.kind==='rinse')return 'Rinse → tap a pot, bowl or prep bin';
    return this.workspace.selectedIngredient?`${ingredientName(this.workspace.selectedIngredient)} → pot, bowl or prep bin`:'Hands free';
  }
}
