export const POT = {x:632,y:339,rx:74,ry:24};
export const pantrySpots = [
  {id:'onion',x:325,y:376}, {id:'carrot',x:373,y:391},
  {id:'mushroom',x:421,y:407}, {id:'tomato',x:469,y:423},
  {id:'herbs',x:499,y:397}
];

export function cameraFor(width,height){
  const zoom=width<700?Math.min(width/680,height/570):Math.min(width/1200,height/690);
  return {zoom,offsetX:width/2-(width<700?545:600)*zoom,offsetY:height/2-335*zoom};
}

export function pointInPot(p){
  // The generous rim target is kept separate from the visible soup ellipse.
  return ((p.x-POT.x)/100)**2+((p.y-POT.y)/65)**2<1;
}

export function pantryAt(p,zoom=1){
  const radius=Math.max(25,22/zoom);
  return pantrySpots.map(spot=>({...spot,distance:Math.hypot(p.x-spot.x,p.y-spot.y)}))
    .filter(spot=>spot.distance<radius).sort((a,b)=>a.distance-b.distance)[0]||null;
}

export class PointerGesture {
  active=null;
  begin(pointerId,id,x,y){if(this.active)return false;this.active={pointerId,id,x,y,dragged:false};return true}
  move(pointerId,x,y){const a=this.active;if(!a||a.pointerId!==pointerId)return null;a.dragged ||= Math.hypot(x-a.x,y-a.y)>7;return a}
  finish(pointerId){if(this.active?.pointerId!==pointerId)return null;const a=this.active;this.active=null;return a}
  cancel(){this.active=null}
}
