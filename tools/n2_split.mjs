#!/usr/bin/env node
// A12: existing N1 + existing n2 + approved Design pixels -> clothing-only GLB.
// No topology reduction, network, external encoder or generated art.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../lib/three.module.js';
import { MeshoptDecoder } from '../lib/jsm/libs/meshopt_decoder.module.js';
import { readGlb, writeGlb, imageBytes, replaceImages } from './lib/glb_io.mjs';

const require = createRequire(new URL('../server/package.json', import.meta.url));
export const sharp = require('sharp');
sharp.concurrency(1);
export const THEMES = ['anh_trang_bien', 'cong_so', 'hai_dang', 'long_van', 'pho_cang', 'phuong_do', 'tet', 'trung_thu'];
export const IDENTITY_BONES = ['Head', 'head_end', 'headfront', 'neck', 'LeftHand', 'RightHand'];
export const sha256 = data => createHash('sha256').update(data).digest('hex');
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const types = { 5121: [1, 'getUint8', 255], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 4294967295],
  5120: [1, 'getInt8', 127], 5122: [2, 'getInt16', 32767], 5126: [4, 'getFloat32', 1] };
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

export async function readModel(input) {
  const bytes = typeof input === 'string' ? await fs.readFile(input) : Buffer.from(input);
  const model = readGlb(bytes), j = model.json;
  await MeshoptDecoder.ready;
  const views = j.bufferViews.map(v => {
    const e = v.extensions?.EXT_meshopt_compression;
    if (e) {
      assert.equal(e.buffer, 0); const out = new Uint8Array(e.count * e.byteStride);
      MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, model.bin.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, e.filter);
      return out;
    }
    assert.equal(v.buffer, 0);
    assert.ok((v.byteOffset || 0) + v.byteLength <= model.bin.length);
    return model.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  });
  const cache = new Map();
  const accessor = id => {
    if (cache.has(id)) return cache.get(id);
    const a = j.accessors[id]; assert.ok(a && !a.sparse && types[a.componentType] && widths[a.type], 'Unsupported accessor');
    const [size, method, scale] = types[a.componentType], width = widths[a.type], data = views[a.bufferView];
    const stride = j.bufferViews[a.bufferView].byteStride || size * width, offset = a.byteOffset || 0;
    assert.ok(offset + (a.count - 1) * stride + size * width <= data.byteLength);
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength), out = new Float64Array(a.count * width);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < width; k++) {
      let value = dv[method](offset + i * stride + k * size, true);
      if (a.normalized) value = Math.max(-1, value / scale);
      out[i * width + k] = value;
    }
    cache.set(id, out); return out;
  };
  return { ...model, bytes, accessor };
}

export function primitiveData(model, primitive = model.json.meshes[0].primitives[0]) {
  return { indices: model.accessor(primitive.indices), attributes: Object.fromEntries(Object.entries(primitive.attributes)
    .map(([name, id]) => [name, model.accessor(id)])), primitive };
}

export function identityIndices(model, primitive = model.json.meshes[0].primitives[0]) {
  const { indices, attributes: a } = primitiveData(model, primitive);
  const names = model.json.skins[0].joints.map(i => model.json.nodes[i].name);
  const keep = new Uint8Array(a.POSITION.length / 3);
  for (let i = 0; i < keep.length; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (IDENTITY_BONES.includes(names[a.JOINTS_0[i * 4 + k]])) w += a.WEIGHTS_0[i * 4 + k];
    keep[i] = w > .30 ? 1 : 0;
  }
  const out = [];
  for (let i = 0; i < indices.length; i += 3) if (keep[indices[i]] || keep[indices[i + 1]] || keep[indices[i + 2]])
    out.push(indices[i], indices[i + 1], indices[i + 2]);
  return out;
}

function clipSignature(model, anim) {
  return JSON.stringify({ channels: anim.channels.map(c => ({ ...c, target: { ...c.target, node: model.json.nodes[c.target.node].name } })),
    samplers: anim.samplers.map(s => [s.interpolation || 'LINEAR', [...model.accessor(s.input)], [...model.accessor(s.output)]]) });
}

