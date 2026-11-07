#!/usr/bin/env node
// A2G: topology-aware NPC4 geometry rebuild. No texture encoding or runtime edits.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readGlb, writeGlb, imageBytes, viewBytes, align4 } from './lib/glb_io.mjs';
import { accessorData as denseAccessorData, VARIANTS, sha256 } from './npc4_lite_rebuild.mjs';

const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const types = { 5120: [1, 'writeInt8'], 5121: [1, 'writeUInt8'], 5122: [2, 'writeInt16LE'], 5123: [2, 'writeUInt16LE'], 5125: [4, 'writeUInt32LE'], 5126: [4, 'writeFloatLE'] };

// Morph accessors may be sparse even when the base attributes are dense.
export async function accessorData(glb, index) {
  const a = glb.json.accessors[index];
  if (!a?.sparse) return denseAccessorData(glb, index);
  const json = structuredClone(glb.json), sparse = a.sparse, width = components[a.type];
  delete json.accessors[index].sparse;
  const result = a.bufferView == null ? new Float64Array(a.count * width) : await denseAccessorData({ ...glb, json }, index);
  const add = (descriptor, type, componentType, count, normalized) => {
    const id = json.accessors.length;
    json.accessors.push({ ...descriptor, type, componentType, count, ...(normalized ? { normalized } : {}) });
    return id;
  };
  const ids = await denseAccessorData({ ...glb, json }, add(sparse.indices, 'SCALAR', sparse.indices.componentType, sparse.count));
  const values = await denseAccessorData({ ...glb, json }, add(sparse.values, a.type, a.componentType, sparse.count, a.normalized));
  for (let i = 0; i < ids.length; i++) {
    if (ids[i] >= a.count) throw new Error('Sparse index out of bounds');
    result.set(values.subarray(i * width, (i + 1) * width), ids[i] * width);
  }
  return result;
}

export function topology(positions, indices, relativeTolerance = 1e-5) {
  if (!positions.length || positions.length % 3 || indices.length % 3 || !Number.isFinite(relativeTolerance) || relativeTolerance <= 0) throw new Error('Invalid triangle arrays/tolerance');
  const n = positions.length / 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i])) throw new Error('Non-finite position');
    min[i % 3] = Math.min(min[i % 3], positions[i]); max[i % 3] = Math.max(max[i % 3], positions[i]);
  }
  const diagonal = Math.hypot(...max.map((v, k) => v - min[k]));
  const tolerance = Math.max(diagonal * relativeTolerance, Number.EPSILON);
  const parents = Uint32Array.from({ length: n }, (_, i) => i), buckets = new Map();
  const root = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const cell = [x, y, z].map(v => Math.floor(v / tolerance));
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of buckets.get(`${cell[0] + dx},${cell[1] + dy},${cell[2] + dz}`) ?? []) {
        if (Math.hypot(x - positions[j * 3], y - positions[j * 3 + 1], z - positions[j * 3 + 2]) <= tolerance) {
          const a = root(i), b = root(j); parents[Math.max(a, b)] = Math.min(a, b);
        }
      }
    }
    const key = cell.join(','); if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(i);
  }
  const weld = Uint32Array.from({ length: n }, (_, i) => root(i)), edges = new Map();
  let degenerateTriangles = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const ids = Array.from(indices.slice(t, t + 3));
    if (ids.some(i => !Number.isInteger(i) || i < 0 || i >= n)) throw new Error('Index out of bounds');
    const [a, b, c] = ids.map(i => weld[i]);
    const u = [0, 1, 2].map(k => positions[ids[1] * 3 + k] - positions[ids[0] * 3 + k]);
    const v = [0, 1, 2].map(k => positions[ids[2] * 3 + k] - positions[ids[0] * 3 + k]);
    if (a === b || b === c || c === a || Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) <= tolerance ** 2) { degenerateTriangles++; continue; }
    for (const [i, j] of [[a, b], [b, c], [c, a]]) {
      const key = `${Math.min(i, j)},${Math.max(i, j)}`;
      if (!edges.has(key)) edges.set(key, { vertices: [Math.min(i, j), Math.max(i, j)], faces: [] });
      edges.get(key).faces.push(t / 3);
    }
  }
  return {
    triangles: indices.length / 3, vertices: n, weldedVertices: new Set(weld).size,
    openEdges: [...edges.values()].filter(e => e.faces.length === 1).length,
    nonManifoldEdges: [...edges.values()].filter(e => e.faces.length > 2).length,
    degenerateTriangles, tolerance, bbox: { min, max, diagonal }, weld, edges,
  };
}
const summary = ({ weld, edges, ...rest }) => rest;
export async function measureGlb(glb) {
  const positions = [], indices = [];
  for (const m of glb.json.meshes ?? []) for (const p of m.primitives) {
    if ((p.mode ?? 4) !== 4) throw new Error('Non-triangle primitive');
    const pos = await accessorData(glb, p.attributes.POSITION), offset = positions.length / 3;
    const idx = p.indices == null ? Uint32Array.from({ length: pos.length / 3 }, (_, i) => i) : await accessorData(glb, p.indices);
    positions.push(...pos); indices.push(...Array.from(idx, i => i + offset));
  }
  return summary(topology(positions, indices));
}

