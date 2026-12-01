import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { loadTables } from './harness.mjs';
import { makeGiaoHangPlugin, deliveryRules } from '../../js/shared/v2/jobs/transport/giao_hang.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { VEHICLE_KIT_DATA } from '../../js/v2/vehicle_kit_data.js';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { telemetryMetrics } from '../../js/shared/v2/jobs/transport/common.js';

const tables = loadTables(undefined, ['jobs', 'jobs_transport', 'economy', 'needs']);
const detail = tables.jobs_transport, clone = structuredClone;
const pairs = [['hoc_viec', 'walk'], ['hoc_viec', 'bike'], ['tho', 'motorbike'], ['tho_ca', 'motorbike']];
// Same directed-road fixture as g5d_acceptance:28-38, with shipped D5 props/rules.
function fixture(kind = 'bike') {
  const t = clone(detail);
  t.roads.segments = [{ id: 90001, oneway: 0, selectable: true, componentIds: ['main', 'main'], points: [[0, 0], [0, 4000]] }];
  const anchor = (id, z) => ({ id, x: 0, z, zone: 'k1', selectable: true, name: { vi: id, en: id },
    access: { roadId: 90001, segmentIndex: 0, t: z / 4000, x: 0, z, componentId: 'main', distanceM: 0 } });
  t.anchors.pickups = [anchor('pickup.fixture', 0)];
  t.anchors.fronts = [100, 230, 420, 850, 1200, 1700, 2100, 2500, 3000, 3500].map((z, i) => ({ ...anchor('f' + i, z), door: { x: 0, z },
    address: { number: i + 1, fictional: true, label: { vi: `${i + 1} Phố thử`, en: `${i + 1} Test street` } } }));
  const ctx = { jobs: tables.jobs, weather: { rain: false }, vehicle: { kind }, role: 'tai_xe',
    initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 }, startAccess: t.anchors.pickups[0].access };
  return { t, ctx };
}
// Derive independently of carrierRackM so BASE reaches the behavioural assertion.
function expectedPolicy(kind) {
  const ranks = Object.entries(detail.transportDetails.giao_hang.ranks).filter(([, r]) => r.vehicleKinds.includes(kind)).map(([rank]) => rank);
  if (!ranks.length) return null;
  const ids = ['parcel_s', 'thermal_bag', 'parcel_m', ...(ranks.includes('tho_ca') ? ['parcel_l'] : [])];
  const props = detail.transportDetails.giao_hang.props;
  const c = Math.max(...ids.map(id => Math.max(...props[id].dims.slice(0, 2)) / (id === 'parcel_l' ? 2 : 1)));
  return [3 * c, 3 * c, Math.max(...ids.map(id => props[id].dims[2]))];
}

// Captured before production edits: four distinct full BASE tasks, seeds 0..499
// per pair (all captures equal after removing seed), plus eight prior score results.
// This snapshot changes no expected field through a second generator.
const baseSnapshot = JSON.parse(gunzipSync(Buffer.from(
  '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', 'base64')));

const generated = [];
test('NX118 real makeTask: 500 seeds for EACH allowed rank/carrier have zero oversized parcels', () => {
  const results = [];
  for (const [rank, kind] of pairs) {
    const { t, ctx } = fixture(kind), plugin = makeGiaoHangPlugin(t), envelope = expectedPolicy(kind);
    const result = { rank, kind, envelope, successes: 0, refusals: 0, oversized: 0, oversizedParcels: 0, first: null };
    for (let seed = 0; seed < 500; seed++) {
      const task = plugin.makeTask(seed, rank, ctx);
      assert.deepEqual(task, plugin.makeTask(seed, rank, ctx), `deterministic ${rank}/${kind}/${seed}`);
      generated.push({ rank, kind, seed, task });
      if (!task.jobId) { result.refusals++; continue; }
      result.successes++;
      const fit = deliveryRules.physicalRackFit(task.rack, task.rack.solution, envelope);
      if (!fit.ok) {
        result.oversized++;
        const ids = fit.parcels.filter(p => !p.fits).map(p => p.id);
        result.oversizedParcels += ids.length;
        result.first ??= { seed, ids };
      }
    }
    results.push(result);
  }
  console.log('NX118_SWEEP ' + JSON.stringify(results));
  if (process.env.NX118_BASE_CAPTURE_PATH) fs.writeFileSync(process.env.NX118_BASE_CAPTURE_PATH, gzipSync(JSON.stringify(generated)));
  for (const r of results) assert.ok(r.successes > 0, `zero tasks is not success: ${r.rank}/${r.kind}`);
  assert.equal(results.reduce((sum, r) => sum + r.oversized, 0), 0,
    'real makeTask must fit every generated parcel in its allocated cells');
});

