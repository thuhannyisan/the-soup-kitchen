export const ingredients = [
 {id:'carrot',name:'Carrot',storage:'fridge',note:'Chilled roots',color:0xcf783e},
 {id:'mushroom',name:'Mushroom',storage:'fridge',note:'Fresh mushrooms',color:0xbca58a},
 {id:'tomato',name:'Tomato',storage:'pantry',note:'Room-temperature produce',color:0xb9563e},
 {id:'onion',name:'Onion',storage:'pantry',note:'Cool, dry cupboard',color:0xdac9a1},
 {id:'herbs',name:'Herbs',storage:'fridge',note:'Fresh chilled herbs',color:0x7d985b}
];
export class KitchenState {
 constructor(){this.reset()}
 reset(){this.items=[];this.heat=1;this.selected=null;this.revision=(this.revision||0)+1}
 select(id){if(ingredients.some(i=>i.id===id))this.selected=id}
 add(){if(!this.selected||this.items.length>=24)return false;this.items.push(this.selected);return true}
 cycleHeat(){this.heat=(this.heat+1)%4;return this.heat}
}
