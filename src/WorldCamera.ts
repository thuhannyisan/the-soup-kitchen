import type {WorldPoint, WorldBounds} from './worldTypes.js';
import {KITCHEN_VIEW,ROOM} from './RestaurantLayout.js';
import {planToWorld,worldToPlan} from './IsoGeometry.js';

/** One camera transform for every object, effect and hit region in the restaurant. */
export class WorldCamera {
  bounds:WorldBounds;
  width=0; height=0;
  zoom=1; offsetX=0; offsetY=0;
  targetZoom=1; targetX=0; targetY=0;
  minZoom=.2; maxZoom=1.65;
  view:'overview'|'kitchen'|'free'='overview';

  constructor(bounds:WorldBounds){this.bounds=bounds}

  resize(width:number,height:number){
    const first=this.width===0;
    const oldCenter=this.screenToWorld({x:this.width/2,y:this.height/2});
    this.width=width;this.height=height;
    this.minZoom=Math.max(.05,Math.min((width-36)/this.bounds.width,(height-180)/this.bounds.height));
    if(first)this.view='kitchen';
    if(this.view==='overview')this.overview(true);
    else if(this.view==='kitchen')this.kitchen(true);
    else this.focus(oldCenter,Math.max(this.minZoom,this.zoom),true);
  }

  screenToWorld(p:WorldPoint):WorldPoint{return {x:(p.x-this.offsetX)/this.zoom,y:(p.y-this.offsetY)/this.zoom}}
  worldToScreen(p:WorldPoint):WorldPoint{return {x:p.x*this.zoom+this.offsetX,y:p.y*this.zoom+this.offsetY}}

  private limits(zoom:number,x:number,y:number):WorldPoint{
    const b=this.bounds,pad=24,top=90,bottom=80;
    const maxX=pad-b.x*zoom,minX=this.width-pad-(b.x+b.width)*zoom;
    const maxY=top-b.y*zoom,minY=this.height-bottom-(b.y+b.height)*zoom;
    const offsetX=minX>maxX?(minX+maxX)/2:Math.max(minX,Math.min(maxX,x));
    const offsetY=minY>maxY?(minY+maxY)/2:Math.max(minY,Math.min(maxY,y));
    const centerX=this.width/2,centerY=this.height/2;
    // The rectangular world bounds also contain empty corners outside the isometric floor.
    const center=worldToPlan({x:(centerX-offsetX)/zoom,y:(centerY-offsetY)/zoom});
    const roomCenter=planToWorld({x:Math.max(0,Math.min(ROOM.width,center.x)),y:Math.max(0,Math.min(ROOM.depth,center.y))});
    return {x:centerX-roomCenter.x*zoom,y:centerY-roomCenter.y*zoom};
  }

  private target(zoom:number,x:number,y:number,immediate=false){
    this.targetZoom=Math.max(this.minZoom,Math.min(this.maxZoom,zoom));
    const limited=this.limits(this.targetZoom,x,y);
    this.targetX=limited.x;this.targetY=limited.y;
    if(immediate){this.zoom=this.targetZoom;this.offsetX=this.targetX;this.offsetY=this.targetY}
  }

  focus(p:WorldPoint,zoom:number,immediate=false){
    const z=Math.max(this.minZoom,Math.min(this.maxZoom,zoom));
    this.target(z,this.width/2-p.x*z,(this.height+10)/2-p.y*z,immediate);
  }
  overview(immediate=false){
    this.view='overview';
    this.focus({x:this.bounds.x+this.bounds.width/2,y:this.bounds.y+this.bounds.height/2},this.minZoom,immediate);
  }
  kitchen(immediate=false){
    this.view='kitchen';
    const small=this.width<600;
    const zoom=Math.min(this.width/KITCHEN_VIEW.width,(this.height-100)/KITCHEN_VIEW.height);
    this.focus(small?{x:850,y:335}:KITCHEN_VIEW.center,small?Math.max(.55,zoom):zoom,immediate);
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
