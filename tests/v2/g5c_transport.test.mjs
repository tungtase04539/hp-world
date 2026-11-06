import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { envSkip } from '../helpers/env_gate.mjs';
import { loadTables, runTask, replayLog, seededRandom } from './harness.mjs';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { telemetryMetrics, validateTransportEvents, transportRandom } from '../../js/shared/v2/jobs/transport/common.js';
import { effects } from '../../js/shared/v2/needs.js';
import { gameHourFloat, V2_CLOCK_EPOCH_MS } from '../../js/shared/v2/clock.js';
import { shiftPay } from '../../js/shared/v2/econ.js';

const tables = loadTables(undefined, ['jobs_transport', 'jobs', 'economy']);
const detail = tables.jobs_transport;
const baseRoot = process.env.HPW_G5C_BASE || '/work/base';
const attachRoot = process.env.HPW_G5C_ATTACH || '/work/attach/G5c-in';
const baseSkip = envSkip('G5c base parity', { missing: fs.existsSync(baseRoot + '/js/ride.js') ? [] : [baseRoot], owner: 'I1', hint: 'Provide the dispatch archive root via HPW_G5C_BASE' });
const svgSkip = envSkip('G5c D5 source SVG', { missing: fs.existsSync(attachRoot + '/d5/assets/layouts/taxi.svg') ? [] : [attachRoot], owner: 'G5c', hint: 'Provide the SHA256-verified task attachment via HPW_G5C_ATTACH' });
const modules = async () => ({
  ...(await import('../../js/shared/v2/jobs/transport/xe_om.js')),
  ...(await import('../../js/shared/v2/jobs/transport/taxi.js')),
});
const clone = structuredClone;
const event = (kind, atMs, payload, reactionMs = 500) => ({ kind, atMs, payload, reactionMs });
const tel = (atMs, z, v, reactionMs, x = 0, h = 0) => event('tel', atMs, { x, z, v, h }, reactionMs);

// Explicit inline host/road fixture, never a product table or an online proof.
// All policy values are taken from the actual generated G5a/G0 tables.
function fixture() {
  const t = clone(detail);
  t.roads.segments = [{ id: 90001, oneway: 1, selectable: true, componentIds: ['main', 'main'], points: [[0, 0], [0, 2400]] }];
  const anchor = (id, z) => ({ id, x: 0, z, selectable: true, name: { vi: id, en: id },
    access: { roadId: 90001, segmentIndex: 0, t: z / 2400, x: 0, z, componentId: 'main', distanceM: 0 } });
  t.anchors.pickups = [anchor('pickup.fixture', 0)];
  t.anchors.stops = [anchor('stop.fixture', 2000)];
  const start = t.anchors.pickups[0].access;
  const ctx = { jobs: tables.jobs, initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 }, startAccess: start,
    weather: { rain: false }, vehicle: { id: 'fixture-owned', owned: true, kind: 'motorbike' },
    potholeRadiusM: .6, // host geometry fixture, no unsupplied production radius default
    planRoute: (from, to) => ({ ok: true, points: [[from.x, from.z], [to.x, to.z]], roadIds: [90001], distanceM: Math.abs(to.z - from.z) }) };
  return { t, ctx };
}
async function setup(id = 'xe_om', rank = 'hoc_viec', extra = {}, seed = 42) {
  const m = await modules(), { t, ctx } = fixture();
  ctx.vehicle.kind = id === 'taxi' ? 'car' : 'motorbike';
  Object.assign(ctx, extra);
  const plugin = (id === 'taxi' ? m.makeTaxiPlugin : m.makeXeOmPlugin)(t);
  const task = plugin.makeTask(seed, rank, ctx);
  assert.equal(task.jobId, id, JSON.stringify(task));
  return { plugin, task, t, ctx, m };
}

