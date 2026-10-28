import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadNet } from '../../js/roadnet.js';
import { ROADS_DT } from '../../js/mapdata.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../../js/roadmarks.js';
import { signalState, poleAspects } from '../../js/traffic_rules.js';

const deps = { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE };
const net = buildRoadNet(ROADS_DT, deps);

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