export function textureIdentity(before, after) {
  for (const key of ['materials', 'textures', 'samplers']) {
    if (JSON.stringify(before.json[key]) !== JSON.stringify(after.json[key])) throw new Error(`Texture contract changed: ${key}`);
  }
  if (before.json.images?.length !== after.json.images?.length) throw new Error('Image count changed');
  return (before.json.images ?? []).map((im, i) => {
    const { bufferView: b, ...meta } = im, { bufferView: a, ...other } = after.json.images[i];
    if (JSON.stringify(meta) !== JSON.stringify(other)) throw new Error(`Image ${i} metadata changed`);
    const hash = sha256(imageBytes(before, i));
    if (hash !== sha256(imageBytes(after, i))) throw new Error(`Image ${i} bytes changed`);
    return { image: i, sha256: hash, bytes: imageBytes(before, i).length };
  });
}

export function encodeAccessor(values, type, componentType) {
  const [size, method] = types[componentType] ?? [];
  if (!size || !components[type] || values.length % components[type]) throw new Error('Unsupported output accessor');
  const bytes = Buffer.alloc(values.length * size);
  for (let i = 0; i < values.length; i++) bytes[method](values[i], i * size);
  return { bytes, accessor: { componentType, type, count: values.length / components[type] } };
}

// Replace accessors without touching skeleton/animation JSON, and rebuild only
// referenced bufferViews. Used with uncompressed donors and packed geometry.
export function assemble(full, lite, replacements) {
  const json = structuredClone(full.json), chunks = []; let size = 0;
  const views = [], copied = new Map(); let fallbackSize = 0;
  const append = bytes => { const at = size; chunks.push(bytes, Buffer.alloc(align4(bytes.length) - bytes.length)); size += align4(bytes.length); return at; };
  function copyView(donor, index) {
    let map = copied.get(donor); if (!map) copied.set(donor, map = new Map());
    if (map.has(index)) return map.get(index);
    const source = donor.json.bufferViews[index], view = structuredClone(source), ext = view.extensions?.EXT_meshopt_compression;
    if (ext) {
      if (ext.buffer !== 0) throw new Error('External meshopt buffer');
      ext.byteOffset = append(donor.bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength)); ext.buffer = 0;
      view.buffer = 1; view.byteOffset = fallbackSize; fallbackSize += align4(view.byteLength);
    } else { view.buffer = 0; view.byteOffset = append(Buffer.from(viewBytes(donor, index))); }
    map.set(index, views.length); views.push(view); return views.length - 1;
  }
  for (let i = 0; i < json.accessors.length; i++) {
    const replacement = replacements.get(i);
    if (replacement?.donor) {
      const a = structuredClone(replacement.donor.json.accessors[replacement.index]);
      a.bufferView = copyView(replacement.donor, a.bufferView); json.accessors[i] = a;
    } else if (replacement) {
      json.accessors[i] = { ...replacement.accessor, bufferView: views.length };
      views.push({ buffer: 0, byteOffset: append(replacement.bytes), byteLength: replacement.bytes.length, ...(replacement.target ? { target: replacement.target } : {}) });
    } else {
      const a = json.accessors[i];
      if (a.bufferView != null) a.bufferView = copyView(full, a.bufferView);
      if (a.sparse) { a.sparse.indices.bufferView = copyView(full, a.sparse.indices.bufferView); a.sparse.values.bufferView = copyView(full, a.sparse.values.bufferView); }
    }
  }
  for (const key of ['materials', 'textures', 'samplers']) {
    if (lite.json[key]) json[key] = structuredClone(lite.json[key]); else delete json[key];
  }
  json.images = (lite.json.images ?? []).map((im, i) => ({ ...structuredClone(im), bufferView: copyView(lite, im.bufferView) }));
  json.bufferViews = views; json.buffers = [{ byteLength: size }];
  if (views.some(v => v.buffer === 1)) {
    json.buffers.push({ byteLength: fallbackSize, extensions: { EXT_meshopt_compression: { fallback: true } } });
    for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = [...new Set([...(json[key] ?? []), 'EXT_meshopt_compression'])];
  }
  return { json, bin: Buffer.concat(chunks) };
}

