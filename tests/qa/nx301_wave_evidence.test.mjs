import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {register} from 'node:module';
import {fileURLToPath} from 'node:url';
import {syntheticGraph, legacySignalPhase, originalReport} from './fixtures/nx301/graph.mjs';

const tool = new URL('../../tools/qa/traffic_wave_metrics.mjs', import.meta.url);
const loader = new URL('./fixtures/nx301/loader.mjs', import.meta.url);
const root = fileURLToPath(new URL('../../', import.meta.url));
// A regression must never build the real graph while trying to import the API.
register(loader, {data: {importOnly: true}});
let imported;
async function compute() {
  imported ??= import(tool.href);
  const mod = await imported;
  assert.equal(typeof mod.computeTrafficWaveReport, 'function', 'deterministic report API is exported');
  return mod.computeTrafficWaveReport;
}
function child(args, fixture = 'valid', extraEnv = {}) {
  const env = {...process.env, NX301_WAVE_FIXTURE: fixture, NX301_WAVE_IMPORT_ONLY: '0', NX301_WAVE_BASELINE: '', ...extraEnv};
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ['--no-warnings', '--loader', loader.href, ...args], {
    cwd: root, env, encoding: 'utf8', timeout: 15000, maxBuffer: 2e6,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, 'owned child finishes within its deadline');
  return result;
}
function cli(fixture, args = [], extraEnv = {}) {
  const result = child([fileURLToPath(tool), ...args], fixture, extraEnv);
  const lines = result.stdout.trim().split('\n');
  assert.equal(lines.length, 1, 'CLI emits exactly one JSON diagnostic');
  return {...result, report: JSON.parse(lines[0])};
}
function finiteJSON(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), 'no nonfinite JSON numbers');
  else if (value && typeof value === 'object') for (const entry of Object.values(value)) finiteJSON(entry);
}
function unavailable(report, reason) {
  assert.equal(report.valid, false);
  assert.equal(report.passed, false);
  assert.match(report.reasons.join('\n'), reason);
  for (const key of ['mean', 'minimumDirection', 'baselineMean', 'improvementPp']) {
    assert.equal(Object.hasOwn(report, key), false, key + ' must be unavailable, not a fabricated summary');
  }
  finiteJSON(report);
  assert.deepEqual(JSON.parse(JSON.stringify(report)), report);
}
function close(actual, expected) {
  if (typeof expected === 'number') assert.ok(Math.abs(actual - expected) <= 1e-12, `${actual} equals ${expected} within tolerance`);
  else if (expected && typeof expected === 'object') {
    for (const key of Object.keys(expected)) close(actual[key], expected[key]);
  } else assert.equal(actual, expected);
}
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx301-wave-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}

test('NX301 existing CLI rejects zero coordination links with an explicit no-corridor diagnostic', t => {
  const out = path.join(temp(t), 'wave.json');
  const result = cli('empty', ['--out', out]);
  assert.notEqual(result.status, 0, 'empty corridor evidence must fail, rather than pass with null summaries');
  unavailable(result.report, /no (?:real )?coordination links|no.corridor/i);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')), result.report);
});

test('NX301 existing CLI retains a nonempty positive fixture and output file', t => {
  const out = path.join(temp(t), 'wave.json');
  const result = cli('valid', ['--out', out]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.links.length, 2);
  close(result.report, originalReport(syntheticGraph()));
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')), result.report);
});

test('NX301 existing CLI rejects zero eligible green samples in a requested legacy baseline', t => {
  const dir = temp(t), out = path.join(dir, 'wave.json');
  const result = cli('valid', ['--baseline-root', dir, '--out', out], {NX301_WAVE_BASELINE: 'zero-green'});
  assert.notEqual(result.status, 0, 'zero-green baseline evidence must fail instead of silently serializing NaN');
  unavailable(result.report, /link.*baselineForward.*zero eligible green samples/i);
  assert.match(result.report.reasons.join('\n'), /baselineBackward.*zero eligible green samples/i);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')), result.report);
});

