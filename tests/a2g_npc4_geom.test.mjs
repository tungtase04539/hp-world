import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { skinnedBox } from './fixtures/a2g/skinned_box.mjs';
import { envSkip } from './helpers/env_gate.mjs';
import { readGlb, writeGlb, imageBytes } from '../tools/lib/glb_io.mjs';
import { topology, measureGlb, textureIdentity, accessorData, simplifyVariant, packGeometry, rigIdentity, geometryFailures, assemble, encodeAccessor, anatomyRegions, rebuildGeometry, sliverFaces } from '../tools/npc4_lite_geom.mjs';
import { checkSkinning, assertHeadDistance, nearestDistances, distanceSummary, prepareSkin, posedVertices } from '../tools/npc4_skin_check.mjs';

const packer = process.env.GLTFPACK_MODULE ?? '/work/attach/A2G-in/gltfpack/library.js';
const packSkip = envSkip('A2G_GLTFPACK', { missing: fs.existsSync(packer) && fs.existsSync(path.join(path.dirname(packer), 'library.wasm')) ? [] : ['gltfpack 1.3 library.js/WASM'], owner: 'A2G', hint: 'Set GLTFPACK_MODULE to the supplied gltfpack library.js; no encoder is vendored.' });

test('A2G welds position seams and detects the deliberate triangular hole', async () => {
  const closed = await measureGlb(skinnedBox()), hole = await measureGlb(skinnedBox({ hole: true }));
  assert.equal(closed.triangles, 192); assert.equal(closed.vertices, 150);
  assert.equal(closed.weldedVertices, 98); assert.equal(closed.openEdges, 0);
  assert.equal(hole.triangles, 191); assert.equal(hole.openEdges, 3);
  assert.equal(hole.nonManifoldEdges, 0); assert.equal(hole.degenerateTriangles, 0);
});

test('A2G weld uses Euclidean tolerance across hash cells; separates distant splits', () => {
  const p = [0, 0, 0, 1, 0, 0, 0, 1, 0, .000001, 0, 0, 1, 0, 0, 1, 1, 0];
  const idx = [0, 1, 2, 3, 5, 4];
  assert.equal(topology(p, idx).openEdges, 4);
  p[9] = .001; assert.equal(topology(p, idx).openEdges, 6);
  assert.throws(() => topology(p, [0, 1, 9]), /bounds/);
  assert.throws(() => topology(p, idx, NaN), /tolerance/);
});

test('A2G counts non-manifold incidence and both repeated-index and collinear degenerates', () => {
  const p = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 2, 0, 0];
  const m = topology(p, [0, 1, 2, 1, 0, 3, 0, 1, 4, 0, 0, 1, 0, 1, 5]);
  assert.equal(m.nonManifoldEdges, 1); assert.equal(m.degenerateTriangles, 2);
  assert.equal(m.openEdges, 6);
});

test('A2G texture identity checks image bytes and complete material/sampler/order contracts', () => {
  const source = skinnedBox(), copy = readGlb(writeGlb(assemble(source, source, new Map())));
  assert.equal(textureIdentity(source, copy).length, 1);
  const mutated = readGlb(writeGlb(copy)); imageBytes(mutated, 0)[10] ^= 1;
  assert.throws(() => textureIdentity(source, mutated), /bytes changed/);
  for (const key of ['materials', 'samplers', 'textures']) {
    const changed = { ...copy, json: structuredClone(copy.json) }; changed.json[key][0].name = 'changed';
    assert.throws(() => textureIdentity(source, changed), /contract changed/);
  }
});

test('A2G sparse morph decoding and full rig assembly preserve names, values and durations', async () => {
  const full = skinnedBox(), p = full.json.meshes[0].primitives[0];
  const values = await accessorData(full, p.targets[0].POSITION);
  assert.equal(values.length, 450); assert.equal(values[0], Math.fround(.025)); assert.equal(values.slice(1).some(v => v !== 0), false);
  const copy = assemble(full, full, new Map());
  const rig = await rigIdentity(full, copy);
  assert.deepEqual(rig.animations, [{ name: 'Idle', duration: 2 }, { name: 'Walk', duration: 2 }]);
  copy.json.skins[0].joints.reverse(); await assert.rejects(rigIdentity(full, copy), /Rig contract/);
});