let packer;
export async function loadPacker(location = process.env.GLTFPACK_MODULE ?? '/work/attach/A2G-in/gltfpack/library.js') {
  if (!packer) packer = (await import(pathToFileURL(path.resolve(location)).href)).pack;
  return packer;
}
async function runPack(glb, args, pack = undefined) {
  pack ??= await loadPacker(); let output;
  await pack(['-i', 'input.glb', '-o', 'output.glb', ...args], {
    read: p => { if (!p.endsWith('input.glb')) throw new Error(`Unexpected external resource ${p}`); return writeGlb(glb); },
    write: (p, b) => { if (!p.endsWith('output.glb')) throw new Error(`Unexpected output ${p}`); output = Buffer.from(b); },
  });
  if (!output) throw new Error('gltfpack produced no output');
  return readGlb(output);
}

// Proxy keeps UV seams. Normals/tangents/skin/morph attributes are restored from
// retained source corners after topology simplification; no vertex optimization.
function proxy(full, indices) {
  const json = structuredClone(full.json), bin = Buffer.from(full.bin), p = json.meshes[0].primitives[0];
  for (const key of Object.keys(p.attributes)) if (!['POSITION', 'TEXCOORD_0'].includes(key)) delete p.attributes[key];
  delete p.targets; delete json.meshes[0].weights; delete json.meshes[0].extras?.targetNames; delete json.animations; delete json.skins;
  json.nodes = [{ mesh: 0, name: 'geometry' }]; json.scenes = [{ nodes: [0] }]; json.scene = 0;
  const index = encodeAccessor(indices, 'SCALAR', 5125);
  p.indices = json.accessors.length; json.accessors.push({ ...index.accessor, bufferView: json.bufferViews.length });
  json.bufferViews.push({ buffer: 0, byteOffset: align4(bin.length), byteLength: index.bytes.length, target: 34963 });
  const resultBin = Buffer.concat([bin, Buffer.alloc(align4(bin.length) - bin.length), index.bytes]); json.buffers = [{ byteLength: resultBin.length }];
  return { json, bin: resultBin };
}

