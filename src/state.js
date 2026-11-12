export const ingredients = [
 {id:'carrot',name:'Carrot',note:'Earth & sweetness',color:0xcf783e},
 {id:'mushroom',name:'Mushroom',note:'A woodland handful',color:0xbca58a},
 {id:'tomato',name:'Tomato',note:'Sun-ripened',color:0xb9563e},
 {id:'onion',name:'Onion',note:'The humble beginning',color:0xdac9a1},
 {id:'herbs',name:'Herbs',note:'Fresh from the sill',color:0x7d985b}
];
export class KitchenState {
 constructor(){this.reset()}
 reset(){this.items=[];this.heat=1;this.selected=null;this.revision=(this.revision||0)+1}
 select(id){if(ingredients.some(i=>i.id===id))this.selected=id}
 add(){if(!this.selected||this.items.length>=24)return false;this.items.push(this.selected);return true}
 cycleHeat(){this.heat=(this.heat+1)%4;return this.heat}
}
