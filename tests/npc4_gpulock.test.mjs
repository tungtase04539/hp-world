import test from 'node:test';
import assert from 'node:assert/strict';
import {gpuWaitPollMs} from '../tools/qa/gpulock.mjs';
test('QA queue can poll sooner without zero-delay spinning or changing default timing',()=>{
 assert.equal(gpuWaitPollMs(''),3000);assert.equal(gpuWaitPollMs('350'),350);assert.equal(gpuWaitPollMs('-1'),250);assert.equal(gpuWaitPollMs('0'),250);assert.equal(gpuWaitPollMs('invalid'),3000);assert.equal(gpuWaitPollMs('999999'),5000);
});
