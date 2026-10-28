import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';

test('a protected turn loses forced gap when its exit fills',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east),c=jc.controls.get(west^1),s=jc.state.get(c.j);
  c.j.signal=true;c.plan={C:60,off:0,phases:[{g0:0,g:43}],walk:[]};s.forced=a;
  const tail={type:'car',e:east>>1,dir:east&1,s:2,v:0,lane:0};
  jc.prepare([a,tail],0);jc.limit(a,0);
  assert.equal(s.forced,null);assert.equal(a.holdReason,'exitFull');
});

test('one unsignalised election admits both non-conflicting opposing fronts',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east,1),b=vehicle(east^1,west,2);
  a.stationary=20;b.stationary=18;
  jc.prepare([a,b],0);assert.equal(jc.limit(a,0),Infinity);assert.equal(jc.limit(b,0),Infinity);
  const s=jc.state.get(jc.controls.get(west^1).j);
  assert.ok(s.elected.has(a)&&s.elected.has(b));assert.equal(s.owners.size,2);
});

test('pending storage remains indexed and is released once after reaching the exit',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east);
  jc.prepare([a],0);jc.limit(a,0);assert.ok([...jc.reserved.values()].some(n=>n>0));
  a.e=east>>1;a.dir=east&1;a.s=1;
  jc.prepare([a],1);assert.equal(jc.pending.size,0);assert.equal([...jc.reserved.values()].reduce((a,b)=>a+b,0),0);
  jc.release(a);assert.equal([...jc.reserved.values()].reduce((a,b)=>a+b,0),0);
});
