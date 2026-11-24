import type {WorldPoint} from './worldTypes.js';
import {INTERIOR_OUTLINE,ROOM} from './RestaurantLayout.js';
import {ISO} from './IsoGeometry.js';

const [wallCorner,,right,,left]=INTERIOR_OUTLINE;
const leftSlope=ISO.v.y/ISO.v.x;
const rightSlope=ISO.u.y/ISO.u.x;
const slopeDifference=rightSlope-leftSlope;
const edgeInset=2;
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
    const oldCenter=this.screenToWorld({x:this.width/2,y:this.centerY});
    this.width=width;this.height=height;
    this.insetX=Math.min(width*.06,28);
    this.topInset=Math.min(height*.14,62);
    this.bottomInset=Math.min(height*.22,width<420?124:82);
    const halfWidth=width/2+edgeInset,halfHeight=height-this.centerY+edgeInset;
    const south=halfHeight+rightSlope*halfWidth;
    const east=halfHeight-leftSlope*halfWidth;
    const wall=ROOM.wallHeight;
    // Leave some panning room at wide zoom. The front corners stay covered
    // while the viewport center can move as far back as the rear walls.
    const fit=Math.max(
      south/(wall+(wallCorner.x-left.x)*slopeDifference),
      east/(wall+(right.x-wallCorner.x)*slopeDifference),
      (south+east)/(2*wall+(right.x-left.x)*slopeDifference),
    );
    this.minZoom=fit*1.25;
    this.maxZoom=Math.max(2.6,this.minZoom*1.5);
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
    const halfWidth=(cx+edgeInset)/zoom;
    const belowCenter=(this.height-cy+edgeInset)/zoom;
    // The two bottom corners determine whether either front cutaway is visible.
    const south=belowCenter+rightSlope*halfWidth;
    const east=belowCenter-leftSlope*halfWidth;
    const minX=left.x+Math.max(0,(south-ROOM.wallHeight)/slopeDifference);
    const maxX=right.x-Math.max(0,(east-ROOM.wallHeight)/slopeDifference);
    const worldX=clamp((cx-x)/zoom,minX,maxX);
    const wallTop=wallCorner.y+Math.max(leftSlope*(worldX-wallCorner.x),rightSlope*(worldX-wallCorner.x));
    const bottom=Math.min(left.y+rightSlope*(worldX-left.x)-south,right.y+leftSlope*(worldX-right.x)-east);
    const worldY=clamp((cy-y)/zoom,wallTop,bottom);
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
    this.focus({x:1200,y:600},this.minZoom,immediate);
  }
  kitchen(immediate=false){
    this.view='kitchen';
    const zoom=Math.max(this.minZoom*1.1,clamp(Math.min(this.usableWidth/720,this.usableHeight/520),.55,1.1));
    this.focus(this.width<600?{x:850,y:kitchenCenter.y}:kitchenCenter,zoom,immediate);
  }
  stop(){this.targetZoom=this.zoom;this.targetX=this.offsetX;this.targetY=this.offsetY}
  pan(dx:number,dy:number){this.view='free';this.target(this.zoom,this.offsetX+dx,this.offsetY+dy,true)}
  zoomAt(factor:number,screen:WorldPoint,immediate=false){
    const anchor=this.screenToWorld(screen);
    const z=Math.max(this.minZoom,Math.min(this.maxZoom,(immediate?this.zoom:this.targetZoom)*factor));
    this.view='free';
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
