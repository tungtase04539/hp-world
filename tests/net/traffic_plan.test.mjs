import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadNet } from '../../js/roadnet.js';
import { ROADS_DT } from '../../js/mapdata.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../../js/roadmarks.js';
import { signalState, poleAspects } from '../../js/traffic_rules.js';
import { createTraffic } from '../../js/traffic.js';
import { Scene } from 'three';
import {corridorPass,coordinateSignals} from '../../js/signal_corridors.js';

const deps = { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE };
const net = buildRoadNet(ROADS_DT, deps);

test('one-phase walk is a full twelve seconds and coordinated cycles stay natural',()=>{
  let single=0;
  for(const j of net.junctions.filter(j=>j.signal)) {
    if(j.plan.phases.length===1){single++;assert.equal(j.plan.walk[0][1]-j.plan.walk[0][0],12);assert.equal(j.plan.phases[0].g,j.plan.C-17);}
    const c=j.plan.coordination;if(!c)continue;
    const p=net.junctions.find(p=>p.x===c.x&&p.z===c.z);assert.equal(j.plan.C,p.plan.C);
    if(c.optimized){assert.ok(corridorPass(p.plan,c.parentPhase,j.plan,c.phase,c.distance)>=.25);assert.ok(corridorPass(j.plan,c.phase,p.plan,c.parentPhase,c.distance)>=.25);}
  }assert.ok(single>0);
});

test('corridors retain unequal natural cycles and keep hash offsets when the floor is infeasible',()=>{
  const pair=(C=84)=>[0,168].map((x,i)=>({x,z:0,arms:[{c:'p',ri:0,d:[i?-1:1,0],ph:0,inbound:true,lanesIn:1}],
    plan:{C:i?C:84,off:i?29:13,phases:[{g0:0,g:12},{g0:17,g:62}],walk:[]}}));
  const unequal=pair(60);coordinateSignals(unequal,[],[{name:'Synthetic corridor'}]);
  assert.deepEqual(unequal.map(j=>[j.plan.C,j.plan.off]),[[84,13],[60,29]]);
  assert.ok(unequal.every(j=>!j.plan.coordination));
  const infeasible=pair();coordinateSignals(infeasible,[],[{name:'Synthetic corridor'}]);
  assert.equal(infeasible[1].plan.off,29);assert.equal(infeasible[1].plan.coordination.optimized,false);
});

test('published signal plans are deterministic, bounded, and conflict-free', () => {
  const signals = net.junctions.filter(j => j.signal);
  assert.ok(signals.length > 0);
  for (const j of signals) {
    assert.ok(j.plan && j.plan.C >= 60 && j.plan.C <= 84);
    assert.ok(j.plan.phases.length >= 1 && j.plan.phases.length <= 3);
    const inbound=j.arms.filter(a=>a.inbound);
    for(let i=0;i<inbound.length;i++)for(let k=i+1;k<inbound.length;k++){
      const a=inbound[i],b=inbound[k],dot=a.dx*b.dx+a.dz*b.dz;
      if(Math.abs(dot)<.5)assert.notEqual(a.ph,b.ph,`crossing arms share green at ${j.x},${j.z}`);
      if(dot<-.8)assert.equal(a.ph,b.ph,`opposite arms split at ${j.x},${j.z}`);
    }
    for(const p of j.plan.phases){assert.ok(p.g>=12);assert.ok(j.plan.C-p.g-3<=55);}
    assert.ok(j.plan.C-j.plan.phases.reduce((s,p)=>s+p.g,0)<=(j.plan.phases.length===1?17:5*j.plan.phases.length));
    for (const a of j.arms.filter(a => a.inbound)) {
      const st = signalState({ phase: a.ph, plan: j.plan, jx: j.x, jz: j.z }, j.plan.off);
      const pole = poleAspects({ phase: a.ph, plan: j.plan, jx: j.x, jz: j.z }, j.plan.off);
      assert.equal(st.vehicle, pole.hi);
      assert.equal(pole.hi, pole.lo);
      assert.ok(pole.digits >= 1);
    }
    for (let t = 0; t < j.plan.C; t += .05) {
      const active = j.plan.phases.filter((p, i) => signalState({ phase: i, plan: j.plan }, t).vehicle > 0);
      assert.ok(active.length <= 1, `conflicting green at ${j.x},${j.z},${t}`);
      j.plan.phases.forEach((p,i)=>{
        const s={phase:i,plan:j.plan},st=signalState(s,t);
        if(st.walk)assert.equal(st.vehicle,0,'walk never overlaps own green or amber');
        if(st.vehicle===2&&Math.abs(st.remaining-p.g)<.026)for(let d=.05;d<2;d+=.05)assert.ok(j.plan.phases.every((_,k)=>signalState({phase:k,plan:j.plan},t-d).vehicle===0),'all-red before next green');
        if(st.vehicle===1)assert.ok(st.remaining<=3+.001);
      });
    }
  }
});

test('plans are stable across two road network builds', () => {
  const again = buildRoadNet(ROADS_DT, deps);
  const shape = n => n.junctions.filter(j => j.signal).map(j => [j.x, j.z, j.plan.C, j.plan.off, j.plan.phases.map(p => [p.g0, p.g])]);
  assert.deepEqual(shape(net), shape(again));
});

test('real graph splits DBP/HVT at its signal and every legal inbound has authority',()=>{
  const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  assert.deepEqual(traffic.junctionControl.uncontrolledApproaches(),[]);
  const node=traffic.graph.nodes.find(n=>Math.hypot(n.x+48,n.z+460.4)<2);
  assert.ok(node,'DBP existing interior vertex must be a graph node');
  assert.ok(node.out.length>=2);
  for(const pole of net.signals){
    const matches=[...traffic.junctionControl.controls.values()].filter(c=>c.jx===pole.jx&&c.jz===pole.jz&&c.a.d[0]*pole.dx+c.a.d[1]*pole.dz>.999);
    assert.ok(matches.length,`pole lacks its control at ${pole.jx},${pole.jz}`);
    for(const c of matches){assert.equal(c.plan,pole.plan);assert.equal(c.phase,pole.phase);}
  }
  // Pedestrians may walk toward a signal on an exit-only vehicle arm.
  // This must not invent a legal inbound vehicle movement or a vehicle pole.
  const outbound=[...traffic.junctionControl.walkControls].filter(([ref,c])=>c.j.signal&&c.a.inbound===false&&!traffic.junctionControl.controls.has(ref));
  assert.ok(outbound.length>0);
});
