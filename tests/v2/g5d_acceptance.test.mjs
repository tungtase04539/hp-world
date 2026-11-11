import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { loadTables, replayLog, runTask, seededRandom } from './harness.mjs';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { telemetryMetrics, validateTransportEvents } from '../../js/shared/v2/jobs/transport/common.js';
import { shiftModifiers } from '../../js/shared/v2/jobs/rank.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import {resolveNx20Inputs} from '../helpers/nx20_inputs.mjs';
import {envSkip} from '../helpers/env_gate.mjs';

const tables = loadTables(undefined, ['jobs', 'jobs_transport', 'economy', 'needs']);
const detail = tables.jobs_transport, clone = structuredClone;
const modules = async () => ({
  ...await import('../../js/shared/v2/jobs/transport/route.js'),
  ...await import('../../js/shared/v2/jobs/transport/giao_hang.js'),
  ...await import('../../js/shared/v2/jobs/transport/xe_tai.js'),
  ...await import('../../js/jobs4/transport/giao_hang.js'),
  ...await import('../../js/jobs4/transport/xe_tai.js'),
  ...await import('../../js/jobs4/transport/route_sheet.js'),
  ...await import('../../js/jobs4/transport/gate_slip.js'),
  ...await import('../../js/jobs4/transport/gate_props.js'),
});
const event = (kind, atMs, payload, reactionMs = 421) => ({ kind, atMs, payload, reactionMs });
function fixture() {
  const t = clone(detail);
  t.roads.segments = [{ id: 90001, oneway: 0, selectable: true, componentIds: ['main', 'main'], points: [[0, 0], [0, 4000]] }];
  const anchor = (id, z) => ({ id, x: 0, z, zone: 'k1', selectable: true, name: { vi: id, en: id },
    access: { roadId: 90001, segmentIndex: 0, t: z / 4000, x: 0, z, componentId: 'main', distanceM: 0 } });
  t.anchors.pickups = [anchor('pickup.fixture', 0)];
  t.anchors.fronts = [100, 230, 420, 850, 1200, 1700, 2100, 2500, 3000, 3500].map((z, i) => ({ ...anchor('f' + i, z), door: { x: 0, z },
    address: { number: i + 1, fictional: true, label: { vi: `${i + 1} Phố thử`, en: `${i + 1} Test street` } } }));
  const ctx = { jobs: tables.jobs, weather: { rain: false }, vehicle: { kind: 'bike' }, role: 'tai_xe',
    initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 }, startAccess: t.anchors.pickups[0].access };
  return { t, ctx };
}
function recorder(task) {
  let at = 0, z = task.initialObservation.z, x = task.initialObservation.x, h = task.initialObservation.h, i = 0;
  const events = [], steps = [1003, 1081, 947, 1039];
  const tel = (nextZ = z, v = 0, nextH = h, nextX = x) => {
    const dt = steps[i++ % steps.length]; at += dt; z = nextZ; h = nextH; x = nextX;
    events.push(event('tel', at, { x, z, v, h, ...(task.trailer ? { a: 0 } : {}) }, dt));
  };
  const rest = until => { while (at < until) tel(); };
  const beat = (kind, payload) => { const time = at + 431; events.push(event(kind, time, payload)); return time; };
  const drive = (target, speed) => {
    const from = z, direction = Math.sign(target - z) || 1, distance = Math.abs(target - z), start = at;
    const ramp = speed / 2, duration = distance / speed + ramp;
    while (at < start + duration * 1000) {
      const dt = steps[i % steps.length] / 1000, s = Math.min(duration, (at - start) / 1000 + dt);
      const d = s < ramp ? s * s : s > duration - ramp ? distance - (duration - s) ** 2 : speed * (s - ramp / 2);
      const v = Math.max(0, Math.min(2 * s, speed, 2 * (duration - s)));
      tel(from + direction * d, direction * v);
    }
    tel(target, 0); tel();
  };
  return { events, tel, rest, beat, drive, get at() { return at; }, get z() { return z; } };
}
function deliveryLog(task, profile = 'perfect', m) {
  const r = recorder(task), order = task.stops.map(s => s.id);
  r.rest(2000);
  if (task.bulky) r.beat('tie', { strapId: task.rack.solutionId, action: 'tighten', order });
  for (let i = 0; i < task.stops.length; i++) {
    const s = task.stops[i]; r.drive(s.door.z, Math.min(task.vmax * .65, 8));
    r.rest(Math.max(r.at, (s.windowS[0] + 1) * 1000));
    r.beat('drop', { stopId: s.id, frontId: s.frontId, ...(!task.bulky && i === 0 ? { order } : {}) });
    r.tel();
  }
  r.rest(task.minDurationS * 1000 + 2000);
  return r.events;
}
function stationaryTruck(task, m, { corrections = 0, wrong = false, bump = 0 } = {}) {
  const r = recorder(task); r.rest(2000);
  if (task.rank === 'hoc_viec') for (const strapId of task.straps) { r.beat('tie', { strapId, action: 'tighten' }); r.tel(); }
  if (task.slip) {
    const fields = Object.keys(task.slip.truth);
    for (const [i, field] of fields.entries()) {
      const answer = task.slip.truth[field] === task.slip.shown[field];
      r.beat('slip', { field, match: wrong && i === 0 || i < corrections ? !answer : answer }); r.tel();
      if (i < corrections && !wrong) { r.beat('slip', { field, match: answer }); r.tel(); }
    }
    r.beat('stamp', {}); r.tel(); r.beat('hitch', { action: 'attach' }); r.tel();
    r.rest(r.at + task.loading.durationS * 1000 + 2000);
  }
  const end = task.rank === 'tho_ca' ? task.parking.z + 1.5 : task.parking.z;
  r.drive(end + (task.requireReverse ? 2 : 0), 6);
  if (task.requireReverse) r.drive(end, 1);
  for (let i = 0; i < bump; i++) { r.beat('bump', { impactMps: 4 }); r.tel(); }
  r.rest(task.minDurationS * 1000 + 3000);
  return r.events;
}
async function truckSetup(rank = 'tho_ca', offset = 0, angle = 0) {
  const m = await modules(), { t, ctx } = fixture();
  ctx.vehicle.kind = { hoc_viec: 'ba_gac', tho: 'small_truck', tho_ca: 'container_tractor' }[rank];
  ctx.port = { gate: { id: 'gate', x: 0, z: 0, h: 0 }, bays: Array.from({ length: 6 }, (_, i) => ({ id: 'bay' + i, x: offset, z: rank === 'tho_ca' ? 1998.5 : 2000, h: angle, width: 3.2 })),
    docks: Array.from({ length: 2 }, (_, i) => ({ id: 'dock' + i, x: offset, z: 2000, h: angle, width: 2.6 })),
    loading: { id: 'load', x: 0, z: 0, h: 0, durationS: 8 },
    route: { ok: true, points: [[0, 0], [0, 2000]], roadIds: [90001], distanceM: 2000 } };
  const plugin = m.makeXeTaiPlugin(t), task = plugin.makeTask(42, rank, ctx);
  assert.equal(task.jobId, 'xe_tai', JSON.stringify(task));
  return { m, t, ctx, plugin, task };
}

