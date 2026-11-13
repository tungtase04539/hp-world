import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {worldSource} from '../tools/gfx/street_budget.mjs';
import {placeStreet,placeStreetAsync} from '../js/gfx/street/place.js';
import {createStreetYield} from '../js/gfx/street/yield.js';

// The byte oracle measures work on this thread. Wall descheduling belongs to
// the CI scheduler and must not consume the product's unchanged 300 ms slice.
function cpuClock() {
 for(const [clock,read] of [
  ['thread-cpu-ms',typeof process.threadCpuUsage==='function'?()=>process.threadCpuUsage():null],
  ['process-cpu-ms',()=>process.cpuUsage()]
 ]) {
  if(!read)continue;
  const now=()=>{const value=read();return (value.user+value.system)/1000;};
  let previous=now(),minStepMs=Infinity;
  for(let i=0;i<10000;i++) {
   const value=now(),step=value-previous;
   assert.ok(Number.isFinite(value)&&step>=0,'CPU clock must be finite and monotonic');
   if(step>0)minStepMs=Math.min(minStepMs,step);
   previous=value;
  }
  if(minStepMs<=1)return {now,clock,minStepMs};
 }
 assert.fail('no CPU clock with <= 1 ms resolution');
}

test('T6 guard: real-world T1 async scheduler preserves exact sync JSON bytes',{timeout:900000},async t=>{
 const scheduler=createStreetYield();t.after(()=>scheduler.dispose());
 // Two independent worldSource calls, with the same legacy-only T1 seed as
 // street_oracle's no-facts path. This is a Node byte proof, not GPU evidence.
 const asyncWorld=await worldSource(),asyncInput={preparedStreetInput:asyncWorld.input,legacyInput:asyncWorld.legacyInput};
 const asyncSeed=placeStreet(asyncInput,{profile:'T1',legacyOnly:true});
 const {now,clock,minStepMs}=cpuClock();
 let slices=0,busyMs=0;
 const asyncPlan=await placeStreetAsync(asyncInput,{profile:'T1',legacyState:asyncSeed,yieldTask:scheduler.yieldTask,now,
  onSlice:({ms})=>{slices++;busyMs+=ms;}});
 const asyncJson=JSON.stringify(asyncPlan),asyncBytes=Buffer.byteLength(asyncJson);
 const sha=value=>createHash('sha256').update(value).digest('hex'),asyncSha=sha(asyncJson);
 const syncWorld=await worldSource(),syncInput={preparedStreetInput:syncWorld.input,legacyInput:syncWorld.legacyInput};
 const syncSeed=placeStreet(syncInput,{profile:'T1',legacyOnly:true});
 const syncJson=JSON.stringify(placeStreet(syncInput,{profile:'T1',legacyState:syncSeed})),syncSha=sha(syncJson);
 assert.ok(slices>0,'async planner must yield measured slices');
 assert.equal(asyncBytes,Buffer.byteLength(syncJson));assert.equal(asyncSha,syncSha);assert.equal(asyncJson,syncJson);
 t.diagnostic(JSON.stringify({T6:'in-process second worldSource sync oracle',profile:'T1',asyncBytes,syncBytes:Buffer.byteLength(syncJson),asyncSha256:asyncSha,syncSha256:syncSha,slices,busyMs,clock,clockResolutionMs:minStepMs,...scheduler.stats()}));
});
