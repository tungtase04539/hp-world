import './net/register.mjs';
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {setTimeout as sleep,setImmediate as immediate} from 'node:timers/promises';
import * as THREE from 'three';
import {input,controlFactory} from './fixtures/gfx_xb5b8/integration.mjs';
import {frontageInput} from './fixtures/gfx_xb5b2/frontages.mjs';
import {prepareParkedInput} from '../js/gfx/street/parked.js';
import {placeStreet} from '../js/gfx/street/place.js';

// Replace only the async call boundary. The a/d witnesses run the real planner;
// short scripted planners make scheduler/lifecycle interleavings deterministic.
const drivers=new Map(),driverKey=Symbol.for('hp.test.xb5brdy.drivers');
globalThis[driverKey]=drivers;
const imported="import {placeStreet,placeStreetAsync,STREET_PASS_IDS} from './place.js';";
const hook=registerHooks({load(url,ctx,next){
 const parsed=new URL(url),id=parsed.searchParams.get('xb5brdy');
 if(!id||!url.includes('/gfx/street/index.js?'))return next(url,ctx);
 const source=fs.readFileSync(parsed,'utf8');assert.equal(source.split(imported).length,2);
 return {format:'module',shortCircuit:true,source:source.replace(imported,
  "import {placeStreet,placeStreetAsync as realAsync,STREET_PASS_IDS} from './place.js';\n"+
  `const placeStreetAsync=(input,options)=>globalThis[Symbol.for('hp.test.xb5brdy.drivers')].get(${JSON.stringify(id)})(input,options,realAsync);`)};
}});
after(()=>{hook.deregister();delete globalThis[driverKey];});
let serial=0,fixture,reference;
function deferredInput(){
 if(!fixture){
  const I=input(),padding=frontageInput({count:260}).input;
  fixture=prepareParkedInput({...I,sides:[...I.sides,...padding.sides],frontages:[...I.frontages,...padding.frontages],
   bays:[...I.bays,...padding.bays],hour:7,date:{year:2026,month:11,day:12},weather:{state:'clear',wet:0}}, {densityAt:()=>.5});
 }
 assert.ok(fixture.bays.length>256);return fixture;
}
function referencePlan(){return reference??=placeStreet(deferredInput(),{profile:'T3'});}
const camera=()=>new THREE.PerspectiveCamera();
function gate(){let resolve;const promise=new Promise(yes=>{resolve=yes;});return {promise,resolve};}
async function until(predicate,ms=15000){
 const deadline=new Date().getTime()+ms;
 while(!predicate()&&new Date().getTime()<deadline)await sleep(5);
 assert.ok(predicate(),'condition must complete within the bounded observation');
}
async function runtime(t,{driver=(I,O,real)=>real(I,O),source=deferredInput(),facts=null,renderer=null,factory=null}={}){
 const id=String(++serial);drivers.set(id,driver);
 const {buildStreetDressing}=await import('../js/gfx/street/index.js?xb5brdy='+id);
 const api=buildStreetDressing(source,{scene:new THREE.Scene(),streetProfile:'T3',...(renderer?{renderer}:{}),
  ...(facts?{streetFacts:()=>facts}:{}),...(factory?{streetVisualsFactory:factory}:{})});
 t.after(()=>api.dispose());return api;
}
function assertPasses(api){
 assert.equal(api.frameStats().needsInitialPlan,false);
 for(let id=3;id<=8;id++)assert.ok(api.frameStats().passCounts[id]>0,'real pass '+id+' completed');
}
function scripted({slices=193,before=null,afterSlice=()=>{},plan=referencePlan()}={}){
 return async(I,O)=>{
  if(before)await before(I);
  for(let i=0;i<slices;i++){await O.yieldTask();afterSlice(i);O.onSlice?.({ms:.25,done:i===slices-1});}
  return plan;
 };
}
function countedTasks(t,{channel=true,advance=true}={}){
 const savedTimer=globalThis.setTimeout,savedChannel=globalThis.MessageChannel,descriptor=Object.getOwnPropertyDescriptor(performance,'now');
 let clock=0,macros=0,inTask=0,longest=0,closed=0,created=0;
 const turn=fn=>{macros++;longest=Math.max(longest,inTask);inTask=0;fn();};
 globalThis.setTimeout=(fn,ms,...args)=>ms===0?setImmediate(()=>turn(()=>fn(...args))):savedTimer(fn,ms,...args);
 globalThis.MessageChannel=channel?class {
  constructor(){created++;this.port1={onmessage:null,close(){closed++;}};this.port2={postMessage:()=>setImmediate(()=>turn(()=>this.port1.onmessage?.({data:0}))),close(){closed++;}};}
 }:undefined;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
 t.after(()=>{globalThis.setTimeout=savedTimer;globalThis.MessageChannel=savedChannel;
  if(descriptor)Object.defineProperty(performance,'now',descriptor);else delete performance.now;});
 return {slice(){inTask++;if(advance)clock+=.25;},advance(ms){clock+=ms;},stats:()=>({macros,longest:Math.max(longest,inTask),closed,created,clock})};
}

