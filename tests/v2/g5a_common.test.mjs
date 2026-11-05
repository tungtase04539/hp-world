import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTables, seededRandom, runTask, replayLog } from './harness.mjs';
import { definePlugin, scoreLog } from '../../js/shared/v2/jobs_api.js';
import { freezeData } from '../../js/shared/v2/econ.js';
import { SPEED } from '../../js/shared/constants.js';

const common = () => import('../../js/shared/v2/jobs/transport/common.js');
const table = () => loadTables(undefined, ['jobs_transport']).jobs_transport;
const tel = (atMs, x, z, v = 5, h = 0, reactionMs = 1000, a) => ({ atMs, reactionMs, kind: 'tel', payload: { x, z, v, h, ...(a === undefined ? {} : { a }) } });
const task = (extra = {}) => ({ jobId: 'xe_om', vehicleKind: 'motorbike', initialObservation: { atMs: 0, x: 0, z: 0, v: 5, h: 0 },
  route: { points: [[0, 0], [0, 2000]], roadIds: [], distanceM: 10 }, potholes: [], weather: { rain: false }, ...extra });
const line = () => [tel(1000, 0, 5), tel(2000, 0, 10)];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

test('G5a regression: fixed swept telemetry derives braking, lean and a pothole through common.js', async () => {
  const { telemetryMetrics } = await common();
  const t = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 10, h: -.3 }, potholes: [{ id: 'hole.1', x: 0, z: 4, radiusM: .25 }] });
  const events = [tel(1000, 0, 10 * Math.cos(.3), 10, .3), tel(2000, 5 * Math.sin(.3), 15 * Math.cos(.3), 0, .3)];
  const before = structuredClone({ t, events }); freezeData(t); freezeData(events);
  const result = telemetryMetrics(events, t, freezeData(table()));
  assert.equal(result.ok, true, JSON.stringify(result));
  near(result.metrics.maxDecelMps2, 10);
  near(result.metrics.maxLeanDeg, Math.atan(6 / 9.81) * 180 / Math.PI);
  assert.equal(result.metrics.hardBrakes, 1); assert.equal(result.metrics.hardCorners, 1);
  assert.deepEqual(result.metrics.potholeHits.map(h => h.id), ['hole.1']);
  assert.ok(result.metrics.potholeHits[0].atMs > 0 && result.metrics.potholeHits[0].atMs < 1000);
  assert.deepEqual({ t, events }, before); assert.ok(Object.isFrozen(result.metrics.potholeHits));
});

test('G5a pure exports: PRNG parity, legacy SPEED.moto, new vmax, ETA and cross-group grades', async () => {
  const c = await common(), t = table();
  for (const name of ['transportRandom', 'telemetryMetrics', 'validateTransportEvents', 'routeEta', 'qualityFromScore']) {
    assert.equal(typeof c[name], 'function'); assert.ok(Object.isFrozen(c[name]));
  }
  for (const seed of [0, 1, 42, 4294967295]) {
    const a = c.transportRandom(seed), b = seededRandom(seed);
    assert.deepEqual(Array.from({ length: 20 }, () => a()), Array.from({ length: 20 }, () => b())); assert.ok(Object.isFrozen(a));
  }
  near(c.routeEta(1300, SPEED.moto, t.defaults), 1300 * 1.3 / (.7 * SPEED.moto));
  for (const bad of [NaN, Infinity, -1, undefined]) assert.equal(c.routeEta(bad, 0, t.defaults), 0);
  near(c.qualityFromScore(0), .8); near(c.qualityFromScore(1), 1.25); near(c.qualityFromScore(4 / 9), 1);
  assert.equal(c.qualityFromScore(NaN), .8);
  for (const [kind, speed] of [['walk', SPEED.walk], ['bike', SPEED.bike], ['motorbike', SPEED.moto], ['car', SPEED.car], ['ba_gac', 11.1], ['small_truck', 13.89], ['container_tractor', 13.89]]) {
    const j = task({ vehicleKind: kind, initialObservation: { atMs: 0, x: 0, z: 0, v: speed, h: 0 } });
    assert.equal(c.telemetryMetrics([tel(1000, 0, speed, speed), tel(2000, 0, speed * 2, speed)], j, t).ok, true, kind);
  }
});

