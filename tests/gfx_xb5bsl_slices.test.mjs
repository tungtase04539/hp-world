import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {placeStreet,placeStreetAsync} from '../js/gfx/street/place.js';
import * as context from '../js/gfx/street/context.js';
import {prepareParkedInput} from '../js/gfx/street/parked.js';
import {reserveGroup,collectDiagnostics} from '../js/gfx/street/stalls.js';
import {frontageInput,finalizerState,envelopeInput} from './fixtures/gfx_xb5bsl/input.mjs';
const pins=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb5bsl/pins.json',import.meta.url)));
const digest=plan=>{const json=JSON.stringify(plan);return {bytes:Buffer.byteLength(json),sha256:createHash('sha256').update(json).digest('hex')};};
const slicesURL=new URL('../js/gfx/street/slices.js',import.meta.url);
async function helpers(){assert.ok(fs.existsSync(slicesURL),'checkpoint helpers must be implemented');return import(slicesURL);}

test('XB5bSL gradual 5ms callbacks resolve with interior kerb yields and base bytes',async()=>{
 let ticks=0,calls=0,yields=0,phase=0,kerbYields=0;const rows=[],callHash=createHash('sha256');
 const input=frontageInput({count:256,use:'cafe',hour:10,callbacks:{obstHit:(x,z,r,row)=>{calls++;ticks+=5;callHash.update(JSON.stringify([x,z,r,row?.id])+String.fromCharCode(10));return false;}}}).input;
 const plan=await placeStreetAsync(input,{now:()=>ticks,sliceNow:()=>ticks,yieldTask:()=>{yields++;if(phase===3)kerbYields++;},
  onPass:r=>{phase=r.id;},onSlice:r=>rows.push(r)});
 assert.ok(calls>0);assert.ok(yields>8);assert.ok(kerbYields>2);
 assert.ok(rows.every(r=>r.ms<=300));assert.ok(rows.every(r=>Object.keys(r).join() === 'ms,done'));
 assert.deepEqual(digest(plan),pins.cafe256);assert.deepEqual({calls,sha256:callHash.digest('hex')},pins.callbackTape);
});

test('XB5bSL one opaque 301ms callback still rejects exactly',async()=>{
 let ticks=0,calls=0;
 const input=frontageInput({count:12,callbacks:{obstHit:()=>{if(!calls++)ticks+=301;return false;}}}).input;
 await assert.rejects(placeStreetAsync(input,{now:()=>ticks,sliceNow:()=>ticks,yieldTask:()=>{}}),
  {message:'Street planning slice 301.00ms exceeds 300ms'});
 assert.ok(calls>0);
});

test('XB5bSL cancellation unwinds kerb and finalizer without publishing a template',async()=>{
 for(const cancelPhase of [3,8]){
  const original=prepareParkedInput(frontageInput({count:12}).input);let reads=0,phase=0,pauses=0,tick=0;
  const prepared=Object.freeze({...original,get frontages(){reads++;return original.frontages;}}),input={preparedStreetInput:prepared};
  await assert.rejects(placeStreetAsync(input,{sliceNow:()=>tick++,onPass:r=>{phase=r.id;},yieldTask:()=>{
   if(phase===cancelPhase&&++pauses===3)throw Error('fixture cancellation');
  }}),/fixture cancellation/);
  assert.equal(phase,cancelPhase);const before=reads;
  placeStreet(input,{legacyOnly:true});
  assert.ok(reads>before,'cancelled work must not leave a reusable template');
  assert.deepEqual(digest(placeStreet(input)),pins.profiles.T3);
  assert.deepEqual(digest(await placeStreetAsync(input,{yieldTask:()=>{}})),pins.profiles.T3);
 }
});