const event = (kind, atMs, payload, reactionMs = 421) => ({ kind, atMs, payload, reactionMs });
function deliveryLog(task, { bump = false } = {}) {
  let at = 0, z = task.initialObservation.z, i = 0;
  const events = [], steps = [1003, 1081, 947, 1039];
  const tel = (nextZ = z, v = 0) => {
    const dt = steps[i++ % steps.length]; at += dt; z = nextZ;
    events.push(event('tel', at, { x: 0, z, v, h: task.initialObservation.h }, dt));
  };
  const rest = until => { while (at < until) tel(); };
  const beat = (kind, payload) => events.push(event(kind, at + 431, payload));
  const drive = target => {
    const speed = Math.min(task.vmax * .65, 8), from = z, direction = Math.sign(target - z) || 1;
    const distance = Math.abs(target - z), start = at, ramp = speed / 2, duration = distance / speed + ramp;
    while (at < start + duration * 1000) {
      const s = Math.min(duration, (at - start + steps[i % steps.length]) / 1000);
      const d = s < ramp ? s * s : s > duration - ramp ? distance - (duration - s) ** 2 : speed * (s - ramp / 2);
      tel(from + direction * d, direction * Math.max(0, Math.min(2 * s, speed, 2 * (duration - s))));
    }
    tel(target, 0); tel();
  };
  const order = task.stops.map(s => s.id); rest(2000);
  if (task.bulky) beat('tie', { strapId: task.rack.solutionId, action: 'tighten', order });
  if (bump) { tel(); beat('bump', { impactMps: 4 }); tel(); }
  for (let j = 0; j < task.stops.length; j++) {
    const s = task.stops[j]; drive(s.door.z); rest(Math.max(at, (s.windowS[0] + 1) * 1000));
    beat('drop', { stopId: s.id, frontId: s.frontId, ...(!task.bulky && j === 0 ? { order } : {}) }); tel();
  }
  rest(task.minDurationS * 1000 + 2000);
  return events;
}

test('NX118 fitted logs retain prior quality through real plugin.score and scoreLog', () => {
  const rows = [];
  for (const [rank, kind] of pairs) {
    const { t, ctx } = fixture(kind), plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(42, rank, ctx);
    for (const bump of [false, true]) {
      const log = deliveryLog(task, { bump }), direct = plugin.score(log, task), wrapped = scoreLog(tables.jobs, plugin, log, task);
      assert.equal(telemetryMetrics(log, task, t).ok, true);
      assert.equal(direct.valid, true, JSON.stringify(direct)); assert.equal(wrapped.valid, true, JSON.stringify(wrapped));
      const prior = baseSnapshot.priorScores.find(r => r.rank === rank && r.kind === kind && r.bump === bump);
      assert.deepEqual(direct, prior.direct, 'fitted score preserves every prior component and receipt');
      assert.deepEqual(wrapped, prior.wrapped, 'wrapper preserves quality/cap');
      rows.push({ rank, kind, bump, direct, wrapped });
    }
  }
  console.log('NX118_PRIOR_QUALITY ' + JSON.stringify(rows.map(({ rank, kind, bump, direct }) => ({ rank, kind, bump, quality: direct.quality }))));
  if (process.env.NX118_BASE_SCORE_CAPTURE_PATH) fs.writeFileSync(process.env.NX118_BASE_SCORE_CAPTURE_PATH, gzipSync(JSON.stringify(rows)));
});

