#!/usr/bin/env node
// A2: full-resolution colour donors; immutable geometry/animation per tier.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readGlb, writeGlb, replaceImages, imageBytes, viewBytes } from './lib/glb_io.mjs';
import { MeshoptDecoder } from '../lib/jsm/libs/meshopt_decoder.module.js';

export const PALETTE = Object.freeze([
  { base: 'P1', name: 'vàng đất', lab: [66, 12, 41] },
  { base: 'P2', name: 'xanh két', lab: [54, -29, 7] },
  { base: 'P3', name: 'xanh bạc', lab: [72, -10, -23] },
  { base: 'P4', name: 'ô liu', lab: [39, -6, 29] },
  { base: 'P5', name: 'kem', lab: [88, 1, 17] },
  { base: 'P6', name: 'nâu gạch', lab: [48, 29, 24] },
  { base: 'P7', name: 'xám than', lab: [34, 0, -2] },
  { base: 'P8', name: 'hồng phai', lab: [61, 27, 1] },
]);
export const VARIANTS = Object.freeze(PALETTE.flatMap(p => [0, 1, 2].flatMap(l => [0, 1].map(f => `npc4_${p.base}_l${l}_f${f}.glb`))));
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let sharpInstance;
export function getSharp() {
  if (!sharpInstance) {
    const local = createRequire(import.meta.url), server = createRequire(new URL('../server/package.json', import.meta.url));
    try { sharpInstance = local('sharp'); } catch { sharpInstance = server('sharp'); }
    sharpInstance.cache(false); sharpInstance.concurrency(1);
  }
  return sharpInstance;
}

export function rgbToLab(r, g, b) {
  const linear = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
  r = linear(r); g = linear(g); b = linear(b);
  const f = v => v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116;
  const x = f((.4124564 * r + .3575761 * g + .1804375 * b) / .95047);
  const y = f(.2126729 * r + .7151522 * g + .0721750 * b);
  const z = f((.0193339 * r + .1191920 * g + .9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function labToRgb(L, a, b) {
  const f = v => v ** 3 > 216 / 24389 ? v ** 3 : (116 * v - 16) / (24389 / 27);
  const y = (L + 16) / 116, x = .95047 * f(y + a / 500), z = 1.08883 * f(y - b / 200), yy = f(y);
  const gamma = v => Math.round(255 * clamp(v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055, 0, 1));
  return [gamma(3.2404542 * x - 1.5371385 * yy - .4985314 * z), gamma(-.969266 * x + 1.8760108 * yy + .041556 * z), gamma(.0556434 * x - .2040259 * yy + 1.0572252 * z)];
}
// CIEDE2000, D65/2°, unit parametric factors (Sharma et al. 2005).
export function deltaE2000(lab1, lab2) {
  const [L1, a1, b1] = lab1, [L2, a2, b2] = lab2, rad = Math.PI / 180;
  const C = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = .5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2, c1 = Math.hypot(ap1, b1), c2 = Math.hypot(ap2, b2);
  const hue = (a, b) => (Math.atan2(b, a) / rad + 360) % 360;
  const h1 = hue(ap1, b1), h2 = hue(ap2, b2), dl = L2 - L1, dc = c2 - c1;
  let dh = h2 - h1; if (!c1 || !c2) dh = 0; else if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh * rad / 2), lm = (L1 + L2) / 2, cm = (c1 + c2) / 2;
  let hm = (h1 + h2) / 2;
  if (!c1 || !c2) hm = h1 + h2; else if (Math.abs(h1 - h2) > 180) hm += h1 + h2 < 360 ? 180 : -180;
  const T = 1 - .17 * Math.cos((hm - 30) * rad) + .24 * Math.cos(2 * hm * rad) + .32 * Math.cos((3 * hm + 6) * rad) - .20 * Math.cos((4 * hm - 63) * rad);
  const sl = 1 + .015 * (lm - 50) ** 2 / Math.sqrt(20 + (lm - 50) ** 2), sc = 1 + .045 * cm, sh = 1 + .015 * cm * T;
  const rt = -2 * Math.sqrt(cm ** 7 / (cm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dl / sl) ** 2 + (dc / sc) ** 2 + (dH / sh) ** 2 + rt * dc / sc * dH / sh);
}

export async function accessorData(glb, index) {
  const a = glb.json.accessors[index], v = glb.json.bufferViews[a?.bufferView];
  if (!a || !v || a.sparse) throw new Error(`Unsupported mask accessor ${index}`);
  let data;
  const ext = v.extensions?.EXT_meshopt_compression;
  if (ext) {
    if (ext.buffer !== 0) throw new Error('External meshopt buffer');
    await MeshoptDecoder.ready;
    data = new Uint8Array(ext.count * ext.byteStride);
    MeshoptDecoder.decodeGltfBuffer(data, ext.count, ext.byteStride, glb.bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength), ext.mode, ext.filter ?? 'NONE');
  } else data = viewBytes(glb, a.bufferView);
  const types = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 4294967295], 5126: [4, 'getFloat32', 1] };
  const [bytes, method, max] = types[a.componentType] ?? [], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
  if (!bytes || !size) throw new Error('Unsupported accessor component/type');
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength), stride = v.byteStride ?? bytes * size, out = new Float64Array(a.count * size);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) {
    const n = dv[method]((a.byteOffset ?? 0) + i * stride + k * bytes, true);
    out[i * size + k] = a.normalized ? Math.max(-1, n / max) : n;
  }
  return out;
}

