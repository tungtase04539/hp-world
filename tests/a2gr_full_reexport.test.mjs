import test from 'node:test';
import assert from 'node:assert/strict';
import { skinnedBox } from './fixtures/a2g/skinned_box.mjs';
import { fitSourceTransform, normaliseInfluences, surfaceIndex, smoothNormals, regenerateTangents,
  headSplits, skinMetrics, meshArrays, replaceMesh, fullFailures, transferRigWeights, refineFace } from '../tools/npc4_full_reexport.mjs';
import { measureGlb, rigIdentity, textureIdentity } from '../tools/npc4_lite_geom.mjs';
import { packGeometry } from '../tools/npc4_lite_geom.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { envSkip } from './helpers/env_gate.mjs';

const packer = process.env.GLTFPACK_MODULE;
const packSkip = envSkip('A2GR_GLTFPACK', { missing: packer && fs.existsSync(packer) && fs.existsSync(path.join(path.dirname(packer), 'library.wasm')) ? [] : ['GLTFPACK_MODULE with library.wasm'], owner: 'A2GR', hint: 'Use the supplied gltfpack build; synthetic math tests run without the encoder.' });

test('A2GR fits source corners and refuses atlas aliases, changed topology and non-uniform alignment', async () => {
  const mesh = await meshArrays({ ...skinnedBox(), json: (() => { const j = structuredClone(skinnedBox().json); delete j.meshes[0].primitives[0].targets; return j; })() });
  const transformed = structuredClone(mesh);
  transformed.attrs.POSITION = mesh.attrs.POSITION.map((v, i) => 2 * v + [1, 3, -2][i % 3]);
  const fit = fitSourceTransform(mesh, transformed);
  assert.deepEqual(fit.scale, [2, 2, 2]); assert.deepEqual(fit.offset, [1, 3, -2]); assert.equal(fit.maxResidual, 0);
  const bad = structuredClone(transformed); bad.attrs.TEXCOORD_0[0] += .01;
  assert.throws(() => fitSourceTransform(mesh, bad), /UV/);
  bad.attrs.TEXCOORD_0 = mesh.attrs.TEXCOORD_0; bad.indices.pop();
  assert.throws(() => fitSourceTransform(mesh, bad), /topology/);
  const stretched = structuredClone(mesh); stretched.attrs.POSITION = stretched.attrs.POSITION.map((x, i) => x * (i % 3 === 1 ? 2 : 1));
  assert.throws(() => fitSourceTransform(mesh, stretched), /uniform/);
});

test('A2GR closest-surface transfer uses barycentrics, not nearest source vertices', () => {
  const surface = surfaceIndex([0, 0, 0, 2, 0, 0, 0, 2, 0], [0, 1, 2], [0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const result = surface.nearest([.5, .5, .2]);
  assert.deepEqual(result.point, [.5, .5, 0]); assert.deepEqual(result.barycentric, [.5, .25, .25]);
  assert.deepEqual(result.normal, [0, 0, 1]); assert.equal(result.distance, .2);
  assert.deepEqual(surface.nearest([3, 0, 0]).point, [2, 0, 0]);
  assert.throws(() => surfaceIndex([0, 0, 0, 2, 0, 0, 0, 2, 0], [0, 1, 2], [], 3), /Empty/);
});

test('A2GR merges and normalises at most four influences and rejects zero/invalid weights', () => {
  const result = normaliseInfluences([[5, 2], [1, 3], [5, 1], [3, 2], [4, 1], [2, 1]], 6);
  assert.deepEqual(result.joints, [1, 5, 3, 2]);
  assert.ok(Math.abs(result.weights.reduce((a, b) => a + b, 0) - 1) < 1e-6);
  assert.throws(() => normaliseInfluences([[0, 0]], 1), /Unweighted/);
  assert.throws(() => normaliseInfluences([[6, 1]], 6), /Invalid/);
  assert.throws(() => normaliseInfluences([[0, -1]], 1), /Invalid/);
  assert.throws(() => normaliseInfluences([[0, NaN]], 1), /Invalid/);
});

function twoFaces(degrees) {
  const a = degrees * Math.PI / 180;
  return { attrs: { POSITION: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, -Math.cos(a), Math.sin(a), 1, 0, 0],
    NORMAL: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, Math.sin(a), Math.cos(a), 0, Math.sin(a), Math.cos(a), 0, Math.sin(a), Math.cos(a)],
    TEXCOORD_0: [0, 0, 1, 0, 0, 1, .5, .5, .5, 1, 1, .5], TANGENT: Array(24).fill(0) }, indices: [0, 1, 2, 3, 4, 5] };
}