test('NX301 importing the module does no world, baseline or filesystem work', t => {
  const dir = temp(t), out = path.join(dir, 'must-not-exist.json');
  const source = `
    import assert from 'node:assert/strict';
    process.argv.push('--baseline-root', ${JSON.stringify(dir)}, '--out', ${JSON.stringify(out)});
    const mod = await import(${JSON.stringify(tool.href)});
    assert.equal(typeof mod.computeTrafficWaveReport, 'function');
    assert.equal(typeof mod.main, 'function');
    console.log('NX301_IMPORT_SAFE');
  `;
  const result = child(['--input-type=module', '--eval', source], 'valid', {NX301_WAVE_IMPORT_ONLY: '1'});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'NX301_IMPORT_SAFE\n');
  assert.equal(fs.existsSync(out), false);
});

test('NX301 valid no-baseline and baseline reports match every original field within 1e-12', async t => {
  const reportFor = await compute();
  for (const withBaseline of [false, true]) await t.test(withBaseline ? 'baseline' : 'no baseline', () => {
    const graph = syntheticGraph(), before = structuredClone(graph), calls = [], oldCalls = [];
    const recording = list => ({signalPhase(signal, time) {
      list.push([signal.jx, signal.jz, signal.phase, time]);
      return legacySignalPhase(signal, time);
    }});
    const legacy = withBaseline ? recording(calls) : null;
    const expected = originalReport(graph, withBaseline ? recording(oldCalls) : null);
    const actual = reportFor(graph, {legacy});
    assert.equal(actual.valid, true);
    assert.equal(actual.passed, true);
    assert.deepEqual(actual.reasons, []);
    assert.equal(actual.speed, 8);
    close(actual, expected);
    assert.deepEqual(calls, oldCalls, 'baseline sample times, direction mapping and speed are unchanged');
    assert.deepEqual(graph, before, 'audit leaves the signal plans read-only');
    finiteJSON(actual);
  });
});

test('NX301 baseline CLI preserves valid means, minima, improvement and argv flags', t => {
  const dir = temp(t), out = path.join(dir, 'wave.json');
  const result = cli('valid', ['--baseline-root', dir, '--out', out]);
  assert.equal(result.status, 0, result.stderr);
  close(result.report, originalReport(syntheticGraph(), {signalPhase: legacySignalPhase}));
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')), result.report);
});

test('NX301 pure computation refuses empty and uncoordinated signal sets', async () => {
  const reportFor = await compute();
  for (const graph of [[], syntheticGraph('empty'), [{x: 0, z: 0, signal: false}]]) {
    unavailable(reportFor(graph), /no (?:real )?coordination links|no.corridor/i);
  }
});

test('NX301 parent lookup rejects orphan, duplicate and self-referencing coordinates', async t => {
  const reportFor = await compute();
  for (const [name, edit, reason] of [
    ['orphan', graph => { graph[1].plan.coordination.x = 17; }, /missing parent/i],
    ['duplicate', graph => graph.push(structuredClone(graph[0])), /ambiguous parent|parent.*(?:unique|matches)/i],
    ['self reference', graph => { graph[1].plan.coordination.x = 240; }, /self|distinct/i],
  ]) await t.test(name, () => {
    const graph = syntheticGraph(); edit(graph);
    const report = reportFor(graph);
    unavailable(report, reason);
    assert.match(report.reasons.join('\n'), /link.*240,0/i, 'diagnostic identifies the affected link');
  });
});

test('NX301 distances must be finite positive numbers', async t => {
  const reportFor = await compute();
  for (const distance of [0, -1, NaN, Infinity, -Infinity, undefined, '240']) await t.test(String(distance), () => {
    const graph = syntheticGraph(); graph[1].plan.coordination.distance = distance;
    unavailable(reportFor(graph), /link.*distance.*finite.*positive/i);
  });
});