function recording(task, profile = 'perfect') {
  const events = [], targetId = task.passengerId;
  const hand = (at, item, action) => event('hand', at, { targetId, item, action });
  if (task.jobId === 'xe_om') {
    events.push(hand(1200, 'helmet', 'give'));
    if (task.weather.rain) events.push(hand(1900, 'poncho', 'give'));
  }
  events.push(hand(2800, 'passenger', 'board'));
  if (task.jobId === 'taxi') events.push(event('meter', 3500, { on: true }));
  let prev = 0;
  for (const at of [503, 1089, 1741, 2423, 3127, 4013, 5000]) {
    events.push(tel(at, 0, 0, at - prev)); prev = at;
  }
  // Honest trapezoidal position/velocity profile (2 m/s²); intervals represent
  // observations by a fixture host, rather than an altered production clock.
  const length = task.route.distanceM, speed = task.jobId === 'taxi' ? 10 : 9, accel = 2;
  const ramp = speed / accel, duration = length / speed + ramp;
  const position = s => s < ramp ? accel * s * s / 2 : s > duration - ramp
    ? length - accel * (duration - s) ** 2 / 2 : speed * (s - ramp / 2);
  let at = 5000, i = 0;
  while (at < 5000 + duration * 1000) {
    at = Math.min(5000 + duration * 1000, at + [1003, 1081, 947, 1039][i++ % 4]);
    const s = (at - 5000) / 1000;
    const z = Math.min(length, position(s));
    // One-metre lane offset with four-metre merges: visibly avoid the stored
    // centre-line potholes; no fake no-hit beat and no resampled challenge.
    const x = Math.max(0, Math.min(1, z / 4, (length - z) / 4));
    events.push(tel(at, z, Math.max(0, Math.min(accel * s, speed, accel * (duration - s))), at - prev, x)); prev = at;
  }
  const minimumEnd = profile === 'perfect' ? at + 2500 : profile === 'average'
    ? Math.max(at + 5000, task.etaS * 1000 + 5000) : Math.max(at + 5000, task.shiftSeconds[1] * 1000 + 5000);
  let rest = at;
  while (rest < minimumEnd + 2500) {
    rest += [1009, 983, 1073][i++ % 3]; events.push(tel(rest, length, 0, rest - prev)); prev = rest;
  }
  if (profile !== 'perfect') {
    const n = profile === 'average' ? 1 : 2;
    for (let j = 0; j < n; j++) {
      events.push(event('bump', at + 200 + j * 700, { impactMps: 5 }));
      if (task.jobId === 'taxi') events.push(event('viol', at + 400 + j * 700, { rule: 'overspeed' }));
    }
  }
  if (task.jobId === 'taxi') events.push(event('meter', minimumEnd, { on: false }));
  events.push(hand(minimumEnd + 900, 'passenger', 'alight'));
  return events.sort((a, b) => a.atMs - b.atMs);
}

