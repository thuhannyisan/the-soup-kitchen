import {KitchenState,ingredients} from './state.js';
export class KitchenScene {
 state:KitchenState; changed:()=>void; canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;
 images=new Map<string,HTMLImageElement>();particles:{id:string;angle:number;r:number}[]=[];drops:{id:string;start:number;revision:number}[]=[];
 stirUntil=0;rippleAt=-10000;ready=false;zoom=1;offsetX=0;offsetY=0;last=0;time=0;
 constructor(state:KitchenState,changed:()=>void){this.state=state;this.changed=changed;this.canvas=document.createElement('canvas');this.canvas.setAttribute('aria-label','Soup pot. Select an ingredient below, then tap the pot.');this.ctx=this.canvas.getContext('2d')!;document.getElementById('game')!.append(this.canvas);this.canvas.addEventListener('pointerdown',e=>{if(this.isPot(e.clientX,e.clientY))this.addIngredient()});new ResizeObserver(()=>this.fit()).observe(this.canvas.parentElement!);this.load()}
 async load(){await Promise.all(['kitchen','pot',...ingredients.map(i=>i.id)].map(key=>new Promise<void>((resolve,reject)=>{const img=new Image();img.onload=()=>{this.images.set(key,img);resolve()};img.onerror=()=>reject(new Error(`Missing asset: ${key}`));img.src=`assets/${key}.svg`}))).catch(error=>{document.getElementById('status')!.textContent=error.message});if(this.images.size!==7)return;this.ready=true;this.fit();requestAnimationFrame(t=>this.frame(t))}
 fit(){const host=this.canvas.parentElement!,w=host.clientWidth,h=host.clientHeight,dpr=Math.min(devicePixelRatio,2);this.canvas.width=w*dpr;this.canvas.height=h*dpr;this.canvas.style.width=w+'px';this.canvas.style.height=h+'px';this.zoom=w<700?w/850:Math.min(w/1200,h/690);this.offsetX=w/2-(w<700?620:600)*this.zoom;this.offsetY=h/2-345*this.zoom}
 isPot(x:number,y:number){const r=this.canvas.getBoundingClientRect();const px=(x-r.left-this.offsetX)/this.zoom,py=(y-r.top-this.offsetY)/this.zoom;return ((px-632)/110)**2+((py-355)/85)**2<1}
 addIngredient(){if(!this.ready)return;if(this.state.add())this.drops.push({id:this.state.selected!,start:this.time,revision:this.state.revision});this.changed()}
 stir(){this.stirUntil=this.time+3000;this.rippleAt=this.time}
 reset(){this.particles=[];this.drops=[];this.rippleAt=-10000;this.stirUntil=0}
 ellipse(x:number,y:number,rx:number,ry:number,color:string,stroke=false){const c=this.ctx;c.beginPath();c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,Math.PI*2);if(stroke){c.strokeStyle=color;c.stroke()}else{c.fillStyle=color;c.fill()}}
 frame(time:number){this.time=time;const delta=Math.min(time-this.last,50);this.last=time;const c=this.ctx,dpr=Math.min(devicePixelRatio,2);c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#293127';c.fillRect(0,0,this.canvas.width,this.canvas.height);c.translate(this.offsetX,this.offsetY);c.scale(this.zoom,this.zoom);c.drawImage(this.images.get('kitchen')!,0,0,1200,690);c.drawImage(this.images.get('pot')!,517,289.5,230,175);
 const tomato=this.state.items.filter((i:string)=>i==='tomato').length;this.ellipse(632,339,74,24,tomato?'#9b633a':'#8e793f');this.ellipse(619,334,59,15,'#dfb56526');const stirring=time<this.stirUntil;
 for(const p of this.particles){p.angle+=delta*(stirring?.003:.00013);const x=632+Math.cos(p.angle)*p.r,y=339+Math.sin(p.angle)*p.r*.28;const item=ingredients.find(i=>i.id===p.id)!;this.ellipse(x,y,p.id==='herbs'?5:6,3,'#'+item.color.toString(16))}
 for(let i=0;i<this.state.heat*4;i++){const t=(time/1400+i*.317)%1;c.globalAlpha=(1-t)*.55;this.ellipse(632+Math.sin(i*23)*57,339+Math.cos(i*13)*15,1+t*3.5,.5+t*1.5,'#e6c88b',true)}c.globalAlpha=1;
 if(this.state.selected){c.globalAlpha=.4+Math.sin(time*.004)*.2;c.lineWidth=1.5;this.ellipse(632,339,79,27.5,'#e8d39a',true);c.globalAlpha=1}
 const r=(time-this.rippleAt)/1000;if(r<1.2){c.globalAlpha=(1-r/1.2)*.75;c.lineWidth=2;this.ellipse(632,339,10+r*50,2.5+r*16.5,'#f3d9a0',true);c.globalAlpha=1}
 if(stirring){c.strokeStyle='#e6c98e80';c.lineWidth=2;c.beginPath();for(let i=0;i<80;i++){const a=i*.12+time*.004,x=632+Math.cos(a)*i*.65,y=339+Math.sin(a)*i*.21;i?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
 for(let i=this.drops.length-1;i>=0;i--){const d=this.drops[i],t=(time-d.start)/470;if(t>=1){if(d.revision===this.state.revision){this.particles.push({id:d.id,angle:Math.random()*Math.PI*2,r:15+Math.random()*43});this.rippleAt=time}this.drops.splice(i,1)}else{const size=48-t*24;c.drawImage(this.images.get(d.id)!,632-size/2,190+t*t*149-size/2,size,size)}}
 for(let i=0;i<this.state.heat*5;i++){const t=(time/3400+i*.163)%1;c.globalAlpha=Math.sin(t*Math.PI)*.065;this.ellipse(596+(i%5)*18+Math.sin(t*7+i)*11,326-t*105,6.5+t*12,9.5+t*13,'#e7e4cf')}c.globalAlpha=1;
 for(let i=0;i<9;i++)this.ellipse(270+((time*.007+i*83)%490),195+Math.sin(time*.0004+i)*70,1,1,'#f6dfa629');requestAnimationFrame(t=>this.frame(t))}
}
