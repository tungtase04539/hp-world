import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';

test('four-front wait cycle requests an alternative exit before any recovery',()=>{
  const {jc,west,east,north,south,vehicle}=setup();
  const refs=[west,east,north,south],agents=refs.map((ref,i)=>vehicle(ref^1,refs[(i+1)%4],i+1));
  agents.forEach((a,i)=>{a.s-=20;a.stationary=30;a.v=0;a.lim=0;a.leader=agents[(i+1)%4];});
  jc.prepare(agents,30);const result=jc.breakRings(agents,31);
  assert.ok(result.cycles>0);assert.ok(result.actions>0);
  assert.ok(agents.some(a=>a.replanRequest));assert.ok(agents.every(a=>!a.kill));
});

test('when no alternate has room the youngest pre-line owner releases its grant',()=>{
  const {g,jc,west,east,vehicle}=setup(),a=vehicle(west^1,east,1),b=vehicle(east^1,west,2);
  jc.prepare([a,b],0);jc.limit(a,0);jc.limit(b,0);
  const s=jc.state.get(jc.controls.get(west^1).j);assert.equal(s.owners.size,2);
  a.movement.grantAt=1;b.movement.grantAt=2;
  a.controlPassed=null;b.controlPassed=null;a.s-=20;b.s-=20;a.stationary=20;b.stationary=50;a.v=b.v=0;a.leader=b;b.leader=a;
  const e=g.edges[a.e],node=g.nodes[a.dir?e.a:e.b];node.out.splice(0,node.out.length,west,east);
  const result=jc.breakRings([a,b],30);
  assert.equal(result.actions,1);assert.ok(!s.owners.has(b));assert.ok(s.owners.has(a));
  assert.ok(!a.kill&&!b.kill);
});

test('a failed ring replan escalates after ten seconds; physical progress completes it',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east);
  a.v=0;a.stationary=30;
  jc.ringChecks.set(a,{at:20,x:a.x,z:a.z,next:east});
  jc.breakRings([a],29);assert.equal(a.replanRequest,undefined);
  const result=jc.breakRings([a],30);
  assert.equal(result.actions,1);assert.equal(a.replanRequest,true);
  assert.equal(a.ringFailedAt,30);assert.equal(jc.ringChecks.has(a),false);
  a.replanRequest=false;
  jc.ringChecks.set(a,{at:31,x:a.x-1.1,z:a.z,next:east});
  jc.breakRings([a],32);
  assert.equal(jc.ringChecks.has(a),false);assert.equal(a.replanRequest,false);
});

test('the wait graph retains slot, rollback, yield and pedestrian dependencies',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east);
  const slot={},rollback={},yieldNode={},pedestrian={};
  Object.assign(a,{stationary:30,v:0,slotBlocker:slot,rollbackBlocker:rollback,kinematicBlocker:yieldNode,holdReason:'ped'});
  jc.prepare([a],0);
  const state=jc.state.get(jc.controls.get(west^1).j);state.pedestrians.add(pedestrian);
  jc.breakRings([a],31);
  for(const b of [slot,rollback,yieldNode,pedestrian])assert.ok(jc.waitGraph.get(a).has(b));
});
