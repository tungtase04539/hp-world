import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { signTest, summarize } from '../../tools/qa/j3_stall_probe.mjs';

const deltasFor = (n, wins) => [...Array(wins).fill(-1), ...Array(n - wins).fill(1)];
const emptyHistogram = { '<17': 0, '17-25': 0, '25-33': 0, '33-50': 0, '50-100': 0, '100-250': 0, '250-500': 0, '>500': 0 };

function finiteTree(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), `nonfinite statistic: ${value}`);
  else if (value && typeof value === 'object') for (const child of Object.values(value)) finiteTree(child);
  else assert.notEqual(value, undefined, 'unavailable statistics must be explicit null');
}

function probabilityClose(actual, expected, label) {
  assert.ok(Number.isFinite(actual) && actual >= 0 && actual <= 1, `${label}: probability ${actual}`);
  if (expected === 0) assert.equal(actual, 0, label);
  else {
    const absolute = Math.abs(actual - expected), relative = absolute / expected;
    // Tiny representable tails must survive; an absolute-only check would allow zero.
    assert.ok(relative <= 1e-10 || expected >= 1e-12 && absolute <= 1e-12,
      `${label}: expected ${expected}, got ${actual}; relative error ${relative}`);
  }
}

test('NX296 signTest keeps 2048 strict negative observations finite', () => {
  const result = signTest(Array(2048).fill(-1));
  assert.ok(Number.isFinite(result.pDecreaseOneSided) && result.pDecreaseOneSided >= 0 && result.pDecreaseOneSided <= 1,
    '2048-observation one-sided probability must be finite and within [0,1]');
  assert.deepEqual(result, { n: 2048, wins: 2048, ties: 0, pDecreaseOneSided: 0 });
});

test('NX296 summarize explicitly rejects a NaN duration beside finite evidence', () => {
  assert.throws(() => summarize([{ dt: 16 }, { dt: NaN }]), /invalid.*summarize.*frames\[1\]\.dt/i,
    'NaN duration must raise an invalid-input error instead of silently dropping a frame');
});

test('NX296 signTest matches exact enumeration of every small-n outcome', () => {
  for (let n = 0; n <= 12; n++) {
    const outcomes = Array.from({ length: 2 ** n }, (_, mask) =>
      Array.from({ length: n }, (_, i) => mask & 2 ** i ? -1 : 1));
    const counts = outcomes.map(deltas => deltas.filter(x => x < 0).length);
    const tails = Array.from({ length: n + 1 }, (_, wins) => counts.filter(k => k >= wins).length / outcomes.length);
    for (const [i, deltas] of outcomes.entries()) {
      assert.deepEqual(signTest(deltas), { n, wins: counts[i], ties: 0, pDecreaseOneSided: tails[counts[i]] },
        `enumerated n=${n}, outcome=${i}`);
    }
  }
});

test('NX296 signTest matches independent high-precision large-n fixtures', () => {
  // Exact integer sum(C(n,k), k=wins..n) / 2^n, converted only after
  // 400 decimal digits. These fixtures use no floating-point probability recurrence.
  const fixtures = [
    [1024, 512, 0.5124639029464898],
    [1024, 513, 0.48753609705351025],
    [1024, 640, 5.725329769369269e-16],
    [1024, 768, 2.8837008694291903e-60],
    [1024, 1024, 5.562684646268003e-309],
    [2048, 1024, 0.5088143862024233],
    [2048, 1025, 0.49118561379757675],
    [2048, 1200, 3.773932245135541e-15],
    [2048, 1600, 1.5883804262962846e-151],
    [2048, 1800, 1.8864327430764622e-290],
    [2048, 2048, 0],
    [4096, 2048, 0.5062330926818801],
    [4096, 2049, 0.4937669073181199],
    [4096, 2148, 0.0009356780198121977],
    [4096, 2304, 6.498395578044311e-16],
    [4096, 2500, 7.305458402599844e-46],
    [4096, 3000, 3.6068953029033844e-202],
    [4096, 3200, 6.03138073353668e-301],
    [4096, 4096, 0],
  ];
  for (const [n, wins, expected] of fixtures) {
    probabilityClose(signTest(deltasFor(n, wins)).pDecreaseOneSided, expected, `n=${n}, wins=${wins}`);
  }
});