for (const id of ['xe_om', 'taxi']) {
  test(`G5c ${id} regression: factory and REAL scoreLog reject a skipped ${id === 'xe_om' ? 'helmet' : 'meter'} transition`, async () => {
    const { plugin, task } = await setup(id), events = recording(task);
    assert.equal(scoreLog(tables.jobs, plugin, events, task).valid, true);
    const skipped = events.filter(e => id === 'xe_om' ? !(e.kind === 'hand' && e.payload.item === 'helmet') : e.kind !== 'meter');
    assert.equal(scoreLog(tables.jobs, plugin, skipped, task).valid, false);
  });
  test(`G5c ${id}: deterministic frozen tasks, ranks/roles, replay, needs and immutable target`, async () => {
    const m = await modules(), { t, ctx } = fixture(); ctx.vehicle.kind = id === 'taxi' ? 'car' : 'motorbike';
    const make = id === 'taxi' ? m.makeTaxiPlugin : m.makeXeOmPlugin;
    const plugin = make(t), a = plugin.makeTask(42, 'tho', ctx);
    assert.deepEqual(plugin.makeTask(42, 'tho', ctx), a);
    assert.ok(Object.isFrozen(plugin) && Object.isFrozen(a.route.points) && Object.isFrozen(a));
    assert.equal(Object.isFrozen(t), false); assert.equal(Object.isFrozen(ctx.initialObservation), false);
    assert.equal(a.regularCustomer, id === 'xe_om'); assert.equal(a.rental, false);
    assert.equal(plugin.makeTask(1, 'chu', ctx).code, 'management_g9');
    assert.equal(plugin.makeTask(1, 'tho', { ...ctx, vehicle: { ...ctx.vehicle, owned: false } }).ok, false);
    assert.equal(plugin.makeTask(1, 'hoc_viec', { ...ctx, role: 'hacker' }).ok, false);
    const roles = id === 'taxi' ? ['tai_xe'] : ['tai_xe', 'truong_doan', 'thanh_vien']; assert.deepEqual(plugin.roles, roles);
    for (const rank of ['hoc_viec', 'tho', 'tho_ca']) for (const role of roles) {
      const j = plugin.makeTask(33, rank, { ...ctx, role, group: { size: role === 'tai_xe' ? 1 : 3 } });
      if (role !== 'tai_xe' && rank !== 'tho_ca') { assert.equal(j.ok, false); continue; }
      assert.equal(j.rank, rank); assert.equal(j.role, role); assert.equal(j.rental, rank === 'hoc_viec');
      assert.equal(j.etaS >= 240 && j.etaS <= 480, true);
      const log = recording(j), original = clone({ j, log });
      const client = runTask(tables, plugin, { seed: 33, rank, ctx: { ...ctx, role, group: { size: role === 'tai_xe' ? 1 : 3 } }, makeEvents: recording });
      assert.equal(client.score.valid, true, JSON.stringify(client.score));
      const hostStored = clone(client.task), hostLog = clone(client.events);
      assert.deepEqual(client.score, scoreLog(tables.jobs, make(clone(t)), hostLog, hostStored));
      assert.deepEqual(client.score, replayLog(tables, plugin, client.task, client.events));
      for (const stats of [{ hunger: 0, energy: 0 }, { hunger: 100, energy: 100 }]) {
        assert.deepEqual(plugin.makeTask(33, rank, { ...ctx, role, group: { size: role === 'tai_xe' ? 1 : 3 }, needsEffects: effects(stats) }), j);
        assert.deepEqual(plugin.score(log, { ...j, needsEffects: effects(stats) }), plugin.score(log, j));
      }
      assert.deepEqual({ j, log }, original);
    }
    if (id === 'xe_om') assert.equal(plugin.makeTask(1, 'tho_ca', { ...ctx, group: { size: 4 } }).ok, false);
    t.defaults.qualityWeights[id][0] = 0;
    assert.deepEqual(plugin.makeTask(42, 'tho', ctx), a, 'factory snapshots the supplied table');
    assert.deepEqual(Array.from({ length: 5 }, transportRandom(7)), Array.from({ length: 5 }, seededRandom(7)));
  });
  for (const profile of ['perfect', 'average', 'sloppy']) test(`G5c ${id}: ${profile} profile through scoreLog`, async () => {
    for (const rank of ['hoc_viec', 'tho', 'tho_ca']) for (const role of id === 'xe_om' && rank === 'tho_ca' ? ['tai_xe', 'truong_doan', 'thanh_vien'] : ['tai_xe'])
    for (const rain of [false, true]) for (const seed of [3, 42]) {
      const { plugin, task, t } = await setup(id, rank, { weather: { rain }, role, group: { size: role === 'tai_xe' ? 1 : 3 } }, seed);
      const events = recording(task, profile), score = scoreLog(tables.jobs, plugin, events, task);
      assert.equal(score.valid, true, JSON.stringify(score));
      assert.ok(Math.abs(score.quality - ({ perfect: 1.25, average: 1, sloppy: .8 }[profile])) <= .03, JSON.stringify(score));
      const position = { x: 0, z: 2000 };
      assert.equal(validateTransportEvents(events, task, { table: t, position, finishRequest: { taskId: 'fixture', events } }).ok, true);
      assert.equal(validateTransportEvents(events, task, { table: t, position: { x: 31, z: 2000 } }).code, 'pos_mismatch');
      assert.equal(validateTransportEvents(events, task, { table: t }).code, 'trusted_position_missing');
    }
  });
  test(`G5c ${id}: malformed, duplicate, wrong-target, remote, moving, order and bot logs fail closed`, async () => {
    const { plugin, task } = await setup(id), log = recording(task);
    const firstHand = log.findIndex(e => e.kind === 'hand');
    const variants = [];
    let e = clone(log); e[firstHand].payload.targetId = 'other'; variants.push(e);
    e = clone(log); e.splice(firstHand + 1, 0, { ...clone(e[firstHand]), atMs: e[firstHand].atMs + 1 }); variants.push(e);
    e = clone(log); e[firstHand].payload.grade = 'perfect'; variants.push(e);
    e = clone(log); e[firstHand].reactionMs = 119; variants.push(e);
    e = clone(log); e[0].payload.x = Infinity; variants.push(e);
    e = clone(log); e[0].atMs = e[1].atMs; variants.push(e);
    variants.push([...clone(log)].reverse());
    e = clone(log); e.find(x => x.kind === 'tel' && x.payload.z > 20).payload.x = 10000; variants.push(e);
    e = clone(log); for (const x of e) if (x.kind === 'tel') x.payload.z += 50; variants.push(e);
    e = clone(log); for (const x of e) if (x.kind === 'tel' && x.atMs < 5000) x.payload.v = 1; variants.push(e);
    for (const bad of variants) assert.equal(scoreLog(tables.jobs, plugin, bad, task).valid, false, JSON.stringify(bad[firstHand]));
    const uniform = Array.from({ length: 7 }, (_, i) => tel((i + 1) * 1000, 0, 0, 1000));
    assert.ok(scoreLog(tables.jobs, plugin, uniform, task).flags.includes('zero_jitter'));
    const fast = clone(log); fast[0].reactionMs = 119;
    assert.ok(scoreLog(tables.jobs, plugin, fast, task).flags.includes('reaction'));
    assert.equal(plugin.score(log, {}).valid, false);
  });
}

