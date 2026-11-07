#!/usr/bin/env node
// A2GR. Offline Meshy remesh/rig + generate surface, with the pinned runtime rig.
// No image codec, network client, animation resampling or runtime mutation.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { BufferGeometry, BufferAttribute, Triangle, Vector3 } from '../lib/three.core.js';
import { readGlb, writeGlb } from './lib/glb_io.mjs';
import { sha256 } from './npc4_lite_rebuild.mjs';
import { accessorData, topology, assemble, encodeAccessor, packGeometry, rigIdentity,
  textureIdentity, anatomyRegions, headVertexMask, rebuildGeometry, simplifyVariant,
  protectJunctions, measureGlb } from './npc4_lite_geom.mjs';
import { checkSkinning, assertHeadDistance } from './npc4_skin_check.mjs';

const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const unit = v => { const n = Math.hypot(...v); if (!(n > 1e-15)) throw new Error('Undefined normal'); return v.map(x => x / n); };
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const sub = (a, b) => a.map((v, k) => v - b[k]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (p, i) => Array.from(p.slice(i * 3, i * 3 + 3));

export async function meshArrays(g) {
  if (g.json.meshes?.length !== 1 || g.json.meshes[0].primitives.length !== 1) throw new Error('Expected one NPC4 primitive');
  const p = g.json.meshes[0].primitives[0];
  if ((p.mode ?? 4) !== 4 || p.indices == null || p.targets?.length) throw new Error('Expected indexed triangles without morphs');
  const attrs = {};
  for (const [key, id] of Object.entries(p.attributes)) attrs[key] = Array.from(await accessorData(g, id));
  return { attrs, indices: Array.from(await accessorData(g, p.indices)) };
}

export function replaceMesh(g, mesh, textures = g) {
  const p = g.json.meshes[0].primitives[0], replacements = new Map();
  for (const [semantic, id] of Object.entries(p.attributes)) {
    const a = g.json.accessors[id], values = mesh.attrs[semantic];
    if (!values || values.length !== mesh.attrs.POSITION.length / 3 * WIDTH[a.type]) throw new Error(`Invalid ${semantic} count`);
    const r = encodeAccessor(values, a.type, semantic.startsWith('JOINTS_') ? 5123 : 5126); r.target = 34962;
    if (semantic === 'POSITION') {
      r.accessor.min = [Infinity, Infinity, Infinity]; r.accessor.max = [-Infinity, -Infinity, -Infinity];
      values.forEach((v, i) => { r.accessor.min[i % 3] = Math.min(r.accessor.min[i % 3], v); r.accessor.max[i % 3] = Math.max(r.accessor.max[i % 3], v); });
    }
    replacements.set(id, r);
  }
  replacements.set(p.indices, { ...encodeAccessor(mesh.indices, 'SCALAR', mesh.attrs.POSITION.length / 3 < 65536 ? 5123 : 5125), target: 34963 });
  const output = assemble(g, textures, replacements);
  // A packed input can become completely dense after accessor replacement.
  // Do not leave a required codec with no corresponding views/fallback buffer.
  if (!output.json.bufferViews.some(v => v.extensions?.EXT_meshopt_compression))
    for (const key of ['extensionsUsed', 'extensionsRequired']) {
      output.json[key] = (output.json[key] ?? []).filter(x => x !== 'EXT_meshopt_compression');
      if (!output.json[key].length) delete output.json[key];
    }
  return output;
}

// Topology and per-corner UVs, rather than coincident atlas texels, establish
// correspondence. A UV-only lookup aliases unrelated positions in these atlases.
export function fitSourceTransform(remesh, full, tolerance = 1e-5) {
  if (remesh.indices.length !== full.indices.length) throw new Error('Remesh topology differs from the pinned FULL');
  const sums = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
  for (let c = 0; c < full.indices.length; c++) {
    const a = remesh.indices[c], b = full.indices[c];
    for (let k = 0; k < 2; k++) if (Math.abs(remesh.attrs.TEXCOORD_0[a * 2 + k] - full.attrs.TEXCOORD_0[b * 2 + k]) > 1e-7)
      throw new Error('Remesh corner UV/order differs from the pinned FULL');
    for (let k = 0; k < 3; k++) {
      const x = remesh.attrs.POSITION[a * 3 + k], y = full.attrs.POSITION[b * 3 + k], s = sums[k];
      s[0] += x; s[1] += y; s[2] += x * x; s[3] += x * y;
    }
  }
  const n = full.indices.length, scale = [], offset = [];
  for (const [x, y, xx, xy] of sums) {
    const s = (xy - x * y / n) / (xx - x * x / n); scale.push(s); offset.push((y - s * x) / n);
  }
  if (scale.some(v => !Number.isFinite(v) || v <= 0) || Math.max(...scale) / Math.min(...scale) > 1.001) throw new Error('Source is not the expected uniform Meshy transform');
  let maxResidual = 0;
  for (let c = 0; c < n; c++) for (let k = 0; k < 3; k++)
    maxResidual = Math.max(maxResidual, Math.abs(remesh.attrs.POSITION[remesh.indices[c] * 3 + k] * scale[k] + offset[k] - full.attrs.POSITION[full.indices[c] * 3 + k]));
  if (maxResidual > tolerance) throw new Error(`Source alignment residual ${maxResidual} exceeds ${tolerance}`);
  return { scale, offset, maxResidual };
}

export function normaliseInfluences(entries, jointCount) {
  const merged = new Map();
  for (const [joint, weight] of entries) {
    if (!Number.isInteger(joint) || joint < 0 || joint >= jointCount || !Number.isFinite(weight) || weight < 0) throw new Error('Invalid skin influence');
    if (weight) merged.set(joint, (merged.get(joint) ?? 0) + weight);
  }
  const selected = [...merged].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), sum = selected.reduce((s, [, w]) => s + w, 0);
  if (!(sum > 0)) throw new Error('Unweighted vertex');
  const joints = [0, 0, 0, 0], weights = [0, 0, 0, 0];
  selected.forEach(([j, w], i) => { joints[i] = j; weights[i] = Math.fround(w / sum); });
  return { joints, weights };
}