// Rasterize all original UV triangles, including collars, linings and trouser
// trim. Interpolate skin weights per texel: a single head/hand vertex must not
// reject an entire cloth triangle. Colour still guards exposed neck/arm skin.
export async function uvMasks(glb, imageIndex, width, height) {
  const island = new Uint8Array(width * height), garment = new Uint8Array(width * height), skin = new Uint8Array(width * height);
  // Anatomical guard for exposed skin and its difference check. Neck bones
  // also influence collars, so colour distinguishes skin from orange cloth.
  const exposed = new Uint8Array(width * height);
  const torso = new Uint8Array(width * height);
  const json = glb.json;
  for (const node of json.nodes ?? []) {
    if (node.mesh == null) continue;
    const joints = json.skins?.[node.skin]?.joints ?? [];
    for (const p of json.meshes[node.mesh].primitives) {
      const m = json.materials?.[p.material];
      const refs = [m?.pbrMetallicRoughness?.baseColorTexture, m?.pbrMetallicRoughness?.metallicRoughnessTexture, m?.normalTexture, m?.occlusionTexture, m?.emissiveTexture];
      const ref = refs.find(r => r && json.textures[r.index]?.source === imageIndex);
      if (!ref) continue;
      if ((p.mode ?? 4) !== 4 || ref.extensions?.KHR_texture_transform) throw new Error('Mask requires untransformed triangle UVs');
      const uv = await accessorData(glb, p.attributes[`TEXCOORD_${ref.texCoord ?? 0}`]), pos = await accessorData(glb, p.attributes.POSITION);
      const idx = p.indices == null ? Uint32Array.from({ length: pos.length / 3 }, (_, i) => i) : await accessorData(glb, p.indices);
      const ji = p.attributes.JOINTS_0 == null ? null : await accessorData(glb, p.attributes.JOINTS_0), jw = ji ? await accessorData(glb, p.attributes.WEIGHTS_0) : null;
      const skinWeight = new Float64Array(pos.length / 3), exposedWeight = new Float64Array(pos.length / 3), torsoWeight = new Float64Array(pos.length / 3);
      for (let i = 0; i < skinWeight.length; i++) {
        for (let k = 0; ji && k < 4; k++) {
          const name = json.nodes[joints[ji[4 * i + k]]]?.name ?? '', weight = jw[4 * i + k];
          if (/head|hand|foot|toe/i.test(name)) skinWeight[i] += weight;
          if (/head|hand|neck/i.test(name)) exposedWeight[i] += weight;
          if (/spine|chest|neck/i.test(name)) torsoWeight[i] += weight;
        }
      }
      for (let i = 0; i < idx.length; i += 3) {
        const ia = idx[i], ib = idx[i + 1], ic = idx[i + 2];
        // glTF images + UVs use the same top-left convention (GLTFLoader flipY=false).
        const ax = uv[2 * ia] * width, ay = uv[2 * ia + 1] * height, bx = uv[2 * ib] * width, by = uv[2 * ib + 1] * height, cx = uv[2 * ic] * width, cy = uv[2 * ic + 1] * height;
        const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-8) continue;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / den;
          const b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / den;
          if (a >= -1e-7 && b >= -1e-7 && a + b <= 1.0000001) {
            const at = y * width + x; island[at] = 1;
            if (a * skinWeight[ia] + b * skinWeight[ib] + (1 - a - b) * skinWeight[ic] >= .5) skin[at] = 1;
            if (a * exposedWeight[ia] + b * exposedWeight[ib] + (1 - a - b) * exposedWeight[ic] >= .5) exposed[at] = 1;
            if (a * torsoWeight[ia] + b * torsoWeight[ib] + (1 - a - b) * torsoWeight[ic] >= .5) torso[at] = 1;
          }
        }
      }
    }
  }
  if (!island.some(Boolean)) throw new Error(`No UV islands for image ${imageIndex}`);
  for (let i = 0; i < island.length; i++) garment[i] = island[i] && !skin[i] ? 1 : 0;
  return { island, garment, skin, exposed, torso };
}

