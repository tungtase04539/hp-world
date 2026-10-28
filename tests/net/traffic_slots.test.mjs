import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';

test('same-approach lateral order may be shared, but crossing slots serialize',()=>{
  const {jc,west,east,south}=setup();
  const m=(entryLane,entryLat,exitLane,exitLat,next)=>({approach:west^1,next,e:(west^1)>>1,dir:(west^1)&1,nextE:next>>1,nextDir:next&1,entryLane,entryLat,exitLane,exitLat});
  const left=m(0,1,0,1,east),right=m(1,4,1,4,south);
  assert.equal(jc.movementConflict(left,right),false);
  assert.equal(jc.movementConflict({...left,exitLat:4},{...right,exitLat:1}),true);
  assert.equal(jc.movementConflict(left,{...right,next:east,exitLane:0,exitLat:1}),true);
});

test('admission owns a concrete exit lane slot',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east);a.latCur=2;
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
  assert.ok(a.exitSlot);assert.equal(a.exitSlot.lane,a.movement.exitLane);
  assert.equal(jc.pending.get(a).lane,a.exitSlot.lane);
});
