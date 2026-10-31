import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph, edgePoint } from '../../js/roadgraph.js';
import { createJunctionControl } from '../../js/traffic_control.js';

test('clearing an upstream junction preserves downstream reserved exit storage',()=>{
 const graph=buildRoadGraph([
  {c:'s',pts:[[-100,0],[0,0],[20,0],[120,0]]},
  {c:'s',pts:[[0,-100],[0,0],[0,100]]},
  {c:'s',pts:[[20,-100],[20,0],[20,100]]}
 ]);
 const at=(x,z)=>graph.nodes.find(n=>Math.hypot(n.x-x,n.z-z)<.01),p={};
 const ref=(x,z,nx,nz)=>at(x,z).out.find(r=>{
  const e=graph.edges[r>>1],n=graph.nodes[r&1?e.a:e.b];return Math.hypot(n.x-nx,n.z-nz)<.01;
 });
 const junction=x=>({x,z:0,rad:8,nSt:4,signal:false,arms:at(x,0).out.map(r=>{
  const e=graph.edges[r>>1];edgePoint(e,r&1,0,p);
  return {c:'s',d:[p.tx,p.tz],O:[x,0],hw:e.hw,spec:{trim:6,zebra:false},ref:r};
 })});
 const jc=createJunctionControl(graph,{junctions:[junction(0),junction(20)]});
 const incoming=ref(-100,0,0,0),connector=ref(0,0,20,0),exit=ref(20,0,120,0);
 const upstream=jc.controls.get(incoming),downstream=jc.controls.get(connector);
 assert.ok(upstream&&downstream&&upstream.j!==downstream.j);
 const a={type:'car',e:incoming>>1,dir:incoming&1,s:upstream.stop-2.95,
  latCur:1.8,lane:0,lat01:.5,v:2,lim:8,rb:6,audioId:1,stationary:0,
  next:{e:connector>>1,dir:connector&1,cos:1}};
 const position=()=>edgePoint(graph.edges[a.e],a.dir,a.s,a);
 position();jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
 assert.ok(jc.state.get(upstream.j).owners.has(a));
 a.e=connector>>1;a.dir=connector&1;a.s=downstream.stop-2.95;
 a.prevRb=6;a.controlPassed=null;a.next={e:exit>>1,dir:exit&1,cos:1};position();
 jc.prepare([a],1);assert.ok(jc.state.get(upstream.j).owners.has(a));
 assert.equal(jc.limit(a,1),Infinity);
 assert.ok(jc.state.get(downstream.j).owners.has(a));
 const reservation=jc.pending.get(a);assert.equal(reservation.next,exit);
 // Leave room for exactly one committed car in the downstream exit.
 const b={type:'car',e:connector>>1,dir:connector&1,s:1,
  latCur:1.8,lane:0,lat01:.5,v:2,lim:8,rb:6,audioId:2,stationary:0,
  next:{e:exit>>1,dir:exit&1,cos:0}};
 edgePoint(graph.edges[b.e],b.dir,b.s,b);
 const tail={type:'car',e:exit>>1,dir:exit&1,s:20,v:0,stationary:100,lane:0};
 a.s=10;position();jc.prepare([a,b,tail],2);
 assert.equal(jc.exitRoom(b).ok,false,'another entrant cannot reuse the downstream reserved capacity');
 assert.ok(jc.state.get(upstream.j).owners.has(a),'the upstream reservation remains at the physical-clearance boundary');
 assert.ok(jc.state.get(downstream.j).owners.has(a));
 assert.equal(jc.pending.get(a),reservation,'new exit reservation remains until that exit is entered');
 assert.ok(jc.reserved.get(exit*8)>0,'another entrant still sees the committed body reservation');
 a.s=12;position();jc.prepare([a,b,tail],2.5);
 assert.equal(jc.state.get(upstream.j).owners.has(a),false,'the upstream body has physically cleared');
 assert.ok(jc.state.get(downstream.j).owners.has(a));
 assert.equal(jc.pending.get(a),reservation,'clearing an older box preserves the newer reservation');
 // Once the reserved exit is actually occupied, its body is counted there instead.
 a.e=exit>>1;a.dir=exit&1;a.s=1;a.prevRb=6;a.controlPassed=null;a.next=null;
 position();jc.prepare([a,b,tail],3);
 assert.equal(jc.pending.has(a),false);
 assert.equal(jc.exitRoom(b).ok,false,'the entered body still occupies the downstream exit');
 assert.equal(jc.reserved.get(exit*8),0,'entering the exit releases its pending capacity');
});