export async function simplifyVariant(full, lite, { ratio, protect = new Set(), error = .01, permissive = false } = {}) {
  if (full.json.meshes.length !== 1 || full.json.meshes[0].primitives.length !== 1) throw new Error('NPC4 rebuild expects one source primitive');
  const p = full.json.meshes[0].primitives[0], pos = await accessorData(full, p.attributes.POSITION), uv = p.attributes.TEXCOORD_0 == null ? null : await accessorData(full, p.attributes.TEXCOORD_0);
  const indices = await accessorData(full, p.indices), fullTopo = topology(pos, indices);
  const kept = [], mutable = [];
  for (let t = 0; t < indices.length / 3; t++) (protect.has(t) ? kept : mutable).push(...indices.slice(t * 3, t * 3 + 3));
  const target = (await measureGlb(lite)).triangles, desired = target - kept.length / 3;
  if (desired <= 0) throw new Error('Protected regions exceed target');
  const packed = await runPack(proxy(full, mutable), ['-si', String(ratio ?? desired / (mutable.length / 3)), '-se', String(error), '-slb', '-noq', '-kv', '-kn', '-km', '-ke', ...(permissive ? ['-sp'] : [])]);
  const q = packed.json.meshes[0].primitives[0], qpos = await accessorData(packed, q.attributes.POSITION), quv = uv ? await accessorData(packed, q.attributes.TEXCOORD_0) : null, qi = await accessorData(packed, q.indices);
  const key = (positions, tex, i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2], ...(tex ? [tex[i * 2], tex[i * 2 + 1]] : [])].join(',');
  const sources = new Map();
  for (let i = 0; i < pos.length / 3; i++) { const k = key(pos, uv, i); if (!sources.has(k)) sources.set(k, []); sources.get(k).push(i); }
  const normals = p.attributes.NORMAL == null ? null : await accessorData(full, p.attributes.NORMAL), outIds = [...kept];
  for (let t = 0; t < qi.length; t += 3) {
    const a = qi[t], b = qi[t + 1], c = qi[t + 2];
    const original = [a, b, c].map(i => sources.get(key(qpos, quv, i))?.[0]);
    if (original.some(i => i == null)) throw new Error('Simplifier moved a source position/UV');
    const u = [0, 1, 2].map(k => pos[original[1] * 3 + k] - pos[original[0] * 3 + k]), v = [0, 1, 2].map(k => pos[original[2] * 3 + k] - pos[original[0] * 3 + k]);
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const id of [a, b, c]) {
      const candidates = sources.get(key(qpos, quv, id));
      if (!candidates) throw new Error('Simplifier moved a source position/UV');
      let chosen = candidates[0], best = -Infinity;
      for (const j of candidates) { const score = normals ? cross.reduce((s, x, k) => s + x * normals[j * 3 + k], 0) : 0; if (score > best) { chosen = j; best = score; } }
      outIds.push(chosen);
    }
  }
  const remap = new Map(), selected = [];
  const finalIndex = outIds.map(i => { if (!remap.has(i)) { remap.set(i, selected.length); selected.push(i); } return remap.get(i); });
  const replacements = new Map();
  for (const index of new Set([...Object.values(p.attributes), ...(p.targets ?? []).flatMap(t => Object.values(t))])) {
    const a = full.json.accessors[index], values = await accessorData(full, index), width = components[a.type];
    const data = selected.flatMap(i => Array.from(values.slice(i * width, (i + 1) * width)));
    const r = encodeAccessor(data, a.type, a.normalized ? 5126 : a.componentType); r.target = 34962;
    if (index === p.attributes.POSITION) { r.accessor.min = [0, 1, 2].map(k => Math.min(...data.filter((v, i) => i % 3 === k))); r.accessor.max = [0, 1, 2].map(k => Math.max(...data.filter((v, i) => i % 3 === k))); }
    replacements.set(index, r);
  }
  replacements.set(p.indices, { ...encodeAccessor(finalIndex, 'SCALAR', selected.length < 65536 ? 5123 : 5125), target: 34963 });
  const output = assemble(full, lite, replacements), outTopo = topology(selected.flatMap(i => Array.from(pos.slice(i * 3, i * 3 + 3))), finalIndex);
  return { output, topology: outTopo, fullTopology: fullTopo, sourceVertices: selected, sourceIndices: outIds, protectedTriangles: protect.size };
}

function selectAccessor(glb, index, selected) {
  return accessorData(glb, index).then(values => {
    const a = glb.json.accessors[index], width = components[a.type];
    if (!width) throw new Error(`Unsupported attribute type ${a.type}`);
    const r = encodeAccessor(selected.flatMap(i => Array.from(values.slice(i * width, (i + 1) * width))), a.type, a.normalized ? 5126 : a.componentType);
    r.target = 34962;
    return r;
  });
}

