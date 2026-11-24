import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WorldCamera} from '../dist/src/WorldCamera.js';
import {WORLD_BOUNDS,restaurantLayout} from '../dist/src/Restaurant.js';
import {planToWorld,worldToPlan} from '../dist/src/IsoGeometry.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('overview fits the complete restaurant on desktop, portrait and landscape screens',()=>{
  for(const [w,h] of [[1200,780],[760,500],[360,486],[320,432],[700,360]]){
    const c=new WorldCamera(WORLD_BOUNDS);c.resize(w,h);c.overview(true);
    const a=c.worldToScreen(WORLD_BOUNDS),b=c.worldToScreen({x:WORLD_BOUNDS.x+WORLD_BOUNDS.width,y:WORLD_BOUNDS.y+WORLD_BOUNDS.height});
    assert.ok(a.x>=17&&b.x<=w-17);assert.ok(a.y>=89&&b.y<=h-79);
    for(const p of [...restaurantLayout.props.map(p=>planToWorld(p)),restaurantLayout.entrance,restaurantLayout.kitchenPassage]){
      const s=c.worldToScreen(p),world=c.screenToWorld(s);near(world.x,p.x);near(world.y,p.y);
    }
  }
});
test('zoom preserves the point under the pointer when away from camera bounds',()=>{
  const c=new WorldCamera(WORLD_BOUNDS);c.resize(1200,800);
  c.focus({x:835,y:470},1,true);const anchor={x:650,y:430},before=c.screenToWorld(anchor);
  c.zoomAt(1.2,anchor,true);const after=c.screenToWorld(anchor);near(before.x,after.x);near(before.y,after.y);
});
test('camera clamps extreme pan and zoom and smoothly returns to the overview',()=>{
  const c=new WorldCamera(WORLD_BOUNDS);c.resize(360,486);
  c.zoomAt(100,{x:180,y:243},true);assert.equal(c.zoom,c.maxZoom);
  const nearRestaurant=()=>{
    const p=worldToPlan(c.screenToWorld({x:c.width/2,y:c.height/2})),{room}=restaurantLayout;
    assert.ok(p.x>=-1e-7&&p.x<=room.width+1e-7);
    assert.ok(p.y>=-1e-7&&p.y<=room.depth+1e-7);
  };
  for(const [dx,dy] of [[1e6,1e6],[-1e6,-1e6],[1e6,-1e6],[-1e6,1e6]]){
    c.pan(dx,dy);const a=c.worldToScreen(WORLD_BOUNDS),b=c.worldToScreen({x:WORLD_BOUNDS.x+WORLD_BOUNDS.width,y:WORLD_BOUNDS.y+WORLD_BOUNDS.height});
    assert.ok(a.x<=24.001&&b.x>=335.999);assert.ok(a.y<=90.001&&b.y>=405.999);
    nearRestaurant();
  }
  c.resize(760,420);nearRestaurant();
  const old=c.zoom;c.overview();c.update(1/60);assert.ok(c.zoom<old&&c.zoom>c.minZoom);
  for(let i=0;i<180;i++){c.update(1/60);nearRestaurant();}near(c.zoom,c.minZoom);
  c.zoomAt(.0001,{x:180,y:243},true);assert.equal(c.zoom,c.minZoom);
});
test('dining props and the connecting aisle remain within the same floor polygon',()=>{
  const poly=restaurantLayout.floor;
  const inside=p=>{
    let result=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)result=!result;
    }return result;
  };
  for(const p of [...restaurantLayout.props,...restaurantLayout.aisle])assert.ok(inside(planToWorld(p)),`outside floor: ${p.id||JSON.stringify(p)}`);
  assert.equal(restaurantLayout.props.filter(p=>p.kind==='table').length,8);
  assert.equal(restaurantLayout.props.filter(p=>p.kind==='chair').length,30);
});