test('NX118 C7: full BASE tasks differ ONLY at substituted stop parcels and matching piece dims', () => {
  assert.equal(baseSnapshot.source, '81635cd10ec40ca6d65ab6368fe1db0b55aa731f');
  assert.equal(baseSnapshot.seedsPerPair, 500);
  const results = [];
  for (const [rank, kind] of pairs) {
    const { t, ctx } = fixture(kind), plugin = makeGiaoHangPlugin(t), policy = expectedPolicy(kind);
    let substituted = 0, unchanged = 0;
    for (let seed = 0; seed < 500; seed++) {
      const base = { ...clone(baseSnapshot.tasks[rank + '/' + kind]), seed }, expected = clone(base);
      const actual = plugin.makeTask(seed, rank, ctx);
      for (const [i, stop] of base.stops.entries()) {
        const p = base.rack.pieces[i], [w, d, h] = stop.parcel.dims;
        const fits = w <= p.cols * policy[0] / 3 + 1e-9 && d <= p.rows * policy[1] / 3 + 1e-9 && h <= policy[2] + 1e-9;
        if (fits) {
          unchanged++;
          assert.deepEqual(actual.stops[i].parcel, stop.parcel, 'unsubstituted parcel is byte-data identical');
        } else {
          substituted++;
          expected.stops[i].parcel = { kind: stop.parcel.kind, bulky: stop.parcel.bulky, dims: [...detail.transportDetails.giao_hang.props.parcel_m.dims] };
          expected.rack.pieces[i].dims = [...expected.stops[i].parcel.dims];
          assert.equal(Object.hasOwn(actual.stops[i].parcel, 'kg'), false, 'fallback must not inherit the 25kg sack weight');
        }
      }
      assert.deepEqual(actual, expected, `${rank}/${kind}/${seed}: route, windows, identities, layout, solutionId and ALL other fields`);
    }
    assert.ok(substituted > 0); assert.ok(unchanged > 0);
    results.push({ rank, kind, seeds: 500, substituted, unchanged });
  }
  console.log('NX118_C7 ' + JSON.stringify(results));
});

test('NX118 seed 42 BASE has d2/d4 oversize even in the larger D7 diagnostic truck cargoBox', () => {
  const base = { ...clone(baseSnapshot.tasks['tho_ca/motorbike']), seed: 42 };
  assert.deepEqual(base.stops.filter(s => s.parcel.kg === 25).map(s => s.parcel.dims), [PORT_DESIGN.props.props.sack_25.dims, PORT_DESIGN.props.props.sack_25.dims]);
  const xyz = VEHICLE_KIT_DATA.vehicles.small_truck.dims.cargoBox, cargoM = [xyz[0], xyz[2], xyz[1]];
  const fit = deliveryRules.physicalRackFit(base.rack, base.rack.solution, cargoM);
  assert.equal(fit.ok, false);
  assert.deepEqual(fit.parcels.filter(p => !p.fits).map(p => p.id), ['d2.tai_xe', 'd4.tai_xe']);
  const { t, ctx } = fixture('motorbike'), task = makeGiaoHangPlugin(t).makeTask(42, 'tho_ca', ctx);
  assert.equal(deliveryRules.physicalRackFit(task.rack, task.rack.solution, cargoM).ok, true);
  assert.equal(VEHICLE_KIT_DATA.vehicles.motorbike, undefined);
});

test('NX118 carrierRackM derives exact P from shipped D5 props and ranks, independently of plugin creation', () => {
  const expectedRanks = { walk: ['hoc_viec'], bike: ['hoc_viec'], motorbike: ['tho', 'tho_ca'] };
  for (const [kind, ranks] of Object.entries(expectedRanks)) {
    assert.deepEqual(Object.entries(detail.transportDetails.giao_hang.ranks).filter(([, r]) => r.vehicleKinds.includes(kind)).map(([rank]) => rank), ranks);
    const policy = deliveryRules.carrierRackM(kind);
    assert.deepEqual(policy, expectedPolicy(kind)); assert.ok(Object.isFrozen(policy));
    assert.throws(() => { policy[0] *= 2; }, TypeError);
  }
  const props = detail.transportDetails.giao_hang.props;
  assert.deepEqual(Object.fromEntries(['parcel_s', 'thermal_bag', 'parcel_m', 'parcel_l'].map(id => [id, props[id].dims])), {
    parcel_s: [.25, .18, .1], thermal_bag: [.38, .3, .3], parcel_m: [.4, .3, .25], parcel_l: [.6, .45, .4],
  });
  for (const kind of [undefined, null, '', 'small_truck', 'delivery_box', 'car', '__proto__', 'constructor']) assert.equal(deliveryRules.carrierRackM(kind), null);
  for (const helper of Object.values(deliveryRules)) assert.ok(Object.isFrozen(helper));
  const before = Object.fromEntries(Object.keys(expectedRanks).map(k => [k, deliveryRules.carrierRackM(k)]));
  const { t } = fixture(); t.transportDetails.giao_hang.props.parcel_m.dims = [20, 20, 20];
  makeGiaoHangPlugin(t);
  for (const k of Object.keys(expectedRanks)) assert.strictEqual(deliveryRules.carrierRackM(k), before[k]);
});

