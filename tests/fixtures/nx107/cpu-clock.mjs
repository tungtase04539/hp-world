// Test-only clock and sample checks. The engine and its scheduler stay imported.
import assert from 'node:assert/strict';

export const TARGET_NAME='20 L3 middlegame searches: slice p95 <=8ms and max <=16ms';
export const RESOLUTION_MS=.05;
const PROBE_CALLS=16384;

function threadMs() {
  assert.equal(typeof process.threadCpuUsage,'function','thread CPU clock API is required');
  // On Linux getrusage(RUSAGE_SELF) refreshes the current task's accounting.
  // DISCARD its process-wide result: only RUSAGE_THREAD below is a sample.
  // Without the refresh, this kernel reports roughly 1 ms accounting ticks.
  // Other platforms must pass the same capability probe; no fallback estimate.
  process.cpuUsage();
  const usage=process.threadCpuUsage();
  const value=(usage.user+usage.system)/1000;
  assert.ok(Number.isFinite(value)&&value>=0,'thread CPU clock must be finite and non-negative');
  return value;
}

export function probeSliceCpuClock(read=threadMs) {
  const positiveStepsMs=[];
  const checked=()=>{const value=read();assert.ok(typeof value==='number'&&Number.isFinite(value)&&value>=0,
    'thread CPU clock must be finite and non-negative');return value;};
  let previous;
  try {previous=checked();} catch(error) {return {readable:false,ok:false,reason:String(error)};}
  let equalReads=0,backwards=0;
  const cpuStart=previous,wallStart=performance.now();
  try {
    for(let i=0;i<PROBE_CALLS;i++) {
      const value=checked(),delta=value-previous;
      if(delta>0)positiveStepsMs.push(delta);
      else if(delta===0)equalReads++;
      else backwards++;
      previous=value;
    }
    const cpuEnd=checked(),wallBatchMs=performance.now()-wallStart;
    if(cpuEnd<previous)backwards++;
    const ordered=[...positiveStepsMs].sort((a,b)=>a-b);
    const minStepMs=ordered[0]??null,p95StepMs=ordered[Math.ceil(ordered.length*.95)-1]??null;
    const readable=backwards===0;
    const ok=readable&&minStepMs!==null&&minStepMs<=RESOLUTION_MS&&p95StepMs<=RESOLUTION_MS;
    return {readable,ok,reason:!readable?'backwards clock':minStepMs===null?'no positive step':!ok?'coarse clock':null,
      api:'process.threadCpuUsage',refresh:'discard process.cpuUsage result before each thread read',
      unit:'ms',resolutionLimitMs:RESOLUTION_MS,calls:PROBE_CALLS,
      minStepMs,p95StepMs,positiveStepsMs,equalReads,backwards,cpuBatchMs:cpuEnd-cpuStart,wallBatchMs,
      cpuPerCallMs:(cpuEnd-cpuStart)/PROBE_CALLS,wallPerCallMs:wallBatchMs/PROBE_CALLS,
      overheadAdjusted:false,overheadIncludes:'injected clock wrapper, accounting refresh and probe loop'};
  } catch(error) {return {readable:false,ok:false,reason:String(error),positiveStepsMs,equalReads,backwards};}
}

export function createSliceCpuClock({control='none',spinCpuMs=20}={}) {
  assert.ok(['none','spin','corrupt','empty'].includes(control),'unknown NX107 control');
  assert.ok(Number.isFinite(spinCpuMs)&&spinCpuMs>=20&&spinCpuMs<=100,'spin CPU duration must be in [20,100] ms');
  let previous=null,pumpIndex=-1,callIndex=0,spun=false;
  const spinEvidence=[];
  function read() {
    const value=threadMs();
    assert.ok(previous===null||value>=previous,'thread CPU clock must be monotonic');
    previous=value;
    return value;
  }
  function now() {
    const index=callIndex++;
    // Pump 1 is the second pump. Its call 0 is sliceStart, so call 3 is
    // inside that slice, whether it is a budget check or the pushed sample.
    if(control==='spin'&&!spun&&pumpIndex===1&&index===3) {
      spun=true;
      const cpuStart=read(),wallStart=performance.now();
      let cpuEnd=cpuStart,work=0;
      while(cpuEnd-cpuStart<spinCpuMs) {
        for(let i=0;i<1024;i++)work=(work*1664525+1013904223)>>>0;
        cpuEnd=read();
        assert.ok(performance.now()-wallStart<5000,'spin control exceeded its wall deadline');
      }
      spinEvidence.push({pumpIndex,callIndex:index,cpuStartMs:cpuStart,cpuEndMs:cpuEnd,
        threadCpuMs:cpuEnd-cpuStart,wallElapsedMs:performance.now()-wallStart,work,
        beforeReturnedReading:true});
    }
    return read();
  }
  function schedule(scheduleTask,fn) {
    return scheduleTask(()=>{pumpIndex++;callIndex=0;fn();});
  }
  const probe=probeSliceCpuClock(now);
  return {probe,now,schedule,spinEvidence};
}

export function summarizeSlices(searches,{control='none'}={}) {
  assert.equal(searches.length,20,'slice workload must contain 20 searches');
  // Keep the real samples intact in the log; controls corrupt a separate view.
  const samples=searches.map(row=>[...row.slices]);
  if(control==='corrupt')samples[0][0]=NaN;
  if(control==='empty')for(const row of samples)row.length=0;
  for(const row of samples) {
    assert.ok(row.length>0,'slice samples must not be empty');
    assert.ok(row.every(value=>typeof value==='number'&&Number.isFinite(value)&&value>=0),
      'slice samples must be finite non-negative numbers');
  }
  const rawSlices=samples.flat(),ordered=[...rawSlices].sort((a,b)=>a-b);
  return {sliceCount:rawSlices.length,p95:ordered[Math.ceil(ordered.length*.95)-1],max:ordered.at(-1)};
}