// Exact surface correspondence is available here, so no approximate nearest
// vertex skin transfer is needed. Average ONLY truly coincident surface corners;
// this avoids the tiny animated cracks left by independent seam influences.
export function transferRigWeights(raw, rigJson, mesh, fullJson) {
  const names = fullJson.skins[0].joints.map(j => fullJson.nodes[j].name);
  const mapping = rigJson.skins[0].joints.map(j => names.indexOf(rigJson.nodes[j].name));
  if (mapping.some(j => j < 0) || new Set(mapping).size !== names.length) throw new Error('Rig joint names differ');
  if (raw.indices.length !== mesh.indices.length) throw new Error('Rig topology differs');
  const sums = new Map(), t = topology(mesh.attrs.POSITION, mesh.indices);
  for (let c = 0; c < mesh.indices.length; c++) {
    const a = raw.indices[c], b = mesh.indices[c], key = t.weld[b];
    for (let k = 0; k < 2; k++) if (Math.abs(raw.attrs.TEXCOORD_0[a * 2 + k] - mesh.attrs.TEXCOORD_0[b * 2 + k]) > 1e-7) throw new Error('Rig corner UV differs');
    if (!sums.has(key)) sums.set(key, []);
    for (let k = 0; k < 4; k++) sums.get(key).push([mapping[raw.attrs.JOINTS_0[a * 4 + k]], raw.attrs.WEIGHTS_0[a * 4 + k]]);
  }
  const normalised = new Map([...sums].map(([i, values]) => [i, normaliseInfluences(values, names.length)]));
  const joints = [], weights = [];
  for (const key of t.weld) { const row = normalised.get(key); if (!row) throw new Error('Unreferenced / unweighted vertex'); joints.push(...row.joints); weights.push(...row.weights); }
  mesh.attrs.JOINTS_0 = joints; mesh.attrs.WEIGHTS_0 = weights;
}

