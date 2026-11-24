import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {BUFFER_SLOTS,MAIN_POTS} from '../dist/src/RestaurantLayout.js';
const binContents=BUFFER_SLOTS.map((s,i)=>({id:['onion','carrot',null,'herbs'][i],...s.position}));
import {COOKING_POSITION} from '../dist/src/RestaurantLayout.js';
import {STORAGE_UNITS,FINISHING_STATIONS,SERVING_SPOTS} from '../dist/src/RestaurantLayout.js';
import {planToWorld,worldToPlan} from '../dist/src/IsoGeometry.js';
import {INTERIOR_OUTLINE,ROOM} from '../dist/src/RestaurantLayout.js';
import {equipmentApproaches} from '../dist/src/EquipmentReach.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';

async function makeScene(width=1200,height=690){
  const calls=[],listeners={},events=[],documentListeners={};
  const gradient={addColorStop(){}};
  const ctx=new Proxy({createRadialGradient:()=>gradient},{
    get:(obj,key)=>key in obj?obj[key]:(...args)=>calls.push([key,...args]),
    set:(obj,key,value)=>{obj[key]=value;return true}
  });
  const host={clientWidth:width,clientHeight:height,append(canvas){canvas.parentElement=this}};
  const captured=new Set();
  const canvas={setAttribute(){},addEventListener(name,fn){listeners[name]=fn},style:{},getContext:()=>ctx,
    getBoundingClientRect:()=>({left:17,top:23}),setPointerCapture(id){captured.add(id)},hasPointerCapture:id=>captured.has(id),releasePointerCapture(id){captured.delete(id)}};
  const readouts=new Map();
  globalThis.document={createElement:()=>canvas,addEventListener(name,fn){documentListeners[name]=fn;},getElementById:id=>{if(id==='game')return host;if(!readouts.has(id))readouts.set(id,{textContent:''});return readouts.get(id);}};
  globalThis.ResizeObserver=class{observe(){}};
  globalThis.Image=class{set src(v){this.url=v;queueMicrotask(()=>this.onload())}};
  globalThis.devicePixelRatio=2;globalThis.requestAnimationFrame=()=>0;
  const {KitchenScene}=await import('../dist/src/KitchenScene.js');
  const workspace=new KitchenWorkspace(),scene=new KitchenScene(workspace,event=>events.push(event));
  scene.player.position={x:5.7,y:3.05};
  const state=workspace.activePot.state;
  const select=state.select.bind(state);state.select=id=>{select(id);workspace.selectIngredient(id)};
  await new Promise(resolve=>setImmediate(resolve));
  const point=(x,y,pointerId=1)=>({clientX:17+scene.offsetX+x*scene.zoom,clientY:23+scene.offsetY+y*scene.zoom,pointerId,pointerType:'touch',button:0});
  const food=(id,pid=1)=>{const p=binContents.find(p=>p.id===id);return point(p.x,p.y,pid)};
  const pot=(pid=1)=>point(COOKING_POSITION.x,COOKING_POSITION.y,pid);
  return {scene,state,canvas,host,listeners,calls,events,point,food,pot,documentListeners,readouts};
}

test('live clock uses real elapsed time independently of the animation cap and pauses in a hidden tab',async()=>{
  const {scene,documentListeners,readouts}=await makeScene();
  scene.frame(1000);assert.equal(readouts.get('service-clock').textContent,'06:00');assert.equal(readouts.get('service-phase').textContent,'Prep');
  assert.equal(readouts.get('open-shop').hidden,false);
  scene.frame(6000);assert.equal(readouts.get('service-clock').textContent,'06:01');assert.equal(scene.customers.parties.length,0);
  document.hidden=true;documentListeners.visibilitychange();scene.frame(10000);scene.frame(15000);assert.equal(scene.clock.label,'06:01');
  document.hidden=false;documentListeners.visibilitychange();scene.frame(20000);assert.equal(scene.clock.label,'06:01');
  scene.frame(25000);assert.equal(scene.clock.label,'06:02');
  const before=JSON.stringify(scene.workspace);assert.equal(scene.openShop(),true);
  assert.equal(readouts.get('service-clock').textContent,'07:00');assert.equal(readouts.get('service-phase').textContent,'Open');assert.equal(readouts.get('open-shop').hidden,true);
  assert.equal(JSON.stringify(scene.workspace),before,'opening preserves all preparation');
  scene.frame(25016);assert.equal(scene.customers.parties.length,1);assert.equal(scene.openShop(),false);
  scene.clock.minutes=10*60;scene.frame(25032);assert.equal(readouts.get('service-phase').textContent,'Lunch rush');assert.equal(readouts.get('open-shop').hidden,true);
});