test('G5d route.js regression: rejects non-permutation and directed no-path; stable ties never cross a gap', async () => {
  const { planRoute } = await modules(), { t } = fixture();
  const start = t.anchors.pickups[0], stops = t.anchors.fronts.slice(0, 3).map((s, i) => ({ ...s, id: 's' + i }));
  const input = { start, stops, order: ['s2', 's0', 's1'] };
  const a = planRoute(t, input); assert.equal(a.ok, true); assert.equal(a.legs.length, 3); assert.deepEqual(a, planRoute(t, input)); assert.ok(Object.isFrozen(a));
  for (const order of [['s0', 's1'], ['s0', 's0', 's2'], ['s0', 's1', 'else']]) assert.equal(planRoute(t, { ...input, order }).code, 'order_not_permutation');
  t.roads.segments[0].oneway = 1;
  assert.equal(planRoute(t, input).code, 'no_path');
  assert.equal(planRoute(t, { ...input, order: ['s0', 's1', 's2'] }).ok, true);
  const before = JSON.stringify(t); planRoute(t, input); assert.equal(JSON.stringify(t), before);
  const tie = fixture().t;
  tie.roads.segments = [
    { id: 'a', oneway: 1, selectable: true, points: [[0, 0], [1, 1], [2, 0]] },
    { id: 'b', oneway: 1, selectable: true, points: [[0, 0], [1, -1], [2, 0]] },
  ];
  const access = (roadId, segmentIndex, u, x, z) => ({ roadId, segmentIndex, t: u, x, z, componentId: 'main' });
  const request = { start: { access: access('a', 0, 0, 0, 0) }, stops: [{ id: 's', access: access('a', 1, 1, 2, 0) }], order: ['s'] };
  const chosen = planRoute(tie, request); tie.roads.segments.reverse(); assert.deepEqual(planRoute(tie, request), chosen);
  assert.deepEqual(chosen.points, [[0, 0], [1, 1], [2, 0]]);
});

test('G5d giao_hang.js regression: factory replay rejects wrong door; all ranks/roles have immutable seeded assignments', async () => {
  const m = await modules();
  for (const rank of ['hoc_viec', 'tho', 'tho_ca']) for (const role of ['tai_xe', 'chang_1', 'chang_2']) {
    const { t, ctx } = fixture(); ctx.role = role; ctx.vehicle.kind = rank === 'hoc_viec' ? 'bike' : 'motorbike';
    const plugin = m.makeGiaoHangPlugin(t), before = JSON.stringify(t), c = JSON.stringify(ctx);
    const task = plugin.makeTask(42, rank, ctx); assert.equal(task.jobId, 'giao_hang', JSON.stringify(task));
    assert.equal(task.role, role); assert.deepEqual(task, plugin.makeTask(42, rank, ctx)); assert.ok(Object.isFrozen(task.stops[0]));
    assert.ok(task.stops.length >= (rank === 'hoc_viec' ? 3 : rank === 'tho' ? 4 : 5));
    assert.ok(task.stops.length <= (rank === 'hoc_viec' ? 3 : rank === 'tho' ? 5 : 6));
    assert.ok(task.etaS >= 240 && task.etaS <= 480); assert.equal(plugin.minDurationS(task), task.route.distanceM / (1.05 * task.vmax));
    const log = deliveryLog(task, 'perfect', m), score = scoreLog(tables.jobs, plugin, log, task);
    assert.equal(score.valid, true, JSON.stringify(score)); assert.ok(Math.abs(score.quality - 1.25) <= .03, JSON.stringify(score));
    assert.deepEqual(score, replayLog(tables, plugin, task, log));
    assert.deepEqual(score, scoreLog(tables.jobs, plugin, log, { ...task, effects: { heavyTaskMul: .1 } }));
    const wrong = clone(log); wrong.find(e => e.kind === 'drop').payload.frontId = 'wrong-door';
    assert.equal(plugin.score(wrong, task).flags.includes('wrong_door'), true);
    assert.equal(JSON.stringify(t), before); assert.equal(JSON.stringify(ctx), c);
    const last = log.findLast(e => e.kind === 'tel').payload;
    assert.equal(validateTransportEvents(log, task, { table: t, position: last, finishRequest: { events: log } }).ok, true);
    assert.equal(validateTransportEvents(log, task, { table: t, position: { x: 9999, z: 0 } }).code, 'pos_mismatch');
  }
});

