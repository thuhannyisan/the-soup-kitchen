import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';
import {EquipmentControls} from '../dist/src/EquipmentControls.js';
import {MAIN_POTS,FINISHING_STATIONS} from '../dist/src/RestaurantLayout.js';
import {canUseEquipment,equipmentApproaches} from '../dist/src/EquipmentReach.js';
import {Player} from '../dist/src/Player.js';
import {storedIngredients} from '../dist/src/ingredients.js';

function setup(){
  class Button {
    listeners={};style={setProperty(){}};dataset={};classList={add(){},remove(){},toggle(){}};capture=new Set();
    setAttribute(){}append(){}addEventListener(k,fn){this.listeners[k]=fn;}
    setPointerCapture(id){this.capture.add(id);}hasPointerCapture(id){return this.capture.has(id);}releasePointerCapture(id){this.capture.delete(id);}
    getBoundingClientRect(){return {left:0,top:0,width:44,height:44};}
  }
  const nodes=new Map();globalThis.document={createElement:()=>new Button(),getElementById:id=>{if(!nodes.has(id))nodes.set(id,new Button());return nodes.get(id);}};
  const w=new KitchenWorkspace(),interaction=new KitchenInteraction(w,(kind,id)=>scene.requireNearby(kind,id));
  const scene={workspace:w,ready:true,zoom:1,width:1200,height:800,externalDrag:false,gesture:{active:null},pinch:null,
    player:{position:{x:5.7,y:3.05}},approaches:[],
    canUseEquipment(kind,id){return canUseEquipment(this.player.position,kind,id);},
    requireNearby(kind,id){return this.canUseEquipment(kind,id);},
    approachEquipment(kind,id){this.approaches.push({kind,id});},
    camera:{stop(){},worldToScreen:p=>p,focus(){}},canvas:{getBoundingClientRect:()=>({left:0,top:0})},
    stirs:[],worldPoint:(x,y)=>({x,y}),addIngredient:(_,id)=>scene.requireNearby('pot',id)&&w.addToPot(id),stir(){this.stirs.push(w.selectedPot);},pour(){},reset(){}};
  const controls=new EquipmentControls(scene,interaction,()=>{});
  const button=(kind,id)=>controls.entries.find(e=>e.kind===kind&&e.id===id).button;
  const fire=(b,event,x=22,y=22,pointerId=1)=>b.listeners[event]({clientX:x,clientY:y,pointerId,button:0,preventDefault(){}});
  return {w,scene,controls,interaction,button,fire};
}

test('nearby bin drags commit once; an equipped ladle must scoop a pot before it can fill a nearby bowl',()=>{
  const {w,scene,controls,interaction,button,fire}=setup(),bin=button('buffer','2'),pot=MAIN_POTS[1].position;
  scene.player.position={x:6.925,y:3.05};
  fire(bin,'pointerdown');fire(bin,'pointermove',pot.x,pot.y);fire(bin,'pointerup',pot.x,pot.y);fire(bin,'click');
  assert.deepEqual(w.pots[1].state.items,['carrot']);assert.deepEqual(w.pots[0].state.items,[]);
  scene.player.position=equipmentApproaches('tool','ladle')[0];controls.activate('tool','ladle');
  assert.equal(interaction.hand.portion,null);
  scene.player.position=equipmentApproaches('pot','b')[0];controls.activate('pot','b');controls.activate('station','4');
  assert.equal(w.stations[3].portion,null);assert.equal(interaction.hand.kind,'ladle');
  scene.player.position=equipmentApproaches('station','4')[0];controls.activate('station','4');
  assert.deepEqual(w.stations[3].portion.items,['carrot']);assert.equal(w.stations[3].portion.source,'Pot B');
});

test('cancelled equipment drag releases ownership and secondary pointers cannot cook',()=>{
  const {w,scene,controls,button,fire}=setup(),bin=button('buffer','1'),other=button('buffer','2'),pot=MAIN_POTS[0].position;
  fire(bin,'pointerdown');fire(other,'pointerdown',22,22,2);fire(other,'pointermove',pot.x,pot.y,2);fire(other,'pointerup',pot.x,pot.y,2);
  assert.equal(w.activePot.state.items.length,0);
  fire(bin,'pointermove',pot.x,pot.y);controls.cancel();fire(bin,'pointerup',pot.x,pot.y);
  assert.equal(scene.externalDrag,false);assert.equal(bin.capture.size,0);assert.equal(w.activePot.state.items.length,0);
  fire(bin,'pointerdown');fire(bin,'pointermove',pot.x,pot.y);fire(bin,'pointerup',pot.x,pot.y);
  assert.deepEqual(w.activePot.state.items,['onion']);
});

