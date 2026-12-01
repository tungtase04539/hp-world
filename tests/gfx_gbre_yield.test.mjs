import test from 'node:test';
import assert from 'node:assert/strict';
import {createStreetYield} from '../js/gfx/street/yield.js';

function environment(t,{channel=true,step=.05,held=false,pending=false}={}){
 const names=['setTimeout','MessageChannel','navigator','addEventListener','removeEventListener','dispatchEvent'];
 const saved=new Map(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
 const now=Object.getOwnPropertyDescriptor(performance,'now'),target=new EventTarget();
 let clock=0,inTask=0,longest=0,macros=0,created=0,closed=0,removed=0,queries=0,owned;
 const turn=fn=>{macros++;longest=Math.max(longest,inTask);inTask=0;fn();};
 const set=(name,value)=>Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
 set('setTimeout',(fn,ms,...args)=>ms===0?setImmediate(()=>turn(()=>fn(...args))):saved.get('setTimeout').value(fn,ms,...args));
 set('MessageChannel',channel?class {
  constructor(){created++;this.port1={onmessage:null,close(){closed++;}};this.port2={postMessage:()=>setImmediate(()=>turn(()=>this.port1.onmessage?.({data:0}))),close(){closed++;}};}
 }:undefined);
 set('navigator',{scheduling:{isInputPending(){queries++;return pending;}}});
 set('addEventListener',(type,fn,options)=>{assert.deepEqual(options,{passive:true,capture:true});target.addEventListener(type,fn,options);});
 set('removeEventListener',(type,fn,options)=>{removed++;target.removeEventListener(type,fn,options);});
 set('dispatchEvent',target.dispatchEvent.bind(target));
 Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
 t.after(()=>{owned?.dispose();for(const [name,descriptor]of saved)if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];
  if(now)Object.defineProperty(performance,'now',now);else delete performance.now;});
 return {own(scheduler){owned=scheduler;return scheduler;},slice(){inTask++;if(!held)clock+=step;},advance(ms){clock+=ms;},stats:()=>({clock,longest:Math.max(longest,inTask),macros,created,closed,removed,queries})};
}

for(const channel of [true,false]){
 const suffix=channel?' via MessageChannel':' via timer fallback';
 test('T5: idle advancing tasks exceed 380 slices'+suffix,{timeout:10000},async t=>{
  const env=environment(t,{channel}),scheduler=env.own(createStreetYield());
  for(let i=0;i<1600;i++){await scheduler.yieldTask();env.slice();}
  const observed=env.stats();assert.ok(observed.longest>=380,'idle time budget must exceed the old 8ms / 256-slice limits');
  assert.ok(observed.longest<=401);assert.ok(observed.macros>=3);
  const stats=scheduler.stats();assert.equal(stats.yieldTasks,observed.macros);assert.equal(stats.idleTasks,stats.yieldTasks);
  assert.equal(stats.activeTasks,0);assert.equal(stats.inputPendingYields,0);assert.ok(stats.maxTaskMs>=20&&stats.maxTaskMs<20.051);
  scheduler.dispose();assert.equal(env.stats().removed,5);assert.equal(env.stats().closed,2*observed.created);
  await assert.rejects(scheduler.yieldTask(),/disposed/i);t.diagnostic(JSON.stringify({channel,...observed,...stats}));
 });
 test('T5: pointer input enforces the 8ms active budget'+suffix,{timeout:10000},async t=>{
  const env=environment(t,{channel}),scheduler=env.own(createStreetYield());
  globalThis.dispatchEvent(new Event('pointerdown'));
  for(let i=0;i<640;i++){await scheduler.yieldTask();env.slice();}
  assert.ok(env.stats().longest>=159&&env.stats().longest<=161);
  assert.equal(typeof scheduler.stats,'function','input-aware scheduler publishes task statistics');
  const stats=scheduler.stats();
  assert.ok(stats.maxTaskMs>=8&&stats.maxTaskMs<8.051);assert.equal(stats.activeTasks,stats.yieldTasks);assert.equal(stats.idleTasks,0);
 });
 test('T5: pending input interrupts within 32 slices'+suffix,{timeout:10000},async t=>{
  const env=environment(t,{channel,pending:true}),scheduler=env.own(createStreetYield());
  let count=0;while(!(await scheduler.yieldTask())){env.slice();count++;assert.ok(count<=32,'pending input must end this task within 32 slices');}
  assert.equal(count,32);assert.equal(env.stats().queries,1);assert.equal(scheduler.stats().inputPendingYields,1);
 });
 test('T5 guard: held clock keeps the 64-slice cap'+suffix,{timeout:10000},async t=>{
  const env=environment(t,{channel,held:true}),scheduler=env.own(createStreetYield());
  for(let i=0;i<257;i++){await scheduler.yieldTask();env.slice();}
  assert.equal(env.stats().longest,64);assert.equal(env.stats().macros,4);
 });
 test('T5 guard: dispose releases pending macrotasks and closes resources'+suffix,{timeout:10000},async t=>{
  const env=environment(t,{channel,held:true}),scheduler=env.own(createStreetYield());
  for(let i=0;i<64;i++)await scheduler.yieldTask();
  const work=scheduler.yieldTask();scheduler.dispose();scheduler.dispose();await work;
  if(typeof scheduler.stats==='function')assert.equal(env.stats().removed,5);
  assert.equal(env.stats().closed,2*env.stats().created);
  await assert.rejects(scheduler.yieldTask(),/disposed/i);
 });
}
