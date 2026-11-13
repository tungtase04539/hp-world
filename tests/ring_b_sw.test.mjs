await import('./net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';

const root = new URL('../', import.meta.url);
const read = file => JSON.parse(fs.readFileSync(new URL(file, root)));
const sectors = read('tools/data/ring/sectors.json').sectors;
const own = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.rMin > 6000 && s.x < 0 && s.z >= 0)
  .sort((a, b) => a.z - b.z || a.x - b.x).map(s => s.key);
const indexURL = new URL('content/cityx/ring_b/sw/sector.json', root);
function readSector() {
  try { return JSON.parse(fs.readFileSync(indexURL)); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

test('R2c owns all 183 SW ring-B keys', () => {
  const sector = readSector();
  const missing = own.filter(k => !new Set(sector?.ownedKeys ?? []).has(k));
  assert.equal(missing.length, 0, 'R2c missing ' + missing.length + ' of 183 owned keys');
});

test('R2c ownership pin retains complete SW ring-B coverage without R1 overlap', () => {
  assert.equal(own.length, 183);
  assert.equal(new Set(own).size, 183);
  assert.equal(createHash('sha256').update(own.join('\n') + '\n').digest('hex'),
    '33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b');
  for (const quadrant of ['ne', 'nw', 'se', 'sw']) {
    const ringA = read('content/cityx/ring_a/' + quadrant + '/sector.json');
    assert.deepEqual(own.filter(k => ringA.ownedKeys.includes(k)), []);
  }
  const r1 = read('content/cityx/ring_a/sw/sector.json');
  const r1B = r1.ownedKeys.filter(k => r1.sourceRingByKey[k] === 'B');
  const expected = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.x < 0 && s.z >= 0).map(s => s.key);
  const union = new Set([...own, ...r1B]);
  assert.equal(union.size, 196);
  assert.deepEqual([...union].sort(), expected.sort());
});

// Hermetic RSURF fixture: no CSV, attachment, browser, or alternate deck path.
const surfaceURL = new URL('tools/gfx/ring_lib/surface.mjs', root);
async function surfaceApi() {
  try { return await import(surfaceURL.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === surfaceURL.href) return {};
    throw error;
  }
}
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

test('R2c RSURF -14,10 has deep-valid ground and finite deck 425523898', async t => {
  const api = await surfaceApi();
  assert.equal(typeof api.ringSurfaceCell, 'function', 'RSURF ringSurfaceCell export');
  assert.equal(typeof api.measureRingCell, 'function', 'RSURF measureRingCell export');
  const {resolveRingRegion} = await import('../tools/gfx/ring_regions.mjs');
  const {validateCityxGfx, decodeCityxDocument, decodeCityxBuffer} = await import('../tools/gfx/cityx_schema.mjs');
  const key = '-14,10';
  const r0 = read('tests/fixtures/ring_surface/r0.json');
  const terrain = api.ringTerrain({r0});
  const surface = await api.ringSurfaceCell({key, terrain, r0});
  assert.deepEqual(surface.unsupported, []);
  assert.ok(surface.cell?.meshes.ground);
  assert.ok(surface.cell?.meshes.roads);
  const original = resolveRingRegion({ring: 'B'});
  const region = {...original, owns(point, record) {
    return original.owns(point, record) && `${Math.floor(point[0] / 450)},${Math.floor(point[1] / 450)}` === key;
  }};
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r2c-surface-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  await api.measureRingCell({key, rows: [], region, out: dir, retain: true, surface});
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
  const checked = validateCityxGfx(manifest, {dir, deep: true});
  assert.deepEqual(checked.errors, [], 'fixture reaches deep-valid hp.gfx.cityx/1');
  assert.equal(checked.tiles, 1);
  assert.equal(manifest.tiles[0].key, key);
  const cell = decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, manifest.tiles[0].file)))));
  assert.ok(cell.meshes.ground);
  assert.ok(cell.meshes.roads);
  for (const [name, mesh] of Object.entries(cell.meshes)) for (const [attribute, packed] of Object.entries(mesh)) {
    assert.ok(decodeCityxBuffer(packed).every(Number.isFinite), `${name}.${attribute} finite`);
  }
  const deck = surface.diagnostics.decks.find(d => d.wayId === 425523898);
  assert.ok(deck, 'shared deck path retains R0 way 425523898');
  const points = deck.pts.filter(([x, z]) => x > -6300 && x < -5850 && z > 4500 && z < 4950);
  assert.ok(points.length > 0);
  for (const [x, z, y] of points) {
    const emittedY = api.sampleSurfaceY(cell, x, z, {kind: 'deck'});
    assert.ok(Number.isFinite(y) && Number.isFinite(emittedY));
    assert.ok(y > terrain.height(x, z), 'deck is above terrain');
    assert.ok(Math.abs(y - emittedY) <= api.RING_SEAM_TOLERANCE.heightM);
  }
});

