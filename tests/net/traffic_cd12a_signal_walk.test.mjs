import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {setTrafficClock,signalState} from '../../js/traffic_rules.js';
import {crossingHarness,site,approach,walker} from '../../tools/qa/cd10/cd12a_fixture.mjs';
const {graph,jc}=setup(),j=site(jc,-211,116),step=crossingHarness(graph,jc);
const arm=approach(graph,jc,j,37859174,1.7691);

test('real single-phase signal has a 12-second window shorter than the slow outer-pavement crossing',()=>{
  const a=walker(graph,arm.ref,arm.c,{walkV:1.1,lat01:.75});
  const p=arm.c.plan,w=p.walk[arm.c.phase],W=((w[1]-w[0])%p.C+p.C)%p.C;
  assert.equal(W,12);assert.ok(2*Math.abs(a.latCur)/a.walkV+1>W);
  assert.ok(Math.hypot(j.x+211,j.z-116)<1);
});
for(const [name,osm,heading,side,mouth]of [
  ['zebra outer pavement',37859174,1.7691,1,false],
  ['opposite zebra',1414670492,-1.3636,-1,false],
  ['mouth from west',37859174,1.7691,1,true],
  ['mouth from east',1414670492,-1.3636,-1,true],
])test(`impossible ${name} releases within 61 seconds without entering a crossing`,()=>{
  const {ref,c}=approach(graph,jc,j,osm,heading),a=walker(graph,ref,c,{mouth,side,walkV:1.1,lat01:.75});
  a.audioId=42;
  const initial={x:a.x,z:a.z,side:a.side,dir:a.dir,lat:a.latCur,walkV:a.walkV};
  let now=0,released=null;setTrafficClock(()=>now*1000);
  try{
    for(let f=0;f<=1220;f++){
      now=f*.05;
      if(!step(a,.05)){released=now;break;}
    }
    assert.ok(released!==null,'BASE waits forever because need exceeds W=12');
    assert.ok(released<=61);
    assert.equal(a.crossing,null);assert.equal(a.mouthCross,undefined);
    assert.equal(jc.state.get(j).pedestrians.has(a),false);
    assert.equal(a.x,initial.x);assert.equal(a.z,initial.z);
    assert.equal(a.side,initial.side);assert.equal(a.dir,initial.dir);
    assert.equal(a.latCur,initial.lat);assert.equal(a.walkV,initial.walkV);
    if(mouth)assert.ok(a.next.turn*a.side>.5,'follow the connected same-side pavement');
    assert.ok(a.walkSeed!=null,'only a released impossible-window walker gets a private stream');
  }finally{setTrafficClock(()=>Date.now());}
});

test('a feasible red-light wait retains its original RNG and route state',()=>{
  const a=walker(graph,arm.ref,arm.c,{walkV:1.6,lat01:.55});
  let now=0;setTrafficClock(()=>now*1000);
  try{
    assert.ok(2*Math.abs(a.latCur)/a.walkV+1<=12);
    assert.equal(signalState(arm.c).walk,false);
    assert.equal(step(a,.05),true);assert.equal(a.v,0);
    assert.equal(a.walkSeed,undefined);assert.equal(a.crossDone,false);
    now=48-arm.c.plan.off+.05;
    assert.equal(step(a,.05),true);assert.ok(a.crossing);
    assert.equal(a.walkSeed,undefined);
  }finally{jc.state.get(j).pedestrians.delete(a);setTrafficClock(()=>Date.now());}
});

test('an already released walker does not reserve a later mouth or change its physical pavement when returning',()=>{
  const court=site(jc,670.1,24.9),{ref,c}=approach(graph,jc,court,1529542322,-.862);
  const a=walker(graph,ref,c,{mouth:true,side:1,walkV:1.1,lat01:.7});
  a.walkSeed=1234;a.rb=Math.min(a.rb,graph.edges[a.e].L*.4,graph.edges[a.next.e].L*.4);a.s=graph.edges[a.e].L-a.rb-1;
  const initial={x:a.x,z:a.z,dir:a.dir,lat:a.latCur,seed:a.walkSeed};
  const safe=jc.safeToCross;jc.safeToCross=()=>true;setTrafficClock(()=>120000);
  try{
    assert.equal(step(a,.05),true);
    assert.equal(a.dir,initial.dir^1);assert.equal(a.x,initial.x);assert.equal(a.z,initial.z);
    assert.equal(a.latCur,-initial.lat);assert.equal(a.walkSeed,initial.seed);
    assert.equal(a.mouthCross,undefined);assert.equal(jc.state.get(court).pedestrians.has(a),false);
  }finally{jc.safeToCross=safe;setTrafficClock(()=>Date.now());}
});