// gltfpack quantizes skin weights even with -noq. Pack a geometry-only proxy
// carrying an exact vertex ID in a temporary UV channel, then restore skin and
// morph attributes using that ID. Nodes, animations and bind matrices never
// pass through gltfpack. No texture flags, vertex quantization or resampling.
export async function packGeometry(glb) {
  const proxy = { json: structuredClone(glb.json), bin: glb.bin };
  const p = glb.json.meshes[0].primitives[0], q = proxy.json.meshes[0].primitives[0];
  const n = glb.json.accessors[p.attributes.POSITION].count;
  if (n >= 2 ** 24) throw new Error('Vertex ID exceeds float32 precision');
  const attributes = ['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0'];
  for (const key of Object.keys(q.attributes)) if (!attributes.includes(key)) delete q.attributes[key];
  delete q.targets; delete proxy.json.meshes[0].weights; delete proxy.json.meshes[0].extras?.targetNames;
  delete proxy.json.skins; delete proxy.json.animations;
  proxy.json.nodes = [{ name: 'geometry', mesh: 0 }]; proxy.json.scenes = [{ nodes: [0] }]; proxy.json.scene = 0;
  const identity = encodeAccessor(Array.from({ length: n * 2 }, (_, i) => i % 2 ? 0 : i / 2), 'VEC2', 5126);
  q.attributes.TEXCOORD_1 = proxy.json.accessors.length;
  proxy.json.accessors.push({ ...identity.accessor, bufferView: proxy.json.bufferViews.length });
  proxy.json.bufferViews.push({ buffer: 0, byteOffset: align4(proxy.bin.length), byteLength: identity.bytes.length, target: 34962 });
  proxy.bin = Buffer.concat([proxy.bin, Buffer.alloc(align4(proxy.bin.length) - proxy.bin.length), identity.bytes]);
  proxy.json.buffers = [{ byteLength: proxy.bin.length }];
  const packed = await runPack(proxy, ['-c', '-noq', '-kv', '-kn', '-km', '-ke']);
  // Check the encoder's actual texture payload before rebuilding the final GLB.
  if (packed.json.images?.length !== glb.json.images?.length) throw new Error('Packer changed image count');
  for (let i = 0; i < (glb.json.images?.length ?? 0); i++)
    if (sha256(imageBytes(packed, i)) !== sha256(imageBytes(glb, i))) throw new Error(`Packer changed image ${i}`);
  const pp = packed.json.meshes[0].primitives[0], ids = await accessorData(packed, pp.attributes.TEXCOORD_1);
  const selected = Array.from(ids.filter((_, i) => i % 2 === 0));
  if (selected.some(i => !Number.isInteger(i) || i < 0 || i >= n)) throw new Error('Packer changed vertex IDs');
  const replacements = new Map();
  for (const [semantic, index] of Object.entries(p.attributes)) {
    if (attributes.includes(semantic)) {
      if (pp.attributes[semantic] == null) throw new Error(`Packer lost ${semantic}`);
      const before = await accessorData(glb, index), after = await accessorData(packed, pp.attributes[semantic]);
      const width = components[glb.json.accessors[index].type];
      for (let i = 0; i < selected.length; i++) for (let k = 0; k < width; k++)
        if (before[selected[i] * width + k] !== after[i * width + k]) throw new Error(`Packer changed ${semantic}`);
      replacements.set(index, { donor: packed, index: pp.attributes[semantic] });
    } else replacements.set(index, await selectAccessor(glb, index, selected));
  }
  for (const target of p.targets ?? []) for (const index of Object.values(target))
    replacements.set(index, await selectAccessor(glb, index, selected));
  replacements.set(p.indices, { donor: packed, index: pp.indices });
  const output = assemble(glb, glb, replacements);
  textureIdentity(glb, output);
  const before = await measureGlb(glb), after = await measureGlb(output);
  for (const key of ['triangles', 'openEdges', 'nonManifoldEdges', 'degenerateTriangles'])
    if (before[key] !== after[key]) throw new Error(`Packer changed topology: ${key}`);
  return output;
}