test('a: 5ms fact flips finish the initial real plan and coalesce exactly one latest refresh',{timeout:30000},async t=>{
 const hold=gate(),started=[],completed=[],facts={hour:7,date:deferredInput().date,weather:{state:'clear',wet:0},events:[]};
 const api=await runtime(t,{facts,driver:async(I,O,real)=>{
  started.push(I.preparedStreetInput);await hold.promise;
  const plan=await real(I,O);completed.push(plan);return plan;
 }}),cam=camera();
 let flip=0,timer;
 try{
  api.update(cam);api.update(cam);assert.equal(started.length,1,'flips begin after planning starts');
  timer=setInterval(()=>{facts.events=['change-'+(++flip)];api.update(cam);},5);
  await sleep(90);clearInterval(timer);facts.events=['latest'];api.update(cam);
  const during=api.frameStats();t.diagnostic(JSON.stringify({flip,needsInitialPlan:during.needsInitialPlan,replans:during.replans}));
  assert.ok(flip>=5);assert.equal(during.needsInitialPlan,true);
  assert.equal(during.replans,1,'fact churn must not restart the in-flight initial plan');
  hold.resolve();await until(()=>!api.frameStats().planning&&!api.frameStats().needsInitialPlan);
  assertPasses(api);assert.equal(completed.length,2);assert.equal(started.length,2);
  assert.deepEqual(started[0].events,[]);assert.deepEqual(started[1].events,['latest']);
  assert.equal(api.frameStats().cancelledPlans,0);assert.equal(api.frameStats().coalescedRefreshes,1);
 }finally{clearInterval(timer);hold.resolve();api.dispose();}
});

test('b: counting fake timer batches cheap slices within the 8ms task budget',{timeout:10000},async t=>{
 referencePlan();const tasks=countedTasks(t),slices=1024;
 const api=await runtime(t,{driver:scripted({slices,afterSlice:()=>tasks.slice()})}),cam=camera();
 api.update(cam);api.update(cam);await until(()=>!api.frameStats().needsInitialPlan);
 const observed=tasks.stats(),bound=slices*.25/8+2*8;t.diagnostic(JSON.stringify({...observed,slices,busyMs:slices*.25,bound}));
 assert.ok(observed.macros<=bound,'macrotask yields must scale with task time rather than one timer per slice');
 assert.ok(observed.longest<=80,'the 20ms idle limit bounds advancing slices');
 assert.equal(api.frameStats().lastPlanSlices,slices);assert.equal(api.frameStats().lastPlanYields,observed.macros);
 api.dispose();assert.equal(tasks.stats().closed,2*tasks.stats().created);
});

