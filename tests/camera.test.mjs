import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WorldCamera} from '../dist/src/WorldCamera.js';
import {INTERIOR_OUTLINE,MAIN_POTS,WALL_TOOLS,STORAGE_UNITS,BUFFER_SLOTS,FINISHING_STATIONS,SERVING_SPOTS,TRASH_CAN,restaurantLayout} from '../dist/src/RestaurantLayout.js';
import {planToWorld} from '../dist/src/IsoGeometry.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const sizes=[[1920,1080],[1440,900],[360,486],[320,568],[390,844],[844,390]];
function assertInterior(camera){
  for(const x of [0,camera.width])for(const y of [0,camera.height]){
    const p=camera.screenToWorld({x,y});
    for(const [i,a] of INTERIOR_OUTLINE.entries()){
      const b=INTERIOR_OUTLINE[(i+1)%INTERIOR_OUTLINE.length];
      const cross=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
      assert.ok(cross>0,`viewport corner ${x},${y} crossed restaurant edge ${i}`);
    }
  }
}
test('restaurant and kitchen presets fill the screen with interior at each aspect ratio',()=>{
  for(const [w,h] of sizes){
    const c=new WorldCamera();c.resize(w,h);
    assertInterior(c);
    const pot=c.worldToScreen(MAIN_POTS[0].position);
    assert.ok(pot.x>22&&pot.x<w-22&&pot.y>22&&pot.y<h-22,`first pot obscured at ${w} × ${h}`);
    c.overview(true);assert.equal(c.zoom,c.minZoom);assertInterior(c);
    for(const p of [...restaurantLayout.props.map(p=>planToWorld(p)),restaurantLayout.entrance,restaurantLayout.kitchenPassage]){
      const world=c.screenToWorld(c.worldToScreen(p));near(world.x,p.x);near(world.y,p.y);
    }
  }
});
test('zoom preserves the point under the pointer when away from camera bounds',()=>{
  const c=new WorldCamera();c.resize(1200,800);
  c.focus(planToWorld({x:13,y:8}),c.minZoom*1.65,true);
  const anchor={x:650,y:430},before=c.screenToWorld(anchor);
  c.zoomAt(1.2,anchor,true);const after=c.screenToWorld(anchor);near(before.x,after.x);near(before.y,after.y);
});
test('extreme pan, zoom, resize and animated presets keep every corner inside',()=>{
  for(const [w,h] of sizes){
    const c=new WorldCamera();c.resize(w,h);
    c.zoomAt(100,{x:w/2,y:h/2},true);assert.equal(c.zoom,c.maxZoom);
    for(const [dx,dy] of [[1e6,1e6],[-1e6,-1e6],[1e6,-1e6],[-1e6,1e6]]){
      c.pan(dx,dy);assertInterior(c);
    }
    c.resize(h,w);assertInterior(c);
    const old=c.zoom;c.overview();c.update(1/60);assert.ok(c.zoom<old&&c.zoom>c.minZoom);
    for(let i=0;i<180;i++){c.update(1/60);assertInterior(c);}
    near(c.zoom,c.minZoom);
    c.zoomAt(.0001,{x:c.width/2,y:c.height/2},true);
    assert.equal(c.zoom,c.minZoom);assertInterior(c);
  }
});
test('panning can bring equipment and serving spots into view on all screen sizes',()=>{
  const targets=[...MAIN_POTS,...WALL_TOOLS,...STORAGE_UNITS,...BUFFER_SLOTS,...FINISHING_STATIONS,...SERVING_SPOTS,TRASH_CAN];
  for(const [w,h] of sizes){
    const c=new WorldCamera();c.resize(w,h);
    for(const target of targets){
      const visible=Array.from({length:41},(_,i)=>i/40-.5).some(offset=>{
        const {x,y}=target.position;
        c.focus({x:x+offset*w/c.maxZoom,y},c.maxZoom,true);
        const screen=c.worldToScreen(target.position);
        return screen.x>=22&&screen.x<=w-22&&screen.y>=22&&screen.y<=h-22;
      });
      assert.ok(visible,`${target.id} cannot be reached at ${w} × ${h}`);
    }
  }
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
