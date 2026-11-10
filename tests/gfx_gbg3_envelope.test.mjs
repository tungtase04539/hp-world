import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAAEnvelope, compareAAEnvelope, rgbaMetrics } from '../tools/qa/gfx/gbg3_envelope.mjs';
import { lab, deltaE } from '../tools/gfx/xb1_lib/colour.mjs';

const metrics = (overrides = {}) => ({
  diffPixels: 0, deltaEMean: 0, deltaEP95: 0, deltaEMax: 0,
  maxDelta: 0, calls: 0, triangles: 0, frameMs: 0, ...overrides,
});
const row = (key, values = {}) => ({ key, metrics: metrics(values) });
const runs = count => Array.from({ length: count }, (_, id) => Object.freeze({ id }));
const zeroPair = () => [row('T1/C2_night'), row('T3/C2_night')];
const candidateAtBounds = calibration => calibration.rows.map(({ key, envelope }) => ({ key, metrics: { ...envelope } }));
const image = (width, height, pixel = [0, 0, 0, 255]) => ({ width, height, data: Uint8Array.from(Array.from({ length: width * height }, () => pixel).flat()) });

test('at least three BASE runs and every pair define separate key and metric maxima', () => {
  const calls = [];
  const values = [
    [0, 1, 2, 0.1, 10], [0, 2, 4, 0.2, 20], [0, 3, 3, 0.3, 30],
    [1, 2, 7, 0.4, 40], [1, 3, 9, 0.25, 50], [2, 3, 5, 0.15, 60],
  ];
  const base = Object.freeze(runs(4));
  const calibration = buildAAEnvelope(base, (a, b) => {
    calls.push([a.id, b.id]);
    const [, , pixels, mean, frame] = values.find(v => v[0] === a.id && v[1] === b.id);
    const rows = [row('T1/C2_night', { diffPixels: pixels, deltaEMean: mean, frameMs: frame }), row('T3/C2_night', { calls: 100 + pixels, triangles: frame * 10 })];
    return (a.id + b.id) % 2 ? rows.reverse() : rows;
  });
  assert.equal(calibration.baseRuns, 4);
  assert.deepEqual(calls, values.map(v => v.slice(0, 2)));
  assert.deepEqual(calibration.pairs.map(({ a, b }) => [a, b]), calls);
  assert.equal(calibration.pairs.length, 6);
  assert.equal(calibration.pairs[4].rows.find(r => r.key === 'T1/C2_night').metrics.diffPixels, 9);
  assert.deepEqual(calibration.rows.find(r => r.key === 'T1/C2_night').envelope, metrics({ diffPixels: 9, deltaEMean: 0.4, frameMs: 60 }));
  assert.deepEqual(calibration.rows.find(r => r.key === 'T3/C2_night').envelope, metrics({ calls: 109, triangles: 600 }));
  assert.equal(buildAAEnvelope(runs(3), zeroPair).pairs.length, 3);
  for (const count of [0, 1, 2]) assert.throws(() => buildAAEnvelope(runs(count), zeroPair), /three|3/i);
  assert.throws(() => buildAAEnvelope({}, zeroPair));
  assert.throws(() => buildAAEnvelope(runs(3), null));
});

test('each metric accepts equality and rejects a tiny overflow without rounding', () => {
  const calibration = buildAAEnvelope(runs(3), () => [row('T1/C2_night', { deltaEMean: 0.25, calls: 2 })]);
  const candidate = candidateAtBounds(calibration);
  const equal = compareAAEnvelope(calibration, candidate);
  assert.equal(equal.pass, true);
  assert.deepEqual(equal.rows[0].metrics.deltaEMean, { delta: 0.25, envelope: 0.25, pass: true });
  candidate[0].metrics.deltaEMean += Number.EPSILON;
  const exceeded = compareAAEnvelope(calibration, candidate);
  assert.equal(exceeded.pass, false);
  assert.equal(exceeded.rows[0].pass, false);
  assert.equal(exceeded.rows[0].metrics.deltaEMean.pass, false);
  assert.equal(exceeded.rows[0].metrics.calls.pass, true);
  assert.equal(exceeded.rows[0].metrics.deltaEMean.delta, 0.25 + Number.EPSILON);
});

test('zero A/A envelopes require exact candidate identity and never borrow another tier bound', () => {
  const calibration = buildAAEnvelope(runs(3), () => [row('T1/C2_night'), row('T3/C2_night', { calls: 10 })]);
  const candidate = candidateAtBounds(calibration).reverse();
  assert.equal(compareAAEnvelope(calibration, candidate).pass, true);
  candidate.find(r => r.key === 'T1/C2_night').metrics.calls = Number.MIN_VALUE;
  const result = compareAAEnvelope(calibration, candidate);
  assert.equal(result.pass, false);
  assert.equal(result.rows.find(r => r.key === 'T1/C2_night').pass, false);
  assert.equal(result.rows.find(r => r.key === 'T3/C2_night').pass, true);
});

test('BASE calibration rejects absent, duplicate, extra or malformed rows and metric sets', () => {
  const mutations = [
    rows => rows.pop(), rows => rows.push(structuredClone(rows[0])),
    rows => rows.push(row('T2/C2_night')), rows => { rows[0].key = ''; },
    rows => { delete rows[0].metrics.calls; }, rows => { rows[0].metrics.newMetric = 1; },
  ];
  for (const mutate of mutations) {
    let call = 0;
    assert.throws(() => buildAAEnvelope(runs(3), () => {
      const rows = zeroPair();
      if (call++ === 1) mutate(rows);
      return rows;
    }));
  }
  for (const bad of [NaN, Infinity, -Infinity, -Number.MIN_VALUE, '0', undefined, null]) {
    assert.throws(() => buildAAEnvelope(runs(3), () => [row('T1/C2_night', { frameMs: bad })]));
  }
  for (const bad of [undefined, null, [], [row('same'), row('same')], [{ key: 'T1/C2_night', metrics: {} }]]) {
    assert.throws(() => buildAAEnvelope(runs(3), () => bad));
  }
});