test('NX301 referenced parent and child phases must exist and have usable timing', async t => {
  const reportFor = await compute();
  for (const [name, edit] of [
    ['parent phase absent', graph => { graph[0].plan.phases = []; }],
    ['child phase absent', graph => { graph[1].plan.phases = []; }],
    ['parent plan absent', graph => { delete graph[0].plan; }],
    ['parent index absent', graph => { delete graph[1].plan.coordination.parentPhase; }],
    ['child index invalid', graph => { graph[1].plan.coordination.phase = -1; }],
    ['fractional index', graph => { graph[1].plan.coordination.phase = .5; }],
    ['nonfinite timing', graph => { graph[0].plan.phases[0].g0 = NaN; }],
    ['zero green duration', graph => { graph[0].plan.phases[0].g = 0; }],
    ['nonfinite cycle', graph => { graph[0].plan.C = Infinity; }],
    ['nonfinite offset', graph => { graph[0].plan.off = NaN; }],
  ]) await t.test(name, () => {
    const graph = syntheticGraph(); edit(graph);
    unavailable(reportFor(graph), /link.*(?:parent|child).*(?:phase|timing|cycle|offset)/i);
  });
});

test('NX301 corridor probabilities must be finite numbers in [0,1] in each direction', async t => {
  const reportFor = await compute();
  for (const direction of ['forward', 'backward']) for (const value of [NaN, Infinity, -Infinity, -.01, 1.01, undefined, null, '0.5']) {
    await t.test(direction + ' ' + String(value), () => {
      let call = 0;
      const report = reportFor(syntheticGraph(), {corridorPass: () => {
        const target = direction === 'forward' ? 0 : 1;
        return call++ === target ? value : .5;
      }});
      unavailable(report, new RegExp('link.*' + direction + '.*(?:probability|corridorPass).*finite', 'i'));
    });
  }
});

test('NX301 failed probability measurements and missing baseline direction arms are explicit', async () => {
  const reportFor = await compute();
  unavailable(reportFor(syntheticGraph(), {corridorPass: () => { throw new Error('synthetic measurement failure'); }}), /forward.*synthetic measurement failure/i);
  const graph = syntheticGraph(); graph[0].plan.phases[0].arms = [];
  unavailable(reportFor(graph, {legacy: {signalPhase: legacySignalPhase}}), /baselineForward.*(?:arm|direction)/i);
});

test('NX301 a single zero-green baseline direction invalidates the whole report', async () => {
  const reportFor = await compute();
  for (const jx of [0, 240]) {
    const legacy = {signalPhase(signal, t) { return signal.jx === jx ? {vehicle: 0} : legacySignalPhase(signal, t); }};
    unavailable(reportFor(syntheticGraph().slice(0, 2), {legacy}), new RegExp('baseline' + (jx === 0 ? 'Forward' : 'Backward') + '.*zero eligible green samples', 'i'));
  }
});

test('NX301 quality gates retain inclusive .25 direction and .15 requested improvement floors', async () => {
  const reportFor = await compute(), graph = syntheticGraph();
  assert.equal(reportFor(graph, {corridorPass: () => .25}).passed, true);
  const low = reportFor(graph, {corridorPass: () => .25 - 1e-6});
  assert.equal(low.valid, true, 'measurable low quality is distinct from unavailable evidence');
  assert.equal(low.passed, false);
  const legacy = {signalPhase: legacySignalPhase};
  const baselineMean = originalReport(graph, legacy).baselineMean;
  assert.equal(reportFor(graph, {legacy, corridorPass: () => baselineMean + .15}).passed, true);
  assert.equal(reportFor(graph, {legacy, corridorPass: () => baselineMean + .15 - 1e-6}).passed, false);
  const below = cli('below-floor');
  assert.equal(below.status, 1, below.stderr);
  assert.equal(below.report.valid, true);
  assert.equal(below.report.passed, false);
});

test('NX301 malformed CLI options still produce a failing JSON diagnostic', t => {
  for (const flag of ['--baseline-root', '--out']) {
    const result = cli('valid', [flag]);
    assert.equal(result.status, 1, result.stderr);
    unavailable(result.report, new RegExp(flag));
  }
  const result = cli('valid', ['--out', path.join(temp(t), 'absent', 'wave.json')]);
  assert.equal(result.status, 1, result.stderr);
  unavailable(result.report, /out|write|ENOENT/i);
});
