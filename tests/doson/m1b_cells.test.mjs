await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

test('M1b Đồ Sơn cells exist and fit T1', () => {
  const b = readJson('content/doson/budget.json');
  const keys = Object.keys(b?.cells ?? {});
  assert.ok(keys.length > 0, 'M1b no Đồ Sơn cells');
  for (const k of keys) assert.ok(b.cells[k].T1.triangles <= b.profiles.T1.perCell.triangles, 'M1b ' + k + ' over T1');
});

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function manifest() {
  const value = readJson('content/doson/manifest.json');
  assert.equal(value?.schema, 'hp.doson/1', 'M1b manifest missing');
  assert.ok(value.cells.length > 0, 'M1b no manifest cells');
  return value;
}
function cells() {
  return manifest().cells.map(row => {
    assert.match(row.file, /^cells\/-?\d+,-?\d+\.json\.gz$/);
    const packed = fs.readFileSync(path.join(ROOT, 'content/doson', row.file));
    return { row, packed, cell: JSON.parse(gunzipSync(packed)) };
  });
}
async function budgetModule() {
  const url = pathToFileURL(path.join(ROOT, 'tools/doson_budget.mjs'));
  let mod;
  try { mod = await import(url.href); }
  catch (error) { if (!(error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href)) throw error; }
  assert.equal(typeof mod?.budgetRows, 'function', 'M1b budget module missing');
  return mod;
}
function floatArray(attribute) {
  assert.equal(attribute.type, 'Float32Array');
  assert.equal(attribute.size, 3);
  const bytes = Buffer.from(attribute.data, 'base64');
  assert.equal(bytes.length % 36, 0);
  return Array.from({ length: bytes.length / 4 }, (_, i) => bytes.readFloatLE(i * 4));
}

test('M1b committed cell hashes, sizes, schema, mesh costs and radius are exact', () => {
  let compressed = 0, vertices = 0;
  for (const { row, packed, cell } of cells()) {
    assert.equal(row.sha256, digest(packed), row.key);
    assert.equal(row.bytes, packed.length, row.key);
    assert.ok(packed.length <= 1048576, row.key + ' > 1 MiB');
    compressed += packed.length;
    assert.equal(cell.schema, 'hp.doson.cell/1');
    assert.deepEqual([cell.key, cell.x, cell.z, cell.size], [row.key, row.x, row.z, 450]);
    assert.deepEqual(row.key.split(',').map(n => Number(n) * 450), [row.x, row.z]);
    assert.deepEqual([cell.ground.step, cell.ground.n], [15, 30]);
    assert.equal(Buffer.from(cell.ground.cm, 'base64').length, 1800);
    const cost = { triangles: 0, calls: 0, bytes: 0 };
    for (const mesh of Object.values(cell.meshes)) {
      const positions = floatArray(mesh.position), normals = floatArray(mesh.normal);
      assert.equal(positions.length, normals.length);
      assert.ok(positions.length > 0);
      cost.triangles += positions.length / 9; cost.calls++;
      cost.bytes += (positions.length + normals.length) * 4;
      for (let i = 0; i < positions.length; i += 3) {
        assert.ok(positions.slice(i, i + 3).every(Number.isFinite));
        assert.ok(Math.hypot(positions[i], positions[i + 2]) >= 10000 - .01, row.key);
        vertices++;
      }
    }
    assert.deepEqual(row.cost, cost);
  }
  assert.ok(vertices > 0);
  const directory = path.join(ROOT, 'content/doson');
  compressed += ['manifest.json', 'budget.json', 'SOURCE.json'].reduce((sum, file) => sum + fs.statSync(path.join(directory, file)).size, 0);
  assert.ok(compressed <= 24 * 1048576, compressed + ' > 24 MiB');
});

