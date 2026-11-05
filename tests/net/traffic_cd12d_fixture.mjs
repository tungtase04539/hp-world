import assert from 'node:assert/strict';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';
import {vehicleHalfLength} from '../../js/traffic_rules.js';
export function fixture(){
 const roads=[{c:'s',traffic:{oneway:0,lanes:2},id:91001,pts:[[-100,0],[0,0],[100,0]]},{c:'s',traffic:{oneway:0,lanes:2},id:91002,pts:[[-100,18],[0,18],[100,18]]},{c:'s',traffic:{oneway:0,lanes:2},id:91003,pts:[[0,-100],[0,0],[0,18],[0,120]]}];
 const graph=buildRoadGraph(roads),p={};
 const junctions=[18,0].map(z=>{const n=graph.nodes.find(n=>Math.hypot(n.x,n.z-z)<.01);assert.ok(n);
  return {x:0,z,rad:12,nSt:n.out.length,signal:true,arms:n.out.map(ref=>{edgePoint(graph.edges[ref>>1],ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[0,z],hw:graph.edges[ref>>1].hw,spec:{trim:6,zebra:true,stop:true},ph:0};})};});
 const jc=createJunctionControl(graph,{junctions});const j=[...jc.state.keys()].find(j=>j.members?.some(m=>m.z===0)&&j.members?.some(m=>m.z===18));assert.ok(j);j.signal=false;
 const east=j.arms.find(a=>a.O[1]===0&&a.d[0]>.99),parallel=j.arms.find(a=>a.O[1]===18&&a.d[0]>.99);
 const origin=graph.nodes.find(n=>Math.hypot(n.x,n.z)<.01);
 const out=(dx,dz)=>origin.out.find(ref=>{edgePoint(graph.edges[ref>>1],ref&1,0,p);return p.tx*dx+p.tz*dz>.99;});
 const west=out(-1,0),exit=out(1,0),c=jc.controls.get(west^1);assert.equal(c.j,j);
 function place(a,ref,s){a.e=ref>>1;a.dir=ref&1;a.s=s;edgePoint(graph.edges[a.e],a.dir,s,p);a.x=p.x-p.tz*a.latCur;a.z=p.z+p.tx*a.latCur;a.h=Math.atan2(p.tx,p.tz);return a;}
 function vehicle(){const a={type:'car',kind:'sedan',latCur:2,lat01:.5,lane:0,v:2,lim:8,rb:6,prevRb:6,audioId:1,stationary:0,next:{e:exit>>1,dir:exit&1,cos:1,turn:0},kill:false};return place(a,west^1,c.stop-vehicleHalfLength(a)-.7);}
 const state=jc.state.get(j);
 function owner(){const a=vehicle();jc.prepare([a],0);jc.limit(a,0);assert.ok(state.owners.has(a),'fixture admits owner');return a;}
 const walker=arm=>({type:'walk',audioId:2,walkV:1.2,x:arm.O[0]+8.3,z:arm.O[1]-5});
 return {graph,jc,j,c,state,east,parallel,exit,west,place,vehicle,owner,walker};
}
