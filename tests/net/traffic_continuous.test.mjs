import test from 'node:test';
import assert from 'node:assert/strict';
import {safetyStep,conflictingGreenSeconds,metricMovement} from '../../tools/qa/traffic_safety_metrics.mjs';
import {vehicleOverlap,directionAllowed,setTrafficClock} from '../../js/traffic_rules.js';
import {setup} from './traffic_sim_fixture.mjs';
import {laneTurnPoint} from '../../js/traffic_path.js';

test('continuous safety counts a transient overlap between one-second samples',()=>{
  const memory={},rules={vehicleOverlap,directionAllowed},edges=[{oneway:1}];
  const a={type:'bike',audioId:1,e:0,dir:0,x:0,z:0,h:0},b={...a,audioId:2,x:10};
  assert.equal(safetyStep(memory,[a,b],edges,rules).events,0);
  b.x=.1;
  assert.equal(safetyStep(memory,[a,b],edges,rules).events,1);
  assert.equal(safetyStep(memory,[a,b],edges,rules).events,0);
  b.x=10;b.dir=1;
  const result=safetyStep(memory,[a,b],edges,rules);
  assert.equal(result.overlap,0);assert.equal(result.wrongEvents,1);
});

test('D3 uses trajectory conflicts, the two-second boundary and the current green',()=>{
  const own={},other={},control={},base={duration:2.05,dt:.05,movement:own,phaseMovements:[[control,[other]]],conflict:(a,b)=>a===own&&b===other,green:c=>c===control};
  assert.equal(conflictingGreenSeconds(base),.05);
  assert.equal(conflictingGreenSeconds({...base,duration:2}),0);
  assert.equal(conflictingGreenSeconds({...base,conflict:()=>false}),0);
  assert.equal(conflictingGreenSeconds({...base,green:()=>false}),0);
});

test('D3 observes the current turn after a previous grant is released',()=>{
  const a={e:10,dir:1,next:{e:11,dir:0},movement:{active:false,approach:2,next:4,e:1,dir:0}};
  assert.deepEqual(metricMovement(a,21),{approach:21,e:10,dir:1,next:22,nextE:11,nextDir:0});
  assert.deepEqual(metricMovement(a,18),{approach:18,e:9,dir:0,next:21,nextE:10,nextDir:1});
  a.movement.active=true;
  assert.equal(metricMovement(a,21),a.movement);
  a.movement={active:true,e:10,dir:1,next:11,nextDir:0};
  assert.deepEqual(metricMovement(a,18),{approach:21,e:10,dir:1,next:22,nextE:11,nextDir:0});
});

test('two bikes following into the same U-turn keep swept-body clearance at every step',()=>{
  let now=0;setTrafficClock(()=>now*1000);
  try{
    const {traffic,a,step}=setup('bike'),e=traffic.graph.edges[0];
    Object.assign(a,{s:e.L-18,latCur:2,routeLane:null,lane:0,rb:6,next:{e:0,dir:1,cos:-1,side:0,lane:0,offset:0},x:-18,z:74,h:Math.PI/2,v:3,lim:8});
    const b={...a,audioId:9999,s:e.L-5,rollback:null,next:{...a.next},v:3,lim:8,progressAt:0,progressS:e.L-5};
    const p={},q={};laneTurnPoint(e,0,e,1,-5,6,2,2,p);laneTurnPoint(e,0,e,1,-4.95,6,2,2,q);
    Object.assign(b,{x:p.x,z:p.z,h:Math.atan2(q.x-p.x,q.z-p.z)});
    for(let frame=0;frame<200;frame++){now=frame*.05;step(undefined,[b]);assert.equal(vehicleOverlap(a,b),false,`step ${frame}`);}
    assert.ok(b.dir===1||b.s>e.L-5,'the leader can clear its turn');
  }finally{setTrafficClock(()=>Date.now());}
});
