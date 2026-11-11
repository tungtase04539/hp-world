import {test} from 'node:test';
import assert from 'node:assert/strict';
import {probeSliceCpuClock,createSliceCpuClock,summarizeSlices} from './cpu-clock.mjs';

test('CPU capability rejects unavailable, nonfinite, backwards and coarse readings',()=>{
  for(const read of [()=>{throw new Error('missing API');},()=>NaN,()=>Infinity,()=>-1,()=>0])
    assert.equal(probeSliceCpuClock(read).ok,false);
  let backwards=100000;assert.equal(probeSliceCpuClock(()=>--backwards).ok,false);
  for(const tick of [1,16]){
    let value=0,calls=0;
    assert.equal(probeSliceCpuClock(()=>{if(++calls%100===0)value+=tick;return value;}).ok,false);
  }
  let fine=0;assert.equal(probeSliceCpuClock(()=>fine+=.001).ok,true);
});

test('accounting refresh never contributes its process-wide CPU to the clock',()=>{
  const originalThread=process.threadCpuUsage,originalProcess=process.cpuUsage;
  let thread=0,refreshed=false,refreshes=0;
  try {
    process.cpuUsage=()=>{refreshed=true;refreshes++;return {user:9e14,system:9e14};};
    process.threadCpuUsage=()=>{
      assert.equal(refreshed,true);refreshed=false;
      return {user:++thread,system:0};
    };
    const clock=createSliceCpuClock();
    assert.equal(clock.probe.ok,true);
    const before=clock.now(),after=clock.now();
    assert.ok(Math.abs(after-before-.001)<1e-10);
    assert.ok(after<100);assert.ok(refreshes>16384);
  } finally {process.threadCpuUsage=originalThread;process.cpuUsage=originalProcess;}
});

test('slice checks preserve every sample and reject corrupt or empty controls',()=>{
  const searches=Array.from({length:20},()=>({slices:[3,3]}));
  searches[19].slices.push(21);
  const original=structuredClone(searches),summary=summarizeSlices(searches);
  assert.deepEqual(summary,{sliceCount:41,p95:3,max:21});
  assert.throws(()=>summarizeSlices(searches,{control:'corrupt'}),/finite non-negative/);
  assert.throws(()=>summarizeSlices(searches,{control:'empty'}),/must not be empty/);
  assert.deepEqual(searches,original);
});
