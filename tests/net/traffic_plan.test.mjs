import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadNet } from '../../js/roadnet.js';
import { ROADS_DT } from '../../js/mapdata.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../../js/roadmarks.js';
import { signalState, poleAspects, nextSignalTick } from '../../js/traffic_rules.js';
import {coordinateSignals, corridorPass} from '../../js/signal_corridors.js';
import { createTraffic } from '../../js/traffic.js';
import { Scene } from 'three';

const deps = { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE };
const net = buildRoadNet(ROADS_DT, deps);

test('single-phase walk lasts twelve seconds and lamp ticks hit exact boundaries',()=>{
  for(const j of net.junctions.filter(j=>j.signal&&j.plan.phases.length===1)){
    assert.equal(j.plan.walk[0][1]-j.plan.walk[0][0],12);
    assert.equal(j.plan.phases[0].g+5+12,j.plan.C);
  }
  const s={phase:0,plan:{C:60,off:0,amber:3,phases:[{g0:0,g:25},{g0:30,g:25}],walk:[]}};
  for(const boundary of [25,28,30,55,58,60]){
    assert.ok(Math.abs(nextSignalTick([s],boundary-.01)-boundary)<1e-8);
  }
  assert.equal(nextSignalTick([s],12),12.25);
});

test('corridors preserve natural cycles, optimise both directions and retain hash fallback',()=>{
  function junction(x,C,g=25){
    const arms=[{c:'s',d:[1,0],ri:0,ph:0,inbound:true,lanesIn:1},{c:'s',d:[-1,0],ri:0,ph:0,inbound:true,lanesIn:1}];
    return {x,z:0,arms,plan:{C,off:4.3,phases:[{g0:0,g,arms},{g0:g+5,g,arms}],walk:[]}};
  }
  const roads=[{name:'Test corridor'}],a=junction(0,60),b=junction(240,72,31);
  coordinateSignals([a,b],[],roads);assert.equal(a.plan.C,60);assert.equal(b.plan.C,72);assert.equal(b.plan.off,4.3);
  const c=junction(240,60);coordinateSignals([a,c],[],roads);
  assert.ok(corridorPass(a.plan,0,c.plan,0,240)>=.25);
  assert.ok(corridorPass(c.plan,0,a.plan,0,240)>=.25);
  const d=junction(0,60,12),e=junction(120,60,12);coordinateSignals([d,e],[],roads);
  assert.equal(e.plan.corridor.fallback,true);assert.equal(e.plan.off,4.3);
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