// A deterministic triangle BVH; leaves reference the original generated mesh.
// Queries return a true closest surface point and barycentric normal, not a
// nearest vertex. Leaf/face tie breaking is stable across repeated exports.
export function surfaceIndex(positions, indices, normals, minY = -Infinity) {
  const faces = [];
  for (let c = 0; c < indices.length; c += 3) {
    const ids = indices.slice(c, c + 3);
    if (Math.max(...ids.map(i => positions[i * 3 + 1])) < minY) continue;
    const min = [0, 1, 2].map(k => Math.min(...ids.map(i => positions[i * 3 + k])));
    const max = [0, 1, 2].map(k => Math.max(...ids.map(i => positions[i * 3 + k])));
    faces.push({ id: c / 3, ids, min, max });
  }
  if (!faces.length) throw new Error('Empty generated head surface');
  const build = list => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const f of list) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], f.min[k]); max[k] = Math.max(max[k], f.max[k]); }
    if (list.length <= 12) return { min, max, faces: list };
    const axis = [0, 1, 2].sort((a, b) => (max[b] - min[b]) - (max[a] - min[a]) || a - b)[0];
    list.sort((a, b) => a.min[axis] + a.max[axis] - b.min[axis] - b.max[axis] || a.id - b.id);
    const half = list.length >> 1;
    return { min, max, left: build(list.slice(0, half)), right: build(list.slice(half)) };
  };
  const root = build(faces), triangle = new Triangle(), query = new Vector3(), closest = new Vector3(), bary = new Vector3();
  const boxDistance = (p, n) => p.reduce((s, v, k) => s + (v - clamp(v, n.min[k], n.max[k])) ** 2, 0);
  return { triangles: faces.length, nearest(p) {
    query.fromArray(p); let best = Infinity, hit;
    const visit = node => {
      if (boxDistance(p, node) > best) return;
      if (node.faces) for (const f of node.faces) {
        triangle.a.fromArray(positions, f.ids[0] * 3); triangle.b.fromArray(positions, f.ids[1] * 3); triangle.c.fromArray(positions, f.ids[2] * 3);
        triangle.closestPointToPoint(query, closest); const d = closest.distanceToSquared(query);
        if (d < best || (d === best && f.id < hit.face)) {
          triangle.getBarycoord(closest, bary); const weights = bary.toArray();
          if (weights.some(v => !Number.isFinite(v))) continue;
          const normal = unit([0, 1, 2].map(k => f.ids.reduce((s, id, j) => s + normals[id * 3 + k] * weights[j], 0)));
          best = d; hit = { face: f.id, point: closest.toArray(), barycentric: weights, normal, distance: Math.sqrt(d) };
        }
      } else {
        const a = boxDistance(p, node.left), b = boxDistance(p, node.right);
        if (a <= b) { visit(node.left); visit(node.right); } else { visit(node.right); visit(node.left); }
      }
    };
    visit(root); if (!hit) throw new Error('No generated surface hit'); return hit;
  } };
}

// Angle weighted smooth fans, crossing coincident UV/normal seams but never
// crossing a geometric crease >= 60 degrees. Splits duplicate all attributes.
export function smoothNormals(mesh, creaseDegrees = 60) {
  if (!(creaseDegrees > 0 && creaseDegrees <= 180)) throw new Error('Invalid crease angle');
  const p = mesh.attrs.POSITION, ix = mesh.indices, t = topology(p, ix), faceNormals = [], angles = [], corners = new Map();
  const parent = Uint32Array.from({ length: ix.length }, (_, i) => i);
  const root = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const join = (a, b) => { a = root(a); b = root(b); parent[Math.max(a, b)] = Math.min(a, b); };
  for (let c = 0; c < ix.length; c += 3) {
    const pts = ix.slice(c, c + 3).map(i => point(p, i));
    faceNormals.push(unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))));
    for (let k = 0; k < 3; k++) {
      const a = unit(sub(pts[(k + 1) % 3], pts[k])), b = unit(sub(pts[(k + 2) % 3], pts[k]));
      angles.push(Math.acos(clamp(dot(a, b), -1, 1))); corners.set(`${c / 3},${t.weld[ix[c + k]]}`, c + k);
    }
  }
  const cos = Math.cos(creaseDegrees * Math.PI / 180);
  for (const edge of t.edges.values()) for (let a = 0; a < edge.faces.length; a++) for (let b = a + 1; b < edge.faces.length; b++) {
    const f = edge.faces[a], g = edge.faces[b];
    if (dot(faceNormals[f], faceNormals[g]) <= cos) continue;
    for (const v of edge.vertices) join(corners.get(`${f},${v}`), corners.get(`${g},${v}`));
  }
  const sums = new Map();
  for (let c = 0; c < ix.length; c++) {
    const r = root(c); if (!sums.has(r)) sums.set(r, [0, 0, 0]);
    for (let k = 0; k < 3; k++) sums.get(r)[k] += faceNormals[Math.floor(c / 3)][k] * angles[c];
  }
  const attrs = Object.fromEntries(Object.keys(mesh.attrs).map(k => [k, []])), indices = [], remap = new Map(), sourceIds = [];
  for (let c = 0; c < ix.length; c++) {
    const old = ix[c], r = root(c), key = `${old},${r}`;
    if (!remap.has(key)) {
      remap.set(key, sourceIds.length); sourceIds.push(old);
      for (const [key, values] of Object.entries(mesh.attrs)) {
        const width = values.length / (p.length / 3);
        attrs[key].push(...(key === 'NORMAL' ? unit(sums.get(r)) : values.slice(old * width, (old + 1) * width)));
      }
    }
    indices.push(remap.get(key));
  }
  return { mesh: { attrs, indices }, sourceIds };
}