test('A2G rejects excess holes, non-manifold edges, degenerates, triangles and bytes without rounding slack', () => {
  const full = { openEdges: 4, nonManifoldEdges: 2 }, lite = { triangles: 1850 };
  const good = { openEdges: 4, nonManifoldEdges: 2, degenerateTriangles: 0, triangles: 1942 };
  assert.deepEqual(geometryFailures(full, lite, good, 100, 110), []);
  assert.deepEqual(geometryFailures(full, lite, { ...good, openEdges: 5, nonManifoldEdges: 3, degenerateTriangles: 1, triangles: 1943 }, 100, 111), ['open edges', 'non-manifold edges', 'degenerate triangles', 'triangle budget', 'byte budget']);
});

test('A2G simplification/packing preserve hole borders, seams, skin, sparse morphs and texture bytes', { skip: packSkip }, async () => {
  const full = skinnedBox({ hole: true }), before = await measureGlb(full);
  const r = await simplifyVariant(full, full, { ratio: .6, error: .1 });
  assert.ok(r.topology.triangles < before.triangles);
  assert.equal(r.topology.openEdges, before.openEdges);
  assert.equal(r.topology.nonManifoldEdges, 0); assert.equal(r.topology.degenerateTriangles, 0);
  const packed = await packGeometry(r.output), after = await measureGlb(packed);
  assert.equal(after.openEdges, 3); assert.equal(after.triangles, r.topology.triangles);
  assert.ok(packed.json.extensionsRequired.includes('EXT_meshopt_compression'));
  assert.ok(after.vertices > after.weldedVertices, 'attribute seams remain split');
  const borders = async g => {
    const p = g.json.meshes[0].primitives[0], pos = await accessorData(g, p.attributes.POSITION);
    const t = topology(pos, await accessorData(g, p.indices));
    return [...t.edges.values()].filter(e => e.faces.length === 1).map(e => e.vertices
      .map(i => Array.from(pos.slice(i * 3, i * 3 + 3)).join(',')).sort().join('|')).sort();
  };
  assert.deepEqual(await borders(packed), await borders(full), 'actual hole perimeter positions stay locked');
  await rigIdentity(full, packed); textureIdentity(full, packed);
  assert.deepEqual(packed.json.meshes[0].extras.targetNames, ['Breathe']);
  const tupleSet = async g => {
    const p = g.json.meshes[0].primitives[0], ids = [p.attributes.POSITION, p.attributes.NORMAL, p.attributes.TANGENT, p.attributes.JOINTS_0, p.attributes.WEIGHTS_0, p.targets[0].POSITION], widths = [3, 3, 4, 4, 4, 3];
    const arrays = await Promise.all(ids.map(i => accessorData(g, i)));
    return new Set(Array.from({ length: arrays[0].length / 3 }, (_, i) => arrays.flatMap((a, k) => Array.from(a.slice(i * widths[k], (i + 1) * widths[k]))).join(',')));
  };
  const sourceTuples = await tupleSet(full);
  for (const tuple of await tupleSet(packed)) assert.ok(sourceTuples.has(tuple), 'skin and morph follow retained source vertex');
  assert.deepEqual(writeGlb(await packGeometry(r.output)), writeGlb(packed), 'deterministic encoder');
});