test('both carried bowls disappear from prep and a placed bowl renders only at the selected chair',async()=>{
  const {scene,calls}=await makeScene(),w=scene.workspace,i=new KitchenInteraction(w),draws=[];
  scene.getCarried=()=>i.carriedItem();scene.drawBowl=(position,portion,scale=1)=>draws.push({position,portion,scale});
  w.selectIngredient('carrot');w.addToPot('a');w.selectedIngredient=null;w.ladle();
  w.selectStation('2');w.ladle();
  assert.ok(i.touchBowl('1').ok);assert.ok(i.touchBowl('2').ok);
  scene.drawWorkstations();
  assert.equal(draws.length,3);
  for(const station of FINISHING_STATIONS.slice(0,2)){
    assert.ok(!draws.some(d=>d.position===station.position));
  }
  w.diningSpots.find(p=>p.id==='counter-chair-2').customerId='fixture';
  i.deliver('counter-chair-2');draws.length=0;scene.drawWorkstations();
  assert.equal(draws.length,5);const served=draws.filter(d=>d.portion);
  assert.ok(draws.some(d=>d.position===FINISHING_STATIONS[0].position&&!d.portion));
  assert.ok(!draws.some(d=>d.position===FINISHING_STATIONS[1].position));
  assert.equal(served.length,1);assert.equal(served[0].position,SERVING_SPOTS.find(s=>s.id==='counter-chair-2').position);
  assert.deepEqual(served[0].portion.items,['carrot']);
  assert.ok(!calls.some(([method,text])=>method==='fillText'&&/^\d+$/.test(text)),'seat numbers are never drawn');
  for(const spot of SERVING_SPOTS)assert.ok(!calls.some(([method,x,y])=>method==='ellipse'&&x===spot.position.x&&y===spot.position.y),'empty seat spots have no drawn circles');
});

test('renderer loads local assets, maps nonzero canvas offsets and high-DPI mobile coordinates',async()=>{
  const {scene,canvas,host,point,pot}=await makeScene();
  assert.equal(scene.ready,true);assert.equal(scene.images.size,33);
  let p=pot();assert.ok(scene.isPot(p.clientX,p.clientY));assert.equal(scene.isPot(5,5),false);
  for(const width of [320,360,390,600,760,1200]){
    host.clientWidth=width;host.clientHeight=width<700?width*1.12:width*690/1200;scene.fit();
    p=pot();assert.ok(scene.isPot(p.clientX,p.clientY),`pot at ${width}px`);
    assert.equal(canvas.width,width*2);
    for(const {x,y} of [binContents[0],binContents[3],COOKING_POSITION]){
      const screen=point(x,y);const world=scene.worldPoint(screen.clientX,screen.clientY);
      assert.ok(Math.abs(world.x-x)<1e-8);assert.ok(Math.abs(world.y-y)<1e-8);
    }
  }
});

test('the renderer clears the viewport before drawing the restaurant outline',async()=>{
  const {scene,calls}=await makeScene();
  calls.length=0;scene.frame(1000);
  const start=calls.findIndex(([method])=>method==='beginPath');
  assert.deepEqual(calls[1],['clearRect',0,0,scene.width,scene.height]);
  assert.deepEqual(calls.slice(start,start+9),[
    ['beginPath'],
    ...INTERIOR_OUTLINE.map(({x,y},i)=>[i?'lineTo':'moveTo',x,y]),
    ['closePath'],['fill']
  ]);
});

