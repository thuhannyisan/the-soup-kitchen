import type {WorldPoint} from './worldTypes.js';
import {INTERIOR_OUTLINE,WORLD_BOUNDS} from './RestaurantLayout.js';
import {ISO} from './IsoGeometry.js';

const [wallCorner,,right,,left]=INTERIOR_OUTLINE;
const leftSlope=ISO.v.y/ISO.v.x;
const rightSlope=ISO.u.y/ISO.u.x;
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const kitchenCenter={x:785,y:330};

/** One camera transform for every object, effect and hit region in the restaurant. */
export class WorldCamera {
  width=0; height=0;
  zoom=1; offsetX=0; offsetY=0;
  targetZoom=1; targetX=0; targetY=0;
  minZoom=.2; maxZoom=1.65;
  private insetX=0;
  private topInset=0;
  private bottomInset=0;
  view:'overview'|'kitchen'|'free'='overview';

  resize(width:number,height:number){
    const first=this.width===0;
    const oldCenter=this.screenToWorld({x:this.width/2,y:this.height/2});
    this.width=width;this.height=height;
    this.insetX=Math.min(width*.06,28);
    this.topInset=Math.min(height*.14,62);
    this.bottomInset=Math.min(height*.22,width<420?124:82);
    this.minZoom=Math.max(.01,Math.min(this.usableWidth/WORLD_BOUNDS.width,this.usableHeight/WORLD_BOUNDS.height));
    this.maxZoom=Math.max(2.6,this.minZoom*2.8);
    if(first)this.view='kitchen';
    if(this.view==='overview')this.overview(true);
    else if(this.view==='kitchen')this.kitchen(true);
    else this.focus(oldCenter,Math.max(this.minZoom,this.zoom),true);
  }

  screenToWorld(p:WorldPoint):WorldPoint{return {x:(p.x-this.offsetX)/this.zoom,y:(p.y-this.offsetY)/this.zoom}}
  worldToScreen(p:WorldPoint):WorldPoint{return {x:p.x*this.zoom+this.offsetX,y:p.y*this.zoom+this.offsetY}}

  private get usableWidth(){return this.width-2*this.insetX}
  private get usableHeight(){return this.height-this.topInset-this.bottomInset}
  private get centerY(){return this.topInset+this.usableHeight/2}

  private limits(zoom:number,x:number,y:number):WorldPoint{
    const cx=this.width/2,cy=this.centerY;
    const b=WORLD_BOUNDS;
    // A room dimension that fits stays centered. Otherwise, keep panning near the room.
    const halfW=Math.min(this.usableWidth/(2*zoom),b.width/2);
    const halfH=Math.min(this.usableHeight/(2*zoom),b.height/2);
    const worldX=clamp((cx-x)/zoom,Math.max(left.x,b.x+halfW),Math.min(right.x,b.x+b.width-halfW));
    const wallTop=wallCorner.y+Math.max(leftSlope*(worldX-wallCorner.x),rightSlope*(worldX-wallCorner.x));
    const bottom=Math.min(left.y+rightSlope*(worldX-left.x),right.y+leftSlope*(worldX-right.x));
    const worldY=clamp((cy-y)/zoom,Math.max(wallTop,b.y+halfH),Math.min(bottom,b.y+b.height-halfH));
    return {x:cx-worldX*zoom,y:cy-worldY*zoom};
  }

  private target(zoom:number,x:number,y:number,immediate=false){
    this.targetZoom=Math.max(this.minZoom,Math.min(this.maxZoom,zoom));
    const limited=this.limits(this.targetZoom,x,y);
    this.targetX=limited.x;this.targetY=limited.y;
    if(immediate){this.zoom=this.targetZoom;this.offsetX=this.targetX;this.offsetY=this.targetY}
  }

  focus(p:WorldPoint,zoom:number,immediate=false){
    const z=Math.max(this.minZoom,Math.min(this.maxZoom,zoom));
    this.target(z,this.width/2-p.x*z,this.centerY-p.y*z,immediate);
  }
  overview(immediate=false){
    this.view='overview';
    const b=WORLD_BOUNDS;
    this.focus({x:b.x+b.width/2,y:b.y+b.height/2},this.minZoom,immediate);
  }
  kitchen(immediate=false){
    this.view='kitchen';
    const zoom=clamp(Math.min(this.usableWidth/720,this.usableHeight/520),.55,1.1);
    this.focus(kitchenCenter,zoom,immediate);
  }
  stop(){this.targetZoom=this.zoom;this.targetX=this.offsetX;this.targetY=this.offsetY}
  pan(dx:number,dy:number){this.view=this.zoom===this.minZoom?'overview':'free';this.target(this.zoom,this.offsetX+dx,this.offsetY+dy,true)}
  zoomAt(factor:number,screen:WorldPoint,immediate=false){
    const anchor=this.screenToWorld(screen);
    const z=Math.max(this.minZoom,Math.min(this.maxZoom,(immediate?this.zoom:this.targetZoom)*factor));
    this.view=z===this.minZoom?'overview':'free';
    this.target(z,screen.x-anchor.x*z,screen.y-anchor.y*z,immediate);
  }
  update(seconds:number,reducedMotion=false){
    const t=reducedMotion?1:1-Math.exp(-Math.min(seconds,.1)*15);
    this.zoom+=(this.targetZoom-this.zoom)*t;
    this.offsetX+=(this.targetX-this.offsetX)*t;this.offsetY+=(this.targetY-this.offsetY)*t;
    // Keep the room in reach throughout animated pans and zooms.
    const p=this.limits(this.zoom,this.offsetX,this.offsetY);this.offsetX=p.x;this.offsetY=p.y;
  }
}