test('XB5bSL sync and async equal base in five profiles and replan/window/state modes',async()=>{
 const input=frontageInput({count:12}).input;
 for(const profile of ['T3','T2','T2M','T1','T0']){
  assert.deepEqual(digest(placeStreet(input,{profile})),pins.profiles[profile]);
  assert.deepEqual(digest(await placeStreetAsync(input,{profile,yieldTask:()=>{}})),pins.profiles[profile]);
 }
 const staticPlan=placeStreet(input,{profile:'T0'}),legacyState=placeStreet(input,{legacyOnly:true});
 const replanInput=frontageInput({count:12,hour:21,events:[{id:'fixture-holiday',active:true,kind:'holiday'}]}).input,windowInput=frontageInput({count:64,pitch:12}).input;
 for(const [name,options] of [['staticPlan',{profile:'T0',staticPlan}],['cells',{cells:['0:0']}],['stateOnly',{stateOnly:true}],['legacyOnly',{legacyOnly:true}],['legacyState',{legacyState}]]){
  const source=name==='staticPlan'?replanInput:name==='cells'?windowInput:input;
  assert.deepEqual(digest(placeStreet(source,options)),pins[name],name+' sync');
  assert.deepEqual(digest(await placeStreetAsync(source,{...options,yieldTask:()=>{}})),pins[name],name+' async');
 }
});

test('XB5bSL finalizer alone resumes inside thousands of rows with exact base bytes',async()=>{
 const {createCheckpoint}=await helpers();let tick=0,yields=0;
 assert.equal(typeof context.finishDressingPlanSteps,'function');
 const steps=context.finishDressingPlanSteps(finalizerState(),'T3',createCheckpoint({now:()=>tick++}));let step;
 do{step=steps.next();if(!step.done)yields++;}while(!step.done);
 assert.ok(yields>=2);assert.deepEqual(digest(step.value),pins.finalizer);
});

test('XB5bSL checkpoints bound operations/time and restart on resume',async()=>{
 const {createCheckpoint,drain,stableSortSteps,copySteps,freezeSteps}=await helpers();
 let calls=0;const cp=createCheckpoint({now:()=>0});
 function* frozenClock(){for(let i=0;i<257;i++){calls++;yield* cp();}}
 const a=frozenClock();assert.equal(a.next().done,false);assert.equal(calls,128);a.next();assert.equal(calls,256);assert.equal(a.next().done,true);
 let tick=0,ops=0;const timed=createCheckpoint({now:()=>tick});
 function* fastClock(){for(let i=0;i<6;i++){tick+=4;ops++;yield* timed();}}
 const b=fastClock();b.next();assert.equal(ops,2);tick+=65000;b.next();assert.equal(ops,4);b.next();assert.equal(ops,6);
 const rows=[{n:2,k:'a'},{n:1,k:'b'},{n:2,k:'c'}];
 assert.deepEqual(drain(stableSortSteps(rows,(a,b)=>a.n-b.n,createCheckpoint())),[{n:1,k:'b'},{n:2,k:'a'},{n:2,k:'c'}]);
 for(let n=0;n<20;n++){const a=Array.from({length:80},(_,i)=>({n:(i*17+n)%9,k:i}));a[9]=undefined;delete a[11];const expected=a.slice().sort((a,b)=>a.n-b.n);assert.deepEqual(drain(stableSortSteps(a,(a,b)=>a.n-b.n,createCheckpoint())),expected);}
 const shared={a:1},value={b:shared,a:shared,skip:undefined,n:-0,list:[undefined,new Float32Array([1,2])]};
 const copied=drain(copySteps(value,createCheckpoint()));
 assert.equal(JSON.stringify(copied),' {"b":{"a":1},"a":{"a":1},"n":0,"list":[null,[1,2]]}'.trim());
 assert.notEqual(copied.a,copied.b);drain(freezeSteps(copied,createCheckpoint()));assert.ok(Object.isFrozen(copied.list));
 const cycle={};cycle.self=cycle;
 for(const [v,message] of [[cycle,'Cyclic dressing output'],[NaN,'Nonfinite dressing output'],[new Map(),'Nonserializable dressing output']])
  assert.throws(()=>drain(copySteps(v,createCheckpoint())),{message});
});

test('XB5bSL pole broad phase reads distant coordinates independently of samples',()=>{
 const counts=[];
 for(const width of [.4,1.6]){
  const reads={n:0},{state,group}=envelopeInput(width,reads);
  assert.equal(reserveGroup(state,group,4),false);
  assert.equal(collectDiagnostics(state).groups[0].reason,'pole');counts.push(reads.n);
 }
 assert.ok(counts[1]<=counts[0]+16,JSON.stringify(counts));
 assert.ok(counts[1]<=2048*10,JSON.stringify(counts));
});