test('G5d delivery boundaries: committed permutation cannot change windows/baseline; remote/moving/duplicate and foreign relay logs fail', async () => {
  const m = await modules(), { t, ctx } = fixture();
  const plugin = m.makeGiaoHangPlugin(t), task = plugin.makeTask(7, 'hoc_viec', ctx), log = deliveryLog(task, 'perfect', m);
  const drop = log.find(e => e.kind === 'drop');
  const altered = clone(log); altered.find(e => e.kind === 'drop').payload.order = task.stops.map(s => s.id).slice(1);
  assert.equal(plugin.score(altered, task).valid, false);
  const duplicate = clone(log); duplicate.push({ ...clone(drop), atMs: log.at(-1).atMs + 421 });
  assert.equal(plugin.score(duplicate, task).valid, false);
  const remote = clone(log); const other = task.stops.at(-1); remote.find(e => e.kind === 'drop').payload = { ...drop.payload, stopId: other.id, frontId: other.frontId };
  assert.equal(plugin.score(remote, task).valid, false);
  assert.equal(plugin.score(log, { ...task, role: 'someone' }).valid, false);
  assert.equal(m.deliveryRules.hotWord(180, t), 'Nóng'); assert.equal(m.deliveryRules.hotWord(180.001, t), 'Ấm');
  assert.equal(m.deliveryRules.hotWord(360, t), 'Ấm'); assert.equal(m.deliveryRules.hotWord(360.001, t), 'Nguội');
  const w = [100, 190];
  for (const at of [100, 190]) assert.equal(m.deliveryRules.windowGrade(at, w), 1.25);
  for (const at of [99.999, 190.001]) assert.equal(m.deliveryRules.windowGrade(at, w), .8);
  const rack = m.deliveryRules.rack(task.stops, t); assert.equal(rack.ok, true);
  assert.equal(m.deliveryRules.validateRack(rack, rack.solution).ok, true);
  const collision = rack.solution.map(p => ({ ...p, row: 0, col: 0 })); assert.equal(m.deliveryRules.validateRack(rack, collision).ok, false);
});

test('G5d xe_tai.js regression: wrong gate answer rejected; five fields, 0–2 seeded mismatches, corrections and required phases', async () => {
  for (const rank of ['hoc_viec', 'tho', 'tho_ca']) {
    const { m, t, ctx, plugin, task } = await truckSetup(rank);
    assert.deepEqual(task, plugin.makeTask(42, rank, ctx));
    const log = stationaryTruck(task, m), score = scoreLog(tables.jobs, plugin, log, task);
    assert.equal(score.valid, true, JSON.stringify(score)); assert.ok(Math.abs(score.quality - 1.25) <= .03, JSON.stringify(score));
    assert.deepEqual(score, replayLog(tables, plugin, task, log));
    assert.deepEqual(score, scoreLog(tables.jobs, plugin, log, { ...task, needs: { effects: { heavyTaskMul: 9 } } }));
    assert.equal(task.components.slip, rank === 'tho_ca'); assert.equal(!!task.trailer, rank === 'tho_ca');
    const incorrect = stationaryTruck(task, m, { wrong: true });
    if (rank === 'tho_ca') {
      assert.equal(plugin.score(incorrect, task).valid, false);
      for (const field of Object.keys(task.slip.truth)) {
        const bad = clone(log), a = bad.find(e => e.kind === 'slip' && e.payload.field === field); a.payload.match = !a.payload.match;
        assert.equal(plugin.score(bad, task).valid, false, field);
      }
      for (const kind of ['stamp', 'hitch']) assert.equal(plugin.score(log.filter(e => e.kind !== kind), task).valid, false, kind);
      const twice = stationaryTruck(task, m, { corrections: 1 }); assert.equal(plugin.score(twice, task).components.slip, 1);
      const early = { ...task, loading: { ...task.loading, durationS: task.minDurationS * 2 } }; assert.equal(plugin.score(log, early).valid, false);
    } else {
      assert.equal(task.components.slip, false); assert.equal(score.flags.includes('gate'), false);
      if (rank === 'hoc_viec') assert.equal(plugin.score(log.filter(e => e.kind !== 'tie'), task).valid, false);
    }
    const badPark = { ...task, parking: { ...task.parking, x: 10 } }; assert.equal(plugin.score(log, badPark).components.park, .8);
    const bumped = plugin.score(stationaryTruck(task, m, { bump: 1 }), task); assert.ok(bumped.quality < score.quality); assert.ok(bumped.valid);
    const last = log.findLast(e => e.kind === 'tel').payload;
    const trusted = validateTransportEvents(log, task, { table: t, position: last, finishRequest: { events: log }, replayTrailer: m.truckRules.replayTrailer });
    assert.equal(trusted.ok, true, JSON.stringify(trusted));
  }
  const { plugin, ctx } = await truckSetup();
  const counts = new Set();
  for (let seed = 0; seed < 48; seed++) { const task = plugin.makeTask(seed, 'tho_ca', ctx); counts.add(Object.keys(task.slip.truth).filter(k => task.slip.truth[k] !== task.slip.shown[k]).length); }
  assert.deepEqual([...counts].sort(), [0, 1, 2]);
});

test('G5d parking solver edges and rank calibration: no client grade, optional stages renormalized', async () => {
  for (const rank of ['hoc_viec', 'tho', 'tho_ca']) for (const [name, offset, angle, expected] of [['perfect', .25, 3, 1.25], ['good', .6, 8, 1], ['miss', .601, 8.01, .8]]) {
    const { m, plugin, task } = await truckSetup(rank, offset, angle * Math.PI / 180);
    const log = stationaryTruck(task, m), result = plugin.score(log, task);
    assert.equal(result.valid, true, JSON.stringify(result)); assert.equal(result.components.park, expected, rank + ':' + name);
    assert.equal(plugin.score([...log.slice(0, -1), { ...log.at(-1), payload: { ...log.at(-1).payload, quality: 1.25 } }], task).valid, false);
  }
});

test('G5d common authority boundary rejects fast reactions, uniform intervals and teleports in both plugins', async () => {
  const m = await modules(), { t, ctx } = fixture(), d = m.makeGiaoHangPlugin(t), dt = d.makeTask(42, 'hoc_viec', ctx), dl = deliveryLog(dt, 'perfect', m);
  const truck = await truckSetup('tho'), tl = stationaryTruck(truck.task, m);
  for (const [p, task, log] of [[d, dt, dl], [truck.plugin, truck.task, tl]]) {
    const bot = clone(log); bot[0].reactionMs = 119; assert.equal(scoreLog(tables.jobs, p, bot, task).valid, false);
    const teleport = clone(log); teleport.find(e => e.kind === 'tel').payload.x = 1e6; assert.equal(scoreLog(tables.jobs, p, teleport, task).valid, false);
    const uniform = Array.from({ length: 7 }, (_, i) => event('tel', (i + 1) * 1000, { x: task.initialObservation.x, z: task.initialObservation.z, v: 0, h: 0 }, 1000));
    const a = scoreLog(tables.jobs, p, uniform, task); assert.equal(a.valid, false); assert.ok(a.flags.includes('zero_jitter'));
  }
});

