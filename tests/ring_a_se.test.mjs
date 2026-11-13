await import('./net/register.mjs');

const {default: test} = await import('node:test');
const assert = await import('node:assert/strict');
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const {gunzipSync} = await import('node:zlib');
const {fileURLToPath} = await import('node:url');
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/ring_a_se/sector_input.json', import.meta.url)));
const indexURL = new URL('../content/cityx/ring_a/se/sector.json', import.meta.url);
const driverURL = new URL('../tools/data/ring_a_se.mjs', import.meta.url);
const driver = await import(driverURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === driverURL.href) return {};
  throw error;
});
const readIndex = () => {
  try { return JSON.parse(fs.readFileSync(indexURL)); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
};
const requireIndex = () => {
  const s = readIndex();
  assert.ok(s, 'R1d index absent: generation stopped before all keys were deep-valid');
  return s;
};
const sorted = values => [...values].sort();
const sha = value => createHash('sha256').update(value).digest('hex');
const sectorsBytes = fs.readFileSync(new URL('../tools/data/ring/sectors.json', import.meta.url));
const sectors = JSON.parse(sectorsBytes);
const csvSha256 = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const validInputs = () => ({
  sector: structuredClone(fixture), sectors: structuredClone(sectors),
  sectorsSha256: sha(sectorsBytes), csvSha256,
  source: {sha256: csvSha256},
  manifest: {runs: {R0b: {csvSha: csvSha256}}},
});

test('R1d covers all owned keys', () => {
  const s = readIndex() ?? {ownedKeys: []};
  const missing = fixture.ownedKeys.filter(k => !s.ownedKeys.includes(k));
  assert.equal(missing.length, 0, 'R1d missing ' + missing.length + ' owned keys');
});

test('R1d quadrant rule preserves all 146 keys and 13 B border cells', () => {
  assert.equal(typeof driver.quadrantKeys, 'function');
  assert.deepEqual(driver.quadrantKeys(sectors), sorted(fixture.ownedKeys));
  const s = requireIndex();
  assert.deepEqual(s.ownedKeys, sorted(fixture.ownedKeys));
  assert.equal(new Set(s.ownedKeys).size, 146);
  assert.deepEqual(s.sourceRingByKey, Object.fromEntries(s.ownedKeys.map(k => [k, fixture.sourceRingByKey[k]])));
  assert.equal(Object.values(s.sourceRingByKey).filter(r => r === 'B').length, 13);
});

test('R1d input validator accepts matching pins without partitioning', () => {
  assert.equal(typeof driver.verifyInputs, 'function');
  assert.equal(driver.verifyInputs(validInputs()).csvSha256, csvSha256);
});

test('R1d rejects key drift, duplicate keys and source-ring drift', () => {
  assert.equal(typeof driver.verifyInputs, 'function');
  for (const mutate of [
    v => v.sector.ownedKeys.pop(),
    v => v.sector.ownedKeys.push(v.sector.ownedKeys[0]),
    v => { v.sector.ownedKeys[0] = '-1,0'; },
    v => { v.sector.sourceRingByKey['13,0'] = 'A'; },
  ]) {
    const value = validInputs(); mutate(value);
    assert.throws(() => driver.verifyInputs(value), /key|sourceRing/i);
  }
});

test('R1d rejects mismatched CSV, source and R0b pins', () => {
  assert.equal(typeof driver.verifyInputs, 'function');
  for (const mutate of [
    v => { v.csvSha256 = '0'.repeat(64); },
    v => { v.source.sha256 = '0'.repeat(64); },
    v => { v.manifest.runs.R0b.csvSha = '0'.repeat(64); },
  ]) {
    const value = validInputs(); mutate(value);
    assert.throws(() => driver.verifyInputs(value), /CSV.*pin|pin.*CSV/i);
  }
});

test('R1d rejects sector source and geometry-contract drift', () => {
  assert.equal(typeof driver.verifyInputs, 'function');
  for (const mutate of [
    v => { v.sector.source.sha256 = '0'.repeat(64); },
    v => { v.sector.tile = 300; },
    v => { v.sector.playableRadius = 10000; },
    v => { v.sector.quadrant = 'ne'; },
  ]) {
    const value = validInputs(); mutate(value);
    assert.throws(() => driver.verifyInputs(value), /source|contract|quadrant/i);
  }
});

test('R1d index pins every committed inventory', () => {
  const s = requireIndex();
  assert.equal(s?.schema, 'hp.ring-a.sector/1');
  assert.equal(s.quadrant, 'se');
  assert.equal(s.tile, 450);
  assert.equal(s.playableRadius, 6000);
  assert.equal(s.sources.csvSha256, csvSha256);
  assert.equal(s.sources.sectorsSha256, sha(sectorsBytes));
  assert.deepEqual(sorted(Object.keys(s.inventories)), ['graph.json.gz', 'rows.proposed.json', 'seams.json', 'water.json.gz']);
  let bytes = fs.statSync(indexURL).size;
  for (const [file, hash] of Object.entries(s.inventories)) {
    assert.match(hash, /^[a-f0-9]{64}$/);
    const payload = fs.readFileSync(new URL(file, indexURL));
    assert.equal(sha(payload), hash, file);
    assert.ok(payload.length <= 1.5 * 1024 ** 2, file);
    bytes += payload.length;
  }
  assert.ok(bytes <= 4 * 1024 ** 2);
});

test('R1d cell index contains stable payload hashes and compact mix', () => {
  const s = requireIndex();
  assert.deepEqual(sorted(Object.keys(s.cells)), s.ownedKeys);
  for (const key of s.ownedKeys) {
    const cell = s.cells[key];
    assert.ok(Number.isInteger(cell.records) && cell.records >= 0);
    assert.ok(cell.sourceRecords >= cell.records);
    assert.ok(cell.files.some(f => f.path === `cells/${key}/manifest.json`));
    assert.ok(cell.files.some(f => f.path === `cells/${key}/ring-cell.json.gz`));
    for (const f of cell.files) {
      assert.ok(f.path.startsWith(`cells/${key}/`) && !f.path.includes('..'));
      assert.ok(Number.isInteger(f.bytes) && f.bytes > 0);
      assert.match(f.sha256Raw, /^[a-f0-9]{64}$/);
      assert.match(f.sha256Semantic, /^[a-f0-9]{64}$/);
    }
    for (const mix of cell.mix) {
      assert.equal(mix.cell, key);
      assert.equal(Object.hasOwn(mix, 'nonSmall'), false);
    }
  }
  assert.equal(s.determinism.independentRuns, 2);
  assert.equal(s.determinism.rawEqual, true);
  assert.equal(s.determinism.semanticEqual, true);
});

test('R1d seams expose reciprocal integration fields and all radial cuts', () => {
  const seams = JSON.parse(fs.readFileSync(new URL('seams.json', indexURL)));
  const owned = new Set(fixture.ownedKeys);
  assert.ok(seams.crossings.length > 0);
  assert.equal(new Set(seams.crossings.map(p => p.id)).size, seams.crossings.length);
  for (const p of seams.crossings) {
    assert.equal(typeof p.fromKey, 'string');
    assert.equal(typeof p.toKey, 'string');
    assert.equal(typeof p.ownerKey, 'string');
    assert.ok(p.point.length === 2 && p.point.every(Number.isFinite));
    assert.ok(Number.isFinite(p.layer));
    assert.ok([-1, 0, 1].includes(p.oneway));
    assert.equal(typeof p.bridge, 'boolean');
    assert.ok(p.edgeId && p.nodeIds.length === 2);
    if (p.kind === 'cell') {
      assert.notEqual(owned.has(p.fromKey), owned.has(p.toKey));
      assert.notEqual(p.fromKey, p.toKey);
      assert.ok(['nw', 'ne', 'sw', 'core', 'ringB'].includes(p.toQuadrant));
    } else {
      assert.ok([1600, 1750, 1850, 6000].includes(p.radius));
      assert.ok(Math.abs(Math.hypot(...p.point) - p.radius) < 1e-5);
    }
  }
  assert.deepEqual(sorted(new Set(seams.crossings.filter(p => p.kind === 'radial').map(p => p.radius))), sorted([1600, 1750, 1850, 6000]));
});

test('R1d inventories keep graph IDs, water holes, candidate reasons and unrendered bridges', () => {
  const graph = JSON.parse(gunzipSync(fs.readFileSync(new URL('graph.json.gz', indexURL))));
  const water = JSON.parse(gunzipSync(fs.readFileSync(new URL('water.json.gz', indexURL))));
  const rows = JSON.parse(fs.readFileSync(new URL('rows.proposed.json', indexURL)));
  const nodes = new Set(graph.nodes.map(n => n.id));
  assert.ok(graph.edges.length > 0 && water.polygons.length > 0 && rows.candidates.length > 0);
  for (const e of graph.edges) assert.ok(nodes.has(e.a) && nodes.has(e.b));
  for (const p of water.polygons) assert.ok(Array.isArray(p.outer) && Array.isArray(p.holes));
  for (const b of graph.bridges) { assert.equal(b.rendered, false); assert.ok(Number.isFinite(b.layer)); }
  for (const c of rows.candidates) {
    assert.ok(fixture.ownedKeys.includes(c.key));
    assert.equal(c.sourceRing, fixture.sourceRingByKey[c.key]);
    assert.equal(c.candidateOnly, true);
    assert.equal(typeof c.eligible, 'boolean');
    assert.equal(typeof c.reason, 'string');
    assert.equal(Object.hasOwn(c, 'name'), false);
  }
});

test('R1d budget measures all tiers and makes no fit claim', async () => {
  const s = requireIndex();
  const {p95} = await import('../tools/gfx/ring_budget.mjs');
  const {RING_BUDGET} = await import('../js/gfx/budget.js');
  const options = JSON.parse(fs.readFileSync(new URL('../docs/gfx/ring_options.json', import.meta.url)));
  assert.equal(s.budget.claim, 'none');
  assert.equal(s.budget.fits, null);
  assert.equal(s.budget.basis, 'hp.gfx.ring-options/1');
  assert.deepEqual(sorted(Object.keys(s.budget.profiles)), ['T0', 'T1', 'T2', 'T2M', 'T3']);
  for (const [profile, row] of Object.entries(s.budget.profiles)) {
    assert.deepEqual(row.references.options, options.profiles[profile].perCell);
    assert.deepEqual(row.references.ringBudget, RING_BUDGET[profile].source.perCell);
    for (const metric of ['calls', 'tris', 'geometryBytes']) {
      const values = s.ownedKeys.map(k => s.cells[k].profiles[profile][metric]);
      assert.equal(row.metrics[metric].p95, p95(values));
      assert.equal(row.metrics[metric].max, Math.max(...values));
      assert.equal(row.metrics[metric].sum, values.reduce((a, b) => a + b, 0));
      assert.equal(row.metrics[metric].ratios.options.p95, p95(values) / row.references.options[metric]);
    }
  }
});

test('R1d budget aggregation preserves p95, max, sum and both reference ratios', () => {
  assert.equal(typeof driver.budgetRecord, 'function');
  const cells = Object.fromEntries(Array.from({length: 21}, (_, i) => [`${i},0`, {
    profiles: Object.fromEntries(['T3', 'T2', 'T2M', 'T1', 'T0'].map(tier => [tier,
      {calls: i + 1, tris: (i + 1) * 100, geometryBytes: (i + 1) * 1000}])),
  }]));
  const budget = driver.budgetRecord(cells);
  assert.equal(budget.claim, 'none'); assert.equal(budget.fits, null);
  for (const row of Object.values(budget.profiles)) {
    assert.equal(row.samples, 21);
    assert.equal(row.metrics.calls.p95, 20);
    assert.equal(row.metrics.calls.max, 21);
    assert.equal(row.metrics.calls.sum, 231);
    assert.deepEqual(row.metrics.calls.maxKeys, ['20,0']);
    for (const reference of ['options', 'ringBudget'])
      assert.equal(row.metrics.tris.ratios[reference].p95, 2000 / row.references[reference].tris);
  }
});

test('R1d accepts resolved dimensions and rejects corrupted collision and plan dimensions', async () => {
  assert.equal(typeof driver.validateCell, 'function');
  const {default: path} = await import('node:path');
  const {gzipSync} = await import('node:zlib');
  const {processCell} = await import('../tools/gfx/ring_lib/cell.mjs');
  const {decodeCityxDocument} = await import('../tools/gfx/cityx_schema.mjs');
  const {shape} = await import('../tools/gfx/xb1_lib/geometry.mjs');
  const {frontage, roadIndex} = await import('../js/gfx/kits/signature.js');
  const temporary = fs.mkdtempSync(new URL('./fixtures/ring_a_se/.cell-', import.meta.url));
  try {
    const rowsDir = path.join(temporary, 'rows'), contextDir = path.join(temporary, 'contexts'), dir = path.join(temporary, 'cell');
    fs.mkdirSync(rowsDir); fs.mkdirSync(contextDir);
    const footprint = [[2000, 100], [2005, 100], [2005, 112], [2000, 112]];
    const row = {id: 'r1d-synthetic-null-dimensions', src: 'ring', footprint, ...shape(footprint),
      height: null, floors: null, seed16: 1, cells: ['4,0'], ring: 'ringA', tags: {}, eligibleRing: true,
      frontEdge: 0, frontDistance: null, streetClass: '', edgeRoles: ['front', 'side', 'side', 'side']};
    Object.assign(row, frontage(row, roadIndex([])));
    fs.writeFileSync(path.join(rowsDir, '4,0.ndjson'), JSON.stringify(row) + '\n');
    await processCell({key: '4,0', rowsDir, contextDir, ringData: fileURLToPath(new URL('../tools/data/ring', import.meta.url)), workDir: dir, retain: true});
    const manifest = fs.readFileSync(path.join(dir, 'manifest.json'));
    assert.doesNotThrow(() => driver.validateCell(dir, '4,0'));
    const tile = JSON.parse(manifest).tiles[0];
    const file = path.join(dir, tile.file);
    const document = decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(file))));
    assert.ok(document.buildings.every(b => Number.isFinite(b[1]) && b[1] > 0));
    assert.ok(document.kit.plan.every(p => Number.isFinite(p.height) && Number.isInteger(p.floors) && p.floors >= 1));
    document.buildings[0][1] = null;
    document.kit.plan[0].height = null;
    document.kit.plan[0].floors = null;
    fs.writeFileSync(file, gzipSync(JSON.stringify(document)));
    assert.throws(() => driver.validateCell(dir, '4,0'), error => {
      assert.equal(error.ringFailure.key, '4,0');
      assert.ok(error.ringFailure.errors.some(e => e.includes('TUPLE: building')));
      assert.ok(error.ringFailure.errors.some(e => e.includes('PLAN: record')));
      return true;
    });
    assert.deepEqual(fs.readFileSync(path.join(dir, 'manifest.json')), manifest);
  } finally {fs.rmSync(temporary, {recursive: true, force: true});}
});