export function auditRig(base, actor) {
  const b = base.json, a = actor.json, bs = b.skins[0], as = a.skins[0];
  const names = bs.joints.map(i => b.nodes[i].name), oldNames = as.joints.map(i => a.nodes[i].name);
  assert.equal(new Set(names).size, names.length, 'Duplicate N1 bone names');
  const mapping = oldNames.map(n => names.indexOf(n)); assert.ok(mapping.every(i => i >= 0), 'Unmapped n2 bone');
  const ib = base.accessor(bs.inverseBindMatrices), ia = actor.accessor(as.inverseBindMatrices);
  let maxBindError = 0;
  mapping.forEach((bi, ai) => { for (let k = 0; k < 16; k++) maxBindError = Math.max(maxBindError, Math.abs(ib[bi * 16 + k] - ia[ai * 16 + k])); });
  assert.ok(maxBindError < 1e-6, 'Different bind pose: retarget requires a new audited transform, refusing name-only substitution');
  for (const name of oldNames.concat('Armature')) {
    const clean = n => Object.fromEntries(Object.entries(n).filter(([k]) => !['children', 'mesh', 'skin'].includes(k)));
    assert.deepEqual(clean(a.nodes.find(n => n.name === name)), clean(b.nodes.find(n => n.name === name)), `Rest transform ${name}`);
    const parent = (g, name) => { const i = g.nodes.findIndex(n => n.name === name); return g.nodes.find(n => n.children?.includes(i))?.name || null; };
    assert.equal(parent(a, name), parent(b, name), `Bone hierarchy ${name}`);
  }
  const extraClips = a.animations.filter(anim => {
    const existing = b.animations.find(x => x.name === anim.name);
    return !existing || clipSignature(base, existing) !== clipSignature(actor, anim);
  });
  return { mapping, maxBindError, extraClips, clips: a.animations.map(a => a.name) };
}

// UV rasterisation of existing triangles only; padding never crosses a foreign island.
// callback receives a bind-space point and barycentric weights, no projected-image guessing.
export function rasterUV(model, primitive, size, select, callback, padding = 0) {
  const { indices, attributes: a } = primitiveData(model, primitive), uv = a.TEXCOORD_0, p = a.POSITION;
  const occupied = new Uint8Array(size * size), painted = new Int32Array(size * size).fill(-1);
  const point = new Float64Array(3);
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [indices[i], indices[i + 1], indices[i + 2]], selected = select(tri, a);
    const xs = tri.map(v => uv[v * 2] * size), ys = tri.map(v => uv[v * 2 + 1] * size);
    const den = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2]);
    if (Math.abs(den) < 1e-10) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(size - 1, Math.ceil(Math.max(...ys))); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(size - 1, Math.ceil(Math.max(...xs))); x++) {
        const u = ((ys[1] - ys[2]) * (x + .5 - xs[2]) + (xs[2] - xs[1]) * (y + .5 - ys[2])) / den;
        const v = ((ys[2] - ys[0]) * (x + .5 - xs[2]) + (xs[0] - xs[2]) * (y + .5 - ys[2])) / den, w = 1 - u - v;
        if (Math.min(u, v, w) < -1e-6) continue;
        const pixel = y * size + x; occupied[pixel] = 1;
        if (!selected) continue;
        for (let k = 0; k < 3; k++) point[k] = u * p[tri[0] * 3 + k] + v * p[tri[1] * 3 + k] + w * p[tri[2] * 3 + k];
        if (callback(pixel, point, tri, [u, v, w]) !== false) painted[pixel] = pixel;
      }
  }
  // 4-neighbour flood gives deterministic gutters without reaching another surface.
  let frontier = [];
  for (let i = 0; i < painted.length; i++) if (painted[i] >= 0) frontier.push(i);
  for (let d = 0; d < padding; d++) {
    const next = [];
    for (const i of frontier) for (const k of [i - size, i + size, i % size ? i - 1 : -1, i % size < size - 1 ? i + 1 : -1]) {
      if (k < 0 || k >= painted.length || occupied[k] || painted[k] >= 0) continue;
      painted[k] = painted[i]; next.push(k);
    }
    frontier = next;
  }
  return painted;
}