test('G5c telemetry boundaries: strict brake/lean/pothole/rain limits come from actual G5a data', async () => {
  const { task, t } = await setup();
  const base = { ...task, potholes: [], initialObservation: { atMs: 0, x: 0, z: 0, v: 8, h: 0 } };
  for (const rain of [false, true]) {
    const threshold = t.transportDetails.xe_om.tolerances.hardBrakeMps2 * (rain ? t.defaults.rainBrakeMultiplier : 1);
    for (const delta of [0, .001]) {
      const v = 8 - threshold - delta;
      const r = telemetryMetrics([tel(1000, (8 + v) / 2, v, 1000)], { ...base, weather: { rain } }, t);
      assert.equal(r.ok, true); assert.equal(r.metrics.hardBrakes, delta ? 1 : 0);
    }
  }
  for (const v of [15 / 3.6, 15 / 3.6 + .001]) {
    const r = telemetryMetrics([tel(1000, v, v, 1000)], { ...base, initialObservation: { ...base.initialObservation, v }, potholes: [{ id: 'h', x: 0, z: 2, radiusM: .6 }] }, t);
    assert.equal(r.ok, true); assert.equal(r.metrics.potholeHits.length, v > 15 / 3.6 ? 1 : 0);
  }
  const v = 6, turn = Math.tan(28 * Math.PI / 180) * 9.81 / v;
  for (const extra of [-1e-8, 1e-8]) {
    const h = turn + extra, z = v * Math.cos(h / 2), x = v * Math.sin(h / 2);
    const r = telemetryMetrics([tel(1000, z, v, 1000, x, h)], { ...base, initialObservation: { ...base.initialObservation, v } }, t);
    assert.equal(r.ok, true); assert.equal(r.metrics.hardCorners, extra > 0 ? 1 : 0);
  }
});