test('circular knob movement follows its pointer and does not advance a second time on release',()=>{
  const {w,scene,button,fire}=setup(),knob=button('knob','b');scene.player.position=equipmentApproaches('knob','b')[0];
  fire(knob,'pointerdown');fire(knob,'pointermove',40,40);fire(knob,'pointerup',40,40);fire(knob,'click');
  assert.equal(w.pots[1].state.heat,3);assert.equal(w.pots[0].state.heat,1);
  fire(knob,'pointerdown');fire(knob,'pointermove',4,40);fire(knob,'pointerup',4,40);fire(knob,'click');
  assert.equal(w.pots[1].state.heat,0);
});

test('distant clicks, drags and keyboard controls cannot change equipment or open storage',()=>{
  const {w,scene,controls,interaction,button,fire}=setup();scene.player.position={x:18,y:10};
  w.selectIngredient('onion');w.addToPot('a');interaction.hand={kind:'bowl',station:'1'};
  const before=JSON.stringify(w),hand=JSON.stringify(interaction.hand);
  for(const entry of controls.entries){
    controls.activate(entry.kind,entry.id);
    fire(entry.button,'pointerdown');fire(entry.button,'pointermove',500,300);fire(entry.button,'pointerup',500,300);fire(entry.button,'click');
  }
  const knob=button('knob','a');knob.listeners.keydown({key:'End',preventDefault(){}});
  assert.equal(JSON.stringify(w),before);assert.equal(JSON.stringify(interaction.hand),hand);
  assert.ok(scene.approaches.length>=controls.entries.length);
});

test('range checks remain active for held items, inventory selection, serving, rinsing and drag destinations',()=>{
  const {w,scene,interaction,controls,button,fire}=setup();
  w.selectIngredient('onion');w.addToPot('a');w.ladle();w.openStorage='pantry';
  scene.player.position={x:18,y:10};
  const before=JSON.stringify(w);
  for(const res of [interaction.takeIngredient('carrot'),interaction.turnHeat('a',3),interaction.scoop('a'),interaction.touchBowl('1'),interaction.sink(),interaction.stock('1')])assert.equal(res.ok,false);
  interaction.hand={kind:'bowl',station:'1'};assert.equal(interaction.deliver().ok,false);assert.equal(JSON.stringify(w),before);
  scene.player.position=equipmentApproaches('station','1')[0];interaction.hand=null;
  const bowl=button('station','1'),pass=controls.entries.find(e=>e.kind==='pass').position;
  fire(bowl,'pointerdown');fire(bowl,'pointermove',pass.x,pass.y);fire(bowl,'pointerup',pass.x,pass.y);fire(bowl,'click');
  assert.equal(w.servedCount,0);assert.ok(w.stations[0].portion);assert.equal(interaction.hand,null);
  scene.player.position=equipmentApproaches('storage','pantry')[0];assert.ok(interaction.takeIngredient('carrot').ok);
});

test('two physical taps swap bins using the hand from before the first tap; cancellation discards the swap intent',()=>{
  const {w,controls,interaction,button,fire}=setup(),bin=button('buffer','2');
  const tap=()=>{fire(bin,'pointerdown');fire(bin,'pointerup');fire(bin,'click');};
  interaction.takeIngredient('onion');tap();assert.equal(w.selectedIngredient,'carrot');assert.equal(w.buffer[1].ingredient,'carrot');
  tap();assert.equal(w.buffer[0].ingredient,'carrot');assert.equal(w.buffer[1].ingredient,'onion');
  interaction.takeIngredient('tomato');tap();controls.cancel();tap();assert.equal(w.buffer[1].ingredient,'onion');
  assert.equal(w.buffer.filter(s=>s.ingredient==='onion').length,1);
});

test('Shift+Enter arranges a bin explicitly and all eight bin targets remain distinct at cooking zoom',()=>{
  const {w,controls,interaction,button}=setup();interaction.takeIngredient('onion');
  button('buffer','2').listeners.keydown({key:'Enter',shiftKey:true,preventDefault(){}});
  assert.equal(w.buffer[0].ingredient,'carrot');assert.equal(w.buffer[1].ingredient,'onion');
  assert.equal(controls.entries.filter(e=>e.kind==='buffer').length,8);
  controls.position();
  const bins=controls.entries.filter(e=>e.kind==='buffer');
  for(const a of bins)for(const b of bins){if(a===b)continue;
    const dx=Math.abs(a.position.x-b.position.x),dy=Math.abs(a.position.y-b.position.y);
    assert.ok(dx>parseFloat(b.button.style.width)/2||dy>parseFloat(b.button.style.height)/2,'each bin center is outside neighboring hit regions');
  }
});