class Element {
  constructor(doc, tag = 'div') { this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.children = []; this.style = { setProperty(k, v) { this[k] = v; } }; this.dataset = {}; this.attrs = {}; this.listeners = new Map(); this.className = ''; this.hidden = false; }
  appendChild(e) { e.remove(); this.children.push(e); e.parentNode = this; return e; }
  append(...els) { els.forEach(e => this.appendChild(e)); }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  replaceChildren(...els) { [...this.children].forEach(e => e.remove()); this.append(...els); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(k, f) { if (!this.listeners.has(k)) this.listeners.set(k, new Set()); this.listeners.get(k).add(f); }
  removeEventListener(k, f) { this.listeners.get(k)?.delete(f); }
  dispatchEvent(e) { for (const f of this.listeners.get(e.type) || []) f(e); }
  contains(e) { return this === e || this.children.some(c => c.contains(e)); }
  focus() { this.ownerDocument.activeElement = this; }
  getBoundingClientRect() { return { x: 0, y: 0, width: 1280, height: 720 }; }
  get classList() { return { add: (...s) => { this.className += ' ' + s.join(' '); } }; }
  querySelectorAll() { return []; }
}
function dom() {
  const doc = new Element(null, 'document'); doc.ownerDocument = doc; doc.createElement = tag => new Element(doc, tag); doc.activeElement = doc;
  const host = new Element(doc), renders = [], ownership = { camera: 0, controls: 0, scene: 0 }, cameras = [];
  const kit = { ensureCss() {}, render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name => [name, props => {
    renders.push(name); const el = new Element(doc); if (name === 'MiniGameFrame') el.append(props.headerElement, props.bodyElement, props.footerElement); return el;
  }])), update() {} };
  let atMs = 0, observation = { x: 0, z: 0, h: 0, v: 0 }, actions;
  const ports = { kit, clock: { now: () => atMs }, vehicle: { observe: () => observation }, emit: () => {}, settings: { touch: false },
    camera: { acquire() { ownership.camera++; return { apply: (p, o) => cameras.push({ p, o }), release: () => ownership.camera-- }; } },
    controls: { claimContextActions(a) { actions = a; ownership.controls++; return () => { ownership.controls--; }; } },
    scene: { acquire() { ownership.scene++; return { update() {}, dispose: () => ownership.scene-- }; } } };
  return { doc, host, ports, renders, ownership, cameras, actions: () => actions, setTime: t => { atMs = t; }, setPose: p => { observation = p; } };
}

test('G5d route_sheet.js regression: only local permutations; keyboard/drag and bulky 3×3 load have bounded COMMON commit', async () => {
  const m = await modules(), { t, ctx } = fixture(), task = m.makeGiaoHangPlugin(t).makeTask(42, 'hoc_viec', ctx), s = dom();
  const changes = [], sheet = m.createRouteSheet(s.host, { task, table: t, onChange: order => changes.push(order), onStart() {} });
  assert.equal(sheet.reorder([task.stops[1].id, task.stops[0].id, task.stops[2].id]), true);
  assert.equal(sheet.reorder([task.stops[0].id]), false); assert.equal(changes.length, 1);
  assert.deepEqual(task.route.order, task.stops.map(x => x.id)); assert.equal(sheet.suggest(), true);
  sheet.lock(); assert.equal(sheet.reorder(task.stops.map(x => x.id).reverse()), false);
  sheet.dispose(); sheet.dispose(); assert.equal(s.host.children.length, 0);
});

test('G5d gate_slip.js regression: comparing five real fields never accepts unchecked stamp', async () => {
  const m = await modules(), { task } = await truckSetup(), s = dom(), events = [];
  const slip = m.createGateSlip(s.host, { task, lang: 'vi', onAnswer: (field, match) => events.push({ field, match }), onStamp: () => events.push('stamp') });
  assert.equal(slip.stamp(), false);
  for (const field of Object.keys(task.slip.truth)) slip.answer(field, task.slip.truth[field] === task.slip.shown[field]);
  assert.equal(slip.stamp(), true); assert.equal(events.length, 6); slip.dispose(); assert.equal(s.host.children.length, 0);
});