test('G5c taxi booking/meter and pickup boundary; advisory red lights never alter scoring', async () => {
  const { plugin, task, t } = await setup('taxi', 'tho_ca', { bookingAtMs: 2800 });
  const log = recording(task), original = scoreLog(tables.jobs, plugin, log, task);
  assert.equal(original.valid, true);
  for (const offset of [-60000, 60000, 60001]) {
    const j = { ...task, booking: { ...task.booking, atMs: 2800 + offset } };
    const score = plugin.score(log, j); assert.equal(score.valid, true);
    assert.equal(score.components.time, Math.abs(offset) <= 60000 ? 1.25 : .8);
  }
  const red = clone(log); red.push(event('viol', 3900, { rule: 'red_light' })); red.sort((a, b) => a.atMs - b.atMs);
  assert.deepEqual(scoreLog(tables.jobs, plugin, red, task), original);
  for (const distance of [3, 3.001]) {
    const j = { ...task, pickup: { ...task.pickup, x: distance } };
    assert.equal(plugin.score(log, j).valid, distance === 3);
  }
  const meter = log.find(e => e.kind === 'meter');
  const bad = clone(log); bad.find(e => e.kind === 'meter').atMs = 1;
  bad.sort((a, b) => a.atMs - b.atMs); assert.equal(plugin.score(bad, task).valid, false);
  assert.equal(meter.payload.on, true);
  assert.equal(t.transportDetails.taxi.tolerances.bookingToleranceS, 60);
});

