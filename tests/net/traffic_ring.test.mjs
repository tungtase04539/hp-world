import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';

test('four stopped fronts in a wait-for cycle request a pre-line replan without recovery',()=>{
  const {jc,west,east,north,south,vehicle}=setup();
  const agents=[vehicle(west^1,east,1),vehicle(east^1,west,2),vehicle(north^1,south,3),vehicle(south^1,north,4)];
  for(let i=0;i<4;i++){agents[i].stationary=30;agents[i].s-=15;agents[i].leader=agents[(i+1)%4];}
  jc.breakRings(agents,30);
  assert.ok(agents.some(a=>a.replanRequest));
  assert.ok(agents.every(a=>!a.kill&&!a.controlPassed));
  assert.equal(jc.pending.size,0);
});

test('committed cycle members never change route or lose ownership',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east),b=vehicle(east^1,west,2);
  a.leader=b;b.leader=a;a.stationary=b.stationary=30;a.controlPassed=b.controlPassed={};
  jc.breakRings([a,b],30);assert.ok(!a.replanRequest&&!b.replanRequest);
});

test('without a free alternate exit the youngest pre-line owner gives up its grant',()=>{
  const {jc,west,east,north,south,vehicle}=setup(),a=vehicle(west^1,east,1),b=vehicle(east^1,west,2);
  a.s-=15;b.s-=15;a.stationary=40;b.stationary=20;a.leader=b;b.leader=a;
  for(const member of [a,b]){const c=jc.controls.get(member.e*2+member.dir),s=jc.state.get(c.j);member.movement={active:true,junction:c.j,e:member.e,approach:member.e*2+member.dir,next:member.next.e*2+member.next.dir};s.owners.add(member);s.movements.set(member,member.movement);}
  const tails=[west,east,north,south].map((r,i)=>({type:'car',e:r>>1,dir:r&1,s:1,lane:0,v:0,lim:0,stationary:20,audioId:10+i}));
  // prepare is unnecessary here: populate tail storage without releasing the synthetic grants.
  jc.prepare([...tails],0);
  jc.breakRings([a,b,...tails],30);
  assert.ok(!b.movement.active);assert.equal(b.grantYieldUntil,31);assert.ok(a.movement.active);
  assert.ok(!a.kill&&!b.kill);
});