test('NX118 all legal positions and both orientations fit every generated allocated piece', () => {
  let tasks = 0, placements = 0, rotations = 0;
  const samples = [];
  for (const [rank, kind] of pairs) {
    const { t, ctx } = fixture(kind), plugin = makeGiaoHangPlugin(t);
    for (let seed = 0; seed < 500; seed++) samples.push({ kind, task: plugin.makeTask(seed, rank, ctx) });
  }
  for (const { task, kind } of samples) {
    assert.equal(task.jobId, 'giao_hang');
    tasks++;
    const cargoM = deliveryRules.carrierRackM(kind);
    assert.equal(cargoM[0], cargoM[1], 'square cells make the orientation proof apply to every layout');
    for (const p of task.rack.pieces) for (const rotated of [false, true]) {
      const rows = rotated ? p.cols : p.rows, cols = rotated ? p.rows : p.cols;
      for (let row = 0; row + rows <= 3; row++) for (let col = 0; col + cols <= 3; col++) {
        const rack = { pieces: [p] }, layout = [{ id: p.id, row, col, rotated }];
        assert.equal(deliveryRules.validateRack(rack, layout).ok, true);
        assert.equal(deliveryRules.physicalRackFit(rack, layout, cargoM).ok, true, JSON.stringify({ p, layout, cargoM }));
        placements++; if (rotated) rotations++;
      }
    }
    // A disjoint union of individually fitting pieces also fits. Reflect the
    // complete canonical layout and rotate every parcel as a second whole rack.
    const layout = task.rack.solution.map(item => {
      const p = task.rack.pieces.find(p => p.id === item.id);
      return { ...item, row: 3 - item.row - p.rows, col: 3 - item.col - p.cols, rotated: true };
    });
    assert.equal(deliveryRules.validateRack(task.rack, layout).ok, true);
    assert.equal(deliveryRules.physicalRackFit(task.rack, layout, cargoM).ok, true);
  }
  assert.equal(tasks, 2000); assert.ok(placements > 100000); assert.equal(2 * rotations, placements);
  console.log('NX118_ROTATIONS ' + JSON.stringify({ tasks, placements, rotations }));
});

test('NX118 physical boundaries: 1x1, bulky 2x2, height, no spare-cell borrowing and fixed tolerance', () => {
  const cargoM = deliveryRules.carrierRackM('motorbike'), cell = cargoM[0] / 3;
  for (const cells of [1, 2]) for (const rotated of [false, true]) {
    const p = { id: 'boundary', rows: cells, cols: cells, dims: [cell * cells, cell * cells, cargoM[2]] };
    const layout = [{ id: p.id, row: 0, col: 0, rotated }];
    assert.equal(deliveryRules.physicalRackFit({ pieces: [p] }, layout, cargoM).ok, true);
    for (let axis = 0; axis < 3; axis++) {
      const bad = clone(p); bad.dims[axis] += 1e-6;
      assert.equal(deliveryRules.validateRack({ pieces: [bad] }, layout).ok, true);
      assert.equal(deliveryRules.physicalRackFit({ pieces: [bad] }, layout, cargoM).ok, false, `axis ${axis} cannot borrow adjacent empty cells`);
    }
  }
  const props = detail.transportDetails.giao_hang.props;
  const l = { id: 'bulky', rows: 2, cols: 2, dims: props.parcel_l.dims };
  assert.equal(deliveryRules.physicalRackFit({ pieces: [l] }, [{ id: l.id, row: 1, col: 1, rotated: true }], cargoM).ok, true);
  assert.equal(deliveryRules.physicalRackFit({ pieces: [{ ...l, rows: 1, cols: 1 }] }, [{ id: l.id, row: 0, col: 0, rotated: false }], cargoM).ok, false);
  assert.equal(deliveryRules.physicalRackFit({ pieces: [l] }, [{ id: l.id, row: 0, col: 0, rotated: false }], deliveryRules.carrierRackM('bike')).ok, false, 'bike height cannot certify parcel_l');
  const xyz = VEHICLE_KIT_DATA.vehicles.small_truck.sockets.cargoSlots[0].size, slot = [xyz[0], xyz[2], xyz[1]];
  assert.ok(slot[1] / 3 < props.parcel_m.dims[0]);
  const medium = { id: 'medium', rows: 1, cols: 1, dims: props.parcel_m.dims };
  assert.equal(deliveryRules.physicalRackFit({ pieces: [medium] }, [{ id: medium.id, row: 0, col: 0, rotated: false }], slot).ok, false);
});