export async function rigIdentity(full, output) {
  for (const key of ['nodes', 'skins', 'scenes', 'scene', 'animations'])
    if (JSON.stringify(full.json[key]) !== JSON.stringify(output.json[key])) throw new Error(`Rig contract changed: ${key}`);
  const indices = new Set((full.json.skins ?? []).map(s => s.inverseBindMatrices).filter(i => i != null));
  for (const a of full.json.animations ?? []) for (const s of a.samplers) { indices.add(s.input); indices.add(s.output); }
  for (const i of indices) {
    const a = await accessorData(full, i), b = await accessorData(output, i);
    if (a.length !== b.length || a.some((v, k) => v !== b[k])) throw new Error(`Rig accessor changed: ${i}`);
  }
  return { nodes: full.json.nodes.length, skins: full.json.skins?.length ?? 0,
    joints: full.json.skins?.map(s => s.joints.map(j => full.json.nodes[j].name)),
    animations: await Promise.all((full.json.animations ?? []).map(async a => {
      let duration = 0;
      for (const s of a.samplers) duration = Math.max(duration, ...await accessorData(full, s.input));
      return { name: a.name, duration };
    })) };
}

export function geometryFailures(full, lite, after, beforeBytes, afterBytes) {
  const failures = [];
  if (after.openEdges > full.openEdges * 1.02) failures.push('open edges');
  if (after.nonManifoldEdges > full.nonManifoldEdges) failures.push('non-manifold edges');
  if (after.degenerateTriangles) failures.push('degenerate triangles');
  if (after.triangles < lite.triangles * .95 || after.triangles > lite.triangles * 1.05) failures.push('triangle budget');
  if (afterBytes > beforeBytes * 1.10) failures.push('byte budget');
  return failures;
}

// Restore source triangles around newly created junctions. Their perimeter is
// locked by -slb in the next pass, so the simplified and retained surfaces meet.
export function protectJunctions(result, sourceIndices, protect) {
  const full = result.fullTopology, bad = new Set();
  for (const e of result.topology.edges.values()) if (e.faces.length !== 2) {
    const src = e.vertices.map(v => full.weld[result.sourceVertices[v]]);
    const old = full.edges.get([...src].sort((a, b) => a - b).join(','));
    if (!old || old.faces.length !== e.faces.length) src.forEach(v => bad.add(v));
  }
  let added = 0;
  for (let i = 0; i < sourceIndices.length; i += 3)
    if ([sourceIndices[i], sourceIndices[i + 1], sourceIndices[i + 2]].some(v => bad.has(full.weld[v])) && !protect.has(i / 3)) {
      protect.add(i / 3); added++;
    }
  return added;
}

export async function rebuildGeometry(full, lite, options = {}) {
  const target = await measureGlb(lite), sourceIndices = await accessorData(full, full.json.meshes[0].primitives[0].indices);
  const protect = new Set(options.protect ?? []);
  let error = options.error ?? .01;
  for (let attempt = 0; attempt < 14; attempt++) {
    const result = await simplifyVariant(full, lite, { ...options, protect, error });
    const failures = geometryFailures(result.fullTopology, target, result.topology, 1, 1);
    if (!failures.length) return { ...result, config: { error, protect: [...protect], ...(options.ratio ? { ratio: options.ratio } : {}), ...(options.permissive ? { permissive: true } : {}) } };
    const added = protectJunctions(result, sourceIndices, protect);
    if (result.topology.triangles > target.triangles * 1.05) error *= 1.4;
    else if (!added) break;
  }
  throw new Error('Could not meet topology/triangle limits while preserving UV seams');
}

async function geometrySignature(glb) {
  const p = glb.json.meshes[0].primitives[0];
  return sha256(Buffer.from(JSON.stringify({
    count: glb.json.accessors[p.attributes.POSITION].count,
    indices: [...await accessorData(glb, p.indices)],
    uv: p.attributes.TEXCOORD_0 == null ? null : [...await accessorData(glb, p.attributes.TEXCOORD_0)],
  })));
}

