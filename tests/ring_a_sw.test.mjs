await import('./net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);
const fixture = JSON.parse(fs.readFileSync(new URL('fixtures/ring_a_sw/sector_input.json', import.meta.url)));
const indexURL = new URL('content/cityx/ring_a/sw/sector.json', root);
const driverURL = new URL('tools/data/ring_a_sw.mjs', root);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sorted = values => [...values].sort();
const read = file => JSON.parse(fs.readFileSync(new URL(file, root)));
function readIndex() {
  try { return JSON.parse(fs.readFileSync(indexURL)); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
async function driver() {
  try { return await import(driverURL.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === driverURL.href) return {};
    throw error;
  }
}
const inputs = () => ({
  sector: structuredClone(fixture), sectors: read('tools/data/ring/sectors.json'),
  sectorsSha256: sha(fs.readFileSync(new URL('tools/data/ring/sectors.json', root))),
  csvSha256: '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11',
  sourceCsvSha256: '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11',
  ringCsvSha256: read('tools/data/ring/MANIFEST.json').runs.R0b.csvSha,
});

test('R1c covers all owned keys', () => {
  const s = readIndex() ?? {ownedKeys:[]};
  const missing = fixture.ownedKeys.filter(k => !s.ownedKeys.includes(k));
  assert.equal(missing.length, 0, 'R1c missing ' + missing.length + ' owned keys');
});

test('R1c quadrant rule retains all A and B-border fixture keys', async () => {
  const {quadrantKeys} = await driver();
  assert.equal(typeof quadrantKeys, 'function', 'R1c quadrantKeys export');
  assert.deepEqual(quadrantKeys(inputs().sectors), sorted(fixture.ownedKeys));
  assert.equal(new Set(fixture.ownedKeys).size, 146);
  assert.equal(Object.values(fixture.sourceRingByKey).filter(r => r === 'B').length, 13);
});

test('R1c committed index and inventory hashes agree', () => {
  const s = readIndex();
  assert.ok(s, 'R1c sector index exists');
  assert.equal(s.schema, 'hp.ring-a.sector/1');
  assert.equal(s.quadrant, 'sw');
  assert.equal(s.tile, 450);
  assert.equal(s.playableRadius, 6000);
  assert.equal(s.status, 'complete');
  assert.equal(s.determinism.runs, 2);
  assert.equal(s.determinism.verified, true);
  assert.deepEqual(s.ownedKeys, sorted(fixture.ownedKeys));
  assert.deepEqual(s.sourceRingByKey, fixture.sourceRingByKey);
  assert.deepEqual(sorted(Object.keys(s.cells)), s.ownedKeys);
  assert.equal(s.sources.inputSectorSha256, sha(fs.readFileSync(new URL('fixtures/ring_a_sw/sector_input.json', import.meta.url))));
  assert.equal(s.sources.sectorsSha256, inputs().sectorsSha256);
  assert.equal(s.sources.csvSha256, inputs().csvSha256);
  let committedBytes = fs.statSync(indexURL).size;
  for (const [file, hash] of Object.entries(s.inventories)) {
    assert.match(file, /^(seams\.json|graph\.json\.gz|water\.json\.gz|rows\.proposed\.json)$/);
    const meta = s.inventoryFiles[file];
    assert.equal(hash, meta.sha256Raw);
    if (!meta.committed) { assert.ok(meta.bytes > 1.5 * 1024 ** 2); continue; }
    const bytes = fs.readFileSync(new URL(file, indexURL));
    committedBytes += bytes.length;
    assert.equal(bytes.length, meta.bytes, file);
    assert.equal(sha(bytes), hash, file);
    const semantic = (file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8').replaceAll('\r\n', '\n');
    assert.equal(sha(semantic), meta.sha256Semantic, file);
  }
  assert.equal(Object.keys(s.inventories).length, 4);
  assert.ok(committedBytes <= 4 * 1024 ** 2, 'committed sector <= 4 MiB');
  for (const [file, hash] of Object.entries(s.sources.toolShas)) {
    assert.equal(sha(fs.readFileSync(new URL(file, root))), hash, file);
  }
  for (const [key, cell] of Object.entries(s.cells)) {
    assert.ok(Number.isInteger(cell.records) && cell.records >= 0, key);
    assert.ok(Number.isInteger(cell.sourceRecords) && cell.sourceRecords >= cell.records, key);
    assert.ok(Array.isArray(cell.mix), key);
    assert.ok(cell.files.some(f => f.path === 'ring-cell.json.gz'), key);
    assert.ok(cell.files.some(f => f.path === 'manifest.json'), key);
    assert.equal(new Set(cell.files.map(f => f.path)).size, cell.files.length, key);
    for (const f of cell.files) {
      assert.ok(!f.path.startsWith('/') && !f.path.split('/').includes('..'), f.path);
      assert.ok(f.bytes > 0, key + '/' + f.path);
      assert.match(f.sha256Raw, /^[a-f0-9]{64}$/);
      assert.match(f.sha256Semantic, /^[a-f0-9]{64}$/);
    }
  }
});

test('R1c seams retain both sides and stable ownership; bridges stay unrendered', () => {
  const s = readIndex(); assert.ok(s, 'R1c sector index exists');
  const seams = read('content/cityx/ring_a/sw/seams.json');
  assert.ok(seams.crossings.length > 0);
  assert.equal(new Set(seams.crossings.map(p => p.id)).size, seams.crossings.length);
  for (const p of seams.crossings) {
    assert.equal(typeof p.fromKey, 'string'); assert.equal(typeof p.toKey, 'string');
    assert.equal(typeof p.ownerKey, 'string'); assert.equal(typeof p.toQuadrant, 'string');
    assert.ok(p.point.length === 2 && p.point.every(Number.isFinite));
    assert.ok(Number.isFinite(p.layer)); assert.ok(Number.isInteger(p.oneway));
    assert.equal(typeof p.bridge, 'boolean');
    assert.ok(p.edgeId !== undefined || p.roadId !== undefined);
    if (p.kind === 'cell') {
      assert.notEqual(p.fromKey, p.toKey);
      assert.notEqual(s.ownedKeys.includes(p.fromKey), s.ownedKeys.includes(p.toKey));
    } else assert.ok([1600, 1750, 1850, 6000].includes(p.radius));
  }
  assert.ok(seams.bridges.length > 0);
  for (const bridge of seams.bridges) { assert.equal(bridge.rendered, false); assert.ok(Number.isFinite(bridge.layer)); }
  const rows = read('content/cityx/ring_a/sw/rows.proposed.json');
  assert.equal(rows.candidatesOnly, true);
  for (const row of rows.candidates) {
    assert.ok(s.ownedKeys.includes(row.key)); assert.equal(row.sourceRing, s.sourceRingByKey[row.key]);
    assert.equal(typeof row.eligible, 'boolean'); assert.equal(typeof row.reason, 'string');
    assert.equal(row.name, undefined); assert.equal(row.tags, undefined);
  }
});

test('R1c budget records all tiers without a fit claim', async () => {
  const s = readIndex(); assert.ok(s, 'R1c sector index exists');
  assert.equal(s.budget.basis, 'hp.gfx.ring-options/1');
  assert.equal(s.budget.claim, 'none'); assert.equal(s.budget.fits, null);
  const options = read('docs/gfx/ring_options.json');
  const {RING_BUDGET} = await import(new URL('js/gfx/budget.js', root));
  for (const p of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
    const b = s.budget.profiles[p];
    assert.deepEqual(b.limits.options, options.profiles[p].perCell);
    assert.deepEqual(b.limits.ringBudget, RING_BUDGET[p].source.perCell);
    for (const m of ['calls', 'tris', 'geometryBytes']) {
      const values = s.ownedKeys.map(k => s.cells[k].profiles[p][m]).sort((a, b) => a - b);
      assert.equal(b.p95[m], values[Math.ceil(.95 * values.length) - 1]);
      assert.equal(b.max[m], values.at(-1));
      assert.equal(b.sum[m], values.reduce((a, v) => a + v, 0));
      assert.equal(b.ratios.options[m], b.p95[m] / b.limits.options[m]);
      assert.equal(b.ratios.ringBudget[m], b.p95[m] / b.limits.ringBudget[m]);
    }
    const expected = s.ownedKeys.filter(k => ['calls', 'tris', 'geometryBytes'].some(m => s.cells[k].profiles[p][m] > b.limits.options[m] || s.cells[k].profiles[p][m] > b.limits.ringBudget[m]));
    assert.deepEqual(b.overCapKeys, expected);
  }
  assert.deepEqual(s.hostItems, s.ownedKeys.filter(key => s.cells[key].mix.some(m => m.overCap && !m.waived))
    .map(key => ({kind: 'mix-over-cap', key, waived: false})));
});

test('R1c verifyInputs accepts pins and rejects key drift without partitioning', async () => {
  const {verifyInputs} = await driver(); assert.equal(typeof verifyInputs, 'function', 'R1c verifyInputs export');
  assert.deepEqual(verifyInputs(inputs()).ownedKeys, sorted(fixture.ownedKeys));
  const drift = inputs(); drift.sector.ownedKeys.pop();
  assert.throws(() => verifyInputs(drift), /key drift/i);
  const duplicate = inputs(); duplicate.sector.ownedKeys.push(duplicate.sector.ownedKeys[0]);
  assert.throws(() => verifyInputs(duplicate), /key drift/i);
  const ringDrift = inputs(); ringDrift.sector.sourceRingByKey[fixture.ownedKeys[0]] = 'A';
  assert.throws(() => verifyInputs(ringDrift), /sourceRing drift/i);
});

test('R1c verifyInputs rejects CSV and sectors pin drift without partitioning', async () => {
  const {verifyInputs} = await driver(); assert.equal(typeof verifyInputs, 'function', 'R1c verifyInputs export');
  for (const field of ['csvSha256', 'sourceCsvSha256', 'ringCsvSha256']) {
    const bad = inputs(); bad[field] = '0'.repeat(64);
    assert.throws(() => verifyInputs(bad), /csv.*sha/i, field);
  }
  const bad = inputs(); bad.sectorsSha256 = '0'.repeat(64);
  assert.throws(() => verifyInputs(bad), /sectors.*sha/i);
});

test('R1c three workers enforce their heap under a 2048 MiB parent', () => {
  const result = spawnSync(process.execPath, ['--max-old-space-size=2048', fileURLToPath(driverURL), '--heap-check'],
    {cwd: fileURLToPath(root), encoding: 'utf8', timeout: 30000});
  assert.equal(result.status, 0, result.stderr);
  const evidence = JSON.parse(result.stdout.trim().split('\n').at(-1));
  assert.equal(evidence.stage, 'heap-check');
  assert.equal(evidence.workers.length, 3);
  assert.equal(evidence.mainHeapLimitBytesBefore, evidence.mainHeapLimitBytesAfter);
  assert.ok(evidence.mainHeapLimitBytesBefore > 2048 * 1024 ** 2);
  for (const worker of evidence.workers) {
    assert.equal(worker.maxOldGenerationSizeMb, 768);
    assert.ok(worker.heapLimitBytes > 0 && worker.heapLimitBytes <= 1024 * 1024 ** 2);
  }
});

test('R1c determinism check requires two independent output directories', () => {
  const dir = fileURLToPath(new URL('.', driverURL));
  const result = spawnSync(process.execPath, [fileURLToPath(driverURL), '--check', dir, dir],
    {cwd: fileURLToPath(root), encoding: 'utf8', timeout: 30000});
  assert.equal(result.status, 1);
  assert.match(result.stderr, /independent output directories required/);
});
