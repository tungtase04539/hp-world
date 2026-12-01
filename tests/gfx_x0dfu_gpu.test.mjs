import test from 'node:test';
import assert from 'node:assert/strict';
import { isHardwareGpu, measurePin } from '../tools/qa/gfx/x0dfu_gpu.mjs';

test('hardware evidence rejects software/unknown renderer strings even behind ANGLE', () => {
  for(const s of ['',null,'unknown','ANGLE (Google, Vulkan SwiftShader Device (Subzero))','Mesa llvmpipe','Microsoft Basic Render Driver','Intel software adapter'])assert.equal(isHardwareGpu(s),false,s);
  for(const s of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4060)','ANGLE (AMD, Radeon 890M)','Apple M3','Adreno 740'])assert.equal(isHardwareGpu(s),true,s);
});
test('pin CPU probe counts reallocations, restores the scale and removes all spies', () => {
  let scale=1,clock=0;const rt={setSize(){},dispose(){}},original={...rt};
  const h={gfx:{dynres:{get scale(){return scale;},pin:s=>{scale=s;}},pipeline:{pool:{targets:[rt]},describe:()=>({scale})}}};
  const result=measurePin(h,{now:()=>clock++*.125});
  assert.equal(result.cpuMs,.125);assert.equal(result.description.scale,.6);
  assert.equal(result.resizeCalls,0);assert.equal(result.disposeCalls,0);
  assert.equal(scale,1);assert.deepEqual(rt,original);
});
