// trees.js — HỆ CÂY ĐƯỜNG PHỐ INSTANCED (Đợt 3 WP4 "Thành phố thật").
//
// Thay 5 đường ống cây cũ (bake icosahedron xanh lè + ~12 helper cây cầu trong khối cells + cell_tree + cây phượng
// hero 85-101k tam giác luôn bật) bằng MỘT hệ thống:
//   • 9 LOÀI thật của phố Hải Phòng (đếm từ mô tả 551 pano: xà cừ 194, bàng 127, phượng 96, cắt cụt ~100, cau vua…):
//     xà cừ, bàng (tán tầng), phượng vĩ (tán dù, lá lông chim, hoa đỏ theo MÙA), sấu, bằng lăng (hoa tím), cau vua,
//     cây CẮT CỤT (sau bão Yagi 9/2024 — rất phổ biến trên pano 10/2024), đa/si, cây non chống cọc.
//   • Mỗi loài 1-2 KIT hình học: thân + cành chính côn (ống cong), GỐC QUÉT VÔI ~1,2 m (bật/tắt theo instance),
//     tán = 20-160 THẺ LÁ alpha-test dùng chung 1 ATLAS lá vẽ thủ tục (canvas, không ảnh ngoài), pháp tuyến "vòm tán"
//     + AO theo độ sâu trong tán ⇒ khối tán mềm, thấy cành và trời xuyên qua như ảnh thật.
//   • InstancedMesh: kit GẦN (≤ NEAR_R) đổ bóng lốm đốm (customDepthMaterial alpha-test), kit XA ít thẻ (≤ FAR_R),
//     cây phượng HERO GLB (Meshy, file KHÔNG đổi) chỉ hiện trong HERO_R — xa hơn là phượng thủ tục cùng chỗ.
//     LOD tự quản (không qua instcull: userData.noCull) — nén tập instance theo khoảng cách camera mỗi ~0,25 s.
//   • Gió: lắc tán bằng onBeforeCompile (rẻ). Mùa hoa theo LỊCH trong game (W2-B: bloomShare — mặc định 4/10 ~17%
//     phượng còn hoa muộn; rộ tháng 5-7; ?date= / world.trees.setDate).
//   • W2-B: KÍCH THƯỚC THẬT theo loài (SPX: cao / mép dưới tán / bán kính) → biến hình TỪNG CÂY trong shader (aShape:
//     nâng tán, co tán ngang, ép nửa tán phía tường / nghiêng nhẹ) trên kit chung; tán cách mặt tiền ≥ 1,5 m (facadeFit:
//     TÁN LỆCH, thân thẳng); tán thoáng (chùm đầu cành); cắt cụt / tỉa trơ theo pano; hero GLB chỉ quanh Nhà hát, ngoài
//     khung pano thật (heroSpotOk), ≤ 3 cây GLB cùng lúc; kit XA có sy/nâng/co tán riêng (khớp ranh LOD).
//
// Hợp đồng dùng (world.js):
//   plant(kind, x, z, o)          — xếp hàng 1 cây (toạ độ thế giới). kind: 'xacu'|'bang'|'phuong'|'sau'|'banglang'|
//                                   'cau'|'catcut'|'da'|'non' hoặc 'shade' (cây bóng mát: loài theo pano/vùng) |
//                                   'street' (mọi loài theo pano/vùng) | 'park'. o: {h, r, wash, pit, hero, yaw,
//                                   variant, sz, full, median, exact} (xem plant(); o.bloom BỎ từ W2-B — hoa theo lịch;
//                                   exact:1 = giữ đúng loài/dáng, bỏ qua luật bằng chứng W3-G).
//                                   KHÔNG tự thêm collider (người gọi giữ addCollider như cũ); buildTrees dời/bỏ cây
//                                   lọt lòng đường / nhà thật / trùng gốc và dời/tách collider ở đúng (x,z) đó.
//   plantLocal(parent, lx, lz, kind, o) — cây trong Group (toạ độ local của parent, giải ở buildTrees; parent bị gỡ
//                                   khỏi scene trước đó → cây bị bỏ).
//   plantStreetTrees(ctx)          — trồng THEO DỮ LIỆU dọc phố p/s/t (+ r nơi pano nói có cây) tại xsection.treePitLine.
//   plantPlazaYoung(ctx)           — hàng cây non chống cọc trên quảng trường lát đá (claim ctx.claim | hộp ctx.box) — W2-B.
//   buildTrees(scene, ctx)         — dựng atlas + kit + InstancedMesh, móc scene.onBeforeRender (LOD + gió). Trả handle.
// Mọi vị trí/hash TẤT ĐỊNH (không Math.random) để A/B ảnh so được.
import * as THREE from 'three';
import { installVegGfx2 } from './gfx/veg/install.js';
import { TIER } from './device.js';
import { PANO_VEG, PANO_VEG_STRIDE } from './treemap.js';
import { PANO_CAM } from './panoclear.js';
import { HAS_VIEW_EV, evTree, evHasSpecies, evNearTreeOk, evNearTreeSeeds, evCamAt } from './viewev.js';   // Đợt 6 W6-D: cây theo TỪNG VIEW ảnh thật (số cây/loài/tán mỗi nửa khung)
import { ROAD_HW, treePitLine, SIDEWALK_TOP, roadHW } from './xsection.js';
export { treePitLine };   // world.js dùng qua veg.treePitLine (khỏi thêm import xsection vào world.js — tránh xung đột gộp)
import { LM_POLY, LM_CENTROID } from './landmark_polys.js';
import { claimAt, claimsAll } from './claims.js';
import { rbData, rbGrid } from './rbdata.js';   // footprint thật giải mã 1 lần cho cả trang (W2-F)
import { heightOf, PARAPET_H } from './buildings_data.js';
import { onCarriage } from './clearance.js';   // Đợt 3 W2-A: lòng đường thật (roadNet.surfaceAt, biết khe đường đôi)
import { gateClearanceAt } from './gate_clearance.js'; // HVT1
import { bridgeClearanceAt } from './bridge_clearance.js'; // HVT1
import { clearanceReady } from './clearance.js'; // HVT1: world placement, not standalone tree-kit previews
import * as RBM from './buildings_real.js';   // Đ3-W5-C: RB_PARCELS (tường rào/hàng rào sắt — cây sân vườn); namespace: thiếu export → undefined

// W3-G: + TOPI (cây cảnh CẮT TỈA TRÒN / cây thế trên đảo giao thông — pano_304), ME (me tây/muồng — cây "rain tree" tán dù
// rất rộng, hero pano_001), LOP (cây CẮT TRỤI kiểu "bộ xương": thân cao + cành lớn bị cưa cụt + chồi lưa thưa — dải vườn
// hoa trung tâm sau bão Yagi, pano_001/152/400; khác CATCUT = cắt cụt ngọn, cành cụt ngắn)
// "cây thật" 21/10/2026: + CO (cọ quạt — công viên/khuôn viên/vườn; ảnh 003/014/230)
export const SP = { XACU: 0, BANG: 1, PHUONG: 2, SAU: 3, BANGLANG: 4, CAU: 5, CATCUT: 6, DA: 7, NON: 8, TOPI: 9, ME: 10, LOP: 11, CO: 12 };
const SP_N = 13;
const SP_NAME = ['xacu', 'bang', 'phuong', 'sau', 'banglang', 'cau', 'catcut', 'da', 'non', 'topi', 'me', 'lop', 'co'];
const isPalm = (sp) => sp === SP.CAU || sp === SP.CO;
const KIND_OF = Object.fromEntries(SP_NAME.map((n, i) => [n, i]));

// Tầm LOD theo TIER (KHÔNG theo cảm ứng). Cây hero GLB 85-101k tam giác: chỉ trong HERO_R.
const LOW = TIER <= 1;
const NEAR_R = LOW ? 110 : 180;
// D13 overview: keep distant green masses as the existing six-triangle impostor.
// Near/hero kits retain their old distance budgets.
const FAR_R = new URLSearchParams(globalThis.location?.search || '').get('d13horizon') === '1' ? Infinity : LOW ? 520 : 1000;
const HERO_R = 150;
const CARD_Q = LOW ? 0.61 : 1;          // tỉ lệ số thẻ lá kit gần (LITE: + không cành cấp 3 / ít cạnh ống)
// A9: 24 ô, 8 ô lá kép rộng gấp đôi; không có hàng rỗng. Kích thước POT ở mọi tier.
const ATLAS_S = LOW ? 128 : 256;
// Mật độ giữ cụm và kích thước cụm (không đổi vị trí/loài hay luật J5).
// Sàn ảnh chiếu ngang của cây bóng mát: 70%; đo bằng mask ở 20 m, không coi retention là độ phủ.
const CROWN = [
  [0.96, 1.3], [0.97, 1.4], [0.97, 1.5], [0.97, 1.4], [0.96, 1.4],
  [1, 1], [0.96, 3.0], [0.97, 1.6], [0.96, 1.3], [1, 1.3], [0.97, 1.8], [0.96, 3.2], [1, 1],
];

