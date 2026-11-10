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