test('NX296 signTest retains ties, strict signs and permutation invariance without mutation', () => {
  assert.deepEqual(signTest([]), { n: 0, wins: 0, ties: 0, pDecreaseOneSided: 1 });
  assert.deepEqual(signTest([0, -0]), { n: 0, wins: 0, ties: 2, pDecreaseOneSided: 1 });
  assert.deepEqual(signTest([-Number.MIN_VALUE, Number.MAX_VALUE, 0, -0]),
    { n: 2, wins: 1, ties: 2, pDecreaseOneSided: .75 });
  for (const [n, wins] of [[5, 4], [2048, 1200], [4096, 2304]]) {
    const values = Object.freeze([...deltasFor(n, wins), 0, -0, 0]);
    const original = [...values], result = signTest(values);
    assert.deepEqual(signTest([...values].reverse()), result);
    const permuted = Array.from({ length: values.length }, (_, i) => values[(i * (values.length - 1)) % values.length]);
    assert.deepEqual(signTest(permuted), result);
    assert.deepEqual(values, original);
    assert.equal(result.n, n); assert.equal(result.wins, wins); assert.equal(result.ties, 3);
  }
});

test('NX296 signTest obeys symmetry, monotonicity and range through n=4096', () => {
  for (const n of [1, 12, 51, 52, 1023, 1024, 2048, 4095, 4096]) {
    let previous = 1;
    const winsToCheck = [...new Set([0, 1, Math.floor(n / 4), Math.floor(n / 2), Math.floor(n / 2) + 1, Math.ceil(3 * n / 4), n])].sort((a, b) => a - b);
    for (const wins of winsToCheck) {
      const p = signTest(deltasFor(n, wins)).pDecreaseOneSided;
      finiteTree(p); assert.ok(p >= 0 && p <= previous, `monotonic n=${n}, wins=${wins}`);
      if (wins > 0) {
        const complement = signTest(deltasFor(n, n - wins + 1)).pDecreaseOneSided;
        assert.ok(Number.isFinite(complement) && complement >= 0 && complement <= 1);
        assert.ok(Math.abs(p + complement - 1) <= 1e-12, `symmetry n=${n}, wins=${wins}`);
      }
      previous = p;
    }
    assert.equal(signTest(Array(n).fill(1)).pDecreaseOneSided, 1);
    if (n % 2) probabilityClose(signTest(deltasFor(n, (n + 1) / 2)).pDecreaseOneSided, .5, `odd n=${n}`);
  }
});

test('NX296 signTest rejects nonarrays, holes, nonnumbers and nonfinite observations', () => {
  for (const input of [null, undefined, {}, '1', new Float64Array([-1]), Array(1), [1, , -1],
    [NaN], [Infinity], [-Infinity], [undefined], [null], ['-1'], [true], [{}], [1n], [Symbol('delta')]]) {
    assert.throws(() => signTest(input), /invalid.*signTest/i);
  }
  const inherited = [, 1], prototype = Object.create(Array.prototype);
  prototype[0] = -1; Object.setPrototypeOf(inherited, prototype);
  assert.throws(() => signTest(inherited), /invalid.*signTest/i, 'inherited slots are not dense observations');
});

test('NX296 summarize represents empty evidence with zero counters and explicit null statistics', () => {
  const result = summarize([]);
  assert.deepEqual(result, {
    frames: 0, elapsedMs: 0, fps: null, p50: null, p95: null, p99: null, p999: null, histogram: emptyHistogram,
    stalls33: 0, stalls50: 0, stalls100: 0, stalls250: 0, stalls33PerMinute: null, stalls50PerMinute: null,
    max: null, callsMedian: null, renderP95: null,
  });
  finiteTree(result);
});