test('foreground gets a fill behind the scene while the full room still fits at wide zoom',async()=>{
  const {scene,point,listeners}=await makeScene(1535,727);
  scene.camera.overview(true);
  const polygon=scene.restaurant.polygon.bind(scene.restaurant);
  let backdrop;
  scene.restaurant.polygon=(ctx,points,...styles)=>{
    if(ctx.globalCompositeOperation==='destination-over')backdrop=points.map(worldToPlan);
    polygon(ctx,points,...styles);
  };
  scene.frame(1000);
  for(const point of INTERIOR_OUTLINE){
    const {x,y}=scene.camera.worldToScreen(point);
    assert.ok(x>0&&x<scene.width&&y>0&&y<scene.height,'restaurant must stay uncropped');
  }
  assert.ok(backdrop);
  const expected=[{x:0,y:ROOM.depth},{x:ROOM.width,y:ROOM.depth},{x:ROOM.width,y:0}];
  for(const [i,p] of expected.entries()){
    assert.ok(Math.hypot(backdrop[i].x-p.x,backdrop[i].y-p.y)<1e-7);
  }
  const east=backdrop[3].x,south=backdrop[4].y;
  assert.ok(east>worldToPlan(scene.camera.screenToWorld({x:scene.width,y:scene.height})).x);
  assert.ok(south>worldToPlan(scene.camera.screenToWorld({x:0,y:scene.height})).y);

  const initial={...scene.player.position};
  for(const p of [{x:ROOM.width+2,y:ROOM.depth/2},{x:ROOM.width/2,y:ROOM.depth+2}]){
    const world=planToWorld(p),tap=point(world.x,world.y);
    listeners.pointerdown(tap);listeners.pointerup(tap);
    assert.equal(scene.player.moving,false);
    assert.deepEqual(scene.player.position,initial);
  }
});

test('prep-bin drag creates exactly one addition, from the release point, with a splash on impact',async()=>{
  const {scene,state,listeners,food,pot}=await makeScene(360,403);
  listeners.pointerdown(food('onion'));assert.equal(scene.workspace.selectedIngredient,null);
  listeners.pointermove(pot());assert.equal(scene.workspace.selectedIngredient,'onion');assert.equal(scene.dropTarget,true);
  listeners.pointerup(pot());assert.deepEqual(state.items,['onion']);assert.equal(scene.drops.length,1);
  assert.equal(scene.held,null);assert.equal(scene.dropTarget,false);
  assert.ok(scene.drops[0].from.y<339);
  scene.frame(600);assert.equal(scene.particles.length,1);assert.equal(scene.drops.length,0);assert.equal(scene.splashes.length,1);
  scene.stir();scene.frame(700);assert.ok(scene.stirUntil>scene.time);
  scene.frame(1800);assert.equal(scene.splashes.length,0);
});

test('wheel and on-screen zoom-out reach the full-room view',async()=>{
  const {scene,listeners,readouts}=await makeScene(1535,727);
  scene.reducedMotion=true;
  const initialZoom=scene.zoom;
  const wheel={clientX:900,clientY:440,deltaY:100,deltaMode:0,preventDefault(){}};
  for(let i=0;i<15;i++)listeners.wheel(wheel);
  scene.frame(1000);
  const wideZoom=scene.zoom;
  assert.equal(wideZoom,scene.camera.minZoom);
  assert.ok(wideZoom<initialZoom*.5);
  assert.equal(readouts.get('zoom-readout').textContent,`${Math.round(wideZoom*100)}%`);
  scene.camera.kitchen(true);
  for(let i=0;i<15;i++)scene.zoomBy(1/1.25);
  scene.frame(1016);
  assert.equal(scene.zoom,wideZoom);
});

