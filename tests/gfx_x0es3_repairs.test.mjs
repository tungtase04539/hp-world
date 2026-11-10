import test from 'node:test';
import assert from 'node:assert/strict';
import { repairStone, repairMarket, redetectDrainRails } from '../tools/gfx/x0es3_repairs.mjs';
import { strictDecision, differenceRegions } from '../tools/gfx/x0es3_rebuild.mjs';
import { groutGridMetrics } from '../tools/gfx/grout_grid.mjs';
import { readRules } from '../tools/gfx/texproc.mjs';

function rgba(w, h, pixel) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(pixel(x, y), (y * w + x) * 4);
  return { w, h, data, hasAlpha: false };
}

test('repointing fixes a wavy integer-pitch grout lattice and preserves slab interiors', () => {
  const w = 512, pitch = w / 3;
  const distance = (u, phase) => Math.abs(((u - phase + pitch / 2) % pitch + pitch) % pitch - pitch / 2);
  const source = rgba(w, w, (x, y) => {
    const dx = Math.round(2 * Math.sin(y * Math.PI / 128)), dy = Math.round(2 * Math.sin(x * Math.PI / 128));
    const v = distance(x, 80 + dx) < 2 || distance(y, 80 + dy) < 2 ? 85 : 170 + (x * 7 + y * 11) % 9;
    return [v + 3, v, v - 3, 255];
  });
  const before = source.data.slice(), original = groutGridMetrics(source);
  assert.equal(original.pass, false, 'Fixture must expose the original continuity defect');
  const fixed = repairStone(source, { band: 64 });
  assert.deepEqual(source.data, before, 'Approved source is immutable');
  assert.equal(groutGridMetrics(fixed.image).pass, true);
  assert.equal(fixed.operations.wholeImageFilter, false);
  // The approved mortar has a warm brown trough, not a neutral grey line.
  const joint = fixed.joints.find(j => j.axis === 0 && j.center > 64 && j.center < 448);
  const sample = (x, y) => fixed.image.data.subarray((y * w + x) * 4, (y * w + x) * 4 + 3);
  const center = sample(joint.center, 120), shoulder = sample(joint.center + 2, 120);
  assert.ok(center[0] - center[2] >= 18 && shoulder[0] - shoulder[2] >= 18, 'Mortar hue must remain warm across its width');
  assert.ok(fixed.periods.every(p => p.repeats === 3 && p.snapped * 3 === w));
  for (let y = 64; y < 448; y++) for (let x = 64; x < 448; x++) {
    if (fixed.joints.some(j => Math.abs((j.axis ? y : x) - j.center) <= 10)) continue;
    const p = (y * w + x) * 4;
    assert.deepEqual(fixed.image.data.subarray(p, p + 4), before.subarray(p, p + 4));
  }
  assert.deepEqual(repairStone(source, { band: 64 }).image.data, fixed.image.data);
});

test('market rejects unsafe donors and never accepts a differently sized source', () => {
  assert.throws(() => repairMarket(rgba(64, 64, () => [100, 100, 100, 255])), /approved 2048px/);
  const image = { w: 2048, h: 2048, data: new Uint8Array(0) };
  for (const concreteOffset of [-1271, -160, 0, 200, 534, NaN]) assert.throws(() => repairMarket(image, { concreteOffset }), /donor/);
  for (const feather of [0, -1, 33, NaN]) assert.throws(() => repairMarket(image, { feather }), /feather/);
});

test('market feathers the stain boundary while replacing every old slot with opaque donor pixels', () => {
  const source = rgba(2048, 2048, (x, y) => {
    const stain = Math.round(10 * Math.sin(y / 83) + 8 * Math.cos((x + y) / 47));
    const value = x >= 1333 && x < 1453 ? 35 + y % 22 : (x < 800 ? 120 : 142) + stain;
    return [value + 5, value, value - 8, 255];
  }), before = source.data.slice(), fixed = repairMarket(source);
  assert.deepEqual(source.data, before);
  const cut = fixed.cuts.at(-1), dx = cut.donor.dx;
  let blended = 0;
  for (let y = 256; y < 1792; y += 17) {
    for (let x = 1333; x < 1453; x++) {
      const p = (y * 2048 + x) * 4, q = p + dx * 4;
      assert.deepEqual(fixed.image.data.subarray(p, p + 4), before.subarray(q, q + 4), 'No old-drain ghosts');
    }
    for (let x = 1254; x < 1531; x++) {
      const p = (y * 2048 + x) * 4, q = p + dx * 4, value = fixed.image.data[p];
      if (value > Math.min(before[p], before[q]) && value < Math.max(before[p], before[q])) blended++;
    }
    for (const x of [500, 1200, 1600]) {
      const p = (y * 2048 + x) * 4;
      assert.deepEqual(fixed.image.data.subarray(p, p + 4), before.subarray(p, p + 4));
    }
  }
  assert.ok(blended > 100, 'The donor boundary must contain real transitional pixels');
});

