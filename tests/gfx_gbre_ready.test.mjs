import './net/register.mjs';
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import * as THREE from 'three';
import {input} from './fixtures/gfx_xb5b8/integration.mjs';
import {frontageInput} from './fixtures/gfx_xb5b2/frontages.mjs';
import {prepareParkedInput} from '../js/gfx/street/parked.js';
import {placeStreet} from '../js/gfx/street/place.js';
import {streetVisualParts} from '../js/gfx/street/index.js';

// The same async boundary as gfx_xb5brdy_ready; all placement stays real.
const drivers=new Map(),driverKey=Symbol.for('hp.test.gbre.drivers');
globalThis[driverKey]=drivers;
const imported="import {placeStreet,placeStreetAsync,STREET_PASS_IDS} from './place.js';";
const hook=registerHooks({load(url,ctx,next){
 const parsed=new URL(url),id=parsed.searchParams.get('gbre');
 if(!id||!url.includes('/gfx/street/index.js?'))return next(url,ctx);
 const source=fs.readFileSync(parsed,'utf8');assert.equal(source.split(imported).length,2);
 return {format:'module',shortCircuit:true,source:source.replace(imported,
  "import {placeStreet,placeStreetAsync as realAsync,STREET_PASS_IDS} from './place.js';\n"+
  `const placeStreetAsync=(input,options)=>globalThis[Symbol.for('hp.test.gbre.drivers')].get(${JSON.stringify(id)})(input,options,realAsync);`)};
}});
after(()=>{hook.deregister();delete globalThis[driverKey];});
let serial=0,fixture;
function deferredInput(){
 if(!fixture){
  const I=input(),padding=frontageInput({count:260}).input;
  fixture=prepareParkedInput({...I,sides:[...I.sides,...padding.sides],frontages:[...I.frontages,...padding.frontages],
   bays:[...I.bays,...padding.bays],hour:7,date:{year:2026,month:11,day:12},weather:{state:'clear',wet:0}}, {densityAt:()=>.5});
 }
 assert.ok(fixture.bays.length>256);return fixture;
}
function gate(){let resolve;const promise=new Promise(yes=>{resolve=yes;});return {promise,resolve};}
async function until(predicate,ms=10000){
 const deadline=new Date().getTime()+ms;
 while(!predicate()&&new Date().getTime()<deadline)await sleep(5);
 assert.ok(predicate(),'bounded observation must complete');
}
async function runtime(t,{driver=(I,O,real)=>real(I,O),source=deferredInput(),facts,renderer=null,factory=null}={}){
 const id=String(++serial);drivers.set(id,driver);
 const {buildStreetDressing}=await import('../js/gfx/street/index.js?gbre='+id);
 const api=buildStreetDressing(source,{scene:new THREE.Scene(),streetProfile:'T3',...(renderer?{renderer}:{}),
  ...(facts?{streetFacts:()=>facts}:{}),...(factory?{streetVisualsFactory:factory}:{})});
 t.after(()=>{api.dispose();drivers.delete(id);});return api;
}
const freshFacts=()=>({hour:7,date:deferredInput().date,weather:{state:'clear',wet:0},events:[],lunar:null});
const factory=plan=>({plan,meshes:[],ready:Promise.resolve(),update(){},frameStats:()=>({ready:true}),dispose(){}});

