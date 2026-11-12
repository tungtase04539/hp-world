import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {getEventListeners} from 'node:events';
import {Worker,MessageChannel} from 'node:worker_threads';

const root=fileURLToPath(new URL('../../',import.meta.url));
const target='tests/gfx_street_place.test.mjs';
const determinism='placement deterministic across runs and worker threads';
const meshCosts='pure per-profile cost stays in session call and triangle budgets at five views';
const children=new Set(),childDeadlines=new Set();

async function runExisting(name,mode,extra={}){
 const env={...process.env,NX292_MODE:mode,...extra};delete env.NODE_TEST_CONTEXT;
 // No test-runner subprocess: this owned child contains only its own threads.
 const child=spawn(process.execPath,['--import','./tests/fixtures/nx292/test_hooks.mjs',
  '--test','--test-isolation=none','--test-concurrency=1','--test-reporter=tap',
  '--test-name-pattern','^'+name+'$',target],{cwd:root,env,stdio:['ignore','pipe','pipe']});
 children.add(child);
 let output='',closed=false,timedOut=false,spawnError;
 child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
 child.stdout.on('data',text=>{output+=text;});child.stderr.on('data',text=>{output+=text;});
 const exit=new Promise(resolve=>{
  child.once('error',error=>{spawnError=error;});
  child.once('close',(code,signal)=>{closed=true;resolve({code,signal});});
 });
 const deadline=setTimeout(()=>{
  timedOut=true;
  // Direct spawn above owns this PID, cwd and all its worker threads.
  child.kill('SIGKILL');
 },90000);childDeadlines.add(deadline);
 try{
  const result=await exit;
  assert.ifError(spawnError);
  assert.equal(timedOut,false,'existing subtest must finish before the child deadline: '+output);
  return {...result,output};
 }finally{
  try{if(!closed){child.kill('SIGKILL');await exit;}}
  finally{clearTimeout(deadline);childDeadlines.delete(deadline);children.delete(child);}
 }
}

function noChildren(){
 assert.equal(children.size,0,'all owned children reaped before the next case');
 assert.equal(childDeadlines.size,0,'all owned child deadlines cleared before the next case');
}

test('NX292 existing determinism subtest rejects a correct hash followed by exit 23',async t=>{
 noChildren();
 const result=await runExisting(determinism,'hash-then-nonzero');
 t.diagnostic(result.output.trim());
 assert.match(result.output,/NX292_WORKER_EXIT 23/,'the owned real worker must actually exit 23');
 assert.match(result.output,/NX292_HASH_SENT [a-f0-9]{64}/,'the real scene hash must be sent');
 assert.equal(result.signal,null);
 assert.equal(result.code,1,'existing determinism subtest must reject a hash followed by exit 23');
 assert.match(result.output,/not ok \d+ - placement deterministic across runs and worker threads/);
 noChildren();
});

const ownedWorkers=new Set(),ownedDeadlines=new Set(),history=[];
function noWorkerResources(){
 assert.equal(ownedWorkers.size,0,'zero owned workers before the next case');
 assert.equal(ownedDeadlines.size,0,'zero owned deadline handles before the next case');
 for(const worker of history){
  assert.equal(worker.threadId,-1,'owned worker has exited');
  for(const event of ['message','error','messageerror','exit'])assert.equal(worker.listenerCount(event),0,'no remaining '+event+' listeners');
 }
 noChildren();
}