test('all current cupboard spices travel through nearby storage, prep cups, both pots and finished bowls',()=>{
  for(const item of storedIngredients('cupboard')){
    const {w,scene,controls,interaction}=setup();scene.player=new Player();
    const walk=(kind,id)=>{
      assert.ok(scene.player.moveTo(equipmentApproaches(kind,id)[0]));
      for(let n=0;n<4000&&scene.player.moving;n++)scene.player.update(1/60);
      assert.equal(scene.player.moving,false);assert.ok(scene.canUseEquipment(kind,id));
    };
    walk('storage','pantry');controls.activate('storage','pantry');assert.ok(interaction.useStorageItem(item.id,'refill').ok);
    walk('storage','cupboard');controls.activate('storage','cupboard');assert.ok(interaction.useStorageItem(item.id,'take').ok);w.openStorage=null;
    walk('buffer','8');controls.activate('buffer','8');assert.equal(w.buffer[7].ingredient,item.id);
    for(const pot of ['a','b']){walk('pot',pot);controls.activate('pot',pot);assert.deepEqual(w.pots.find(p=>p.id===pot).state.items,[item.id]);}
    walk('tool','ladle');controls.activate('tool','ladle');walk('pot','a');controls.activate('pot','a');walk('station','1');controls.activate('station','1');assert.ok(w.stations[0].portion);
    walk('storage','cupboard');controls.activate('storage','cupboard');assert.ok(interaction.useStorageItem(item.id,'take').ok);w.openStorage=null;
    walk('station','1');controls.activate('station','1');assert.deepEqual(w.stations[0].portion.garnishes,[item.id]);
    interaction.putDown();controls.activate('station','1');walk('pass','pass');controls.activate('pass','pass');
    assert.equal(w.servedCount,1);assert.deepEqual(w.completed[0].portion.garnishes,[item.id]);
  }
});

test('one wall spatula and ladle equip first, then work on either nearby pot without duplicate tools',()=>{
  const {w,scene,controls,interaction,button,fire}=setup();
  w.selectIngredient('onion');w.addToPot('a');w.selectIngredient('herbs');w.addToPot('b');interaction.putDown();
  assert.deepEqual(controls.entries.filter(e=>e.kind==='tool').map(e=>e.id),['ladle','spatula']);
  assert.equal(controls.entries.some(e=>e.kind==='spoon'||e.kind==='ladle'),false);
  const clickTool=id=>{const b=button('tool',id);fire(b,'pointerdown');fire(b,'pointerup');fire(b,'click');};
  scene.player.position=equipmentApproaches('tool','spatula')[0];clickTool('spatula');
  assert.equal(interaction.hand.kind,'spatula');assert.deepEqual(scene.stirs,[]);assert.equal(w.stations[0].portion,null);
  assert.deepEqual(scene.getCarried(),{kind:'spatula'});
  controls.activate('pot','a');assert.deepEqual(scene.stirs,[],'far pot cannot be stirred');
  for(const pot of ['a','b']){scene.player.position=equipmentApproaches('pot',pot)[0];controls.activate('pot',pot);}
  assert.deepEqual(scene.stirs,['a','b']);assert.equal(interaction.hand.kind,'spatula');
  assert.equal(interaction.scoop('a').ok,false);
  scene.player.position=equipmentApproaches('tool','ladle')[0];clickTool('ladle');
  assert.deepEqual(interaction.hand,{kind:'ladle',portion:null});assert.equal(w.stations[0].portion,null);
  scene.player.position=equipmentApproaches('pot','a')[0];controls.activate('pot','a');
  assert.deepEqual(interaction.hand.portion.items,['onion']);
  scene.player.position=equipmentApproaches('station','1')[0];controls.activate('station','1');
  assert.deepEqual(w.stations[0].portion.items,['onion']);assert.deepEqual(interaction.hand,{kind:'ladle',portion:null});
  controls.activate('station','2');assert.equal(w.stations[1].portion,null,'empty ladle cannot pour');
  scene.player.position=equipmentApproaches('pot','b')[0];controls.activate('pot','b');
  assert.deepEqual(interaction.hand.portion.items,['herbs']);
  scene.player.position=equipmentApproaches('station','2')[0];controls.activate('station','2');
  assert.deepEqual(w.stations[1].portion.items,['herbs']);
  scene.player.position=equipmentApproaches('tool','ladle')[0];clickTool('ladle');assert.equal(scene.getCarried(),null);
});

test('dragging a wall tool does not perform actions, and held items replace the model hand consistently',()=>{
  const {scene,controls,interaction,button,fire}=setup();
  scene.player.position=equipmentApproaches('tool','spatula')[0];
  const spatula=button('tool','spatula');fire(spatula,'pointerdown');fire(spatula,'pointermove',500,300);fire(spatula,'pointerup',500,300);fire(spatula,'click');
  assert.equal(interaction.hand,null);assert.deepEqual(scene.stirs,[]);
  controls.activate('tool','spatula');assert.equal(scene.getCarried().kind,'spatula');
  interaction.takeIngredient('carrot');assert.deepEqual(scene.getCarried(),{kind:'ingredient',id:'carrot'});
  interaction.putDown();assert.equal(scene.getCarried(),null);
  scene.player.position={x:18,y:10};assert.equal(interaction.equip('ladle').ok,false);assert.equal(scene.getCarried(),null);
});
