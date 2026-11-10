import test from 'node:test';import assert from 'node:assert/strict';
import {specFixture,shellIssue} from './ops2_test_support.mjs';import {specSizeIssue} from './spec_size.mjs';
// 08/11 review of OPS2: an over-size spec WARNS (exact UTF-8 bytes, host and box) but an approved batch is still queued, as in the live specq.
test('specq warns SPEC_TOO_BIG at 12289 UTF-8 bytes for box AND host but still queues the approved batch',{skip:shellIssue()},async t=>{
  for(const host of [false,true]){const r=await specFixture(t,{bytes:12289,host});assert.equal(r.queue.length,1,`host=${host}`);assert.match(r.log,/STALL specq AB: SPEC_TOO_BIG AB 12289 bytes \(> 12288: .*vẫn xếp\)/);assert.match(r.log,/^SPECQ AB:/m);assert.notEqual(r.deps,'{}');}
});
test('specq admits exactly 12288 bytes silently and measures bytes rather than JS characters',{skip:shellIssue()},async t=>{
  const r=await specFixture(t,{bytes:12288});assert.equal(r.queue.length,1);assert.match(r.log,/SPECQ AB:/);assert.doesNotMatch(r.log,/SPEC_TOO_BIG/);
  const v=await specFixture(t,{body:'ệ'.repeat(4097)});assert.equal(v.queue.length,1);assert.match(v.log,/SPEC_TOO_BIG AB 12291 bytes/);
});
test('spec size counts UTF-8 bytes at the 12288-byte boundary without shell inputs',()=>{
  assert.ok(specSizeIssue('unused',()=>Buffer.from('ệ'.repeat(4097))));assert.equal(specSizeIssue('unused',()=>Buffer.from('ệ'.repeat(4096))),null);
});
