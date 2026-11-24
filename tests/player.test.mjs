import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Navigation,clearWalk} from '../dist/src/Navigation.js';
import {Player} from '../dist/src/Player.js';
import {ROOM,props,anchors,seats,isWalkable,FINISHING_STATIONS,BUFFER_SLOTS} from '../dist/src/RestaurantLayout.js';
import {Restaurant} from '../dist/src/Restaurant.js';

const spawn={x:4.2,y:5.8},navigation=new Navigation(spawn);
const length=(route,from=spawn)=>route.reduce((sum,p)=>{const d=Math.hypot(p.x-from.x,p.y-from.y);from=p;return sum+d;},0);
function assertSafe(route,from=spawn){
  assert.ok(route?.length,'reachable route');
  for(const point of route){assert.ok(clearWalk(from,point),`unsafe segment ${JSON.stringify(from)} -> ${JSON.stringify(point)}`);from=point;}
}

test('every open floor cell belongs to one connected restaurant, with all seat and equipment approaches reachable',()=>{
  const open=navigation.points.filter(p=>isWalkable(p));
  assert.equal(navigation.reachable.size,open.length,'no isolated walkable floor pockets');
  for(const [name,p] of [
    ...Object.entries(anchors),...seats.map(s=>[s.id,s.approach]),
    ...FINISHING_STATIONS.map(s=>['bowl '+s.id,s.approach]),...BUFFER_SLOTS.map(s=>['bin '+s.id,s.approach]),
    ['expanded southeast corner',{x:ROOM.right-.5,y:ROOM.bottom-.5}],['expanded northeast corner',{x:ROOM.right-.5,y:ROOM.top+.5}],['expanded northwest corner',{x:ROOM.left+.5,y:ROOM.top+.5}]
  ]){const route=navigation.path(spawn,p);assertSafe(route);assert.deepEqual(route.at(-1),p,name);}
});

test('routes detour around counters, the range and dining tables without cutting diagonally through furniture',()=>{
  const destination={x:18,y:10},route=navigation.path(spawn,destination);
  assert.equal(clearWalk(spawn,destination),false);assertSafe(route);
  assert.ok(length(route)>Math.hypot(destination.x-spawn.x,destination.y-spawn.y));
  assert.equal(clearWalk({x:4,y:6.1},{x:4,y:8.9}),false,'finishing counter blocks a straight walk');
  assert.equal(clearWalk({x:2,y:13.6},{x:5,y:13.6}),false,'table cannot be walked through');
  for(const p of props.filter(p=>p.solid))assert.equal(clearWalk(p,p),false,p.id);
});

test('blocked destinations resolve to nearby floor; outside and invalid taps are rejected',()=>{
  const edge={x:5,y:6.7},route=navigation.path(spawn,edge);assertSafe(route);
  const actual=route.at(-1);assert.ok(isWalkable(actual));assert.ok(Math.hypot(actual.x-edge.x,actual.y-edge.y)<=1.1);
  for(const p of [{x:ROOM.left-1,y:2},{x:ROOM.right+1,y:2},{x:2,y:ROOM.bottom+1},{x:NaN,y:2},{x:Infinity,y:2}])assert.equal(navigation.path(spawn,p),null);
});

test('player stays collision-free for a complete restaurant crossing and accepts a new destination mid-walk',()=>{
  const player=new Player();assert.ok(player.moveTo({x:25.5,y:ROOM.bottom-.5}));
  for(let i=0;i<60;i++)player.update(1/60);
  assert.notDeepEqual(player.position,spawn);assert.ok(player.moving);
  const before={...player.position};assert.equal(player.moveTo({x:ROOM.left-1,y:1}),false);assert.deepEqual(player.position,before);assert.ok(player.moving);
  const target={x:6.3,y:3.1};assert.ok(player.moveTo(target));
  for(let i=0;i<3000&&player.moving;i++){
    const previous={...player.position};player.update(1/60);
    assert.ok(clearWalk(previous,player.position),'every simulated frame respects clearance');
  }
  assert.deepEqual(player.position,target);assert.equal(player.moving,false);assert.equal(player.destination,null);
});

