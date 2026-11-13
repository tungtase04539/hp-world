await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/ring_a_nw/sector_input.json', import.meta.url)));
const indexDir = new URL('../content/cityx/ring_a/nw/', import.meta.url);
const driverUrl = new URL('../tools/data/ring_a_nw.mjs', import.meta.url);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sorted = keys => [...keys].sort();
const readIndex = () => fs.existsSync(new URL('sector.json', indexDir))
  ? JSON.parse(fs.readFileSync(new URL('sector.json', indexDir))) : null;
let driver;
try { driver = await import(driverUrl.href); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== driverUrl.href) throw error;
  driver = {};
}

test('R1a covers all owned keys', () => {
  const s = readIndex() ?? { ownedKeys: [] };
  const missing = fixture.ownedKeys.filter(k => !s.ownedKeys.includes(k));
  assert.equal(missing.length, 0, 'R1a missing ' + missing.length + ' owned keys');
  assert.deepEqual(s.ownedKeys, sorted(fixture.ownedKeys));
  assert.equal(new Set(s.ownedKeys).size, 146);
});

test('R1a quadrant rule retains the exact 133 A and 13 B-border keys', () => {
  assert.equal(typeof driver.quadrantKeys, 'function');
  const sectors = JSON.parse(fs.readFileSync(new URL('../tools/data/ring/sectors.json', import.meta.url)));
  assert.deepEqual(driver.quadrantKeys(sectors), sorted(fixture.ownedKeys));
  const s = readIndex();
  assert.ok(s);
  assert.deepEqual(s.sourceRingByKey, fixture.sourceRingByKey);
  assert.equal(Object.values(s.sourceRingByKey).filter(r => r === 'B').length, 13);
});

test('R1a index hashes match all committed inventories and list every cell file', () => {
  const s = readIndex();
  assert.ok(s);
  assert.equal(s.schema, 'hp.ring-a.sector/1');
  assert.equal(s.quadrant, 'nw');
  assert.equal(s.tile, 450);
  assert.equal(s.playableRadius, 6000);
  assert.deepEqual(Object.keys(s.cells), s.ownedKeys);
  assert.deepEqual(Object.keys(s.inventories).sort(), ['graph.json.gz', 'rows.proposed.json', 'seams.json', 'water.json.gz']);
  for (const [file, hash] of Object.entries(s.inventories)) {
    const raw = fs.readFileSync(new URL(file, indexDir));
    assert.equal(sha(raw), hash, file);
    JSON.parse(file.endsWith('.gz') ? gunzipSync(raw) : raw);
  }
  for (const [key, cell] of Object.entries(s.cells)) {
    assert.ok(Number.isSafeInteger(cell.records) && cell.records >= 0, key);
    assert.ok(cell.sourceRecords >= cell.records, key);
    assert.ok(cell.files.some(f => f.path === `cells/${key}/manifest.json`), key);
    assert.ok(cell.files.some(f => f.path === `cells/${key}/ring-cell.json.gz`), key);
    assert.equal(new Set(cell.files.map(f => f.path)).size, cell.files.length, key);
    for (const file of cell.files) {
      assert.ok(file.path.startsWith(`cells/${key}/`) && !file.path.includes('..'), key);
      assert.ok(Number.isSafeInteger(file.bytes) && file.bytes >= 0, key);
      assert.match(file.sha256Raw, /^[a-f0-9]{64}$/);
      assert.match(file.sha256Semantic, /^[a-f0-9]{64}$/);
    }
  }
  assert.equal(s.status, 'measured');
  assert.equal(s.determinism.independentRuns, 2);
  assert.equal(s.determinism.rawEqual, true);
  assert.equal(s.determinism.semanticEqual, true);
});

test('R1a seam ports preserve reversible sides, radial seams and unrendered bridges', () => {
  const s = readIndex();
  assert.ok(s);
  const seams = JSON.parse(fs.readFileSync(new URL('seams.json', indexDir)));
  const keys = new Set(s.ownedKeys);
  assert.equal(seams.schema, 'hp.ring-a.seams/1');
  assert.ok(seams.crossings.length > 0);
  assert.equal(new Set(seams.crossings.map(p => p.id)).size, seams.crossings.length);
  for (const port of seams.crossings) {
    assert.ok(keys.has(port.fromKey));
    assert.equal(typeof port.toKey, 'string');
    assert.equal(port.pairKey, [port.fromKey, port.toKey].sort().join('|'));
    assert.deepEqual(port.sides.map(p => p.key), [port.fromKey, port.toKey]);
    assert.equal(port.sides[1].quadrant, port.toQuadrant);
    assert.equal(port.point.length, 2);
    assert.ok(port.point.every(Number.isFinite));
    assert.ok(Number.isFinite(port.layer));
    assert.equal(typeof port.bridge, 'boolean');
    if (port.kind === 'cell') assert.ok(!keys.has(port.toKey));
  }
  for (const radius of [1600, 1750, 1850, 6000]) {
    assert.ok(seams.crossings.some(p => p.kind === 'radial' && p.radius === radius), String(radius));
  }
  const graph = JSON.parse(gunzipSync(fs.readFileSync(new URL('graph.json.gz', indexDir))));
  const ids = new Set(graph.nodes.map(n => n.id));
  assert.ok(graph.edges.every(e => ids.has(e.a) && ids.has(e.b)));
  assert.ok(graph.bridges.every(b => b.rendered === false && Number.isFinite(b.layer)));
  const water = JSON.parse(gunzipSync(fs.readFileSync(new URL('water.json.gz', indexDir))));
  assert.ok(water.polygons.every(p => Array.isArray(p.outer) && Array.isArray(p.holes)));
  const rows = JSON.parse(fs.readFileSync(new URL('rows.proposed.json', indexDir)));
  assert.equal(rows.candidatesOnly, true);
  assert.ok(rows.candidates.every(r => keys.has(r.key) && ['A', 'B'].includes(r.sourceRing)
    && typeof r.eligible === 'boolean' && typeof r.reason === 'string'));
  for (const file of ['seams.json', 'graph.json.gz', 'water.json.gz', 'rows.proposed.json']) {
    const raw = fs.readFileSync(new URL(file, indexDir));
    const text = (file.endsWith('.gz') ? gunzipSync(raw) : raw).toString();
    assert.doesNotMatch(text, /"(?:name|streetName|operator|brand|tags)"\s*:/, file);
  }
});

