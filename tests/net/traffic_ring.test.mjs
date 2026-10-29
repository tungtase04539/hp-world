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
  a.controlPassed=null;b.controlPassed=null;a.s-=20;b.s-=20;a.stationary=50;b.stationary=20;a.v=b.v=0;a.leader=b;b.leader=a;
  const e=g.edges[a.e],node=g.nodes[a.dir?e.a:e.b];node.out.splice(0,node.out.length,west,east);
  const result=jc.breakRings([a,b],30);
  assert.equal(result.actions,1);assert.ok(!s.owners.has(b));assert.ok(s.owners.has(a));
  assert.ok(!a.kill&&!b.kill);
});


test('grant age, rather than stationary age or vehicle ID, selects the released owner',()=>{
  const {g,jc,west,east,vehicle}=setup(),a=vehicle(west^1,east,1),b=vehicle(east^1,west,99);
  jc.prepare([a,b],0);jc.limit(a,5);jc.limit(b,1);
  assert.equal(a.movement.grantAt,5);assert.equal(b.movement.grantAt,1);
  a.controlPassed=b.controlPassed=null;a.s-=20;b.s-=20;
  a.stationary=100;b.stationary=20;a.leader=b;b.leader=a;
  for(const n of g.nodes)n.out.splice(0,n.out.length,...n.out.filter(r=>r===west||r===east));
  jc.breakRings([a,b],30);
  const state=jc.state.get(jc.controls.get(west^1).j);
  assert.ok(!state.owners.has(a));assert.ok(state.owners.has(b));
});

test('uncompleted replan escalates at ten seconds; actual progress verifies it',()=>{
  const {jc,west,east,north,south,vehicle}=setup();
  const refs=[west,east,north,south],agents=refs.map((r,i)=>vehicle(r^1,refs[(i+1)%4],i+1));
  agents.forEach((a,i)=>{a.s-=20;a.stationary=30;a.v=0;a.lim=0;a.kinematicBlocker=agents[(i+1)%4];});
  jc.prepare(agents,30);jc.breakRings(agents,31);
  const [a,attempt]=[...jc.breakerPending][0];assert.ok(attempt);
  jc.breakRings([],attempt.at+9.99);assert.ok(jc.breakerPending.has(a));
  jc.breakRings([],attempt.at+10);assert.equal(a.ringReplanFailures,1);assert.equal(a.replanRequest,false);
  jc.breakerPending.set(a,{at:50,x:a.x,z:a.z});a.x+=1.01;
  jc.breakRings([],51);assert.equal(a.ringReplanVerifiedAt,51);assert.equal(jc.breakerPending.has(a),false);
});
