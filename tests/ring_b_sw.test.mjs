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

// TASK 1's stop fixture: exercise the same shared cell path as R1c. Empty
// building input isolates surfaces; every full square still requires ground.
// The actual R0 bridge polyline is supplied without a local deck generator.
test('R2c shared ring-B fixture has full-square ground (owner R1c/XB8c1)', async t => {
  const {readRing} = await import('../tools/data/ring_common.mjs');
  const {resolveRingRegion} = await import('../tools/gfx/ring_regions.mjs');
  const {measureCell} = await import('../tools/gfx/ring_lib/cell.mjs');
  const {validateCityxGfx, decodeCityxDocument} = await import('../tools/gfx/cityx_schema.mjs');
  const ringData = fileURLToPath(new URL('tools/data/ring/', root));
  const bridge = readRing(ringData, 'bridges').bridges.find(b => b.id === 425523898);
  assert.ok(bridge?.sectors.includes('-14,10'), 'R0 bridge 425523898 crosses OWN -14,10');
  const edge = readRing(ringData, 'graph').edges.find(e => e.w === bridge.id);
  assert.ok(edge?.pts.length >= 2, 'R0 bridge has source graph polyline');
  const key = '-14,10';
  assert.ok(own.includes(key));
  const original = resolveRingRegion({ring: 'B', ringData});
  const region = {...original,
    roads: [...original.roads, {id: bridge.id, pts: edge.pts, c: edge.c, bridge: true, layer: bridge.layer}],
    owns(point, record) {
      return original.owns(point, record) && `${Math.floor(point[0] / 450)},${Math.floor(point[1] / 450)}` === key;
    },
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r2c-surface-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  await measureCell({key, rows: [], region, out: dir, retain: true});
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
  const checked = validateCityxGfx(manifest, {dir, deep: true});
  assert.deepEqual(checked.errors, [], 'fixture reaches deep-valid hp.gfx.cityx/1');
  assert.equal(checked.tiles, 1);
  assert.equal(manifest.tiles[0].key, key);
  const cell = decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, manifest.tiles[0].file)))));
  assert.ok(cell.meshes.ground,
    'R2c blocked by R1c/XB8c1: ring-B -14,10 has no full-square ground; shared cell path emits meshes=' + JSON.stringify(Object.keys(cell.meshes)));
});

test('R2c 6 km obligations have R1c recorded heights and tolerances (owner R1c)', () => {
  const owned = new Set(own);
  const seams = read('content/cityx/ring_a/sw/seams.json');
  const facing = seams.crossings.filter(p => p.kind === 'cell' && (owned.has(p.fromKey) || owned.has(p.toKey)));
  assert.equal(facing.length, 116, 'pinned R1c source ports facing OWN');
  const missing = facing.filter(p => !(Number.isFinite(p.height) || p.point?.length === 3 && Number.isFinite(p.point[2])));
  assert.equal(missing.length, 0,
    'R2c blocked by R1c: ' + missing.length + ' seam ports lack recorded height; first=' + missing[0]?.id);
  assert.ok(Object.keys(seams).some(k => /toler/i.test(k)), 'R2c blocked by R1c: recorded endpoint/height tolerances absent');
});