test('candidate comparison fails closed for missing, duplicate, extra or nonfinite measurements', () => {
  const calibration = buildAAEnvelope(runs(3), zeroPair);
  const mutations = [
    rows => rows.pop(), rows => rows.push(structuredClone(rows[0])),
    rows => rows.push(row('T2/C2_night')), rows => { delete rows[0].metrics.frameMs; },
    rows => { rows[0].metrics.extra = 0; }, rows => { rows[0].metrics.deltaEMax = NaN; },
    rows => { rows[0].metrics.frameMs = Infinity; }, rows => { rows[0].metrics.calls = -1; },
  ];
  for (const mutate of mutations) {
    const candidate = candidateAtBounds(calibration);
    mutate(candidate);
    assert.throws(() => compareAAEnvelope(calibration, candidate));
  }
  assert.throws(() => compareAAEnvelope(calibration, []));
});

test('comparison validates the complete calibration and does not accept widened or incomplete bounds', () => {
  const calibration = buildAAEnvelope(runs(3), zeroPair);
  const mutations = [
    c => { c.baseRuns = 2; }, c => c.pairs.pop(), c => { c.pairs[1] = structuredClone(c.pairs[0]); },
    c => { c.pairs[0].a = c.pairs[0].b; }, c => c.rows.pop(),
    c => { c.rows[0].envelope.frameMs = 1; }, c => { delete c.rows[0].envelope.calls; },
    c => { c.rows[0].envelope.calls = Infinity; },
  ];
  for (const mutate of mutations) {
    const invalid = structuredClone(calibration);
    mutate(invalid);
    assert.throws(() => compareAAEnvelope(invalid, candidateAtBounds(calibration)));
  }
});

test('candidate measurements and later source mutations never contaminate the BASE envelope', () => {
  const source = [row('T1/C2_night', { frameMs: 0.5 })];
  let pairCalls = 0;
  const calibration = buildAAEnvelope(runs(3), () => { pairCalls++; return source; });
  const before = structuredClone(calibration);
  source[0].metrics.frameMs = 999;
  const candidate = candidateAtBounds(calibration);
  candidate[0].metrics.frameMs = 1;
  const candidateBefore = structuredClone(candidate);
  assert.equal(compareAAEnvelope(calibration, candidate).pass, false);
  assert.deepEqual(calibration, before);
  assert.deepEqual(candidate, candidateBefore);
  assert.equal(pairCalls, 3);
  assert.equal(compareAAEnvelope(calibration, candidateAtBounds(calibration)).pass, true);
});

test('metric names are matched by name, including additional finite metrics and object-like keys', () => {
  const values = () => [{ key: '__proto__', metrics: Object.fromEntries([['__proto__', 1], ['frameP95Ms', 0.5]]) }];
  const calibration = buildAAEnvelope(runs(3), values);
  const candidate = [{ key: '__proto__', metrics: Object.fromEntries([['frameP95Ms', 0.5], ['__proto__', 1]]) }];
  assert.equal(compareAAEnvelope(calibration, candidate).pass, true);
  assert.equal(calibration.rows[0].envelope.__proto__, 1);
});

test('RGBA identity has zero metrics and alpha-only changes still count as pixel differences', () => {
  const a = image(2, 1, [12, 34, 56, 255]), b = image(2, 1, [12, 34, 56, 255]);
  assert.deepEqual(rgbaMetrics(a, b), { diffPixels: 0, deltaEMean: 0, deltaEP95: 0, deltaEMax: 0, maxDelta: 0 });
  b.data[7] = 254;
  assert.deepEqual(rgbaMetrics(a, b), { diffPixels: 1, deltaEMean: 0, deltaEP95: 0, deltaEMax: 0, maxDelta: 1 });
});

test('RGBA Delta E uses every pixel, all-image mean and nearest-rank p95 with no rounding', () => {
  const a = image(20, 1), b = image(20, 1);
  b.data[3] = 254;
  b.data.set([255, 255, 255, 255], 19 * 4);
  const expected = deltaE(lab(0), lab(0xffffff));
  assert.deepEqual(rgbaMetrics(a, b), { diffPixels: 2, deltaEMean: expected / 20, deltaEP95: 0, deltaEMax: expected, maxDelta: 255 });
  b.data.set([255, 0, 0, 255], 18 * 4);
  const red = deltaE(lab(0), lab(0xff0000));
  const result = rgbaMetrics(a, b);
  assert.equal(result.diffPixels, 3);
  assert.equal(result.deltaEMean, (red + expected) / 20);
  assert.equal(result.deltaEP95, red);
  assert.equal(result.deltaEMax, expected);
});

test('RGBA rejects mismatched dimensions and incomplete or invalid decoded pixel buffers', () => {
  assert.throws(() => rgbaMetrics(image(1, 2), image(2, 1)), /dimension/i);
  for (const bad of [
    { ...image(1, 1), width: 0 }, { ...image(1, 1), height: NaN },
    { ...image(1, 1), data: [0, 0, 0] }, { ...image(1, 1), data: [0, 0, 0, 255, 0] },
    { ...image(1, 1), data: [0, 0, 0, 256] }, { ...image(1, 1), data: [0, 0, 0, -1] },
    { ...image(1, 1), data: [0, 0, 0, 0.5] }, { ...image(1, 1), data: [0, 0, 0, NaN] },
    { ...image(1, 1), data: null }, null,
  ]) assert.throws(() => rgbaMetrics(bad, image(1, 1)));
});
