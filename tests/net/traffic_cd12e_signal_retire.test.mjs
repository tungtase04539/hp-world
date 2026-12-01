import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {setTrafficClock,signalState} from '../../js/traffic_rules.js';
import {crossingHarness,walkerLimitHarness,site,approach,walker,hk} from './traffic_cd12e_fixture.mjs';
const {graph,jc}=setup(),j=site(jc,-211,116),harness=crossingHarness(graph,jc);
const arm=approach(graph,jc,j,37859174,1.7691);
const pose=a=>[a.x,a.z,a.h,a.e,a.dir,a.s,a.side,a.latCur];
let now=0;setTrafficClock(()=>now*1000);
for(const [name,osm,heading,side,mouth] of [
  ['zebra north',37859174,1.7691,1,false],
  ['zebra west',633704430,-2.977,1,false],
  ['zebra south',1414670492,-1.3636,-1,false],
  ['mouth',37859174,1.7691,1,true],
])test(`infeasible ${name}: wait one capped cycle, turn on the same pavement, retire`,()=>{
  const {ref,c}=approach(graph,jc,j,osm,heading),a=walker(graph,ref,c,{mouth,side});
  const initial=pose(a);now=10;
  assert.equal(harness.cross(a,.05),true);
  now=69.95;assert.equal(harness.cross(a,.05),true);assert.equal(a.v,0);assert.deepEqual(pose(a),initial);
  now=70.05;assert.equal(harness.cross(a,.05),true);
  assert.ok(a.retire?.anchor,'BASE leaves an impossible-window walker frozen forever');
  assert.deepEqual([a.x,a.z,a.e],[initial[0],initial[1],initial[3]]);
  assert.equal(a.dir,initial[4]^1);assert.equal(a.side,-initial[6]);assert.equal(a.latCur,-initial[7]);
  assert.equal(a.s,graph.edges[a.e].L-initial[5]);
  assert.equal(a.crossing,null);assert.equal(a.mouthCross,undefined);assert.equal(a.next,null);
  assert.equal(jc.state.get(j).pedestrians.has(a),false);
  const start=a.s;harness.exit(a,.05);
  assert.ok(a.s>start);assert.ok(a.retire.end-start<=40);assert.ok(a.retire.end<=graph.edges[a.e].L-8);
});
test('feasible walker crosses on exactly the first BASE admission tick and is never marked',()=>{
  const a=walker(graph,arm.ref,arm.c,{walkV:1.6,lat01:.55});
  const need=2*Math.abs(a.latCur)/a.walkV+1;
  let expected=null,actual=null;
  for(let f=0;f<1200;f++){
    now=f*.05;const p=signalState(arm.c);
    if(p.walk&&p.walkRemaining>=need&&!jc.ownersTowards(arm.c,arm.c.a))expected??=now;
    harness.cross(a,.05);assert.equal(a.retire,undefined);
    if(a.crossing){actual=now;break;}
  }
  assert.notEqual(expected,null);assert.equal(actual,expected);jc.state.get(j).pedestrians.delete(a);
});
test('ownersTowards alone cannot retire a feasible walker over three cycles',()=>{
  const a=walker(graph,arm.ref,arm.c,{walkV:1.6,lat01:.55}),old=jc.ownersTowards;jc.ownersTowards=()=>true;
  try{for(let f=0;f<=3600;f++){now=f*.05;harness.cross(a,.05);assert.equal(a.retire,undefined);assert.equal(a.crossing,null);}}
  finally{jc.ownersTowards=old;}
});
test('walkerLimit reads the frozen anchor and retains the blocker identity',()=>{
  const anchor={x:0,z:4,h:0,inW:true},frozen={type:'walk',...anchor,v:0},moved={type:'walk',x:50,z:50,h:2,v:1.1,retire:{anchor}};
  const evaluate=b=>{const a={type:'bike',x:0,z:0,h:0,v:4};const lim=walkerLimitHarness(new Map([[hk(0,4),[b]]]))(a);return {a,lim};};
  const base=evaluate(frozen),after=evaluate(moved);
  assert.ok(base.lim<1e9);assert.equal(after.lim,base.lim);assert.equal(after.a.kinematicBlocker,moved);assert.equal(base.a.kinematicBlocker,frozen);
});
test('72/84-second plans, wrapped windows and DEFAULT_PLAN use the same 60-second cap',()=>{
  const old=arm.c.plan;
  try{for(const plan of [{C:72,off:0,phases:[{g0:0,g:50}],walk:[[68,8]]},{C:84,off:0,phases:[{g0:0,g:60}],walk:[[80,8]]},undefined]){
    arm.c.plan=plan;const a=walker(graph,arm.ref,arm.c);now=0;harness.cross(a,.05);
    now=59.95;harness.cross(a,.05);assert.ok(!a.retire?.anchor);
    now=60.05;harness.cross(a,.05);assert.ok(a.retire?.anchor,'all infeasible plans retire by 60.05 s');
  }}finally{arm.c.plan=old;}
});
test('retired exit obeys player speed limit and vanishes before a footprint or vehicle',()=>{
  const a=walker(graph,arm.ref,arm.c);now=0;harness.cross(a,.05);now=60.05;harness.cross(a,.05);
  assert.ok(a.retire?.anchor);const start=pose(a);a.lim=0;harness.exit(a,.05);assert.deepEqual(pose(a),start);assert.equal(a.v,0);
  a.lim=.4;const s=a.s;harness.exit(a,.05);assert.equal(a.s,s+.02);assert.equal(a.v,.4);
  const x=a.x,z=a.z;
  crossingHarness(graph,jc,{fp:{blocked:()=>true}}).exit(a,.05);
  assert.equal(a.retire.end,-1);assert.equal(a.x,x);assert.equal(a.z,z);assert.equal(a.v,0);assert.ok(!Number.isFinite(a.y));
  assert.equal(a.retire.inViewVanishes,1);
  const b=walker(graph,arm.ref,arm.c);now=0;harness.cross(b,.05);now=60.05;harness.cross(b,.05);
  const vehicle={type:'bike',x:b.x,z:b.z,h:0,v:5};
  crossingHarness(graph,jc,{hmap:new Map([[hk(b.x,b.z),[vehicle]]])}).exit(b,.05);
  assert.equal(b.retire.end,-1);assert.ok(!Number.isFinite(b.y));
});