// ---------- hash / RNG tất định ----------
function rng(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash3(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 0x2545F491);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hxz = (x, z, salt) => hash3(Math.round(x * 8), Math.round(z * 8), salt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

// =====================================================================================================
// 1) ATLAS LÁ THỦ TỤC (canvas 8×4 ô — "cây thật" 21/10/2026). Lưu PREMULTIPLIED (premultiplyAlpha=true, NoColorSpace) rồi
//    shader chia lại alpha và tự giải sRGB → lọc song tuyến + mipmap ĐÚNG ở mép lá (không viền đen như CanvasTexture mặc định).
//    Palette lá theo loài; gradient/tem tạo vân sáng tối tự vẽ. A9F chặn highlight và độ lệch vàng của bàng/phượng
//    sau khi thu atlas T1. Số màu atlas là sRGB, không đồng nhất với màu tán sau chiếu sáng/tone mapping.
// =====================================================================================================
// 2048×1024 (TIER 2–3), 1024×512 (TIER 0–1), RGBA8 + mip. Hai hàng đầu dành
// cho tám ô lá rộng; hai hàng sau cho hoa, chồi, vỏ và cọ. BARK/WASH vẫn liền nhau.
const AT_C = 8, AT_R = 4;
const CELL = { XACU_A: 0, XACU_B: 1, SAU: 2, DA: 3, BANG_A: 4, BANG_B: 5, BL_LEAF: 6, SHOOT: 7, PH_A: 8, PH_B: 9, PH_FLOWER: 10, BL_FLOWER: 11,
  BARK: 12, WASH: 13, PALM: 14, FROND: 15, FAN: 16, TWIG: 17, EDGE: 18, EDGE_PH: 19, EDGE_BANG: 20, GRATE: 21, FAN_TRUNK: 22, HEDGE: 23 };
const CELL_SLOTS = [[0,0,2], [2,0,2], [4,0,2], [6,0,2], [0,1,2], [2,1,2], [0,2,1], [1,2,1],
  [4,1,2], [6,1,2], [2,2,1], [3,2,1], [4,2,1], [5,2,1], [6,2,1], [7,2,1],
  [0,3,1], [1,3,1], [2,3,1], [3,3,1], [4,3,1], [5,3,1], [6,3,1], [7,3,1]];
function cellRect(i, padPx = 0) {
  const [col, row, wide] = CELL_SLOTS[i], pu = padPx / (ATLAS_S * AT_C), pv = padPx / (ATLAS_S * AT_R);
  return { u0: col / AT_C + pu, u1: (col + wide) / AT_C - pu, v0: 1 - (row + 1) / AT_R + pv, v1: 1 - row / AT_R - pv };
}
function subRect(r, fu0, fv0, fu1, fv1) {   // phần con của ô (theo tỉ lệ u, v trong ô)
  return { u0: lerp(r.u0, r.u1, fu0), u1: lerp(r.u0, r.u1, fu1), v0: lerp(r.v0, r.v1, fv0), v1: lerp(r.v0, r.v1, fv1) };
}
// HSV → '#rrggbb'
function hsv(h, s, v) {
  h = (((h % 360) + 360) % 360) / 60; s = clamp(s, 0, 1); v = clamp(v, 0, 1);
  const c = v * s, x = c * (1 - Math.abs((h % 2) - 1)), m = v - c;
  const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  const t = (q) => Math.round(clamp(q + m, 0, 1) * 255).toString(16).padStart(2, '0');
  return '#' + t(r) + t(g) + t(b);
}
// Bảng màu tem lá: hue ±5°, V ±12%; giữ vân lá nhưng tránh highlight xanh chanh khi thu atlas T1.
const leafPal = (r, n, h, s, vL, vD) => Array.from({ length: n }, () => {
  const dh = (r() - 0.5) * 10, dv = 1 + (r() - 0.5) * 0.24, ds = 0.9 + r() * 0.2;
  return [hsv(h + dh, s * ds, vL * dv * 1.03), hsv(h + dh + 5, s * ds * 1.06, vD * dv * 0.96)];
});
// MÀU NỀN LÁ theo loài (h, S, V sáng, V tối) — hiệu chỉnh A/B bằng colour.py (xem KNOWLEDGE §10 "cây thật")
// vòng 2 (phản biện "thẻ vuông xanh chanh" — probe pick: đúng ô CHỒI NON, kit cắt cụt 19 sát camera): shoot 84°/S 0,36/V 0,58 →
// 89°/0,28/0,50 (vẫn non hơn xà cừ: S cao hơn, hue vàng hơn 4°, nhưng không còn chanh)
const LEAF_HSV = {
  xacu: [93, 0.27, 0.57, 0.31], sau: [89, 0.27, 0.61, 0.35], da: [96, 0.29, 0.51, 0.28], bang: [95, 0.28, 0.55, 0.34],
  bl: [94, 0.25, 0.57, 0.32], shoot: [89, 0.28, 0.5, 0.33], ph: [94, 0.27, 0.56, 0.36], palm: [92, 0.27, 0.55, 0.33], hedge: [98, 0.29, 0.5, 0.27],
};

function buildAtlasCanvas() {
  // Vẽ từng ô ở 512² rồi thu vào ô atlas: lá chét dưới một pixel vẫn góp alpha, không biến mất.
  const S = 512, k = 1, stampsCPU = [];
  const cv = document.createElement('canvas'); cv.width = ATLAS_S * AT_C; cv.height = ATLAS_S * AT_R;
  const out = cv.getContext('2d'); let g = out, tile = null, cell = 0;
  const begin = (i, pad) => {
    cell = i; tile = document.createElement('canvas'); tile.width = tile.height = S;
    g = tile.getContext('2d'); g.save(); g.beginPath(); g.rect(pad, pad, S - 2 * pad, S - 2 * pad); g.clip(); return [0, 0];
  };
  const end = () => {
    const key = {0:'xacu',1:'xacu',2:'sau',3:'da',4:'bang',5:'bang',6:'bl',7:'shoot',8:'ph',9:'ph',23:'hedge'}[cell];
    if (key) clusterUnderpaint(key, cell);
    keep = null;
    g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
    const [x, y, wide] = CELL_SLOTS[cell]; out.drawImage(tile, x * ATLAS_S, y * ATLAS_S, wide * ATLAS_S, ATLAS_S);
    tile.width = tile.height = 1; tile = null; g = out;
  };
  // keep(x, y): lá (đo tại 0,6 chiều dài tem) ngoài ĐƯỜNG BAO THÙY của ô thì bỏ — ô lá dày (xà cừ/sấu/đa) trước phủ tới khung cắt
  // ô ⇒ mép thẻ thẳng = "thẻ vuông" (rõ khi mip + bù phủ alpha làm khối lá đặc lại ở xa) — vòng 2
  let keep = null;
  const stampAt = (st, x, y, ang, sc) => { const c = Math.cos(ang) * sc, s = Math.sin(ang) * sc; if (keep && !keep(x + c * st.width * 0.6, y + s * st.width * 0.6)) return; g.setTransform(c, s, -s, c, x, y); g.drawImage(st, 0, -st.height / 2); };
  // đường bao thùy ngẫu nhiên quanh tâm ô: bán kính 0,30-0,54 S (2 + 3 + 5 + 8 sóng — lệch/thuôn, không thành "đĩa tròn";
  // khung cắt ô 0,49 S)
  const lobedKeep = (r, cx, cy) => { const p0 = r() * 6.28, p1 = r() * 6.28, p2 = r() * 6.28, p3 = r() * 6.28; return (x, y) => { const a = Math.atan2(y - cy, x - cx); return Math.hypot(x - cx, y - cy) < S * (0.425 + 0.05 * Math.sin(2 * a + p0) + 0.035 * Math.sin(3 * a + p1) + 0.022 * Math.sin(5 * a + p2) + 0.012 * Math.sin(8 * a + p3)); }; };
  const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h)); draw(c.getContext('2d'), c.width, c.height); stampsCPU.push(c); return c; };
  // phiến lá (gốc ở trái-giữa, mũi ở phải)
  const leafPath = (c, L, Wd, shape) => {
    c.beginPath(); c.moveTo(0, 0);
    if (shape === 'obo') { c.bezierCurveTo(L * 0.28, -Wd * 0.32, L * 0.82, -Wd * 0.78, L, -Wd * 0.05); c.bezierCurveTo(L * 0.86, Wd * 0.7, L * 0.28, Wd * 0.34, 0, 0); }
    else if (shape === 'narrow') { c.bezierCurveTo(L * 0.3, -Wd * 0.55, L * 0.75, -Wd * 0.35, L, 0); c.bezierCurveTo(L * 0.75, Wd * 0.35, L * 0.3, Wd * 0.55, 0, 0); }
    else { c.bezierCurveTo(L * 0.22, -Wd * 0.64, L * 0.72, -Wd * 0.56, L, 0); c.bezierCurveTo(L * 0.72, Wd * 0.56, L * 0.22, Wd * 0.64, 0, 0); }
    c.closePath();
  };
  // tem lá: gradient 2 màu NGANG phiến (nửa sáng / nửa tối = lá hơi gập theo gân — pháp tuyến giả) + gân
  const leafStamp = (L, Wd, shape, c1, c2, vein) => mk(L + 2, Wd + 2, (c, w, h) => {
    c.translate(1, h / 2);
    const gr = c.createLinearGradient(0, -Wd / 2, 0, Wd / 2); gr.addColorStop(0, c1); gr.addColorStop(0.55, c1); gr.addColorStop(1, c2);
    leafPath(c, L, Wd, shape); c.fillStyle = gr; c.fill();
    if (vein) { c.strokeStyle = vein; c.globalAlpha = 0.55; c.lineWidth = Math.max(0.6, Wd * 0.06); c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.9, 0); c.stroke(); c.globalAlpha = 1; }
  });
  const stamps = (seed, n, key, L, Wd, shape, vein) => { const [h, s, vL, vD] = LEAF_HSV[key]; return leafPal(rng(seed), n, h, s, vL, vD).map(([a, b]) => leafStamp(L, Wd, shape, a, b, vein)); };
  const twig = (x, y, ang, len, w, col, bend = 0.2) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
    const mx = x + Math.cos(ang + bend) * len * 0.5, my = y + Math.sin(ang + bend) * len * 0.5;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
  };
  // lá kép lông chim 1 lần (xà cừ, sấu): cuống chính + n cặp lá chét
  const compound = (r, x, y, ang, L, pairs, sts, rach) => {
    if (keep && !keep(x, y)) return;   // gốc lá kép ngoài đường bao thùy → bỏ cả lá (không để cuống trơ chĩa ra mép ô)
    twig(x, y, ang, L, 1.3 * k, rach, (r() - 0.5) * 0.3);
    for (let p = 0; p < pairs; p++) {
      const t = 0.28 + 0.72 * (p + 0.5) / pairs, px = x + Math.cos(ang) * L * t, py = y + Math.sin(ang) * L * t;
      for (const s of [-1, 1]) stampAt(sts[(r() * sts.length) | 0], px, py, ang + s * (0.95 + r() * 0.35), 0.8 + r() * 0.4);
    }
  };
  const scatterPts = (r, cx, cy, R, n, fn) => { for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * R; fn(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, a, rr / R); } };
  // chùm lá THÙY (4-6 cụm con lệch tâm) → mép thẻ lởm chởm, lỗ trời NHỎ bên trong (ảnh thật: lỗ li ti khắp tán)
  const lobedPts = (r, cx, cy, R, n, fn, nl = 5) => {
    const L = []; for (let q = 0; q < nl; q++) { const a = q / nl * 6.283 + r() * 0.9, d = R * (0.3 + 0.32 * r()); L.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (0.36 + 0.2 * r())]); }
    L.push([cx, cy, R * 0.38]);
    for (let i = 0; i < n; i++) { const [lx, ly, lr] = L[(r() * L.length) | 0], a = r() * Math.PI * 2, rr = Math.sqrt(r()) * lr, x = lx + Math.cos(a) * rr, y = ly + Math.sin(a) * rr; fn(x, y, Math.atan2(y - cy, x - cx), Math.hypot(x - cx, y - cy) / R); }
    // lá LẺ ngoài thùy (mép chùm tơi, không còn đường viền "cắt giấy")
    for (let i = 0; i < n * 0.18; i++) { const a = r() * Math.PI * 2, rr = (0.55 + 0.5 * r()) * R, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; fn(x, y, a, rr / R); }
  };
  // khoét lỗ trời nhỏ (destination-out) — 8-20 lỗ Ø 6-18 px trong chùm
  const holes = (r, x0, y0, n) => {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < n; i++) { const a = r() * 6.283, rr = Math.sqrt(r()) * S * 0.36; g.beginPath(); g.ellipse(x0 + S / 2 + Math.cos(a) * rr, y0 + S / 2 + Math.sin(a) * rr, (3 + r() * 7) * k, (2 + r() * 5) * k, r() * 3, 0, 6.283); g.fill(); }
    g.restore();
  };

  // Nền cụm lá tự vẽ: nhiều phiến chồng trong đường bao thùy, màu sáng/tối theo cụm.
  // Vẽ sau bằng destination-over nên gân và lá kép ở mặt trên vẫn đọc được khi tới gần.
  const underStamps = {};
  const clusterUnderpaint = (key, id) => {
    const r = rng(6301 + id * 73), oldKeep = keep;
    keep = lobedKeep(r, S / 2, S / 2);
    const sts = key === 'ph' ? phPin : (underStamps[key] ||= stamps(800 + id, 10, key,
      key === 'bang' ? 48 : 34, key === 'bang' ? 25 : 14,
      key === 'bang' ? 'obo' : key === 'sau' ? 'narrow' : 'ell', null));
    g.save(); g.globalCompositeOperation = 'destination-over';
    lobedPts(r, S / 2, S / 2, S * 0.46, key === 'ph' ? 2800 : 1900, (x, y, a) => {
      stampAt(sts[(r() * sts.length) | 0], x, y, a + r() * 2, 0.8 + r() * 0.45);
    }, 7);
    g.restore(); keep = oldKeep;
  };

  // ---- xà cừ (lá chét nhỏ bầu dục, xanh ô-liu sẫm bóng) ----
  const xcSt = stamps(901, 8, 'xacu', 25 * k, 10 * k, 'ell', null);
  for (const [ci, seed] of [[CELL.XACU_A, 11], [CELL.XACU_B, 12]]) {
    const r = rng(seed), [x0, y0] = begin(ci, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    for (let t = 0; t < 9; t++) twig(cx + (r() - 0.5) * S * 0.2, cy + (r() - 0.5) * S * 0.2, r() * 6.28, S * (0.22 + r() * 0.18), 2.2 * k, '#3f362c');
    keep = lobedKeep(r, cx, cy);
    lobedPts(r, cx, cy, S * 0.46, 150, (x, y, a) => compound(r, x, y, a + (r() - 0.5) * 1.5, (46 + r() * 40) * k, 4, xcSt, '#4c5b2e'));
    keep = null;
    holes(r, x0, y0, 16);
    end();
  }
  // ---- sấu (lá chét thuôn dài hơn, xanh vừa) ----
  const sauSt = stamps(902, 7, 'sau', 34 * k, 11 * k, 'narrow', null);
  { const r = rng(21), [x0, y0] = begin(CELL.SAU, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    for (let t = 0; t < 8; t++) twig(cx + (r() - 0.5) * S * 0.2, cy + (r() - 0.5) * S * 0.2, r() * 6.28, S * (0.2 + r() * 0.2), 2 * k, '#43392d');
    keep = lobedKeep(r, cx, cy);
    lobedPts(r, cx, cy, S * 0.46, 125, (x, y, a) => compound(r, x, y, a + (r() - 0.5) * 1.4, (60 + r() * 36) * k, 5, sauSt, '#5a6634'));
    keep = null;
    holes(r, x0, y0, 12);
    end(); }
  // ---- đa/si (lá đơn bầu dục dày, xanh thẫm) ----
  const daSt = stamps(903, 7, 'da', 30 * k, 15 * k, 'ell', '#7f9a5c');
  { const r = rng(31), [x0, y0] = begin(CELL.DA, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    for (let t = 0; t < 10; t++) twig(cx, cy, r() * 6.28, S * (0.25 + r() * 0.15), 2.4 * k, '#43392e');
    keep = lobedKeep(r, cx, cy);
    lobedPts(r, cx, cy, S * 0.44, 460, (x, y, a) => stampAt(daSt[(r() * daSt.length) | 0], x, y, a + (r() - 0.5) * 2.2, 0.75 + r() * 0.45), 6);
    keep = null;
    holes(r, x0, y0, 10);
    end(); }
  // ---- bàng (lá to hình trứng ngược, CHÙM HOA THỊ đầu cành; ít lá vàng/đỏ) ----
  const bangSt = stamps(904, 6, 'bang', 62 * k, 32 * k, 'obo', '#b4c886');
  bangSt.push(leafStamp(62 * k, 32 * k, 'obo', hsv(52, 0.55, 0.78), hsv(48, 0.6, 0.5), '#d0c890'), leafStamp(62 * k, 32 * k, 'obo', hsv(18, 0.6, 0.72), hsv(14, 0.62, 0.45), '#c09070'));
  for (const [ci, seed] of [[CELL.BANG_A, 41], [CELL.BANG_B, 42]]) {
    const r = rng(seed), [x0, y0] = begin(ci, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    keep = lobedKeep(r, cx, cy);
    const ros = [];
    scatterPts(r, cx, cy, S * 0.4, 32, (x, y) => ros.push([x, y]));
    for (const [rx, ry] of ros) twig(cx, cy, Math.atan2(ry - cy, rx - cx), Math.hypot(rx - cx, ry - cy), 2.6 * k, '#4c4034', 0.1);
    for (const [rx, ry] of ros) {
      const n = 7 + ((r() * 3) | 0), a0 = r() * 6.28;
      for (let j = 0; j < n; j++) {
        // lá ĐỎ/cam 0,6 % + vàng 2,4 % (trước 2,5 % + 4,5 % — phản biện vòng 1 "chấm cam khắp tán": bàng HP tháng 10 còn xanh,
        // đỏ lá vào đông)
        const q = r(), st = bangSt[q < 0.006 ? 7 : q < 0.03 ? 6 : (r() * 6) | 0];
        stampAt(st, rx, ry, a0 + (j / n) * 6.28 + (r() - 0.5) * 0.4, 0.75 + r() * 0.35);
      }
    }
    end();
  }
  // ---- bằng lăng: lá ----
  const blSt = stamps(905, 6, 'bl', 60 * k, 25 * k, 'ell', '#a8c084');
  { const r = rng(51), [x0, y0] = begin(CELL.BL_LEAF, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    for (let t = 0; t < 8; t++) twig(cx, cy, r() * 6.28, S * (0.22 + r() * 0.15), 2.2 * k, '#4f4234');
    lobedPts(r, cx, cy, S * 0.46, 230, (x, y, a) => stampAt(blSt[(r() * blSt.length) | 0], x, y, a + (r() - 0.5) * 1.8, 0.75 + r() * 0.4));
    holes(r, x0, y0, 10);
    end(); }
  // ---- chồi non (cây cắt cụt đâm chồi / cây non): cành mảnh + lá non xanh nõn, thưa ----
  const shSt = stamps(906, 6, 'shoot', 26 * k, 13 * k, 'ell', null);
  { const r = rng(61), [x0, y0] = begin(CELL.SHOOT, 5 * k);
    for (let t = 0; t < 9; t++) {
      const bx = x0 + S * (0.25 + r() * 0.5), by = y0 + S * (0.62 + r() * 0.22);
      for (let s = 0; s < 4 + ((r() * 2) | 0); s++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 1.5, L = (60 + r() * 80) * k;
        twig(bx, by, a, L, 1.5 * k, '#6c7b3c', (r() - 0.5) * 0.4);
        for (let q = 0.2; q < 1; q += 0.13) stampAt(shSt[(r() * shSt.length) | 0], bx + Math.cos(a) * L * q, by + Math.sin(a) * L * q, a + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.5), 0.7 + r() * 0.5);
      }
    }
    end(); }
  // ---- phượng: lá kép LÔNG CHIM 2 LẦN (lá chét 5-8 mm — đọc như SƯƠNG mịn, nhiều lỗ trời) ----
  const phHSV = LEAF_HSV.ph;
  const pinna = (c1, c2) => mk(44 * k, 11 * k, (c, w, h) => {
    c.translate(0, h / 2); c.strokeStyle = c2; c.lineWidth = Math.max(0.5, 0.7 * k); c.beginPath(); c.moveTo(0, 0); c.lineTo(w - 1, 0); c.stroke();
    for (let i = 1; i < 15; i++) { const x = i * (w - 2) / 15; for (const s of [-1, 1]) { c.fillStyle = (i + (s > 0 ? 1 : 0)) % 3 ? c1 : c2; c.beginPath(); c.ellipse(x, s * 2.3 * k, 2.2 * k, 1.0 * k, s * 1.15, 0, Math.PI * 2); c.fill(); } }
  });
  const phPin = leafPal(rng(907), 6, phHSV[0], phHSV[1], phHSV[2], phHSV[3]).map(([a, b]) => pinna(a, b));
  const frondPh = (r, x, y, ang, L, droop = 0) => {
    twig(x, y, ang, L, 1.1 * k, '#5f7436', (r() - 0.5) * 0.25 + droop);
    const np = 11 + ((r() * 3) | 0);
    for (let p = 0; p < np; p++) {
      const t = 0.12 + 0.88 * p / np, aa = ang + droop * t, px = x + Math.cos(ang) * L * t, py = y + Math.sin(ang) * L * t + droop * L * t * t * 0.4, sc = 0.95 - 0.35 * t;
      for (const s of [-1, 1]) stampAt(phPin[(r() * phPin.length) | 0], px, py, aa + s * (1.15 + (r() - 0.5) * 0.3), sc * (0.85 + r() * 0.3));
    }
  };
  for (const [ci, seed, n] of [[CELL.PH_A, 71, 40], [CELL.PH_B, 72, 36]]) {
    const r = rng(seed), [x0, y0] = begin(ci, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    const hubs = []; scatterPts(r, cx, cy, S * 0.15, 5, (x, y) => hubs.push([x, y]));
    for (const [hx, hy] of hubs) twig(cx, cy, Math.atan2(hy - cy, hx - cx), Math.hypot(hx - cx, hy - cy) + 1, 2.2 * k, '#463c30');
    for (let f = 0; f < n; f++) { const [hx, hy] = hubs[f % hubs.length]; const a = r() * 6.28; frondPh(r, hx, hy, a, (125 + r() * 80) * k); }
    end();
  }
  // ---- hoa phượng: chùm hoa đỏ cam (5 cánh, 1 cánh cờ vàng kem) trên nền lá ----
  const flower = (c1, c2) => mk(24 * k, 24 * k, (c, w, h) => {
    c.translate(w / 2, h / 2);
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * Math.PI * 2;
      c.fillStyle = p === 0 ? '#f6dc8e' : (p % 2 ? c1 : c2);
      c.beginPath(); c.ellipse(Math.cos(a) * 5.2 * k, Math.sin(a) * 5.2 * k, 5.2 * k, 3.6 * k, a, 0, Math.PI * 2); c.fill();
      if (p === 0) { c.fillStyle = '#c8321a'; c.beginPath(); c.ellipse(Math.cos(a) * 5 * k, Math.sin(a) * 5 * k, 1.5 * k, 1 * k, a, 0, Math.PI * 2); c.fill(); }
    }
    c.fillStyle = '#7a1a0c'; c.beginPath(); c.arc(0, 0, 1.6 * k, 0, Math.PI * 2); c.fill();
  });
  const fls = [['#ff5a1f', '#f03c16'], ['#ee3d17', '#d82a12'], ['#ff7426', '#f04c1a'], ['#e52f15', '#ff5a22']].map(([a, b]) => flower(a, b));
  { const r = rng(81), [x0, y0] = begin(CELL.PH_FLOWER, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    for (let f = 0; f < 12; f++) frondPh(r, cx + (r() - 0.5) * S * 0.2, cy + (r() - 0.5) * S * 0.2, r() * 6.28, (120 + r() * 70) * k);
    scatterPts(r, cx, cy, S * 0.36, 20, (x, y) => { for (let q = 0; q < 14; q++) { const a = r() * 6.28, rr = r() * 30 * k; stampAt(fls[(r() * 4) | 0], x + Math.cos(a) * rr, y + Math.sin(a) * rr, r() * 6.28, 0.8 + r() * 0.4); } });
    end(); }
  // ---- hoa bằng lăng: chuỳ hoa tím dựng đứng ----
  const blF = ['#a173d8', '#8b5cc6', '#b58be3', '#7d4fb8'].map((c1) => mk(12 * k, 12 * k, (c, w, h) => {
    c.translate(w / 2, h / 2); c.fillStyle = c1;
    for (let p = 0; p < 4; p++) { const a = p / 4 * Math.PI * 2 + 0.4; c.beginPath(); c.ellipse(Math.cos(a) * 2.6 * k, Math.sin(a) * 2.6 * k, 2.8 * k, 2.2 * k, a, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#f2e27a'; c.beginPath(); c.arc(0, 0, 1 * k, 0, Math.PI * 2); c.fill();
  }));
  { const r = rng(91), [x0, y0] = begin(CELL.BL_FLOWER, 5 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    scatterPts(r, cx, cy, S * 0.4, 40, (x, y, a) => stampAt(blSt[(r() * blSt.length) | 0], x, y, a + (r() - 0.5) * 1.8, 0.7 + r() * 0.4));
    for (let p = 0; p < 9; p++) {
      const bx = cx + (r() - 0.5) * S * 0.6, by = cy + (r() - 0.2) * S * 0.45, ph = (90 + r() * 50) * k, pw = (40 + r() * 16) * k;
      for (let q = 0; q < 46; q++) { const t = r(), wv = (1 - t) * pw * (r() - 0.5); stampAt(blF[(r() * 4) | 0], bx + wv, by - t * ph, r() * 6.28, 0.8 + r() * 0.4); }
    }
    end(); }
  // ---- vỏ cây: nền XÁM-NÂU SẪM (#6e6256 — thật: thân nắng ~#82705c, bóng ~#4f4237; bản cũ #8f7f6a lên game thành "be
  //      sáng"), rãnh dọc sâu, mảng bong sáng, địa y xám-xanh — ô ĐỤC ----
  const bark = (x0, y0, r, base) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = base; g.fillRect(x0, y0, S, S);
    for (let i = 0; i < 70; i++) { g.globalAlpha = 0.1 + r() * 0.16; g.fillStyle = r() < 0.5 ? '#8a7d6c' : '#5a4f44'; g.beginPath(); g.ellipse(x0 + r() * S, y0 + r() * S, (8 + r() * 22) * k, (12 + r() * 40) * k, (r() - 0.5) * 0.4, 0, 6.283); g.fill(); }
    for (let i = 0; i < 620; i++) {
      const dark = r() < 0.66; g.globalAlpha = 0.14 + r() * 0.3; g.fillStyle = dark ? '#3a322a' : '#a39886';
      g.fillRect(x0 + r() * S, y0 + r() * S, (1 + r() * (dark ? 4 : 2.5)) * k, (16 + r() * 110) * k);
    }
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.16 + r() * 0.3; g.fillStyle = r() < 0.5 ? '#9da38a' : '#7b866a'; g.beginPath(); g.ellipse(x0 + r() * S, y0 + r() * S, (3 + r() * 10) * k, (2 + r() * 7) * k, r() * 3, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  };
  { const [x0, y0] = begin(CELL.BARK, 0); bark(x0, y0, rng(101), '#787064'); end(); }
  // ---- gốc QUÉT VÔI: nửa TRÊN ô = vỏ, nửa DƯỚI = vôi trắng ngà ố bẩn, mép nham nhở ở GIỮA ô. Đoạn gốc của thân lấy uv dải
  //      giữa ô (0,25..0,75) — shader dời v theo từng cây (aInst.y phần lẻ) ⇒ vôi cao 0,8–1,5 m khác nhau mỗi cây ----
  { const [x0, y0] = begin(CELL.WASH, 0), r = rng(102); bark(x0, y0, r, '#787064');
    g.fillStyle = '#d3cdbf'; g.beginPath(); g.moveTo(x0, y0 + S);
    for (let x = 0; x <= S; x += 4 * k) g.lineTo(x0 + x, y0 + S * (0.5 + 0.022 * Math.sin(x * 0.05 / k) + 0.045 * (r() - 0.5) * (r() < 0.25 ? 2.2 : 1)));
    g.lineTo(x0 + S, y0 + S); g.closePath(); g.fill();
    for (let i = 0; i < 320; i++) { g.globalAlpha = 0.08 + r() * 0.16; g.fillStyle = r() < 0.75 ? '#8d887c' : '#f2f0e8'; g.fillRect(x0 + r() * S, y0 + S * (0.52 + r() * 0.48), (1 + r() * 3) * k, (4 + r() * 30) * k); }
    // ố bẩn (đất bắn, rêu) ở chân
    const gr = g.createLinearGradient(0, y0 + S * 0.8, 0, y0 + S); gr.addColorStop(0, 'rgba(110,98,80,0)'); gr.addColorStop(1, 'rgba(110,98,80,0.45)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x0, y0 + S * 0.8, S, S * 0.2);
    g.globalAlpha = 1; end(); }
  // ---- thân cau vua (xám trắng, vòng đốt) + phần trên = bẹ xanh (crownshaft) ----
  { const [x0, y0] = begin(CELL.PALM, 0), r = rng(111);
    g.fillStyle = '#b3aea2'; g.fillRect(x0, y0 + S * 0.22, S, S * 0.78);
    for (let y = S * 0.22; y < S; y += S / 26) { g.globalAlpha = 0.55; g.fillStyle = '#8c877c'; g.fillRect(x0, y0 + y + (r() - 0.5) * 3 * k, S, 2.2 * k); }
    for (let i = 0; i < 160; i++) { g.globalAlpha = 0.1 + r() * 0.16; g.fillStyle = r() < 0.5 ? '#7d786e' : '#e1ddd2'; g.fillRect(x0 + r() * S, y0 + S * 0.22 + r() * S * 0.78, (1 + r() * 2) * k, (8 + r() * 40) * k); }
    g.globalAlpha = 1;
    const gr = g.createLinearGradient(x0, 0, x0 + S, 0); gr.addColorStop(0, '#5a7d3c'); gr.addColorStop(0.5, '#7c9c50'); gr.addColorStop(1, '#5a7d3c');
    g.fillStyle = gr; g.fillRect(x0, y0, S, S * 0.2);
    for (let i = 0; i < 60; i++) { g.globalAlpha = 0.15; g.fillStyle = '#a6c07a'; g.fillRect(x0 + r() * S, y0 + r() * S * 0.2, 2 * k, (6 + r() * 30) * k); }
    g.globalAlpha = 1; end(); }
  // ---- tàu lá cau (2 tàu / ô, mỗi tàu nằm ngang trong 1 dải nửa ô) ----
  { const [x0, y0] = begin(CELL.FROND, 3 * k), r = rng(121);
    const [h, s, vL, vD] = LEAF_HSV.palm;
    const pin = leafPal(rng(908), 4, h, s, vL, vD).map(([a, b]) => leafStamp(128 * k, 18 * k, 'narrow', a, b, null));
    for (const band of [0, 1]) {
      const yc = y0 + S * (band ? 0.75 : 0.25);
      twig(x0 + S * 0.02, yc, 0, S * 0.96, 3 * k, '#a3a16a', 0.02);
      for (let i = 0; i < 76; i++) {
        const t = 0.04 + 0.94 * i / 76, px = x0 + S * (0.02 + 0.96 * t);
        // Phiến phủ gần hết nửa ô; hình học đã thuôn đầu tàu, không thuôn lần hai trong UV.
        const len = (0.88 + 0.12 * Math.sin(t * Math.PI)) * (0.95 + r() * 0.1);
        for (const sd of [-1, 1]) stampAt(pin[(r() * pin.length) | 0], px, yc, sd * (1.17 + r() * 0.23) - 0.05, len);
      }
    }
    end(); }
  // ---- MỚI: lá CỌ QUẠT (Livistona — công viên/khuôn viên, ảnh 003/014/230): quạt 270° gồm 46 thuỳ hẹp toả từ cuống ở
  //      đáy ô, gấp nếp sáng/tối xen kẽ, đầu thuỳ chẻ đôi rủ ----
  { const [x0, y0] = begin(CELL.FAN, 3 * k), r = rng(131);
    const [h, s, vL, vD] = LEAF_HSV.palm, cx = x0 + S / 2, cy = y0 + S * 0.52, R = S * 0.44;
    const nSeg = 46;
    for (let i = 0; i < nSeg; i++) {
      const a = Math.PI * (0.75 + 1.5 * i / (nSeg - 1)) + (r() - 0.5) * 0.03, L = R * (0.82 + r() * 0.2), dark = i % 2;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = hsv(h + (r() - 0.5) * 8, s * (0.9 + r() * 0.2), (dark ? vD * 1.1 : vL) * (0.92 + r() * 0.16));
      const w = 0.075, ex = cx + Math.cos(a) * L, ey = cy + Math.sin(a) * L;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.08, cy + Math.sin(a) * R * 0.08);
      g.lineTo(cx + Math.cos(a - w) * L * 0.7, cy + Math.sin(a - w) * L * 0.7); g.lineTo(ex + Math.cos(a - 0.5) * 6 * k, ey + Math.sin(a - 0.5) * 6 * k);
      g.lineTo(ex, ey + 14 * k * (0.5 + r()));   // đầu thuỳ chẻ/rủ
      g.lineTo(cx + Math.cos(a + w) * L * 0.7, cy + Math.sin(a + w) * L * 0.7); g.closePath(); g.fill();
    }
    g.fillStyle = '#7d7a4e'; g.beginPath(); g.ellipse(cx, cy, 10 * k, 7 * k, 0, 0, 6.283); g.fill();
    twig(cx, cy, Math.PI / 2, S * 0.36, 5 * k, '#7d7a4e', 0);   // cuống
    end(); }
  // ---- MỚI: CHÙM CÀNH TRƠ (cành cấp 3 lộ trong lòng tán dưới — ảnh thật thấy cành nhỏ đan nhau dưới tán) ----
  { const [x0, y0] = begin(CELL.TWIG, 3 * k), r = rng(141);
    const br = (x, y, a, L, w, d) => {
      if (d > 4 || L < 8 * k) return;
      const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
      twig(x, y, a, L, w * 0.8, d < 2 ? '#5c5045' : '#6a5e50', (r() - 0.5) * 0.3);
      const nb = 2 + (r() < 0.4 ? 1 : 0);
      for (let b = 0; b < nb; b++) br(x + (ex - x) * (0.45 + r() * 0.55), y + (ey - y) * (0.45 + r() * 0.55), a + (r() - 0.5) * 1.5, L * (0.5 + r() * 0.25), Math.max(0.8 * k, w * 0.62), d + 1);
    };
    for (let t = 0; t < 3; t++) br(x0 + S * (0.3 + t * 0.2), y0 + S * 0.97, -Math.PI / 2 + (r() - 0.5) * 0.7, S * 0.4, 6 * k, 0);
    end(); }
  // ---- MỚI: MÉP TÁN / TUA LÁ RỦ (thẻ lá lẻ ở mép ngoài + dưới tán — ảnh thật mép tán lởm chởm, đầu cành rủ) ----
  { const [x0, y0] = begin(CELL.EDGE, 3 * k), r = rng(151);
    for (let t = 0; t < 7; t++) {
      const bx = x0 + S * (0.12 + r() * 0.76), by = y0 + S * (0.06 + r() * 0.12), a = Math.PI / 2 + (r() - 0.5) * 0.9, L = S * (0.3 + r() * 0.35);
      twig(bx, by, a, L, 1.8 * k, '#463c30', (r() - 0.5) * 0.4);
      for (let q = 0.15; q < 1; q += 0.12) { const px = bx + Math.cos(a) * L * q, py = by + Math.sin(a) * L * q; compound(r, px, py, a + (r() - 0.5) * 2.2, (40 + r() * 30) * k, 3, r() < 0.5 ? xcSt : sauSt, '#4c5b2e'); }
    }
    end(); }
  { const [x0, y0] = begin(CELL.EDGE_PH, 3 * k), r = rng(161);
    for (let t = 0; t < 10; t++) { const lft = r() < 0.5; frondPh(r, x0 + S * (lft ? 0.08 + r() * 0.3 : 0.62 + r() * 0.3), y0 + S * (0.1 + r() * 0.5), lft ? 0.35 + r() * 0.6 : Math.PI - 0.35 - r() * 0.6, (140 + r() * 110) * k, (lft ? 1 : -1) * (0.2 + r() * 0.3)); }
    end(); }
  { const [x0, y0] = begin(CELL.EDGE_BANG, 3 * k), r = rng(171);
    for (let t = 0; t < 4; t++) {
      const rx = x0 + S * (0.2 + r() * 0.6), ry = y0 + S * (0.25 + r() * 0.5), n = 7 + ((r() * 3) | 0), a0 = r() * 6.28;
      twig(rx - 60 * k, ry + 40 * k, -0.6, 70 * k, 2.4 * k, '#4c4034', 0.1);
      for (let j = 0; j < n; j++) stampAt(bangSt[(r() * 6) | 0], rx, ry, a0 + (j / n) * 6.28 + (r() - 0.5) * 0.4, 0.7 + r() * 0.35);
    }
    end(); }
  // ---- MỚI: NẮP HỐ CÂY GANG (ảnh 006/028/033/004: nắp gang tròn nan toả trong khung vuông) — ô ĐỤC ----
  { const [x0, y0] = begin(CELL.GRATE, 0), r = rng(181), cx = x0 + S / 2, cy = y0 + S / 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#3b3530'; g.fillRect(x0, y0, S, S);           // đất/lá mục dưới nan
    for (let i = 0; i < 300; i++) { g.globalAlpha = 0.25; g.fillStyle = r() < 0.5 ? '#5a4c3c' : '#2a2520'; g.fillRect(x0 + r() * S, y0 + r() * S, 3 * k, 3 * k); }
    g.globalAlpha = 1; g.strokeStyle = '#4b4a48'; g.lineCap = 'butt';
    g.lineWidth = S * 0.06; g.strokeRect(x0 + S * 0.03, y0 + S * 0.03, S * 0.94, S * 0.94);         // khung
    for (const rr of [0.16, 0.27, 0.38]) { g.lineWidth = S * 0.025; g.beginPath(); g.arc(cx, cy, S * rr, 0, 6.283); g.stroke(); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.lineWidth = S * 0.02; g.beginPath(); g.moveTo(cx + Math.cos(a) * S * 0.11, cy + Math.sin(a) * S * 0.11); g.lineTo(cx + Math.cos(a) * S * 0.47, cy + Math.sin(a) * S * 0.47); g.stroke(); }
    g.fillStyle = '#2b2622'; g.beginPath(); g.arc(cx, cy, S * 0.1, 0, 6.283); g.fill();            // lỗ gốc
    for (let i = 0; i < 160; i++) { g.globalAlpha = 0.12; g.fillStyle = r() < 0.5 ? '#7a5a40' : '#6a6862'; g.fillRect(x0 + r() * S, y0 + r() * S, (2 + r() * 6) * k, (2 + r() * 6) * k); }   // gỉ, bụi
    g.globalAlpha = 1; end(); }
  // ---- MỚI: thân CỌ QUẠT (nâu xám, phần trên còn bẹ lá cũ đan chéo, dưới trơn có vòng) ----
  { const [x0, y0] = begin(CELL.FAN_TRUNK, 0), r = rng(191);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7a7064'; g.fillRect(x0, y0, S, S);
    for (let y = 0; y < S; y += S / 30) { g.globalAlpha = 0.4; g.fillStyle = '#5b5248'; g.fillRect(x0, y0 + y, S, 2.5 * k); }
    for (let i = 0; i < 140; i++) {   // bẹ cũ (nửa trên ô)
      const x = x0 + r() * S, y = y0 + r() * S * 0.45; g.globalAlpha = 0.55; g.strokeStyle = r() < 0.5 ? '#5e4a36' : '#8a7860'; g.lineWidth = 5 * k;
      g.beginPath(); g.moveTo(x - 12 * k, y + 14 * k); g.lineTo(x, y); g.lineTo(x + 12 * k, y + 14 * k); g.stroke();
    }
    g.globalAlpha = 1; end(); }
  // ---- MỚI: lá BỤI / hàng rào cắt tỉa (lá nhỏ dày bóng) — cây cảnh cắt tỉa, bụi ----
  const hdSt = stamps(909, 7, 'hedge', 18 * k, 9 * k, 'ell', null);
  { const r = rng(201), [x0, y0] = begin(CELL.HEDGE, 3 * k), cx = x0 + S / 2, cy = y0 + S / 2;
    lobedPts(r, cx, cy, S * 0.47, 1100, (x, y, a) => stampAt(hdSt[(r() * hdSt.length) | 0], x, y, r() * 6.28, 0.8 + r() * 0.5), 7);
    holes(r, x0, y0, 6);
    end(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const c of stampsCPU) c.width = c.height = 1;
  return cv;
}

// =====================================================================================================
// 2) KIT HÌNH HỌC (thân/cành ống côn + thẻ lá). Thuộc tính: position, normal (vòm tán cho lá), uv (atlas),
//    color (AO × màu vỏ), aKind (0 gỗ, 1 gỗ-gốc-vôi, 2 lá, 3 hoa), aSway (độ lắc theo gió).
// =====================================================================================================
class Geo {
  // crown: đỉnh đang thêm thuộc TÁN (cành + lá + hoa + rễ phụ) hay THÂN — shader W2-B co tán theo chiều ngang chỉ với
  // đỉnh tán (aHt + 2), thân giữ nguyên bề dày
  // pv: TÂM THẺ − đỉnh (thẻ lá/hoa; 0 với cành/thân) — shader W4-B dời thẻ NGUYÊN KHỐI theo trường thùy tán tại tâm thẻ
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.k = []; this.s = []; this.i = []; this.cr = []; this.pv = []; this.nv = 0; this.crown = false; }
  v(x, y, z, nx, ny, nz, u, v, cr, cg, cb, kind, sway) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v); this.c.push(cr, cg, cb); this.k.push(kind); this.s.push(sway); this.cr.push(this.crown ? 1 : 0); this.pv.push(0, 0, 0);
    return this.nv++;
  }
  t(a, b, c) { this.i.push(a, b, c); }
  // fork: cao chạc cành chính (kit) — aHt = 0 dưới gốc quét vôi (≤ WASH_TOP) → 1 ở chạc trở lên: phần THÂN giữa 2 mức
  // được kéo giãn khi nâng tán (aShape.x), gốc vôi giữ nguyên ~1,2 m; +2 cho đỉnh thuộc tán (xem crown)
  build(fork = Infinity) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.k, 1));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1));
    const ht = new Float32Array(this.nv), span = Math.max(0.5, fork - WASH_TOP);
    // đỉnh TÁN = 3 (nâng/dời TRỌN khối, kể cả thẻ lá thấp hơn chạc); đỉnh THÂN = dốc 0..1 theo cao
    for (let i = 0; i < this.nv; i++) ht[i] = !Number.isFinite(fork) ? 0 : this.cr[i] ? 3 : clamp((this.p[i * 3 + 1] - WASH_TOP) / span, 0, 1);
    g.setAttribute('aHt', new THREE.Float32BufferAttribute(ht, 1));
    g.setAttribute('aPiv', new THREE.Float32BufferAttribute(this.pv, 3));
    g.setIndex(this.nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
// phiên 4: tâm thẻ lá kit gần cách điểm cành neo ≤ 1,15 m + 0,4 cạnh (probe thẻ "bay" → 0). "Cây thật" (thẻ nhỏ ×0,94, lấp
// vỏ tán) phản biện vòng 1: trần tính theo KHE HỞ mép thẻ ↔ gỗ: tâm ≤ CARD_TETHER + 0,5 cạnh nhỏ nhất (khe ≤ ~0,7 m; tua mép
// CARD_TETHER_EDGE — ô tua vẽ sẵn cuống rủ) — đo review/cardprobe.mjs (SwiftShader, chỉ hình học)
// Phản biện vòng 2 ("thẻ vẫn bay" pano_006_h180 — probe kit KHÔNG thấy): (1) instance KÉO GIÃN tán không đều (cs·sxz ngang, sy
// dọc; xà cừ trung vị ×1,45) ⇒ khe 0,7 m trong kit thành ~1-1,3 m ngoài đời → trần đo theo hệ số giãn THẬT của kit (def.st =
// [ngang, dọc] phân vị 75 % trên mọi cây của game, đo review/r2/recdump.mjs; mặc định [1,1]) — khe THẾ GIỚI ≤ CARD_TETHER;
// (2) neo vào gỗ THẤY ĐƯỢC: chỉ điểm gỗ bán kính ≥ TETHER_RMIN (cành cấp 2 đầu mút cũ 0,012 = 1 px ở 15 m, xa hơn là vô hình →
// thẻ cạnh nó vẫn đọc như "bay"); mút cành cấp 2 nay 0,016. Đo: tools/qa/treeprobe.mjs (game thật, sau biến hình instance)
const CARD_TETHER = 0.7, CARD_TETHER_EDGE = 0.6, TETHER_RMIN = 0.016;
// gốc quét vôi: đoạn ống vôi −0,4..WASH_H (vôi thực 0,8-1,5 m — mép vôi dời trong shader theo từng cây); WASH_TOP = trên
// mức đó — đoạn thân kéo giãn khi nâng tán bắt đầu từ đây
const WASH_H = 1.65, WASH_TOP = 1.7;
const _T = new THREE.Vector3(), _N = new THREE.Vector3(), _B = new THREE.Vector3(), _P = new THREE.Vector3(), _U = new THREE.Vector3(0, 1, 0), _X = new THREE.Vector3(1, 0, 0);
// ống côn theo polyline pts=[[x,y,z,r],...]; uv quấn hết bề ngang ô, v trải theo chiều dài; col(y)→[r,g,b]; sway(x,y,z)
function tube(G, pts, sides, rect, kind, col, sway, cap) {
  const n = pts.length, Ls = [0];
  for (let i = 1; i < n; i++) Ls.push(Ls[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const Lt = Ls[n - 1] || 1, base = G.nv;
  const prevN = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    _T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (i === 0) { _N.crossVectors(_T, Math.abs(_T.y) < 0.95 ? _U : _X).normalize(); }
    else { _N.copy(prevN).addScaledVector(_T, -prevN.dot(_T)); if (_N.lengthSq() < 1e-8) _N.crossVectors(_T, _X); _N.normalize(); }
    prevN.copy(_N); _B.crossVectors(_T, _N);
    const [x, y, z, r] = pts[i], cc = col(y), v = lerp(rect.v0, rect.v1, Ls[i] / Lt);
    for (let j = 0; j <= sides; j++) {
      const ang = (j / sides) * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
      const dx = _N.x * cs + _B.x * sn, dy = _N.y * cs + _B.y * sn, dz = _N.z * cs + _B.z * sn;
      const px = x + dx * r, py = y + dy * r, pz = z + dz * r;
      G.v(px, py, pz, dx, dy, dz, lerp(rect.u0, rect.u1, j / sides), v, cc[0], cc[1], cc[2], kind, sway(px, py, pz));
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
    const a = base + i * (sides + 1) + j, b = a + 1, c = a + sides + 2, d = a + sides + 1;
    G.t(a, b, c); G.t(a, c, d);
  }
  if (cap) {   // mặt cắt (cây cắt cụt): quạt tròn màu gỗ sáng
    const [x, y, z] = pts[n - 1], last = base + (n - 1) * (sides + 1);
    const cu = (rect.u0 + rect.u1) / 2, cvv = (rect.v0 + rect.v1) / 2;
    const ctr = G.v(x + _T.x * 0.03, y + _T.y * 0.03, z + _T.z * 0.03, _T.x, _T.y, _T.z, cu, cvv, cap[0], cap[1], cap[2], kind, sway(x, y, z));
    for (let j = 0; j < sides; j++) {
      const a = last + j, b = last + j + 1;
      const ia = G.v(G.p[a * 3], G.p[a * 3 + 1], G.p[a * 3 + 2], _T.x, _T.y, _T.z, cu + (G.uv[a * 2] - cu) * 0.3, cvv + 0.01, cap[0], cap[1], cap[2], kind, G.s[a]);
      const ib = G.v(G.p[b * 3], G.p[b * 3 + 1], G.p[b * 3 + 2], _T.x, _T.y, _T.z, cu + (G.uv[b * 2] - cu) * 0.3, cvv - 0.01, cap[0], cap[1], cap[2], kind, G.s[b]);
      G.t(ctr, ia, ib);
    }
  }
}
// thẻ lá vuông cạnh `size` tâm p, pháp tuyến hình học n, pháp tuyến CHIẾU SÁNG nl, xoay trong mặt phẳng `rot`
// rnd (tuỳ chọn, 0..1): số ngẫu nhiên "độ kín tán" của thẻ — truyền số TƯƠNG QUAN THEO CHÙM (đầu cành) để cây thưa bỏ cả
// chùm lẫn từng thẻ lẻ (cây thật: khe to giữa chùm + lỗ nhỏ li ti). ao: số (xám) hoặc [r,g,b] (sắc theo cụm)
function card(G, px, py, pz, nx, ny, nz, size, rect, rot, kind, ao, nl, sway, aspect = 1, rnd, normalAt) {
  _N.set(nx, ny, nz).normalize();
  _T.crossVectors(_N, Math.abs(_N.y) < 0.9 ? _U : _X).normalize();
  _T.applyAxisAngle(_N, rot); _B.crossVectors(_N, _T);
  const hw = size * 0.5 * aspect, hh = size * 0.5, base = G.nv;
  const cs = [[-1, -1, rect.u0, rect.v0], [1, -1, rect.u1, rect.v0], [1, 1, rect.u1, rect.v1], [-1, 1, rect.u0, rect.v1]];
  // phần LẺ của kind (0..0,4) = số ngẫu nhiên RIÊNG của thẻ → shader bỏ thẻ khi số đó > độ kín tán của instance (aInst.w)
  const kr = kind >= 2 ? kind + 0.4 * clamp(rnd ?? (Math.abs(Math.sin(px * 12.9898 + py * 78.233 + pz * 37.719) * 43758.5453) % 1), 0, 0.999) : kind;
  const [cr, cg, cb] = Array.isArray(ao) ? ao : [ao, ao, ao];
  for (const [a, b, u, v] of cs) {
    const x = px + _T.x * hw * a + _B.x * hh * b, y = py + _T.y * hw * a + _B.y * hh * b, z = pz + _T.z * hw * a + _B.z * hh * b;
    // Pháp tuyến liên tục qua các cụm: tán nhận sáng như một thể tích, không lộ các đĩa sáng/tối rời nhau.
    const nn = normalAt ? normalAt(x, y, z) : nl;
    G.v(x, y, z, nn[0], nn[1], nn[2], u, v, cr, cg, cb, kr, sway);
  }
  for (let q = base; q < base + 4; q++) { G.pv[q * 3] = px - G.p[q * 3]; G.pv[q * 3 + 1] = py - G.p[q * 3 + 1]; G.pv[q * 3 + 2] = pz - G.p[q * 3 + 2]; }
  G.t(base, base + 1, base + 2); G.t(base, base + 2, base + 3);
}
const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// Bảng KIT (kích thước danh nghĩa — instance co giãn theo chiều cao/bán kính tán thực).
// form: round (xà cừ/sấu/bằng lăng/đa/non) | umbrella (phượng/me) | tier (bàng) | pollard (cắt cụt) | lopped (cắt trụi) |
//       palm (cau vua) | fan (cọ quạt) | topiary
// "CÂY THẬT" (21/10/2026): bộ xương THỦ TỤC nhiều cấp thay "thân + 1 chạc + 3-5 cành thẳng" (giám khảo: "cái nĩa", "thân quá
// to" 22,5 % issue, mức 3,20): thân MẢNH hơn ~0,72× (r0), cong chữ S (curv m) + nghiêng; LEADER (trục chính xuyên tán, tỉ lệ
// `leader` chiều sâu tán — xà cừ/sấu thân thẳng vươn cao) với cành cấp 1 mọc RẢI dọc trục; cấp 2 (`sub`/cành) + cấp 3 = thẻ
// CÀNH TRƠ trong lòng tán dưới; thẻ lá NHỎ (cardS ×LEAF_S) NHIỀU (cards ×LEAF_N) hướng NGẪU NHIÊN, pháp tuyến cầu, tua mép
// (`edge` ô). cards = số thẻ danh nghĩa (nhân LEAF_N · CARD_Q).
const KIT_DEFS = [
  { sp: SP.XACU, form: 'round', st: [1.49, 1.41], H: 14, trunkH: 5.0, r0: 0.23, r1: 0.16, lean: 0.015, curv: 0.07, leader: 0.72, limbs: 6, limbAng: [0.3, 0.95], limbLen: 5.0, sub: 3, cy: 9.9, rx: 4.6, ry: 4.1, cards: 76, cardS: [1.25, 1.9], cells: [CELL.XACU_A, CELL.XACU_B], edge: CELL.EDGE, bark: [0.95, 0.93, 0.9] },
  { sp: SP.XACU, form: 'round', st: [1.22, 1.76], H: 12.5, trunkH: 4.0, r0: 0.25, r1: 0.17, lean: 0.035, curv: 0.1, leader: 0.5, limbs: 6, limbAng: [0.45, 1.1], limbLen: 5.6, sub: 3, cy: 8.7, rx: 5.7, ry: 3.4, cards: 80, cardS: [1.25, 1.9], cells: [CELL.XACU_A, CELL.XACU_B], edge: CELL.EDGE, bark: [0.93, 0.9, 0.86] },
  { sp: SP.BANG, form: 'tier', st: [1.01, 1.04], H: 10.5, r0: 0.18, curv: 0.06, tiers: [[3.6, 5.2], [5.6, 4.9], [7.5, 3.9], [9.1, 2.3]], branches: 5, cards: 94, cardS: [1.35, 1.95], cells: [CELL.BANG_A, CELL.BANG_B], edge: CELL.EDGE_BANG, bark: [0.82, 0.78, 0.74] },
  { sp: SP.BANG, form: 'tier', H: 11, r0: 0.2, curv: 0.09, tiers: [[3.2, 6.2], [5.5, 5.7], [7.8, 4.3], [9.6, 2.2]], branches: 6, cards: 98, cardS: [1.4, 2.0], cells: [CELL.BANG_A, CELL.BANG_B], edge: CELL.EDGE_BANG, bark: [0.82, 0.78, 0.74] },
  { sp: SP.PHUONG, form: 'umbrella', st: [1.02, 1.1], H: 9.8, trunkH: 2.9, r0: 0.21, r1: 0.16, lean: 0.03, curv: 0.14, leader: 0, limbs: 5, limbAng: [0.75, 1.15], limbLen: 5.4, sub: 3, cy: 7.4, rx: 5.9, ry: 2.3, cards: 70, cardS: [1.3, 1.9], cells: [CELL.PH_A, CELL.PH_B], edge: CELL.EDGE_PH, flowerCell: CELL.PH_FLOWER, flowers: 40, bark: [0.98, 0.95, 0.92] },
  { sp: SP.PHUONG, form: 'umbrella', st: [1.03, 1], H: 10.6, trunkH: 3.5, r0: 0.22, r1: 0.17, lean: 0.08, curv: 0.18, leader: 0, limbs: 5, limbAng: [0.6, 1.05], limbLen: 5.6, sub: 4, cy: 8.2, rx: 5.3, ry: 2.7, cards: 68, cardS: [1.3, 1.9], cells: [CELL.PH_A, CELL.PH_B], edge: CELL.EDGE_PH, flowerCell: CELL.PH_FLOWER, flowers: 36, bark: [0.98, 0.95, 0.92] },
  { sp: SP.SAU, form: 'round', st: [1.27, 1.38], H: 12, trunkH: 3.8, r0: 0.2, r1: 0.14, lean: 0.02, curv: 0.12, leader: 0.55, limbs: 6, limbAng: [0.35, 1.0], limbLen: 4.4, sub: 3, cy: 8.2, rx: 4.7, ry: 3.9, cards: 80, cardS: [1.2, 1.8], cells: [CELL.SAU], edge: CELL.EDGE, bark: [0.86, 0.82, 0.78] },
  { sp: SP.BANGLANG, form: 'round', st: [1.14, 1.05], H: 9, trunkH: 2.6, r0: 0.15, r1: 0.11, lean: 0.02, curv: 0.12, leader: 0.25, limbs: 5, limbAng: [0.3, 0.7], limbLen: 3.4, sub: 2, cy: 6.3, rx: 3.5, ry: 3.0, cards: 60, cardS: [1.1, 1.55], cells: [CELL.BL_LEAF], edge: CELL.EDGE, flowerCell: CELL.BL_FLOWER, flowers: 28, bark: [1.0, 0.96, 0.92] },
  { sp: SP.CAU, form: 'palm', H: 13.5, trunkH: 11.2, r0: 0.27, r1: 0.2, shaft: 1.7, fronds: 21, frondL: 4.6, frondW: 2.8 },
  { sp: SP.CATCUT, form: 'pollard', st: [1.47, 1], H: 7, trunkH: 4.0, r0: 0.22, r1: 0.18, lean: 0.03, curv: 0.08, stubs: 4, stubLen: [1.1, 2.3], shoots: 5, cardS: [0.75, 1.15], cells: [CELL.SHOOT], bark: [0.9, 0.87, 0.83] },
  { sp: SP.CATCUT, form: 'pollard', st: [1.44, 1.19], H: 8, trunkH: 4.5, r0: 0.21, r1: 0.17, lean: 0.06, curv: 0.1, stubs: 5, stubLen: [1.4, 2.7], shoots: 10, cardS: [0.8, 1.3], cells: [CELL.SHOOT, CELL.SHOOT, CELL.XACU_A], bark: [0.9, 0.87, 0.83] },
  { sp: SP.DA, form: 'round', st: [1.1, 1.36], H: 14, trunkH: 3.2, r0: 0.8, r1: 0.5, lean: 0, curv: 0.1, leader: 0.2, limbs: 8, limbAng: [0.75, 1.3], limbLen: 7.6, sub: 3, cy: 8.8, rx: 9.0, ry: 4.0, cards: 130, cardS: [1.5, 2.2], cells: [CELL.DA], edge: CELL.EDGE, bark: [0.82, 0.8, 0.76], stems: 4, roots: 30 },
  { sp: SP.NON, form: 'round', st: [1.24, 1.46], H: 4.6, trunkH: 2.2, r0: 0.065, r1: 0.045, lean: 0.01, curv: 0.04, leader: 0.6, limbs: 4, limbAng: [0.35, 0.8], limbLen: 1.1, sub: 1, cy: 3.4, rx: 1.3, ry: 1.15, cards: 20, cardS: [0.7, 1.0], cells: [CELL.XACU_A, CELL.SAU], bark: [0.9, 0.86, 0.8], stakes: true },
  // ---- W3-G ----
  // cây cảnh CẮT TỈA TRÒN (2-3 khối cầu lá dày chồng nhau) / CÂY THẾ (thân cong, các "đĩa" lá phẳng tỉa) — đảo giao thông
  // nút HVT (pano_304). "Cây thật": ô lá HEDGE (lá nhỏ dày bóng) thay lá đa/xà cừ phóng to
  { sp: SP.TOPI, form: 'topiary', H: 2.6, trunkH: 0.7, r0: 0.08, r1: 0.06, balls: [[0, 1.25, 0, 0.78], [0.12, 2.05, -0.05, 0.56]], cards: 64, cardS: [0.42, 0.62], cells: [CELL.HEDGE], bark: [0.9, 0.86, 0.8] },
  { sp: SP.TOPI, form: 'topiary', H: 3.0, trunkH: 0.9, r0: 0.1, r1: 0.07, bend: 0.5, pads: [[0.35, 1.15, 0.1, 0.85], [-0.3, 1.75, -0.15, 0.7], [0.2, 2.35, 0.1, 0.55], [0, 2.85, 0, 0.36]], cards: 60, cardS: [0.42, 0.6], cells: [CELL.HEDGE], bark: [0.88, 0.82, 0.75] },
  // ME TÂY / MUỒNG ("rain tree"): tán DÙ rất rộng (Ø 16-22 m), cành lớn vươn gần ngang từ thân thấp, lá kép mịn — hero pano_001
  { sp: SP.ME, form: 'umbrella', st: [1.14, 2.0], H: 16, trunkH: 3.2, r0: 0.4, r1: 0.3, lean: 0.02, curv: 0.18, leader: 0, limbs: 8, limbAng: [0.85, 1.25], limbLen: 8.2, sub: 5, cy: 10.4, rx: 10.2, ry: 3.4, cards: 170, cardS: [1.4, 2.0], cells: [CELL.XACU_A, CELL.XACU_B], edge: CELL.EDGE, bark: [0.86, 0.83, 0.8] },
  // CÂY CẮT TRỤI "BỘ XƯƠNG" (pano_001_h090/152/400/515 tháng 10/2024 sau bão Yagi): thân 3-4,5 m + 4-6 cành lớn ngóc 25-45°
  // bị cưa cụt (mặt cắt sáng + U SẸO), mỗi cành chẻ 2 nhánh cụt, chồi non mọc thành BÚI DỌC cành (chồi bất định — ảnh 028)
  { sp: SP.LOP, form: 'lopped', st: [1.48, 1.41], H: 9.2, trunkH: 3.4, r0: 0.21, r1: 0.17, lean: 0.02, curv: 0.1, limbs: 5, limbAng: [0.55, 0.95], limbLen: 3.7, subLen: 2.4, shoots: 42, cardS: [0.6, 1.0], cells: [CELL.SHOOT], bark: [0.9, 0.87, 0.83] },
  { sp: SP.LOP, form: 'lopped', st: [1.48, 1.69], H: 10, trunkH: 3.9, r0: 0.23, r1: 0.18, lean: 0.04, curv: 0.12, limbs: 4, limbAng: [0.45, 0.8], limbLen: 4.2, subLen: 2.6, shoots: 36, cardS: [0.6, 0.95], cells: [CELL.SHOOT], bark: [0.88, 0.85, 0.8] },
  // ---- Đ3-W4-B (thêm CUỐI bảng — giữ chỉ số kit cũ) ----
  // CÂY NON TRỒNG BÙ sau bão Yagi trong KHUNG KIỀNG 4 cọc + 2 tầng thanh giằng (pano_055/056/249/345)
  { sp: SP.NON, form: 'round', st: [1.48, 1.35], H: 5.4, trunkH: 2.7, r0: 0.06, r1: 0.04, lean: 0.03, curv: 0.05, leader: 0.6, limbs: 4, limbAng: [0.3, 0.75], limbLen: 1.25, sub: 1, cy: 4.1, rx: 1.15, ry: 1.25, cards: 17, cardS: [0.65, 0.95], cells: [CELL.SAU, CELL.SHOOT], bark: [0.86, 0.82, 0.76], stakes: 'frame' },
  // ---- Đ3-W5-C (thêm CUỐI) ----
  // GỐC CƯA TRỤI "CỘT" (graders 152/225/400): thân to xù xì 4-5 m, vài mẩu cành cưa cụt ngắn ngóc lên, chồi non lưa thưa
  { sp: SP.CATCUT, form: 'pollard', st: [1.64, 1.11], H: 6.4, trunkH: 4.3, r0: 0.3, r1: 0.25, lean: 0.05, curv: 0.06, stubs: 4, stubLen: [0.7, 1.4], shoots: 6, cardS: [0.7, 1.1], cells: [CELL.SHOOT], bark: [0.84, 0.8, 0.75] },
  // ---- "CÂY THẬT" (thêm CUỐI) ----
  // CỌ QUẠT (Livistona — công viên, khuôn viên, vườn biệt thự; ảnh 003/014/230): thân nâu xám 4-8 m còn bẹ cũ, 16-22 lá QUẠT
  // tròn trên cuống dài toả đều + vài lá già rủ nâu
  { sp: SP.CO, form: 'fan', H: 6.6, trunkH: 5.5, r0: 0.19, r1: 0.16, curv: 0.12, leaves: 28, leafS: 2.6, petL: 1.2 },
];
const SP_KITS = Array.from({ length: SP_N }, () => []);
KIT_DEFS.forEach((d, i) => SP_KITS[d.sp].push(i));
// bán kính tán danh nghĩa (để khớp tham số r của các helper cũ)
const kitR = (d) => d.form === 'tier' ? d.tiers[0][1] : d.form === 'palm' ? d.frondL * 0.8 : d.form === 'fan' ? d.petL + d.leafS * 0.7 : d.form === 'pollard' ? d.stubLen[1] + 0.8
  : d.form === 'lopped' ? (d.limbLen + d.subLen) * 0.62 : d.form === 'topiary' ? 0.9 : d.rx;
// mật độ thẻ lá kit gần theo TIER (KHÔNG theo cảm ứng): số thẻ × LEAF_N, cạnh × LEAF_S. TIER ≥ 2: ×2,7 thẻ, cạnh ×0,94 (bản
// cũ ×1,5 / ×0,8 — tán "giấy xé" thẻ 1,5-2,7 m); LITE ×CARD_Q
const LEAF_N = 2.7, LEAF_S = 0.94;

function genKit(d, seed) {
  const G = new Geo(), r = rng(seed);
  // điểm GỖ trong tán (mẫu dày ~0,5 m dọc mọi cành + leader) — thẻ "lấp vỏ tán" neo vào điểm gỗ GẦN NHẤT (phản biện vòng 1:
  // neo chỉ vào điểm neo đầu/giữa cành với trần 1,6 m làm thẻ lấp treo giữa trời)
  const limbPts = [], skel = [];
  const addLP = (P) => { for (let i = 0; i + 1 < P.length; i++) { const A = P[i], B = P[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), m = Math.max(1, Math.ceil(L / 0.5)); skel.push(A[0], A[1], A[2], A[3], 1, B[0], B[1], B[2], B[3], 1); for (let j = i ? 1 : 0; j <= m; j++) { const t = j / m; limbPts.push([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t), lerp(A[3], B[3], t)]); } } };
  // gốc quét vôi: dải GIỮA ô WASH (0,25..0,75) — shader dời v theo từng cây ⇒ vôi cao 0,8-1,5 m (xem patchShader)
  const rectBark = cellRect(CELL.BARK, 2), rectWash = subRect(cellRect(CELL.WASH, 2), 0, 0.25, 1, 0.75);
  const barkC = d.bark || [0.9, 0.88, 0.85];
  const H = d.H, tH = d.trunkH || H * 0.5;
  const woodAO = (y) => { const t = clamp((y - tH * 0.85) / Math.max(1, H - tH * 0.85), 0, 1); const a = (y < 0.6 ? 0.82 + 0.3 * Math.max(0, y) : 1.0) * (1 - 0.25 * t); return [barkC[0] * a, barkC[1] * a, barkC[2] * a]; };
  const woodSway = (x, y, z) => clamp((y - tH * 0.7) / Math.max(1, H - tH * 0.7), 0, 1) ** 1.5 * 0.55 + clamp(Math.hypot(x, z) / 8, 0, 0.3);
  const lean = d.lean || 0, cv = d.curv ?? 0.08;
  // số cạnh ống: thân 8 (LITE 6), cành cấp 1 5 (4), cấp 2 3 — gỗ ~45 % tam giác kit, lượt BÓNG nhân đôi (đo perf A/B)
  const sidesT = d.r0 > 0.6 ? 10 : LOW ? 6 : 8, sidesL = LOW ? 4 : 5, sidesS = 3;
  // ---- TRỤC THÂN: nghiêng + cong chữ S (0 tại gốc) ----
  const ph1 = r() * 6.283, ph2 = r() * 6.283;
  const axis = (y, ox = 0, oz = 0) => {
    const yy = Math.max(0, y), t = yy / Math.max(3, tH);
    return [ox + lean * yy + cv * (Math.sin(t * 2.4 + ph1) - Math.sin(ph1)), oz + lean * 0.35 * yy + cv * 0.75 * (Math.sin(t * 1.9 + ph2) - Math.sin(ph2))];
  };
  // ---- thân: đoạn gốc quét vôi + LOE GỐC (kind 1) + thân trên (kind 0, côn) tới chạc tH; trả bán kính theo cao ----
  const trunk = (r0, r1, top, ox = 0, oz = 0) => {
    G.crown = false;
    const wp = [[-0.4, 1.42], [0.05, 1.28], [0.35, 1.1], [0.8, 1.03], [WASH_H, 1.0]].map(([y, f]) => { const [x, z] = axis(y, ox, oz); return [x, y, z, r0 * f]; });
    tube(G, LOW ? [wp[0], wp[2], wp[4]] : wp, sidesT, rectWash, 1, woodAO, woodSway);
    const pts = [wp[4]];
    const nseg = LOW ? 2 : 4;
    for (let s = 1; s <= nseg; s++) { const y = lerp(WASH_H, top, s / nseg), [x, z] = axis(y, ox, oz); pts.push([x, y, z, lerp(r0, r1, (s / nseg) ** 0.8)]); }
    tube(G, pts, sidesT, rectBark, 0, woodAO, woodSway);
    for (let i = 0; i + 1 < pts.length; i++) skel.push(...pts[i], 0, ...pts[i + 1], 0);   // thân: chỉ cho probe (không neo thẻ tán)
    return axis(top, ox, oz);
  };
  // ---- cành cong: bend = hiệu góc mỗi đoạn (+ ngóc lên, − rủ xuống); wob = lắc phương vị ngẫu nhiên ----
  const limb = (sx, sy, sz, az, th, len, rA, rB, sides, bend, segs = 3, wob = 0.1, kind = 0) => {
    G.crown = true;
    const pts = []; let x = sx, y = sy, z = sz, t = th, a = az;
    for (let s = 0; s <= segs; s++) {
      pts.push([x, y, z, lerp(rA, rB, (s / segs) ** 0.9)]);
      const st = len / segs; x += Math.sin(t) * Math.cos(a) * st; y += Math.cos(t) * st; z += Math.sin(t) * Math.sin(a) * st;
      t = clamp(t - (typeof bend === 'function' ? bend(s / segs) : bend), 0.04, 2.2); a += (r() - 0.5) * wob * 2;
    }
    tube(G, pts, sides, rectBark, kind, woodAO, woodSway);
    addLP(pts);
    return pts;
  };
  // điểm trên polyline cành tại tỉ lệ t (0..1) — [x,y,z,r]
  const along = (P, t) => { const f = clamp(t, 0, 1) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), w = f - i, A = P[i], B = P[i + 1]; return [lerp(A[0], B[0], w), lerp(A[1], B[1], w), lerp(A[2], B[2], w), lerp(A[3], B[3], w)]; };
  const leafCell = (cells) => cellRect(cells[(r() * cells.length) | 0], 3);
  // ---- THẺ LÁ quanh các ĐIỂM NEO (đầu/giữa cành cấp 2, đầu cành cấp 1) trong tán ellipsoid c=(cx,cy,cz),(rx,ry):
  //   • chùm quanh neo (toả 0,5-0,9 m, lệch ra ngoài tán), HƯỚNG THẺ NGẪU NHIÊN (bản cũ ngửa lên +0,45 → nhìn từ dưới thành
  //     "tấm ngang" sáng phẳng), 18 % thẻ có thẻ CHÉO vuông góc (khỏi thành vạch khi nhìn ngang mép)
  //   • pháp tuyến CHIẾU SÁNG = 0,75 hướng cầu tán + 0,25 pháp tuyến thẻ → mặt dưới tán quay XUỐNG (tối thật), mặt nắng sáng
  //   • TUA MÉP (edgeF): thẻ ô mép (lá lẻ/đầu cành rủ) lệch ra ngoài vỏ 0,3-0,8 m ở mép ngoài/dưới, đứng dọc
  //   • AO theo độ sâu trong tán + đáy tán; sắc theo CHÙM (±2,5 % đỏ, ±4 % lam — chùm non/già khác màu)
  //   • số "độ kín" 50 % theo chùm + 50 % theo thẻ (cây thưa: vừa mất chùm vừa thủng lỗ nhỏ khắp tán)
  const leafCards = (cx, cy, cz, rx, ry, anchors, n, sMin, sMax, cells, edgeCell, o = {}) => {
    G.crown = o.crown ?? true;
    if (!anchors.length || n <= 0) return;
    const kind = o.kind || 2;
    if (kind === 2 && !o.trunk) { const merge = CROWN[d.sp][1] * (LOW ? Math.sqrt(1 / CARD_Q) : 1); sMin *= merge; sMax *= merge; }
    const edgeF = edgeCell !== undefined && edgeCell !== null ? (o.edgeF ?? 0.09) : 0, crossF = o.crossF ?? (LOW ? 0.06 : 0.18);
    const wsum = anchors.reduce((a, q) => a + (q[4] || 1), 0), cum = []; let acc = 0; for (const q of anchors) { acc += (q[4] || 1) / wsum; cum.push(acc); }
    const aR = anchors.map(() => r()), aT = anchors.map(() => (r() - 0.5) * 2);
    const spr = (0.5 + 0.22 * Math.min(2, rx / 4)) * (o.spread || 1);
    // hệ số giãn instance (ngang, dọc) của kit — trần neo tính theo khe THẾ GIỚI (xem CARD_TETHER)
    const stX = Math.max(1, (d.st || [1, 1])[0]), stY = Math.max(1, (d.st || [1, 1])[1]), stC = Math.sqrt(stX * stY);
    // điểm gỗ THẤY ĐƯỢC gần nhất (bán kính ≥ TETHER_RMIN) — đo theo metric giãn của instance
    const woodNear = (x, y, z) => { let bd = 1e18, bp = null; for (const L of limbPts) { if (L[3] < TETHER_RMIN - 1e-4) continue; const dd = ((L[0] - x) * stX) ** 2 + ((L[1] - y) * stY) ** 2 + ((L[2] - z) * stX) ** 2; if (dd < bd) { bd = dd; bp = L; } } return bp; };
    for (let i = 0; i < n; i++) {
      const pick = r(); let ai = 0; while (ai < cum.length - 1 && cum[ai] < pick) ai++;
      let tp = anchors[ai];
      const edge = i < n * edgeF, fill = !edge && kind === 2 && (o.fill ?? 0.55) > 0 && i > n * (1 - (o.fill ?? 0.55));
      let ox = tp[0] - cx, oy = tp[1] - cy, oz = tp[2] - cz; const ol = Math.hypot(ox / rx, oy / ry, oz / rx) || 1;
      const gx0 = ox / rx / ol, gy0 = oy / ry / ol, gz0 = oz / rx / ol;   // hướng ra ngoài tán tại neo
      let px = tp[0] + (r() + r() - 1) * spr + gx0 * 0.25 * spr, py = tp[1] + (r() + r() - 1) * spr * 0.7 + 0.12 + gy0 * 0.15 * spr, pz = tp[2] + (r() + r() - 1) * spr + gz0 * 0.25 * spr;
      if (fill) {
        // LẤP VỎ TÁN (30 %): điểm ngẫu nhiên trên vỏ e 0,62-1,0 (lệch lên) — tán đọc thành KHỐI liền như ảnh thật thay vì các
        // "búi" rời ở đầu cành. Độ kín theo chùm của ĐIỂM NEO gần nhất (aR), nhưng NEO DÂY vào điểm GỖ gần nhất (mẫu dày dọc mọi
        // cành, limbPts) với cùng trần CARD_TETHER như thẻ chùm (phản biện vòng 1: trần cũ 1,6 m quanh điểm neo → thẻ treo giữa trời)
        const u = r() * 1.25 - 0.25, a = r() * 6.283, sq = Math.sqrt(Math.max(0, 1 - u * u)), f = 0.62 + 0.38 * Math.sqrt(r());
        px = cx + sq * Math.cos(a) * rx * f; py = cy + u * ry * f; pz = cz + sq * Math.sin(a) * rx * f;
        let bd = 1e9; for (let q = 0; q < anchors.length; q++) { const A = anchors[q], dd = (A[0] - px) ** 2 + (A[1] - py) ** 2 + (A[2] - pz) ** 2; if (dd < bd) { bd = dd; ai = q; } }
        tp = anchors[ai];
      }
      if (edge) { const k2 = 0.35 + 0.45 * r(); px += gx0 * k2 * 1.2; pz += gz0 * k2 * 1.2; py += (o.upEdge ? 0.1 : -0.3 - 0.3 * r()); }
      let ex = (px - cx) / rx, ey = (py - cy) / ry, ez = (pz - cz) / rx, e = Math.hypot(ex, ey, ez);
      const emax = edge ? 1.15 : 1.02;
      if (e > emax) { const kk = emax / e; px = cx + (px - cx) * kk; py = cy + (py - cy) * kk; pz = cz + (pz - cz) * kk; ex *= kk; ey *= kk; ez *= kk; e = emax; }
      { // neo thẻ: khe THẾ GIỚI (sau giãn instance) mép thẻ ↔ gỗ THẤY ĐƯỢC ≤ CARD_TETHER (tua mép CARD_TETHER_EDGE) — điểm neo
        // = gỗ thấy được gần nhất (mọi thẻ: chùm, lấp vỏ, tua); kit không có cành (thẻ bám thân) giữ điểm neo cũ
        const wp = limbPts.length && !o.trunk ? woodNear(px, py, pz) : null; if (wp) tp = wp;
        const lim = (edge ? CARD_TETHER_EDGE + 0.6 * sMin * stC : CARD_TETHER + 0.5 * sMin * stC), dx = px - tp[0], dy = py - tp[1], dz = pz - tp[2], dl = Math.hypot(dx * stX, dy * stY, dz * stX);
        if (dl > lim) { const kk = lim / dl; px = tp[0] + dx * kk; py = tp[1] + dy * kk; pz = tp[2] + dz * kk; ex = (px - cx) / rx; ey = (py - cy) / ry; ez = (pz - cz) / rx; e = Math.hypot(ex, ey, ez); }
      }
      const [gx, gy, gz] = norm3(ex / rx, ey / ry, ez / rx);
      // hướng thẻ: ngẫu nhiên đều trên cầu + 0,45 ra ngoài (thẻ tua mép: gần đứng dọc)
      const ux = r() * 2 - 1, ua = r() * 6.283, us = Math.sqrt(1 - ux * ux);
      let [nx, ny, nz] = edge ? norm3(Math.cos(ua) * 0.9 + gx * 0.5, (r() - 0.5) * 0.35, Math.sin(ua) * 0.9 + gz * 0.5)
        : o.flat ? norm3((r() - 0.5) * 1.3 + gx * 0.6, i % 3 === 0 ? 1.5 : 0.35, (r() - 0.5) * 1.3 + gz * 0.6)
          : norm3(us * Math.cos(ua) + gx * 0.45, ux + gy * 0.45, us * Math.sin(ua) + gz * 0.45);
      const sd = nx * gx + ny * gy + nz * gz < 0 ? -1 : 1;
      const nl = norm3(gx * 0.75 + nx * sd * 0.25, gy * 0.75 + ny * sd * 0.25 + (o.flat ? 0.25 : 0), gz * 0.75 + nz * sd * 0.25);
      const hF = clamp((py - (cy - ry)) / (2 * ry), 0, 1);
      const a0 = kind === 3 ? 1.0 : clamp(0.72 + 0.16 * Math.min(e, 1) + 0.1 * hF + (r() - 0.5) * 0.04, 0.4, 1.1);
      const tt = kind === 3 ? 0 : aT[ai], col = [a0 * (1 + 0.025 * tt), a0 * (1 + 0.012 * tt), a0 * (1 - 0.04 * tt)];
      const sw = clamp(0.35 + 0.65 * (py - tH) / Math.max(1, H - tH), 0.25, 1) * (0.55 + 0.45 * Math.min(e, 1)) * (edge ? 1.25 : 1);
      // độ kín: chùm 65 % + thẻ 35 % (trước 50/50 — phản biện vòng 1: cây thưa còn THẺ LẺ của chùm đã bỏ, nhìn như mảng lá bay;
      // lỗ trời li ti đã có trong ô atlas — holes())
      // vòng 2: chùm 85 % + thẻ 15 % (lấp vỏ 90/10) — 65/35 vẫn để lại THẺ LẺ sống sót của chùm đã bỏ (probe: thẻ "bay" pano_006
      // = thẻ cô lập, không chồng thẻ nào)
      const rnd = fill ? aR[ai] * 0.9 + r() * 0.1 : aR[ai] * 0.85 + r() * 0.15;
      const sz = lerp(sMin, sMax, r()) * (0.85 + 0.25 * Math.min(e, 1)) * (edge ? 0.85 : 1);
      const rect = kind === 3 ? cellRect(o.cell, 3) : edge ? cellRect(edgeCell, 3) : leafCell(cells);
      const normalAt = kind === 2 ? (x, y, z) => norm3((x - cx) / (rx * rx), (y - cy) / (ry * ry) + 0.04, (z - cz) / (rx * rx)) : null;
      const rot = edge ? (r() - 0.5) * 1.4 : o.flat ? (r() - 0.5) * 0.2 : r() * 6.283;   // tua mép: ô vẽ cành rủ từ mép trên → gần chiều đứng (±40°)
      card(G, px, py, pz, nx, ny, nz, sz * (o.flat ? 0.62 : 1), rect, rot, kind, col, nl, sw, o.flat ? 1.8 : edge ? 0.8 : 1, rnd, normalAt);
      if (!edge && kind !== 3 && r() < crossF) {   // thẻ CHÉO vuông góc cùng tâm
        _P.set(r() - 0.5, r() - 0.5, r() - 0.5); _N.set(nx, ny, nz); _P.cross(_N).normalize();
        card(G, px, py, pz, _P.x, _P.y, _P.z, sz * 0.9, leafCell(cells), r() * 6.283, kind, col, nl, sw, 1, rnd, normalAt);
        i++;
      }
    }
  };
  // THẺ CÀNH TRƠ (cấp 3) — kind 0 (màu vỏ, không nhuộm/không bỏ theo độ kín) trong lòng tán dưới
  const twigCards = (pts, cx, cy, cz, rx, ry) => {
    if (LOW) return;
    G.crown = true;
    const rect = cellRect(CELL.TWIG, 2);
    for (const p of pts) {
      const [gx, gy, gz] = norm3((p[0] - cx) / rx, (p[1] - cy) / ry * 0.3, (p[2] - cz) / rx);
      const a = r() * 6.283;
      card(G, p[0] + gx * 0.3, p[1] + 0.35, p[2] + gz * 0.3, Math.cos(a), (r() - 0.5) * 0.4, Math.sin(a), 1.0 + r() * 0.6, rect, (r() - 0.5) * 0.6, 0, woodAO(p[1]).map((v) => v * 0.9), norm3(gx, 0.2 + gy, gz), woodSway(p[0], p[1], p[2]), 1, 0);
    }
  };
  // mặt cắt (cành cưa cụt): U SẸO (vòng phình) + đĩa gỗ sáng ở đầu e=[x,y,z,r] theo hướng (az, th)
  const cutCap = (e, az, th) => {
    const [x, y, z, rr] = e, dx = Math.sin(th) * Math.cos(az), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(az);
    tube(G, [[x - dx * 0.22, y - dy * 0.22, z - dz * 0.22, rr], [x - dx * 0.1, y - dy * 0.1, z - dz * 0.1, rr * 1.28], [x, y, z, rr * 1.1]], sidesL, rectBark, 0, woodAO, woodSway, [1.35, 1.18, 0.92]);
  };

  if (d.form === 'round' || d.form === 'umbrella') {
    const um = d.form === 'umbrella';
    const top = trunk(d.r0, d.r1, tH);
    const cx = top[0] * 0.6, cz = top[1] * 0.6, cy = d.cy;
    if (d.stems) for (let s = 0; s < d.stems; s++) { const a = s / d.stems * 6.28 + 0.4; trunk(d.r0 * 0.45, d.r1 * 0.4, tH * 0.85, Math.cos(a) * d.r0 * 0.9, Math.sin(a) * d.r0 * 0.9); }
    // LEADER: trục chính xuyên vào tán (xà cừ/sấu thân thẳng vươn cao) — cành cấp 1 mọc RẢI dọc trục
    const yTop = tH + (d.leader || 0) * Math.max(0, cy + d.ry * 0.55 - tH);
    const rAt = (y) => y <= tH ? d.r1 : d.leader ? lerp(d.r1, 0.035, clamp((y - tH) / Math.max(0.5, yTop - tH), 0, 1)) : d.r1 * 0.85;
    if (!d.leader) {   // chạc LỆCH TẦNG: đoạn thân ngắn 0,7 m thuộc TÁN trên chạc — cành cấp 1 mọc rải trên đoạn này (≥ chạc ⇒ nâng tán không tách cành khỏi thân)
      G.crown = true;
      const [x1, z1] = axis(tH + 0.75);
      const P = [[top[0], tH, top[1], d.r1], [x1, tH + 0.75, z1, d.r1 * 0.8]];
      tube(G, P, sidesT, rectBark, 0, woodAO, woodSway); addLP(P);
    }
    if (d.leader) {
      G.crown = true;
      const P = []; const ns = LOW ? 2 : 4;
      for (let s = 0; s <= ns; s++) { const y = lerp(tH, yTop, s / ns), [x, z] = axis(y); P.push([x, y, z, rAt(y)]); }
      tube(G, P, sidesT, rectBark, 0, woodAO, woodSway); addLP(P);
    }
    const anchors = [], twigPts = [];
    const nL = d.limbs + (LOW ? -1 : d.leader ? 1 : 0);
    for (let l = 0; l < nL; l++) {
      const t = nL > 1 ? l / (nL - 1) : 0;
      // điểm mọc: dọc leader (decurrent) hoặc chạc LỆCH TẦNG ±0,3-0,6 m (phượng/me/bằng lăng — không còn 1 điểm "nĩa")
      const ya = d.leader ? tH + 0.05 + (yTop - tH) * 0.82 * t ** 1.1 : tH + 0.05 + 0.6 * ((l * 0.618) % 1);
      const [ax, azp] = axis(ya);
      const az = l * 2.39996 + r() * 0.6;
      const th = clamp(lerp(d.limbAng[1], d.limbAng[0], d.leader ? t : r()) + (r() - 0.5) * 0.16, 0.15, 1.5);
      // độ dài: tới ~0,9 vỏ tán theo hướng cành (cành dưới vươn xa, cành ngọn ngắn)
      const dx = Math.sin(th) * Math.cos(az), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(az);
      let len = 0.6; for (; len < d.limbLen * 1.5; len += 0.25) { const ex = (ax + dx * len - cx) / d.rx, ey = (ya + dy * len - cy) / d.ry, ez = (azp + dz * len - cz) / d.rx; if (Math.hypot(ex, ey, ez) > 0.86 && ya + dy * len > cy - d.ry * 0.7) break; }
      len = Math.min(len, d.limbLen * 1.3) * (0.9 + r() * 0.2);
      const rA = Math.max(0.03, rAt(ya) * (d.leader ? 0.62 : 0.7)), segs = LOW ? 3 : 4;
      // phượng/me: cành vươn LÊN rồi xoè NGANG, đầu cành rủ; cây tròn: ngóc dần lên
      const bend = um ? (s) => (s < 0.4 ? -0.16 : s < 0.8 ? -0.08 : -0.18) : 0.1;
      const P = limb(ax, ya, azp, az, um ? th * 0.75 : th, len, rA, Math.max(0.02, rA * 0.18), sidesL, bend, segs, 0.12);
      const e = P[P.length - 1]; anchors.push([e[0], e[1], e[2], 0, 1.0]);
      for (const [tq, w] of [[0.5, 0.35], [0.72, 0.6], [0.88, 0.8]]) { const m = along(P, tq); anchors.push([m[0], m[1], m[2], 0, w]); }
      // cấp 2: 2-4 cành con rải 35-90 % dọc cành, xoè 2 bên
      const n2 = LOW ? Math.max(1, d.sub - 1) : d.sub;
      for (let s = 0; s < n2; s++) {
        const tp = 0.32 + 0.58 * (s + 0.3 + r() * 0.4) / n2, Q0 = along(P, tp);
        const az2 = az + (s % 2 ? 1 : -1) * (0.55 + r() * 0.5), th2 = clamp(th + (um ? 0.25 : -0.05) + (r() - 0.4) * 0.5, 0.2, 1.6);
        const len2 = Math.max(0.6, len * (1 - tp) * (0.7 + r() * 0.4) + 0.5);
        const Q = limb(Q0[0], Q0[1], Q0[2], az2, th2, len2, Math.max(0.02, Q0[3] * 0.6), TETHER_RMIN, sidesS, um ? -0.12 : 0.08, 2, 0.15);
        const q = Q[Q.length - 1]; anchors.push([q[0], q[1], q[2], 0, 1.0]);
        { const m = Q[1]; anchors.push([m[0], m[1], m[2], 0, 0.6]); if (m[1] < cy + d.ry * 0.1) twigPts.push(m); }
      }
    }
    if (d.roots) for (let q = 0; q < d.roots; q++) {      // rễ phụ buông (đa/si) — KHÔNG thuộc tán: chân rễ chạm đất
      G.crown = false;
      const a = r() * 6.28, rr = 1.2 + r() * 2.0, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, yt = d.cy - d.ry * (0.55 + r() * 0.3);
      const yb = r() < 0.55 ? 0.8 + r() * 2.2 : -0.2, rb = yb > 0 ? 0.012 : 0.03 + r() * 0.03;
      tube(G, [[x, yt, z, 0.03 + r() * 0.02], [x + (r() - 0.5) * 0.3, (yt + yb) * 0.5, z + (r() - 0.5) * 0.3, 0.025 + r() * 0.02], [x + (r() - 0.5) * 0.2, yb, z + (r() - 0.5) * 0.2, rb]], 4, rectBark, 0, woodAO, woodSway);
    }
    if (d.stakes === true) for (let q = 0; q < 3; q++) {   // cọc chống (cây non)
      G.crown = false;
      const a = q / 3 * 6.28 + 0.5;
      tube(G, [[Math.cos(a) * 0.62, -0.3, Math.sin(a) * 0.62, 0.035], [Math.cos(a) * 0.1, 1.55, Math.sin(a) * 0.1, 0.03]], 4, rectBark, 0, () => [1.55, 1.38, 1.1], () => 0);
    }
    if (d.stakes === 'frame') {                             // W4-B: khung kiềng 4 cọc tre/gỗ + 2 tầng giằng ngang
      G.crown = false;
      const wood = () => [1.45, 1.3, 1.02], P4 = [[-0.34, -0.34], [0.34, -0.34], [0.34, 0.34], [-0.34, 0.34]];
      for (const [x, z] of P4) tube(G, [[x * 1.08, -0.3, z * 1.08, 0.034], [x, 1.75, z, 0.028]], 4, rectBark, 0, wood, () => 0);
      for (const y of [0.55, 1.45]) for (let q = 0; q < 4; q++) {
        const [xa, za] = P4[q], [xb, zb] = P4[(q + 1) % 4];
        tube(G, [[xa, y, za, 0.022], [xb, y + 0.02, zb, 0.022]], 4, rectBark, 0, wood, () => 0);
      }
      for (const [x, z] of P4) tube(G, [[x, 1.45, z, 0.012], [x * 0.18, 1.5, z * 0.18, 0.012]], 3, rectBark, 0, wood, () => 0);   // dây buộc thân
    }
    twigCards(twigPts.filter((_, i) => i % 3 === 0), cx, cy, cz, d.rx, d.ry);
    const n = Math.round(d.cards * CARD_Q * LEAF_N);
    leafCards(cx, cy, cz, d.rx, d.ry, anchors, n, d.cardS[0] * LEAF_S, d.cardS[1] * LEAF_S, d.cells, d.edge, { spread: um ? 1.1 : 1 });
    // hoa: chùm ở ĐẦU CÀNH khắp tán (W2-B)
    if (d.flowers) leafCards(cx, cy, cz, d.rx * 0.97, d.ry, anchors.filter((a) => a[4] >= 1), Math.round(d.flowers * 1.8 * (LOW ? 0.55 : 1)), 1.0, 1.6, null, null, { kind: 3, cell: d.flowerCell, crossF: 0 });
  } else if (d.form === 'tier') {
    // BÀNG: thân thẳng (hơi cong) tới ngọn, các TẦNG cành gần nằm ngang mọc VÒNG, lá dồn đầu cành thành tầng phẳng (dáng chùa)
    trunk(d.r0, d.r0 * 0.6, d.tiers[0][0] - 0.3);
    G.crown = true;
    { // trục trên (thuộc tán): từ tầng 1 tới ngọn
      const P = []; const y0 = d.tiers[0][0] - 0.3, y1 = H * 0.94, ns = LOW ? 2 : 4;
      for (let s = 0; s <= ns; s++) { const y = lerp(y0, y1, s / ns), [x, z] = axis(y); P.push([x, y, z, lerp(d.r0 * 0.6, 0.03, s / ns)]); }
      tube(G, P, Math.max(5, sidesT - 2), rectBark, 0, woodAO, woodSway); addLP(P);
    }
    let wsum = 0; for (const [, R] of d.tiers) wsum += R * R;
    const nCards = d.cards * CARD_Q * LEAF_N * 1.25, twigPts = [];
    d.tiers.forEach(([ty, R], ti) => {
      const nb = (LOW ? d.branches - 1 : d.branches) + (ti === d.tiers.length - 1 ? -2 : 0), az0 = r() * 6.28, anchors = [];
      const [ax, az1] = axis(ty);
      for (let b = 0; b < nb; b++) {
        const az = az0 + b / nb * 6.28 + (r() - 0.5) * 0.4, len = R * (0.85 + r() * 0.2);
        const P = limb(ax, ty + (r() - 0.5) * 0.3, az1, az, 1.4 + r() * 0.12, len, d.r0 * 0.36 * (R / d.tiers[0][1]) + 0.025, 0.02, sidesL, (s) => (s > 0.6 ? 0.1 : 0.02), LOW ? 2 : 3, 0.08);
        const e = P[P.length - 1]; anchors.push([e[0], e[1], e[2], 0, 1]);
        for (const tq of [0.45, 0.72]) { const m = along(P, tq); anchors.push([m[0], m[1], m[2], 0, 0.6]); }
        if (!LOW) { // cấp 2: nhánh ngang ngắn chẻ đôi đầu cành (bàng "phân cành kiểu chùa": mỗi cành chẻ 2-3 nhánh ở đầu)
          for (const sg of [-1, 1]) { const Q0 = along(P, 0.62 + r() * 0.2), Q = limb(Q0[0], Q0[1], Q0[2], az + sg * (0.6 + r() * 0.4), 1.35 + r() * 0.15, R * (0.25 + r() * 0.15), Math.max(0.02, Q0[3] * 0.6), TETHER_RMIN, sidesS, 0.06, 2, 0.1); const q = Q[Q.length - 1]; anchors.push([q[0], q[1], q[2], 0, 1]); }
          if (ti < 2) twigPts.push(along(P, 0.5));
        }
      }
      const n = Math.round(nCards * R * R / wsum);
      // tầng lá: thẻ gần NGANG (lá bàng xếp hoa thị phẳng) nhưng pháp tuyến chiếu sáng vẫn cầu ⇒ đáy tầng tối, mặt tầng sáng
      leafCards(ax, ty + 0.35, az1, R, 0.9, anchors, n, d.cardS[0] * LEAF_S, d.cardS[1] * LEAF_S, d.cells, d.edge, { flat: true, edgeF: 0.1, upEdge: true, spread: 1.15 });
    });
    twigCards(twigPts, 0, H * 0.5, 0, d.tiers[0][1], H * 0.5);
  } else if (d.form === 'pollard') {
    // CÂY CẮT CỤT: thân to, 3-5 cành cụt ngóc lên (u sẹo + mặt cắt), chồi non BÚI quanh mặt cắt + dọc cành cụt + dọc thân
    const top = trunk(d.r0, d.r1, d.trunkH);
    const anchors = [], trunkAnch = [];
    for (let s = 0; s < d.stubs; s++) {
      const az = s / d.stubs * 6.28 + r() * 0.8, th = 0.22 + r() * 0.55, len = lerp(d.stubLen[0], d.stubLen[1], r());
      const P = limb(top[0], d.trunkH - r() * 0.7, top[1], az, th, len, d.r1 * 0.72, d.r1 * 0.5, sidesL, 0.05, 2, 0.08);
      const e = P[P.length - 1];
      cutCap(e, az, th);
      for (let q = 0; q < (LOW ? 1 : 3); q++) { const Q = limb(e[0], e[1] - 0.15, e[2], az + (r() - 0.5) * 2.4, 0.15 + r() * 0.5, 0.6 + r() * 1.1, 0.04, 0.018, 3, 0.1, 2, 0.2); const q2 = Q[Q.length - 1]; anchors.push([q2[0], q2[1], q2[2], 0, 1]); }
      anchors.push([e[0], e[1] + 0.2, e[2], 0, 1.2]);
      const m = along(P, 0.5); anchors.push([m[0], m[1] + 0.1, m[2], 0, 0.5]);
    }
    for (let q = 0; q < 4; q++) { const a = r() * 6.28, y = d.trunkH * (0.45 + r() * 0.4), [x, z] = axis(y); trunkAnch.push([x + Math.cos(a) * (d.r0 + 0.2), y, z + Math.sin(a) * (d.r0 + 0.2), 0, 1]); }
    const nC = Math.round((d.shoots * d.stubs + 3) * CARD_Q * 1.4 + 3);
    leafCards(top[0], d.trunkH + 0.4, top[1], d.stubLen[1] + 0.8, 1.6, anchors, nC, d.cardS[0], d.cardS[1], d.cells, null, { spread: 0.75, crossF: 0.1 });
    // chồi bám thân: THÂN (không co/nâng theo tán)
    leafCards(0, d.trunkH * 0.6, 0, d.r0 + 1.2, d.trunkH * 0.5, trunkAnch, Math.round(5 * CARD_Q + 1), d.cardS[0] * 0.8, d.cardS[1] * 0.8, d.cells, null, { spread: 0.45, crossF: 0, crown: false, trunk: true });
  } else if (d.form === 'lopped') {
    // CẮT TRỤI "BỘ XƯƠNG": thân + cành lớn ngóc lên bị cưa cụt (u sẹo), mỗi cành chẻ 2 nhánh cụt, CHỒI BẤT ĐỊNH mọc BÚI DỌC
    // cành lớn/nhánh và quanh mặt cắt (ảnh 028/001/400 — không chỉ "cờ lá" ở mút)
    const top = trunk(d.r0, d.r1, d.trunkH);
    const anchors = [];
    for (let l = 0; l < d.limbs; l++) {
      const az = (l / d.limbs) * Math.PI * 2 + r() * 0.6, th = lerp(d.limbAng[0], d.limbAng[1], r()), len = d.limbLen * (0.72 + r() * 0.45);
      const P = limb(top[0], d.trunkH - r() * 0.6, top[1], az, th, len, d.r1 * 0.74, d.r1 * 0.42, sidesL, 0.05, LOW ? 2 : 3, 0.12);
      const e = P[P.length - 1];
      cutCap(e, az, th);
      const b = along(P, 0.66);
      for (const sg of [-1, 1]) {
        if (sg > 0 && r() < 0.25) continue;
        const az2 = az + sg * (0.45 + r() * 0.4), th2 = clamp(th - 0.12 + (r() - 0.5) * 0.35, 0.12, 1.0), len2 = d.subLen * (0.65 + r() * 0.55);
        const Q = limb(b[0], b[1], b[2], az2, th2, len2, b[3] * 0.72, b[3] * 0.45, sidesS, 0.05, 2, 0.12);
        const q = Q[Q.length - 1]; cutCap(q, az2, th2); anchors.push([q[0], q[1] + 0.15, q[2], 0, 1.2]);
        for (let t = 0; t < (LOW ? 1 : 2); t++) { const T = limb(q[0], q[1] - 0.1, q[2], az2 + (r() - 0.5) * 1.8, 0.2 + r() * 0.5, 0.5 + r() * 0.9, 0.04, 0.018, 3, 0.1, 2, 0.2); const tq = T[T.length - 1]; anchors.push([tq[0], tq[1], tq[2], 0, 1]); }
        { const m = Q[1]; anchors.push([m[0], m[1] + 0.12, m[2], 0, 0.7]); }
      }
      for (const tq of [0.35, 0.55, 0.8]) { const m = along(P, tq); anchors.push([m[0], m[1] + 0.15, m[2], 0, 0.8]); }   // búi chồi dọc cành lớn
      anchors.push([e[0], e[1] + 0.2, e[2], 0, 1.1]);
    }
    const nC = Math.round(d.shoots * CARD_Q * 1.3);
    leafCards(top[0], d.trunkH + d.limbLen * 0.5, top[1], (d.limbLen + d.subLen) * 0.7, d.limbLen * 0.8, anchors, nC, d.cardS[0], d.cardS[1], d.cells, null, { spread: 0.6, crossF: 0.12 });
  } else if (d.form === 'topiary') {
    // W3-G — CÂY CẢNH CẮT TỈA: khối cầu lá dày (balls) hoặc "cây thế" thân cong + đĩa lá phẳng (pads), thẻ lá nhỏ phủ kín mặt
    const bend = d.bend || 0, pts = [];
    G.crown = false;
    const tTop = d.pads ? d.pads[d.pads.length - 1][1] : d.trunkH;
    for (let i = 0; i <= 4; i++) { const t = i / 4, y = -0.2 + t * (tTop + 0.2); pts.push([Math.sin(t * 3.1) * bend * 0.6, y, Math.sin(t * 2.2) * bend * 0.3, lerp(d.r0, d.r1, t)]); }
    tube(G, pts, 6, rectBark, 0, woodAO, () => 0);
    G.crown = true;
    const shells = d.balls ? d.balls.map(([x, y, z, rr]) => [x, y, z, rr, rr * 0.92]) : d.pads.map(([x, y, z, rr]) => [x, y, z, rr, rr * 0.32]);
    let wsum = 0; for (const b of shells) wsum += b[3] * b[3];
    const nAll = Math.round(d.cards * CARD_Q * 1.3);
    for (const [bx, by, bz, rr, ry] of shells) {
      const n = Math.max(4, Math.round(nAll * rr * rr / wsum));
      for (let i = 0; i < n; i++) {
        // Phân bố cả mặt bên/dưới của khối mây; thẻ chỉ trên đĩa bị nhìn nghiêng thành khe trời.
        const u = 1 - 2 * (i + 0.5) / n, a = i * 2.39996323 + r() * 0.35, sq = Math.sqrt(Math.max(0, 1 - u * u));
        const gx = sq * Math.cos(a), gy = u, gz = sq * Math.sin(a);
        const px = bx + gx * rr * 0.9, py = by + gy * ry, pz = bz + gz * rr * 0.9;
        const [nx, ny, nz] = norm3(gx + (r() - 0.5) * 0.5, gy * (d.pads ? 0.65 : 1) + (r() - 0.5) * 0.5 + 0.2, gz + (r() - 0.5) * 0.5);
        const normalAt = (x, y, z) => norm3((x - bx) / (rr * rr), (y - by) / (ry * ry) + 0.15, (z - bz) / (rr * rr));
        const size = lerp(d.cardS[0], d.cardS[1], r()) * CROWN[d.sp][1] * (LOW ? Math.sqrt(1 / CARD_Q) : 1) * (d.pads ? 0.8 : 1);
        const rect = leafCell(d.cells), rot = d.pads ? (r() - 0.5) * 0.4 : r() * 6.283;
        card(G, px, py, pz, nx, ny, nz, size, rect, rot, 2, clamp(0.55 + 0.4 * Math.max(gy, 0) + (r() - 0.5) * 0.1, 0.45, 1.05), norm3(gx, gy + 0.3, gz), 0.12, d.pads ? 1.65 : 1, 0, normalAt);
      }
    }
  } else if (d.form === 'palm') {
    // CAU VUA: thân xám trắng hơi phình + cong nhẹ, bẹ xanh, 17/21 tàu lá cong rủ (mặt cắt chữ V)
    const pr = cellRect(CELL.PALM, 2), trunkR = subRect(pr, 0, 0, 1, 0.76), shaftR = subRect(pr, 0, 0.8, 1, 1);
    const tH2 = d.trunkH, n = LOW ? 4 : 7, pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, y = -0.3 + t * (tH2 + 0.3), [x, z] = axis(y); pts.push([x, y, z, lerp(d.r0, d.r1, t) + Math.sin(Math.min(1, t * 1.3) * Math.PI) * 0.06]); }
    const palmC = () => [1, 1, 1], palmSw = (x, y) => clamp((y - 3) / tH2, 0, 1) ** 2 * 0.35;
    tube(G, pts, LOW ? 6 : 9, trunkR, 0, palmC, palmSw);
    const t0 = pts[n];
    tube(G, [[t0[0], tH2, t0[2], d.r1 * 1.08], [t0[0], tH2 + d.shaft * 0.55, t0[2], d.r1 * 1.16], [t0[0], tH2 + d.shaft, t0[2], d.r1 * 0.8]], LOW ? 6 : 9, shaftR, 0, palmC, palmSw);
    const fr = cellRect(CELL.FROND, 2), bands = [subRect(fr, 0, 0.5, 1, 1), subRect(fr, 0, 0, 1, 0.5)];
    const nF = LOW ? 17 : d.fronds, segs = LOW ? 4 : 6;
    for (let f = 0; f < nF; f++) {
      const az = f / nF * 6.28 + r() * 0.35, e0 = 1.25 - (f % 3) * 0.55 - r() * 0.3, L = d.frondL * (0.85 + r() * 0.25), Wd = d.frondW * 1.3 * (0.85 + r() * 0.3);
      const band = bands[f % 2], old = e0 < 0.3;
      let x = t0[0], y = tH2 + d.shaft * 0.85, z = t0[2], el = e0;
      const sx = -Math.sin(az), sz = Math.cos(az);
      const cc = old ? [1.12, 1.0, 0.68] : [1, 1, 1];
      const rows = [];
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, w = Wd * (0.25 + 0.75 * Math.sin(Math.min(1, t * 1.1 + 0.08) * Math.PI)) * 0.5, dip = w * 0.45;
        const hx = Math.cos(el) * Math.cos(az), hz = Math.cos(el) * Math.sin(az);
        const nl = norm3(hx * 0.6, 1, hz * 0.6), sw = 0.25 + 0.75 * t;
        const u = lerp(band.u0, band.u1, t);
        rows.push([G.v(x + sx * w, y - dip, z + sz * w, nl[0], nl[1], nl[2], u, band.v1, cc[0], cc[1], cc[2], 2, sw),
          G.v(x, y, z, nl[0], nl[1], nl[2], u, (band.v0 + band.v1) / 2, cc[0], cc[1], cc[2], 2, sw),
          G.v(x - sx * w, y - dip, z - sz * w, nl[0], nl[1], nl[2], u, band.v0, cc[0], cc[1], cc[2], 2, sw)]);
        // Cùng đường cong ở mọi tier: bước góc cũ phụ thuộc số segment làm T1 dựng tàu quá thẳng/thưa.
        const mid = (s + 0.5) / segs, stepAngle = e0 - 1.92 * mid - 0.54 * mid * mid, st = L / segs;
        x += Math.cos(stepAngle) * Math.cos(az) * st; y += Math.sin(stepAngle) * st; z += Math.cos(stepAngle) * Math.sin(az) * st;
        const next = (s + 1) / segs; el = e0 - 1.92 * next - 0.54 * next * next;
      }
      for (let s = 0; s < segs; s++) {
        const a = rows[s], b = rows[s + 1];
        G.t(a[0], a[1], b[1]); G.t(a[0], b[1], b[0]); G.t(a[1], a[2], b[2]); G.t(a[1], b[2], b[1]);
      }
    }
  } else if (d.form === 'fan') {
    // CỌ QUẠT: thân nâu xám (bẹ cũ ở phần trên), 19/28 lá quạt trên cuống dài 1-1,5 m toả cầu; lá dưới rủ, ~20 % lá già nâu
    const ftR = cellRect(CELL.FAN_TRUNK, 2), tH2 = d.trunkH, n = LOW ? 3 : 6, pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, y = -0.3 + t * (tH2 + 0.3), [x, z] = axis(y); pts.push([x, y, z, lerp(d.r0 * 1.15, d.r1, t)]); }
    tube(G, pts, LOW ? 6 : 8, ftR, 0, () => [1, 1, 1], (x, y) => clamp((y - 2) / tH2, 0, 1) ** 2 * 0.3);
    const t0 = pts[n]; G.crown = true;
    const fanR = cellRect(CELL.FAN, 2), nLv = LOW ? 19 : d.leaves;
    for (let f = 0; f < nLv; f++) {
      const u = 1 - 2 * (f + 0.5) / nLv, az = f * 2.39996, el = Math.asin(clamp(u * 0.9 + 0.15, -0.85, 0.98));   // hướng cuống (phân bố cầu Fibonacci, lệch lên)
      const old = el < -0.35 && r() < 0.6, L = d.petL * (0.8 + r() * 0.4);
      const dx = Math.cos(el) * Math.cos(az), dy = Math.sin(el), dz = Math.cos(el) * Math.sin(az);
      const ex = t0[0] + dx * L, ey = tH2 + 0.25 + dy * L - (old ? 0.4 : 0), ez = t0[2] + dz * L;
      tube(G, [[t0[0], tH2 + 0.2, t0[2], 0.03], [ex, ey, ez, 0.015]], 3, ftR, 0, () => [0.95, 0.92, 0.8], () => 0.4);
      // phiến quạt: pháp tuyến ~ hướng cuống ngả lên (lá già: rủ dọc), tâm thẻ ở đầu cuống + nửa cạnh
      const [nx, ny, nz] = old ? norm3(dx, -0.2, dz) : norm3(dx * 0.6 + (r() - 0.5) * 0.4, 0.8 + dy * 0.5, dz * 0.6 + (r() - 0.5) * 0.4);
      const sz = d.leafS * (0.85 + r() * 0.3), cc = old ? [1.25, 0.95, 0.55] : [1, 1, 1];
      // khung thẻ: trục "lên" của ô (quạt toả lên từ cuống ở 38 % đáy ô) = hướng cuống chiếu lên mặt thẻ
      _N.set(nx, ny, nz); _B.set(dx, dy - (old ? 0.6 : 0), dz); _B.addScaledVector(_N, -_B.dot(_N)); if (_B.lengthSq() < 1e-4) _B.set(0, 1, 0); _B.normalize(); _T.crossVectors(_B, _N);
      const ccx = ex + _B.x * sz * 0.12, ccy = ey + _B.y * sz * 0.12, ccz = ez + _B.z * sz * 0.12, nl = norm3(dx * 0.7, 0.6 + dy, dz * 0.7), sw = 0.5 + r() * 0.3, base = G.nv;
      for (const [a, b, uu, vv] of [[-1, -1, fanR.u0, fanR.v0], [1, -1, fanR.u1, fanR.v0], [1, 1, fanR.u1, fanR.v1], [-1, 1, fanR.u0, fanR.v1]])
        G.v(ccx + (_T.x * a + _B.x * b) * sz * 0.5, ccy + (_T.y * a + _B.y * b) * sz * 0.5, ccz + (_T.z * a + _B.z * b) * sz * 0.5, nl[0], nl[1], nl[2], uu, vv, cc[0], cc[1], cc[2], 2, sw);
      for (let q = base; q < base + 4; q++) { G.pv[q * 3] = ccx - G.p[q * 3]; G.pv[q * 3 + 1] = ccy - G.p[q * 3 + 1]; G.pv[q * 3 + 2] = ccz - G.p[q * 3 + 2]; }
      G.t(base, base + 1, base + 2); G.t(base, base + 2, base + 3);
    }
  }
  const fork = d.form === 'palm' || d.form === 'fan' ? Infinity : d.form === 'tier' ? d.tiers[0][0] - 0.3 : d.form === 'pollard' || d.form === 'lopped' ? d.trunkH - 0.7
    : d.form === 'topiary' ? Infinity : tH;
  const geo = G.build(fork);
  // số đo kit (đơn vị kit) cho phép biến hình từng cây (buildTrees): base = mép dưới TÁN (phân vị 8% cao độ đỉnh thẻ lá),
  // top = ngọn, fork = chạc; rad = bán kính tán THẤY ĐƯỢC (phân vị 85% khoảng cách ngang đỉnh lá tới trục thân);
  // radMax = bán kính ngang LỚN NHẤT mọi đỉnh trên mặt đất (khung nướng impostor)
  const ly = [], lr = []; let top = 0, radMax = 0.5;
  for (let i = 0; i < G.nv; i++) { const y = G.p[i * 3 + 1], h = Math.hypot(G.p[i * 3], G.p[i * 3 + 2]); if (y > top) top = y; if (y > 0 && h > radMax) radMax = h; if (G.k[i] >= 2 && G.k[i] < 3) { ly.push(y); lr.push(h); } }
  ly.sort((a, b) => a - b); lr.sort((a, b) => a - b);
  const base = ly.length ? ly[Math.floor(ly.length * 0.08)] : tH, rad = lr.length ? lr[Math.floor(lr.length * 0.85)] : kitR(d);
  // skel: đoạn GỖ [ax,ay,az,ar,aHt, bx,by,bz,br,bHt] (bán kính kit; aHt như thuộc tính shader: tán 3, thân 0..1) — chỉ cho
  // probe thẻ "bay" sau biến hình instance (tools/qa/treeprobe.mjs); vài chục KB/kit
  const spanS = Math.max(0.5, fork - WASH_TOP);
  for (let i = 0; i < skel.length; i += 5) skel[i + 4] = skel[i + 4] ? 3 : !Number.isFinite(fork) ? 0 : clamp((skel[i + 1] - WASH_TOP) / spanS, 0, 1);
  return { geo, def: d, R: kitR(d), tris: G.i.length / 3, base, top, fork, rad, radMax, skel: new Float32Array(skel) };
}

