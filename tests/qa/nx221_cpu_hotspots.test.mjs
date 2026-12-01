import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HOTSPOT_SCHEMA, selfTimes, repoLocation, stableHotspots, PATH_GROUPS, metricDelta, runSpread } from '../../tools/qa/mac/cpu_hotspots.mjs';

const moduleUrl = new URL('../../tools/qa/mac/cpu_hotspots.mjs', import.meta.url);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);
function fixture(f1, f2, f3) {
  const names = ['(idle)', 'f1', 'f2', 'f3', '(program)', '(garbage collector)', 'rest', 'f1'];
  const ms = [25, f1 / 2, f2, f3, 1, 0.5, 100 - f1 - f2 - f3 - 1.5, f1 / 2];
  return {
    nodes: names.map((functionName, i) => ({ id: i + 1, callFrame: {
      functionName, url: functionName.startsWith('(') ? '' : 'http://127.0.0.1:1234/js/world.js?v=1',
      lineNumber: functionName === 'f1' ? 41 : i, columnNumber: functionName === 'f1' ? 2 : 0,
    } })),
    samples: names.map((_, i) => i + 1), timeDeltas: ms.map(n => n * 1000),
    startTime: 0, endTime: 125000,
  };
}
const profiles = [fixture(30, 3, 2.5), fixture(28, 1.5, 2.2), fixture(31, 4, 2.1)];

