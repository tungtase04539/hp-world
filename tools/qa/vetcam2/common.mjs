// Image I/O only adapted for macOS; sampler/colour math below is the attached DIAG code.
import {getSharp} from '../../npc4_lite_rebuild.mjs';
export async function readImage(file) {
  const {data,info}=await getSharp()(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  return {w:info.width,h:info.height,data};
}
export async function writeImage(file,w,h,rgba) {
  await getSharp()(rgba,{raw:{width:w,height:h,channels:4}}).png().toFile(file);
}
const LUT = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const s2l = v => LUT[v];
export const l2s = c => { c = Math.max(0, Math.min(1, c)); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };
// linear-light mip chain (box filter), float RGB
export function mipChain(img) {
  let w = img.w, h = img.h, cur = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) cur[i * 3 + c] = s2l(img.data[i * 4 + c]);
  const levels = [{ w, h, d: cur }];
  while (w > 1 && h > 1) { const nw = w >> 1, nh = h >> 1, n = new Float32Array(nw * nh * 3);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < 3; c++)
      n[(y * nw + x) * 3 + c] = (cur[((2 * y) * w + 2 * x) * 3 + c] + cur[((2 * y) * w + 2 * x + 1) * 3 + c] + cur[((2 * y + 1) * w + 2 * x) * 3 + c] + cur[((2 * y + 1) * w + 2 * x + 1) * 3 + c]) / 4;
    levels.push({ w: nw, h: nh, d: n }); w = nw; h = nh; cur = n; }
  return levels;
}
export function bilinear(L, u, v, out) {
  const x = u * L.w - 0.5, y = v * L.h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const cx = t => Math.min(L.w - 1, Math.max(0, t)), cy = t => Math.min(L.h - 1, Math.max(0, t)); // clamp (game uses repeat; irrelevant inside atlas)
  const a = (cy(y0) * L.w + cx(x0)) * 3, b = (cy(y0) * L.w + cx(x0 + 1)) * 3, c = (cy(y0 + 1) * L.w + cx(x0)) * 3, d = (cy(y0 + 1) * L.w + cx(x0 + 1)) * 3;
  for (let k = 0; k < 3; k++) out[k] = (L.d[a + k] * (1 - fx) + L.d[b + k] * fx) * (1 - fy) + (L.d[c + k] * (1 - fx) + L.d[d + k] * fx) * fy;
  return out;
}
export function trilinear(levels, u, v, lod, out) {
  lod = Math.max(0, Math.min(levels.length - 1, lod)); const l0 = Math.floor(lod), f = lod - l0, l1 = Math.min(levels.length - 1, l0 + 1);
  const A = bilinear(levels[l0], u, v, [0, 0, 0]); if (f === 0) { out[0] = A[0]; out[1] = A[1]; out[2] = A[2]; return out; }
  const B = bilinear(levels[l1], u, v, [0, 0, 0]); for (let k = 0; k < 3; k++) out[k] = A[k] * (1 - f) + B[k] * f; return out;
}