test('G5c transport data/parser, required/provided APIs, purity and flag-off imports are exercised', async () => {
  const m = await modules();
  for (const name of ['makeXeOmPlugin', 'makeTaxiPlugin']) assert.ok(Object.isFrozen(m[name]));
  for (const id of ['xe_om', 'taxi']) {
    const row = detail.transportDetails[id];
    assert.ok(row.layout.sha256 && row.layout.viewBox);
    const source = fs.readFileSync(new URL(`../../js/shared/v2/jobs/transport/${id}.js`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\b(?:document|window|localStorage|fetch|setTimeout)\b|Math\.random|Date\s*\.|node:|harness/);
  }
  assert.doesNotMatch(fs.readFileSync(new URL('../../js/main.js', import.meta.url), 'utf8'), /(?:jobs4\/transport|jobs\/transport)/);
});

test('G5c base boot bytes match with v2 off', { skip: baseSkip }, async () => {
  await modules();
  for (const name of ['index.html', 'js/main.js', 'js/input.js', 'js/vehicles.js', 'js/shared/constants.js']) {
    assert.deepEqual(fs.readFileSync(new URL(`../../${name}`, import.meta.url)), fs.readFileSync(`${baseRoot}/${name}`));
  }
});

test('G5c G2 shiftModifiers PORT FIXTURE derives rain/night from real G0 rows and clock; no second multiplier', async () => {
  const { plugin, task } = await setup('taxi'); const log = recording(task);
  const quality = scoreLog(tables.jobs, plugin, log, task).quality;
  const g2Fixture = (id, { rain }, nowMs) => {
    const row = tables.jobs.rows.find(x => x.id === id), hour = gameHourFloat(nowMs);
    return [rain ? row.weatherModifiers.rain : 0, hour >= 22 || hour < 6 ? tables.economy.nightBonus : 0];
  };
  assert.equal(tables.jobs.rows.find(x => x.id === 'xe_om').weatherModifiers.rain, .2);
  assert.equal(tables.economy.nightBonus, .15);
  const mods = g2Fixture('taxi', { rain: true }, V2_CLOCK_EPOCH_MS); assert.deepEqual(mods, [.2, .15]);
  const pay = shiftPay(tables.economy, { rank: 'hoc_viec', seconds: 300, quality, modifiers: mods, dailyCap: 1000000 });
  assert.ok(pay > 0);
  assert.deepEqual(plugin.score(log, { ...task, weather: { rain: true }, night: true }), plugin.score(log, task));
});

// Read-only directed routing PORT FIXTURE, owned only by this acceptance test.
// Production must inject the G5d planner through the documented port.
function routingFixture(t) {
  const graph = new Map(), point = new Map(), key = p => `${p[0]},${p[1]}`;
  const anchors = [...t.anchors.pickups, ...t.anchors.stops].filter(a => a.selectable);
  const add = (a, b, road) => { const k = key(a), n = key(b); point.set(k, a); point.set(n, b); if (!graph.has(k)) graph.set(k, []); graph.get(k).push({ n, road, length: Math.hypot(a[0] - b[0], a[1] - b[1]) }); };
  for (const road of t.roads.segments.filter(r => r.selectable)) for (let i = 0; i < road.points.length - 1; i++) {
    const cuts = [{ t: 0, p: road.points[i] }, ...anchors.filter(a => a.access.roadId === road.id && a.access.segmentIndex === i).map(a => ({ t: a.access.t, p: [a.access.x, a.access.z] })), { t: 1, p: road.points[i + 1] }].sort((a, b) => a.t - b.t);
    for (let j = 1; j < cuts.length; j++) { if (road.oneway !== -1) add(cuts[j - 1].p, cuts[j].p, road.id); if (road.oneway !== 1) add(cuts[j].p, cuts[j - 1].p, road.id); }
  }
  return (from, to) => {
    const start = key([from.x, from.z]), end = key([to.x, to.z]), dist = new Map([[start, 0]]), prev = new Map(), done = new Set();
    while (!done.has(end)) {
      let a; for (const [k, d] of dist) if (!done.has(k) && (a === undefined || d < dist.get(a))) a = k;
      if (a === undefined) return { ok: false, code: 'unreachable' };
      done.add(a);
      for (const e of graph.get(a) || []) if (dist.get(e.n) === undefined || dist.get(e.n) > dist.get(a) + e.length) { dist.set(e.n, dist.get(a) + e.length); prev.set(e.n, { k: a, road: e.road }); }
    }
    const points = [point.get(end) || [to.x, to.z]], roadIds = []; let k = end;
    while (k !== start) { const p = prev.get(k); roadIds.unshift(p.road); k = p.k; points.unshift(point.get(k) || [from.x, from.z]); }
    if (points.length < 2) points.push([...points[0]]);
    return { ok: true, points, roadIds: [...new Set(roadIds.length ? roadIds : [from.roadId])], distanceM: dist.get(end) };
  };
}

test('G5c real G5a anchors/roads: seeded reachable targets, route validation, density and G5d port failure are exercised', async () => {
  const m = await modules(), planRoute = routingFixture(detail), p = detail.anchors.pickups.find(p => p.id === 'pickup.nha_hat_lon');
  for (const id of ['xe_om', 'taxi']) {
    const plugin = (id === 'taxi' ? m.makeTaxiPlugin : m.makeXeOmPlugin)(detail);
    const ctx = { jobs: tables.jobs, startAccess: p.access, initialObservation: { atMs: 0, x: p.access.x, z: p.access.z, v: 0, h: 0 },
      weather: { rain: true }, vehicle: { owned: true, kind: id === 'taxi' ? 'car' : 'motorbike' }, potholeRadiusM: .6, planRoute };
    const seen = new Set();
    for (const seed of [1, 42, 321]) {
      const task = plugin.makeTask(seed, 'tho', ctx); assert.equal(task.jobId, id, JSON.stringify(task));
      assert.deepEqual(task, plugin.makeTask(seed, 'tho', ctx)); seen.add(task.destination.id + task.pickup.id);
      assert.ok(detail.anchors.pickups.some(a => a.id === task.pickup.id && a.selectable));
      assert.ok([...detail.anchors.stops, ...detail.anchors.pickups].some(a => a.id === task.destination.id && a.selectable));
      assert.ok(task.route.roadIds.every(id => detail.roads.segments.some(r => r.id === id && r.selectable)));
      const bins = new Map(); for (const h of task.potholes) { const bin = Math.floor(h.atM / 100); bins.set(bin, (bins.get(bin) || 0) + 1); }
      assert.ok([...bins.values()].every(n => n <= 3)); assert.ok(task.potholes.length > 0);
    }
    assert.ok(seen.size > 1);
    assert.equal(plugin.makeTask(1, 'tho', { ...ctx, planRoute: undefined }).ok, false);
    assert.equal(plugin.makeTask(1, 'tho', { ...ctx, planRoute: () => ({ ok: true, points: [[p.access.x, p.access.z], [10000, 10000]], roadIds: [], distanceM: 1 }) }).ok, false);
    assert.equal(plugin.makeTask(1, 'tho', { ...ctx, planRoute: async () => ({ ok: true }) }).ok, false);
  }
});

test('G5c upload boundary: common helper rejects event/request UTF-8 overflow and over 2000 events without truncation', async () => {
  const { plugin, task, t } = await setup(), log = recording(task);
  assert.equal(telemetryMetrics(log, task, t).ok, true);
  const large = clone(log); large.find(e => e.kind === 'hand').payload.targetId = 'á'.repeat(120);
  assert.equal(telemetryMetrics(large, task, t).code, 'event_bytes');
  const tooMany = Array.from({ length: 2001 }, (_, i) => tel(500 * (i + 1), 0, 0, 500));
  assert.equal(plugin.score(tooMany, task).flags.includes('event_limit'), true);
  assert.equal(validateTransportEvents(log, task, { table: t, position: { x: 0, z: 2000 }, finishRequest: { events: log, padding: 'á'.repeat(140000) } }).code, 'request_bytes');
  const request = { taskId: 'fixture', events: log };
  assert.ok(Buffer.byteLength(JSON.stringify(request), 'utf8') <= 256 * 1024);
});

test('G5c independent weighted components: one advisory incident only lowers quality; no paid or grade bypass', async () => {
  for (const id of ['xe_om', 'taxi']) {
    const { plugin, task } = await setup(id), good = recording(task), bad = clone(good);
    const last = bad.findLast(e => e.kind === 'hand').atMs;
    bad.push(event('bump', last - 250, { impactMps: 5 }));
    if (id === 'taxi') bad.push(event('viol', last - 550, { rule: 'wrong_way' }));
    bad.sort((a, b) => a.atMs - b.atMs);
    const scored = plugin.score(bad, task); assert.equal(scored.valid, true);
    assert.ok(scored.quality < plugin.score(good, task).quality);
    assert.ok(Math.abs(scored.quality - (id === 'xe_om' ? 1.075 : task.want === 'smooth' ? 1.05 : 1.175)) < 1e-8, JSON.stringify(scored));
    for (const kind of ['paid', 'tip', 'finish']) {
      const paid = [...clone(good), event(kind, good.at(-1).atMs + 500, { amount: 40000 })];
      assert.equal(scoreLog(tables.jobs, plugin, paid, task).valid, false);
    }
    const before = clone(task); assert.throws(() => { task.destination.x = 9999; }, TypeError); assert.deepEqual(task, before);
    assert.equal(Object.hasOwn(scored, 'money'), false); assert.equal(Object.hasOwn(scored, 'tip'), false);
  }
});

 test('G5c supplied SVG parser binds both source layouts to generated table metadata', { skip: svgSkip }, async () => {
  await modules();
  for (const id of ['xe_om', 'taxi']) {
    const svg = fs.readFileSync(`${attachRoot}/d5/assets/layouts/${id}.svg`, 'utf8');
    assert.match(svg, /<svg\s/);
    const box = svg.match(/viewBox="([^"]+)"/)[1].trim().split(/\s+/).map(Number);
    const metadata = detail.transportDetails[id].layout;
    assert.deepEqual(box, metadata.viewBox);
    assert.equal(createHash('sha256').update(svg).digest('hex'), metadata.sha256);
    assert.equal([...svg.matchAll(/<[A-Za-z][^\s/>]*/g)].length, metadata.elementCount);
  }
});