test('G5a wrong-way, overspeed and parking are displacement-derived, heading wraps at pi', async () => {
  const c = await common(), t = table();
  const config = structuredClone(t);
  config.roads.segments = [{ id: 99, oneway: 1, roadClass: 's', points: [[0, -100], [0, 100]] }];
  const backwards = task({ route: { roadIds: [99], points: [[0, 10], [0, -10]], distanceM: 20 }, initialObservation: { atMs: 0, x: 0, z: 10, v: -10, h: 0 } });
  const wrong = c.telemetryMetrics([tel(1000, 0, 0, -10), tel(2000, 0, -10, -10)], backwards, config);
  assert.equal(wrong.ok, true); near(wrong.metrics.wrongWayS, 2);
  const fast = task({ vehicleKind: 'car', initialObservation: { atMs: 0, x: 0, z: 0, v: 12, h: 0 } });
  const over = c.telemetryMetrics([tel(1000, 0, 12, 12), tel(2000, 0, 24, 12)], fast, t);
  near(over.metrics.overspeedS, 2);
  const wrap = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 5, h: Math.PI - .01 } });
  const wrapped = c.telemetryMetrics([tel(1000, 0, -5, 5, -Math.PI + .01), tel(2000, -.05, -10, 5, -Math.PI + .01)], wrap, t);
  assert.equal(wrapped.ok, true); assert.ok(wrapped.metrics.maxLeanDeg < 1);
  const parked = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 }, parking: { x: 0, z: 0, h: 0 } });
  assert.equal(c.telemetryMetrics([tel(1000, 0, 0, 0), tel(2000, 0, 0, 0)], parked, t).metrics.park.grade, 'perfect');
  const hiddenBrake = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 4, h: 0 } });
  const brake = c.telemetryMetrics([tel(1000, 0, 4, 4), tel(1400, 0, 4, 0, 0, 400)], hiddenBrake, t);
  assert.equal(brake.ok, true); assert.ok(brake.metrics.maxDecelMps2 > 4.5);
  const claimedZero = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 } });
  const measuredBrake = c.telemetryMetrics([tel(500, 0, 2, 0, 0, 500), tel(1000, 0, 2, 0, 0, 500)], claimedZero, t);
  assert.equal(measuredBrake.ok, true); near(measuredBrake.metrics.maxDecelMps2, 8);
});

test('G5a malformed envelopes, UTF-8 limits, time ordering, replay and trusted finish fail closed', async () => {
  const c = await common(), t = table(), j = task();
  const check = (events, code, more = {}) => {
    const r = c.validateTransportEvents(events, j, { table: t, position: { x: 0, z: 10 }, ...more });
    assert.equal(r.ok, false, JSON.stringify(r)); assert.equal(r.code, code, JSON.stringify(r)); assert.ok(Object.isFrozen(r));
  };
  assert.equal(c.validateTransportEvents(line(), j, { table: t, position: { x: 30, z: 10 } }).ok, true);
  check(line(), 'pos_mismatch', { position: { x: 30.001, z: 10 } });
  check(line(), 'trusted_position_missing', { position: undefined });
  check([], 'empty_log'); check(null, 'invalid_log');
  const bad = line(); bad[0].payload.x = NaN; check(bad, 'invalid_payload');
  check([line()[1], line()[0]], 'event_order');
  const extra = line(); extra[0].payload.quality = 1.25; check(extra, 'invalid_payload');
  const tiny = line(); tiny[0].atMs = 250; tiny[0].reactionMs = 250; check(tiny, 'telemetry_rate');
  const reaction = line(); reaction[0].reactionMs = 9990; check(reaction, 'telemetry_reaction');
  const jump = line(); jump[1].payload.z = 300; jump[1].payload.v = 0; check(jump, 'teleport');
  const lie = line(); lie[1].payload.v = 100; check(lie, 'speed_mismatch');
  const heading = line(); heading[1].payload.h = Math.PI; check(heading, 'heading_mismatch');
  const over = Array.from({ length: 2001 }, (_, i) => tel((i + 1) * 1000, 0, 5 * (i + 1))); check(over, 'event_limit');
  const multibyte = [...line(), { atMs: 2100, reactionMs: 200, kind: 'drop', payload: { stopId: 'ắ'.repeat(90), frontId: 'front.1' } }];
  check(multibyte, 'event_bytes');
  const repeated = [...line(), { atMs: 2100, reactionMs: 200, kind: 'drop', payload: { stopId: 's1', frontId: 'f1' } },
    { atMs: 2300, reactionMs: 200, kind: 'drop', payload: { stopId: 's1', frontId: 'f1' } }];
  check(repeated, 'duplicate_transition');
  check(line(), 'request_bytes', { finishRequest: { taskId: 'a'.repeat(256 * 1024), events: line() } });
  check(line(), 'request_log_mismatch', { finishRequest: { events: [] } });
  check([...line(), { atMs: 2100, reactionMs: 150, kind: 'meter', payload: { on: false } }], 'invalid_transition');
  check([...line(), { atMs: 2000, reactionMs: 150, kind: 'meter', payload: { on: true } }], 'event_order');
  for (const x of [undefined, {}, { defaults: {} }]) assert.equal(c.telemetryMetrics(line(), j, x).ok, false);
});

