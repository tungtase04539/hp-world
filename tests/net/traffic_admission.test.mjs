import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';

test('opposed independent unsignalized fronts win the same election',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east),b=vehicle(east^1,west,2);
  a.stationary=20;b.stationary=19;jc.prepare([a,b],30);
  assert.equal(jc.limit(a,30),Infinity);assert.equal(jc.limit(b,30),Infinity);
  const s=jc.state.get(jc.controls.get(west^1).j);assert.ok(s.owners.has(a)&&s.owners.has(b));
});

test('a forced front with a full exit clears its gap without blocking an independent front',()=>{
  const {jc,west,east,north,south,vehicle}=setup(),a=vehicle(west^1,east),b=vehicle(north^1,south,2);
  const s=jc.state.get(jc.controls.get(west^1).j),tail={...a,e:east>>1,dir:east&1,s:2,lane:0,v:0};
  s.forced=a;jc.prepare([a,b,tail],30);jc.limit(a,30);
  assert.equal(a.holdReason,'exitFull');assert.equal(s.forced,null);assert.equal(jc.limit(b,30),Infinity);
});

test('indexed pending body totals are restored exactly when grants are released',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east);
  jc.prepare([a],0);jc.limit(a,0);assert.ok([...jc.reserved.values()].some(v=>v>0));
  jc.release(a);assert.equal(jc.pending.size,0);assert.ok([...jc.reserved.values()].every(v=>v===0));
  jc.release(a);assert.ok([...jc.reserved.values()].every(v=>v===0));
});

test('owners on an internal connector still reserve the continuation exit lane',()=>{
  const g=buildRoadGraph([{c:'s',pts:[[-100,0],[0,0],[5,0],[100,0]]},{c:'s',pts:[[0,-100],[0,0],[0,100]]},{c:'r',pts:[[5,0],[5,100]]}]);
  const node=g.nodes.find(n=>Math.hypot(n.x,n.z)<.1),p={};
  const arms=node.out.map(ref=>{const e=g.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[0,0],hw:e.hw,spec:{trim:6,zebra:false},ref};});
  const jc=createJunctionControl(g,{junctions:[{x:0,z:0,rad:20,nSt:4,signal:false,arms}]}),west=arms.find(a=>a.d[0]<-.9).ref^1;
  const internal=node.out.find(r=>{const e=g.edges[r>>1];return e.L<10;}),c=jc.controls.get(west);
  const a={type:'bike',e:west>>1,dir:west&1,s:c.stop-1.75,x:-20,z:2,latCur:2,lat01:.5,v:1,lim:8,rb:2,audioId:1,next:{e:internal>>1,dir:internal&1,cos:1}};
  jc.prepare([a],0);const room=jc.exitRoom(a);assert.ok(room.ok);assert.ok(room.slots.length>=2);
  jc.limit(a,0);const route=a.boxRoute.slice(),final=route.at(-1);assert.ok(jc.pending.has(a));
  a.e=internal>>1;a.dir=internal&1;a.s=2;a.x=2;a.next=null;jc.prepare([a],1);
  assert.ok(jc.pending.has(a));assert.ok(jc.pending.get(a).slots.some(s=>s.ref===final));
  const next={e:final>>1,dir:final&1},b={...a,e:west>>1,dir:west&1,s:c.stop-5,next,boxRoute:null,movement:null};
  const reserved=jc.exitRoom(b).free;jc.release(a);assert.ok(jc.exitRoom(b).free>reserved);
});
