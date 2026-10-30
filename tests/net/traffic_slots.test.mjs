import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';
import {setup as simulation} from './traffic_sim_fixture.mjs';
import {vehicleOverlap} from '../../js/traffic_rules.js';

test('same-approach lateral order may be shared, but crossing slots serialize',()=>{
  const {jc,west,east,south}=setup();
  const m=(entryLane,entryLat,exitLane,exitLat,next)=>({approach:west^1,next,e:(west^1)>>1,dir:(west^1)&1,nextE:next>>1,nextDir:next&1,entryLane,entryLat,exitLane,exitLat});
  const left=m(0,1,0,1,east),right=m(1,4,1,4,south);
  assert.equal(jc.movementConflict(left,right),false);
  // Two exit roads have different lateral axes: the turn order, not the product
  // of their lateral coordinates, decides. Left lane turning right crosses the
  // right lane going straight.
  assert.equal(jc.movementConflict(m(0,1,0,1,south),m(1,4,1,4,east)),true);
  assert.equal(jc.movementConflict(m(1,4,1,4,east),m(0,1,0,1,south)),true);
  assert.equal(jc.movementConflict(left,{...right,next:east,exitLane:0,exitLat:1}),true);
  assert.equal(jc.movementConflict(left,{...right,entryLane:0,entryLat:2.5,next:east,exitLane:0,exitLat:1.2}),true);
  // A car and a bike can be more than one body width apart on the exit while
  // still converging into that single physical lane; they must serialize.
  assert.equal(jc.movementConflict({...left,type:'car',next:east,exitLane:0,exitLat:1},{...right,type:'bike',next:east,exitLane:0,exitLat:2.4}),true);
  // Squeezed side-by-side bodies can share the logical entry lane; physical
  // lateral separation still makes a same-exit merge a serialized movement.
  assert.equal(jc.movementConflict({...left,type:'car',entryLane:0,entryLat:-3.5,exitLane:0,exitLat:-2.5,next:east},{...right,type:'bike',entryLane:0,entryLat:-5.43,exitLane:0,exitLat:-3.88,next:east}),true);
});

test('a right-lane U-turn crosses a left-lane straight movement', () => {
  const {jc,west,east}=setup();
  const m=(entryLane,entryLat,next)=>({
    approach:west^1,next,e:(west^1)>>1,dir:(west^1)&1,nextE:next>>1,nextDir:next&1,
    entryLane,entryLat,exitLane:entryLane,exitLat:entryLat,
  });
  const uturn=m(1,4,west), straight=m(0,1,east);
  assert.equal(jc.movementConflict(uturn,straight),true);
  assert.equal(jc.movementConflict(straight,uturn),true);
});

test('admission owns a concrete exit lane slot',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east);a.latCur=2;
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
  assert.ok(a.exitSlot);assert.equal(a.exitSlot.lane,a.movement.exitLane);
  assert.equal(jc.pending.get(a).lane,a.exitSlot.lane);
});

test('blocked lateral convergence waits while longitudinal motion remains possible',()=>{
  const {a,step}=simulation('bike');
  const b={...a,rollback:null,audioId:9999,latCur:1.5,z:73.5,v:0,lim:0,routeLane:null,next:{e:0,dir:0,cos:1,blocked:true}};
  const before=a.s;
  for(let i=0;i<20;i++){step(undefined,[b]);assert.equal(vehicleOverlap(a,b),false);}
  assert.ok(a.s>=before);assert.equal(a.kill,false);
});
