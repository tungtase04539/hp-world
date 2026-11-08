#!/usr/bin/env node
// NK1c: geometry-only N1/D4 baker. No image decoder, native module, network or
// host action at import. Semantic references: n2_split readModel/rasterUV;
// frozen D4 SPEC sections 4.2, 5, 6. Source geometry is supplied, never npc4.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';
import { readGlb } from '../lib/glb_io.mjs';
import { faceLayers } from './face_layers.mjs';

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const norm = a => { const n = Math.hypot(...a); assert.ok(n > 1e-12, 'Degenerate anatomical axis'); return a.map(v => v / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sha256 = b => createHash('sha256').update(b).digest('hex');
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const types = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767],
  5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 4294967295], 5126: [4, 'getFloat32', 1] };
export const PATTERNS = Object.freeze({ PT0: 0, PT1: .018, PT2: .012, PT3: .025, PT4: .020, PT5: .008, PT6: .032 });

/** Port of the pure accessor/meshopt semantics, without the native wrapper. */
export async function readModel(input, { readFile } = {}) {
  const bytes = typeof input === 'string' ? await (readFile ?? (await import('node:fs/promises')).readFile)(input) : Buffer.from(input);
  const model = readGlb(bytes), j = model.json, cache = new Map(), views = new Map();
  let decoder;
  if (j.bufferViews?.some(v => v.extensions?.EXT_meshopt_compression)) {
    decoder = (await import('../../lib/jsm/libs/meshopt_decoder.module.js')).MeshoptDecoder;
    await decoder.ready;
  }
  const view = id => {
    if (views.has(id)) return views.get(id);
    const v = j.bufferViews?.[id]; assert.ok(v, 'Missing bufferView');
    const e = v.extensions?.EXT_meshopt_compression; let out;
    if (e) {
      assert.equal(e.buffer, 0); assert.ok(e.count > 0 && e.byteStride > 0 && (e.byteOffset ?? 0) + e.byteLength <= model.bin.length, 'Meshopt bounds');
      out = new Uint8Array(e.count * e.byteStride);
      decoder.decodeGltfBuffer(out, e.count, e.byteStride, model.bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter);
    } else {
      assert.equal(v.buffer, 0); assert.ok((v.byteOffset ?? 0) + v.byteLength <= model.bin.length, 'bufferView bounds');
      out = model.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    }
    views.set(id, out); return out;
  };
  const accessor = id => {
    if (cache.has(id)) return cache.get(id);
    const a = j.accessors?.[id]; assert.ok(a && !a.sparse && types[a.componentType] && widths[a.type], 'Unsupported accessor');
    const [size, method, scale] = types[a.componentType], width = widths[a.type], data = view(a.bufferView);
    const v = j.bufferViews[a.bufferView], stride = v.byteStride ?? v.extensions?.EXT_meshopt_compression?.byteStride ?? size * width, offset = a.byteOffset ?? 0;
    assert.ok(Number.isInteger(a.count) && a.count > 0 && stride >= size * width && offset + (a.count - 1) * stride + size * width <= data.byteLength, 'Accessor bounds');
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength), out = new Float64Array(a.count * width);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < width; k++) {
      let value = dv[method](offset + i * stride + k * size, true);
      if (a.normalized) value = Math.max(-1, value / scale);
      assert.ok(Number.isFinite(value), 'Non-finite accessor'); out[i * width + k] = value;
    }
    cache.set(id, out); return out;
  };
  return { ...model, bytes, accessor };
}

export function primitiveData(model, primitive = model.json.meshes[0].primitives[0]) {
  assert.ok((primitive.mode ?? 4) === 4, 'Only triangle primitives');
  const attributes = Object.fromEntries(Object.entries(primitive.attributes).map(([k, id]) => [k, model.accessor(id)]));
  const indices = primitive.indices === undefined ? Float64Array.from({ length: attributes.POSITION.length / 3 }, (_, i) => i) : model.accessor(primitive.indices);
  assert.ok(indices.length % 3 === 0 && indices.every(i => Number.isInteger(i) && i >= 0 && i * 3 < attributes.POSITION.length), 'Invalid triangle indices');
  return { attributes, indices, primitive };
}

/** Pixel-centre, unflipped glTF UVs and barycentrics match rasterUV upstream. */
export function rasterUV(model, primitive, size, select, callback, padding = 0) {
  assert.ok(Number.isInteger(size) && size > 0 && size <= 4096, 'Raster size');
  const { attributes: a, indices } = primitiveData(model, primitive), uv = a.TEXCOORD_0, p = a.POSITION;
  assert.ok(uv?.length === p.length / 3 * 2, 'TEXCOORD_0 required');
  const occupied = new Uint8Array(size * size), painted = new Int32Array(size * size).fill(-1), point = new Float64Array(3);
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

function invert4(m) {
  const a = Array.from({ length: 4 }, (_, r) => Array.from({ length: 8 }, (_, c) => c < 4 ? m[c * 4 + r] : +(c - 4 === r)));
  for (let c = 0; c < 4; c++) {
    let pivot = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[pivot][c])) pivot = r;
    assert.ok(Math.abs(a[pivot][c]) > 1e-12, 'Singular inverse bind'); [a[pivot], a[c]] = [a[c], a[pivot]];
    const v = a[c][c]; for (let k = 0; k < 8; k++) a[c][k] /= v;
    for (let r = 0; r < 4; r++) if (r !== c) { const v = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= v * a[c][k]; }
  }
  return Array.from({ length: 16 }, (_, i) => a[i % 4][4 + Math.floor(i / 4)]);
}

/** Mesh-local metres, using inverse binds rather than bone translation units. */
export function bodyFrame(model, primitive = model.json.meshes[0].primitives[0], skinIndex = 0) {
  const { attributes: a } = primitiveData(model, primitive), skin = model.json.skins?.[skinIndex];
  assert.ok(a.JOINTS_0 && a.WEIGHTS_0 && a.NORMAL && skin, 'Skinned POSITION/NORMAL/UV geometry required');
  const names = skin.joints.map(i => model.json.nodes[i].name), bind = model.accessor(skin.inverseBindMatrices), joints = {};
  assert.equal(new Set(names).size, names.length, 'Unique joint names required');
  names.forEach((name, i) => { const m = invert4(bind.subarray(i * 16, (i + 1) * 16)); joints[name] = m.slice(12, 15); });
  for (const name of ['Hips', 'neck', 'Head', 'headfront', ...['Left', 'Right'].flatMap(s => ['Arm', 'ForeArm', 'Hand', 'Foot', 'ToeBase'].map(n => s + n))]) assert.ok(joints[name], `Required anatomical joint ${name}`);
  let floor = Infinity, crown = -Infinity;
  for (let i = 1; i < a.POSITION.length; i += 3) { floor = Math.min(floor, a.POSITION[i]); crown = Math.max(crown, a.POSITION[i]); }
  const H = crown - floor; assert.ok(H > .5 && H < 3, 'POSITION must be actual metres, not centimetres');
  const up = [0, 1, 0], forward0 = sub(joints.headfront, joints.Head), forward = norm(sub(forward0, up.map(v => v * dot(forward0, up)))), right = norm(cross(up, forward));
  const bounds = { y: [Infinity, -Infinity] };
  let halfWidth = 0;
  const feet = {}, hands = {};
  for (const side of ['Left', 'Right']) {
    feet[side] = { min: Infinity, max: -Infinity, halfWidth: 0, forward: norm(sub(joints[side + 'ToeBase'], joints[side + 'Foot'])) };
    const axis = norm(sub(joints[side + 'Hand'], joints[side + 'ForeArm']));
    hands[side] = { axis, across: norm(cross(axis, forward)), min: Infinity, max: -Infinity, halfWidth: 0 };
  }
  for (let v = 0; v < a.POSITION.length / 3; v++) {
    const p = Array.from(a.POSITION.subarray(v * 3, v * 3 + 3));
    let head = 0;
    for (let k = 0; k < 4; k++) {
      const name = names[a.JOINTS_0[v * 4 + k]], w = a.WEIGHTS_0[v * 4 + k];
      if (/^(Head|head_end|headfront)$/.test(name)) head += w;
      for (const side of ['Left', 'Right']) if (name === side + 'Hand' && w > .3) {
        const hand = hands[side], d = sub(p, joints[side + 'Hand']), along = dot(d, hand.axis);
        hand.min = Math.min(hand.min, along); hand.max = Math.max(hand.max, along); hand.halfWidth = Math.max(hand.halfWidth, Math.abs(dot(d, hand.across)));
      }
      for (const side of ['Left', 'Right']) if (name === side + 'Foot' || name === side + 'ToeBase') {
        if (w < .3) continue;
        const f = feet[side], d = sub(p, joints[side + 'Foot']), along = dot(d, f.forward);
        f.min = Math.min(f.min, along); f.max = Math.max(f.max, along); f.halfWidth = Math.max(f.halfWidth, Math.abs(dot(d, right)));
      }
    }
    if (head > .3) { const d = sub(p, joints.Head); halfWidth = Math.max(halfWidth, Math.abs(dot(d, right))); bounds.y[0] = Math.min(bounds.y[0], p[1]); bounds.y[1] = Math.max(bounds.y[1], p[1]); }
  }
  assert.ok(halfWidth > 0 && bounds.y[1] > bounds.y[0], 'Measured head surface required');
  return { names, joints, H, floor, crown, up, forward, right, feet, hands,
    head: { origin: joints.Head, halfWidth, minY: bounds.y[0], maxY: bounds.y[1] },
    sourceSha256: sha256(model.bytes) };
}

