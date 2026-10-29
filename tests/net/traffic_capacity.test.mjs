import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph, edgePoint } from '../../js/roadgraph.js';
import { createJunctionControl } from '../../js/traffic_control.js';
import { createMovementConflicts } from '../../js/traffic_movements.js';

function setup() {
  const g=buildRoadGraph([{c:'s',pts:[[-100,0],[0,0],[100,0]]},{c:'s',pts:[[0,-100],[0,0],[0,100]]}]);
  const node=g.nodes.find(n=>n.out.length===4),p={};
  const arms=node.out.map(ref=>{const e=g.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[0,0],hw:e.hw,spec:{trim:6,zebra:false},ref};});
  const jc=createJunctionControl(g,{junctions:[{x:0,z:0,rad:12,nSt:4,signal:false,arms}]});
  const from=(dx,dz)=>arms.find(a=>a.d[0]*dx+a.d[1]*dz>.9).ref;
  const west=from(-1,0),east=from(1,0),north=from(0,-1),south=from(0,1);
  function vehicle(approach,exit,id=1) {
    const c=jc.controls.get(approach),e=g.edges[approach>>1];edgePoint(e,approach&1,c.stop-2.95,p);
    return {type:'car',e:approach>>1,dir:approach&1,s:c.stop-2.95,x:p.x,z:p.z,h:Math.atan2(p.tx,p.tz),
      lat01:.5,v:2,lim:8,rb:6,audioId:id,stationary:0,next:{e:exit>>1,dir:exit&1,cos:1}};
  }
  return {g,jc,west,east,north,south,vehicle};
}

test('exit storage uses its near tail, including full car bodies',()=>{
  const {g,jc,west,east,vehicle}=setup(),a=vehicle(west^1,east);
  const tail={type:'car',e:east>>1,dir:east&1,s:3,v:0,stationary:100,lane:0};
  jc.prepare([a,tail],0);assert.equal(jc.exitRoom(a).ok,false);
  tail.s=g.edges[tail.e].L-2;jc.prepare([a,tail],1);assert.equal(jc.exitRoom(a).ok,true);
});

test('admissions in the same prepare tick subtract all pending body reservations',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east),b=vehicle(west^1,east,2);
  const tail={type:'car',e:east>>1,dir:east&1,s:20,v:0,stationary:100,lane:0};
  jc.prepare([a,b,tail],0);assert.equal(jc.exitRoom(a).ok,true);
  assert.equal(jc.limit(a,0),Infinity);assert.ok(jc.pending.has(a));
  assert.equal(jc.exitRoom(b).ok,false);assert.ok(Number.isFinite(jc.limit(b,0)));
  assert.equal(b.holdReason,'exitFull');
  a.e=east>>1;a.dir=east&1;a.s=2;jc.prepare([a,b,tail],1);
  assert.equal(jc.pending.has(a),false);assert.equal(jc.exitRoom(b).ok,false);
});

test('crossing straights conflict; opposite straights and the same approach do not',()=>{
  const {g,jc,west,east,north,south}=setup(),table=createMovementConflicts(g,jc.controls);
  const movement=(a,b)=>({approach:a,next:b,e:a>>1,dir:a&1,nextE:b>>1,nextDir:b&1,straight:true});
  const A=movement(west^1,east),B=movement(north^1,south),C=movement(east^1,west);
  assert.ok(table.conflict(A,B));assert.equal(table.conflict(A,C),null);
  assert.equal(table.conflict(A,movement(west^1,south)),null);
  const count=table.pairs.size;table.conflict(A,B);assert.equal(table.pairs.size,count);
});

test('newly entered exit retains physical junction ownership until clear',()=>{
  const {jc,g,west,east,north,south,vehicle}=setup(),a=vehicle(west^1,east),b=vehicle(north^1,south,2);
  jc.prepare([a],0);jc.limit(a,0);const c=jc.controls.get(west^1),s=jc.state.get(c.j);
  assert.ok(s.owners.has(a));a.e=east>>1;a.dir=east&1;a.s=1;a.prevRb=6;a.x=1;a.z=2;
  jc.limit(b,1);assert.ok(s.owners.has(a));assert.equal(b.holdReason,'conflict');
  a.s=20;edgePoint(g.edges[a.e],a.dir,20,a);jc.prepare([a,b],2);jc.limit(b,2);assert.equal(s.owners.has(a),false);
});

test('spawn gating keeps both junction mouths and outstanding exit storage empty',()=>{
  const {jc,west,east,vehicle}=setup(),a=vehicle(west^1,east),spawn={...a,e:east>>1,dir:east&1,s:2};
  assert.equal(jc.spawnAllowed(spawn),false);spawn.s=50;assert.equal(jc.spawnAllowed(spawn),true);
  jc.prepare([a],0);jc.limit(a,0);spawn.s=15;assert.equal(jc.spawnAllowed(spawn),false);
});

test('an unsignalized oldest vehicle with a full exit cannot starve a movable front',()=>{
  const {jc,west,east,north,south,vehicle}=setup(),a=vehicle(west^1,east),b=vehicle(north^1,south,2);
  a.stationary=100;b.stationary=20;
  const tail={type:'car',e:east>>1,dir:east&1,s:3,v:0,stationary:100,lane:0};
  jc.prepare([a,b,tail],0);jc.limit(a,0);assert.equal(a.holdReason,'exitFull');
  assert.equal(jc.limit(b,0),Infinity);
});

test('an older follower cannot make its own lane front yield forever',()=>{
  const {jc,west,east,north,south,vehicle}=setup();
  const front=vehicle(west^1,east,1),follower=vehicle(west^1,east,2),cross=vehicle(north^1,south,3);
  front.stationary=10;follower.stationary=100;follower.s-=6;cross.stationary=9;
  jc.prepare([front,follower,cross],0);
  assert.equal(jc.limit(front,0),Infinity);
  assert.ok(jc.pending.has(front));assert.equal(jc.pending.has(follower),false);
});

test('a rollback frozen oldest yields admission to a ready lane front',()=>{
  const {jc,west,east,north,south,vehicle}=setup();
  const frozen=vehicle(west^1,east,1),ready=vehicle(north^1,south,2);
  frozen.stationary=100;frozen.frozenAt=9;ready.stationary=10;
  jc.prepare([frozen,ready],10);assert.equal(jc.limit(ready,10),Infinity);
});

test('walkers spawn before crossing decisions, never already inside either mouth',()=>{
  const {jc,west,east}=setup();
  for(let i=0;i<1000;i++){
    const a={type:'walk',e:east>>1,dir:east&1,s:i/10};
    if(jc.walkerSpawnAllowed(a))assert.ok(a.s>=14);
  }
  const c=jc.controls.get(west^1),a={type:'walk',e:west>>1,dir:(west^1)&1,s:c.stop};
  assert.equal(jc.walkerSpawnAllowed(a),false);
  a.s=c.stop-10;assert.equal(jc.walkerSpawnAllowed(a),true);
});
