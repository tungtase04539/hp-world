import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd12b_fixture.mjs';
test('off-chain owner outside the box releases only after exit storage clears', {todo:'E2a 67092be rejected: T3 b25 max 1705.95 → 1722.65, episodes 185 → 201, cycles 69625 → 113043', skip:'Rejected repair; identical executable assertion is retained in e2a/tests/release-base.tap.gz and rejected patch'},()=>{
  const {jc,state,owner,front}=setup();
  assert.equal(jc.movementPosition(owner,state.movements.get(owner)),0);
  jc.prepare([owner,front],1);
  assert.equal(state.owners.has(owner),false,'departed owner still holds its old junction');
  assert.ok(state.elected.has(front),'crossing front must be elected after release');
  assert.equal(jc.limit(front,1),Infinity);
});