// Deterministic 8-connected multi-source flood. Ties follow row order. Only
// gutters change; original covered texels and alpha coverage are immutable.
// Radius scales with source width: 16/1024 => 8/512 => 4/256.
export function dilateIslands(rgba, width, height, mask, radius = Math.ceil(Math.max(width, height) / 64)) {
  if (rgba.length !== width * height * 4 || mask.length !== width * height || !Number.isInteger(radius) || radius < 0) throw new Error('Invalid dilation dimensions/radius');
  const out = Buffer.from(rgba), distance = new Uint16Array(mask.length).fill(65535), queue = new Int32Array(mask.length);
  let head = 0, tail = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { distance[i] = 0; queue[tail++] = i; }
  if (!tail) throw new Error('Empty island mask');
  while (head < tail) {
    const i = queue[head++], d = distance[i]; if (d >= radius) continue;
    const x = i % width, y = Math.floor(i / width);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
      const n = i + dy * width + dx; if (distance[n] !== 65535) continue;
      distance[n] = d + 1; queue[tail++] = n;
      out[4 * n] = out[4 * i]; out[4 * n + 1] = out[4 * i + 1]; out[4 * n + 2] = out[4 * i + 2];
    }
  }
  return out;
}

function sourceSkin(rgba, i) {
  const r = rgba[4 * i], g = rgba[4 * i + 1], b = rgba[4 * i + 2], v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const hue = !d ? 0 : v === r ? (60 * (g - b) / d + 360) % 360 : v === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return hue >= 12 && hue <= 42 && d / v >= .15 && d / v <= .5 && v >= 51;
}
export function shirtMask(rgba, island, width = island.length, height = 1, skin, exposed, torso) {
  if (width * height !== island.length || rgba.length !== island.length * 4 || [skin, exposed].some(m => m && m.length !== island.length)) throw new Error('Invalid shirt mask dimensions');
  const mask = new Uint8Array(island.length);
  for (let i = 0; i < mask.length; i++) {
    if (!island[i]) continue;
    const r = rgba[4 * i], g = rgba[4 * i + 1], b = rgba[4 * i + 2];
    // High-confidence orange seeds, with the existing peach-skin hue guard.
    const hue = 60 * (g - b) / (r - b);
    // A collar can be weighted to the head. Allow its saturated orange through
    // that weight guard, while using a stricter skin-hue cutoff there.
    if (r > 45 && r - g > 18 && g - b > 8 && hue >= 9 && hue <= 40 && b / r < (skin?.[i] ? .35 : .47)) mask[i] = 1;
  }
  // Recover antialiased/JPEG fringes only near a seed, still inside the UV
  // islands, with the skin hue/weight guard. Scale three pixels at 1024.
  const radius = height > 1 ? Math.max(1, Math.round(Math.max(width, height) * 3 / 1024)) : 0;
  const seeds = Uint8Array.from(mask);
  for (let i = 0; i < seeds.length; i++) if (seeds[i]) {
    const x = i % width, y = Math.floor(i / width);
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
      const n = i + dy * width + dx; if (mask[n] || !island[n]) continue;
      const r = rgba[4 * n], g = rgba[4 * n + 1], b = rgba[4 * n + 2];
      // On cloth, diluted orange can be as pale as peach (e.g. chest flecks).
      // Face/hand/neck weights keep the stricter skin hue guard at that edge.
      const hue = 60 * (g - b) / (r - b);
      const maxBlueRatio = skin?.[n] ? .45 : exposed?.[n] ? .5 : .75;
      if (r > 30 && r - g > 10 && g - b > 5 && hue >= 9 && hue <= 40 && b / r < maxBlueRatio) mask[n] = 1;
    }
  }
  // Bare chest uses spine weights, unlike the old face/hand-only guard. Keep
  // source peach skin out of both seeds and fringe before JPEG/downsampling.
  const bare = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (!island[i] || !(torso?.[i] || exposed?.[i])) continue;
    if (sourceSkin(rgba, i)) { bare[i] = 1; mask[i] = 0; }
  }
  const seen = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) if (mask[i] && !seen[i]) {
    const queue = [i]; seen[i] = 1; let touchesSkin = false, weighted = true;
    for (let at = 0; at < queue.length; at++) {
      const p = queue[at], x = p % width, y = Math.floor(p / width); weighted &&= !!(torso?.[p] || exposed?.[p]);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
        const n = p + dy * width + dx; touchesSkin ||= !!bare[n];
        if (mask[n] && !seen[n]) { seen[n] = 1; queue.push(n); }
      }
    }
    if (weighted && touchesSkin && queue.length < 8) for (const p of queue) mask[p] = 0;
  }
  return mask;
}
export function meanLab(rgba, mask) {
  const sum = [0, 0, 0]; let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { const lab = rgbToLab(...rgba.subarray(4 * i, 4 * i + 3)); for (let k = 0; k < 3; k++) sum[k] += lab[k]; n++; }
  if (!n) throw new Error('Empty shirt colour sample');
  return sum.map(x => x / n);
}
export function recolourShirt(rgba, mask, target) {
  const mean = meanLab(rgba, mask), out = Buffer.from(rgba);
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    const lab = rgbToLab(...rgba.subarray(4 * i, 4 * i + 3));
    // Translate L*, retain each fold's luminance difference and small chroma
    // variation. No flat RGB paint and no multiplier that clips dark fabric.
    const rgb = labToRgb(clamp(target[0] + lab[0] - mean[0], 4, 96), target[1] + .15 * (lab[1] - mean[1]), target[2] + .15 * (lab[2] - mean[2]));
    for (let k = 0; k < 3; k++) out[4 * i + k] = rgb[k];
  }
  return out;
}
export async function resizeRgba(rgba, width, height, maxSize) {
  // libvips/sharp automatically premultiplies alpha for resize and unpremultiplies
  // afterwards. Keep the alpha channel until resize completes (regression tested).
  return getSharp()(rgba, { raw: { width, height, channels: 4 } }).resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
}
const colourImage = (json, i) => (json.materials ?? []).some(m => [m.pbrMetallicRoughness?.baseColorTexture, m.emissiveTexture].some(t => t && json.textures[t.index]?.source === i));
export const triangles = json => (json.meshes ?? []).reduce((s, m) => s + m.primitives.reduce((n, p) => {
  if ((p.mode ?? 4) !== 4) throw new Error('Non-triangle primitive');
  return n + json.accessors[p.indices ?? p.attributes.POSITION].count / 3;
}, 0), 0);