test('NX221 schema and every tool Provides declaration are present', () => {
  assert.equal(HOTSPOT_SCHEMA, 'cpu-hotspots/1');
  const source = fs.readFileSync(moduleUrl, 'utf8');
  for (const pattern of [
    /export const HOTSPOT_SCHEMA\s*=\s*['"]cpu-hotspots\/1['"]/, /export function selfTimes\b/,
    /export function repoLocation\b/, /export function stableHotspots\b/,
  ]) assert.match(source, pattern);
});

test('NX221 self time uses timeDeltas, merges function keys and excludes only idle', () => {
  const result = selfTimes(profiles[0]);
  close(result.totalMs, 100);
  close(result.idleMs, 25);
  const f1 = result.functions['http://127.0.0.1:1234/js/world.js?v=1:41:2:f1'];
  assert.equal(f1.name, 'f1');
  close(f1.selfMs, 30);
  close(f1.share, 0.30);
  assert.equal(Object.values(result.functions).some(r => r.name === '(idle)'), false);
  close(Object.values(result.functions).find(r => r.name === '(program)').selfMs, 1);
  close(Object.values(result.functions).find(r => r.name === '(garbage collector)').selfMs, 0.5);
  close(Object.values(result.functions).reduce((n, r) => n + r.share, 0), 1);
});

test('NX221 stable hotspots require the threshold in EVERY run and report exact spread/CV', () => {
  const rows = stableHotspots(profiles);
  assert.equal(rows.some(r => r.name === 'f2'), false);
  const f1 = rows.find(r => r.name === 'f1'), f3 = rows.find(r => r.name === 'f3');
  assert.ok(f1 && f3);
  assert.deepEqual(f1.shares, [0.30, 0.28, 0.31]);
  assert.deepEqual(f3.shares, [0.025, 0.022, 0.021]);
  close(f1.minShare, 0.28); close(f1.medianShare, 0.30); close(f1.maxShare, 0.31);
  close(f3.minShare, 0.021); close(f3.medianShare, 0.022); close(f3.maxShare, 0.025);
  close(f1.selfMsMedian, 30); close(f3.selfMsMedian, 2.2);
  const mean = (0.30 + 0.28 + 0.31) / 3;
  close(f1.cv, Math.sqrt([0.30, 0.28, 0.31].reduce((n, v) => n + (v - mean) ** 2, 0) / 3) / mean);
  const mean3 = (0.025 + 0.022 + 0.021) / 3;
  close(f3.cv, Math.sqrt([0.025, 0.022, 0.021].reduce((n, v) => n + (v - mean3) ** 2, 0) / 3) / mean3);
  assert.equal(f1.location, 'js/world.js:42');
  assert.deepEqual(rows, stableHotspots(profiles.map(selfTimes)));
  assert.ok(rows.every((r, i) => !i || rows[i - 1].medianShare >= r.medianShare));
  assert.equal(stableHotspots(profiles, { minShare: 0.03 }).some(r => r.name === 'f3'), false);
  assert.deepEqual(stableHotspots([]), []);
  assert.deepEqual(stableHotspots([profiles[0], { nodes: [], samples: [], timeDeltas: [] }]), []);
});

test('NX221 repo locations strip local origin/query and reject outside paths', () => {
  assert.equal(repoLocation('http://127.0.0.1:1234/js/world.js?v=1', 41), 'js/world.js:42');
  assert.equal(repoLocation('http://localhost:4321/lib/three.module.js#x', 0), 'lib/three.module.js:1');
  assert.equal(repoLocation('http://127.0.0.1:1234/index.html?qa=1', 7), 'index.html:8');
  assert.equal(repoLocation('sw.js?v=1', 0), 'sw.js:1');
  for (const value of ['https://example.invalid/js/world.js', 'node:internal/vm', '',
    'file:///tmp/outside.js', 'http://127.0.0.1:1234/private.js', '../js/world.js',
    'http://127.0.0.1:1234/js/%2e%2e/private.js']) assert.equal(repoLocation(value, 0), null);
  assert.equal(repoLocation('js/world.js', -1), null);
});

test('NX221 malformed sampling data cannot silently become hotspot evidence', () => {
  assert.throws(() => selfTimes({ ...profiles[0], timeDeltas: [] }), /sample|delta/i);
  assert.throws(() => selfTimes({ ...profiles[0], samples: [999], timeDeltas: [200] }), /node/i);
  assert.throws(() => selfTimes({ ...profiles[0], timeDeltas: [-1, ...profiles[0].timeDeltas.slice(1)] }), /delta/i);
});

test('NX221 out-of-order native timestamps preserve every sample and total time', () => {
  const profile = { nodes: ['a', 'b', 'c', 'd'].map((functionName, i) => ({ id: i + 1,
    callFrame: { functionName, url: '', lineNumber: -1, columnNumber: -1 } })),
    samples: [1, 2, 3, 4], timeDeltas: [1000, 1000, -500, 1500] };
  const original = structuredClone(profile), result = selfTimes(profile);
  close(result.totalMs, 3);
  assert.deepEqual(Object.values(result.functions).map(row => [row.name, row.selfMs]), [['a', 1], ['c', 0.5], ['b', 0.5], ['d', 1]]);
  assert.deepEqual(result.normalization, { reordered: true, negativeDeltas: 1, negativeDeltaUs: 500 });
  assert.deepEqual(profile, original);
  assert.throws(() => selfTimes({ ...profile, timeDeltas: [1000, 1000, -500, -1000] }), /delta/i);
});

test('NX221 importing the tool does no server/browser/lock/process/timer work', () => {
  const script = `
    import fs from 'node:fs'; import net from 'node:net'; import http from 'node:http';
    import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module';
    const fail = () => { throw Error('Import side effect'); };
    for (const k of ['writeFileSync','appendFileSync','mkdirSync','rmSync','renameSync','createWriteStream']) fs[k] = fail;
    for (const k of ['writeFile','appendFile','mkdir','rm','rename']) fs.promises[k] = fail;
    const open = fs.openSync;
    fs.openSync = (name, flags, ...args) => { if (flags !== 'r' && flags !== 0) fail(); return open(name, flags, ...args); };
    for (const k of ['spawn','spawnSync','exec','execSync','fork']) cp[k] = fail;
    net.Server.prototype.listen = fail; net.Socket.prototype.connect = fail; http.createServer = fail;
    globalThis.setTimeout = fail; globalThis.setInterval = fail; syncBuiltinESMExports();
    await import(${JSON.stringify(moduleUrl.href)}); process.stdout.write('IMPORT_INERT');
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', timeout: 15000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'IMPORT_INERT');
});

test('NX221 spread and delta keep run variation, noise and missing measurements explicit', () => {
  assert.deepEqual(runSpread([3, 1, 2]), { median: 2, min: 1, max: 3, runs: [3, 1, 2], measuredRuns: 3 });
  const noise = metricDelta([10, 12, 11], [10.5, 12.5, 11.5]);
  close(noise.delta, 0.5); assert.equal(noise.verdict, 'within noise');
  assert.deepEqual(noise.paired.runs, [0.5, 0.5, 0.5]);
  assert.deepEqual(noise.envelope, { min: -1.5, max: 2.5 });
  const changed = metricDelta([10, 12, 11], [5, 6, 7]);
  close(changed.delta, -5); assert.equal(changed.verdict, 'outside observed spread');
  assert.equal(metricDelta([null, null, null], [null, null, null]).verdict, 'UNMEASURED');
  assert.deepEqual(PATH_GROUPS.map(r => r.group).sort(), ['kits', 'street', 'veg', 'landmarks',
    'traffic_npc_actors', 'water_sky_hlod_cityx', 'post_ui', 'three/render', 'other'].sort());
});

test('NX221 help documents the native wrapper deadline without a GPU lease', () => {
  const result = spawnSync(process.execPath, [fileURLToPath(moduleUrl), '--help'], {
    encoding: 'utf8', timeout: 15000, env: { ...process.env, HPW_MAC_GPU_LEASE: '' },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /gpulock\.mjs run --timeout-sec 5400/);
  assert.match(result.stdout, /--out DIR.*--runs 3.*--seconds 8/);
});

test('NX221 committed measurement Provides schema and complete DEFAULT Metal matrix', () => {
  const source = fs.readFileSync(new URL('../../docs/gfx/cpu_hotspots_mac.json', import.meta.url), 'utf8');
  assert.match(source, /"schema"\s*:\s*"cpu-hotspots\/1"/);
  const result = JSON.parse(source);
  assert.equal(result.schema, HOTSPOT_SCHEMA);
  assert.equal(result.states.DEFAULT.status, 'MEASURED');
  for (const state of Object.values(result.states).filter(s => s.status === 'MEASURED')) {
    assert.equal(state.poses.length, 6);
    assert.equal(state.boots.length, 3);
    for (const pose of state.poses) {
      assert.equal(pose.runs.length, 3);
      assert.ok(Array.isArray(pose.hotspots));
      for (const hotspot of pose.hotspots) {
        assert.equal(hotspot.shares.length, 3);
        assert.ok(hotspot.shares.every(share => share >= 0.02));
        close(hotspot.medianShare, [...hotspot.shares].sort((a, b) => a - b)[1]);
      }
      for (const run of pose.runs) {
        assert.equal(run.throttleRate, 4);
        assert.equal(run.restoredThrottleRate, 1);
        assert.equal(run.samplingIntervalUs, 200);
        assert.equal(run.tier, 1);
        assert.match(run.renderer, /Apple|Metal/i);
        assert.doesNotMatch(run.renderer, /SwiftShader|D3D11/i);
        assert.ok(run.metrics.cpuFrameMs.median > 0);
        assert.ok(run.settle.elapsedMs >= 3000 && run.settle.frames > 1 && run.settle.foreground);
        assert.ok(run.profileDurationMs >= 8000);
        assert.ok(Object.keys(run.subsystems).length > 0);
        close(Object.values(run.cpuShares).reduce((a, b) => a + b, 0), 1);
      }
    }
  }
  assert.equal(result.pageErrors.length, 0);
  assert.ok(['MEASURED', 'UNMEASURED'].includes(result.states.DIETS_ON.status));
  if (result.states.DIETS_ON.status === 'UNMEASURED') {
    assert.ok(result.states.DIETS_ON.reason);
    assert.ok(result.states.DIETS_ON.boots.length);
  } else for (const boot of result.states.DIETS_ON.boots) {
    assert.ok(boot.dietQA && boot.diet.on && boot.diet.classes.A);
    assert.equal(boot.diet.pending, false);
    assert.ok(!boot.diet.error);
    assert.ok(boot.horizonJobs.some(job => JSON.stringify(job.simplify.rings) === '[1,2]'));
  }
});