// =====================================================================================================
// 3) HÀNG ĐỢI TRỒNG + CHỌN LOÀI theo pano / vùng
// =====================================================================================================
const Q = [];                          // cây đã xếp hàng
let _palmEv = 0;                       // W6-D: cau đổi thành cây bóng mát vì ảnh thật không thấy cau (QA)
const _trunkGrid = new Map();          // ô 4 m → [x,z] (chống trồng chồng)
const tkey = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
function addTrunk(x, z) { const k = tkey(x, z); let a = _trunkGrid.get(k); if (!a) _trunkGrid.set(k, (a = [])); a.push(x, z); }
export function trunkNear(x, z, r) {
  const r2 = r * r, i0 = Math.floor((x - r) / 4), i1 = Math.floor((x + r) / 4), j0 = Math.floor((z - r) / 4), j1 = Math.floor((z + r) / 4);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const a = _trunkGrid.get(i * 100003 + j); if (!a) continue;
    for (let q = 0; q < a.length; q += 2) if ((a[q] - x) ** 2 + (a[q + 1] - z) ** 2 < r2) return true;
  }
  return false;
}
// Đ3-W5-C (phản biện): có gốc cây nào trong HÌNH VUÔNG nửa cạnh h (trục ux,uz / pháp tuyến) quanh (x,z)? — tán ô vuông hiên quán
// 2,15-2,5 m không được bị thân cây xuyên (props/streetlife: dù vuông v4)
export function trunkInSq(x, z, ux, uz, h) {
  const r = h * 1.42, i0 = Math.floor((x - r) / 4), i1 = Math.floor((x + r) / 4), j0 = Math.floor((z - r) / 4), j1 = Math.floor((z + r) / 4);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const a = _trunkGrid.get(i * 100003 + j); if (!a) continue;
    for (let q = 0; q < a.length; q += 2) { const dx = a[q] - x, dz = a[q + 1] - z; if (Math.abs(dx * ux + dz * uz) < h && Math.abs(dz * ux - dx * uz) < h) return true; }
  }
  return false;
}
// kind: tên loài | 'shade' | 'street' | 'park'. o: {h (cao m), r (bán kính tán m), bloom (BỎ từ W2-B: hoa theo LỊCH), wash (0/1), pit (0 không,
// 1 ô vuông), hero (biến thể GLB 0..2), yaw, variant (chỉ số kit trong loài), sz (hệ số cỡ theo cấp phố), full (độ kín tán 0..1),
// median (1 = cây dải phân cách, miễn kiểm lòng đường), exact (1 = giữ ĐÚNG loài/dáng: bỏ qua luật bằng chứng W3-G — đổi
// loài cau/non/TOPI, cắt cụt/LOP, vòm cây, nghiêng kè hồ; dùng cho cây trồng CỐ Ý như cây non chống cọc dải dạo ven sông)}
export function plant(kind, x, z, o = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  Q.push({ kind, x, z, o });
  addTrunk(x, z);
  return true;
}
export function plantLocal(parent, lx, lz, kind, o = {}) { Q.push({ kind, parent, lx, lz, o }); return true; }