export function regenerateTangents(mesh) {
  const g = new BufferGeometry();
  for (const [key, size, name] of [['POSITION', 3, 'position'], ['NORMAL', 3, 'normal'], ['TEXCOORD_0', 2, 'uv']])
    g.setAttribute(name, new BufferAttribute(Float32Array.from(mesh.attrs[key]), size));
  g.setIndex(mesh.indices); g.computeTangents();
  const values = Array.from(g.attributes.tangent.array);
  // Degenerate UV triangles have no derivative. Give them a finite orthogonal
  // basis, instead of zero tangents that amplify normal-map wedges.
  for (let i = 0; i < values.length; i += 4) if (Math.hypot(...values.slice(i, i + 3)) < .5) {
    const n = mesh.attrs.NORMAL.slice(i / 4 * 3, i / 4 * 3 + 3), t = unit(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n));
    values.splice(i, 4, ...t, 1);
  }
  mesh.attrs.TANGENT = values; g.dispose(); return mesh;
}

// Insert a generated-surface point inside the worst remesh face patches. New UVs
// are barycentric samples of the same chart: no chart edge, atlas or image moves.
// Interior insertion leaves every old edge intact and therefore creates no T-junction.
export function refineFace(mesh, mask, surface, limit) {
  const ids = Array.from(mask, (v, i) => v ? i : -1).filter(i => i >= 0), p = mesh.attrs.POSITION;
  const min = [0, 1, 2].map(k => Math.min(...ids.map(i => p[i * 3 + k]))), max = [0, 1, 2].map(k => Math.max(...ids.map(i => p[i * 3 + k])));
  const candidates = [];
  for (let c = 0; c < mesh.indices.length; c += 3) {
    const corners = mesh.indices.slice(c, c + 3); if (!corners.every(i => mask[i])) continue;
    const centre = [0, 1, 2].map(k => corners.reduce((s, i) => s + p[i * 3 + k] / 3, 0));
    if (centre[2] <= (min[2] + max[2]) / 2 || centre[1] >= max[1] - (max[1] - min[1]) * .15 || centre[1] <= min[1] + (max[1] - min[1]) * .15) continue;
    const hit = surface.nearest(centre);
    if (hit.distance >= .0001 && hit.distance < .02 * (max[1] - min[1])) candidates.push({ face: c / 3, corners, hit });
  }
  candidates.sort((a, b) => b.hit.distance - a.hit.distance || a.face - b.face);
  const selected = new Map(candidates.slice(0, limit).map(c => [c.face, c]));
  const stencils = Array.from({ length: p.length / 3 }, (_, i) => [[i, 1]]), inserted = [], indices = [];
  for (let c = 0; c < mesh.indices.length; c += 3) {
    const row = selected.get(c / 3), [a, b, d] = mesh.indices.slice(c, c + 3);
    if (!row) { indices.push(a, b, d); continue; }
    const id = mesh.attrs.POSITION.length / 3;
    // Read old values before extending POSITION (the attribute width is fixed).
    const values = Object.fromEntries(Object.entries(mesh.attrs).map(([key, values]) => {
      const width = key === 'POSITION' || key === 'NORMAL' ? 3 : key === 'TEXCOORD_0' ? 2 : 4;
      return [key, Array.from({ length: width }, (_, k) => row.corners.reduce((s, i) => s + values[i * width + k] / 3, 0))];
    }));
    const influences = row.corners.flatMap(i => Array.from({ length: 4 }, (_, k) => [mesh.attrs.JOINTS_0[i * 4 + k], mesh.attrs.WEIGHTS_0[i * 4 + k] / 3]));
    const skin = normaliseInfluences(influences, 24);
    values.POSITION = row.hit.point.map(Math.fround); values.NORMAL = row.hit.normal.map(Math.fround);
    values.JOINTS_0 = skin.joints; values.WEIGHTS_0 = skin.weights;
    for (const [key, value] of Object.entries(values)) mesh.attrs[key].push(...value);
    stencils.push(row.corners.map(i => [i, 1 / 3])); inserted.push({ vertex: id, face: row.face, distance: row.hit.distance, normal: row.hit.normal });
    indices.push(a, b, id, b, d, id, d, a, id);
  }
  mesh.indices = indices;
  return { stencils, inserted, candidateFaces: candidates.length };
}

