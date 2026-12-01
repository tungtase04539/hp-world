// js/lm/kit.js — BỘ KIẾN TRÚC DÙNG CHUNG cho địa danh TỰ DỰNG (LMPROC, 22/10/2026 — thay GLB Meshy gỡ vì bản quyền).
// Chuẩn chất lượng = cầu Hoàng Văn Thụ (js/bridges.js): tỉ lệ thật từ dữ liệu, hình học sạch, vật liệu thủ tục sắc nét,
// gộp theo material, không JS mỗi khung. Mọi thứ TỰ VẼ (canvas + hình học) — không ảnh/texture/mô hình tải về.
//
// HỢP ĐỒNG HIỆU NĂNG (đọc trước khi dùng):
//  • Builder gom đỉnh theo (material × lodTier). Material là ĐỒ DÙNG CHUNG toàn game (cache module) → freezeStatic (world.js)
//    gộp tiếp: lượt 1 'flat' (Lambert vertexColors, không map) nhập vào mesh gộp màu của ô 450 m (≈ 0 draw call thêm);
//    lượt 2 các material có map/emissive gộp theo (ô × material) — nhiều địa danh cùng ô dùng chung 1 call mỗi material.
//    'bronze' (Phong) và biển tên (sign) không gộp: 1 call mỗi cái. Ngân sách: ≤ 6 call/địa danh, ≤ 60 k tam giác TIER 3,
//    ≤ 20 k TIER 1 (k.hi = false: ít đoạn tròn hơn, bỏ chi tiết nhỏ, lan can/con tiện = tấm cắt alpha).
//  • lodTier 'near' (B.lodTier('near')): chi tiết nhỏ chỉ hiện trong bán kính k.nearR (mặc định 220 m) — mesh userData.noMerge +
//    farHide (cơ chế ẩn xa sẵn có của world.freezeStatic/main.js), KHÔNG có cập nhật mỗi khung của riêng địa danh.
//  • UV: mặc định UV THẾ GIỚI theo mặt (u = ngang theo mặt, v = lên dốc/lên cao, mét / tile của material) → texture liền
//    mạch qua mọi mặt, mật độ texel đều. Mặt cong (lathe/loft) dùng uv tường minh.
//  • Màu: vertex color (sRGB hex → tuyến tính) × map xám gần trắng của material ⇒ MỘT material vữa cho mọi màu vữa.
//    Bóng nền tự nướng (bụi chân tường 0,9 m, mặt úp xuống tối hơn) — tắt bằng B.ao = false.
import * as THREE from 'three';
import { TIER, LITE } from '../device.js';
import LANDMARK_CONTENT from '../../content/v2/ui/landmark_labels.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, isUiText, uiPlain, uiJoin } from '../shared/ui_text.js';

const LANDMARK_LABELS = contentTable(LANDMARK_CONTENT, 'content/v2/ui/landmark_labels.json');
const legacyLettering = new Map();
for (const key of Object.keys(LANDMARK_LABELS)) for (const lang of ['vi', 'en']) {
  const value = contentText(LANDMARK_LABELS, key, lang);
  legacyLettering.set(uiPlain(value), value);
}
function landmarkText(raw) {
  if (isUiText(raw)) return raw;
  const value = legacyLettering.get(raw);
  if (!value) throw TypeError('landmark_text_unknown');
  return value;
}

// ---------------------------------------------------------------------------------------------------------------
// NGẪU NHIÊN XÁC ĐỊNH (không Math.random — ảnh A/B phải tất định)
export function rng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------------------------------------------------------
// MÀU — bảng màu chung (sRGB). Hiệu chỉnh theo ảnh pano khi dựng từng địa danh (ghi nguồn ở builder).
export const COL = {
  stuccoCream: 0xe9dcae, stuccoYellow: 0xe6c97e, stuccoOchre: 0xdcb469, stuccoWhite: 0xf1ece0, trimWhite: 0xf4efe2,
  stone: 0xbdb7aa, granite: 0x8f8b84, granitePink: 0x9c5a4a, plinth: 0xb9b2a2,
  shutterGreen: 0x3f6a4e, shutterGreenDark: 0x2e5240, frameWhite: 0xefe9da, glass: 0x9fb1b8,
  tileRed: 0xa65440, tileBrown: 0x8a4a34, tileOld: 0x7a4b3a, slate: 0x5d6369,
  woodDark: 0x5a3a26, woodRed: 0x8a2e20, lacquerRed: 0x9a2a1c, gold: 0xc9a24a,
  ironBlack: 0x2a2b2c, ironWhite: 0xe8e6e0, ironGreen: 0x2f4a3c, brick: 0x9c4a34, blueGrey: 0x6f7f8c,
  bronze: 0x8a6a3a, soffit: 0x6b5a4a,
};
const _c = new THREE.Color();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  _c.set(c); return [_c.r, _c.g, _c.b];   // ColorManagement: sRGB → tuyến tính (vertex color là tuyến tính)
}
export function shade(c, f) { const a = rgb(c); return [a[0] * f, a[1] * f, a[2] * f]; }
export function mixc(c1, c2, t) { const a = rgb(c1), b = rgb(c2); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// ---------------------------------------------------------------------------------------------------------------
// MỨC CHI TIẾT theo TIER (js/device.js — cảm ứng KHÔNG phải máy yếu): 3 = đầy đủ, 2 = đầy đủ (ít đoạn tròn hơn), ≤ 1 = nhẹ
export const HI = TIER >= 2;
export const lod = (hi, lo) => (HI ? hi : lo);
export const seg = (n) => Math.max(3, Math.round(n * (TIER >= 3 ? 1 : TIER === 2 ? 0.75 : 0.5)));

// Declarative local terrace -> world plan; no closures or Three objects cross
// the worker/cache boundary. Heights, including stair treads, are absolute.
export function terraceSpec(spec, frame) {
  const t=JSON.parse(JSON.stringify(spec)),f=t.frame,c=Math.cos(frame.th),s=Math.sin(frame.th);
  t.frame={ox:frame.ox+f.ox*c+f.oz*s,oz:frame.oz-f.ox*s+f.oz*c,th:frame.th+f.th,y0:0};
  t.ring=t.ring.map(([x,z])=>[frame.ox+x*c+z*s,frame.oz-x*s+z*c]);
  for(const rows of [t.rows,...t.stairs.map(q=>q.rows)])for(const r of rows)r.y+=frame.y0+(f.y0||0);
  // HFF: optional camera ceiling (underside above this floor), absolute like rows.
  if(Number.isFinite(t.ceiling))t.ceiling+=frame.y0+(f.y0||0);
  // HFF: optional camera-only walls {ring,y0,y1} (no player collision).
  if(t.walls)t.walls=terraceWalls(t.walls,frame,f.y0||0);
  return t;
}
// Local camera-only walls -> world plan data (same mapping as terrace rings/rows).
export function terraceWalls(walls,frame,dy=0) {
  const c=Math.cos(frame.th),s=Math.sin(frame.th),y=frame.y0+dy;
  return walls.map(w=>({ring:w.ring.map(([x,z])=>[frame.ox+x*c+z*s,frame.oz-x*s+z*c]),y0:w.y0+y,y1:w.y1+y}));
}

// ---------------------------------------------------------------------------------------------------------------
// TEXTURE THỦ TỤC (canvas, cache theo khoá, LITE nửa độ phân giải)
const _tex = new Map();
function canvasTex(key, w, h, draw, { repeat = true, srgb = true } = {}) {
  let t = _tex.get(key); if (t) return t;
  const q = LITE ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * q)); cv.height = Math.max(1, Math.round(h * q));
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  draw(g, w, h, rng(hashStr(key)));
  t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = LITE ? 4 : 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _tex.set(key, t);
  return t;
}
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
// vữa: nền gần trắng, loang lớn mờ, vệt mưa từ trên, hạt mịn — tile 4 m
function drawStucco(g, w, h, r) {
  g.fillStyle = grey(238); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const v = r() < 0.5 ? 205 : 255, rr = 20 + r() * 90; g.fillStyle = grey(v, 0.05 + r() * 0.06); g.beginPath(); g.ellipse(r() * w, r() * h, rr, rr * (0.5 + r()), r() * 3, 0, 6.3); g.fill(); }
  for (let i = 0; i < 70; i++) {   // vệt mưa: hẹp, dài, mờ dần xuống
    const x = r() * w, y = r() * h * 0.6, L = 40 + r() * 200, ww = 2 + r() * 7;
    const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, grey(150, 0.10 + r() * 0.08)); gr.addColorStop(1, grey(150, 0));
    g.fillStyle = gr; g.fillRect(x, y, ww, L);
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = grey(r() < 0.5 ? 190 : 255, 0.10 + r() * 0.12); g.fillRect(r() * w, r() * h, 1 + (r() < 0.2), 1); }
  for (let i = 0; i < 18; i++) {   // nứt chân chim mảnh
    let x = r() * w, y = r() * h; g.strokeStyle = grey(140, 0.18); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 18; y += r() * 14; g.lineTo(x, y); } g.stroke();
  }
}
// đá/granit: hạt đốm 3 sắc — tile 2 m
function drawStone(g, w, h, r) {
  g.fillStyle = grey(222); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const t = r(); g.fillStyle = t < 0.4 ? grey(150, 0.35) : t < 0.8 ? grey(255, 0.35) : grey(95, 0.45); g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  for (let i = 0; i < 40; i++) { g.fillStyle = grey(r() < 0.5 ? 200 : 245, 0.08); g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 60, 20 + r() * 40, r() * 3, 0, 6.3); g.fill(); }
}
// ngói ta (đất nung kiểu Pháp/Marseille — mái nhà thuộc địa): hàng 0,33 m, gân 0,2 m — tile 1 m
function drawTileFR(g, w, h, r) {
  g.fillStyle = grey(225); g.fillRect(0, 0, w, h);
  const rows = 3, cols = 5, rh = h / rows, cw = w / cols;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * cw + (j % 2) * cw * 0.5, y = j * rh, v = 200 + r() * 55;
    for (const xx of [x, x - w]) {
      const gr = g.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, grey(v * 0.86)); gr.addColorStop(0.75, grey(v)); gr.addColorStop(1, grey(v * 0.62));
      g.fillStyle = gr; g.fillRect(xx + 1, y, cw - 2, rh);
      g.fillStyle = grey(255, 0.22); g.fillRect(xx + cw * 0.35, y + 2, cw * 0.1, rh - 6);   // gân sáng
      g.fillStyle = grey(0, 0.18); g.fillRect(xx + cw * 0.47, y + 2, cw * 0.06, rh - 6);
    }
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = grey(r() < 0.5 ? 80 : 255, 0.08); g.fillRect(r() * w, r() * h, 2, 2); }
  for (let i = 0; i < 25; i++) { g.fillStyle = 'rgba(40,50,30,0.10)'; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 20, 4 + r() * 10, 0, 0, 6.3); g.fill(); }   // rêu
}
// ngói mũi hài (đình/đền Việt): vảy cá đầu tròn, hàng 0,15 m so le — tile 0,9 m
function drawTileVN(g, w, h, r) {
  g.fillStyle = grey(150); g.fillRect(0, 0, w, h);
  const rows = 6, cols = 6, rh = h / rows, cw = w / cols;
  for (let j = rows; j >= -1; j--) for (let i = -1; i <= cols; i++) {
    const x = i * cw + ((j & 1) ? cw / 2 : 0), y = j * rh, v = 185 + r() * 60;
    g.fillStyle = grey(v * 0.55); g.beginPath(); g.moveTo(x + 1, y - rh * 0.6); g.lineTo(x + cw - 1, y - rh * 0.6); g.lineTo(x + cw - 1, y + rh * 0.5);
    g.ellipse(x + cw / 2, y + rh * 0.5, cw / 2 - 1, rh * 0.42, 0, 0, Math.PI); g.closePath(); g.fill();
    const gr = g.createLinearGradient(0, y - rh * 0.6, 0, y + rh * 0.9); gr.addColorStop(0, grey(v * 0.8)); gr.addColorStop(1, grey(v));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x + 2, y - rh * 0.6); g.lineTo(x + cw - 2, y - rh * 0.6); g.lineTo(x + cw - 2, y + rh * 0.45);
    g.ellipse(x + cw / 2, y + rh * 0.45, cw / 2 - 2, rh * 0.38, 0, 0, Math.PI); g.closePath(); g.fill();
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(30,40,25,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 26, 4 + r() * 14, 0, 0, 6.3); g.fill(); }
}
// gỗ: thớ dọc theo v — tile 1,5 m
function drawWood(g, w, h, r) {
  g.fillStyle = grey(200); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { const x = r() * w; g.strokeStyle = grey(r() < 0.5 ? 150 : 240, 0.25 + r() * 0.2); g.lineWidth = 0.6 + r() * 2.2; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.02 + i) * 3, y); g.stroke(); }
  for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h; g.strokeStyle = grey(110, 0.3); g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 4 + r() * 5, 10 + r() * 16, 0, 0, 6.3); g.stroke(); }
}
// cửa chớp lá sách: nan ngang 6 cm + khung — tile 0,5 m
function drawLouvre(g, w, h) {
  g.fillStyle = grey(210); g.fillRect(0, 0, w, h);
  const n = 8;
  for (let i = 0; i < n; i++) { const y = i * h / n; const gr = g.createLinearGradient(0, y, 0, y + h / n); gr.addColorStop(0, grey(250)); gr.addColorStop(0.7, grey(205)); gr.addColorStop(1, grey(95)); g.fillStyle = gr; g.fillRect(0, y, w, h / n); }
}
// kính cửa sổ: 2 ô ngang (trái = sáng đêm được, phải = tối) — mỗi ô: khung đố 2 × 3 ô kính, phản trời trên → tối dưới
function drawGlass(g, w, h) {
  for (const x0 of [0, w / 2]) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, grey(235)); gr.addColorStop(0.55, grey(150)); gr.addColorStop(1, grey(95));
    g.fillStyle = gr; g.fillRect(x0, 0, w / 2, h);
    g.fillStyle = grey(250); const cw = w / 2;
    g.fillRect(x0, 0, cw, h * 0.03); g.fillRect(x0, h * 0.97, cw, h * 0.03); g.fillRect(x0, 0, cw * 0.05, h); g.fillRect(x0 + cw * 0.95, 0, cw * 0.05, h);
    g.fillRect(x0 + cw * 0.48, 0, cw * 0.04, h); for (const f of [0.34, 0.67]) g.fillRect(x0, h * f - h * 0.012, cw, h * 0.024);
  }
}
function drawGlassEm(g, w, h) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd9a8'; g.fillRect(w * 0.01, h * 0.03, w * 0.48, h * 0.94); g.fillStyle = '#000'; g.fillRect(w * 0.24, 0, w * 0.02, h); for (const f of [0.34, 0.67]) g.fillRect(0, h * f - 2, w / 2, 4); }
// tấm cắt alpha (atlas 2 hàng): v 0..0,5 = hàng con tiện vữa; v 0,5..1 = song sắt + dải hoa sắt. Lặp theo u (1 ô = 0,6 m)
function drawCutout(g, w, h) {
  g.clearRect(0, 0, w, h);
  const H2 = h / 2;
  // con tiện (nửa dưới ảnh = v 0..0,5 vì flipY): 2 con tiện mỗi ô
  for (const cx of [w * 0.25, w * 0.75]) {
    g.fillStyle = grey(245);
    const y0 = H2, yb = h - 2, hh = yb - y0;
    g.beginPath(); g.moveTo(cx - w * 0.09, yb); g.lineTo(cx + w * 0.09, yb); g.lineTo(cx + w * 0.07, yb - hh * 0.12);
    g.bezierCurveTo(cx + w * 0.16, yb - hh * 0.35, cx + w * 0.08, yb - hh * 0.62, cx + w * 0.04, yb - hh * 0.78);
    g.lineTo(cx + w * 0.08, y0 + hh * 0.1); g.lineTo(cx + w * 0.08, y0 + 2); g.lineTo(cx - w * 0.08, y0 + 2); g.lineTo(cx - w * 0.08, y0 + hh * 0.1);
    g.lineTo(cx - w * 0.04, yb - hh * 0.78); g.bezierCurveTo(cx - w * 0.08, yb - hh * 0.62, cx - w * 0.16, yb - hh * 0.35, cx - w * 0.07, yb - hh * 0.12);
    g.closePath(); g.fill();
  }
  // song sắt (nửa trên ảnh = v 0,5..1): 5 song / ô, dải hoa cuộn ở 30 % dưới
  g.strokeStyle = grey(245); g.fillStyle = grey(245);
  for (let i = 0; i < 5; i++) { const x = (i + 0.5) * w / 5; g.fillRect(x - 1.6, 0, 3.2, H2); }
  g.lineWidth = 2.4; const yb2 = H2 * 0.78;
  for (let i = 0; i < 2; i++) { const cx = (i + 0.5) * w / 2; g.beginPath(); g.ellipse(cx, yb2, w * 0.2, H2 * 0.1, 0, 0, 6.3); g.stroke(); g.beginPath(); g.arc(cx - w * 0.08, yb2, H2 * 0.05, 0, 6.3); g.stroke(); g.beginPath(); g.arc(cx + w * 0.08, yb2, H2 * 0.05, 0, 6.3); g.stroke(); }
  g.fillRect(0, yb2 - H2 * 0.12, w, 2.5); g.fillRect(0, yb2 + H2 * 0.12, w, 2.5);
}

