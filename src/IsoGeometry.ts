import type {WorldPoint} from './worldTypes.js';

// Plan coordinates follow the supplied overhead drawing: x right, y down.
export const ISO={origin:{x:650,y:180},u:{x:50,y:22},v:{x:-36,y:30}};
export function planToWorld(p:WorldPoint,elevation=0):WorldPoint{
  return {x:ISO.origin.x+p.x*ISO.u.x+p.y*ISO.v.x,y:ISO.origin.y+p.x*ISO.u.y+p.y*ISO.v.y-elevation};
}
export function worldToPlan(p:WorldPoint):WorldPoint{
  const x=p.x-ISO.origin.x,y=p.y-ISO.origin.y,det=ISO.u.x*ISO.v.y-ISO.v.x*ISO.u.y;
  return {x:(x*ISO.v.y-y*ISO.v.x)/det,y:(y*ISO.u.x-x*ISO.u.y)/det};
}