const projected = (p, a, b) => { const d = sub(b, a); return dot(sub(p, a), d) / dot(d, d); };
export function armCoordinate(p, frame, side) {
  const a = frame.joints[side + 'Arm'], e = frame.joints[side + 'ForeArm'], w = frame.joints[side + 'Hand'];
  const t0 = projected(p, a, e), t1 = projected(p, e, w);
  const distance = (t, a, b) => Math.hypot(...sub(p, a.map((v, k) => v + clamp(t) * (b[k] - v))));
  return distance(t0, a, e) <= distance(t1, e, w) ? .5 * t0 : .5 + .5 * t1;
}

export function surfacePoint(model, frame, tri, bary, point, primitive = model.json.meshes[0].primitives[0], prepared) {
  const a = prepared ?? primitiveData(model, primitive).attributes, normal = [0, 0, 0], groups = { head: 0, hand: 0, arm: 0, leg: 0, foot: 0, left: 0, right: 0 };
  for (let v = 0; v < 3; v++) {
    for (let c = 0; c < 3; c++) normal[c] += a.NORMAL[tri[v] * 3 + c] * bary[v];
    for (let k = 0; k < 4; k++) {
      const name = frame.names[a.JOINTS_0[tri[v] * 4 + k]], w = a.WEIGHTS_0[tri[v] * 4 + k] * bary[v];
      if (/^(Head|head_end|headfront|neck)$/.test(name)) groups.head += w;
      if (/Hand$/.test(name)) groups.hand += w;
      if (/(Arm|ForeArm|Shoulder)$/.test(name)) groups.arm += w;
      if (/(UpLeg|Leg)$/.test(name)) groups.leg += w;
      if (/(Foot|ToeBase)$/.test(name)) groups.foot += w;
      if (/^Left/.test(name)) groups.left += w;
      if (/^Right/.test(name)) groups.right += w;
    }
  }
  const side = groups.left >= groups.right ? 'Left' : 'Right', n = Math.hypot(...normal);
  const unit = n > 1e-9 ? normal.map(v => v / n) : [0, 0, 1];
  return { point: Array.from(point), normal: unit, groups, side, arm: armCoordinate(point, frame, side),
    h: (point[1] - frame.floor) / frame.H, front: dot(sub(point, frame.joints.Hips), frame.forward) >= 0,
    luma: clamp(.5 * (1 - .10 * (1 - Math.abs(unit[1])) - .06 * Math.max(0, -dot(unit, frame.forward))), .35, .5) };
}

export function garmentRule(garment, sex, variant = '') {
  assert.ok(garment?.sexes?.includes(sex), 'Garment/sex mismatch');
  assert.ok(['', 'untucked', 'tied', 'short', 'none', 'rolled'].includes(variant), 'Unknown garment variant');
  if (variant === 'untucked') assert.equal(garment.id, 'G04');
  if (variant === 'tied') assert.equal(garment.id, 'G09');
  if (['none', 'short'].includes(variant)) assert.equal(garment.id, 'G10');
  let sleeve = garment.sleeve;
  if (garment.id === 'G06') sleeve = sex === 'F' ? 'long' : 'short';
  if (garment.id === 'G10') sleeve = variant === 'short' ? 'short' : 'none';
  if (garment.id === 'G09' && variant === 'tied') sleeve = 'short';
  const sleeveEnd = /rolled/.test(sleeve) ? .68 : /3\/4/.test(sleeve) ? .72 : /long/.test(sleeve) ? 1 : /short/.test(sleeve) ? .42 : .05;
  return { id: garment.id, sex, variant, sleeveEnd, rolledSleeve: /rolled/.test(sleeve),
    hemTop: variant === 'untucked' ? .47 : garment.hemTopH,
    hemBottom: variant === 'rolled' ? .13 : garment.id === 'G14' && sex === 'M' ? .03 : garment.hemBottomH,
    rolledTrousers: variant === 'rolled', classB: ['G13', 'G15', 'G19'].includes(garment.id) || garment.id === 'G14' && sex === 'F' };
}

/** D4 physical rules. Weights [top,bottom,trim,foot]; skin is the remainder. */
export function garmentSample(sample, rule, frame) {
  const { point: p, h, groups: g, arm, front } = sample, H = frame.H;
  let channel = -1;
  if (g.head <= .30 && g.hand <= .30) {
    if (g.arm > .35) channel = arm <= rule.sleeveEnd ? 0 : -1;
    else if (h >= rule.hemTop) channel = 0;
    else if (h >= rule.hemBottom) channel = 1;
    if (['G09', 'G18'].includes(rule.id) && g.arm <= .35) channel = h >= (rule.id === 'G09' && rule.variant === 'tied' ? .52 : .56) ? 0 : h >= rule.hemBottom ? 1 : -1;
    if (rule.id === 'G15' && channel === 1) channel = 0;
    if (rule.id === 'G14' && rule.sex === 'M' && channel === 0 && (g.arm > .35 || front && Math.abs(dot(sub(p, frame.joints.Hips), frame.right)) < (.025 + Math.max(0, h - .62) * .24))) channel = 2;
    if (rule.id === 'G09' && rule.variant === 'tied' && channel === 0) channel = 2;
    // The top wins only while it covers the surface. The class-B skirt/panels
    // have their own geometry; the painted base keeps the D4 colour below them.
    if (['G13', 'G19'].includes(rule.id) && g.arm <= .35 && h < .56 && h >= rule.hemBottom) channel = 1;
    if (rule.id === 'G14' && rule.sex === 'F' && g.arm <= .35 && h < .50 && h >= .24) channel = 1;
    if (rule.id === 'G18' && channel === 0) {
      const x = Math.abs(dot(sub(p, frame.joints.Hips), frame.right));
      if (g.arm > .35 || h > .76 || x > .115 && h > .60) channel = 2;
    }
    const x = Math.abs(dot(sub(p, frame.joints.Hips), frame.right));
    const belowNeck = frame.joints.neck[1] - p[1];
    const collar = channel === 0 && g.arm <= .35 && belowNeck >= 0 && belowNeck < .025 && x < .095;
    const upperArm = Math.hypot(...sub(frame.joints[sample.side + 'ForeArm'], frame.joints[sample.side + 'Arm']));
    const foreArm = Math.hypot(...sub(frame.joints[sample.side + 'Hand'], frame.joints[sample.side + 'ForeArm']));
    const armMetres = t => t <= .5 ? t * 2 * upperArm : upperArm + (t - .5) * 2 * foreArm;
    const cuff = channel === 0 && g.arm > .35 && armMetres(rule.sleeveEnd) - armMetres(arm) <= (rule.rolledSleeve ? .035 : .030);
    if (rule.rolledSleeve && cuff || ['G05', 'G07', 'G12'].includes(rule.id) && (collar || cuff)) channel = 2;
    if (rule.id === 'G03' && Math.abs(h - .56) * H <= .0175 && g.arm <= .35) channel = 2;
    if (rule.rolledTrousers && channel === 1 && (h - .13) * H < .040) channel = 2;
    if (['G03', 'G04', 'G05', 'G06', 'G07', 'G09', 'G12', 'G19'].includes(rule.id) && channel === 0 && front && g.arm <= .35) {
      const width = ['G07', 'G09'].includes(rule.id) ? .008 : .022;
      if (x < width / 2 && h > Math.max(rule.hemTop, .57) && h < .83) channel = 2;
    }
    if (rule.id === 'G17' && channel === 0 && front && g.arm <= .35) {
      // Original double-breasted seam and 2x4 buttons, all in D4's trim slot.
      const dy = Array.from({ length: 4 }, (_, i) => Math.abs((h - (.60 + i * .036)) * H));
      if (Math.abs(x - .044) < .004 && h > .57 && h < .83 || dy.some(y => (x - .044) ** 2 + y * y < .0035 ** 2)) channel = 2;
    }
    if (rule.id === 'G08' && channel >= 0 && (g.arm <= .35 && Math.abs(h - .72) * H < .025 || g.leg > .25 && [ .18, .10 ].some(y => Math.abs(h - y) * H < .025))) channel = 2;
    if (rule.id === 'G10' && channel === 0 && x > .13) channel = 2;
    if (rule.id === 'G11' && channel >= 0 && Math.abs(dot(sample.normal, frame.right)) > .75) {
      const z = dot(sub(p, frame.joints.Hips), frame.forward);
      if (Math.abs(z - .012) < .004 || Math.abs(z + .012) < .004) channel = 2;
    }
    if (rule.id === 'G16' && channel === 0 && front && h > .72 && h < .82 && Math.abs(x - .025) < .003) channel = 2;
  }
  const weights = [0, 0, 0, 0]; if (channel >= 0) weights[channel] = 1;
  // Shared fold/AO plus original detail, in metres. Neutral .5 stays exact in
  // reconstruction; 8-bit storage has the explicitly measured 0.5/255 error.
  let detail = 0;
  if (channel >= 0) {
    const seam = Math.abs(h - rule.hemTop) * H < .0025 || Math.abs(h - rule.hemBottom) * H < .0025;
    if (seam) detail += .035;
    if (front && g.arm <= .35 && ['G03', 'G04', 'G05', 'G06', 'G12', 'G17', 'G19'].includes(rule.id)) {
      const count = rule.id === 'G03' ? 6 : rule.id === 'G17' ? 4 : rule.id === 'G05' ? 2 : 5;
      for (let i = 0; i < count; i++) for (const bx of rule.id === 'G17' ? [-.044, .044] : [0]) {
        const dx = dot(sub(p, frame.joints.Hips), frame.right) - bx, dy = (h - ((rule.id === 'G05' ? .77 : .60) + i * .036)) * H;
        if (dx * dx + dy * dy < .0035 ** 2) detail += .07;
      }
    }
    if (front && g.arm <= .35 && ['G07', 'G08'].includes(rule.id)) {
      const x = Math.abs(dot(sub(p, frame.joints.Hips), frame.right));
      if (Math.abs(x - .09) < .038 && Math.abs(h - .65) * H < .003) detail += .055;
      if (rule.id === 'G08' && Math.abs(x - .09) < .038 && Math.abs(h - .76) * H < .003) detail += .055;
    }
  }
  return { weights, luma: clamp(sample.luma - detail, .2, .8), sharedLuma: sample.luma };
}

