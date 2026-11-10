import test from 'node:test';
import assert from 'node:assert/strict';
import * as runner from '../tools/qa/gfx/xb5b_accept.mjs';

test('GBG1 hardware matrix fails closed without timing, counts or hardware', () => {
  assert.equal(typeof runner.runStreetGpuMatrix, 'function');
  const row={status:'PASS',measured:{completed:60,gpu:'ANGLE NVIDIA Direct3D11',w:{frameP95:12}},world:{rows:[{key:'frameMs',status:'PASS'}]}};
  assert.equal(runner.gpuCellVerdict(row).status,'PASS');
  for(const bad of [
    {...row,status:'FAIL'},
    {...row,measured:{...row.measured,gpu:'SwiftShader'}},
    {...row,measured:{...row.measured,completed:6}},
    {...row,world:{rows:[{key:'gpuMs',status:'UNMEASURED'}]}},
    {...row,world:{rows:[]}},
    {...row,measured:{...row.measured,w:{frameP95:null}}},
  ])assert.equal(runner.gpuCellVerdict(bad).status,'FAIL');
});

test('GBG1 hardware matrix requires the gpulock CLI before allocating a browser', async () => {
  assert.equal(typeof runner.runStreetGpuMatrix,'function');
  const saved=process.env.HPWORLD_GPU_LOCK,other=process.env.HPWORLD_GPU_LOCK_DGPU;
  delete process.env.HPWORLD_GPU_LOCK;delete process.env.HPWORLD_GPU_LOCK_DGPU;
  try{await assert.rejects(runner.runStreetGpuMatrix({}),/gpulock/);}
  finally{if(saved)process.env.HPWORLD_GPU_LOCK=saved;if(other)process.env.HPWORLD_GPU_LOCK_DGPU=other;}
});

test('Windows audit retains a proven child type when CIM loses its command line at exit', () => {
  assert.equal(typeof runner.classifyWindowsChrome,'function');
  const known=new Map(),main={ProcessId:42,ParentProcessId:1,created:'a',CommandLine:'chrome --headless'},child={ProcessId:71,ParentProcessId:42,created:'b',CommandLine:'chrome --type=renderer'};
  assert.deepEqual(runner.classifyWindowsChrome([main,child],known).parents,[42]);
  assert.deepEqual(runner.classifyWindowsChrome([main,{...child,CommandLine:null}],known).parents,[42]);
  assert.deepEqual(runner.classifyWindowsChrome([main,{...child,created:'reused',CommandLine:null}],known).parents,[42,71]);
  assert.deepEqual(runner.classifyWindowsChrome([main,{...child,CommandLine:'chrome --headless'}],known).parents,[42,71]);
  assert.deepEqual(runner.classifyWindowsChrome([main,{...child,ProcessId:99,CommandLine:null}],known).parents,[42,99]);
});

test('Windows audit retains GPU and utility identities at exit but counts unknown new children', () => {
  const known=new Map(),main={ProcessId:45308,ParentProcessId:30060,created:'2026-11-10T05:21:41.9622930Z',CommandLine:'chrome --headless'};
  const gpu={ProcessId:38184,ParentProcessId:45308,created:'2026-11-10T05:21:42.4182090Z',CommandLine:'chrome --type=gpu-process'};
  const utility={ProcessId:31140,ParentProcessId:45308,created:'2026-11-10T05:21:42.4316950Z',CommandLine:'chrome --type=utility --utility-sub-type=network.mojom.NetworkService'};
  assert.deepEqual(runner.classifyWindowsChrome([main,gpu,utility],known).parents,[45308]);
  const exiting=[gpu,utility].map(row=>({...row,CommandLine:null}));
  const cached=runner.classifyWindowsChrome([main,...exiting],known);
  assert.deepEqual(cached.parents,[45308]);
  assert.deepEqual(cached.observations.slice(1).map(({type,cached,commandAvailable})=>({type,cached,commandAvailable})),[
    {type:'gpu-process',cached:true,commandAvailable:false},
    {type:'utility',cached:true,commandAvailable:false},
  ]);
  // GBG1 r1 line 13: this process was never observed with a command line.
  const unknown={ProcessId:57552,ParentProcessId:45308,created:'2026-11-10T05:22:31.9311720Z',CommandLine:null};
  const result=runner.classifyWindowsChrome([main,...exiting,unknown],known);
  assert.deepEqual(result.parents,[45308,57552]);
  assert.deepEqual(result.observations.at(-1),{pid:57552,parent:45308,created:unknown.created,type:'UNKNOWN',commandAvailable:false,cached:false});
  for(const child of exiting)for(const change of [{created:'reused'},{ParentProcessId:99}]){
    assert.deepEqual(runner.classifyWindowsChrome([main,{...child,...change}],known).parents,[45308,child.ProcessId]);
  }
});

test('Windows audit preserves FAIL after a transient unknown child disappears', async () => {
  let pids=[];
  const pw={chromium:{launch:async()=>{pids=[45308];return {};}}};
  const audit=runner.createBrowserAudit(pw,{readProcesses:()=>pids});
  try{
    await pw.chromium.launch();pids=[45308,57552];audit.sample();
    pids=[45308];audit.sample();pids=[];
  }finally{
    const result=audit.finish();
    assert.equal(result.allBrowsersClosed,true);
    assert.equal(result.observedBrowserProcesses,2);
    assert.equal(result.maxConcurrent,2);
    assert.equal(result.status,'FAIL');
  }
});

test('street slice clock excludes a 65s yield and rejects synchronous work over 300ms', async () => {
  const {placeStreet,placeStreetAsync}=await import('../js/gfx/street/place.js');
  const {frontageInput}=await import('./fixtures/gfx_xb5b2/frontages.mjs');
  const input=frontageInput({count:1}).input,slices=[];
  let clock=0,yields=0;
  const plan=await placeStreetAsync(input,{
    yieldTask:async()=>{await Promise.resolve();clock+=65000;yields++;},
    now:()=>clock++,onSlice:row=>slices.push(row),
  });
  assert.deepEqual(plan,placeStreet(input));
  assert.ok(yields>8);
  assert.equal(slices.length,yields);
  assert.ok(slices.every(row=>row.ms===1),'wait time cannot become planner work');
  assert.equal(slices.at(-1).done,true);
  const overruns=[];clock=0;
  await assert.rejects(placeStreetAsync(input,{
    yieldTask:async()=>{clock+=65000;},now:()=>clock+=301,onSlice:row=>overruns.push(row),
  }),/Street planning slice 301\.00ms exceeds 300ms/);
  assert.deepEqual(overruns,[{ms:301,done:false}]);
});
