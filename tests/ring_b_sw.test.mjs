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

const surface = await import('../tools/gfx/ring_lib/surface.mjs');
const moduleURL = new URL('../tools/data/ring_b_sw.mjs', import.meta.url);
const driver = await import(moduleURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === moduleURL.href) return {};
  throw error;
});

test('R2c RSURF fixture has ground and real supported/elevated decks', async t => {
  const {resolveRingRegion} = await import('../tools/gfx/ring_regions.mjs');
  const {validateCityxGfx, decodeCityxDocument, decodeCityxBuffer} = await import('../tools/gfx/cityx_schema.mjs');
  const {readRing} = await import('../tools/data/ring_common.mjs');
  const {crossing} = await import('./fixtures/ring_surface_elevated/oracle.mjs');
  const terrain = surface.ringTerrain(), graph = readRing('tools/data/ring', 'graph').edges;
  for (const key of ['-14,10', '-2,22']) {
    const built = await surface.ringSurfaceCell({key, terrain});
    assert.ok(built.cell, 'RSURF missing surface ' + key);
    assert.deepEqual(built.unsupported, []);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r2c-surface-'));
    t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
    await surface.measureRingCell({key, rows: [], region: resolveRingRegion({ring: 'B'}), out: dir, retain: true, surface: built});
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
    assert.deepEqual(validateCityxGfx(manifest, {dir, deep: true}).errors, []);
    const cell = decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, manifest.tiles[0].file)))));
    assert.ok(cell.meshes.ground && cell.meshes.roads);
    for (const mesh of Object.values(cell.meshes)) for (const v of Object.values(mesh))
      if (v?.type) assert.ok(decodeCityxBuffer(v).every(Number.isFinite));
    const ways = key === '-14,10' ? [425523898] : [894916681, 894916682];
    for (const wayId of ways) {
      const deck = built.diagnostics.decks.find(d => d.wayId === wayId);
      assert.ok(deck, 'missing real R0 deck ' + wayId);
      assert.ok(deck.pts.every(p => p.length === 3 && p.every(Number.isFinite)));
      const interior = deck.pts.filter(([x,z]) => `${Math.floor(x / 450)},${Math.floor(z / 450)}` === key);
      assert.ok(interior.length && interior.some(([x,z,y]) => y > terrain.height(x,z)));
      for (const [x,z,y] of interior) {
        const sampled = surface.sampleSurfaceY(cell, x, z, {kind: 'deck'});
        assert.ok(Number.isFinite(sampled), 'deck ray ' + wayId);
        assert.ok(sampled >= y - surface.RING_SEAM_TOLERANCE.heightM);
      }
      if (key === '-2,22') {
        assert.equal(deck.kind, 'elevated'); assert.equal(deck.layer, 2);
        const e = graph.find(e => e.w === wayId), roads = graph.filter(e => e.w === 893200190), hits = [];
        for (let i = 1; i < e.pts.length; i++) for (const r of roads) for (let j = 1; j < r.pts.length; j++) {
          const hit = crossing(e.pts[i-1], e.pts[i], r.pts[j-1], r.pts[j]); if (hit) hits.push(hit.p);
        }
        assert.ok(hits.length);
        for (const point of hits) {
          const low = surface.sampleSurfaceY(cell, ...point, {kind: 'road'});
          const high = surface.sampleSurfaceY(cell, ...point, {kind: 'deck'});
          assert.ok(Number.isFinite(low) && Number.isFinite(high));
          assert.ok(high - low >= surface.RING_DECK_RULE.clearM - surface.RING_SEAM_TOLERANCE.heightM);
        }
      }
    }
  }
});

test('R2c reads 116 finite RSEAM heights pinned to the current surface', () => {
  const side = read('content/cityx/ring_seam/sw.json'), owned = new Set(own);
  const sha = file => createHash('sha256').update(fs.readFileSync(new URL(file, root))).digest('hex');
  assert.equal(side.sources.seamsSha256, sha('content/cityx/ring_a/sw/seams.json'));
  assert.equal(side.sources.surfaceSha256, sha('tools/gfx/ring_lib/surface.mjs'));
  assert.deepEqual(side.host, []);
  assert.equal(side.tolerance.heightM, surface.RING_SEAM_TOLERANCE.heightM);
  assert.equal(side.tolerance.endpointM, surface.RING_SEAM_TOLERANCE.endpointM);
  const facing = Object.values(side.ports).filter(p => owned.has(p.a?.key) || owned.has(p.b?.key));
  assert.equal(facing.length, 116);
  for (const p of facing) {
    assert.ok(p.ok && Number.isFinite(p.dy) && p.dy <= surface.RING_SEAM_TOLERANCE.heightM);
    for (const s of [p.a, p.b]) {
      assert.ok(Number.isFinite(s.y) && ['road', 'alley', 'deck'].includes(s.ySource));
      assert.ok(Number.isFinite(s.dxz) && s.dxz <= surface.RING_SEAM_TOLERANCE.endpointM);
      assert.equal(side.cells[s.key].surfaceSha256, side.sources.surfaceSha256);
    }
  }
});