// Six variants of a base share index order and UV charts, but f1 has different
// positions. Reuse only collapse decisions, never donor vertex values: every
// attribute, skin, animation and node below comes from this variant's FULL.
export async function applyCollapsePlan(full, lite, plan) {
  if (await geometrySignature(full) !== plan.signature) throw new Error('Variant topology/UV order differs from the collapse plan');
  const p = full.json.meshes[0].primitives[0], replacements = new Map();
  for (const index of new Set([...Object.values(p.attributes), ...(p.targets ?? []).flatMap(t => Object.values(t))])) {
    const r = await selectAccessor(full, index, plan.sourceVertices);
    if (index === p.attributes.POSITION) {
      const values = await accessorData(full, index);
      r.accessor.min = [0, 1, 2].map(k => Math.min(...plan.sourceVertices.map(i => values[i * 3 + k])));
      r.accessor.max = [0, 1, 2].map(k => Math.max(...plan.sourceVertices.map(i => values[i * 3 + k])));
    }
    replacements.set(index, r);
  }
  replacements.set(p.indices, { ...encodeAccessor(plan.indices, 'SCALAR', plan.sourceVertices.length < 65536 ? 5123 : 5125), target: 34963 });
  return assemble(full, lite, replacements);
}

export async function protectAnatomy(full, { wholeHead = false, frontZ = Infinity } = {}) {
  const p = full.json.meshes[0].primitives[0], skin = full.json.skins[0];
  const pos = await accessorData(full, p.attributes.POSITION), indices = await accessorData(full, p.indices);
  const joints = await accessorData(full, p.attributes.JOINTS_0), weights = await accessorData(full, p.attributes.WEIGHTS_0);
  const height = Math.max(...pos.filter((_, i) => i % 3 === 1)), protect = new Set();
  for (let t = 0; t < indices.length; t += 3) {
    let head = 0, y = 0, z = 0;
    for (let corner = 0; corner < 3; corner++) {
      const i = indices[t + corner]; y += pos[i * 3 + 1] / 3; z += pos[i * 3 + 2] / 3;
      for (let k = 0; k < 4; k++)
        if (/head|neck/i.test(full.json.nodes[skin.joints[joints[i * 4 + k]]].name)) head += weights[i * 4 + k] / 3;
    }
    if (head > .65 && (wholeHead || (z > frontZ && y < height * .94))) protect.add(t / 3);
  }
  return protect;
}

// P7/P8's tiny UV islands stall a blanket junction lock above the budget.
// These additional source faces were selected by a deterministic, local
// junction search. The exact index/UV signature guards these face IDs.
const JUNCTION_SIGNATURES = {
  7: '9d531cd5ac9fff7b29c664e1e98ff1c0fea7f9023eaa98362e4209579353535f',
  8: '934a64f4159ae01dec232c4b1b88fac6ce82f69587ce6e35a3bdca6a4c84247e',
};
const P7_JUNCTION_FACES = [4185, 4456, 2198, 3014, 2725, 2573, 3625, 3114, 2117, 2119, 2132, 2138, 2168, 2203, 2213, 2215, 2271, 2306, 2395, 2413, 2428, 2436, 2461, 2474, 2475, 2501, 2524, 2540, 3993, 4048, 4121, 4158, 4186, 4209, 4240, 4244, 4279, 4293, 4318, 4323, 3997, 2493, 3044, 3633];
const P8_JUNCTION_FACES = [1349, 4634, 4035, 1283, 2443, 1894, 2685, 3084, 3187, 3768, 3940, 3532, 3944, 2873];

