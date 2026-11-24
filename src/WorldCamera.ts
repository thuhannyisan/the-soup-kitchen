import type {WorldPoint} from './worldTypes.js';
import {INTERIOR_OUTLINE,MAIN_POTS,ROOM} from './RestaurantLayout.js';
import {ISO,planToWorld} from './IsoGeometry.js';

type Matrix={a:number;b:number;c:number;d:number};
const identity={a:1,b:0,c:0,d:1};
const [wallCorner,,right,,left]=INTERIOR_OUTLINE;
const leftSlope=ISO.v.y/ISO.v.x;
const rightSlope=ISO.u.y/ISO.u.x;
const slopeDifference=rightSlope-leftSlope;
const edgeInset=2;
const overviewZoom=.95;

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const interpolate=(from:number,to:number,t:number)=>from+(to-from)*t;
const map=(m:Matrix,p:WorldPoint):WorldPoint=>({x:m.a*p.x+m.c*p.y,y:m.b*p.x+m.d*p.y});

/** One camera transform for drawing, floor input and equipment overlays. */
export class WorldCamera {
  width=0; height=0;
  zoom=1;
  targetZoom=1;
  readonly minZoom=overviewZoom;
  readonly maxZoom=2.6;
  view:'overview'|'kitchen'|'free'='overview';

  private center=planToWorld({x:13,y:8});
  private targetCenter=this.center;
  private projection:Matrix=identity;
  private inverse:Matrix=identity;
  private overhead:Matrix=identity;
  private angledMinimums:number[]=[];
  private overheadMinimums:number[]=[];

  resize(width:number,height:number){
    const first=this.width===0;
    this.width=width;this.height=height;
    // The overhead end of the range needs room to pan at overview zoom on any screen.
    const unitX=1.17*Math.max(43,(width+2*edgeInset)/(this.minZoom*ROOM.width));
    const unitY=1.25*Math.max(32,(height+2*edgeInset)/(this.minZoom*ROOM.depth));
    this.overhead={a:ISO.u.x/unitX,b:ISO.u.y/unitX,c:ISO.v.x/unitY,d:ISO.v.y/unitY};
    this.angledMinimums=this.coverage(identity);
    this.overheadMinimums=this.coverage(this.overhead);
    if(first)this.view='kitchen';
    if(this.view==='overview')this.overview(true);
    else if(this.view==='kitchen')this.kitchen(true);
    else this.focus(this.center,this.zoom,true);
  }

  private support(m:Matrix,nx:number,ny:number){
    const halfW=this.width/2+edgeInset,halfH=this.height/2+edgeInset;
    return halfW*Math.abs(nx*m.a+ny*m.b)+halfH*Math.abs(nx*m.c+ny*m.d);
  }

  private coverage(m:Matrix){
    const x=this.support(m,1,0);
    const l=this.support(m,-leftSlope,1),r=this.support(m,-rightSlope,1);
    const span=right.x-left.x,wall=ROOM.wallHeight;
    return [
      2*x/span,
      2*l/(wall+ROOM.width*ISO.u.x*slopeDifference),
      2*r/(wall-ROOM.depth*ISO.v.x*slopeDifference),
      2*(l+r)/(2*wall+span*slopeDifference),
    ];
  }

  private inverseAt(zoom:number):Matrix{
    // Keep the wide kitchen and overview at the same angle, then ease back
    // toward the original projection. Large screens can require extra tilt.
    const t=clamp((1.95-zoom)/.85,0,1);
    let tilt=t*t*(3-2*t);
    const fitZoom=zoom/1.05;
    for(let i=0;i<this.angledMinimums.length;i++){
      const angled=this.angledMinimums[i],overhead=this.overheadMinimums[i];
      if(angled>fitZoom)tilt=Math.max(tilt,(angled-fitZoom)/(angled-overhead));
    }
    if(!tilt)return identity;
    return {
      a:interpolate(1,this.overhead.a,tilt),b:this.overhead.b*tilt,
      c:this.overhead.c*tilt,d:interpolate(1,this.overhead.d,tilt),
    };
  }

