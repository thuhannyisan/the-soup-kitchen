import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {KitchenInteraction} from '../dist/src/KitchenInteraction.js';
import {EquipmentControls} from '../dist/src/EquipmentControls.js';
import {MAIN_POTS,FINISHING_STATIONS} from '../dist/src/RestaurantLayout.js';

function setup(){
  class Button {
    listeners={};style={setProperty(){}};dataset={};classList={add(){},remove(){},toggle(){}};capture=new Set();
    setAttribute(){}append(){}addEventListener(k,fn){this.listeners[k]=fn;}
    setPointerCapture(id){this.capture.add(id);}hasPointerCapture(id){return this.capture.has(id);}releasePointerCapture(id){this.capture.delete(id);}
    getBoundingClientRect(){return {left:0,top:0,width:44,height:44};}
  }
  const nodes=new Map();globalThis.document={createElement:()=>new Button(),getElementById:id=>{if(!nodes.has(id))nodes.set(id,new Button());return nodes.get(id);}};
  const w=new KitchenWorkspace(),interaction=new KitchenInteraction(w);
  const scene={workspace:w,ready:true,zoom:1,width:1200,height:800,externalDrag:false,gesture:{active:null},pinch:null,
    camera:{stop(){},worldToScreen:p=>p,focus(){}},canvas:{getBoundingClientRect:()=>({left:0,top:0})},
    worldPoint:(x,y)=>({x,y}),addIngredient:(_,id)=>w.addToPot(id),stir(){},pour(){},reset(){}};
  const controls=new EquipmentControls(scene,interaction,()=>{});
  const button=(kind,id)=>controls.entries.find(e=>e.kind===kind&&e.id===id).button;
  const fire=(b,event,x=22,y=22,pointerId=1)=>b.listeners[event]({clientX:x,clientY:y,pointerId,button:0,preventDefault(){}});
  return {w,scene,controls,interaction,button,fire};
}

test('physical bin and ladle drags commit once; the synthetic click cannot trigger another action',()=>{
  const {w,button,fire}=setup(),bin=button('buffer','1'),pot=MAIN_POTS[1].position;
  fire(bin,'pointerdown');fire(bin,'pointermove',pot.x,pot.y);fire(bin,'pointerup',pot.x,pot.y);fire(bin,'click');
  assert.deepEqual(w.pots[1].state.items,['onion']);assert.deepEqual(w.pots[0].state.items,[]);
  const ladle=button('ladle','b'),bowl=FINISHING_STATIONS[3].position;
  fire(ladle,'pointerdown');fire(ladle,'pointermove',bowl.x,bowl.y);fire(ladle,'pointerup',bowl.x,bowl.y);fire(ladle,'click');
  assert.deepEqual(w.stations[3].portion.items,['onion']);assert.equal(w.stations[3].portion.source,'Pot B');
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
  const {w,button,fire}=setup(),knob=button('knob','b');
  fire(knob,'pointerdown');fire(knob,'pointermove',40,40);fire(knob,'pointerup',40,40);fire(knob,'click');
  assert.equal(w.pots[1].state.heat,3);assert.equal(w.pots[0].state.heat,1);
  fire(knob,'pointerdown');fire(knob,'pointermove',4,40);fire(knob,'pointerup',4,40);fire(knob,'click');
  assert.equal(w.pots[1].state.heat,0);
});
