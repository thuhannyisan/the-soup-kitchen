import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ServiceClock,arrivalDelay,isRushMinute} from '../dist/src/ServiceClock.js';
import {Customers} from '../dist/src/Customers.js';
import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';
import {Navigation} from '../dist/src/Navigation.js';
import {anchors} from '../dist/src/RestaurantLayout.js';
import {readFile} from 'node:fs/promises';
const nav=new Navigation(anchors.entrance);
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}

test('service day runs from 06:00 to midnight at five real seconds per game minute',()=>{
  const c=new ServiceClock();assert.equal(c.label,'06:00');assert.equal(c.phase,'Prep');assert.equal(c.open,false);
  c.update(NaN);c.update(-10);assert.equal(c.label,'06:00');
  c.update(5);assert.equal(c.label,'06:01');c.update(295);assert.equal(c.label,'07:00');assert.equal(c.open,true);
  c.update(3*300);assert.equal(c.label,'10:00');assert.equal(c.phase,'Lunch rush');
  c.update(2*300);assert.equal(c.label,'12:00');assert.equal(c.phase,'Open');
  c.update(6*300);assert.equal(c.label,'18:00');assert.equal(c.phase,'Dinner rush');
  c.update(3*300);assert.equal(c.label,'21:00');assert.equal(c.phase,'Open');
  c.update(3*300);assert.equal(c.label,'24:00');assert.equal(c.phase,'Closed');assert.equal(c.open,false);
  c.update(1000);assert.equal(c.label,'24:00');
  assert.equal(c.openShop(),false,'opening cannot rewind a finished day');
  const prep=new ServiceClock();prep.update(137);assert.equal(prep.canOpenShop,true);
  assert.equal(prep.openShop(),true);assert.equal(prep.minutes,420);assert.equal(prep.label,'07:00');assert.equal(prep.canOpenShop,false);
  prep.update(60);assert.equal(prep.openShop(),false);assert.equal(prep.label,'07:12');
});

test('rush windows include their starts and exclude noon and 21:00',()=>{
  for(const [time,rush] of [[599.99,false],[600,true],[719.99,true],[720,false],[1079.99,false],[1080,true],[1259.99,true],[1260,false]])assert.equal(isRushMinute(time),rush);
});

test('arrival distributions enforce normal minimum, allow near-zero rush gaps and keep the usual ranges common',()=>{
  for(const [minute,low,high,min] of [[480,15,45,5],[660,5,30,0],[1140,5,30,0]]){
    const r=seeded(95),samples=Array.from({length:10000},()=>arrivalDelay(minute,r));
    assert.ok(samples.every(v=>v>=min&&v<=60));assert.ok(samples.filter(v=>v>=low&&v<=high).length>7600);
    const mean=samples.reduce((a,b)=>a+b)/samples.length;assert.ok(mean>=low&&mean<=high);
  }
  assert.equal(arrivalDelay(660,()=>0),0);assert.equal(arrivalDelay(480,()=>0),5);
});

test('a full-day scheduler changes at rush boundaries, counts parties once and respects opening and closing',()=>{
  const c=new Customers(new KitchenWorkspace(),seeded(61),nav),times=[];
  // Isolate scheduling from finite table capacity and seating animations.
  c.arrive=()=>{times.push(c.clock.minutes);c.lastArrival=c.clock.minutes;return true;};
  c.update(5400);
  assert.ok(times.length>30);assert.ok(Math.abs(times[0]-420)<.021);
  for(let i=1;i<times.length;i++){
    const gap=times[i]-times[i-1];assert.ok(gap<=60.021);
    if(!isRushMinute(times[i]))assert.ok(gap>=5-1e-7,`normal arrival gap ${gap}`);
  }
  assert.ok(times.every(m=>m>=420&&m<1440));
  assert.ok(times.some((m,i)=>i&&isRushMinute(m)&&m-times[i-1]<5));
  const count=times.length;c.update(600);assert.equal(times.length,count);
});

test('clock and phase are visible in both modular and offline builds',async()=>{
  for(const file of ['dist/index.html','Kitchen-001.html']){
    const html=await readFile(file,'utf8');assert.match(html,/<time id="service-clock">06:00<\/time>/);assert.match(html,/id="service-phase">Prep/);
    assert.match(html,/<button id="open-shop"[^>]*>Open shop<\/button>/);
  }
});

test('a rush boundary cannot postpone an hour-old arrival, and leaving rush restores the five-minute minimum',()=>{
  const c=new Customers(new KitchenWorkspace(),()=>.99,nav),times=[];
  c.arrive=()=>{times.push(c.clock.minutes);c.lastArrival=c.clock.minutes;return true;};
  c.clock.minutes=600-.02;c.lastArrival=540;c.nextArrival=600;c.update(.1);
  assert.equal(times.length,1);assert.ok(times[0]-540<=60.021);
  c.clock.minutes=720-.02;c.lastArrival=719;c.nextArrival=720;c.scheduledRush=true;c.update(.1);
  assert.equal(times.length,1);assert.ok(c.nextArrival>=724,'normal time cannot follow a rush arrival within five minutes');
});
