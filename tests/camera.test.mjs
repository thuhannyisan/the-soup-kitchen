import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WorldCamera} from '../dist/src/WorldCamera.js';
import {INTERIOR_OUTLINE,WORLD_BOUNDS,MAIN_POTS,WALL_TOOLS,STORAGE_UNITS,BUFFER_SLOTS,FINISHING_STATIONS,SERVING_SPOTS,TRASH_CAN,restaurantLayout} from '../dist/src/RestaurantLayout.js';
import {planToWorld} from '../dist/src/IsoGeometry.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const sizes=[[1920,1080],[1535,727],[1440,900],[360,486],[320,568],[390,844],[844,390]];
function assertWholeRestaurant(camera){
  const {x,y,width,height}=WORLD_BOUNDS;
  const topLeft=camera.worldToScreen({x,y});
  const bottomRight=camera.worldToScreen({x:x+width,y:y+height});
  assert.ok(topLeft.x>=0&&topLeft.y>=0&&bottomRight.x<=camera.width&&bottomRight.y<=camera.height,
    `restaurant clipped at ${camera.width} × ${camera.height}`);
}
function assertCenterInside(camera){
  const p=camera.screenToWorld({x:camera.width/2,y:camera.centerY});
  for(const [i,a] of INTERIOR_OUTLINE.entries()){
    const b=INTERIOR_OUTLINE[(i+1)%INTERIOR_OUTLINE.length];
    assert.ok((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>=-1e-7,`camera passed edge ${i}`);
  }
}
test('the kitchen starts with both pots in view and the restaurant preset fits the room',()=>{
  for(const [w,h] of sizes){
    const camera=new WorldCamera();camera.resize(w,h);
    assert.ok(camera.zoom<1.2,`kitchen starts too close at ${w} × ${h}`);
    for(const pot of MAIN_POTS){
      const p=camera.worldToScreen(pot.position);
      assert.ok(p.x>12&&p.x<w-8&&p.y>22&&p.y<h-22,`pot ${pot.id} obscured at ${w} × ${h}`);
    }
    camera.overview(true);
    assert.equal(camera.zoom,camera.minZoom);
    assertWholeRestaurant(camera);
  }
});
test('repeated zoom-out from the kitchen reaches the full restaurant at each aspect ratio',()=>{
  for(const [w,h] of sizes){
    const camera=new WorldCamera();camera.resize(w,h);
    const initialZoom=camera.zoom;
    for(let i=0;i<20;i++)camera.zoomAt(.8,{x:w*.75,y:h*.4});
    for(let i=0;i<180;i++)camera.update(1/60);
    near(camera.zoom,camera.minZoom);
    assert.ok(camera.zoom<initialZoom);
    assertWholeRestaurant(camera);
    camera.resize(h,w);
    assertWholeRestaurant(camera);
  }
});
test('zoom preserves the point under the pointer when away from camera bounds',()=>{
  const c=new WorldCamera();c.resize(1200,800);
  c.focus(planToWorld({x:13,y:8}),1,true);
  const anchor={x:650,y:430},before=c.screenToWorld(anchor);
  c.zoomAt(1.2,anchor,true);const after=c.screenToWorld(anchor);near(before.x,after.x);near(before.y,after.y);
});
test('extreme pan and animated presets keep the camera centered on the room',()=>{
  for(const [w,h] of sizes){
    const c=new WorldCamera();c.resize(w,h);
    c.zoomAt(100,{x:w/2,y:h/2},true);assert.equal(c.zoom,c.maxZoom);
    for(const [dx,dy] of [[1e6,1e6],[-1e6,-1e6],[1e6,-1e6],[-1e6,1e6]]){
      c.pan(dx,dy);assertCenterInside(c);
    }
    c.resize(h,w);assertCenterInside(c);
    const old=c.zoom;c.overview();c.update(1/60);assert.ok(c.zoom<old&&c.zoom>c.minZoom);
    for(let i=0;i<180;i++){c.update(1/60);assertCenterInside(c);}
    near(c.zoom,c.minZoom);assertWholeRestaurant(c);
    c.pan(1e6,1e6);assertWholeRestaurant(c);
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