test('NX118 malformed/missing/nonfinite/negative dimensions and rack identities fail closed without throwing', () => {
  const cargoM = deliveryRules.carrierRackM('motorbike'), p = { id: 'parcel', rows: 1, cols: 1, dims: [.4, .3, .25] };
  const layout = [{ id: p.id, row: 0, col: 0, rotated: false }];
  const malformed = [undefined, null, {}, [], [1, 1], [1, 1, 1, 1], [NaN, .3, .2], [.3, Infinity, .2], [.3, .2, -1], [0, .2, .3], ['.4', .2, .3], new Array(3), [.4, , .3]];
  for (const dims of malformed) {
    const bad = { ...p, dims };
    assert.deepEqual(deliveryRules.physicalRackFit({ pieces: [bad] }, layout, cargoM), { ok: false, code: 'parcel_dimensions_required' });
    assert.deepEqual(deliveryRules.physicalRackFit({ pieces: [p] }, layout, dims), { ok: false, code: 'cargo_dimensions_required' });
  }
  const racks = [undefined, null, {}, { pieces: [] }, { pieces: [null] }, { pieces: new Array(1) },
    { pieces: [p, clone(p)] }, { pieces: [{ ...p, id: '' }] }, { pieces: [{ ...p, rows: 0 }] },
    { pieces: [{ ...p, rows: -1 }] }, { pieces: [{ ...p, cols: .5 }] }, { pieces: [{ ...p, rows: 4 }] }, { pieces: [{ ...p, cols: NaN }] }];
  for (const rack of racks) {
    assert.equal(deliveryRules.validateRack(rack, layout).code, 'cargo_fit');
    assert.equal(deliveryRules.physicalRackFit(rack, layout, cargoM).code, 'cargo_fit');
  }
  for (const bad of [undefined, null, [], [null], new Array(1), [{ ...layout[0], id: 'foreign' }],
    [{ ...layout[0], row: -1 }], [{ ...layout[0], col: 3 }], [{ ...layout[0], row: .5 }], [{ ...layout[0], rotated: 1 }]]) {
    assert.equal(deliveryRules.physicalRackFit({ pieces: [p] }, bad, cargoM).code, 'cargo_fit');
  }
});