export async function rebuildAll(srcRoot, outRoot) {
  srcRoot = path.resolve(srcRoot); outRoot = path.resolve(outRoot);
  if (outRoot === srcRoot || outRoot.startsWith(srcRoot + path.sep)) throw new Error('Output must be outside the read-only source root');
  const sources = new Map(), inventory = [], plans = new Map(), manifest = [], validation = [];
  // Inventory every input before writing any rebuilt mesh.
  for (const name of VARIANTS) for (const tier of ['assets', 'assets_lite']) {
    const relative = `${tier}/${name}`, bytes = await fs.readFile(path.join(srcRoot, relative)), glb = readGlb(bytes);
    const metrics = await measureGlb(glb);
    sources.set(relative, { bytes, glb, metrics });
    inventory.push({ path: relative, sha256: sha256(bytes), bytes: bytes.length, ...metrics });
  }
  await fs.mkdir(path.join(outRoot, 'assets_lite'), { recursive: true });
  await fs.writeFile(path.join(outRoot, 'SOURCE_METRICS.json'), JSON.stringify(inventory, null, 2) + '\n');
  for (let base = 1; base <= 8; base++) {
    const name = `npc4_P${base}_l0_f0.glb`, full = sources.get(`assets/${name}`).glb, lite = sources.get(`assets_lite/${name}`).glb;
    const signature = await geometrySignature(full);
    if (JUNCTION_SIGNATURES[base] && signature !== JUNCTION_SIGNATURES[base]) throw new Error(`P${base} source topology/UV changed; remeasure protected junctions`);
    let options = {};
    if (base === 3) options = { protect: await protectAnatomy(full, { wholeHead: true }), error: .015 };
    if (base === 5) options = { protect: await protectAnatomy(full, { frontZ: .015 }), error: .015 };
    if (base === 7) options = { protect: new Set([...await protectAnatomy(full, { frontZ: .05 }), ...P7_JUNCTION_FACES]), error: .1, ratio: .2, permissive: true };
    if (base === 8) options = { protect: new Set(P8_JUNCTION_FACES), error: .15, ratio: .23, permissive: true };
    const result = await rebuildGeometry(full, lite, options);
    plans.set(base, { signature, sourceVertices: result.sourceVertices,
      indices: [...await accessorData(result.output, result.output.json.meshes[0].primitives[0].indices)], config: result.config });
  }
  for (const name of VARIANTS) {
    const base = Number(name.match(/_P(\d)/)[1]), full = sources.get(`assets/${name}`), lite = sources.get(`assets_lite/${name}`), plan = plans.get(base);
    const dense = await applyCollapsePlan(full.glb, lite.glb, plan), output = await packGeometry(dense), bytes = writeGlb(output);
    const after = await measureGlb(output), images = textureIdentity(lite.glb, output), rig = await rigIdentity(full.glb, output);
    const failures = geometryFailures(full.metrics, lite.metrics, after, lite.bytes.length, bytes.length);
    if (failures.length) throw new Error(`${name}: ${failures.join(', ')}`);
    const relative = `assets_lite/${name}`;
    await fs.writeFile(path.join(outRoot, relative + '.gz'), gzipSync(bytes, { level: 9 }));
    manifest.push({ path: relative, sha256: sha256(bytes), bytes: bytes.length, triangles: after.triangles, openEdges: after.openEdges,
      fullOpenEdges: full.metrics.openEdges, packed: true });
    validation.push({ path: relative, sourceFullSha256: sha256(full.bytes), sourceLiteSha256: sha256(lite.bytes),
      before: { ...lite.metrics, bytes: lite.bytes.length }, full: full.metrics, after: { ...after, bytes: bytes.length }, images, rig, config: plan.config, failures });
    await fs.writeFile(path.join(outRoot, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');
    await fs.writeFile(path.join(outRoot, 'VALIDATION.json'), JSON.stringify(validation, null, 2) + '\n');
    console.log(`${relative}\t${after.triangles}\t${after.openEdges}\t${after.nonManifoldEdges}\t${after.degenerateTriangles}\t${bytes.length}\tpacked`);
  }
  const beforeBytes = [...sources].filter(([k]) => k.startsWith('assets_lite/')).reduce((s, [, v]) => s + v.bytes.length, 0);
  const afterBytes = manifest.reduce((s, v) => s + v.bytes, 0);
  if (afterBytes > beforeBytes) throw new Error('A2 aggregate lite byte cap exceeded');
  console.log(`48 geometry/texture/rig gates passed; bytes ${beforeBytes} -> ${afterBytes}. Visual and animated acceptance require the report.`);
  return { manifest, validation };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length !== 2) { console.error('Usage: node tools/npc4_lite_geom.mjs <src-root> <out-root>'); process.exitCode = 2; }
  else rebuildAll(...args).catch(error => { console.error(error.stack); process.exitCode = 1; });
}
