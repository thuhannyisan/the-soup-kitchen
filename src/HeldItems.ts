import {soupColor} from './Simmer.js';
import type {Portion} from './KitchenWorkspace.js';

export type HeldItem={kind:'ingredient';id:string}|{kind:'ladle';portion:Portion|null}|{kind:'spatula'}|{kind:'bowl';portion:Portion|null}|{kind:'rinse'};

/** One utensil drawing is reused on its wall hook and in the model's hand. */
export function drawUtensil(c:CanvasRenderingContext2D,kind:'ladle'|'spatula',portion:Portion|null=null){
  c.save();c.lineCap='round';c.lineJoin='round';
  c.strokeStyle=kind==='ladle'?'#c7d0ba':'#936b41';c.lineWidth=5;
  c.beginPath();c.moveTo(0,-22);c.lineTo(0,18);c.stroke();
  if(kind==='ladle'){
    c.fillStyle='#a5b4a0';c.beginPath();c.ellipse(0,23,10,7,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#e3e6cd';c.lineWidth=1.5;c.stroke();
    if(portion){c.fillStyle=`rgb(${soupColor([...portion.items,...portion.garnishes]).map(Math.round).join(',')})`;c.beginPath();c.ellipse(0,21,8,4,0,0,Math.PI*2);c.fill();}
  }else{
    c.fillStyle='#bd9463';c.beginPath();c.moveTo(-6,13);c.lineTo(6,13);c.lineTo(9,29);c.quadraticCurveTo(0,34,-9,29);c.closePath();c.fill();
    c.strokeStyle='#805d3d';c.lineWidth=1.5;
    for(const x of [-3,2]){c.beginPath();c.moveTo(x,18);c.lineTo(x+1,27);c.stroke();}
  }
  c.restore();
}

export function drawHeldItem(c:CanvasRenderingContext2D,item:HeldItem,images:Map<string,HTMLImageElement>){
  if(item.kind==='ingredient'){
    const image=images.get(item.id);if(image)c.drawImage(image,-15,-15,30,26);return;
  }
  if(item.kind==='ladle'||item.kind==='spatula'){c.save();c.rotate(-.35);drawUtensil(c,item.kind,item.kind==='ladle'?item.portion:null);c.restore();return;}
  c.save();
  if(item.kind==='bowl'){
    c.fillStyle='#946342';c.beginPath();c.ellipse(0,2,16,10,0,0,Math.PI*2);c.fill();
    c.fillStyle='#d2a174';c.beginPath();c.ellipse(0,-3,17,8,0,0,Math.PI*2);c.fill();
    c.fillStyle=item.portion?`rgb(${soupColor([...item.portion.items,...item.portion.garnishes]).map(Math.round).join(',')})`:'#594332';
    c.beginPath();c.ellipse(0,-3,13,5,0,0,Math.PI*2);c.fill();
  }else{c.fillStyle='#b8c29b';c.fillRect(-10,-6,20,13);c.strokeStyle='#e0d9b6';c.lineWidth=2;c.strokeRect(-10,-6,20,13);}
  c.restore();
}
