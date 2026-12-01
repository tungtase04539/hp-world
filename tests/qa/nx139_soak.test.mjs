import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { analyzeSoak } from '../../tools/qa/mac/soak_mem.mjs';

const series = (change = () => ({})) => Array.from({ length: 61 }, (_, i) => ({
  elapsedS: i * 30, geometries: 100, textures: 20, heapBytes: 1000000, programs: 5, ...change(i),
}));

test('NX139 flat counts pass without an invented owner ceiling', () => {
  const result = analyzeSoak(series());
  assert.equal(result.ok, true);
  assert.deepEqual(result.leaks, []);
  assert.equal(result.rules.memoryCeiling, null);
  assert.equal(result.slopes.geometries, 0);
  assert.equal(result.sameAnchor.available, false);
});

test('NX139 one retained geometry each sample is rejected at two objects/min', () => {
  const result = analyzeSoak(series(i => ({ geometries: 100 + i })));
  assert.equal(result.ok, false);
  assert.deepEqual(result.leaks.map(r => r.metric), ['geometries']);
  assert.equal(result.slopes.geometries, 2);
  assert.equal(result.settledSlopes.geometries, 2);
  assert.equal(result.leaks[0].unit, 'objects/min');
});

test('NX139 first-use plateau preserves cost but passes settled detection', () => {
  const result = analyzeSoak(series(i => ({ geometries: 100 + Math.min(i, 5), heapBytes: 1000000 + Math.min(i, 5) * 1000000 })));
  assert.equal(result.ok, true);
  assert.ok(result.slopes.geometries > 0);
  assert.equal(result.settledSlopes.geometries, 0);
  assert.equal(result.details.geometries.warmupDelta, 5);
  assert.equal(analyzeSoak(series(i => ({ geometries: 100 + Math.min(i, 20) }))).ok, true);
});

test('NX139 bounded cycles of multiple periods pass despite biased OLS', () => {
  for (let period = 2; period <= 16; period++) {
    const result = analyzeSoak(series(i => ({ geometries: 100 + i % period, textures: 20 + i % period,
      heapBytes: 1000000 + (i % period) * 100000, programs: 5 + i % period })));
    assert.equal(result.ok, true, `period ${period}: ${JSON.stringify(result.leaks)}`);
  }
});

test('NX139 bounded route cycle passes and same-anchor samples remain flat', () => {
  const result = analyzeSoak(series(i => ({ geometries: 100 + i % 10, sameAnchor: i % 10 === 0, anchorId: i % 10 === 0 ? 'C1' : 'other' })));
  assert.equal(result.ok, true);
  assert.equal(result.sameAnchor.rows, 6);
  assert.equal(result.sameAnchorSlopes.geometries, 0);
});

test('NX139 retained per-loop resources are detected at settled same-anchor returns', () => {
  const result = analyzeSoak(series(i => ({ geometries: 100 + i % 10 + Math.floor(i / 10), sameAnchor: i % 10 === 0, anchorId: i % 10 === 0 ? 'C1' : 'other' })));
  assert.equal(result.ok, false);
  assert.equal(result.sameAnchorSlopes.geometries, .2);
  assert.equal(result.leaks.find(r => r.metric === 'geometries').sameAnchorConfirmed, true);
});

test('NX139 texture/program/heap growth uses objects/min and bytes/min', () => {
  const result = analyzeSoak(series(i => ({ textures: 20 + i, programs: 5 + i, heapBytes: 1000000 + i * 1024 })));
  assert.equal(result.ok, false);
  assert.deepEqual(result.leaks.map(r => r.metric), ['textures', 'heapBytes', 'programs']);
  assert.equal(result.slopes.heapBytes, 2048);
  assert.equal(result.rules.units.heapBytes, 'bytes/min');
});

test('NX139 rejects absent, incomplete, extra and sparse series', () => {
  for (const input of [undefined, null, {}, [], series().slice(0, 60), [...series(), series()[60]]])
    assert.equal(analyzeSoak(input).ok, false);
  const sparse = series(); delete sparse[5];
  assert.equal(analyzeSoak(sparse).ok, false);
});

