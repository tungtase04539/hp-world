import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {setTrafficClock,signalState} from '../../js/traffic_rules.js';
import {crossingHarness,site,approach,walker} from './traffic_cd12e_fixture.mjs';
const {graph,jc}=setup(),j=site(jc,-211,116),arm=approach(graph,jc,j,37859174,1.7691);
const pose=a=>[a.x,a.z,a.h,a.s,a.dir,a.latCur,a.side];
function clock(fn){let now=0;setTrafficClock(()=>now*1000);try{fn(t=>{now=t;});}finally{setTrafficClock(()=>Date.now());}}
for(const [name,osm,heading,side,mouth] of [
 ['zebra west',37859174,1.7691,1,false],['zebra north',633704430,-2.977,1,false],
 ['zebra east',1414670492,-1.3636,-1,false],['mouth west',37859174,1.7691,1,true]
])test(`infeasible ${name}: wait one cycle then turn on the same pavement`,()=>clock(time=>{
 const {ref,c}=approach(graph,jc,j,osm,heading),a=walker(graph,ref,c,{walkV:1.1,lat01:.75,side,mouth}),initial=pose(a),{step}=crossingHarness(graph,jc);
 time(5);assert.equal(step(a,.05),true);assert.equal(a.v,0);
 time(64.95);step(a,.05);assert.deepEqual(pose(a),initial);assert.ok(!a.retire?.anchor);
 time(65.05);step(a,.05);assert.ok(a.retire?.anchor,'BASE waits forever at an infeasible window');
 assert.deepEqual([a.x,a.z],[initial[0],initial[1]]);assert.equal(a.dir,initial[4]^1);assert.equal(a.latCur,-initial[5]);assert.equal(a.side,-initial[6]);
 assert.equal(a.s,graph.edges[a.e].L-initial[3]);assert.equal(a.crossing,null);assert.ok(!a.mouthCross);assert.equal(jc.state.get(j).pedestrians.has(a),false);
 assert.ok(a.retire.end-a.s<=40);assert.ok(a.retire.end<=graph.edges[a.e].L-8);
}));
test('feasible walker crosses on the first BASE-admissible tick',()=>clock(time=>{
 const a=walker(graph,arm.ref,arm.c,{walkV:1.6,lat01:.55}),need=2*Math.abs(a.latCur)/a.walkV+1,{step}=crossingHarness(graph,jc);
 let first=null;
 for(let f=0;f<1200;f++){const t=f*.05,p=signalState(arm.c,t);if(p.walk&&p.walkRemaining>=need&&!jc.ownersTowards(arm.c,arm.c.a)){first=t;break;}}
 assert.notEqual(first,null);
 try{for(let f=0;f<=Math.round(first*20);f++){time(f*.05);step(a,.05);assert.equal(a.retire,undefined);assert.equal(!!a.crossing,f===Math.round(first*20));}}
 finally{jc.state.get(j).pedestrians.delete(a);}
}));
test('ownersTowards alone never retires a feasible walker after three cycles',()=>clock(time=>{
 const old=jc.ownersTowards;jc.ownersTowards=()=>true;
 try{const a=walker(graph,arm.ref,arm.c,{walkV:1.6,lat01:.55}),{step}=crossingHarness(graph,jc);for(let f=0;f<=3600;f++){time(f*.05);step(a,.05);}assert.equal(a.retire,undefined);assert.equal(a.v,0);}
 finally{jc.ownersTowards=old;}
}));
for(const C of [72,84])test(`cycle ${C} has a sixty-second wait cap`,()=>clock(time=>{
 const old=arm.c.plan;arm.c.plan={...old,C,walk:[[C-12,C]]};
 try{const a=walker(graph,arm.ref,arm.c,{lat01:.75}),{step}=crossingHarness(graph,jc);step(a,.05);time(59.95);step(a,.05);assert.ok(!a.retire?.anchor);time(60.05);step(a,.05);assert.ok(a.retire?.anchor);}
 finally{arm.c.plan=old;}
}));
test('missing/invalid raw plan uses the returned DEFAULT_PLAN with no window',()=>clock(time=>{
 const old=arm.c.plan;arm.c.plan={C:84,walk:[[0,80]],phases:[]};
 try{const a=walker(graph,arm.ref,arm.c,{walkV:1.6,lat01:.55}),{step}=crossingHarness(graph,jc);step(a,.05);time(60.05);step(a,.05);assert.ok(a.retire?.anchor);}
 finally{arm.c.plan=old;}
}));
test('wrapped walk window keeps feasible waits out of retirement',()=>clock(time=>{
 const old=arm.c.plan,owners=jc.ownersTowards;arm.c.plan={...old,walk:[[55,10]]};jc.ownersTowards=()=>true;
 try{const a=walker(graph,arm.ref,arm.c,{lat01:.75}),{step}=crossingHarness(graph,jc);step(a,.05);time(180);step(a,.05);assert.equal(a.retire,undefined);}
 finally{arm.c.plan=old;jc.ownersTowards=owners;}
}));
test('walkerLimit reads the anchor and preserves blocker identity',()=>{
 const R={x:0,z:5,h:Math.PI/2,e:0,dir:0,s:1,inW:true},moved={type:'walk',x:100,z:100,h:0,v:1.1,retire:{anchor:R}},frozen={type:'walk',...R,v:0};
 const key=(4096)*8192+4096,run=b=>{const a={type:'bike',x:0,z:0,h:0,v:4},h=crossingHarness(graph,jc,{wmap:new Map([[key,[b]]])});return {lim:h.limit(a),blocker:a.kinematicBlocker};};
 const a=run(moved),b=run(frozen);assert.equal(a.lim,b.lim);assert.equal(a.blocker,moved);assert.equal(b.blocker,frozen);
});
test('exit respects player speed limit and vanishes at a footprint',()=>clock(time=>{
 let blocked=false;const {step,advance}=crossingHarness(graph,jc,{fp:{blocked:()=>blocked}}),a=walker(graph,arm.ref,arm.c,{lat01:.75});
 step(a,.05);time(60.05);step(a,.05);assert.ok(a.retire?.anchor);
 const s=a.s;a.lim=0;advance(a,.05);assert.equal(a.s,s);assert.equal(a.v,0);
 a.lim=.4;advance(a,.05);assert.ok(Math.abs(a.s-s-.02)<1e-10);assert.equal(a.v,.4);
 blocked=true;advance(a,.05);assert.equal(a.retire.end,-1);assert.equal(Number.isFinite(a.y),false);
}));
