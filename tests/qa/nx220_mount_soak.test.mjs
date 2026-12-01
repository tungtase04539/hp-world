import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {SOAK_SCHEMA, METRICS, madBand, slopePerCycle, analyzeMountSoak} from '../../tools/qa/mac/mount_soak.mjs';

const series = (change = () => ({}), length = 20) => Array.from({length}, (_, i) => ({
  cycle: i + 1, valid: true, mounted: true, geometries: 100, textures: 20, programs: 5,
  heapBytes: 1000000, sceneNodes: 500, windowListeners: 12, documentListeners: 8, ...change(i),
}));
const result = (rows, control = series(), warmup = 3) => analyzeMountSoak({control, activities: [{id: 'chess', series: rows}], warmup});
const metric = (rows, key, control) => result(rows, control).activities[0].metrics[key];

test('NX220 schema, metric order, and every exported source contract', () => {
  assert.equal(SOAK_SCHEMA, 'mount-soak/1');
  assert.deepEqual(METRICS, ['geometries', 'textures', 'programs', 'heapBytes', 'sceneNodes', 'windowListeners', 'documentListeners']);
  const source = fs.readFileSync(new URL('../../tools/qa/mac/mount_soak.mjs', import.meta.url), 'utf8');
  assert.match(source, /export const SOAK_SCHEMA\s*=\s*['"]mount-soak\/1['"]/);
  for (const name of ['analyzeMountSoak', 'madBand', 'slopePerCycle'])
    assert.match(source, new RegExp(`export function ${name}\\b`));
  assert.equal(result(series()).schema, SOAK_SCHEMA);
});

test('NX220 control differences have hand-computed median 2.5, MAD 1, band 3', () => {
  // After three warm-up rows: differences 1,2,3,4,1,2,3,4.
  // Median=2.5, absolute deviations=1.5,.5,.5,1.5 repeated; MAD=1.
  const values = [900, 2, 700, 100, 101, 103, 106, 110, 111, 113, 116, 120];
  const control = series(i => ({geometries: values[i]}), values.length);
  assert.equal(madBand(control, 'geometries', {warmup: 3}), 3);
  const m = metric(series(i => ({geometries: 100 + 2 * i})), 'geometries', control);
  assert.equal(m.band, 3);
  assert.equal(m.slope, 2);
  assert.equal(m.floor, 1);
  assert.equal(m.verdict, 'NO_LEAK');
  assert.equal(metric(series(i => ({geometries: 100 + 3 * i})), 'geometries', control).verdict, 'NO_LEAK');
});

test('NX220 +2 geometries per cycle is LEAK and retains raw metric series', () => {
  const rows = series(i => ({geometries: 100 + 2 * i}));
  const r = result(rows), m = r.activities[0].metrics.geometries;
  assert.equal(r.activities[0].verdict, 'LEAK');
  assert.equal(m.verdict, 'LEAK');
  assert.equal(m.slope, 2);
  assert.equal(m.band, 0);
  assert.equal(m.floor, 1);
  assert.deepEqual(m.series, rows.map(r => ({cycle: r.cycle, value: r.geometries, valid: true})));
  assert.deepEqual(r.activities[0].series, rows);
});

test('NX220 flat plus/minus-one jitter and a first-cycle +5 plateau are NO_LEAK', () => {
  assert.equal(result(series(i => ({geometries: 100 + (i % 2 ? 1 : -1)}))).activities[0].verdict, 'NO_LEAK');
  const warm = series(i => ({geometries: i === 0 ? 100 : 105}));
  assert.equal(slopePerCycle(warm, 'geometries', {warmup: 3}), 0);
  assert.equal(result(warm).activities[0].verdict, 'NO_LEAK');
});

test('NX220 heap +300 KiB/cycle leaks, +100 KiB/cycle stays below the floor', () => {
  for (const [kib, verdict] of [[300, 'LEAK'], [100, 'NO_LEAK']]) {
    const m = metric(series(i => ({heapBytes: 1000000 + i * kib * 1024})), 'heapBytes');
    assert.equal(m.slope, kib * 1024);
    assert.equal(m.floor, 262144);
    assert.equal(m.verdict, verdict);
  }
});

test('NX220 all seven floors and strict greater-than boundaries apply', () => {
  for (const key of METRICS) {
    const floor = key === 'heapBytes' ? 262144 : ['geometries', 'textures', 'programs'].includes(key) ? 1 : .25;
    assert.equal(metric(series(i => ({[key]: 1000000 + i * floor})), key).verdict, 'NO_LEAK', key);
    assert.equal(metric(series(i => ({[key]: 1000000 + i * (floor + 1)})), key).verdict, 'LEAK', key);
  }
});

test('NX220 fewer than warmup+8 valid cycles is UNMEASURED with a reason', () => {
  for (const rows of [series(() => ({}), 10), series(i => ({valid: i < 10})), series(i => ({mounted: i < 10}))]) {
    const r = result(rows).activities[0];
    assert.equal(r.verdict, 'UNMEASURED');
    assert.match(r.reason, /11 valid cycles/);
    for (const key of METRICS) assert.equal(r.metrics[key].verdict, 'UNMEASURED');
  }
  const incompleteControl = result(series(), series(() => ({}), 10));
  assert.equal(incompleteControl.activities[0].verdict, 'UNMEASURED');
  assert.match(incompleteControl.activities[0].reason, /control/i);
});

test('NX220 invalid samples are preserved, never converted into zero', () => {
  const rows = series(i => i >= 9 ? {textures: NaN} : {});
  const r = result(rows).activities[0];
  assert.equal(r.verdict, 'UNMEASURED');
  assert.equal(r.validCycles, 9);
  assert.equal(r.series.length, 20);
  assert.equal(madBand([], 'heapBytes', {warmup: 3}), null);
  assert.equal(slopePerCycle([], 'heapBytes', {warmup: 3}), null);
});

test('NX220 OLS uses actual cycle index across missing attempts and analyzer is pure', () => {
  const rows = series(i => ({cycle: 2 * i + 1, geometries: 100 + 4 * i}));
  assert.equal(slopePerCycle(rows, 'geometries', {warmup: 3}), 2);
  rows.forEach(Object.freeze); Object.freeze(rows);
  const before = JSON.stringify(rows);
  assert.deepEqual(result(rows), result(rows));
  assert.equal(JSON.stringify(rows), before);
});

test('NX220 import starts no server, browser, child process, writes, or environment reads', () => {
  const url = new URL('../../tools/qa/mac/mount_soak.mjs', import.meta.url).href;
  const script = `
    import assert from 'node:assert/strict';
    import http from 'node:http';
    import fs from 'node:fs';
    import cp from 'node:child_process';
    import {syncBuiltinESMExports} from 'node:module';
    const deny=()=>{throw Error('import side effect');};
    http.createServer=deny;
    http.Server.prototype.listen=deny;
    for(const k of ['spawn','spawnSync','exec','execSync','execFile','execFileSync'])cp[k]=deny;
    for(const k of ['writeFile','writeFileSync','mkdir','mkdirSync','createWriteStream'])fs[k]=deny;
    syncBuiltinESMExports();
    const env=process.env, reads=[];
    // Node's ESM loader reads its watch-mode switch while resolving imports.
    process.env=new Proxy(env,{get(target,key){if(key==='WATCH_REPORT_DEPENDENCIES')return target[key];reads.push(key);throw Error('environment read');}});
    let module;
    try {module=await import(${JSON.stringify(url)});} finally {process.env=env;}
    assert.equal(typeof module.analyzeMountSoak,'function');
    assert.deepEqual(reads,[]);
  `;
  const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], {encoding: 'utf8', timeout: 15000});
  assert.equal(stdout, '');
});