test('NX118 real score rejects forged cargo with otherwise valid telemetry, with and without bulky tie', () => {
  let rejected = 0;
  for (const [rank, kind] of pairs) {
    const { t, ctx } = fixture(kind), plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(42, rank, ctx), log = deliveryLog(task);
    assert.equal(plugin.score(log, task).valid, true);
    assert.equal(telemetryMetrics(log, task, t).ok, true, 'baseline evidence is a genuine valid replay');
    assert.equal(task.bulky, log.some(e => e.kind === 'tie'));
    const cases = [
      ['missing rack', b => { delete b.rack; }], ['null rack', b => { b.rack = null; }],
      ['empty rack', b => { b.rack.pieces = []; }], ['duplicate piece ID', b => { b.rack.pieces[1].id = b.rack.pieces[0].id; }],
      ['unknown piece ID', b => { b.rack.pieces[1].id = 'foreign'; }], ['duplicate stop ID', b => { b.stops[1].id = b.stops[0].id; }],
      ['missing parcel', b => { delete b.stops[1].parcel; }], ['null stop', b => { b.stops[1] = null; }],
      ['missing piece', b => { b.rack.pieces.pop(); }], ['oversized rack grid', b => { b.rack.cols = 4; }],
      ['missing canonical layout', b => { delete b.rack.solution; }], ['canonical collision', b => { b.rack.solution[1] = { ...b.rack.solution[0], id: b.rack.pieces[1].id }; }],
      ['forged solutionId', b => { b.rack.solutionId = 'rack.000.000.000'; }], ['canonical outside', b => { b.rack.solution[0].col = 3; }],
      ['extra allocation', b => { b.rack.pieces[1].rows = 2; }], ['no allocation', b => { delete b.rack.pieces[1].cols; }],
      ['fractional allocation', b => { b.rack.pieces[1].cols = .5; }], ['forged bulky flag', b => { b.bulky = !b.bulky; }],
      ['forged stop bulky', b => { b.stops[1].parcel.bulky = true; }], ['inherited sack kg', b => { b.stops[2].parcel.kg = 25; }],
      ['forged parcel kind', b => { b.stops[2].parcel.kind = 'fragile'; }],
      ['forged carrier', b => { b.vehicleKind = 'small_truck'; }], ['missing carrier', b => { delete b.vehicleKind; }],
      ['forged carrier policy on task', b => { b.vehicleKind = 'delivery_box'; b.carrierRackM = [100, 100, 100]; }],
      ['unsupported rank/carrier', b => { b.vehicleKind = kind === 'motorbike' ? 'bike' : 'motorbike'; }],
      ['forged speed/carrier', b => { b.vmax *= 2; }], ['missing dims', b => { delete b.stops[2].parcel.dims; }],
      ['piece/parcel mismatch', b => { b.rack.pieces[2].dims = [.2, .2, .2]; }],
      ['matching invented small dims', b => { b.rack.pieces[2].dims = b.stops[2].parcel.dims = [.2, .2, .2]; }],
      ['matching oversized dims', b => { b.rack.pieces[2].dims = b.stops[2].parcel.dims = [1, 1, .25]; }],
      ['matching over-height dims', b => { b.rack.pieces[2].dims = b.stops[2].parcel.dims = [.4, .3, .41]; }],
      ...[undefined, null, [], [NaN, .3, .25], [.4, -.3, .25], [0, .3, .25], [.4, .3, Infinity], new Array(3)].map((dims, i) =>
        ['malformed dims ' + i, b => { b.rack.pieces[2].dims = b.stops[2].parcel.dims = dims; }]),
    ];
    for (const [name, mutate] of cases) {
      const bad = clone(task); mutate(bad);
      if (!/stop ID|null stop|carrier|speed/.test(name))
        assert.equal(telemetryMetrics(log, bad, t).ok, true, name + ': telemetry remains valid');
      assert.deepEqual(plugin.score(log, bad), { valid: false, quality: .8, flags: ['cargo_fit'] }, `${rank}/${kind}: ${name}`);
      assert.equal(scoreLog(tables.jobs, plugin, log, bad).valid, false, name);
      rejected++;
    }
    const old = { ...clone(baseSnapshot.tasks[rank + '/' + kind]), seed: 42 };
    assert.equal(telemetryMetrics(log, old, t).ok, true);
    assert.deepEqual(plugin.score(log, old), { valid: false, quality: .8, flags: ['cargo_fit'] }, 'old oversized sacks cannot earn pay');
    rejected++;
  }
  console.log('NX118_FORGED ' + JSON.stringify({ rejected, pairs: pairs.length }));
});

test('NX118 reordered strap arrays, moved/rotated tie layouts and canonical physical checks use one policy', () => {
  const { t, ctx } = fixture('motorbike'), plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(42, 'tho_ca', ctx), log = deliveryLog(task);
  const reversed = [...task.rack.solution].reverse();
  assert.equal(deliveryRules.validateRack(task.rack, reversed).strapId, task.rack.solutionId, 'encoding stays in piece ID order');
  assert.equal(deliveryRules.physicalRackFit(task.rack, reversed, deliveryRules.carrierRackM('motorbike')).ok, true);
  const alternate = task.rack.solution.map(item => {
    const p = task.rack.pieces.find(p => p.id === item.id);
    return { ...item, row: 3 - item.row - p.rows, col: 3 - item.col - p.cols, rotated: true };
  });
  const strapId = deliveryRules.validateRack(task.rack, [...alternate].reverse()).strapId;
  assert.notEqual(strapId, task.rack.solutionId);
  const moved = clone(log); moved.find(e => e.kind === 'tie').payload.strapId = strapId;
  assert.deepEqual(plugin.score(moved, task), plugin.score(log, task));
  for (const id of ['rack.000.000.000.000.000', 'rack.221.000.010.020.100', 'rack.000.020.120', '', null]) {
    const bad = clone(log); bad.find(e => e.kind === 'tie').payload.strapId = id;
    assert.equal(plugin.score(bad, task).valid, false, 'invalid tie never pays');
  }
  const wrongCanonical = clone(task); wrongCanonical.rack.solution[0].col = 3;
  assert.deepEqual(plugin.score(moved, wrongCanonical), { valid: false, quality: .8, flags: ['cargo_fit'] }, 'fitted tie does not excuse unfitted canonical rack');
  assert.equal(plugin.score(log.filter(e => e.kind !== 'tie'), task).valid, false);
});

