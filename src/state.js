import {ingredients} from './ingredients.js';
export {ingredients} from './ingredients.js';
export class KitchenState {
 constructor(){this.reset()}
 reset(){this.items=[];this.heat=1;this.selected=null;this.revision=(this.revision||0)+1}
 select(id){if(ingredients.some(i=>i.id===id))this.selected=id}
 add(){if(!this.selected||this.items.length>=24)return false;this.items.push(this.selected);return true}
 cycleHeat(){this.heat=(this.heat+1)%4;return this.heat}
}