test('NX296 summarize keeps zero durations and zero optional observations', () => {
  const result = summarize([{ dt: 0, calls: 0, renderMs: 0 }, { dt: 0, calls: 0, renderMs: 0 }]);
  assert.equal(result.frames, 2); assert.equal(result.elapsedMs, 0); assert.equal(result.histogram['<17'], 2);
  for (const field of ['p50', 'p95', 'p99', 'p999', 'max', 'callsMedian', 'renderP95', 'stalls33', 'stalls50', 'stalls100', 'stalls250']) assert.equal(result[field], 0, field);
  for (const field of ['fps', 'stalls33PerMinute', 'stalls50PerMinute']) assert.equal(result[field], null, field);
  finiteTree(result);
});

test('NX296 summarize includes the first-frame CPU interval and does not mutate evidence', () => {
  const frames = Object.freeze([Object.freeze({ dt: null, cpu: 480, calls: 7, renderMs: 475 }),
    Object.freeze({ dt: 20, cpu: 8, calls: 3, renderMs: 5 })]);
  const result = summarize(frames);
  assert.equal(result.frames, 2); assert.equal(result.elapsedMs, 500); assert.equal(result.fps, 4);
  assert.equal(result.p50, 480); assert.equal(result.max, 480); assert.equal(result.stalls250, 1);
  assert.equal(result.stalls33PerMinute, 120); assert.equal(result.stalls50PerMinute, 120);
  assert.equal(result.callsMedian, 5); assert.equal(result.renderP95, 475);
  assert.equal(frames[0].dt, null); assert.equal(frames[1].dt, 20);
  assert.equal(summarize([{ dt: null, cpu: 0 }]).frames, 1);
  assert.equal(summarize([{ dt: 16 }, { dt: null, cpu: 34 }]).stalls33, 1);
  finiteTree(result);
});

test('NX296 summarize preserves histogram edges, strict stalls and floor-index quantiles', () => {
  const values = [0, 16.999, 17, 24.999, 25, 32.999, 33, 33.001, 49.999,
    50, 50.001, 99.999, 100, 100.001, 249.999, 250, 250.001, 499.999, 500, 500.001];
  const result = summarize(values.map(dt => ({ dt })));
  assert.deepEqual(Object.values(result.histogram), [2, 2, 2, 3, 3, 3, 4, 1]);
  assert.equal(result.stalls33, 13); assert.equal(result.stalls50, 10);
  assert.equal(result.stalls100, 7); assert.equal(result.stalls250, 4);
  assert.equal(result.p50, values[10]); assert.equal(result.p95, values[19]);
  assert.equal(result.p99, values[19]); assert.equal(result.p999, values[19]);
  const even = summarize([4, 1, 3, 2].map(dt => ({ dt })));
  assert.equal(even.p50, 3); assert.equal(even.p95, 4);
  const many = summarize(Array.from({ length: 1000 }, (_, dt) => ({ dt })));
  assert.equal(many.p50, 500); assert.equal(many.p95, 950); assert.equal(many.p99, 990); assert.equal(many.p999, 999);
  finiteTree(result); finiteTree(even); finiteTree(many);
});

test('NX296 summarize leaves absent or partial optional measurements unavailable', () => {
  for (const frames of [[{ dt: 16 }], [{ dt: 16, calls: null, renderMs: null }],
    [{ dt: 16, calls: undefined, renderMs: undefined }], [{ dt: 16, calls: 2, renderMs: 3 }, { dt: 17 }]]) {
    const result = summarize(frames);
    assert.equal(result.callsMedian, null); assert.equal(result.renderP95, null); finiteTree(result);
  }
  assert.equal(summarize([{ dt: 16, calls: 0 }, { dt: 16, calls: 4 }]).callsMedian, 2);
  assert.equal(summarize([{ dt: 16, renderMs: 0 }, { dt: 16, renderMs: 4 }]).renderP95, 4);
});