// ---- camera 551 pano (js/panoclear.js): không trồng/dời cây trong r m quanh điểm chụp (lưới 8 m, dựng 1 lần) ----
// PANO_CLEAR 4,5 m: camera pano thật đứng trên LÒNG ĐƯỜNG (xe chụp đi giữa làn) → quanh nó không có gốc cây; trước 3 m
// thì 68 camera có cây < 4 m, tán bàng/xà cừ che kín nửa trên khung (pano_019/008). Áp cho MỌI cây trừ dải phân cách
// (o.median).
// Đợt 3 W3-A (AUDIT3 FP-1.6 CAMOBS: thân cây 2-4 m trước ống kính pano_010/033): 4,5 → 6 m. Pano chụp 8 hướng → nón ±45°
// của 4 hướng chấm = MỌI hướng ⇒ bán kính. Lề phố nay rộng theo phố thật (xsection theo way) nên hố cây đa số ≥ 6 m khỏi
// camera giữa lòng — chỉ cây sát camera lệch làn/miệng ngõ bị bỏ.
const PANO_CLEAR = 6;

// Hồ Sen pano_320, reviewed in J5 (03/11/2026): the photographed junction and
// road approaches are nearly treeless. Local x/z metres; each segment is
// [ax, az, bx, bz], with an 18 m clearance on either side. The bounds clip the
// mask to the surveyed approaches, preserving the two sites at z~1038 and
// pano_322 (z=986.1). panoBlocked shares this rule across street/lane/yard/cell trees.
const HOSEN_NO_TREE = {
  bounds: { x0: -100, x1: 55, z0: 1018, z1: 1155 },
  clearanceM: 18,
  segments: [
    [-33, 1069, 13, 1065],
    [13, 1065, 56, 1053],
    [-20, 1146, -75, 1062],
  ],
};
function nearHosenNoTree(x, z) {
  const { bounds, clearanceM, segments } = HOSEN_NO_TREE;
  if (z < bounds.z0 || z > bounds.z1 || x < bounds.x0 || x > bounds.x1) return false;
  for (const [ax, az, bx, bz] of segments) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 <= clearanceM ** 2) return true;
  }
  return false;
}
// HERO GLB (W2-B): chỉ là "tủ kính" quanh Nhà hát (≤ HERO_SHOW_R) — "thành phố hoa phượng đỏ" — và mỗi lúc chỉ vẽ
// HERO_MAX cây GLB gần camera nhất trong HERO_R (trước: 57 hero cả dải trung tâm, ≤ 8 cùng lúc → 1,19 M tam giác)
const OPERA = LM_CENTROID.opera, HERO_SHOW_R = 120, HERO_MAX = 3;
let _PG = null;
function nearPano(x, z, r) {
  if (!_PG) { _PG = new Map(); for (const [px, pz] of PANO_CAM) { const k = Math.floor(px / 8) * 100003 + Math.floor(pz / 8); let a = _PG.get(k); if (!a) _PG.set(k, (a = [])); a.push(px, pz); } }
  const ci = Math.floor(x / 8), cj = Math.floor(z / 8);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const a = _PG.get(i * 100003 + j); if (!a) continue; for (let q = 0; q < a.length; q += 2) if ((a[q] - x) ** 2 + (a[q + 1] - z) ** 2 < r * r) return true; }
  return false;
}
// ---- Đợt 7 phần còn lại (22/10/2026): CÂY SÁT CAMERA THEO ẢNH thay luật chặn MÙ PANO_CLEAR. Ảnh thật hay có 1–2 cây cách camera
// 2–6 m (camera xe Google đi sát làn ngoài, phố r/t hẹp: dải hố cây chỉ cách tim 3,3–4,5 m) — luật 6 m xoá sạch các cây đó (lỗi nặng
// nhất của phần cây, SO_TAY §1 22/10). Nay trong PANO_CLEAR chỉ trồng khi: mọi camera PANO_CAM trong 6 m là camera ĐÃ ĐỌC ẢNH và
// viewev.evNearTreeOk đạt (gốc ≥ 2,5 m; không trong ±9° tia giữa của 8 hướng chụp trừ khi ảnh hướng đó có cây gần phủ giữa khung;
// có view thấy gốc trong ±42° với NHÓM CÂY GẦN phủ góc ±8° và đủ rộng góc cho cây ở khoảng cách đó). Ngoài 6 m: như cũ.
const _PB = new Map(), _pbStat = {};
function panoBlocked(x, z) {
  if (nearHosenNoTree(x, z)) return true;
  if (!nearPano(x, z, PANO_CLEAR)) return false;
  const k = Math.round(x * 4) * 1e6 + Math.round(z * 4);
  let b = _PB.get(k);
  if (b === undefined) {
    let why = 'ok';
    if (!HAS_VIEW_EV) why = 'noev';
    else {
      const ci = Math.floor(x / 8), cj = Math.floor(z / 8), r2 = PANO_CLEAR * PANO_CLEAR;
      for (let i = ci - 1; i <= ci + 1 && why === 'ok'; i++) for (let j = cj - 1; j <= cj + 1 && why === 'ok'; j++) {
        const a = _PG.get(i * 100003 + j); if (!a) continue;
        for (let q = 0; q < a.length; q += 2) if ((a[q] - x) ** 2 + (a[q + 1] - z) ** 2 < r2 && !evCamAt(a[q], a[q + 1], 0.6)) { why = 'unread'; break; }
      }
      if (why === 'ok') { const e = evNearTreeOk(x, z, PANO_CLEAR); if (!e.ok) why = e.why; }
    }
    b = why !== 'ok'; _PB.set(k, b); _pbStat[why] = (_pbStat[why] || 0) + 1;
  }
  return b;
}
// ---- CHỖ ĐẶT HERO GLB (tủ kính phượng đỏ quanh Nhà hát, luôn nở) — không được chắn khung pano thật. Review W2-B:
// pano_055_h000 (std) có 3 vòm đỏ 25-49 m GIỮA khung che lối vào Nhà hát (pano thật 10/2024: xanh, cây tỉa/cây non).
// Pano thật chụp 8 hướng (h000..h315) ⇒ "nón ±45° của hướng chụp" = mọi hướng ⇒ luật: (1) cách MỌI camera pano
// ≥ HERO_PANO_MIN (vòm 6-7 m ở ≥ 45 m chỉ ~1/6 khung, không còn "chiếm giữa khung"; 50 m thì vùng ≤ 120 m quanh
// Nhà hát gần như chỉ còn dải z < −70 — pano dày đặc); (2) ngoài NÊM NHÌN tới đa giác Nhà hát (+ bán kính tán) từ mọi camera
// pano ≤ HERO_VIEW_R quanh Nhà hát + camera spawn (0, 72) — không che mặt Nhà hát từ chỗ có ảnh thật (pano xa hơn:
// Nhà hát nhỏ, nêm từ mọi phía phủ kín cả vùng). Thay HERO_PANO_CLEAR 12 m cũ (nearPano chỉ dò ±1 ô 8 m — r 12 m sót).
const HERO_PANO_MIN = 45, HERO_CROWN_R = 7, HERO_VIEW_R = 160;
let _HV = null;
function heroSpotOk(x, z) {
  if (!_HV) {
    const OP = LM_POLY.opera; _HV = [];
    const views = PANO_CAM.map(([px, pz]) => [px, pz, true]).filter(([px, pz]) => Math.hypot(px - OPERA[0], pz - OPERA[1]) < HERO_VIEW_R);
    views.push([0, 72, false]);
    for (const [px, pz, pano] of views) {
      const dir = Math.atan2(OPERA[0] - px, OPERA[1] - pz);
      let a0 = 1e9, a1 = -1e9, dn = 1e9;
      for (const [vx, vz] of OP) {
        let a = Math.atan2(vx - px, vz - pz) - dir; a = Math.atan2(Math.sin(a), Math.cos(a));
        a0 = Math.min(a0, a); a1 = Math.max(a1, a); dn = Math.min(dn, Math.hypot(vx - px, vz - pz));
      }
      _HV.push({ x: px, z: pz, pano, dir, a0, a1, dn });
    }
  }
  for (const [px, pz] of PANO_CAM) if ((px - x) ** 2 + (pz - z) ** 2 < HERO_PANO_MIN * HERO_PANO_MIN) return false;
  for (const v of _HV) {
    const dx = x - v.x, dz = z - v.z, d = Math.hypot(dx, dz);
    if (d > v.dn + HERO_CROWN_R || d < 1) continue;            // sau lưng mặt Nhà hát gần nhất → không che
    let a = Math.atan2(dx, dz) - v.dir; a = Math.atan2(Math.sin(a), Math.cos(a));
    const hw = Math.atan2(HERO_CROWN_R, d);
    if (a + hw > v.a0 && a - hw < v.a1) return false;
  }
  return true;
}
// ---- tra pano gần nhất (≤ 60 m) ----
const VG = new Map(), VCELL = 60;
for (let i = 0; i < PANO_VEG.length; i += PANO_VEG_STRIDE) {
  const x = PANO_VEG[i] / 10, z = PANO_VEG[i + 1] / 10, k = Math.floor(x / VCELL) * 100003 + Math.floor(z / VCELL);
  let a = VG.get(k); if (!a) VG.set(k, (a = [])); a.push(i);
}
function panoVeg(x, z, rMax = 60) {
  let best = -1, bd = rMax * rMax;
  const ci = Math.floor(x / VCELL), cj = Math.floor(z / VCELL);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const a = VG.get(i * 100003 + j); if (!a) continue;
    for (const o of a) { const d = (PANO_VEG[o] / 10 - x) ** 2 + (PANO_VEG[o + 1] / 10 - z) ** 2; if (d < bd) { bd = d; best = o; } }
  }
  return best;    // chỉ số trong PANO_VEG hoặc −1
}
// dải vườn hoa trung tâm (hồ Tam Bạc → Nhà hát → THĐ/QT → Tố Hữu): phượng là chủ đạo
const CENTRAL = [[-600, 230], [-400, 195], [-127, 142], [0, 60], [132, 70], [312, -25], [482, -155], [637, -335], [709, -669]];
function distPolyline(x, z, P) {
  let b = 1e9;
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - ax - t * dx, z - az - t * dz); if (d < b) b = d;
  }
  return b;
}
let _ctx = {};     // hàm vùng (lakeSD, hdTreeBelt) — đặt ở plantStreetTrees/buildTrees
// ---- W3-G: BẰNG CHỨNG THEO ĐOẠN PHỐ — pano đứng TRÊN CHÍNH phố đó (cách tim ≤ nửa lòng + 9 m) và ≤ 50 m dọc phố thắng
// pano gần nhất theo đường chim bay (pano ở nút giao/phố ngang từng áp mô tả của phố khác cho cả đoạn — AUDIT3 FP-7 "per
// 30 m segment"). Dựng lười khi roadIndex đã có (plantStreetTrees).
let _PR = null;
function panosOnRoad() {
  if (_PR || !_ri) return _PR;
  _PR = new Map();
  const { sg, SC, segs, segD } = _ri;
  for (let o = 0; o < PANO_VEG.length; o += PANO_VEG_STRIDE) {
    const x = PANO_VEG[o] / 10, z = PANO_VEG[o + 1] / 10, seen = new Set();
    for (let i = Math.floor(x / SC) - 1; i <= Math.floor(x / SC) + 1; i++) for (let j = Math.floor(z / SC) - 1; j <= Math.floor(z / SC) + 1; j++) {
      const a = sg.get(i * 100003 + j); if (!a) continue;
      for (const id of a) { const sgm = segs[id]; if (seen.has(sgm.ri) || !'pstr'.includes(sgm.c)) continue; if (segD(x, z, sgm) < sgm.hw + 9) { seen.add(sgm.ri); let L = _PR.get(sgm.ri); if (!L) _PR.set(sgm.ri, (L = [])); L.push(o); } }
    }
  }
  return _PR;
}
function panoOnRoad(x, z, ri, rMax = 50) {
  const PR = panosOnRoad(); if (!PR) return -1;
  const L = PR.get(ri); if (!L) return -1;
  let best = -1, bd = rMax * rMax;
  for (const o of L) { const d = (PANO_VEG[o] / 10 - x) ** 2 + (PANO_VEG[o + 1] / 10 - z) ** 2; if (d < bd) { bd = d; best = o; } }
  return best;
}
// max một trường (k) của các pano trong bán kính r — cờ vùng (cây dải phân cách/công viên cắt trụi, cây cảnh đảo giao thông)
function panoMax(x, z, k, r) {
  let m = 0; const ci = Math.floor(x / VCELL), cj = Math.floor(z / VCELL), r2 = r * r;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const a = VG.get(i * 100003 + j); if (!a) continue;
    for (const o of a) if (PANO_VEG[o + k] > m && (PANO_VEG[o] / 10 - x) ** 2 + (PANO_VEG[o + 1] / 10 - z) ** 2 < r2) m = PANO_VEG[o + k];
  }
  return m;
}
// trọng số loài [xacu, bang, phuong, sau, banglang, cau, -, da]; + tỉ lệ cắt cụt / cây non / mật độ / quét vôi
// ri: chỉ số ROADS_DT của cây vỉa hè (bằng chứng theo đoạn phố); park: cây dải phân cách/công viên/vườn hoa (cắt cụt theo
// ngữ cảnh polP — pano_001: cây ven phố tán xanh, cây dải trung tâm cắt trụi)
function vegAt(x, z, ri = -1, park = false) {
  // W3-G: gốc quét vôi mặc định 0,55 → 0,35 (AUDIT3 TREEFORM 262/005/056 "thân quá to/quá trắng"; pano nói rõ → 0,9)
  let w, pollard, young = 0.04, dens = 2, wash = 0.35, pano = false, cauRaw = 0, near = false, thin = 0, polLvl = 0, zoneCut;
  let tunnel = 0, palm = 0, lean = 0;
  // zoneCut (W2-B): tỉ lệ cây TỈA TRƠ (thân cao, tán nhỏ thưa) nơi không có pano ≤ 60 m — dải trung tâm/ven hồ/Hoàng
  // Diệu bị tỉa nặng sau bão Yagi (pano_001/007/055: "cắt tỉa trơ cành", "tán thưa")
  if (_ctx.hdTreeBelt && _ctx.hdTreeBelt(x, z)) { w = [1, 0.3, 0, 0.1, 0, 0, 0, 0]; pollard = 0.6; zoneCut = 0.55; }
  else if (_ctx.lakeSD && _ctx.lakeSD(x, z) < 45) { w = [0.42, 0.3, 0.12, 0.1, 0.04, 0, 0, 0.02]; pollard = 0.18; zoneCut = 0.5; }
  else if (distPolyline(x, z, CENTRAL) < 110) { w = [0.3, 0.14, 0.42, 0.05, 0.05, 0.04, 0, 0]; pollard = 0.15; zoneCut = 0.5; }
  else { w = [0.36, 0.26, 0.2, 0.09, 0.05, 0.02, 0, 0]; pollard = 0.12; zoneCut = 0.15; }
  const pr = ri >= 0 ? panoOnRoad(x, z, ri) : -1, pi = pr >= 0 ? pr : panoVeg(x, z);
  if (pi >= 0) {
    const V = PANO_VEG, o = pi + 2;
    const wp = [V[o], V[o + 1], V[o + 2], V[o + 3], V[o + 4], V[o + 5] * 0.7, 0, V[o + 6] * 0.3];
    // W3-G phiên 4: "hàng cây tán lớn/bóng mát … và cau/cọ" (cây CHUNG + chỉ cau đích danh — 51 pano): cây chung cũng là bằng
    // chứng → trọng số = trọng số cau, chia cho xà cừ/bàng/phượng/sấu theo vùng ⇒ cau ~30% (trước 70%: quanh pano_225 33/57 cây là
    // cau, ảnh thật 223-226 chỉ vài cây cau giữa hàng cây bóng mát; 340 "rợp bóng … cây cọ"). Trừ pano "chỉ cau" (palm 2, đầu cầu 074)
    // (review: palm 3 = "cau DẪN ĐẦU, cây bóng mát nêu sau" — Hồ Sen 320/322, HVT 217/218/220 — cây chung nặng 0,5 × cau ⇒ cau ~45%)
    if (V[o + 11] && V[o + 5] > 0 && !(wp[0] + wp[1] + wp[2] + wp[3] + wp[4] + wp[7]) && V[pi + 19] !== 2) {
      const zs = w[0] + w[1] + w[2] + w[3], gk = V[pi + 19] === 3 ? 0.5 : 1;
      for (let i = 0; i < 4; i++) wp[i] = gk * V[o + 5] * w[i] / zs;
    }
    const sp = wp.reduce((a, b) => a + b, 0), sz = w.reduce((a, b) => a + b, 0);
    near = true; cauRaw = V[o + 5];
    if (sp > 0) { w = w.map((v, i) => 0.3 * v / sz + 0.7 * wp[i] / sp); pano = true; }
    // W3-G: mức cắt cụt THEO NGỮ CẢNH: cây vỉa hè = polS của pano (theo đoạn phố); cây dải phân cách/công viên = max polP
    // các pano ≤ 60 m (mô tả "dải vườn hoa … cắt trụi" nói cả dải trong khung nhìn; + polS của pano rất gần ≤ 25 m — câu mơ hồ "hàng cây lớn cắt tỉa trơ cành" ở quảng trường)
    const dn = Math.hypot(V[pi] / 10 - x, V[pi + 1] / 10 - z);
    const lvl = park ? Math.max(panoMax(x, z, 16, 60), dn < 25 ? V[pi + 15] : 0) : V[pi + 15];
    // "một số/vài cây" (3) → 19%, (5) → 45%, "hàng cây/nhiều cây cắt trụi" (7) → 71% (W2-B: 18/40/62%) — pano 10/2024 sau
    // bão Yagi: dải trung tâm (pano_001_h090) gần như TOÀN BỘ trơ cành
    // Cây DẢI/VƯỜN mức 7 ("cả dải cắt trụi") → 90%: ảnh 001_h090/400_h270/225 gần như không còn cây tán đầy trong dải (phiên 3)
    pollard = lvl ? (park && lvl >= 7 ? 0.9 : clamp(-0.2 + lvl * 0.13, 0, 0.8)) : pollard * 0.6;
    polLvl = lvl;
    // W3-G: "HÀNG cây non/mới trồng" (6) → 80% cây non chống cọc (pano_304 nút HVT, kè sông 299/294 sau bão Yagi), "cây non"
    // lẻ (3) → 25% (W2-B: 36% / 18%)
    young = V[o + 8] >= 6 ? 0.8 : V[o + 8] ? 0.38 : 0.03;   // W4-B: "cây non" lẻ 0,25 → 0,38 (ảnh 345/055/249: cây trồng bù sau bão chen giữa hàng)
    dens = V[o + 9];
    if (V[o + 10]) wash = 0.72;   // Đợt 7: 0,9 → 0,72 — ảnh thật: ngay phố quét vôi vẫn có cây không vôi/vôi đã bong
    thin = V[o + 12] || (lvl >= 5 ? 1 : 0);   // tán thưa / trụi lá — hoặc vùng cắt cụt nặng (cây còn lại cũng xơ xác)
    tunnel = V[pi + 17]; palm = V[pi + 19]; lean = V[pi + 20];
  }
  return { w, pollard, young, dens, wash, pano, cauRaw, near, thin, polLvl, zoneCut, tunnel, palm, lean };
}
// cây GIÁP vườn hoa/công viên (đa giác PARKS = claim 'park') trong ~12 m — hè PHÍA vườn, hàng cây viền vườn (8 hướng × 4/8/12 m).
// Đa giác PARKS lùi vào trong so với mép vườn thật: hố cây hè phía vườn cách mép đa giác 7-11,5 m (đo phiên 3: 001 7,0-7,6 m,
// 400 11,3-11,5 m — 8 m/8 hướng chỉ với tới ~7,4 m nên bàng hè phía dải 001 còn tán đầy); hè BÊN KIA phố p/s ≥ ~17 m.
const PK = ['park'], PKD = [];
for (const rr of [4, 8, 12]) for (let q = 0; q < 8; q++) PKD.push([Math.cos(q * Math.PI / 4) * rr, Math.sin(q * Math.PI / 4) * rr]);
function nearParkEdge(x, z) { for (const [dx, dz] of PKD) if (claimAt(x + dx, z + dz, PK)) return true; return false; }
// cau/cọ KHÔNG có bằng chứng: pano gần nhất (≤ 35 m) mô tả cây mà không nhắc cau/cọ và KHÔNG pano nào ≤ 50 m nhắc cau/cọ
// (AUDIT3 TREEFORM: cau "mọc" ở 046 Bảo tàng/056 quảng trường Nhà hát/441 Bến Bính — pano thật không có)
function palmUnseen(x, z) {
  const pi = panoVeg(x, z, 35);
  if (pi < 0 || PANO_VEG[pi + 19] !== 1) return false;
  return !panoMax(x, z, 7, 50) && panoMax(x, z, 19, 50) < 2;
}
function pickW(w, h) {
  let s = 0; for (const v of w) s += v;
  let t = h * s;
  for (let i = 0; i < w.length; i++) { t -= w[i]; if (t <= 0 && w[i] > 0) return i; }
  for (let i = w.length - 1; i >= 0; i--) if (w[i] > 0) return i;
  return 0;
}
// loài cây CẮT theo mức bằng chứng: mức ≥ 5 → phần lớn "bộ xương" cắt trụi (LOP), còn lại cắt cụt ngọn (CATCUT)
// Đ3-W5-C: mức 7 ("cả dải/hàng cây cắt trụi" — 152/225/400) → 50% "bộ xương" LOP / 50% gốc cưa cụt CATCUT (có kit "cột" thân to)
//   — ảnh thật dải Trần Phú/Hoàng Diệu: đa số là gốc thân to cành cưa NGẮN, ít cây còn cành chẻ dài
const cutSpecies = (x, z, lvl) => (lvl >= 5 && hxz(x, z, 64) < (lvl >= 7 ? 0.5 : 0.72) ? SP.LOP : SP.CATCUT);
// loài cụ thể cho 1 cây: mode 'street' (hè phố: cau chỉ khi pano nói rõ "hàng cau") | 'park' (công viên/vườn hoa:
// cau theo pano) | 'shade' (cây bóng mát — không phượng/cau/bằng lăng)
function resolveSpecies(x, z, mode, ri = -1, park = false) {
  const V = vegAt(x, z, ri, park || mode === 'park');
  const w = V.w.slice(); w[6] = 0;
  if (mode === 'shade') { w[2] = 0; w[4] = 0; w[5] = 0; w[7] = 0; if (!(w[0] + w[1] + w[3] > 0)) { w[0] = 0.5; w[1] = 0.35; w[3] = 0.15; } }
  else if (mode === 'park') { w[7] = 0; if (V.cauRaw >= 3) w[5] = Math.max(w[5], 0.15); }
  else { w[7] = 0; if (V.cauRaw < 7) w[5] = 0; }   // cau dọc phố chỉ khi pano nói rõ; đa chỉ trồng đích danh
  let sp = pickW(w, hxz(x, z, 3));
  // W3-G: đầu cầu "chỉ cau/cọ" (pano_074) → hàng cau
  if (mode === 'street' && V.palm === 2) sp = SP.CAU;
  const hp = hxz(x, z, 5), hy = hxz(x, z, 6);
  if (sp !== SP.CAU && hp < V.pollard) sp = cutSpecies(x, z, V.polLvl);
  else if (sp !== SP.CAU && hy < V.young) sp = SP.NON;
  return { sp, V };
}
// Đợt 6 W6-D: loài từ NHÓM cây ảnh thật (js/view_evidence.js TREE_SP) → loài kit. Cây tán xanh chung / tre / thông / khác → cây
// bóng mát theo vùng+pano (xà cừ/bàng/sấu — không phượng/cau); gốc cắt cụt → LOP/CATCUT theo mức cắt pano (≥ 5); cây non chống cọc
// → NON; cau/cọ chỉ khi ẢNH thấy cau đúng góc đó.
// EV_TREE_K: hệ số bù số cây đặt được ÷ số ảnh đếm (đo bằng tools/qa/life_count.mjs trên 32 pano — xem KNOWLEDGE §10 W6-D)
const EV_TREE_K = 1.4;
const EV_SP = [-1, SP.SAU, SP.BANG, SP.PHUONG, SP.CAU, -2, SP.NON, -1, -1, -1, -1];
function evSpecies(E, x, z, ri, V) {
  const m = E.sp >= 0 ? EV_SP[E.sp] : -1;
  if (m === -2) return cutSpecies(x, z, Math.max(5, V.polLvl));
  if (m >= 0) return m;
  return resolveSpecies(x, z, 'shade', ri).sp;
}

