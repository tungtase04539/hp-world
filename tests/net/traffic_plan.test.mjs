import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadNet } from '../../js/roadnet.js';
import { ROADS_DT } from '../../js/mapdata.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../../js/roadmarks.js';
import { signalState, poleAspects } from '../../js/traffic_rules.js';
import { buildRoadGraph } from '../../js/roadgraph.js';
import { createJunctionControl } from '../../js/traffic_control.js';
import { ROAD_TOP } from '../../js/xsection.js';

const deps = { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE };
const net = buildRoadNet(ROADS_DT, deps);

test('every legal signal inbound edge has a control (strict S2 acceptance)',()=>{
  const graph=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2+ROAD_TOP});
  const control=createJunctionControl(graph,net);
  const missing=control.uncontrolledApproaches().map(({ei,dir,j})=>({road:graph.edges[ei].name,dir,junction:[j.x,j.z]}));
  assert.deepEqual(missing,[],'legal inbound traffic must never bypass a signal');
});

test('published signal plans are deterministic, bounded, and conflict-free', () => {
  const signals = net.junctions.filter(j => j.signal);
  assert.ok(signals.length > 0);
  for (const j of signals) {
    assert.ok(j.plan && j.plan.C >= 60 && j.plan.C <= 84);
    assert.ok(j.plan.phases.length >= 1 && j.plan.phases.length <= 3);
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
    }
  }
});

test('plans are stable across two road network builds', () => {
  const again = buildRoadNet(ROADS_DT, deps);
  const shape = n => n.junctions.filter(j => j.signal).map(j => [j.x, j.z, j.plan.C, j.plan.off, j.plan.phases.map(p => [p.g0, p.g])]);
  assert.deepEqual(shape(net), shape(again));
});


test('every real phase has bounded red, 3s amber, 2s clearance, a safe walk window and exact countdown',()=>{
  for(const j of net.junctions.filter(j=>j.signal)) {
    for(let phase=0;phase<j.plan.phases.length;phase++) {
      const p=j.plan.phases[phase],s={plan:j.plan,phase},C=j.plan.C;
      assert.ok(p.g>=12);assert.ok(C-p.g-3<=55);
      for(let i=0;i<2*C*20;i++) {
        const t=i/20-j.plan.off,d=((i/20-p.g0)%C+C)%C,st=signalState(s,t),aspect=poleAspects(s,t);
        const expected=d<p.g?2:d<p.g+3?1:0;
        assert.equal(st.vehicle,expected);
        assert.ok(Math.abs(st.remaining-(expected===2?p.g-d:expected===1?p.g+3-d:C-d))<1e-7);
        assert.equal(aspect.digits,Math.ceil(st.remaining));assert.equal(aspect.hi,aspect.lo);
        if(st.walk){assert.equal(st.vehicle,0);assert.ok(C-d>=5-1e-7);}
      }
      const next=j.plan.phases[(phase+1)%j.plan.phases.length];
      const intergreen=(next.g0-p.g0-p.g+C)%C;
      assert.ok(intergreen>=5-1e-7,'3s amber plus 2s all-red');
    }
    for(const a of j.arms.filter(a=>a.inbound))for(const b of j.arms.filter(b=>b.inbound)) {
      const cosine=a.dx*b.dx+a.dz*b.dz;
      if(cosine<-.8)assert.equal(a.ph,b.ph,'opposite approaches share green');
      if(Math.abs(cosine)<.5)assert.notEqual(a.ph,b.ph,'crossing approaches never share green');
    }
  }
});
