import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WorldCamera} from '../dist/src/WorldCamera.js';
import {INTERIOR_OUTLINE,MAIN_POTS,WALL_TOOLS,STORAGE_UNITS,BUFFER_SLOTS,FINISHING_STATIONS,SERVING_SPOTS,TRASH_CAN,restaurantLayout} from '../dist/src/RestaurantLayout.js';
import {planToWorld} from '../dist/src/IsoGeometry.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const sizes=[[1920,1080],[1535,727],[1440,900],[360,486],[320,568],[390,844],[844,390]];
function assertInterior(camera){
  for(const x of [0,camera.width])for(const y of [0,camera.height]){
    const p=camera.screenToWorld({x,y});
    for(const [i,a] of INTERIOR_OUTLINE.entries()){
      const b=INTERIOR_OUTLINE[(i+1)%INTERIOR_OUTLINE.length];
      assert.ok((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>0,`viewport corner ${x},${y} crossed edge ${i}`);
    }
  }
}
test('the kitchen keeps both pots visible and overview stays inside at 95 percent',()=>{
  for(const [w,h] of sizes){
    const camera=new WorldCamera();camera.resize(w,h);
    assertInterior(camera);
    for(const pot of MAIN_POTS){
      const p=camera.worldToScreen(pot.position);
      assert.ok(p.x>12&&p.x<w-8&&p.y>22&&p.y<h-22,`pot ${pot.id} obscured at ${w} × ${h}`);
    }
    camera.overview(true);
    assert.equal(camera.zoom,.95);
    assertInterior(camera);
    const a=camera.worldToScreen(MAIN_POTS[0].position),b=camera.worldToScreen(MAIN_POTS[1].position);
    const pa=MAIN_POTS[0].position,pb=MAIN_POTS[1].position;
    near(b.x-a.x,(pb.x-pa.x)*.95);near(b.y-a.y,(pb.y-pa.y)*.95);
  }
});
test('extreme pan, zoom and resize never expose space outside the room',()=>{
  for(const [w,h] of [...sizes,[2560,1440],[3440,1440]]){
    const c=new WorldCamera();c.resize(w,h);
    c.zoomAt(100,{x:w/2,y:h/2},true);assert.equal(c.zoom,c.maxZoom);
    for(const [dx,dy] of [[1e6,1e6],[-1e6,-1e6],[-1e6,1e6],[1e6,-1e6]]){
      c.pan(dx,dy);assertInterior(c);
    }
    for(let i=0;i<20;i++)c.zoomAt(.8,{x:w*.75,y:h*.4});
    for(let i=0;i<180;i++){c.update(1/60);assertInterior(c);}
    near(c.zoom,c.minZoom);
    for(const [dx,dy] of [[1e6,1e6],[-1e6,-1e6],[-1e6,1e6],[1e6,-1e6]]){
      c.pan(dx,dy);assertInterior(c);
    }
    c.resize(h,w);assertInterior(c);
  }
});
test('zoom preserves the point under the pointer when away from camera bounds',()=>{
  const c=new WorldCamera();c.resize(1200,800);
  c.focus(planToWorld({x:13,y:8}),1,true);
  const anchor={x:650,y:430},before=c.screenToWorld(anchor);
  c.zoomAt(1.2,anchor,true);const after=c.screenToWorld(anchor);near(before.x,after.x);near(before.y,after.y);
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