test('walking speed is frame-rate independent, long pauses are clamped and stopping is immediate',()=>{
  const a=new Player(),b=new Player(),target={x:2.2,y:6.1};a.moveTo(target);b.moveTo(target);
  assert.equal(a.speed,4);
  for(let i=0;i<30;i++)a.update(1/60);for(let i=0;i<15;i++)b.update(1/30);
  assert.ok(Math.hypot(a.position.x-b.position.x,a.position.y-b.position.y)<1e-9);
  const before={...b.position};b.update(60);assert.ok(Math.hypot(b.position.x-before.x,b.position.y-before.y)<=b.speed*.1+1e-9);
  b.stop();const stopped={...b.position};b.update(1);assert.deepEqual(b.position,stopped);assert.equal(b.destination,null);
});

test('the held ingredient renders at the model hand and vanishes when hands are empty',()=>{
  const player=new Player(),calls=[],image={id:'onion'};
  const ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args]),set:()=>true});
  player.draw(ctx,false,{kind:'ingredient',id:'onion'},new Map([['onion',image]]));
  assert.ok(calls.some(([name,x,y])=>name==='translate'&&x===19&&y===-37));
  assert.deepEqual(calls.filter(c=>c[0]==='drawImage'),[['drawImage',image,-15,-15,30,26]]);
  calls.length=0;player.draw(ctx,true,null,new Map([['onion',image]]));
  assert.equal(calls.filter(c=>c[0]==='drawImage').length,0);
  for(const held of [{kind:'ladle',portion:null},{kind:'spatula'},{kind:'rinse'},{kind:'bowl',portion:{source:'Pot A',items:['onion'],garnishes:[],heat:1}}]){
    assert.doesNotThrow(()=>player.draw(ctx,true,held));
    assert.ok(calls.every(call=>call.slice(1).filter(v=>typeof v==='number').every(Number.isFinite)));
  }
});

test('the player draws two bowls at separate hands, then only the remaining bowl',()=>{
  const player=new Player(),calls=[];
  const ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args]),set:()=>true});
  const first={source:'Pot A',items:['onion'],garnishes:[],heat:1};
  const second={source:'Pot A',items:['onion'],garnishes:['lemon'],heat:1};
  const handPositions=()=>calls.filter(([name,x,y])=>name==='translate'&&Math.abs(x)===19&&y===-37);
  const bowlRims=()=>calls.filter(([name,x,y,rx,ry])=>name==='ellipse'&&x===0&&y===-3&&rx===17&&ry===8);
  player.draw(ctx,true,{kind:'bowl',portion:first,secondPortion:second});
  assert.deepEqual(handPositions(),[['translate',19,-37],['translate',-19,-37]]);
  assert.equal(bowlRims().length,2);
  calls.length=0;
  player.draw(ctx,true,{kind:'bowl',portion:second});
  assert.equal(handPositions().length,1);
  assert.equal(bowlRims().length,1);
});

test('wide furniture occludes a player behind it, while the player stands in front of the stove and dining tables',()=>{
  const restaurant=new Restaurant(),order=[];
  restaurant.drawStatic=()=>{};restaurant.drawCachedProp=(_,p)=>order.push(p.id);
  const render=position=>{order.length=0;restaurant.draw({}, {position,draw:()=>order.push('player'),drawRoute:()=>{}});};
  render(anchors.rangeApproach);assert.ok(order.indexOf('range')<order.indexOf('player'));
  render(spawn);assert.ok(order.indexOf('counter-front')>order.indexOf('player'));
  render({x:4.9,y:14.4});assert.ok(order.indexOf('regular-1')<order.indexOf('player'));
  render({x:2.6,y:12.1});assert.ok(order.indexOf('regular-1')>order.indexOf('player'));
});