test('G5a exact 2000-event, 256-byte and 256-KiB request boundaries use serialized UTF-8 bytes', async () => {
  const c = await common(), config = table();
  const j = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 } });
  const events = [];
  for (let i = 1; i <= 1400; i++) {
    const atMs = i * 334;
    events.push(tel(atMs, 0, 0, 0, 0, 334));
    if (i <= 600) events.push({ atMs: atMs + 150, reactionMs: 150, kind: 'hand', payload: { targetId: `p${i}`, item: 'helmet', action: 'give' } });
  }
  assert.equal(events.length, 2000);
  const context = { table: config, position: { x: 0, z: 0 } };
  assert.equal(c.validateTransportEvents(events, j, context).ok, true);
  const request = { events, taskId: '' };
  request.taskId = 'a'.repeat(256 * 1024 - Buffer.byteLength(JSON.stringify(request)));
  assert.equal(Buffer.byteLength(JSON.stringify(request)), 256 * 1024);
  assert.equal(c.validateTransportEvents(events, j, { ...context, finishRequest: request }).ok, true);
  request.taskId += 'a';
  assert.equal(c.validateTransportEvents(events, j, { ...context, finishRequest: request }).code, 'request_bytes');
  const beat = { atMs: 2100, reactionMs: 150, kind: 'hand', payload: { targetId: '', item: 'helmet', action: 'give' } };
  beat.payload.targetId = 'a'.repeat(256 - Buffer.byteLength(JSON.stringify(beat)));
  assert.equal(Buffer.byteLength(JSON.stringify(beat)), 256);
  assert.equal(c.validateTransportEvents([...line(), beat], task(), { ...context, position: { x: 0, z: 10 } }).ok, true);
  beat.payload.targetId += 'a';
  assert.equal(c.validateTransportEvents([...line(), beat], task(), context).code, 'event_bytes');
});

test('G5a every beat payload is exercised and G5b replay is an explicit, checked seam', async () => {
  const c = await common(), t = table(), j = task();
  const beats = [
    ['hand', { targetId: 'p1', item: 'helmet', action: 'give' }], ['hand', { targetId: 'p1', item: 'passenger', action: 'board' }],
    ['drop', { stopId: 's1', frontId: 'f1' }], ['slip', { field: 'seal', match: false }], ['stamp', {}],
    ['hitch', { action: 'attach' }], ['tie', { strapId: 's1', action: 'tighten' }], ['meter', { on: true }],
    ['viol', { rule: 'red_light' }], ['bump', { impactMps: 4 }], ['meter', { on: false }],
  ].map(([kind, payload], i) => ({ atMs: 2100 + i * 150, reactionMs: 150, kind, payload }));
  const good = c.validateTransportEvents([...line(), ...beats], j, { table: t, position: { x: 0, z: 10 } });
  assert.equal(good.ok, true, JSON.stringify(good)); assert.equal(good.metrics.bumpCount, 1);
  assert.equal(good.metrics.reportedViolationCount, 0, 'red light remains display-only');
  const trailer = task({ vehicleKind: 'container_tractor', trailer: { lengthM: 9.51 } });
  const events = line().map(e => ({ ...e, payload: { ...e.payload, a: 0 } }));
  const context = { table: t, position: { x: 0, z: 10 } };
  assert.equal(c.validateTransportEvents(events, trailer, context).code, 'trailer_replay_required');
  const replayTrailer = (observations, storedTask) => { assert.ok(Object.isFrozen(observations)); assert.equal(storedTask.trailer.lengthM, 9.51); return { ok: true, samples: observations.map(o => ({ x: o.x, z: o.z, h: o.h, a: 0 })) }; };
  assert.equal(c.validateTransportEvents(events, trailer, { ...context, replayTrailer }).ok, true);
  assert.equal(c.validateTransportEvents(events, trailer, { ...context, replayTrailer: observations => ({ ok: true, samples: observations.map(o => ({ ...o, a: 1 })) }) }).code, 'replay_mismatch');
});