test('G5d gate_props.js regression: exactly two prop kinds, D5 bounds/budgets and valid-stamp-only 80°/1.2s; shared resources survive disposal', async () => {
  const m = await modules(), THREE = await import('three');
  const { createPortProps } = await import('../../js/jobs4/port/props.js');
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
    const shared = new THREE.MeshStandardMaterial(); let sharedDisposals = 0; shared.addEventListener('dispose', () => sharedDisposals++);
    const borrowed = createPortProps({ profile, materialFactory: () => ({ material: shared, owned: false }) });
    borrowed.container(); borrowed.quay({ alreadyPresent: true });
    const scene = new THREE.Scene(), gate = m.createGateProps({ profile, design: PORT_DESIGN, materialFactory: () => ({ material: shared, owned: false }) }); scene.add(gate.root);
    assert.deepEqual(gate.kinds, ['gate_booth', 'gate_barrier']);
    assert.equal(gate.stats().calls, 3); assert.equal(gate.stats().byKind.gate_booth.calls, 2);
    assert.equal(gate.stats().byKind.gate_barrier.calls, 1);
    const box = new THREE.Box3().setFromObject(gate.booth); const size = box.getSize(new THREE.Vector3());
    assert.deepEqual(size.toArray().map(x => Number(x.toFixed(5))), [2, 2.6, 2]);
    const stats = gate.stats();
    assert.ok(stats.byKind.gate_booth.tris <= ({ T3: 800, T2: 800, T2M: 400, T1: 200, T0: 80 })[profile]);
    assert.ok(stats.byKind.gate_barrier.tris <= ({ T3: 160, T2: 160, T2M: 80, T1: 40, T0: 20 })[profile]);
    gate.update({ atMs: 0, stampValid: false }); gate.update({ atMs: 5000, stampValid: false }); assert.equal(gate.angleDeg, 0);
    gate.update({ atMs: 5001, stampValid: true }); gate.update({ atMs: 5601, stampValid: true }); assert.ok(Math.abs(gate.angleDeg - 40) < 1e-8);
    gate.update({ atMs: 6201, stampValid: true }); assert.equal(gate.angleDeg, 80);
    const local = []; gate.root.traverse(o => { if (o.geometry) { local.push(o.geometry); o.geometry.addEventListener('dispose', () => { o.userData.disposed = true; }); } });
    gate.dispose(); gate.dispose(); assert.equal(sharedDisposals, 0); assert.equal(gate.root.parent, null); assert.equal(gate.stats().geometries, 0);
    assert.ok(borrowed.stats().geometries > 0); borrowed.dispose(); assert.equal(sharedDisposals, 0); shared.dispose();
  }
  const { buildVehicleGeometry } = await import('../../js/v2/vehicle_kit.js');
  for (const kind of ['ba_gac', 'small_truck', 'container_tractor', 'skeletal_trailer_40']) {
    const g = buildVehicleGeometry(kind, { profile: 'T0' }); g.computeBoundingBox();
    assert.ok(g.boundingBox.max.x - g.boundingBox.min.x < 6); g.dispose();
  }
});

test('G5d mountGiaoHang/mountXeTai regressions: injected monotonic observations, no fake times, camera/input/scene cleanup on remount', async () => {
  const m = await modules(), { t, ctx } = fixture(), d = m.makeGiaoHangPlugin(t).makeTask(42, 'hoc_viec', ctx);
  const truck = await truckSetup('tho');
  for (const [mount, task, table] of [[m.mountGiaoHang, d, t], [m.mountXeTai, truck.task, truck.t]]) {
    const s = dom(); Object.assign(s.ports, { table, task, jobs: tables.jobs });
    const before = JSON.stringify(task), ui = mount(s.host, s.ports);
    assert.deepEqual(s.renders.sort(), ['MiniGameFrame', 'QualityMeter', 'ShiftTimer']);
    s.setTime(1003); ui.update(); assert.equal(ui.events[0].atMs, 1003); assert.equal(ui.events[0].reactionMs, 1003);
    ui.update(); assert.equal(ui.events.length, 1, 'no catch-up or duplicated observations');
    s.setTime(100); ui.update(); assert.equal(ui.state.error, 'clock_order');
    ui.dispose(); ui.dispose(); assert.deepEqual(s.ownership, { camera: 0, controls: 0, scene: 0 }); assert.equal(s.host.children.length, 0);
    assert.equal([...s.doc.listeners.values()].reduce((n, v) => n + v.size, 0), 0);
    assert.equal(JSON.stringify(task), before);
  }
});

test('G5d source/table/layout contracts and G0 named modifier-port fixture; optional historical archive root', async t => {
  const m = await modules();
  for (const name of ['makeGiaoHangPlugin', 'makeXeTaiPlugin', 'planRoute', 'mountGiaoHang', 'mountXeTai']) assert.equal(typeof m[name], 'function', name);
  const base = process.env.G5D_HISTORY_BASE;
  if (base === undefined) {
    t.diagnostic('G5D_HISTORY_BASE: dispatch-root parity unrequested; ' + (envSkip('G5D_HISTORY_BASE', {missing:['explicit dispatch-root archive'], owner:'G5d', hint:'set G5D_HISTORY_BASE to request historical equality'}) || 'ENV G5D_HISTORY_BASE: absent opt-in (owner G5d)'));
  } else {
    assert.ok(base.trim(), 'G5D_HISTORY_BASE: empty explicit path');
    for (const file of ['index.html', 'js/main.js', 'js/vehicles.js', 'js/shared/constants.js', 'js/ride.js', 'js/input.js', 'js/v2/registry.js', 'js/phone/apps.js', 'js/shared/v2/jobs/transport/common.js', 'js/shared/v2/jobs/port/design.js', 'js/jobs4/port/props.js']) {
      let original;
      try { original = fs.readFileSync(base + '/' + file); }
      catch (error) { throw Error('G5D_HISTORY_BASE/' + file + ': ' + error.message); }
      assert.deepEqual(fs.readFileSync(new URL('../../' + file, import.meta.url)), original, file);
    }
  }
  for (const file of ['route', 'giao_hang', 'xe_tai']) {
    const source = fs.readFileSync(new URL(`../../js/shared/v2/jobs/transport/${file}.js`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\b(?:window|document|fetch|localStorage|sessionStorage|setTimeout)\b|Math\.random|Date\./);
  }
  const modifierPort = Object.freeze({ name: 'G0.rows/G2.shiftModifiers fixture', read: q => shiftModifiers(tables, q) });
  assert.deepEqual(modifierPort.read({ jobId: 'giao_hang', gameHour: 10, weather: 'rain' }), [.1, .15]);
  assert.deepEqual(modifierPort.read({ jobId: 'giao_hang', gameHour: 13, weather: 'rain' }), [.15]);
  assert.deepEqual(modifierPort.read({ jobId: 'xe_tai', gameHour: 12, weather: 'rain' }), [.1]);
  const input = resolveNx20Inputs('g5d', {override:process.env.G5D_INPUT}); t.after(input.dispose);
  const attach = input.dir;
  for (const name of ['giao_hang', 'xe_tai']) {
    const svg = fs.readFileSync(`${attach}/d5/assets/layouts/${name}.svg`, 'utf8'), row = detail.transportDetails[name];
    assert.equal(createHash('sha256').update(svg).digest('hex'), row.layout.sha256);
    assert.deepEqual(svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number), row.layout.viewBox);
    assert.equal([...svg.matchAll(/<(?![\/? !])[a-zA-Z][\w:-]*\b/g)].length, row.layout.elementCount);
  }
});