function violationRecording(task, { reversals = 0, cruise = 10 } = {}) {
  const log = recording(task).filter(e => e.atMs <= 5000), telEvents = log.filter(e => e.kind === 'tel');
  let at = 5000, z = 0, previous = telEvents.at(-1).atMs, n = 0;
  const leg = (length, sign, speed = cruise) => {
    const ramp = speed / 2, duration = length / speed + ramp, start = at, origin = z;
    while (at < start + duration * 1000) {
      const end = start + duration * 1000, candidate = at + [1009, 1031, 997][n++ % 3];
      at = end - candidate < 1000 / 3 ? end : candidate;
      const s = (at - start) / 1000, distance = s < ramp ? s * s : s > duration - ramp ? length - (duration - s) ** 2 : speed * (s - ramp / 2);
      z = origin + sign * distance;
      const v = sign * Math.max(0, Math.min(s * 2, speed, (duration - s) * 2));
      log.push(tel(at, z, v, at - previous)); previous = at;
    }
  };
  for (let i = 0; i < reversals; i++) { leg(60, 1); leg(30, -1, 4); }
  leg(task.destination.z - z, 1);
  log.push(event('meter', at + 700, { on: false }));
  log.push(event('hand', at + 1400, { targetId: task.passengerId, item: 'passenger', action: 'alight' }));
  for (const dt of [1003, 1097]) { at += dt; log.push(tel(at, z, 0, at - previous)); previous = at; }
  return log.sort((a, b) => a.atMs - b.atMs);
}