export function headSplits(mesh, mask) {
  const t = topology(mesh.attrs.POSITION, mesh.indices), groups = new Map();
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    const key = t.weld[i]; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(unit(point(mesh.attrs.NORMAL, i)));
  }
  let splits = 0;
  for (const values of groups.values()) {
    let split = false;
    for (let i = 0; i < values.length && !split; i++) for (let j = i + 1; j < values.length; j++)
      if (dot(values[i], values[j]) < Math.cos(Math.PI / 6)) { split = true; break; }
    splits += Number(split);
  }
  return splits;
}

export function skinMetrics(mesh, count) {
  let unweighted = 0, maxSumError = 0, maxInfluences = 0;
  for (let i = 0; i < mesh.attrs.POSITION.length / 3; i++) {
    let sum = 0, influences = 0;
    for (let k = 0; k < 4; k++) {
      const j = mesh.attrs.JOINTS_0[i * 4 + k], w = mesh.attrs.WEIGHTS_0[i * 4 + k];
      if (!Number.isInteger(j) || j < 0 || j >= count || !Number.isFinite(w) || w < 0) throw new Error('Invalid exported skin');
      sum += w; influences += Number(w > 0);
    }
    unweighted += Number(sum === 0); maxSumError = Math.max(maxSumError, Math.abs(sum - 1)); maxInfluences = Math.max(maxInfluences, influences);
  }
  if (unweighted || maxSumError > 1e-6) throw new Error('Exported skin is not normalised');
  return { unweighted, maxSumError, maxInfluences };
}

async function sourceFile(dir, pattern) {
  const names = (await fs.readdir(dir)).filter(n => pattern.test(n)).sort();
  if (names.length !== 1) throw new Error(`Expected one source in ${dir}, got ${names.length}`);
  const file = path.join(dir, names[0]), bytes = await fs.readFile(file);
  return { file, sha256: sha256(bytes), bytes: bytes.length, glb: readGlb(bytes) };
}