// =====================================================================================================
// 4) TRỒNG THEO DỮ LIỆU dọc phố (thay vòng 46 m cũ + cây xà cừ 2 bên đại lộ cap 170)
// =====================================================================================================
const MARGIN = { p: 1.3, s: 1.2, t: 1.0, r: 0.9, w: 0.5, h: 0.7 };
let _fp = null, _fpD = null;
function footprints(ctx) {
  if (ctx.fpGrid) return ctx.fpGrid;
  if (!_fp) { _fpD = rbData(); _fp = rbGrid(); }   // W2-F: giải mã 1 lần dùng chung (rbdata.js)
  return _fp;
}
// dữ liệu đỉnh footprint đi cùng lưới (ctx.fpData = world.rbData, D.dead đã đánh) — cần cho khoảng cách tới mặt tiền
let _fpWarn = false;
function footprintData(ctx) {
  if (ctx.fpGrid) {
    if (!ctx.fpData && !_fpWarn) { _fpWarn = true; console.warn('[trees] fpGrid không kèm fpData → TẮT khoảng cách mặt tiền (facadeFit)'); }
    return ctx.fpData || null;
  }
  footprints(ctx);
  return _fpD;
}
// ---- lưới đoạn đường dùng chung (mọi cấp, kể cả ngõ h): ô 16 m, mỗi đoạn chèn vào mọi ô trong bbox + (nửa lòng + 3 m) ----
let _ri = null;
export function roadIndex(ROADS_DT, R = 1600) {
  if (_ri && _ri.src === ROADS_DT) return _ri;
  _PR = null;   // bản đồ pano→đoạn phố (panosOnRoad) gắn với chỉ số đoạn của _ri cũ
  const SC = 16, sg = new Map(), segs = [];
  ROADS_DT.forEach((rd, ri) => {
    for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1];
      if (Math.min(Math.hypot(ax, az), Math.hypot(bx, bz)) > R + 80) continue;
      const hw = roadHW(rd), s = { ax, az, bx, bz, ri, si: i, hw, c: rd.c, w: rd.w, sw: rd.sw, m: MARGIN[rd.c] ?? 0.8 };   // W3-A: lòng riêng từng phố
      const pad = hw + 3, id = segs.length; segs.push(s);
      for (let gi = Math.floor((Math.min(ax, bx) - pad) / SC); gi <= Math.floor((Math.max(ax, bx) + pad) / SC); gi++)
        for (let gj = Math.floor((Math.min(az, bz) - pad) / SC); gj <= Math.floor((Math.max(az, bz) + pad) / SC); gj++) {
          const k = gi * 100003 + gj; let a = sg.get(k); if (!a) sg.set(k, (a = [])); a.push(id);
        }
    }
  });
  const segD = (x, z, s) => { const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1; let t = ((x - s.ax) * dx + (z - s.az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - s.ax - t * dx, z - s.az - t * dz); };
  // điểm nằm trong lòng đường (nửa lòng + extra ≤ 3 m) của bất kỳ đoạn nào (bỏ qua các cấp trong `skip`, vd 'wh')
  const nearRoad = (x, z, extra = 0, skip = '') => {
    const a = sg.get(Math.floor(x / SC) * 100003 + Math.floor(z / SC)); if (!a) return false;
    for (const id of a) { const s = segs[id]; if (skip.includes(s.c)) continue; if (segD(x, z, s) < s.hw + extra) return true; }
    return false;
  };
  _ri = { src: ROADS_DT, SC, sg, segs, segD, nearRoad };
  return _ri;
}
// ---- W3-G: CÂY HERO ĐÍCH DANH theo ảnh pano thật (AUDIT3 FP-7 mục 5): toạ độ camera pano (audit_enriched X,Z), hướng
// chụp h (độ la bàn), d = mét dọc hướng nhìn, lat = mét ngang (+ trái / − phải khi nhìn theo h) — đo trên ảnh SV 1912 px
// (FOV ngang ~98°, f ≈ 831 px, camera ~2,5 m: góc ngang = atan(dx/831), xa = 2,5/tan(góc cúi tới gốc)).
//   088 h180: đa/si cổ thụ rễ phụ buông trên vỉa hè TRÁI (Lương Khánh Thiện), gốc ~5° trái, ~16 m
//   400 h180: đa cổ thụ ở góc phố, vỉa hè PHẢI (Trần Phú), gốc ~21° phải, ~20 m (tán trùm nửa trái khung h270)
//   001 h180: me tây (rain tree) tán dù rất rộng ở góc nút giao bên PHẢI, gốc ~18° phải, ~22 m
const HERO_SPOTS = [
  { cam: [854, -201.6], h: 180, d: 16.4, lat: 1.5, kind: 'da', H: 14, R: 8.5 },      // gốc −5,2°, cúi 8,6° → 16,5 m
  { cam: [295.8, 39.4], h: 180, d: 18.7, lat: -7.2, kind: 'da', H: 15, R: 9.5 },   // gốc +21°, ~20 m
  { cam: [-211.7, 114.1], h: 180, d: 21, lat: -6.7, kind: 'me', H: 16.5, R: 10 },    // gốc +18°, ~22 m
];
// chỗ đặt: phố/nhà trong game không khớp hẳn ảnh (088: dãy nhà trái cách camera 7-10 m — thật là bãi trống; 400: điểm đo
// rơi vào KHE SAU một nhà → gốc "trống" nhưng camera không thấy — phiên 3 dò tia footprint: nhà #24545 chắn ở 13 m).
// → tìm trong nón ±12° quanh hướng đo, cự ly 6..(đo + 8) m, điểm (a) TRỐNG (không lòng đường — gốc cách mép ≥ 2,2 m vì rễ
// phụ đa ≤ ~1,9 m —, không nhà, không camera pano 6 m, không nước) và (b) THẤY ĐƯỢC từ camera pano (đoạn camera → gốc
// không cắt footprint nhà nào, bước 0,5 m); chọn điểm GẦN điểm đo nhất. Không có → bỏ (cảnh báo).
// Trả [[x, z, bán kính cấm cây khác]] cho hàng cây vỉa hè.
const HERO_OCC_W = 1.0;
let _heroDbg = [];
function plantHeroSpots(ctx, RI, fp, inLM, BLOCK) {
  _heroDbg = [];
  const keep = [];
  // (review W3-G: + cụm thân Ø ~2,6 m không chạm nhà — 8 điểm vòng 1,5 m —, hành lang keepClear, địa danh + 2,5 m, claim chặn)
  const trunkFree = (x, z) => { if (!fp) return true; for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; if (fp.at(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5) >= 0) return false; } return true; };
  const free = (x, z) => !RI.nearRoad(x, z, 2.2, 'wh') && !onCarriage(x, z) && !(fp && fp.at(x, z) >= 0) && !nearPano(x, z, 6)
    && !(ctx.isWater && ctx.isWater(x, z)) && trunkFree(x, z) && !(ctx.keepClear && ctx.keepClear(x, z)) && !(inLM && inLM(x, z, 2.5))
    && !(BLOCK && claimAt(x, z, BLOCK));
  const seen = (cx, cz, x, z) => {
    if (!fp) return true;
    const d = Math.hypot(x - cx, z - cz);
    for (let t = 0.5; t < d; t += 0.5) if (fp.at(cx + (x - cx) * t / d, cz + (z - cz) * t / d) >= 0) return false;
    return true;
  };
  for (const S of HERO_SPOTS) {
    const [cx, cz] = S.cam, D0 = Math.hypot(S.d, S.lat), b0 = S.h * Math.PI / 180 - Math.atan2(S.lat, S.d);   // la bàn: trái = −
    const x0 = cx + Math.sin(b0) * D0, z0 = cz - Math.cos(b0) * D0;
    // (review W3-G) điểm = cự ly tới điểm đo + HERO_OCC_W × (tỉ lệ đĩa 0,65 R quanh gốc nằm trong nhà) × R: phố game có dãy nhà
    // 12-15 m nơi ảnh là bãi trống/góc phố (088/400) → gốc sát nhà thì cành/tán đâm tường dù xoay/ép (heroFit) — ưu tiên chỗ
    // THOÁNG trong nón đo (ảnh: đa đứng sát bó vỉa, tán vươn ra lòng đường)
    const occ = (x, z) => { if (!fp) return 0; let n = 0; for (const f of [0.25, 0.45, 0.65]) for (let q = 0; q < 12; q++) { const a = q * Math.PI / 6 + f; if (fp.at(x + Math.cos(a) * f * S.R, z + Math.sin(a) * f * S.R) >= 0) n++; } return n / 36; };
    let px = null, pz = null, best = 1e9, p0 = null, best0 = 1e9;
    for (let db = -12; db <= 12; db += 1) {
      const b = b0 + db * Math.PI / 180, ux = Math.sin(b), uz = -Math.cos(b);
      for (let t = 6; t <= D0 + 8; t += 0.5) {
        const x = cx + ux * t, z = cz + uz * t, d = Math.hypot(x - x0, z - z0);
        if (d >= best && d >= best0) continue;
        if (fp && fp.at(x, z) >= 0) break;          // tia đã vào nhà: xa hơn đều bị che
        if (!free(x, z) || !seen(cx, cz, x, z)) continue;
        const o = occ(x, z), sc = d + HERO_OCC_W * o * S.R;
        if (sc < best) { best = sc; px = x; pz = z; }
        if (d < best0) { best0 = d; p0 = [+x.toFixed(2), +z.toFixed(2), +o.toFixed(2)]; }
      }
    }
    if (px !== null) _heroDbg.push({ kind: S.kind, at: [+px.toFixed(2), +pz.toFixed(2)], occ: +occ(px, pz).toFixed(2), dMeas: +Math.hypot(px - x0, pz - z0).toFixed(1), nearest: p0 });
    if (px === null) { console.warn('[trees] hero spot không có chỗ trống thấy được', S.kind, x0.toFixed(1), z0.toFixed(1)); continue; }
    plant(S.kind, px, pz, { h: S.H, r: S.R, wash: 0, big: 1, src: 3 });
    // collider: props.js chỉ coi collider r ≤ 1,0 là vật cản (xe máy đỗ/quán) — 1 collider r 1,9 cũ bị bỏ qua ⇒ hàng xe máy
    // đỗ sát gốc đa 088 (review W3-G). → tâm r 1,0 + vòng 6 × r 0,9 ở 1,3 m (phủ ~2,2 m: cụm thân + thân phụ, như 1,9 cũ);
    // đa thêm vòng 8 × r 0,5 ở 2,6 m (màn rễ phụ chạm đất 1,2-3,2 m × sxz — xe không đỗ lọt vào, người vẫn len qua khe ~1 m)
    if (ctx.addCollider) {
      ctx.addCollider(px, pz, 1.0);
      for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2; ctx.addCollider(px + Math.cos(a) * 1.3, pz + Math.sin(a) * 1.3, 0.9); }
      if (S.kind === 'da') for (let q = 0; q < 8; q++) { const a = (q + 0.5) / 8 * Math.PI * 2; ctx.addCollider(px + Math.cos(a) * 2.6, pz + Math.sin(a) * 2.6, 0.5); }
    }
    keep.push([px, pz, S.R * 0.75]);
  }
  return keep;
}
// ---- Đ3-W5-C: CÂY NGÕ RỢP (graders 519 "cây xanh lớn rợp bóng dọc ngõ", 331/111): ngõ h (không vỉa hè — mặt tiền sát mép ngõ)
// trong 45 m quanh pano RỢP (treemap dens 3 + vòm cây/cây bóng mát chung) → cây ở MÉP ngõ (hw + 0,6 m) nơi có KHE trống (sân
// trước, khe giữa 2 nhà, bờ rào — gốc không vào nhà thật/lòng ngõ/đường khác), nhịp 8,5-12,5 m, 1 bên (40% cả 2 bên), cây VÒM
// (tán to mép thấp vươn ra ngõ). Ngõ khu dân cư kín nhà thì tự không có chỗ → không trồng.
// Đ3-W5-C (phản biện): LỐI CỔNG RB_PARCELS — cổng [x,z,góc,rộng,…] (trục tường = (cos góc, sin góc); khe tường cắt lúc chạy)
// → hành lang lối xe vào: |dọc tường| < rộng/2 + 1,5 m và |sâu| < 8 m cả 2 phía — cây sân/cây ngõ không đứng giữa lối cổng
let _gateG = null;
function inGateLane(x, z) {
  if (!_gateG) {
    _gateG = new Map();
    for (const g of (RBM.RB_PARCELS && RBM.RB_PARCELS.gates) || []) {
      const R = g[3] / 2 + 8.5;
      for (let i = Math.floor((g[0] - R) / 16); i <= Math.floor((g[0] + R) / 16); i++) for (let j = Math.floor((g[1] - R) / 16); j <= Math.floor((g[1] + R) / 16); j++) {
        const k = i * 100003 + j; let a = _gateG.get(k); if (!a) _gateG.set(k, (a = [])); a.push(g);
      }
    }
  }
  const a = _gateG.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (!a) return false;
  for (const g of a) {
    const ux = Math.cos(g[2]), uz = Math.sin(g[2]), dx = x - g[0], dz = z - g[1];
    if (Math.abs(dx * ux + dz * uz) < g[3] / 2 + 1.5 && Math.abs(dz * ux - dx * uz) < 8) return true;
  }
  return false;
}
function plantLaneTrees(ctx, RI, fp, inLM, BLOCK, nearProp, blockedByRoad, st) {
  const { ROADS_DT, groundHeightNoDeck, isWater } = ctx;
  const R = ctx.R || 1600, LAND = ctx.landH ?? 2;
  const free = (x, z) => fp.at(x, z) < 0 && fp.at(x + 0.8, z) < 0 && fp.at(x - 0.8, z) < 0 && fp.at(x, z + 0.8) < 0 && fp.at(x, z - 0.8) < 0;
  let n = 0;
  for (let ri = 0; ri < ROADS_DT.length; ri++) {
    const rd = ROADS_DT[ri]; if (rd.c !== 'h' || rd.pts.length < 2) continue;
    const off = roadHW(rd) + 0.6;
    for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [x1, z1] = rd.pts[i], [x2, z2] = rd.pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1);
      if (L < 3 || Math.min(Math.hypot(x1, z1), Math.hypot(x2, z2)) > R) continue;
      const ux = (x2 - x1) / L, uz = (z2 - z1) / L;
      for (let s = 1.5 + hash3(ri, i, 401) * 5; s < L - 1.5; s += 8.5 + hxz(x1 + ux * s, z1 + uz * s, 402) * 4) {
        const mx = x1 + ux * s, mz = z1 + uz * s;
        const pi = panoVeg(mx, mz, 45);
        if (pi < 0 || PANO_VEG[pi + 11] < 3 || !(PANO_VEG[pi + 17] || PANO_VEG[pi + 13])) continue;
        const side = hxz(mx, mz, 403) < 0.5 ? -1 : 1;
        for (const sd of hxz(mx, mz, 404) < 0.4 ? [side, -side] : [side]) {
          const tx = mx - uz * sd * off, tz = mz + ux * sd * off;
          if (tx * tx + tz * tz > R * R || panoBlocked(tx, tz) || trunkNear(tx, tz, 4.2)) continue;
          if (Math.abs(groundHeightNoDeck(tx, tz) - LAND) > 0.35 || isWater(tx, tz)) continue;
          if (blockedByRoad(tx, tz, ri, i) || onCarriage(tx, tz) || !free(tx, tz)) continue;
          if (inLM(tx, tz, 2.5) || (ctx.keepClear && ctx.keepClear(tx, tz)) || claimAt(tx, tz, BLOCK) || nearProp(tx, tz) || inGateLane(tx, tz)) continue;
          const { sp } = resolveSpecies(tx, tz, 'shade', -1);
          plant(SP_NAME[sp], tx, tz, { pit: 0, wash: hxz(tx, tz, 405) < 0.3 ? 1 : 0, sz: 0.85, tun: 1, src: 5 });
          ctx.addCollider && ctx.addCollider(tx, tz, 0.5);
          n++;
        }
      }
    }
  }
  st.lane = n;
}
// ---- Đ3-W5-C: CÂY SÂN VƯỜN sau tường rào/hàng rào sắt (graders 538/271 "vườn biệt thự sau rào: cau vua + cây tán lớn", AUDIT
// sân khuôn viên trống trơn): dọc mọi polyline RB_PARCELS kiểu tường rào xây (0) / hàng rào sắt (1) — sân ở bên TRÁI hướng
// polyline (pháp tuyến vào trong (−uz, ux), hợp đồng js/parcels.js) — thử gốc sâu 3,2 / 4,6 / 2,4 m sau rào; nhịp theo pano
// ≤ 60 m: có nhắc vườn/sân sau rào (treemap garden) 6,5 m, rợp 9, thường 12, thưa 18, "không cây" bỏ; không pano 14 m. Gốc
// không vào nhà thật (vòng 1,4 m), không trên đường (mọi cấp, + 1,5 m), không camera pano/địa danh/claim khuôn viên dựng tay.
// Loài: sân VƯỜN → 30% cau vua (luật cau-không-bằng-chứng của buildTrees vẫn áp), 15% phượng, còn lại cây bóng mát theo pano.
function plantYardTrees(ctx, RI, fp, inLM, BLOCK, nearProp, st) {
  const PW = RBM.RB_PARCELS && RBM.RB_PARCELS.walls; if (!PW) return;
  const { groundHeightNoDeck, isWater } = ctx;
  const R = ctx.R || 1600, LAND = ctx.landH ?? 2;
  const ring = (x, z, r) => { for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; if (fp.at(x + Math.cos(a) * r, z + Math.sin(a) * r) >= 0) return false; } return true; };
  const yardOk = (x, z) => x * x + z * z < R * R && !panoBlocked(x, z) && !trunkNear(x, z, 4.0)
    && Math.abs(groundHeightNoDeck(x, z) - LAND) < 0.35 && !isWater(x, z) && !RI.nearRoad(x, z, 1.5) && !onCarriage(x, z)
    && fp.at(x, z) < 0 && ring(x, z, 1.4) && !inLM(x, z, 3) && !(ctx.keepClear && ctx.keepClear(x, z)) && !claimAt(x, z, BLOCK) && !nearProp(x, z) && !inGateLane(x, z);
  let n = 0, nPalm = 0;
  for (const w of PW) {
    if (w[0] === 2 || w[0] === 3) continue;   // rào tôn công trường / tường lô đất trống — không phải sân vườn
    for (let i = 2; i + 3 < w.length; i += 2) {
      const ax = w[i], az = w[i + 1], bx = w[i + 2], bz = w[i + 3], L = Math.hypot(bx - ax, bz - az);
      if (L < 2 || Math.min(Math.hypot(ax, az), Math.hypot(bx, bz)) > R) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
      let s = 1.2 + hash3(Math.round(ax), Math.round(az), 411) * 4;
      while (s < L - 0.8) {
        const mx = ax + ux * s, mz = az + uz * s;
        const pi = panoVeg(mx, mz, 60), dens = pi >= 0 ? PANO_VEG[pi + 11] : -1, gard = pi >= 0 && panoMax(mx, mz, 21, 60) > 0;
        const step = dens === 0 ? 0 : gard ? 6.5 : dens === 3 ? 9 : dens === 2 ? 12 : dens === 1 ? 18 : 14;
        if (!step) { s += 10; continue; }
        for (const d of [3.2, 4.6, 2.4]) {
          const tx = mx + nx * d, tz = mz + nz * d;
          if (!yardOk(tx, tz)) continue;
          const hs = hxz(tx, tz, 413);
          let kind = 'shade';
          if (gard && hs < 0.3) { kind = 'cau'; nPalm++; } else if (hs < 0.45) kind = 'phuong';
          plant(kind, tx, tz, kind === 'cau' ? { h: 9 + hxz(tx, tz, 414) * 4, src: 6 } : { wash: hxz(tx, tz, 415) < 0.25 ? 1 : 0, src: 6 });
          ctx.addCollider && ctx.addCollider(tx, tz, kind === 'cau' ? 0.4 : 0.5);
          n++;
          break;
        }
        s += step * (0.8 + 0.4 * hxz(mx, mz, 412));
      }
    }
  }
  st.yard = n; st.yardPalm = nPalm;
}
// ctx: { ROADS_DT, groundHeightNoDeck, isWater, addCollider, colliders, lakeSD, hdTreeBelt, R, landH, fpGrid?, keepClear? }
//   fpGrid: lưới footprint dùng chung (makeFootprintGrid — nhà `D.dead` bị bỏ qua); thiếu thì tự giải RB_B64.
//   keepClear(x,z) → true = cấm trồng (hành lang nhìn địa danh, vd trục spawn → Nhà hát).
export function plantStreetTrees(ctx) {
  const t0 = performance.now();
  _ctx = ctx;
  const { ROADS_DT, groundHeightNoDeck, isWater } = ctx;
  const R = ctx.R || 1600, LAND = ctx.landH ?? 2;
  const RI = roadIndex(ROADS_DT, R), { segs, sg, SC, segD } = RI;
  const seedSeg = new Map();
  // trong lòng (hoặc mép) đường KHÁC / đoạn khác của chính đường này → loại
  const blockedByRoad = (x, z, ri, si) => {
    const a = sg.get(Math.floor(x / SC) * 100003 + Math.floor(z / SC)); if (!a) return false;
    for (const id of a) {
      const s = segs[id];
      // chính đường này: đoạn đang đi cho khoảng cách = treePitLine > nửa lòng + 0,25 nên kiểm MỌI đoạn được
      // (bắt cả chỗ khúc cua gắt — điểm phía trong cua lọt vào lòng đoạn kế bên)
      if (s.ri === ri) { if (s.si !== si && segD(x, z, s) < s.hw + 0.25) return true; continue; }
      if (segD(x, z, s) < s.hw + s.m) return true;
    }
    return false;
  };
  // --- nút giao: đỉnh chung ≥ 2 đường + đầu/cuối đường ---
  const seen = new Map();
  ROADS_DT.forEach((rd, ri) => { for (const [x, z] of rd.pts) { const k = Math.round(x) + ',' + Math.round(z); let s = seen.get(k); if (!s) seen.set(k, (s = new Set())); s.add(ri); } });
  const NG = new Map(), NC = 16;
  const addNode = (x, z) => { const k = Math.floor(x / NC) * 100003 + Math.floor(z / NC); let a = NG.get(k); if (!a) NG.set(k, (a = [])); a.push(x, z); };
  for (const [k, s] of seen) if (s.size >= 2) { const [x, z] = k.split(',').map(Number); addNode(x, z); }
  for (const rd of ROADS_DT) { const a = rd.pts[0], b = rd.pts[rd.pts.length - 1]; addNode(a[0], a[1]); addNode(b[0], b[1]); }
  const nearNode = (x, z, r) => {
    const r2 = r * r, ci = Math.floor(x / NC), cj = Math.floor(z / NC);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const a = NG.get(i * 100003 + j); if (!a) continue; for (let q = 0; q < a.length; q += 2) if ((a[q] - x) ** 2 + (a[q + 1] - z) ** 2 < r2) return true; }
    return false;
  };
  // --- camera pano (giữ 3 m — nearPano dùng chung), địa danh (LM_POLY + 2,5 m), collider nhỏ (cột/đèn/biển…) ---
  const LMB = Object.values(LM_POLY).map((P) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { P, x0, z0, x1, z1 }; });
  const inLM = (x, z, pad) => {
    for (const b of LMB) {
      if (x < b.x0 - pad || x > b.x1 + pad || z < b.z0 - pad || z > b.z1 + pad) continue;
      let c = false; const P = b.P;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
      if (c) return true;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const s = { ax: P[j][0], az: P[j][1], bx: P[i][0], bz: P[i][1] }; if (segD(x, z, s) < pad) return true; }
    }
    return false;
  };
  const CG = new Map();
  for (const c of (ctx.colliders || [])) { if (c.r > 1.2) continue; const k = Math.floor(c.x / 8) * 100003 + Math.floor(c.z / 8); let a = CG.get(k); if (!a) CG.set(k, (a = [])); a.push(c); }
  const nearProp = (x, z) => { const ci = Math.floor(x / 8), cj = Math.floor(z / 8); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const a = CG.get(i * 100003 + j); if (!a) continue; for (const c of a) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 0.55) ** 2) return true; } return false; };
  const fp = footprints(ctx);
  const BLOCK = ['landmark', 'civic', 'cell'];   // KHÔNG 'plaza': claim quảng trường chặn NHÀ, không chặn hàng cây bó vỉa quanh nó
  const st = { cand: 0, planted: 0, rej: {} };
  const rej = (k) => { st.rej[k] = (st.rej[k] || 0) + 1; return false; };
  const ok = (x, z, ri, si, c) => {
    if (x * x + z * z > R * R) return rej('radius');
    if (panoBlocked(x, z)) return rej('pano');
    if (trunkNear(x, z, 4.2)) return rej('spacing');
    if (Math.abs(groundHeightNoDeck(x, z) - LAND) > 0.35 || isWater(x, z)) return rej('ground');
    if (blockedByRoad(x, z, ri, si) || onCarriage(x, z)) return rej('road');   // W2-A: + nhựa khe đường đôi/nút giao (roadNet)
    if (nearNode(x, z, (ROADS_DT[ri] ? roadHW(ROADS_DT[ri]) : ROAD_HW[c] ?? 2.75) + 4.5)) return rej('junction');
    if (fp.at(x, z) >= 0) return rej('building');
    if (inLM(x, z, 2.5)) return rej('landmark');
    if (ctx.keepClear && ctx.keepClear(x, z)) return rej('keep');
    if (claimAt(x, z, BLOCK)) return rej('claim');
    if (nearProp(x, z)) return rej('prop');
    return true;
  };
  const heroCand = [];
  // W3-G: CÂY HERO đích danh theo ảnh pano (đa cổ thụ rễ phụ pano_088/400, me tây tán dù pano_001) — trồng TRƯỚC hàng cây
  // vỉa hè, cấm cây khác trong bán kính tán của nó
  const heroKeep = plantHeroSpots(ctx, RI, fp, inLM, BLOCK);
  const nearHero = (x, z) => heroKeep.some(([hx, hz, hr]) => (hx - x) ** 2 + (hz - z) ** 2 < hr * hr);
  st.heroSpots = heroKeep.length;
  // Đợt 7 phần còn lại: CÂY SÁT CAMERA đúng chỗ ảnh thấy — mỗi nhóm cây GẦN của view đã đọc → tia la bàn tới DẢI HỐ CÂY (treePitLine,
  // phố p/s/t/r) 2,5–6 m → trồng TRƯỚC hàng cây (hàng cây né gốc ≥ 4,2 m qua trunkNear). Cùng bộ kiểm `ok` (panoBlocked = luật ảnh).
  if (HAS_VIEW_EV) {
    let hs = null;
    const hitPit = (cx, cz, dx, dz, tMax) => {
      let best = null; hs = null;
      const i0 = Math.floor((cx - tMax) / SC), i1 = Math.floor((cx + tMax) / SC), j0 = Math.floor((cz - tMax) / SC), j1 = Math.floor((cz + tMax) / SC), seenS = new Set();
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const a = sg.get(i * 100003 + j); if (!a) continue;
        for (const id of a) {
          if (seenS.has(id)) continue; seenS.add(id);
          const s = segs[id]; if (!'pstr'.includes(s.c)) continue;
          const rd = ROADS_DT[s.ri], off = treePitLine(rd), L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < 0.5) continue;
          const ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L, ex = s.bx - s.ax, ez = s.bz - s.az;
          for (const sd of [-1, 1]) {
            const ax = s.ax - uz * sd * off, az = s.az + ux * sd * off, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
            const t = ((ax - cx) * ez - (az - cz) * ex) / den, u = ((ax - cx) * dz - (az - cz) * dx) / den;
            if (t > 0 && t <= tMax && u >= 0 && u <= 1 && (best === null || t < best)) { best = t; hs = s; }
          }
        }
      }
      return best;
    };
    let nN = 0;
    const seeds = evNearTreeSeeds(PANO_CLEAR, (cx, cz, dx, dz, tMax) => { const t = hitPit(cx, cz, dx, dz, tMax); if (t !== null) seedSeg.set(Math.round((cx + dx * t) * 100) + ',' + Math.round((cz + dz * t) * 100), hs); return t; });
    for (const s of seeds) {
      const sgm = seedSeg.get(Math.round(s.x * 100) + ',' + Math.round(s.z * 100)); if (!sgm) continue;
      if (nearHero(s.x, s.z) || !ok(s.x, s.z, sgm.ri, sgm.si, sgm.c)) continue;
      const V = vegAt(s.x, s.z, sgm.ri), sp = evSpecies({ sp: s.sp, cs: s.cs }, s.x, s.z, sgm.ri, V);
      plant(SP_NAME[sp], s.x, s.z, { pit: sgm.c === 'r' ? 0 : 1, wash: hxz(s.x, s.z, 22) < V.wash ? 1 : 0, sz: sgm.c === 'p' ? 1 : sgm.c === 's' ? 0.94 : sgm.c === 't' ? 0.86 : 0.8, ri: sgm.ri, cs: s.cs >= 0 ? s.cs : undefined, exact: 1, src: 7 });
      ctx.addCollider && ctx.addCollider(s.x, s.z, sp === SP.CAU ? 0.45 : 0.55);
      st.planted++; nN++;
    }
    st.nearCam = nN; st.nearSeeds = seeds.length;
  }
  for (let ri = 0; ri < ROADS_DT.length; ri++) {
    const rd = ROADS_DT[ri], c = rd.c;
    if (c !== 'p' && c !== 's' && c !== 't' && c !== 'r') continue;
    // nhịp hố cây ~9-10 m (pano: hàng cây phố HP cách nhau 8-12 m); cây phố nhỏ thấp/hẹp tán hơn đại lộ
    const off = treePitLine(rd), base = c === 'r' ? 11 : c === 't' ? 9.4 : 9.0, sz = c === 'p' ? 1 : c === 's' ? 0.94 : c === 't' ? 0.86 : 0.8;
    for (const side of [-1, 1]) {
      let acc = 3 + hash3(ri, side + 5, 17) * base;      // lệch pha từng bên
      let arc0 = 0;                                       // độ dài cộng dồn tới đầu đoạn (chọn bên trồng theo khúc 60 m)
      for (let i = 0; i + 1 < rd.pts.length; i++) {
        const [x1, z1] = rd.pts[i], [x2, z2] = rd.pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1);
        if (L < 0.5) continue;
        if (Math.min(Math.hypot(x1, z1), Math.hypot(x2, z2)) > R + 20) { acc = 3; arc0 += L; continue; }
        const ux = (x2 - x1) / L, uz = (z2 - z1) / L, px = -uz * side, pz = ux * side;
        while (acc < L) {
          // Đ3-W4-B: hố cây không thẳng tắp (lệch ngang −0,12..+0,22 m — hố đào lại, bó vỉa xê dịch)
          const s0 = arc0 + acc, offJ = off + (hash3(ri * 2 + side, Math.round(s0 * 4), 25) - 0.35) * 0.34;
          const tx = x1 + ux * acc + px * offJ, tz = z1 + uz * acc + pz * offJ;
          st.cand++;
          // W3-G: bằng chứng THEO ĐOẠN PHỐ (pano trên chính phố này ≤ 50 m), không theo pano gần nhất chim bay
          const V = vegAt(tx, tz, ri);
          const hj = hxz(tx, tz, 11);
          // Đợt 6 W6-D: ẢNH THẬT ĐỌC THEO VIEW thấy điểm này (js/viewev.js) → mật độ cây của NỬA KHUNG chứa điểm (số cây near+mid ÷
          // dải hố cây nhìn thấy), loài + cỡ tán của NHÓM cây ở đúng góc nhìn. Thay toàn bộ luật mật độ mô tả (dens/vòm/thưa 1 bên/
          // khe 9%) — nhịp = 1/ρ ±30 % (không đều), sàn 4,6 m; ảnh không có cây (ρ < 0,012/m) → bỏ. Ứng viên trượt +1,6/+3,2 m khi
          // vướng (nút giao/lối vào/camera) để số cây thực đặt bám số đếm. Chỗ chưa đọc ảnh: luật cũ bên dưới.
          const E = HAS_VIEW_EV ? evTree(tx, tz, hxz(tx, tz, 131)) : null;
          if (E) {
            st.ev = (st.ev || 0) + 1;
            if (E.rho < 0.012) { acc += 5 + hj * 4; rej('ev-none'); continue; }
            const stepE = clamp(1 / (E.rho * EV_TREE_K), 4.6, 48) * (0.7 + 0.6 * hj);
            if (nearHero(tx, tz)) { acc += stepE; rej('hero'); continue; }
            let px0 = tx, pz0 = tz, okE = false;
            for (const sh of [0, 1.6, 3.2]) {
              if (sh && acc + sh >= L) break;
              const qx = tx + ux * sh, qz = tz + uz * sh;
              if (ok(qx, qz, ri, i, c)) { px0 = qx; pz0 = qz; okE = true; break; }
            }
            if (okE) {
              const sp = evSpecies(E, px0, pz0, ri, V);
              plant(SP_NAME[sp], px0, pz0, { pit: c === 'r' ? 0 : 1, wash: hxz(px0, pz0, 22) < V.wash ? 1 : 0, sz, ri, cs: E.cs >= 0 ? E.cs : undefined, exact: E.sp >= 0 ? 1 : 0, src: 3 });
              ctx.addCollider && ctx.addCollider(px0, pz0, sp === SP.CAU ? 0.45 : 0.55);
              st.planted++; st.evPlanted = (st.evPlanted || 0) + 1;
            }
            acc += stepE;
            continue;
          }
          // W3-G: nhịp KHÔNG ĐỀU (±25%, trước ±15%) + 9% hố trống (cây chết/bị chặt) — AUDIT3 TREEDENS "đều 10 m cả 2 bên" 276/313/317
          let step = base * (0.75 + hj * 0.5);
          // Đ3-W4-B: mật độ THĂNG GIÁNG theo khúc ~40 m (nhiễu giá trị trơn dọc phố: đoạn dày ×0,72 ↔ đoạn thưa ×1,28 — ảnh pano:
          // cụm 3-4 cây sát nhau rồi khoảng trống dài, không đều tăm tắp) + 6% CẶP cây sát nhau 4,4-5 m (trồng bù cạnh gốc cũ)
          {
            const f = s0 / 40, i0 = Math.floor(f), w = f - i0, sw = w * w * (3 - 2 * w);
            const n0 = hash3(ri * 2 + side, i0, 23), n1 = hash3(ri * 2 + side, i0 + 1, 23);
            step *= 0.72 + 0.56 * (n0 + (n1 - n0) * sw);
            if (hxz(tx, tz, 24) < 0.06) step = 4.4 + hxz(tx, tz, 26) * 0.6;
          }
          // mật độ theo pano: 0 không cây (bỏ), 1 thưa (×3,0 — W2-B ×2,3: pano "vài cây" 147/170/180/529 vẫn ra 10-16 cây/40 m),
          // 3 rợp (×0,9), VÒM CÂY (tunnel) ×0,82. Phố r: chỉ trồng nơi pano nói có cây.
          if (V.dens === 0) { acc += step; rej('pano-none'); continue; }
          if (V.tunnel) step *= 0.82; else if (V.dens === 1) step *= 3.0; else if (V.dens === 3) step *= 0.9;
          // Đ3-W5-C (graders 331/519/111/386/455 "ngõ/phố nhỏ rợp bóng"): phố r có pano nói RỢP (dens 3) hoặc vòm cây → trồng ĐỦ
          // (bản cũ bỏ ngẫu nhiên 30% mọi phố r)
          if (c === 'r' && (!V.near || V.dens < 2 || (V.dens < 3 && !V.tunnel && hxz(tx, tz, 12) < 0.3))) { acc += step; rej('r-nodata'); continue; }
          if (!V.tunnel && hj > 0.91) { acc += step; rej('gap'); continue; }
          // phố THƯA: phần lớn chỉ 1 bên có cây (bên chọn theo hash từng khúc 60 m; bên kia giữ 30%) — 175/276/281
          if (V.dens === 1 && side !== (hash3(ri, Math.floor((arc0 + acc) / 60), 19) < 0.5 ? -1 : 1) && hxz(tx, tz, 14) > 0.3) { acc += step; rej('one-side'); continue; }
          if (nearHero(tx, tz)) { acc += step; rej('hero'); continue; }
          if (ok(tx, tz, ri, i, c)) {
            const { sp } = resolveSpecies(tx, tz, 'street', ri);
            const q = Q.length;   // (hoa: theo LỊCH ở buildTrees — hạng hash so với tỉ lệ nở của ngày)
            // Đ3-W5-C: phố r RỢP (dens 3) → cây VÒM (tán to, mép thấp, vươn ra lòng — phố r 5-6 m: 2 hàng tán giao nhau)
            plant(SP_NAME[sp], tx, tz, { pit: c === 'r' ? 0 : 1, wash: hxz(tx, tz, 22) < V.wash ? 1 : 0, sz, ri, tun: V.tunnel || (c === 'r' && V.dens === 3) ? 1 : 0, src: 1 });
            ctx.addCollider && ctx.addCollider(tx, tz, sp === SP.CAU ? 0.45 : 0.55);
            st.planted++;
            // hero GLB: chỉ "tủ kính" quanh Nhà hát (W2-B — trước cả dải trung tâm ≤ 160 m)
            if (sp === SP.PHUONG && (c === 'p' || c === 's') && Math.hypot(tx - OPERA[0], tz - OPERA[1]) < HERO_SHOW_R && !(ctx.hdTreeBelt && ctx.hdTreeBelt(tx, tz)) && heroSpotOk(tx, tz)) heroCand.push(q);
          }
          acc += step;
        }
        acc -= L; arc0 += L;
      }
    }
  }
  // Đ3-W5-C: CÂY NGÕ RỢP + CÂY SÂN VƯỜN sau tường rào (cùng bộ kiểm `ok`-tương đương; sau hàng cây phố → né gốc đã trồng)
  plantLaneTrees(ctx, RI, fp, inLM, BLOCK, nearProp, blockedByRoad, st);
  plantYardTrees(ctx, RI, fp, inLM, BLOCK, nearProp, st);
  // HERO (GLB phượng Meshy) cho dải trung tâm: chọn đều theo hash (KHÔNG "N cây đầu tiên theo thứ tự ROADS_DT")
  heroCand.sort((a, b) => hxz(Q[a].x, Q[a].z, 31) - hxz(Q[b].x, Q[b].z, 31));
  const nHero = Math.min(heroCand.length, ctx.heroMax ?? 8);
  for (let h = 0; h < nHero; h++) { const e = Q[heroCand[h]]; e.o.hero = hxz(e.x, e.z, 33) < 0.4 ? 0 : hxz(e.x, e.z, 33) < 0.72 ? 1 : 2; }
  st.heroes = nHero; st.ms = +(performance.now() - t0).toFixed(1); st.panoGate = Object.assign({}, _pbStat);
  console.log('[trees] trồng dọc phố:', JSON.stringify(st));
  if (typeof window !== 'undefined') window.__hpTreePlant = st;   // QA (Đ3-W5-C): số cây ngõ/sân vườn/từ chối
  return st;
}

// ---- CÂY NON CHỐNG CỌC TRÊN QUẢNG TRƯỜNG LÁT ĐÁ (W2-B) — pano_541 "hàng cây non mới trồng có cọc chống gỗ hình chóp trải
// khắp quảng trường", pano_055/056 (cây chống kiềng cọc), pano_249 ("cây mới trồng có khung chống 3 chân"): quảng trường
// Nhà hát phía nam (Trần Phú) trồng lại sau bão Yagi. Lưới hàng song song trục hộp claim `box` {cx,cz,ux,uz,hu,hw} nhịp
// `step` m, giữ ~72% theo hash; né lòng đường (+1,5 m), nhà thật, địa danh (LM_POLY + 3 m, kể cả quảng trường Nhà hát),
// collider (chậu bonsai/đài phun/cột đèn), gốc khác < 5 m, camera pano 4,5 m, ctx.keepClear (trục nhìn spawn → Nhà hát).
// ctx.claim = tên claim hộp (vd 'road9_tay') → hộp lấy THẲNG từ claims (W2-D/E sửa claim thì hàng cây đi theo);
// ctx.box = hộp cho sẵn (dự phòng / trang QA)
export function plantPlazaYoung(ctx) {
  const { ROADS_DT, groundHeightNoDeck, isWater } = ctx;
  let box = ctx.box;
  if (ctx.claim) {
    const c = claimsAll().find((q) => q.name === ctx.claim && q.type === 'box');
    // claims.js: local X → (cosθ, −sinθ), local Z → (sinθ, cosθ) = (−uz, ux) — đúng trục w của hộp dưới đây
    if (c) box = { cx: c.cx, cz: c.cz, ux: Math.cos(c.rot), uz: -Math.sin(c.rot), hu: c.hx, hw: c.hz };
    else console.warn('[trees] plantPlazaYoung: không thấy claim', ctx.claim);
  }
  if (!box) return 0;
  const LAND = ctx.landH ?? 2, step = ctx.step || 8.5, RI = roadIndex(ROADS_DT, ctx.R || 1600), fp = footprints(ctx);
  const inLMpad = (x, z, pad) => {
    for (const P of Object.values(LM_POLY)) {
      let c = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
      if (c) return true;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (RI.segD(x, z, { ax: P[j][0], az: P[j][1], bx: P[i][0], bz: P[i][1] }) < pad) return true;
    }
    return false;
  };
  const cols = (ctx.colliders || []).filter((c) => Math.abs(c.x - box.cx) < box.hu + box.hw + 20 && Math.abs(c.z - box.cz) < box.hu + box.hw + 20);
  const wx = -box.uz, wz = box.ux;
  let n = 0;
  for (let a = -box.hu + step / 2; a < box.hu; a += step) for (let b = -box.hw + step / 2; b < box.hw; b += step) {
    const x = box.cx + box.ux * a + wx * b, z = box.cz + box.uz * a + wz * b;
    if (hxz(x, z, 71) > 0.72) continue;
    if (Math.abs(groundHeightNoDeck(x, z) - LAND) > 0.35 || isWater(x, z)) continue;
    if (RI.nearRoad(x, z, 1.5) || fp.at(x, z) >= 0 || inLMpad(x, z, 3)) continue;
    if (panoBlocked(x, z) || trunkNear(x, z, 5) || (ctx.keepClear && ctx.keepClear(x, z))) continue;
    if (cols.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 1.0) ** 2)) continue;
    plant('non', x, z, { pit: 0, wash: 0, exact: 1 });
    ctx.addCollider && ctx.addCollider(x, z, 0.3);
    n++;
  }
  console.log('[trees] cây non quảng trường:', n);
  return n;
}

// =====================================================================================================
// 5) DỰNG: atlas + kit + InstancedMesh + LOD/gió (móc scene.onBeforeRender)
// =====================================================================================================
// uBloom = (tỉ lệ phượng đang nở, tỉ lệ bằng lăng đang nở) theo LỊCH trong game (bloomShare) — cây nở khi hạng hoa
// riêng (aInst.x, hash 0..1; bằng lăng +2; −1 = luôn nở: cây đôi của hero GLB) < tỉ lệ; càng sâu dưới ngưỡng càng nhiều chùm hoa
// "cây thật": tầm hoà gần↔xa (m) — kit gần mờ dần (dither) trong [NEAR_R − IMP_FADE, NEAR_R], impostor hiện bù; IMP_PAD =
// lề gán nhóm (≥ bước gán lại 8 m) để cây trong dải chuyển luôn có ở cả hai nhóm
const IMP_FADE = LOW ? 10 : 16, IMP_PAD = 10;
const IMP_S = TIER >= 2 ? 256 : 128;   // cỡ 1 ô atlas impostor (8×8 ô: mỗi kit 1 ô đứng + 1 ô nhìn từ trên; kit có hoa thêm 2)
const U = { uA2C: { value: 0 }, uTime: { value: 0 }, uBloom: { value: new THREE.Vector2(1, 1) }, uWind: { value: 1 }, uAtlasPx: { value: new THREE.Vector2(ATLAS_S * AT_C, ATLAS_S * AT_R) },
  uNearR: { value: NEAR_R }, uFade: { value: IMP_FADE },
  // LITE (TIER ≤ 1) không bóng đổ/AO ⇒ lá sáng hơn ảnh thật ~40 % (colour.py: V 0,46 vs 0,31) — bù riêng độ sáng lá
  uLeafDim: { value: LOW ? 0.68 : 1.0 } };
