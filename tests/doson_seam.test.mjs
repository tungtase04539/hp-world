await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');

const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/doson_seam/' + name, import.meta.url), 'utf8'));
async function ownImport(url) {
  try { return await import(url.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {};
    throw error;
  }
}
const seam = await ownImport(new URL('../tools/doson/seam.mjs', import.meta.url));
const runtime = await ownImport(new URL('../js/doson_seam.js', import.meta.url));

test('M1d matches both ĐT.353 carriageways at r=10 km', () => {
  const r = seam.checkSeam?.(fixture('clean.json')) ?? {road: []};
  assert.equal(r.road.filter(p => p.ok).length, 2, 'M1d matched seam carriageways');
});
for (const name of ['gap_0p2.json', 'overlap.json', 'heading_5deg.json', 'height_0p2.json', 'missing_carriageway.json']) {
  test('M1d rejects ' + name, () => {
    const r = seam.checkSeam?.(fixture(name));
    assert.equal(r?.ok, false, name);
    if (name === 'gap_0p2.json') { assert.ok(r.ownership.gaps > 0); assert.equal(r.ownership.maxGapM, .2); }
    if (name === 'overlap.json') { assert.ok(r.ownership.overlaps > 0); assert.equal(r.ownership.maxOverlapM, .2); }
    if (name === 'heading_5deg.json') assert.ok(r.road.some(p => p.headingDeg === 5 && p.reasons.includes('heading')));
    if (name === 'height_0p2.json') { assert.equal(r.terrain.max, .2); assert.equal(r.terrain.p95, .2); }
    if (name === 'missing_carriageway.json') assert.ok(r.errors.some(e => e.includes('got 2/1')));
  });
}

test('M1d applySeam round-trip changes only corridor endpoints and heights', () => {
  const p = fixture('clean.json').ringB.roads[0].pts.at(-1);
  const cell = {schema: 'hp.doson.cell/1', key: '10,19', buildings: [{id: 'keep'}], meshes: {
    roads: {position: {size: 3, array: new Float32Array([p[0], 2, p[1], p[0] + 10, 2, p[1] + 10])}},
    ground: {position: {size: 3, array: new Float32Array([p[0], 2, p[1]])}},
  }};
  const before = structuredClone(cell);
  const patch = {schema: 'hp.doson.seam-patch/1', snaps: [
    {cell: '10,19', id: 'roads:0', dx: .25, dz: .25, dy: .125},
    {cell: '10,19', id: 'ground:0', dx: 0, dz: 0, dy: .125},
  ]};
  const changed = runtime.applySeam?.(cell, patch);
  assert.equal(changed?.meshes.roads.position.array[0], cell.meshes.roads.position.array[0] + .25);
  assert.deepEqual(cell, before);
  assert.deepEqual(changed.buildings, cell.buildings);
  assert.equal(changed.meshes.roads.position.array[3], cell.meshes.roads.position.array[3]);
  const inverse = {...patch, snaps: patch.snaps.map(s => ({...s, dx: -s.dx, dz: -s.dz, dy: -s.dy}))};
  assert.deepEqual(runtime.applySeam(changed, inverse), cell);
  const ring = {...cell, schema: 'hp.gfx.cityx/1'};
  assert.equal(runtime.applySeam(ring, patch), ring);
});

test('M1d output is deterministic, sorted and rounded without mutating inputs', () => {
  const data = fixture('clean.json'), before = structuredClone(data);
  const shuffled = structuredClone(data);
  for (const side of [shuffled.ringB, shuffled.corridor]) {
    side.roads.reverse(); side.graph.nodes.reverse(); side.graph.edges.reverse();
  }
  const a = seam.checkSeam?.(data), b = seam.checkSeam?.(shuffled);
  assert.equal(a?.schema, 'hp.doson.seam/1');
  assert.equal(a.ok, true);
  assert.equal(a.graph.outbound, true); assert.equal(a.graph.inbound, true);
  assert.equal(a.graph.starts, 2); assert.equal(a.graph.targets, 1);
  assert.equal(a.terrain.max, 0); assert.ok(a.terrain.n > 1000);
  assert.equal(a.ownership.stepM, .25); assert.ok(a.ownership.n > 1000000);
  assert.equal(a.ownership.gaps, 0); assert.equal(a.ownership.overlaps, 0);
  assert.equal(a.water.leaks, 0);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(data, before);
  function canonical(value) {
    if (typeof value === 'number') assert.ok(Number.isFinite(value) && Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6);
    else if (Array.isArray(value)) value.forEach(canonical);
    else if (value && typeof value === 'object') {
      assert.deepEqual(Object.keys(value), Object.keys(value).sort());
      Object.values(value).forEach(canonical);
    }
  }
  canonical(a);
});

test('M1d directed BFS rejects a one-way dead end despite connected geometry', () => {
  const data = fixture('clean.json');
  data.corridor.graph.edges.pop();
  const r = seam.checkSeam(data);
  assert.equal(r.graph.outbound, true);
  assert.equal(r.graph.inbound, false);
  assert.equal(r.graph.ok, false); assert.equal(r.ok, false);
  assert.equal(r.road.filter(p => p.ok).length, 2);
});

test('M1d lane, width and unmatched side-road obligations cannot be hidden', () => {
  const data = fixture('clean.json');
  data.corridor.roads[0].lanes = 1;
  data.corridor.roads[1].width = 7.101;
  const p = data.ringB.roads[0].pts;
  data.ringB.roads.push({id: 'side-road', route: 'local', pts: p, lanes: 1, width: 3});
  const r = seam.checkSeam(data);
  assert.equal(r.ok, false);
  assert.ok(r.road.some(p => p.reasons.includes('lanes')));
  assert.ok(r.road.some(p => p.reasons.includes('width')));
  assert.ok(r.road.some(p => p.ring === 'side-road' && p.reasons.includes('unmatched endpoint')));
});

test('M1d ownership rejects a subpixel strip wider than 0.05 m', () => {
  const data = fixture('clean.json');
  data.corridor.ownership.rMin = 10000.051;
  const r = seam.checkSeam(data);
  assert.equal(r.ownership.ok, false); assert.ok(r.ownership.gaps > 0);
  assert.equal(r.ownership.maxGapM, .051); assert.equal(r.ok, false);
});

test('M1d water flood reaches peer dry land only on disagreeing wet providers', () => {
  const data = fixture('clean.json');
  data.ringB.height.plane[2] = -2;
  const leak = seam.checkSeam(data);
  assert.ok(leak.water.seeds > 0); assert.ok(leak.water.leaks > 0);
  assert.equal(leak.water.ok, false); assert.equal(leak.ok, false);
  data.corridor.height.plane[2] = -2;
  const connected = seam.checkSeam(data);
  assert.ok(connected.water.reached > connected.water.seeds);
  assert.equal(connected.water.leaks, 0); assert.equal(connected.ok, true);
  data.ringB.height.plane[2] = data.corridor.height.plane[2] = -.8;
  const threshold = seam.checkSeam(data);
  assert.equal(threshold.water.seeds, 0); assert.equal(threshold.water.ok, true);
});

test('M1d unavailable or nonfinite own providers never become a vacuous pass', () => {
  const data = fixture('clean.json');
  delete data.ringB.height; delete data.corridor.ownership; delete data.corridor.graph;
  const r = seam.checkSeam(data);
  assert.equal(r.terrain.ok, false); assert.equal(r.ownership.ok, false);
  assert.equal(r.graph.ok, false); assert.equal(r.water.ok, false); assert.equal(r.ok, false);
  const invalid = fixture('clean.json'); invalid.ringB.height = () => NaN;
  const bad = seam.checkSeam(invalid);
  assert.ok(bad.terrain.missing > 0); assert.equal(bad.terrain.max, null); assert.equal(bad.water.ok, false);
  invalid.ringB.height = (x, z) => Math.hypot(x, z) <= 10000 ? -2 : null;
  const unknown = seam.checkSeam(invalid);
  assert.ok(unknown.water.missingCrossings > 0); assert.equal(unknown.water.ok, false);
});

test('M1d applySeam validates the entire patch and excludes foreign geometry', () => {
  const p = fixture('clean.json').ringB.roads[0].pts.at(-1);
  const cell = {schema: 'hp.doson.cell/1', key: '10,19', meshes: {roads: {
    position: {size: 3, array: new Float32Array([p[0], 2, p[1]])},
  }}};
  const before = structuredClone(cell), snap = {cell: cell.key, id: 'roads:0', dx: 0, dz: 0, dy: .1};
  const patch = snaps => ({schema: 'hp.doson.seam-patch/1', snaps});
  for (const bad of [{...snap, dy: .501}, {...snap, id: 'buildings:0'}, {...snap, id: 'roads:1'}, {...snap, dy: NaN}]) {
    assert.throws(() => runtime.applySeam(cell, patch([bad])));
    assert.deepEqual(cell, before);
  }
  assert.throws(() => runtime.applySeam(cell, patch([snap, snap])));
  assert.deepEqual(cell, before);
  assert.equal(runtime.applySeam(cell, patch([{...snap, cell: '11,19'}])), cell);
});

test('M1d guarded imports rethrow a missing transitive dependency', async t => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {pathToFileURL} = await import('node:url');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doson-seam-import-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const entry = path.join(dir, 'entry.mjs');
  fs.writeFileSync(entry, "import './missing.mjs';\n");
  await assert.rejects(() => ownImport(pathToFileURL(entry)), {code: 'ERR_MODULE_NOT_FOUND'});
  assert.deepEqual(await ownImport(pathToFileURL(path.join(dir, 'own-missing.mjs'))), {});
});

test('M1d Node CLI checks hermetic data without a browser loader', async t => {
  const {spawnSync} = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {fileURLToPath} = await import('node:url');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doson-seam-cli-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const cli = fileURLToPath(new URL('../tools/doson/seam.mjs', import.meta.url));
  const output = path.join(dir, 'result.json');
  const run = name => spawnSync(process.execPath, [cli, '--check', '--data',
    fileURLToPath(new URL('./fixtures/doson_seam/' + name, import.meta.url)), '--out', output],
  {encoding: 'utf8', timeout: 60000});
  const clean = run('clean.json');
  assert.equal(clean.status, 0, clean.stderr); assert.equal(clean.error, undefined);
  assert.equal(clean.stdout, fs.readFileSync(output, 'utf8'));
  assert.equal(JSON.parse(clean.stdout).ok, true);
  const broken = run('height_0p2.json');
  assert.equal(broken.status, 1, broken.stderr); assert.equal(broken.error, undefined);
  assert.equal(JSON.parse(broken.stdout).terrain.max, .2);
});