test('NX118 deterministic fallback never shrinks/enlarges or retries a route and refuses if parcel_m cannot fit', () => {
  for (const [rank, kind] of pairs) {
    for (const dims of [[.400001, .3, .25], [.4, .3, .400001], undefined, [NaN, .3, .25], [-.4, .3, .25]]) {
      const { t, ctx } = fixture(kind); t.transportDetails.giao_hang.props.parcel_m.dims = dims;
      const before = clone(t), input = clone(ctx), policy = deliveryRules.carrierRackM(kind), plugin = makeGiaoHangPlugin(t);
      assert.deepEqual(plugin.makeTask(42, rank, ctx), { ok: false, code: 'parcel_fit' });
      assert.deepEqual(plugin.makeTask(42, rank, ctx), { ok: false, code: 'parcel_fit' });
      assert.deepEqual(t, before); assert.deepEqual(ctx, input); assert.strictEqual(deliveryRules.carrierRackM(kind), policy);
    }
    const { t, ctx } = fixture(kind), base = makeGiaoHangPlugin(t).makeTask(42, rank, ctx);
    t.transportDetails.giao_hang.props.thermal_bag.dims = [.5, .3, .3];
    t.transportDetails.giao_hang.props.parcel_s.dims = [.5, .2, .1];
    t.transportDetails.giao_hang.props.parcel_l.dims = [.9, .9, .4];
    const plugin = makeGiaoHangPlugin(t), replaced = plugin.makeTask(42, rank, ctx), expected = clone(base);
    for (const [i, stop] of expected.stops.entries()) {
      stop.parcel = { kind: stop.parcel.kind, bulky: stop.parcel.bulky, dims: [...t.transportDetails.giao_hang.props.parcel_m.dims] };
      expected.rack.pieces[i].dims = [...stop.parcel.dims];
    }
    assert.deepEqual(replaced, expected, 'ALL overlarge originals substitute independently; every other field remains fixed');
    assert.equal(plugin.score(deliveryLog(replaced), replaced).valid, true);
  }
});