test('G5a D5 strict thresholds, rain snapshot and speed at the swept pothole contact are respected', async () => {
  const c = await common(), config = table();
  const brakeTask = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 4.5, h: 0 } });
  const brakeEvents = [tel(1000, 0, 2.25, 0), tel(2000, 0, 2.25, 0)];
  assert.equal(c.telemetryMetrics(brakeEvents, brakeTask, config).metrics.hardBrakes, 0);
  assert.equal(c.telemetryMetrics(brakeEvents, { ...brakeTask, weather: { rain: true } }, config).metrics.hardBrakes, 1);
  const slowAtHole = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: 10, h: 0 }, potholes: [{ id: 'late', x: 0, z: 4.8, radiusM: .05 }] });
  const stopped = [tel(1000, 0, 5, 0), tel(2000, 0, 5, 0)];
  assert.deepEqual(c.telemetryMetrics(stopped, slowAtHole, config).metrics.potholeHits, [], 'a high speed before slowing for the hole must not count as a hit');
  const speed = 15 / 3.6;
  const boundary = task({ initialObservation: { atMs: 0, x: 0, z: 0, v: speed, h: 0 }, potholes: [{ id: 'at15', x: 0, z: 2, radiusM: .1 }] });
  assert.deepEqual(c.telemetryMetrics([tel(1000, 0, speed, speed), tel(2000, 0, 2 * speed, speed)], boundary, config).metrics.potholeHits, []);
});

test('G5a each beat rejects malformed types and claimed grades; validation never freezes caller data', async () => {
  const c = await common(), config = table(), j = task();
  const cases = [['hand', { targetId: 'p', item: 'helmet', action: 'board' }], ['drop', { stopId: 's', frontId: 2 }],
    ['slip', { field: 'money', match: true }], ['stamp', { grade: 'perfect' }], ['hitch', { action: 'warp' }],
    ['tie', { strapId: 's', action: 'release', quality: 1 }], ['meter', { on: 1 }], ['viol', { rule: 'reward' }], ['bump', { impactMps: -1 }]];
  for (const [kind, payload] of cases) {
    const events = [...line(), { atMs: 2100, reactionMs: 150, kind, payload }];
    const before = structuredClone({ events, j, config });
    const r = c.validateTransportEvents(events, j, { table: config, position: { x: 0, z: 10 } });
    assert.equal(r.code, 'invalid_payload', kind); assert.equal(r.ok, false);
    assert.deepEqual({ events, j, config }, before);
    assert.equal(Object.isFrozen(events), false); assert.equal(Object.isFrozen(j), false); assert.equal(Object.isFrozen(config), false);
  }
});

test('G5a honest frame sampling plus real beats passes G0 and replays identically on client/server', async () => {
  const c = await common(), config = freezeData(table()), tables = loadTables();
  const plugin = definePlugin({ id: 'xe_om', group: 'transport', roles: ['tai_xe'],
    makeTask: seed => freezeData(task({ challenge: c.transportRandom(seed)(), route: { points: [[0, 0], [0, 1200]], roadIds: [], distanceM: 1200 } })),
    minDurationS: t => t.route.distanceM / (1.05 * SPEED.moto),
    score: (events, t) => { const r = c.telemetryMetrics(events, t, config); return freezeData({ valid: r.ok, quality: c.qualityFromScore(4 / 9), flags: r.ok ? [] : [r.code] }); } });
  function makeEvents() {
    const out = [], frameDeltas = [16, 17, 16, 18, 20, 16, 33, 17, 16];
    let now = 0, last = 0, frame = 0;
    while (now < 240000) {
      now += frameDeltas[frame++ % frameDeltas.length];
      if (now - last >= 1000 / 3) { out.push(tel(now, 0, 5 * now / 1000, 5, 0, now - last)); last = now; }
    }
    // A helmet cue at 2000 ms and a real response at 2412 ms, between actual observations.
    out.push({ atMs: 2412, reactionMs: 412, kind: 'hand', payload: { targetId: 'p1', item: 'helmet', action: 'give' } });
    return out.sort((a, b) => a.atMs - b.atMs);
  }
  const run = runTask(tables, plugin, { seed: 42, makeEvents });
  assert.equal(run.score.valid, true, JSON.stringify(run.score)); near(run.score.quality, 1);
  const frozen = freezeData(structuredClone(run));
  const server = replayLog(tables, plugin, frozen.task, frozen.events);
  const client = scoreLog(tables.jobs, plugin, frozen.events, frozen.task);
  assert.deepEqual(server, client); assert.deepEqual(frozen, run);
  assert.equal(c.validateTransportEvents(run.events, run.task, { table: config, position: run.events.at(-1).payload }).ok, true);
  const uniform = [tel(1000, 0, 5), tel(2000, 0, 10), tel(3000, 0, 15), tel(4000, 0, 20)];
  assert.ok(scoreLog(tables.jobs, plugin, uniform, run.task).flags.includes('zero_jitter'));
});

test('G5a pure transport scan has no runtime I/O, browser, clock, ambient random or harness dependency', async () => {
  await common();
  const source = fs.readFileSync(new URL('../../js/shared/v2/jobs/transport/common.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\b(?:window|document|localStorage|sessionStorage|fetch|XMLHttpRequest|WebSocket)\b|Date\s*\.|performance\s*\.|Math\s*\.\s*random|node:|harness\.mjs|\bimport\s*\(/);
});