// ĐỢT 2 — ngói đá phiến (mansard/chóp tháp): hàng 0,2 m so le, mép dưới tối — tile 1,2 m
function drawSlate(g, w, h, r) {
  g.fillStyle = grey(200); g.fillRect(0, 0, w, h);
  const rows = 6, cols = 8, rh = h / rows, cw = w / cols;
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * cw + ((j & 1) ? cw / 2 : 0), y = j * rh, v = 190 + r() * 60;
    const gr = g.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, grey(v * 0.9)); gr.addColorStop(0.8, grey(v)); gr.addColorStop(1, grey(v * 0.55));
    g.fillStyle = gr; g.fillRect(x + 1, y, cw - 2, rh - 1);
  }
  for (let i = 0; i < 3000; i++) { g.fillStyle = grey(r() < 0.5 ? 90 : 255, 0.07); g.fillRect(r() * w, r() * h, 2, 1); }
}
// ĐỢT 2 — gạch trần: viên 0,25 × 0,065 m (+ mạch 1 cm), so le nửa viên, sắc độ từng viên — tile 1,2 m
function drawBrick(g, w, h, r) {
  g.fillStyle = grey(235); g.fillRect(0, 0, w, h);
  const rows = 16, cols = 5, rh = h / rows, cw = w / cols;
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * cw + ((j & 1) ? cw / 2 : 0), v = 150 + r() * 70;
    g.fillStyle = grey(v); g.fillRect(x + 1.5, j * rh + 1.5, cw - 3, rh - 3);
  }
  for (let i = 0; i < 4000; i++) { g.fillStyle = grey(r() < 0.5 ? 70 : 255, 0.08); g.fillRect(r() * w, r() * h, 1.5, 1.5); }
}