export function footwearSample(sample, id, frame) {
  assert.ok(/^F0[1-9]$/.test(id), 'Unknown footwear');
  const line = id === 'F05' ? .16 : id === 'F06' ? .07 : .035;
  if (sample.h > line || sample.groups.head > .3 || sample.groups.hand > .3) return 0;
  if (!['F01', 'F02', 'F08'].includes(id)) return 1;
  if (sample.groups.foot < .15) return 0;
  if (sample.h < .006) return 1;
  const f = frame.feet[sample.side], d = sub(sample.point, frame.joints[sample.side + 'Foot']);
  const along = (dot(d, f.forward) - f.min) / Math.max(.01, f.max - f.min), across = dot(d, frame.right);
  if (id === 'F08') return +(Math.abs(along - .60 - Math.abs(across) * 3) < .045);
  if (id === 'F02') return +(Math.abs(along - .60) < .07 || Math.abs(along - .22) < .055 || along < .2 && Math.abs(across) > f.halfWidth * .55);
  const band = along > .24 && along < .73;
  const hole = Math.abs(across) < f.halfWidth * .6 && Math.abs((along * 7) % 1 - .5) < .16;
  return +(band && !hole);
}

function noise(x, y, seed = 23) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ seed;
  n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
export function patternSample(id, point, normal = [0, 0, 1], physicalScale = 1) {
  assert.ok(Object.hasOwn(PATTERNS, id), 'Unknown pattern');
  assert.ok(Number.isFinite(physicalScale) && physicalScale > 0, 'Physical scale must convert object units to metres');
  if (id === 'PT0') return 0;
  // Dominant-axis object projection; no root scale or source UV scale enters.
  const horizontal = Math.abs(normal[0]) > Math.abs(normal[2]) ? point[2] : point[0];
  const pitch = PATTERNS[id], fract = v => v - Math.floor(v), u = fract(horizontal * physicalScale / pitch), v = fract(point[1] * physicalScale / pitch);
  if (id === 'PT1') return +(Math.min(u, 1 - u) < .065 || Math.min(v, 1 - v) < .065);
  if (id === 'PT2') return +(u < .20);
  if (id === 'PT3') {
    const x = u - .5, y = v - .5, petals = [[.16, 0], [-.16, 0], [0, .16], [0, -.16]];
    return +(petals.some(([a, b]) => (x - a) ** 2 + (y - b) ** 2 < .105 ** 2) || x * x + y * y < .07 ** 2);
  }
  if (id === 'PT4') return +((u - .5) ** 2 + (v - .5) ** 2 < .16 ** 2);
  if (id === 'PT5') return +(v < .16);
  // Periodic, deterministic textile grain; PT6 modulates luma, never slot 12.
  return noise(Math.floor(u * 128), Math.floor(v * 128));
}

export function reconstructGarment(weights, luma, palette, pattern = 0, melange = false) {
  assert.ok(weights.length === 4 && weights.every(v => v >= 0 && v <= 1) && weights.reduce((a, b) => a + b, 0) <= 1 + 1e-12, 'Linear weights must form a simplex');
  const skin = Math.max(0, 1 - weights.reduce((a, b) => a + b, 0)), shade = clamp(luma * (melange ? .94 + .12 * pattern : 1) * 2, 0, 1.6);
  return [0, 1, 2].map(c => (weights[0] * ((1 - (melange ? 0 : pattern)) * palette[0][c] + (melange ? 0 : pattern) * palette[12][c]) + weights[1] * palette[1][c] + weights[2] * palette[2][c] + weights[3] * palette[8][c] + skin * palette[3][c]) * shade);
}

export function reconstructPart(rgb, luma, slots, palette) {
  assert.ok(rgb.length === 3 && slots.length === 4 && rgb.every(v => v >= 0) && rgb.reduce((a, b) => a + b, 0) <= 1 + 1e-12, 'PartTint simplex');
  const weights = [...rgb, Math.max(0, 1 - rgb.reduce((a, b) => a + b, 0))];
  return [0, 1, 2].map(c => weights.reduce((s, w, i) => s + w * palette[slots[i]][c], 0) * clamp(luma * 2, 0, 1.6));
}

/**
 * Explicit NK1k partition domain: each input cell is a UV-bounded surface patch
 * with constant semantic support. Clip source triangles at these cell edges,
 * duplicate boundary vertices with their barycentrics, then remap each part's UV.
 * Five garment channels plus pattern survive. A >4-support cell is rejected:
 * it must be split BEFORE filtering, not approximated or silently dropped.
 */
export function partitionTint(cells, { strategy = 'compact' } = {}) {
  assert.ok(['compact', 'semantic'].includes(strategy), 'Unknown partition strategy');
  const parts = [], mapped = [];
  for (const cell of cells) {
    const w = cell.weights, pat = cell.melange ? 0 : cell.pattern ?? 0;
    assert.ok(w.length === 4 && w.every(v => v >= 0) && w.reduce((a, b) => a + b, 0) <= 1 + 1e-12 && pat >= 0 && pat <= 1, 'Partition simplex');
    const channels = new Map([[0, w[0] * (1 - pat)], [1, w[1]], [2, w[2]], [8, w[3]], [3, Math.max(0, 1 - w.reduce((a, b) => a + b, 0))], [12, w[0] * pat]]);
    const support = [...channels].filter(([, v]) => v > 1e-12).map(([k]) => k).sort((a, b) => a - b);
    assert.ok(support.length <= 4, 'PARTITION_SUPPORT_GT4: split source boundaries before filtering');
    let part = parts.find(p => strategy === 'semantic' ? p.support.join(',') === support.join(',') : new Set([...p.support, ...support]).size <= 4);
    if (!part) { part = { id: parts.length, support: [], cells: [] }; parts.push(part); }
    part.support = [...new Set([...part.support, ...support])].sort((a, b) => a - b); part.cells.push(cell.id);
    mapped.push({ cell, part, channels });
  }
  for (const p of parts) p.aSlot = [...p.support, ...Array(4 - p.support.length).fill(p.support[0] ?? 3)];
  const patches = mapped.map(({ cell, part, channels }) => {
    const rgb = part.aSlot.slice(0, 3).map((s, i) => part.aSlot.indexOf(s) === i ? channels.get(s) ?? 0 : 0);
    // If a fourth slot repeats, the first occurrence holds that weight; the
    // remainder remains zero. Unique fourth slots carry the exact remainder.
    const luma = cell.luma * (cell.melange ? .94 + .12 * (cell.pattern ?? 0) : 1);
    return { id: cell.id, part: part.id, rgb, luma, ...(cell.rect ? { rect: cell.rect } : {}) };
  });
  return { schema: 'npc5-partition/1', format: 'PartTint', colourSpace: 'linear', parts, patches,
    boundary: 'clip source triangles at semantic/UV cell boundaries; preserve POSITION/NORMAL/JOINTS/WEIGHTS via barycentrics; duplicate per-part boundary vertices; aSlot constant per subpart',
    filtering: 'bake each subpart separately; extrude its gutter at every mip; clamp maxMip before gutters vanish; never average different aSlot values',
    resident: { channels: 'RGB weights + luma A', separateLumaPages: 0, maxPaletteSlots: 4 } };
}

