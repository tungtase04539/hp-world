import test from 'node:test';
import assert from 'node:assert/strict';
let serial=0;
async function tier(hostname,search){globalThis.location={hostname,search};return (await import(`../js/device.js?d13test=${serial++}`)).TIER;}
test('QA tier override measures 0/1/2/3 without changing physical GPU detection',async()=>{
  for(const n of [0,1,2,3])assert.equal(await tier('127.0.0.1',`?qa=1&qaTier=${n}`),n);
});
test('tier override cannot change normal or remote quality selection',async()=>{
  assert.equal(await tier('example.org','?quality=lite&qa=1&qaTier=3'),1);
  assert.equal(await tier('localhost','?quality=full&qaTier=1'),3);
  assert.equal(await tier('example.org','?quality=full&qa=1&qaTier=0'),3);
  assert.equal(await tier('localhost','?quality=full&qa=1&qaTier=4'),3);
  assert.equal(await tier('localhost','?quality=full&qa=1&qaTier=2.5'),3);
});
