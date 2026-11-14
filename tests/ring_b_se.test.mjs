await import('./net/register.mjs');

const {default: test, after} = await import('node:test');
const assert = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const os = await import('node:os');
const {createHash} = await import('node:crypto');
const {gunzipSync} = await import('node:zlib');
const root = new URL('../', import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, root)));
const sectors = read('tools/data/ring/sectors.json').sectors;
const own = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.rMin > 6000 && s.x >= 0 && s.z >= 0)
  .sort((a, b) => a.z - b.z || a.x - b.x).map(s => s.key);
const indexURL = new URL('content/cityx/ring_b/se/sector.json', root);
const driverURL = new URL('tools/data/ring_b_se.mjs', root);
const driver = await import(driverURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === driverURL.href) return {};
  throw error;
});
const readSector = () => {
  try {return JSON.parse(fs.readFileSync(indexURL));}
  catch (error) {if (error.code === 'ENOENT') return null; throw error;}
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

// This must stay the first test, including on a checkout with no admitted index.
test('R2d owns all 262 SE ring-B keys', () => {
  const sector = readSector();
  const missing = own.filter(k => !new Set(sector?.ownedKeys ?? []).has(k));
  assert.equal(missing.length, 0, 'R2d missing ' + missing.length + ' of 262 owned keys');
  assert.equal(sector.schema, 'hp.ring-b.sector/1');
  assert.equal(sector.quadrant, 'se');
  assert.equal(sector.tile, 450);
  assert.equal(sector.playableRadius, 10000);
  assert.deepEqual(sector.ownedKeys, own);
  assert.ok(sector.inventory.every(f => /^[\x20-\x7e]+$/.test(f.path) &&
    Number.isSafeInteger(f.bytes) && f.bytes >= 0 && /^[a-f0-9]{64}$/.test(f.sha256Raw)));
});

test('R2d OWN fingerprint and WORLD membership are frozen', () => {
  assert.equal(own.length, 262);
  assert.equal(new Set(own).size, 262);
  assert.equal(sha(own.join('\n') + '\n'),
    '84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a');
  assert.ok(own.every(key => sectors.find(s => s.key === key).world === 'in'));
});

test('R2d OWN is disjoint from every ring-A sector and completes SE ring B', () => {
  const ringA = ['nw', 'ne', 'sw', 'se'].map(q => read(`content/cityx/ring_a/${q}/sector.json`));
  const owned = new Set(own);
  for (const sector of ringA) assert.deepEqual(sector.ownedKeys.filter(k => owned.has(k)), []);
  const border = ringA[3].ownedKeys.filter(k => ringA[3].sourceRingByKey[k] === 'B');
  assert.equal(border.length, 13);
  const all = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.x >= 0 && s.z >= 0).map(s => s.key).sort();
  assert.equal(all.length, 275);
  assert.deepEqual([...own, ...border].sort(), all);
});

test('R2d rejects changed key fingerprints, foreign keys, duplicates and ordering', () => {
  assert.equal(typeof driver.buildRingBSector, 'function');
  assert.equal(typeof driver.verifyOwnedKeys, 'function');
  assert.doesNotThrow(() => driver.verifyOwnedKeys(own));
  assert.throws(() => driver.verifyOwnedKeys(own, '0'.repeat(64)), /key-sha drift/);
  for (const changed of [own.slice(1), [...own.slice(1), own[1]], ['-1,0', ...own.slice(1)], [...own].reverse()])
    assert.throws(() => driver.verifyOwnedKeys(changed), /key-sha drift/);
});

test('R2d rejects bad CSV pins without external attachments', () => {
  assert.equal(typeof driver.verifyCsvPin, 'function');
  const pin = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
  assert.doesNotThrow(() => driver.verifyCsvPin(pin, {sha256: pin}));
  assert.throws(() => driver.verifyCsvPin('0'.repeat(64), {sha256: pin}), /CSV pin mismatch/);
  assert.throws(() => driver.verifyCsvPin(pin, {sha256: '0'.repeat(64)}), /CSV pin mismatch/);
});

test('R2d consumes the pinned RSEAM heights for all 180 ports', () => {
  assert.equal(typeof driver.seamInputs, 'function');
  const {sidecar, ports} = driver.seamInputs();
  assert.equal(sidecar.schema, 'hp.ring.seam-heights/1');
  assert.equal(ports.length, 180);
  assert.equal(sha(fs.readFileSync(new URL('content/cityx/ring_a/se/seams.json', root))), sidecar.sources.seamsSha256);
  assert.equal(sha(fs.readFileSync(new URL('tools/gfx/ring_lib/surface.mjs', root))), sidecar.sources.surfaceSha256);
  assert.equal(sha(ports.map(p => p.id).sort().join('\n') + '\n').slice(0, 12), 'bdff1d637805');
  for (const p of ports) {
    const h = sidecar.ports[p.id];
    assert.equal(h.edgeId, p.edgeId);
    assert.ok(h.ok && h.dy <= sidecar.tolerance.heightM);
    assert.ok([h.a, h.b].every(s => Number.isFinite(s.y) && s.dxz <= sidecar.tolerance.endpointM &&
      ['road', 'alley', 'deck'].includes(s.ySource)));
  }
});