test('T1: first plan activates while the coalesced refresh is held',{timeout:30000},async t=>{
 const holds=[gate(),gate()],facts=freshFacts(),started=[],busy=[],slices=[];
 const api=await runtime(t,{facts,renderer:{domElement:new EventTarget()},factory,driver:async(I,O,real)=>{
  const n=started.length;started.push(I.preparedStreetInput);busy[n]=0;slices[n]=0;
  await holds[n].promise;
  return real(I,{...O,onSlice:row=>{busy[n]+=row.ms;slices[n]++;O.onSlice(row);}});
 }}),cam=new THREE.PerspectiveCamera();
 t.after(()=>holds.forEach(h=>h.resolve()));
 api.update(cam);api.update(cam);assert.equal(started.length,1);
 facts.hour=8;api.update(cam);
 const firstWait=api.whenSettled({firstReady:true,timeoutMs:2000});firstWait.catch(()=>{});
 holds[0].resolve();await until(()=>started.length===2);
 await sleep(20);
 const during=api.frameStats();
 assert.ok(during.builds>=1,'accepted plan must launch before its queued refresh completes');
 assert.notEqual(api.visualOwner,null);assert.equal(during.ready,true);assert.equal(during.planning,true);
 assert.notEqual(during.firstReadyAtMs,null);assert.equal(during.activationsWhilePlanning,1);
 const first=await firstWait;
 assert.deepEqual({ready:first.ready,planning:first.planning,mode:first.mode},{ready:true,planning:true,mode:'firstReady'});
 assert.equal(first.firstReadyAtMs,during.firstReadyAtMs);assert.ok(first.ms>=0);
 assert.equal((await api.whenSettled({firstReady:true})).ms,0,'first-ready also resolves immediately');
 await assert.rejects(api.whenSettled({timeoutMs:300}),/timeout/i);
 assert.equal(during.firstPlanSlices,slices[0]);assert.ok(during.firstPlanMs>0);
 const owner=api.visualOwner,partOwners=[...owner.owners],firstPlanMs=during.firstPlanMs;
 holds[1].resolve();const strict=await api.whenSettled({timeoutMs:10000});
 assert.deepEqual({ready:strict.ready,planning:strict.planning},{ready:true,planning:false});
 assert.equal(api.visualOwner,owner,'the retained visual owner survives refresh');
 assert.ok(owner.owners.some((p,i)=>p!==partOwners[i]),'the changed partition is replaced');
 const final=api.frameStats();
 assert.equal(final.coalescedRefreshes,1);assert.equal(final.cancelledPlans,0);
 assert.equal(final.firstPlanMs,firstPlanMs);assert.equal(final.firstPlanSlices,slices[0]);
 assert.equal(final.planBusyMs,busy[1]);assert.equal(final.lastPlanSlices,slices[1]);
 assert.deepEqual(final.refreshCauses.map(r=>r.changed),[['hour']]);assert.ok(final.refreshCauses[0].atMs>=0);
 for(let id=3;id<=8;id++)assert.ok(final.passCounts[id]>0);
 t.diagnostic(JSON.stringify({firstPlanMs,firstPlanSlices:slices[0],secondBusyMs:busy[1],firstReady:first,refreshCauses:final.refreshCauses}));
});

test('T2: dry weather arriving after the real boot fallback does not replan',{timeout:20000},async t=>{
 const hold=gate(),facts={...freshFacts(),weather:null};let starts=0;
 const api=await runtime(t,{source:{...deferredInput(),weather:null},facts,driver:async(I,O,real)=>{
  starts++;await hold.promise;return real(I,O);
 }}),cam=new THREE.PerspectiveCamera();t.after(()=>hold.resolve());
 api.update(cam);await sleep(3100);assert.equal(starts,1,'the three-second fallback started plan one');
 facts.weather={state:'clear',wet:0};api.update(cam);hold.resolve();
 await until(()=>!api.frameStats().planning&&!api.frameStats().needsInitialPlan);
 const s=api.frameStats();assert.equal(s.replans,1,'dry Start metadata must keep the initial plan');
 assert.equal(starts,1);assert.equal(s.coalescedRefreshes,0);assert.deepEqual(s.refreshCauses,[]);
 assert.deepEqual(s.bootFactChanges,['weather'],'diagnostics retain the full fact key');
 facts.weather={state:'cloudy',wet:0};facts.date={year:2026,month:12,day:13};facts.hour=7.9;api.update(cam);
 assert.equal(api.frameStats().replans,1,'dry states, echoed dates and fractional hours do not trigger planning');
});

for(const name of ['weather','hour'])test('T2 guard: '+name+' change coalesces exactly one refresh',{timeout:20000},async t=>{
 const hold=gate(),facts=freshFacts();let starts=0;
 const api=await runtime(t,{facts,driver:async(I,O,real)=>{starts++;if(starts===1)await hold.promise;return real(I,O);}}),cam=new THREE.PerspectiveCamera();
 t.after(()=>hold.resolve());api.update(cam);api.update(cam);assert.equal(starts,1);
 if(name==='weather')facts.weather={state:'clear',wet:.5};else facts.hour=8;
 api.update(cam);api.update(cam);api.update(cam);hold.resolve();
 await until(()=>!api.frameStats().planning&&!api.frameStats().needsInitialPlan);
 const s=api.frameStats();assert.equal(starts,2);assert.equal(s.coalescedRefreshes,1);assert.equal(s.cancelledPlans,0);
 // The inherited behavior guard also runs on base, before diagnostics existed.
 if(s.refreshCauses)assert.deepEqual(s.refreshCauses.map(r=>r.changed),[[name]]);
});