test('M1b every building has its Overture id hash and only contract strings survive', () => {
  const corridor = readJson('docs/v2/design/D9/data/corridor.json');
  const kits = readJson('docs/v2/design/D9/data/kits_coastal.json');
  const families = new Set([...corridor.sections.flatMap(section => Object.keys(section.familyMix)), ...Object.keys(kits.districtMix.town_core)]);
  const sections = new Set([...corridor.sections.map(section => section.id), 'town_core']);
  let count = 0;
  for (const { row, cell } of cells()) {
    assert.deepEqual(Object.keys(cell).sort(), ['schema', 'key', 'x', 'z', 'size', 'ground', 'buildings', 'meshes'].sort());
    assert.deepEqual(Object.keys(cell.ground).sort(), ['cm', 'n', 'step']);
    for (const record of cell.buildings) {
      assert.equal(record.length, 6);
      assert.ok(Number.isSafeInteger(record[1]) && record[1] >= 0 && record[1] <= 0xffffffff, row.key + ' missing Overture hash');
      assert.ok(families.has(record[2]), record[2]);
      assert.ok(sections.has(record[3]), record[3]);
      assert.ok(Number.isInteger(record[4]) && record[4] > 0);
      assert.ok(Number.isInteger(record[5]) && record[5] > 0);
      for (const point of record[0]) {
        assert.ok(point.length === 2 && point.every(Number.isFinite));
        assert.ok(Math.hypot(...point) >= 10000 - .01);
      }
      count++;
    }
    for (const mesh of Object.values(cell.meshes)) for (const attribute of Object.values(mesh)) {
      assert.deepEqual(Object.keys(attribute).sort(), ['data', 'size', 'type']);
      assert.equal(attribute.type, 'Float32Array');
      assert.match(attribute.data, /^[A-Za-z0-9+/]*={0,2}$/);
    }
    // key and ground.cm are the M1a cell identifier and numeric ground buffer.
    function strings(value, parts = []) {
      if (typeof value === 'string') {
        const p = parts.join('.');
        const allowed = p === 'schema' || p === 'key' || p === 'ground.cm'
          || /^buildings\.\d+\.[23]$/.test(p) || /^meshes\.(ground|roads|buildings)\.(position|normal)\.(type|data)$/.test(p);
        assert.ok(allowed, 'unexpected string ' + p);
      } else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) strings(child, [...parts, key]);
    }
    strings(cell);
  }
  assert.ok(count > 0, 'M1b no real Overture buildings');
  assert.equal(count, manifest().buildings.accepted);
});

test('M1b budget profiles, per-cell limits and D9 item caps come from their owners', async () => {
  const mod = await budgetModule();
  const { PROFILES } = await import('../../js/gfx/budget.js');
  const { cityxBudget } = await import('../../js/cityx_policy.js');
  const expectedTier = { T3: 3, T2: 2, T2M: 2, T1: 1, T0: 0 };
  assert.deepEqual(mod.PROFILE_TIER, expectedTier);
  const b = readJson('content/doson/budget.json');
  assert.equal(b?.schema, 'hp.doson.budget/1');
  assert.deepEqual(Object.keys(b.profiles).sort(), [...PROFILES].sort());
  assert.deepEqual(b.profiles, mod.budgetRows());
  const caps = readJson('docs/v2/design/D9/data/dressing_rules.json').caps;
  for (const profile of PROFILES) {
    const owner = cityxBudget(expectedTier[profile]), row = b.profiles[profile];
    assert.equal(row.tier, expectedTier[profile]);
    assert.equal(row.residentCells, owner.cells);
    assert.equal(row.radiusM, owner.radius);
    for (const metric of ['triangles', 'calls', 'bytes']) {
      assert.equal(row[metric], owner[metric]);
      assert.equal(row.perCell[metric], Math.floor(owner[metric] / owner.cells));
    }
    for (const item of ['corridorItemsPerCell', 'aerators', 'pondLamps']) assert.equal(row.items[item], caps[profile][item]);
    assert.equal(b.fits[profile], true, profile);
  }
  assert.deepEqual(b.profiles.T2M.perCell, b.profiles.T2.perCell);
  assert.ok(b.profiles.T2M.items.corridorItemsPerCell < b.profiles.T2.items.corridorItemsPerCell);
});