async function withWorker(mode,body,{timeoutMs=60000,preabort=false,abortOnCreate=false,timerError=false}={}){
 noWorkerResources();
 const {runPlacementWorker}=await import('../fixtures/nx292/worker_result.mjs');
 const controller=new AbortController(),reason=new Error('NX292 requested abort');
 if(preabort)controller.abort(reason);
 const channel=new MessageChannel();
 const portClosed=new Promise(resolve=>channel.port1.once('close',resolve));
 let readyResolve,messageResolve,worker,settled=false,terminationCalls=0,exitCount=0;
 const ready=new Promise(resolve=>{readyResolve=resolve;});
 const message=new Promise(resolve=>{messageResolve=resolve;});
 const onReady=value=>readyResolve(value),onMessage=value=>messageResolve(value);
 channel.port1.once('message',onReady);
 const result=runPlacementWorker(new URL('../fixtures/nx292/worker_cases.mjs',import.meta.url),{
  signal:controller.signal,timeoutMs,
  createWorker:url=>{
   worker=new Worker(url,{workerData:{mode,ready:channel.port2,hash:'nx292-result'},transferList:[channel.port2]});
   ownedWorkers.add(worker);history.push(worker);
   worker.once('exit',()=>{exitCount++;ownedWorkers.delete(worker);});
   worker.once('message',onMessage);
   const terminate=worker.terminate.bind(worker);
   worker.terminate=()=>{terminationCalls++;return terminate();};
   if(abortOnCreate)controller.abort(reason);
   return worker;
  },
  timers:{
   setTimeout(callback,ms){
    if(timerError)throw new Error('NX292 timer setup failed');
    const handle=setTimeout(callback,ms);ownedDeadlines.add(handle);return handle;
   },
   clearTimeout(handle){clearTimeout(handle);ownedDeadlines.delete(handle);},
  },
 });
 // Attach both observers immediately, including rejection before a ready event.
 const joined=result.then(()=>{settled=true;},()=>{settled=true;});
 const started=Promise.race([ready,result.then(()=>{throw Error('worker exited before ready');})]);
 started.catch(()=>{});
 try{
  await body({result,ready:started,message,controller,reason,get worker(){return worker;},
   get settled(){return settled;},get terminationCalls(){return terminationCalls;},get exitCount(){return exitCount;}});
 }finally{
  if(!settled)controller.abort(reason);
  await joined;
  worker?.off('message',onMessage);
  channel.port1.off('message',onReady);
  channel.port1.close();await portClosed;
  channel.port2.close();
  assert.equal(getEventListeners(controller.signal,'abort').length,0,'abort listener removed');
  noWorkerResources();
 }
}

test('NX292 real worker success remains pending after its result until clean exit',async()=>{
 await withWorker('success',async run=>{
  assert.equal(await run.message,'nx292-result');
  await run.ready;
  assert.equal(run.settled,false,'message alone must never settle success');
  assert.equal(ownedWorkers.size,1);assert.equal(ownedDeadlines.size,1);
  run.worker.postMessage('finish');
  assert.equal(await run.result,'nx292-result');
  assert.equal(run.exitCount,1);assert.equal(run.terminationCalls,0);
 });
});

for(const [mode,error]of [
 ['early-error',/NX292 early worker error/],
 ['silent-exit',/exited without a result/],
 ['hash-then-nonzero',/exited with code 23/],
 ['duplicate',/duplicate results/],
 ['error-after-result',/NX292 error after result/],
])test('NX292 real worker rejects '+mode+' and joins cleanup',async()=>{
 await withWorker(mode,async run=>{
  await assert.rejects(run.result,error);
  assert.equal(run.exitCount,1,'rejection happens after actual exit');
  if(mode==='duplicate')assert.equal(run.terminationCalls,1,'duplicate-result failure terminates the held worker');
 });
});

test('NX292 never-finishing worker hits its finite deadline and is reaped',async()=>{
 await withWorker('never-finishing',async run=>{
  assert.equal(await run.ready,'ready');
  await assert.rejects(run.result,/deadline exceeded/);
  assert.equal(run.exitCount,1);assert.equal(run.terminationCalls,1);
 },{timeoutMs:5000});
});

