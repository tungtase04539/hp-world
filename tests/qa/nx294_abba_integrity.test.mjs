import test from 'node:test';
import assert from 'node:assert/strict';

const {abba, pairedSummary, parseCSV, csvRow, CSV_HEADER} = await import('../../tools/qa/gfx/perf_gate_lib.mjs');
const METRICS = ['frame_p95', 'cpu_frame_p95', 'cpu_render_p95', 'gpu_p95', 'calls_main', 'calls_total', 'tris_main', 'tris_total'];
const IDENTITY = ['phase', 'GPU', 'TIER', 'profile', 'profileSource', 'targetFps'];
const median = values => {
  if (!values.length) return null;
  const a = values.slice().sort((a, b) => a - b), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

// Frozen dispatch arithmetic: the oracle deliberately has no integrity checks.
// It also captures invalidRows and incomplete/failed-window skip behaviour.
function dispatchSummary(rows, metrics = METRICS) {
  const groups = new Map(), byView = {}, all = {}, overallPairs = {};
  for (const r of rows) {
    const key = `${r.viewport}|${r.view}|${r.pair}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const describe = d => {
    const m = median(d);
    return {pairs: d.length, medianDelta: m, signConsistency: d.length ? d.filter(v => Math.sign(v) === Math.sign(m)).length / d.length : null, deltas: d};
  };
  for (const [key, group] of groups) {
    const [viewport, view] = key.split('|'), id = `${viewport}/${view}`;
    byView[id] ||= {};
    for (const metric of metrics) {
      if (/^(frame_|cpu_|gpu_)/.test(metric) && group.some(r => !+r.valid)) continue;
      const a = group.filter(r => r.side === 'A').map(r => r[metric]).filter(Number.isFinite);
      const b = group.filter(r => r.side === 'B').map(r => r[metric]).filter(Number.isFinite);
      if (a.length !== 2 || b.length !== 2) continue;
      const delta = median(b) - median(a);
      (byView[id][metric] ||= []).push(delta);
      ((overallPairs[metric] ||= {})[group[0].pair] ||= []).push(delta);
    }
  }
  for (const [metric, pairs] of Object.entries(overallPairs)) all[metric] = Object.values(pairs).map(values => values.reduce((sum, v) => sum + v, 0) / values.length);
  return {
    byView: Object.fromEntries(Object.entries(byView).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([m, d]) => [m, describe(d)]))])),
    overall: Object.fromEntries(Object.entries(all).map(([m, d]) => [m, describe(d)])),
    timingVerdict: null,
    invalidRows: rows.filter(r => !+r.valid).length,
  };
}

function rows(pairs = 1, extra = {}) {
  return abba(pairs).map(r => {
    const value = r.side === 'A' ? 10 + r.order : 15 + r.pair * 2 + r.order;
    return {...r, schema: 5, phase: 'abba', GPU: 'hardware-one', TIER: 2, profile: 'T2', profileSource: 'tier', renderScale: 1,
      viewport: '640x360', view: 'C1', targetFps: 60, valid: 1, errors: 0,
      ...Object.fromEntries(METRICS.map((metric, i) => [metric, value * (i + 1)])), ...extra};
  });
}
const copy = values => values.map(r => ({...r}));
function rejected(values, reason) {
  assert.throws(() => pairedSummary(values), error => {
    assert.equal(error.code, 'ERR_ABBA_INTEGRITY');
    assert.equal(typeof error.pair, 'string');
    assert.equal(typeof error.view, 'string');
    assert.equal(typeof error.viewport, 'string');
    assert.ok(error.message.includes(error.pair));
    assert.ok(error.message.includes(error.view));
    assert.ok(error.message.includes(error.viewport));
    if (reason) assert.match(error.message, reason);
    return true;
  });
}
function permutations(a) {
  return a.length ? a.flatMap((x, i) => permutations(a.filter((_, j) => i !== j)).map(p => [x, ...p])) : [[]];
}
function canonical(summary) {
  const describe = d => ({...d, deltas: d.deltas.slice().sort((a, b) => a - b)});
  const metrics = m => Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, describe(v)]));
  return {...summary, byView: Object.fromEntries(Object.entries(summary.byView).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, metrics(v)])), overall: metrics(summary.overall)};
}
function failure(r, marker = {valid: false, errors: 1}) {
  const {schema, phase, run, pair, order, side, TIER, profile, viewport, view, targetFps} = r;
  return {schema, phase, run, pair, order, side, TIER, profile, viewport, view, targetFps, ...marker};
}

test('NX294 duplicate ABBA slot rejects instead of producing a numeric medianDelta', () => {
  const r = rows();
  r[3].order = 0;
  assert.equal(dispatchSummary(r).overall.calls_total.medianDelta, 30);
  rejected(r, /duplicate.*slot/i);
});

test('NX294 mixed GPU among valid A and B rows is rejected', () => {
  const r = rows();
  for (const row of r.filter(r => r.side === 'B')) row.GPU = 'hardware-two';
  assert.equal(typeof dispatchSummary(r).overall.calls_total.medianDelta, 'number');
  rejected(r, /GPU/);
});

test('NX294 all 24 slot permutations preserve the dispatch result', () => {
  const r = rows(), expected = dispatchSummary(r);
  const variants = permutations(r);
  assert.equal(variants.length, 24);
  for (const variant of variants) assert.deepEqual(pairedSummary(variant), expected);
});

test('NX294 five valid ABBA pairs preserve medians, signs, shape and timingVerdict', () => {
  const r = rows(5), summary = pairedSummary(r);
  assert.deepEqual(summary, dispatchSummary(r));
  assert.equal(summary.overall.calls_total.pairs, 5);
  assert.equal(summary.overall.calls_total.medianDelta, 54);
  assert.equal(summary.overall.calls_total.signConsistency, 1);
  assert.equal(summary.timingVerdict, null);
  assert.equal(summary.invalidRows, 0);
});

test('NX294 every capture prefix of abba(5), including empty, saves without throwing', () => {
  const r = rows(5);
  for (let n = 0; n <= r.length; n++) assert.deepEqual(pairedSummary(r.slice(0, n)), dispatchSummary(r.slice(0, n)), `prefix ${n}`);
});

test('NX294 every prefix with a failure lacking GPU/profileSource keeps dispatch skips and invalidRows', () => {
  const markers = [{valid: false, errors: 1}, {valid: 'false', errors: 0}, {valid: 0, errors: 0}, {valid: '0', errors: 0}, {valid: 1, errors: 1}, {valid: 1, errors: '1'}];
  for (const marker of markers) for (let failed = 0; failed < 20; failed++) {
    const r = rows(5); r[failed] = failure(r[failed], marker);
    assert.equal(Object.hasOwn(r[failed], 'GPU'), false);
    assert.equal(Object.hasOwn(r[failed], 'profileSource'), false);
    for (let n = 1; n <= r.length; n++) assert.deepEqual(pairedSummary(r.slice(0, n)), dispatchSummary(r.slice(0, n)), `failure ${failed}, prefix ${n}, ${JSON.stringify(marker)}`);
  }
});

test('NX294 failure rows still reject duplicate slots', () => {
  for (const marker of [{valid: false}, {valid: 'false'}, {valid: 0}, {valid: 1, errors: 2}]) {
    const r = rows(); r[2] = failure({...r[2], order: 1}, marker);
    rejected(r, /duplicate.*slot/i);
  }
});

test('NX294 failure rows still reject side and identifier contradictions', () => {
  for (const patch of [{side: 'A'}, {side: 'other'}, {order: 4}, {order: null}, {run: -1}, {pair: -1}]) {
    const r = rows(); r[1] = failure({...r[1], ...patch});
    rejected(r);
  }
});

test('NX294 valid rows cannot hide a mixed GPU behind an intervening failed row', () => {
  const r = rows(); r[1] = failure(r[1]); r[2].GPU = 'hardware-two';
  rejected(r, /GPU/);
});

test('NX294 all dropped-cell subsets stay incomplete without creating a delta', () => {
  for (let mask = 1; mask < 15; mask++) {
    const r = rows().filter((_, i) => mask & (1 << i));
    const summary = pairedSummary(r);
    assert.deepEqual(summary, dispatchSummary(r));
    assert.deepEqual(summary.overall, {});
  }
});

test('NX294 missing and invalid slots cannot complete a pair or pass an incremental save', () => {
  for (const value of [undefined, null, '', 'invalid', -1, 4, .5, NaN, Infinity, -Infinity]) {
    const r = rows(); r[1].order = value;
    rejected(r, /order|slot/i);
    rejected(r.slice(0, 2), /order|slot/i);
  }
});

test('NX294 wrong ABBA side, unknown side and a fifth row are contradictions', () => {
  for (const side of ['A', 'C', '', null, undefined]) {
    const r = rows(); r[1].side = side;
    rejected(r, /side/i);
  }
  rejected([...rows(), {...rows()[0]}], /duplicate.*slot/i);
});

test('NX294 optional pair and run identifiers must be finite and nonnegative', () => {
  for (const field of ['pair', 'run']) for (const value of [-1, NaN, Infinity, -Infinity, null, '', 'invalid', true]) {
    const r = rows(); r[1][field] = value;
    rejected(r, new RegExp(field));
  }
  const omitted = rows().map(({pair, run, ...r}) => r);
  assert.deepEqual(pairedSummary(omitted), dispatchSummary(omitted));
  const finite = rows().map(r => ({...r, pair: .5, run: r.run + .5}));
  assert.deepEqual(pairedSummary(finite), dispatchSummary(finite));
});

test('NX294 numeric-string identifiers validate without converting measurements or mutating rows', () => {
  const r = rows().map(r => ({...r, pair: String(r.pair), order: String(r.order), run: String(r.run), renderScale: '1'}));
  const before = copy(r);
  assert.deepEqual(pairedSummary(r), dispatchSummary(r));
  assert.deepEqual(r, before);
});

test('NX294 every optional identity field rejects mismatch and partial presence', () => {
  for (const field of IDENTITY) for (const mode of ['mismatch', 'missing', 'undefined']) {
    const r = rows();
    if (mode === 'mismatch') r[2][field] = 'different';
    else if (mode === 'missing') delete r[2][field];
    else r[2][field] = undefined;
    rejected(r, new RegExp(field));
    rejected(r.slice().reverse(), new RegExp(field));
  }
});

test('NX294 legacy identities omitted everywhere and string-exact numeric identities remain valid', () => {
  const legacy = rows().map(r => Object.fromEntries(Object.entries(r).filter(([k]) => !IDENTITY.includes(k))));
  assert.deepEqual(pairedSummary(legacy), dispatchSummary(legacy));
  const r = rows();
  for (const row of r.filter(r => r.side === 'B')) Object.assign(row, {TIER: '2', targetFps: '60'});
  assert.deepEqual(pairedSummary(r), dispatchSummary(r));
  for (const row of r) row.profileSource = null;
  assert.deepEqual(pairedSummary(r), dispatchSummary(r));
  delete r[1].profileSource;
  rejected(r, /profileSource/);
});

test('NX294 viewport and view presence cannot disappear among valid measurements', () => {
  const numeric = rows(1, {viewport: 2, view: 3});
  for (const row of numeric.filter(r => r.side === 'B')) Object.assign(row, {viewport: '2', view: '3'});
  assert.deepEqual(pairedSummary(numeric), dispatchSummary(numeric));
  for (const field of ['viewport', 'view']) {
    const legacy = rows(2).map(r => { const row = {...r}; delete row[field]; return row; });
    assert.deepEqual(pairedSummary(legacy), dispatchSummary(legacy));
    for (const index of [0, 1, 3, 4]) for (const mode of ['missing', 'undefined']) {
      const r = rows(2);
      if (mode === 'missing') delete r[index][field]; else r[index][field] = undefined;
      rejected(r, new RegExp(field));
      rejected(r.slice().reverse(), new RegExp(field));
    }
  }
});

test('NX294 failed rows do not establish viewport or view presence for valid measurements', () => {
  for (const field of ['viewport', 'view']) for (const index of [0, 1, 4]) {
    const r = rows(2); r[index] = failure(r[index]); delete r[index][field];
    for (let n = 1; n <= r.length; n++) assert.deepEqual(pairedSummary(r.slice(0, n)), dispatchSummary(r.slice(0, n)));
  }
});

test('NX294 incompatible identities cannot be averaged across pairs, views or viewports', () => {
  for (const field of IDENTITY) for (const partition of ['pair', 'view', 'viewport']) for (const missing of [false, true]) {
    const a = rows(), b = rows(1, {[partition]: partition === 'pair' ? 1 : 'other'});
    for (const row of b) { if (missing) delete row[field]; else row[field] = 'different'; }
    rejected([...a, ...b], new RegExp(field));
  }
});

test('NX294 viewport and view aliases cannot collapse incompatible public summary keys', () => {
  const a = rows(1, {viewport: '640x360/C2', view: 'C1'});
  const b = rows(1, {viewport: '640x360', view: 'C2/C1', pair: 1});
  rejected([...a, ...b], /viewport|view/);
  const c = rows(1, {viewport: '640x360|C2', view: 'C1'});
  const d = rows(1, {viewport: '640x360', view: 'C2|C1'});
  rejected([...c, ...d]);
});

test('NX294 two viewports and multiple views retain per-pair overall weighting under reorder', () => {
  const r = [];
  for (const [viewport, v] of ['640x360', '1280x720'].map((x, i) => [x, i])) for (const [view, c] of ['C1', 'C2', 'C3'].map((x, i) => [x, i])) {
    r.push(...rows(5, {viewport, view}).filter(row => row.pair !== 1 || c === 0).map(row => ({...row,
      calls_total: row.calls_total + (row.side === 'B' ? (v + 1) * (c + 1) * (row.pair + 1) : 0)})));
  }
  const expected = dispatchSummary(r);
  assert.deepEqual(pairedSummary(r), expected);
  assert.equal(expected.overall.calls_total.pairs, 5);
  assert.equal(Object.keys(expected.byView).length, 6);
  assert.notEqual(expected.overall.calls_total.medianDelta, median(Object.values(expected.byView).flatMap(v => v.calls_total.deltas)));
  const shuffled = r.map((row, i) => [row, (i * 37) % r.length]).sort((a, b) => a[1] - b[1]).map(([row]) => row);
  for (const input of [r.slice().reverse(), shuffled]) assert.deepEqual(canonical(pairedSummary(input)), canonical(expected));
});

test('NX294 unavailable, string and nonfinite measurements are never coerced to zero', () => {
  for (const value of [undefined, null, '', '5', NaN, Infinity, -Infinity]) for (const metric of METRICS) {
    const r = rows(); r[1][metric] = value;
    const actual = pairedSummary(r);
    assert.deepEqual(actual, dispatchSummary(r));
    assert.equal(actual.overall[metric], undefined);
  }
  const r = rows(); r[1].calls_total = -2;
  assert.deepEqual(pairedSummary(r), dispatchSummary(r));
});

test('NX294 renderScale varies legitimately between sides but supplied values must be positive finite', () => {
  const r = rows(5).map(r => ({...r, renderScale: r.side === 'A' ? 1 : .7 + r.pair / 100}));
  assert.deepEqual(pairedSummary(r), dispatchSummary(r));
  for (const value of [0, -1, null, '', 'invalid', true, NaN, Infinity, -Infinity]) {
    const bad = copy(r); bad[2].renderScale = value;
    rejected(bad, /renderScale/);
  }
  for (const row of r) delete row.renderScale;
  assert.deepEqual(pairedSummary(r), dispatchSummary(r));
});

test('NX294 software captures retain structural counters and invalidRows while omitting timing deltas', () => {
  const r = rows(5, {valid: 0, GPU: 'software'});
  const result = pairedSummary(r);
  assert.deepEqual(result, dispatchSummary(r));
  assert.equal(result.invalidRows, 20);
  assert.equal(result.overall.calls_total.pairs, 5);
  assert.equal(result.overall.frame_p95, undefined);
  assert.equal(result.timingVerdict, null);
});

test('NX294 errors-only failure flags preserve dispatch timing and invalidRows semantics', () => {
  const r = rows(); r[1].errors = 1; delete r[1].GPU; delete r[1].profileSource;
  const result = pairedSummary(r);
  assert.deepEqual(result, dispatchSummary(r));
  assert.equal(result.invalidRows, 0);
  assert.equal(result.overall.frame_p95.pairs, 1);
});

test('NX294 CSV fields remain strings and numeric timing conversion belongs to callers', () => {
  const parsed = parseCSV(CSV_HEADER + '\n' + rows().map(csvRow).join('\n') + '\n');
  const before = copy(parsed);
  assert.equal(typeof parsed[0].order, 'string');
  assert.equal(typeof parsed[0].calls_total, 'string');
  assert.deepEqual(pairedSummary(parsed), dispatchSummary(parsed));
  assert.deepEqual(pairedSummary(parsed).overall, {});
  assert.deepEqual(parsed, before);
});

test('NX294 read-only golden boot/plans diagnostic failures retain partial summaries', () => {
  for (const run of ['boot', 'plans']) {
    const diagnostics = ['A', 'B'].map(side => ({schema: 5, phase: 'abba', run, side, TIER: 2, profile: null,
      viewport: '640x360', view: 'C1', targetFps: 60, valid: false, errors: 1}));
    for (let n = 1; n <= diagnostics.length; n++) {
      const input = [...rows(2), ...diagnostics.slice(0, n)];
      assert.deepEqual(pairedSummary(input), dispatchSummary(input));
    }
    const malformed = rows(); malformed[1].run = run;
    rejected(malformed, /run/);
  }
});

test('NX294 unscheduled diagnostics cannot create paired measurements without slots', () => {
  for (const run of ['boot', 'plans']) {
    const r = rows().map(({pair, order, ...row}) => ({...row, run, valid: false, errors: 1}));
    assert.equal(dispatchSummary(r).overall.calls_total.medianDelta, 30);
    rejected(r, /diagnostic|slot|run/);
    const strings = r.map(row => ({...row, ...Object.fromEntries(METRICS.map(metric => [metric, String(row[metric])]))}));
    assert.deepEqual(pairedSummary(strings), dispatchSummary(strings));
    const custom = r.map(row => ({...row, window_counter: 0}));
    assert.throws(() => pairedSummary(custom, ['window_counter']), {code: 'ERR_ABBA_INTEGRITY'});
    for (const renderScale of [0, -1, null, '', NaN, Infinity]) {
      const invalid = copy(strings); invalid[0].renderScale = renderScale;
      rejected(invalid, /renderScale/);
    }
  }
  const custom = rows().map(row => ({...row, window_counter: row.side === 'A' ? 0 : 3}));
  assert.deepEqual(pairedSummary(custom, ['window_counter']), dispatchSummary(custom, ['window_counter']));
});
