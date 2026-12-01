import assert from 'node:assert/strict';
import {createHook} from 'node:async_hooks';
import {getEventListeners} from 'node:events';
import {setImmediate as turn} from 'node:timers/promises';
import threads from 'node:worker_threads';
import {syncBuiltinESMExports} from 'node:module';
import {assign,finishAssignment} from '../../../../js/gfx/kits/signature.js';
import {hash32} from '../../../../js/gfx/kits/variant.js';
import {loadCore,loadKits,prepare} from '../../../../tools/gfx/xb1_lib/data.mjs';
import {active,cleanup,configure,event,events,listenerLeaks,records,release,waitFor as workerEvent} from './workers.mjs';
import {assignSharded} from '../../../../tools/gfx/xb1_lib/assignment.mjs';

const scenario=process.argv[2],kits=loadKits();
const prepared=prepare(loadCore().records.slice(0,2000),kits);
const covered=new Map();
for(const b of prepared)if(b.type.kitted&&!covered.has(hash32(b.streetKey||b.id)%4))covered.set(hash32(b.streetKey||b.id)%4,b);
assert.equal(covered.size,4,'real input must populate all four worker shards');
const buildings=[...covered.values(),...prepared.filter(b=>b.type.kitted&&![...covered.values()].includes(b))].slice(0,24);
assert.equal(buildings.length,24);
const pair=[];
for(const b of prepared)if(b.type.kitted&&!pair.some(p=>hash32(p.streetKey||p.id)%2===hash32(b.streetKey||b.id)%2))pair.push(b);
assert.equal(pair.length,2,'real input must populate both worker shards');
const timers=new Map(),timerEvents=[];
// A generous child supervisor is a failure bound, never a success condition.
// It is created before resource observation so it is not an assignment timer.
let supervisoryTimer;
const supervision=new Promise((_,reject)=>{supervisoryTimer=setTimeout(()=>reject(Error('NX290 child supervisory deadline')),12000);});
supervision.catch(()=>{});
const waitFor=(kind,count)=>Promise.race([workerEvent(kind,count),supervision]);
const settle=state=>Promise.race([state.done,supervision]);
const nativeOwned=[];
const hook=createHook({
 init(id,type,_trigger,resource){if(type==='Timeout'){timers.set(id,resource._idleTimeout);timerEvents.push({kind:'init',id,ms:resource._idleTimeout});}},
 destroy(id){if(timers.delete(id))timerEvents.push({kind:'destroy',id});},
});
hook.enable();
const signals=[];
function controller(){const c=new AbortController();signals.push(c.signal);return c;}
function invoke(rows=pair,threads=2,options){
 assert.equal(active.size,0,'next invocation starts only after all prior owned workers exited');
 const state={status:'pending'};event('invoke',{rows:rows.length,threads});
 state.done=assignSharded(rows,kits.variants,threads,options).then(value=>{
  state.status='resolved';state.value=value;event('resolved');
 },error=>{state.status='rejected';state.error=error;event('rejected',{name:error.name,message:error.message});});
 return state;
}
async function assertClean(){
 await turn();await turn();
 assert.equal(active.size,0,'all owned workers must exit before settlement');
 assert.deepEqual(listenerLeaks(),[],'assignment listeners must be removed');
 assert.equal(timers.size,0,'assignment deadline handles must be cleared');
 for(const signal of signals)assert.equal(getEventListeners(signal,'abort').length,0,'abort listener must be removed');
 for(const r of records)assert.ok(events.some(e=>e.kind==='exit'&&e.id===r.id),'every start has an exit');
 for(const e of events.filter(e=>e.kind==='terminate'))assert.ok(events.some(t=>t.kind==='terminated'&&t.id===e.id),'termination promises must complete before settlement');
 for(const settled of events.filter(e=>e.kind==='resolved'||e.kind==='rejected')){
  const invocation=events.filter(e=>e.kind==='invoke'&&e.index<settled.index).at(-1);
  const prior=events.filter(e=>e.index>invocation.index&&e.index<settled.index);
  for(const start of prior.filter(e=>e.kind==='start'))assert.ok(prior.some(e=>e.kind==='exit'&&e.id===start.id),'settlement must follow every owned exit event');
  for(const stop of prior.filter(e=>e.kind==='terminate'))assert.ok(prior.some(e=>e.kind==='terminated'&&e.id===stop.id),'settlement must await the returned terminate promise, not just its exit event');
 }
}
async function readyAndRelease(){
 const controlled=records.filter(r=>r.mode!=='real');
 await waitFor('ready',controlled.length);
 for(const r of controlled.filter(r=>active.has(r)))release(r);
}
async function rejectedControl(mode,pattern){
 configure([mode]);const state=invoke(pair.slice(0,1),1);
 await readyAndRelease();
 if(['message-23','message-error','duplicate'].includes(mode)){
  await waitFor('message',records.length);await turn();release(records.at(-1),'finish');
 }
 await waitFor('exit',records.length);await turn();
 assert.equal(state.status,'rejected',mode==='message-23'?'a valid result followed by exit 23 must reject':mode==='no-result'?'exit 0 without a result must reject':mode+' must reject');
 assert.match(state.error.message,pattern);await settle(state);await assertClean();
}
async function reuse(){
 await assertClean();configure();const state=invoke(pair,2);await settle(state);
 assert.equal(state.status,'resolved');assert.deepEqual(state.value,assign(pair,kits.variants));await assertClean();
}