test('NX220 published evidence provides its schema and seven fully measured mount rows', () => {
  const text = fs.readFileSync(new URL('../../docs/qa/mount_soak_mac.json', import.meta.url), 'utf8');
  assert.match(text, /"schema"\s*:\s*"mount-soak\/1"/);
  const report = JSON.parse(text);
  assert.equal(report.schema, SOAK_SCHEMA);
  assert.equal(report.measured, true);
  assert.match(report.gpu, /swiftshader/i);
  assert.equal(report.tier, 1);
  assert.equal(report.host.arch, 'arm64');
  assert.equal(report.host.platform, 'darwin');
  assert.equal(typeof report.chromeVersion, 'string');
  assert.match(report.sourceSha, /^[a-f0-9]{40}$/);
  assert.equal(report.pageErrors.length, 0);
  assert.equal(report.restrictions.gpuLease, false);
  assert.equal(report.restrictions.headless, true);
  assert.equal(report.clockSeed.targetHour, 10);
  assert.equal(report.clockSeed.seededNowAtInit - report.clockSeed.nativeNowAtInit, report.clockSeed.offsetMs);
  assert.match(report.clockSeed.mode, /native elapsed time, timers and rAF/);
  assert.deepEqual(report.viewport, {width: 960, height: 540});
  assert.equal(report.rules.warmup, 3);
  assert.equal(report.rules.minimumValidCycles, 11);
  const rows = [report.control, ...report.activities];
  assert.deepEqual(rows.map(r => r.id), ['control', 'chess', 'xiangqi', 'fishing', 'kite', 'port', 'service']);
  const flights = rows.find(r => r.id === 'kite').series;
  assert.equal(flights[0].mount.method, 'game.kite.open');
  assert.equal(flights.filter(r => r.mount.method === 'game.kite.open').length, 1);
  for (const row of rows) {
    assert.equal(row.hostLabel, report.hostLabel);
    assert.ok(['LEAK', 'NO_LEAK'].includes(row.verdict), row.id);
    assert.equal(row.validCycles, 20);
    assert.equal(row.series.length, 20);
    for (const sample of row.series) {
      assert.equal(sample.valid, true);
      assert.equal(sample.mounted, true);
      assert.equal(sample.hostLabel, report.hostLabel);
      assert.equal(sample.mount.left, true);
      if (['chess', 'xiangqi'].includes(row.id)) {
        assert.equal(sample.mount.game, row.id);
        assert.ok(['playing', 'animating'].includes(sample.mount.phase));
        assert.ok(sample.mount.pieces > 0);
      }
      if (row.id === 'fishing') {
        assert.equal(sample.mount.active, true);
        assert.equal(sample.mount.castAccepted, true);
        assert.ok(sample.mount.baitRemaining < sample.mount.baitBefore);
        assert.ok(['floating', 'nibble', 'bite', 'hooked', 'reeling'].includes(sample.mount.phase));
      }
      if (row.id === 'kite') {
        assert.equal(sample.mount.active, true);
        assert.equal(sample.mount.sameProviderWorld, true);
      }
      if (['port', 'service'].includes(row.id)) {
        assert.equal(typeof sample.mount.taskId, 'string');
        assert.ok(sample.mount.uiChildren > 0);
        assert.notEqual(sample.mount.jobId, 'chup_anh');
      }
    }
    for (const key of METRICS) {
      const m = row.metrics[key];
      assert.equal(m.series.length, 20);
      assert.ok(Number.isFinite(m.slope));
      assert.ok(Number.isFinite(m.band));
      assert.ok(Number.isFinite(m.floor));
      assert.equal(m.verdict, m.slope > m.band && m.slope > m.floor ? 'LEAK' : 'NO_LEAK');
    }
    if (row.verdict === 'LEAK') {
      const diagnostic = report.diagnostics.find(d => d.id === row.id);
      assert.equal(diagnostic.cycles.length, 3);
      assert.deepEqual(diagnostic.errors, []);
      for (const cycle of diagnostic.cycles) {
        assert.ok(Array.isArray(cycle.allocations));
        assert.ok(Array.isArray(cycle.sceneObjects));
        assert.ok(Array.isArray(cycle.newListeners));
      }
    }
  }
  const replay = analyzeMountSoak({control: report.control, activities: report.activities});
  assert.deepEqual([replay.control, ...replay.activities].map(r => r.metrics), rows.map(r => r.metrics));
});