for(const channel of [true,false])test('b: advancing cheap clock permits 256 slices but a newly held task keeps 64'+(channel?' via channel':' with timer fallback'),{timeout:10000},async t=>{
 const {createStreetYield}=await import('../js/gfx/street/yield.js');
 const tasks=countedTasks(t,{channel,advance:false}),scheduler=createStreetYield();t.after(()=>scheduler.dispose());
 let yields=0;
 for(let i=0;i<1024;i++){if(await scheduler.yieldTask())yields++;tasks.advance(.001);tasks.slice();}
 assert.equal(yields,0,'observed clock progress stays within the 20ms idle budget');
 assert.equal(tasks.stats().longest,1024);
 // Force a 20ms boundary, then hold the clock throughout the next task.
 tasks.advance(20);assert.equal(await scheduler.yieldTask(),true);
 for(let i=1;i<64;i++)assert.equal(await scheduler.yieldTask(),false);
 assert.equal(await scheduler.yieldTask(),true,'a held task must still stop at 64');
 scheduler.dispose();assert.equal(tasks.stats().closed,2*tasks.stats().created);
 t.diagnostic(JSON.stringify({channel,advancingSlices:1024,advancingYields:yields,maxSlices:1024,heldMaxSlices:64}));
});

test('b: native MessageChannel yield cost is observed without a timing gate',{timeout:10000},async t=>{
 const channel=new MessageChannel();t.after(()=>{channel.port1.close();channel.port2.close();});
 const count=512,start=process.hrtime.bigint();
 for(let i=0;i<count;i++)await new Promise(resolve=>{channel.port1.onmessage=resolve;channel.port2.postMessage(0);});
 const ms=Number(process.hrtime.bigint()-start)/1e6;
 t.diagnostic(JSON.stringify({scope:'Node MessageChannel only; not browser TTR',yields:count,elapsedMs:ms,msPerYield:ms/count}));
});

test('d: weather arriving on update two settles boot once and names the changed component',{timeout:30000},async t=>{
 const hold=gate(),facts={hour:7,date:deferredInput().date,weather:null},started=[];
 const api=await runtime(t,{source:{...deferredInput(),weather:null},facts,driver:async(I,O,real)=>{
  started.push(I.preparedStreetInput);await hold.promise;return real(I,O);
 }}),cam=camera();
 try{
  api.update(cam);facts.weather={state:'clear',wet:0};api.update(cam);api.update(cam);
  t.diagnostic(JSON.stringify({replans:api.frameStats().replans,needsInitialPlan:api.frameStats().needsInitialPlan}));
  assert.equal(api.frameStats().replans,1,'boot must wait for stable complete facts');
  hold.resolve();await until(()=>!api.frameStats().planning&&!api.frameStats().needsInitialPlan);
  assertPasses(api);assert.equal(started.length,1);assert.equal(api.frameStats().cancelledPlans,0);
  assert.deepEqual(api.frameStats().bootFactChanges,['weather']);
 }finally{hold.resolve();api.dispose();}
});

for(const channel of [true,false])test('e: held performance clock yields at least every 64 slices'+(channel?' via channel':' with timer fallback'),{timeout:10000},async t=>{
 referencePlan();const tasks=countedTasks(t,{channel,advance:false}),slices=193;
 const api=await runtime(t,{driver:scripted({slices,afterSlice:()=>tasks.slice()})}),cam=camera();
 api.update(cam);api.update(cam);await until(()=>!api.frameStats().needsInitialPlan);
 const observed=tasks.stats();t.diagnostic(JSON.stringify({...observed,slices}));
 assert.ok(observed.macros>=Math.floor(slices/64));assert.ok(observed.longest<=64,'no unbounded microtask chain under a held clock');
 assertPasses(api);api.dispose();assert.equal(tasks.stats().closed,2*tasks.stats().created);
 if(!channel)assert.equal(tasks.stats().created,0);
});