test('rail redetection measures processed pixels and rejects a bend, translation or erased drain', () => {
  const make = (bend = 0, shift = 0, contrast = 100) => rgba(256, 256, (x, y) => {
    const dx = shift + Math.round(bend * Math.sin(y * Math.PI / 64));
    const value = x === 84 + dx || x === 116 + dx ? 170 - contrast : 170;
    return [value, value, value, 255];
  });
  // Coordinates refer to the half-offset image, including its wrapped rows.
  const measure = image => redetectDrainRails(image, { center: 228, width: 32, search: 6, radius: 2 });
  assert.equal(measure(make()).pass, true);
  for (const image of [make(4), make(0, 3), make(0, 0, 0)]) assert.equal(measure(image).pass, false);
  const curved = measure(make(4));
  assert.ok(curved.maxDeviation >= 4); assert.equal(curved.centers.length, 256);
  assert.equal(curved.max, 2 * 256 / 2048, 'Physical straightness limit is unchanged');
});

test('colour diagnosis uses the original spatial pixels and accounts for both drain strips', () => {
  const a = rgba(16, 16, () => [150, 150, 150, 255]), b = { ...a, data: a.data.slice() };
  for (let y = 2; y < 14; y++) for (const x of [4, 10]) b.data.set([40, 40, 40, 255], (y * 16 + x) * 4);
  const m = differenceRegions(a, b, 2, [{ name: 'newDrain', x0: 4, x1: 5 }, { name: 'oldDrain', x0: 10, x1: 11 }]);
  assert.equal(m.newDrain.over6, 12); assert.equal(m.oldDrain.over6, 12);
  assert.equal(m.elsewhere.changed, 0); assert.equal(m.elsewhere.mean, 0);
  assert.equal(Object.values(m).reduce((sum, r) => sum + r.pixels, 0), 144);
});

function valid() {
  const uid = 'xd2-f789/gfx_xd2_mkt_concrete_floor_stained';
  const row = { uid, w: 2048, srcSha256: 'source', provenance: { seamlessRepair: { toolSha256: 'tool', operations: { method: 'rigid-drain', originalCenter: 355.5 },
    appearance: { mean: 1, p95: 5 }, ghosting: { ratio: .9 }, straightness: { center: 1379.5, detected: true, maxDeviation: .5 } } } };
  const qc = { status: 'ok', seam: { final: { ratio: 0 } }, albedoExposure: 1, metrics: {} }, audit = { sourceSha256: 'source', toolSha256: 'tool' };
  for (const [v, scale] of [['full', .5], ['lite', .25]]) {
    qc.metrics[v] = {};
    for (const map of ['albedo', 'nrao']) qc.metrics[v][map] = { pass: true, deterministic: true,
      metrics: [0, 2].map(level => ({ layer: 0, level, pass: true, lumaPsnr: 33, normalMean: 1, normalP99: 3, roughPsnr: 40, aoPsnr: 40 })) };
    audit[v] = Object.fromEntries(['processed', 'decoded'].map(stage => [stage, { ghosting: { ratio: .9 }, straightness: { detected: true, center: 1379.5 * scale, maxDeviation: .5 * scale } }]));
  }
  const comparisons = ['T3', 'T2', 'T2M', 'T1', 'T0'].flatMap(profile => ['albedo', 'nrao'].map(map => ({ uid, profile, map, rgbaPsnr: 50, pass: true })));
  return { row, qc, audit, probe: { pass: true, cases: structuredClone(comparisons), nodeComparisons: comparisons, pageErrors: [], requests: [] } };
}

test('a source pass cannot hide a processed drain bend, blurred seam, stale audit or failed mip', async () => {
  const rules = await readRules(), decide = x => strictDecision(x.row, x.qc, rules, x.probe, x.audit);
  assert.equal(decide(valid()).status, 'ok');
  for (const [reason, mutate] of [
    ['processed_drain_straightness', x => { x.audit.full.decoded.straightness.maxDeviation = 1.01; }],
    ['processed_drain_straightness', x => { x.audit.lite.processed.straightness.center += 512; }],
    ['processed_ghosting', x => { x.audit.full.processed.ghosting.ratio = .8499; }],
    ['stale_source_audit', x => { x.audit.sourceSha256 = 'other'; }],
    ['stale_source_audit', x => { x.audit.toolSha256 = 'old'; }],
    ['albedo_PSNR', x => { x.qc.metrics.full.albedo.metrics[1].lumaPsnr = 31.9999; }],
    ['owner_source_deltaE', x => { x.row.provenance.seamlessRepair.appearance.p95 = 6.0001; }],
  ]) {
    const x = valid(); mutate(x); const d = decide(x);
    assert.equal(d.status, 'rejected'); assert.ok(d.reasons.includes(reason), reason);
  }
});
