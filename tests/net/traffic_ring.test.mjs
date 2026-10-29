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

test('admission records grantAt and release clears the timestamp',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east,7);
  jc.prepare([a],12);jc.limit(a,12);
  assert.equal(a.grantAt,12);
  jc.release(a);
  assert.equal(a.grantAt,null);
});
