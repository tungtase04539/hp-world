import test from 'node:test';
import assert from 'node:assert/strict';
import { createLutDriver, selectKeys } from '../js/gfx/lut.js';
import { LUT_DATA } from '../js/gfx/lut_data.js';
import { keyBlend } from '../js/gfx/sky/tod.js';

test('XB4a optional LUT picker preserves the default and accepts seasonal key IDs',()=>{
  const input={hours:18.25,doy:171,weather:'clear',weatherIntensity:0},expected=keyBlend(input),driver=createLutDriver({data:LUT_DATA,taps:3,now:()=>0,pickKeys:keyBlend}),base=createLutDriver({data:LUT_DATA,taps:3,now:()=>0});
  try{driver.update(input);base.update(input);assert.deepEqual(driver.describe().selection,{a:expected.a,b:expected.b,t:expected.t});const old=selectKeys(LUT_DATA,input);assert.deepEqual(base.describe().selection,{a:old.a.id,b:old.b.id,t:old.t});assert.ok(!driver.gaps.some(g=>g.startsWith('seasonal eMax')||g.includes('K10')));assert.ok(base.gaps.some(g=>g.startsWith('seasonal eMax')));assert.ok(driver.gaps.some(g=>g.includes('observer')));}finally{driver.dispose();base.dispose();}
});
test('XB4a LUT picker rejects invalid callbacks and unknown key IDs',()=>{
  assert.throws(()=>createLutDriver({data:LUT_DATA,pickKeys:1}),/pickKeys/);const driver=createLutDriver({data:LUT_DATA,now:()=>0,pickKeys:()=>({a:'absent',b:'K00',t:0})});try{assert.throws(()=>driver.update({hours:12}),/Invalid pickKeys/);}finally{driver.dispose();}
});