export async function reexportBase({ generate, remesh, rig, current }) {
  const base = await meshArrays(current), raw = await meshArrays(remesh), rawRig = await meshArrays(rig);
  const transform = fitSourceTransform(raw, base), original = structuredClone(base);
  transferRigWeights(rawRig, rig.json, base, current.json);
  // Reconstruct from the owned remesh corners, eliminating independent export
  // rounding at UV splits. Current f1 deformation is applied later by its delta.
  for (let c = 0; c < base.indices.length; c++) for (let k = 0; k < 3; k++)
    base.attrs.POSITION[base.indices[c] * 3 + k] = Math.fround(raw.attrs.POSITION[raw.indices[c] * 3 + k] * transform.scale[k] + transform.offset[k]);
  let full = replaceMesh(current, base);
  const mask = await headVertexMask(full), minY = Math.min(...base.attrs.POSITION.filter((_, i) => i % 3 === 1 && mask[Math.floor(i / 3)]));
  const gen = await meshArrays(generate), gp = gen.attrs.POSITION.map((v, i) => v * transform.scale[i % 3] + transform.offset[i % 3]);
  const gn = gen.attrs.NORMAL.map((v, i) => v / transform.scale[i % 3]);
  const surface = surfaceIndex(gp, gen.indices, gn, minY - .03);
  const t = topology(base.attrs.POSITION, base.indices), samples = new Map(), distances = [];
  for (let i = 0; i < mask.length; i++) if (mask[i] && !samples.has(t.weld[i])) {
    const hit = surface.nearest(point(base.attrs.POSITION, i));
    if (hit.distance > t.bbox.diagonal * .02) throw new Error(`Generate/remesh head mismatch ${hit.distance}`);
    samples.set(t.weld[i], hit); distances.push(hit.distance);
  }
  for (let i = 0; i < mask.length; i++) if (mask[i])
    base.attrs.POSITION.splice(i * 3, 3, ...samples.get(t.weld[i]).point.map(Math.fround));
  const refinement = refineFace(base, mask, surface, Math.floor(original.indices.length / 3 * .1 / 2));
  const insertedNormals = new Map(refinement.inserted.map(row => [row.vertex, row.normal]));
  const smoothed = smoothNormals(base);
  for (let i = 0; i < smoothed.sourceIds.length; i++) {
    const old = smoothed.sourceIds[i];
    const normal = insertedNormals.get(old) ?? (mask[old] ? samples.get(t.weld[old]).normal : null);
    if (normal) smoothed.mesh.attrs.NORMAL.splice(i * 3, 3, ...normal.map(Math.fround));
  }
  regenerateTangents(smoothed.mesh);
  full = replaceMesh(current, smoothed.mesh);
  distances.sort((a, b) => a - b);
  return { mesh: smoothed.mesh, stencils: smoothed.sourceIds.map(i => refinement.stencils[i]), original, transform,
    sourceSurface: { triangles: surface.triangles, samples: distances.length, p95Metres: distances[Math.ceil(distances.length * .95) - 1], maxMetres: distances.at(-1),
      candidateFacePatches: refinement.candidateFaces, insertedFacePoints: refinement.inserted.map(({ normal, ...row }) => row) } };
}

export async function fullFailures(before, after, beforeBytes, afterBytes, oldSplits, newSplits) {
  const failures = [];
  if (after.openEdges > before.openEdges) failures.push('open edges');
  if (after.degenerateTriangles) failures.push('degenerate triangles');
  if (after.triangles < before.triangles * .9 || after.triangles > before.triangles * 1.1) failures.push('triangle budget');
  if (afterBytes > beforeBytes * 1.1) failures.push('byte budget');
  if (newSplits > oldSplits * .3) failures.push('head normal splits');
  return failures;
}

