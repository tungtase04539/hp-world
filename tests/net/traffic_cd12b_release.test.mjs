import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd12b_fixture.mjs';
// Retain executable reproductions without making a rejected repair a suite gate.
// CD12B_REPLAY_REJECTED=1 executes their assertions and emits failing TODO TAP.
const rejected=(name,reason,fn)=>test(name,{todo:reason},process.env.CD12B_REPLAY_REJECTED==='1'?fn:undefined);
rejected('a clear downstream admission retires the departed rim owner and unblocks the crossing front','E2aB 7c350d3 rejected: T1 b25 max 1209.10 -> 1499.20, T3 b25 cycles 69625 -> 361343',()=>{
  const f=setup(),{jc,origin,downstream,owner,front}=f;
  const old=f.admit();f.transfer();
  assert.ok(jc.state.get(origin).owners.has(owner),'base retains the old record after an off-chain handoff');
  assert.ok(jc.exitRoom(owner).ok,'downstream exit has room for body plus gap');
  const reservation=jc.pending.get(owner);
  jc.prepare([owner,front],2);
  assert.equal(jc.state.get(origin).owners.has(owner),false,'departed owner must stop holding the old junction');
  assert.equal(old.active,false);
  assert.ok(jc.state.get(downstream).owners.has(owner),'new reservation still belongs to downstream');
  assert.equal(jc.pending.get(owner),reservation,'retiring old ownership must preserve new exit storage');
  assert.ok(jc.state.get(origin).elected.has(front),'conflicting front can be elected after release');
});

rejected('a rim exit reserves its continuation and releases the clear departed owner','E2aB 35deb09 rejected: T1 b25 max 1209.10 -> 1767.05, episodes 29 -> 37',()=>{
  const f=setup(),{jc,origin,owner,front,refs}=f;f.admit();
  owner.next=null;owner.controlPassed=null;owner.prev={e:refs.rim>>1,dir:refs.rim&1};
  f.place(owner,refs.continuation,35);
  jc.prepare([owner,front],2);
  assert.equal(jc.state.get(origin).owners.has(owner),false,'a cleared body with free exit must release after prepare');
  assert.ok(jc.state.get(origin).elected.has(front),'stale owner no longer holds conflicting front');
});