test('R2c 6 km obligations pin RSEAM heights for all 116 facing ports', async () => {
  const {RING_SEAM_TOLERANCE} = await surfaceApi();
  assert.ok(RING_SEAM_TOLERANCE, 'RSURF tolerance export');
  const owned = new Set(own);
  const sidecar = read('content/cityx/ring_seam/sw.json');
  assert.equal(sidecar.schema, 'hp.ring.seam-heights/1');
  assert.equal(sidecar.sources.seamsSha256,
    sha(fs.readFileSync(new URL('content/cityx/ring_a/sw/seams.json', root))));
  assert.equal(sidecar.sources.seamsSha256, read('content/cityx/ring_a/sw/sector.json').inventories['seams.json']);
  assert.equal(sidecar.sources.surfaceSha256, sha(fs.readFileSync(surfaceURL)));
  assert.deepEqual(sidecar.host, []);
  assert.deepEqual(sidecar.tolerance, {
    endpointM: RING_SEAM_TOLERANCE.endpointM, heightM: RING_SEAM_TOLERANCE.heightM,
    source: 'tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE',
  });
  const facing = Object.values(sidecar.ports).filter(p => owned.has(p.a?.key) || owned.has(p.b?.key));
  assert.equal(facing.length, 116, 'RSEAM ports facing OWN in either direction');
  for (const p of facing) {
    assert.ok(p.ok, p.id);
    assert.ok(Number.isFinite(p.dy) && p.dy <= RING_SEAM_TOLERANCE.heightM);
    for (const side of [p.a, p.b]) {
      assert.ok(Number.isFinite(side.y));
      assert.ok(['road', 'alley', 'deck'].includes(side.ySource));
      assert.ok(Number.isFinite(side.dxz) && side.dxz <= RING_SEAM_TOLERANCE.endpointM);
      assert.equal(sidecar.cells[side.key].surfaceSha256, sidecar.sources.surfaceSha256);
    }
  }
});

// Minimal real-source counterexample to TASK 2: these full OWN squares extend
// past 10 km. Radius clipping would silently remove two of the required 37 ways.
test('R2c all 37 bridges require RSURF full squares including layer-2 ways', async () => {
  const api = await surfaceApi();
  assert.equal(typeof api.ringSurfaceCell, 'function', 'RSURF ringSurfaceCell export');
  const {readRing} = await import('../tools/data/ring_common.mjs');
  const ringData = fileURLToPath(new URL('tools/data/ring/', root));
  const bridges = readRing(ringData, 'bridges').bridges.filter(b => b.sectors.some(k => own.includes(k)));
  assert.equal(bridges.length, 37, 'complete R0 bridge census includes square fringes');
  const ids = [894916681, 894916682];
  const edges = readRing(ringData, 'graph').edges.filter(e => ids.includes(e.w));
  assert.deepEqual([...new Set(edges.map(e => e.w))].sort((a, b) => a - b), ids);
  const r0 = {roads: {roads: [], alleys: [], areas: []}, graph: {edges}, water: {polygons: []}, features: {landuse: [], poi: []}};
  for (const key of ['-1,22', '-2,22']) {
    assert.ok(own.includes(key), 'counterexample must be OWN');
    const result = await api.ringSurfaceCell({key, r0});
    assert.ok(result.cell?.meshes.ground && result.cell?.meshes.roads,
      'R2c blocked by RSURF: OWN ' + key + ' cannot render required layer-2 bridges ' +
      ids.join(',') + '; unsupported=' + JSON.stringify(result.unsupported));
  }
});

test('R2c remains inert with no js/server ring-B data imports', () => {
  const visit = dir => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const file = path.join(dir, e.name);
      if (e.isDirectory()) visit(file);
      else if (e.isFile() && /\.(?:[cm]?js|json|html|css)$/i.test(e.name)) {
        assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /ring_b[\\/]|ring_b_sw\.mjs|hp\.ring-b\.sector\//, file);
      }
    }
  };
  visit(fileURLToPath(new URL('js/', root)));
  visit(fileURLToPath(new URL('server/', root)));
});