test('M1b per-profile costs preserve one building/road LOD and decimate only ground', async () => {
  const mod = await budgetModule(), b = readJson('content/doson/budget.json');
  for (const { row, cell } of cells()) {
    for (const profile of Object.keys(mod.PROFILE_TIER)) {
      const cost = mod.costFor(cell, profile);
      assert.deepEqual(row.tier[profile], cost, row.key + ' ' + profile);
      assert.deepEqual(b.cells[row.key][profile], cost);
      for (const metric of ['triangles', 'calls', 'bytes']) assert.ok(cost[metric] <= b.profiles[profile].perCell[metric], row.key + ' ' + profile + ' ' + metric);
    }
    assert.deepEqual(row.tier.T3, row.cost);
    assert.deepEqual(row.tier.T2M, row.tier.T2);
    assert.deepEqual(row.tier.T1, row.tier.T0);
    assert.ok(row.tier.T1.triangles <= row.tier.T3.triangles);
    if (Math.hypot(Math.max(row.x, 0), Math.max(row.z, 0)) >= 10001) {
      const groundTriangles = Buffer.from(cell.meshes.ground.position.data, 'base64').length / 36;
      assert.equal(groundTriangles, 1800);
      assert.equal(row.cost.triangles - row.tier.T1.triangles, 1800 - 450);
      assert.equal(row.cost.bytes - row.tier.T1.bytes, (1800 - 450) * 72);
    }
  }
  assert.throws(() => mod.costFor({}, 'bad'), /profile/i);
});

test('M1b resident windows independently select nearest squares at every path50 point', async () => {
  const mod = await budgetModule(), m = manifest(), b = readJson('content/doson/budget.json');
  const path50 = readJson('docs/v2/design/D9/data/corridor.json').path50.filter(p => Math.hypot(p[0], p[1]) >= 10000);
  for (const profile of Object.keys(mod.PROFILE_TIER)) {
    const limits = b.profiles[profile], windows = mod.residentWindows(m, profile);
    const maxima = { triangles: 0, calls: 0, bytes: 0 };
    for (const p of path50) {
      const distance = c => Math.hypot(Math.max(c.x - p[0], 0, p[0] - c.x - c.size), Math.max(c.z - p[1], 0, p[1] - c.z - c.size));
      const center = c => Math.hypot(c.x + c.size / 2 - p[0], c.z + c.size / 2 - p[1]);
      const nearest = m.cells.filter(c => distance(c) <= limits.radiusM)
        .sort((a, c) => distance(a) - distance(c) || center(a) - center(c) || a.key.localeCompare(c.key)).slice(0, limits.residentCells);
      const actual = windows.samples.find(w => w.s === p[2]);
      assert.deepEqual(actual.cells, nearest.map(c => c.key));
      for (const metric of Object.keys(maxima)) {
        const total = nearest.reduce((sum, row) => sum + row.tier[profile][metric], 0);
        assert.equal(actual[metric], total);
        assert.ok(total <= limits[metric], profile + ' ' + metric + ' s=' + p[2]);
        maxima[metric] = Math.max(maxima[metric], total);
      }
    }
    assert.equal(windows.samples.length, path50.length);
    for (const metric of Object.keys(maxima)) {
      assert.equal(windows[metric], maxima[metric]);
      assert.equal(b.windows[profile][metric], maxima[metric]);
      assert.equal(windows.samples.find(w => w.s === windows.worstAt[metric].s)[metric], maxima[metric]);
    }
  }
});

