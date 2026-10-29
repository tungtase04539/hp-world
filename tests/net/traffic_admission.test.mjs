import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';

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

test('an owner on an internal connector still consumes downstream exit storage',()=>{
  const g=buildRoadGraph([{c:'s',pts:[[-100,0],[0,0],[8,0],[100,0]]},{c:'s',pts:[[0,-100],[0,0],[0,100]]},{c:'s',pts:[[8,-100],[8,0],[8,100]]}]);
  const js=[0,8].map(x=>{
    const n=g.nodes.find(n=>Math.hypot(n.x-x,n.z)<.1),p={};
    return {x,z:0,h:2,rad:12,nSt:4,signal:x===0,arms:n.out.map(ref=>{const e=g.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[x,0],hw:e.hw,spec:{trim:6,zebra:false},ref};})};
  });
  const jc=createJunctionControl(g,{junctions:js});
  const find=(x1,x2)=>g.edges.findIndex(e=>Math.abs(g.nodes[e.a].x-x1)<.1&&Math.abs(g.nodes[e.b].x-x2)<.1&&Math.abs(g.nodes[e.a].z)<.1);
  const incoming=find(-100,0),connector=find(0,8),outgoing=find(8,100),c=jc.controls.get(incoming*2);
  const a={type:'car',e:incoming,dir:0,s:c.stop-2.95,x:-15,z:2,v:2,lim:8,rb:6,latCur:2,audioId:1,next:{e:connector,dir:0,cos:1}};
  jc.prepare([a],0);jc.limit(a,0);assert.ok(jc.pending.has(a));
  assert.equal(jc.pending.get(a).next,outgoing*2,'reserve the actual final exit before entering the connector');
  assert.deepEqual(a.routeCommit.steps.map(s=>s.ref),[connector*2,outgoing*2]);
  a.e=connector;
  assert.equal(jc.beforeLine(a),false,'an internal owner cannot release its committed route by replan');
  assert.equal(jc.committedNext(a).e,outgoing,'the next choice must execute the reserved continuation');
  a.e=connector;a.s=2;a.next={e:outgoing,dir:0,cos:1};
  const tail={type:'car',e:outgoing,dir:0,s:20,v:0,lane:0};
  jc.prepare([a,tail],1);
  assert.equal(jc.pending.get(a).next,outgoing*2);
  const b={...a,e:incoming,next:{e:outgoing,dir:0,cos:1},audioId:2};
  assert.equal(jc.exitRoom(b).ok,false);jc.release(a);
  assert.equal(jc.exitRoom(b).ok,true);
});
