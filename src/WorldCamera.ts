import type {WorldPoint} from './worldTypes.js';
import {INTERIOR_OUTLINE,MAIN_POTS,ROOM} from './RestaurantLayout.js';
import {ISO,planToWorld} from './IsoGeometry.js';

const [wallCorner,,right,,left]=INTERIOR_OUTLINE;
const leftSlope=ISO.v.y/ISO.v.x;
const rightSlope=ISO.u.y/ISO.u.x;
const slopeDifference=rightSlope-leftSlope;
const edgeInset=2;
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

/** One camera transform for every object, effect and hit region in the restaurant. */
export class WorldCamera {
  width=0; height=0;
  zoom=1; offsetX=0; offsetY=0;
  targetZoom=1; targetX=0; targetY=0;
  minZoom=.2; maxZoom=1.65;
  view:'overview'|'kitchen'|'free'='overview';

  resize(width:number,height:number){
    const first=this.width===0;
    const oldCenter=this.screenToWorld({x:this.width/2,y:this.height/2});
    this.width=width;this.height=height;
    const w=width+2*edgeInset,h=height+2*edgeInset;
    const span=right.x-left.x,wall=ROOM.wallHeight;
    // Fit the screen inside the interior outline in both diagonal axes, plus the vertical sides.
    this.minZoom=Math.max(
      w/span,
      (h+w*rightSlope)/(wall-ROOM.depth*ISO.v.x*slopeDifference),
      (h-w*leftSlope)/(wall+ROOM.width*ISO.u.x*slopeDifference),
      (2*h+w*slopeDifference)/(2*wall+span*slopeDifference),
    );
    this.maxZoom=Math.max(2.6,this.minZoom*2.8);
    if(first)this.view='kitchen';
    if(this.view==='overview')this.overview(true);
    else if(this.view==='kitchen')this.kitchen(true);
    else this.focus(oldCenter,Math.max(this.minZoom,this.zoom),true);
  }

  screenToWorld(p:WorldPoint):WorldPoint{return {x:(p.x-this.offsetX)/this.zoom,y:(p.y-this.offsetY)/this.zoom}}
  worldToScreen(p:WorldPoint):WorldPoint{return {x:p.x*this.zoom+this.offsetX,y:p.y*this.zoom+this.offsetY}}

  private limits(zoom:number,x:number,y:number):WorldPoint{
    const cx=this.width/2,cy=this.height/2;
    const halfW=(cx+edgeInset)/zoom,halfH=(cy+edgeInset)/zoom;
    // The left and right corners of the room are only one wall tall.
    const sideInset=Math.max(0,(2*halfH-ROOM.wallHeight)/slopeDifference);
    const worldX=clamp((cx-x)/zoom,left.x+halfW+sideInset,right.x-halfW-sideInset);
    const x0=worldX-halfW,x1=worldX+halfW;
    const top=wallCorner.y+Math.max(leftSlope*(x0-wallCorner.x),rightSlope*(x1-wallCorner.x));
    const bottom=Math.min(left.y+rightSlope*(x0-left.x),right.y+leftSlope*(x1-right.x));
    const worldY=clamp((cy-y)/zoom,top+halfH,bottom-halfH);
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
    this.target(z,this.width/2-p.x*z,this.height/2-p.y*z,immediate);
  }
  overview(immediate=false){
    this.view='overview';
    this.focus(planToWorld({x:ROOM.width/2,y:ROOM.depth/2}),this.minZoom,immediate);
  }
  kitchen(immediate=false){
    this.view='kitchen';
    const pot=MAIN_POTS[0].position;
    const narrow=this.width<=500;
    const short=this.height<500;
    const potTop=narrow?(short?82:104):(short?48:72);
    // Keep the first pot above the prep area, with more room to its left for the bins.
    const desiredPotX=this.width*(narrow?.78:.8);
    const wallTop=wallCorner.y+rightSlope*(pot.x-wallCorner.x);
    const clearance=potTop+edgeInset*(1+rightSlope)+(this.width-desiredPotX)*rightSlope;
    const wallSpanPerHeight=1/rightSlope-1/leftSlope;
    // On wide screens the opposite wall can also cross the top of the view.
    const bothWalls=(potTop+edgeInset+(this.width+2*edgeInset)/wallSpanPerHeight)/(pot.y-wallCorner.y);
    const zoom=clamp(Math.max(clearance/(pot.y-wallTop),bothWalls),this.minZoom,this.maxZoom);
    const leftAtTop=wallCorner.x+(pot.y-(potTop+edgeInset)/zoom-wallCorner.y)/leftSlope;
    const potX=Math.min(desiredPotX,(pot.x-leftAtTop)*zoom-edgeInset);
    const x=pot.x+(this.width/2-potX)/zoom;
    this.focus({x,y:pot.y+(this.height/2-potTop)/zoom},zoom,immediate);
  }
  stop(){this.targetZoom=this.zoom;this.targetX=this.offsetX;this.targetY=this.offsetY}
  pan(dx:number,dy:number){this.view='free';this.target(this.zoom,this.offsetX+dx,this.offsetY+dy,true)}
  zoomAt(factor:number,screen:WorldPoint,immediate=false){
    this.view='free';const anchor=this.screenToWorld(screen);
    const z=Math.max(this.minZoom,Math.min(this.maxZoom,(immediate?this.zoom:this.targetZoom)*factor));
    this.target(z,screen.x-anchor.x*z,screen.y-anchor.y*z,immediate);
  }
  update(seconds:number,reducedMotion=false){
    const t=reducedMotion?1:1-Math.exp(-Math.min(seconds,.1)*15);
    this.zoom+=(this.targetZoom-this.zoom)*t;
    this.offsetX+=(this.targetX-this.offsetX)*t;this.offsetY+=(this.targetY-this.offsetY)*t;
    // Intermediate transforms must also remain inside the room boundaries.
    const p=this.limits(this.zoom,this.offsetX,this.offsetY);this.offsetX=p.x;this.offsetY=p.y;
  }
}