test('NX118 roles/ranks and immutable inputs stay supported; solo/server reach the real shared module', async () => {
  const { createTransportPlugins } = await import('../../js/shared/v2/jobs/transport/index.js');
  for (const [rank, kind] of pairs) for (const role of ['tai_xe', 'chang_1', 'chang_2']) {
    const { t, ctx } = fixture(kind); ctx.role = role;
    const before = clone(t), input = clone(ctx), plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(42, rank, ctx);
    assert.ok(Object.isFrozen(plugin)); assert.ok(Object.isFrozen(plugin.roles)); assert.ok(Object.isFrozen(task));
    assert.ok(Object.isFrozen(task.stops[0].parcel.dims)); assert.ok(Object.isFrozen(task.rack.pieces));
    assert.equal(task.role, role); assert.equal(plugin.score(deliveryLog(task), task).valid, true);
    const shared = createTransportPlugins(t, { jobs: tables.jobs }).find(p => p.id === 'giao_hang');
    assert.deepEqual(shared.makeTask(42, rank, ctx), task);
    assert.deepEqual(shared.score(deliveryLog(task), task), plugin.score(deliveryLog(task), task));
    assert.deepEqual(t, before); assert.deepEqual(ctx, input);
    assert.equal(plugin.makeTask(42, 'chu', ctx).code, 'management_g9');
    assert.equal(plugin.makeTask(42, 'unknown', ctx).code, 'invalid_rank_role_vehicle');
  }
  for (const file of ['../../js/v2/solo/transport.js', '../../server/src/game/jobs4/transport.js']) {
    const source = fs.readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.match(source, /import \{createTransportPlugins/);
    assert.match(source, /const plugins = createTransportPlugins\(/);
  }
  const source = fs.readFileSync(new URL('../../js/shared/v2/jobs/transport/giao_hang.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /vehicle_kit_data|\b(?:window|document|fetch|localStorage|sessionStorage|setTimeout)\b|Math\.random|Date\./);
});

test('NX118 upper stop counts keep the full six-stop 2x2 puzzle and reject forged 1x2/2x2 allocations', () => {
  for (const [rank, expected] of [['tho', 5], ['tho_ca', 6]]) {
    const { t, ctx } = fixture('motorbike'), plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(1000, rank, ctx);
    assert.equal(task.stops.length, expected); assert.equal(task.bulky, rank === 'tho_ca');
    assert.equal(task.rack.pieces[0].rows, task.bulky ? 2 : 1);
    assert.equal(task.rack.pieces[0].cols, task.bulky ? 2 : 1);
    assert.equal(deliveryRules.validateRack(task.rack, task.rack.solution).ok, true);
    assert.equal(deliveryRules.physicalRackFit(task.rack, task.rack.solution, deliveryRules.carrierRackM('motorbike')).ok, true);
    assert.equal(plugin.score(deliveryLog(task), task).valid, true);
  }
  const { t, ctx } = fixture('bike'), plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(42, 'hoc_viec', ctx), log = deliveryLog(task);
  for (const rows of [1, 2]) {
    const bad = clone(task);
    Object.assign(bad.rack.pieces[2], { rows, cols: 2 });
    bad.rack.solution[2] = { id: bad.stops[2].id, row: 1, col: 0, rotated: false };
    bad.rack.solutionId = deliveryRules.validateRack(bad.rack, bad.rack.solution).strapId;
    assert.equal(deliveryRules.physicalRackFit(bad.rack, bad.rack.solution, deliveryRules.carrierRackM('bike')).ok, true);
    assert.deepEqual(plugin.score(log, bad), { valid: false, quality: .8, flags: ['cargo_fit'] }, 'geometric fit cannot authorize borrowed cells');
  }
});

test('NX118 rack fitting preserves telemetry, route, reaction, minimum-duration and puzzle defenses', () => {
  const { t, ctx } = fixture('motorbike'), plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(42, 'tho_ca', ctx), log = deliveryLog(task);
  assert.equal(scoreLog(tables.jobs, plugin, log, task).valid, true);
  const teleport = clone(log); teleport.find(e => e.kind === 'tel').payload.x = 100000;
  assert.equal(plugin.score(teleport, task).valid, false);
  const reaction = clone(log); reaction.find(e => e.kind === 'drop').reactionMs = 119;
  assert.equal(plugin.score(reaction, task).valid, false);
  const short = { ...task, minDurationS: log.at(-1).atMs / 1000 + 10, route: { ...task.route, distanceM: 10000000 } };
  const shortResult = scoreLog(tables.jobs, plugin, log, short);
  assert.equal(shortResult.valid, false); assert.ok(shortResult.flags.includes('too_short'));
  const wrongDoor = clone(log); wrongDoor.find(e => e.kind === 'drop').payload.frontId = 'wrong';
  assert.ok(plugin.score(wrongDoor, task).flags.includes('wrong_door'));
  const badOrder = clone(log); badOrder.find(e => e.kind === 'tie').payload.order.reverse();
  assert.equal(plugin.score(badOrder, task).valid, false);
  const early = log.filter(e => e.kind !== 'tie');
  assert.equal(plugin.score(early, task).valid, false);
  const unchanged = { ...task, effects: { heavyTaskMul: .1 }, quality: 100, customerBonus: 100 };
  assert.deepEqual(plugin.score(log, unchanged), plugin.score(log, task));
});

test('NX118 fallback copies its own authored dimensions and mass, preserving heavy and bulky semantics', () => {
  const { t, ctx } = fixture('motorbike'), props = t.transportDetails.giao_hang.props;
  props.parcel_m = { ...props.parcel_m, dims: [.39, .29, .24], kg: 7 };
  props.parcel_l.dims = [1, 1, 1];
  const plugin = makeGiaoHangPlugin(t), task = plugin.makeTask(42, 'tho_ca', ctx);
  for (const i of [0, 2, 4]) {
    assert.deepEqual(task.stops[i].parcel.dims, props.parcel_m.dims);
    assert.equal(task.stops[i].parcel.kg, 7);
    assert.equal(task.stops[i].parcel.bulky, i === 0);
    assert.equal(task.stops[i].parcel.kind, i === 0 ? 'hot' : 'heavy');
    assert.deepEqual(task.rack.pieces[i].dims, props.parcel_m.dims);
  }
  assert.equal(task.rack.pieces[0].rows, 2); assert.equal(task.rack.pieces[0].cols, 2);
  assert.equal(plugin.score(deliveryLog(task), task).valid, true);
});