export async function paintedAlbedo(base, actor, key, gender, designRoot) {
  const pr = actor.json.meshes[0].primitives[0], material = actor.json.materials[pr.material];
  const albedo = actor.json.textures[material.pbrMetallicRoughness.baseColorTexture.index].source;
  const fixed = ['hai_dang', 'phuong_do', 'trung_thu'].includes(key) && gender === 'male';
  const filename = `${key}_${gender}/${key}_${gender}_albedo_fixed.png`;
  const bytes = fixed ? await fs.readFile(path.join(designRoot, filename)) : imageBytes(actor, albedo);
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 4096); assert.equal(info.height, 4096);
  const notes = fixed ? [{ entry: filename, sha256: sha256(bytes), action: 'exact approved PNG before one resize/encode' }] : [];
  const names = actor.json.skins[0].joints.map(i => actor.json.nodes[i].name);
  const groupWeight = (a, v, re) => [0, 1, 2, 3].reduce((sum, k) => sum + (re.test(names[a.JOINTS_0[v * 4 + k]]) ? a.WEIGHTS_0[v * 4 + k] : 0), 0);
  if (gender === 'male' && ['long_van', 'cong_so'].includes(key)) {
    const colour = key === 'long_van' ? [94, 143, 168] : [156, 74, 47];
    const ib = actor.accessor(actor.json.skins[0].inverseBindMatrices), joints = {};
    for (const name of ['LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'])
      joints[name] = new Vector3().setFromMatrixPosition(new Matrix4().fromArray(ib, names.indexOf(name) * 16).invert());
    let count = 0;
    const mask = rasterUV(actor, pr, 4096, (tri, a) => tri.some(v => groupWeight(a, v, /ForeArm|Spine|Hips/) > .2), (i, p) => {
      const side = p[0] > 0 ? 'Left' : 'Right', elbow = joints[side + 'ForeArm'], hand = joints[side + 'Hand'];
      const dx = hand.x - elbow.x, dy = hand.y - elbow.y, dz = hand.z - elbow.z;
      const s = ((p[0] - elbow.x) * dx + (p[1] - elbow.y) * dy + (p[2] - elbow.z) * dz) / (dx * dx + dy * dy + dz * dz);
      const cuff = Math.abs(p[0]) > .27 && s > .24 && s < .42;
      // Follow the authored zipper edges, measured on the original rest mesh.
      // The jacket opens asymmetrically: a constant |x| band paints the T-shirt.
      const trim = p[0] < 0 ? [[-.0714,.9423],[-.0613,1.0357],[-.0522,1.1266],[-.0491,1.2174],[-.0463,1.3082],[-.058,1.37]] :
        [[.0871,.9448],[.0809,1.0363],[.0748,1.1271],[.0657,1.2176],[.0567,1.3087],[.067,1.37]];
      let zip = false;
      if (p[2] > .08) for (let k = 0; k + 1 < trim.length; k++) {
        const [x0,y0] = trim[k], [x1,y1] = trim[k + 1];
        if (p[1] >= y0 && p[1] <= y1 && Math.abs(p[0] - x0 - (x1 - x0) * (p[1] - y0) / (y1 - y0)) < .0025) zip = true;
      }
      if (!cuff && !zip) return false;
      const rgb = data.subarray(i * 3, i * 3 + 3), luma = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
      const shade = clamp(luma / 150, .35, 1.18);
      for (let c = 0; c < 3; c++) data[i * 3 + c] = Math.round(clamp(colour[c] * shade, 0, 255));
      count++;
    }, 10);
    for (let i = 0; i < mask.length; i++) if (mask[i] >= 0 && mask[i] !== i) data.copy(data, i * 3, mask[i] * 3, mask[i] * 3 + 3);
    notes.push({ entry: `MANIFEST colour table: ${key}`, colour, changedTexels: count, action: 'cuff and zipper trim; original fabric shading retained; male only' });
  }
  // A12F review corrections are baked at source resolution before the single
  // tier resize/JPEG encode. Bind-space regions keep jacket/hem accents intact.
  if (key === 'long_van' && gender === 'male' || key === 'trung_thu') {
    const original = Buffer.from(data), size = info.width;
    const blurred = await sharp(original, { raw: { width: size, height: size, channels: 3 } }).blur(8).raw().toBuffer();
    const ib = actor.accessor(actor.json.skins[0].inverseBindMatrices), joints = {};
    for (const name of ['LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'])
      joints[name] = new Vector3().setFromMatrixPosition(new Matrix4().fromArray(ib, names.indexOf(name) * 16).invert());
    const alongArm = p => {
      const side = p[0] > 0 ? 'Left' : 'Right', e = joints[side + 'ForeArm'], h = joints[side + 'Hand'];
      return ((p[0] - e.x) * (h.x - e.x) + (p[1] - e.y) * (h.y - e.y) + (p[2] - e.z) * (h.z - e.z)) / e.distanceToSquared(h);
    };
    const isArm = gender === 'male';
    const region = new Uint8Array(size * size), coordinates = new Float32Array(size * size);
    rasterUV(actor, pr, size, (tri, a) => tri.some(v => groupWeight(a, v, isArm ? /ForeArm|Hand/ : /Hips|UpLeg|Leg/) > .2), (i, p) => {
      const s = isArm ? alongArm(p) : 0;
      if (isArm ? Math.abs(p[0]) > .27 && s > .42 && s < 1.2 : Math.abs(p[0]) > .10 && Math.abs(p[0]) < .29 && p[1] > .56 && p[1] < .975) {
        region[i] = 1; coordinates[i] = isArm ? s : p[1];
      }
      return false;
    });
    let changed = 0, repair;
    const changedMask = new Uint8Array(size * size);
    if (key === 'long_van') {
      // Clean ivory with a small cloud-blue tint from the approved #5E8FA8
      // cuff palette. Fine weave survives; the low-frequency stain does not.
      const colour = [202, 207, 203];
      for (let i = 0; i < region.length; i++) if (region[i]) {
        const detail = clamp((original[i * 3] - blurred[i * 3]) * .12, -2, 2);
        for (let c = 0; c < 3; c++) data[i * 3 + c] = Math.round(colour[c] + detail);
        changedMask[i] = 1; changed++;
      }
      repair = { finding: 'F1', region: 'forearm liner, s > 0.42; cuff unchanged', colour, action: 'clean cloud-ivory rebake; broad stain removed, fine weave limited to +/-2 RGB' };
    } else if (gender === 'male') {
      // Sample healthy skin on the same forearm ring. UV islands can be far
      // apart, so a UV-neighbour alone can sample the jacket or background.
      const samples = Array.from({ length: 48 }, () => [[], [], []]);
      for (let i = 0; i < region.length; i++) if (region[i]) {
        const [r, g, b] = original.subarray(i * 3, i * 3 + 3);
        if (r > 175 && g > 125 && b > 110 && r - g > 20 && r - g < 65 && g - b < 42)
          for (let c = 0; c < 3; c++) samples[Math.min(47, Math.floor(coordinates[i] * 40))][c].push(original[i * 3 + c]);
        if (r > 150 && g - b > 43 && r - b > 70) changedMask[i] = 1;
      }
      const tones = samples.map(channels => channels[0].length > 30 ? channels.map(a => a.sort((x, y) => x - y)[a.length >> 1]) : null);
      assert.ok(tones.some(Boolean), 'No healthy neighbouring forearm skin');
      // Include the antialiased edge of each stray yellow patch.
      for (let pass = 0; pass < 3; pass++) {
        const previous = changedMask.slice();
        for (let i = 0; i < region.length; i++) if (region[i] && !previous[i] &&
          (previous[i - size] || previous[i + size] || (i % size && previous[i - 1]) || (i % size < size - 1 && previous[i + 1]))) changedMask[i] = 1;
      }
      for (let i = 0; i < region.length; i++) if (changedMask[i]) {
        const bin = Math.min(47, Math.floor(coordinates[i] * 40)); let tone = tones[bin];
        for (let d = 1; !tone; d++) tone = tones[bin - d] || tones[bin + d];
        data.set(tone, i * 3); changed++;
      }
      repair = { finding: 'F2', region: 'forearms only, s > 0.42', action: 'inpaint stray ochre/yellow from healthy neighbouring skin rings; all intended hem accents untouched', sampleTones: tones };
    } else {
      // Lift the dark jacket projection on the trousers into neighbouring
      // beige cloth. Keep restrained high-frequency folds and pocket seams.
      const colour = [197, 170, 146];
      for (let i = 0; i < region.length; i++) if (region[i]) {
        const luma = .2126 * original[i * 3] + .7152 * original[i * 3 + 1] + .0722 * original[i * 3 + 2];
        const alpha = clamp((170 - luma) / 25); if (!alpha) continue;
        const detail = clamp((original[i * 3] - blurred[i * 3]) * .35, -12, 8);
        for (let c = 0; c < 3; c++) data[i * 3 + c] = Math.round(original[i * 3 + c] * (1 - alpha) + (colour[c] + detail) * alpha);
        changedMask[i] = 1; changed++;
      }
      repair = { finding: 'F3', region: 'outer hip/thigh cloth, y 0.56..0.975 m', colour, action: 'soften baked dark projection into adjacent beige; retain pocket/cloth high-frequency detail' };
    }
    const padded = rasterUV(actor, pr, size, () => true, i => changedMask[i] ? undefined : false, 10);
    let gutterTexels = 0;
    for (let i = 0; i < padded.length; i++) if (padded[i] >= 0 && padded[i] !== i) { data.copy(data, i * 3, padded[i] * 3, padded[i] * 3 + 3); gutterTexels++; }
    notes.push({ ...repair, changedTexels: changed, gutterTexels, sourcePixelSha256: sha256(original) });
  }
  return { data, width: info.width, height: info.height, notes, pixel_sha256: sha256(data) };
}