/** Sutherland-Hodgman UV clipping, returning source-triangle barycentrics. */
export function clipTriangleToRect(uv, rect) {
  assert.ok(uv.length === 3 && rect.length === 4, 'Triangle/rect required');
  let poly = uv.map((v, i) => ({ uv: [...v], bary: [+(i === 0), +(i === 1), +(i === 2)] }));
  for (const [axis, edge, sign] of [[0, rect[0], 1], [1, rect[1], 1], [0, rect[2], -1], [1, rect[3], -1]]) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ia = (a.uv[axis] - edge) * sign >= 0, ib = (b.uv[axis] - edge) * sign >= 0;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (edge - a.uv[axis]) / (b.uv[axis] - a.uv[axis]); out.push({ uv: a.uv.map((v, k) => v + (b.uv[k] - v) * t), bary: a.bary.map((v, k) => v + (b.bary[k] - v) * t) }); }
    }
    poly = out;
  }
  return poly;
}

// PNG uses an explicitly specified fixed-Huffman DEFLATE encoder. Unlike a
// system compression heuristic, these bytes do not depend on OS/zlib version.
// zlib framing and PNG CRCs are standard; filter 0 preserves lossless weights.
const reverseBits = (n, bits) => { let r = 0; for (let i = 0; i < bits; i++) { r = r << 1 | n & 1; n >>>= 1; } return r; };
const literalCodes = Array.from({ length: 288 }, (_, s) => {
  const bits = s < 144 ? 8 : s < 256 ? 9 : s < 280 ? 7 : 8;
  const code = s < 144 ? 48 + s : s < 256 ? 400 + s - 144 : s < 280 ? s - 256 : 192 + s - 280;
  return [reverseBits(code, bits), bits];
});
const lengthBase = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const lengthExtra = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const distanceBase = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const distanceExtra = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
export function deterministicZlib(input) {
  const b = Buffer.from(input), out = Buffer.alloc(Math.ceil(b.length * 1.14) + 128), table = new Int32Array(65536).fill(-1);
  let at = 2, bits = 0, nbits = 0; out[0] = 0x78; out[1] = 0x01;
  const write = (value, count) => { bits |= value << nbits; nbits += count; while (nbits >= 8) { out[at++] = bits & 255; bits >>>= 8; nbits -= 8; } };
  const symbol = s => write(...literalCodes[s]);
  const key = i => (Math.imul((b[i] << 16) | (b[i + 1] << 8) | b[i + 2], -1640531535) >>> 16) & 65535;
  write(3, 3); // BFINAL=1, BTYPE=01, least significant bit first.
  for (let i = 0; i < b.length;) {
    const k = i + 2 < b.length ? key(i) : 0, prev = i + 2 < b.length ? table[k] : -1;
    if (i + 2 < b.length) table[k] = i;
    let length = 0;
    if (prev >= 0 && i - prev <= 32768 && b[prev] === b[i] && b[prev + 1] === b[i + 1] && b[prev + 2] === b[i + 2]) {
      length = 3; while (length < 258 && i + length < b.length && b[prev + length] === b[i + length]) length++;
    }
    if (length < 3) { symbol(b[i++]); continue; }
    let li = lengthBase.length - 1;
    while (lengthBase[li] > length) li--;
    symbol(257 + li); write(length - lengthBase[li], lengthExtra[li]);
    const distance = i - prev; let di = distanceBase.length - 1;
    while (distanceBase[di] > distance) di--;
    write(reverseBits(di, 5), 5); write(distance - distanceBase[di], distanceExtra[di]);
    for (let j = 1; j < length && i + j + 2 < b.length; j++) table[key(i + j)] = i + j;
    i += length;
  }
  symbol(256); if (nbits) out[at++] = bits & 255;
  let a = 1, c = 0;
  for (let i = 0; i < b.length;) { const end = Math.min(b.length, i + 5552); for (; i < end; i++) { a += b[i]; c += a; } a %= 65521; c %= 65521; }
  out.writeUInt32BE(((c << 16) | a) >>> 0, at); at += 4;
  return out.subarray(0, at);
}

export function encodePNG(width, height, data, channels = 4) {
  assert.ok(Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && [1, 4].includes(channels) && data.length === width * height * channels, 'PNG dimensions');
  const stride = width * channels, scan = Buffer.alloc((stride + 1) * height), raw = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  for (let y = 0; y < height; y++) raw.copy(scan, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = channels === 1 ? 0 : 6;
  const chunk = (type, payload) => {
    const t = Buffer.from(type), len = Buffer.alloc(4), checksum = Buffer.alloc(4); len.writeUInt32BE(payload.length); checksum.writeUInt32BE(crc32(Buffer.concat([t, payload])));
    return Buffer.concat([len, t, payload, checksum]);
  };
  // No sRGB/gAMA/iCCP chunks: masks and luma must be sampled as linear data.
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deterministicZlib(scan)), chunk('IEND', Buffer.alloc(0))]);
}

const quantize = weights => {
  const out = weights.map(v => Math.floor(clamp(v) * 255));
  const target = Math.min(255, Math.round(weights.reduce((a, b) => a + b, 0) * 255));
  const order = weights.map((v, i) => [i, v * 255 - out[i]]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  let left = target - out.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i++, left--) out[order[i % order.length][0]]++;
  return out;
};

export function patternPage(size = 512) {
  assert.equal(size, 512, 'D4 shared page is 512 square');
  const levels = [], tiles = Object.keys(PATTERNS).filter(id => id !== 'PT0').map((id, i) => ({ id, mips: [], pitchM: PATTERNS[id], modulates: id === 'PT6' ? 'top-luma' : 'top-ink' }));
  for (let level = 0; level <= 4; level++) {
    const width = size >> level, pixels = Buffer.alloc(width * width), inner = 128 >> level, gutter = 16 >> level, cell = 160 >> level;
    for (let i = 0; i < tiles.length; i++) {
      const x = i % 3 * cell + gutter, y = Math.floor(i / 3) * cell + gutter, tile = tiles[i];
      tile.mips.push({ x, y, width: inner, height: inner, gutter });
      for (let py = -gutter; py < inner + gutter; py++) for (let px = -gutter; px < inner + gutter; px++) {
        let value = 0;
        // Downsample the periodic tile independently, including its periodic
        // gutter. No global page filter can sample a neighbour's slot.
        const samples = 1 << level;
        for (let sy = 0; sy < samples; sy++) for (let sx = 0; sx < samples; sx++) {
          const tx = ((px * samples + sx) % 128 + 128) % 128, ty = ((py * samples + sy) % 128 + 128) % 128;
          value += patternSample(tile.id, [(tx + .5) / 128 * tile.pitchM, (ty + .5) / 128 * tile.pitchM, 0]);
        }
        pixels[(y + py) * width + x + px] = Math.round(value / (samples * samples) * 255);
      }
    }
    levels.push({ width, height: width, pixels });
  }
  return { width: size, height: size, levels, tiles, maxMip: 4, pt0: 'bypass; zero ink', projection: 'dominant-normal-axis object space, metres; apply only to top weight' };
}

export function mipTiles({ pixels, width, height, channels = 4, slots, maxMip = 0 }) {
  // Generic isolated-slot mip generator for NK1k. Rectangles contain only the
  // slot interior; gutter is regenerated from that slot at EVERY level.
  const output = [];
  for (let level = 0; level <= maxMip; level++) {
    const w = Math.max(1, width >> level), h = Math.max(1, height >> level), data = Buffer.alloc(w * h * channels), rects = [];
    for (const slot of slots) {
      const scale = 2 ** level, r = { x: Math.floor(slot.x / scale), y: Math.floor(slot.y / scale), width: Math.max(1, Math.floor(slot.width / scale)), height: Math.max(1, Math.floor(slot.height / scale)), gutter: Math.floor(slot.gutter / scale) };
      assert.ok(r.gutter >= 1, 'Mip clamp required before gutter vanishes');
      assert.ok(r.x >= r.gutter && r.y >= r.gutter && r.x + r.width + r.gutter <= w && r.y + r.height + r.gutter <= h, 'Mip slot bounds');
      assert.ok(rects.every(b => r.x + r.width + r.gutter <= b.x - b.gutter || b.x + b.width + b.gutter <= r.x - r.gutter || r.y + r.height + r.gutter <= b.y - b.gutter || b.y + b.height + b.gutter <= r.y - r.gutter), 'Mip slots overlap'); rects.push(r);
      for (let y = -r.gutter; y < r.height + r.gutter; y++) for (let x = -r.gutter; x < r.width + r.gutter; x++) for (let c = 0; c < channels; c++) {
        let sum = 0, count = 0;
        const bx = clamp(x, 0, r.width - 1) * scale, by = clamp(y, 0, r.height - 1) * scale;
        for (let yy = 0; yy < scale; yy++) for (let xx = 0; xx < scale; xx++) {
          const px = slot.x + Math.min(slot.width - 1, bx + xx), py = slot.y + Math.min(slot.height - 1, by + yy);
          sum += pixels[(py * width + px) * channels + c]; count++;
        }
        data[((r.y + y) * w + r.x + x) * channels + c] = Math.floor(sum / count);
      }
    }
    output.push({ width: w, height: h, pixels: data, slots: rects });
  }
  return output;
}