try{
 if(scenario==='message-23')await rejectedControl('message-23',/exited 23/);
 else if(scenario==='no-result')await rejectedControl('no-result',/result/i);
 else if(scenario==='early-error')await rejectedControl('early-error',/controlled early error/);
 else if(scenario==='message-error')await rejectedControl('message-error',/controlled error after result/);
 else if(scenario==='duplicate')await rejectedControl('duplicate',/duplicate/i);
 else if(scenario==='cardinality'){
  for(const mode of ['partial','oversized','non-array','sparse','null-row'])await rejectedControl(mode,/result|array|cardinality/i);
 }else if(scenario==='parked-peer'){
  configure(['early-error','park']);const state=invoke();await readyAndRelease();await settle(state);
  assert.equal(state.status,'rejected');assert.match(state.error.message,/controlled early error/);
  assert.ok(records.some(r=>r.mode==='park'),'parked peer was constructed');
  assert.ok(events.some(e=>e.kind==='terminate'&&records[e.id-1].mode==='park'),'first failure must terminate the parked peer');
  await assertClean();await reuse();
 }else if(scenario==='held-success'){
  configure(['hold','hold']);const state=invoke();await readyAndRelease();await waitFor('message',2);await turn();
  assert.equal(state.status,'pending','valid results alone cannot settle assignment');
  for(const r of records)release(r,'exit');await settle(state);
  assert.equal(state.status,'resolved');assert.deepEqual(state.value,assign(pair,kits.variants));await reuse();
 }else if(scenario==='constructor-error'){
  configure(['park','constructor-error']);const state=invoke();await settle(state);
  assert.equal(state.status,'rejected');assert.match(state.error.message,/controlled constructor error/);await reuse();
 }else if(scenario==='threads'){
  for(const value of [NaN,Infinity,-Infinity,1.5,0,-1,'2',null,true,Number.MAX_SAFE_INTEGER+1,2n]){
   await assert.rejects(assignSharded(pair,kits.variants,value),RangeError,'invalid thread count must reject with RangeError');
   await assert.rejects(assignSharded([],kits.variants,value),RangeError);
   assert.equal(records.length,0,'invalid threads must spawn zero workers');
  }
  await assertClean();
 }else if(scenario==='empty'){
  for(const threads of [undefined,1,2,4]){
   assert.deepEqual(await assignSharded([],kits.variants,threads),finishAssignment([],kits.variants,[]));
   assert.equal(records.length,0,'empty input must spawn zero workers');
  }
  await assertClean();
 }else if(scenario==='sparse-shards'){
  const state=invoke(pair.slice(0,1),4);await settle(state);assert.equal(state.status,'resolved');
  assert.equal(records.length,1,'exactly one worker per non-empty shard');assert.deepEqual(state.value,assign(pair.slice(0,1),kits.variants));await assertClean();
 }else if(scenario==='real'){
  const one=assign(buildings,kits.variants),shuffled=buildings.filter((_,i)=>i%2).concat(buildings.filter((_,i)=>!(i%2)));
  for(const input of [buildings,shuffled])for(const threads of [1,2,4]){
   const before=records.length,state=invoke(input,threads);await settle(state);assert.equal(state.status,'resolved');
   assert.deepEqual(state.value,assign(input,kits.variants));
   const byId=new Map(input.map((b,i)=>[b.id,state.value[i]]));assert.deepEqual(buildings.map(b=>byId.get(b.id)),one);
   const shards=new Set(input.map(b=>hash32(b.streetKey||b.id)%threads));assert.equal(shards.size,threads,'exercise actual 1/2/4 workers');assert.equal(records.length-before,shards.size);
   for(const r of records.slice(before)){
    const exit=events.find(e=>e.kind==='exit'&&e.id===r.id);assert.ok(exit,'success must await actual worker exit');assert.equal(exit.code,0);
   }
   await assertClean();
  }
  assert.ok(timerEvents.some(e=>e.kind==='init'&&Number.isFinite(e.ms)&&e.ms>0),'default deadline must be finite and positive');
 }else if(scenario==='live-binding'){
  const Native=threads.Worker;let starts=0,exits=0;
  // Mirrors the read-only lifetime observer: patch AFTER assignment import.
  threads.Worker=class extends Native{constructor(...args){super(...args);nativeOwned.push(this);starts++;event('builtin-start');this.once('exit',()=>{exits++;event('builtin-exit');});}};
  syncBuiltinESMExports();
  try{const result=await assignSharded(pair,kits.variants,2);assert.deepEqual(result,assign(pair,kits.variants));assert.equal(starts,2);assert.equal(exits,2);}
  finally{threads.Worker=Native;syncBuiltinESMExports();}
  await assertClean();
 }else if(scenario==='abort-before'){
  for(const reason of [undefined,Error('NX290 pre-abort')]){
   const c=controller();c.abort(reason);const state=invoke(pair,2,{signal:c.signal});await settle(state);
   assert.equal(state.status,'rejected');assert.equal(state.error,c.signal.reason);assert.equal(records.length,0);
  }
  await assertClean();
 }else if(scenario==='abort-start'){
  const c=controller(),reason=Error('NX290 start abort');configure(['park','park'],()=>c.abort(reason));
  const state=invoke(pair,2,{signal:c.signal});await settle(state);assert.equal(state.status,'rejected');assert.equal(state.error,reason);
  assert.equal(records.length,1,'abort during construction must stop further starts');await reuse();
 }else if(scenario==='abort-active'){
  const c=controller(),reason=Error('NX290 active abort');configure(['park','park']);const state=invoke(pair,2,{signal:c.signal});
  await readyAndRelease();c.abort(reason);await settle(state);assert.equal(state.status,'rejected');assert.equal(state.error,reason);await reuse();
 }else if(scenario==='deadline'){
  configure(['park','park']);const state=invoke(pair,2,{timeoutMs:8000});await readyAndRelease();
  assert.equal(timers.size,1,'bounded invocation must own one execution deadline');await settle(state);
  assert.equal(state.status,'rejected');assert.equal(state.error.name,'TimeoutError');await reuse();
 }else if(scenario==='options'){
  for(const timeoutMs of [0,-1,NaN,Infinity,'20']){
   await assert.rejects(assignSharded(pair,kits.variants,2,{timeoutMs}),RangeError);
   assert.equal(records.length,0);
  }
  await assertClean();
 }else throw Error('Unknown NX290 scenario '+scenario);
}finally{
 clearTimeout(supervisoryTimer);
 const beforeFallback={active:active.size,listeners:listenerLeaks(),deadlines:timers.size};
 await cleanup();await Promise.all(nativeOwned.filter(w=>w.threadId!==-1).map(w=>w.terminate()));await turn();await turn();hook.disable();
 const counts=Object.fromEntries(['start','message','error','exit','terminate','terminated','resolved','rejected'].map(kind=>[kind,events.filter(e=>e.kind===kind).length]));
 console.log('NX290_LIFECYCLE '+JSON.stringify({scenario,label:scenario==='real'||scenario==='sparse-shards'||scenario==='live-binding'?'actual assignment workers':'labelled controls',events,counts,beforeFallback,remaining:{workers:active.size,deadlines:timers.size,listeners:listenerLeaks()},timerEvents}));
}