function writer() {
  const json = { asset: { version: '2.0', generator: 'Hai Phong A12 n2_split v1' }, scene: 0, scenes: [{ nodes: [] }], nodes: [],
    meshes: [], skins: [], animations: [], materials: [], textures: [], images: [], samplers: [], accessors: [], bufferViews: [], buffers: [] };
  const chunks = []; let size = 0;
  const view = (data, target) => {
    const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = (4 - size % 4) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; }
    const id = json.bufferViews.length; json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...(target ? { target } : {}) });
    chunks.push(b); size += b.length; return id;
  };
  const accessor = (data, type, componentType = 5126, target) => {
    const ArrayType = componentType === 5123 ? Uint16Array : componentType === 5125 ? Uint32Array : Float32Array;
    const values = ArrayType.from(data), a = { bufferView: view(values, target), componentType, count: data.length / widths[type], type };
    if (type === 'VEC3' || type === 'SCALAR') {
      a.min = Array(widths[type]).fill(Infinity); a.max = Array(widths[type]).fill(-Infinity);
      for (let i = 0; i < values.length; i++) { const c = i % widths[type]; a.min[c] = Math.min(a.min[c], values[i]); a.max[c] = Math.max(a.max[c], values[i]); }
    }
    json.accessors.push(a); return json.accessors.length - 1;
  };
  return { json, view, accessor, finish: () => { json.buffers = [{ byteLength: size }]; return writeGlb({ json, bin: Buffer.concat(chunks) }); } };
}