test('A2GF common head/neck + UV protection preserves every incident face and rejects an impossible cap', async () => {
  const fixture = skinnedBox(), fp = fixture.json.meshes[0].primitives[0];
  const uv = await accessorData(fixture, fp.attributes.TEXCOORD_0);
  for (let i = 0; i < uv.length / 2; i++) uv[i * 2] = uv[i * 2] / 8 + Math.floor(i / 25) / 6;
  const full = assemble(fixture, fixture, new Map([[fp.attributes.TEXCOORD_0, encodeAccessor(uv, 'VEC2', 5126)]]));
  const regions = await anatomyRegions(full), p = full.json.meshes[0].primitives[0];
  const pos = await accessorData(full, p.attributes.POSITION), ix = await accessorData(full, p.indices);
  assert.ok(regions.face.size > 0); assert.ok(regions.hairNeck.size > 0);
  assert.equal(regions.face.size + regions.hairNeck.size, regions.protect.size);
  for (let t = 0; t < ix.length; t += 3) if (Array.from(ix.slice(t, t + 3)).some(i => pos[i * 3 + 1] >= 1))
    assert.ok(regions.protect.has(t / 3), 'nose/chin/crown boundary cannot be simplified');
  const tiny = assemble(full, full, new Map([[p.indices, encodeAccessor(ix.slice(0, 6), 'SCALAR', 5123)]]));
  await assert.rejects(rebuildGeometry(full, tiny, { protect: regions.protect }), /Protected region alone exceeds triangle cap/);
});

test('A2GF sliver filter detects extreme aspect ratios without deleting source faces or ordinary skinny triangles', () => {
  const pos = [0, 0, 0, 1, 0, 0, .5, 1e-6, 0, .5, .05, 0];
  assert.deepEqual([...sliverFaces(pos, [0, 1, 2, 0, 1, 3])], [0]);
  assert.throws(() => sliverFaces(pos, [0, 1, 2], NaN), /Invalid sliver/);
});

test('A2GF head full→lite gate catches missing head vertices when lite→full is exactly zero', async () => {
  const full = skinnedBox(), p = full.json.meshes[0].primitives[0], replacements = new Map();
  const pos = await accessorData(full, p.attributes.POSITION), kept = [];
  for (let i = 0; i < pos.length / 3; i++) if (pos[i * 3 + 1] < 1) kept.push(i);
  for (const [semantic, index] of Object.entries(p.attributes)) {
    const a = full.json.accessors[index], values = await accessorData(full, index), width = { VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    replacements.set(index, encodeAccessor(kept.flatMap(i => Array.from(values.slice(i * width, (i + 1) * width))), a.type, a.componentType));
  }
  replacements.set(p.indices, encodeAccessor([0, 1, 2], 'SCALAR', 5123));
  const reduced = assemble(full, full, replacements), result = await checkSkinning(full, reduced);
  assert.equal(result.rows.length, 20); assert.equal(result.maxima.liteToFull, 0);
  assert.ok(result.maxima.fullToLite > 1); assert.ok(result.maxima.headFullToLite > 1);
  for (const row of result.rows) assert.throws(() => assertHeadDistance(row.headFullToLite), /Head full→lite/);
  assert.throws(() => assertHeadDistance({ count: 0, p95Pct: 0 }), /unmeasured/);
  assertHeadDistance({ count: 10, p95Pct: 1 });
  assert.throws(() => assertHeadDistance({ count: 10, p95Pct: 1.00001 }), /exceeds/);
});

test('A2GF animation sampling uses both clips, exact nearest neighbours and the independent rest height', async () => {
  const full = skinnedBox(), result = await checkSkinning(full, full), skin = await prepareSkin(full);
  assert.equal(result.height, 2); assert.equal(result.rows.length, 20);
  assert.deepEqual([...new Set(result.rows.map(r => r.clip))], ['Idle', 'Walk']);
  assert.deepEqual(result.maxima, { liteToFull: 0, fullToLite: 0, headFullToLite: 0, bodyFullToLite: 0 });
  assert.notDeepEqual(posedVertices(skin, skin.animations[0], 1), posedVertices(skin, skin.animations[1], 1));
  assert.deepEqual([...nearestDistances([0, 0, 0, 2, 0, 0], [1, 0, 0, 3, 0, 0])], [1, 1]);
  assert.equal(distanceSummary([0, 1, 2, 3, 4], 10).p95Pct, 40);
});
