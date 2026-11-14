import {ingredients} from './ingredients.js';
const brothColors={...Object.fromEntries(ingredients.map(item=>[item.id,[(item.color>>16)&255,(item.color>>8)&255,item.color&255]])),carrot:[190,123,55],mushroom:[146,123,83],tomato:[174,78,46],onion:[188,160,91],herbs:[110,140,66]};
export function soupColor(items){const color=[142*3,121*3,63*3];let count=3;for(const id of items){const tint=brothColors[id];if(tint){tint.forEach((v,i)=>color[i]+=v);count++}}return color.map(v=>v/count)}
export class Simmer {
  temperature=.23;
  color=[142,121,63];
  reset(){this.temperature=.23;this.color=[142,121,63]}
  update(seconds,heat,items){
    // Real time, independent of display frame rate. Hidden-tab time is capped by the scene.
    const dt=Math.max(0,Math.min(seconds,.1));
    const target=[0,.27,.6,1][heat];
    this.temperature+=(target-this.temperature)*(1-Math.exp(-dt*1.2));
    const color=soupColor(items);
    color.forEach((v,i)=>this.color[i]+=(v-this.color[i])*(1-Math.exp(-dt*2)));
  }
  get intensity(){return this.temperature*this.temperature}
  get cssColor(){return `rgb(${this.color.map(Math.round).join(',')})`}
}