export async function splitOutfit({ base, actor, key, gender, lite = false, designRoot, painted }) {
  assert.ok(THEMES.includes(key) && ['male', 'female'].includes(gender));
  assert.equal(actor.json.meshes.length, 1); assert.equal(actor.json.meshes[0].primitives.length, 2);
  const audit = auditRig(base, actor), pr = actor.json.meshes[0].primitives[0], data = primitiveData(actor, pr);
  assert.equal(pr.material, 1, 'Unexpected clothing primitive');
  const out = writer(), j = out.json;
  // Keep the N1 rest hierarchy as a portable standalone skin. Runtime binds the
  // clothing to the already live N1 skeleton; these bones never enter the actor.
  j.nodes = structuredClone(base.json.nodes); j.scenes = structuredClone(base.json.scenes);
  for (const n of j.nodes) if (n.mesh != null) { n.mesh = 0; n.skin = 0; n.name = 'N2_clothing'; }
  j.skins = structuredClone(base.json.skins);
  j.skins[0].inverseBindMatrices = out.accessor(base.accessor(base.json.skins[0].inverseBindMatrices), 'MAT4');
  const used = [...new Set(data.indices)].sort((a, b) => a - b), remap = new Map(used.map((v, i) => [v, i]));
  const attributes = {};
  for (const [name, source] of Object.entries(data.attributes)) {
    const a = actor.json.accessors[pr.attributes[name]], width = widths[a.type], values = [];
    for (const v of used) for (let k = 0; k < width; k++) {
      const value = source[v * width + k];
      values.push(name === 'JOINTS_0' ? (data.attributes.WEIGHTS_0[v * 4 + k] ? audit.mapping[value] : 0) : value);
    }
    attributes[name] = out.accessor(values, a.type, name === 'JOINTS_0' ? 5123 : 5126, 34962);
  }
  j.meshes = [{ name: 'N2_clothing', primitives: [{ attributes, indices: out.accessor([...data.indices].map(v => remap.get(v)), 'SCALAR', used.length <= 65535 ? 5123 : 5125, 34963), material: 0 }] }];
  for (const anim of audit.extraClips) {
    const n = structuredClone(anim);
    for (const channel of n.channels) { channel.target.node = j.nodes.findIndex(v => v.name === actor.json.nodes[channel.target.node].name); assert.ok(channel.target.node >= 0, 'Unmapped animation target'); }
    for (let i = 0; i < n.samplers.length; i++) for (const k of ['input', 'output']) {
      const id = anim.samplers[i][k]; n.samplers[i][k] = out.accessor(actor.accessor(id), actor.json.accessors[id].type);
    }
    j.animations.push(n);
  }
  const art = painted || await paintedAlbedo(base, actor, key, gender, designRoot);
  const material = structuredClone(actor.json.materials[pr.material]);
  j.materials = [material]; const textureStats = [];
  for (const [kind, info] of [['albedo', material.pbrMetallicRoughness.baseColorTexture], ['orm', material.pbrMetallicRoughness.metallicRoughnessTexture], ['normal', material.normalTexture]]) {
    const t = actor.json.textures[info.index], oldImage = t.source, size = lite ? 1024 : kind === 'albedo' ? 2048 : kind === 'normal' ? 1024 : 512;
    const input = kind === 'albedo' ? sharp(art.data, { raw: { width: art.width, height: art.height, channels: 3 } }) : sharp(imageBytes(actor, oldImage));
    const bytes = await input.resize(size, size, { kernel: 'lanczos3' }).removeAlpha()
      .jpeg({ quality: kind === 'normal' ? 98 : 90, chromaSubsampling: '4:4:4', quantisationTable: 0 }).toBuffer();
    info.index = j.textures.length;
    j.images.push({ bufferView: out.view(bytes), mimeType: 'image/jpeg' });
    j.textures.push({ source: j.images.length - 1, sampler: j.samplers.length });
    j.samplers.push(structuredClone(actor.json.samplers?.[t.sampler] || { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }));
    textureStats.push({ kind, width: size, height: size, bytes: bytes.length, rgba8MipBytes: Math.ceil(size * size * 4 * 4 / 3) });
  }
  const extras = { version: 1, key, gender, requiresSharedBody: true, bodyMask: { version: 1, hiddenRegions: 0x3f,
    regions: ['torso', 'upperArms', 'forearms', 'hips', 'legs', 'feet'], identityBones: IDENTITY_BONES, threshold: .3, rule: 'keep triangle if any vertex identity weight > threshold' },
    boneNames: base.json.skins[0].joints.map(i => base.json.nodes[i].name), clips: audit.clips,
    sourceSha256: sha256(actor.bytes), baseSha256: sha256(base.bytes), repaintPixelSha256: art.pixel_sha256 };
  j.scenes[0].extras = { n2Split: extras };
  const bytes = out.finish(), geometryBytes = j.accessors.filter(a => a.bufferView != null).reduce((s, a) => s + j.bufferViews[a.bufferView].byteLength, 0);
  assert.ok(bytes.length <= (lite ? 4 : 12) * 1e6, `${key}/${gender}/${lite}: file budget ${bytes.length}`);
  const vram = textureStats.reduce((s, t) => s + t.rgba8MipBytes, 0) + geometryBytes;
  assert.ok(vram <= 64 * 1024 ** 2, `Incremental outfit VRAM ${vram}`);
  return { bytes, painted: art, manifest: { path: `${lite ? 'assets_lite' : 'assets'}/n2s/${key}_${gender}.glb`, bytes: bytes.length, sha256: sha256(bytes),
    triangles: data.indices.length / 3, vertices: used.length, textures: textureStats, source_sha256: sha256(actor.bytes), base_sha256: sha256(base.bytes),
    tool: `tools/n2_split.mjs v1; sharp ${sharp.versions.sharp}; jpeg q90/normal q98 4:4:4`,
    geometryBytes, vramBytes: vram, estimatedPackedBytes: Math.round(bytes.length - geometryBytes * .6),
    notes: { rigBindError: audit.maxBindError, jointMapping: audit.mapping, clipOverrides: audit.extraClips.map(a => a.name), inheritedClips: audit.clips,
      repaints: art.notes, repaintPixelSha256: art.pixel_sha256, packedEstimateOnly: 'geometry assumed 40% of raw; must measure gltfpack on host', rawGeometry: true } } };
}

