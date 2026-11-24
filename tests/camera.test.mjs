import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WorldCamera} from '../dist/src/WorldCamera.js';
import {INTERIOR_OUTLINE,MAIN_POTS,WALL_TOOLS,STORAGE_UNITS,BUFFER_SLOTS,FINISHING_STATIONS,SERVING_SPOTS,TRASH_CAN,restaurantLayout} from '../dist/src/RestaurantLayout.js';
import {planToWorld} from '../dist/src/IsoGeometry.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const sizes=[[2560,1080],[1920,1080],[1535,727],[360,486],[320,568],[390,844],[844,390]];
function assertInterior(camera){
  for(const x of [0,camera.width])for(const y of [0,camera.height]){
    const p=camera.screenToWorld({x,y});
    for(const [i,a] of INTERIOR_OUTLINE.entries()){
      const b=INTERIOR_OUTLINE[(i+1)%INTERIOR_OUTLINE.length];
      assert.ok((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>0,`viewport corner ${x},${y} crossed edge ${i}`);
    }
  }
}
test('the wider kitchen preset keeps both pots visible and fills the screen with the interior',()=>{
  for(const [w,h] of sizes){
    const camera=new WorldCamera();camera.resize(w,h);
    for(const pot of MAIN_POTS){
      const p=camera.worldToScreen(pot.position);
      assert.ok(p.x>12&&p.x<w-8&&p.y>22&&p.y<h-22,`pot ${pot.id} obscured at ${w} × ${h}`);
    }
    assertInterior(camera);
    camera.overview(true);
    assert.equal(camera.zoom,.95);
    assertInterior(camera);
  }
});
test('zoom-out, rotation, extreme pan and every animation frame stay inside the restaurant at 95 percent and above',()=>{
  for(const [w,h] of sizes){
    const c=new WorldCamera();c.resize(w,h);
    c.zoomAt(100,{x:w/2,y:h/2},true);assert.equal(c.zoom,c.maxZoom);
    for(const [dx,dy] of [[1e6,1e6],[-1e6,-1e6],[1e6,-1e6],[-1e6,1e6]]){
      c.pan(dx,dy);assertInterior(c);
    }
    for(let i=0;i<20;i++)c.zoomAt(.8,{x:w*.75,y:h*.4});
    for(let i=0;i<180;i++){c.update(1/60);assertInterior(c);}
    near(c.zoom,.95);
    c.resize(h,w);
    assertInterior(c);
    c.overview(true);
    const before=c.screenToWorld({x:h/2,y:w/2});
    for(const [dx,dy] of [[1e6,1e6],[-1e6,-1e6],[1e6,-1e6],[-1e6,1e6]]){
      c.pan(dx,dy);assertInterior(c);
    }
    assert.notDeepEqual(c.screenToWorld({x:h/2,y:w/2}),before);
  }
});
test('the projected canvas and equipment positions agree, and zoom keeps the pointer anchor',()=>{
  const c=new WorldCamera();c.resize(390,568);
  const world=planToWorld({x:13,y:8});
  c.focus(world,1.15,true);
  const anchor={x:207,y:274},before=c.screenToWorld(anchor);
  c.zoomAt(1.25,anchor,true);
  const after=c.screenToWorld(anchor);near(before.x,after.x);near(before.y,after.y);
  c.apply({transform(a,b,mx,my,x,y){
    for(const target of [...MAIN_POTS,...WALL_TOOLS,...BUFFER_SLOTS]){
      const p=target.position,screen=c.worldToScreen(p),reverse=c.screenToWorld(screen);
      near(screen.x,a*p.x+mx*p.y+x);near(screen.y,b*p.x+my*p.y+y);
      near(reverse.x,p.x);near(reverse.y,p.y);
    }
  }});
});
test('panning and zooming can bring equipment and serving spots into view on all screen sizes',()=>{
  const targets=[...MAIN_POTS,...WALL_TOOLS,...STORAGE_UNITS,...BUFFER_SLOTS,...FINISHING_STATIONS,...SERVING_SPOTS,TRASH_CAN];
  for(const [w,h] of sizes){
    const c=new WorldCamera();c.resize(w,h);
    for(const target of targets){
      let visible=false;
      for(const zoom of [.95,1.3,1.8,2.6]){
        c.focus(target.position,zoom,true);
        const midpoint=c.screenToWorld({x:w/2,y:h/2});
        for(let x=1;x<=9&&!visible;x++)for(let y=1;y<=9&&!visible;y++){
          const offset=c.screenToWorld({x:x*w/10,y:y*h/10});
          c.focus({x:target.position.x+offset.x-midpoint.x,y:target.position.y+offset.y-midpoint.y},zoom,true);
          const p=c.worldToScreen(target.position);
          visible=p.x>=18&&p.x<=w-18&&p.y>=18&&p.y<=h-18;
          c.focus(target.position,zoom,true);
        }
        if(visible)break;
      }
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