test('G5d configured ranks calibrate average/sloppy with telemetry damage and fixed original baseline', async () => {
  const m = await modules();
  assert.equal(m.deliveryRules.efficiencyGrade(1.15, detail), 1.25);
  assert.equal(m.deliveryRules.cracks({ maxDecelMps2: 4.5, potholeHits: [], bumpCount: 0 }, detail), 0);
  assert.equal(m.deliveryRules.cracks({ maxDecelMps2: 4.501, potholeHits: [], bumpCount: 0 }, detail), 1);
  for (const rank of ['hoc_viec', 'tho', 'tho_ca']) {
    const { plugin, task, m: mm } = await truckSetup(rank);
    for (const [profile, expected] of [['average', 1], ['sloppy', .8]]) {
      const fixtureTask = { ...clone(task), parking: { ...task.parking, x: profile === 'average' ? .5 : 2 } };
      const log = stationaryTruck(fixtureTask, mm, { corrections: rank === 'tho_ca' ? profile === 'average' ? 1 : 2 : 0, bump: profile === 'average' ? 1 : 2 });
      const result = scoreLog(tables.jobs, plugin, log, fixtureTask);
      assert.equal(result.valid, true, JSON.stringify(result)); assert.ok(Math.abs(result.quality - expected) <= .03, rank + ':' + JSON.stringify(result));
    }
  }
});

test('G5d delivery rank calibration through scoreLog uses actual late/damaged/detoured logs', async () => {
  const m = await modules();
  for (const rank of ['hoc_viec', 'tho', 'tho_ca']) {
    const { t, ctx } = fixture(); ctx.vehicle.kind = rank === 'hoc_viec' ? 'bike' : 'motorbike';
    const p = m.makeGiaoHangPlugin(t), task = p.makeTask(42, rank, ctx);
    assert.equal(task.jobId, 'giao_hang');
    // Deliberately slow, late logs are still valid work, never a client fine.
    const sloppy = clone(deliveryLog(task, 'perfect', m));
    const delay = 500000; sloppy.forEach(e => { e.atMs += delay; });
    const firstTel = sloppy.find(e => e.kind === 'tel'); firstTel.reactionMs += delay;
    const result = scoreLog(tables.jobs, p, sloppy, task);
    assert.equal(result.valid, true, JSON.stringify(result)); assert.ok(result.quality < 1.25);
    assert.equal('fine' in result, false);
    // Their own task/log is replayed; a relay cannot send another member's ids.
    const other = p.makeTask(42, rank, { ...ctx, role: 'chang_1' });
    assert.equal(p.score(sloppy, other).valid, false);
  }
});

test('G5dBF D2.19: main-network starts reach gate, six bays and docks for both truck ranks', async () => {
  const m = await modules(), port = m.truckRules.portAnchors(detail, 8), plugin = m.makeXeTaiPlugin(detail);
  const starts = detail.anchors.pickups.filter(p => ['pickup.cang_hoang_dieu', 'pickup.nha_hat_lon'].includes(p.id));
  assert.equal(starts.length, 2);
  for (const rank of ['tho', 'tho_ca']) for (const start of starts) {
    const kind = rank === 'tho' ? 'small_truck' : 'container_tractor';
    for (const target of [port.gate, ...port.bays, ...port.docks, port.loading]) {
      assert.equal(target.access.componentId, 'main');
      const route = m.planRoute(detail, start.access, target.access, { vehicleKind: kind });
      assert.equal(route.ok, true, `${rank}:${start.id}:${target.id}:${route.code}`);
      assert.deepEqual(route.points.at(-1), [target.x, target.z]);
    }
    const task = plugin.makeTask(42, rank, { jobs: tables.jobs, weather: { rain: false }, vehicle: { kind },
      initialObservation: { atMs: 0, x: start.access.x, z: start.access.z, h: 0, v: 0 }, startAccess: start.access, loadingDurationS: 8 });
    assert.equal(task.jobId, 'xe_tai', JSON.stringify(task)); assert.equal(task.route.ok, true);
  }
});

// Fixed driving behaviour: one/two bumps, a wrong turn adding 60% of the
// original route, and half/all handovers late. No score or task edits.
function calibratedDeliveryLog(task, profile) {
  const r = recorder(task), order = task.stops.map(s => s.id), speed = Math.min(task.vmax * .65, 8);
  r.rest(2000);
  if (task.bulky) { r.beat('tie', { strapId: task.rack.solutionId, action: 'tighten', order }); r.tel(); }
  for (let n = 0; n < (profile === 'average' ? 1 : 2); n++) { r.beat('bump', { impactMps: 1 }); r.tel(); }
  const firstLate = profile === 'average' ? Math.ceil(task.stops.length / 2) : 0;
  for (const [i, s] of task.stops.entries()) {
    if (i === firstLate) { const origin = r.z; r.drive(origin + task.plannedLengthM * .3, speed); r.drive(origin, speed); }
    r.drive(s.door.z, speed);
    r.rest((s.windowS[i >= firstLate ? 1 : 0] + (i >= firstLate ? 2 : 1)) * 1000);
    r.beat('drop', { stopId: s.id, frontId: s.frontId, ...(!task.bulky && i === 0 ? { order } : {}) }); r.tel();
  }
  r.rest(task.minDurationS * 1000 + 2000);
  return r.events;
}

