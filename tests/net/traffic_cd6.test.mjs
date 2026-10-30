import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';
import {setup} from './traffic_sim_fixture.mjs';
import {setup as junctionFixture} from './traffic_fixture.mjs';

test('a T projection near a long segment end connects both roads',()=>{
  for(const dx of [0,350]){
    const g=buildRoadGraph([
      {c:'s',pts:[[dx-200,0],[dx,0],[dx+80,0]]},
      {c:'t',pts:[[dx-1.2,1],[dx-1.2,60]]}
    ]);
    const feeder=g.edges.find(e=>e.c==='t');
    const node=g.nodes[feeder.a];
    assert.ok(node.out.length>=3,'a snapped feeder must not be a dead-end bulb');
    assert.ok(node.out.filter(ref=>g.edges[ref>>1].c==='s').length>=2);
    for(const ref of node.out){const e=g.edges[ref>>1];assert.equal(ref&1?e.b:e.a,feeder.a);}
  }
});

test('a stopped owner inside its exit is not an uncommitted pre-line grant',()=>{
  const {jc,west,east,vehicle}=junctionFixture();
  const a=vehicle(west^1,east,1),control=jc.controls.get(west^1);
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
  assert.ok(jc.state.get(control.j).owners.has(a));
  Object.assign(a,{e:east>>1,dir:east&1,s:1,v:0,lim:0,stationary:30,controlPassed:null,next:null});
  const b={...a,audioId:2,s:0,movement:null,rollbackBlocker:null};
  a.rollbackBlocker=b;b.leader=a;
  const result=jc.breakRings([a,b],30);
  assert.ok(result.cycles>0,'the fixture must exercise the stopped owner cycle');
  assert.ok(jc.state.get(control.j).owners.has(a),'a body still inside the old box keeps its ownership');
  assert.equal(a.movement.active,true);
});

test('an owner that crossed a short final edge releases only outside the old box',()=>{
  const {jc,west,east,north,vehicle}=junctionFixture();
  const a=vehicle(west^1,east,1),control=jc.controls.get(west^1);
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
  const movement=a.movement;
  Object.assign(a,{e:north>>1,dir:north&1,s:1,x:0,z:-1,v:2,controlPassed:null,next:null});
  jc.prepare([a],1);
  assert.ok(jc.state.get(control.j).owners.has(a),'an unexpected route inside the box retains the body reservation');
  Object.assign(a,{s:40,x:0,z:-40});jc.prepare([a],2);
  assert.equal(jc.state.get(control.j).owners.has(a),false);
  assert.equal(movement.active,false,'the physical clearance releases dependent merge orders too');
});

test('ordinary agent retirement releases active grants and their exit index',()=>{
  const {traffic,a,player}=setup('car',true),jc=traffic.junctionControl;
  for(const other of traffic.agents)if(other!==a)other.kill=true;
  traffic.agents.splice(0,traffic.agents.length,a);
  const c=jc.controls.get(0);assert.ok(c);
  Object.assign(a,{e:0,dir:0,s:c.stop-2.95,v:2,lim:8,rb:6,next:{e:1,dir:0,cos:0},controlPassed:null});
  edgePoint(traffic.graph.edges[0],0,a.s,a);
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
  const movement=a.movement;assert.equal(movement.active,true);
  a.kill=true;traffic.update(0,0,player);
  assert.equal(traffic.agents.includes(a),false);
  assert.equal(movement.active,false,'retirement must invalidate references held by exit and merge indexes');
  assert.equal(jc.pending.has(a),false);
  for(const s of jc.state.values()){assert.equal(s.owners.has(a),false);assert.equal(s.movements.has(a),false);}
});

for(const spacing of [10,12])test(`different controllers share the exit beyond a ${spacing} m connector`,()=>{
  const graph=buildRoadGraph([
    {c:'s',pts:[[-100,0],[0,0],[spacing,0],[100,0]]},
    {c:'s',pts:[[0,-100],[0,0],[0,100]]},
    {c:'s',pts:[[spacing,-100],[spacing,0],[spacing,100]]}
  ]),point={};
  const at=(x,z)=>graph.nodes.find(n=>Math.hypot(n.x-x,n.z-z)<.01);
  const ref=(x,z,nx,nz)=>at(x,z).out.find(r=>{
    const e=graph.edges[r>>1],n=graph.nodes[r&1?e.a:e.b];return Math.hypot(n.x-nx,n.z-nz)<.01;
  });
  const junction=x=>({x,z:0,rad:4,nSt:4,signal:false,arms:at(x,0).out.map(r=>{
    const e=graph.edges[r>>1];edgePoint(e,r&1,0,point);
    return {c:'s',d:[point.tx,point.tz],O:[x,0],hw:e.hw,spec:{trim:1,zebra:false},ref:r};
  })});
  const jc=createJunctionControl(graph,{junctions:[junction(0),junction(spacing)]});
  const incoming=ref(-100,0,0,0),connector=ref(0,0,spacing,0),exit=ref(spacing,0,100,0),crossing=ref(spacing,100,spacing,0);
  const vehicle=(approach,next,id)=>{
    const c=jc.controls.get(approach),a={type:'car',e:approach>>1,dir:approach&1,s:c.stop-2.95,
      latCur:1.8,lane:0,lat01:.5,v:2,lim:8,rb:4,audioId:id,stationary:0,
      next:{e:next>>1,dir:next&1,cos:approach===incoming?1:0}};
    edgePoint(graph.edges[a.e],a.dir,a.s,a);a.h=Math.atan2(a.tx,a.tz);return a;
  };
  const a=vehicle(incoming,connector,1),b=vehicle(crossing,exit,2);
  assert.notEqual(jc.controls.get(incoming).j,jc.controls.get(crossing).j);
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity,JSON.stringify({hold:a.holdReason,room:jc.exitRoom(a),chain:jc.routeFor(a)}));
  assert.equal(a.movement.chain.at(-1).ref,exit);
  for(let frame=0;frame<30;frame++){jc.conflicts.beginFrame(0,0);jc.prepare([a,b],.1+frame*.01);jc.limit(b,.1+frame*.01);}
  assert.ok(b.mergeOrders?.some(order=>order.leader===a),'a grant from another controller retains its physical merge priority');
  assert.ok(Number.isFinite(jc.mergeBound(b)),'the follower stops at the swept body frontier before merging');
  Object.assign(a,{e:exit>>1,dir:exit&1,s:40,controlPassed:null,next:null});
  edgePoint(graph.edges[a.e],a.dir,a.s,a);jc.prepare([a,b],1);
  assert.equal(jc.limit(b,1),Infinity,'the other controller admits after the leading body clears');
  assert.equal(jc.mergeBound(b),Infinity,'physical clearance releases the old merge frontier');
});

for(const type of ['bike','car'])test(`${type} body follows actual player-avoidance motion`,()=>{
  const {traffic,a,step,player}=setup(type);
  player.x=-45;player.z=77;player.y=2;
  let moving=0,maximum=0;
  for(let f=0;f<100;f++){
    const x=a.x,z=a.z;step();const dx=a.x-x,dz=a.z-z;
    if(Math.hypot(dx,dz)<=.001)continue;
    const motion=Math.atan2(dx,dz),slip=Math.abs(Math.atan2(Math.sin(a.h-motion),Math.cos(a.h-motion)));
    maximum=Math.max(maximum,slip);moving++;
  }
  assert.ok(moving>20,'the fixture must exercise accepted moving steps');
  assert.ok(maximum<=3.01*Math.PI/180,`heading slip ${maximum*180/Math.PI} degrees`);
  assert.equal(traffic.stats().recovered,0);
});
