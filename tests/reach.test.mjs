import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canUseEquipment,equipmentApproaches,INTERACTION_REACH} from '../dist/src/EquipmentReach.js';
import {MAIN_POTS,BUFFER_SLOTS,FINISHING_STATIONS,STORAGE_UNITS,WALL_TOOLS,isWalkable} from '../dist/src/RestaurantLayout.js';
import {Navigation} from '../dist/src/Navigation.js';

test('every equipment type has reachable working positions and rejects remote interaction',()=>{
  const navigation=new Navigation({x:4.2,y:5.8});
  for(const [kind,id] of [
    ...MAIN_POTS.flatMap(p=>['pot','knob','spoon','ladle'].map(kind=>[kind,p.id])),
    ...BUFFER_SLOTS.map(p=>['buffer',p.id]),...FINISHING_STATIONS.map(p=>['station',p.id]),
    ...STORAGE_UNITS.map(p=>['storage',p.id]),...WALL_TOOLS.map(p=>['tool',p.id]),['sink','sink'],['pass','pass']
  ]){
    const approaches=equipmentApproaches(kind,id);assert.ok(approaches.length,`${kind}:${id}`);
    for(const point of approaches){assert.ok(isWalkable(point));assert.ok(navigation.path({x:4.2,y:5.8},point));assert.ok(canUseEquipment(point,kind,id));}
    assert.equal(canUseEquipment({x:18,y:10},kind,id),false);
  }
  assert.equal(canUseEquipment({x:6,y:3},'pot','unknown'),false);
});

test('reach uses floor distance and clear access from the kitchen working side',()=>{
  const point=equipmentApproaches('pot','a')[0];
  assert.ok(canUseEquipment({x:point.x+INTERACTION_REACH,y:point.y},'pot','a'));
  assert.equal(canUseEquipment({x:point.x+INTERACTION_REACH+.01,y:point.y},'pot','a'),false);
  assert.equal(canUseEquipment({x:5.35,y:1.25},'pot','a'),false,'standing in furniture cannot grant access');
  for(const side of equipmentApproaches('pass','pass'))assert.ok(canUseEquipment(side,'pass','pass'));
  assert.equal(equipmentApproaches('pass','pass').length,1);
  for(const bowl of FINISHING_STATIONS){
    assert.deepEqual(equipmentApproaches('station',bowl.id),[bowl.approach]);
    assert.equal(canUseEquipment({x:bowl.x,y:9.55},'station',bowl.id),false,'a customer seat cannot manipulate kitchen bowls');
  }
});