const VERT_DECL = 'attribute float aKind;\nattribute float aSway;\nattribute float aHt;\nattribute vec3 aPiv;\nattribute vec4 aInst;\nattribute vec4 aShape;\nuniform float uTime;\nuniform vec2 uBloom;\nuniform float uWind;\nuniform float uNearR;\nuniform float uFade;\n';
// hero GLB (phượng Meshy LUÔN đỏ) + cây đôi luôn-nở CHỈ khi đang mùa phượng (tỉ lệ nở ≥ ngưỡng) — W3-G: gắn hero vào lịch
// (khai báo TRƯỚC VERT_BEGIN: shader nhúng cùng hằng số này — không lệch giữa JS và GLSL)
const HERO_SEASON = 0.45;
const VERT_BEGIN = `vec3 transformed = vec3( position );
#ifdef USE_INSTANCING
  // W2-B BIẾN HÌNH TỪNG CÂY (aShape, đơn vị kit): x = NÂNG tán (thân từ gốc vôi → chạc giãn ra, tán dời lên nguyên khối),
  // |y| = co/giãn tán NGANG quanh trục thân (chỉ đỉnh tán: aHt ≥ 2). zw theo DẤU của y:
  //   y > 0 → zw = NGHIÊNG tự nhiên nhẹ (dời tán ≤ ~6°, thân thẳng từ trên gốc vôi tới chạc)
  //   y < 0 → TÁN LỆCH (né mặt tiền): zw = hướng ra lòng đường × tỉ lệ ÉP s — nửa tán phía TƯỜNG co về trục thân
  //           (×(1−s) theo pháp tuyến tường), nửa phía đường giữ nguyên; THÂN THẲNG ĐỨNG (cây sát nhà bị tỉa phía nhà)
  float hpCr = step( 1.5, aHt ), hpH = aHt - 2.0 * hpCr, hpSq = step( aShape.y, 0.0 );
  // Đ3-W4-B DÁNG TÁN RIÊNG TỪNG CÂY (AUDIT4 D4 "cây đồng loạt/giống hệt"): biên độ hpAmp (0..0,47, mã hoá trong aInst.y =
  // vôi + 2·q) → bán kính tán điều biến theo phương vị bằng 3 sóng (1/2/3 thùy, pha theo aInst.z) + mặt tán nghiêng lệch
  // (một phía cao hơn). Trường biến dạng TRƠN theo vị trí → cành và chùm thẻ lá đi cùng nhau (không tách thẻ khỏi cành).
  // Phản biện W4-B: trường tính tại TÂM THẺ (aPiv = tâm − đỉnh; cành/thân aPiv = 0 → đúng tại đỉnh) và DỜI cả thẻ (tịnh
  // tiến) — bản đầu nhân xz từng đỉnh ×0,53-1,47 làm thẻ lá gần bị kéo dẹt thành "phiến lá" ngang (088 h90)
  float hpAmp = floor( aInst.y * 0.5 ) * 0.03125;
  if ( hpAmp > 0.0 && hpCr > 0.5 ) {
    vec3 hpP = transformed + aPiv;
    float hpPh = aInst.z, hpA = atan( hpP.z, hpP.x + 1e-6 ), hpRr = length( hpP.xz );
    transformed.xz += hpP.xz * ( hpAmp * ( 0.55 * cos( hpA - hpPh ) + 0.35 * cos( 2.0 * hpA + hpPh * 1.7 ) + 0.22 * cos( 3.0 * hpA + hpPh * 2.3 ) ) );
    transformed.y += hpAmp * 0.32 * hpRr * cos( hpA - hpPh * 1.31 );
  }
  transformed.xz *= mix( 1.0, abs( aShape.y ), hpCr );
  float hpSL = length( aShape.zw );
  vec2 hpN = aShape.zw / max( hpSL, 1e-5 );
  transformed.xz += hpN * ( max( - dot( transformed.xz, hpN ), 0.0 ) * hpSL * hpSq * hpCr );
  transformed.xz += aShape.zw * ( hpH * ( 1.0 - hpSq ) );
  transformed.y += aShape.x * hpH;
  // hoa theo MÙA: cây chưa tới lượt nở / trái mùa → thu thẻ hoa về 1 điểm (tam giác suy biến, không raster); cây đang
  // nở giữ phần thẻ hoa ∝ độ sâu dưới ngưỡng (đầu/cuối mùa lác đác vài chùm, giữa mùa đỏ rực)
  if ( aKind > 2.5 ) {
    float hpR = aInst.x, hpS = uBloom.x;
    if ( hpR > 1.5 ) { hpR -= 2.0; hpS = uBloom.y; }
    if ( hpR < -0.5 && hpS < ${HERO_SEASON.toFixed(3)} ) hpR = 1.0;      // cây đôi hero (luôn nở) CHỈ trong mùa phượng (HERO_SEASON — W3-G)
    if ( fract( aKind ) * 2.5 >= clamp( ( hpS - hpR ) * 8.0, 0.0, 1.0 ) ) transformed = vec3( 0.0, -3.0, 0.0 );
  }
  // ĐỘ KÍN TÁN từng cây (aInst.w 0..1): thẻ lá/hoa có số ngẫu nhiên riêng (phần lẻ aKind × 2,5) lớn hơn → bỏ
  // ⇒ cùng 1 kit mà cây thưa/cây dày khác nhau, lộ trời + cành như ảnh thật (pano 10/2024 sau bão Yagi)
  // (thẻ HOA không theo độ kín tán — độ rộ do lịch quyết; cây tỉa trơ vẫn nở trên phần cành còn lại)
  // W4-B: số ngẫu nhiên của thẻ XOAY VÒNG theo cây (pha vàng aInst.z) → 2 cây cùng kit cùng độ kín bỏ CHÙM KHÁC NHAU
  // (trước: mọi cây cùng kit thủng đúng một chỗ — "cây nhân bản" xoay yaw). Giữ tương quan theo chùm (cùng độ dời mọi thẻ)
  if ( aKind > 1.5 && aKind < 2.5 && fract( fract( aKind ) * 2.5 + fract( aInst.z * 0.6180339 ) ) > aInst.w ) transformed = vec3( 0.0, -3.0, 0.0 );
  float hpSw = aSway * uWind, hpPh = aInst.z;
  transformed.x += hpSw * ( 0.2 * sin( uTime * 0.83 + hpPh ) + 0.07 * sin( uTime * 2.1 + hpPh * 2.3 ) );
  transformed.z += hpSw * ( 0.16 * cos( uTime * 0.67 + hpPh * 1.3 ) );
  if ( aKind > 1.5 ) transformed += hpSw * 0.045 * sin( uTime * 5.3 + dot( position, vec3( 2.1, 1.3, 1.7 ) ) + hpPh );
#endif`;
// kit gần: hệ số MỜ theo khoảng cách GỐC cây tới camera (0 trong NEAR_R − IMP_FADE → 1 ở NEAR_R)
// Đợt 7 phần còn lại (22/10/2026) — TÔNG VÔI GỐC CÂY theo từng cây: ảnh thật vôi quét ít khi trắng tinh — vôi mới trắng ngà, vôi
// cũ xám ố/bong (đo mắt pano 040/055/007: gốc vôi sáng ≈ tường kem nhạt, nhiều gốc đã xỉn gần màu vỏ). vHpWT = 0,70–0,98 (băm pha
// aInst.z) chỉ cho đoạn gốc (aKind 1) của cây CÓ vôi; FRAG_MAP chỉ nhân lên điểm ảnh SÁNG (vôi) — vỏ phía trên mép vôi giữ nguyên.
const WASH_TONE_V = `
  vHpWT = ( aKind > 0.5 && aKind < 1.5 && mod( aInst.y, 2.0 ) >= 1.0 ) ? 0.7 + 0.28 * fract( aInst.z * 3.71 ) : 1.0;`;
const NEAR_FADE_V = `
#ifdef USE_INSTANCING
  vHpFade = clamp( ( distance( ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz, cameraPosition ) - ( uNearR - uFade ) ) / uFade, 0.0, 1.0 );
#else
  vHpFade = 0.0;
#endif`;
// nhiễu dither theo điểm ảnh (interleaved gradient noise) — kit gần bỏ điểm ảnh < fade, impostor bỏ ≥ fade ⇒ bù khít nhau
const FRAG_COMMON = 'uniform float uLeafDim;\nuniform float uA2C;\nfloat hpBayer( vec2 p ) { vec2 q = mod( floor( p ), 4.0 ); vec2 lo = mod( q, 2.0 ), hi = floor( q / 2.0 ); return ( 4.0 * ( 2.0 * lo.x + 3.0 * lo.y - 4.0 * lo.x * lo.y ) + 2.0 * hi.x + 3.0 * hi.y - 4.0 * hi.x * hi.y + 0.5 ) / 16.0; }\nfloat hpIGN( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }\n';
// map: chia alpha (premultiplied) + giải sRGB thủ công + bù độ phủ alpha theo mức mip (lá xa không "tan")
const FRAG_MAP = `#ifdef HP_NEARFADE
  if ( vHpFade > 0.0 && hpIGN( gl_FragCoord.xy ) < vHpFade ) discard;
#endif
#ifdef HP_IMP
  if ( hpIGN( gl_FragCoord.xy ) >= vHpFade || vHpEl < 0.02 ) discard;
#endif
#ifdef USE_MAP
  vec4 hpTex = texture2D( map, vMapUv, 0.35 );
  hpTex.rgb /= max( hpTex.a, 0.004 );
  hpTex.rgb = pow( hpTex.rgb, vec3( 2.2 ) );
#if defined( HP_COLOR ) || defined( HP_IMP )
  if ( vHpLeaf > 0.5 ) hpTex.rgb *= uLeafDim;
#endif
  vec2 hpD = vMapUv * uAtlasPx;
  float hpLod = 0.5 * log2( max( max( dot( dFdx( hpD ), dFdx( hpD ) ), dot( dFdy( hpD ), dFdy( hpD ) ) ), 1e-8 ) );
  hpTex.a *= 1.0 + max( hpLod + 0.8, 0.0 ) * 0.28;
#ifdef HP_COLOR
  // thẻ lá gần như NGHIÊNG HẲN về phía camera → mờ dần (không thành vạch sẫm cắt ngang trời). Pháp tuyến hình học
  // của mặt từ đạo hàm vị trí (thuộc tính normal là pháp tuyến "vòm tán" để chiếu sáng, không dùng được ở đây)
  if ( vHpLeaf > 0.5 ) {
    vec3 hpFn = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );
    hpTex.a *= smoothstep( 0.03, 0.15, abs( dot( hpFn, normalize( vViewPosition ) ) ) );
  }
#endif
#ifdef HP_IMP
  hpTex.a *= vHpEl;
#endif
#ifdef HP_SHARP
  // MSAA thật của đích đang vẽ; fallback Bayer 4×4 cố định, không hạt ngẫu nhiên theo thời gian.
  // Bias +0,35 prefilter lá nhỏ; bù coverage ở trên giữ khối tán khi mip chuyển.
  if ( uA2C > 0.5 ) {
    hpTex.a = clamp( ( hpTex.a - 0.43 ) / max( fwidth( hpTex.a ), 0.035 ) + 0.5, 0.0, 1.0 );
  } else {
    float hpThreshold = 0.43 + ( hpBayer( gl_FragCoord.xy ) - 0.5 ) * min( 0.16, fwidth( hpTex.a ) );
    hpTex.a = step( hpThreshold, hpTex.a );
  }
#endif
#ifdef HP_WASHT
  if ( vHpWT < 0.999 ) {
    float hpWl = smoothstep( 0.28, 0.55, dot( hpTex.rgb, vec3( 0.3, 0.59, 0.11 ) ) );
    hpTex.rgb *= mix( vec3( 1.0 ), vHpWT * mix( vec3( 1.0, 0.97, 0.9 ), vec3( 1.0 ), vHpWT ), hpWl );
  }
#endif
#if !defined( HP_COLOR ) && !defined( HP_IMP )
  // ShadowMap chép alphaTest từ vật liệu màu: chốt ngưỡng thật của mặt nạ ngay tại đây.
  hpTex.a = step( 0.43, hpTex.a );
#endif
  diffuseColor *= hpTex;
#endif`;
// "cây thật": LÁ TRONG MỜ phụ thuộc HƯỚNG NHÌN — nhìn NGƯỢC nắng qua tán: lá sáng rực (mạnh ở mép/viền mỏng — rim), nhìn thuận
// nắng: chỉ xuyên sáng khuếch tán nhẹ; + trời xuyên qua mặt khuất. Bản cũ: 0,32 × đều theo −normal (tán "phẳng"). Theo cường độ
// đèn hiện tại → đêm tự tắt. Không thêm JS/khung (chỉ ALU).
const FRAG_TRANSL = `#include <lights_fragment_end>
if ( vHpLeaf > 0.5 ) {
  vec3 hpV = normalize( vViewPosition );
  vec3 hpTr = vec3( 0.0 );
  #if NUM_HEMI_LIGHTS > 0
    hpTr += getHemisphereLightIrradiance( hemisphereLights[ 0 ], - normal ) * 0.26;
  #endif
  #if NUM_DIR_LIGHTS > 0
    vec3 hpL = directionalLights[ 0 ].direction;
    float hpBack = pow( saturate( dot( - hpV, hpL ) ), 4.0 );
    float hpRim = 1.0 - abs( dot( normal, hpV ) );
    // phản biện vòng 1 ("ô vuông xanh chanh"): pháp tuyến chiếu sáng gần như HẰNG trên 1 thẻ → rim/ngược nắng sáng ĐỀU cả thẻ,
    // lộ mép vuông. Nay theo ĐỘ SÁNG từng điểm ảnh lá (lá mỏng/sáng xuyên nhiều, lá tối/lõi chùm gần 0 → hạt lá, không thành
    // tấm) + rim bị chặn (0,45-0,75 thay 0,3-1,0)
    float hpTw = smoothstep( 0.03, 0.17, dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) ) );
    hpTr += directionalLights[ 0 ].color * ( 0.18 * max( dot( - normal, hpL ), 0.0 ) + hpBack * ( 0.45 + 0.3 * hpRim ) * 0.4 * hpTw );
  #endif
  // Đèn đường chiếu từ dưới: lá mỏng nhận một phần ánh sáng ở mặt khuất.
  // Dùng đúng màu/cự ly/suy giảm của đèn hiện có, không cộng emissive vào tán đêm.
  #if NUM_POINT_LIGHTS > 0
    IncidentLight hpLamp;
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
      getPointLightInfo( pointLights[ i ], geometryPosition, hpLamp );
      hpTr += hpLamp.color * ( 0.55 * max( dot( - normal, hpLamp.direction ), 0.0 ) );
    }
    #pragma unroll_loop_end
  #endif
  reflectedLight.indirectDiffuse += hpTr * BRDF_Lambert( diffuseColor.rgb );
}`;
function patchShader(sh, depth) {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL + (depth ? '' : 'varying float vHpLeaf;\nvarying float vHpFade;\nvarying float vHpWT;\n'))
    .replace('#include <begin_vertex>', VERT_BEGIN + (depth ? '' : '\nvHpLeaf = step( 1.5, aKind );' + NEAR_FADE_V + WASH_TONE_V))
    // gốc quét vôi: instance không vôi → dời uv sang ô vỏ (ngay bên trái trong atlas); có vôi → dời v trong ô WASH theo phần lẻ
    // aInst.y (mép vôi 0,8-1,5 m mỗi cây — trước: mọi cây vôi đúng cùng độ cao, trắng tinh)
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n#if defined( USE_MAP ) && defined( USE_INSTANCING )\n  if ( aKind > 0.5 && aKind < 1.5 ) { if ( mod( aInst.y, 2.0 ) < 1.0 ) vMapUv.x -= ' + (1 / AT_C).toFixed(6) + '; else vMapUv.y -= ' + (1 / AT_R).toFixed(6) + ' * ( 0.04 + 0.19 * fract( aInst.y ) ); }\n#endif');
  if (!depth) {
    // màu instance (sắc lá) CHỈ nhuộm lá/hoa, không nhuộm thân
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>',
      '#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n  vColor = vec4( 1.0 );\n#endif\n#ifdef USE_COLOR\n  vColor.rgb *= color;\n#endif\n#ifdef USE_INSTANCING_COLOR\n  vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, step( 1.5, aKind ) );\n#endif');
    // 2 mặt nhưng KHÔNG lật pháp tuyến mặt sau: pháp tuyến "vòm tán" đã hướng ra ngoài
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_fragment_end>', FRAG_TRANSL)
      .replace('#include <common>', '#include <common>\nvarying float vHpLeaf;\nvarying float vHpFade;\nvarying float vHpWT;\n#define HP_WASHT\n' + FRAG_COMMON);
  }
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uAtlasPx;\n' + (!depth ? '#define HP_SHARP\n' : '') + (depth ? '' : '#define HP_COLOR\n#define HP_NEARFADE\n')).replace('#include <map_fragment>', FRAG_MAP);
}

// =====================================================================================================
// 5b) IMPOSTOR XA ("cây thật" 21/10/2026). Thay 12 nhóm kit XA (15-38 thẻ/cây ⇒ "kẹo mút" tròn trên que, ~0,37 M tam giác ở
//     cam_spawn) bằng 1 InstancedMesh: mỗi cây 1 tấm đứng quay theo camera (trục đứng) + 1 tấm ngang = 6 tam giác. Texture
//     NƯỚNG 1 lần ở khung vẽ đầu (scene.onBeforeRender có renderer) từ CHÍNH kit gần: mỗi kit 1 ô nhìn ngang + 1 ô nhìn từ
//     trên (kit có hoa: thêm cặp ô nở hoa — shader chọn theo lịch). Lưu sRGB PREMULTIPLIED (alpha nhị phân, mip đúng) để dùng
//     chung FRAG_MAP. Chiếu sáng: pháp tuyến CẦU dựng lại trong fragment từ toạ độ tấm ⇒ khối tán xa có mặt nắng/mặt râm như
//     kit gần (không phẳng). Tấm đứng mờ dần khi nhìn dốc xuống (> ~45°), tấm ngang hiện dần (ảnh vệ tinh/flycam).
// =====================================================================================================
function impostorGeo() {
  const g = new THREE.BufferGeometry(), A = [];
  for (const row of [0, 1, 2]) for (const x of [-1, 1]) A.push(x, row, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.push(x, z, 1);
  const n = A.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('aImp', new THREE.Float32BufferAttribute(A, 3));
  g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 6, 7, 8, 6, 8, 9]);
  return g;
}
const IMP_VERT = `
  vec3 hpO = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
  vec3 hpTC = cameraPosition - hpO;
  float hpDist = length( hpTC );
  vec3 hpFw = normalize( vec3( hpTC.x, 0.0, hpTC.z ) + vec3( 1e-4, 0.0, 0.0 ) );
  vec3 hpRw = vec3( hpFw.z, 0.0, - hpFw.x );
  float hpElev = clamp( hpTC.y / max( hpDist, 1.0 ), - 1.0, 1.0 );
  vec4 hpK = uImpK[ int( aShape.w + 0.5 ) ];
  float hpRank = aInst.x, hpS = uBloom.x;
  if ( hpRank > 1.5 ) { hpRank -= 2.0; hpS = uBloom.y; }
  float hpCell = ( hpK.y >= 0.0 && ( hpS - hpRank ) * 8.0 > 0.5 ) ? hpK.y : hpK.x;
  float hpB = aShape.x, hpT = aShape.y, hpW = aShape.z;
  vec3 hpPos; vec2 hpUv;
  if ( aImp.z < 0.5 ) {
    float hpY = aImp.y < 0.5 ? 0.0 : ( aImp.y < 1.5 ? hpB : hpT );
    float hpVf = aImp.y < 0.5 ? 0.0 : ( aImp.y < 1.5 ? hpK.z : 1.0 );
    hpPos = hpRw * ( aImp.x * hpW ) + vec3( 0.0, hpY, 0.0 );
    float hpSwy = ( aImp.y > 1.5 ? 1.0 : aImp.y > 0.5 ? 0.35 : 0.0 ) * uWind * 0.22;
    hpPos.xz += hpSwy * vec2( sin( uTime * 0.83 + aInst.z ), cos( uTime * 0.67 + aInst.z * 1.3 ) );
    hpUv = vec2( aImp.x * 0.5 + 0.5, hpVf );
    vHpS = vec3( aImp.x, ( hpY - hpB ) / max( hpT - hpB, 0.5 ) * 2.0 - 1.0, 0.0 );
    vHpR = ( viewMatrix * vec4( hpRw, 0.0 ) ).xyz; vHpU = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; vHpF = ( viewMatrix * vec4( hpFw, 0.0 ) ).xyz;
    objectNormal = hpFw;
    vHpEl = 1.0 - smoothstep( 0.68, 0.92, hpElev );
  } else {
    float hpC = cos( aInst.z ), hpSn = sin( aInst.z );
    vec2 hpQ = vec2( aImp.x * hpC - aImp.y * hpSn, aImp.x * hpSn + aImp.y * hpC ) * hpW;
    hpPos = vec3( hpQ.x, hpB + 0.66 * ( hpT - hpB ), hpQ.y );
    hpUv = aImp.xy * 0.5 + 0.5;
    hpCell += 1.0;
    vHpS = vec3( aImp.x, aImp.y, 1.0 );
    vHpR = ( viewMatrix * vec4( hpC, 0.0, hpSn, 0.0 ) ).xyz; vHpU = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; vHpF = ( viewMatrix * vec4( - hpSn, 0.0, hpC, 0.0 ) ).xyz;
    objectNormal = vec3( 0.0, 1.0, 0.0 );
    vHpEl = smoothstep( 0.38, 0.78, hpElev );
  }
  #ifdef USE_MAP
    vMapUv = vec2( ( mod( hpCell, 8.0 ) + 0.04 + 0.92 * hpUv.x ) / 8.0, ( floor( hpCell / 8.0 ) + 0.03 + 0.94 * hpUv.y ) / 8.0 );
  #endif
  vHpFade = clamp( ( hpDist - ( uNearR - uFade ) ) / uFade, 0.0, 1.0 );
  vHpLeaf = 1.0;`;