test('boot fallback starts after 3 real seconds with one update and held QA clocks',{timeout:10000},async t=>{
 const perf=Object.getOwnPropertyDescriptor(performance,'now'),dateNow=Date.now;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>17});Date.now=()=>17;
 t.after(()=>{Date.now=dateNow;if(perf)Object.defineProperty(performance,'now',perf);else delete performance.now;});
 let starts=0;const began=new Date().getTime(),api=await runtime(t,{source:{...deferredInput(),date:null,weather:null},driver:async(I,O)=>{
  starts++;assert.ok(new Date().getTime()-began>=2900,'fallback is real time');return scripted()(I,O);
 }});
 api.update(camera());await sleep(40);assert.equal(starts,0,'incomplete boot facts must not plan at once');
 await until(()=>!api.frameStats().needsInitialPlan,5000);
 assert.equal(starts,1);assert.ok(api.frameStats().lastPlanMs>=0);assert.notEqual(api.frameStats().planStartedAtMs,17);
});

test('complete boot facts need consecutive keys; returning to the active key removes an obsolete refresh',{timeout:10000},async t=>{
 const hold=gate(),facts={hour:7,date:deferredInput().date,weather:deferredInput().weather};let starts=0;
 const api=await runtime(t,{facts,driver:async(I,O)=>{starts++;await hold.promise;return scripted()(I,O);}}),cam=camera();
 try{
  api.update(cam);assert.equal(starts,0);facts.hour=8;api.update(cam);assert.equal(starts,0);
  api.update(cam);assert.equal(starts,1);facts.hour=9;api.update(cam);facts.hour=8;api.update(cam);
  hold.resolve();await until(()=>!api.frameStats().needsInitialPlan);
  assert.equal(starts,1);assert.equal(api.frameStats().coalescedRefreshes,0);assert.deepEqual(api.frameStats().bootFactChanges,['hour']);
 }finally{hold.resolve();}
});

test('whenSettled waits across coalesced planning, retains visible owners, and uses real elapsed metrics',{timeout:10000},async t=>{
 const facts={hour:7,date:deferredInput().date,weather:deferredInput().weather},holds=[],started=[];
 const factory=plan=>({plan,meshes:[],ready:Promise.resolve(),update(){},frameStats:()=>({ready:true}),dispose(){}});
 const api=await runtime(t,{facts,renderer:{domElement:new EventTarget()},factory,driver:async(I,O)=>{
  started.push(I.preparedStreetInput);if(started.length>1){const hold=gate();holds.push(hold);await hold.promise;}
  return scripted()(I,O);
 }}),cam=camera();
 try{
  assert.equal(typeof api.whenSettled,'function');api.update(cam);api.update(cam);
  const first=await api.whenSettled({timeoutMs:2000});assert.deepEqual({ready:first.ready,planning:first.planning},{ready:true,planning:false});
  const owner=api.visualOwner,at=api.frameStats().firstReadyAtMs;
  facts.hour=8;api.update(cam);assert.equal(api.visualOwner,owner);assert.equal(api.frameStats().ready,true);
  let settled=false;const wait=api.whenSettled({timeoutMs:2000}).then(value=>{settled=true;return value;});
  facts.hour=9;api.update(cam);facts.hour=10;api.update(cam);holds[0].resolve();
  await until(()=>started.length===3);await immediate();assert.equal(settled,false,'the pending facts refresh is part of settlement');
  holds[1].resolve();const final=await wait;assert.equal(final.ready,true);assert.ok(final.ms>=0);
  assert.equal(api.frameStats().coalescedRefreshes,1);assert.equal(api.frameStats().cancelledPlans,0);
  assert.equal(api.frameStats().firstReadyAtMs,at);assert.ok(api.frameStats().planStartedAtMs>=at);
  assert.ok(api.frameStats().lastPlanMs>=0);assert.equal(api.frameStats().lastPlanSlices,193);
 }finally{for(const hold of holds)hold.resolve();}
});

test('whenSettled also waits for a pending visual owner',{timeout:10000},async t=>{
 const control=controlFactory(),api=await runtime(t,{renderer:{domElement:new EventTarget()},factory:control.factory,driver:scripted()});
 assert.equal(typeof api.whenSettled,'function');api.update(camera());api.update(camera());
 let settled=false;const wait=api.whenSettled({timeoutMs:2000}).then(x=>{settled=true;return x;});
 await until(()=>control.instances.length===2);await immediate();assert.equal(settled,false);
 for(const owner of control.instances)owner.resolve();assert.equal((await wait).ready,true);
 assert.ok(api.frameStats().firstReadyAtMs>=api.frameStats().planStartedAtMs);
});