test('refresh causes survive cancellation and restore after the initial plan',{timeout:20000},async t=>{
 const hold=gate(),facts=freshFacts();let starts=0;
 const api=await runtime(t,{facts,renderer:{domElement:new EventTarget()},factory,driver:async(I,O,real)=>{
  if(++starts===2)await hold.promise;return real(I,O);
 }}),cam=new THREE.PerspectiveCamera();t.after(()=>hold.resolve());
 api.update(cam);api.update(cam);await api.whenSettled({timeoutMs:10000});
 const first=api.frameStats();facts.hour=8;api.update(cam);assert.equal(starts,2);
 api.contextLost();const restored=api.restore();restored.catch(()=>{});assert.equal(starts,3);
 hold.resolve();await api.whenSettled({timeoutMs:10000});
 const final=api.frameStats();assert.equal(final.cancelledPlans,1);
 assert.ok(Array.isArray(final.refreshCauses),'refresh diagnostics remain available after restore');
 assert.deepEqual(final.refreshCauses.map(r=>r.changed),[['hour'],['hour']]);
 assert.equal(final.firstPlanMs,first.firstPlanMs);assert.equal(final.firstPlanSlices,first.firstPlanSlices);
});

test('firstReady waiters retain QA, validation, limit, failure and disposal gates',{timeout:10000},async t=>{
 const api=await runtime(t);
 await assert.rejects(api.whenSettled({firstReady:true,timeoutMs:Infinity}),/timeout/i);
 await assert.rejects(api.whenSettled({firstReady:true,timeoutMs:10}),/timeout/i);
 const waits=Array.from({length:32},(_,i)=>api.whenSettled({firstReady:i%2===0,timeoutMs:2000}));
 for(const wait of waits)wait.catch(()=>{});
 await assert.rejects(api.whenSettled({firstReady:true}),/waiter.*limit/i);
 api.dispose();for(const wait of waits)await assert.rejects(wait,/disposed/i);
 await assert.rejects(api.whenSettled({firstReady:true}),/disposed/i);
 const broken=await runtime(t,{driver:async()=>{throw Error('GBRe injected failure');}});
 broken.update(new THREE.PerspectiveCamera());broken.update(new THREE.PerspectiveCamera());
 await assert.rejects(broken.whenSettled({firstReady:true}),/GBRe injected failure/);
 const location=globalThis.location;t.after(()=>{globalThis.location=location;});
 globalThis.location={hostname:'public.example',search:'?qa=1'};
 const publicApi=await runtime(t);await assert.rejects(publicApi.whenSettled({firstReady:true}),/QA/i);
});

test('T3 guard: planner weather reads stay in the wet predicate and date stays an echo',()=>{
 const root=new URL('../js/gfx/street/',import.meta.url),weather=[];
 for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.js')&&!['index.js','input.js','context.js'].includes(f))){
  const source=fs.readFileSync(new URL(file,root),'utf8');assert.doesNotMatch(source,/\??\.\s*date\b/,file+' must not consume date');
  for(const line of source.split('\n'))if(/\bweather\b/.test(line))weather.push({file,line});
 }
 assert.equal(weather.length,1);assert.equal(weather[0].file,'parked.js');
 assert.match(weather[0].line,/const wet=\(input\.weather\?\.wet\?\?input\.weather\?\.rain\?\?0\)>0/);
});

test('T4 guard: cold dry weather/date variants have identical visual keys; T4b static origin is reported',t=>{
 const collections=['items','wires','facades','signs','seats','bikes','bikeRows','decals'];
 const visualKey=plan=>JSON.stringify(collections.map(k=>plan[k]),(key,value)=>key==='seq'?undefined:value);
 const source=deferredInput(),P0=placeStreet({...source,weather:null},{profile:'T3'}),key=visualKey(P0);
 const partsKey=plan=>JSON.stringify(streetVisualParts(plan).map(visualKey));
 for(const weather of [null,{state:'clear',wet:0},{state:'cloudy',wet:0}])for(const date of [source.date,{year:2027,month:1,day:9}]){
  const plan=placeStreet({...source,weather,date},{profile:'T3'});
  assert.equal(visualKey(plan),key);assert.equal(partsKey(plan),partsKey(P0));
 }
 const next=placeStreet({...source,weather:{state:'clear',wet:0}},{profile:'T3',staticPlan:P0});
 const sha=value=>createHash('sha256').update(value).digest('hex');
 t.diagnostic(JSON.stringify({T4b:'report-only',equal:visualKey(next)===key,coldVisualSha256:sha(key),staticRefreshVisualSha256:sha(visualKey(next))}));
});