  private limitCenter(p:WorldPoint,zoom:number,m:Matrix):WorldPoint{
    const hx=this.support(m,1,0)/zoom;
    const l=this.support(m,-leftSlope,1)/zoom;
    const r=this.support(m,-rightSlope,1)/zoom;
    // Where the rear and front edges converge, a screen corner can touch
    // either edge before reaching the leftmost or rightmost point of the room.
    const side=Math.max(hx,(l+r-ROOM.wallHeight)/slopeDifference);
    const minX=left.x+side,maxX=right.x-side;
    const topLeft=wallCorner.y-leftSlope*wallCorner.x+l,topRight=wallCorner.y-rightSlope*wallCorner.x+r;
    const bottomLeft=left.y-rightSlope*left.x-r,bottomRight=right.y-leftSlope*right.x-l;
    const topX=clamp((topLeft-topRight)/slopeDifference,minX,maxX);
    const bottomX=clamp((bottomRight-bottomLeft)/slopeDifference,minX,maxX);
    const top=Math.max(topLeft+leftSlope*topX,topRight+rightSlope*topX);
    const bottom=Math.min(bottomLeft+rightSlope*bottomX,bottomRight+leftSlope*bottomX);
    const y=clamp(p.y,top,bottom);
    const x=clamp(p.x,
      Math.max(minX,(y-topLeft)/leftSlope,(y-bottomLeft)/rightSlope),
      Math.min(maxX,(y-topRight)/rightSlope,(y-bottomRight)/leftSlope),
    );
    return {x,y};
  }

  private setView(zoom:number,center:WorldPoint,m:Matrix){
    const det=m.a*m.d-m.b*m.c;
    this.inverse=m;
    this.projection={a:m.d/det,b:-m.b/det,c:-m.c/det,d:m.a/det};
    this.zoom=zoom;
    this.center=this.limitCenter(center,zoom,m);
  }

  screenToWorld(p:WorldPoint):WorldPoint{
    const d=map(this.inverse,{x:(p.x-this.width/2)/this.zoom,y:(p.y-this.height/2)/this.zoom});
    return {x:this.center.x+d.x,y:this.center.y+d.y};
  }

  worldToScreen(p:WorldPoint):WorldPoint{
    const d=map(this.projection,{x:p.x-this.center.x,y:p.y-this.center.y});
    return {x:this.width/2+d.x*this.zoom,y:this.height/2+d.y*this.zoom};
  }

  apply(context:CanvasRenderingContext2D){
    const {a,b,c,d}=this.projection,z=this.zoom;
    const origin=this.worldToScreen({x:0,y:0});
    context.transform(a*z,b*z,c*z,d*z,origin.x,origin.y);
  }

  focus(p:WorldPoint,zoom:number,immediate=false){
    this.targetZoom=clamp(zoom,this.minZoom,this.maxZoom);
    const m=this.inverseAt(this.targetZoom);
    this.targetCenter=this.limitCenter(p,this.targetZoom,m);
    if(immediate)this.setView(this.targetZoom,this.targetCenter,m);
  }

  overview(immediate=false){
    this.view='overview';
    this.focus(planToWorld({x:ROOM.width/2,y:ROOM.depth/2}),this.minZoom,immediate);
  }

  kitchen(immediate=false){
    this.view='kitchen';
    const zoom=1.05;
    const [a,b]=MAIN_POTS.map(pot=>pot.position);
    const potRowY=Math.min(140,this.height*.18);
    const delta=map(this.inverseAt(zoom),{x:0,y:(potRowY-this.height/2)/zoom});
    this.focus({x:(a.x+b.x)/2-delta.x,y:(a.y+b.y)/2-delta.y},zoom,immediate);
  }

  stop(){this.targetZoom=this.zoom;this.targetCenter=this.center}

  pan(dx:number,dy:number){
    this.view='free';
    this.focus(this.screenToWorld({x:this.width/2-dx,y:this.height/2-dy}),this.zoom,true);
  }

  zoomAt(factor:number,screen:WorldPoint,immediate=false){
    this.view='free';
    const anchor=this.screenToWorld(screen);
    const zoom=clamp((immediate?this.zoom:this.targetZoom)*factor,this.minZoom,this.maxZoom);
    const m=this.inverseAt(zoom);
    const delta=map(m,{x:(screen.x-this.width/2)/zoom,y:(screen.y-this.height/2)/zoom});
    this.focus({x:anchor.x-delta.x,y:anchor.y-delta.y},zoom,immediate);
  }

  update(seconds:number,reducedMotion=false){
    if(this.zoom===this.targetZoom&&this.center.x===this.targetCenter.x&&this.center.y===this.targetCenter.y)return;
    const t=reducedMotion?1:1-Math.exp(-Math.min(seconds,.1)*15);
    const zoom=interpolate(this.zoom,this.targetZoom,t);
    const center={x:interpolate(this.center.x,this.targetCenter.x,t),y:interpolate(this.center.y,this.targetCenter.y,t)};
    this.setView(zoom,center,this.inverseAt(zoom));
  }
}