test('R1d worker heap stays bounded when the main process has a 2048 MiB heap', async t => {
  assert.equal(typeof driver.createCellWorker, 'function');
  const {spawnSync} = await import('node:child_process');
  const workerSource = "import {parentPort} from 'node:worker_threads'; import {getHeapStatistics} from 'node:v8'; parentPort.postMessage(getHeapStatistics().heap_size_limit);";
  const source = `
    import {getHeapStatistics} from 'node:v8';
    import {createCellWorker} from ${JSON.stringify(driverURL.href)};
    const mainBefore = getHeapStatistics().heap_size_limit;
    const worker = createCellWorker({}, new URL(${JSON.stringify('data:text/javascript,' + encodeURIComponent(workerSource))}));
    worker.on('message', limit => console.log(JSON.stringify({limit, mainBefore, mainAfter: getHeapStatistics().heap_size_limit, oldGeneration: worker.resourceLimits.maxOldGenerationSizeMb})));
  `;
  const child = spawnSync(process.execPath, ['--import', new URL('./net/register.mjs', import.meta.url).href,
    '--max-old-space-size=2048', '--input-type=module', '--eval', source], {encoding: 'utf8', timeout: 15000});
  assert.equal(child.status, 0, child.stderr);
  const measured = JSON.parse(child.stdout);
  t.diagnostic('R1d worker heap: ' + JSON.stringify(measured));
  assert.equal(measured.mainAfter, measured.mainBefore);
  assert.ok(measured.mainBefore >= 2048 * 1024 ** 2);
  assert.equal(measured.oldGeneration, 768);
  assert.ok(measured.limit < 1.1 * 1024 ** 3, 'main heap flag overrode the worker limit: ' + measured.limit);
});