test('tap selects, off-target release and cancellation do not cook, secondary pointer is ignored',async()=>{
  const {scene,state,listeners,point,food,pot}=await makeScene();
  listeners.pointerdown(food('carrot'));listeners.pointerup(food('carrot'));assert.equal(scene.workspace.selectedIngredient,'carrot');assert.equal(state.items.length,0);
  listeners.pointerdown(food('carrot'));listeners.pointermove(point(200,500));listeners.pointerup(point(200,500));assert.equal(state.items.length,0);
  listeners.pointerdown(food('carrot'));listeners.pointermove(pot());listeners.pointercancel();listeners.pointerup(pot());assert.equal(state.items.length,0);
  listeners.pointerdown(food('carrot',1));listeners.pointerdown(pot(2));listeners.pointerup(pot(2));assert.equal(state.items.length,0);
  listeners.pointermove(pot());listeners.pointerup(pot());assert.equal(state.items.length,1);
  scene.reset();state.reset();listeners.pointerdown(pot());listeners.pointerup(pot());assert.equal(state.items.length,0);
});

test('reset in mid-flight clears all effects and restores the fresh broth',async()=>{
  const {scene,state}=await makeScene();state.select('tomato');scene.addIngredient();scene.frame(200);
  state.reset();scene.reset();scene.frame(800);assert.equal(scene.particles.length,0);assert.equal(scene.drops.length,0);assert.equal(scene.splashes.length,0);assert.equal(scene.held,null);assert.deepEqual(scene.simmer.color,[142,121,63]);
});

test('floor pans and pinch zoom never cook, and kitchen drops work after moving the camera',async()=>{
  const {scene,state,listeners,point,food,pot}=await makeScene(360,486);
  const before=scene.offsetX;
  const down=point(1300,900);listeners.pointerdown(down);
  listeners.pointermove({...down,clientX:down.clientX+35,clientY:down.clientY-10});
  listeners.pointerup({...down,clientX:down.clientX+35,clientY:down.clientY-10});
  assert.notEqual(scene.offsetX,before);assert.equal(state.items.length,0);
  const zoom=scene.zoom;
  listeners.pointerdown(point(1300,900,1));listeners.pointerdown(point(1380,900,2));
  listeners.pointermove(point(1430,900,2));assert.ok(scene.zoom>zoom);
  listeners.pointerup(point(1430,900,2));listeners.pointerup(point(1300,900,1));
  assert.equal(scene.pointers.size,0);assert.equal(state.items.length,0);
  scene.camera.kitchen(true);scene.camera.zoomAt(1.2,{x:180,y:243},true);scene.camera.pan(10,-10);
  listeners.pointerdown(food('carrot'));listeners.pointermove(pot());listeners.pointerup(pot());
  assert.deepEqual(state.items,['carrot']);
});

test('standalone build parses and embeds every asset without unresolved imports',async()=>{
  const html=await readFile('Kitchen-001.html','utf8');const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new vm.Script(script));
  assert.equal((script.match(/data:image\/svg\+xml;base64,/g)||[]).length,34);
  assert.equal(/(?:src|href)="https?:/.test(html),false);assert.equal(/^import /m.test(script),false);
  assert.equal(script.includes('`assets/'),false);assert.equal(script.includes('src="assets/'),false);
  assert.equal((await readdir('dist/assets')).length,34);
});

test('drops, heat, stirring and reset remain independent on both burners',async()=>{
  const {scene,listeners,point,food,pot}=await makeScene(390,527);
  const w=scene.workspace,other=MAIN_POTS[1].position;
  listeners.pointerdown(food('onion'));listeners.pointermove(pot());listeners.pointerup(pot());
  scene.player.position={x:6.925,y:3.05};
  listeners.pointerdown(food('carrot'));listeners.pointermove(point(other.x,other.y));listeners.pointerup(point(other.x,other.y));
  assert.deepEqual(w.pots[0].state.items,['onion']);assert.deepEqual(w.pots[1].state.items,['carrot']);
  assert.equal(w.selectedPot,'b');scene.stir();assert.equal(scene.effects.get('a').stirUntil,0);
  w.pots[0].state.heat=0;w.pots[1].state.heat=3;scene.frame(600);
  assert.equal(scene.effects.get('a').particles[0].id,'onion');assert.equal(scene.effects.get('b').particles[0].id,'carrot');
  assert.ok(scene.effects.get('b').simmer.temperature>scene.effects.get('a').simmer.temperature);
  w.activePot.state.reset();scene.reset();scene.frame(1200);
  assert.equal(scene.effects.get('b').particles.length,0);assert.equal(scene.effects.get('a').particles.length,1);
});
test('physical storage and bowls select without panning or adding ingredients',async()=>{
  const {scene,listeners,point}=await makeScene();const w=scene.workspace;
  const offset=scene.offsetX;
  for(const unit of STORAGE_UNITS){scene.player.position=equipmentApproaches('storage',unit.id)[0];const p=point(unit.position.x,unit.position.y);listeners.pointerdown(p);listeners.pointerup(p);assert.equal(w.openStorage,unit.id)}
  scene.player.position=equipmentApproaches('station','5')[0];
  const s=FINISHING_STATIONS[4],p=point(s.position.x,s.position.y);listeners.pointerdown(p);listeners.pointerup(p);
  assert.equal(w.selectedStation,'5');assert.equal(scene.offsetX,offset);assert.equal(w.activePot.state.items.length,0);
  scene.externalDrag=true;listeners.pointerdown(point(1300,900));assert.equal(scene.gesture.active,null);
});

