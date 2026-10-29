import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';
import {setup as simulation} from './traffic_sim_fixture.mjs';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';

test('a waiting yield front holds its place while conflicting owners clear',()=>{
  const {g,jc,west,east,north,south,vehicle}=setup();
  const owner=vehicle(west^1,east,1),old=vehicle(north^1,south,2),young=vehicle(west^1,east,3);
  jc.prepare([owner],0);assert.equal(jc.limit(owner,0),Infinity);
  owner.controlPassed=jc.controls.get(west^1);owner.e=east>>1;owner.dir=east&1;owner.s=1;owner.x=1;owner.z=2;
  old.stationary=40;young.stationary=2;
  jc.prepare([owner,old,young],1);
  assert.ok(Number.isFinite(jc.limit(old,1)));
  assert.ok(Number.isFinite(jc.limit(young,1)));
  owner.s=25;owner.x=25;owner.z=2;
  jc.prepare([owner,old,young],2);
  assert.equal(jc.limit(old,2),Infinity);
  assert.ok(Number.isFinite(jc.limit(young,2)));
  assert.ok(!old.kill&&!young.kill);
});

test('being inside the legal target lane completes a lane change without recentering',()=>{
  const {traffic,a,step}=simulation('bike');
  const e=traffic.graph.edges[a.e],width=e.hw/2;
  a.latCur=width+.8;a.routeLane=1;a.next={e:1,dir:0,cos:0,turn:-1};
  step();
  assert.equal(a.routeLane,null);
  assert.equal(a.kill,false);
});

test('a compound route reserves its selected continuation before entering the connector',()=>{
  const g=buildRoadGraph([{c:'s',pts:[[-100,0],[0,0],[8,0],[100,0]]},
    {c:'s',pts:[[0,-100],[0,0],[0,100]]},{c:'s',pts:[[8,-100],[8,0],[8,100]]}]);
  const js=[0,8].map(x=>{
    const n=g.nodes.find(n=>Math.hypot(n.x-x,n.z)<.1),p={};
    return {x,z:0,h:2,rad:12,nSt:4,signal:true,arms:n.out.map(ref=>{edgePoint(g.edges[ref>>1],ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[x,0],hw:7,spec:{trim:6,zebra:false},ref};})};
  });
  const jc=createJunctionControl(g,{junctions:js});
  const find=(x1,x2)=>g.edges.findIndex(e=>Math.abs(g.nodes[e.a].x-x1)<.1&&Math.abs(g.nodes[e.b].x-x2)<.1&&Math.abs(g.nodes[e.a].z)<.1);
  const incoming=find(-100,0),connector=find(0,8),outgoing=find(8,100),c=jc.controls.get(incoming*2);
  c.j.signal=false;
  const a={type:'car',e:incoming,dir:0,s:c.stop-2.95,x:-15,z:2,v:2,lim:8,rb:6,latCur:2,audioId:1,next:{e:connector,dir:0,cos:1}};
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
  assert.deepEqual(a.next.route.refs,[connector*2,outgoing*2]);
  assert.equal(a.next.after.e,outgoing);
  assert.ok(jc.pending.get(a).slots.some(s=>s.next===outgoing*2));
  assert.ok((jc.reserved.get(outgoing*16)||0)>0);
  const tail={type:'car',e:outgoing,dir:0,s:17,v:0,lane:0};
  jc.prepare([a,tail],1);
  const b={...a,audioId:2,next:{...a.next},movement:null,controlPassed:null};
  assert.equal(jc.exitRoom(b).ok,false,'an unrelated free continuation cannot replace the committed exit');
});