export async function rebuildVariant(fullBytes, liteBytes, name) {
  const sharp = getSharp(), full = readGlb(fullBytes), lite = readGlb(liteBytes), base = PALETTE.find(p => name.startsWith(`npc4_${p.base}_`));
  if (!base || !VARIANTS.includes(name)) throw new Error(`Unknown variant ${name}`);
  if (full.json.images.length !== lite.json.images.length) throw new Error('Tier image layout mismatch');
  const replacements = { full: new Map(), lite: new Map() }, imageRows = [], shirtSamples = {};
  for (const [i] of full.json.images.entries()) {
    const input = imageBytes(full, i), baseline = imageBytes(lite, i);
    const srcMeta = await sharp(input).metadata(), liteMeta = await sharp(baseline).metadata();
    const colour = colourImage(full.json, i);
    // A2 edits colour maps only. Preserve existing normal/ORM encodings exactly:
    // decoding a legacy JPEG normal into PNG cannot recover lost information.
    if (!colour) {
      for (const tier of ['full', 'lite']) {
        const meta = tier === 'full' ? srcMeta : liteMeta, bytes = tier === 'full' ? input : baseline;
        if (Math.max(meta.width, meta.height) > (tier === 'full' ? 2048 : 1024)) throw new Error('Non-colour map exceeds tier limit; explicit normal-map review required');
        imageRows.push({ image: i, colour: false, tier, source: [srcMeta.width, srcMeta.height], before: [meta.width, meta.height], after: [meta.width, meta.height], mimeType: (tier === 'full' ? full : lite).json.images[i].mimeType, beforeBytes: bytes.length, bytes: bytes.length, preserved: true });
      }
      continue;
    }
    const decoded = await sharp(input).ensureAlpha().raw().toBuffer(), w = srcMeta.width, h = srcMeta.height;
    const masks = await uvMasks(full, i, w, h);
    const hasAlpha = decoded.some((v, k) => k % 4 === 3 && v < 255);
    if (hasAlpha) for (let p = 0; p < masks.island.length; p++) masks.island[p] = masks.island[p] && decoded[4 * p + 3] > 0 ? 1 : 0;
    let data = decoded, shirt;
    if (colour && name.includes('_l2_')) { shirt = shirtMask(data, masks.island, w, h, masks.skin, masks.exposed, masks.torso); data = recolourShirt(data, shirt, base.lab); }
    if (colour) data = dilateIslands(data, w, h, masks.island);
    for (const tier of ['full', 'lite']) {
      const maxSize = tier === 'full' ? 2048 : Math.min(1024, Math.max(liteMeta.width, liteMeta.height));
      const resized = await resizeRgba(data, w, h, maxSize), rw = resized.info.width, rh = resized.info.height;
      if (shirt && (rw < w || rh < h)) {
        // The lite filter footprint crosses skin/cloth boundaries. Reapply the
        // same source-derived guard at its output resolution before encoding.
        const original = await resizeRgba(decoded, w, h, maxSize);
        const control = await resizeRgba(dilateIslands(decoded, w, h, masks.island), w, h, maxSize);
        const coverage = await uvMasks(full, i, rw, rh);
        for (let p = 0; p < coverage.island.length; p++) if ((coverage.torso[p] || coverage.exposed[p]) && (sourceSkin(original.data, p) || sourceSkin(control.data, p))) {
          for (let k = 0; k < 3; k++) resized.data[4 * p + k] = control.data[4 * p + k];
        }
      }
      let encoder = sharp(resized.data, { raw: { width: rw, height: rh, channels: 4 } });
      const mimeType = colour && !hasAlpha ? 'image/jpeg' : 'image/png';
      if (mimeType === 'image/jpeg') encoder = encoder.removeAlpha().jpeg({ quality: 90, chromaSubsampling: '4:4:4', progressive: false, mozjpeg: false });
      else { if (!hasAlpha) encoder = encoder.removeAlpha(); encoder = encoder.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }); }
      const bytes = await encoder.toBuffer(); replacements[tier].set(i, { bytes, mimeType });
      if (shirt) {
        const mask = await sharp(shirt, { raw: { width: w, height: h, channels: 1 } }).resize(rw, rh, { kernel: 'nearest' }).toColourspace('b-w').raw().toBuffer();
        const encoded = await sharp(bytes).ensureAlpha().raw().toBuffer();
        shirtSamples[tier] = meanLab(encoded, mask);
      }
      imageRows.push({ image: i, colour, tier, source: [w, h], before: tier === 'full' ? [w, h] : [liteMeta.width, liteMeta.height], after: [rw, rh], mimeType, beforeBytes: tier === 'full' ? input.length : baseline.length, bytes: bytes.length, hasAlpha });
    }
  }
  const result = { full: writeGlb(replaceImages(full, replacements.full)), lite: writeGlb(replaceImages(lite, replacements.lite)) };
  result.row = { name, full: { before: fullBytes.length, after: result.full.length, triangles: triangles(full.json) }, lite: { before: liteBytes.length, after: result.lite.length, triangles: triangles(lite.json) }, images: imageRows, shirtSamples };
  return result;
}

