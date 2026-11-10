import test from 'node:test';import assert from 'node:assert/strict';import {costMetrics} from './cost_metrics.mjs';import {source} from './ops2_test_support.mjs';
test('shared wallet credit, recharge and subscription reset cannot become negative USD or COST_FLIP',()=>{
  const now=Date.UTC(2026,10,8),samples=[{t:now-3*3600e3,bal:100,boxes:2,x20used:20,x20jobs:2},{t:now-2*3600e3,bal:90,boxes:2,x20used:21,x20jobs:2},{t:now-3600e3,bal:190,boxes:2,x20used:2,x20jobs:2},{t:now,bal:180,boxes:2,x20used:3,x20jobs:2}];
  const m=costMetrics(samples,now);assert.equal(m.credit_decrease,20);assert.equal(m.recharges,1);assert.equal(m.quota_resets,1);assert.equal(m.apinew_credit_per_box_h,5);assert.equal(m.apinew_usd_per_box_h,null);assert.equal(m.cost_route_eligible,false);assert.equal(m.attributable,false);
  assert.doesNotMatch(source('phaseD/costwatch.next.mjs'),/fs\.appendFileSync\(L, `COST_FLIP/);
});
test('missing usage is unknown rather than a free job, and long observation gaps are excluded',()=>{
  const now=Date.UTC(2026,10,8),m=costMetrics([{t:now-3*3600e3,bal:20,boxes:1},{t:now,bal:null,boxes:1}],now);assert.equal(m.credit_decrease,null);assert.equal(m.apinew_credit_per_box_h,null);assert.ok(m.missing_intervals>0);
});
