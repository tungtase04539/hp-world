import test from 'node:test';import assert from 'node:assert/strict';import {flowMetrics} from './flow_metrics.mjs';
test('out-of-order legacy HH:MM events never invent calendar days or durations',()=>{const m=flowMetrics(['HOSTQ_START A 23:00','HOSTQ_DONE A rc=0 01:00','ADV_START A 20:00','ADV_DONE A 02:00']);assert.equal(m.missingTime,4);assert.deepEqual(m.stages.run,[]);});
test('UTC timing requires explicit attempt identity and excludes failed-run recovery from review wait',()=>{
  const e=(kind,time,extra='')=>`${kind} A ${extra} utc=2026-11-08T00:0${time}:00Z run_id=R attempt_id=2`;
  const m=flowMetrics([e('HOSTQ_START',0),e('HOSTQ_DONE',2,'rc=124'),e('ADV_START',4),e('ADV_DONE',5),'HOSTQ_START A utc=2026-11-08T00:00:00Z']);assert.deepEqual(m.stages.run,[2]);assert.deepEqual(m.stages.review,[1]);assert.deepEqual(m.stages.reviewWait,[]);assert.equal(m.missingIdentity,1);
});