function makeImpostorMaterial(kits) {
  // ô: mỗi kit đang dùng 2 ô (ngang, trên) + kit có hoa thêm 2 ô (nở) — tối đa 64 ô (8×8)
  const slots = [], K = [];
  let c = 0;
  kits.forEach((k, i) => {
    K[i] = new THREE.Vector4(0, -1, 0.3, 0);
    if (!k || c + 2 > 64) return;
    const sl = { kit: i, side: c, fl: -1 }; c += 2;
    if (k.def.flowerCell !== undefined && c + 2 <= 64) { sl.fl = c; c += 2; }
    slots.push(sl);
    K[i].set(sl.side, sl.fl, clamp(k.base / Math.max(0.5, k.top), 0.02, 0.97), 0);
  });
  // đích BỀN không bộ đệm sâu (phản biện vòng 1: 2048² depth ~16 MB VRAM giữ suốt phiên chỉ để nướng 1 lần) — nướng vào đích
  // TẠM có sâu rồi chép sang đây (bakeImpostors); mất/khôi phục ngữ cảnh WebGL → nướng lại (xem 'webglcontextrestored')
  const rt = new THREE.WebGLRenderTarget(IMP_S * 8, IMP_S * 8, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType, format: THREE.RGBAFormat });
  rt.texture.colorSpace = THREE.NoColorSpace; rt.texture.anisotropy = 4;
  const m = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.04, side: THREE.DoubleSide, alphaToCoverage: false });
  m.userData = { rt, slots };
  const NK = Math.max(1, kits.length);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.uniforms.uAtlasPx = { value: new THREE.Vector2(IMP_S * 8, IMP_S * 8) };
    sh.uniforms.uImpK = { value: K };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aImp;\nattribute vec4 aInst;\nattribute vec4 aShape;\nuniform float uTime;\nuniform vec2 uBloom;\nuniform float uWind;\nuniform float uNearR;\nuniform float uFade;\nuniform vec4 uImpK[ ' + NK + ' ];\nvarying float vHpLeaf;\nvarying float vHpFade;\nvarying float vHpEl;\nvarying vec3 vHpS;\nvarying vec3 vHpR;\nvarying vec3 vHpU;\nvarying vec3 vHpF;\n')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3( 0.0, 1.0, 0.0 );\n#ifdef USE_TANGENT\n  vec3 objectTangent = vec3( 1.0, 0.0, 0.0 );\n#endif\n#ifdef USE_INSTANCING\n' + IMP_VERT + '\n#else\n  vec3 hpPos = position; vHpFade = 1.0; vHpEl = 1.0; vHpLeaf = 1.0; vHpS = vec3( 0.0 ); vHpR = vec3( 1.0, 0.0, 0.0 ); vHpU = vec3( 0.0, 1.0, 0.0 ); vHpF = vec3( 0.0, 0.0, 1.0 );\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = hpPos;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uAtlasPx;\nvarying float vHpLeaf;\nvarying float vHpFade;\nvarying float vHpEl;\nvarying vec3 vHpS;\nvarying vec3 vHpR;\nvarying vec3 vHpU;\nvarying vec3 vHpF;\n' + FRAG_COMMON + '#define HP_IMP\n#define HP_SHARP\n')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '') +
        '\n  { vec3 hpA = vHpS.z > 0.5 ? vec3( vHpS.x * 0.5, 1.0, vHpS.y * 0.5 ) : vec3( vHpS.x * 0.8, clamp( vHpS.y, - 1.0, 1.0 ) * 0.55, sqrt( max( 0.15, 1.0 - vHpS.x * vHpS.x - min( vHpS.y * vHpS.y, 1.0 ) * 0.5 ) ) );\n    normal = normalize( vHpR * hpA.x + vHpU * hpA.y + vHpF * hpA.z ); }')
      .replace('#include <lights_fragment_end>', FRAG_TRANSL)
      .replace('#include <map_fragment>', FRAG_MAP);
  };
  m.customProgramCacheKey = () => 'hpvegimp' + NK;
  return m;
}
const BAKE_VS = `precision highp float;
attribute vec3 position; attribute vec2 uv; attribute vec3 color; attribute float aKind;
uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform float uFlower;
varying vec2 vUv; varying vec3 vCol;
void main() {
  vUv = uv; vCol = color; vec3 p = position;
  if ( aKind > 0.5 && aKind < 1.5 ) vUv.x -= ${(1 / AT_C).toFixed(6)};
  if ( aKind > 2.5 && uFlower < 0.5 ) p = vec3( 0.0, -1e4, 0.0 );
  if ( aKind > 1.5 && aKind < 2.5 && fract( aKind ) * 2.5 > 0.97 ) p = vec3( 0.0, -1e4, 0.0 );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
}`;
const BAKE_FS = `precision highp float;
uniform sampler2D map; varying vec2 vUv; varying vec3 vCol;
void main() {
  vec4 t = texture2D( map, vUv );
  if ( t.a < 0.43 ) discard;
  vec3 c = pow( t.rgb / t.a, vec3( 2.2 ) ) * vCol;
  gl_FragColor = vec4( pow( c, vec3( 1.0 / 2.2 ) ), 1.0 );
}`;
// chép texel ↔ texel (đích tạm → rt bền)
const CP_VS = `precision highp float;
attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
const CP_FS = `precision highp float;
uniform sampler2D map; varying vec2 vUv;
void main() { gl_FragColor = texture2D( map, vUv ); }`;
function bakeImpostors(renderer, kits, atlas, impMat) {
  const { rt, slots } = impMat.userData;
  const bs = new THREE.Scene();
  const mk = (fl) => new THREE.RawShaderMaterial({ uniforms: { map: { value: atlas }, uFlower: { value: fl } }, vertexShader: BAKE_VS, fragmentShader: BAKE_FS, side: THREE.DoubleSide });
  const m0 = mk(0), m1 = mk(1), _r = new THREE.Matrix4();
  const put = (geo, mat, cell, top, Rk, Ht) => {
    const col = cell % 8, row = Math.floor(cell / 8), o = new THREE.Mesh(geo, mat);
    o.matrixAutoUpdate = false; o.frustumCulled = false;
    if (!top) o.matrix.makeTranslation(col + 0.5, row + 0.03, 0).multiply(_r.makeScale(0.46 / Rk, 0.94 / Ht, 0.3 / Rk));
    else o.matrix.makeTranslation(col + 0.5, row + 0.5, 0).multiply(_r.makeScale(0.46 / Rk, 0.46 / Rk, 0.3 / Ht)).multiply(_r.makeRotationX(Math.PI / 2));
    bs.add(o);
  };
  for (const sl of slots) {
    const k = kits[sl.kit], Rk = Math.max(0.5, k.radMax), Ht = Math.max(1, k.top);
    put(k.geo, m0, sl.side, false, Rk, Ht); put(k.geo, m0, sl.side + 1, true, Rk, Ht);
    if (sl.fl >= 0) { put(k.geo, m1, sl.fl, false, Rk, Ht); put(k.geo, m1, sl.fl + 1, true, Rk, Ht); }
  }
  const cam = new THREE.OrthographicCamera(0, 8, 8, 0, -10, 10);
  const prevRT = renderer.getRenderTarget(), prevFace = renderer.getActiveCubeFace(), prevMip = renderer.getActiveMipmapLevel();
  const prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
  // đích TẠM có bộ đệm sâu (kit chồng nhau trong ô cần kiểm sâu), không mip; chép 1:1 (texel ↔ texel, NoBlending) sang rt bền
  // rồi giải phóng ⇒ VRAM lâu dài chỉ còn màu + mip của rt
  const tmp = new THREE.WebGLRenderTarget(rt.width, rt.height, { depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.UnsignedByteType, format: THREE.RGBAFormat });
  tmp.texture.colorSpace = THREE.NoColorSpace;
  const cpG = new THREE.PlaneGeometry(2, 2);
  const cpM = new THREE.RawShaderMaterial({ uniforms: { map: { value: tmp.texture } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: CP_VS, fragmentShader: CP_FS });
  const cpS = new THREE.Scene(), cpQ = new THREE.Mesh(cpG, cpM); cpQ.frustumCulled = false; cpS.add(cpQ);
  try {
    renderer.setRenderTarget(tmp); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false);
    renderer.autoClear = false; renderer.render(bs, cam);
    renderer.setRenderTarget(rt); renderer.clear(true, false, false); renderer.render(cpS, cam);   // + sinh mip (generateMipmaps)
  } finally {
    renderer.autoClear = prevAuto; renderer.setRenderTarget(prevRT, prevFace, prevMip); renderer.setClearColor(prevCol, prevA);
    m0.dispose(); m1.dispose(); cpM.dispose(); cpG.dispose(); tmp.dispose();
  }
}

// =====================================================================================================
// 4b) LỊCH TRONG GAME → MÙA HOA (W2-B). Phượng HP: nụ cuối tháng 4, rực tháng 5-6, tàn dần tháng 7, lác đác tháng 8.
//     Bằng lăng: tím rộ tháng 6. Ngoài mùa vẫn ~17% phượng còn vài chùm hoa muộn ("thành phố hoa phượng đỏ" — pano
//     10/2024 gần như toàn xanh). Ngày mặc định 4/10 = ngày của mô hình mặt trời (daynight.js "đầu tháng 10") và của
//     ảnh pano. Ghi đè: ?date=2026-05-25 | ?date=05-25 | ?month=6 (giữa tháng). Ngày tự sang khi đồng hồ game qua 0h.
// =====================================================================================================
const DEFAULT_DOY = 277;      // 4/10
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const doyOf = (m, d) => { let s = 0; for (let i = 0; i < m - 1; i++) s += MDAYS[i]; return s + d; };
const mdOf = (doy) => { let m = 0, d = ((Math.round(doy) - 1) % 365 + 365) % 365 + 1; while (d > MDAYS[m]) { d -= MDAYS[m]; m++; } return [m + 1, d]; };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// tỉ lệ cây ĐANG NỞ theo ngày trong năm: [phượng, bằng lăng]
// W3-G (AUDIT3 FP-7 mục 1): NGOÀI MÙA 0,17 → 0,02 — pano 10/2024 không có phượng đỏ nào (340/372/001/042 bị chấm lỗi "phượng
// nở đỏ tháng 10"); W2-B để 17% "hoa muộn" cho "thành phố hoa phượng đỏ" — ảnh thật thì không. Mùa rộ (20/5-5/7) giữ nguyên.
export function bloomShare(doy) {
  const ph = 0.02 + 0.78 * sstep(118, 142, doy) * (1 - sstep(186, 224, doy));
  const bl = 0.02 + 0.76 * sstep(130, 154, doy) * (1 - sstep(190, 218, doy));
  return [ph, bl];
}
function parseDateParam() {
  try {
    const q = new URLSearchParams(location.search), v = q.get('date'), mo = q.get('month');
    if (v) { const p = v.split('-').map(Number), m = p.length >= 3 ? p[1] : p[0], d = p.length >= 3 ? p[2] : p[1]; if (m >= 1 && m <= 12) return doyOf(m, clamp(d || 15, 1, MDAYS[m - 1])); }
    if (mo) { const m = Math.round(+mo); if (m >= 1 && m <= 12) return doyOf(m, 15); }
  } catch (e) { /* node / không có location */ }
  return DEFAULT_DOY;
}

// ---- KÍCH THƯỚC THẬT theo loài (m): cây đường phố trung tâm HP, hiệu chỉnh theo pano 10/2024 (pano_001/036/055/085/
// 007): [cao min, cao max, mép tán dưới min, max, bán kính tán min, max]. Mép dưới tán = chiều cao THÂN TRỐNG đã tỉa
// chừa lối đi + xe tải (cây lớn 5-7,5 m, phượng 4,2-5,6 m, bàng tầng dưới 3,8-5 m); trước W2-B cây phố t/r co ĐỀU
// cả cây nên tán phượng xuống 2,6-3 m, che kín mặt tiền + nửa khung pano (pano_071/085/141).
const SPX = [
  [12, 21, 5.0, 7.5, 3.8, 6.8],      // xà cừ
  [9, 13.5, 3.8, 5.0, 3.4, 5.4],     // bàng
  [8, 12, 4.2, 5.6, 3.6, 5.8],       // phượng
  [12, 19, 5.0, 7.0, 3.4, 5.4],      // sấu
  [7, 10.5, 3.2, 4.2, 2.4, 3.6],     // bằng lăng
  [10, 16, 0, 0, 0, 0],              // cau vua (chỉ co theo cao)
  [6, 9.5, 3.6, 5.2, 1.6, 2.8],      // cắt cụt (mép tán = chạc cụt + chồi)
  [13, 18, 4.0, 5.5, 7.0, 10.0],     // đa/si
  [4.0, 6.5, 2.2, 3.0, 1.1, 1.9],    // cây non chống cọc (pano_541: 5-7 m, tán từ ~2,5 m)
  [1.7, 3.4, 0.5, 0.9, 0.6, 1.25],   // W3-G cây cảnh cắt tỉa tròn / cây thế (đảo giao thông pano_304)
  [14, 19, 4.0, 5.5, 8.0, 11.0],     // W3-G me tây / muồng (rain tree — hero pano_001)
  [7.5, 11, 3.4, 4.6, 3.0, 4.6],     // W3-G cắt trụi "bộ xương" (mép tán = chạc cành cưa; tán = tầm cành cụt)
  [4.5, 8.5, 0, 0, 0, 0],            // "cây thật" cọ quạt (chỉ co theo cao)
];
const FACADE_CLEAR = 1.5;   // tán cách mặt tiền ≥ 1,5 m (ép nửa tán phía tường — tán lệch ra lòng đường, không đủ thì thu nhỏ)
const SQ_MAX = 0.72;        // ép tối đa nửa tán phía tường còn 28% bán kính
// nghiêng TỰ NHIÊN tối đa (độ) của thân trên đoạn gốc vôi → chạc (cây đứng tự do; cây sát nhà/cây non/cắt cụt: 0)
const LEAN_NAT_DEG = 5.5;
// facadeFit: 16 điểm mép tán (dây cung/2 ≤ 0,2R ≤ 1,36 m < 1,45 m → cạnh tường cắt qua mép tán luôn bị bắt), bảng cos/sin dựng 1 lần
const FIT_N = 16, FIT_C = new Float64Array(FIT_N), FIT_S = new Float64Array(FIT_N);
for (let q = 0; q < FIT_N; q++) { FIT_C[q] = Math.cos(q * 2 * Math.PI / FIT_N); FIT_S[q] = Math.sin(q * 2 * Math.PI / FIT_N); }
// LM_POLY làm "tường" cao (địa danh) — bbox để lọc nhanh. BỎ các đa giác KHUÔN VIÊN/quảng trường (tường rào/hè trống,
// tán cây vươn qua rào là đúng thật): square, trường học, chùa Hàng, Cung VH Việt Tiệp, khuôn viên + bãi xe BV Việt Tiệp
const LM_OPEN = new Set(['square', 'thptnq', 'thcsnq', 'thcstp', 'chuahang', 'viettiep', 'bvviettiep']);
const LMW = Object.entries(LM_POLY).filter(([k]) => !LM_OPEN.has(k)).map(([, P]) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { P, x0, z0, x1, z1 }; });
// tán (tâm gốc x,z, mép dưới B m, bán kính R m) vướng mặt tiền nào cao hơn mép tán? → {sq (0..SQ_MAX tỉ lệ ép nửa tán
// phía tường), nx, nz (pháp tuyến tường → lòng đường), R (m), d (m, gốc → tường gần nhất)}.
// Chỉ tường cao ≥ mép tán − 0,3 m (tán xoè trên mái nhà 1 tầng là bình thường). Gốc nằm TRONG nhà/địa danh → bỏ qua.
function facadeFit(x, z, B, R, fp, D, CB) {
  const out = { sq: 0, nx: 0, nz: 0, R, d: 1e9 };
  if (!fp || !D) return out;
  const S = R + FACADE_CLEAR + 0.5, E = [];
  let best = 1e9, nx = 0, nz = 0;
  const edge = (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + t * dx, qz = az + t * dz, d = Math.hypot(x - qx, z - qz);
    if (d > S) return;
    E.push(ax, az, bx, bz, d);
    if (d < best && d > 1e-3) { best = d; nx = (x - qx) / d; nz = (z - qz) / d; }
  };
  let inside = false;
  fp.near(x, z, S, (b) => {
    if (inside) return;
    if (heightOf(D.floors[b]) + PARAPET_H < B - 0.3) return;
    if (fp.inside(b, x, z)) { inside = true; return; }
    for (let v = D.vStart[b], e = D.vStart[b + 1], w = e - 1; v < e; w = v++) edge(D.x[w], D.z[w], D.x[v], D.z[v]);
  });
  // nhà ô dựng tay GIỮ LẠI (cell sink, claim 'cell' hộp nhỏ < 1500 m² = 1 công trình, không phải khuôn viên): tường
  // cao không rõ → coi là cao; gốc trong hộp → bỏ qua hộp (cây trong sân)
  if (CB && !inside) {
    const a = CB.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32));
    if (a) for (const c of a) {
      if (x < c.x0 - S || x > c.x1 + S || z < c.z0 - S || z > c.z1 + S) continue;
      const dx = x - c.cx, dz = z - c.cz, lx = dx * c.cs - dz * c.sn, lz = dx * c.sn + dz * c.cs;
      if (Math.abs(lx) <= c.hx && Math.abs(lz) <= c.hz) continue;
      const P = c.P;
      for (let i = 0, j = 3; i < 4; j = i++) edge(P[j][0], P[j][1], P[i][0], P[i][1]);
    }
  }
  for (const L of LMW) {
    if (inside || x < L.x0 - S || x > L.x1 + S || z < L.z0 - S || z > L.z1 + S) continue;
    const P = L.P; let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
    if (c) { inside = true; break; }
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) edge(P[j][0], P[j][1], P[i][0], P[i][1]);
  }
  out.d = best;
  if (inside || best >= R + FACADE_CLEAR) return out;
  // TÁN LỆCH (review W2-B: dời tán ≤ 1,6 m trên đoạn thân gốc vôi→chạc 1,4-3,3 m = thân gãy 20-55°, pano thật thân gần
  // thẳng đứng): THÂN GIỮ THẲNG, nửa tán phía tường bị ÉP về trục thân theo pháp tuyến mặt tiền gần nhất — (1−s)·R ≤
  // khoảng trống (best − 1,5 m), s ≤ SQ_MAX (cây sát nhà ở HP bị tỉa phẳng phía nhà, tán vươn ra lòng đường). Không đủ
  // (thân quá sát tường) → thu R. Rồi kiểm MỌI tường trong tầm (góc phố/nhà thứ 2) với hình tán đã ép → thu dần R.
  const room = best - FACADE_CLEAR, Rmin = Math.max(1.2, R * 0.42), tx = -nz, tz = nx;
  let Rf = R, s = 1 - room / R;
  if (s > SQ_MAX) { s = SQ_MAX; Rf = Math.max(Rmin, Math.min(R, room / (1 - SQ_MAX))); }
  if (s < 0) s = 0;
  // hình tán ép: điểm (a theo pháp tuyến n — dương = phía đường, b theo tiếp tuyến); a < 0 bị nhân (1−s); FIT_N điểm mép
  const clearOK = (Rc, sc) => {
    const k = 1 - sc;
    for (let q = 0; q < FIT_N; q++) {
      const ca = FIT_C[q], a = ca < 0 ? ca * k : ca, b = FIT_S[q];
      const px = x + (nx * a + tx * b) * Rc, pz = z + (nz * a + tz * b) * Rc;
      for (let e = 0; e < E.length; e += 5) {
        if (E[e + 4] - Rc >= FACADE_CLEAR) continue;     // cạnh xa hơn R + 1,5 m tính từ gốc: không điểm mép nào chạm
        const ax = E[e], az = E[e + 1], dx = E[e + 2] - ax, dz = E[e + 3] - az, L2 = dx * dx + dz * dz || 1;
        let t = ((px - ax) * dx + (pz - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        if ((px - ax - t * dx) ** 2 + (pz - az - t * dz) ** 2 < (FACADE_CLEAR - 0.05) ** 2) return false;
      }
    }
    // cạnh tường nằm GỌN trong tán (nhà nhỏ/ki-ốt): điểm gần thân nhất của cạnh lọt trong hình tán
    for (let e = 0; e < E.length; e += 5) {
      if (E[e + 4] >= Rc) continue;
      const ax = E[e], az = E[e + 1], dx = E[e + 2] - ax, dz = E[e + 3] - az, L2 = dx * dx + dz * dz || 1;
      let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + t * dx - x, qz = az + t * dz - z;
      let a = qx * nx + qz * nz; const b = qx * tx + qz * tz;
      if (a < 0) a /= Math.max(k, 0.05);
      if (a * a + b * b < Rc * Rc) return false;
    }
    return true;
  };
  for (let it = 0; it < 12 && !clearOK(Rf, s); it++) {
    if (Rf <= Rmin + 1e-3) break;
    Rf = Math.max(Rmin, Rf * 0.88);
    s = Math.min(SQ_MAX, Math.max(0, 1 - room / Rf));
  }
  out.sq = s; out.nx = nx; out.nz = nz; out.R = Rf;
  return out;
}

let _built = null;
// ctx: { groundHeight, R, lakeSD, hdTreeBelt, colliders?, fpGrid?, fpData? }
export function buildTrees(scene, ctx = {}) {
  let vegX = null;
  const t0 = performance.now();
  if (ctx.lakeSD || ctx.hdTreeBelt) _ctx = Object.assign({}, _ctx, ctx);
  const R = (ctx.R || 1600) + 120;
  // ---- giải hàng đợi → bản ghi cây ----
  scene.updateMatrixWorld(true);
  const inScene = (o) => { for (let p = o; p; p = p.parent) if (p === scene) return true; return false; };
  const recs = [];
  const _v = new THREE.Vector3();
  // ---- KIỂM VỊ TRÍ cây xếp hàng từ các helper cũ (cells/công viên/hồ…): toạ độ của chúng có từ thời lòng đường/nhà
  // vẽ tay — đo 2026-10-04: 118 cây đứng TRONG LÒNG ĐƯỜNG (hàng 4,5 m tính từ tim phố 's' hw 5; cau giữa tim…),
  // 125 cây TRONG footprint nhà thật (buildings_real), 60 cặp gốc < 3 m. Xử lý: cây trong lòng p/s/t/r cách tim
  // ≥ 0,5 m → DỜI ra hố cây xsection.treePitLine cùng phía (nếu chỗ mới sạch: không lòng đường/nhà/≤ 3 m camera pano);
  // còn lại (giữa tim / trong ngõ h / phố đi bộ w / trong nhà thật /
  // trùng gốc < 1,8 m) → BỎ. Collider gốc do helper thêm ở đúng (x,z) cũ: dời theo hoặc tách khỏi bản đồ (x=1e7 —
  // cùng object nằm trong chỉ mục lưới colIdx của world.js nên không cần xây lại). o.median = cây dải phân cách
  // (đứng trên dải bê tông vẽ đè lên lòng đường) → miễn kiểm lòng đường.
  const fpG = footprints(ctx), RI = _ri;
  const CI = new Map();
  const ckey = (x, z) => Math.round(x * 100) * 4194304 + Math.round(z * 100);   // khoá số (cm) — |z·100| < 2^21
  for (const c of (ctx.colliders || [])) if (c.r <= 2.2) { const k = ckey(c.x, c.z); let a = CI.get(k); if (!a) CI.set(k, (a = [])); a.push(c); }
  const colAt = (x, z) => CI.get(ckey(x, z)) || [];
  // collider nhỏ (cột/đèn/đạo cụ WP7/gốc cây khác, r ≤ 1,2) — chỗ DỜI tới không được đè lên (như nearProp ở plantStreetTrees)
  const SG = new Map();
  for (const c of (ctx.colliders || [])) if (c.r <= 1.2) { const k = Math.floor(c.x / 8) * 100003 + Math.floor(c.z / 8); let a = SG.get(k); if (!a) SG.set(k, (a = [])); a.push(c); }
  const smallColNear = (x, z, own) => { const ci = Math.floor(x / 8), cj = Math.floor(z / 8); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const a = SG.get(i * 100003 + j); if (!a) continue; for (const c of a) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 0.55) ** 2 && !(own && own.includes(c))) return true; } return false; };   // own: collider của chính cây
  const fix = { moved: 0, road: 0, fp: 0, dup: 0, pano: 0, deck: 0, hero: 0 };
  // cây HERO đích danh (o.big — đa/me đo theo ảnh): cây KHÁC (mọi nguồn: helper cells chạy trước plantStreetTrees) trong 0,6 R
  // của nó → bỏ (phiên 3: cây hố vỉa hè của cell đứng ngay trước gốc đa pano_400, cách 6,7 m)
  const HEROQ = Q.filter((e) => e.o.big && !e.parent).map((e) => [e.x, e.z, (e.o.r || 8) * 0.6]);
  const nearHeroQ = (x, z) => HEROQ.some(([hx, hz, hr]) => (hx - x) ** 2 + (hz - z) ** 2 < hr * hr);
  const DG = new Map(), dkey = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
  const dupNear = (x, z, r) => { const ci = Math.floor(x / 4), cj = Math.floor(z / 4); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const a = DG.get(i * 100003 + j); if (!a) continue; for (let q = 0; q < a.length; q += 2) if ((a[q] - x) ** 2 + (a[q + 1] - z) ** 2 < r * r) return true; } return false; };
  // đoạn đường mà điểm lọt vào lòng (cách tim < nửa lòng − 0,3) — null nếu không
  const roadHit = (x, z) => {
    if (!RI) return null;
    const a = RI.sg.get(Math.floor(x / RI.SC) * 100003 + Math.floor(z / RI.SC)); if (!a) return null;
    let best = null, bd = 1e9;
    for (const id of a) { const s = RI.segs[id], d = RI.segD(x, z, s); if (d < s.hw - 0.3 && d - s.hw < bd) { bd = d - s.hw; best = s; } }
    return best;
  };
  for (const e of Q) {
    let x = e.x, z = e.z, y = e.o && e.o.y;
    if (e.parent) {
      if (!inScene(e.parent)) continue;          // nhóm đã bị gỡ (cell sink) → bỏ cây trong đó
      _v.set(e.lx, 0, e.lz).applyMatrix4(e.parent.matrixWorld); x = _v.x; z = _v.z; y = _v.y;
    }
    if (x * x + z * z > R * R) continue;
    if (!e.o.median) {
      let drop = null, movedCols = null;
      const s = roadHit(x, z);
      if (s) {
        const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1;
        const t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / L2, 0, 1), qx = s.ax + t * dx, qz = s.az + t * dz, d = Math.hypot(x - qx, z - qz);
        if ('psrt'.includes(s.c) && d >= 0.5) {
          const off = treePitLine(s), nx = qx + (x - qx) / d * off, nz = qz + (z - qz) / d * off;
          if (!roadHit(nx, nz) && !onCarriage(nx, nz) && (e.parent || fpG.at(nx, nz) < 0) && !panoBlocked(nx, nz) && !smallColNear(nx, nz, e.parent ? null : colAt(x, z))) {
            if (!e.parent) { movedCols = colAt(x, z); for (const c of movedCols) { c.x = nx; c.z = nz; } }
            x = nx; z = nz; y = undefined; fix.moved++;
          } else drop = 'road';
        } else drop = 'road';
      }
      if (!drop && onCarriage(x, z)) drop = 'road';   // W2-A: gốc trên nhựa khe đường đôi/đa giác nút giao (roadHit chỉ biết dải tim ROADS_DT)
      if (!drop && !e.parent && fpG.at(x, z) >= 0) drop = 'fp';
      if (!drop && panoBlocked(x, z)) drop = 'pano';   // cây cell/hồ/OSM/vườn chưa qua lọc camera (Đợt 7: theo ảnh trong 6 m)
      if (!drop && !e.o.big && HEROQ.length && nearHeroQ(x, z)) drop = 'hero';
      if (!drop && dupNear(x, z, 1.8)) drop = 'dup';
      if (!drop && ctx.dropAt && ctx.dropAt(x, z)) drop = 'deck';   // W3-F: gốc dưới mặt cầu nâng thấp (thân/tán xuyên mặt cầu)
      if (drop) {
        fix[drop]++;
        if (!e.parent) { const c = (movedCols || colAt(e.x, e.z)).pop(); if (c) { c.x = 1e7; c.z = 1e7; } }   // 1 collider / cây bỏ (kể cả vừa dời)
        continue;
      }
    }
    { const k = dkey(x, z); let a = DG.get(k); if (!a) DG.set(k, (a = [])); a.push(x, z); }
    const gy = ctx.groundHeight ? ctx.groundHeight(x, z) : 2;
    if (y === undefined || Math.abs(y - gy) > 1.5) y = gy;
    let sp, V = null;
    const o = e.o, ri = o.ri ?? -1;
    // W3-G: cây DẢI PHÂN CÁCH / CÔNG VIÊN / VƯỜN HOA (claim 'park' = đa giác PARKS) → mức cắt cụt theo ngữ cảnh polP
    // (cây hố vỉa hè GIÁP công viên/vườn hoa cũng tính: pano_400_h270 hàng cây hè phía vườn hoa cắt trụi như cây trong vườn)
    // (dò mép vườn 8 hướng CHỈ khi có pano ≤ 60 m nói cây dải/vườn bị cắt — nơi khác kết quả như nhau, đỡ ~50k lần claimAt)
    const park = e.kind === 'park' || !!o.median || !!claimAt(x, z, PK) || (panoMax(x, z, 16, 60) > 0 && nearParkEdge(x, z));
    if (e.kind === 'shade' || e.kind === 'street' || e.kind === 'park') ({ sp, V } = resolveSpecies(x, z, e.kind, ri, park));
    else sp = KIND_OF[e.kind] ?? SP.XACU;
    if (!V) V = vegAt(x, z, ri, park);
    const ev = { palm: 0, young: 0, topi: 0 };
    // W3-G: CAU/CỌ KHÔNG BẰNG CHỨNG (helper cũ đặt đích danh 'cau'): pano ≤ 35 m tả cây không có cau, không pano ≤ 70 m nào
    // có cau → cây bóng mát theo vùng (AUDIT3: cau "mọc" ở 046/056/441)
    // W3-G review: o.exact = loài/dáng người gọi đặt CỐ Ý (cây non dải dạo ven sông W3-F, cây non quảng trường) → BỎ QUA
    // mọi luật bằng chứng đổi loài/cắt/vòm/nghiêng kè (palm→shade, non→shade, →TOPI, →cắt cụt/LOP, tun, tilt)
    const ex = !!o.exact;
    if (!ex && sp === SP.CAU && e.kind === 'cau' && !o.median && palmUnseen(x, z)) { sp = resolveSpecies(x, z, 'shade', ri, park).sp; ev.palm = 1; }
    // Đợt 6 W6-D: CAU/CỌ CHỈ NƠI ẢNH THẤY — ≥ 2 view ảnh thật thấy chỗ này (tầm cây 4–60 m) mà không view nào có nhóm cau/cọ ở đúng
    // góc/nửa khung/tầm (±6°) → cây bóng mát theo vùng (mọi nguồn: helper đích danh, cây vườn/công viên, dải phân cách)
    if (!ex && sp === SP.CAU && HAS_VIEW_EV) { const h = evHasSpecies(x, z, 4); if (h.views >= 2 && !h.hit) { sp = resolveSpecies(x, z, 'shade', ri, park).sp; ev.palm = 1; _palmEv++; } }
    // W3-G: CÂY NON đích danh (helper cells) nơi pano gần nói hàng cây LỚN/RỢP mà không nhắc cây non (239/271/501 "cây cổ thụ")
    if (!ex && sp === SP.NON && e.kind === 'non' && V.near && V.young <= 0.03 && (V.tunnel || V.dens === 3)) { sp = resolveSpecies(x, z, 'shade', ri, park).sp; ev.young = 1; }
    // W3-G: ĐẢO GIAO THÔNG có cây cảnh cắt tỉa tròn (pano_304 nút HVT: "topiary và bonsai thế trên đảo & dải phân cách, hàng
    // cây non ven đường") → cây KHÔNG ở hố vỉa hè (đảo, dải, bãi cỏ) ≤ 35 m thành TOPI; cây hố vỉa hè theo pano (cây non)
    if (!ex && !o.pit && sp !== SP.CAU && panoMax(x, z, 18, 35) && sp !== SP.DA && sp !== SP.ME && sp !== SP.TOPI && !o.big) { sp = SP.TOPI; ev.topi = 1; }
    // hero GLB (showcase, luôn nở đỏ) chỉ trong HERO_SHOW_R quanh Nhà hát + không chắn khung pano (heroSpotOk) — còn lại: phượng thủ
    // tục nở theo LỊCH như mọi cây (W2-B: trước 57 hero rải cả dải trung tâm + vườn hoa → "vòm đỏ" khắp nơi tháng 10)
    const heroOk = sp === SP.PHUONG && o.hero !== undefined && o.hero >= 0 && Math.hypot(x - OPERA[0], z - OPERA[1]) < HERO_SHOW_R && heroSpotOk(x, z);
    // CẮT CỤT / TỈA TRƠ theo bằng chứng pano (bão Yagi 9/2024 → pano 10/2024): loài đặt đích danh bởi helper cũ
    // (phượng allée, xà cừ vườn hoa…) cũng bị cắt khi pano ≤ 60 m nói "cắt cụt/trụi" — trước chỉ cây 'shade/street/park'.
    // W3-G: mức ≥ 5 → phần lớn thành "bộ xương" cắt trụi (LOP); helper 'catcut' trong vùng cắt trụi nặng cũng vậy
    // "cây thật": CỌ QUẠT — chỗ còn là cau (đã qua luật bằng chứng) trong công viên/vườn/sân khuôn viên 45 % (ảnh 003/014/230:
    // cọ quạt ở công viên, khuôn viên). Phản biện vòng 1 (A/B mù pano_062_h315: "cau vua cao như ảnh thật → cọ quạt thấp"):
    // KHÔNG đổi trên hè phố (đọc ảnh chưa từng ghi cọ quạt hè phố trung tâm), KHÔNG đổi cây cau trồng cao ≥ 9 m (cau sân vườn
    // 9-13 m — cọ kẹp ≤ ~9,5 m), KHÔNG đổi khi view ảnh quanh đó THẤY cau/cọ (đọc ảnh chỉ ghi "palm", phần lớn là cau vua cao)
    if (sp === SP.CAU && !ex && !o.big && (park || o.src === 6) && !(o.h >= 9) && hxz(x, z, 91) < 0.45 && !(HAS_VIEW_EV && evHasSpecies(x, z, 4).hit > 0)) sp = SP.CO;
    const NOCUT = isPalm(sp) || sp === SP.DA || sp === SP.NON || sp === SP.CATCUT || sp === SP.LOP || sp === SP.TOPI || sp === SP.ME || !!o.big || ex;
    if (!heroOk && V.near && V.polLvl > 0 && !NOCUT && hxz(x, z, 5) < V.pollard * (park ? 1 : 0.85)) sp = cutSpecies(x, z, V.polLvl);
    else if (!ex && sp === SP.CATCUT && e.kind === 'catcut' && V.polLvl >= 5 && hxz(x, z, 64) < 0.6) sp = SP.LOP;
    const kits = SP_KITS[sp];
    const kit = kits[o.variant !== undefined ? o.variant % kits.length : (hxz(x, z, 41) * kits.length) | 0];
    // ---- KÍCH THƯỚC THẬT (m): cao H, mép dưới tán B, bán kính tán R — phân bố lệch về cây nhỏ/vừa (u^1,25) cho đa dạng;
    // cấp phố (o.sz) thu cao + tán nhưng KHÔNG hạ mép tán dưới mức tỉa tối thiểu của loài; h/r của helper cũ nặng 50%
    // W3-G: VÒM CÂY (o.tun từ plantStreetTrees / pano gần nói "rợp, che kín phố"): cây LỚN (u ≥ 0,45), tán ×1,35 vươn ra
    // lòng đường, mép tán thấp hơn 0,7 m, không tỉa trơ, kín tán (AUDIT3 TREEDENS 166/111/129/138/492: "tán 10-14 m giao nhau")
    const tun = !NOCUT && sp !== SP.CATCUT && sp !== SP.LOP && (o.tun || (V.tunnel && (e.kind === 'street' || e.kind === 'shade')));
    // Đợt 6 W6-D: cỡ TÁN đọc từ ảnh thật (o.cs: 0 nhỏ < 3 m · 1 vừa 3–7 m · 2 lớn > 7 m) → khoảng u riêng (nhỏ 0–0,4 · vừa 0,3–0,75 ·
    // lớn 0,65–1 + tán ×1,12)
    const T = SPX[sp], u = tun ? 0.45 + 0.55 * hxz(x, z, 42) : o.big ? 0.8 + 0.2 * hxz(x, z, 42) : o.cs !== undefined ? [0, 0.3, 0.65][o.cs] + [0.4, 0.45, 0.35][o.cs] * hxz(x, z, 42) : hxz(x, z, 42), s = u ** 1.25, szf = tun ? 1 : o.sz || 1;
    let H = lerp(T[0], T[1], s) * szf;
    let B = Math.max(lerp(T[2], T[3], clamp(0.55 * s + 0.45 * hxz(x, z, 48), 0, 1)) * (0.92 + 0.08 * szf), T[2] * 0.95);
    let Rr = lerp(T[4], T[5], clamp(0.65 * s + 0.35 * hxz(x, z, 49), 0, 1)) * (0.75 + 0.25 * szf);
    if (o.h) H = clamp(lerp(H, o.h, 0.5), T[0] * 0.8, T[1] * 1.12);
    if (o.r) Rr = clamp(lerp(Rr, o.r, 0.5), T[4] * 0.8, T[5] * 1.1);
    if (tun) { Rr = Math.min(Rr * 1.35, T[5] * 1.3); B = Math.max(T[2] * 0.8, B - 0.7); }
    if (o.cs === 2 && !tun) { Rr = Math.min(Rr * 1.12, T[5] * 1.15); B = Math.max(T[2] * 0.85, B - 0.4); }
    // cây HERO đích danh (o.big): đúng cao/tán đo trên ảnh, tán RŨ THẤP (đa/me cổ thụ: mép tán ~4 m — phiên 3: trộn 50% với cỡ
    // ngẫu nhiên + mép 5,2 m ⇒ tán đa 400 bắt đầu ~7,5 m, kéo dài lên 20 m → ra ngoài khung pano, chỉ thấy thân)
    if (o.big) { if (o.h) H = o.h; if (o.r) Rr = o.r; B = T[2]; }
    // TỈA TRƠ (cut-back): thân cao, tán nhỏ thưa — dạng phổ biến nhất trên pano 10/2024 (pano_007/055/036)
    const cutP = NOCUT || heroOk || tun ? 0
      : V.polLvl > 0 ? 0.1 + V.polLvl * 0.065 : V.thin ? 0.7 : V.near ? 0.1 : V.zoneCut;
    const cut = hxz(x, z, 57) < cutP ? 1 : 0;
    if (cut) { Rr *= 0.55 + 0.2 * hxz(x, z, 58); B += 0.5; }
    if (sp !== SP.CAU) B = Math.min(B, H - (sp === SP.TOPI ? 0.8 : sp === SP.CATCUT || sp === SP.NON || sp === SP.LOP ? 1.6 : 2.6));   // độ sâu tán tối thiểu
    const wash = o.wash !== undefined ? (o.wash ? 1 : 0) : (isPalm(sp) || sp === SP.DA || sp === SP.TOPI || sp === SP.ME ? 0 : hxz(x, z, 22) < V.wash ? 1 : 0);
    // độ kín tán (shader bỏ bớt thẻ lá) — W2-B thưa hơn: thường 0,62-0,95; pano "tán thưa/trụi" & tỉa trơ 0,38-0,62; vòm cây 0,82-0,98
    const hf = hxz(x, z, 47);
    // (LOP "bộ xương": 0,45-1 — pano 10/2024 một tháng sau bão: cây trơ hẳn lẫn cây đã ra lại chồi lá dọc cành, 056/400/001)
    // Đ3-W4-B: độ kín HAI ĐỈNH (ảnh pano: cạnh cây tán dày đặc là cây xơ xác — không đều 0,58-0,92): ~16% cây THƯA 0,40-0,55,
    // ~14% cây DÀY 0,93-1 (pano "rợp" dens 3: 30%), còn lại như cũ; pano "tán thưa"/cắt giữ luật W2-B
    const hb2 = hxz(x, z, 77), pDense = V.dens === 3 ? 0.7 : 0.86;
    const full = o.full ?? (isPalm(sp) || sp === SP.CATCUT || sp === SP.NON || sp === SP.TOPI ? 1 : sp === SP.LOP ? 0.45 + 0.55 * hf : sp === SP.DA || sp === SP.ME ? 0.82 + 0.15 * hf
      : tun ? 0.82 + 0.16 * hf : V.thin || cut ? 0.34 + 0.22 * hf : hb2 < 0.16 ? 0.4 + 0.15 * hf : hb2 > pDense ? 0.93 + 0.07 * hf
      : sp === SP.BANG ? 0.66 + 0.26 * hf : 0.58 + 0.34 * hf);
    // HẠNG HOA (0..1): cây nở khi hạng < tỉ lệ nở của ngày (uBloom); bằng lăng +2; −1 = luôn nở (cây đôi của hero GLB)
    const rank = heroOk ? -1 : sp === SP.BANGLANG ? 2 + hxz(x, z, 21) : sp === SP.PHUONG ? hxz(x, z, 21) : 3;
    // W3-G: cây kè hồ NGHIÊNG ra mặt nước + thân mảnh (pano_033 "tán rộng nghiêng theo gió", 005) — cả cây nghiêng từ gốc
    // (xoay instance), không phải dời tán (W2-B: dời tán = thân gãy). Chỉ cây < 16 m tới mép nước (lakeSD) và có bằng chứng
    // "nghiêng" ≤ 60 m hoặc 35% theo hash; hướng = −∇lakeSD
    // + BIẾN THỂ MẢNH "kè hồ" (phiên 4, ảnh 033_h000/005/010): ~60% cây kè < 16 m tới nước là cây thân MẢNH (Ø ~0,3-0,4 m,
    //   sxz ×0,62 — tán giữ nguyên nhờ cs bù), thấp hơn (×0,88, ≤ 12,5 m), tán nhỏ/thoáng hơn (R ×0,85, kín ≤ 0,55-0,85) và
    //   LUÔN nghiêng; ~40% còn lại giữ dáng cổ thụ (010: 1 cây lớn tán rộng giữa hàng cây mảnh)
    let tiltX = 0, tiltZ = 0, slim = 0, fullP = full;
    if (_ctx.lakeSD && !NOCUT && !o.median) {
      const sd = _ctx.lakeSD(x, z);
      // 16 m: hàng cây sát nước (sd 4-5) + hàng hố bó vỉa phía hồ (sd 12-14,2 — pano_033 14,2); hè phía nhà bên kia phố ≥ 20 m
      if (sd > 0 && sd < 16) {
        slim = hxz(x, z, 68) < 0.6 ? 1 : 0;
        if (slim) { H = Math.min(H * 0.88, 12.5); Rr *= 0.85; B = Math.min(B, H - 2.6); fullP = Math.min(full, 0.55 + 0.3 * hf); }
        if (V.lean || slim || hxz(x, z, 66) < 0.35) {
          const gx = _ctx.lakeSD(x + 1, z) - _ctx.lakeSD(x - 1, z), gz = _ctx.lakeSD(x, z + 1) - _ctx.lakeSD(x, z - 1), gl = Math.hypot(gx, gz);
          if (gl > 1e-3) { const a = (0.07 + 0.08 * hxz(x, z, 67)) / gl; tiltX = -gx * a; tiltZ = -gz * a; }
        }
      }
    }
    recs.push({ x, y, z, sp, kit, sy: 1, sxz: 1, yaw: o.yaw ?? hxz(x, z, 44) * Math.PI * 2, lx: (hxz(x, z, 45) - 0.5) * 0.07, lz: (hxz(x, z, 46) - 0.5) * 0.07,
      rank, wash, pit: o.pit || 0, pitFlat: o.pitFlat ? 1 : 0, hero: heroOk ? o.hero : -1, full: fullP, H, B, Rr, cut, lift: 0, cs: 1, ox: 0, oz: 0,
      src: o.src || 0, median: o.median ? 1 : 0, tun: tun ? 1 : 0, tiltX, tiltZ, slim, big: o.big ? 1 : 0, ev: ev.palm + 2 * ev.young + 4 * ev.topi, park: park ? 1 : 0, lean: V.lean && !NOCUT && !o.median ? 1 : 0 });
  }
  // HVT1: filter after placement decisions so trees elsewhere retain their exact
  // shape/order. Detach the matching trunk collider with the rejected instance.
  const gateRemovals = [], bridgeRemovals = [];
  for (let i = recs.length - 1; i >= 0; i--) {
    const r = recs[i], gate = clearanceReady() ? gateClearanceAt(r.x, r.z, .35, true) : null;
    const bridge = clearanceReady() ? bridgeClearanceAt(r.x, r.z, .35) : null;
    if (!gate && !bridge) continue;
    if (gate) gateRemovals.push({ gate: gate.id, x: r.x, z: r.z });
    else bridgeRemovals.push({ way: bridge.way, x: r.x, z: r.z });
    const c = colAt(r.x, r.z).pop();
    if (c) c.x = c.z = 1e7;
    recs.splice(i, 1);
  }
  const N = recs.length, recsMs = performance.now() - t0;
  // ---- atlas + vật liệu (1 material cho MỌI cây gần/xa) ----
  const tA = performance.now();
  // Sàn độ giữ cụm: chỉ vật liệu/tán, toàn bộ quyết định vị trí/loài J5 ở trên giữ nguyên.
  for (const r of recs) r.full = Math.max(r.full, CROWN[r.sp][0]);
  const atlas = new THREE.CanvasTexture(buildAtlasCanvas());
  atlas.colorSpace = THREE.NoColorSpace; atlas.premultiplyAlpha = true; atlas.anisotropy = TIER >= 2 ? 8 : 4;
  atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.generateMipmaps = true;
  atlas.name = 'hp-tree-leaves';
  atlas.onUpdate = () => { const image = atlas.image; atlas.image = null; if (image) image.width = image.height = 1; };
  const atlasMs = performance.now() - tA;
  // alphaTest nhỏ khi A2C: alpha đã làm sắc (dốc ~1 px quanh 0,5) nên ngưỡng gần như không đổi hình — kể cả lượt bóng
  // (WebGLShadowMap chép alphaTest của material chính sang customDepthMaterial)
  const mat = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.04, side: THREE.DoubleSide, alphaToCoverage: false });
  mat.onBeforeCompile = (sh) => patchShader(sh, false);
  mat.customProgramCacheKey = () => 'hpveg1';
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
  depthMat.onBeforeCompile = (sh) => patchShader(sh, true);
  depthMat.customProgramCacheKey = () => 'hpveg1d';
  // ---- kit (chỉ loại đang dùng) ----
  const tK = performance.now();
  const usedK = new Set(recs.map((r) => r.kit));
  const nearKits = [];
  // ("cây thật": KHÔNG còn kit XA theo loài — xa > NEAR_R là IMPOSTOR nướng từ chính kit gần, xem bakeImpostors)
  KIT_DEFS.forEach((d, i) => { nearKits[i] = usedK.has(i) ? genKit(d, 1000 + i * 17) : null; });
  const kitMs = performance.now() - tK;
  // ---- KÍCH THƯỚC THẬT → biến hình kit (W2-B). Mỗi cây: tán né mặt tiền (facadeFit) rồi quy về đơn vị kit:
  //   sy = (H − B)/(top − base) (co dọc theo ĐỘ SÂU TÁN), lift = B/sy − base (nâng tán: thân trống dài ra, gốc vôi giữ),
  //   sxz = bề dày thân ∝ sy, cs = R/(rad·sxz) (co tán ngang quanh trục); sát tường: ép nửa tán phía tường (sq, hướng
  //   snx/snz → zx/zz kit), đứng tự do: nghiêng nhẹ (ox,oz ≤ 5,5°). Cùng số đo cho kit XA (syF/liftF/csF).
  const fpD = ctx.facade === false ? null : footprintData(ctx);   // facade:false = trang QA kit (tools/qa/trees.html)
  const fit = { squeezed: 0, shrunk: 0, maxSq: 0, ms: 0 };
  const tF = performance.now();
  // hộp claim 'cell' nhỏ (nhà ô dựng tay giữ lại) → lưới 32 m cho facadeFit
  const CB = new Map();
  for (const c of claimsAll()) {
    if (c.kind !== 'cell' || c.type !== 'box' || c.hx * c.hz * 4 > 1500) continue;
    const cs = Math.cos(c.rot), sn = Math.sin(c.rot), P = [];
    // local X → (cosθ, −sinθ), local Z → (sinθ, cosθ) (claims.js)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push([c.cx + a * c.hx * cs + b * c.hz * sn, c.cz - a * c.hx * sn + b * c.hz * cs]);
    const e = { cx: c.cx, cz: c.cz, hx: c.hx, hz: c.hz, cs, sn, P, x0: c.bb[0], z0: c.bb[1], x1: c.bb[2], z1: c.bb[3] };
    for (let i = Math.floor((e.x0 - 12) / 32); i <= Math.floor((e.x1 + 12) / 32); i++) for (let j = Math.floor((e.z0 - 12) / 32); j <= Math.floor((e.z1 + 12) / 32); j++) {
      const k = i * 100003 + j; let a = CB.get(k); if (!a) CB.set(k, (a = [])); a.push(e);
    }
  }
  const LEAN_T = Math.tan(LEAN_NAT_DEG * Math.PI / 180);
  // W3-G review: cây HERO (r.big — đa/me cổ thụ đo theo ảnh) bỏ facadeFit (tán thật trùm qua mái) nhưng hướng xoay kit
  // từng là hash ngẫu nhiên → cành chính 7,6 m của đa đâm XUYÊN mặt tiền (pano_400_h180: cục điều hoà trên tường hiện
  // TRƯỚC cành). → dựng điểm mẫu kit gần (≤ 4000 đỉnh; bỏ hoa, bỏ phần < 2 m) đúng như shader (tán ×cs, nâng lift,
  // ×sxz/sy), đếm điểm lọt footprint nhà DƯỚI mái (heightOf + tường chắn mái): CÀNH va = lỗi (×10), LÁ va = bị tường che
  // (×1, chỉ xếp hạng). (1) 24 hướng xoay → điểm nhỏ nhất; (2) còn cành va → ép nửa tán phía nhà (TÁN LỆCH của facadeFit,
  // hướng = ngược trọng tâm điểm va) mức nhỏ nhất hết cành va (bước 0,08, ≤ SQ_MAX); (3) vẫn còn → thu tán ×0,92/bước
  // tới ≥ 0,6 R (luật 1,5 m cũ thu tán đa về 3,6 m + ép 88% ⇒ khung pano chỉ thấy thân — phiên 3)
  fit.hero = [];
  const heroFit = (r, k) => {
    const tH = performance.now();
    const A = k.geo.attributes, P = A.position.array, HT = A.aHt.array, KD = A.aKind.array, nv = HT.length;
    const st = Math.max(1, Math.floor(nv / 2500)), pts = [];
    let nW = 0;
    for (let i = 0; i < nv; i += st) {
      const kd = KD[i]; if (kd > 2.5) continue;
      const cr = HT[i] >= 1.5, m = cr ? r.cs * r.sxz : r.sxz, Y = (P[i * 3 + 1] + r.lift * (cr ? 1 : HT[i])) * r.sy;
      if (Y < 2) continue;
      pts.push(P[i * 3] * m, Y, P[i * 3 + 2] * m, kd < 1.5 ? 1 : 0, cr ? 1 : 0); if (kd < 1.5) nW++;
    }
    // lưới mái 0,5 m quanh gốc (tra 1 lần — mỗi lần ev chỉ đọc mảng; ~150 lần ev / cây hero): ô = cao mái nhà (−1 = trống)
    let R0 = 1;
    for (let i = 0; i < pts.length; i += 5) R0 = Math.max(R0, Math.hypot(pts[i], pts[i + 2]));
    R0 += 1;
    const CS = 0.5, GN = Math.ceil(2 * R0 / CS), RG = new Float32Array(GN * GN);
    for (let gi = 0; gi < GN; gi++) for (let gj = 0; gj < GN; gj++) {
      const b = fpG.at(r.x - R0 + (gi + 0.5) * CS, r.z - R0 + (gj + 0.5) * CS);
      RG[gi * GN + gj] = b < 0 ? -1 : fpD ? heightOf(fpD.floors[b]) + PARAPET_H : 1e9;
    }
    // w = điểm CÀNH lọt nhà (lỗi thấy rõ: cành đâm vào tường), l = điểm LÁ lọt nhà (bị tường che — chấp nhận được, chỉ xếp hạng)
    const ev = (yaw, nx, nz, sq, f) => {
      const c = Math.cos(yaw), sn = Math.sin(yaw); let w = 0, l = 0, hx = 0, hz = 0, wt = 0;
      for (let i = 0; i < pts.length; i += 5) {
        const g = pts[i + 4] ? f : 1;
        let X = (pts[i] * c + pts[i + 2] * sn) * g, Z = (-pts[i] * sn + pts[i + 2] * c) * g;
        if (sq > 0 && pts[i + 4]) { const d = X * nx + Z * nz; if (d < 0) { X -= nx * d * sq; Z -= nz * d * sq; } }
        const gi = Math.floor((X + R0) / CS), gj = Math.floor((Z + R0) / CS);
        if (gi < 0 || gj < 0 || gi >= GN || gj >= GN) continue;
        if (pts[i + 1] < RG[gi * GN + gj]) { const q = pts[i + 3] ? 10 : 1; if (pts[i + 3]) { w++; if (!pts[i + 4]) wt++; } else l++; if (pts[i + 4]) { hx += X * q; hz += Z * q; } }
      }
      return { w, l, wt, wc: w - wt, hx, hz, sc: 10 * w + l };
    };
    // 1) yaw: 24 hướng, điểm = 10 × cành + lá
    const y0 = r.yaw, e0 = ev(y0, 0, 0, 0, 1);
    let by = y0, be = e0;
    if (e0.sc > 0) for (let j = 1; j < 24; j++) { const y = y0 + j * Math.PI / 12, e = ev(y, 0, 0, 0, 1); if (e.sc < be.sc) { by = y; be = e; } if (!be.sc) break; }
    r.yaw = by;
    // 2) còn CÀNH TÁN va (wc — thân/rễ phụ không thuộc tán: ép/thu không đổi được; rễ mảnh lọt tường bị tường che) → ép
    //    nửa tán phía nhà mức nhỏ nhất hết cành va (không hết → mức ít cành va nhất)
    //    hướng ép: 16 hướng + hướng ngược trọng tâm điểm va (nhà vây 2 phía → hướng chéo tốt hơn trọng tâm); mức nhỏ trước
    let sq = 0, nx = 0, nz = 0, e1 = be, f = 1;
    if (be.wc > 0) {
      const ln = Math.hypot(be.hx, be.hz) || 1, dirs = [[-be.hx / ln, -be.hz / ln]];
      for (let q = 0; q < 16; q++) dirs.push([Math.cos(q * Math.PI / 8), Math.sin(q * Math.PI / 8)]);
      for (let s2 = 0.08; s2 <= SQ_MAX + 1e-6 && e1.wc > 0; s2 += 0.08) for (const [ux, uz] of dirs) {
        const e = ev(by, ux, uz, s2, 1);
        if (e.wc < e1.wc || (e.wc === e1.wc && e.sc < e1.sc && sq === s2)) { e1 = e; sq = s2; nx = ux; nz = uz; }
      }
      if (sq > 0) { r.sq = +sq.toFixed(2); r.snx = nx; r.snz = nz; }
    }
    // 3) vẫn còn cành va (nhà vây nhiều phía — 088/400: phố game có dãy nhà 12-15 m nơi ảnh là bãi trống) → thu tán từng
    // bước ×0,92 tới ≥ 0,6 R (không về 3,6 m như luật 1,5 m cũ) cho tới khi hết cành va
    if (e1.wc > 0) for (let f2 = 0.92; f2 >= 0.6 - 1e-6; f2 -= 0.08) { const e = ev(by, nx, nz, sq, f2); if (e.wc < e1.wc) { e1 = e; f = f2; } if (!e.wc) break; }
    fit.hero.push({ sp: SP_NAME[r.sp], x: +r.x.toFixed(1), z: +r.z.toFixed(1), nWood: nW, n: pts.length / 5, wood0: e0.w, leaf0: e0.l,
      woodYaw: be.w, leafYaw: be.l, limb0: e0.wc, limbYaw: be.wc, limb: e1.wc, trunkRoot: e1.wt, leaf: e1.l, dyaw: Math.round(((by - y0) * 180 / Math.PI) % 360), sq: r.sq || 0, f: +f.toFixed(2), ms: +(performance.now() - tH).toFixed(1) });
    return f;
  };
  for (const r of recs) {
    const k = nearKits[r.kit], cau = isPalm(r.sp);
    r.sq = 0; r.snx = 0; r.snz = 0; r.zx = 0; r.zz = 0;
    if (cau) {
      r.sy = clamp(r.H / k.top, 0.45, 1.3); r.sxz = r.sy * (0.92 + hxz(r.x, r.z, 43) * 0.12); r.cs = 1;
      continue;
    }
    if (r.sp === SP.TOPI) {   // W3-G cây cảnh cắt tỉa: co giãn đều (không nâng/ép tán — aHt = 0 cả kit)
      r.sy = clamp(r.H / k.top, 0.5, 1.5); r.sxz = clamp(r.Rr / Math.max(0.3, k.rad), 0.55, 1.6); r.cs = 1;
      continue;
    }
    let R = r.Rr;
    // W3-G: cây HERO (o.big — đa/me cổ thụ đo theo ảnh) KHÔNG né mặt tiền: tán thật trùm qua mái/ban công (pano_088/400);
    // luật 1,5 m từng thu tán đa còn 3,6 m, rồi ép 88% về phía lòng đường ⇒ tán nằm trên đầu camera, khung pano chỉ thấy thân
    if (fpD && !r.big) {
      const f = facadeFit(r.x, r.z, r.B, R, fpG, fpD, CB);
      if (f.sq > 0.005) { r.sq = f.sq; r.snx = f.nx; r.snz = f.nz; fit.squeezed++; fit.maxSq = Math.max(fit.maxSq, f.sq); }
      if (f.R < R - 0.05) fit.shrunk++;
      R = f.R; r.fd = f.d;
    }
    if (r.big) r.fd = 0;   // cây hero: không nghiêng tự nhiên (dời tán chưa tính trong heroFit)
    r.sy = clamp((r.H - r.B) / Math.max(0.5, k.top - k.base), 0.4, 2.4);
    r.lift = clamp(r.B / r.sy - k.base, -(k.fork - WASH_TOP) * 0.6, 14);
    // bề dày thân theo CHIỀU CAO cây so với kit (không theo độ sâu tán — cây cắt cụt tán nông từng ra thân 1 m)
    // W3-G: số mũ 0,8 → 0,7 + trần 1,3 (thân xà cừ 20 m từng Ø ~1,3 m ở gốc); cây kè hồ nghiêng: thân mảnh ×0,85,
    // biến thể MẢNH kè hồ (r.slim, phiên 4): ×0,62
    // "cây thật": bề dày thân THEO TỪNG CÂY 0,75-1,15 (hash, tách khỏi cỡ tán — thật: cây cao chưa chắc thân to) × (cao/kit)^0,45,
    // trần 1,12 (kit đã mảnh 0,72× — giám khảo: "thân quá to" 22,5 % issue vegetation, mức 3,20)
    r.sxz = clamp((r.H / k.def.H) ** 0.45 * (0.75 + hxz(r.x, r.z, 43) * 0.4), 0.45, 1.12) * (r.slim ? 0.7 : r.tiltX || r.tiltZ ? 0.88 : 1);
    r.cs = clamp(R / (k.rad * r.sxz), 0.35, 1.9);
    if (r.big && fpG) { const f = heroFit(r, k); if (f < 1) { R *= f; r.cs = clamp(R / (k.rad * r.sxz), 0.35, 1.9); } }
    // nghiêng TỰ NHIÊN (cây phố HP ít khi thẳng tuyệt đối — pano_007/085) chỉ cây ĐỨNG TỰ DO (không tường trong tầm),
    // không cây non chống cọc / cắt cụt; dời tán ≤ tan(5,5°) × đoạn thân gốc vôi → chạc (shader dồn nghiêng vào đoạn
    // này) — review W2-B: 0,15-0,8 m trên đoạn 1,4-3,3 m từng ra thân gãy 9-17°, cộng dời né tường tới 55°
    let ox = 0, oz = 0;
    if (!r.sq && !r.tiltX && !r.tiltZ && r.sp !== SP.NON && r.sp !== SP.CATCUT && r.sp !== SP.LOP && (r.fd === undefined || r.fd > R + FACADE_CLEAR + 1) && Number.isFinite(k.fork)) {
      const seg = Math.max(0, (k.fork + r.lift - WASH_TOP) * r.sy);
      const a = hxz(r.x, r.z, 59) * 6.283, m = Math.min((0.15 + 0.65 * hxz(r.x, r.z, 60)) * Math.min(1, r.B / 5), LEAN_T * seg);
      ox = Math.cos(a) * m; oz = Math.sin(a) * m;
    }
    // thế giới → kit (nghịch đảo xoay yaw; nghiêng lx/lz nhỏ bỏ qua): dời tán chia sxz; hướng ép tán chỉ xoay
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    r.ox = (ox * c - oz * s) / r.sxz; r.oz = (ox * s + oz * c) / r.sxz;
    if (r.sq) { r.zx = (r.snx * c - r.snz * s) * r.sq; r.zz = (r.snx * s + r.snz * c) * r.sq; } else { r.zx = r.ox; r.zz = r.oz; }
    r.Rf = R; r.wox = ox; r.woz = oz;
    // Đ3-W4-B: (1) biên độ DÁNG TÁN riêng (shader hpAmp — thùy/lệch/nghiêng mặt tán): cây đứng tự do 0,15-0,42; cây sát
    // tường (đã ép/né mặt tiền) 0,12-0,26 (thùy phía tường bị nửa-tán-ép co lại theo; lề FACADE_CLEAR 1,5 m); hero đo theo ảnh 0 (heroFit không tính).
    // (2) cây sát tường NGHIÊNG CẢ CÂY ra phía lòng đường 1,7-4,6° (45% — cây phố HP vươn ra chỗ sáng; ảnh 023/345/492)
    if (!r.big) {
      const free = r.fd === undefined || r.fd > R + FACADE_CLEAR + 1;
      const ha = hxz(r.x, r.z, 78);
      // phản biện W4-B: cây tự do 0,15-0,30 (bản đầu 0,42) và KHÔNG đẩy tâm thẻ quá mặt tiền: R·(1 + 1,12·amp) + dời tán +
      // FACADE_CLEAR ≤ fd (1,12 = tổng 3 sóng)
      const ampFree = r.fd === undefined ? 1 : Math.max(0.05, (r.fd - FACADE_CLEAR - R - Math.hypot(ox, oz)) / (1.12 * R));
      r.amp = r.sp === SP.NON ? 0.1 + 0.15 * ha : r.sp === SP.DA || r.sp === SP.ME ? 0.08 + 0.1 * ha : free && !r.sq ? Math.min(0.15 + 0.15 * ha, ampFree) : 0.12 + 0.14 * ha;
      // pano nói cây NGHIÊNG (fp/audit "tilted/thân nghiêng" — r.lean): sát tường 80%; đứng tự do 40% nghiêng hướng ngẫu nhiên 2-4,6°
      const okT = !r.tiltX && !r.tiltZ && r.sp !== SP.NON && r.sp !== SP.CATCUT && r.sp !== SP.LOP && !isPalm(r.sp) && r.sp !== SP.TOPI;
      if (okT && r.sq > 0 && hxz(r.x, r.z, 79) < (r.lean ? 0.8 : 0.45)) {
        const a = 0.03 + 0.05 * hxz(r.x, r.z, 80); r.tiltX = r.snx * a; r.tiltZ = r.snz * a; r.wallTilt = 1;
      } else if (okT && r.lean && free && hxz(r.x, r.z, 81) < 0.4) {
        const a = 0.035 + 0.045 * hxz(r.x, r.z, 82), d = hxz(r.x, r.z, 83) * 6.283; r.tiltX = Math.cos(d) * a; r.tiltZ = Math.sin(d) * a; r.wallTilt = 1;
      }
    }
  }
  fit.ms = +(performance.now() - tF).toFixed(1); fit.maxSq = +fit.maxSq.toFixed(2);
  // ---- ma trận + màu + thuộc tính từng cây ----
  // M/SHP: kit GẦN; MI/SHPI: IMPOSTOR xa (MI = chỉ tịnh tiến; SHPI = [mép tán B, ngọn T, nửa rộng W (m), chỉ số kit]).
  // SHP.y < 0 = cờ TÁN LỆCH (xem VERT_BEGIN)
  const M = new Float32Array(N * 16), COL = new Float32Array(N * 3), INST = new Float32Array(N * 4), SHP = new Float32Array(N * 4);
  const MI = new Float32Array(N * 16), SHPI = new Float32Array(N * 4);
  const px = new Float32Array(N), pz = new Float32Array(N);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  const SP_TINT = [[1, 1, 1], [1.02, 1.02, 0.98], [0.99, 1.02, 0.98], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [0.95, 0.97, 0.95], [1.03, 1.03, 1], [0.9, 0.96, 0.88], [0.96, 0.98, 0.93], [1.04, 1.04, 0.98], [1, 1, 1]];
  const _qt = new THREE.Quaternion(), _ax = new THREE.Vector3();
  const setM = (i, r) => {
    _e.set(r.lx, r.yaw, r.lz); _q.setFromEuler(_e); _s.set(r.sxz, r.sy, r.sxz); _p.set(r.x, r.y, r.z);
    // W3-G: nghiêng CẢ CÂY về hướng (tiltX, tiltZ) (độ lớn = góc rad): trục quay k = (tz, 0, −tx) → ngọn dời về (tx, tz)
    if (r.tiltX || r.tiltZ) { const a = Math.hypot(r.tiltX, r.tiltZ); _ax.set(r.tiltZ / a, 0, -r.tiltX / a); _qt.setFromAxisAngle(_ax, a); _q.premultiply(_qt); }
    _m.compose(_p, _q, _s); _m.toArray(M, i * 16);
    _m.makeTranslation(r.x, r.y, r.z); _m.toArray(MI, i * 16);
    { const k = nearKits[r.kit], lf = isPalm(r.sp) || r.sp === SP.TOPI ? 0 : r.lift;
      SHPI[i * 4] = Math.max(0.4, (k.base + lf) * r.sy); SHPI[i * 4 + 1] = (k.top + lf) * r.sy; SHPI[i * 4 + 2] = k.radMax * r.sxz * (r.cs || 1); SHPI[i * 4 + 3] = r.kit; }
    const sg = r.sq > 0 ? -1 : 1;
    SHP[i * 4] = r.lift; SHP[i * 4 + 1] = sg * r.cs; SHP[i * 4 + 2] = r.zx; SHP[i * 4 + 3] = r.zz;
  };
  recs.forEach((r, i) => {
    setM(i, r);
    px[i] = r.x; pz[i] = r.z;
    // ±6% sáng theo cây; giảm nhuộm vàng ở cả instance và cụm để không cộng dồn với highlight atlas.
    const b = 0.94 + hxz(r.x, r.z, 51) * 0.12, tt = SP_TINT[r.sp], hs = (hxz(r.x, r.z, 52) - 0.5) * 2;
    let cr = tt[0] * b * (1 + hs * 0.04), cg = tt[1] * b * (1 + hs * 0.012), cb = tt[2] * b * (1 - hs * 0.06) * (1 + (hxz(r.x, r.z, 53) - 0.5) * 0.04);
    if (r.sp === SP.BANG && hxz(r.x, r.z, 54) < 0.1) { cr *= 1.04; cg *= 1.01; cb *= 0.94; }   // giữ ít bàng ngả mùa, không phủ vàng cả tán
    COL[i * 3] = cr; COL[i * 3 + 1] = cg; COL[i * 3 + 2] = cb;
    // aInst.y = gốc vôi (0/1) + 2·q, q = biên độ dáng tán × 32 (0..15) — W4-B (shader: mod(y,2) = vôi, floor(y/2)/32 = biên độ)
    // + phần LẺ = chiều cao vôi (0..0,9 → mép vôi 0,8-1,5 m, shader dời v ô WASH)
    INST[i * 4] = r.rank; INST[i * 4 + 1] = r.wash + 2 * clamp(Math.round((r.amp || 0) * 32), 0, 15) + 0.9 * hxz(r.x, r.z, 56); INST[i * 4 + 2] = hxz(r.x, r.z, 55) * 6.283; INST[i * 4 + 3] = r.full;
  });
  // ---- nhóm InstancedMesh ----
  const groups = [];
  const mkGroup = (kitObj, cap, name, cast, S, mat2) => {
    const geo = kitObj.geo.clone();
    const aInst = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); aInst.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aInst', aInst);
    const aShape = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); aShape.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aShape', aShape);
    const mesh = new THREE.InstancedMesh(geo, mat2 || mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (cast) mesh.customDepthMaterial = depthMat;
    mesh.count = 0; mesh.name = name; mesh.castShadow = cast; mesh.receiveShadow = true;
    mesh.userData.noCull = true;           // instcull KHÔNG quản (LOD riêng bên dưới)
    mesh.userData.noMerge = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), -1);
    scene.add(mesh);
    const g = { mesh, cap, idx: new Int32Array(cap).fill(-1), k: 0, dirty: false, aInst, aShape, S, cast, tris: kitObj.tris };
    groups.push(g); return g;
  };
  const nearCount = new Array(KIT_DEFS.length).fill(0);
  for (const r of recs) nearCount[r.kit]++;
  const nearG = KIT_DEFS.map((d, i) => (nearCount[i] ? mkGroup(nearKits[i], nearCount[i], 'trees_' + SP_NAME[d.sp] + i, true, SHP) : null));
  nearG.forEach((g,i)=>{if(g)g.kitIndex=i;});
  // ---- IMPOSTOR XA ("cây thật"): MỌI cây > NEAR_R − IMP_FADE = 1 InstancedMesh (thay 12 nhóm kit xa 64-214 tam giác/cây →
  //      6 tam giác/cây): 1 tấm đứng QUAY THEO camera (3 hàng đỉnh: gốc / mép tán B / ngọn T — khớp mép tán thật từng cây) + 1
  //      tấm NGANG (nhìn từ cao/vệ tinh); texture = atlas NƯỚNG lúc vẽ khung đầu từ CHÍNH kit gần (bakeImpostors). ----
  const impMat = makeImpostorMaterial(nearKits);
  const impG = N ? mkGroup({ geo: impostorGeo(), tris: 6 }, N, 'trees_far_imp', false, SHPI, impMat) : null;
  if (impG) impG.mesh.receiveShadow = false;
  const kitOf = new Uint8Array(N), heroOf = new Int8Array(N);
  recs.forEach((r, i) => { kitOf[i] = r.kit; heroOf[i] = r.hero; });
  // ---- ô gốc cây (bó vỉa bê tông + NẮP GANG — "cây thật": ảnh 004/006/028/033 hố cây có nắp gang nan toả, bản cũ đất trơn)
  //      dọc vỉa hè: 1 InstancedMesh, chỉ hiện trong tầm gần ----
  const pitIdx = []; recs.forEach((r, i) => { if (r.pit) pitIdx.push(i); });
  let pitG = null;
  const PM = new Float32Array(N * 16);
  if (pitIdx.length) {
    const G = new Geo(), top = SIDEWALK_TOP + 0.04, soil = SIDEWALK_TOP - 0.015, o = 0.62, w = 0.11;
    const box = (x0, x1, z0, z1, y0, y1, c) => {
      const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
      for (const [a, b, cc, dd, n] of [[0, 1, 2, 3, [0, 0, -1]], [5, 4, 7, 6, [0, 0, 1]], [4, 0, 3, 7, [-1, 0, 0]], [1, 5, 6, 2, [1, 0, 0]], [3, 2, 6, 7, [0, 1, 0]]]) {
        const base = G.nv; for (const q of [a, b, cc, dd]) G.v(P[q][0], P[q][1], P[q][2], n[0], n[1], n[2], 0, 0, c[0], c[1], c[2], 0, 0);
        G.t(base, base + 1, base + 2); G.t(base, base + 2, base + 3);
      }
    };
    const cc = [0.74, 0.72, 0.68];
    box(-o, o, -o, -o + w, -0.05, top, cc); box(-o, o, o - w, o, -0.05, top, cc); box(-o, -o + w, -o + w, o - w, -0.05, top, cc); box(o - w, o, -o + w, o - w, -0.05, top, cc);
    { const base = G.nv, s = o - w, gr = cellRect(CELL.GRATE, 2); for (const [x, z, u, v] of [[-s, -s, gr.u0, gr.v0], [s, -s, gr.u1, gr.v0], [s, s, gr.u1, gr.v1], [-s, s, gr.u0, gr.v1]]) G.v(x, soil + 0.012, z, 0, 1, 0, u, v, 1, 1, 1, 0, 0); G.t(base, base + 2, base + 1); G.t(base, base + 3, base + 2); }
    const pg = G.build(); pg.deleteAttribute('aKind'); pg.deleteAttribute('aSway'); pg.deleteAttribute('aHt'); pg.deleteAttribute('aPiv');
    // atlas lưu sRGB premultiplied (NoColorSpace) → giải tay; bó vỉa (uv 0,0) không lấy texture
    const pmat = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas });
    pmat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n  if ( vMapUv.x > 0.001 ) { vec4 hpT = texture2D( map, vMapUv ); diffuseColor.rgb *= pow( hpT.rgb / max( hpT.a, 0.004 ), vec3( 2.2 ) ); }\n#endif'); };
    pmat.customProgramCacheKey = () => 'hpvegpit';
    const pmesh = new THREE.InstancedMesh(pg, pmat, pitIdx.length);
    pmesh.count = 0; pmesh.name = 'tree_pits'; pmesh.castShadow = false; pmesh.receiveShadow = true;
    pmesh.userData.noCull = true; pmesh.userData.noMerge = true; pmesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), -1);
    scene.add(pmesh);
    for (const i of pitIdx) { const r = recs[i]; _e.set(0, r.yaw, 0); _q.setFromEuler(_e); _s.set(1, r.pitFlat ? 0.19 : 1, 1); _p.set(r.x, r.y, r.z); _m.compose(_p, _q, _s); _m.toArray(PM, i * 16); }
    pitG = { mesh: pmesh, cap: pitIdx.length, idx: new Int32Array(pitIdx.length).fill(-1), k: 0, dirty: false, pit: true, tris: pg.index.count / 3 };
  }
  const pitOf = new Uint8Array(N); for (const i of pitIdx) pitOf[i] = 1;
  // ---- HERO (GLB phượng): nạp ngoài (world.js loadHeroTrees) → setHeroModel ----
  const heroG = [null, null, null], heroReady = [false, false, false];
  const heroList = [[], [], []];               // chỉ số cây theo biến thể
  recs.forEach((r, i) => { if (r.hero >= 0) heroList[r.hero].push(i); });
  const HM = new Float32Array(N * 16);
  const heroBox = new Float32Array(N * 2);     // [bán kính bao, cao]
  // ---- LOD ----
  const state = new Uint8Array(N);             // 0 ẩn, 1 gần, 2 xa, 3 hero
  const write = (g, i, src16) => {
    const k = g.k;
    if (g.idx[k] !== i) {
      g.idx[k] = i; g.dirty = true;
      g.mesh.instanceMatrix.array.set(src16.subarray(i * 16, i * 16 + 16), k * 16);
      if (!g.pit && !g.hero) { g.mesh.instanceColor.array.set(COL.subarray(i * 3, i * 3 + 3), k * 3); g.aInst.array.set(INST.subarray(i * 4, i * 4 + 4), k * 4); g.aShape.array.set(g.S.subarray(i * 4, i * 4 + 4), k * 4); }
      if (vegX) vegX.write(g, i, k);
    }
    g.k++;
  };
  const finish = (g, rad) => {
    if (g.k !== g.mesh.count) g.dirty = true;
    if (g.dirty) {
      g.mesh.count = g.k; g.mesh.instanceMatrix.needsUpdate = true;
      if (!g.pit && !g.hero) { g.mesh.instanceColor.needsUpdate = true; g.aInst.needsUpdate = true; g.aShape.needsUpdate = true; }
      // cầu bao từ tâm instance + bán kính tán tối đa (rẻ hơn computeBoundingSphere duyệt ma trận)
      const bs = g.mesh.boundingSphere; bs.makeEmpty();
      if (g.k) {
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; const a = g.mesh.instanceMatrix.array;
        for (let k = 0; k < g.k; k++) { const x = a[k * 16 + 12], y = a[k * 16 + 13], z = a[k * 16 + 14]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        bs.center.set((x0 + x1) / 2, (y0 + y1) / 2 + rad * 0.5, (z0 + z1) / 2);
        bs.radius = Math.hypot(x1 - x0, z1 - z0, y1 - y0) / 2 + rad;
      }
      g.mesh.visible = g.k > 0;
      g.dirty = false;
    }
  };
  let lastX = 1e9, lastZ = 1e9, lastT = -1e9, lastYaw = 1e9, lastCone = 0;
  const heroNear = [];                          // ứng viên hero trong tầm (lọc frustum mỗi khung)
  // W2-B: chỉ HERO_MAX cây GLB GẦN NHẤT trong HERO_R (cây đang là hero được ưu tiên 8 m — chống nhấp nháy khi 2 cây
  // cách gần bằng nhau); còn lại vẽ phượng thủ tục cùng chỗ (cây đôi, luôn nở như GLB)
  const heroIdx = []; recs.forEach((r, i) => { if (r.hero >= 0) heroIdx.push(i); });
  const heroPick = new Uint8Array(N), _hc = [];
  // NÓN NHÌN cho kit XA: chỉ giữ cây xa trong góc ngang ±(nửa FOV ngang + 31°) quanh hướng nhìn (cây xa không đổ bóng
  // nên sau lưng camera là vô ích; trước: ~5k cây xa vẽ cả vòng 360° ≈ 0,6 M tam giác mỗi khung). cone = cos(giới hạn),
  // < −1 = tắt (camera trực giao / nhìn dốc xuống — mặt đất sau lưng lọt khung). Gán lại khi hướng đổi > 10°.
  let coneCos = -2, coneFx = 0, coneFz = 1;
  const assign = (cx, cz) => {
    for (const g of groups) g.k = 0;
    if (pitG) pitG.k = 0;
    heroNear.length = 0;
    const n2 = (NEAR_R + IMP_PAD) ** 2, i2 = Math.max(0, NEAR_R - IMP_FADE - IMP_PAD) ** 2, f2 = FAR_R * FAR_R, h2 = HERO_R * HERO_R, h2h = (HERO_R + 10) ** 2, p2 = Math.min(NEAR_R, 90) ** 2;
    _hc.length = 0;
    if (U.uBloom.value.x >= HERO_SEASON) for (const i of heroIdx) {      // W3-G: ngoài mùa phượng → không hero GLB (GLB luôn đỏ)
      heroPick[i] = 0;
      if (!heroReady[heroOf[i]]) continue;
      const d2 = (px[i] - cx) ** 2 + (pz[i] - cz) ** 2, cur = state[i] === 3;
      if (d2 < (cur ? h2h : h2)) _hc.push({ i, d: Math.sqrt(d2) - (cur ? 8 : 0) });
    }
    else for (const i of heroIdx) heroPick[i] = 0;
    if (_hc.length > HERO_MAX) _hc.sort((a, b) => a.d - b.d);
    for (let k = 0; k < Math.min(HERO_MAX, _hc.length); k++) heroPick[_hc[k].i] = 1;
    for (let i = 0; i < N; i++) {
      const dx = px[i] - cx, dz = pz[i] - cz, d2 = dx * dx + dz * dz, prev = state[i];
      if (heroPick[i]) { state[i] = 3; heroNear.push(i); }
      else {
        // DẢI CHUYỂN gần↔xa (NEAR_R − IMP_FADE .. NEAR_R, ± IMP_PAD ≥ bước gán lại 8 m): cây ở CẢ HAI nhóm, shader hoà bằng
        // dither bù nhau theo khoảng cách thật mỗi khung (không "nhảy" LOD)
        state[i] = 0;
        if (d2 < n2) { state[i] = 1; write(nearG[kitOf[i]], i, M); }
        if (impG && d2 > i2 && d2 < f2 && (coneCos < -1 || dx * coneFx + dz * coneFz >= coneCos * Math.sqrt(d2))) { if (!state[i]) state[i] = 2; write(impG, i, MI); }
      }
      if (pitG && pitOf[i] && d2 < p2) write(pitG, i, PM);
    }
    for (let k = 0; k < nearG.length; k++) if (nearG[k]) finish(nearG[k], 12 * 1.5);
    if (impG) finish(impG, 14 * 1.5);
    if (pitG) finish(pitG, 1);
  };
  const _frus = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(), _dir = new THREE.Vector3();
  const heroCull = (cam) => {
    if (!heroNear.length && !heroG.some((g) => g && g.mesh.count)) return;
    _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _frus.setFromProjectionMatrix(_pm);
    for (const g of heroG) if (g) g.k = 0;
    const cxp = cam.position.x, czp = cam.position.z;
    for (const i of heroNear) {
      const g = heroG[heroOf[i]]; if (!g) continue;
      const rad = heroBox[i * 2], h = heroBox[i * 2 + 1];
      _sph.center.set(px[i], M[i * 16 + 13] + h * 0.5, pz[i]); _sph.radius = rad;
      // trong 30 m luôn giữ (bóng đổ vào khung hình từ cây ngay sau lưng/cạnh camera)
      if ((px[i] - cxp) ** 2 + (pz[i] - czp) ** 2 > 900 && !_frus.intersectsSphere(_sph)) continue;
      write(g, i, HM);
    }
    for (const g of heroG) if (g) finish(g, 16);
  };
  let flagsFixed = false, impBaked = false, ctxHooked = false;
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const prevOBR = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, cam, rt) {
    prevOBR.call(this, renderer, sc, cam, rt);
    // quấn chu kỳ 200π s: mọi tần số gió trong VERT_BEGIN là bội 0,01 rad/s → nối liền, không mất độ chính xác float sau nhiều giờ
    U.uTime.value = reducedMotion?.matches ? 0 : (performance.now() * 0.001) % (200 * Math.PI);
    if (vegX) vegX.update(cam, performance.now());
    if (!flagsFixed && scene.matrixWorldAutoUpdate === false) {   // sau freezeStatic (nó đặt cast/receive cho MỌI mesh)
      flagsFixed = true;
      for (const g of groups) { g.mesh.castShadow = g.cast; g.mesh.receiveShadow = true; }
      if (pitG) pitG.mesh.castShadow = false;
      if (impG) { impG.mesh.castShadow = false; impG.mesh.receiveShadow = false; }
    }
    // Renderer đã chọn framebuffer: antialias của canvas không áp dụng cho RT không có samples.
    const target = renderer.getRenderTarget();
    const msaa = target ? target.samples > 0 : !!renderer.getContext().getContextAttributes()?.antialias;
    U.uA2C.value = msaa ? 1 : 0; mat.alphaToCoverage = msaa;
    if (impMat) impMat.alphaToCoverage = msaa;
    if (!ctxHooked && renderer.domElement?.addEventListener) {
      ctxHooked = true;
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        if (!atlas.image) { atlas.image = buildAtlasCanvas(); atlas.needsUpdate = true; }
        impBaked = false;
      }, false);
    }
    if (!impBaked && impG) {
      try { const tb = performance.now(); bakeImpostors(renderer, nearKits, atlas, impMat); impBaked = true; info.impBakeMs = +(performance.now() - tb).toFixed(1); }
      catch (e) { console.warn('[trees] nướng impostor lỗi', e); }
    }
    const cx = cam.position.x, cz = cam.position.z, now = performance.now();
    let cone = -2, yaw = 0;
    if (cam.isPerspectiveCamera) {
      cam.getWorldDirection(_dir);
      const hz = Math.hypot(_dir.x, _dir.z), vh = cam.fov * Math.PI / 360;
      if (hz > 1e-3 && Math.asin(clamp(-_dir.y, -1, 1)) + vh < 1.2) {
        coneFx = _dir.x / hz; coneFz = _dir.z / hz; yaw = Math.atan2(coneFx, coneFz);
        const lim = Math.atan(Math.tan(vh) * cam.aspect) + 0.55;
        cone = lim >= Math.PI ? -2 : Math.cos(lim);
      }
    }
    let dYaw = Math.abs(yaw - lastYaw); if (dYaw > Math.PI) dYaw = 2 * Math.PI - dYaw;
    if (now - lastT > 250 || (cx - lastX) ** 2 + (cz - lastZ) ** 2 > 64 || (cone > -1) !== (lastCone > -1) || (cone > -1 && dYaw > 0.17)) {
      lastT = now; lastX = cx; lastZ = cz; lastYaw = yaw; lastCone = cone; coneCos = cone; assign(cx, cz); calendarTick();
    }
    heroCull(cam);
    vegX?.submit(cam,renderer);
  };
  // ---- hero GLB: gọi khi GLB nạp xong. geometry/material dùng nguyên (file KHÔNG đổi); B = chuẩn hoá về gốc, cao 1 ----
  const setHeroModel = (v, geometry, material, B, aspect) => {
    const L = heroList[v]; if (!L.length || heroG[v]) return;
    const mesh = new THREE.InstancedMesh(geometry, material, L.length);
    mesh.count = 0; mesh.name = 'hero_trees'; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.noCull = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), -1);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
    heroG[v] = { mesh, cap: L.length, idx: new Int32Array(L.length).fill(-1), k: 0, dirty: false, hero: true };
    const HB = [8.6, 10.8, 8.8];
    for (const i of L) {
      const r = recs[i], k = nearKits[r.kit];
      // cao hero như cũ (HERO_BASE_H × 0.82..1.32), cây thủ tục thay thế (cây ĐÔI) cùng cao + cùng độ xoè tán (aspect
      // GLB), không nâng/dời tán (GLB không biến hình được)
      const h = HB[v] * (0.82 + hxz(r.x, r.z, 61) * 0.5);
      _e.set(0, r.yaw, 0); _q.setFromEuler(_e); _s.setScalar(h); _p.set(r.x, r.y, r.z);
      _m.compose(_p, _q, _s).multiply(B); _m.toArray(HM, i * 16);
      heroBox[i * 2] = Math.max(h * aspect * 0.6, h * 0.6); heroBox[i * 2 + 1] = h;
      r.sy = h / k.top; r.sxz = r.sy * 0.95; r.lift = 0; r.ox = r.oz = 0; r.sq = 0; r.zx = r.zz = 0;
      r.cs = clamp((h * aspect * 0.5) / (k.rad * r.sxz), 0.5, 1.6);
      setM(i, r);
      for (const g of [nearG[kitOf[i]], impG]) if (g) g.idx.fill(-1);   // ép ghi lại hàng ma trận
    }
    heroReady[v] = true; lastT = -1e9;
  };
  // ---- tra cây phượng ĐANG NỞ gần nhất (cánh hoa rơi — petals.js) ----
  // (W2-B: theo LỊCH — cây nở khi hạng < tỉ lệ ngày; độ rộ = như shader (tỉ lệ − hạng)·8 → cánh rơi thưa/dày theo)
  const BG = new Map();
  recs.forEach((r, i) => { if (r.sp === SP.PHUONG && r.rank < 0.85) { const k = Math.floor(r.x / 32) * 100003 + Math.floor(r.z / 32); let a = BG.get(k); if (!a) BG.set(k, (a = [])); a.push(i); } });
  const _bn = { x: 0, z: 0, d: 0, h: 0, y: 0, s: 0 };
  const bloomNear = (x, z, rMax = 45) => {
    const share = U.uBloom.value.x;
    let best = -1, bd = rMax * rMax; const ci = Math.floor(x / 32), cj = Math.floor(z / 32), rc = Math.ceil(rMax / 32);
    for (let i = ci - rc; i <= ci + rc; i++) for (let j = cj - rc; j <= cj + rc; j++) {
      const a = BG.get(i * 100003 + j); if (!a) continue;
      for (const t of a) { if ((share - recs[t].rank) * 8 < 0.2 || (recs[t].rank < 0 && share < HERO_SEASON)) continue; const d = (px[t] - x) ** 2 + (pz[t] - z) ** 2; if (d < bd) { bd = d; best = t; } }
    }
    if (best < 0) return null;
    const r = recs[best];
    _bn.x = px[best]; _bn.z = pz[best]; _bn.d = Math.sqrt(bd); _bn.y = r.y; _bn.s = clamp((share - r.rank) * 8, 0, 1);
    _bn.h = heroOf[best] >= 0 && heroBox[best * 2 + 1] ? heroBox[best * 2 + 1] : (nearKits[r.kit].top + r.lift) * r.sy;
    return _bn;
  };
  const bySp = {}; for (const r of recs) bySp[SP_NAME[r.sp]] = (bySp[SP_NAME[r.sp]] || 0) + 1;
  const info = {
    trees: N, fix, fit, gateRemovals, bridgeRemovals, heroSpots: _heroDbg, palmEv: _palmEv, cut: recs.reduce((a, r) => a + r.cut, 0), bySpecies: bySp,
    // W3-G: số cây theo luật bằng chứng — vòm (tun), kè hồ nghiêng (tilt) / thân mảnh (slim), hero đích danh (big)
    ev: { tun: recs.reduce((a, r) => a + r.tun, 0), tilt: recs.reduce((a, r) => a + (!r.wallTilt && (r.tiltX || r.tiltZ) ? 1 : 0), 0), wallTilt: recs.reduce((a, r) => a + (r.wallTilt ? 1 : 0), 0), amp: +(recs.reduce((a, r) => a + (r.amp || 0), 0) / Math.max(1, recs.length)).toFixed(3), slim: recs.reduce((a, r) => a + r.slim, 0), big: recs.reduce((a, r) => a + r.big, 0) }, heroes: heroList.map((l) => l.length), pits: pitIdx.length,
    kitTris: nearKits.map((k, i) => k && [SP_NAME[KIT_DEFS[i].sp] + i, k.tris]).filter(Boolean),
    farTris: impG ? [['impostor', 6]] : [],
    atlasMs: +atlasMs.toFixed(1), recsMs: +recsMs.toFixed(1), kitMs: +kitMs.toFixed(1), buildMs: +(performance.now() - t0).toFixed(1), drawGroups: groups.length + (pitG ? 1 : 0), impAtlas: IMP_S * 8,
    // bộ nhớ ƯỚC TÍNH (byte → MB): texture GPU RGBA8 + mip (×4/3) — atlas lá, đích impostor; canvas CPU chỉ giữ
    // tới upload, tái vẽ khi khôi phục context; hình học kit gần (1 bản/kit — instance chung) + impostor. tools/perf.mjs không đo được VRAM ⇒ ghi số này
    mem: { atlasMB: +(ATLAS_S * AT_C * ATLAS_S * AT_R * 4 * 4 / 3 / 1e6).toFixed(1), impMB: impG ? +((IMP_S * 8) ** 2 * 4 * 4 / 3 / 1e6).toFixed(1) : 0,
      canvasMB: +(ATLAS_S * AT_C * ATLAS_S * AT_R * 4 / 1e6).toFixed(1), canvasBuildMB: +(ATLAS_S * AT_C * ATLAS_S * AT_R * 4 / 1e6).toFixed(1),
      kitGeoMB: +(nearKits.reduce((a, k) => a + (k ? Object.values(k.geo.attributes).reduce((b, at) => b + at.array.byteLength, 0) + (k.geo.index ? k.geo.index.array.byteLength : 0) : 0), 0) / 1e6).toFixed(1) },
  };
  console.log('[trees] dựng:', JSON.stringify(info));
  const stats = () => {
    info.mem.canvasMB = atlas.image ? +(atlas.image.width * atlas.image.height * 4 / 1e6).toFixed(1) : 0;
    info.alpha = U.uA2C.value ? 'alpha-to-coverage' : 'ordered-alpha-test';
    info.atlas = [ATLAS_S * AT_C, ATLAS_S * AT_R];
    let near = 0, far = 0, hero = 0, tris = 0, calls = 0;
    for (const g of groups) { if (!g.mesh.count) continue; calls++; tris += g.mesh.count * g.tris; if (g.cast) near += g.mesh.count; else far += g.mesh.count; }
    for (const g of heroG) if (g && g.mesh.count) { calls++; hero += g.mesh.count; tris += g.mesh.count * (g.mesh.geometry.index ? g.mesh.geometry.index.count / 3 : g.mesh.geometry.attributes.position.count / 3); }
    if (pitG && pitG.mesh.count) { calls++; tris += pitG.mesh.count * pitG.tris; }
    return Object.assign({}, info, { near, far, hero, visTris: Math.round(tris), calls });
  };
  // LỊCH: setDate(tháng, ngày) → tỉ lệ nở theo bloomShare; setSeason(s) = ghi đè tỉ lệ (0..1, cả 2 loài; null = về lịch)
  let doy = parseDateParam(), seasonOverride = null;
  // W3-G: GLB phượng hero (3 file ~5,5 MB, luôn đỏ) chỉ NẠP khi vào mùa phượng (tỉ lệ nở ≥ HERO_SEASON) — ngày mặc định 4/10
  // không tải/giải mã GLB nào (trước: tải ngay khi dựng dù không bao giờ hiện). world.js: trees.onHeroSeason(() => loadHeroTrees(trees))
  let heroLoader = null, heroLoadFired = false;
  const maybeLoadHeroes = () => {
    if (!heroLoader || heroLoadFired || U.uBloom.value.x < HERO_SEASON || !heroList.some((l) => l.length)) return;
    heroLoadFired = true; heroLoader();
  };
  const onHeroSeason = (fn) => { heroLoader = fn; maybeLoadHeroes(); };
  const applySeason = () => {
    const [a, b] = seasonOverride != null ? [seasonOverride, seasonOverride] : bloomShare(doy);
    U.uBloom.value.set(a, b); lastT = -1e9;
    if (vegX) U.uBloom.value.set(...vegX.bloom());
    maybeLoadHeroes();
  };
  applySeason();
  const setSeason = (b) => { if (vegX) return vegX.setSeason(b); seasonOverride = b == null ? null : clamp(+b, 0, 1); applySeason(); };
  const setDate = (m, d = 15) => { if (vegX) return vegX.setDate(m, d); doy = doyOf(clamp(Math.round(m), 1, 12), clamp(Math.round(d), 1, 31)); seasonOverride = null; applySeason(); };
  const getDate = () => { if (vegX) return vegX.getDate(); const [m, d] = mdOf(doy); return { month: m, day: d, doy, share: [+U.uBloom.value.x.toFixed(3), +U.uBloom.value.y.toFixed(3)] }; };
  // ngày tự sang khi đồng hồ game qua 0h (đọc dayNight của main.js qua __hp — không có thì đứng ở ngày mặc định)
  let lastDayT = -1;
  const calendarTick = () => {
    if (vegX) return;
    const dn = globalThis.__hp && globalThis.__hp.dayNight; if (!dn) return;
    const t = dn.t;
    if (lastDayT > 0.85 && t < 0.15) { doy = doy % 365 + 1; if (seasonOverride == null) applySeason(); }
    lastDayT = t;
  };
  // hook QA chỉ khi trình duyệt tự động (navigator.webdriver) hoặc ?qa=1 — không phát hành cho người chơi thật (phản biện Đợt 6)
  if (typeof window !== 'undefined' && (() => { try { return navigator.webdriver === true || /[?&]qa=1/.test(location.search); } catch (e) { return false; } })()) window.__hpTreeRecs = () => recs.map((r) => [+r.x.toFixed(1), +r.z.toFixed(1), r.sp, r.src || 0]);   // QA W6-D (tools/qa/life_count.mjs)
  _built = { setHeroModel, onHeroSeason, bloomNear, stats, setSeason, setDate, getDate, uniforms: U, recs, kits: nearKits };
  // lưới gốc dựng lại theo vị trí CUỐI (sau dời/bỏ) → hệ chạy sau buildTrees (đạo cụ WP7…) vẫn tra được trunkNear
  Q.length = 0; _trunkGrid.clear(); for (const r of recs) addTrunk(r.x, r.z);
  vegX = installVegGfx2({ scene, ctx, trees: _built, groups, mat, depthMat, impMat, atlas, cellRect, applySeason });
  if (vegX) applySeason();
  return _built;
}
export const treeSystem = () => _built;
