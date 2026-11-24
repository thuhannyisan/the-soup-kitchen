import {ROOM,NAV_RADIUS,props,footprint,isWalkable} from './RestaurantLayout.js';
import type {WorldPoint} from './worldTypes.js';

export const NAV_STEP=.2;
const navDistance=(a:WorldPoint,b:WorldPoint)=>Math.hypot(a.x-b.x,a.y-b.y);

/** Exact segment/expanded-footprint checks keep shortcuts and diagonal steps off furniture. */
export function clearWalk(a:WorldPoint,b:WorldPoint){
  if(!isWalkable(a)||!isWalkable(b))return false;
  for(const prop of props){
    if(!prop.solid)continue;
    const box=footprint(prop);let enter=0,leave=1;
    for(const [origin,delta,min,max] of [
      [a.x,b.x-a.x,box.minX-NAV_RADIUS+1e-8,box.maxX+NAV_RADIUS-1e-8],
      [a.y,b.y-a.y,box.minY-NAV_RADIUS+1e-8,box.maxY+NAV_RADIUS-1e-8]
    ]){
      if(Math.abs(delta)<1e-10){if(origin<=min||origin>=max){enter=2;break;}}
      else {const lo=(min-origin)/delta,hi=(max-origin)/delta;enter=Math.max(enter,Math.min(lo,hi));leave=Math.min(leave,Math.max(lo,hi));}
    }
    if(enter<=leave&&leave>=0&&enter<=1)return false;
  }
  return true;
}

/** A small reusable navigation grid covers the entire restaurant, including the kitchen. */
export class Navigation {
  cols=Math.ceil(ROOM.width/NAV_STEP);
  rows=Math.ceil(ROOM.depth/NAV_STEP);
  points:WorldPoint[]=[];
  edges:number[][]=[];
  reachable=new Set<number>();

  constructor(spawn:WorldPoint){
    const open=new Uint8Array(this.cols*this.rows);
    for(let y=0;y<this.rows;y++)for(let x=0;x<this.cols;x++){
      const index=y*this.cols+x,p={x:(x+.5)*NAV_STEP,y:(y+.5)*NAV_STEP};
      this.points[index]=p;if(isWalkable(p))open[index]=1;
    }
    for(let i=0;i<open.length;i++){
      this.edges[i]=[];if(!open[i])continue;
      const x=i%this.cols,y=Math.floor(i/this.cols);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
        const nx=x+dx,ny=y+dy,n=ny*this.cols+nx;
        if(nx>=0&&nx<this.cols&&ny>=0&&ny<this.rows&&open[n]&&clearWalk(this.points[i],this.points[n]))this.edges[i].push(n);
      }
    }
    const start=this.nearest(spawn,.65,false);if(start===null)throw new Error('Player spawn has no walkable floor.');
    const queue=[start];this.reachable.add(start);
    for(let i=0;i<queue.length;i++)for(const n of this.edges[queue[i]])if(!this.reachable.has(n)){this.reachable.add(n);queue.push(n);}
  }

  nearest(p:WorldPoint,limit:number,connected=true,visible=false){
    let best:number|null=null,distance=limit;
    for(let i=0;i<this.points.length;i++){
      if(connected?!this.reachable.has(i):!isWalkable(this.points[i]))continue;
      const d=navDistance(p,this.points[i]);
      if(d<=distance&&(!visible||clearWalk(p,this.points[i]))){best=i;distance=d;}
    }
    return best;
  }

  path(from:WorldPoint,requested:WorldPoint):WorldPoint[]|null {
    if(!Number.isFinite(requested.x)||!Number.isFinite(requested.y)||requested.x<0||requested.y<0||requested.x>ROOM.width||requested.y>ROOM.depth)return null;
    const exact=isWalkable(requested);
    // A tap on an obstacle edge resolves to nearby reachable floor, never across the room.
    const goal=this.nearest(requested,exact ? .45 : 1.1,true,exact);
    const start=this.nearest(from,.65,true,true);
    if(start===null||goal===null)return null;
    const destination=exact?{...requested}:{...this.points[goal]};
    if(clearWalk(from,destination))return [destination];
    const cost=new Float64Array(this.points.length).fill(Infinity),parent=new Int32Array(this.points.length).fill(-1);
    const closed=new Uint8Array(this.points.length),heap:{id:number;score:number}[]=[];
    const push=(id:number,score:number)=>{
      const entry={id,score};let i=heap.length;heap.push(entry);
      while(i>0){const p=(i-1)>>1;if(heap[p].score<=score)break;heap[i]=heap[p];i=p;}heap[i]=entry;
    };
    const pop=()=>{
      const first=heap[0],last=heap.pop()!;
      if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].score<heap[child].score)child++;if(last.score<=heap[child].score)break;heap[i]=heap[child];i=child;}heap[i]=last;}
      return first.id;
    };
    cost[start]=0;push(start,navDistance(this.points[start],destination));
    while(heap.length){
      const current=pop();if(closed[current])continue;
      if(current===goal){
        const route:WorldPoint[]=[destination];let i=goal;
        while(i!==-1){route.push(this.points[i]);i=parent[i];}route.reverse();
        const smooth:WorldPoint[]=[];let anchor=from,index=0;
        while(index<route.length){
          let end=index;
          while(end+1<route.length&&clearWalk(anchor,route[end+1]))end++;
          smooth.push({...route[end]});anchor=route[end];index=end+1;
        }
        return smooth;
      }
      closed[current]=1;
      for(const n of this.edges[current]){
        const next=cost[current]+navDistance(this.points[current],this.points[n]);
        if(next<cost[n]){cost[n]=next;parent[n]=current;push(n,next+navDistance(this.points[n],destination));}
      }
    }
    return null;
  }
}
