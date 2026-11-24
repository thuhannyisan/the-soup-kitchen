import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ROOM,ROOM_WIDTH,ROOM_DEPTH,props,seats,anchors,isWalkable,footprint,COOKING_POSITION,worldToCooking,cookingToWorld,MAIN_POTS,FINISHING_STATIONS,BUFFER_SLOTS,CUSTOMER_SPACE} from '../dist/src/RestaurantLayout.js';
import {planToWorld,worldToPlan} from '../dist/src/IsoGeometry.js';

test('four backed chairs face the customer counter, preserving 36 dining places',()=>{
  assert.equal(props.filter(p=>p.kind==='table'&&p.zone==='booths').length,3);
  assert.equal(props.filter(p=>p.kind==='bench').length,6);
  assert.equal(props.filter(p=>p.kind==='stool').length,0);
  const chairs=props.filter(p=>p.id.startsWith('counter-chair-'));
  assert.deepEqual(chairs.map(p=>({x:p.x,y:p.y})),[3.6,5.2,6.8,8.4].map(x=>({x,y:9.55})));
  assert.ok(chairs.every(p=>p.kind==='chair'&&p.facing==='north'));
  assert.equal(seats.filter(s=>s.tableId==='customer-counter').length,4);
  assert.equal(props.filter(p=>p.kind==='table'&&p.zone==='regular').length,4);
  assert.equal(seats.filter(s=>s.tableId==='communal').length,10);assert.equal(seats.length,36);
  assert.equal(new Set(props.map(p=>p.id)).size,props.length);
});

test('the extended station keeps finishing bowls in the kitchen and customer eating places empty',()=>{
  const prep=props.find(p=>p.id==='counter-front'),dining=props.find(p=>p.id==='customer-counter');
  const kitchen=footprint(prep),customer=footprint(dining);
  assert.equal(prep.zone,'kitchen');assert.equal(dining.zone,'counter-dining');
  assert.equal(dining.kind,'dining-counter');assert.ok(dining.height<prep.height);
  assert.ok(Math.abs(kitchen.maxY-customer.minY)<1e-9,'customer ledge touches the kitchen worktop');
  for(const bowl of FINISHING_STATIONS){
    assert.ok(bowl.x>=kitchen.minX&&bowl.x<=kitchen.maxX&&bowl.y>=kitchen.minY&&bowl.y<=kitchen.maxY);
    assert.ok(bowl.approach.y<kitchen.minY,'bowls approached from the kitchen');
  }
  for(const chair of seats.filter(s=>s.tableId===dining.id)){
    assert.ok(chair.position.x>customer.minX&&chair.position.x<customer.maxX&&chair.position.y>customer.maxY);
  }
  for(const item of [...FINISHING_STATIONS,...BUFFER_SLOTS]){
    assert.equal(item.x>customer.minX&&item.x<customer.maxX&&item.y>customer.minY&&item.y<customer.maxY,false,'customer eating surface has no prep equipment');
  }
});

test('the counter aisle behind the customer chairs remains walkable with player clearance',()=>{
  for(let x=CUSTOMER_SPACE.x;x<=CUSTOMER_SPACE.x+CUSTOMER_SPACE.width;x+=.2)
    for(let y=CUSTOMER_SPACE.y;y<=CUSTOMER_SPACE.y+CUSTOMER_SPACE.depth;y+=.2)
      assert.ok(isWalkable({x,y}),`blocked customer space at ${x},${y}`);
});
test('solid furniture footprints stay within the room and do not overlap',()=>{
  const solids=props.filter(p=>p.solid);
  for(const p of solids){const a=footprint(p);assert.ok(a.minX>=ROOM.left&&a.maxX<=ROOM.right&&a.minY>=ROOM.top&&a.maxY<=ROOM.bottom,`bounds: ${p.id}`)}
  for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++){
    const a=footprint(solids[i]),b=footprint(solids[j]);
    assert.equal(a.minX<b.maxX-.001&&a.maxX>b.minX+.001&&a.minY<b.maxY-.001&&a.maxY>b.minY+.001,false,`${solids[i].id} overlaps ${solids[j].id}`);
  }
});
test('entrance reaches every seat approach and kitchen workstation with clearance',()=>{
  // A conservative grid flood checks the prepared geometry; no runtime AI is introduced.
  const step=.15,cols=Math.ceil(ROOM_WIDTH/step),rows=Math.ceil(ROOM_DEPTH/step),open=new Uint8Array(cols*rows);
  const point=(x,y)=>({x:ROOM.left+(x+.5)*step,y:ROOM.top+(y+.5)*step});
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(isWalkable(point(x,y)))open[y*cols+x]=1;
  const sx=Math.floor((anchors.entrance.x-ROOM.left)/step),sy=Math.floor((anchors.entrance.y-ROOM.top)/step),start=sy*cols+sx;
  assert.ok(open[start]);const seen=new Set([start]),queue=[start];
  for(let i=0;i<queue.length;i++){const v=queue[i],x=v%cols,y=Math.floor(v/cols);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,n=ny*cols+nx;if(nx>=0&&nx<cols&&ny>=0&&ny<rows&&open[n]&&!seen.has(n)){seen.add(n);queue.push(n)}}}
  for(const [id,p]of [...Object.entries(anchors),...seats.map(s=>[s.id,s.approach]),...FINISHING_STATIONS.map(s=>["bowl "+s.id,s.approach]),...BUFFER_SLOTS.map(s=>["bin "+s.id,s.approach])]){
    assert.ok(isWalkable(p),`blocked approach ${id}: ${JSON.stringify(p)}`);
    const x=Math.floor((p.x-ROOM.left)/step),y=Math.floor((p.y-ROOM.top)/step);
    assert.ok([-1,0,1].some(dy=>[-1,0,1].some(dx=>seen.has((y+dy)*cols+x+dx))),`unreachable ${id}`);
  }
});
test('plan/world projection and relocated cooking coordinates round-trip',()=>{
  for(const p of [{x:0,y:0},{x:ROOM.right,y:ROOM.bottom},{x:13,y:.9},{x:6,y:1.7}]){
    const q=worldToPlan(planToWorld(p));assert.ok(Math.abs(q.x-p.x)<1e-9&&Math.abs(q.y-p.y)<1e-9);
  }
  const p=worldToCooking(COOKING_POSITION);assert.equal(p.x,632);assert.ok(Math.abs(p.y-339)<1e-9);
  assert.deepEqual(cookingToWorld(p),COOKING_POSITION);
});