export async function rebuild(srcDir, outDir, { liteSource, gzipDir } = {}) {
  srcDir = path.resolve(srcDir); outDir = path.resolve(outDir);
  try { await fs.access(path.join(srcDir, 'assets', VARIANTS[0])); srcDir = path.join(srcDir, 'assets'); } catch { /* explicit assets directory */ }
  liteSource = path.resolve(liteSource ?? path.join(srcDir, '..', 'assets_lite'));
  if (srcDir === path.join(outDir, 'assets') || liteSource === path.join(outDir, 'assets_lite')) throw new Error('Output must not overwrite input');
  // Preflight every input before writing a partial delivery.
  for (const name of VARIANTS) for (const dir of [srcDir, liteSource]) await fs.access(path.join(dir, name));
  const report = { tool: 'tools/npc4_lite_rebuild.mjs', sharp: getSharp().versions, geometryPolicy: 'immutable full and lite tier sources; full-resolution image donors', rows: [] }, manifest = [];
  for (const tier of ['assets', 'assets_lite']) { await fs.mkdir(path.join(outDir, tier), { recursive: true }); if (gzipDir) await fs.mkdir(path.join(gzipDir, tier), { recursive: true }); }
  for (const name of VARIANTS) {
    const fullBytes = await fs.readFile(path.join(srcDir, name)), liteBytes = await fs.readFile(path.join(liteSource, name));
    const result = await rebuildVariant(fullBytes, liteBytes, name); report.rows.push(result.row);
    for (const tier of ['full', 'lite']) {
      const repoPath = `${tier === 'full' ? 'assets' : 'assets_lite'}/${name}`, bytes = result[tier];
      await fs.writeFile(path.join(outDir, repoPath), bytes);
      if (gzipDir) await fs.writeFile(path.join(gzipDir, repoPath + '.gz'), gzipSync(bytes, { level: 9, mtime: 0 }));
      manifest.push({ path: repoPath, bytes: bytes.length, sha256: sha256(bytes), source_path: `assets/${name}`, source_sha256: sha256(fullBytes), tool: report.tool, notes: { geometry_source: repoPath, geometry_sha256: sha256(tier === 'full' ? fullBytes : liteBytes), colour: 'UV dilation 1/64 source size; JPEG q90 4:4:4; alpha PNG; original tier dimensions', palette: name.includes('_l2_') ? PALETTE.find(p => name.startsWith(`npc4_${p.base}_`)) : null } });
    }
    console.log(`${name}\tfull ${fullBytes.length} → ${result.full.length}\tlite ${liteBytes.length} → ${result.lite.length}`);
    // Save after every variant: an interrupted run retains reviewable evidence.
    await fs.writeFile(path.join(outDir, 'REPORT.json'), JSON.stringify(report, null, 2) + '\n');
    await fs.writeFile(path.join(gzipDir ?? outDir, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');
  }
  report.totals = Object.fromEntries(['full', 'lite'].map(t => [t, { before: report.rows.reduce((s, r) => s + r[t].before, 0), after: report.rows.reduce((s, r) => s + r[t].after, 0), memoryBefore: report.rows.reduce((s, r) => s + r.images.filter(i => i.tier === t).reduce((n, i) => n + i.before[0] * i.before[1] * 4 * 1.33, 0), 0), memoryAfter: report.rows.reduce((s, r) => s + r.images.filter(i => i.tier === t).reduce((n, i) => n + i.after[0] * i.after[1] * 4 * 1.33, 0), 0) }]));
  await fs.writeFile(path.join(outDir, 'REPORT.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report.totals));
  return report;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [srcDir, outDir, ...args] = process.argv.slice(2);
  const options = {}; for (let i = 0; i < args.length; i += 2) {
    if (!['--lite-source', '--gzip-dir'].includes(args[i]) || !args[i + 1]) throw new Error(`Unknown/missing option ${args[i]}`);
    options[args[i] === '--lite-source' ? 'liteSource' : 'gzipDir'] = args[i + 1];
  }
  if (!srcDir || !outDir) throw new Error('Usage: node tools/npc4_lite_rebuild.mjs <src dir with assets + assets_lite> <out dir> [--lite-source DIR] [--gzip-dir DIR]');
  await rebuild(srcDir, outDir, options);
}