test('whenSettled rejects timeout/failure, bounds waiters, and releases disposed waiters',{timeout:10000},async t=>{
 const hold=gate();let fail=false;
 const api=await runtime(t,{driver:async(I,O)=>{await hold.promise;if(fail)throw Error('injected planner failure');return scripted()(I,O);}});
 try{
  assert.equal(typeof api.whenSettled,'function');
  await assert.rejects(api.whenSettled({timeoutMs:15}),/timeout/i);
  await assert.rejects(api.whenSettled({timeoutMs:Infinity}),/timeout/i);
  const waits=Array.from({length:32},()=>api.whenSettled({timeoutMs:1000}));
  for(const wait of waits)wait.catch(()=>{});
  await assert.rejects(api.whenSettled({timeoutMs:1000}),/waiter.*limit/i);
  api.dispose();for(const wait of waits)await assert.rejects(wait,/disposed/i);
  await assert.rejects(api.whenSettled({timeoutMs:1000}),/disposed/i);
 }finally{hold.resolve();}
 const broken=await runtime(t,{driver:async()=>{throw Error('injected planner failure');}});
 broken.update(camera());broken.update(camera());
 await assert.rejects(broken.whenSettled({timeoutMs:1000}),/injected planner failure/);
 await assert.rejects(broken.whenSettled({timeoutMs:1000}),/injected planner failure/);
});

test('context loss cancels planning once, rejects waiters and restores immediately',{timeout:10000},async t=>{
 const holds=[],api=await runtime(t,{driver:async(I,O)=>{const hold=gate();holds.push(hold);await hold.promise;return scripted()(I,O);}}),cam=camera();
 try{
  assert.equal(typeof api.whenSettled,'function');api.update(cam);api.update(cam);
  const wait=api.whenSettled({timeoutMs:1000});api.contextLost();api.contextLost();
  await assert.rejects(wait,/context lost/i);assert.equal(api.frameStats().cancelledPlans,1);assert.equal(api.frameStats().planning,false);
  api.update(cam);assert.equal(holds.length,1,'lost contexts must not plan');
  api.restore().catch(()=>{});assert.equal(holds.length,2,'restore retries synchronously without another boot settle');
  holds[0].resolve();holds[1].resolve();await until(()=>!api.frameStats().needsInitialPlan);
  assertPasses(api);assert.equal(api.frameStats().cancelledPlans,1);
 }finally{for(const hold of holds)hold.resolve();}
});

test('dispose cancels an active plan once and clears an unstarted boot timer',{timeout:10000},async t=>{
 const hold=gate(),api=await runtime(t,{driver:async(I,O)=>{await hold.promise;return scripted()(I,O);}}),cam=camera();
 api.update(cam);api.update(cam);api.dispose();api.dispose();hold.resolve();await immediate();
 assert.equal(api.frameStats().cancelledPlans,1);assert.equal(api.frameStats().planning,false);assert.equal(api.frameStats().needsInitialPlan,true);
 let calls=0;const waiting=await runtime(t,{source:{...deferredInput(),weather:null,date:null},driver:async()=>{calls++;return referencePlan();}});
 waiting.update(cam);waiting.dispose();await sleep(3100);assert.equal(calls,0);
});

test('whenSettled is QA gated like publication',{timeout:10000},async t=>{
 const loc=globalThis.location,hp=window.__hp;t.after(()=>{globalThis.location=loc;window.__hp=hp;});
 globalThis.location={hostname:'public.example',search:'?qa=1'};window.__hp={};
 const api=await runtime(t,{driver:scripted()});assert.equal(typeof api.whenSettled,'function');api.update(camera());
 assert.equal(window.__hp.gfx?.street,undefined);await assert.rejects(api.whenSettled({timeoutMs:1000}),/QA/i);
});