for (const [key, ways] of [
  ['16,4', [489509754, 489509757, 489509764, 627995367, 1008852109, 1008852110, 1008852111, 1008852112]],
  ['13,18', [384313746, 384313748]]
]) test(key + ' elevated decks', async () => {
  const {ringTerrain, ringSurfaceCell, sampleSurfaceY, RING_SEAM_TOLERANCE} =
    await import('../tools/gfx/ring_lib/surface.mjs');
  const terrain = ringTerrain(), result = await ringSurfaceCell({key, terrain, haloM: 60});
  assert.ok(result.cell, 'RSURF missing elevated surface ' + key);
  assert.deepEqual(result.unsupported, []);
  const expected = read('tools/data/ring/bridges.json').bridges.filter(b => b.sectors.includes(key));
  assert.deepEqual(expected.map(b => b.id).sort((a, b) => a - b), [...ways].sort((a, b) => a - b));
  const [ix, iz] = key.split(',').map(Number);
  for (const bridge of expected) {
    const decks = result.diagnostics.decks.filter(d => d.wayId === bridge.id);
    assert.ok(decks.length, 'RSURF missing deck way ' + bridge.id);
    assert.ok(decks.every(d => d.kind === 'elevated' && d.layer === bridge.layer));
    const points = decks.flatMap(d => d.pts);
    assert.ok(points.length && points.every(p => p.every(Number.isFinite)));
    assert.ok(points.every(([x, z, y]) => y > terrain.height(x, z)), 'RSURF deck below terrain ' + bridge.id);
    const inside = points.filter(([x, z]) => x >= ix * 450 && x <= (ix + 1) * 450 && z >= iz * 450 && z <= (iz + 1) * 450);
    // A stacked deck query returns the topmost layer. Each listed way must
    // still have at least one actual hit on its own emitted surface.
    assert.ok(inside.some(([x, z, y]) => {
      const hit = sampleSurfaceY(result.cell, x, z, {kind: 'deck'});
      return Number.isFinite(hit) && Math.abs(hit - y) <= RING_SEAM_TOLERANCE.heightM;
    }), 'RSURF no retained deck hit way ' + bridge.id);
  }
});

test('R2d index records complete bridge, seam and inactive candidate handoffs', () => {
  const sector = readSector();
  assert.ok(sector, 'R2d sector index missing');
  assert.equal(Object.keys(sector.cells).length, 262);
  assert.equal(new Set(Object.values(sector.cells).flatMap(c => c.bridges)).size, 81);
  assert.equal(new Set(Object.values(sector.cells).flatMap(c => c.elevatedWays)).size, 13);
  for (const c of Object.values(sector.cells)) {
    assert.equal(c.empty, c.sourceRecords === 0);
    assert.equal(c.roadOverWater, 0);
    for (const k of ['G1', 'G2', 'W1', 'W2SS']) assert.equal(c.audit[k], 0);
  }
  for (const name of ['csv', 'tool', 'surface', 'se', 'seams']) assert.match(sector.sources[name], /^[a-f0-9]{64}$/);
  assert.match(sector.manifestSha256, /^[a-f0-9]{64}$/);
  assert.ok(sector.inventory.some(f => f.path === 'graph.json.gz'));
  assert.ok(sector.inventory.some(f => f.path === 'water.json.gz'));
  const seams = read('content/cityx/ring_b/se/seams.json');
  assert.equal(seams.ports.length, 180);
  assert.equal(seams.reverseObligations.length, 180);
  assert.ok(seams.ports.every(p => p.ok));
  assert.ok(seams.portsForR2e.some(p => p.toOwner === 'R2b'));
  assert.ok(seams.portsForR2e.some(p => p.toOwner === 'R2c'));
  assert.ok(seams.portsForR2e.some(p => p.kind === 'outer10km'));
  const rows = read('content/cityx/ring_b/se/rows.proposed.json');
  assert.equal(rows.active, false);
  assert.equal(rows.candidatesOnly, true);
  assert.ok(rows.entries.every(r => r.active === false && own.includes(r.key)));
  assert.ok(rows.entries.every(r => !Object.hasOwn(r, 'near')), 'locality display labels stay with R2e source review');
});

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ring-b-se-test-'));
after(() => fs.rmSync(temp, {recursive: true, force: true}));
let fixturePromise;
async function fixture() {
  assert.equal(typeof driver.buildCell, 'function');
  return fixturePromise ??= (async () => {
    const {ringTerrain} = await import('../tools/gfx/ring_lib/surface.mjs');
    const {makeRecord} = await import('../tools/data/ring_buildings.mjs');
    const {frontage} = await import('../js/gfx/kits/signature.js');
    const terrain = ringTerrain(), key = '13,4';
    const row = makeRecord({id: 'ring-b-hermetic-house', seed16: 1,
      footprint: [[6050,1900],[6055,1900],[6055,1912],[6050,1912]], height: 7, floors: 2, tags: {}},
    sectors.find(s => s.key === key), terrain.env);
    Object.assign(row, {cells: [key], eligibleRing: true, sourceExact: true,
      sourceId: row.id, sourceGeometrySha256: sha(JSON.stringify(row.footprint)),
      groundHeight: Math.max(...row.footprint.map(p => terrain.height(...p)))}, frontage(row, terrain.env.roads));
    const rowsDir = path.join(temp, 'rows'), contextDir = path.join(temp, 'contexts'), out = path.join(temp, 'out');
    fs.mkdirSync(rowsDir); fs.mkdirSync(contextDir);
    fs.writeFileSync(path.join(rowsDir, key + '.ndjson'), JSON.stringify(row) + '\n');
    const result = await driver.buildCell(key, {rowsDir, contextDir, out}, terrain);
    return {result, out, dir: path.join(out, 'cells', key), key};
  })();
}