for(const mode of ['never-finishing','abort-after-result'])test('NX292 abort joins '+mode+' before rejecting',async()=>{
 await withWorker(mode,async run=>{
  await run.ready;
  if(mode==='abort-after-result')assert.equal(await run.message,'nx292-result');
  run.controller.abort(run.reason);
  await assert.rejects(run.result,error=>error.name==='AbortError'&&error.cause===run.reason);
  assert.equal(run.exitCount,1);assert.equal(run.terminationCalls,1);
 });
});

test('NX292 pre-aborted signal creates no worker or deadline',async()=>{
 await withWorker('never-finishing',async run=>{
  await assert.rejects(run.result,{name:'AbortError'});
  assert.equal(run.worker,undefined);assert.equal(run.exitCount,0);
 },{preabort:true});
});

test('NX292 abort during construction is observed after listeners attach',async()=>{
 await withWorker('never-finishing',async run=>{
  await assert.rejects(run.result,{name:'AbortError'});
  assert.equal(run.exitCount,1);assert.equal(run.terminationCalls,1);
 },{abortOnCreate:true});
});

test('NX292 deadline setup error still terminates and joins the owned worker',async()=>{
 await withWorker('never-finishing',async run=>{
  await assert.rejects(run.result,/NX292 timer setup failed/);
  assert.equal(run.exitCount,1);assert.equal(run.terminationCalls,1);
 },{timerError:true});
});

test('NX292 real scene determinism still compares the worker hash',async()=>{
 noWorkerResources();
 const result=await runExisting(determinism,'success');
 assert.equal(result.code,0,result.output);assert.equal(result.signal,null);
 assert.match(result.output,/ok \d+ - placement deterministic across runs and worker threads/);
 assert.match(result.output,/NX292_WORKER_EXIT 0/);
 assert.match(result.output,/NX292_HASH_SENT [a-f0-9]{64}/);
 noWorkerResources();
});

const profiles=['T3','T2','T2M','T1','T0'];
function geometryTrace(output){
 const match=/^NX292_GEOMETRY (.+)$/m.exec(output);
 assert.ok(match,'geometry trace must be emitted after the named subtest: '+output);
 const trace=JSON.parse(match[1]);
 assert.ok(trace.built>0,'real owned geometries must be built');
 assert.equal(trace.disposed,trace.built,'every owned geometry disposed exactly once');
 assert.equal(trace.live,0,'zero owned geometries before the next case');
 assert.equal(trace.repeated,0,'shared geometry is never disposed twice');
 return trace;
}

test('NX292 real mesh fixture keeps all profiles and five views and disposes each profile',async t=>{
 noWorkerResources();
 const result=await runExisting(meshCosts,'mesh-costs');
 assert.equal(result.code,0,result.output);assert.equal(result.signal,null);
 const trace=geometryTrace(result.output);t.diagnostic(JSON.stringify(trace));
 assert.deepEqual(trace.profiles,profiles);assert.equal(trace.checks,5);
 assert.deepEqual(trace.budgetAssertions,Object.fromEntries(profiles.map(profile=>[profile,10])));
 noWorkerResources();
});

for(const [index,profile]of profiles.entries())test('NX292 assertion-failure cleanup disposes '+profile+' before the next case',async t=>{
 noWorkerResources();
 const result=await runExisting(meshCosts,'mesh-costs',{NX292_FAIL_PROFILE:profile});
 assert.equal(result.code,1,result.output);assert.equal(result.signal,null);
 assert.match(result.output,/not ok \d+ - pure per-profile cost stays in session call and triangle budgets at five views/);
 assert.ok(result.output.includes('NX292 deliberate cost assertion '+profile),result.output);
 const trace=geometryTrace(result.output);t.diagnostic(JSON.stringify(trace));
 assert.deepEqual(trace.profiles,profiles.slice(0,index+1));assert.equal(trace.checks,index+1);
 assert.deepEqual(trace.budgetAssertions,Object.fromEntries(profiles.slice(0,index).map(p=>[p,10])));
 noWorkerResources();
});
