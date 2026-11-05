import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTables } from './harness.mjs';

const api = () => import('../../js/shared/v2/jobs/transport/common.js');
const table = () => loadTables(undefined, ['jobs_transport']).jobs_transport;
const task = (v = 5) => ({ jobId: 'xe_om', vehicleKind: 'motorbike',
  initialObservation: { atMs: 0, x: 0, z: 0, h: 0, v },
  route: { points: [[0, 0], [0, 100]], roadIds: [], distanceM: 100 }, potholes: [], weather: { rain: false } });
const samples = (v = 5, count = 4) => Array.from({ length: count }, (_, i) => ({
  atMs: (i + 1) * 334, reactionMs: 334, kind: 'tel', payload: { x: 0, z: v * (i + 1) * .334, v, h: 0 },
}));

test('G5a boundary: absent or malformed stored evidence fails without changing caller inputs', async () => {
  const { telemetryMetrics } = await api(), config = table(), events = samples();
  for (const j of [null, {}, { ...task(), loaded: 'false' }, { ...task(), initialObservation: { ...task().initialObservation, x: Infinity } },
    { ...task(), vehicleKind: 'unknown' }, { ...task(), potholes: [{ id: 'p', x: 0, z: 2, radiusM: -1 }] },
    { ...task(), parking: { x: 0, z: 0, h: NaN } }]) {
    assert.equal(telemetryMetrics(events, j, config).ok, false);
  }
  const before = structuredClone({ config, events });
  const good = telemetryMetrics(events, task(), config);
  assert.equal(good.ok, true);
  assert.deepEqual({ config, events }, before);
  assert.equal(Object.isFrozen(config.defaults), false);
  assert.equal(Object.isFrozen(events[0].payload), false);
  assert.ok(Object.isFrozen(good.metrics.finalPosition));
});

test('G5a boundary: sustained 1.15x movement is accepted and 1.5x is rejected for new wire classes', async () => {
  const { telemetryMetrics } = await api(), config = table();
  for (const [vehicleKind, vmax] of [['ba_gac', 11.1], ['small_truck', 13.89], ['container_tractor', 13.89]]) {
    for (const [factor, ok] of [[1, true], [1.15, true], [1.5, false]]) {
      const v = vmax * factor, j = { ...task(v), vehicleKind };
      assert.equal(telemetryMetrics(samples(v), j, config).ok, ok, `${vehicleKind} ${factor}`);
    }
  }
});

test('G5a boundary: duplicate hand, stamp, hitch, tie and meter transitions cannot mint evidence', async () => {
  const { telemetryMetrics } = await api(), config = table();
  for (const [kind, payload] of [['hand', { targetId: 'p', item: 'helmet', action: 'give' }], ['stamp', {}],
    ['hitch', { action: 'attach' }], ['tie', { strapId: 's', action: 'tighten' }], ['meter', { on: true }]]) {
    const beats = [1500, 1700].map(atMs => ({ atMs, reactionMs: 150, kind, payload: { ...payload } }));
    assert.equal(telemetryMetrics([...samples(), ...beats], task(), config).ok, false, kind);
  }
  const forged = samples(0); forged[1].payload.h = Math.PI / 2;
  assert.equal(telemetryMetrics(forged, task(0), config).ok, false, 'stationary heading spoof');
});

test('G5a boundary: trailer replay is synchronous, immutable and requires an observed parking pose', async () => {
  const { validateTransportEvents } = await api(), config = table(), events = samples(0);
  for (const e of events) e.payload.a = 0;
  const j = { ...task(0), vehicleKind: 'container_tractor', trailer: { lengthM: 9.51 }, parking: { x: 0, z: 0, h: 0 } };
  const context = { table: config, position: { x: 0, z: 0 } };
  for (const replayTrailer of [() => { throw Error('solver unavailable'); }, async () => ({ ok: true }), async () => { throw Error('async adapter'); }, () => ({ ok: true, samples: [] })]) {
    assert.equal(validateTransportEvents(events, j, { ...context, replayTrailer }).ok, false);
  }
  const replayTrailer = (observations, stored) => {
    assert.ok(Object.isFrozen(stored.trailer)); assert.ok(Object.isFrozen(observations[0]));
    return { ok: true, samples: observations.map(o => ({ x: o.x, z: o.z, h: o.h, a: 0 })), parkingPose: { x: 0, z: 0, h: 0, a: 0 } };
  };
  const result = validateTransportEvents(events, j, { ...context, replayTrailer });
  assert.equal(result.ok, true); assert.equal(result.metrics.park.verified, true); assert.equal(result.metrics.park.grade, 'perfect');
  assert.equal(Object.isFrozen(j.trailer), false); assert.equal(Object.isFrozen(events), false);
  const rotated = structuredClone(events); rotated[0].payload.a = 2 * Math.PI;
  assert.equal(validateTransportEvents(rotated, j, { ...context, replayTrailer }).code, 'replay_mismatch', 'a hitch angle is bounded, not a cyclic heading');
});