test('M1b histograms, rejection accounting, provenance and seam subset are complete', () => {
  const m = manifest(), histogram = {}, d9 = readJson('docs/v2/design/D9/data/corridor.json');
  const kits = readJson('docs/v2/design/D9/data/kits_coastal.json');
  for (const { cell } of cells()) for (const record of cell.buildings) {
    histogram[record[3]] ??= {};
    histogram[record[3]][record[2]] = (histogram[record[3]][record[2]] ?? 0) + 1;
  }
  assert.deepEqual(m.buildings.histogram, histogram);
  for (const group of [...d9.sections.map(s => ({ id: s.id, mix: s.familyMix })), { id: 'town_core', mix: kits.districtMix.town_core }]) {
    const counts = histogram[group.id] ?? {}, n = Object.values(counts).reduce((sum, count) => sum + count, 0);
    if (n >= 10) for (const family of new Set([...Object.keys(group.mix), ...Object.keys(counts)])) assert.ok(Math.abs((counts[family] ?? 0) / n - (group.mix[family] ?? 0)) <= .10, group.id + ' ' + family);
  }
  const source = readJson('content/doson/SOURCE.json');
  assert.deepEqual(source, readJson('tools/data/doson/SOURCE.json'));
  assert.equal(source.overture.rows, m.buildings.accepted + Object.values(m.buildings.rejected).reduce((sum, count) => sum + count, 0));
  assert.equal(source.overture.sha256, m.inputs.find(input => input.path === 'buildings.csv').sha256);
  assert.match(JSON.stringify(source), /Overture/);
  const sectors = new Set(readJson('tools/data/ring/sectors.json').sectors.map(s => s.key));
  const seam = m.cells.filter(row => row.seam).map(row => row.key).sort();
  assert.deepEqual(m.seam.cells, seam);
  for (const key of seam) assert.ok(sectors.has(key));
  assert.deepEqual(m.seam.cut, [4780, 8792]);
  assert.equal(m.seam.owner, 'M1d');
  const b = readJson('content/doson/budget.json');
  assert.deepEqual(b.ringSeam.cells, seam);
  assert.equal(b.ringSeam.note, 'co-residency with ring B decided by M1d/H4; RING_BUDGET fits:false');
});

test('M1b exported check and main-guarded CLI validate committed content', async () => {
  const mod = await budgetModule();
  assert.equal(typeof mod.check, 'function');
  const checked = mod.check(path.join(ROOT, 'content/doson'));
  assert.equal(checked.ok, true, JSON.stringify(checked));
  assert.deepEqual(checked.breaches, []);
  const output = execFileSync(process.execPath, ['tools/doson_budget.mjs', '--check', 'content/doson'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
  assert.equal(JSON.parse(output).ok, true);
  const imported = execFileSync(process.execPath, ['--input-type=module', '-e', 'await import("./tools/doson_budget.mjs")'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
  assert.equal(imported, '');
});

test('M1b content has no display strings, brand hits or live Pages/JS references', async () => {
  const m = manifest();
  const { brandHits } = await import('../../tools/ci_brand_grep.mjs');
  const texts = ['manifest.json', 'budget.json', 'SOURCE.json'].map(file => fs.readFileSync(path.join(ROOT, 'content/doson', file), 'utf8'));
  texts.push(...cells().map(({ packed }) => gunzipSync(packed).toString('utf8')));
  for (const text of texts) { assert.doesNotMatch(text, /[À-ỹ]/u); assert.deepEqual(brandHits(text), []); }
  const { compileRules, selectFiles } = await import('../../tools/build_pages.mjs');
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 }).split('\0').filter(Boolean);
  const selected = selectFiles([...tracked, ...m.cells.map(row => 'content/doson/' + row.file), 'content/doson/manifest.json', 'content/doson/budget.json', 'content/doson/SOURCE.json'], compileRules(readJson('tools/pages_manifest.json')));
  assert.deepEqual(selected.files.filter(file => file.startsWith('content/doson/')), []);
  const runtimeAllow = new Set(['js/doson.js', 'js/doson_loader.js']); // M1c opt-in owners; boot boundary covered by doson_flagoff.
  for (const file of [...tracked.filter(file => file.startsWith('js/') && !runtimeAllow.has(file)), 'index.html']) {
    if (!/\.(js|html|json)$/.test(file)) continue;
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, file), 'utf8'), /content\/doson|doson_budget/, file);
  }
});