export function rasterSurface(model, size, primitive = model.json.meshes[0].primitives[0]) {
  const frame = bodyFrame(model, primitive), n = size * size;
  const data = new Float32Array(n * 18), sourceTriangle = new Int32Array(n).fill(-1);
  // Retain the source triangle at each painted sample for the partition handoff.
  const prepared = primitiveData(model, primitive), indices = prepared.indices, triIds = new Map();
  for (let i = 0; i < indices.length; i += 3) triIds.set(`${indices[i]},${indices[i + 1]},${indices[i + 2]}`, i / 3);
  const painted = rasterUV(model, primitive, size, () => true, (i, point, tri, bary) => {
    const s = surfacePoint(model, frame, tri, bary, point, primitive, prepared.attributes), o = i * 18;
    data.set([...s.point, ...s.normal, s.h, s.arm, s.luma, s.groups.head, s.groups.hand, s.groups.arm, s.groups.leg, s.groups.foot, +(s.side === 'Left'), +s.front, ...faceCoordinates(s, frame).uv], o);
    sourceTriangle[i] = triIds.get(tri.join(','));
  }, 4);
  return { size, frame, data, painted, sourceTriangle };
}

function getSample(surface, i, sample) {
  const o = i * 18, d = surface.data;
  for (let c = 0; c < 3; c++) { sample.point[c] = d[o + c]; sample.normal[c] = d[o + 3 + c]; }
  sample.h = d[o + 6]; sample.arm = d[o + 7]; sample.luma = d[o + 8];
  sample.groups.head = d[o + 9]; sample.groups.hand = d[o + 10]; sample.groups.arm = d[o + 11]; sample.groups.leg = d[o + 12]; sample.groups.foot = d[o + 13];
  sample.side = d[o + 14] ? 'Left' : 'Right'; sample.front = !!d[o + 15];
  sample.uv[0] = d[o + 16]; sample.uv[1] = d[o + 17];
  return sample;
}
const emptySample = () => ({ point: [0, 0, 0], normal: [0, 0, 1], h: 0, arm: 0, luma: .5, groups: {}, side: 'Left', front: true, uv: [0, 0] });

function faceCoordinates(sample, frame) {
  const p = sample.point, head = frame.head;
  if (sample.groups.hand > .30) {
    const wrist = frame.joints[sample.side + 'Hand'], hand = frame.hands[sample.side], d = sub(p, wrist);
    return { region: 'hand', uv: [dot(d, hand.across) / Math.max(.001, hand.halfWidth), (dot(d, hand.axis) - hand.min) / Math.max(.001, hand.max - hand.min)], front: 1 };
  }
  const uv = [dot(sub(p, head.origin), frame.right) / head.halfWidth, (p[1] - head.minY) / (head.maxY - head.minY)];
  return { region: sample.groups.head > .30 ? (uv[1] > .87 ? 'scalp' : uv[1] < .04 ? 'neck' : 'face') : 'neck', uv, front: clamp(dot(sample.normal, frame.forward) * 3) };
}

export function bakeGarment(surface, rule, foot = 'F03', { pattern = 'PT0' } = {}) {
  const { size, frame, painted } = surface, mask = Buffer.alloc(size * size * 4), luma = Buffer.alloc(size * size, 128), shared = Buffer.alloc(size * size, 128), ink = Buffer.alloc(size * size);
  const sample = emptySample(); let skin = 0, covered = 0, maxSum = 0;
  for (let i = 0; i < painted.length; i++) {
    if (painted[i] !== i) continue;
    getSample(surface, i, sample); const s = garmentSample(sample, rule, frame), f = foot ? footwearSample(sample, foot, frame) : 0;
    if (f) { s.weights.fill(0); s.weights[3] = 1; }
    else if (['F01', 'F02', 'F08'].includes(foot) && sample.groups.foot > .3 && sample.h < .035) s.weights.fill(0);
    const q = quantize(s.weights); mask.set(q, i * 4);
    const p = patternSample(pattern, sample.point, sample.normal);
    luma[i] = Math.round(clamp(s.luma * (pattern === 'PT6' ? 1 + s.weights[0] * (.12 * p - .06) : 1), .2, .8) * 255);
    shared[i] = Math.round(s.sharedLuma * 255); ink[i] = pattern === 'PT6' ? 0 : Math.round(p * 255);
    const sum = q.reduce((a, b) => a + b, 0); maxSum = Math.max(maxSum, sum); skin += 255 - sum; covered++;
  }
  // Only already classified surfaces seed the gutter. No identity island is
  // selected by a geometric guess or overwritten by a neighbouring island.
  for (let i = 0; i < painted.length; i++) if (painted[i] >= 0 && painted[i] !== i) {
    const from = painted[i]; for (let c = 0; c < 4; c++) mask[i * 4 + c] = mask[from * 4 + c];
    luma[i] = luma[from]; shared[i] = shared[from]; ink[i] = ink[from];
  }
  return { mask, luma, shared, ink, size, metrics: { coveredPixels: covered, skinWeightBytes: skin, maxChannelSum: maxSum } };
}

export function bakeFace(surface, sex, preset, overrides = {}) {
  const n = surface.size * surface.size, mask = Buffer.alloc(n * 4), channels = Buffer.alloc(n * 4), sample = emptySample();
  const ageMetrics = { handPixels: 0, agedHandPixels: 0, browPixels: 0, facialHairPixels: 0 };
  for (let i = 0; i < n; i++) { mask[i * 4 + 3] = 128; if (surface.painted[i] !== i) continue;
    getSample(surface, i, sample);
    const region = faceCoordinates(sample, surface.frame);
    const s = faceLayers({ sex, preset, overrides, ...region, normalLuma: sample.luma });
    mask.set(quantize(s.weights), i * 4); mask[i * 4 + 3] = Math.round(s.luma * 255);
    channels.set(['BR', 'AG', 'FH', 'MK'].map(k => Math.round(s.channels[k] * 255)), i * 4);
    if (region.region === 'hand') { ageMetrics.handPixels++; if (s.channels.AG > 0) ageMetrics.agedHandPixels++; }
    if (s.channels.BR > 0) ageMetrics.browPixels++;
    if (s.channels.FH > 0) ageMetrics.facialHairPixels++;
  }
  for (let i = 0; i < n; i++) if (surface.painted[i] >= 0 && surface.painted[i] !== i) for (let c = 0; c < 4; c++) {
    mask[i * 4 + c] = mask[surface.painted[i] * 4 + c]; channels[i * 4 + c] = channels[surface.painted[i] * 4 + c];
  }
  return { mask, channels, slots: [10, 4, 11, 3], metrics: ageMetrics };
}

function footRaster(surface, id) {
  const data = Buffer.alloc(surface.size * surface.size), clear = Buffer.alloc(data.length), sample = emptySample();
  for (let i = 0; i < data.length; i++) if (surface.painted[i] === i) {
    getSample(surface, i, sample); data[i] = footwearSample(sample, id, surface.frame) * 255;
    clear[i] = +(['F01', 'F02', 'F08'].includes(id) && sample.groups.foot > .3 && sample.h < .035);
  }
  for (let i = 0; i < data.length; i++) if (surface.painted[i] >= 0 && surface.painted[i] !== i) { data[i] = data[surface.painted[i]]; clear[i] = clear[surface.painted[i]]; }
  return { data, clear };
}
function combineFoot(base, foot) {
  const mask = Buffer.from(base);
  for (let i = 0; i < foot.data.length; i++) if (foot.clear[i] || foot.data[i]) { mask.fill(0, i * 4, i * 4 + 4); mask[i * 4 + 3] = foot.data[i]; }
  return mask;
}
function fullMips(size, channels) {
  const rows = [];
  for (let s = size; ; s = Math.max(1, Math.floor(s / 2))) { rows.push({ width: s, height: s, bytes: s * s * channels }); if (s === 1) return rows; }
}

/** Canonical, explicitly labelled part-local UV swatches for downstream parts.
 * Geometry owners map a semantic surface to the appropriate swatch; these are
 * texture products, not a receipt asserting a missing hair/overlay/prop mesh.
 */