test('NX139 rejects every missing, nonfinite, negative or fractional count', () => {
  for (const key of ['geometries', 'textures', 'heapBytes', 'programs']) {
    for (const value of [undefined, null, '100', NaN, Infinity, -Infinity, -1, .5]) {
      const rows = series(); rows[20][key] = value;
      assert.equal(analyzeSoak(rows).ok, false, `${key}=${String(value)}`);
    }
  }
});

test('NX139 rejects missing times, >2s drift, duplicate times and an early end', () => {
  for (const [index, value] of [[1, 33], [1, 27], [1, 0], [0, -1], [20, NaN], [20, Infinity], [60, 1799.999]]) {
    const rows = series(); rows[index].elapsedS = value;
    assert.equal(analyzeSoak(rows).ok, false, `${index}=${value}`);
  }
  const within = series(i => ({ elapsedS: i * 30 + (i === 0 ? 0 : 2) }));
  assert.equal(analyzeSoak(within).ok, true);
});

test('NX139 rejects slow acquisition even when the command was sent on schedule', () => {
  const valid = series(i => ({ readEndS: i * 30 + .5 }));
  assert.equal(analyzeSoak(valid).ok, true);
  for (const value of [33, NaN, 29]) {
    const rows = series(i => ({ readEndS: i * 30 + .5 })); rows[1].readEndS = value;
    assert.equal(analyzeSoak(rows).ok, false);
  }
});

test('NX139 acquisition-end timestamps must cover every row when supplied', () => {
  for (const remove of [row => { delete row.readEndS; }, row => { row.readEndS = undefined; }]) {
    const rows = series(i => ({ readEndS: i * 30 + .5 }));
    remove(rows[20]);
    const result = analyzeSoak(rows);
    assert.equal(result.ok, false, 'A partially timed series cannot certify complete acquisition');
    assert.ok(result.issues.some(issue => issue.includes('sample 20') && issue.includes('acquisition')));
  }
});

test('NX139 rejects late CDP receipts and incomplete host acquisition bounds', () => {
  const timed = () => series(i => ({ readEndS: i * 30 + .4,
    hostReadStartS: i * 30 + .01, hostCoreReadEndS: i * 30 + .2, hostReadEndS: i * 30 + .5 }));
  assert.equal(analyzeSoak(timed()).ok, true);
  for (const [key, value] of [['hostCoreReadEndS', 33], ['hostReadEndS', 33],
    ['hostReadStartS', 33], ['hostCoreReadEndS', NaN], ['hostReadEndS', undefined],
    ['hostCoreReadEndS', 29], ['hostReadEndS', 30.1]]) {
    const rows = timed(); rows[1][key] = value;
    assert.equal(analyzeSoak(rows).ok, false, `${key}=${String(value)}`);
  }
});

test('NX139 incomplete or mixed same-anchor metadata is rejected', () => {
  assert.equal(analyzeSoak(series(() => ({ sameAnchor: false }))).ok, false);
  const rows = series(i => ({ sameAnchor: i % 10 === 0, anchorId: i < 40 ? 'C1' : 'C2' }));
  assert.equal(analyzeSoak(rows).ok, false);
});

test('NX139 analyzer is pure and uses actual timestamps for slopes', () => {
  const rows = series(i => ({ geometries: 100 + i, elapsedS: i * 30 + (i % 2 ? 1 : 0) }));
  const before = JSON.stringify(rows); rows.forEach(Object.freeze); Object.freeze(rows);
  const first = analyzeSoak(rows), second = analyzeSoak(rows);
  assert.deepEqual(first, second); assert.equal(JSON.stringify(rows), before);
  assert.notEqual(first.slopes.geometries, 2);
  assert.ok(Math.abs(first.slopes.geometries - 2) < .001);
});

test('NX139 imports without Playwright, Chrome or a GPU lease', () => {
  const env = { ...process.env };
  for (const key of ['PW_PATH', 'CHROME_PATH', 'HPW_MAC_GPU_LEASE', 'HPW_MAC_LOCK_ROOT']) delete env[key];
  const moduleURL = new URL('../../tools/qa/mac/soak_mem.mjs', import.meta.url).href;
  const stdout = execFileSync(process.execPath, ['--input-type=module', '-e',
    `const m=await import(${JSON.stringify(moduleURL)}); if(typeof m.analyzeSoak!=='function') process.exitCode=1;`],
  { timeout: 10000, env, encoding: 'utf8' });
  assert.equal(stdout, '');
});