test('G5dBF D1.6: fixed seed average/sloppy delivery logs calibrate all ranks and roles through scoreLog', async reporter => {
  const m = await modules();
  for (const rank of ['hoc_viec', 'tho', 'tho_ca']) for (const role of ['tai_xe', 'chang_1', 'chang_2']) {
    const { t, ctx } = fixture(); ctx.role = role; ctx.vehicle.kind = rank === 'hoc_viec' ? 'bike' : 'motorbike';
    const plugin = m.makeGiaoHangPlugin(t), task = plugin.makeTask(42, rank, ctx), original = JSON.stringify(task);
    for (const [profile, expected] of [['average', 1], ['sloppy', .8]]) {
      const log = calibratedDeliveryLog(task, profile), result = scoreLog(tables.jobs, plugin, log, task);
      assert.equal(result.valid, true, `${rank}/${role}/${profile}: ${JSON.stringify(result)}`);
      assert.ok(Math.abs(result.quality - expected) <= .03, `${rank}/${role}/${profile}: ${JSON.stringify(plugin.score(log, task))}`);
      assert.deepEqual(result, replayLog(tables, plugin, task, log));
      assert.deepEqual(log, calibratedDeliveryLog(task, profile));
      assert.equal(JSON.stringify(task), original);
      reporter.diagnostic(`${rank}/${role}/${profile}: quality=${result.quality.toFixed(6)}`);
      if (process.env.G5D_EVIDENCE_DIR) {
        fs.mkdirSync(process.env.G5D_EVIDENCE_DIR, { recursive: true });
        fs.writeFileSync(`${process.env.G5D_EVIDENCE_DIR}/${rank}_${role}_${profile}.json.gz`,
          gzipSync(JSON.stringify({ seed: 42, rank, role, profile, task, log, result, components: plugin.score(log, task).components })));
      }
    }
  }
  // xe_tai has one authoritative role (tai_xe); keep its rank profiles in
  // the same fixed-seed evidence set instead of silently treating the truck
  // scorer as covered by the delivery relay roles.
  for (const rank of ['hoc_viec', 'tho', 'tho_ca']) {
    const setup = await truckSetup(rank);
    for (const [profile, expected] of [['average', 1], ['sloppy', .8]]) {
      const fixtureTask = { ...clone(setup.task), parking: { ...setup.task.parking, x: profile === 'average' ? .5 : 2 } };
      const log = stationaryTruck(fixtureTask, m, { corrections: rank === 'tho_ca' ? profile === 'average' ? 1 : 2 : 0, bump: profile === 'average' ? 1 : 2 });
      const result = scoreLog(tables.jobs, setup.plugin, log, fixtureTask);
      assert.equal(result.valid, true, `xe_tai/${rank}/${profile}: ${JSON.stringify(result)}`);
      assert.ok(Math.abs(result.quality - expected) <= .03, `xe_tai/${rank}/${profile}: ${JSON.stringify(result)}`);
      reporter.diagnostic(`xe_tai/${rank}/tai_xe/${profile}: quality=${result.quality.toFixed(6)}`);
      if (process.env.G5D_EVIDENCE_DIR) fs.writeFileSync(`${process.env.G5D_EVIDENCE_DIR}/xe_tai_${rank}_tai_xe_${profile}.json.gz`,
        gzipSync(JSON.stringify({ seed: 42, rank, role: 'tai_xe', profile, task: fixtureTask, log, result, components: setup.plugin.score(log, fixtureTask).components })));
    }
  }
});

test('G5dBF D3: truck finish uses the trailer parking anchor, with a complete mounted replay', async () => {
  const { m, t, task } = await truckSetup('tho_ca'), s = dom();
  const ui = m.mountXeTai(s.host, { ...s.ports, table: t, jobs: tables.jobs, task });
  for (const e of stationaryTruck(task, m)) {
    s.setTime(e.atMs);
    if (e.kind === 'tel') { s.setPose(e.payload); ui.update(); }
    else if (e.kind === 'slip') assert.equal(ui.answer(e.payload.field, e.payload.match), true);
    else if (e.kind === 'stamp') assert.equal(ui.stamp(), true);
    else if (e.kind === 'hitch') assert.equal(ui.primary(), true);
  }
  assert.equal(ui.state.phase, 'drive');
  assert.equal(ui.primary(), true, 'tractor centre is 1.5m from the trailer parking anchor');
  assert.equal(ui.state.completed, true); assert.equal(ui.score.valid, true);
  ui.dispose(); assert.deepEqual(s.ownership, { camera: 0, controls: 0, scene: 0 });
});

test('G5dBF D2.21: reordered driving log retains locked windows and start-to-finish baseline', async () => {
  const m = await modules();
  for (const rank of ['hoc_viec', 'tho_ca']) {
    const { t, ctx } = fixture(); ctx.vehicle.kind = rank === 'hoc_viec' ? 'bike' : 'motorbike';
    const plugin = m.makeGiaoHangPlugin(t), task = plugin.makeTask(42, rank, ctx), before = JSON.stringify(task);
    const order = task.stops.map(s => s.id).reverse(), r = recorder(task), windows = task.stops.map(s => [...s.windowS]);
    const route = m.planRoute(t, { start: task.start, stops: task.stops, order, vehicleKind: task.vehicleKind });
    assert.ok(route.distanceM > task.plannedLengthM);
    r.rest(2000);
    if (task.bulky) { r.beat('tie', { strapId: task.rack.solutionId, action: 'tighten', order }); r.tel(); }
    for (const [i, id] of order.entries()) {
      const s = task.stops.find(s => s.id === id); r.drive(s.door.z, Math.min(task.vmax * .65, 8));
      r.rest((s.windowS[0] + 1) * 1000);
      r.beat('drop', { stopId: id, frontId: s.frontId, ...(!task.bulky && i === 0 ? { order } : {}) }); r.tel();
    }
    r.rest(task.minDurationS * 1000 + 2000);
    const result = plugin.score(r.events, task), metrics = telemetryMetrics(r.events, task, t).metrics;
    assert.equal(scoreLog(tables.jobs, plugin, r.events, task).valid, true, JSON.stringify(result));
    assert.deepEqual(result.committedOrder, order);
    assert.equal(result.components.time, result.receipts.reduce((sum, e) => {
      const s = task.stops.find(s => s.id === e.stopId); return sum + m.deliveryRules.windowGrade(e.atMs / 1000, s.windowS);
    }, 0) / task.stops.length);
    assert.equal(result.components.efficiency, m.deliveryRules.efficiencyGrade(metrics.distanceM / task.plannedLengthM, t));
    assert.ok(result.components.efficiency < 1.25);
    assert.deepEqual(task.stops.map(s => s.windowS), windows); assert.equal(JSON.stringify(task), before);
    assert.deepEqual(metrics.finalPosition, task.stops[0].door);
    const changed = clone(r.events); changed.findLast(e => e.kind === 'drop').payload.order = task.route.order;
    assert.equal(plugin.score(changed, task).flags[0], 'order_inconsistent');
  }
});