export function partTexture({ kind, id, size, grey = false, material = '' }) {
  assert.ok(['hair', 'overlay', 'prop'].includes(kind) && Number.isInteger(size) && size > 0, 'Part texture inputs');
  const data = Buffer.alloc(size * size * 4), seed = [...id].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0) | 0, 13);
  let greyPixels = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, u = (x + .5) / size, v = (y + .5) / size;
    if (kind === 'hair') {
      data[i] = 255;
      const isGrey = grey && ((x * 73) % size) * size + y < Math.round(size * size * .45); if (isGrey) greyPixels++;
      // D4's HC5 target is outside the scalar shader's 1.6 gain. Preserve the
      // target as an explicit limitation, rather than inventing a palette slot.
      data[i + 3] = Math.round((isGrey ? .8 : .47 + .03 * noise(x, Math.floor(y / 7), seed)) * 255);
    } else {
      const band = Math.min(3, Math.floor(u * 4));
      if (band < 3) data[i + band] = 255;
      const grain = /wood/.test(material) ? noise(Math.floor(x / 2), Math.floor(y / 25), seed) : noise(Math.floor(x / 8), Math.floor(y / 8), seed);
      const edge = Math.min((u * 4) % 1, 1 - (u * 4) % 1, v, 1 - v);
      data[i + 3] = Math.round(clamp(.48 + (grain - .5) * .025 - (edge < .018 ? .06 : 0), .2, .8) * 255);
    }
  }
  return { data, slots: kind === 'hair' ? [4, 4, 4, 4] : kind === 'overlay' ? [5, 6, 2, 5] : [13, 14, 15, 9],
    domain: kind === 'hair' ? 'strand u across / v along' : 'four equal vertical semantic swatches R/G/B/remainder; map surfaces independently; gutter before packing',
    greyPixels, totalPixels: size * size };
}

function usedFaces(kit, looks) {
  const combinations = new Map();
  for (const look of looks.npcs) {
    const preset = kit.faces.find(p => p.id === look.face); assert.ok(preset, `Unknown face ${look.face}`);
    const overrides = { brow: look.extra?.brow ?? preset.brow, age: look.extra?.age80 || look.age >= 80 ? 'AG4' : look.extra?.ageLayer ?? preset.age,
      facialHair: look.facialHair ?? preset.facialHair, mark: look.extra?.mark ?? preset.mark };
    // Sample validation also rejects an F override with a beard.
    const sample = faceLayers({ sex: look.sex, preset, overrides });
    if (!combinations.has(sample.key)) combinations.set(sample.key, { key: sample.key, sex: look.sex, preset, overrides, rows: [] });
    combinations.get(sample.key).rows.push(look.n);
  }
  assert.ok(combinations.size <= 80, 'Only used combinations, at most 80');
  return [...combinations.values()].sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}

export function partitionProof() {
  return partitionTint([
    { id: 'top-pattern', weights: [.75, 0, .15, 0], pattern: .4, luma: .5, rect: [0, 0, .2, 1] },
    { id: 'waist', weights: [.25, .65, .1, 0], pattern: .25, luma: .43, rect: [.2, 0, .4, 1] },
    { id: 'trouser', weights: [0, .8, .1, 0], pattern: 0, luma: .5, rect: [.4, 0, .6, 1] },
    { id: 'boot-skin', weights: [0, .2, .1, .6], pattern: 0, luma: .61, rect: [.6, 0, .8, 1] },
    { id: 'skin', weights: [0, 0, 0, 0], pattern: 0, luma: .5, rect: [.8, 0, 1, 1] },
  ]);
}

function surfacePartition(surface, mask, luma, sex, looks) {
  // Per-texel semantic support is exact for these unfiltered rule masks.
  // Include slot12 in every top-bearing cell, independent of selected pattern;
  // NK1k can use any PT1..PT5 without invalidating this partition.
  const cells = [], ids = new Map();
  for (let i = 0; i < surface.painted.length; i++) if (surface.painted[i] === i) {
    const w = Array.from(mask.subarray(i * 4, i * 4 + 4), v => v / 255), key = w.join(',');
    if (!ids.has(key)) { ids.set(key, cells.length); cells.push({ id: cells.length, weights: w, pattern: w[0] ? .5 : 0, luma: .5 }); }
  }
  const plan = partitionTint(cells, { strategy: 'semantic' }), cellParts = new Map(plan.patches.map(p => [cells[p.id].weights.join(','), p.part])), runs = [];
  for (const part of plan.parts) {
    const top = part.support.includes(0);
    part.aSlot = top ? [0, 12, 0, 0] : Array(4).fill(part.support[0]);
    part.aSlotByPattern = Object.fromEntries(Object.keys(PATTERNS).map(id => [id, top && !['PT0', 'PT6'].includes(id) ? [0, 12, 0, 0] : Array(4).fill(top ? 0 : part.support[0])]));
    part.textureByPattern = Object.fromEntries(Object.keys(PATTERNS).map(id => [id, `packed_${sex}_${top ? id : 'PT0'}`]));
    part.textureByLook = Object.fromEntries((looks?.npcs ?? []).filter(l => l.sex === sex).map(l => [l.n, top && l.pattern && l.pattern !== 'PT0' ? patternRecipeKey(l) : `packed_${sex}_PT0`]));
    part.aSlotByLook = Object.fromEntries((looks?.npcs ?? []).filter(l => l.sex === sex).map(l => [l.n, top && l.pattern && !['PT0', 'PT6'].includes(l.pattern) ? [0, 12, 0, 0] : Array(4).fill(top ? 0 : part.support[0])]));
    part.reuse = 'All solid regions use the SAME per-sex AO/luma tile with aSlot=(slot,slot,slot,slot). Only top regions select one of the six pattern tiles. No per-garment L0 luma allocation.';
  }
  // Patches are semantic descriptors, not a second pixel texture. Actual weights
  // are read from the shared per-sex pattern recipe named above.
  plan.patches = cells.map(c => ({ id: c.id, part: cellParts.get(c.weights.join(',')), weights: c.weights }));
  let start = 0, previous = -2, row = -1;
  for (let i = 0; i <= surface.painted.length; i++) {
    const y = Math.floor(i / surface.size);
    let part = -1;
    if (i < surface.painted.length && surface.painted[i] === i) part = cellParts.get(Array.from(mask.subarray(i * 4, i * 4 + 4), v => v / 255).join(','));
    if (part !== previous || y !== row || i === surface.painted.length) {
      if (previous >= 0) runs.push([start, i - start, previous]);
      start = i; previous = part; row = y;
    }
  }
  // A run is [first UV texel, count along row, part]. NK1k intersects every
  // ORIGINAL triangle, not only sourceTriangle at the centre, with these UV
  // rectangles using clipTriangleToRect. This preserves subpixel triangles too.
  return { ...plan, width: surface.size, height: surface.size, runs, sourceSha256: surface.frame.sourceSha256,
    maskSha256: sha256(mask), lumaSha256: sha256(luma),
    remap: 'rect=[x/width,y/height,(x+count)/width,(y+1)/height]; clip EVERY overlapping source triangle; preserve source barycentrics; pack parts with separate gutters',
    subpixel: 'Do not delete uncovered subpixel triangles: re-evaluate the same garment classifier in bind metres on their clipped vertices/centroids, then refine semantic boundaries before packing',
    palette: 'top=0 bottom=1 trim=2 footwear=8 skin=3 patternInk=12; PT6 changes top luma only',
    maxMip: 0, note: 'source grid is the lossless mask domain, not a finished L0/L1 atlas or a measured runtime budget' };
}

export function packedSurface(surface, pattern = 'PT0', physicalScale = 1) {
  const pixels = Buffer.alloc(surface.size * surface.size * 4), sample = emptySample();
  for (let i = 0; i < surface.painted.length; i++) {
    pixels[i * 4 + 3] = 128;
    if (surface.painted[i] !== i) continue;
    getSample(surface, i, sample); const p = patternSample(pattern, sample.point, sample.normal, physicalScale);
    if (!['PT0', 'PT6'].includes(pattern)) { const q = quantize([1 - p, p, 0]); pixels.set(q, i * 4); }
    pixels[i * 4 + 3] = Math.round(clamp(sample.luma * (pattern === 'PT6' ? .94 + .12 * p : 1), .2, .8) * 255);
  }
  for (let i = 0; i < surface.painted.length; i++) if (surface.painted[i] >= 0 && surface.painted[i] !== i) for (let c = 0; c < 4; c++) pixels[i * 4 + c] = pixels[surface.painted[i] * 4 + c];
  return pixels;
}