export async function reexportAll(srcDir, outRoot, { currentRoot = process.env.NPC4_CURRENT_ROOT ?? '/work/attach/A2G-in/src', bases = [5, 6, 7, 8] } = {}) {
  srcDir = path.resolve(srcDir); outRoot = path.resolve(outRoot); currentRoot = path.resolve(currentRoot);
  for (const source of [srcDir, currentRoot]) if (outRoot === source || outRoot.startsWith(source + path.sep)) throw new Error('Output must be outside both source roots');
  await fs.mkdir(outRoot, { recursive: true });
  await fs.writeFile(path.join(outRoot, 'NO_GO.txt'), 'A2GR candidates: NOT FOR REPIN. Automated/visual acceptance is recorded separately in docs/A2GR_REPORT.md.\n');
  const manifest = [], validation = [], sources = [], preflight = [];
  const save = async () => {
    for (const [name, value] of [['MANIFEST', manifest], ['VALIDATION', validation], ['SOURCES', sources], ['REGION_PREFLIGHT', preflight]])
      await fs.writeFile(path.join(outRoot, name + '.json'), JSON.stringify(value, null, 2) + '\n');
  };
  for (const base of bases) {
    const id = `P${base}`;
    const generate = await sourceFile(path.join(srcDir, id + '_generate'), /\.glb$/i);
    const remesh = await sourceFile(path.join(srcDir, id + '_remesh'), /\.glb$/i);
    const rig = await sourceFile(path.join(srcDir, id + '_rig'), /rigged_character.*\.glb$/i);
    const receipt = JSON.parse(await fs.readFile(path.join(srcDir, id + '_export.json'), 'utf8'));
    const metadata = JSON.parse(await fs.readFile(path.join(srcDir, id + '.json'), 'utf8'));
    if (metadata.gen?.r?.status !== 'SUCCEEDED' || metadata.rem?.r?.status !== 'SUCCEEDED' || receipt.bones !== 24) throw new Error(`${id}: invalid Meshy receipts`);
    sources.push(...[generate, remesh, rig].map(({ glb, ...s }) => s)); await save();
    const first = readGlb(await fs.readFile(path.join(currentRoot, 'assets', `npc4_${id}_l0_f0.glb`)));
    const result = await reexportBase({ generate: generate.glb, remesh: remesh.glb, rig: rig.glb, current: first });
    let litePlan;
    for (let look = 0; look < 3; look++) for (let face = 0; face < 2; face++) {
      const name = `npc4_${id}_l${look}_f${face}.glb`;
      const controls = {};
      for (const tier of ['assets', 'assets_lite']) {
        const bytes = await fs.readFile(path.join(currentRoot, tier, name)), glb = readGlb(bytes), mesh = await meshArrays(glb);
        controls[tier] = { bytes, glb, mesh, metrics: await measureGlb(glb), splits: headSplits(mesh, await headVertexMask(glb)) };
        sources.push({ file: `${tier}/${name}`, sha256: sha256(bytes), bytes: bytes.length });
      }
      const full = controls.assets, lite = controls.assets_lite, mesh = structuredClone(result.mesh);
      if (JSON.stringify(full.mesh.indices) !== JSON.stringify(result.original.indices) || JSON.stringify(full.mesh.attrs.TEXCOORD_0) !== JSON.stringify(result.original.attrs.TEXCOORD_0)) throw new Error('Variant remesh correspondence changed');
      // Preserve the authored face variant's jaw/cheek displacement exactly.
      for (let i = 0; i < result.stencils.length; i++) for (let k = 0; k < 3; k++) {
        const delta = result.stencils[i].reduce((s, [old, weight]) => s + weight * (full.mesh.attrs.POSITION[old * 3 + k] - result.original.attrs.POSITION[old * 3 + k]), 0);
        mesh.attrs.POSITION[i * 3 + k] = Math.fround(mesh.attrs.POSITION[i * 3 + k] + delta);
      }
      regenerateTangents(mesh);
      const dense = replaceMesh(full.glb, mesh), packed = await packGeometry(dense), bytes = writeGlb(packed);
      const after = await measureGlb(packed), splits = headSplits(await meshArrays(packed), await headVertexMask(packed));
      const rigCheck = await rigIdentity(full.glb, packed), images = textureIdentity(full.glb, packed), skin = skinMetrics(await meshArrays(packed), 24);
      const failures = await fullFailures(full.metrics, after, full.bytes.length, bytes.length, full.splits, splits);
      await fs.mkdir(path.join(outRoot, 'assets'), { recursive: true });
      await fs.writeFile(path.join(outRoot, 'assets', name + '.gz'), gzipSync(bytes, { level: 9 }));
      manifest.push({ path: `assets/${name}`, sha256: sha256(bytes), bytes: bytes.length, triangles: after.triangles, openEdges: after.openEdges, headSplits: splits, accepted: false, role: 'full re-export candidate; visual acceptance required' });
      validation.push({ path: `assets/${name}`, before: { ...full.metrics, headSplits: full.splits, bytes: full.bytes.length }, after: { ...after, headSplits: splits, bytes: bytes.length }, rig: rigCheck, images, skin, failures, transform: result.transform, sourceSurface: result.sourceSurface });
      await save();
      if (!litePlan) {
        const regions = await anatomyRegions(dense), config = { protect: regions.protect, error: .008, permissive: true };
        let rebuilt, gateFailure;
        try { rebuilt = await rebuildGeometry(dense, lite.glb, config); } catch (e) { gateFailure = e.message; }
        // Never call an over-budget result accepted. Preserve a diagnostic with
        // exactly locked head corners for visual/skin comparison and host review.
        if (!rebuilt) {
          const protect = new Set(regions.protect), ix = await accessorData(dense, dense.json.meshes[0].primitives[0].indices);
          for (let attempt = 0; attempt < 14; attempt++) {
            const mutableCount = ix.length / 3 - protect.size;
            const ratio = clamp(((await measureGlb(lite.glb)).triangles - protect.size) / Math.max(1, mutableCount), .001, 1);
            rebuilt = await simplifyVariant(dense, dense, { ...config, protect, ratio });
            if (!protectJunctions(rebuilt, ix, protect)) break;
          }
        }
        litePlan = { sourceVertices: rebuilt.sourceVertices, indices: (await meshArrays(rebuilt.output)).indices, gateFailure };
        preflight.push({ base: id, protectedTriangles: regions.protect.size, triangleCap: Math.floor(lite.metrics.triangles * 1.05), resultTriangles: rebuilt.topology.triangles, garmentError: .008, failure: gateFailure ?? null });
        await save();
      }
      const lm = { indices: litePlan.indices, attrs: {} };
      for (const [key, values] of Object.entries(mesh.attrs)) {
        const width = values.length / (mesh.attrs.POSITION.length / 3);
        lm.attrs[key] = litePlan.sourceVertices.flatMap(i => values.slice(i * width, (i + 1) * width));
      }
      const liteDense = replaceMesh(full.glb, lm, lite.glb), litePacked = await packGeometry(liteDense), liteBytes = writeGlb(litePacked);
      const lt = await measureGlb(litePacked), ls = headSplits(await meshArrays(litePacked), await headVertexMask(litePacked));
      const liteFailures = [];
      if (litePlan.gateFailure) liteFailures.push(litePlan.gateFailure);
      if (lt.openEdges > full.metrics.openEdges) liteFailures.push('open edges');
      if (lt.triangles < lite.metrics.triangles * .95 || lt.triangles > lite.metrics.triangles * 1.05) liteFailures.push('triangle budget');
      if (liteBytes.length > lite.bytes.length * 1.1) liteFailures.push('byte budget');
      if (ls > full.splits * .3) liteFailures.push('head normal splits');
      const distances = await checkSkinning(packed, litePacked);
      for (const row of distances.rows) try { assertHeadDistance(row.headFullToLite); } catch (e) { liteFailures.push(e.message); }
      if (distances.maxima.fullToLite > 1) liteFailures.push('skin full→lite p95');
      await fs.mkdir(path.join(outRoot, 'assets_lite'), { recursive: true });
      await fs.writeFile(path.join(outRoot, 'assets_lite', name + '.gz'), gzipSync(liteBytes, { level: 9 }));
      manifest.push({ path: `assets_lite/${name}`, sha256: sha256(liteBytes), bytes: liteBytes.length, triangles: lt.triangles, openEdges: lt.openEdges, headSplits: ls, accepted: false,
        role: litePlan.gateFailure ? 'rejected diagnostic; head preserved but lite geometry gate failed' : 'lite candidate; visual acceptance required' });
      validation.push({ path: `assets_lite/${name}`, before: { ...lite.metrics, bytes: lite.bytes.length, headSplits: lite.splits }, referenceFull: { ...full.metrics, headSplits: full.splits }, after: { ...lt, bytes: liteBytes.length, headSplits: ls }, rig: await rigIdentity(full.glb, litePacked), images: textureIdentity(lite.glb, litePacked), skin: skinMetrics(await meshArrays(litePacked), 24), distances, failures: [...new Set(liteFailures)] });
      await save();
      console.log(JSON.stringify({ name, full: { triangles: after.triangles, openEdges: after.openEdges, headSplits: splits, failures }, lite: { triangles: lt.triangles, openEdges: lt.openEdges, headSplits: ls, distances: distances.maxima, failures: [...new Set(liteFailures)] } }));
    }
  }
  const failed = validation.some(r => r.failures.length);
  return { manifest, validation, preflight, failed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 4) { console.error('Usage: node tools/npc4_full_reexport.mjs <Meshy-src-dir> <out-root>'); process.exitCode = 2; }
  else reexportAll(...process.argv.slice(2)).then(r => { if (r.failed) process.exitCode = 1; }).catch(e => { console.error(e.stack); process.exitCode = 1; });
}