export async function sharedBody(base, gender, lite) {
  const replacements = new Map(), textures = [];
  const material = base.json.materials[0], albedo = base.json.textures[material.pbrMetallicRoughness.baseColorTexture.index].source;
  const normal = base.json.textures[material.normalTexture.index].source;
  for (let i = 0; i < base.json.images.length; i++) {
    // A3 supplied already painted N1 GLBs. PNG after downsampling adds no
    // second lossy encode to their approved albedo or PBR maps.
    const size = lite ? 1024 : i === albedo ? 2048 : i === normal ? 1024 : 512;
    const keepOriginal = !lite && i === albedo;
    const bytes = keepOriginal ? imageBytes(base, i) : await sharp(imageBytes(base, i)).resize(size, size, { kernel: 'lanczos3' })
      .png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
    replacements.set(i, { bytes, mimeType: keepOriginal ? base.json.images[i].mimeType : 'image/png' });
    textures.push({ image: i, kind: i === albedo ? 'albedo' : i === normal ? 'normal' : 'orm', width: size, height: size, bytes: bytes.length, rgba8MipBytes: Math.ceil(size ** 2 * 4 * 4 / 3) });
  }
  const result = replaceImages(base, replacements);
  result.json.asset.generator = 'Hai Phong A12 shared N1 / n2_split v1';
  result.json.scenes[0].extras = { ...result.json.scenes[0].extras, n2SharedBody: { version: 1, gender, sourceSha256: sha256(base.bytes) } };
  const bytes = writeGlb(result), triangles = base.json.meshes.flatMap(m => m.primitives).reduce((s, p) => s + base.json.accessors[p.indices].count / 3, 0);
  const geometryBytes = base.json.accessors.reduce((s, a) => s + a.count * widths[a.type] * types[a.componentType][0], 0);
  return { bytes, manifest: { path: `${lite ? 'assets_lite' : 'assets'}/n2s/N1_body_${gender}.glb`, kind: 'shared-body', bytes: bytes.length, sha256: sha256(bytes),
    triangles, textures, source_sha256: sha256(base.bytes), geometryBytes,
    vramBytes: geometryBytes + textures.reduce((s, t) => s + t.rgba8MipBytes, 0),
    estimatedPackedBytes: Math.round(bytes.length - geometryBytes * .6), tool: `tools/n2_split.mjs v1; sharp ${sharp.versions.sharp}; PNG lossless after resize`,
    notes: { geometrySkinAnimationExact: true, rawGeometry: true, packedEstimateOnly: true,
      purpose: 'Seam-compatible body for worn outfits; full may also use this profile bare. Lite loads it only on first wear; albedo full unchanged',
      loadPolicy: lite ? 'outfit-only; bare lite must use legacy assets_lite/N1_Nam.glb or N1_Nu.glb (14900 triangles)' : 'shared full body',
      tradeoff: 'First lite wear fetches this body plus one outfit; later switches fetch one outfit. Removing clothes restores legacy lite geometry/material. No extra bytes/triangles for a bare lite actor.' } } };
}