test('R2d shared surface path emits deep-valid finite ground and roads with bridge 240892516', async () => {
  const {result, dir, key} = await fixture();
  assert.equal(typeof driver.validateCell, 'function');
  const {cell, manifest, validation} = driver.validateCell(dir, key);
  assert.equal(manifest.schema, 'hp.gfx.cityx/1');
  assert.deepEqual(validation.errors, []);
  assert.equal(cell.buildings.length, 1);
  assert.ok(cell.meshes.ground && cell.meshes.roads);
  assert.ok(result.entry.bridges.includes(240892516));
  assert.equal(result.entry.roadOverWater, 0);
  assert.equal(result.entry.sourceRecords, 1);
  for (const p of ['T3', 'T2', 'T2M', 'T1', 'T0'])
    for (const metric of ['calls', 'tris', 'geometryBytes']) assert.ok(Number.isFinite(result.entry.profiles[p][metric]));
  const surface = JSON.parse(fs.readFileSync(path.join(dir, 'surface.json')));
  assert.ok(surface.diagnostics.decks.some(d => d.wayId === 240892516));
  assert.ok(surface.diagnostics.decks.every(d => d.pts.every(p => p.every(Number.isFinite))));
});

test('R2d checkpoint verifies complete cell contents and rejects tampering', async () => {
  const {result, out, dir} = await fixture();
  assert.equal(typeof driver.reusableCell, 'function');
  assert.ok(driver.reusableCell(out, result.entry));
  const bad = {...result.entry, files: result.entry.files.map((f, i) => i ? f : {...f, sha256Raw: '0'.repeat(64)})};
  assert.equal(driver.reusableCell(out, bad), false);
  const name = result.entry.files.find(f => f.path.endsWith('.json.gz')).path;
  const raw = fs.readFileSync(path.join(dir, name));
  assert.equal(sha(gunzipSync(raw).toString('utf8').replaceAll('\r\n', '\n')),
    result.entry.files.find(f => f.path === name).sha256Raw);
});

test('R2d shared CSV decoder rejects malformed geometry rows', async () => {
  const {parseRow} = await import('../tools/data/ring_buildings.mjs');
  const fields = Array(13).fill(''); fields[0] = 'invalid-row'; fields[12] = 'not-a-polygon';
  assert.equal(parseRow(fields), null);
  fields[12] = 'POLYGON ((106.7 20.8, 106.701 20.801))';
  assert.equal(parseRow(fields), null);
});

test('R2d has no runtime or server import/fetch reference', () => {
  const hits = [];
  for (const folder of ['js', 'server']) {
    const base = new URL(folder + '/', root);
    for (const file of fs.readdirSync(base, {recursive: true})) {
      if (!/\.[cm]?js$/.test(file) || file.includes('node_modules')) continue;
      if (/content\/cityx\/ring_b(?:\/|\b)/.test(fs.readFileSync(new URL(file, base), 'utf8'))) hits.push(folder + '/' + file);
    }
  }
  assert.deepEqual(hits, []);
});
