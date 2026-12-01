import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const reporter = new URL('../../tools/qa/d13_report.mjs', import.meta.url);
const probe = fileURLToPath(new URL('./fixtures/nx265/fs_probe.mjs', import.meta.url));
const sourceFiles = ['js/main.js', 'js/device.js', 'js/spatial_cull.js', 'js/occlusion_cull.js',
  'js/horizon.js', 'js/trees.js', 'tools/qa/d13.mjs'];
const hashes = {'js/main.js': 'a'.repeat(64), 'tools/qa/d13.mjs': 'b'.repeat(64)};
const expectedViews = {core: ['core_a', 'core_b'], extra: ['street_extra_0'], horizon: ['core_b']};
const stat = value => ({p50: value, p95: value + 1, n: 8});
function row(id, after = false, repeat = 1) {
  return {view: {id}, calls: after ? 70 : 100, triangles: after ? 600 : 1000,
    cpuSubmitMs: stat(repeat + 1), gpuMs: stat(repeat + 2),
    fullPipeline: {forcedShadowRefresh: true, cpuSubmitMs: stat(repeat + 3), gpuMs: stat(repeat + 4),
      calls: stat(after ? 90 : 120), triangles: stat(after ? 800 : 1400)},
    geometryBytesEstimate: 1024, textureBytesEstimate: 2048, top10: []};
}
function fixture(views = expectedViews, currentHashes = hashes) {
  const runs = [];
  for (const slot of ['igpu', 'dgpu']) for (const [quality, tier] of [['lite', 1], ['auto', 2], ['full', 3]]) {
    for (const suite of ['', 'Extra']) for (const repeat of [1, 2]) for (const side of ['before', 'after']) {
      const phase = `${side}${suite}${repeat}`;
      const ids = suite ? views.extra : views.core;
      runs.push({name: `${slot}-${quality}-${phase}`, phase, quality, tier, schema: 4, completed: true,
        expectedViews: ids.length, weatherPinned: 'clear', gpu: `Synthetic fixture renderer ${slot}`,
        sourceHashes: {...currentHashes}, errors: [], rows: ids.map(id => row(id, side === 'after', repeat))});
    }
  }
  return {runs, currentHashes: {...currentHashes}, expectedViews: structuredClone(views)};
}
function child(args, options = {}) {
  let result;
  const env = {...process.env, ...options.env};
  // A nested Node CLI must not inherit the outer test worker's wire protocol.
  for (const key of Object.keys(env)) if (key.startsWith('NODE_TEST_')) delete env[key];
  try {
    result = spawnSync(process.execPath, args, {cwd: root, encoding: 'utf8', timeout: 20000,
      killSignal: 'SIGKILL', detached: process.platform !== 'win32', maxBuffer: 16 << 20, ...options, env});
    assert.ifError(result.error);
    return result;
  } finally {
    // These children are owned; reap their process group even after an error.
    if (process.platform !== 'win32' && result?.pid) {
      try { process.kill(-result.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
}
function inspect(mode, input = fixture(), nonfinite) {
  // Legacy imports are never run directly: even the historical outside-checkout
  // CULLING write is captured in memory, and cannot reach the host filesystem.
  const files = {};
  const legacyRoot = new URL('../../../d13-results/', reporter);
  for (const run of input.runs) files[fileURLToPath(new URL(`${run.name}/measurements.json`, legacyRoot))] = JSON.stringify(run);
  for (const name of sourceFiles) files[fileURLToPath(new URL(`../../${name}`, reporter))] = 'fixture source';
  const result = child([probe, fileURLToPath(reporter)], {input: JSON.stringify({mode, input, files, nonfinite})});
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}
function build(input = fixture()) {
  const result = inspect('build', input);
  assert.equal(result.error, undefined, result.error);
  assert.equal(result.mutated, false, 'pure builder must preserve supplied evidence');
  return result.report;
}
const tap = 'TAP version 13\n1..2\nok 1 - one\nok 2 - two\n# tests 2\n# suites 0\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n';
const waterNames = ['Cửa sông Cấm', 'Bến Nghiêng Đồ Sơn', 'Hòn Dấu', 'Bến Cát Bà', 'Vịnh Lan Hạ'];
const water = waterNames.map(name => `${name}: TỚI ĐƯỢC ✓`).join('\n') + '\nđã ghi water_debug.png 4 x 3\n';
const tour = '3 ảnh → fixture-tour  (XEM BẰNG MẮT từng ảnh)\nNO JS ERRORS\n';
function supplied(text, source) { return {text, source}; }

test('NX265 import is inert: no filesystem reads, writes or spawns', () => {
  const result = inspect('inert');
  assert.deepEqual(result.effects, [], 'import must have no filesystem effects');
  assert.equal(result.error, undefined);
  assert.ok(result.exports.includes('buildD13Report'));
});

test('NX265 absent water evidence cannot claim reachable five or passed true', () => {
  const {summary} = build();
  assert.notEqual(summary.validation.waterBfs.passed, true, 'missing water evidence cannot claim passed=true');
  assert.equal(summary.validation.waterBfs.status, 'UNMEASURED');
  assert.equal(summary.validation.waterBfs.reachable, null);
  assert.match(summary.validation.waterBfs.reason, /missing/i);
});

test('NX265 default CLI reads only the legacy results directory before missing-input failure', () => {
  const result = inspect('cli-default');
  assert.equal(result.cliExitCode, 1);
  assert.deepEqual(result.effects, [{operation: 'readdirSync',
    path: path.resolve(fileURLToPath(new URL('../../../d13-results/', reporter)))}]);
});

test('NX265 absent unit evidence cannot claim eleven passing tests', () => {
  const {summary} = build();
  assert.equal(summary.validation.unitTests.passed, null, 'missing unit evidence cannot claim 11 unit passes');
  assert.equal(summary.validation.unitTests.status, 'UNMEASURED');
  assert.equal(summary.validation.tour.reportedImages, null);
  assert.equal(summary.validation.visualReview.passed, null);
});

test('NX265 Provides name real pure behavior and incomparable missing timing', () => {
  const source = fs.readFileSync(reporter, 'utf8');
  for (const pattern of [/export function buildD13Report\b/, /UNMEASURED/, /INCOMPARABLE/]) assert.match(source, pattern);
  const input = fixture();
  for (const run of input.runs) for (const r of run.rows) r.gpuMs = null;
  const result = inspect('build', input);
  assert.deepEqual(result.effects, [], 'builder performs no IO');
  assert.equal(result.report.summary.validation.unitTests.status, 'UNMEASURED');
  assert.equal(result.report.summary.pairs[0].mainPass.gpu.status, 'INCOMPARABLE');
  assert.equal(result.report.summary.pairs[0].mainPass.gpu.after, null);
});

test('NX265 complete small fixture derives unique counts and preserves exploratory repeats', () => {
  const {summary, markdown, csv} = build();
  assert.equal(summary.gate.completeMatrix, true);
  assert.equal(summary.gate.sourceUniform, true);
  assert.equal(summary.gate.sourceMatchesCheckout, true);
  assert.equal(summary.gate.accepted, false);
  assert.equal(summary.gate.streetGoal, true);
  assert.equal(summary.gate.noCallRegressions, true);
  assert.equal(summary.counts.acceptedRuns, 48);
  assert.equal(summary.counts.mainRows, 72);
  assert.equal(summary.counts.uniqueRunViews, 72);
  assert.equal(summary.counts.uniqueViews, 3);
  assert.equal(summary.pairs.length, 18);
  const pair = summary.pairs[0];
  assert.deepEqual(pair.records.map(r => r.phase), ['before1', 'after1', 'before2', 'after2']);
  assert.deepEqual(pair.mainPass.cpu.beforeRepeatRange, [2, 3]);
  assert.equal(pair.mainPass.cpu.status, 'EXPLORATORY');
  assert.equal(pair.callsPct, -30);
  assert.equal(pair.trianglesPct, -40);
  assert.match(markdown, /72/);
  assert.match(markdown, /UNMEASURED/);
  assert.match(markdown, /exploratory/i);
  assert.match(markdown, /estimate/i);
  assert.doesNotMatch(markdown, /936|964|27 ảnh|11unit|manually inspected|timing.improvement PASS/i);
  assert.equal(csv.trim().split('\n').length, 73);
});

test('NX265 mirrored additional view IDs agree with the read-only producer source', () => {
  const producer = fs.readFileSync(new URL('../../tools/qa/d13.mjs', import.meta.url), 'utf8');
  const high = /\.\.\.\[([\d,]+)\]\.map\(i\s*=>\s*\(\{id:`high_\$\{i\}`/.exec(producer);
  const far = /Array\.from\(\{length:(\d+)\},\(_,i\)=>\(\{id:`far_\$\{i\}`/.exec(producer);
  const street = /if\(streetOnly\)views=(\[\[.*?\]\])\.map\(\(\[X,Z,yaw\],i\)=>\(\{id:`street_extra_\$\{i\}`/.exec(producer);
  const declared = /expectedViews=farOnly\?(\d+):streetOnly\?(\d+):(\d+)/.exec(producer);
  assert.ok(high && far && street && declared, 'producer definitions must remain recognizable; review drift');
  const actual = inspect('inert').additionalViews;
  assert.deepEqual(actual.high, high[1].split(',').map(i => `high_${i}`));
  assert.deepEqual(actual.far, Array.from({length: Number(far[1])}, (_, i) => `far_${i}`));
  assert.deepEqual(actual.extra, Array.from({length: street[1].split('],[').length}, (_, i) => `street_extra_${i}`));
  const standard = JSON.parse(fs.readFileSync(new URL('../../tools/qa/views_std.json', import.meta.url), 'utf8'));
  assert.deepEqual(declared.slice(1).map(Number), [actual.far.length, actual.extra.length, standard.length + actual.high.length + actual.far.length]);
  assert.match(producer, /if\(farOnly\)views=views\.filter\(v=>v\.id\.startsWith\('far_'\)\)/);
});

test('NX265 actual current log formats yield observed results with explicit unbound source identity', () => {
  const input = fixture();
  input.validationEvidence = {unitTests: supplied(tap, 'd13-unit.log'), waterBfs: supplied(water, 'd13-waterbfs.log'),
    tour: supplied(tour, 'd13-tour.log'), visualReview: {passed: true, files: 27}};
  const {summary} = build(input);
  for (const name of ['unitTests', 'waterBfs', 'tour']) {
    assert.equal(summary.validation[name].status, 'OBSERVED');
    assert.equal(summary.validation[name].binding, 'UNBOUND');
    assert.ok(summary.validation[name].source);
  }
  assert.equal(summary.validation.unitTests.passed, 2);
  assert.equal(summary.validation.waterBfs.reachable, 5);
  assert.equal(summary.validation.waterBfs.passed, true);
  assert.equal(summary.validation.tour.reportedImages, 3);
  assert.equal(summary.validation.tour.observedImages, null);
  assert.equal(summary.validation.visualReview.status, 'UNMEASURED');
  assert.equal(summary.validation.visualReview.passed, null);
});

test('NX265 unit evidence accepts actual Node TAP output and remains unbound', t => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'nx265-unit-log-'));
  t.after(() => fs.rmSync(scratch, {recursive: true, force: true}));
  const unit = path.join(scratch, 'unit.mjs');
  fs.writeFileSync(unit, "import test from 'node:test';\ntest('captured unit one', () => {});\ntest('captured unit two', () => {});\n");
  const captured = child(['--test', '--test-concurrency=1', '--test-reporter=tap', unit]);
  assert.equal(captured.status, 0, captured.stderr);
  const input = fixture();
  input.validationEvidence = {unitTests: supplied(captured.stdout, 'native-node-tap.log')};
  const result = build(input).summary.validation.unitTests;
  assert.equal(result.status, 'OBSERVED', result.reason); assert.equal(result.passed, 2);
  assert.equal(result.binding, 'UNBOUND'); assert.deepEqual(result.records.map(r => r.id), [1, 2]);
});

test('NX265 validation rejects booleans, stale attestations, conflicting and truncated logs', async t => {
  const cases = [
    ['unit boolean', 'unitTests', {passed: 11, failed: 0}],
    ['truncated TAP', 'unitTests', supplied(tap.split('# tests')[0], 'unit.log')],
    ['contradictory TAP', 'unitTests', supplied(tap.replace('# pass 2', '# pass 11'), 'unit.log')],
    ['duplicate TAP identity', 'unitTests', supplied(tap.replace('ok 2 - two', 'ok 1 - one'), 'unit.log')],
    ['stale validation source', 'unitTests', {...supplied(tap, 'old-unit.log'), sourceHashes: {'js/main.js': 'c'.repeat(64)}}],
    ['invented current attestation', 'unitTests', {...supplied(tap, 'unit.log'), sourceHashes: hashes}],
    ['water boolean', 'waterBfs', {passed: true, reachable: 5}],
    ['truncated water', 'waterBfs', supplied(water.split('\n').slice(0, 4).join('\n'), 'water.log')],
    ['duplicate water', 'waterBfs', supplied(water.replace(waterNames[1], waterNames[0]), 'water.log')],
    ['tour substring', 'tour', supplied('NO JS ERRORS', 'tour.log')],
    ['tour conflicting errors', 'tour', supplied(tour + 'ERRORS:\nfixture error\n', 'tour.log')],
  ];
  for (const [name, kind, evidence] of cases) await t.test(name, () => {
    const input = fixture(); input.validationEvidence = {[kind]: evidence};
    const result = build(input).summary.validation[kind];
    assert.equal(result.status, 'UNMEASURED');
    assert.equal(result.passed, null);
    assert.ok(result.reason);
  });
});

test('NX265 duplicate run and view identities cannot fill missing matrix members', async t => {
  const cases = [
    ['duplicate run', input => input.runs.push(structuredClone(input.runs[0]))],
    ['missing run', input => input.runs.splice(0, 1)],
    ['duplicate replaces missing view', input => { input.runs[0].rows[1] = structuredClone(input.runs[0].rows[0]); }],
    ['missing view', input => input.runs[0].rows.pop()],
    ['unexpected view', input => { input.runs[0].rows[0].view.id = 'not_expected'; }],
    ['wrong extra suite', input => { input.runs.find(r => r.phase === 'beforeExtra1').rows[0].view.id = 'core_a'; }],
  ];
  for (const [name, change] of cases) await t.test(name, () => {
    const input = fixture(); change(input); const {summary} = build(input);
    assert.equal(summary.gate.completeMatrix, false);
    assert.ok(summary.counts.uniqueRunViews < 72);
    assert.ok(summary.errors.length || summary.missingRuns.length);
  });
});

test('NX265 rejects incompatible run schema, tier, GPU, source, weather and phase', async t => {
  const cases = [
    ['schema mismatch', r => { r.schema = 3; }], ['unknown schema', r => { r.schema = 99; }],
    ['tier mismatch', r => { r.tier = 2; }], ['GPU mismatch', r => { r.gpu = 'Different fixture renderer'; }],
    ['missing GPU', r => { delete r.gpu; }], ['software GPU', r => { r.gpu = 'SwiftShader'; }],
    ['conflicting sources', r => { r.sourceHashes['js/main.js'] = 'c'.repeat(64); }],
    ['missing source identity', r => { delete r.sourceHashes; }],
    ['weather mismatch', r => { r.weatherPinned = 'rain'; }], ['phase mismatch', r => { r.phase = 'after1'; }],
    ['rendered weather contradicts pin', r => { r.rows[0].weather = {state: 'showers'}; }],
    ['quality mismatch', r => { r.quality = 'full'; }], ['producer incomplete', r => { r.completed = false; }],
    ['captured errors', r => { r.errors = ['fixture JS error']; }],
  ];
  for (const [name, change] of cases) await t.test(name, () => {
    const input = fixture(); change(input.runs[0]); const {summary} = build(input);
    assert.equal(summary.gate.completeMatrix, false);
    assert.ok(summary.errors.length);
    assert.equal(summary.pairs.find(p => p.slot === 'igpu' && p.quality === 'lite' && p.view === 'core_a').mainPass.cpu.status, 'INCOMPARABLE');
    assert.equal(summary.gate.accepted, false);
  });
});

test('NX265 source hashes compare canonical key/value content rather than insertion order', () => {
  const input = fixture();
  input.runs[0].sourceHashes = Object.fromEntries(Object.entries(hashes).reverse());
  const {summary} = build(input);
  assert.equal(summary.gate.sourceUniform, true);
  assert.equal(summary.gate.sourceMatchesCheckout, true);
  assert.equal(summary.gate.completeMatrix, true);
});

test('NX265 call/triangle targets retain their exact original reductions', async t => {
  for (const [name, calls, triangles, expected] of [['boundary', 75, 700, true], ['call misses', 75.001, 700, false], ['triangles miss', 75, 700.001, false]]) {
    await t.test(name, () => {
      const input = fixture();
      for (const run of input.runs.filter(r => r.phase.startsWith('afterExtra'))) for (const r of run.rows) Object.assign(r, {calls, triangles});
      assert.equal(build(input).summary.gate.streetGoal, expected);
    });
  }
});

test('NX265 finite nonnegative measurements are required and optional missing values stay null', async t => {
  for (const [name, change] of [
    ['negative calls', r => { r.calls = -1; }], ['nonnumeric triangles', r => { r.triangles = '100'; }],
    ['negative estimate', r => { r.geometryBytesEstimate = -1; }], ['invalid CPU', r => { r.cpuSubmitMs.p50 = null; }],
    ['zero sample count', r => { r.gpuMs.n = 0; }], ['reversed quantiles', r => { r.gpuMs.p95 = 0; }],
    ['invalid full pipeline', r => { r.fullPipeline.calls.p50 = -1; }],
  ]) await t.test(name, () => {
    const input = fixture(); change(input.runs[0].rows[0]); const {summary} = build(input);
    assert.equal(summary.gate.completeMatrix, false);
    assert.ok(summary.errors.length);
    assert.doesNotMatch(JSON.stringify(summary), /NaN|Infinity/);
  });
  await t.test('absent estimates are unmeasured', () => {
    const input = fixture(); for (const r of input.runs) for (const v of r.rows) delete v.geometryBytesEstimate;
    const {summary} = build(input);
    assert.equal(summary.runs[0].rows[0].geometryBytesEstimate, null);
    assert.equal(summary.gate.completeMatrix, true);
  });
  for (const value of ['NaN', 'Infinity']) await t.test(`nonfinite ${value}`, () => {
    const result = inspect('build', fixture(), {field: 'calls', value});
    assert.equal(result.error, undefined);
    assert.equal(result.report.summary.gate.completeMatrix, false);
    assert.ok(result.report.summary.errors.some(e => /finite nonnegative/.test(e.reason)));
    assert.equal(result.report.summary.runs[0].rows[0].calls, null);
  });
});

test('NX265 missing/disjoint GPU and timing denominators return INCOMPARABLE without silent zero', () => {
  const input = fixture();
  const run = input.runs.find(r => r.name === 'igpu-lite-after2');
  run.rows[0].gpuMs = null; run.rows[0].fullPipeline.gpuMs = null;
  for (const r of input.runs) if (r.phase.startsWith('before')) { r.rows[0].calls = 0; r.rows[0].triangles = 0; r.rows[0].cpuSubmitMs = stat(0); }
  const {summary} = build(input);
  const pair = summary.pairs.find(p => p.slot === 'igpu' && p.quality === 'lite' && p.view === 'core_a');
  assert.equal(pair.callsPct, null); assert.equal(pair.trianglesPct, null);
  for (const metric of [pair.mainPass.gpu, pair.mainPass.cpu, pair.fullPipeline.gpu]) {
    assert.equal(metric.status, 'INCOMPARABLE'); assert.equal(metric.deltaPct, null); assert.ok(metric.reason);
  }
  assert.equal(pair.mainPass.gpu.after, null);
  assert.doesNotMatch(JSON.stringify(summary), /NaN|Infinity/);
  assert.equal(summary.gate.noCallRegressions, false);
});

test('NX265 schema two main pass never supplies full pipeline or measured VRAM', () => {
  const input = fixture(); for (const run of input.runs) { run.schema = 2; for (const r of run.rows) delete r.fullPipeline; }
  const {summary, markdown} = build(input);
  assert.equal(summary.pairs[0].mainPass.cpu.status, 'EXPLORATORY');
  assert.equal(summary.pairs[0].fullPipeline.cpu.status, 'INCOMPARABLE');
  assert.equal(summary.wddm.status, 'UNMEASURED');
  assert.equal(summary.wddm.groups, null);
  assert.match(markdown, /not measured VRAM/i);
});

test('NX265 WDDM samples retain independent allocation maxima, duplicates and invalid exclusions', () => {
  const input = fixture();
  const sample = {at: '2026-01-01T00:00:00Z', slot: 'igpu', quality: 'lite', phase: 'beforeMemory', gpuProcessId: 42,
    adapters: [{Name: 'fixture_adapter', DedicatedUsage: 100, SharedUsage: 200, TotalCommitted: 300}]};
  input.validationEvidence = {memorySamples: [sample]};
  const {wddm} = build(input).summary;
  assert.equal(wddm.status, 'OBSERVED'); assert.equal(wddm.binding, 'UNBOUND');
  assert.equal(wddm.groups[0].maxDedicatedBytes, 100); assert.equal(wddm.groups[0].n, 1);
  input.validationEvidence.memorySamples.push(structuredClone(sample), {...sample, at: '2026-01-01T00:00:01Z', adapters: [{...sample.adapters[0], SharedUsage: -1}]});
  input.validationEvidence.memorySamples.push({at: sample.at, error: 'fixture WDDM counter unavailable'});
  const invalid = build(input).summary.wddm;
  assert.equal(invalid.status, 'UNMEASURED'); assert.ok(invalid.exclusions.length);
  assert.ok(invalid.exclusions.some(e => e.error === 'fixture WDDM counter unavailable'));
});

test('NX265 diagnostics and static probe parse current records without binding them to source or game performance', () => {
  const input = fixture();
  const names = ['static fully occluded', 'camera reveals candidate immediately', 'high camera fail open'];
  const record = {gpu: 'Synthetic fixture renderer', webgl2: true, done: true, ok: true, errors: [],
    checks: names.map((name, i) => ({name, requested: true, supported: true, enabled: i !== 2,
      candidates: 1, queries: 4 + i, hidden: i === 0 ? 1 : 0, invalidations: i}))};
  input.validationEvidence = {queryProbe: {record, source: 'd13-query-probe.json'},
    diagFull: supplied('tier 3 | Synthetic fixture renderer | hpReady 12 ms | start 10 ms\nTẤT CẢ THỰC THỂ OK — 0 lỗi JS\n', 'd13-diag-full.log')};
  const valid = build(input).summary;
  for (const key of ['queryProbe', 'diagFull']) {
    assert.equal(valid.validation[key].status, 'OBSERVED'); assert.equal(valid.validation[key].passed, true);
    assert.equal(valid.validation[key].binding, 'UNBOUND');
  }
  record.checks[0].hidden = 0;
  assert.equal(build(input).summary.validation.queryProbe.status, 'UNMEASURED');
  record.checks[0] = null;
  input.validationEvidence.diagFull.text += 'VẤN ĐỀ:\nfixture failure\n';
  const invalid = build(input).summary;
  assert.equal(invalid.validation.queryProbe.status, 'UNMEASURED');
  assert.equal(invalid.validation.diagFull.passed, null);
});

function writeRoot(directory, input) {
  fs.mkdirSync(directory, {recursive: true});
  for (const run of input.runs) {
    const dir = path.join(directory, run.name); fs.mkdirSync(dir);
    const {name, ...record} = run; fs.writeFileSync(path.join(dir, 'measurements.json'), JSON.stringify(record));
  }
}
test('NX265 bounded CLI writes existing filenames and fails closed on truncated/contradictory input', t => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'nx265-cli-'));
  t.after(() => fs.rmSync(scratch, {recursive: true, force: true}));
  const additional = inspect('inert').additionalViews;
  const standard = JSON.parse(fs.readFileSync(new URL('../../tools/qa/views_std.json', import.meta.url), 'utf8'));
  const views = {core: [...standard.map(v => v.id), ...additional.high, ...additional.far], extra: additional.extra, horizon: additional.far};
  const currentHashes = Object.fromEntries(sourceFiles.map(name => [name, createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex')]));
  const input = fixture(views, currentHashes), inputRoot = path.join(scratch, 'input'), out = path.join(scratch, 'out');
  writeRoot(inputRoot, input);
  const args = [fileURLToPath(reporter), '--input-root', inputRoot, '--out', out];
  const valid = child(args); assert.equal(valid.status, 0, valid.stderr);
  for (const file of ['d13-summary.json', 'd13-gpu-memory.json', 'd13.csv', 'CULLING.md']) assert.ok(fs.existsSync(path.join(out, file)), file);
  const summary = JSON.parse(fs.readFileSync(path.join(out, 'd13-summary.json'), 'utf8'));
  assert.equal(summary.gate.completeMatrix, true);
  assert.equal(summary.counts.mainRows, input.runs.reduce((n, r) => n + r.rows.length, 0));
  assert.equal(summary.validation.unitTests.passed, null);
  for (const invalidArgs of [[...args, '--unknown'], [args[0], '--unknown', ...args.slice(1)]]) {
    const badArgument = child(invalidArgs);
    assert.notEqual(badArgument.status, 0);
    assert.equal(fs.existsSync(path.join(out, 'd13-summary.json')), false, 'CLI argument errors must remove a stale success report');
    const recovered = child(args); assert.equal(recovered.status, 0, recovered.stderr);
  }
  const badFile = path.join(inputRoot, input.runs[0].name, 'measurements.json');
  fs.writeFileSync(badFile, '{"rows":[');
  const truncated = child(args); assert.notEqual(truncated.status, 0); assert.match(truncated.stderr, /JSON|parse|truncat/i);
  assert.equal(fs.existsSync(path.join(out, 'd13-summary.json')), false, 'failure must remove a stale success report');
  const {name, ...bad} = input.runs[0]; bad.phase = 'after1'; fs.writeFileSync(badFile, JSON.stringify(bad));
  const contradictory = child(args); assert.notEqual(contradictory.status, 0); assert.match(contradictory.stderr, /phase/i);
  assert.equal(fs.existsSync(path.join(out, 'CULLING.md')), false);
  assert.equal(fs.existsSync(path.join(scratch, 'CULLING.md')), false, 'external out must bound every write');
});
