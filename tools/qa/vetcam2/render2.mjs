// Multi-primitive software rasteriser (UNLIT albedo, bind pose, studio 3/4 ortho camera).
// Renders the same view twice: GPU-like trilinear (variant: plain / bias / clamp) and a supersampled level-0 reference,
// then reports the "bleed index" = % of character pixels whose trilinear colour differs from the reference by > 48/255 (max channel).
// usage: node render2.mjs <glb> <outPrefix> [pxPerM=150] [variant=plain|bias:-1|clamp:1.5] [ss=6]
import fs from 'fs'; import os from 'os'; import path from 'path';
import { loadGLB, imageSource } from './glbload.mjs';
import { readImage, writeImage, mipChain, trilinear, bilinear, l2s } from './common.mjs';
const [, , glbFile, outPrefix, pxArg = '150', variant = 'plain', ssArg = '6'] = process.argv;
const pxm = +pxArg, SS = +ssArg;
const g = await loadGLB(glbFile), j = g.json;
const texCache = new Map();
async function texFor(matIndex) {
  const m = j.materials?.[matIndex]; const ti = m?.pbrMetallicRoughness?.baseColorTexture?.index; if (ti === undefined) return null;
  const src = imageSource(j.textures[ti]); if (texCache.has(src)) return texCache.get(src);
  const im = j.images[src], ext = im.mimeType === 'image/jpeg' ? 'jpg' : im.mimeType === 'image/webp' ? 'webp' : 'png';
  const tmp = path.join(os.tmpdir(), `r2_${process.pid}_${src}.${ext}`); fs.writeFileSync(tmp, g.image(src));
  const t = await readImage(tmp); fs.unlinkSync(tmp); const L = mipChain(t); const v = { T: t.w, TH: t.h, L }; texCache.set(src, v); return v;
}
const prims = [];
for (const [ni, node] of j.nodes.entries()) { if (node.mesh === undefined) continue;
  for (const p of j.meshes[node.mesh].primitives) { if (p.mode !== undefined && p.mode !== 4) continue;
    const tex = await texFor(p.material); if (!tex || p.attributes.TEXCOORD_0 === undefined) continue;
    const fac = j.materials[p.material]?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1];
    prims.push({ pos: g.accessor(p.attributes.POSITION), uv: g.accessor(p.attributes.TEXCOORD_0), idx: p.indices !== undefined ? g.accessor(p.indices) : null, tex, fac, name: node.name }); } }
const camDir = [1.65, .34, 3.7], n = Math.hypot(...camDir), f = camDir.map(x => -x / n);
let r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]; const rl = Math.hypot(...r); r = r.map(x => x / rl);
const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
let xmin = 1e9, xmax = -1e9, ymin = 1e9, ymax = -1e9;
for (const P of prims) { const N = P.pos.length / 3; P.sx = new Float32Array(N); P.sy = new Float32Array(N); P.sz = new Float32Array(N);
  for (let v = 0; v < N; v++) { const x = P.pos[v * 3], y = P.pos[v * 3 + 1], z = P.pos[v * 3 + 2];
    P.sx[v] = x * r[0] + y * r[1] + z * r[2]; P.sy[v] = x * u[0] + y * u[1] + z * u[2]; P.sz[v] = x * f[0] + y * f[1] + z * f[2];
    xmin = Math.min(xmin, P.sx[v]); xmax = Math.max(xmax, P.sx[v]); ymin = Math.min(ymin, P.sy[v]); ymax = Math.max(ymax, P.sy[v]); } }