test('floor taps walk in plan coordinates after pan/zoom; drags, pinches and cancellation never issue a walk',async()=>{
  const {scene,listeners,point,food}=await makeScene(390,600);
  scene.camera.pan(-45,-15);scene.camera.zoomAt(1.2,{x:195,y:300},true);
  const destination={x:12,y:6.1},world=planToWorld(destination),tap=point(world.x,world.y);
  const before={...scene.player.position};listeners.pointerdown(tap);listeners.pointerup(tap);
  assert.ok(scene.player.moving);assert.ok(Math.hypot(scene.player.destination.x-destination.x,scene.player.destination.y-destination.y)<1e-9);
  scene.frame(100);assert.notDeepEqual(scene.player.position,before);
  const route=JSON.stringify(scene.player.route);
  listeners.pointerdown(tap);listeners.pointermove({...tap,clientX:tap.clientX+40});listeners.pointerup({...tap,clientX:tap.clientX+40});
  assert.equal(JSON.stringify(scene.player.route),route);assert.equal(scene.followPlayer,false);
  listeners.pointerdown(tap);listeners.pointercancel();listeners.pointerup(tap);assert.equal(JSON.stringify(scene.player.route),route);
  const second={...tap,pointerId:2,clientX:tap.clientX+60};
  listeners.pointerdown(tap);listeners.pointerdown(second);listeners.pointermove({...second,clientX:second.clientX+30});listeners.pointerup(second);listeners.pointerup(tap);
  assert.equal(JSON.stringify(scene.player.route),route);
  scene.player.position={x:5.7,y:3.05};listeners.pointerdown(food('onion'));listeners.pointerup(food('onion'));assert.equal(scene.player.moving,false);
});

test('distant canvas equipment taps walk closer without interacting; nearby taps work after arrival',async()=>{
  const {scene,listeners,point,state,events}=await makeScene();
  scene.player.position={x:18,y:10};scene.workspace.selectIngredient('onion');
  assert.equal(scene.addIngredient(),false);scene.stir();assert.equal(scene.stirUntil,0);assert.deepEqual(state.items,[]);
  const unit=STORAGE_UNITS.find(p=>p.id==='pantry'),tap=point(unit.position.x,unit.position.y);
  listeners.pointerdown(tap);listeners.pointerup(tap);
  assert.equal(scene.workspace.openStorage,null);assert.ok(scene.player.moving);
  for(let i=0;i<3000&&scene.player.moving;i++)scene.player.update(1/60);
  assert.ok(scene.canUseEquipment('storage','pantry'));
  listeners.pointerdown(tap);listeners.pointerup(tap);assert.equal(scene.workspace.openStorage,'pantry');
  assert.ok(events.some(e=>e.message?.includes('Walking closer')));
});

test('keyboard walking and stop work without changing cooking or requiring a pointer',async()=>{
  const {scene,listeners}=await makeScene();let prevented=0;
  listeners.keydown({key:'d',code:'KeyD',preventDefault(){prevented++;}});assert.ok(scene.player.moving);
  listeners.keydown({key:' ',code:'Space',preventDefault(){prevented++;}});assert.equal(scene.player.moving,false);assert.equal(prevented,2);
  assert.equal(scene.workspace.activePot.state.items.length,0);
});

