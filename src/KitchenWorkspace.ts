import {storedIngredients,storageNames,isCupboardItem,cupboardRefillFrom} from './ingredients.js';
import {KitchenState,ingredients} from './state.js';
import {MAIN_POTS,FINISHING_STATIONS,BUFFER_SLOTS,SERVING_SPOTS} from './RestaurantLayout.js';

export type Portion={source:string;items:string[];garnishes:string[];heat:number};
export type Result={ok:boolean;message:string};
type CarriedBowl={station:string;portion:Portion};
const result=(ok:boolean,message:string):Result=>({ok,message});
export const ingredientName=(id:string|null)=>ingredients.find(i=>i.id===id)?.name||'an ingredient';

/** Prototype supplies and portions are unlimited; each serving is an independent snapshot. */
export class KitchenWorkspace {
  pots=MAIN_POTS.map(p=>({id:p.id,label:p.label,state:new KitchenState()}));
  stations=FINISHING_STATIONS.map(s=>({id:s.id,portion:null as Portion|null}));
  diningSpots=SERVING_SPOTS.map(s=>({id:s.id,customerId:null as string|null,portion:null as Portion|null,servedAt:null as number|null}));
  serviceMinute:()=>number=()=>6*60;
  carriedBowls:CarriedBowl[]=[];
  buffer=BUFFER_SLOTS.map((s,i)=>({id:s.id,ingredient:([ 'onion','carrot',null,'herbs' ][i]||null) as string|null}));
  selectedPot=MAIN_POTS[0].id;
  selectedStation=FINISHING_STATIONS[0].id;
  selectedIngredient:string|null=null;
  openStorage:'pantry'|'fridge'|'cupboard'|null=null;
  readyCupboard=new Set<string>();
  get readySpices(){return this.readyCupboard;}
  cupboardReady(id:string){const item=ingredients.find(i=>i.id===id);return !!item&&(!cupboardRefillFrom(item)||this.readyCupboard.has(id));}
  refillCupboardItem(id:string){
    const item=ingredients.find(i=>i.id===id);
    if(!isCupboardItem(item)||!cupboardRefillFrom(item))return result(false,'Choose a refillable cupboard ingredient from its reserve storage.');
    this.readyCupboard.add(id);return result(true,`${ingredientName(id)} refilled. Choose Take to cook to carry it to a pot, prep bin or filled bowl.`);
  }
  refillSpice(id:string){return this.refillCupboardItem(id);}
  inventory(kind:string){return storedIngredients(kind)}
  completed:{number:number;station:string;seatId:string;portion:Portion}[]=[];
  servedCount=0;
  discardedCount=0;
  get activePot(){return this.pots.find(p=>p.id===this.selectedPot)!}
  get activeStation(){return this.stations.find(s=>s.id===this.selectedStation)!}
  get carriedBowl():CarriedBowl|null{return this.carriedBowls[0]??null;}
  isCarryingBowl(id:string){return this.carriedBowls.some(bowl=>bowl.station===id);}
  selectIngredient(id:string){
    if(!ingredients.some(i=>i.id===id))return result(false,'That ingredient is unavailable.');
    if(!this.cupboardReady(id)){const item=ingredients.find(i=>i.id===id)!;return result(false,`Refill this ingredient from ${storageNames[cupboardRefillFrom(item)]||'its reserve storage'} first.`);}
    this.selectedIngredient=id;return result(true,`${ingredientName(id)} selected. Add to a pot, stock a bin, or finish a bowl.`);
  }
  selectPot(id:string){
    const p=this.pots.find(p=>p.id===id);if(!p)return result(false,'Choose a cooking pot.');
    this.selectedPot=id;return result(true,`${p.label} selected. Heat, stir and empty affect only this pot.`);
  }
  selectStation(id:string){
    if(!this.stations.some(s=>s.id===id))return result(false,'Choose a finishing station.');
    this.selectedStation=id;return result(true,`Bowl ${id} selected. ${this.activeStation.portion?'Add a finish or complete this serving.':'Ladle from the selected cooking pot.'}`);
  }
  storage(kind:'pantry'|'fridge'|'cupboard'){if(!storageNames[kind])return result(false,'Unknown storage.');this.openStorage=kind;return result(true,`${storageNames[kind]} open. Choose an ingredient, or refill cupboard spices from the pantry.`)}
  stock(slotId:string,replace=false){
    const slot=this.buffer.find(s=>s.id===slotId),id=this.selectedIngredient;
    if(!slot||!id||!ingredients.some(i=>i.id===id))return result(false,'Select an ingredient from storage first.');
    if(slot.ingredient&&slot.ingredient!==id&&!replace)return result(false,'Tap to take this ingredient. Double tap to place or swap the ingredient you were holding.');
    const source=this.buffer.find(s=>s.id!==slotId&&s.ingredient===id),previous=slot.ingredient;
    if(source)source.ingredient=previous;
    slot.ingredient=id;
    return result(true,source?previous?`Swapped bins ${source.id} and ${slotId}.`:`Moved ${ingredientName(id)} from bin ${source.id} to bin ${slotId}.`:`Bin ${slotId} stocked with ${ingredientName(id)}. Unlimited prototype refills.`);
  }
  clearSlot(slotId:string){const s=this.buffer.find(s=>s.id===slotId);if(!s)return result(false,'Unknown bin.');s.ingredient=null;return result(true,`Bin ${slotId} cleared.`)}
  useSlot(slotId:string){const s=this.buffer.find(s=>s.id===slotId);return s?.ingredient?this.selectIngredient(s.ingredient):result(false,'This bin is empty. Choose an ingredient in storage, then Stock this bin.')}
  addToPot(potId=this.selectedPot){
    const pot=this.pots.find(p=>p.id===potId),id=this.selectedIngredient;
    if(!pot||!id||!ingredients.some(i=>i.id===id))return result(false,'Choose a pot and an available ingredient first.');
    pot.state.select(id);if(!pot.state.add())return result(false,`${pot.label} is full (24 additions). Empty it to experiment again.`);
    this.selectedPot=potId;return result(true,`${ingredientName(id)} added to ${pot.label}.`);
  }
  ladle(){
    const p=this.activePot,s=this.activeStation;
    if(!p||!s)return result(false,'Select a pot and a finishing bowl.');
    if(this.isCarryingBowl(s.id))return result(false,'This bowl is being carried. Serve, discard or return it first.');
    if(s.portion)return result(false,'This bowl is already filled. Complete it or clear it first.');
    if(!p.state.items.length)return result(false,`${p.label} needs at least one ingredient before ladling.`);
    s.portion={source:p.label,items:[...p.state.items],garnishes:[],heat:p.state.heat};
    return result(true,`${p.label} ladled into bowl ${s.id}. The bowl keeps its own soup snapshot.`);
  }
  garnish(){
    const s=this.activeStation,id=this.selectedIngredient;
    if(!s?.portion)return result(false,'Ladle soup into this bowl before finishing.');
    if(!id||!ingredients.some(i=>i.id===id))return result(false,'Select a finishing ingredient from storage or a bin.');
    if(s.portion.garnishes.length>=8)return result(false,'This bowl already has eight finishing additions.');
    s.portion.garnishes.push(id);return result(true,`${ingredientName(id)} finishes bowl ${s.id}.`);
  }
  pickUpBowl(id:string){
    if(this.carriedBowls.length>=2)return result(false,'Both hands are full. Serve or put down a bowl first.');
    const s=this.stations.find(s=>s.id===id);
    if(!s?.portion)return result(false,'Choose a filled finishing bowl.');
    this.carriedBowls.push({station:s.id,portion:s.portion});s.portion=null;
    const [first,second]=this.carriedBowls;
    return result(true,second
      ?`Carrying bowls ${first.station} and ${second.station}. Bowl ${first.station} will be served first.`
      :`Carrying bowl ${id}. Pick up another filled bowl or take this one to a seated customer.`);
  }
  returnBowls(){
    const [first,second]=this.carriedBowls;
    if(!first)return result(false,'No bowl is being carried.');
    const returns=this.carriedBowls.map(bowl=>({
      station:this.stations.find(station=>station.id===bowl.station)!,portion:bowl.portion
    }));
    if(returns.some(({station})=>station.portion))return result(false,'An original finishing station is occupied.');
    for(const {station,portion} of returns)station.portion=portion;
    this.carriedBowls.length=0;
    return result(true,second
      ?`Bowls ${first.station} and ${second.station} returned to their finishing stations.`
      :`Bowl ${first.station} returned to its finishing station.`);
  }
  serve(seatId:string){
    const spot=this.diningSpots.find(s=>s.id===seatId),bowl=this.carriedBowl;
    if(!spot)return result(false,'Choose the bowl spot in front of a chair.');
    if(!spot.customerId)return result(false,'Wait for a customer to sit here before serving.');
    if(spot.portion)return result(false,'This seat already has a bowl. It cannot be replaced. Choose an empty spot.');
    if(!bowl)return result(false,'Pick up a filled clay bowl and carry it to this seat.');
    const snapshot=()=>({...bowl.portion,items:[...bowl.portion.items],garnishes:[...bowl.portion.garnishes]});
    spot.portion=snapshot();
    spot.servedAt=this.serviceMinute();
    this.completed.unshift({number:++this.servedCount,station:bowl.station,seatId,portion:snapshot()});
    this.completed=this.completed.slice(0,8);this.carriedBowls.shift();
    const next=this.carriedBowl;
    return result(true,next
      ?`Bowl ${bowl.station} served. Still carrying bowl ${next.station}.`
      :`Bowl ${bowl.station} placed in front of this chair.`);
  }
  discardBowl(){
    const bowl=this.carriedBowls.shift();
    if(!bowl)return result(false,'Pick up the unwanted bowl, then bring it to the trash can.');
    this.discardedCount++;
    const next=this.carriedBowl;
    return result(true,next
      ?`Bowl ${bowl.station} discarded. Still carrying bowl ${next.station}.`
      :`Bowl ${bowl.station} discarded. Its finishing station is ready for a fresh bowl.`);
  }
  clearStation(){
    if(this.isCarryingBowl(this.selectedStation))return result(false,'Return the carried bowl before rinsing this station.');
    this.activeStation.portion=null;return result(true,`Bowl ${this.selectedStation} cleared and available.`);
  }
}