test('A2GR angle-weighted normals smooth a false 45-degree UV split but preserve a 90-degree crease', () => {
  const soft = twoFaces(45), mask = new Uint8Array(6).fill(1);
  assert.equal(headSplits(soft, mask), 2);
  const smoothed = smoothNormals(soft).mesh;
  assert.equal(headSplits(smoothed, new Uint8Array(smoothed.attrs.POSITION.length / 3).fill(1)), 0);
  assert.deepEqual(smoothed.attrs.TEXCOORD_0, soft.attrs.TEXCOORD_0);
  const hard = smoothNormals(twoFaces(90)).mesh;
  assert.equal(headSplits(hard, new Uint8Array(hard.attrs.POSITION.length / 3).fill(1)), 2);
  regenerateTangents(smoothed);
  for (let i = 0; i < smoothed.attrs.TANGENT.length; i += 4) {
    const n = smoothed.attrs.NORMAL.slice(i / 4 * 3, i / 4 * 3 + 3), t = smoothed.attrs.TANGENT.slice(i, i + 3);
    assert.ok(Math.abs(Math.hypot(...t) - 1) < 1e-6);
    assert.ok(Math.abs(n.reduce((s, x, k) => s + x * t[k], 0)) < 1e-6);
  }
});

test('A2GR source rig names remap correctly; geometry-only assembly preserves texture and complete runtime rig', async () => {
  const g = skinnedBox(); delete g.json.meshes[0].primitives[0].targets;
  const original = await meshArrays(g), raw = structuredClone(original), other = structuredClone(g.json);
  other.skins[0].joints.reverse(); raw.attrs.JOINTS_0 = raw.attrs.JOINTS_0.map(j => 1 - j);
  const mesh = structuredClone(original); transferRigWeights(raw, other, mesh, g.json);
  assert.equal(skinMetrics(mesh, 2).unweighted, 0);
  const copy = replaceMesh(g, regenerateTangents(smoothNormals(mesh).mesh));
  await rigIdentity(g, copy); textureIdentity(g, copy);
  const before = await measureGlb(g), after = await measureGlb(copy);
  for (const key of ['triangles', 'openEdges', 'nonManifoldEdges']) assert.equal(after[key], before[key]);
  const invalid = structuredClone(mesh); invalid.attrs.WEIGHTS_0.fill(0);
  assert.throws(() => skinMetrics(invalid, 2), /normalised/);
});

test('A2GR strict gates reject a one-edge regression, insufficient split reduction and fractional budget overflow', async () => {
  const before = { triangles: 100, openEdges: 4 }, after = { triangles: 110, openEdges: 4, degenerateTriangles: 0 };
  assert.deepEqual(await fullFailures(before, after, 1000, 1100, 10, 3), []);
  assert.deepEqual(await fullFailures(before, { ...after, openEdges: 5, triangles: 111, degenerateTriangles: 1 }, 1000, 1101, 10, 4),
    ['open edges', 'degenerate triangles', 'triangle budget', 'byte budget', 'head normal splits']);
});

test('A2GR face refinement preserves UV charts, boundary edges and top-four skin while inserting source detail', async () => {
  const g = skinnedBox(); delete g.json.meshes[0].primitives[0].targets;
  const mesh = await meshArrays(g), before = await measureGlb(g), count = mesh.attrs.POSITION.length / 3;
  const surface = { nearest(p) { return { point: [p[0], p[1], p[2] + .001], normal: [0, 0, 1], distance: .001 }; } };
  const result = refineFace(mesh, new Uint8Array(count).fill(1), surface, 3);
  assert.equal(result.inserted.length, 3); assert.equal(mesh.indices.length / 3, before.triangles + 6);
  assert.equal(result.stencils.length, count + 3);
  for (const row of result.inserted) {
    const stencil = result.stencils[row.vertex];
    assert.equal(stencil.length, 3);
    const expected = stencil.reduce((s, [i, w]) => s + mesh.attrs.TEXCOORD_0[i * 2] * w, 0);
    assert.equal(mesh.attrs.TEXCOORD_0[row.vertex * 2], expected);
  }
  assert.equal((await measureGlb(replaceMesh(g, mesh))).openEdges, before.openEdges);
  assert.equal(skinMetrics(mesh, 2).unweighted, 0);
});

test('A2GR real meshopt round trip keeps refined UV/skin, every rig accessor and exact image payload', { skip: packSkip }, async () => {
  const g = skinnedBox(); delete g.json.meshes[0].primitives[0].targets;
  const mesh = await meshArrays(g), surface = { nearest(p) { return { point: [p[0], p[1], p[2] + .001], normal: [0, 0, 1], distance: .001 }; } };
  refineFace(mesh, new Uint8Array(mesh.attrs.POSITION.length / 3).fill(1), surface, 2);
  const dense = replaceMesh(g, regenerateTangents(smoothNormals(mesh).mesh)), packed = await packGeometry(dense);
  assert.ok(packed.json.extensionsRequired.includes('EXT_meshopt_compression'));
  await rigIdentity(g, packed); textureIdentity(g, packed);
  assert.equal(skinMetrics(await meshArrays(packed), 2).unweighted, 0);
  const unpacked = replaceMesh(packed, await meshArrays(packed));
  assert.ok(!unpacked.json.extensionsRequired?.includes('EXT_meshopt_compression'));
  assert.deepEqual(await meshArrays(unpacked), await meshArrays(packed));
  assert.deepEqual(await measureGlb(unpacked), await measureGlb(packed));
});