// ---------------------------------------------------------------------------------------------------------------
// MATERIAL DÙNG CHUNG (1 instance mỗi loại cho cả game). tile = mét mỗi lần lặp texture (UV thế giới).
// kind: 'auto' (UV thế giới theo mặt) | 'raw' (builder đưa uv sẵn, ví dụ kính/tấm cắt/biển).
const MATDEF = {
  flat: { tile: 1, make: () => new THREE.MeshLambertMaterial({ vertexColors: true }) },
  stucco: { tile: 4, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_stucco', 512, 512, drawStucco) }) },
  stone: { tile: 2, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_stone', 256, 256, drawStone) }) },
  tileFR: { tile: 1, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_tileFR', 256, 256, drawTileFR) }) },
  tileVN: { tile: 0.9, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_tileVN', 256, 256, drawTileVN) }) },
  wood: { tile: 1.5, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_wood', 128, 256, drawWood) }) },
  louvre: { tile: 0.5, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_louvre', 64, 64, drawLouvre) }) },
  glass: {
    tile: 1, raw: true, night: true,
    make: () => new THREE.MeshLambertMaterial({
      vertexColors: true, map: canvasTex('lm_glass', 128, 128, drawGlass, { repeat: false }),
      emissiveMap: canvasTex('lm_glassE', 128, 128, drawGlassEm, { repeat: false }), emissive: 0xffd9a0, emissiveIntensity: 0,
    }),
  },
  cutout: {
    tile: 0.6, raw: true,
    make: () => { const t = canvasTex('lm_cutout', 128, 256, drawCutout); t.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshLambertMaterial({ vertexColors: true, map: t, alphaTest: 0.5, side: THREE.DoubleSide }); },
  },
  bronze: { tile: 1, make: () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 26, specular: 0x4a3e30 }) },   // FIXER v1: ánh đồng dịu (bản đầu loá vàng)
  // ĐỢT 2 (thay GLB Meshy): ngói đá/tôn mái mansard + chóp tháp (màu theo vertex color COL.slate…), gạch trần (cánh bưu điện)
  slate: { tile: 1.2, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_slate', 256, 256, drawSlate) }) },
  brick: { tile: 1.2, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('lm_brick', 256, 256, drawBrick) }) },
};
const _mats = new Map();
let _nightList = null;   // world.facadeMats (daynight: emissiveIntensity theo giờ)
export function initKit(world) { _nightList = world && world.facadeMats ? world.facadeMats : null; for (const [k, m] of _mats) if (MATDEF[k] && MATDEF[k].night && _nightList && !_nightList.includes(m)) _nightList.push(m); }
export function material(key) {
  let m = _mats.get(key); if (m) return m;
  const d = MATDEF[key]; if (!d) throw new Error('lm/kit: material lạ ' + key);
  m = d.make(); m.name = 'lm_' + key; _mats.set(key, m);
  if (d.night && _nightList) _nightList.push(m);
  return m;
}
export const MAT_KEYS = Object.keys(MATDEF);
export function materialTile(key) { const def=MATDEF[key];if(!def)throw Error('Unknown kit material tile '+key);return def.tile; }

// A10, opt-in only. The one extra vertex channel is [lamp mask, facade wash, coverage].
// Keep these meshes out of freezeStatic: its tile splitter only preserves p/n/c/uv.
// Materials remain one per bucket; NIGHT_U changes in daynight, with no landmark tick.
const _nightMats = new WeakMap();
let _nightU = { value: 0 }, _nightLoading = false, _nightBound = false;
const _pendingNightShaders = new Set();
export function nightMaterial(source) {
  let m = _nightMats.get(source); if (m) return m;
  // daynight also imports the GLB worker. Load it only for an opted-in browser scene,
  // so the existing CPU builder/atlas tools never acquire DOM/Worker dependencies.
  if (!_nightLoading && typeof Worker !== 'undefined') {
    _nightLoading = true;
    import('../daynight.js').then(({ NIGHT_U }) => {
      _nightU = NIGHT_U; _nightBound = true;
      for (const shader of _pendingNightShaders) shader.uniforms.uLmNight = NIGHT_U;
      _pendingNightShaders.clear();
    });
  }
  m = source.clone(); m.name = source.name + '_night';
  const prior = source.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prior.call(source, shader, renderer);
    shader.uniforms.uLmNight = _nightU;
    if (_nightLoading && !_nightBound) _pendingNightShaders.add(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 lmNight;
varying vec3 vLmNight;
varying vec3 vLmSurface;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vLmNight = lmNight;
vLmSurface = position;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform float uLmNight;
varying vec3 vLmNight;
varying vec3 vLmSurface;`).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
// Fixed world-space grain: no animated noise, transparent sorting or extra pass.
if (vLmNight.z < 0.999 && fract(sin(dot(floor(vLmSurface.xz * 45.0), vec2(12.9898,78.233))) * 43758.5453) > vLmNight.z) discard;
`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef USE_EMISSIVEMAP
totalEmissiveRadiance += uLmNight * texture2D(emissiveMap, vEmissiveMapUv).rgb * vec3(0.42, 0.25, 0.10);
#endif
totalEmissiveRadiance += uLmNight * (vec3(1.0, 0.38, 0.085) * vLmNight.x * mix(vec3(1.0), diffuseColor.rgb, 0.9)
  + diffuseColor.rgb * vec3(1.0, 0.72, 0.40) * vLmNight.y);`);
  };
  m.customProgramCacheKey = () => source.customProgramCacheKey() + '|lm-night-v1';
  m.userData.lmNight = true;
  _nightMats.set(source, m); return m;
}

// biển tên CHÍNH THỨC (chỉ tên công trình công cộng — luật bản quyền §1): canvas riêng, 1 draw call
export function signMaterial(text, { w = 1024, h = 128, bg = '#7a2a1e', fg = '#f3d27a', font = 'bold', serif = true, border = '#d9b25a', sub = '' } = {}) {
  const value = uiJoin([landmarkText(text)]), secondary = sub === '' ? null : landmarkText(sub);
  text = uiPlain(value);
  sub = secondary ? uiPlain(secondary) : '';
  const key = 'lm_sign|' + text + '|' + sub + '|' + bg + fg + w + 'x' + h;
  let m = _mats.get(key); if (m) return m;
  const t = canvasTex(key, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = h * 0.05; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fam = serif ? '"Times New Roman", Georgia, serif' : 'Arial, sans-serif';
    let fs = Math.round(h * (sub ? 0.42 : 0.56)); g.font = `${font} ${fs}px ${fam}`;
    while (g.measureText(text).width > w * 0.9 && fs > 8) { fs--; g.font = `${font} ${fs}px ${fam}`; }
    drawUiText(g, value, w / 2, sub ? h * 0.38 : h * 0.53);
    if (sub) { g.font = `${Math.round(h * 0.2)}px ${fam}`; drawUiText(g, uiJoin([secondary]), w / 2, h * 0.76); }
  }, { repeat: false });
  m = new THREE.MeshLambertMaterial({ map: t }); m.name = 'lm_sign'; _mats.set(key, m);
  return m;
}

// ---------------------------------------------------------------------------------------------------------------
// BUILDER — đỉnh vào bộ đệm (material × lodTier); toạ độ LOCAL của khung địa danh (+Z = mặt tiền, +X = phải khi nhìn vào
// mặt tiền, y = mét trên cốt nền k.baseY) → ghi thẳng toạ độ THẾ GIỚI (mesh ở gốc, không ma trận).
// Ma trận affine 3×4 (hàng): [a b c tx; d e f ty; g h i tz] — chỉ quay + tịnh tiến (+ scale đều).
const I3 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
function mul(A, B) {   // A·B
  const o = new Array(12);
  for (let r = 0; r < 3; r++) {
    const a0 = A[r * 4], a1 = A[r * 4 + 1], a2 = A[r * 4 + 2], a3 = A[r * 4 + 3];
    o[r * 4] = a0 * B[0] + a1 * B[4] + a2 * B[8];
    o[r * 4 + 1] = a0 * B[1] + a1 * B[5] + a2 * B[9];
    o[r * 4 + 2] = a0 * B[2] + a1 * B[6] + a2 * B[10];
    o[r * 4 + 3] = a0 * B[3] + a1 * B[7] + a2 * B[11] + a3;
  }
  return o;
}
const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export class Builder {
  // frame: {ox, oz, th, y0} — gốc khung + góc quay (rotation.y = th: local X → (cosθ, −sinθ), local Z → (sinθ, cosθ)) + cốt nền
  constructor(frame = { ox: 0, oz: 0, th: 0, y0: 0 }, opt = {}) {
    this.f = frame;
    const c = Math.cos(frame.th), s = Math.sin(frame.th);
    this.M = [c, 0, s, frame.ox, 0, 1, 0, frame.y0, -s, 0, c, frame.oz];
    this.stack = [];
    this.bufs = new Map();
    this.custom = new Map();   // material riêng (biển tên) — key → {m, tile, raw}
    this.mk = 'stucco'; this.bk = 'core'; this.c = rgb(COL.stuccoCream);
    this.ao = true; this.y0 = frame.y0;
    this.nearR = opt.nearR || 220;
    this.tris = 0;
    this.night = opt.night ? { wash: 0.32, height: 14, ...opt.night } : null;
    this.aliases = opt.aliases || null;
    this.emission = 0; this.coverage = 1;
  }
  // ---- trạng thái ----
  mat(key) { this.mk = this.aliases?.[key] || key; return this; }
  light(value = 0) { this.emission = value; return this; }
  opacity(value = 1) { this.coverage = value; return this; }
  color(c) { this.c = rgb(c); return this; }
  lodTier(b) { this.bk = b; return this; }
  use(key, m, { tile = 1, raw = true } = {}) { this.custom.set(key, { m, tile, raw }); this.mk = key; return this; }
  push() { this.stack.push(this.M); return this; }
  pop() { this.M = this.stack.pop(); return this; }
  translate(x, y, z) { this.M = mul(this.M, [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]); return this; }
  rotateY(a) { const c = Math.cos(a), s = Math.sin(a); this.M = mul(this.M, [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); return this; }
  rotateX(a) { const c = Math.cos(a), s = Math.sin(a); this.M = mul(this.M, [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); return this; }
  rotateZ(a) { const c = Math.cos(a), s = Math.sin(a); this.M = mul(this.M, [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); return this; }
  // khung TƯỜNG: gốc p0 [x,z] (y = y), x dọc p0→p1, z = pháp tuyến NGOÀI (bên phải khi đi p0→p1 = bên TRÁI người xem đứng
  // ngoài nhìn vào… quy ước: người đứng NGOÀI thấy p0 bên TRÁI, p1 bên PHẢI). Trả độ dài tường.
  onWall(p0, p1, y = 0) {
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1, tx = dx / L, tz = dz / L;
    this.M = mul(this.M, [tx, 0, -tz, p0[0], 0, 1, 0, y, tz, 0, tx, p0[1]]);   // local x → (tx,0,tz); local z → (−tz,0,tx)
    return L;
  }
  _buf() {
    const key = this.mk + '|' + this.bk;
    let b = this.bufs.get(key);
    if (!b) { b = { mk: this.mk, bk: this.bk, p: [], n: [], c: [], u: [], i: [] }; if (this.night) b.e = []; this.bufs.set(key, b); }
    return b;
  }
  _tile() { const cu = this.custom.get(this.mk); return cu ? cu.tile : (MATDEF[this.mk] || MATDEF.flat).tile; }
  _raw() { const cu = this.custom.get(this.mk); return cu ? cu.raw : !!(MATDEF[this.mk] || {}).raw; }
  _tp(p) { const M = this.M, x = p[0], y = p[1], z = p[2]; return [M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]]; }
  _tn(n) { const M = this.M; return norm3(M[0] * n[0] + M[1] * n[1] + M[2] * n[2], M[4] * n[0] + M[5] * n[1] + M[6] * n[2], M[8] * n[0] + M[9] * n[1] + M[10] * n[2]); }
  _col(wy, ny) {
    const c = this.c; if (!this.ao) return c;
    let f = 1; const h = wy - this.y0;
    if (h < 0.9) f *= 0.86 + 0.14 * Math.max(0, h) / 0.9;   // bụi/ẩm chân tường
    if (ny < -0.35) f *= 0.8;                               // mặt úp xuống (trần hiên, đáy phào)
    return f === 1 ? c : [c[0] * f, c[1] * f, c[2] * f];
  }
  // ĐA GIÁC PHẲNG lồi (CCW nhìn từ mặt trước), uv tuỳ chọn [[u,v],…] (bỏ qua tile) — pháp tuyến Newell
  poly(pts, uvs = null) {
    const W = pts.map((p) => this._tp(p));
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const n = norm3(nx, ny, nz); if (!(Math.abs(nx) + Math.abs(ny) + Math.abs(nz) > 1e-12)) return this;
    this._emitFlat(W, n, uvs);
    return this;
  }
  _emitFlat(W, n, uvs) {
    const b = this._buf(), base = b.p.length / 3, tile = this._tile();
    let rx = n[2], rz = -n[0]; const rl = Math.hypot(rx, rz);
    if (rl < 1e-4) { rx = 1; rz = 0; } else { rx /= rl; rz /= rl; }
    const up = cross(n, [rx, 0, rz]);   // lên mặt (tường: +y; mái: lên dốc)
    const col = this._col(W.reduce((s, p) => s + p[1], 0) / W.length, n[1]);
    for (let i = 0; i < W.length; i++) {
      const p = W[i];
      b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]); b.c.push(col[0], col[1], col[2]);
      if (b.e) b.e.push(this.emission, this.coverage);
      if (uvs) b.u.push(uvs[i][0], uvs[i][1]);
      else b.u.push((p[0] * rx + p[2] * rz) / tile, (p[0] * up[0] + p[1] * up[1] + p[2] * up[2]) / tile);
    }
    for (let i = 1; i < W.length - 1; i++) b.i.push(base, base + i, base + i + 1);
    this.tris += W.length - 2;
  }
  quad(a, b, c, d, uvs) { return this.poly([a, b, c, d], uvs); }
  // đa giác PHẲNG bất kỳ (lõm/có lỗ) trong mặt phẳng y = h (ngửa lên nếu up, úp xuống nếu !up): pts2 [[x,z]], holes [[[x,z]]]
  flatPoly(pts2, h, { up = true, holes = [] } = {}) {
    const all = [...pts2, ...holes.flat()];
    const T = THREE.ShapeUtils.triangulateShape(pts2.map(([x, z]) => new THREE.Vector2(x, z)), holes.map((H) => H.map(([x, z]) => new THREE.Vector2(x, z))));
    for (const [i, j, k] of T) {
      const A = [all[i][0], h, all[i][1]], B = [all[j][0], h, all[j][1]], C = [all[k][0], h, all[k][1]];
      const cr = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);   // y của (B−A)×(C−A)
      if ((cr > 0) === up) this.poly([A, B, C]); else this.poly([A, C, B]);
    }
    return this;
  }
  // HỘP (tâm cx,cy,cz; kích thước sx,sy,sz; quay ry quanh y). skip: Set/array tên mặt ('top','bottom','px','nx','pz','nz')
  box(cx, cy, cz, sx, sy, sz, { ry = 0, skip = null } = {}) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2, sk = skip ? new Set(skip) : null;
    this.push().translate(cx, cy, cz); if (ry) this.rotateY(ry);
    const P = (x, y, z) => [x * hx, y * hy, z * hz];
    if (!sk || !sk.has('pz')) this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
    if (!sk || !sk.has('nz')) this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1));
    if (!sk || !sk.has('px')) this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1));
    if (!sk || !sk.has('nx')) this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1));
    if (!sk || !sk.has('top')) this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1));
    if (!sk || !sk.has('bottom')) this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1));
    return this.pop();
  }
  // hộp theo 2 góc (trục thẳng)
  box2(x0, y0, z0, x1, y1, z1, o) { return this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), o); }
  // LĂNG TRỤ đùn đa giác [[x,z]] từ y0 lên y1 (mặt bên theo hướng ngoài tự tính; nắp trên/dưới tuỳ chọn)
  prism(pts2, y0, y1, { top = true, bottom = false, sides = true } = {}) {
    let s = 0; for (let i = 0; i < pts2.length; i++) { const a = pts2[i], b = pts2[(i + 1) % pts2.length]; s += a[0] * b[1] - b[0] * a[1]; }
    const n = pts2.length;
    if (sides) for (let i = 0; i < n; i++) {
      const a = pts2[i], b = pts2[(i + 1) % n];
      // s > 0: vòng (x,z) quay chiều "x→z"; mặt ngoài cạnh a→b nhìn từ ngoài thấy b bên trái ⇒ quad (b0, a0, a1, b1)
      if (s > 0) this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]);
      else this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
    }
    if (top) this.flatPoly(pts2, y1, { up: true });
    if (bottom) this.flatPoly(pts2, y0, { up: false });
    return this;
  }
  // TIỆN (lathe): prof [[r,y],…] dưới → trên quanh trục (cx, cz); seg đoạn; a0..a1; facets: pháp tuyến phẳng quanh
  // trục (cột vuông/bát giác); mỗi đoạn profile có vòng đỉnh riêng ⇒ gờ phào SẮC. cap: nắp đỉnh (r cuối > 0)
  lathe(cx, cz, prof, n = 16, { a0 = 0, a1 = Math.PI * 2, facets = false, cap = false, capBottom = false, smooth = false } = {}) {
    const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6, tile = this._tile();
    const ang = (j) => a0 + (a1 - a0) * j / n;
    // smooth: pháp tuyến nội suy qua các đoạn profile (vòm kẽm liền mạch, không mỗi vòng một sắc); mặc định giữ gờ SẮC
    const segN = (k) => { const dr = prof[k + 1][0] - prof[k][0], dy = prof[k + 1][1] - prof[k][1], L = Math.hypot(dr, dy) || 1; return [dy / L, -dr / L]; };
    const vN = (k, end) => {
      const a = segN(k), o = end ? k + 1 : k - 1;
      if (!smooth || o < 0 || o > prof.length - 2) return a;
      const b = segN(o), x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l];
    };
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
      if (Math.abs(r0) < 1e-6 && Math.abs(r1) < 1e-6) continue;
      const dr = r1 - r0, dy = y1 - y0, L = Math.hypot(dr, dy) || 1, pr = dy / L, py = -dr / L;   // pháp tuyến profile (ra ngoài)
      const b = this._buf();
      if (facets) {
        for (let j = 0; j < n; j++) {
          const t0 = ang(j), t1 = ang(j + 1), tm = (t0 + t1) / 2, cm = Math.cos(tm), sm = Math.sin(tm);
          const P = (r, y, t) => [cx + r * Math.cos(t), y, cz + r * Math.sin(t)];
          // nhìn từ ngoài: góc tăng = chiều x→z ⇒ CCW: (r0,t1)(r0,t0)(r1,t0)(r1,t1)
          const q = [P(r0, y0, t1), P(r0, y0, t0), P(r1, y1, t0), P(r1, y1, t1)];
          const W = q.map((p) => this._tp(p)), nn = this._tn([pr * cm, py, pr * sm]);
          const us = [[(t1 * (r0 + r1) / 2) / tile, y0 / tile], [(t0 * (r0 + r1) / 2) / tile, y0 / tile], [(t0 * (r0 + r1) / 2) / tile, y1 / tile], [(t1 * (r0 + r1) / 2) / tile, y1 / tile]];
          this._emitFlat(W, nn, us);
        }
        continue;
      }
      const base = b.p.length / 3, rm = (Math.abs(r0) + Math.abs(r1)) / 2;
      for (let j = 0; j <= n; j++) {
        const t = ang(j), ct = Math.cos(t), st = Math.sin(t);
        for (const [r, y, e] of [[r0, y0, 0], [r1, y1, 1]]) {
          const vn = smooth ? vN(k, e) : [pr, py], nn = this._tn([vn[0] * ct, vn[1], vn[0] * st]);
          const w = this._tp([cx + r * ct, y, cz + r * st]), col = this._col(w[1], nn[1]);
          b.p.push(w[0], w[1], w[2]); b.n.push(nn[0], nn[1], nn[2]); b.c.push(col[0], col[1], col[2]); b.u.push(t * rm / tile, y / tile);
          if (b.e) b.e.push(this.emission, this.coverage);
        }
      }
      for (let j = 0; j < n; j++) {
        const i0 = base + j * 2, i1 = base + (j + 1) * 2;
        b.i.push(i0, i0 + 1, i1 + 1, i0, i1 + 1, i1);   // (r0,tj)(r1,tj)(r1,tj+1)… CCW nhìn từ ngoài
      }
      this.tris += n * 2;
    }
    const capAt = (r, y, up) => {
      if (r <= 1e-6) return;
      const pts = []; for (let j = 0; j < n; j++) { const t = ang(j); pts.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]); }
      if (full) this.flatPoly(pts, y, { up });
    };
    if (cap) capAt(prof[prof.length - 1][0], prof[prof.length - 1][1], true);
    if (capBottom) capAt(prof[0][0], prof[0][1], false);
    return this;
  }
  cyl(cx, cz, y0, y1, r0, r1 = r0, n = 12, o = {}) { return this.lathe(cx, cz, [[r0, y0], [r1, y1]], n, o); }
  // VUỐT profile dọc đường (phào, gờ, bệ, mái hiên): path [[x,z]] ở cốt y; prof [[d,h]] (d = lệch theo pháp tuyến NGOÀI,
  // h = cao thêm). closed: vòng kín (pháp tuyến ngoài tự xác định theo diện tích) | mở: side = +1 lệch về bên PHẢI của chiều đi
  // (nhìn từ trên, +x đông, +z nam: đi về +x thì phải = +z). Góc: nối mitre (trần ×3).
  sweep(path, prof, { y = 0, closed = false, side = 1, capEnds = true } = {}) {
    const n = path.length; if (n < 2) return this;
    let sgn = side;
    if (closed) { let s = 0; for (let i = 0; i < n; i++) { const a = path[i], b = path[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } sgn = s > 0 ? -1 : 1; }
    const nrm = (i) => { const a = path[i], b = path[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [-dz / L * sgn, dx / L * sgn]; };
    const segN = []; for (let i = 0; i < (closed ? n : n - 1); i++) segN.push(nrm(i));
    const off = (i) => {   // pháp tuyến mitre tại đỉnh i
      let n1, n2;
      if (closed) { n1 = segN[(i - 1 + n) % n]; n2 = segN[i % n]; }
      else { n1 = segN[Math.max(0, i - 1)]; n2 = segN[Math.min(segN.length - 1, i)]; }
      let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      const k = Math.min(3, 1 / Math.max(0.33, mx * n1[0] + mz * n1[1]));
      return [mx * k, mz * k];
    };
    const O = path.map((_, i) => off(i)), E = closed ? n : n - 1;
    for (let i = 0; i < E; i++) {
      const i2 = (i + 1) % n, a = path[i], b = path[i2], oa = O[i], ob = O[i2], sn = segN[i];
      for (let k = 0; k < prof.length - 1; k++) {
        const [d0, h0] = prof[k], [d1, h1] = prof[k + 1];
        const A0 = [a[0] + oa[0] * d0, y + h0, a[1] + oa[1] * d0], B0 = [b[0] + ob[0] * d0, y + h0, b[1] + ob[1] * d0];
        const A1 = [a[0] + oa[0] * d1, y + h1, a[1] + oa[1] * d1], B1 = [b[0] + ob[0] * d1, y + h1, b[1] + ob[1] * d1];
        // pháp tuyến mong đợi = sn·(h1−h0) + up·(−(d1−d0)) (profile đi NGƯỢC chiều kim đồng hồ trong (d,h)) — tự lật nếu ngược
        const ex = [sn[0] * (h1 - h0), -(d1 - d0), sn[1] * (h1 - h0)];
        const fn = cross(sub3(B0, A0), sub3(A1, A0));
        if (fn[0] * ex[0] + fn[1] * ex[1] + fn[2] * ex[2] >= 0) this.quad(A0, B0, B1, A1); else this.quad(B0, A0, A1, B1);
      }
    }
    if (!closed && capEnds && prof.length > 2) {   // bịt 2 đầu (mặt cắt profile)
      for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
        const p = path[i], o = O[i], pts = prof.map(([d, h]) => [p[0] + o[0] * d, y + h, p[1] + o[1] * d]);
        const t = i === 0 ? sub3([path[1][0], 0, path[1][1]], [p[0], 0, p[1]]) : sub3([p[0], 0, p[1]], [path[n - 2][0], 0, path[n - 2][1]]);
        const T = THREE.ShapeUtils.triangulateShape(prof.map(([d, h]) => new THREE.Vector2(d, h)), []);
        for (const [a, b2, c] of T) {
          const P3 = [pts[a], pts[b2], pts[c]], fn = cross(sub3(P3[1], P3[0]), sub3(P3[2], P3[0]));
          if ((fn[0] * t[0] + fn[2] * t[2]) * dir >= 0) this.poly(P3); else this.poly([P3[0], P3[2], P3[1]]);
        }
      }
    }
    return this;
  }
  // ỐNG theo đường cong 3D (rồng/đao/hoa văn cuộn, tay vịn): pts [[x,y,z]], r số hoặc hàm (t 0..1) → bán kính; n cạnh
  tube(pts, r, n = 6, { cap = true } = {}) {
    const R = typeof r === 'function' ? r : () => r, m = pts.length; if (m < 2) return this;
    const rings = [];
    let prevN = null;
    for (let i = 0; i < m; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)];
      const T = norm3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      let N = prevN ? sub3(prevN, T.map((v) => v * (prevN[0] * T[0] + prevN[1] * T[1] + prevN[2] * T[2]))) : (Math.abs(T[1]) < 0.9 ? cross(T, [0, 1, 0]) : cross(T, [1, 0, 0]));
      N = norm3(N[0], N[1], N[2]); prevN = N;
      const Bn = cross(T, N), rr = R(i / (m - 1)), ring = [];
      for (let j = 0; j < n; j++) { const t = j / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); ring.push([pts[i][0] + (N[0] * c + Bn[0] * s) * rr, pts[i][1] + (N[1] * c + Bn[1] * s) * rr, pts[i][2] + (N[2] * c + Bn[2] * s) * rr]); }
      rings.push(ring);
    }
    this.loft(rings, { closed: true, smooth: true });
    if (cap) { const e = rings[m - 1]; this.poly(e.slice()); const s0 = rings[0]; this.poly(s0.slice().reverse()); }
    return this;
  }
  // LOFT: nối các vòng điểm 3D (cùng số điểm, cùng chiều) — điêu khắc (tượng, áo choàng), mặt cong tự do. smooth: pháp tuyến
  // trung bình (tròn trịa); không thì phẳng từng mặt. Chiều đúng: vòng i → i+1 đi LÊN/tới, điểm trong vòng tăng theo chiều
  // kim đồng hồ khi nhìn dọc chiều tiến (để mặt hướng ra ngoài) — sai chiều thì truyền flip: true.
  loft(rings, { closed = true, smooth = true, flip = false, uvScale = 1 } = {}) {
    const m = rings.length, n = rings[0].length, E = closed ? n : n - 1;
    if (!smooth) {
      for (let i = 0; i < m - 1; i++) for (let j = 0; j < E; j++) {
        const j2 = (j + 1) % n, q = [rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]];
        this.poly(flip ? q.reverse() : q);
      }
      return this;
    }
    const W = rings.map((R) => R.map((p) => this._tp(p)));
    const N = W.map((R) => R.map(() => [0, 0, 0]));
    const face = (a, b, c) => cross(sub3(b, a), sub3(c, a));
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < E; j++) {
      const j2 = (j + 1) % n;
      let f = face(W[i][j], W[i][j2], W[i + 1][j2]); if (flip) f = f.map((v) => -v);
      for (const [a, b] of [[i, j], [i, j2], [i + 1, j2], [i + 1, j]]) { N[a][b][0] += f[0]; N[a][b][1] += f[1]; N[a][b][2] += f[2]; }
    }
    const buf = this._buf(), base = buf.p.length / 3, tile = this._tile();
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
      const p = W[i][j], nn = norm3(...N[i][j]), col = this._col(p[1], nn[1]);
      buf.p.push(p[0], p[1], p[2]); buf.n.push(nn[0], nn[1], nn[2]); buf.c.push(col[0], col[1], col[2]); buf.u.push(j / n * uvScale / tile * 4, i / m * uvScale / tile * 4);
      if (buf.e) buf.e.push(this.emission, this.coverage);
    }
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < E; j++) {
      const j2 = (j + 1) % n, a = base + i * n + j, b = base + i * n + j2, c = base + (i + 1) * n + j2, d = base + (i + 1) * n + j;
      if (flip) buf.i.push(a, c, b, a, d, c); else buf.i.push(a, b, c, a, c, d);
      this.tris += 2;
    }
    return this;
  }
  // TƯỜNG CÓ LỖ trong khung onWall: mặt tường (u 0..L, v y0..y1) trừ các lỗ; mỗi lỗ: má (reveal) sâu depth + nắp tối phía sau
  // (vỏ rỗng không lộ). holes: [{u0,u1,v0,v1, arch?: 'semi'|'seg'|false, rise?, depth?, cap?: false|màu}]
  wall(L, y0, y1, holes = [], { depth = 0.3, revealColor = null, capColor = 0x1c1a18 } = {}) {
    const hp = holes.map((h) => holePoly(h));
    const T = THREE.ShapeUtils.triangulateShape([[0, y0], [L, y0], [L, y1], [0, y1]].map(([u, v]) => new THREE.Vector2(u, v)), hp.map((P) => P.map(([u, v]) => new THREE.Vector2(u, v))));
    const all = [[0, y0], [L, y0], [L, y1], [0, y1], ...hp.flat()];
    for (const [a, b, c] of T) {
      const A = [all[a][0], all[a][1], 0], B = [all[b][0], all[b][1], 0], C = [all[c][0], all[c][1], 0];
      const cz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (cz > 0) this.poly([A, B, C]); else this.poly([A, C, B]);
    }
    const keepC = this.c, keepM = this.mk;
    hp.forEach((P, k) => {
      const h = holes[k], d = h.depth ?? depth;
      if (revealColor) this.color(revealColor);
      const cu = (h.u0 + h.u1) / 2, cv = (h.v0 + h.v1) / 2;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const q = [[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -d], [a[0], a[1], -d]];
        const fn = cross(sub3(q[1], q[0]), sub3(q[3], q[0])), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (fn[0] * (cu - mx) + fn[1] * (cv - my) >= 0) this.poly(q); else this.poly([q[1], q[0], q[3], q[2]]);
      }
      this.c = keepC;
      if (h.cap !== false) {   // nắp tối ở đáy lỗ (cửa sổ/cửa đặt đè lên phía trước)
        this.mat('flat').color(h.cap || capColor);
        this.flatPolyZ(P, -d);
        this.mat(keepM); this.c = keepC;
      }
    });
    return this;
  }
  // đa giác trong mặt phẳng z = zz của khung hiện tại (pháp tuyến +z), lõm được
  flatPolyZ(P2, zz) {
    const T = THREE.ShapeUtils.triangulateShape(P2.map(([u, v]) => new THREE.Vector2(u, v)), []);
    for (const [a, b, c] of T) {
      const A = [P2[a][0], P2[a][1], zz], B = [P2[b][0], P2[b][1], zz], C = [P2[c][0], P2[c][1], zz];
      const cz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (cz > 0) this.poly([A, B, C]); else this.poly([A, C, B]);
    }
    return this;
  }
  // ---- xuất ----
  // True GPU instances, also expanded in the CPU audit buffer so lm_check counts
  // EVERY visible triangle and validates world bounds (never just the prototype).
  instances(key, prototype, poses, source) {
    const keep = this.mk;
    this.use(key, source);
    if (prototype.bufs.size !== 1) throw new Error('lm/kit: instances cần prototype một material');
    const b = this._buf(), q = [...prototype.bufs.values()][0];
    if (b.instances && b.instances.q !== q) throw new Error('lm/kit: không trộn prototype trong một bucket instances');
    if (!b.instances) b.instances = { q, matrices: [], colors: [] };
    const frame = new THREE.Matrix4().set(...this.M.slice(0, 4), ...this.M.slice(4, 8), ...this.M.slice(8, 12), 0, 0, 0, 1);
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const pose of poses) {
      const scale = pose.scale ?? 1, c = rgb(pose.color ?? 0xffffff);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...pose.p),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rx || 0, pose.ry || 0, 0, 'YXZ')),
        new THREE.Vector3(...(Array.isArray(scale) ? scale : [scale, scale, scale]))).premultiply(frame);
      b.instances.matrices.push(m); b.instances.colors.push(c);
      const base = b.p.length / 3; nm.getNormalMatrix(m);
      for (let i = 0; i < q.p.length / 3; i++) {
        v.fromArray(q.p, i * 3).applyMatrix4(m); n.fromArray(q.n, i * 3).applyMatrix3(nm).normalize();
        b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z);
        b.c.push(q.c[i * 3] * c[0], q.c[i * 3 + 1] * c[1], q.c[i * 3 + 2] * c[2]);
        b.u.push(q.u[i * 2], q.u[i * 2 + 1]); if (b.e) b.e.push(0, 1);
      }
      for (const i of q.i) b.i.push(base + i);
      this.tris += q.i.length / 3;
    }
    this.mk = keep; return this;
  }
  // Explicit cleanup for new builders; legacy fans/vertex arrays stay byte-identical.
  clean(minArea = 1e-6) {
    let removed = 0;
    for (const b of this.bufs.values()) {
      const out = [];
      for (let j = 0; j < b.i.length; j += 3) {
        const p = b.i.slice(j, j + 3).map(i => b.p.slice(i * 3, i * 3 + 3));
        if (Math.hypot(...cross(sub3(p[1], p[0]), sub3(p[2], p[0]))) / 2 < minArea) removed++;
        else out.push(...b.i.slice(j, j + 3));
      }
      b.i = out;
    }
    this.tris -= removed; return removed;
  }
  // name: tiền tố tên mesh. Trả {meshes, tris, calls: [mk|band…]}. Mesh 'core' để freezeStatic gộp; 'near' noMerge + farHide.
  flush(scene, name) {
    const meshes = [], calls = [];
    for (const [key, b] of this.bufs) {
      if (!b.i.length) continue;
      const data = b.instances ? b.instances.q : b;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(data.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(data.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(data.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(data.u, 2));
      if (this.night) {
        const a = [];
        for (let i = 0; i < data.p.length / 3; i++) {
          const h = Math.max(0, b.p[i * 3 + 1] - this.y0);
          const wash = this.night.wash * Math.pow(Math.max(0, 1 - h / this.night.height), 1.3)
            * (1 - 0.72 * Math.abs(b.n[i * 3 + 1]));
          a.push(b.e?.[i * 2] || 0, b.instances ? 0.025 : wash, b.e?.[i * 2 + 1] ?? 1);
        }
        g.setAttribute('lmNight', new THREE.Float32BufferAttribute(a, 3));
      }
      g.setIndex(data.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(data.i, 1) : new THREE.Uint16BufferAttribute(data.i, 1));
      g.computeBoundingSphere();
      const cu = this.custom.get(b.mk);
      const src = cu ? cu.m : material(b.mk);
      const mat = this.night ? nightMaterial(src) : src;
      const m = b.instances ? new THREE.InstancedMesh(g, mat, b.instances.matrices.length) : new THREE.Mesh(g, mat);
      if (b.instances) {
        b.instances.matrices.forEach((matrix, i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, new THREE.Color(...b.instances.colors[i])); });
        m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
        m.computeBoundingSphere();
      }
      m.name = name + '_' + b.mk + (b.bk === 'core' ? '' : '_' + b.bk);
      m.castShadow = true; m.receiveShadow = true;
      if (this.night) m.userData.noMerge = true;
      if (b.bk === 'near') { m.userData.noMerge = true; m.userData.farHide = { x: this.f.ox, z: this.f.oz, r: this.nearR }; }
      scene.add(m); meshes.push(m); calls.push(key);
      b.p = b.n = b.c = b.u = b.i = [];
    }
    this.bufs.clear();
    return { meshes, tris: this.tris, calls };
  }
}

// lỗ tường → đa giác (u,v): chữ nhật | vòm bán nguyệt ('semi': đỉnh tròn bán kính (u1−u0)/2, v1 = đỉnh vòm) | vòm phẳng
// ('seg': cung thấp cao rise)
export function holePoly(h) {
  const { u0, u1, v0, v1 } = h, w = u1 - u0;
  if (!h.arch) return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const n = HI ? 12 : 6, P = [[u0, v0], [u1, v0]];
  if (h.arch === 'circle') {   // ĐỢT 2: lỗ TRÒN (cửa hoa hồng/ô tròn) đường kính u1−u0, tâm giữa khung; bắt đầu từ điểm đáy
    const r = w / 2, cu = u0 + r, cv = (v0 + v1) / 2, m = h.segments ?? (HI ? 32 : 16), C = [];
    for (let i = 0; i < m; i++) { const t = -Math.PI / 2 + i / m * Math.PI * 2; C.push([cu + r * Math.cos(t), cv + r * Math.sin(t)]); }
    return C;
  }
  if (h.arch === 'pointed') {   // ĐỢT 2: vòm NHỌN gothic — 2 cung tâm lệch bán kính k·w (k = 1: vòm đều cạnh; 0,5 = bán nguyệt)
    const R = w * Math.max(0.5, h.k ?? 1), rise = Math.sqrt(R * R - (R - w / 2) ** 2), vs = v1 - rise, aT = Math.acos((R - w / 2) / R);
    for (let i = 0; i <= n; i++) { const t = aT * i / n; P.push([u1 - R + R * Math.cos(t), vs + R * Math.sin(t)]); }
    for (let i = 0; i <= n; i++) { const t = Math.PI - aT + aT * i / n; P.push([u0 + R + R * Math.cos(t), vs + R * Math.sin(t)]); }
    return P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-4);
  }
  if (h.arch === 'semi') {
    const r = w / 2, vs = v1 - r;
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; P.push([u0 + r + r * Math.cos(t), vs + r * Math.sin(t)]); }
  } else {
    const rise = h.rise ?? w * 0.15, vs = v1 - rise, R = (w * w / 4 + rise * rise) / (2 * rise), cy = v1 - R, a = Math.asin(Math.min(1, w / 2 / R));
    for (let i = 0; i <= n; i++) { const t = Math.PI / 2 - a + 2 * a * i / n; P.push([u0 + w / 2 + R * Math.cos(t), cy + R * Math.sin(t)]); }
    void vs;
  }
  // bỏ đỉnh trùng (điểm đầu cung = góc phải dưới… tránh cạnh 0)
  return P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-4);
}

// ---------------------------------------------------------------------------------------------------------------
// THÀNH PHẦN KIẾN TRÚC (gọi trong khung hiện tại của Builder; đơn vị mét)

// PROFILE phào (d ra ngoài, h lên) — dùng với B.sweep(path, PROFILE.x(scale)…). Đi ngược chiều kim đồng hồ trong (d,h).
export const PROFILE = {
  // gờ đầu tường/phào cổ điển: chân lùi, đai, mũi hắt nước, mặt nghiêng trên
  cornice: (s = 1) => [[0, 0], [0.06 * s, 0], [0.06 * s, 0.08 * s], [0.16 * s, 0.14 * s], [0.30 * s, 0.22 * s], [0.34 * s, 0.22 * s], [0.34 * s, 0.34 * s], [0.30 * s, 0.38 * s], [0, 0.42 * s]],
  band: (s = 1) => [[0, 0], [0.08 * s, 0.02 * s], [0.08 * s, 0.16 * s], [0, 0.18 * s]],
  sill: (s = 1) => [[0, 0], [0.12 * s, 0], [0.12 * s, 0.07 * s], [0, 0.09 * s]],
  plinth: (s = 1) => [[0, 0], [0.14 * s, 0], [0.14 * s, 0.55 * s], [0.06 * s, 0.62 * s], [0, 0.66 * s]],
  architrave: (s = 1) => [[0, 0], [0.05 * s, 0], [0.05 * s, 0.12 * s], [0.08 * s, 0.14 * s], [0.08 * s, 0.24 * s], [0, 0.26 * s]],
  coping: (s = 1) => [[-0.05 * s, 0], [0.05 * s, 0], [0.05 * s, 0.06 * s], [0, 0.1 * s], [-0.05 * s, 0.06 * s]],
};

// CỘT cổ điển (lathe): đế vuông + đế tròn + thân thu nhỏ (entasis) + đầu cột Doric/Tuscan + tấm abacus
export function column(B, x, z, y0, h, { r = 0.3, order = 'tuscan', n = seg(14), base = true, capital = true } = {}) {
  const hb = base ? r * 0.9 : 0, hc = capital ? r * 1.0 : 0, sh = h - hb - hc;
  if (base) { B.box(x, y0 + r * 0.25, z, r * 2.5, r * 0.5, r * 2.5); B.lathe(x, z, [[r * 1.18, y0 + r * 0.5], [r * 1.18, y0 + r * 0.62], [r * 1.05, y0 + r * 0.72], [r * 1.05, y0 + hb]], n); }
  const sp = []; for (let i = 0; i <= 4; i++) { const t = i / 4; sp.push([r * (1 - 0.14 * Math.pow(t, 1.4)), y0 + hb + sh * t]); }
  B.lathe(x, z, sp, n);
  if (capital) {
    const yc = y0 + hb + sh, rt = r * 0.86;
    B.lathe(x, z, [[rt, yc], [rt * 1.06, yc + hc * 0.12], [rt * 1.06, yc + hc * 0.2], [rt, yc + hc * 0.26], [order === 'doric' ? rt * 1.3 : rt * 1.18, yc + hc * 0.6]], n);
    B.box(x, yc + hc * 0.8, z, r * 2.6, hc * 0.4, r * 2.6);
    if (order === 'ionic') {   // ĐỢT 2: 2 cuộn xoắn (volute) trục trước-sau hai bên đầu cột (NHNN, ga, bưu điện)
      B.push().translate(x, yc + hc * 0.42, z).rotateX(Math.PI / 2);
      for (const sx of [-1, 1]) B.cyl(sx * r * 1.05, 0, -r * 1.2, r * 1.2, r * 0.36, r * 0.36, seg(10), { cap: true, capBottom: true });
      B.pop();
    }
  }
  return B;
}
// TRỤ VUÔNG (trụ cổng/trụ rào/trụ biểu): thân + đế + mũ, tuỳ chọn đèn lồng/búp sen trên đỉnh
export function pier(B, x, z, y0, h, { w = 0.6, d = w, capH = 0.25, capOver = 0.08, baseH = 0.3, baseOver = 0.06, top = null, ry = 0 } = {}) {
  B.box(x, y0 + baseH / 2, z, w + baseOver * 2, baseH, d + baseOver * 2, { ry, skip: ['bottom'] });
  B.box(x, y0 + baseH + (h - baseH - capH) / 2, z, w, h - baseH - capH, d, { ry, skip: ['bottom', 'top'] });
  B.box(x, y0 + h - capH / 2, z, w + capOver * 2, capH, d + capOver * 2, { ry, skip: ['bottom'] });
  if (top === 'ball') B.lathe(x, z, [[0.001, y0 + h], [w * 0.2, y0 + h + w * 0.05], [w * 0.14, y0 + h + w * 0.18], [w * 0.32, y0 + h + w * 0.42], [w * 0.2, y0 + h + w * 0.68], [0.001, y0 + h + w * 0.75]], seg(10));
  else if (top === 'lotus') B.lathe(x, z, [[0.001, y0 + h], [w * 0.36, y0 + h + w * 0.1], [w * 0.4, y0 + h + w * 0.35], [w * 0.22, y0 + h + w * 0.6], [0.001, y0 + h + w * 0.95]], seg(8));
  return B;
}
// LAN CAN: đường path [[x,z]] ở cốt y; cao h. HI: con tiện hình học (4 cạnh, profile bình) nhịp pitch; LO: tấm cắt alpha.
// Trụ vuông mỗi postEvery mét; tay vịn + đế vuốt. side như sweep (mở) — lan can đối xứng nên side chỉ ảnh hưởng mitre.
export function balustrade(B, path, y, { h = 0.95, pitch = 0.3, postEvery = 3.2, rail = 0.2, closed = false, color = COL.trimWhite, matKey = 'stucco', geom = HI } = {}) {
  const keep = B.mk; B.mat(matKey).color(color);
  const rh = 0.12, bh = 0.14, w = rail;
  B.sweep(path, [[-w / 2, 0], [w / 2, 0], [w / 2, bh], [-w / 2, bh]], { y, closed, capEnds: true });                      // đế
  B.sweep(path, [[-w / 2 - 0.03, h - rh], [w / 2 + 0.03, h - rh], [w / 2 + 0.03, h], [-w / 2 - 0.03, h]], { y, closed, capEnds: true });   // tay vịn
  const n = path.length, E = closed ? n : n - 1;
  for (let i = 0; i < E; i++) {
    const a = path[i], b = path[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = Math.atan2(-uz, ux);
    const nPost = Math.max(1, Math.round(L / postEvery));
    for (let k = 0; k <= nPost; k++) { if (k === nPost && closed) continue; const t = k / nPost; B.box(a[0] + (b[0] - a[0]) * t, y + h / 2, a[1] + (b[1] - a[1]) * t, w + 0.06, h, w + 0.06, { ry, skip: ['bottom'] }); }
    if (geom) {
      const nb = Math.max(1, Math.floor(L / pitch)), r = w * 0.36, hh = h - rh - bh, clr = (w + 0.06) / 2 + r * 1.3;
      const a0 = Math.atan2(uz, ux) + Math.PI / 4;   // con tiện vuông, mặt song song tay vịn
      for (let k = 0; k < nb; k++) {
        const s = (k + 0.5) / nb * L;
        let nearPost = false; for (let q = 0; q <= nPost; q++) if (Math.abs(s - q / nPost * L) < clr) { nearPost = true; break; }
        if (nearPost) continue;
        const px = a[0] + ux * s, pz = a[1] + uz * s;
        B.lathe(px, pz, [[r * 0.75, y + bh], [r * 0.9, y + bh + hh * 0.08], [r * 1.25, y + bh + hh * 0.38], [r * 0.6, y + bh + hh * 0.78], [r * 0.85, y + bh + hh * 0.92], [r * 0.85, y + bh + hh]], 4, { facets: true, a0, a1: a0 + Math.PI * 2 });
      }
    } else {   // tấm cắt alpha 2 mặt (cutout atlas hàng con tiện: v 0..0,5)
      B.mat('cutout').color(color);
      const yb = y + bh, yt = y + h - rh, U = L / 0.6;
      B.quad([a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], yt, b[1]], [a[0], yt, a[1]], [[0, 0.02], [U, 0.02], [U, 0.49], [0, 0.49]]);
      B.mat(matKey).color(color);
    }
  }
  B.mat(keep);
  return B;
}
// RÀO SẮT: trụ xây (pier) mỗi pierEvery m + tấm song sắt cắt alpha (atlas hàng trên) + thanh trên/dưới + mũi giáo (HI)
export function ironFence(B, path, y, { h = 2.0, pierEvery = 4.5, pierW = 0.55, plinthH = 0.45, color = COL.ironWhite, pierColor = COL.stuccoCream, spears = HI, closed = false } = {}) {
  const keep = B.mk;
  const n = path.length, E = closed ? n : n - 1;
  for (let i = 0; i < E; i++) {
    const a = path[i], b = path[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = Math.atan2(-uz, ux);
    // bệ xây thấp chạy dọc
    B.mat('stucco').color(pierColor);
    B.box((a[0] + b[0]) / 2, y + plinthH / 2, (a[1] + b[1]) / 2, L, plinthH, 0.35, { ry, skip: ['bottom'] });
    const np = Math.max(1, Math.round(L / pierEvery));
    for (let k = 0; k <= np; k++) { if (k === np && closed) continue; const t = k / np; pier(B, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, y, h + 0.25, { w: pierW, ry, top: HI ? 'ball' : null }); }
    // tấm song sắt (2 mặt, alpha)
    B.mat('cutout').color(color);
    const y0 = y + plinthH, y1 = y + h, U = L / 0.6;
    B.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[0, 0.51], [U, 0.51], [U, 0.99], [0, 0.99]]);
    B.mat('flat').color(color);
    B.box((a[0] + b[0]) / 2, y1 - 0.03, (a[1] + b[1]) / 2, L, 0.06, 0.05, { ry });
    B.box((a[0] + b[0]) / 2, y0 + 0.05, (a[1] + b[1]) / 2, L, 0.05, 0.05, { ry });
    if (spears) {
      const ns = Math.floor(L / 0.12);
      for (let k = 1; k < ns; k++) { const t = k / ns, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; B.lathe(x, z, [[0.022, y1], [0.035, y1 + 0.05], [0.001, y1 + 0.16]], 4, { facets: true }); }
    }
  }
  B.mat(keep);
  return B;
}
// CỬA SỔ trong khung onWall (z = 0 mặt tường, +z ra ngoài): lỗ phải được tạo bằng B.wall(... holes) với cùng u0..v1.
// kind: 'casement' (khung + kính) | 'shutterOpen' (2 cánh chớp mở ép tường) | 'shutterClosed' | 'door' (cửa gỗ panô).
// arch: false | 'semi' | 'seg'. frame: viền trát quanh lỗ; sill/lintel/keystone tuỳ chọn. lit: 0..1 (cửa sáng đêm theo hash).
export function windowUnit(B, u0, v0, w, h, { arch = false, depth = 0.3, kind = 'casement', frame = 0.14, frameColor = COL.frameWhite, sill = true, lintel = false, keystone = false, shutterColor = COL.shutterGreen, glassColor = COL.glass, seed = 0 } = {}) {
  const u1 = u0 + w, v1 = v0 + h, keep = B.mk, keepC = B.c;
  const P = holePoly({ u0, u1, v0, v1, arch });
  // viền trát (dải rộng frame quanh lỗ, nhô 0,05 m; bỏ cạnh đáy — bệ cửa đỡ): mỗi cạnh đường bao 1 mặt trước + 2 má
  if (frame > 0) {
    B.mat('stucco').color(frameColor);
    const side = (q, ex, ey) => { const fs = cross(sub3(q[1], q[0]), sub3(q[3], q[0])); if (fs[0] * ex + fs[1] * ey >= 0) B.poly(q); else B.poly([q[1], q[0], q[3], q[2]]); };
    for (let i = 1; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-3) continue;
      if (Math.abs(dy) < 1e-6 && Math.abs(a[1] - v0) < 1e-6) continue;   // cạnh đáy
      const ex = dy / L, ey = -dx / L;   // P ngược chiều kim đồng hồ ⇒ pháp tuyến phải = RA NGOÀI lỗ (vào mặt tường)
      const ao = [a[0] + ex * frame, a[1] + ey * frame], bo = [b[0] + ex * frame, b[1] + ey * frame];
      const q = [[a[0], a[1], 0.05], [b[0], b[1], 0.05], [bo[0], bo[1], 0.05], [ao[0], ao[1], 0.05]];
      const fn = cross(sub3(q[1], q[0]), sub3(q[3], q[0]));
      if (fn[2] >= 0) B.poly(q); else B.poly([q[1], q[0], q[3], q[2]]);
      side([[ao[0], ao[1], 0], [bo[0], bo[1], 0], [bo[0], bo[1], 0.05], [ao[0], ao[1], 0.05]], ex, ey);     // má ngoài
      side([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], 0.05], [a[0], a[1], 0.05]], -ex, -ey);           // má trong (mép lỗ)
    }
  }
  if (sill) { B.mat('stucco').color(frameColor); B.box(u0 + w / 2, v0 - 0.05, 0.08, w + frame * 2 + 0.12, 0.1, 0.22); }
  if (lintel && !arch) { B.mat('stucco').color(frameColor); B.box(u0 + w / 2, v1 + frame + 0.09, 0.07, w + frame * 2 + 0.2, 0.18, 0.16); }
  if (keystone && arch) { B.mat('stucco').color(frameColor); B.box(u0 + w / 2, v1 + frame * 0.4, 0.08, w * 0.12, frame * 1.8, 0.14); }
  // lấp lỗ: kính / cánh
  const zg = -depth + 0.06, lit = hash2(seed * 13.1 + u0 * 3.7, v0 * 7.9) < 0.5 ? 0 : 0.5;
  const uvOf = ([u, v]) => [lit + (u - u0) / w * 0.5, (v - v0) / h];
  if (kind === 'door') {
    B.mat('wood').color(shutterColor);
    B.flatPolyZ(P, zg);
    B.mat('flat').color(shade(shutterColor, 0.7));
    B.box(u0 + w / 2, v0 + h * 0.5, zg + 0.02, 0.05, h * 0.98, 0.04);   // khe giữa 2 cánh
  } else if (kind === 'shutterClosed') {
    B.mat('louvre').color(shutterColor);
    B.flatPolyZ(P, zg + 0.04);
  } else {
    B.mat('glass').color(glassColor);
    const T = THREE.ShapeUtils.triangulateShape(P.map(([u, v]) => new THREE.Vector2(u, v)), []);
    for (const [a, b, c] of T) {
      const A = [P[a][0], P[a][1], zg], Bp = [P[b][0], P[b][1], zg], C = [P[c][0], P[c][1], zg];
      const cz = (Bp[0] - A[0]) * (C[1] - A[1]) - (Bp[1] - A[1]) * (C[0] - A[0]);
      if (cz > 0) B.poly([A, Bp, C], [uvOf(P[a]), uvOf(P[b]), uvOf(P[c])]); else B.poly([A, C, Bp], [uvOf(P[a]), uvOf(P[c]), uvOf(P[b])]);
    }
    if (kind === 'shutterOpen') {   // 2 cánh chớp mở áp tường hai bên (phần chữ nhật dưới vòm)
      B.mat('louvre').color(shutterColor);
      const hs = arch ? h - w / 2 : h, ww = w / 2;
      for (const [x0, x1] of [[u0 - frame - ww, u0 - frame], [u1 + frame, u1 + frame + ww]]) {
        B.box((x0 + x1) / 2, v0 + hs / 2, 0.06, ww - 0.02, hs, 0.04);
      }
    }
  }
  B.mat(keep); B.c = keepC;
  return B;
}
// BẬC THỀM: n bậc rộng w (theo x), từ z0 đi ra +z, mỗi bậc cao rise sâu tread, bắt đầu ở cốt yTop đi xuống
export function steps(B, cx, z0, yTop, w, n, { rise = 0.16, tread = 0.32, color = COL.stone, matKey = 'stone' } = {}) {
  const keep = B.mk; B.mat(matKey).color(color);
  for (let i = 0; i < n; i++) { const y1 = yTop - i * rise, zf = z0 + (i + 1) * tread; B.box2(cx - w / 2, -0.4, z0, cx + w / 2, y1, zf, { skip: ['bottom'] }); }
  B.mat(keep);
  return B;
}
// MÁI HÔNG trên hình chữ nhật trục thẳng [x0,x1]×[z0,z1] (chân mái y): dốc pitch (rad), đua over; trần đua + diềm mái
export function hipRoof(B, x0, z0, x1, z1, y, { pitch = 0.5, over = 0.6, matKey = 'tileFR', color = COL.tileRed, fascia = 0.18, fasciaColor = COL.trimWhite, soffitColor = COL.soffit } = {}) {
  const keep = B.mk; x0 -= over; x1 += over; z0 -= over; z1 += over;
  const lx = x1 - x0, lz = z1 - z0, hs = Math.min(lx, lz) / 2, rise = hs * Math.tan(pitch), yr = y + rise;
  const c00 = [x0, y, z0], c10 = [x1, y, z0], c11 = [x1, y, z1], c01 = [x0, y, z1];
  const alongX = lx >= lz, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const R0 = alongX ? [x0 + hs, yr, cz] : [cx, yr, z0 + hs], R1 = alongX ? [x1 - hs, yr, cz] : [cx, yr, z1 - hs];
  B.mat(matKey).color(color);
  if (alongX) { B.quad(c01, c11, R1, R0); B.quad(c10, c00, R0, R1); B.poly([c00, c01, R0]); B.poly([c11, c10, R1]); }
  else { B.quad(c00, c01, R1 /*z1 side*/, R0); B.quad(c11, c10, R0, R1); B.poly([c01, c11, R1]); B.poly([c10, c00, R0]); }
  if (fascia > 0) {
    B.mat('flat').color(fasciaColor);
    const ring = [c00, c10, c11, c01];
    for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; B.quad([b[0], y - fascia, b[2]], [a[0], y - fascia, a[2]], a, b); }
    B.color(soffitColor); B.quad([x0, y - fascia, z0], [x1, y - fascia, z0], [x1, y - fascia, z1], [x0, y - fascia, z1]);   // trần đua úp xuống
  }
  B.mat(keep);
  return { ridge: [R0, R1], rise };
}
// MÁI HAI DỐC (đầu hồi) — ridge theo trục dài; gable: material tường cho tam giác đầu hồi (null = để hở)
export function gableRoof(B, x0, z0, x1, z1, y, { pitch = 0.55, over = 0.5, matKey = 'tileFR', color = COL.tileRed, gable = 'stucco', gableColor = COL.stuccoCream, along = null } = {}) {
  const keep = B.mk, ax = along ? along === 'x' : (x1 - x0) >= (z1 - z0);
  const hs = ax ? (z1 - z0) / 2 : (x1 - x0) / 2, rise = hs * Math.tan(pitch), yr = y + rise;
  if (ax) {
    const zc = (z0 + z1) / 2, X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over, yo = y - over * Math.tan(pitch);
    B.mat(matKey).color(color);
    B.quad([X0, yo, Z1], [X1, yo, Z1], [X1, yr, zc], [X0, yr, zc]); B.quad([X1, yo, Z0], [X0, yo, Z0], [X0, yr, zc], [X1, yr, zc]);
    B.mat('flat').color(COL.soffit);
    B.quad([X0, yo - 0.08, Z1], [X0, yr - 0.08, zc], [X1, yr - 0.08, zc], [X1, yo - 0.08, Z1]); B.quad([X1, yo - 0.08, Z0], [X1, yr - 0.08, zc], [X0, yr - 0.08, zc], [X0, yo - 0.08, Z0]);
    if (gable) { B.mat(gable).color(gableColor); B.poly([[x0, y, z1], [x0, yr, zc], [x0, y, z0]]); B.poly([[x1, y, z0], [x1, yr, zc], [x1, y, z1]]); }
  } else {
    const xc = (x0 + x1) / 2, X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over, yo = y - over * Math.tan(pitch);
    B.mat(matKey).color(color);
    B.quad([X1, yo, Z1], [X1, yo, Z0], [xc, yr, Z0], [xc, yr, Z1]); B.quad([X0, yo, Z0], [X0, yo, Z1], [xc, yr, Z1], [xc, yr, Z0]);
    B.mat('flat').color(COL.soffit);
    B.quad([X1, yo - 0.08, Z1], [xc, yr - 0.08, Z1], [xc, yr - 0.08, Z0], [X1, yo - 0.08, Z0]); B.quad([X0, yo - 0.08, Z0], [xc, yr - 0.08, Z0], [xc, yr - 0.08, Z1], [X0, yo - 0.08, Z1]);
    if (gable) { B.mat(gable).color(gableColor); B.poly([[x0, y, z1], [x1, y, z1], [xc, yr, z1]]); B.poly([[x1, y, z0], [x0, y, z0], [xc, yr, z0]]); }
  }
  B.mat(keep);
  return { rise };
}
// MÁI ĐÌNH/ĐỀN VIỆT (mái chảy 4 dốc, ĐAO CONG góc): hình chữ nhật chân mái [x0,x1]×[z0,z1] ở cốt y (trước đua), nóc dọc trục
// dài. rise: cao nóc; over: đua; lift: góc đao cong lên (m); flare: đao vươn chéo ra (m); sag: độ võng mặt mái; ridgeK: tỉ lệ
// nóc / chiều dài (mái hông đình ~0,45–0,6). Trả điểm nóc + 4 góc đao (để gắn bờ nóc/bờ dải/hoa văn).
export function vnRoof(B, x0, z0, x1, z1, y, { rise = null, over = 1.0, lift = 0.7, flare = 0.6, sag = 0.18, ridgeK = 0.5, matKey = 'tileVN', color = COL.tileOld, under = COL.woodDark, ns = seg(14), nt = seg(6), thick = 0.16, large = false } = {}) {
  const keep = B.mk;
  const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over, ax = (X1 - X0) >= (Z1 - Z0);
  const L = ax ? X1 - X0 : Z1 - Z0, Wd = ax ? Z1 - Z0 : X1 - X0;
  const R = rise ?? Wd * 0.42, yr = y + R, rl = Math.max(0, L * ridgeK), cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  const R0 = ax ? [cx - rl / 2, yr, cz] : [cx, yr, cz - rl / 2], R1 = ax ? [cx + rl / 2, yr, cz] : [cx, yr, cz + rl / 2];
  const C = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]];
  const diag = C.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; });
  const cw = (s) => Math.pow(Math.max(0, 1 - s / 0.3), 2.2);   // trọng số góc (1 tại góc → 0 ở 30 % cạnh)
  // điểm trên mái chân (cạnh từ góc i → i+1, s 0..1)
  const eave = (i, s) => {
    const a = C[i], b = C[(i + 1) % 4], w0 = cw(s), w1 = cw(1 - s), da = diag[i], db = diag[(i + 1) % 4];
    return [a[0] + (b[0] - a[0]) * s + (da[0] * w0 + db[0] * w1) * flare, y + lift * Math.max(w0, w1) ** 1.0, a[1] + (b[1] - a[1]) * s + (da[1] * w0 + db[1] * w1) * flare];
  };
  // nóc cho cạnh i: cạnh dài → đoạn R0..R1 (theo đúng chiều), cạnh hồi → 1 điểm
  const nearR = (p) => (Math.hypot(p[0] - R0[0], p[1] - R0[2]) < Math.hypot(p[0] - R1[0], p[1] - R1[2]) ? R0 : R1);
  const ridgeOf = (i, s) => {
    const a = C[i], b = C[(i + 1) % 4], ra = nearR(a), rb = nearR(b);
    return [ra[0] + (rb[0] - ra[0]) * s, yr, ra[2] + (rb[2] - ra[2]) * s];
  };
  const surf = (i, s, t, dy = 0) => {
    const e = eave(i, s), r = ridgeOf(i, s), tt = t;
    const w = Math.max(cw(s), cw(1 - s));
    return [e[0] + (r[0] - e[0]) * tt, e[1] + (r[1] - e[1]) * tt - sag * Math.sin(Math.PI * tt) * (1 - 0.6 * w) + dy, e[2] + (r[2] - e[2]) * tt];
  };
  for (let i = 0; i < 4; i++) {
    const rings = [], under2 = [];
    for (let k = 0; k <= nt; k++) { const ring = [], ur = []; for (let j = 0; j <= ns; j++) { ring.push(surf(i, j / ns, k / nt)); ur.push(surf(i, j / ns, k / nt, -thick)); } rings.push(ring); under2.push(ur); }
    // mặt ngói: vòng k (từ chân lên nóc) — điểm j đi theo chiều cạnh C[i]→C[i+1]
    // pháp tuyến theo 2 đường chéo (bền với tứ giác suy biến ở hàng nóc của mái hồi — 2 đỉnh trùng điểm nóc)
    const dn = (q) => cross(sub3(q[2], q[0]), sub3(q[3], q[1]));
    const emit = (q, wantUp) => {
      const n = dn(q); if (Math.hypot(n[0], n[1], n[2]) < 1e-9) return;
      const same = (p, r) => Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]) + Math.abs(p[2] - r[2]) < 1e-7;
      let Q = (n[1] > 0) === wantUp ? q : [q[1], q[0], q[3], q[2]];
      if (same(Q[2], Q[3])) Q = [Q[0], Q[1], Q[2]]; else if (same(Q[1], Q[2])) Q = [Q[0], Q[1], Q[3]];
      B.poly(Q);
    };
    B.mat(matKey).color(color);
    for (let k = 0; k < nt; k++) for (let j = 0; j < ns; j++) {
      if (large) {
        const t = (k + 0.5) / nt, p = rings[k][j];
        const aged = mixc(color, 0xb2ae87, 0.12 * hash2(p[0] * 0.6, p[2] * 0.6));
        B.color(shade(aged, 0.62 + 0.38 * Math.pow(t, 0.45)));
      }
      emit([rings[k][j], rings[k][j + 1], rings[k + 1][j + 1], rings[k + 1][j]], true);
    }
    // mặt dưới (gỗ/rui tối) + bìa mái dày
    B.mat('wood').color(large ? shade(under, 0.82) : under);
    if (large) {
      // Only the visible eave silhouette needs the fine subdivision underneath.
      for (let k = 0; k < 2; k++) for (let j = 0; j < ns; j++) emit([
        surf(i, j / ns, k / 2, -thick), surf(i, (j + 1) / ns, k / 2, -thick),
        surf(i, (j + 1) / ns, (k + 1) / 2, -thick), surf(i, j / ns, (k + 1) / 2, -thick)], false);
    } else for (let k = 0; k < nt; k++) for (let j = 0; j < ns; j++) emit([under2[k][j], under2[k][j + 1], under2[k + 1][j + 1], under2[k + 1][j]], false);
    for (let j = 0; j < ns; j++) {
      const a = rings[0][j], b = rings[0][j + 1], a2 = under2[0][j], b2 = under2[0][j + 1];
      const q = [a2, b2, b, a], fn = cross(sub3(q[1], q[0]), sub3(q[3], q[0])), mid = [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz];
      if (fn[0] * mid[0] + fn[2] * mid[2] >= 0) B.poly(q); else B.poly([q[1], q[0], q[3], q[2]]);
    }
  }
  B.mat(keep);
  const corners = [0, 1, 2, 3].map((i) => eave(i, 0));
  return { R0, R1, yr, corners, surf, cx, cz };
}
// BỜ NÓC + BỜ DẢI + ĐAO (đắp vữa) cho mái vnRoof: rộng w, cao h; đầu nóc "kìm" cuộn; giữa nóc mặt nguyệt (lưỡng long chầu nguyệt
// cách điệu: đĩa + lửa + 2 thân rồng ống uốn S). Màu vữa xám/ngói.
export function vnRidge(B, roof, { w = 0.35, h = 0.45, color = 0x8c8478, dragons = HI, pearl = true, curls = true, pearlScale = 1, pearlColor = 0xb59a5a, hipSegments = seg(8) } = {}) {
  const keep = B.mk; B.mat('stucco').color(color);
  const { R0, R1, yr } = roof;
  const dx = R1[0] - R0[0], dz = R1[2] - R0[2], L = Math.hypot(dx, dz);
  const ry = Math.atan2(-dz, dx);
  if (L > 0.1) B.box((R0[0] + R1[0]) / 2, yr + h / 2 - 0.08, (R0[2] + R1[2]) / 2, L + w, h, w, { ry });
  // bờ dải theo 4 đường hông (từ góc đao lên đầu nóc)
  for (let i = 0; i < 4; i++) {
    const pts = []; const n = hipSegments;
    for (let k = 0; k <= n; k++) { const p = roof.surf(i, 0, k / n, 0.12); pts.push(p); }
    B.tube(pts, w * 0.42, 4);
    if (curls) {   // đao: ống cong vút lên ở góc
      const c = pts[0], ux = c[0] - roof.cx, uz = c[2] - roof.cz, l = Math.hypot(ux, uz) || 1;
      const curl = []; for (let k = 0; k <= 6; k++) { const t = k / 6; curl.push([c[0] + ux / l * t * 0.9, c[1] + Math.pow(t, 2) * 1.1, c[2] + uz / l * t * 0.9]); }
      B.tube(curl, (t) => w * (0.42 - 0.3 * t), 4);
    }
  }
  // kìm 2 đầu nóc
  if (curls) for (const [P, sg] of [[R0, -1], [R1, 1]]) {
    const ux = dx / (L || 1) * sg, uz = dz / (L || 1) * sg, c = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI * 1.4; c.push([P[0] + ux * (0.2 + 0.45 * Math.sin(t)), yr + h + 0.45 * (1 - Math.cos(t)), P[2] + uz * (0.2 + 0.45 * Math.sin(t))]); }
    B.tube(c, (t) => w * (0.5 - 0.25 * t), 5);
  }
  if (pearl && L > 1) {   // mặt nguyệt giữa nóc
    const mx = (R0[0] + R1[0]) / 2, mz = (R0[2] + R1[2]) / 2, y1 = yr + h;
    const ps = pearlScale;
    B.color(pearlColor); B.push().translate(mx, 0, mz).rotateY(ry);
    B.lathe(0, 0, [[0.001, y1], [0.12 * ps, y1 + 0.05 * ps], [0.16 * ps, y1 + 0.3 * ps], [0.001, y1 + 0.42 * ps]], 6);
    B.push().translate(0, y1 + 0.75 * ps, 0).rotateX(Math.PI / 2); B.lathe(0, 0, [[0.001, -0.05], [0.42 * ps, -0.05], [0.42 * ps, 0.05], [0.001, 0.05]], seg(14)); B.pop();
    if (dragons) for (const sg of [-1, 1]) {   // thân rồng: ống uốn S thấp dần ra 2 bên
      const c = []; for (let k = 0; k <= 16; k++) { const t = k / 16; c.push([sg * (0.55 + t * Math.min(3.2, L * 0.35)), y1 + 0.15 + 0.45 * Math.abs(Math.sin(t * Math.PI * 2.0)) * (1 - t * 0.6) + (1 - t) * 0.35, 0]); }
      B.color(color); B.tube(c, (t) => 0.13 * (1 - 0.6 * t) + 0.03, 5);
    }
    B.pop();
  }
  B.mat(keep);
  return B;
}
// VÒM (dome) nhà thuộc địa: thân trống tròn + vòm chỏm + gân + đèn lồng + chóp
export function dome(B, x, z, y, r, { h = r * 1.1, drumH = 0.6, ribs = HI ? 8 : 0, lantern = true, color = COL.stuccoWhite, roofColor = 0x9aa2a6, matKey = 'stucco', roofKey = 'stone' } = {}) {
  const keep = B.mk, n = seg(20);
  B.mat(matKey).color(color);
  B.lathe(x, z, [[r * 1.06, y], [r * 1.06, y + 0.12], [r, y + 0.16], [r, y + drumH], [r * 1.08, y + drumH + 0.1], [r * 1.08, y + drumH + 0.2]], n);
  const prof = []; const m = seg(10);
  for (let i = 0; i <= m; i++) { const t = i / m * Math.PI / 2; prof.push([r * 1.02 * Math.cos(t) + 0.001, y + drumH + 0.2 + h * Math.sin(t)]); }
  B.mat(roofKey).color(roofColor); B.lathe(x, z, prof, n);
  if (ribs) {
    B.mat(matKey).color(color);
    for (let k = 0; k < ribs; k++) { const a = k / ribs * Math.PI * 2, pts = prof.slice(0, m).map(([rr, yy]) => [x + Math.cos(a) * (rr + 0.04), yy + 0.02, z + Math.sin(a) * (rr + 0.04)]); B.tube(pts, 0.07, 4, { cap: false }); }
  }
  if (lantern) {
    const yl = y + drumH + 0.2 + h - 0.05, rl = r * 0.22;
    B.mat(matKey).color(color);
    B.lathe(x, z, [[rl, yl], [rl, yl + rl * 1.6], [rl * 1.3, yl + rl * 1.7], [rl * 1.3, yl + rl * 1.85]], seg(10));
    B.mat(roofKey).color(roofColor); B.lathe(x, z, [[rl * 1.3, yl + rl * 1.85], [rl * 0.6, yl + rl * 2.6], [0.04, yl + rl * 3.4], [0.001, yl + rl * 4.6]], seg(10));
  }
  B.mat(keep);
  return B;
}
// CỘT CỜ (cờ đỏ sao vàng vẽ tay đơn giản — phẳng, 2 mặt)
// FLAGGAME: opt-in dimensions; all other landmarks retain their original pole/cloth.
export function flagpole(B, x, z, y0, h, { flag = true, w = 1.5, clothHeight = w * 0.66, shaftScale = 1 } = {}) {
  const keep = B.mk;
  B.mat('flat').color(0xd8d8d4); B.cyl(x, z, y0, y0 + h, 0.06 * shaftScale, 0.045 * shaftScale, 6);
  if (flag) {
    B.color(0xd02a22); const y1 = y0 + h - 0.15, y2 = y1 - clothHeight;
    B.quad([x, y2, z], [x + w, y2, z], [x + w, y1, z], [x, y1, z]); B.quad([x + w, y2, z], [x, y2, z], [x, y1, z], [x + w, y1, z]);
    B.color(0xf2d640); const sx = x + w / 2, sy = (y1 + y2) / 2, R = w * 0.14, st = [];
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.4 : R; st.push([sx + Math.cos(a) * rr, sy + Math.sin(a) * rr]); }
    for (const dz of [0.005, -0.005]) for (let i = 0; i < 10; i++) { const a = st[i], b = st[(i + 1) % 10]; const T = [[sx, sy, z + dz], [a[0], a[1], z + dz], [b[0], b[1], z + dz]]; B.poly(dz > 0 ? T : [T[0], T[2], T[1]]); }
  }
  B.mat(keep);
  return B;
}

// ===============================================================================================================
// ĐỢT 2 (23/10/2026) — THÀNH PHẦN cho 6 địa danh thay GLB Meshy (nhà thờ gothic, bưu điện mansard + đồng hồ, ga tháp đồng hồ,
// NHNN cổ điển cột đôi, nhà hát, chùa mái cong + tam quan + gác chuông). CHỈ THÊM — không đổi hành vi thành phần đợt 1.
// Lỗ tường mới cho B.wall/windowUnit: holePoly arch 'pointed' (vòm nhọn, h.k) | 'circle' (lỗ tròn); column order 'ionic'.

// tứ giác q (thế giới local) quay mặt về pháp tuyến nrm (tự đảo thứ tự nếu ngược); uv tuỳ chọn đảo theo
function faceQuad(B, q, nrm, uv = null) {
  const n = cross(sub3(q[1], q[0]), sub3(q[3], q[0]));
  if (n[0] * nrm[0] + n[1] * nrm[1] + n[2] * nrm[2] >= 0) B.poly(q, uv);
  else B.poly([q[1], q[0], q[3], q[2]], uv && [uv[1], uv[0], uv[3], uv[2]]);
}
// CHÓP NHỌN (tháp chuông gothic / chóp tháp đồng hồ): tháp đa giác sides cạnh (8 = bát giác, 4 = chóp vuông) đáy bán kính r (tới
// ĐỈNH đa giác) ở cốt y, cao h; gờ chân + quả cầu + thánh giá tuỳ chọn. a0: góc đỉnh đầu (mặc định cạnh song song trục X).
export function spire(B, x, z, y, r, h, { sides = 8, a0 = null, matKey = 'slate', color = COL.slate, band = true, bandColor = COL.stone, ball = true, cross = false, crossColor = COL.gold } = {}) {
  const keep = B.mk, A0 = a0 ?? Math.PI / sides;
  if (band) { B.mat('stone').color(bandColor); B.lathe(x, z, [[r * 1.08, y - 0.25], [r * 1.08, y], [r * 0.98, y + 0.12]], sides, { facets: true, a0: A0, a1: A0 + Math.PI * 2 }); }
  B.mat(matKey).color(color);
  B.lathe(x, z, [[r, y], [r * 0.55, y + h * 0.45], [0.001, y + h]], sides, { facets: true, a0: A0, a1: A0 + Math.PI * 2 });
  let yt = y + h;
  if (ball) { B.mat('flat').color(crossColor); B.lathe(x, z, [[0.001, yt - 0.05], [0.16, yt + 0.12], [0.001, yt + 0.32]], seg(8)); yt += 0.3; }
  if (cross) {
    B.mat('flat').color(crossColor);
    const s = Math.max(0.6, h * 0.08);
    B.box(x, yt + s * 0.7, z, 0.1, s * 1.4, 0.1);
    B.box(x, yt + s * 1.0, z, s * 0.75, 0.1, 0.1);
  }
  B.mat(keep);
  return { top: yt };
}
// THÁP NHỌN NHỎ (pinnacle) trên góc tháp/trụ chống: thân vuông w + chóp 4 mặt; ry như box
export function pinnacle(B, x, z, y, w, h, { ry = 0, matKey = 'stone', color = COL.stone, ball = HI } = {}) {
  const keep = B.mk; B.mat(matKey).color(color);
  const hs = h * 0.42;
  B.box(x, y + hs / 2, z, w, hs, w, { ry, skip: ['bottom'] });
  B.box(x, y + hs + 0.05, z, w * 1.18, 0.1, w * 1.18, { ry });
  const a0 = Math.PI / 4 - ry;
  B.lathe(x, z, [[w * 0.62, y + hs + 0.1], [0.001, y + h]], 4, { facets: true, a0, a1: a0 + Math.PI * 2 });
  if (ball) B.lathe(x, z, [[0.001, y + h - 0.02], [w * 0.12, y + h + w * 0.1], [0.001, y + h + w * 0.22]], 6);
  B.mat(keep);
  return B;
}
// TRỤ CHỐNG (buttress) gothic trong khung onWall (z = 0 mặt tường, +z ra ngoài): tâm u, từ y0 cao h, rộng w, nhô d; stages
// bậc thu dần, mỗi bậc mũ dốc hắt nước. Trả cốt đỉnh.
export function buttress(B, u, y0, h, { w = 0.7, d = 1.2, stages = 2, matKey = 'stucco', color = COL.stuccoWhite, capColor = COL.stone } = {}) {
  const keep = B.mk;
  let y = y0;
  for (let i = 0; i < stages; i++) {
    const di = d * (1 - i / stages * 0.55), dn = i + 1 < stages ? d * (1 - (i + 1) / stages * 0.55) : 0;
    const H = Math.max(0.3, (y0 + h - y) / (stages - i) - (di - dn) * 0.8);   // chia đều phần còn lại (trừ mũ dốc)
    B.mat(matKey).color(color);
    B.box2(u - w / 2, y, 0, u + w / 2, y + H, di, { skip: ['bottom'] });
    // mũ dốc: từ mép ngoài (z = di) ở y + H lên tới z = dn ở y + H + (di − dn)·0,8
    const s = (di - dn) * 0.8, yA = y + H, yB = yA + s;
    B.mat('stone').color(capColor);
    B.quad([u - w / 2 - 0.04, yA, di + 0.04], [u + w / 2 + 0.04, yA, di + 0.04], [u + w / 2 + 0.04, yB, dn], [u - w / 2 - 0.04, yB, dn]);
    B.mat(matKey).color(color);
    B.poly([[u - w / 2, yA, di], [u - w / 2, yB, dn], [u - w / 2, yA, dn]]);
    B.poly([[u + w / 2, yA, dn], [u + w / 2, yB, dn], [u + w / 2, yA, di]]);
    if (dn > 0) B.box2(u - w / 2, yA, 0, u + w / 2, yB, dn, { skip: ['bottom', 'pz'] });
    y = yB;
  }
  B.mat(keep);
  return y;
}
// CỬA HOA HỒNG trong khung onWall — lỗ phải tạo bằng B.wall(…, [{u0: cu − r, u1: cu + r, v0: cv − r, v1: cv + r, arch: 'circle'}]).
// Viền đá nhô + má lỗ + kính (sáng đêm) + nan hoa petals cánh + vòng trong; HI: thêm vòng cánh hoa (thuỳ).
export function roseWindow(B, cu, cv, r, { depth = 0.4, petals = 12, frame = 0.25, color = COL.stone, glassColor = 0x52627a, tracery = null } = {}) {
  const keep = B.mk, keepC = B.c, n = seg(32), tc = tracery ?? color;
  B.push().translate(cu, cv, 0).rotateX(Math.PI / 2);   // local y → +z (ra ngoài tường): lathe quanh trục pháp tuyến
  B.mat('stone').color(color);
  B.lathe(0, 0, [[r + frame, 0], [r + frame, 0.12], [r, 0.12], [r, -depth]], n);
  B.pop();
  const zg = -depth + 0.06;
  B.mat('glass').color(glassColor);
  for (let i = 0; i < n; i++) {
    const t0 = i / n * Math.PI * 2, t1 = (i + 1) / n * Math.PI * 2;
    B.poly([[cu, cv, zg], [cu + r * Math.cos(t0), cv + r * Math.sin(t0), zg], [cu + r * Math.cos(t1), cv + r * Math.sin(t1), zg]],
      [[0.25, 0.5], [0.25 + 0.24 * Math.cos(t0), 0.5 + 0.48 * Math.sin(t0)], [0.25 + 0.24 * Math.cos(t1), 0.5 + 0.48 * Math.sin(t1)]]);
  }
  B.mat('stone').color(tc);
  const zt = zg + 0.12;
  for (let k = 0; k < petals; k++) {
    const a = k / petals * Math.PI * 2;
    B.push().translate(cu + Math.cos(a) * r * 0.62, cv + Math.sin(a) * r * 0.62, zt).rotateZ(a); B.box(0, 0, 0, r * 0.76, 0.09, 0.14); B.pop();
  }
  const ring = (rr, cx, cy, m) => { const P = []; for (let i = 0; i <= m; i++) { const t = i / m * Math.PI * 2; P.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t), zt]); } B.tube(P, 0.05, 4, { cap: false }); };
  ring(r * 0.24, cu, cv, seg(14));
  if (HI) for (let k = 0; k < petals; k++) { const a = (k + 0.5) / petals * Math.PI * 2; ring(r * Math.PI / petals * 0.62, cu + Math.cos(a) * r * 0.66, cv + Math.sin(a) * r * 0.66, 10); }
  B.mat(keep); B.c = keepC;
  return B;
}
// MẶT ĐỒNG HỒ trong khung onWall (nhô z0 khỏi mặt tường): đĩa trắng + viền + 12 vạch + 2 kim (giờ cố định — tĩnh, 0 JS/khung)
export function clockFace(B, cu, cv, r, { z0 = 0.06, face = COL.stuccoWhite, rim = COL.ironBlack, hands = COL.ironBlack, h = 10, m = 10, roman = HI } = {}) {
  const keep = B.mk, keepC = B.c, n = seg(28);
  B.mat('flat').color(face);
  const P = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; P.push([cu + r * Math.cos(t), cv + r * Math.sin(t)]); }
  B.flatPolyZ(P, z0);
  B.push().translate(cu, cv, 0).rotateX(Math.PI / 2);
  B.color(rim); B.lathe(0, 0, [[r * 1.1, 0], [r * 1.1, z0 + 0.08], [r * 0.97, z0 + 0.08], [r * 0.97, z0]], n);
  B.pop();
  B.color(rim);
  for (let k = 0; k < 12; k++) {
    const a = Math.PI / 2 - k / 12 * Math.PI * 2, L = k % 3 === 0 ? r * 0.2 : r * 0.11;
    B.push().translate(cu + Math.cos(a) * (r * 0.86 - L / 2), cv + Math.sin(a) * (r * 0.86 - L / 2), z0 + 0.02).rotateZ(a);
    B.box(0, 0, 0, L, roman ? r * 0.05 : r * 0.07, 0.03); B.pop();
  }
  B.color(hands);
  for (const [ang, L, wd] of [[Math.PI / 2 - (h % 12 + m / 60) / 12 * Math.PI * 2, r * 0.5, r * 0.07], [Math.PI / 2 - m / 60 * Math.PI * 2, r * 0.78, r * 0.045]]) {
    B.push().translate(cu + Math.cos(ang) * L * 0.4, cv + Math.sin(ang) * L * 0.4, z0 + 0.05).rotateZ(ang); B.box(0, 0, 0, L, wd, 0.03); B.pop();
  }
  B.mat(keep); B.c = keepC;
  return B;
}
// TRÁN TƯỜNG TAM GIÁC (pediment) cổ điển: chân x0..x1 ở cốt y, mặt trước z = zf (+Z), sâu depth; gờ ngang + 2 gờ dốc; rise mặc
// định 22 % bề rộng. Trả cốt đỉnh.
export function pediment(B, x0, x1, y, zf, { rise = (x1 - x0) * 0.22, depth = 0.6, cornice = 0.35, color = COL.trimWhite, tympanum = null, matKey = 'stucco' } = {}) {
  const keep = B.mk, xc = (x0 + x1) / 2, zb = zf - depth;
  B.mat(matKey).color(tympanum ?? color);
  B.poly([[x0, y, zf], [x1, y, zf], [xc, y + rise, zf]]);
  B.poly([[x1, y, zb], [x0, y, zb], [xc, y + rise, zb]]);
  B.mat(matKey).color(color);
  B.box2(x0 - 0.25, y - cornice * 0.55, zb, x1 + 0.25, y + 0.04, zf + 0.22);
  const L = Math.hypot((x1 - x0) / 2, rise) + 0.35, a = Math.atan2(rise, (x1 - x0) / 2);
  for (const sg of [-1, 1]) {
    B.push().translate(xc + sg * (x1 - x0) / 4, y + rise / 2 + cornice * 0.3, (zf + zb) / 2 + 0.11).rotateZ(-sg * a);
    B.box(0, 0, 0, L, cornice, depth + 0.22); B.pop();
  }
  B.mat(keep);
  return y + rise + cornice * 0.6;
}
// HÀNG CỘT (+ CỘT ĐÔI): n vị trí đều từ x0 tới x1 ở z, chân y0, cao h (gồm đế + đầu); paired: mỗi vị trí 2 cột cách pairGap;
// entablature (dầm đầu cột) cao entH trải x0..x1. Trả { xs (tâm từng cột), top }.
export function colonnade(B, x0, x1, z, y0, h, { n = 6, paired = false, pairGap = 0.9, r = 0.35, order = 'tuscan', entH = 0.9, entDepth = null, color = COL.trimWhite, matKey = 'stucco' } = {}) {
  const keep = B.mk, keepC = B.c, xs = [];
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1);
    if (paired) xs.push(x - pairGap / 2, x + pairGap / 2); else xs.push(x);
  }
  B.mat(matKey).color(color);
  for (const x of xs) column(B, x, z, y0, h, { r, order });
  const ext = r * 1.4 + (paired ? pairGap / 2 : 0), dd = entDepth ?? r * 2.8;
  if (entH > 0) {
    B.mat(matKey).color(color);
    B.box2(x0 - ext, y0 + h, z - dd / 2, x1 + ext, y0 + h + entH * 0.62, z + dd / 2);
    B.box2(x0 - ext - 0.12, y0 + h + entH * 0.62, z - dd / 2 - 0.12, x1 + ext + 0.12, y0 + h + entH, z + dd / 2 + 0.12);
  }
  B.mat(keep); B.c = keepC;
  return { xs, top: y0 + h + entH };
}
// MÁI MANSARD (bưu điện, nhà hát, NHNN): hình chữ nhật trục thẳng [x0,x1]×[z0,z1] ở cốt y — dốc dưới GẦN ĐỨNG cao lowerH lùi
// inset, gờ giữa (curb), dốc trên thoải upperPitch (mái hông). dormers: số cửa mái trên MỖI cạnh dài (gable nhỏ + kính).
export function mansardRoof(B, x0, z0, x1, z1, y, { lowerH = 3, inset = 0.9, upperPitch = 0.28, over = 0.3, matKey = 'slate', color = COL.slate, curb = true, curbColor = COL.trimWhite, dormers = 0, dormerW = 1.3, dormerH = 1.7, dormerColor = COL.stuccoWhite, fasciaColor = COL.trimWhite } = {}) {
  const keep = B.mk, X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over;
  const a0 = X0 + inset, a1 = X1 - inset, b0 = Z0 + inset, b1 = Z1 - inset, yt = y + lowerH;
  B.mat('flat').color(fasciaColor);
  B.quad([X0, y - 0.2, Z1], [X1, y - 0.2, Z1], [X1, y, Z1], [X0, y, Z1]); B.quad([X1, y - 0.2, Z0], [X0, y - 0.2, Z0], [X0, y, Z0], [X1, y, Z0]);
  B.quad([X1, y - 0.2, Z1], [X1, y - 0.2, Z0], [X1, y, Z0], [X1, y, Z1]); B.quad([X0, y - 0.2, Z0], [X0, y - 0.2, Z1], [X0, y, Z1], [X0, y, Z0]);
  B.color(COL.soffit); B.quad([X0, y - 0.2, Z0], [X1, y - 0.2, Z0], [X1, y - 0.2, Z1], [X0, y - 0.2, Z1]);
  B.mat(matKey).color(color);
  B.quad([X0, y, Z1], [X1, y, Z1], [a1, yt, b1], [a0, yt, b1]);
  B.quad([X1, y, Z0], [X0, y, Z0], [a0, yt, b0], [a1, yt, b0]);
  B.quad([X1, y, Z1], [X1, y, Z0], [a1, yt, b0], [a1, yt, b1]);
  B.quad([X0, y, Z0], [X0, y, Z1], [a0, yt, b1], [a0, yt, b0]);
  if (curb) { B.mat('stucco').color(curbColor); B.sweep([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], PROFILE.band(1.1), { y: yt - 0.1, closed: true }); }
  if (Math.abs((a1 - a0) - (b1 - b0)) < 0.05) {   // đáy vuông (tháp): chóp 4 mặt (hipRoof vuông để lại tam giác suy biến ở nóc)
    const hs = (a1 - a0) / 2; B.mat(matKey).color(color);
    B.lathe((a0 + a1) / 2, (b0 + b1) / 2, [[hs * Math.SQRT2, yt + 0.08], [0.001, yt + 0.08 + hs * Math.tan(upperPitch)]], 4, { facets: true, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 });
  } else hipRoof(B, a0, b0, a1, b1, yt + 0.08, { pitch: upperPitch, over: 0, matKey, color, fascia: 0 });
  if (dormers > 0) {
    const alongX = (X1 - X0) >= (Z1 - Z0), L = alongX ? X1 - X0 : Z1 - Z0, yb = y + lowerH * 0.18, ytop = yb + dormerH, k = inset / lowerH;
    for (const sg of [-1, 1]) for (let i = 0; i < dormers; i++) {
      const c = (alongX ? X0 : Z0) + L * (i + 0.5) / dormers;
      const edge = alongX ? (sg > 0 ? Z1 : Z0) : (sg > 0 ? X1 : X0);
      const front = edge - sg * (k * (yb - y) - 0.05), back = edge - sg * (inset + 0.4), f0 = Math.min(front, back), f1 = Math.max(front, back);
      const nrm = alongX ? [0, 0, sg] : [sg, 0, 0];
      const P = (u, v, f) => (alongX ? [u, v, f] : [f, v, u]);   // u dọc cạnh, f ngang cạnh
      B.mat('stucco').color(dormerColor);
      if (alongX) B.box2(c - dormerW / 2, yb, f0, c + dormerW / 2, ytop, f1, { skip: ['bottom', 'top'] });
      else B.box2(f0, yb, c - dormerW / 2, f1, ytop, c + dormerW / 2, { skip: ['bottom', 'top'] });
      B.mat('glass').color(COL.glass);
      const fg = front + sg * 0.02, u0 = c - dormerW / 2 + 0.15, u1 = c + dormerW / 2 - 0.15;
      faceQuad(B, [P(u0, yb + 0.15, fg), P(u1, yb + 0.15, fg), P(u1, ytop - 0.1, fg), P(u0, ytop - 0.1, fg)], nrm, [[0.5, 0], [1, 0], [1, 1], [0.5, 1]]);
      if (alongX) gableRoof(B, c - dormerW / 2 - 0.05, f0, c + dormerW / 2 + 0.05, f1, ytop, { along: 'z', pitch: 0.8, over: 0.12, matKey, color, gable: 'stucco', gableColor: dormerColor });
      else gableRoof(B, f0, c - dormerW / 2 - 0.05, f1, c + dormerW / 2 + 0.05, ytop, { along: 'x', pitch: 0.8, over: 0.12, matKey, color, gable: 'stucco', gableColor: dormerColor });
    }
  }
  B.mat(keep);
  return { top: yt + Math.min(a1 - a0, b1 - b0) / 2 * Math.tan(upperPitch), curbY: yt };
}
// MÁI CHỒNG DIÊM nhiều tầng (gác chuông, tam quan giữa, chính điện chùa): tầng 0 = vnRoof trên [x0,x1]×[z0,z1] ở cốt y; mỗi tầng
// trên: thân tường lùi shrink·i cao gap (nhô qua mái dưới) + vnRoof nhỏ hơn. Trả mảng roof (để vnRidge từng tầng).
export function tieredVnRoof(B, x0, z0, x1, z1, y, { tiers = 2, gap = 1.8, shrink = 1.2, wallMat = 'wood', wallColor = COL.woodRed, ...ro } = {}) {
  const keep = B.mk, roofs = [];
  let yy = y;
  for (let i = 0; i < tiers; i++) {
    const s = shrink * i, a0 = x0 + s, a1 = x1 - s, b0 = z0 + s, b1 = z1 - s;
    if (a1 - a0 < 0.6 || b1 - b0 < 0.6) break;
    if (i > 0) { B.mat(wallMat).color(wallColor); B.prism([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], yy - gap * 0.9, yy, { top: false }); }
    const rf = vnRoof(B, a0, b0, a1, b1, yy, { ...ro, over: (ro.over ?? 1.0) * (1 - i * 0.15), rise: ro.rise != null ? ro.rise * (1 - i * 0.12) : null });
    roofs.push(rf);
    yy += gap;
  }
  B.mat(keep);
  return roofs;
}
// CỔNG TAM QUAN (chùa/đền): 3 lối đi giữa 4 trụ cổng trên trục X tâm cx, mặt z (+Z ra phố), chân y0; lối giữa rộng wm cao hm, 2 bên
// ws/hs; mỗi lối 1 mái đao cong (giữa cao hơn, tuỳ chọn 2 tầng) + bờ nóc. Trả { roofs, x: [4 trụ] }.
export function tamQuan(B, cx, z, y0, { wm = 3.6, hm = 4.6, ws = 2.4, hs = 3.4, pierW = 0.75, depth = 2.2, midTiers = 2, pierColor = COL.stuccoYellow, roofColor = COL.tileOld, ridge = true } = {}) {
  const keep = B.mk, xs = [cx - wm / 2 - pierW - ws, cx - wm / 2, cx + wm / 2, cx + wm / 2 + pierW + ws].map((x, i) => (i < 2 ? x - pierW / 2 : x + pierW / 2));
  B.mat('stucco').color(pierColor);
  xs.forEach((x, i) => pier(B, x, z, y0, (i === 1 || i === 2 ? hm : hs) + 0.8, { w: pierW, d: depth * 0.5, top: 'lotus' }));
  const roofs = [];
  const bays = [[xs[0], xs[1], hs, 1], [xs[1], xs[2], hm, midTiers], [xs[2], xs[3], hs, 1]];
  for (const [a, b, h, t] of bays) {
    B.mat('wood').color(COL.woodRed);
    B.box2(a + pierW / 2, y0 + h - 0.35, z - depth / 2 + 0.1, b - pierW / 2, y0 + h, z + depth / 2 - 0.1);   // xà ngang
    const rs = tieredVnRoof(B, a - 0.1, z - depth / 2, b + 0.1, z + depth / 2, y0 + h + 0.1, { tiers: t, gap: 1.3, shrink: 0.35, over: 0.7, lift: 0.5, flare: 0.35, ridgeK: 0.55, color: roofColor });
    if (ridge) for (const rf of rs) vnRidge(B, rf, { w: 0.24, h: 0.3, dragons: false, pearl: t > 1 });
    roofs.push(...rs);
  }
  B.mat(keep);
  return { roofs, x: xs };
}
// CHUÔNG đồng treo (gác chuông): miệng tại yb, cao h. matKey 'bronze' = 1 call riêng (Phong, không gộp) — 'flat' nếu thiếu ngân sách
export function bell(B, x, z, yb, h, { matKey = 'bronze', color = COL.bronze } = {}) {
  const keep = B.mk, r = h * 0.42; B.mat(matKey).color(color);
  B.lathe(x, z, [[r * 1.02, yb], [r * 1.0, yb + h * 0.08], [r * 0.78, yb + h * 0.35], [r * 0.66, yb + h * 0.8], [r * 0.5, yb + h * 0.95], [0.001, yb + h]], seg(14), { capBottom: true });
  B.lathe(x, z, [[0.06, yb + h], [0.06, yb + h * 1.15]], 6);
  B.mat(keep);
  return B;
}

// A10 ornament sheet: our own Bắc Bộ dragon drawing, lotus tile end and official
// name. Alpha cutouts and the name share one material; no downloaded artwork.
const _templeSheets = new Map();
export function templeAtlas(title, { sub = '' } = {}) {
  const value = uiJoin([landmarkText(title)]), secondary = sub === '' ? null : landmarkText(sub);
  title = uiPlain(value);
  sub = secondary ? uiPlain(secondary) : '';
  const id = title + '|' + sub;
  if (_templeSheets.has(id)) return _templeSheets.get(id);
  const tex = canvasTex('lm_temple|' + id, 512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#622a20'; g.fillRect(2, 2, 508, 120);
    g.strokeStyle = '#c8aa6e'; g.lineWidth = 3; g.strokeRect(8, 8, 496, 108);
    g.fillStyle = '#f5db99'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    let fs = sub ? 40 : 48;
    do { g.font = `bold ${fs}px "Times New Roman", Georgia, serif`; if (g.measureText(title).width <= 470) break; fs--; } while (fs > 12);
    const mt = g.measureText(title), ah = mt.actualBoundingBoxAscent, dh = mt.actualBoundingBoxDescent;
    drawUiText(g, value, 256, (sub ? 48 : 62) + (ah - dh) / 2);
    if (sub) { g.font = '16px "Times New Roman", Georgia, serif'; drawUiText(g, uiJoin([secondary]), 256, 96, 470); }
    g.save(); g.translate(0, 128);
    // A long sinuous body with a raised neck, open muzzle, antler horns and a
    // flame tail. Relief highlights follow the drawing, never a rectangular card.
    g.lineCap = 'round'; g.lineJoin = 'round';
    const body = () => { g.beginPath(); g.moveTo(22, 210); g.bezierCurveTo(75, 226, 66, 144, 113, 156);
      g.bezierCurveTo(157, 172, 163, 227, 221, 192); g.bezierCurveTo(266, 163, 241, 123, 295, 149);
      g.bezierCurveTo(352, 177, 330, 79, 378, 92); };
    body(); g.strokeStyle = '#685e4c'; g.lineWidth = 30; g.stroke();
    body(); g.strokeStyle = '#c3b68f'; g.lineWidth = 21; g.stroke();
    body(); g.strokeStyle = '#e3d2a2'; g.lineWidth = 5; g.stroke();
    // Head and curling beard. Teeth and eye have enough separation at phone size.
    g.fillStyle = '#c3b68f'; g.beginPath();g.moveTo(356,113);g.lineTo(368,70);g.lineTo(391,61);
    g.lineTo(411,77);g.lineTo(454,80);g.lineTo(468,91);g.lineTo(421,101);g.lineTo(444,115);
    g.lineTo(421,123);g.lineTo(395,102);g.lineTo(379,128);g.closePath();g.fill();
    g.strokeStyle = '#d8c997';g.lineWidth = 7;g.beginPath();g.moveTo(377,78);g.lineTo(363,43);g.lineTo(374,23);
    g.moveTo(365,49);g.lineTo(346,39);g.moveTo(392,67);g.lineTo(406,32);g.lineTo(425,22);g.moveTo(405,37);g.lineTo(399,20);g.stroke();
    g.fillStyle='#453e32';g.beginPath();g.ellipse(402,82,5,4,0,0,Math.PI*2);g.fill();
    g.strokeStyle='#e3d2a2';g.lineWidth=3;g.beginPath();g.moveTo(437,95);g.bezierCurveTo(480,98,493,65,479,60);
    g.moveTo(399,117);g.bezierCurveTo(443,158,472,144,476,126);g.stroke();
    // Dorsal fins, two clawed feet and a flicked tail.
    g.fillStyle='#c3b68f';
    for(const [x,y] of [[88,160],[122,163],[157,190],[194,200],[234,180],[267,148],[302,151],[336,128]]){
      g.beginPath();g.moveTo(x-9,y);g.lineTo(x-8,y-23);g.lineTo(x+11,y-5);g.closePath();g.fill();
    }
    g.strokeStyle='#c3b68f';g.lineWidth=8;
    for(const [x,y,dx] of [[192,198,-15],[311,157,24]]){g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+24);g.lineTo(x+dx+22,y+23);g.stroke();
      for(let j=0;j<3;j++){g.beginPath();g.moveTo(x+dx+12+j*5,y+23);g.lineTo(x+dx+6+j*8,y+35);g.stroke();}}
    g.lineWidth=5;g.beginPath();g.moveTo(37,210);g.bezierCurveTo(3,190,43,183,21,163);g.stroke();
    g.restore();
    // Circular end of a fired clay tile, lotus stamp with six petals.
    g.fillStyle='#a7714f';g.beginPath();g.arc(64,448,59,0,Math.PI*2);g.fill();
    g.strokeStyle='#633d2d';g.lineWidth=5;g.beginPath();g.arc(64,448,52,0,Math.PI*2);g.stroke();
    g.fillStyle='#cf9b6a';for(let j=0;j<6;j++){const a=j*Math.PI/3;g.beginPath();g.ellipse(64+Math.cos(a)*23,448+Math.sin(a)*23,18,9,a,0,Math.PI*2);g.fill();}
    g.fillStyle='#79503b';g.beginPath();g.arc(64,448,10,0,Math.PI*2);g.fill();
    g.fillStyle='#a36b4b';g.fillRect(140,392,108,112);
  }, { repeat: false });
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex, alphaTest: 0.45, side: THREE.DoubleSide });
  m.name = 'lm_temple_detail';
  const sheet = { material: m, sign: [[0,0.76],[1,0.76],[1,1],[0,1]], dragon: [[0,0.25],[1,0.25],[1,0.75],[0,0.75]] };
  _templeSheets.set(id, sheet); return sheet;
}

let _dragonCard = null;
export function ridgeDragons(B, roof, sheet, { width = 3.0, height = 1.5, y = 0.5, instanced = false } = {}) {
  const keep = B.mk, c = B.c, e = B.emission;
  const { R0, R1, yr } = roof, ry = Math.atan2(-(R1[2]-R0[2]),R1[0]-R0[0]);
  const L = Math.hypot(R1[0]-R0[0],R1[2]-R0[2]), w = Math.min(width, L * 0.38);
  B.push().translate((R0[0]+R1[0])/2,yr+y,(R0[2]+R1[2])/2).rotateY(ry);
  if (instanced) {
    if (!_dragonCard) {
      _dragonCard = new Builder(); _dragonCard.ao = false;
      _dragonCard.color(0xffffff).quad([-.5,0,0],[.5,0,0],[.5,1,0],[-.5,1,0],sheet.dragon);
    }
    B.instances('ridgeOrnaments',_dragonCard,[-1,1].map(s=>({p:[s*(.38+w/2),0,0],ry:s>0?Math.PI:0,scale:[w,height,1]})),sheet.material);
    B.pop(); B.mk=keep; B.c=c; B.light(e); return B;
  }
  B.use('templeDetail',sheet.material).color(0xffffff).light(0);
  for(const s of [-1,1]) {
    const x0 = s * 0.38, x1 = s * (0.38+w);
    // Drawing's head is at +u: reverse on the right to face the central pearl.
    const uv = s < 0 ? sheet.dragon : sheet.dragon.map(([u,v])=>[1-u,v]);
    const a = Math.min(x0,x1), b = Math.max(x0,x1);
    B.quad([a,0,0],[b,0,0],[b,height,0],[a,height,0],uv);
  }
  B.pop();B.mk=keep;B.c=c;B.light(e);return B;
}

export function lantern(B, x, z, top, { size = 1, matKey = 'wood', frameKey = 'stucco' } = {}) {
  const keep=B.mk,c=B.c,e=B.emission,n=HI?8:6;
  const r=0.29*size,y=top-0.78*size;
  const panel=(a,b,c,d)=>B.quad(b,a,d,c); // outward face of each rim/rib
  B.mat(frameKey).color(0x574b36).box(x,top-.08*size,z,.018*size,.16*size,.018*size,{skip:['top','bottom']});
  B.mat(matKey).color(0xffcc7a).light(0.9);
  B.lathe(x,z,[[r*.5,y],[r,y+.22*size],[r*.92,y+.47*size],[r*.5,y+.62*size]],n);
  B.light(0).mat(frameKey).color(0x8e3522);
  // The folded rims and ribs are relief strips, not separate closed cylinders.
  for(let j=0;j<n;j++){
    const a=j*Math.PI*2/n,b=(j+1)*Math.PI*2/n;
    for(const yy of [y,y+.62*size])panel([x+Math.cos(a)*r*.55,yy,z+Math.sin(a)*r*.55],[x+Math.cos(b)*r*.55,yy,z+Math.sin(b)*r*.55],[x+Math.cos(b)*r*.55,yy+.035*size,z+Math.sin(b)*r*.55],[x+Math.cos(a)*r*.55,yy+.035*size,z+Math.sin(a)*r*.55]);
    if(j%2===0){const tx=-Math.sin(a)*.012*size,tz=Math.cos(a)*.012*size;
      const p=[[r*.51,y],[r*1.01,y+.22*size],[r*.93,y+.47*size],[r*.51,y+.62*size]];
      for(let k=0;k<p.length-1;k++){const [r0,y0]=p[k],[r1,y1]=p[k+1];panel([x+Math.cos(a)*r0-tx,y0,z+Math.sin(a)*r0-tz],[x+Math.cos(a)*r0+tx,y0,z+Math.sin(a)*r0+tz],[x+Math.cos(a)*r1+tx,y1,z+Math.sin(a)*r1+tz],[x+Math.cos(a)*r1-tx,y1,z+Math.sin(a)*r1-tz]);}}
  }
  B.color(0xb78d47).box(x,y-.14*size,z,.035*size,.22*size,.035*size,{skip:['top','bottom']});
  B.mk=keep;B.c=c;B.light(e);return B;
}

let _tileEnd = null;
export function roofTileInstances(B, roof, sheet, { pitch = HI ? 0.65 : 1.25, edges = [2] } = {}) {
  if (!_tileEnd) {
    const P = new Builder(); P.ao=false; P.mat('flat').color(0xffffff);
    const r=.135,n=5;
    for(let i=0;i<n;i++){
      const a=i*Math.PI/n,b=(i+1)*Math.PI/n;
      P.quad([r*Math.cos(a),r*Math.sin(a),-.3],[r*Math.cos(b),r*Math.sin(b),-.3],[r*Math.cos(b),r*Math.sin(b),0],[r*Math.cos(a),r*Math.sin(a),0],[[.28,.02],[.48,.02],[.48,.23],[.28,.23]]);
      const uv=(t)=>[(64+Math.cos(t)*58)/512,1-(448-Math.sin(t)*58)/512];
      P.poly([[0,0,.002],[r*Math.cos(a),r*Math.sin(a),.002],[r*Math.cos(b),r*Math.sin(b),.002]],[[.125,.125],uv(a),uv(b)]);
    }
    _tileEnd=P;
  }
  const poses=[];
  for(const i of edges){const a=roof.surf(i,0,0),b=roof.surf(i,1,0),n=Math.max(2,Math.floor(Math.hypot(b[0]-a[0],b[2]-a[2])/pitch));
    for(let j=1;j<n;j++){const s=j/n,p=roof.surf(i,s,0,.015),q=roof.surf(i,s,.04,.015),dx=p[0]-q[0],dz=p[2]-q[2];
      poses.push({p,ry:Math.atan2(dx,dz),rx:Math.atan2(q[1]-p[1],Math.hypot(dx,dz)),color:shade(0xffffff,.83+hash2(j,i)*.17)});}}
  return B.instances('tileEnds',_tileEnd,poses,sheet.material);
}

// Narrow ceramic volumes for Dinh Hang Kenh only; the atlas-card helpers stay intact.
export function ridgeDragonsSolid(B, roof, { width = 3.6, height = 1.8, y = .8, hi = HI } = {}) {
  const keep = B.mk, color = B.c, light = B.emission;
  const { R0, R1, yr } = roof, length = Math.hypot(R1[0] - R0[0], R1[2] - R0[2]);
  const w = Math.min(width, length * .38), scaleY = height / 1.8;
  B.push().translate((R0[0] + R1[0]) / 2, yr + y, (R0[2] + R1[2]) / 2).rotateY(Math.atan2(-(R1[2] - R0[2]), R1[0] - R0[0]));
  B.mat('stucco').light(.10);
  const prism = (a, b, c, depth) => {
    const front = [a, b, c].map(p => [p[0], p[1] * scaleY, depth]);
    const back = front.map(p => [p[0], p[1], -depth]);
    B.poly(front); B.poly(back.slice().reverse());
    for (let i = 0; i < 3; i++) B.quad(front[i], back[i], back[(i + 1) % 3], front[(i + 1) % 3]);
  };
  for (const side of [-1, 1]) {
    B.push().rotateY(side < 0 ? Math.PI : 0);
    const curve = new THREE.CatmullRomCurve3([[1.02,1.12,0],[1.45,.57,0],[1.95,.88,0],[2.45,.45,0],[3,.68,0],[3.5,.25,0],[4,.43,0]].map(([x,v,z]) => new THREE.Vector3(.7 + (x - .7) * w / 3.6, v * scaleY, z)));
    const pts = curve.getPoints(hi ? 26 : 8).map(p => p.toArray()), start = B._buf().p.length / 3;
    B.color(0x658d80).tube(pts, t => .11 - .075 * t, hi ? 8 : 4);
    const buf = B._buf(), palette = [rgb(0x456f67), rgb(0x759b87), rgb(0xa7b798), rgb(0x92785b)];
    for (let v = start; v < buf.p.length / 3; v++) {
      const band = Math.floor((v - start) / (hi ? 8 : 4));
      const c = palette[band % 7 === 0 ? 3 : buf.n[v * 3 + 1] > .45 ? 2 : band % 3 === 0 ? 0 : 1];
      buf.c.splice(v * 3, 3, ...c);
    }
    const fins = hi ? 9 : 3;
    for (let i = 0; i < fins; i++) {
      const p = curve.getPoint((i + .8) / (fins + 1));
      B.color(i % 3 ? 0xc3bc94 : 0xa18158);
      prism([p.x-.10,p.y/scaleY+.07],[p.x+.18,p.y/scaleY+.04],[p.x+.10,p.y/scaleY+.30],.025);
    }
    B.color(0x85a58e).box(.94,1.17*scaleY,0,.48,.31*scaleY,.56);
    B.color(0xc0bf99).box(.64,1.08*scaleY,0,.56,.15*scaleY,.44);
    B.color(0x77977c).box(.66,.83*scaleY,0,.53,.11*scaleY,.40);
    for (const s of [-1, 1]) {
      const cheek = pts => B.poly(s < 0 ? pts.reverse() : pts);
      B.color(0xd1ca9f); cheek([[.72,1.23*scaleY,s*.284],[.87,1.26*scaleY,s*.284],[.88,1.32*scaleY,s*.284],[.74,1.31*scaleY,s*.284]]);
      B.color(0x294c49); cheek([[.75,1.25*scaleY,s*.287],[.81,1.25*scaleY,s*.287],[.81,1.30*scaleY,s*.287],[.75,1.30*scaleY,s*.287]]);
      B.color(0xb6ae85).tube([[1.02,1.29*scaleY,s*.13],[1.21,1.58*scaleY,s*.25],[1.05,1.76*scaleY,s*.35]], t => .05*(1-t)+.006, hi ? 5 : 3);
      if (hi) B.color(0xc4c4a6).tube([[.41,1.08*scaleY,s*.13],[.30,1.02*scaleY,s*.25],[.44,1.28*scaleY,s*.35]], t => .025*(1-t)+.005, 4);
    }
    for (let i = 0; i < (hi ? 4 : 2); i++) {
      const t = i < 2 ? .28 : .66, s = i % 2 ? -1 : 1, p = curve.getPoint(t);
      B.color(0x709782).tube([[p.x,p.y,s*.07],[p.x-.15,p.y-.22,s*.18],[p.x-.30,p.y-.28,s*.28]], t => .055*(1-t)+.02, hi ? 4 : 3);
    }
    B.pop();
  }
  B.pop(); B.mk = keep; B.c = color; B.light(light); return B;
}

export function ridgeMoon(B, roof, { hi = HI } = {}) {
  const keep = B.mk, color = B.c, light = B.emission, { R0, R1, yr } = roof;
  B.push().translate((R0[0]+R1[0])/2,yr,(R0[2]+R1[2])/2).rotateY(Math.atan2(-(R1[2]-R0[2]),R1[0]-R0[0]));
  B.mat('stucco').light(.12);
  const cloud = [[-.51,.78],[-.47,.98],[-.30,1.08],[-.13,1.02],[0,1.16],[.17,1.05],[.35,1.08],[.51,.94],[.48,.78]];
  B.color(0x8aa491);
  for(const triangle of THREE.ShapeUtils.triangulateShape(cloud.map(p=>new THREE.Vector2(...p)),[])) {
    const face=triangle.map(i=>[...cloud[i],.40]);
    if((face[1][0]-face[0][0])*(face[2][1]-face[0][1])-(face[1][1]-face[0][1])*(face[2][0]-face[0][0])<0)face.reverse();
    B.poly(face);B.poly(face.map(([x,y])=>[x,y,-.40]).reverse());
  }
  for (let i=0;i<cloud.length;i++) { const a=cloud[i],b=cloud[(i+1)%cloud.length];B.quad([b[0],b[1],.40],[b[0],b[1],-.40],[a[0],a[1],-.40],[a[0],a[1],.40]); }
  B.color(0xc0b88e).push().translate(0,1.65,0).rotateX(Math.PI/2);
  B.lathe(0,0,[[.001,-.16],[.36,-.16],[.42,-.09],[.42,.09],[.36,.16],[.001,.16]],hi?20:8,{smooth:true}); B.pop();
  const n=hi?12:6;
  for(let i=0;i<n;i++) {
    const a=i/n*Math.PI*2, p=(r,t,z)=>[Math.cos(t)*r,1.65+Math.sin(t)*r,z];
    const front=[p(.39,a-.16,.08),p(.66,a+.11,.03),p(.41,a+.16,.08)],back=front.map(p=>[p[0],p[1],-p[2]]);
    B.color(i%3?0xa6b294:0xb19b72).poly(front);B.poly(back.slice().reverse());
    for(let j=0;j<3;j++)B.quad(front[j],back[j],back[(j+1)%3],front[(j+1)%3]);
  }
  B.pop();B.mk=keep;B.c=color;B.light(light);return B;
}