test('canvas bin taps preserve the original hand until release and use the same double-tap swap rules',async()=>{
  const {scene,listeners,food}=await makeScene(),w=scene.workspace;
  const interaction=new KitchenInteraction(w,(kind,id)=>scene.requireNearby(kind,id));
  scene.useBin=id=>interaction.stock(id);scene.cancelBinTap=()=>interaction.cancelBinTap();
  interaction.takeIngredient('onion');const tap=food('carrot');
  listeners.pointerdown(tap);assert.equal(w.selectedIngredient,'onion');listeners.pointerup(tap);
  assert.equal(w.selectedIngredient,'carrot');assert.equal(w.buffer[0].ingredient,'onion');
  listeners.pointerdown(tap);listeners.pointerup(tap);
  assert.equal(w.buffer[0].ingredient,'carrot');assert.equal(w.buffer[1].ingredient,'onion');
  assert.equal(w.buffer.filter(s=>s.ingredient==='onion').length,1);
});

test('equipped utensils disappear from their wall hooks while the other single utensil remains',async()=>{
  const {scene,calls}=await makeScene();
  const wall=held=>{calls.length=0;scene.getCarried=()=>held;scene.drawWallTools();return {ladles:calls.filter(c=>c[0]==='ellipse').length,spatulas:calls.filter(c=>c[0]==='quadraticCurveTo').length};};
  assert.deepEqual(wall(null),{ladles:1,spatulas:1});
  assert.deepEqual(wall({kind:'ladle',portion:null}),{ladles:0,spatulas:1});
  assert.deepEqual(wall({kind:'spatula'}),{ladles:1,spatulas:0});
});

test('stirring draws the spatula above the pot graphics without a duplicate in the model hand',async()=>{
  const {scene,calls}=await makeScene();scene.getCarried=()=>({kind:'spatula'});scene.stir();
  const hideFlags=[],drawPlayer=scene.player.draw.bind(scene.player);
  scene.player.draw=(...args)=>{hideFlags.push(args[4]);return drawPlayer(...args);};
  const drawSpatula=scene.drawStirringSpatula.bind(scene);
  scene.drawStirringSpatula=time=>{calls.push(['stirring-spatula']);drawSpatula(time);};
  calls.length=0;scene.frame(1000);
  const potDraws=calls.map((call,index)=>call[0]==='drawImage'&&call[1]===scene.images.get('pot')?index:-1).filter(i=>i>=0);
  const overlay=calls.findIndex(call=>call[0]==='stirring-spatula');
  assert.equal(potDraws.length,2);assert.ok(overlay>Math.max(...potDraws),'the pot rim and steam cannot cover the utensil');
  assert.deepEqual(hideFlags,[true]);assert.equal(scene.getStirPose().potId,'a');
  assert.ok(calls.slice(overlay).some(call=>call[0]==='fill'),'the overlay contains the solid spatula blade');
  scene.frame(4000);assert.equal(hideFlags.at(-1),false);assert.equal(scene.getStirPose(),null);
});

test('stirring pose follows the selected pot, animates inside its soup and stops when the player changes equipment or walks away',async()=>{
  const {scene}=await makeScene();let held={kind:'spatula'};scene.getCarried=()=>held;scene.stir();
  const first=scene.getStirPose(0),next=scene.getStirPose(200);
  assert.notDeepEqual(first.tip,next.tip);assert.ok(Math.abs(first.tip.x-MAIN_POTS[0].position.x)<=17);assert.ok(Math.abs(first.tip.y-MAIN_POTS[0].position.y)<=6);
  scene.workspace.selectPot('b');scene.player.position=equipmentApproaches('pot','b')[0];scene.stir();assert.equal(scene.getStirPose(200).potId,'b');
  scene.reducedMotion=true;assert.deepEqual(scene.getStirPose(200),scene.getStirPose(600));
  held={kind:'ladle',portion:null};assert.equal(scene.getStirPose(200),null);
  held={kind:'spatula'};scene.player.moveTo({x:12,y:6.1});assert.equal(scene.getStirPose(200),null);
});