function patternRecipeKey(look) {
  assert.ok(['M', 'F'].includes(look.sex) && Object.hasOwn(PATTERNS, look.pattern), 'Pattern recipe sex/ID');
  assert.ok(Number.isFinite(look.heightM) && look.heightM > 1 && look.heightM < 2.5 && Math.abs(look.heightM * 1000 - Math.round(look.heightM * 1000)) < 1e-7, 'D4 pattern height must be metres, at millimetre precision');
  return `packed_${look.sex}_${look.pattern}_H${Math.round(look.heightM * 1000)}`;
}
function usedPatternRecipes(looks) {
  const recipes = new Map();
  for (const look of looks.npcs) if (look.pattern && look.pattern !== 'PT0') {
    const id = patternRecipeKey(look);
    if (!recipes.has(id)) recipes.set(id, { id, sex: look.sex, pattern: look.pattern, heightM: look.heightM, rows: [] });
    recipes.get(id).rows.push(look.n);
  }
  return [...recipes.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function atlasFeasibility({ looks } = {}) {
  // Includes the two sex-specific G09 knot pieces; these six class-B entries
  // are reservations, not claims that NK1c produced their geometry or textures.
  const packed = looks ? [...['M', 'F'].map(s => `packed_${s}_PT0`), ...usedPatternRecipes(looks).map(r => r.id)] : ['M', 'F'].flatMap(s => Object.keys(PATTERNS).map(p => `packed_${s}_${p}`));
  const entries = [...packed,
    ...Array.from({ length: 26 }, (_, i) => `overlay_O${String(i + 1).padStart(2, '0')}`),
    'classB_G13_F', 'classB_G14_F', 'classB_G15_F', 'classB_G19_M', 'classB_G09_M', 'classB_G09_F'];
  assert.ok(entries.length <= 64, 'ATLAS_PAGE_A_CAPACITY');
  return { schema: 'npc5-atlas-feasibility/1', target: 'D4 T2/T3 page A', pagePx: 2048, slotPx: 256, interiorPx: 224, gutterPx: 16, maxMip: 4,
    slotCapacity: 64, slotsRequired: entries.length, freeSlots: 64 - entries.length,
    rgba8FullMipBytes: fullMips(2048, 4).reduce((n, m) => n + m.bytes, 0), separateLumaPages: 0,
    packedRecipes: packed.length, heightSpecific: Boolean(looks),
    entries: entries.map((id, i) => ({ id, kind: i < packed.length ? 'actual-NK1c-packed-source' : i < packed.length + 26 ? 'actual-NK1c-part-local-source' : 'reservation-for-geometry-owner',
      x: i % 8 * 256 + 16, y: Math.floor(i / 8) * 256 + 16, width: 224, height: 224, gutter: 16 })),
    conditions: ['NK1k splits semantic boundaries, duplicates/remaps vertices and keeps aSlot constant per subpart.',
      'Solid parts repeat their palette slot in aSlot; top pattern parts use slots0/12. They share the measured per-sex fold/AO tile, not per-garment hero detail.',
      'Regenerate independent tile gutters/mips; sampler maxMip4. A slot is256 including gutters, not256 interior plus gutters.',
      'Actual look recipes project in world metres after heightM/sourceHeightM; textureByLook selects these. Generic design recipes are source-height previews and are not additional resident reservations. Reproject for a new height.',
      'This proves page-A texture capacity only. T0/T1 mixed page C, actual L0/L1 triangles/draws, streaming working set and complete resident/payload/regression remain NK1k/NK1p.'] };
}

/**
 * Build texture products into a NEW directory, or an injected in-memory writer.
 * `sources` = N1/v2 root OR { M: GLB bytes/path, F: GLB bytes/path }.
 * `d4` = frozen D4 root OR {kit,looks,contract,sourceHashes?}.
 * `io.writeFile(relativePath, bytes)` receives portable relative output paths.
 * Test sizes are explicitly injected; the CLI always emits the D4 Hero sizes.
 */
export async function bakeMasks({ sources, d4, out, io = {}, sizes = {} } = {}) {
  assert.ok(sources && d4 && out, 'bakeMasks requires sources, d4, out');
  const fs = io.readFile && io.writeFile ? null : await import('node:fs/promises');
  const path = await import('node:path'), read = io.readFile ?? fs.readFile;
  const heroSize = sizes.garment ?? 1024, liteSize = sizes.lite ?? 512, faceSize = sizes.face ?? 512, propSize = sizes.prop ?? 256;
  assert.ok(heroSize <= 1024 && liteSize <= 512 && faceSize <= 512 && propSize <= 256 && [heroSize, liteSize, faceSize, propSize].every(s => Number.isInteger(s) && s > 0), 'D4 size caps');
  const kitBytes = typeof d4 === 'string' ? await read(path.join(d4, 'data/kit.json')) : Buffer.from(JSON.stringify(d4.kit));
  const looksBytes = typeof d4 === 'string' ? await read(path.join(d4, 'data/looks.json')) : Buffer.from(JSON.stringify(d4.looks));
  const contractBytes = typeof d4 === 'object' && d4.contract ? Buffer.from(JSON.stringify(d4.contract)) : await read(new URL('../../content/v2/npc5/source_contract.json', import.meta.url));
  const kit = JSON.parse(kitBytes), looks = JSON.parse(looksBytes), contract = JSON.parse(contractBytes);
  assert.equal(contract.schema, 'npc5-source/1', 'STALL npc5-source/1');
  assert.equal(kit.garments.length, 19, 'D4 19 garments required'); assert.equal(kit.foot.length, 9, 'D4 9 footwear required'); assert.equal(kit.props.length, 69, 'Approved D4 prop count is 69');
  if (!io.writeFile) await fs.mkdir(out, { recursive: false });
  const files = [], textures = [], catalogue = { schema: 'npc5-mask-catalogue/1', generator: 'NK1c-1', seed: 23,
    order: 'sex M,F; D4 garment order; declared variant order; footwear F01..F09; lexical used face key; D4 part order',
    sourceContractSha256: sha256(Buffer.from(JSON.stringify(contract))), sourceHashes: { kit: sha256(kitBytes), looks: sha256(looksBytes) },
    sizes: { garment: heroSize, luma: heroSize, face: faceSize, hair: faceSize, overlay: faceSize, prop: propSize, liteMax: liteSize },
    colourSpace: 'linear data; palette sRGB converts once to linear; never decode masks/luma as sRGB',
    precision: { weightMaxSum: 255, neutralLuma: .5, neutralR8: 128, neutralGainError: 1 / 255 },
    sourceMips: 'source PNGs clamp level0; NK1k builds each partition/slot mip independently, with regenerated gutters',
    bodies: [], garments: [], faces: [], parts: [], patterns: null, partitions: [], packed: [], limitations: [] };
  const write = async (name, bytes) => {
    assert.ok(/^[A-Za-z0-9_./-]+$/.test(name) && name.split('/').every(c => c && c !== '..' && c !== '.'), 'Portable output path');
    if (io.writeFile) await io.writeFile(name, bytes);
    else { const target = path.join(out, ...name.split('/')); await fs.mkdir(path.dirname(target), { recursive: true }); await fs.writeFile(target, bytes); }
    const file = { path: name, bytes: bytes.length, sha256: sha256(bytes) }; files.push(file); return file;
  };
  const writeJson = (name, value) => write(name, Buffer.from(JSON.stringify(value, null, 2) + '\n'));
  const image = async (id, name, size, data, channels, role, extra = {}) => {
    const file = await write(name, encodePNG(size, size, data, channels));
    const t = { id, allocationId: id, width: size, height: size, format: channels === 1 ? 'r8' : 'rgba8', role,
      encoding: 'png', mips: fullMips(size, channels), mipGeneration: 'complete-gpu-chain', samplerMaxLevel: 0,
      colourSpace: 'linear', contentSha256: file.sha256, file, ...extra };
    textures.push(t); return t;
  };
  const page = patternPage();
  const pt = await image('patterns', 'patterns/page.png', 512, page.levels[0].pixels, 1, 'pattern', { samplerMaxLevel: 4 });
  for (let i = 1; i < page.levels.length; i++) await write(`patterns/mip${i}.png`, encodePNG(page.levels[i].width, page.levels[i].height, page.levels[i].pixels, 1));
  catalogue.patterns = { texture: pt.id, tiles: page.tiles, maxMip: page.maxMip, pt0: page.pt0, projection: page.projection, mips: page.levels.map((l, i) => ({ width: l.width, height: l.height, path: i ? `patterns/mip${i}.png` : 'patterns/page.png' })) };
  const combos = usedFaces(kit, looks), patternRecipes = usedPatternRecipes(looks);
  const selected = new Set([pt.id]);
  for (const [sex, stem] of [['M', 'male'], ['F', 'female']]) {
    const input = typeof sources === 'string' ? path.join(sources, `assets/n2s/N1_body_${stem}.glb`) : sources[sex]; assert.ok(input, `Missing ${sex} source`);
    const model = await readModel(input, { readFile: read }), hero = rasterSurface(model, heroSize), lite = liteSize === heroSize ? hero : rasterSurface(model, liteSize), face = faceSize === liteSize ? lite : faceSize === heroSize ? hero : rasterSurface(model, faceSize);
    catalogue.sourceHashes[sex] = sha256(model.bytes);
    catalogue.bodies.push({ sex, sourceSha256: sha256(model.bytes), joints: hero.frame.names, heightM: hero.frame.H, floorM: hero.frame.floor,
      headFrame: hero.frame.head, jointOriginsM: hero.frame.joints, uv: 'source TEXCOORD_0, no flip; barycentric pixel centres; bone-space classifier',
      measuredPixels: hero.painted.reduce((n, v, i) => n + +(v === i), 0) });
    const packed = Math.min(256, liteSize) === liteSize ? lite : rasterSurface(model, Math.min(256, liteSize));
    for (const pattern of Object.keys(PATTERNS)) {
      const texture = await image(`packed_${sex}_${pattern}`, `packed/${sex}_${pattern}.png`, packed.size, packedSurface(packed, pattern), 4, 'mask');
      catalogue.packed.push({ sex, pattern, texture: texture.id, purpose: 'NK1k shared per-sex L0/L1 RGB weights + luma A, remap this source UV domain to a slot' });
    }
    for (const recipe of patternRecipes.filter(r => r.sex === sex)) {
      const physicalScale = recipe.heightM / hero.frame.H;
      const texture = await image(recipe.id, `packed/${recipe.id}.png`, packed.size, packedSurface(packed, recipe.pattern, physicalScale), 4, 'mask');
      catalogue.packed.push({ ...recipe, texture: texture.id, physicalScale, sourceHeightM: hero.frame.H, purpose: 'Actual used-look world-metre pitch, including actor root scale; NK1k remaps this source UV domain to a slot' });
    }
    const foots = new Map();
    for (const foot of kit.foot) foots.set(foot.id, { hero: footRaster(hero, foot.id), lite: footRaster(lite, foot.id) });
    const shared = bakeGarment(hero, garmentRule(kit.garments[0], sex), null);
    await image(`shared_${sex}`, `garment/${sex}/shared_fold_ao.png`, heroSize, shared.shared, 1, 'luma');
    for (const garment of kit.garments.filter(g => g.sexes.includes(sex))) {
      const variants = [''];
      if (garment.id === 'G04') variants.push('untucked');
      if (garment.id === 'G09') variants.push('tied');
      if (garment.id === 'G10') variants.push('short');
      if (looks.npcs.some(l => l.sex === sex && l.garment === garment.id && l.extra?.trousers === 'rolled')) variants.push('rolled');
      for (const variant of variants) {
        const rule = garmentRule(garment, sex, variant), key = `${garment.id}_${sex}_${variant || 'base'}`;
        const b = bakeGarment(hero, rule, null), bl = bakeGarment(lite, rule, null);
        const hl = await image(`${key}_luma`, `garment/${sex}/${key}_luma.png`, heroSize, b.luma, 1, 'luma');
        const ll = await image(`${key}_lite_luma`, `garment/${sex}/${key}_lite_luma.png`, liteSize, bl.luma, 1, 'luma');
        const row = { id: key, designId: garment.id, sex, variant: variant || null, rule, metrics: b.metrics, luma: hl.id, liteLuma: ll.id, footwear: [] };
        for (const foot of kit.foot) {
          const hm = combineFoot(b.mask, foots.get(foot.id).hero), lm = combineFoot(bl.mask, foots.get(foot.id).lite);
          const id = `${key}_${foot.id}`;
          const ht = await image(id, `garment/${sex}/${id}.png`, heroSize, hm, 4, 'mask');
          const lt = await image(`${id}_lite`, `garment/${sex}/${id}_lite.png`, liteSize, lm, 4, 'mask');
          row.footwear.push({ foot: foot.id, mask: ht.id, liteMask: lt.id });
          // Family validation is explicitly a subset. The complete catalogue
          // hashes every actual image, without pretending to be a resident atlas.
          if ((sex === 'M' && garment.id === 'G02' || sex === 'F' && garment.id === 'G06') && !variant && ['F03', 'F05'].includes(foot.id)) { selected.add(ht.id); selected.add(hl.id); selected.add(lt.id); selected.add(ll.id); }
        }
        // Emit plans for every footwear line. The plans are compressed with
        // deterministic zlib, not mistaken for extra resident texture pages.
        for (const foot of kit.foot) {
          const mask = combineFoot(bl.mask, foots.get(foot.id).lite), plan = surfacePartition(lite, mask, bl.shared, sex, looks);
          const file = await write(`partition/${key}_${foot.id}.json.zlib`, deterministicZlib(Buffer.from(JSON.stringify(plan) + '\n')));
          catalogue.partitions.push({ garment: key, foot: foot.id, file, parts: plan.parts.map(p => ({ id: p.id, aSlot: p.aSlot })), runs: plan.runs.length });
        }
        catalogue.garments.push(row);
      }
    }
    for (const combo of combos.filter(c => c.sex === sex)) {
      const result = bakeFace(face, sex, combo.preset, combo.overrides), id = combo.key.replaceAll('+', '_');
      const t = await image(id, `face/${id}.png`, faceSize, result.mask, 4, 'face');
      const diagnostic = await write(`face/${id}_BR_AG_FH_MK.png`, encodePNG(faceSize, faceSize, result.channels));
      catalogue.faces.push({ key: combo.key, sex, preset: combo.preset.id, overrides: combo.overrides, rows: combo.rows, texture: t.id, channels: diagnostic, aSlot: result.slots, metrics: result.metrics });
      if (combo.overrides.age === 'AG4') selected.add(t.id);
    }
  }
  for (const [kind, table, size] of [['hair', kit.hair, faceSize], ['overlay', kit.overlays, faceSize], ['prop', kit.props, propSize]]) for (const part of table) {
    for (const grey of kind === 'hair' ? [false, true] : [false]) {
      const id = `${kind}_${part.id}${grey ? '_HC5' : ''}`, r = partTexture({ kind, id: part.id, size, grey, material: part.material ?? '' });
      const t = await image(id, `${kind}/${part.id}${grey ? '_HC5' : ''}.png`, size, r.data, 4, kind);
      catalogue.parts.push({ kind, designId: part.id, texture: t.id, aSlot: r.slots, uvDomain: r.domain, geometryAttestation: false,
        ...(grey ? { hairColour: 'HC5', greyCoverage: r.greyPixels / r.totalPixels, targetGrey: '#9A9590', shaderGainCap: 1.6, exactTargetReachable: false } : {}) });
    }
  }
  catalogue.tokens = { skin: kit.skin, hairColour: kit.hairColour, iris: kit.iris, lip: kit.lip,
    slots: { top: 0, bottom: 1, trim: 2, skin: 3, hair: 4, lip: 10, iris: 11, pattern: 12 } };
  catalogue.limitations.push('HC5 grey #9A9590 cannot be reached exactly from slot4 #55504C using scalar luma and shader gain cap1.6; grey coverage is authored45%, saturation is reported, no extra slot is invented.',
    'G18 fixed c-steel buckles and F07 fixed white sole require fixed-colour detail beyond the four GarmentTint weights and assigned palette slots; this baker emits their garment/foot weights but does not attest those fixed-colour details.',
    'Hair/overlay/prop products use explicit part-local semantic UV domains; geometry owners must map actual surfaces. No mesh or final resident/payload attestation.',
    'NK1k must implement the emitted source boundary split/UV remap and packing, then measure resident/payload; these plans are not finished L0/L1 geometry.');
  const proof = await writeJson('partition/PROOF.json', partitionProof()); catalogue.partitionProof = proof;
  catalogue.atlasFeasibility = await writeJson('partition/ATLAS_PLAN.json', atlasFeasibility({ looks }));
  // Tool hashes use injected values in hermetic tests. The CLI records the
  // actual two owned sources and upstream pure codecs, never machine paths.
  if (typeof d4 === 'object' && d4.toolHashes) catalogue.toolHashes = d4.toolHashes;
  else {
    catalogue.toolHashes = {};
    for (const [name, relative] of [['bake_masks.mjs', './bake_masks.mjs'], ['face_layers.mjs', './face_layers.mjs'], ['meshopt_decoder.module.js', '../../lib/jsm/libs/meshopt_decoder.module.js'], ['glb_io.mjs', '../lib/glb_io.mjs']]) catalogue.toolHashes[name] = sha256(Buffer.from((await read(new URL(relative, import.meta.url))).toString('utf8').replace(/\r\n/g, '\n')));
    catalogue.toolHashEncoding = 'UTF-8 normalized to LF; independent of checkout line endings';
  }
  const manifest = { schema: 'npc5-bundle/1', sourceContractSha256: catalogue.sourceContractSha256, propIds: [], parts: [],
    textures: textures.filter(t => selected.has(t.id)), atlases: [{ id: 'patterns', textureId: pt.id, maxMip: page.maxMip, tiles: page.tiles }], looks: [], profiles: [],
    scope: 'family-subset of actual NK1c source textures; CATALOGUE lists all generated images; no final kit/geometry/resident attestation' };
  catalogue.textures = textures; catalogue.files = [...files];
  await writeJson('CATALOGUE.json', catalogue); await writeJson('MANIFEST.json', manifest);
  const sums = files.map(f => `${f.sha256}  ${f.path}`).join('\n') + '\n'; await write('SHA256SUMS', Buffer.from(sums));
  return { manifest, catalogue, files };
}

async function cli() {
  const options = {}, args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 2) { assert.ok(['--sources', '--d4', '--out'].includes(args[i]) && args[i + 1] && !options[args[i]], 'Usage: --sources <n1-root> --d4 <D4-root> --out <new-dir>'); options[args[i]] = args[i + 1]; }
  assert.ok(options['--sources'] && options['--d4'] && options['--out'], 'Missing --sources, --d4 or --out');
  const result = await bakeMasks({ sources: options['--sources'], d4: options['--d4'], out: options['--out'] });
  console.log(JSON.stringify({ ok: true, garments: result.catalogue.garments.length, faces: result.catalogue.faces.length, textures: result.catalogue.textures.length, files: result.files.length, scope: result.manifest.scope }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) cli().catch(error => { console.error(`NK1c: ${error.message}`); process.exitCode = 1; });