test('R1a budget records measured p95, max and sum without a fit claim', () => {
  const s = readIndex();
  assert.ok(s);
  assert.equal(s.budget.basis, 'hp.gfx.ring-options/1');
  assert.equal(s.budget.claim, 'none');
  assert.equal(s.budget.fits, null);
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
    const budget = s.budget.profiles[profile];
    for (const metric of ['calls', 'tris', 'geometryBytes']) {
      const values = s.ownedKeys.map(key => s.cells[key].profiles[profile][metric]).sort((a, b) => a - b);
      assert.equal(budget.p95[metric], values[Math.ceil(values.length * .95) - 1]);
      assert.equal(budget.max[metric], Math.max(...values));
      assert.equal(budget.sum[metric], values.reduce((a, b) => a + b, 0));
      for (const basis of ['options', 'ringBudget']) {
        assert.equal(budget.ratios[basis][metric], budget.p95[metric] / budget.limits[basis][metric]);
      }
    }
  }
  const expectedHost = s.ownedKeys.filter(key => s.cells[key].mix.some(m => m.overCap && !m.waived));
  assert.deepEqual(s.hostItems.filter(h => h.kind === 'cell-mix-over-cap').map(h => h.key), expectedHost);
});

function validInput() {
  const sectorsBytes = fs.readFileSync(new URL('../tools/data/ring/sectors.json', import.meta.url));
  const manifest = JSON.parse(fs.readFileSync(new URL('../tools/data/ring/MANIFEST.json', import.meta.url)));
  const csvSha256 = manifest.runs.R0b.csvSha;
  return { sector: structuredClone(fixture), sectors: JSON.parse(sectorsBytes),
    sectorsSha256: sha(sectorsBytes), csvSha256, sourceCsvSha256: csvSha256, manifestCsvSha256: csvSha256 };
}

test('R1a verifyInputs rejects missing, extra and duplicate keys without partitioning', () => {
  assert.equal(typeof driver.verifyInputs, 'function');
  assert.doesNotThrow(() => driver.verifyInputs(validInput()));
  for (const mutate of [s => s.ownedKeys.pop(), s => s.ownedKeys.push('0,0'),
    s => s.ownedKeys.push(s.ownedKeys[0]), s => { s.sourceRingByKey[s.ownedKeys[0]] = 'A'; }]) {
    const input = validInput(); mutate(input.sector);
    assert.throws(() => driver.verifyInputs(input), /key|ring/i);
  }
});

test('R1a rejects pin drift and proves three isolated worker heaps', () => {
  assert.equal(typeof driver.verifyInputs, 'function');
  for (const field of ['csvSha256', 'sourceCsvSha256', 'manifestCsvSha256', 'sectorsSha256']) {
    const input = validInput(); input[field] = '0'.repeat(64);
    assert.throws(() => driver.verifyInputs(input), /sha|pin/i, field);
  }
  const probe = spawnSync(process.execPath, ['--max-old-space-size=2048', fileURLToPath(driverUrl), '--heap-check'],
    { cwd: fileURLToPath(new URL('../', import.meta.url)), encoding: 'utf8', timeout: 60_000 });
  assert.equal(probe.status, 0, probe.stdout + probe.stderr);
  const result = probe.stdout.trim().split('\n').map(line => JSON.parse(line)).find(row => row.stage === 'heap-check');
  assert.equal(result.workerCount, 3);
  assert.equal(result.workers.length, 3);
  for (const worker of result.workers) {
    assert.equal(worker.ok, true);
    assert.ok(Number.isFinite(worker.heapLimitBytes) && worker.heapLimitBytes > 0);
    assert.ok(worker.heapLimitBytes <= (768 + 256) * 1048576);
  }
});