export async function runPipeline(src, dest, { designRoot = path.join(src, 'design/A12'), rawDir, themes = THEMES } = {}) {
  await fs.access(path.join(designRoot, 'MANIFEST.md'));
  await fs.mkdir(dest, { recursive: true }); const manifest = [];
  async function emit(result) {
    const entry = result.manifest, file = path.join(dest, entry.path + '.gz'); await fs.mkdir(path.dirname(file), { recursive: true });
    const gzip = gzipSync(result.bytes, { level: 9 }); await fs.writeFile(file, gzip); entry.gzipBytes = gzip.length;
    if (rawDir) { const f = path.join(rawDir, entry.path); await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, result.bytes); }
    manifest.push(entry); await fs.writeFile(path.join(dest, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(JSON.stringify({ path: entry.path, bytes: entry.bytes, gzipBytes: entry.gzipBytes, triangles: entry.triangles }));
  }
  for (const gender of ['male', 'female']) {
    const base = await readModel(path.join(src, 'assets', gender === 'male' ? 'N1_Nam.glb' : 'N1_Nu.glb'));
    for (const lite of [false, true]) await emit(await sharedBody(base, gender, lite));
    for (const key of themes) {
      const actor = await readModel(path.join(src, 'assets/n2', `${key}_${gender}.glb`)); let painted;
      for (const lite of [false, true]) {
        const result = await splitOutfit({ base, actor, key, gender, lite, designRoot, painted }); painted = result.painted;
        await emit(result);
      }
    }
  }
  await fs.writeFile(path.join(dest, 'NEEDS_MESHOPT.txt'), manifest.map(m => `${m.path}\n  gltfpack -i INPUT/${m.path} -o PACKED/${m.path} -c -kn -km -ke -noq`).join('\n') +
    '\nDo not simplify/retexture. Preserve node names, materials and scene extras (-ke). Re-run A12 pose/mask tests against packed files. Estimated sizes are not measurements.\n' +
    'A12F: assets_lite/n2s/N1_body_* is OUTFIT-ONLY, never the default lite body. Keep legacy assets_lite/N1_Nam.glb and N1_Nu.glb unchanged. Publish with the A12F loader. First lite wear loads body + outfit; subsequent switches load one outfit.\n');
  await fs.writeFile(path.join(dest, 'SHA256SUMS'), manifest.map(m => `${m.sha256}  ${m.path}`).join('\n') + '\n');
  assert.ok(manifest.reduce((s, m) => s + m.gzipBytes, 0) <= 420 * 1024 ** 2, 'Export exceeds 420 MiB');
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [src, dest, ...args] = process.argv.slice(2);
  if (!src || !dest) throw Error('Usage: node tools/n2_split.mjs <src: assets/, design/A12/> <out-gzip> [--design dir] [--raw-dir dir] [--theme key]');
  const option = name => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
  await runPipeline(path.resolve(src), path.resolve(dest), { designRoot: option('--design') || process.env.A12_DESIGN_ROOT || path.join(src, 'design/A12'),
    rawDir: option('--raw-dir'), themes: option('--theme') ? [option('--theme')] : THEMES });
}