const pad = 4, W2 = Math.ceil((xmax - xmin) * pxm) + 2 * pad, H2 = Math.ceil((ymax - ymin) * pxm) + 2 * pad;
const [vk, vv] = variant.split(':'); const bias = vk === 'bias' ? +vv : 0, clampL = vk === 'clamp' ? +vv : 99;
function draw(ss, sampler) {
  const Wd = W2 * ss, Hd = H2 * ss, scale = pxm * ss, zb = new Float32Array(Wd * Hd).fill(1e9), col = new Float32Array(Wd * Hd * 3).fill(-1), out = [0, 0, 0];
  for (const P of prims) {
    const X = v => (P.sx[v] - xmin) * scale + pad * ss, Y = v => (ymax - P.sy[v]) * scale + pad * ss, T = P.tex.T, TH = P.tex.TH;
    const nt = P.idx ? P.idx.length / 3 : P.pos.length / 9;
    for (let t = 0; t < nt; t++) {
      const a = P.idx ? P.idx[t * 3] : t * 3, b = P.idx ? P.idx[t * 3 + 1] : t * 3 + 1, c = P.idx ? P.idx[t * 3 + 2] : t * 3 + 2;
      const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c);
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-9) continue;
      const ua = P.uv[a * 2] * T, va = P.uv[a * 2 + 1] * TH, ub = P.uv[b * 2] * T, vb = P.uv[b * 2 + 1] * TH, uc = P.uv[c * 2] * T, vc = P.uv[c * 2 + 1] * TH;
      const dudx = ((ub - ua) * (cy - ay) - (uc - ua) * (by - ay)) / area, dvdx = ((vb - va) * (cy - ay) - (vc - va) * (by - ay)) / area;
      const dudy = ((uc - ua) * (bx - ax) - (ub - ua) * (cx - ax)) / area, dvdy = ((vc - va) * (bx - ax) - (vb - va) * (cx - ax)) / area;
      const lod = Math.min(clampL, Math.log2(Math.max(Math.hypot(dudx, dvdx), Math.hypot(dudy, dvdy))) + bias);
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(Wd - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(Hd - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + .5, py = y + .5;
        const w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * P.sz[a] + w1 * P.sz[b] + w2 * P.sz[c], i = y * Wd + x; if (z >= zb[i]) continue; zb[i] = z;
        const U = w0 * P.uv[a * 2] + w1 * P.uv[b * 2] + w2 * P.uv[c * 2], V = w0 * P.uv[a * 2 + 1] + w1 * P.uv[b * 2 + 1] + w2 * P.uv[c * 2 + 1];
        sampler(P.tex.L, U, V, lod, out);
        col[i * 3] = out[0] * P.fac[0]; col[i * 3 + 1] = out[1] * P.fac[1]; col[i * 3 + 2] = out[2] * P.fac[2];
      }
    }
  }
  const img = new Uint8Array(W2 * H2 * 4), cover = new Uint8Array(W2 * H2), bg = [0.70, 0.76, 0.80];
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const s = [0, 0, 0]; let cov = 0;
    for (let yy = 0; yy < ss; yy++) for (let xx = 0; xx < ss; xx++) { const i = ((y * ss + yy) * Wd + x * ss + xx) * 3; const hit = col[i] >= 0; cov += hit;
      for (let k = 0; k < 3; k++) s[k] += hit ? col[i + k] : bg[k]; }
    const o = (y * W2 + x) * 4; for (let k = 0; k < 3; k++) img[o + k] = l2s(s[k] / ss / ss); img[o + 3] = 255; cover[y * W2 + x] = cov === ss * ss; }
  return { img, cover };
}
const triR = draw(1, (L, U, V, lod, out) => trilinear(L, U, V, lod, out));
const ssR = draw(SS, (L, U, V, lod, out) => bilinear(L[0], U, V, out));
let n0 = 0, nb = 0; const diff = new Uint8Array(W2 * H2 * 4);
for (let i = 0; i < W2 * H2; i++) { const o = i * 4; diff[o + 3] = 255; diff[o] = diff[o + 1] = diff[o + 2] = triR.img[o] * .25;
  if (!triR.cover[i] || !ssR.cover[i]) continue; n0++;
  const d = Math.max(Math.abs(triR.img[o] - ssR.img[o]), Math.abs(triR.img[o + 1] - ssR.img[o + 1]), Math.abs(triR.img[o + 2] - ssR.img[o + 2]));
  if (d > 48) { nb++; diff[o] = 255; diff[o + 1] = 40; diff[o + 2] = 200; } }
await writeImage(outPrefix + `_tri_${variant.replace(':', '')}_${pxm}.png`, W2, H2, triR.img);
await writeImage(outPrefix + `_ss_${pxm}.png`, W2, H2, ssR.img);
await writeImage(outPrefix + `_diff_${variant.replace(':', '')}_${pxm}.png`, W2, H2, diff);
const res = { glb: path.basename(glbFile), variant, pxPerM: pxm, size: [W2, H2], prims: prims.length, textures: [...texCache.values()].map(t => t.T + 'x' + t.TH), interiorPx: n0, bleedPx: nb, bleedPct: +(100 * nb / Math.max(1, n0)).toFixed(2) };
console.log(JSON.stringify(res));