test('G5c taxi violations come from telemetry: continuous wrong-way/overspeed episodes and separate re-entry', async () => {
  const { plugin, task } = await setup('taxi');
  const j = { ...task, etaS: 470, potholes: [], want: 'smooth' };
  for (const [reversals, cruise, grade] of [[0, 10, 1.25], [0, 12, 1], [1, 10, 1], [2, 10, .8], [1, 12, .8]]) {
    const events = violationRecording(j, { reversals, cruise });
    const scored = plugin.score(events, j);
    assert.equal(scored.valid, true, JSON.stringify(scored));
    assert.equal(scored.components.violations, grade, JSON.stringify({ reversals, cruise, scored }));
    assert.equal(scoreLog(tables.jobs, plugin, events, j).valid, true);
  }
});

 test('G5c factory comfort regression: a physically hard pickup brake lowers score without any client bump/grade beat', async () => {
  const { plugin, task } = await setup(), log = recording(task);
  const hard = { ...task, initialObservation: { ...task.initialObservation, z: -2, v: 8 } };
  const scored = plugin.score(log, hard);
  assert.equal(scored.valid, true, JSON.stringify(scored));
  assert.ok(scored.components.comfort < 1.25);
  assert.ok(scoreLog(tables.jobs, plugin, log, hard).quality < scoreLog(tables.jobs, plugin, log, task).quality);
});

test('G5c taxi regression: wrong-way on a nearby alternate one-way road is scored even outside the planned road IDs', async () => {
  const { t, ctx } = fixture(), m = await modules();
  t.roads.segments.push({ id: 90002, oneway: -1, selectable: true, componentIds: ['main', 'main'], points: [[10, 0], [10, 2400]] });
  ctx.vehicle.kind = 'car'; const plugin = m.makeTaxiPlugin(t), generated = plugin.makeTask(42, 'hoc_viec', ctx);
  assert.equal(generated.jobId, 'taxi');
  const task = { ...generated, potholes: [], want: 'smooth' }, log = recording(task);
  for (const e of log) if (e.kind === 'tel') e.payload.x = 10 * Math.max(0, Math.min(1, e.payload.z / 100, (2000 - e.payload.z) / 100));
  assert.equal(telemetryMetrics(log, task, t).metrics.wrongWayS, 0, 'G5a common only inspects stored route road IDs');
  const score = plugin.score(log, task); assert.equal(score.valid, true, JSON.stringify(score));
  assert.equal(score.components.violations, 1, 'read-only table roads, rather than client viol beats, supply alternate-road directions');
});

test('G5c malformed task regression: missing weather snapshot fails closed even through direct plugin.score', async () => {
  for (const id of ['xe_om', 'taxi']) {
    const { plugin, task } = await setup(id), log = recording(task), missing = clone(task);
    delete missing.weather;
    assert.equal(plugin.score(log, missing).valid, false);
    assert.equal(scoreLog(tables.jobs, plugin, log, missing).valid, false);
  }
});


test('G5c pure export regression: UI helper results are deeply frozen without freezing host input', async () => {
  const { passengerTransport: helpers } = await modules();
  const task = { jobId: 'taxi', passengerId: 'fixture-passenger' };
  const actions = helpers.actions(task), next = helpers.nextAction([], task);
  assert.ok(Object.isFrozen(actions) && actions.every(a => Object.isFrozen(a) && Object.isFrozen(a.payload)));
  assert.ok(Object.isFrozen(next) && Object.isFrozen(next.payload));
  const table = clone(detail), index = helpers.indexRoads(table);
  assert.ok(Object.isFrozen(index) && index.every(Object.isFrozen));
  assert.equal(Object.isFrozen(task), false);
  assert.equal(Object.isFrozen(table), false);
  assert.equal(Object.isFrozen(table.roads.segments), false);
});
