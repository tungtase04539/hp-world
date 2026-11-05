import test from 'node:test';
import assert from 'node:assert/strict';
import { dietOn } from '../js/gfx/diet/flag.js';
for (const [s, expected] of [['',false],['?gfx2=',false],['?gfx2=0',false],['?gfx2=1',true],['?gfx2=diet',true],['?gfx2=kits,diet',true],['?gfx2=kits',false],['?gfx2=DIET',false],['?x=1&gfx2=diet',true],['?gfx2=dietary',false]]) {
  test(`diet flag ${JSON.stringify(s)} is ${expected}`, () => assert.equal(dietOn(s), expected));
}
test('explicit search is independent of location and storage', () => {
  const old=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'location',{configurable:true,get(){throw Error('location accessed');}});
  try { assert.equal(dietOn('?gfx2=diet'),true); } finally { if(old)Object.defineProperty(globalThis,'location',old);else delete globalThis.location; }
});

test('per-class switches are local QA only and Skip wins over Only',async()=>{
  const {selectedClasses}=await import('../js/gfx/diet/classes.js');
  assert.equal(selectedClasses('?dietOnly=A',false)('A'),false);
  assert.equal(selectedClasses('?dietSkip=A',false)('A'),false);
  assert.equal(selectedClasses('?gfx2=diet',true)('A'),false);
  assert.equal(selectedClasses('?gfx2=1',true)('A'),false);
  assert.equal(selectedClasses('?dietOnly=A',true)('A'),true);
  assert.equal(selectedClasses('?dietOnly=A,B&dietSkip=A',true)('A'),false);
  assert.equal(selectedClasses('?dietOnly=A,B&dietSkip=A',true)('B'),true);
  assert.equal(selectedClasses('?dietOnly=A',true)('C'),false);
});