test('R2c index is complete, finite, source-pinned and bounded', () => {
  assert.equal(typeof driver.validateRingBIndex, 'function');
  const sector = readSector(); assert.ok(sector);
  assert.equal(driver.validateRingBIndex(sector), true);
  assert.equal(sector.schema, 'hp.ring-b.sector/1');
  assert.equal(sector.costs.claim, 'none');
  assert.equal(sector.status, 'complete');
  const dir = fileURLToPath(new URL('content/cityx/ring_b/sw/', root));
  const files = fs.readdirSync(dir);
  assert.deepEqual(files.sort(), ['rows.proposed.json', 'seams.json', 'sector.json']);
  assert.ok(files.reduce((n,f) => n + fs.statSync(path.join(dir,f)).size, 0) <= 4 * 1024 ** 2);
  const seam = read('content/cityx/ring_b/sw/seams.json');
  assert.equal(seam.ports6k.length, 116);
  assert.ok(seam.ports6k.every(p => p.ok && Number.isFinite(p.y) && Number.isFinite(p.r1Y)));
  assert.equal(seam.sources.sidecarSha256, sector.sources.sidecarSha256);
  const digest = p => createHash('sha256').update(fs.readFileSync(new URL(p,root),'utf8').replace(/\r\n/g,'\n')).digest('hex');
  assert.equal(seam.sources.sidecarSha256, digest('content/cityx/ring_seam/sw.json'));
  assert.equal(seam.sources.seamsSha256, read('content/cityx/ring_seam/sw.json').sources.seamsSha256);
  for (const file of ['seams.json','rows.proposed.json']) {
    assert.equal(sector.inventory.find(f => f.path === file).sha256Raw, digest('content/cityx/ring_b/sw/'+file));
  }
  assert.equal(sector.manifest.sha256Raw, sector.inventory.find(f => f.path === 'manifest.json').sha256Raw);
  const sourcePorts = new Map(read('content/cityx/ring_a/sw/seams.json').crossings.map(p => [p.id,p]));
  for (const p of seam.ports6k) {
    const source = sourcePorts.get(p.id);
    const way = source.roadId ?? Number(source.edgeId.split(':')[0]);
    assert.equal(p.wayId, way); assert.equal(p.reverse.wayId, way);
    assert.equal(p.reverse.fromKey, p.ownKey); assert.equal(p.reverse.toKey, p.r1Key);
  }
  for (const way of [894916681, 894916682]) {
    const bridge = sector.bridges.ways.find(b => b.wayId === way);
    assert.equal(bridge.layer, 2); assert.equal(bridge.name, 'Cầu Đa Độ'); assert.equal(bridge.rendered, true);
  }
  const rows = read('content/cityx/ring_b/sw/rows.proposed.json');
  assert.equal(rows.candidatesOnly, true); assert.equal(rows.active, false);
});

test('R2c rejects a bad ownership digest and malformed CSV-derived row', () => {
  assert.equal(typeof driver.validateRingBIndex, 'function');
  const sector = readSector(); assert.ok(sector);
  assert.throws(() => driver.validateRingBIndex({...sector, ownedKeySha256: '0'.repeat(64)}), /owned.*sha|ownership.*digest/i);
  assert.equal(typeof driver.validateRingBRow, 'function');
  assert.throws(() => driver.validateRingBRow({id:'bad', cells:['-14,10'], footprint:[[0,0],[1,NaN],[2,2]]}), /row|finite|source/i);
  assert.equal(typeof driver.buildRingBSector, 'function');
});

test('R2c rejects changed raw CSV before partitioning or writing a payload', async t => {
  assert.equal(typeof driver.buildRingBSector, 'function');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r2c-bad-csv-'));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const csv = path.join(dir,'bad.csv'), out = path.join(dir,'out');
  fs.writeFileSync(csv, 'id,geometry\nbad,NaN\n');
  await assert.rejects(driver.buildRingBSector({csv,out:fileURLToPath(new URL('content/cityx/ring_b/sw/',root))}), /external, disjoint output required/);
  await assert.rejects(driver.buildRingBSector({csv,out}), /CSV SHA mismatch/);
  assert.equal(fs.existsSync(out), false);
});

test('R2c stable source IDs and runtime isolation remain explicit', () => {
  const sector = readSector(); assert.ok(sector);
  for (const cell of Object.values(sector.cells)) {
    assert.match(cell.idsSha256, /^[a-f0-9]{64}$/);
    assert.equal(cell.foreignOwners, 0); assert.ok(cell.ground);
  }
  const visit = dir => { for (const e of fs.readdirSync(dir, {withFileTypes:true})) {
    const p = path.join(dir,e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') visit(p); }
    else if (/\.(?:m?js|json|html)$/.test(e.name)) assert.doesNotMatch(fs.readFileSync(p,'utf8'), /content\/cityx\/ring_b|ring_b_sw|hp\.ring-b\.sector/);
  }};
  visit(fileURLToPath(new URL('js/', root))); visit(fileURLToPath(new URL('server/', root)));
});
