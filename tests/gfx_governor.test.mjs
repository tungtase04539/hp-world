import test from 'node:test';
import assert from 'node:assert/strict';
import { createGovernor, PROFILE_KEY, readDemotion, saveDemotion } from '../js/gfx/governor.js';
const floor={scale:.5,floor:.5,overBudget:true,cpuBound:false};
test('X0d governor requires 10 continuous GPU-bound seconds at the floor',()=>{
  let now=0; const g=createGovernor({now:()=>now});
  assert.equal(g.push({profile:'T2M',...floor}),'T2M'); now=9900; assert.equal(g.push({profile:'T2M',...floor}),'T2M');
  now=10000; assert.equal(g.push({profile:'T2M',...floor}),'T1'); assert.equal(g.demoted,true);
  now=90000; assert.equal(g.push({profile:'T2M',...floor,overBudget:false}),'T1');
  assert.equal('frameCap' in g,false);
});
test('X0d governor resets continuous interval and never promotes other profiles',()=>{
  let now=0; const g=createGovernor({now:()=>now}); g.push({profile:'T2M',...floor});
  now=9000; g.push({profile:'T2M',...floor,cpuBound:true}); now=10000; g.push({profile:'T2M',...floor});
  now=19900; assert.equal(g.push({profile:'T2M',...floor}),'T2M');
  for(const profile of ['T3','T2','T1','T0']) assert.equal(g.push({profile,...floor}),profile);
  g.push({profile:'T1',...floor}); assert.equal(g.overBudgetAtFloor,true);
});
test('X0d governor demotion storage is GPU-specific and may throw',()=>{
  let val;const storage={getItem:()=>val,setItem(k,v){assert.equal(k,PROFILE_KEY);val=v;}};
  saveDemotion(storage,'gpu',7);assert.deepEqual(readDemotion(storage,'gpu'),{demoted:true,gpu:'gpu',at:7});assert.equal(readDemotion(storage,'other'),null);
  const bad={getItem(){throw Error();},setItem(){throw Error();}};assert.equal(readDemotion(bad,'gpu'),null);assert.doesNotThrow(()=>saveDemotion(bad,'gpu'));
});