test('G5dBF D2.18: physical rack fit uses D5 parcels and D7 cargo envelopes, including oversize rejection', async () => {
  const m = await modules(), { VEHICLE_KIT_DATA: d7 } = await import('../../js/v2/vehicle_kit_data.js');
  const props = detail.transportDetails.giao_hang.props;
  // D7 slot [X width, Y height, Z depth], reordered to D5 width/depth/height.
  const slotXYZ = d7.vehicles.small_truck.sockets.cargoSlots[0].size, slot = [slotXYZ[0], slotXYZ[2], slotXYZ[1]];
  const boxXYZ = d7.vehicles.small_truck.dims.cargoBox;
  assert.ok(slotXYZ[0] * 2 <= boxXYZ[0] && slotXYZ[1] <= boxXYZ[1] && slotXYZ[2] <= boxXYZ[2]);
  const cargo = [...slot];
  const pieces = [{ id: 'bulky', rows: 3, cols: 2, dims: props.parcel_l.dims },
    { id: 'heavy', rows: 3, cols: 3, dims: PORT_DESIGN.props.props.sack_25.dims },
    { id: 'medium', rows: 2, cols: 2, dims: props.parcel_m.dims }];
  const fit = m.deliveryRules.physicalRackFit({ pieces: [pieces[0]] }, [{ id: 'bulky', row: 0, col: 0, rotated: false }], cargo);
  assert.equal(fit.ok, true); assert.deepEqual(fit.cellM, [slot[0] / 3, slot[1] / 3, slot[2]]);
  assert.deepEqual(fit.parcels[0].required, { rows: 3, cols: 2 }); assert.ok(Object.isFrozen(fit.parcels));
  const heavyFit = m.deliveryRules.physicalRackFit({ pieces: [pieces[1]] }, [{ id: 'heavy', row: 0, col: 0, rotated: false }], cargo);
  assert.equal(heavyFit.ok, true); assert.deepEqual(heavyFit.parcels[0].required, { rows: 3, cols: 3 });
  const mediumFit = m.deliveryRules.physicalRackFit({ pieces: [pieces[2]] }, [{ id: 'medium', row: 0, col: 0, rotated: false }], cargo);
  assert.equal(mediumFit.ok, true); assert.deepEqual(mediumFit.parcels[0].required, { rows: 2, cols: 2 });
  const underallocated = { ...pieces[0], rows: 2 };
  assert.equal(m.deliveryRules.physicalRackFit({ pieces: [underallocated] }, [{ id: 'bulky', row: 0, col: 0, rotated: false }], cargo).ok, false,
    'a 2x2 claim cannot borrow an unallocated third row');
  const rotated = m.deliveryRules.physicalRackFit({ pieces: [pieces[0]] }, [{ id: 'bulky', row: 0, col: 0, rotated: true }], cargo);
  assert.equal(rotated.ok, false, 'rotation also rotates dimensions and cannot exceed cargo depth');
  const tooSmall = [0.6, 0.8, 0.58];
  assert.equal(m.deliveryRules.physicalRackFit({ pieces: [pieces[1]] }, [{ id: 'heavy', row: 0, col: 0, rotated: false }], tooSmall).ok, false,
    'integer strapId alone must not certify a 0.90m sack in a 0.20m cell');
  const box = props.delivery_box.dims;
  assert.equal(m.deliveryRules.physicalRackFit({ pieces: [pieces[0]] }, [{ id: 'bulky', row: 0, col: 0, rotated: false }], box).ok, false);
  const tall = clone(pieces); tall[2].dims = [.4, .3, slot[2] + .01];
  assert.equal(m.deliveryRules.physicalRackFit({ pieces: [tall[2]] }, [{ id: 'medium', row: 0, col: 0, rotated: false }], cargo).ok, false);
  const cargoBox = [boxXYZ[0], boxXYZ[2], boxXYZ[1]], combined = clone(pieces);
  Object.assign(combined[0], { rows: 2, cols: 2 });
  Object.assign(combined[1], { rows: 1, cols: 2 });
  Object.assign(combined[2], { rows: 1, cols: 1 });
  const packed = [{ id: 'bulky', row: 0, col: 0, rotated: false },
    { id: 'heavy', row: 2, col: 0, rotated: false }, { id: 'medium', row: 0, col: 2, rotated: false }];
  assert.equal(m.deliveryRules.physicalRackFit({ pieces: combined }, packed, cargoBox).ok, true,
    'bulky, heavy sack and medium parcel coexist within the D7 cargoBox');
  const { t, ctx } = fixture(); ctx.vehicle.kind = 'motorbike';
  const task = m.makeGiaoHangPlugin(t).makeTask(42, 'tho_ca', ctx);
  // Known gap: the generated 3x3 puzzle layout gives 0.90 m parcels a single 0.62 m cell, so only
  // the oversize ones fail the real-dimension check even in the full D7 cargoBox.
  const gen = m.deliveryRules.physicalRackFit(task.rack, task.rack.solution, cargoBox);
  assert.equal(gen.ok, true, 'generated task layout fits the D7 cargoBox');
  assert.deepEqual(gen.parcels.filter(p => !p.fits).map(p => p.id), []);
  assert.equal(m.deliveryRules.physicalRackFit(task.rack, task.rack.solution, m.deliveryRules.carrierRackM('motorbike')).ok, true);
  const outside = clone(task.rack.solution); outside[0].col = 3;
  assert.equal(m.deliveryRules.physicalRackFit(task.rack, outside, cargoBox).code, 'cargo_fit');
  assert.equal(m.deliveryRules.physicalRackFit(task.rack, task.rack.solution, cargo).ok, false,
    'a 0.30m slot cell cannot fit the authored 0.40m medium parcel');
  assert.equal(m.deliveryRules.physicalRackFit(task.rack, task.rack.solution, undefined).code, 'cargo_dimensions_required');
  assert.equal(d7.vehicles.motorbike, undefined, 'D7 has no authoritative motorbike rack envelope in this snapshot');
});
