import type {WorldPoint} from './worldTypes.js';
import {INTERIOR_OUTLINE,ROOM,ROOM_WIDTH,ROOM_DEPTH} from './RestaurantLayout.js';
import {ISO,planToWorld} from './IsoGeometry.js';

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
  minZoom=.95; maxZoom=2.6;
  view:'overview'|'kitchen'|'free'='overview';

  resize(width:number,height:number){
    const first=this.width===0;
    const oldCenter=this.screenToWorld({x:this.width/2,y:this.height/2});
    this.width=width;this.height=height;
    const w=width+2*edgeInset,h=height+2*edgeInset;
    const span=right.x-left.x,wall=ROOM.wallHeight;
    // A larger floor allows a wider zoom at the same angle. The four limits fit
    // the viewport between the two vertical sides and the four diagonal edges.
    this.minZoom=Math.max(.95,
      w/span,
      (h+w*rightSlope)/(wall-ROOM_DEPTH*ISO.v.x*slopeDifference),
      (h-w*leftSlope)/(wall+ROOM_WIDTH*ISO.u.x*slopeDifference),
      (2*h+w*slopeDifference)/(2*wall+span*slopeDifference),
    );
    this.maxZoom=Math.max(2.6,this.minZoom*1.4);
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
    this.focus(planToWorld({x:13,y:8}),this.minZoom,immediate);
  }
  kitchen(immediate=false){
    this.view='kitchen';
    this.focus(this.width<600?{x:860,y:360}:kitchenCenter,1.05,immediate);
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