test('NX296 summarize rejects malformed frames and invalid duration fields explicitly', () => {
  for (const input of [null, undefined, {}, 'frames', Array(1), [{ dt: 16 }, ,], [null], [undefined], [1], ['frame'], [[]], [{}]]) {
    assert.throws(() => summarize(input), /invalid.*summarize/i);
  }
  for (const value of [NaN, Infinity, -Infinity, -1, '-1', true, undefined, {}, 1n, Symbol('duration')]) {
    assert.throws(() => summarize([{ dt: 16 }, { dt: value }]), /invalid.*summarize.*frames\[1\]\.dt/i);
    assert.throws(() => summarize([{ dt: null, cpu: value }]), /invalid.*summarize.*frames\[0\]\.cpu/i);
    if (value !== undefined) {
      assert.throws(() => summarize([{ dt: 16, cpu: value }]), /invalid.*summarize.*frames\[0\]\.cpu/i);
      assert.throws(() => summarize([{ dt: 16, renderMs: value }]), /invalid.*summarize.*frames\[0\]\.renderMs/i);
      assert.throws(() => summarize([{ dt: 16, calls: value }]), /invalid.*summarize.*frames\[0\]\.calls/i);
    }
  }
  assert.throws(() => summarize([{ dt: null }]), /invalid.*summarize.*cpu/i);
  assert.throws(() => summarize([{ dt: null, cpu: null }]), /invalid.*summarize.*cpu/i);
});

test('NX296 summarize handles finite arithmetic extremes without nonfinite statistics', () => {
  const tiny = summarize([{ dt: Number.MIN_VALUE }]);
  assert.equal(tiny.frames, 1); assert.equal(tiny.elapsedMs, Number.MIN_VALUE); assert.equal(tiny.fps, null);
  assert.equal(tiny.stalls33PerMinute, 0); assert.equal(tiny.stalls50PerMinute, 0); finiteTree(tiny);
  const large = summarize([{ dt: Number.MAX_VALUE, calls: Number.MAX_VALUE, renderMs: Number.MAX_VALUE }]);
  assert.equal(large.elapsedMs, Number.MAX_VALUE); assert.equal(large.callsMedian, Number.MAX_VALUE); finiteTree(large);
  const calls = summarize([{ dt: 1, calls: Number.MAX_VALUE }, { dt: 1, calls: Number.MAX_VALUE }]);
  assert.equal(calls.callsMedian, Number.MAX_VALUE); finiteTree(calls);
  assert.throws(() => summarize([{ dt: Number.MAX_VALUE }, { dt: Number.MAX_VALUE }]), /invalid.*summarize.*elapsedMs/i);
});

test('NX296 report source retains invalid artifacts and errors in its rendered incomplete list', () => {
  const source = fs.readFileSync(new URL('../../tools/qa/j3_stall_probe.mjs', import.meta.url), 'utf8');
  const report = source.slice(source.indexOf('function report(root, verdictFile) {'));
  const visit = report.slice(0, report.indexOf('  visit(root);'));
  assert.match(visit, /try\s*\{[\s\S]*?summarize\(r\.frames\.filter[\s\S]*?records\.push/);
  assert.match(visit, /catch\s*\(error\)\s*\{\s*incomplete\.push\(\{\s*artifact:\s*path\.relative\(root, file\)\.replaceAll\('\\\\', '\/'\),\s*failure:\s*error\.message\s*\}\);\s*\}/,
    'a per-file summary rejection must retain the artifact and diagnostic');
  assert.match(report, /for \(const r of incomplete\) lines\.push\([\s\S]*?r\.artifact[\s\S]*?r\.failure/,
    'the existing incomplete table must render the retained path and failure');
  const run = source.slice(source.indexOf('export async function run('), source.indexOf('function report(root, verdictFile) {'));
  const saved = run.indexOf("save(); console.log('SAMPLED'"), scenarios = run.indexOf('row.scenarios = Object.fromEntries');
  const all = run.indexOf('row.scenarios.all = summarize(row.frames);'), done = run.indexOf('row.done = true;');
  assert.ok(saved >= 0 && scenarios > saved, 'raw sample is saved first');
  assert.ok(all > scenarios && done > all, 'invalid evidence fails before completion');
});
