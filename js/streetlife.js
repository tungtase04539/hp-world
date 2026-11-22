// streetlife.js — ĐỜI SỐNG PHỐ (Đợt 3 wave 3 W3-E, AUDIT3 FP-5): CHỢ DÂN SINH, hàng hoá tràn hè theo loại cửa hàng, cờ
// treo nhà, băng rôn căng ngang phố, cổng chào. Gọi TỪ js/props.js (buildProps) — dùng chung lưới ô vỉa hè 3 m (`sides`),
// bằng chứng pano (props_evidence.js cột 7-9), vật liệu/bộ dựng hình của props (truyền qua `G`) → không tạo program mới.
//
// Ảnh pano thật tháng 10/2024 (446/450/460/124/184/180/492…): phố chợ = RỪNG Ô DÙ lớn 2,5-3 m nhiều màu (đỏ-trắng-xanh
// từng múi), bạt xanh/cam căng từ mặt tiền ra mép đường, mẹt/rổ rau quả, sọt nhựa, thùng xốp, bàn sạp phủ bạt, giá treo
// quần áo, người bán NGỒI GHẾ ĐẨU THẤP; hàng tràn cả ~1-1,5 m mép lòng đường. Game dot3: phố sạch trơn, chỉ có xe máy.
//
// NGUỒN KÍCH HOẠT (tất định, theo toạ độ):
//   • pano ≤ 45 m có market 1-3 (gen_props_evidence: chợ dân sinh/sạp/ô dù chợ/hàng rong…) — xa > 30 m bớt 1 mức
//   • đa giác chợ OSM (PROPS_MARKETS): trong/≤ 12 m → 3, ≤ 40 m → 2, ≤ 80 m → 1; pano ≤ 30 m KHÔNG nhắc chợ/ô/bạt/hàng
//     → trần 1 (bằng chứng âm thắng); claim ô dựng tay tên `cho_*` (Chợ Tam Bạc, Chợ Con…) → 3
//   • phố p (đại lộ) trần 1.
// KHOẢNG TRỐNG: MÉP THẬT của vật ≥ CLEAR.PANO_R (3 m, hợp đồng W2-A — tools/qa/clearance.mjs đo khoảng cách ngang tới
// tam giác 0,3-2,6 m; FP-5 nói ~2,5 m nhưng bản 2,5 m + bán kính đoán thấp làm 35 camera mới "gần < 3 m" vì tán ô/bạt)
// tới camera pano; không trong nhà thật/lòng đường KHÁC (miệng
// giao lộ); hàng lấn lòng đường CHÍNH chỉ ở mức 3, dải 1,1 m sát bó vỉa, cách nút giao ≥ 4 m — xuất `stallsRoad` để giao
// thông (traffic.js) lách như xe đỗ.
import * as THREE from 'three';
import {TIER} from './device.js';
import {reserveFishStalls} from './lm/fish_stall_site.js';
import {buildFishStallMeshes} from './lm/fish_stalls.js';
import { CLEAR, panosNear } from './clearance.js';
import { evShrub, evShrubGroups } from './viewev.js';   // Đợt 7 phần còn lại: bụi/chậu cây theo ảnh đọc từng view

// Vá tạm chậu pano_231; FEATURED_CLEAR/scatter là việc riêng chưa sửa.
export const TRAN_PHU_POTS = Object.freeze({ x: 685.4, z: -323.9, radius: 16 });

// ---------------------------------------------------------------------------------------------------------------------
// MÔ HÌNH (local: +Z = hướng ra LÒNG ĐƯỜNG, X = dọc phố, y = 0 mặt vỉa). G = bộ dựng hình của props.js.
// aPaint: 0 cố định · (0,1] pha màu instance · 2 bảng A (hàng hoá) · 3 bảng B (múi ô/bạt thứ 2)
// ---------------------------------------------------------------------------------------------------------------------
// GFX N4 (kiểm toán đồ hoạ 18/11/2026: ô dù/bạt "màu nguyên chất"): bạc màu bạt/nhựa phơi nắng — giữ sắc gốc, hạ bão hoà + hơi tối
// (HSL trong sRGB; cùng công thức fade() của props.js — chép tại đây vì props.js import module này).
const _fc = new THREE.Color(), _fh = { h: 0, s: 0, l: 0 };
const fade = (hex, sat = 0.7, lum = 0.94) => { _fc.setHex(hex).getHSL(_fh, THREE.SRGBColorSpace); return _fc.setHSL(_fh.h, _fh.s * sat, Math.min(1, _fh.l * lum), THREE.SRGBColorSpace).getHex(); };
function tri(list) {   // [[ax,ay,az],[bx..],[cx..]]… → BufferGeometry phẳng (pháp tuyến mặt)
  const p = new Float32Array(list.length * 9);
  list.forEach((t, i) => { for (let k = 0; k < 3; k++) { p[i * 9 + k * 3] = t[k][0]; p[i * 9 + k * 3 + 1] = t[k][1]; p[i * 9 + k * 3 + 2] = t[k][2]; } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals();
  return g;
}
const dome = (r, h, x, y, z, seg = 6) => new THREE.SphereGeometry(r, seg, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1).translate(x, y, z);

// Ô DÙ CHỢ tròn 8 múi (múi chẵn = màu instance, lẻ = bảng B) + mặt dưới tối + diềm 14 cm — ~60 tam giác
function modelUmbrella(G, R = 1.45, yRim = 1.85, yTop = 2.2, nSeg = 8) {   // ô chợ thấp: mép ~1,85 m (camera pano ~2,5 m nhìn thấy mặt trên)
  const P = [];
  const rim = (i, y) => { const a = (i / nSeg) * Math.PI * 2 + Math.PI / nSeg; return [Math.cos(a) * R, y, Math.sin(a) * R]; };
  const top = [[], []], und = [], val = [[], []];
  for (let i = 0; i < nSeg; i++) {
    const A = [0, yTop, 0], p0 = rim(i, yRim), p1 = rim(i + 1, yRim);
    top[i & 1].push([A, p1, p0]);
    und.push([[0, yTop - 0.04, 0], [p0[0], yRim - 0.02, p0[2]], [p1[0], yRim - 0.02, p1[2]]]);
    const b0 = rim(i, yRim - 0.14), b1 = rim(i + 1, yRim - 0.14);
    val[i & 1].push([p0, b1, b0], [p0, p1, b1], [p0, b0, b1], [p0, b1, p1]);
  }
  // GFX N4: múi sẫm dần từ đỉnh ra mép (màu đỉnh) + diềm sẫm hơn tán — hết là mảng màu phẳng; số tam giác giữ nguyên
  P.push(G.shadeY(G.finish(tri(top[0]), 0xffffff, 1), yRim, 0.86, yTop, 1), G.shadeY(G.finish(tri(top[1]), 0xffffff, 3), yRim, 0.86, yTop, 1));
  P.push(G.finish(tri(val[0]), 0xd6d6d6, 1), G.finish(tri(val[1]), 0xd6d6d6, 3));
  P.push(G.finish(tri(und), 0xb0b0b0, 0.6));
  P.push(G.finish(G.cyl(0.02, 0.026, yTop, 5, 0, yTop / 2, 0), 0x7d8084));
  return G.mergeParts(P);
}
// Ô DÙ VUÔNG 4 múi (quán cà phê/sạp) — ~30 tam giác
// Đ3-W5-C: solid = 4 múi CÙNG màu instance + diềm 12 cm (dù quán cà phê/trà một màu — 267 dù đỏ; bản chợ múi xen bảng B
// đọc thành dù xanh-trắng)
function modelUmbrellaSq(G, solid = false) {
  const h = 1.15, y = 2.15, yT = 2.5, P = [];
  const c = [[-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h]], A = [0, yT, 0];
  const t0 = [], t1 = [], u = [], vl = [];
  for (let i = 0; i < 4; i++) { const p0 = c[i], p1 = c[(i + 1) % 4]; (i & 1 && !solid ? t1 : t0).push([A, p1, p0]); u.push([[0, yT - 0.04, 0], p0, p1]);
    if (solid) { const b0 = [p0[0], y - 0.12, p0[2]], b1 = [p1[0], y - 0.12, p1[2]]; vl.push([p0, b1, b0], [p0, p1, b1], [p0, b0, b1], [p0, b1, p1]); } }
  // GFX N4: múi sẫm dần ra mép; ô MỘT màu (solid) thêm 2 múi đối nhau sẫm hơn 12% để thấy nếp gấp bạt
  P.push(G.shade(G.finish(tri(t0), 0xffffff, 1), (x, yy, z, t) => (solid && t & 1 ? 0.88 : 1) * (0.86 + 0.14 * Math.min(1, Math.max(0, (yy - y) / (yT - y))))), G.finish(tri(u), 0xa8a8a8, 0.6));
  if (t1.length) P.push(G.shadeY(G.finish(tri(t1), 0xffffff, 3), y, 0.86, yT, 1));
  if (vl.length) P.push(G.finish(tri(vl), 0xd2d2d2, 1));
  P.push(G.finish(G.cyl(0.025, 0.03, yT, 5, 0, yT / 2, 0), 0xd0d0c8));
  return G.mergeParts(P);
}
// BẠT CĂNG từ mặt tiền (z = 0, cao 2,6 m) ra mép đường (z = 1 — instance scale z = độ vươn thật 2,2-3,4 m), võng nhẹ,
// diềm trước, 2 cọc trước; rộng 3 m (scale x) — ~30 tam giác
function modelTarp(G) {
  const P = [], W = 1.5, yB = 2.62, yF = 2.05, ym = (yB + yF) / 2 - 0.07;
  const q = (a, b, c, d) => [[a, b, c], [a, c, d]];
  const r0 = [-W, yB, 0], r1 = [W, yB, 0], m0 = [-W, ym, 0.5], m1 = [W, ym, 0.5], f0 = [-W, yF, 1], f1 = [W, yF, 1];
  // mặt trên: pháp tuyến hướng lên (thứ tự ngược chiều kim đồng hồ nhìn từ trên)
  P.push(G.shadeY(G.finish(tri([...q(r0, m0, m1, r1), ...q(m0, f0, f1, m1)]), 0xffffff, 1), yF, 0.84, yB, 1));   // GFX N4: chỗ võng/mép trước bám bụi sẫm hơn
  P.push(G.finish(tri([...q(r0, r1, m1, m0), ...q(m0, m1, f1, f0)].map((t) => t.map((p) => [p[0], p[1] - 0.015, p[2]]))), 0x9a9a9a, 0.75));
  const d0 = [-W, yF - 0.2, 1], d1 = [W, yF - 0.2, 1];
  P.push(G.finish(tri([...q(f0, d0, d1, f1), ...q(f0, f1, d1, d0)]), 0xd2d2d2, 1));
  for (const s of [-1, 1]) P.push(G.finish(G.box(0.03, yF, 0.012, s * (W - 0.05), yF / 2, 0.985), 0x8c8f92));
  return G.mergeParts(P);
}
// BẠT SỌC xanh-trắng (tôn/bạt sọc — pano 124/184 mái sạp sọc xanh) — như modelTarp, 6 dải xen màu instance / trắng
function modelTarpStriped(G) {
  const P = [], W = 1.5, yB = 2.62, yF = 2.05, ym = (yB + yF) / 2 - 0.07, N = 6;
  const A = [[], []], B = [[], []];
  for (let i = 0; i < N; i++) {
    const x0 = -W + (2 * W * i) / N, x1 = -W + (2 * W * (i + 1)) / N, c = i & 1;
    const r0 = [x0, yB, 0], r1 = [x1, yB, 0], m0 = [x0, ym, 0.5], m1 = [x1, ym, 0.5], f0 = [x0, yF, 1], f1 = [x1, yF, 1];
    A[c].push([r0, m0, m1], [r0, m1, r1], [m0, f0, f1], [m0, f1, m1]);
    const d = (p) => [p[0], p[1] - 0.015, p[2]];
    B[c].push([d(r0), d(r1), d(m1)], [d(r0), d(m1), d(m0)], [d(m0), d(m1), d(f1)], [d(m0), d(f1), d(f0)]);
    const g0 = [x0, yF - 0.2, 1], g1 = [x1, yF - 0.2, 1];
    A[c].push([f0, g0, g1], [f0, g1, f1], [f0, f1, g1], [f0, g1, g0]);
  }
  P.push(G.finish(tri(A[0]), 0xffffff, 1), G.finish(tri(A[1]), 0xf2f2ee), G.finish(tri(B[0]), 0x9a9a9a, 0.75), G.finish(tri(B[1]), 0xa8a8a4));
  for (const s of [-1, 1]) P.push(G.finish(G.box(0.03, yF, 0.012, s * (W - 0.05), yF / 2, 0.985), 0x8c8f92));
  return G.mergeParts(P);
}
// BÀN SẠP phủ bạt + 6 đống hàng — ~110 tam giác
function modelStall(G) {
  const P = [];
  P.push(G.finish(G.box(1.25, 0.05, 0.78, 0, 0.72, 0), 0x8a6d4a));
  for (const [x, z] of [[0.58, 0.34], [-0.58, 0.34], [0.58, -0.34], [-0.58, -0.34]]) P.push(G.finish(G.box(0.04, 0.7, 0.04, x, 0.35, z), 0x5a5550));
  P.push(G.finish(G.box(1.27, 0.42, 0.02, 0, 0.53, 0.4), 0xffffff, 1));     // vạt bạt phủ trước bàn (màu instance)
  const cols = [0x55783a, 0x9a4a32, 0xb8823a, 0x6f7f3a, 0xc8b070];
  for (let i = 0; i < 6; i++) {
    const x = -0.45 + (i % 3) * 0.45, z = i < 3 ? -0.17 : 0.18;
    P.push(G.finish(dome(0.2, 0.13, x, 0.745, z), i === 4 ? 0xffffff : cols[i % 5], i === 4 ? 2 : 0));
  }
  return G.mergeParts(P);
}
// MẸT/RỔ: 3 mẹt tre trên mặt đất + đống rau quả + 1 rổ cao — ~80 tam giác
function modelBaskets(G) {
  const P = [], wick = 0x9b7b4b, cols = [0x58783c, 0xffffff, 0xa8683a];
  [[-0.62, 0.05], [0.05, -0.08], [0.68, 0.1]].forEach(([x, z], i) => {
    P.push(G.finish(G.cyl(0.34, 0.31, 0.09, 9, x, 0.045, z), wick));
    P.push(G.finish(dome(0.27, 0.12, x, 0.09, z), cols[i], i === 1 ? 2 : 0));
  });
  P.push(G.finish(G.cyl(0.21, 0.17, 0.34, 8, 0.1, 0.17, 0.45), 0x8a6a3e));
  P.push(G.finish(dome(0.19, 0.1, 0.1, 0.34, 0.45), 0xffffff, 2));
  return G.mergeParts(P);
}
// SỌT NHỰA chồng + thùng xốp — ~60 tam giác
function modelCrates(G) {
  const P = [];
  P.push(G.finish(G.box(0.56, 0.3, 0.4, -0.32, 0.15, 0), 0xa8362e));
  P.push(G.finish(G.box(0.56, 0.3, 0.4, -0.32, 0.46, 0.02), 0x30598e));
  P.push(G.finish(dome(0.22, 0.09, -0.32, 0.61, 0.02), 0xffffff, 2));
  P.push(G.finish(G.box(0.56, 0.3, 0.4, 0.3, 0.15, 0.05), 0xb89a3a));
  P.push(G.finish(dome(0.22, 0.09, 0.3, 0.3, 0.05), 0xffffff, 2));
  P.push(G.finish(G.box(0.62, 0.34, 0.42, 0.32, 0.17, -0.5), 0xd2d2cc));                     // thùng xốp (bẩn, không trắng loá)
  P.push(G.finish(G.box(0.64, 0.04, 0.44, 0.32, 0.36, -0.5), 0xc8c8c2));
  return G.mergeParts(P);
}
// BẠT TRẢI ĐẤT + 3 đống hàng (người bán ngồi bệt) — ~50 tam giác
function modelHeap(G) {
  const P = [];
  P.push(G.finish(G.box(1.7, 0.02, 1.2, 0, 0.01, 0), 0xffffff, 1));
  P.push(G.finish(dome(0.36, 0.2, -0.45, 0.02, -0.15, 7), 0xffffff, 2));
  P.push(G.finish(dome(0.3, 0.16, 0.25, 0.02, 0.2, 7), 0x5c7a3c));
  P.push(G.finish(dome(0.26, 0.15, 0.5, 0.02, -0.3, 7), 0x9a6a3a));
  return G.mergeParts(P);
}
// ĐỐNG NÔNG SẢN XẾP NGỌN (đặt CHỒNG lên vòm hàng của sạp/mẹt/bạt đất — vòm cũ thành lõi + LOD xa): đơn vị = vòm bán kính
// 1, cao 0,5 → instance scale = bán kính vòm thật (0,2-0,36 m). 9 quả cầu (icosa 20 tam giác, pháp tuyến TRƠN → tròn dưới
// Lambert) màu instance pha sáng/tối từng quả + 3 quả bảng A (cổng 1: ~35% đống là hàng trộn) + 3 bó lá dẹt (cổng 2: ~40%
// đống là rau) — ~300 tam giác. Ảnh 446/450/460/184: đống rau quả lổn nhổn từng quả, không phải khối vòm trơn một màu.
const ball = (r, x, y, z, sy = 1) => {
  const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1; n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); }
  return g.scale(1, sy, 1).translate(x, y, z);
};
function modelProduce(G) {
  const P = [], prof = (r) => 0.5 * (1 - r * r);   // mặt vòm đơn vị
  const shade = [0xffffff, 0xe2e2e2, 0xc9c9c9, 0xf2f2f2, 0xd6d6d6];
  let q = 0;
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, r = 0.7; P.push(G.finish(ball(0.27, Math.cos(a) * r, prof(r) + 0.1, Math.sin(a) * r), shade[q++ % 5], 1)); }
  for (let i = 0; i < 2; i++) { const a = i * 3.14 + 1.1, r = 0.3; P.push(G.finish(ball(0.27, Math.cos(a) * r, prof(r) + 0.12, Math.sin(a) * r), shade[q++ % 5], 1)); }
  P.push(G.finish(ball(0.26, 0.05, 0.66, -0.04), shade[q++ % 5], 1));
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.85, r = 0.62; P.push(G.finish(ball(0.25, Math.cos(a) * r, prof(r) + 0.2, Math.sin(a) * r), 0xffffff, 5)); }   // hàng trộn (bảng A)
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1.9, r = 0.55; P.push(G.finish(ball(0.36, Math.cos(a) * r, prof(r) + 0.16, Math.sin(a) * r, 0.45), i ? 0x4a7a30 : 0x5f8f3a, 6)); }   // bó rau
  return G.mergeParts(P);
}
// vị trí vòm hàng (local x, y đáy vòm, z, bán kính) theo biến thể nhóm hàng đất: 0 sạp · 1 mẹt · 3 bạt đất (khớp model)
const PRODUCE_SLOTS = {
  0: [[-0.45, 0.745, -0.17, 0.2], [0, 0.745, -0.17, 0.2], [0.45, 0.745, -0.17, 0.2], [-0.45, 0.745, 0.18, 0.2], [0, 0.745, 0.18, 0.2], [0.45, 0.745, 0.18, 0.2]],
  1: [[-0.62, 0.09, 0.05, 0.27], [0.05, 0.09, -0.08, 0.27], [0.68, 0.09, 0.1, 0.27], [0.1, 0.34, 0.45, 0.19]],
  3: [[-0.45, 0.02, -0.15, 0.36], [0.25, 0.02, 0.2, 0.3], [0.5, 0.02, -0.3, 0.26]],
};
// màu nông sản (cam, cà chua, chuối/xoài, rau, rau đậm, thanh long/tím, chanh, khoai, hành tỏi, bí)
const PRODUCE_COLS = [0xe0782a, 0xc8322a, 0xe2bc3a, 0x5a8a34, 0x3f6a2a, 0xb83a6a, 0x9ab84a, 0xa07a4a, 0xddd2bc, 0x6a8a3a, 0xd85a2a, 0x7a3a5a];
// BAO TẢI/GẠO chồng — ~50 tam giác
function modelSacks(G) {
  const P = [], cs = [0xb8a986, 0xc9bfa6, 0xa89a78, 0xbdb39a];   // bao tải/bao gạo cũ (be đục — trắng tinh nhìn như khối nhựa)
  [[-0.27, 0, 0], [0.27, 0.02, 0], [0, 0.27, 0.02]].forEach(([x, y, z], i) => {
    P.push(G.finish(G.box(0.42, 0.27, 0.3, x, y + 0.135, z, 0, (i - 1) * 0.12, 0), cs[i]));
    P.push(G.finish(dome(0.18, 0.05, x, y + 0.27, z), cs[i]));
  });
  return G.mergeParts(P);
}
// GHẾ ĐẨU NHỰA thấp (người bán ngồi) — 14 tam giác
function modelStool(G) {
  return G.mergeParts([G.finish(G.taper(0.32, 0.32, 0.22, 0.22, 0.26, 0, 0, 0), 0xffffff, 0.9), G.finish(G.box(0.27, 0.025, 0.27, 0, 0.27, 0), 0xffffff, 1)]);
}
// GIÁ TREO QUẦN ÁO 1,6 m + 7 áo — ~110 tam giác
function modelRack(G) {
  const P = [];
  for (const s of [-1, 1]) { P.push(G.finish(G.box(0.03, 1.78, 0.03, s * 0.8, 0.89, 0), 0x9a9da2)); P.push(G.finish(G.box(0.04, 0.03, 0.5, s * 0.8, 0.02, 0), 0x6a6d72)); }
  P.push(G.finish(G.box(1.64, 0.03, 0.03, 0, 1.76, 0), 0x9a9da2));
  const cs = [0x1e2a4a, 0xe8e6e0, 0xb8323a, 0x222326, 0xd88aa0, 0xc8b89a, 0x5a6a7a];
  for (let i = 0; i < 7; i++) P.push(G.finish(G.box(0.4, 0.82 - (i % 3) * 0.1, 0.035, -0.66 + i * 0.22, 1.32 - (i % 3) * 0.05, 0.02 * (i % 2), 0, 0.5 + (i % 2) * 0.3, 0), cs[i], i === 3 ? 2 : 0));
  return G.mergeParts(P);
}
// XÔ HOA TƯƠI (4 xô + bó hoa) — ~80 tam giác
function modelFlowers(G) {
  const P = [], fc = [0xd02a3a, 0xf0c020, 0xf4f0ea, 0xe86a9a];
  for (let i = 0; i < 4; i++) {
    const x = -0.5 + i * 0.33, z = (i % 2) * 0.12;
    P.push(G.finish(G.cyl(0.15, 0.12, 0.34, 7, x, 0.17, z), 0x2d4a3a));
    P.push(G.finish(new THREE.IcosahedronGeometry(0.18, 0).scale(1, 0.8, 1).translate(x, 0.5, z), fc[i], i === 2 ? 2 : 0));
    P.push(G.finish(new THREE.IcosahedronGeometry(0.12, 0).translate(x + 0.06, 0.4, z - 0.05), 0x3f7a32));
  }
  return G.mergeParts(P);
}
// (Đợt 7 phần còn lại: chậu cây KHÔNG còn đi qua props_spill — xem BỤI/CHẬU/HÀNG RÀO CÂY dưới đây. Giữ chỗ biến thể 2 bằng 1 hộp
// nhỏ: mọi instance của nhóm biến thể gánh đỉnh mọi biến thể ⇒ bớt ~260 tam giác suy biến mỗi món hàng tràn)
function modelPotStub(G) { return G.mergeParts([G.finish(G.box(0.05, 0.05, 0.05, 0, -0.5, 0), 0xffffff)]); }

// =====================================================================================================================
// BỤI CÂY / CHẬU CÂY / HÀNG RÀO CÂY TỰ NHIÊN (Đợt 7 phần còn lại, 22/10/2026) — 1 InstancedMesh (`props_green`), 1 vật liệu:
// thẻ lá ALPHA (atlas canvas tự vẽ: lá bản to · lá nhỏ cắt tỉa · lá dải · hoa giấy) xếp thành vòm KHÔNG ĐỀU + chậu 8 cạnh (đất nung/
// sứ/xi măng) — thay khối icosa "nón xanh nhựa" (modelPot cũ). Mỗi instance chọn trong shader qua aG = (ô lá 0..3, kiểu chậu 0 không ·
// 1 tròn · 2 bồn dài, hệ số cao tán, hệ số rộng tán) ⇒ một mô hình ~90 tam giác cho mọi biến thể (không gánh đỉnh suy biến).
// Màu instance = MÀU CHẬU; sắc lá lệch theo băm vị trí trong shader. Pháp tuyến thẻ lá = hướng TỎA từ tâm vòm (khối tán có mặt
// nắng/râm như tán cây trees.js), 2 mặt không lật pháp tuyến.
// =====================================================================================================================
const GREEN_CELLS = 5;   // 0 lá bản to · 1 lá nhỏ (ô rô/chuỗi ngọc cắt tỉa) · 2 lá dải (lưỡi hổ/cây cảnh lá dài) · 3 hoa giấy · 4 chậu
function greenAtlas(S) {
  const cv = document.createElement('canvas'); cv.width = S * GREEN_CELLS; cv.height = S;
  const g = cv.getContext('2d');
  let seed = 9173;
  const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const hsl = (h, s, l) => `hsl(${h.toFixed(0)},${(s * 100).toFixed(0)}%,${(l * 100).toFixed(0)}%)`;
  const k = S / 256;
  // lá elip có gân, trong hình "khóm" (mật độ giảm dần ra mép, mép trên răng cưa tự nhiên — không viền tròn)
  const leaves = (cx, n, lmin, lmax, wr, hue, flowers) => {
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n * (pass ? 1 : 0.6); i++) {
      // phân bố: bán kính ~ căn bậc hai (đều theo diện tích) + nhiễu mép
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 0.47 * S * (0.82 + 0.18 * Math.sin(a * 5 + 1.3));
      const x = cx + S / 2 + Math.cos(a) * rr, y = S * 0.53 + Math.sin(a) * rr * 0.92;
      const L = (lmin + r() * (lmax - lmin)) * k, W = L * wr * (0.8 + 0.4 * r());
      const dark = pass === 0, edge = rr / (0.47 * S);
      const lum = dark ? 0.16 + 0.08 * r() : 0.24 + 0.22 * r() * (0.6 + 0.4 * edge) + (y < S * 0.45 ? 0.05 : 0);
      g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 1.6);
      g.fillStyle = hsl(hue + (r() - 0.5) * 16, 0.38 + 0.22 * r(), lum);
      g.beginPath(); g.ellipse(0, 0, L / 2, W / 2, 0, 0, Math.PI * 2); g.fill();
      if (!dark && L > 7 * k) { g.strokeStyle = hsl(hue + 8, 0.3, lum + 0.1); g.lineWidth = Math.max(1, 0.8 * k); g.beginPath(); g.moveTo(-L * 0.42, 0); g.lineTo(L * 0.42, 0); g.stroke(); }
      g.restore();
      if (flowers && !dark && r() < flowers) {   // lá bắc hoa giấy: cụm 3 cánh hồng sẫm/tím
        const fc = hsl(318 + (r() - 0.5) * 30, 0.62 + 0.2 * r(), 0.42 + 0.14 * r());
        g.fillStyle = fc;
        for (let q = 0; q < 3; q++) { const b = q * 2.09 + r(); g.beginPath(); g.ellipse(x + Math.cos(b) * 3 * k, y + Math.sin(b) * 3 * k, 4 * k, 2.6 * k, b, 0, Math.PI * 2); g.fill(); }
      }
    }
  };
  // 0 lá bản to (ngũ gia bì, trúc đào, bụi lá xanh đậm)
  leaves(0, 260, 9, 18, 0.48, 102);
  // 1 lá nhỏ dày (ô rô / chuỗi ngọc / cắt tỉa)
  leaves(S, 1300, 3, 6.5, 0.6, 96);
  // 2 lá dải: 18 lá dài toả từ gốc giữa đáy, cong, xanh viền vàng nhạt
  { const cx = 2 * S + S / 2;
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.1, L = (110 + r() * 110) * k, W = (7 + r() * 6) * k, bend = (r() - 0.5) * 0.9;
      const lum = 0.2 + 0.18 * r();
      g.save(); g.translate(cx + (r() - 0.5) * 18 * k, S - 4 * k); g.rotate(a + Math.PI / 2);
      g.fillStyle = hsl(98 + (r() - 0.5) * 18, 0.42, lum);
      g.beginPath(); g.moveTo(-W / 2, 0); g.quadraticCurveTo(-W / 2 + bend * L * 0.5, -L * 0.55, bend * L * 0.35, -L); g.quadraticCurveTo(W / 2 + bend * L * 0.5, -L * 0.55, W / 2, 0); g.closePath(); g.fill();
      g.strokeStyle = hsl(70, 0.5, lum + 0.22); g.lineWidth = Math.max(1, 1.2 * k); g.stroke();
      g.restore();
    } }
  // 3 hoa giấy (bụi lá + lá bắc hồng sẫm)
  leaves(3 * S, 300, 7, 13, 0.55, 100, 0.45);
  // 4 chậu: nền sáng trung tính (màu instance nhuộm), gờ ngang, ố bẩn chân + vệt nước
  { const x0 = 4 * S; g.fillStyle = '#e4e0d8'; g.fillRect(x0, 0, S, S);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(80,70,60,0.12)'; g.fillRect(x0, (0.15 + i * 0.14) * S, S, 2 * k); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,60,50' : '255,255,250'},${0.05 + 0.08 * r()})`; g.fillRect(x0 + r() * S, r() * S, (1 + r() * 3) * k, (3 + r() * 18) * k); }
    const gr = g.createLinearGradient(0, S * 0.7, 0, S); gr.addColorStop(0, 'rgba(60,50,40,0)'); gr.addColorStop(1, 'rgba(60,50,40,0.45)'); g.fillStyle = gr; g.fillRect(x0, S * 0.7, S, S * 0.3); }
  // FIXER w7rint vòng 1 (phản biện D10): lưu PREMULTIPLIED như atlas lá trees.js — CanvasTexture mặc định (không premultiply) lấy
  // trung bình mip với RGB đen của điểm trong suốt ⇒ bụi xa SẪM (pano_206_h000 'cục xanh đen' dọc lan can). Shader (greenMap) chia
  // lại alpha, tự giải sRGB và bù độ phủ alpha theo mức mip (lá dải/hoa giấy xa không tụt dưới ngưỡng 0,5 mà biến mất).
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
// mô hình chung (đơn vị m, y = 0 mặt vỉa): chậu 8 cạnh (aPart 0) + mặt đất trong chậu (1) + 18 thẻ lá trên vòm elip (2)
function modelGreen() {
  const pos = [], nor = [], uv = [], col = [], part = [], idx = [];
  const cellU = (u, c) => (c + u) / GREEN_CELLS;
  const v = (x, y, z, nx, ny, nz, u, w, c, p) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, w); col.push(c, c, c); part.push(p); return part.length - 1; };
  // chậu: thân côn r 0,17 → 0,23 (cao 0,4) + gờ miệng 0,25 (0,4 → 0,45) + đất 0,41
  const N = 8, ring = (r, y, uu, c, p, ny = 0) => { const a = []; for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2; a.push(v(Math.cos(t) * r, y, Math.sin(t) * r, Math.cos(t), ny, Math.sin(t), cellU(0.02 + 0.96 * i / N, 4), uu, c, p)); } return a; };
  const band = (A, B) => { for (let i = 0; i < N; i++) idx.push(A[i], B[i], A[i + 1], A[i + 1], B[i], B[i + 1]); };
  const b0 = ring(0.17, 0, 0.98, 0.62, 0), b1 = ring(0.23, 0.4, 0.2, 0.95, 0); band(b1, b0);
  const l0 = ring(0.255, 0.39, 0.16, 0.9, 0), l1 = ring(0.255, 0.46, 0.04, 1.0, 0, 0.3), l2 = ring(0.215, 0.46, 0.02, 0.75, 0, 0.6); band(l1, l0); band(l2, l1);
  { const c = v(0, 0.43, 0, 0, 1, 0, cellU(0.5, 4), 0.5, 0.3, 1), R = ring(0.215, 0.445, 0.5, 0.3, 1, 1); for (let i = 0; i < N; i++) idx.push(c, R[i + 1], R[i]); }
  // thẻ lá: điểm Fibonacci trên NỬA TRÊN + đai vòm elip (rx 0,42, ry 0,46, tâm y 0,44) + 2 thẻ chéo giữa; thẻ 0,5–0,62 m nghiêng
  // theo pháp tuyến toả + xoắn ngẫu nhiên; uv xoay 0/90/180/270° (không lặp)
  let s = 77; const rr = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const card = (cx, cy, cz, nx, ny, nz, size, ao, rot) => {
    // trục thẻ: t = ngang (vuông góc n và trục y), b = n × t
    let tx = -nz, tz = nx, tl = Math.hypot(tx, tz); if (tl < 1e-3) { tx = 1; tz = 0; tl = 1; } tx /= tl; tz /= tl;
    const bx = ny * tz, by = nz * tx - nx * tz, bz = -ny * tx;
    const h = size / 2, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], U = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const base = part.length;
    for (let q = 0; q < 4; q++) {
      const [a, b] = C[q], [u0, w0] = U[(q + rot) % 4];
      const px = cx + (tx * a + bx * b) * h, py = cy + by * b * h, pz = cz + (tz * a + bz * b) * h;
      // pháp tuyến toả từ tâm vòm (0, 0,4, 0) trộn 30 % hướng lên
      let qx = px, qy = py - 0.4, qz = pz; const ql = Math.hypot(qx, qy, qz) || 1; qx = qx / ql * 0.7; qy = qy / ql * 0.7 + 0.3; qz = qz / ql * 0.7;
      v(px, py, pz, qx, qy, qz, cellU(0.02 + 0.96 * u0, 0), 0.02 + 0.96 * w0, ao * (0.78 + 0.22 * Math.min(1, py / 0.85)), 2);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const NC = 16;
  for (let i = 0; i < NC; i++) {
    const yN = 1 - (i + 0.5) / NC * 1.25, ry = Math.sqrt(Math.max(0, 1 - yN * yN)), th = i * 2.39996 + rr() * 0.4;
    const nx = Math.cos(th) * ry, nz = Math.sin(th) * ry, ny = Math.max(-0.2, yN);
    const k = 0.72 + 0.2 * rr();
    card(nx * 0.42 * k, 0.44 + ny * 0.46 * k, nz * 0.42 * k, nx + (rr() - 0.5) * 0.5, ny + 0.25, nz + (rr() - 0.5) * 0.5, 0.5 + 0.12 * rr(), 0.85 + 0.15 * rr(), (rr() * 4) | 0);
  }
  card(0, 0.45, 0, 0.7, 0, 0.7, 0.8, 0.62, 1); card(0, 0.47, 0, -0.7, 0, 0.7, 0.78, 0.62, 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere(); geo.boundingSphere.radius = Math.max(geo.boundingSphere.radius, 1.6);   // instance co giãn tới ×2,4 tán
  return geo;
}
// shader: chậu co giãn theo kiểu (bồn dài ×2,3 dọc / ×0,8 ngang; không chậu → thu về 0), tán ×(cao, rộng) đặt trên miệng chậu (hoặc mặt
// đất), lá chọn ô atlas aG.x; màu instance chỉ nhuộm CHẬU, lá lệch sắc theo băm toạ độ instance
const GREEN_VS = `
  float hpPot = step( 0.5, aG.y ), hpTr = step( 1.5, aG.y );
  if ( aPart < 1.5 ) { transformed.x *= mix( 1.0, 2.3, hpTr ); transformed.z *= mix( 1.0, 0.8, hpTr ); transformed *= hpPot; }
  else { transformed.y *= aG.z; transformed.x *= aG.w * mix( 1.0, 2.15, hpTr ); transformed.z *= aG.w * mix( 1.0, 0.8, hpTr ); transformed.y += 0.4 * hpPot - 0.06 * ( 1.0 - hpPot ); }`;
// map premultiplied (greenAtlas): chia alpha + giải sRGB đúng công thức + alpha ×(1 + 0,28·mức mip) — cùng cách FRAG_MAP của trees.js
const greenMap = (px) => `#ifdef USE_MAP
  vec4 hpTex = texture2D( map, vMapUv );
  hpTex.rgb /= max( hpTex.a, 0.004 );
  hpTex.rgb = mix( hpTex.rgb / 12.92, pow( ( hpTex.rgb + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, hpTex.rgb ) );
  vec2 hpD = vMapUv * vec2( ${px[0].toFixed(1)}, ${px[1].toFixed(1)} );
  float hpLod = 0.5 * log2( max( max( dot( dFdx( hpD ), dFdx( hpD ) ), dot( dFdy( hpD ), dFdy( hpD ) ) ), 1e-8 ) );
  hpTex.a = min( 1.0, hpTex.a * ( 1.0 + max( hpLod, 0.0 ) * 0.28 ) );
  diffuseColor *= hpTex;
#endif`;
function patchGreen(sh, depth, px) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart;\nattribute vec4 aG;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>' + GREEN_VS)
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  if ( aPart > 1.5 ) vMapUv.x += aG.x / ' + GREEN_CELLS.toFixed(1) + ';\n#endif');
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', greenMap(px));
  if (depth) return;
  sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR
  vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
  if ( aPart < 0.5 ) vColor.rgb *= instanceColor.xyz;
  else if ( aPart > 1.5 ) { float hh = fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); vColor.rgb *= mix( vec3( 0.84, 0.9, 0.86 ), vec3( 1.1, 1.06, 0.92 ), hh ); }
#endif`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
}
let _greenMat = null;
export function greenMaterial(LITE) {
  if (_greenMat) return _greenMat;
  const S = LITE ? 128 : 256, map = greenAtlas(S), px = [S * GREEN_CELLS, S];
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => patchGreen(sh, false, px); m.customProgramCacheKey = () => 'hp_green_v2' + S; m.name = 'green';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  d.onBeforeCompile = (sh) => patchGreen(sh, true, px); d.customProgramCacheKey = () => 'hp_green_v2d' + S;
  m.userData.depth = d;
  _greenMat = m;
  return m;
}

// NỘI THẤT GỖ bày hè: tủ + bàn + 2 ghế — ~72 tam giác
function modelFurniture(G) {
  const P = [];
  P.push(G.finish(G.box(1.0, 1.8, 0.46, -0.7, 0.9, -0.15), 0x6b4128));
  P.push(G.finish(G.box(0.9, 0.04, 0.02, -0.7, 0.95, 0.09), 0x3d2516));
  P.push(G.finish(G.box(1.15, 0.05, 0.7, 0.55, 0.76, 0.1), 0x7a4a2a));
  for (const [x, z] of [[0.05, -0.18], [1.05, -0.18], [0.05, 0.38], [1.05, 0.38]]) P.push(G.finish(G.box(0.05, 0.74, 0.05, x, 0.37, z), 0x5a3520));
  P.push(G.finish(G.box(0.44, 0.04, 0.44, 0.55, 0.45, 0.72), 0x7a4a2a));
  P.push(G.finish(G.box(0.44, 0.5, 0.04, 0.55, 0.72, 0.92), 0x7a4a2a));
  return G.mergeParts(P);
}
// BÀN THỜ sơn son thếp vàng + két sắt — ~40 tam giác
function modelAltar(G) {
  const P = [];
  P.push(G.finish(G.box(1.15, 0.95, 0.55, -0.35, 0.475, 0), 0x8a1a12));
  P.push(G.finish(G.box(1.2, 0.06, 0.6, -0.35, 0.98, 0), 0xc9a23a));
  P.push(G.finish(G.box(0.5, 0.3, 0.3, -0.35, 1.16, -0.08), 0x9a2016));
  P.push(G.finish(G.box(0.55, 0.75, 0.55, 0.65, 0.375, 0.05), 0x3a3d40));               // két sắt
  P.push(G.finish(G.box(0.08, 0.08, 0.02, 0.65, 0.45, 0.33), 0xb8b8b0));
  return G.mergeParts(P);
}
// ĐỒ CHƠI: kệ hộp màu + đống thú bông — ~60 tam giác
function modelToys(G) {
  const P = [], cs = [0xe8382a, 0x2a7ad8, 0xf0c81e, 0x3aa84a, 0xe86ab8, 0xf08a1e];
  P.push(G.finish(G.box(1.3, 0.05, 0.5, 0, 0.6, 0), 0x9a9da2));
  for (let i = 0; i < 6; i++) P.push(G.finish(G.box(0.36, 0.3 + (i % 3) * 0.08, 0.3, -0.45 + (i % 3) * 0.45, i < 3 ? 0.78 + (i % 3) * 0.04 : 0.17, i < 3 ? 0 : 0.05), cs[i]));
  P.push(G.finish(dome(0.38, 0.32, 0.3, 0.62, 0.05, 7), 0xf4a8c8));
  return G.mergeParts(P);
}
// HÀNG HOÁ chồng (thùng carton + kiện bọc nilon) — ~40 tam giác
// phản biện r2 (345): 2 chồng khối nâu + xanh trơn nhìn xa như "sofa" → thùng carton có BĂNG DÍNH sẫm trên nắp + mép
// dọc, kiện nilon trắng đục (không xanh), chồng lệch nhau — ~64 tam giác
function modelGoods(G) {
  const P = [];
  P.push(G.finish(G.box(0.6, 0.45, 0.45, -0.3, 0.225, 0), 0xb08a5a));
  P.push(G.finish(G.box(0.5, 0.4, 0.4, -0.26, 0.65, 0.02, 0, 0.35, 0), 0xa47e50));
  P.push(G.finish(G.box(0.08, 0.012, 0.46, -0.3, 0.456, 0), 0x5a4630));                     // băng dính nắp thùng dưới
  P.push(G.finish(G.box(0.07, 0.012, 0.41, -0.26, 0.856, 0.02, 0, 0.35, 0), 0x5a4630));     // băng dính thùng trên
  P.push(G.finish(G.box(0.55, 0.5, 0.5, 0.35, 0.25, 0.05), 0xd6d8d2));                      // kiện bọc nilon trắng đục
  P.push(G.finish(G.box(0.38, 0.28, 0.33, 0.3, 0.64, 0.02, 0, -0.25, 0), 0xb4936a));          // thùng nhỏ chồng lệch
  return G.mergeParts(P);
}
// XE BA GÁC (xe máy kéo thùng hàng — 22 pano nhắc: chợ Hạ Lý 092, Tam Bạc 207…): đầu xe máy + thùng phẳng thành thấp
// (màu instance) + 2 bánh sau; local +Z = mũi — ~110 tam giác
function modelBaGac(G) {
  const P = [];
  P.push(G.finish(G.box(1.25, 0.06, 1.75, 0, 0.62, -0.65), 0xffffff, 1));                      // sàn thùng
  for (const s of [-1, 1]) P.push(G.finish(G.box(0.04, 0.32, 1.75, s * 0.62, 0.8, -0.65), 0xffffff, 0.85));   // thành bên
  P.push(G.finish(G.box(1.25, 0.32, 0.04, 0, 0.8, -1.52), 0xffffff, 0.85));                   // thành sau
  for (const s of [-1, 1]) P.push(G.finish(G.cyl(0.27, 0.27, 0.12, 9, s * 0.56, 0.27, -0.75, 'x'), 0x19191b));
  P.push(G.finish(G.box(1.1, 0.04, 0.04, 0, 0.3, -0.75), 0x3a3c40));                           // trục sau
  P.push(G.finish(G.box(0.12, 0.08, 0.9, 0, 0.52, 0.55), 0x3a3c40));                            // khung nối
  P.push(G.finish(G.box(0.28, 0.12, 0.55, 0, 0.78, 0.55), 0x1c1c1e));                           // yên
  P.push(G.finish(G.box(0.3, 0.38, 0.5, 0, 0.5, 0.6), 0x8a8e93));                               // máy/thân
  P.push(G.finish(G.beam([0, 0.3, 1.05], [0, 1.0, 0.9], 0.05, 0.05), 0x2e3034));               // càng trước
  P.push(G.finish(G.box(0.62, 0.03, 0.03, 0, 1.02, 0.88), 0x2e3034));                           // ghi-đông
  P.push(G.finish(G.cyl(0.27, 0.27, 0.09, 9, 0, 0.27, 1.07, 'x'), 0x19191b));                   // bánh trước
  P.push(G.finish(dome(0.45, 0.28, 0, 0.65, -0.7, 7), 0xffffff, 2));                            // hàng chở
  return G.mergeParts(P);
}
// Ô TÔ PHỦ BẠT (bạt bạc/xanh ôm thân, local +Z = mũi) — ~70 tam giác
export function modelCoveredCar(G) {
  const P = [];
  P.push(G.finish(G.box(1.8, 0.75, 4.5, 0, 0.55, 0), 0xffffff, 1));
  const cab = G.box(1.6, 0.55, 2.3, 0, 1.2, -0.25); const p = cab.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.3) { p.setX(i, p.getX(i) * 0.82); p.setZ(i, p.getZ(i) * 0.8 - 0.1); }
  cab.computeVertexNormals();
  P.push(G.finish(cab, 0xffffff, 1));
  P.push(G.finish(G.box(1.84, 0.2, 4.56, 0, 0.22, 0), 0xffffff, 0.8));
  for (const [x, z] of [[0.8, 1.4], [-0.8, 1.4], [0.8, -1.4], [-0.8, -1.4]]) P.push(G.finish(G.cyl(0.3, 0.3, 0.2, 8, x, 0.3, z, 'x'), 0x19191b));
  return G.mergeParts(P);
}
// XE KHÁCH 29-45 chỗ (local +Z = mũi): thân, dải kính, kính lái, 6 bánh, sọc sơn (màu instance) — ~120 tam giác
// Đ3-W5-D (chấm W4 pano_079 h180 "white box bus"): thân dưới SƠN MÀU instance (xe buýt/xe khách thật sơn cả mảng dưới cửa
// sổ — ảnh 079 h180 xe buýt đỏ-trắng), nóc + diềm trắng, dải kính có TRỤ cửa sổ (không còn băng đen liền một khối), hốc bánh tối
export function modelCoach(G) {
  const P = [], L = 11.4;
  P.push(G.finish(G.box(2.48, 1.25, L, 0, 1.12, 0), 0xffffff, 1));                             // thân dưới (màu instance)
  P.push(G.finish(G.box(2.48, 0.32, L, 0, 2.9, 0), 0xeeeeea));                                  // diềm trên + nóc
  P.push(G.finish(G.box(2.3, 0.18, L - 1.2, 0, 3.14, -0.2), 0xd6d8d6));                         // hộp điều hoà nóc
  P.push(G.finish(G.box(2.5, 0.98, L - 1.4, 0, 2.24, -0.3), 0x26313b));                       // dải kính hông
  for (let k = 0; k < 7; k++) P.push(G.finish(G.box(2.53, 0.98, 0.12, 0, 2.24, -L / 2 + 0.95 + k * (L - 1.9) / 6), 0xe8e8e4));   // trụ cửa sổ
  P.push(G.finish(G.box(2.3, 1.2, 0.06, 0, 2.2, L / 2 + 0.01, -0.12, 0, 0), 0x2a3640));       // kính lái
  P.push(G.finish(G.box(2.52, 0.12, L - 0.6, 0, 1.72, 0), 0xf4f4f0));                          // chỉ trắng dưới kính
  P.push(G.finish(G.box(2.46, 0.5, L - 0.2, 0, 0.62, 0), 0x4a4f54));                            // gầm/khoang hành lý
  for (const z of [3.6, -2.6, -3.9]) for (const s of [-1, 1]) P.push(G.finish(G.cyl(0.5, 0.5, 0.3, 10, s * 1.08, 0.5, z, 'x'), 0x19191b));
  P.push(G.finish(G.box(2.2, 0.25, 0.05, 0, 0.75, L / 2 + 0.02), 0xd8d8d0));                    // cản trước
  return G.mergeParts(P);
}
// TRẠM BIẾN ÁP KIỐT (hộp tôn sơn xám/kem có lá sách, đế bê tông) — ~40 tam giác; dùng trong nhóm cột-đèn của props
export function modelKiosk(G) {
  const P = [];
  P.push(G.finish(G.box(2.0, 0.2, 1.3, 0, 0.1, 0), 0x9a968c));
  // GFX N4: hết là hộp xám trơn — thân tôn ố bẩn dần từ chân lên (màu đỉnh) + khe cửa đôi mặt trước/sau lấy từ 4 tam giác
  // mặt đỉnh/đáy thân (bị mái và đế che kín) → số tam giác giữ nguyên
  const body = G.shadeY(G.finish(G.box(1.85, 1.9, 1.15, 0, 1.15, 0), 0xc9c6bb, 0.35), 0.2, 0.64, 2.1, 1);
  G.seamZ(body, 12, -0.014, 0.014, 0.28, 2.04, 0.583, 0x4c4e50); G.seamZ(body, 18, -0.014, 0.014, 0.28, 2.04, -0.583, 0x4c4e50);
  P.push(body);
  P.push(G.finish(G.box(1.95, 0.08, 1.25, 0, 2.14, 0), 0x8a8e90));
  for (const x of [-0.45, 0.45]) P.push(G.finish(G.box(0.7, 0.5, 0.02, x, 1.55, 0.585), 0x7d8286));   // lá sách
  P.push(G.finish(G.box(0.18, 0.18, 0.02, 0.6, 0.85, 0.585), 0xe0c020));                             // biển cảnh báo
  return G.mergeParts(P);
}
// ĐÈN GANG 2 cầu (ven hồ) / 5 cầu (quảng trường Nhà hát) — thân + cầu sáng (cầu sáng = nhóm kính đèn của props)
export function modelOrnate2(G) {
  const P = [], H = 3.6;
  P.push(G.finish(G.cyl(0.3, 0.38, 0.6, 8, 0, 0.3, 0), 0x2b3a30));
  P.push(G.finish(G.cyl(0.09, 0.13, H, 8, 0, 0.6 + H / 2, 0), 0x2b3a30));
  P.push(G.finish(G.cyl(0.04, 0.04, 1.1, 5, 0, 0.6 + H - 0.05, 0, 'z'), 0x2b3a30));
  for (const s of [-1, 1]) P.push(G.finish(G.cyl(0.03, 0.03, 0.3, 5, 0, 0.6 + H + 0.12, s * 0.55), 0x2b3a30));
  return G.mergeParts(P);
}
export function modelOrnate2Globes(G) {
  const y = 0.6 + 3.6 + 0.42, P = [];
  for (const s of [-1, 1]) P.push(G.finish(new THREE.IcosahedronGeometry(0.21, 0).translate(0, y, s * 0.55), 0xffffff));
  return G.mergeParts(P);
}
export function modelOrnate5(G) {
  const P = [], H = 4.3;
  P.push(G.finish(G.cyl(0.4, 0.5, 0.8, 8, 0, 0.4, 0), 0x22302a));
  P.push(G.finish(G.cyl(0.11, 0.17, H, 8, 0, 0.8 + H / 2, 0), 0x22302a));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; P.push(G.finish(G.beam([0, 0.8 + H - 0.4, 0], [Math.cos(a) * 0.62, 0.8 + H - 0.05, Math.sin(a) * 0.62], 0.05, 0.05), 0x22302a)); }
  return G.mergeParts(P);
}
export function modelOrnate5Globes(G) {
  const y = 0.8 + 4.3, P = [];
  P.push(G.finish(new THREE.IcosahedronGeometry(0.24, 0).translate(0, y + 0.42, 0), 0xffffff));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; P.push(G.finish(new THREE.IcosahedronGeometry(0.19, 0).translate(Math.cos(a) * 0.62, y + 0.2, Math.sin(a) * 0.62), 0xffffff)); }
  return G.mergeParts(P);
}
// Đ3-W5-C: DÂY LEO / GIÀN HOA GIẤY rủ từ ban công-mép tường (203 "khóm hoa giấy hồng", 184 "giàn cây leo trên ban công", 506
// "giàn hoa giấy tím trên tường biệt thự"): local +Z ra lòng đường (lưng z = 0 áp tường), y = 0 = MÉP TRÊN (instance y = cao
// ban công), rủ xuống ~2,1 m, rộng ~2,2 m. 11 cụm lá (icosa dẹt theo z, xanh cố định) thưa dần xuống dưới thành 4 tua + 7 chùm
// hoa (màu instance: hồng sẫm/tím/cam/trắng — hoa giấy) — ~360 tam giác
function modelVine(G) {
  const P = [];
  const leaf = [0x3f6e2c, 0x4a7d33, 0x35602a, 0x56893a];
  const blob = (r, x, y, z, sz = 0.42) => new THREE.IcosahedronGeometry(r, 0).scale(1, 0.85, sz).translate(x, y, z);
  const L = [[-0.75, -0.25, 0.42], [0, -0.18, 0.48], [0.72, -0.28, 0.4], [-0.4, -0.62, 0.36], [0.38, -0.6, 0.38],
    [-0.85, -0.95, 0.26], [-0.1, -1.0, 0.3], [0.62, -1.05, 0.28], [-0.55, -1.45, 0.2], [0.25, -1.55, 0.22], [0.75, -1.75, 0.16]];
  L.forEach(([x, y, r], i) => P.push(G.finish(blob(r, x, y, r * 0.42), leaf[i % 4])));
  for (const [x, y0] of [[-0.95, -1.2], [-0.3, -1.6], [0.45, -1.9], [0.95, -1.4]]) P.push(G.finish(G.box(0.05, 0.9, 0.05, x, y0 - 0.2, 0.12, 0, 0, (x > 0 ? -1 : 1) * 0.08), 0x3a6a2a));   // tua rủ
  const F = [[-0.55, -0.3], [0.2, -0.15], [0.6, -0.55], [-0.2, -0.75], [-0.75, -1.05], [0.35, -1.15], [0.05, -1.5]];
  F.forEach(([x, y], i) => P.push(G.finish(blob(0.17 + (i % 3) * 0.04, x, y, 0.3 + (i % 2) * 0.08, 0.6), 0xffffff, 1)));
  return G.mergeParts(P);
}
// CỔNG CHÀO khu dân cư (2 trụ + dầm; chữ = tấm băng rôn riêng) — local X = ngang ngõ (scale x = bề rộng/4), +Z ra phố
function modelGate(G) {
  const P = [];
  for (const s of [-1, 1]) {
    P.push(G.finish(G.box(0.42, 4.7, 0.42, s * 2.15, 2.35, 0), 0xe8dcc0));
    P.push(G.finish(G.box(0.55, 0.3, 0.55, s * 2.15, 0.15, 0), 0xb8ae98));
  }
  P.push(G.finish(G.box(4.8, 1.0, 0.3, 0, 4.4, 0), 0xc0281e));
  P.push(G.finish(G.box(5.0, 0.12, 0.6, 0, 4.98, 0), 0x8a3a24));
  return G.mergeParts(P);
}

// atlas chữ băng rôn (đỏ chữ vàng — khẩu hiệu CHUNG, không thương hiệu): 4 ô ngang 1024×64 mỗi ô
const BANNER_TXT = ['NHIỆT LIỆT CHÀO MỪNG NGÀY GIẢI PHÓNG HẢI PHÒNG', 'AN TOÀN GIAO THÔNG LÀ HẠNH PHÚC CỦA MỌI NHÀ',
  'XÂY DỰNG NẾP SỐNG VĂN MINH ĐÔ THỊ', 'KHU DÂN CƯ VĂN HOÁ'];
function bannerTexture() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const g = cv.getContext('2d');
  for (let k = 0; k < 4; k++) {
    const y0 = k * 64;
    g.fillStyle = '#c4231c'; g.fillRect(0, y0, 1024, 64);
    g.fillStyle = '#ffd83a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 40; g.font = `bold ${fs}px Arial, sans-serif`;
    while (g.measureText(BANNER_TXT[k]).width > 980 && fs > 18) { fs -= 2; g.font = `bold ${fs}px Arial, sans-serif`; }
    g.fillText(BANNER_TXT[k], 512, y0 + 33);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// cờ treo nhà: cán 1,5 m chếch lên từ tường + lá cờ 1,05×0,7 (cột trái canvas xám = cán)
function houseFlagTexture() {
  const cv = document.createElement('canvas'); cv.width = 132; cv.height = 86;
  const g = cv.getContext('2d');
  g.fillStyle = '#4a4a48'; g.fillRect(0, 0, 4, 86);
  g.fillStyle = '#da251d'; g.fillRect(4, 0, 128, 86);
  g.fillStyle = '#ffdd00'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 11.7 : 28; const xx = 68 + Math.cos(a) * rr, yy = 43 + Math.sin(a) * rr; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
  g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function houseFlagGeometry() {
  // local +X = ra khỏi tường; cán từ (0,0,0) tới (1.35, 0.78, 0) (chếch ~30°), lá cờ treo dưới nửa ngoài của cán
  const parts = [];
  const f = new THREE.PlaneGeometry(1.05, 0.7); f.translate(0.85, 0.32, 0);
  const uv = f.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 0.04 + uv.getX(i) * 0.96);
  parts.push(f);
  const st = new THREE.BoxGeometry(1.5, 0.03, 0.03); st.translate(0.75, 0, 0); st.rotateZ(Math.atan2(0.78, 1.35));
  const su = st.attributes.uv; for (let i = 0; i < su.count; i++) { su.setX(i, 0.01); su.setY(i, 0.5); }
  parts.push(st);
  // lá cờ treo DƯỚI cán: mép trên lá (y 0,67) trượt theo độ chếch của cán (y = 0,578·x) → lá hình bình hành treo dọc cán
  const fp = f.attributes.position; for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) + fp.getX(i) * 0.578 - 0.67);
  return parts;
}

// ---------------------------------------------------------------------------------------------------------------------
// HÌNH HỌC TIỆN ÍCH
// ---------------------------------------------------------------------------------------------------------------------
function polyDist(poly, x, z) {   // khoảng cách tới đa giác (0 nếu bên trong)
  let inside = false, best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    const dx = xj - xi, dz = zj - zi, l2 = dx * dx + dz * dz;
    let t = l2 ? ((x - xi) * dx + (z - zi) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - (xi + dx * t), z - (zi + dz * t)); if (d < best) best = d;
  }
  return inside ? 0 : best;
}

// phân loại chữ biển hiệu thật (SHOP_SIGNS — đọc từ pano) → loại hàng tràn hè (chỉ dùng để CHỌN đồ, chữ không hiển thị)
const SIGN_CAT = [
  ['cafe', /CÀ PHÊ|CA PHE|CAFE|CAFÉ|COFFEE|TRÀ SỮA|TRA SUA|TRÀ CHANH|TRA CHANH|TRÀ CÚC|GIẢI KHÁT|NƯỚC MÍA|SINH TỐ|TRÀ ĐÁ|\bBIA\b|BIA HƠI|KEM\b/],
  ['food', /PHỞ|BÚN|CƠM|BÁNH (MÌ|CUỐN|ĐA|XÈO|CANH|BAO)|MIẾN|CHÁO|LẨU|NƯỚNG|ỐC\b|NEM|XÔI|QUÁN|\bGÀ\b|VỊT|NGAN|HẢI SẢN|CHÈ\b|CƠM BÌNH DÂN/],
  ['furn', /NỘI THẤT|ĐỒ GỖ|ĐỒ THỜ|THỜ CÚNG|KÉT SẮT|SOFA|GIƯỜNG|BÀN GHẾ|TỦ BẾP|ĐỒ THỜ CÚNG/],
  ['bike', /XE MÁY|XE ĐIỆN|XE ĐẠP|PHỤ TÙNG|SỬA XE|XE TAY GA|XE SỐ|ĐẠI LÝ XE/],   // (SHOP_SIGNS đã lọc thương hiệu — chỉ từ chung)
  ['toys', /ĐỒ CHƠI|THÚ BÔNG|LƯU NIỆM|QUÀ TẶNG/],
  ['fruit', /HOA QUẢ|TRÁI CÂY|RAU|THỰC PHẨM|GẠO|TẠP HO[ÁA]|HẢI SẢN TƯƠI|ĐỒ KHÔ/],
  ['flower', /HOA TƯƠI|ĐIỆN HOA|SHOP HOA|HOA CƯỚI|CƯỚI HỎI|HOA LỤA/],
  ['cloth', /THỜI TRANG|QUẦN ÁO|GIÀY|DÉP|TÚI XÁCH|ĐỒ LÓT|CHĂN GA|VẢI|ÁO DÀI|MAY ĐO|SHOP\b|ĐỒ BẦU|ĐỒ TRẺ EM/],
  ['hard', /ĐIỆN MÁY|ĐIỆN NƯỚC|ĐIỀU HÒA|ĐIỀU HOÀ|SẮT|INOX|NHỰA|GẠCH|SƠN\b|VẬT LIỆU|THIẾT BỊ|KIM KHÍ|ĐIỆN TỬ|BẾP|SỨ VỆ SINH|ĐỒ GIA DỤNG|BAO BÌ/],
  ['plant', /CÂY CẢNH|HOA LAN|CÂY GIỐNG|BONSAI|SINH VẬT CẢNH/],
];
export const signCategory = (t) => { const s = String(t || '').toUpperCase(); for (const [k, rx] of SIGN_CAT) if (rx.test(s)) return k; return null; };

// ---------------------------------------------------------------------------------------------------------------------
// ĐẶT ĐỒ — gọi trong buildProps sau 6.4 (quán/xe đẩy/biển A/thùng rác) và TRƯỚC 6.5 (xe máy) → xe máy/ô tô/người né.
// P = { sides, CELL, cellPos, hash3, inBuilding, obst, flat, roadIdx, nearPano, onCarriage(Fast), openReal, parkBehind, claimAt,
//       XS(S) → {hw, sw, curb, park, furn, fac} (mặt cắt của BÊN PHỐ S — W3-A: bề rộng riêng từng way), OCC, placeFood, lists:{stoolI, paraI, sitI, standI, bikeDisplay},
//       addCollider, R_MAX, SHOP_SIGNS, MARKETS, evidence, ROADS_DT, st }
// ---------------------------------------------------------------------------------------------------------------------
// (1) PHÂN LOẠI ô (gọi NGAY sau lấy mẫu 6.1, trước mọi đồ hè): S.mk[k] mức chợ 0-3, S.fore[k] = sân trước công trình
//     tôn giáo/công sở/cổng/địa danh (không xe máy/chợ/quán/đồ hè — pano_276 chùa, 524 cổng Hải Thành)
export function marketLevels(P) {
  const { sides, cellPos, XS, CELL } = P;
  const inBuildingAt = P.inBuilding;
  const st = P.st, T0 = performance.now();
  // ---- mức chợ từng ô ----
  const mk = P.MARKETS.map((m) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of m.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { poly: m.poly, bb: [x0 - 80, z0 - 80, x1 + 80, z1 + 80] }; });
  const isForecourtName = (n) => /chua|den_|_den|dinh_|nhatho|nha_tho|mieu|pagoda|temple|church|ubnd|congso|cong_so|truso|tru_so|haiquan|benhvien|bv_|truong|school|mamnon|cong_|gate|quanuy|cong_an|congan|toaan|vien_/i.test(n || '');
  const isMarketName = (n) => /(^|_)cho(_|$)/i.test(n || '');
  for (const S of sides) {
    const X = XS(S);
    S.mk = new Uint8Array(S.n); S.fore = new Uint8Array(S.n);
    for (let k = 0; k < S.n; k++) {
      if (!S.ok[k]) continue;   // ô bị loại: không đồ hè nào dùng S.fore/S.mk
      const [x, z] = cellPos(S, k, X.park);
      // sân trước công trình tôn giáo/công sở/cổng (ô dựng tay hoặc địa danh ngay sau mặt tiền) → không xe máy/chợ/đồ hè
      // dò 3 điểm sau mặt tiền (1,5 / 4 / 8 m): công trình có sân trước lùi sâu (chùa 276 lùi ~10 m sau sân lát)
      let cb = null;
      // (dò sâu tới 17 m chỉ khi chưa gặp nhà THẬT — có dãy nhà phố đứng trước thì công trình phía sau không phải sân trước)
      const sk = S.off + (k + 0.5) * CELL;   // toạ độ tính tại chỗ (không cấp phát mảng — 37k ô × 5 điểm dò)
      for (const d of [1.5, 4, 8, 12, 17]) {   // chùa HBT 276: điện lùi ~16 m sau sân lát
        const bx = S.ax + S.ux * sk + S.nx * (X.fac + d), bz = S.az + S.uz * sk + S.nz * (X.fac + d);
        const c = P.claimAt(bx, bz, ['cell', 'landmark', 'civic']);
        if (c && (c.kind !== 'cell' || isForecourtName(c.name) || isMarketName(c.name))) { cb = c; break; }
        if (!cb && c) cb = c;
        if (!c && inBuildingAt(bx, bz)) break;
      }
      let mClaim = !!(cb && isMarketName(cb.name));
      if (cb && !mClaim && (cb.kind !== 'cell' || isForecourtName(cb.name))) { S.fore[k] = 1; st.forecourt++; }
      if (!mClaim) { const c2 = P.claimAt(S.ax + S.ux * sk + S.nx * (X.fac + 8), S.az + S.uz * sk + S.nz * (X.fac + 8), ['cell']); mClaim = !!(c2 && isMarketName(c2.name)); }
      let lv = 0;
      const e = S.ev[k];
      if (e && e[7]) { const d = Math.hypot(e[0] - x, e[1] - z); if (d <= 45) lv = Math.max(0, e[7] - (d > 30 ? 1 : 0)); }
      let lo = 0;
      for (const m of mk) {
        if (x < m.bb[0] || x > m.bb[2] || z < m.bb[1] || z > m.bb[3]) continue;
        const d = polyDist(m.poly, x, z); lo = Math.max(lo, d <= 12 ? 3 : d <= 40 ? 2 : d <= 80 ? 1 : 0);
      }
      // pano gần (< 30 m) không thấy chợ → đa giác OSM không nâng quá mức 1. Phản biện W3-E: bản cũ còn tha khi pano có bit
      // hàng tràn (spill & 7) — nhưng bit ô dù ở 314/315/252/345/398/400 là "ô/dù hàng quán" / xích lô che ô, KHÔNG phải sạp
      // chợ (ảnh thật: không chợ) → 315 cách đa giác Chợ Ga 8 m thành phố chợ ô dù
      if (lo > 1 && e && e[7] === 0 && Math.hypot(e[0] - x, e[1] - z) < 30) lo = 1;
      lv = Math.max(lv, lo);
      if (mClaim) lv = 3;   // ngay trước ô dựng tay tên cho_* (Chợ Tam Bạc, Chợ Con…)
      if (S.c === 'p' && lv > 1) lv = 1;
      // không bày chợ trong/ven công viên, quảng trường, kè hồ (dò sau mặt tiền — parkBehind; chợ Cột Đèn = ô dựng tay)
      if (S.fore[k] || (lv && P.parkBehind(x, z, S.nx, S.nz, X.fac - X.park))) lv = 0;
      S.mk[k] = lv; st.mkCells[lv]++;
    }
  }
  st.msLevels = Math.round(performance.now() - T0);
}
export function newStreetLifeStats() {
  return { mkCells: [0, 0, 0, 0], units: 0, umbrellas: 0, tarps: 0, ground: 0, roadStrip: 0, vendors: 0, customers: 0,
    signSpill: {}, evSpill: 0, plants: 0, flagsHouse: 0, banners: 0, gates: 0, forecourt: 0 };
}
// (2) ĐẶT ĐỒ — sau 6.4 (quán/xe đẩy/biển A/thùng rác), TRƯỚC 6.5 (xe máy) → xe máy/ô tô/người né
// khoảng trống camera pano = hợp đồng W2-A (clearance.js) + 5 cm; bán kính THẬT của mô hình (đơn vị trước co giãn):
// tán ô tròn R 1,45 / ô vuông 1,63 · nhóm hàng đất theo biến thể [sạp, mẹt, sọt, bạt đất, bao tải, ghế đẩu] (nửa đường chéo khung bao)
const CAM_R = CLEAR.PANO_R + 0.05, UMB_R = 1.45, UMB_SQ_R = 1.63, GR = [0.78, 1.1, 0.85, 1.05, 0.6, 0.25];
// Vendor stool and customer share one certified point beside their own stall.
// All queries are injected so the placement can be swept without a world/DOM.
export function vendorSeatSpot({fac,latG,stallAlong=0,H,toWorld=(lat,along)=>[lat,along],clear=()=>true,blocked=()=>false}) {
  const lat=Math.max(fac-.95,Math.min(fac-.55,latG+.45));
  if(lat<latG)return null;
  const [sx,sz]=toWorld(latG,stallAlong);
  for(const along of [stallAlong+.75,stallAlong-.75]){
    const [x,z]=toWorld(lat,along);
    if(blocked(x,z)||!clear(x,z))continue;
    let safe=true;
    // Include the twelve required directions and their bisectors; a narrow
    // footprint corner can fall between the original thirty-degree probes.
    for(let k=0;k<24;k++)if(!clear(x+Math.cos(k*Math.PI/12)*.5,z+Math.sin(k*Math.PI/12)*.5)){safe=false;break;}
    if(!safe)continue;
    const angle=Math.atan2(sx-x,sz-z)-H,delta=Math.atan2(Math.sin(angle),Math.cos(angle));
    return {lat,along,heading:H+Math.max(-.35,Math.min(.35,delta))};
  }
  return null;
}
export function placeStreetLife(P) {
  const { sides, CELL, cellPos, hash3, inBuilding, obst, flat, roadIdx, nearPano, onCarriage, XS, OCC } = P;
  const placeLegacy = (category, S, k, place) => {
    if (P.streetCoverage?.deferLegacy(category, S, k, place)) return;
    place();
  };
  const T0 = performance.now();
  const st = P.st;
  st.fishStalls = reserveFishStalls(P);
  const overI = [];    // ô dù tròn (v0) / ô vuông (v1) / bạt (v2) / bạt sọc (v3) / ô vuông MỘT MÀU hiên quán (v4 — Đ3-W5-C)
  const groundI = [];  // sạp (0) mẹt (1) sọt (2) bạt đất (3) bao tải (4) ghế đẩu (5)
  const spillI = [];   // giá áo (0) hoa (1) [2 bỏ — chậu cây sang greenI] nội thất (3) bàn thờ+két (4) đồ chơi (5) hàng chồng (6)
  const greenI = [];   // Đợt 7: bụi/chậu/hàng rào cây {x,z,heading,col (màu chậu),g:[ô lá, kiểu chậu, cao, rộng],sc}
  const POTC = [0xa8552e, 0xa8552e, 0xb4633a, 0x9a4e2c, 0xe6e2d8, 0x2f5d7a, 0x3d6b4e, 0x8d8a82, 0x7d7a74];
  const addGreen = (x, z, heading, cell, pot, h, w, col, sc = 1) => {
    // E3bFFUFU: bụi trên vỉa pano_231 cần chậu đỡ tán; chân instance vẫn theo surfaceY.
    // Chỉ 16 m quanh camera, ngoài claim vườn; không đổi bụi đất trong công viên.
    if (!pot && Math.hypot(x - TRAN_PHU_POTS.x, z - TRAN_PHU_POTS.z) <= TRAN_PHU_POTS.radius && !P.claimAt(x, z, ['park'])) { pot = 1; col = 0xa8552e; }
    greenI.push({ x, z, heading, col, g: [cell, pot, h, w], sc: [sc, sc, sc] });
    st.green = (st.green || 0) + 1;
  };
  // chậu trước nhà: biến thể theo băm — tròn lá bản to 40 % · lá dải cao 20 % · hoa giấy 15 % · bồn dài lá nhỏ 25 %
  function addPot(x, z, u, heading, scl = 1) {
    const c = pick(POTC, hash3(x, z, 386)), hs = hash3(x, z, 387);
    if (u < 0.4) addGreen(x, z, heading, 0, 1, 0.55 + 0.3 * hs, 0.85 + 0.3 * hs, c, scl);
    else if (u < 0.6) addGreen(x, z, heading, 2, 1, 0.95 + 0.55 * hs, 0.7 + 0.2 * hs, c, scl);
    else if (u < 0.75) addGreen(x, z, heading, 3, 1, 0.65 + 0.35 * hs, 0.95 + 0.35 * hs, c, scl);
    else addGreen(x, z, heading, 1, 2, 0.45 + 0.2 * hs, 0.85 + 0.2 * hs, pick([0x8d8a82, 0x9a968c, 0xa8552e], hs), scl);
  }
  // cụm chậu (cửa hàng cây cảnh): n chậu trong bán kính ~0,6 m, cỡ khác nhau
  function potCluster(x, z, n, u) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + u * 6.28, d = i ? 0.38 + 0.2 * hash3(x, z, 390 + i) : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (nearPano(px, pz, CAM_R + 0.4) || inBuilding(px, pz)) continue;
      addPot(px, pz, hash3(px, pz, 388), hash3(px, pz, 389) * 6.28, 0.75 + 0.35 * hash3(px, pz, 391));
    }
  }
  const stallsRoad = []; // hàng lấn lòng đường (cho traffic.js lách) {x,z,heading,len,hw}
  const flagsHouse = [], banners = [], gates = [], posts = [];
  const mkBikes = [];    // Đ3-W5-C: xe máy đỗ dải lòng sát bó vỉa trong chợ mức 3 {x,z,heading,road:1} — props 6.5 dựng như xe đỗ
  // Đ3-W5-C: pano ≤ 40 m nói "đông người" (props_evidence deco 2048 — chợ 446/460/124, quán 469)
  const crowdAt = (S, k) => { const e = S.ev[k]; if (!e || !(e[9] & 2048)) return false; const [x, z] = cellPos(S, k, XS(S).park); return Math.hypot(e[0] - x, e[1] - z) < 40; };
  // màu ô dù chợ (ảnh pano: đỏ, xanh dương, xanh lá, cam, tím, hồng, trắng chấm…) / bạt (xanh dương chiếm đa số)
  // GFX N4: bảng gốc (sắc theo ảnh pano) qua fade() — bạt ô bạc nắng 0,66 · bạt nhựa 0,74 · ghế nhựa 0,82
  const UMB = [0xc8282a, 0xd83a2e, 0x1f5fb0, 0x2c8a4a, 0xe07a1e, 0x7a4aa0, 0xe86a9a, 0xf0f0ea, 0x2a9ac8, 0xd8c020].map((c) => fade(c, 0.66, 0.95));
  const TARP = [0x2f6db5, 0x2f6db5, 0x3a7cc8, 0x2a5a9a, 0xd9692a, 0x3f8f4a, 0xd8d8d0, 0xb83a2a].map((c) => fade(c, 0.74, 0.95));
  const GTARP = [0x2f6db5, 0x2f6db5, 0xb83a2a, 0x3f8f4a, 0x8a8a88].map((c) => fade(c, 0.74, 0.95));
  const STOOL = [0xd8322a, 0xd8322a, 0x2a62c4, 0x2a62c4, 0x2f9a4c, 0xe8e2d4].map((c) => fade(c, 0.82, 0.95));
  const pick = (a, u) => a[Math.min(a.length - 1, (u * a.length) | 0)];
  // ---- kiểm tra 1 vật: (x,z) tâm, r = bán kính THẬT (mép xa nhất của mô hình đã co giãn), road = được phép ở dải lòng
  //      đường sát bó vỉa của CHÍNH phố này ----
  const okAt = (S, x, z, r, road = false) => {
    if (nearPano(x, z, CAM_R + r)) return false;
    // (không gọi flat(): ô 3 m đã kiểm dốc/nước ở parkingLine lúc lấy mẫu; groundHeightNoDeck+isWater là truy vấn đắt nhất
    //  của vòng chợ — đo hồ sơ CPU node: okAt 36 ms trong 92 ms)
    if (inBuilding(x, z)) return false;
    if (P.onCarriageFast(x, z)) return false;
    if (roadIdx.blocked(x, z, S.ri, S.si, .3)) return false;   // đệm lưới 0,5 m (ô mép → tính chính xác) — clearance.js
    return true;
  };
  const headRoad = (S) => Math.atan2(-S.nx, -S.nz);   // local +Z → lòng đường
  // HÌNH CHỮ NHẬT (tâm cx,cz; trục dọc u, ngang n; nửa rộng ha, nửa sâu hb — bạt căng) cách MỌI camera pano ≥ CAM_R:
  // khoảng cách đúng điểm → hình chữ nhật (bản cũ chỉ thử tâm + mép trước → góc bạt cách camera 1,8 m ở pano_117/156)
  const rectClear = (cx, cz, ux, uz, nx, nz, ha, hb) => {
    for (const [px, pz] of panosNear(cx, cz, CAM_R + Math.hypot(ha, hb))) {
      const a = Math.abs((px - cx) * ux + (pz - cz) * uz) - ha, b = Math.abs((px - cx) * nx + (pz - cz) * nz) - hb;
      if (Math.hypot(Math.max(a, 0), Math.max(b, 0)) < CAM_R) return false;
    }
    return true;
  };
  // có MẶT TIỀN NHÀ THẬT ngay sau ô (dò facadeLine −0,3 … +2,5 m)? — đồ của nhà (chậu cây, hàng tràn) không đứng giữa khoảng
  // trống (pano_304: chậu cây mọc trên vỉa hè nút giao HVT)
  const hasFacade = (S, k, da = 0) => { const X = XS(S), sk = S.off + (k + 0.5) * CELL + da; for (let d = -0.3; d <= 2.5; d += 0.4) if (inBuilding(S.ax + S.ux * sk + S.nx * (X.fac + d), S.az + S.uz * sk + S.nz * (X.fac + d))) return true; return false; };
  // ---- CHỢ: đi dọc từng bên phố theo bước ô sạp ----
  for (const S of sides) {
    if (!S.mk) continue;
    const X = XS(S), H = headRoad(S);
    const sw = X.sw, hw = X.hw;
    let t = S.off + 0.4;
    const tEnd = S.off + S.n * CELL - 0.4;
    while (t < tEnd) {
      const k = Math.min(S.n - 1, Math.max(0, Math.floor((t - S.off) / CELL)));
      const lv = S.mk[k];
      if (!lv || !S.ok[k]) { t += 1.5; continue; }
      const u0 = hash3(S.ax + S.ux * t, S.az + S.uz * t, 301);
      // Đ3-W5-C (graders 124/446/460/184/492 "chợ quá thưa"): mức 3 bước sạp 2,1-2,8 → 1,75-2,35 m (ảnh: sạp/ô nối sát nhau)
      const step = lv === 3 ? 1.75 + u0 * 0.6 : lv === 2 ? 2.8 + u0 * 1.6 : 3;
      const pOcc = lv === 3 ? 0.95 : lv === 2 ? 0.55 : 0.1;
      if (hash3(S.ax + t, S.az - t, 302) > pOcc) { t += step; continue; }
      const blk = Math.floor(t / 9);
      const theme = hash3(S.ax + blk * 9, S.az + S.side, 303) < (lv === 1 ? 0.75 : 0.58) ? 'umb' : 'tarp';
      const P2 =(lat, dt = 0) => { const s = t + dt; return [S.ax + S.ux * s + S.nx * lat, S.az + S.uz * s + S.nz * lat]; };
      let placed = 0;
      // (1) che phía trên — ô dù (cán sát bó vỉa/giữa vỉa, tán che sạp) hoặc bạt căng từ mặt tiền. Thử lần lượt vài vị trí
      //     (cột/cây/thùng rác/camera pano hay chặn chỗ đầu) — phố chợ mức ≥ 2 gần như liền mái (ảnh 446/450: hàng ô + bạt
      //     nối nhau suốt dãy sạp)
      const hu = hash3(S.ax + t * 1.7, S.az, 304);
      const tryUmb = (dt, latX) => {
        // vỉa rộng: cán ô giữa vỉa, tán che hàng sát mặt tiền + 1 phần dải đỗ; vỉa hẹp: cán gần bó vỉa
        const lat = latX ?? (sw >= 2.6 ? X.fac - 1.35 - hu * 0.5 : hw + Math.max(0.3, sw * 0.4));
        const [x, z] = P2(lat, dt);
        const sc = lv === 3 ? 0.95 + hash3(x, z, 305) * 0.3 : 0.85 + hash3(x, z, 305) * 0.3;
        const v = hash3(x, z, 307) < 0.15 ? 1 : 0;   // 1 = ô vuông (nửa đường chéo 1,63 m — góc xoay ngẫu nhiên)
        if (!okAt(S, x, z, (v ? UMB_SQ_R : UMB_R) * sc) || obst.hit(x, z, 0.9)) return false;
        if (P.poleInRect && P.poleInRect(x, z, S.ux, S.uz, UMB_R * sc * 0.8, UMB_R * sc * 0.8)) return false;   // cột điện/đèn xuyên tán (phản biện W5-C)
        placeLegacy('umbrellas', S, k, () => {
          if (P.streetCoverage && obst.hit(x, z, 0.9)) return;
          overI.push({ x, z, heading: hash3(x, z, 306) * 6.28, v, col: pick(UMB, hash3(x, z, 308)), sc: [sc, 0.92 + hash3(x, z, 309) * 0.16, sc] });
          obst.add(x, z, 0.05); st.umbrellas++; placed++;
        });
        // phố chợ dày: ô thứ 2 chồng mép (rừng ô) trên dải lòng đường
        if (lv === 3 && hash3(x, z, 310) < 0.35) {
          const [x2, z2] = P2(hw - 0.45, dt + 1.95);
          if (okAt(S, x2, z2, UMB_R * sc, true) && !obst.hit(x2, z2, 0.9)) {
            placeLegacy('umbrellas', S, k, () => {
            overI.push({ x: x2, z: z2, heading: hash3(x2, z2, 306) * 6.28, v: 0, col: pick(UMB, hash3(x2, z2, 308)), sc: [sc, 1.05, sc], road: 1 }); obst.add(x2, z2, 0.05); st.umbrellas++;
            stallsRoad.push({ x: x2, z: z2, heading: Math.atan2(S.ux, S.uz), len: 0.8, hw: 0.3, kind: 'umb' });
            });   // cán ô trên dải lòng đường: xe lách (phản biện r2)
          }
        }
        return true;
      };
      const tryTarp = () => {
        // vươn tới mép bó vỉa (+0,15-0,45 m qua bó vỉa: cọc trước đứng ở rãnh như ảnh 124/184)
        const depth = sw + 0.15 + hash3(S.ax, t, 311) * 0.3, wid = 2.6 + hash3(t, S.az, 312) * 0.8;
        const [xb, zb] = P2(X.fac - 0.05);
        const [xm, zm] = P2(X.fac - depth * 0.5);
        const [xf, zf] = P2(X.fac - depth + 0.05);
        if (!rectClear(xm, zm, S.ux, S.uz, S.nx, S.nz, wid / 2, depth / 2 + 0.05) || inBuilding(xm, zm) || inBuilding(xf, zf)
          || obst.hit(xf + S.ux * 1.4, zf + S.uz * 1.4, 0.35) || obst.hit(xf - S.ux * 1.4, zf - S.uz * 1.4, 0.35) || P.onCarriageFast(xm, zm)
          || (P.poleInRect && P.poleInRect(xm, zm, S.ux, S.uz, wid / 2, depth / 2))) return false;   // cột xuyên bạt (phản biện W5-C)
        placeLegacy('umbrellas', S, k, () => {
          overI.push({ x: xb, z: zb, heading: H, v: hash3(xb, zb, 314) < 0.35 ? 3 : 2, col: pick(TARP, hash3(xb, zb, 313)), sc: [wid / 3, 1, depth] });
          for (const s2 of [-1, 1]) { const px = xf + S.ux * s2 * (wid / 2 - 0.05), pz = zf + S.uz * s2 * (wid / 2 - 0.05); obst.add(px, pz, 0.12); }
          st.tarps++; placed++;
        });
        return true;
      };
      if (theme === 'umb' && hu < (lv === 1 ? 0.9 : 0.85)) {
        if (!tryUmb(-0.75) && lv >= 2 && !tryUmb(0.9) && !tryUmb(-0.2, hw + Math.min(sw - 0.6, 1.6))) tryTarp();
      } else if (theme === 'tarp' && lv >= 2) {
        if (!tryTarp() && !tryUmb(-0.75)) tryUmb(0.9);
      }
      // (2) hàng dưới đất trên vỉa hè
      const sp = S.ev[k] ? S.ev[k][8] : 0;
      const gu = hash3(S.ax - t, S.az + t, 315);
      // sạp 30% · mẹt 30% · bạt đất 22% · bao tải 10% · sọt 8% (sọt nhựa/thùng xốp sặc sỡ nhiều → "khối đồ chơi")
      let gv = gu < 0.3 ? 0 : gu < 0.62 ? 1 : gu < 0.84 ? 3 : gu < 0.96 ? 4 : 2;
      if ((sp & 128) && gu < 0.5) gv = gu < 0.25 ? 1 : 0;   // rau quả → mẹt/sạp
      // mức 3: hàng phủ cả vỉa; mức 1-2 (vỉa ≥ 2,4 m): sát mặt tiền — chừa mép bó vỉa cho xe máy đỗ (ảnh 184: hàng dưới mái
      // hiên, xe máy đỗ ngoài)
      // vỉa ≥ 2,6 m: hàng SÁT MẶT TIỀN, chừa dải đỗ xe máy ở giữa vỉa (ảnh 189/184/446: xe máy đỗ sát bó vỉa, hàng dưới mái
      // hiên; mức 3 thêm hàng ở dải lòng đường); vỉa hẹp: hàng giữa vỉa
      const latG = sw >= 2.6 ? X.fac - 0.65 - hash3(t, S.side, 316) * 0.35 : sw >= 2.4 && lv < 3 ? X.fac - 0.7 : hw + Math.max(0.45, sw * 0.42);
      const gs = 1.0 + hash3(t, S.ax, 330) * 0.35;   // đống hàng thật to hơn (ảnh: mẹt/đống 0,8-1,2 m)
      {
        const [x, z] = P2(latG, 0.25 + (gu - 0.5) * 0.4);
        if (okAt(S, x, z, GR[gv] * gs) && !obst.hit(x, z, 0.55)) {
          const tcol = gv === 0 ? pick(GTARP, hash3(x, z, 317)) : gv === 3 ? pick(GTARP, hash3(x, z, 318)) : 0xffffff;
          placeLegacy('stalls', S, k, () => {
            if (P.streetCoverage && obst.hit(x, z, 0.55)) return;
            groundI.push({ x, z, heading: H + (hash3(x, z, 319) - 0.5) * 0.3, v: gv, col: tcol, sc: [gs, gv === 0 ? 1 : gs, gs] });
            obst.add(x, z, 0.6); P.addCollider(x, z, 0.5); if (P.streetCoverage) S.occ[k] |= OCC.MKT; st.ground++; placed++;
          });
          // mức 3 vỉa ≥ 2,4 m: thêm 1 món sát mặt tiền (bao tải/mẹt/sọt — hàng phủ kín hè)
          if (lv === 3 && sw >= 2.4) {
            const [x3, z3] = P2(X.fac - 0.55, -1.15);
            const v3 = hash3(x3, z3, 331) < 0.45 ? 4 : hash3(x3, z3, 332) < 0.75 ? 1 : 2;
            if (okAt(S, x3, z3, GR[v3]) && !obst.hit(x3, z3, 0.45)) { placeLegacy('stalls', S, k, () => { groundI.push({ x: x3, z: z3, heading: H + (hash3(x3, z3, 333) - 0.5) * 0.4, v: v3, col: 0xffffff }); obst.add(x3, z3, 0.5); st.ground++; }); }
            // Đ3-W4-B (AUDIT4 D5 "chợ thưa hàng" 124 mức 4/092/450): món THỨ BA phía kia dọc phố (55%) — ảnh 124/446/184 hàng phủ
            // kín từ mặt tiền ra mép (sọt/mẹt/bao chồng sát nhau), bản W3-E còn khoảng hè trống giữa các sạp
            if (hash3(x, z, 336) < 0.55) {
              const [x4, z4] = P2(X.fac - 0.6 - hash3(x, z, 337) * 0.3, 1.2);
              const v4 = hash3(x4, z4, 338) < 0.4 ? 2 : hash3(x4, z4, 339) < 0.7 ? 1 : 4;
              if (okAt(S, x4, z4, GR[v4]) && !obst.hit(x4, z4, 0.45)) { placeLegacy('stalls', S, k, () => { groundI.push({ x: x4, z: z4, heading: H + (hash3(x4, z4, 340) - 0.5) * 0.5, v: v4, col: 0xffffff }); obst.add(x4, z4, 0.5); st.ground++; }); }
            }
          }
          // Đ3-W5-C: mức 3 VỈA HẸP (< 2,4 m — 446/124/492 vỉa 1,6-2 m): món chính đứng giữa vỉa, dải SÁT MẶT TIỀN trước đây
          // trống trơn (ảnh thật: bao tải/sọt/mẹt/giá áo xếp sát tường suốt dãy) → 1-2 món nhỏ sát mặt tiền 2 phía dọc phố
          if (lv === 3 && sw < 2.4 && sw >= 1.4) {
            for (const [dt, sd] of [[-1.05, 341], [1.1, 342]]) {
              if (dt > 0 && hash3(x, z, sd) > 0.6) continue;
              const [xf, zf] = P2(X.fac - 0.42, dt);
              const vf = hash3(xf, zf, sd + 2) < 0.4 ? 4 : hash3(xf, zf, sd + 3) < 0.6 ? 1 : 2;
              const gsf = 0.8 + hash3(xf, zf, sd + 4) * 0.15;
              if (okAt(S, xf, zf, GR[vf] * gsf) && !obst.hit(xf, zf, 0.4)) { placeLegacy('stalls', S, k, () => { groundI.push({ x: xf, z: zf, heading: H + (hash3(xf, zf, sd + 5) - 0.5) * 0.5, v: vf, col: 0xffffff, sc: [gsf, gsf, gsf] }); obst.add(xf, zf, 0.45); st.ground++; }); st.mkFacade = (st.mkFacade || 0) + 1; }
            }
          }
          // người bán ngồi ghế đẩu phía mặt tiền, quay ra đường
          if (hash3(x, z, 320) < (lv === 3 ? 0.75 : lv === 2 ? 0.62 : 0.45)) {
            const spot = vendorSeatSpot({fac:X.fac,latG,stallAlong:.25+(gu-.5)*.4,H,toWorld:P2,clear:(x,z)=>{
              for(const dx of [-.035,0,.035])for(const dz of [-.035,0,.035])if(inBuilding(x+dx,z+dz))return false;
              return true;
            },
              blocked:(x,z)=>!okAt(S,x,z,.3)||obst.hit(x,z,.05)});
            if (spot) {
              const [vx, vz] = P2(spot.lat, spot.along);
              groundI.push({ x: vx, z: vz, heading: spot.heading, v: 5, col: pick(STOOL, hash3(vx, vz, 321)) });
              P.lists.sitI.push({ x: vx, z: vz, heading: spot.heading, roadHeading: H, yo: -0.03, vendor: 1 });
              obst.add(vx, vz, 0.3); st.vendors++;
            }
          }
          // khách đứng trước sạp (phía lòng đường) — chợ thật đông người (ảnh 446/460: khách chen giữa sạp và mép đường);
          // mức 3 thêm khách thứ 2 lệch dọc phố
          // Đ3-W5-C: mức 3 khách 0,6 → 0,8, khách thứ 2 0,35 → 0,55 (ảnh 446/460: người mua chen kín mép sạp)
          if (hash3(x, z, 323) < (lv === 3 ? 0.8 : lv === 2 ? 0.36 : 0.15)) {
            const [cx, cz] = P2(Math.max(hw - (lv === 3 ? 0.5 : -0.25), latG - 0.85), -0.3);
            if (okAt(S, cx, cz, 0.3, lv === 3) && !obst.hit(cx, cz, 0.3)) {
              P.lists.standI.push({ x: cx, z: cz, heading: H + Math.PI + (hash3(cx, cz, 324) - 0.5) * 1.2, mk: 1 }); obst.add(cx, cz, 0.25); st.customers++;
              if (lv === 3 && hw - 0.5 > latG - 0.85) stallsRoad.push({ x: cx, z: cz, heading: Math.atan2(S.ux, S.uz), len: 0.6, hw: 0.3, kind: 'ped' });   // khách đứng trên dải lòng đường
            }
          }
          if (lv === 3 && hash3(x, z, 334) < (crowdAt(S, k) ? 0.75 : 0.55)) {
            const [cx, cz] = P2(Math.max(hw - 0.3, latG - 1.0), 1.0);
            if (okAt(S, cx, cz, 0.3, true) && !obst.hit(cx, cz, 0.35)) {
              P.lists.standI.push({ x: cx, z: cz, heading: H + Math.PI + (hash3(cx, cz, 335) - 0.5) * 2.0, mk: 1 }); obst.add(cx, cz, 0.25); st.customers++;
              if (hw - 0.3 > latG - 1.0) stallsRoad.push({ x: cx, z: cz, heading: Math.atan2(S.ux, S.uz), len: 0.6, hw: 0.3, kind: 'ped' });
            }
          }
        }
      }
      // (3) mức 3: hàng lấn dải 1,1 m lòng đường sát bó vỉa (Đ3-W5-C: 40 → 55% bước sạp)
      let stripUsed = false;
      if (lv === 3 && hash3(t, S.az * 1.3, 325) < 0.55) {
        const [x, z] = P2(hw - 0.55, 0.9);
        const rv = hash3(x, z, 326) < 0.5 ? 3 : hash3(x, z, 327) < 0.75 ? 1 : 4;
        if (okAt(S, x, z, GR[rv], true) && !obst.hit(x, z, 0.55)) {
          placeLegacy('stalls', S, k, () => {
          groundI.push({ x, z, heading: H + Math.PI / 2 + (hash3(x, z, 328) - 0.5) * 0.4, v: rv, col: pick(GTARP, hash3(x, z, 329)), road: 1 });
          obst.add(x, z, 0.6); st.roadStrip++; stripUsed = true;
          stallsRoad.push({ x, z, heading: Math.atan2(S.ux, S.uz), len: 2.2, hw: 0.6, kind: 'stall' });
          });
        }
      }
      // (4) Đ3-W5-C XE MÁY TRONG CHỢ (graders 446/492/189/124: "chợ đông xe máy" — ảnh thật xe đỗ SÁT MÉP LÒNG ĐƯỜNG trước sạp,
      //     vỉa đã kín hàng; W4-B ghi "phố chợ vỉa hẹp gần như không xe máy"): ô dải lòng sát bó vỉa CHƯA có hàng → 1 xe đỗ dọc
      //     mép (lệch ±12° so với trục phố, mũi theo chiều xe chạy bên đó), tâm cách bó vỉa 0,42 m (thân rộng ~0,7 m — gọn hơn sạp
      //     lấn lòng 1,1 m). Chỉ phố lòng ≥ 5 m (hw ≥ 2,5) để 2 chiều xe vẫn lách (stallsRoad kind 'bike' — traffic.js như xe đỗ).
      //     Mức 2: chỉ phía mặt tiền có xe vào trong vỉa (dải giữa) — xử lý ở 6.5 props như cũ.
      if (lv === 3 && !stripUsed && hw >= 2.5 && hash3(t * 1.3, S.ax, 345) < 0.62) {
        for (const dt of [0.2, -0.75, 1.0]) {
          const [x, z] = P2(hw - 0.42, dt);
          if (!okAt(S, x, z, 0.98, true) || obst.hit(x, z, 0.5) || P.inBuilding(x, z)) continue;
          const dir = S.side > 0 ? -1 : 1;   // xuôi chiều làn bên phải của bên phố này (như ba gác)
          const hd = Math.atan2(S.ux * dir, S.uz * dir) + (hash3(x, z, 346) - 0.5) * 0.42;
          mkBikes.push({ x, z, heading: hd, road: 1 });
          obst.add(x, z, 0.5); st.mkBikes = (st.mkBikes || 0) + 1;
          stallsRoad.push({ x, z, heading: Math.atan2(S.ux, S.uz), len: 1.9, hw: 0.42, kind: 'bike' });
          break;
        }
      }
      // ô chợ: OCC.MKT (không OCC.SHOP) — xe máy vẫn được đỗ xen kẽ khe giữa các sạp (ảnh 446/184: xe máy đỗ lẫn trong chợ;
      // hàng/ghế đã vào `obst` nên xe né), người đi bộ (6.7) thì tránh
      if (placed) { S.occ[k] |= OCC.MKT; st.units++; }
      t += step;
    }
  }
  st.msMarket = Math.round(performance.now() - T0);
  // ---- HÀNG TRÀN HÈ theo biển hiệu thật (SHOP_SIGNS) ----
  // lưới ô mặt tiền: điểm facade của từng ô → tra nhanh ô gần nhất với vị trí biển
  const FG = new Map(), fk = (x, z) => Math.floor(x / 8) * 100003 + Math.floor(z / 8);
  const SG = new Set(); for (const sg of P.SHOP_SIGNS || []) { const i = Math.floor(sg[0] / 8), j = Math.floor(sg[1] / 8); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) SG.add((i + a) * 100003 + j + b); }
  for (const S of sides) {
    const X = XS(S);
    for (let k = 0; k < S.n; k++) {
      if (!S.ok[k] || S.fore[k]) continue;
      const [x, z] = cellPos(S, k, X.fac); const key = fk(x, z);
      if (!SG.has(key)) continue;   // chỉ ô quanh biển hiệu (954 biển — lưới 35k ô tốn ~10 ms)
      let a = FG.get(key); if (!a) FG.set(key, (a = [])); a.push(S, k, x, z);
    }
  }
  const nearestCell = (x, z, R = 7) => {
    let best = null, bd = R * R;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = FG.get((Math.floor(x / 8) + i) * 100003 + Math.floor(z / 8) + j); if (!a) continue;
      for (let q = 0; q < a.length; q += 4) { const d = (a[q + 2] - x) ** 2 + (a[q + 3] - z) ** 2; if (d < bd) { bd = d; best = [a[q], a[q + 1]]; } }
    }
    return best;
  };
  const SPILL = { cloth: [0], flower: [1], plant: [2], furn: [3, 3, 4], toys: [5], hard: [6], fruit: [-1] };
  const putSpill = (S, k, cat, n, seed) => {
    const X = XS(S), H = headRoad(S);
    let c = 0;
    for (let j = 0; j < n * 2 && c < n; j++) {
      const kk = k + (j % 2 ? 1 : -1) * Math.ceil(j / 2);
      if (kk < 0 || kk >= S.n || !S.ok[kk] || S.fore[kk] || (S.occ[kk] & (OCC.SHOP | OCC.POLE | OCC.MKT))) continue;
      const u = hash3(S.ax + kk * 3.1, S.az + seed, 331);
      const lat = X.fac - 0.55 - (X.sw >= 3 && u < 0.35 ? 0.9 : 0);
      const [x, z] = cellPos(S, kk, lat, (u - 0.5) * 1.2);
      if (!okAt(S, x, z, cat === 'furn' ? 1.3 : cat === 'fruit' ? GR[u < 0.5 ? 2 : 1] : 0.9) || obst.hit(x, z, 0.5) || !hasFacade(S, kk)) continue;   // trái cây: bán kính THẬT sọt/mẹt
      if (cat === 'fruit') groundI.push({ x, z, heading: H, v: u < 0.5 ? 2 : 1, col: 0xffffff });
      else if (cat === 'plant') potCluster(x, z, 2 + ((u * 3) | 0), u);   // cửa hàng cây cảnh: cụm 2–4 chậu tự nhiên (Đợt 7)
      else { const vs = SPILL[cat]; spillI.push({ x, z, heading: H + (u - 0.5) * 0.2, v: vs[(u * vs.length) | 0], col: pick([0xb08a5c, 0x8a5636, 0xe8e4dc, 0x6a6e70, 0x9a7a58], hash3(x, z, 332)) }); }   // thùng các-tông nâu nhạt/nâu sẫm (r2: nâu cam bão hoà đọc như sofa)
      obst.add(x, z, 0.6); if (cat !== 'plant') P.addCollider(x, z, 0.45);
      // hàng SÁT MẶT TIỀN trên vỉa ≥ 2,6 m: ô đánh OCC.MKT (không OCC.SHOP) — xe máy vẫn đỗ ở dải parkingLine trước hàng (né
      // vật qua obst; phản biện r2 pano_345: hàng xe máy dày của ảnh thật bị thay bằng thùng hàng)
      S.occ[kk] |= X.sw >= 2.6 && lat > X.fac - 0.6 ? OCC.MKT : OCC.SHOP; c++;
    }
    return c;
  };
  // cửa hàng xe máy: hàng xe MỚI mũi ra đường sát mặt tiền, xếp khít 0,68 m; hàng 2 chỉ khi vỉa ≥ 3,9 m (xe dài ~1,9 m —
  // bản đầu đặt 2 hàng cách 1,05 m: bánh trước hàng trong xuyên đuôi hàng ngoài). umb: pano thấy "ô/dù bán hàng" (170 Tô
  // Hiệu: ô dù lớn che dãy xe trưng bày) → 2 ô dù tròn cán sát mép xe phía đường
  const displayBikes = (S, k, umb = false) => {
    const X = XS(S), H = headRoad(S);
    const rows = X.sw >= 3.9 ? 2 : 1;
    let c = 0;
    for (let r = 0; r < rows; r++) {
      const lat = X.fac - 0.95 - r * 2.0;
      for (let a = -2.6 + r * 0.34; a <= 2.6; a += 0.68) {
        const [x, z] = cellPos(S, k, lat, a);
        if (!okAt(S, x, z, 1.0) || obst.hit(x, z, 0.3) || inBuilding(x - S.nx * 0.95, z - S.nz * 0.95)) continue;
        P.lists.bikeDisplay.push({ x, z, heading: H + (hash3(x, z, 341) - 0.5) * 0.08 });
        obst.add(x, z, 0.3); c++;
      }
    }
    if (umb && c && X.sw >= 2.4) {
      for (const a of [-1.35, 1.35]) {
        const [x, z] = cellPos(S, k, Math.max(X.hw + 0.35, X.fac - 0.95 - (rows - 1) * 2.0 - 1.25), a);
        const sc = 1.05 + hash3(x, z, 342) * 0.2;
        if (!okAt(S, x, z, UMB_R * sc) || obst.hit(x, z, 0.25)) continue;
        overI.push({ x, z, heading: hash3(x, z, 343) * 6.28, v: 0, col: pick(UMB, hash3(x, z, 344)), sc: [sc, 1.08, sc] });
        obst.add(x, z, 0.05); st.umbrellas++;
      }
    }
    for (let kk = k - 1; kk <= k + 1; kk++) if (kk >= 0 && kk < S.n) S.occ[kk] |= OCC.SHOP;
    return c;
  };
  const evUmb = (S, k) => { const e = S.ev[k]; if (!e || !(e[8] & 1)) return false; const [x, z] = cellPos(S, k, XS(S).park); return Math.hypot(e[0] - x, e[1] - z) < 30; };
  // quán theo biển hiệu/bằng chứng: khách ngồi gắn cờ `sp` → ngân sách người RIÊNG (props.js pedsSpill; phản biện W3-E: chung ngân
  // sách với người đi bộ thì người đi bộ cả thành phố tụt 444 → 350)
  const food = (S, k, n, cafe) => { const L = P.lists.sitI, i0 = L.length; P.placeFood(S, k, n, cafe); for (let i = i0; i < L.length; i++) L[i].sp = 1; };
  const doneSign = new Set();
  for (const sg of P.SHOP_SIGNS || []) {
    const cat = signCategory(sg[3]); if (!cat) continue;
    const key = Math.round(sg[0]) + ',' + Math.round(sg[1]) + ',' + cat; if (doneSign.has(key)) continue; doneSign.add(key);
    const c = nearestCell(sg[0], sg[1], 7); if (!c) continue;
    const [S, k] = c;
    if (S.mk && S.mk[k] >= 2) continue;   // chợ đã phủ
    const h = hash3(sg[0], sg[1], 351);
    let n = 0;
    if (cat === 'cafe') { if (!(S.occ[k] & (OCC.SHOP | OCC.MKT))) { food(S, k, 2 + ((h * 2) | 0), true); n = 1; } }
    else if (cat === 'food') { if (!(S.occ[k] & (OCC.SHOP | OCC.MKT)) && h < 0.6) { food(S, k, 1 + ((h * 3) | 0), false); n = 1; } }
    else if (cat === 'bike') n = h < 0.75 ? displayBikes(S, k, evUmb(S, k)) : 0;
    else if (cat === 'furn') n = putSpill(S, k, 'furn', 2 + ((h * 2) | 0), 1);
    else if (cat === 'toys') n = putSpill(S, k, 'toys', 2, 2);
    else if (cat === 'fruit') n = h < 0.7 ? putSpill(S, k, 'fruit', 1 + ((h * 2) | 0), 3) : 0;
    else if (cat === 'flower') n = putSpill(S, k, 'flower', 2, 4);
    else if (cat === 'cloth') n = h < 0.45 ? putSpill(S, k, 'cloth', 1 + ((h * 3) | 0), 5) : 0;
    else if (cat === 'hard') n = h < 0.5 ? putSpill(S, k, 'hard', 1 + ((h * 3) | 0), 6) : 0;
    else if (cat === 'plant') n = putSpill(S, k, 'plant', 3, 7);
    if (n) st.signSpill[cat] = (st.signSpill[cat] || 0) + 1;
  }
  // ---- hàng tràn hè theo BẰNG CHỨNG pano (không có biển khớp): ô ≤ 25 m quanh pano ----
  const EVC = [[64, 'toys'], [32, 'furn'], [256, 'cloth'], [128, 'fruit'], [1024, 'flower'], [512, 'plant'], [4, 'hard']];
  for (const S of sides) {
    for (let k = 0; k < S.n; k++) {
      if (!S.ok[k] || S.fore[k] || (S.occ[k] & (OCC.SHOP | OCC.MKT))) continue;
      const e = S.ev[k]; if (!e || !e[8]) continue;
      const X = XS(S); const [x, z] = cellPos(S, k, X.park);
      if (Math.hypot(e[0] - x, e[1] - z) > 25) continue;
      for (const [bit, cat] of EVC) {
        if (!(e[8] & bit)) continue;
        if (hash3(x, z, 360 + bit) > (cat === 'plant' ? 0.32 : 0.26)) continue;   // W4-B: 0,22/0,16 → 0,32/0,26 (ảnh: hàng bày/chậu cây nối nhau trước cửa)
        if (putSpill(S, k, cat, cat === 'plant' ? 2 : 1, 8 + bit)) st.evSpill++;
        break;
      }
      // pano "xe máy trưng bày dày đặc" (9 pano: 170 Tô Hiệu…) — cửa hàng xe nối nhau: ~45% ô ≤ 25 m (mỗi lần chiếm 3 ô)
      if ((e[8] & 16) && !(S.occ[k] & (OCC.SHOP | OCC.MKT)) && hash3(x, z, 377) < 0.45) { if (displayBikes(S, k, !!(e[8] & 1))) st.evSpill++; }
      // pano thấy dù/bàn ghế quán (spill 8: 267 Trà Cúc dù đỏ, 294, 023) → cụm bàn ghế + dù
      if ((e[8] & 8) && !(S.occ[k] & (OCC.SHOP | OCC.MKT | OCC.POLE)) && hash3(x, z, 378) < 0.12) { food(S, k, 2, true); st.evSpill++; }
    }
  }
  // ---- Đ3-W5-C HIÊN QUÁN cà phê/trà (graders 267 "dù đỏ che kín hè trước quán Trà Cúc", 506 "hiên quán dù đỏ", 083 "dãy quán có
  //      hiên"): pano ≤ 30 m có bit hiên quán (props_evidence spill 2048 = audit dù/bàn ghế quán HOẶC fp_json "cà phê/trà" ≥ 2
  //      hướng + "ô đỏ") → dãy 3-5 ô liền: mỗi ô 1 Ô VUÔNG LỚN 2,3-2,7 m (cạnh song song mặt tiền → các tán nối nhau thành mái
  //      hiên như ảnh) + bộ bàn ghế nhựa dưới tán + 1-3 khách ngồi (nhóm ngân sách `sp`). Màu: bit 4096 (ô ĐỎ) → 85% đỏ, còn lại
  //      kem/xanh lá/xanh dương/đỏ. Vỉa ≥ 2,2 m; ô có mặt tiền nhà thật; không ô chợ/sân trước công trình/ô đồ cửa hàng/cột.
  {
    const RED = [0xc8282a, 0xb8231f, 0xd0302a, 0xc02a26].map((c) => fade(c, 0.74, 0.95)), MIX = [0xe8e2d4, 0x2c8a4a, 0x1f5fb0, 0xc8282a, 0xe8e2d4, 0xd8c88a].map((c) => fade(c, 0.68, 0.95));   // GFX N4
    const SEATS = [[0.52, 0.05], [-0.5, -0.06], [0.04, 0.55], [-0.05, -0.53]];
    const L = P.lists;
    st.terraces = 0; st.terraceCells = 0;
    for (const S of sides) {
      const X = XS(S); if (X.sw < 2.2) continue;
      let k = 0;
      while (k < S.n) {
        const e = S.ev[k];
        if (!S.ok[k] || S.fore[k] || !e || !(e[8] & 2048) || (S.mk && S.mk[k] >= 2)) { k++; continue; }
        const [cx, cz] = cellPos(S, k, X.park);
        if (Math.hypot(e[0] - cx, e[1] - cz) > 30 || hash3(cx, cz, 371) > 0.42) { k++; continue; }
        const n = 3 + ((hash3(cx, cz, 372) * 3) | 0), pRed = (e[8] & 4096) ? 0.85 : 0.2;
        let placed = 0;
        for (let kk = k; kk < Math.min(S.n, k + n); kk++) {
          // (ô OCC.SHOP vẫn được: bộ bàn ghế quán 6.4 đã có ≤ 1,4 m → tán ô đặt ĐÚNG trên bộ đó, không thêm bàn — pano 267: quán
          //  trà đã có 2 bộ ghế nhựa + dù nhỏ đúng chỗ hiên dù đỏ thật; xe đẩy/thùng rác/hàng chặn qua obst)
          if (!S.ok[kk] || S.fore[kk] || (S.occ[kk] & (OCC.POLE | OCC.MKT))) continue;
          // mặt tiền: nhà thật HOẶC nhà ô dựng tay giữ lại (claim 'cell' — quán Trà Chanh pano_267 là nhà ô dựng tay)
          if (!hasFacade(S, kk)) { const [bx, bz] = cellPos(S, kk, X.fac + 1.5); if (!P.claimAt(bx, bz, ['cell'])) continue; }
          const latU = Math.max(X.hw + 1.2, Math.min(X.fac - 1.2, X.hw + X.sw * 0.5));
          let [ux, uz] = cellPos(S, kk, latU, (hash3(S.ax + kk, S.az, 373) - 0.5) * 0.3);
          let own = null;
          for (const it of L.stoolI) if ((it.x - ux) ** 2 + (it.z - uz) ** 2 < 1.96) { own = it; break; }
          if (own) { ux = own.x; uz = own.z; }
          // tán 2,6-3,1 m (ảnh 267: dù vuông lớn phủ kín vỉa) — nhưng không chìa qua bó vỉa / chạm mặt tiền
          const room = Math.min(latU - X.hw, X.fac - latU) - 0.1;
          let sc = Math.max(0.85, Math.min(1.15 + hash3(ux, uz, 374) * 0.2, room / 1.15));
          if (!okAt(S, ux, uz, UMB_SQ_R * sc) || (!own && obst.hit(ux, uz, 0.85)) || inBuilding(ux, uz)) continue;
          // phản biện W5-C: thân cây đường/cột điện-đèn KHÔNG được xuyên tán vuông (nửa cạnh 1,15 × sc, trục theo phố) — kể cả
          // khi tán đặt trên bộ bàn ghế cũ (own): thu nhỏ tán tới 0,85 rồi mới bỏ ô
          if (P.tallInSq) {
            const hit = (s2) => P.tallInSq(ux, uz, S.ux, S.uz, 1.15 * s2);
            if (hit(sc)) { let s2 = sc; while (s2 > 0.85 && hit(s2)) s2 = Math.max(0.85, s2 - 0.1); if (hit(s2)) { st.terraceTall = (st.terraceTall || 0) + 1; continue; } sc = s2; }
          }
          if (!own && (S.occ[kk] & OCC.SHOP)) continue;   // ô đồ cửa hàng khác (biển A, chậu, hàng) — không chen bàn mới
          const rot = own ? own.heading : hash3(ux, uz, 375) * 6.28;
          if (!own) placeLegacy('seating', S, kk, () => L.stoolI.push({ x: ux, z: uz, heading: rot }));
          const nSit = own ? 0 : 1 + ((hash3(ux, uz, 376) * 2.7) | 0), cs = Math.cos(rot), sn = Math.sin(rot);
          for (let q = 0; q < nSit; q++) {
            const [sx, sz] = SEATS[(q + ((hash3(ux, uz, 377) * 4) | 0)) % 4];
            const wx = ux + sx * cs + sz * sn, wz = uz - sx * sn + sz * cs;
            L.sitI.push({ x: wx, z: wz, heading: Math.atan2(ux - wx, uz - wz), yo: -0.03, sp: 1 });
          }
          const terraceSlot = kk;
          placeLegacy('umbrellas', S, terraceSlot, () => {
          if (L.paraI) for (const pa of L.paraI) if ((pa.x - ux) ** 2 + (pa.z - uz) ** 2 < 2.25) pa.dead = 1;   // dù nhỏ quán cũ dưới tán lớn → bỏ
          overI.push({ x: ux, z: uz, heading: Math.atan2(S.ux, S.uz), v: 4, col: hash3(ux, uz, 378) < pRed ? pick(RED, hash3(ux, uz, 379)) : pick(MIX, hash3(ux, uz, 379)), sc: [sc, 0.98 + hash3(ux, uz, 380) * 0.08, sc] });
          obst.add(ux, uz, 0.8); S.occ[terraceSlot] |= OCC.SHOP; placed++; st.umbrellas++;
          });
        }
        if (placed) { st.terraces++; st.terraceCells += placed; }
        k += n + 1;
      }
    }
  }
  // ---- Đợt 7 phần còn lại (22/10/2026): BỤI / CHẬU CÂY / HÀNG RÀO CÂY THEO ẢNH ĐỌC TỪNG VIEW ----
  // Nguồn: nhóm 'shrub_potted' của audit/pano_read_v1 (1.673 nhóm / 4.974 bụi — js/view_evidence.js), mỗi nhóm có khoảng góc x0..x1 +
  // tầm (near/mid) + số bụi. Mỗi nhóm → tia la bàn H + θ rải trong khoảng góc; dò dọc tia trong tầm: gặp MẶT TIỀN nhà thật → CHẬU sát
  // chân tường (0,55 m trước mặt tiền: hàng chậu trước cửa/hiên), gặp VƯỜN/CÔNG VIÊN (claim 'park') → BỤI đất 0,8 m vào trong mép,
  // còn lại (vỉa trống/dải cỏ) → BỒN dài hoặc bụi đất ở mép trong vỉa. NHÓM là hàng rào cây (canopy +4 — ghi chú 'hedge' của cùng camera phủ đúng
  // khoảng ảnh của nhóm) mà đích là vườn/dải trống → HÀNG bụi liền cách 0,7 m dọc khoảng góc (hàng rào cây tự nhiên, không hộp).
  // Mỗi bụi thật một lần: trùng view kề cùng camera lọc ở viewev, trùng giữa camera lọc theo điểm (DUP_R). Mọi điểm: cách camera pano ≥ CAM_R + bán kính, không nhà/lòng
  // đường/nước, không chồng vật khác (obst). Chậu cây "nền" ngẫu nhiên trước nhà (W4-B 4 %) CHỈ còn ở chỗ KHÔNG camera đọc ảnh nào thấy;
  // chỗ ảnh thấy mà không có bụi → không chậu (bằng chứng âm thắng).
  st.greenEv = { groups: 0, front: 0, park: 0, verge: 0, hedge: 0, miss: 0, dupView: 0, dupCam: 0, back: 0 };
  {
    const GS = st.greenEv, D2R = Math.PI / 180, RMAX2 = (P.R_MAX || 1600) ** 2;
    // FIXER w7rint vòng 1 (phản biện: LMPROC/claim): khu đất địa danh tự dựng (claim 'landmark' lmproc_*), công sở, ô công trình
    // (cell) KHÔNG có trong lưới nhà (inBuilding) ⇒ bụi/chậu từng lọt vào sân đền Nghè. Nay: claim BLK = tường (tia dừng ở mép, như
    // mặt tiền) + điểm đặt không trong claim BLK / vòng giữ trống công trình (P.featured — cùng bộ lọc lấy mẫu ô 6.1 của chậu nền cũ).
    const BLK = ['landmark', 'civic', 'cell'], CK = ['park', 'landmark', 'civic', 'cell'];
    const featured = P.featured || (() => false);
    const free = (x, z, r) => !nearPano(x, z, CAM_R + r) && !inBuilding(x, z) && !P.onCarriageFast(x, z) && flat(x, z) && !obst.hit(x, z, r * 0.7)
      && !featured(x, z) && !P.claimAt(x, z, BLK);
    // TRẠNG THÁI ĐIỂM theo ô 0,5 m (nhớ đệm — tia cùng camera/nhóm chồng nhau gần camera; phản biện perf: bước 'final' +0,22 s):
    // 1 nhà/claim BLK · 2 vườn (claim 'park') · 3 đất · 4 lòng đường/nước/dốc
    const SCACHE = new Map();
    const base = (x, z) => {
      const ix = Math.round(x * 2), iz = Math.round(z * 2), k = (ix + 8192) * 16384 + (iz + 8192);
      let s = SCACHE.get(k);
      if (s === undefined) {
        const qx = ix / 2, qz = iz / 2;
        if (inBuilding(qx, qz)) s = 1;
        else { const c = P.claimAt(qx, qz, CK); s = c ? (c.kind === 'park' ? 2 : 1) : !P.onCarriageFast(qx, qz) && flat(qx, qz) ? 3 : 4; }
        SCACHE.set(k, s);
      }
      return s;
    };
    // dò tia: trả {kind, t, dx, dz} — 'front' (chậu trước mặt tiền), 'park' (trong vườn), 'verge' (vỉa/dải trống) hoặc null
    // 'verge': camera trên LÒNG ĐƯỜNG → mép trong vỉa (bó vỉa + 0,7 m); camera trên đất (quảng trường/dải dạo — pano_206) → độ sâu chỉ
    // biết được ở MÉP đất (đất → nước/lòng đường): đặt 0,6 m trước mép (dải bụi chân lan can kè); không thấy mép trong tầm → bỏ (bản
    // đầu đặt ở tầm tối thiểu ⇒ vòng cung bụi quanh camera)
    // Dò trên lưới 0,5 m nhưng BƯỚC THÔ 2 m: trạng thái điểm chỉ đổi thì mới xét 3 điểm lưới 0,5 m trước nó ⇒ cùng kết quả với dò
    // 0,5 m trừ dải < 2 m lọt giữa 2 điểm thô cùng trạng thái (đo: 25/5.183 bụi khác ở bước 1 m).
    const march = (g, th) => {
      const b = (g.H + th) * D2R, dx = Math.sin(b), dz = -Math.cos(b);
      let land = -1, start = null, prevLand = false;
      const state = (t) => { const s = base(g.cx + dx * t, g.cz + dz * t); return s === 2 && t < g.d0 ? 3 : s; };
      const step = (t, st) => {
        if (st === 1) return land >= 0 && t >= g.d0 ? { kind: 'front', t: t - 0.55, dx, dz } : null;
        if (st === 2) return { kind: 'park', t: t + 0.8, dx, dz };
        const isLand = st === 3;
        if (start === null) start = isLand;
        if (prevLand && !isLand && t - 0.5 >= g.d0) return { kind: 'verge', t: t - 0.6, dx, dz };
        if (land < 0 && isLand) land = t;
        prevLand = isLand;
        return undefined;
      };
      const t0 = Math.max(1, g.d0 - 1);
      let prevS = 0, t = t0, r;
      for (; t <= g.d1; t += 2) {
        const st = state(t);
        if (t > t0 && st !== prevS) for (let q = t - 1.5; q < t; q += 0.5) if ((r = step(q, state(q))) !== undefined) return r;
        if ((r = step(t, st)) !== undefined) return r;
        prevS = st;
      }
      for (let q = t - 1.5; q <= g.d1; q += 0.5) if ((r = step(q, state(q))) !== undefined) return r;
      // camera trên lòng đường, tia qua vỉa mà không gặp mép xa/nhà trong tầm → bụi ở mép trong vỉa (bó vỉa + 0,7 m). Có mép xa (dải dạo
      // → nước: pano_517_h180, chậu/bụi ảnh thật ở chân lan can kè, không ở bó vỉa) thì đã trả ở trên.
      return !start && land >= 0 ? { kind: 'verge', t: Math.max(g.d0, land + 0.7), dx, dz } : null;
    };
    // TRỤC DỌC (bồn dài, phản biện D4/D5): theo trục phố gần nhất (mép vỉa / mặt tiền song song phố), không có thì vuông góc tia.
    // Quy ước props: E.set(0, heading, 0) ⇒ trục X cục bộ → (cos h, −sin h) ⇒ trục dọc (ux, uz) ↔ h = atan2(−uz, ux).
    const axisAt = (x, z, m) => (roadIdx.tangentAt && roadIdx.tangentAt(x, z)) || [m.dz, -m.dx];
    const headOf = (a) => Math.atan2(-a[1], a[0]);
    // chân vật (hình chữ nhật nửa dài ha dọc trục a, nửa rộng hb) chạm nhà? — 8 điểm biên + tâm
    const hitsBld = (x, z, a, ha, hb) => {
      const nx = -a[1], nz = a[0];
      for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (inBuilding(x + a[0] * ha * p + nx * hb * q, z + a[1] * ha * p + nz * hb * q)) return true;
      return false;
    };
    // MỖI NHÓM THẬT MỘT LẦN giữa các camera (phản biện D2): nhóm xếp theo khoảng cách tia (camera GẦN đọc rõ nhất đặt trước); nhóm mà
    // điểm giữa rơi trong DUP_R m của vật đã đặt từ camera KHÁC = cùng bụi/chậu nhìn từ chỗ khác → bỏ. (Trong một camera: viewev.)
    const DUP_R = 1.2, REG = new Map();
    const reg = (x, z, cam) => { const k = Math.floor(x) * 100003 + Math.floor(z); let a = REG.get(k); if (!a) REG.set(k, (a = [])); a.push(x, z, cam); };
    const seenBy = (x, z, cam) => {
      for (let i = Math.floor(x - DUP_R); i <= Math.floor(x + DUP_R); i++) for (let j = Math.floor(z - DUP_R); j <= Math.floor(z + DUP_R); j++) {
        const a = REG.get(i * 100003 + j); if (!a) continue;
        for (let q = 0; q < a.length; q += 3) if (a[q + 2] !== cam && (a[q] - x) ** 2 + (a[q + 1] - z) ** 2 < DUP_R * DUP_R) return true;
      }
      return false;
    };
    const tG = performance.now();
    const todo = [];
    evShrubGroups((g) => {
      if (g.cx * g.cx + g.cz * g.cz > RMAX2) return;
      GS.groups++;
      const m0 = march(g, (g.t0 + g.t1) / 2);
      if (!m0) { GS.miss++; return; }
      todo.push({ g, m0, i: todo.length });
    });
    GS.dupView = evShrubGroups.dup || 0;
    todo.sort((a, b) => a.m0.t - b.m0.t || a.i - b.i);
    for (const { g, m0 } of todo) {
      if (seenBy(g.cx + m0.dx * m0.t, g.cz + m0.dz * m0.t, g.cam)) { GS.dupCam++; continue; }
      const span = g.t1 - g.t0, mid = (g.t0 + g.t1) / 2;
      const scl = [0.8, 1, 1.25][g.cs] || 1;
      if (g.hedge && m0.kind !== 'front') {
        // HÀNG RÀO CÂY: bụi đất lá nhỏ (ô 1) liền nhau cách ~0,7 m trong khoảng góc, cao ~0,8–1,05 m. Chỉ nhóm mà ghi chú 'hedge' phủ
        // đúng khoảng ảnh (gen_view_evidence) — chậu lẻ không còn thành tường bụi. FIXER vòng 1 đã thử trần "≤ số đếm + 2": giám khảo cây
        // xanh thua ở hàng rào cắt tỉa liền CÓ THẬT (195_h270, 062_h135, 064_h225 — ảnh đọc đếm hàng rào dài là 1–3 "bụi") ⇒ bỏ trần đó
        const n = Math.max(2, Math.min(28, Math.round(m0.t * span * D2R / 0.7)));
        for (let i = 0; i < n; i++) {
          const m = march(g, g.t0 + (i + 0.5) * span / n); if (!m || m.kind === 'front') continue;
          const x = g.cx + m.dx * m.t, z = g.cz + m.dz * m.t;
          if (!free(x, z, 0.45)) continue;
          const hs = hash3(x, z, 393);
          addGreen(x, z, hs * 6.28, 1, 0, 0.72 + 0.2 * hs, 1.0 + 0.2 * hs, 0xffffff, scl);
          obst.add(x, z, 0.32); reg(x, z, g.cam); GS.hedge++;
        }
        continue;
      }
      const n = Math.max(1, Math.min(10, g.count));
      for (let i = 0; i < n; i++) {
        const th = n === 1 ? mid : g.t0 + (i + 0.5) * span / n, m = n === 1 ? m0 : march(g, th);
        if (!m) continue;
        const x = g.cx + m.dx * m.t, z = g.cz + m.dz * m.t, u = hash3(x, z, 394);
        if (m.kind === 'front') {
          // chậu sát chân tường: bồn dài (u ≥ 0,75 trong addPot) nằm DỌC mặt tiền; lùi theo tia tới khi cả chân chậu cách nhà
          // (tia xiên ⇒ 0,55 m dọc tia < 0,55 m vuông góc tường — phản biện D5 bồn/chậu đâm tường)
          const s = scl * (0.85 + 0.3 * hash3(x, z, 396)), planter = u >= 0.75, ax = axisAt(x, z, m);
          const ha = (planter ? 0.6 : 0.27) * s, hb = (planter ? 0.22 : 0.27) * s;
          let px = x, pz = z, okp = false;
          for (let bk = 0; bk <= 1.2 && m.t - bk >= g.d0 - 1; bk += 0.15) { px = x - m.dx * bk; pz = z - m.dz * bk; if (!hitsBld(px, pz, ax, ha, hb)) { okp = true; if (bk) GS.back++; break; } }
          if (!okp || !free(px, pz, 0.35)) continue;
          addPot(px, pz, u, planter ? headOf(ax) : hash3(x, z, 395) * 6.28, s);
          obst.add(px, pz, 0.4); reg(px, pz, g.cam); GS.front++;
        } else if (m.kind === 'park') {
          if (!free(x, z, 0.6)) continue;
          const hs = hash3(x, z, 397);
          addGreen(x, z, hs * 6.28, hs < 0.55 ? 0 : 1, 0, 0.8 + 0.6 * hs, 1.1 + 0.5 * hash3(x, z, 398), 0xffffff, scl);
          obst.add(x, z, 0.6); reg(x, z, g.cam); GS.park++;
        } else {
          if (!free(x, z, 0.5)) continue;
          // vỉa/dải trống: bồn xi măng dài DỌC mép vỉa (trục phố gần nhất) hoặc bụi đất; bồn: 2 đầu không vào nhà/lòng đường
          if (u < 0.55) {
            const ax = axisAt(x, z, m), ha = 0.6 * scl;
            if (hitsBld(x, z, ax, ha, 0.22 * scl) || P.onCarriageFast(x + ax[0] * ha, z + ax[1] * ha) || P.onCarriageFast(x - ax[0] * ha, z - ax[1] * ha)) continue;
            addGreen(x, z, headOf(ax), u < 0.3 ? 1 : 0, 2, 0.5 + 0.25 * u, 0.9, pick([0x8d8a82, 0x9a968c, 0x7f7c76], u), scl);
          } else addGreen(x, z, u * 6.28, 0, 0, 0.8 + 0.5 * u, 1.05 + 0.4 * u, 0xffffff, scl);
          obst.add(x, z, 0.5); reg(x, z, g.cam); GS.verge++;
        }
      }
    }
    GS.ms = Math.round(performance.now() - tG);
  }
  // ---- chậu cây trước nhà NỀN (rất phổ biến; KHÔNG ở đại lộ p) — Đợt 7: chỉ nơi không camera đọc ảnh nào thấy ----
  for (const S of sides) {
    if (S.c === 'p') continue;
    for (let k = 0; k < S.n; k++) {
      if (!S.ok[k] || S.fore[k] || (S.occ[k] & (OCC.SHOP | OCC.POLE | OCC.MKT))) continue;
      // băm theo (đầu đoạn, ô) TRƯỚC khi tính toạ độ (35k ô — bớt cấp phát mảng/GC lúc khởi động)
      const hk = hash3(S.ax + k * 3.1, S.az + S.side, 381);
      if (hk > 0.04) continue;   // W4-B: 3% → 4% ô (chậu cây trước nhà — ảnh 107/023/345)
      const X = XS(S); const [x, z] = cellPos(S, k, X.fac - 0.5);
      const r0 = Math.hypot(x, z);
      if ((r0 >= 1300 && hk > 0.012) || P.parkBehind(x, z, S.nx, S.nz, 0.5)) continue;
      if (!okAt(S, x, z, 0.5) || obst.hit(x, z, 0.5) || !hasFacade(S, k)) continue;
      if (evShrub(x, z)) { st.plantsEvSkip = (st.plantsEvSkip || 0) + 1; continue; }   // ảnh thấy chỗ này: bụi/chậu đã theo ảnh ở trên
      addPot(x, z, hash3(x, z, 382), hash3(x, z, 383) * 6.28, 0.9);
      obst.add(x, z, 0.5); S.occ[k] |= OCC.SHOP; st.plants++;
    }
  }
  st.msSpill = Math.round(performance.now() - T0);
  // ---- CỜ TREO NHÀ (pano nhắc cờ đỏ sao vàng: 22% ô ≤ 40 m; nền phố cũ 2,5%) ----
  for (const S of sides) {
    if (S.c === 'p') continue;
    const X = XS(S);
    for (let k = 0; k < S.n; k++) {
      if (!S.ok[k] || S.fore[k]) continue;
      const e = S.ev[k], hf = hash3(S.ax + k * 2.3, S.az - S.side, 392);
      if (hf > (e && (e[9] & 1) ? 0.22 : 0.025)) continue;   // lọc rẻ trước khi tính toạ độ
      const da = (hash3(S.ax + k, S.az, 391) - 0.5) * 1.6;
      const [x0, z0] = cellPos(S, k, X.fac, da);
      const near = e && (e[9] & 1) && Math.hypot(e[0] - x0, e[1] - z0) < 40;
      if (hf > (near ? 0.22 : Math.hypot(x0, z0) < 1100 ? 0.025 : 0.008)) continue;
      // chân cán cắm vào MẶT TIỀN THẬT: dò từ facadeLine − 0,5 m tới + 2,5 m điểm đầu tiên trong nhà (không cắm vào khoảng trống)
      let dF = null;
      for (let d = -0.5; d <= 2.5; d += 0.25) { const [qx, qz] = cellPos(S, k, X.fac + d, da); if (inBuilding(qx, qz)) { dF = d; break; } }
      if (dF === null) continue;
      const [x, z] = cellPos(S, k, X.fac + dF - 0.04, da);
      if (nearPano(x, z, 3.5)) continue;
      flagsHouse.push({ x, z, heading: Math.atan2(S.nz, -S.nx) /* local +X → −n (ra đường) */, yo: 3.5 + hash3(x, z, 393) * 1.3 });
      st.flagsHouse++;
    }
  }
  // ---- Đ3-W5-C DÂY LEO / HOA GIẤY trên mặt tiền: pano ≤ 35 m nói dây leo/giàn hoa (props_evidence deco 4096) → ~18% ô có mặt
  //      tiền thật treo 1 khóm từ mép ban công tầng 2 (y 3,9-4,7 m), 55% hoa giấy (hồng sẫm/tím/cam), còn lại chỉ lá ----
  const vines = [];
  for (const S of sides) {
    const X = XS(S);
    for (let k = 0; k < S.n; k++) {
      const e = S.ev[k];
      if (!S.ok[k] || S.fore[k] || !e || !(e[9] & 4096)) continue;
      const hv = hash3(S.ax + k * 1.9, S.az + S.side * 2.1, 421); if (hv > 0.18) continue;
      const da = (hash3(S.ax + k, S.az, 422) - 0.5) * 1.4;
      const [x0, z0] = cellPos(S, k, X.fac, da);
      if (Math.hypot(e[0] - x0, e[1] - z0) > 35) continue;
      let dF = null;
      for (let d = -0.5; d <= 2.5; d += 0.25) { const [qx, qz] = cellPos(S, k, X.fac + d, da); if (inBuilding(qx, qz)) { dF = d; break; } }
      if (dF === null) continue;
      const [x, z] = cellPos(S, k, X.fac + dF - 0.03, da);
      if (nearPano(x, z, 4)) continue;
      // phản biện ảnh (203 h90): khóm treo ở 3,9-4,7 m bị mái hiên/bạt tầng trệt che gần hết → treo từ tầng 2-3 theo số tầng THẬT
      // của nhà (nhà 1 tầng: rủ từ đỉnh tường ~3,4 m, nhỏ), rủ 2,9-4 m, rộng 2,9-4,4 m (ảnh: dây leo phủ cả mảng mặt tiền)
      const F = P.bldFloors ? P.bldFloors(x - S.nx * 0.3, z - S.nz * 0.3) || P.bldFloors(x + S.nx * 0.3, z + S.nz * 0.3) : 2;
      const fl = hash3(x, z, 423) < 0.55, big = F >= 2;
      const yTop = F >= 3 ? 9.2 + hash3(x, z, 424) * 0.6 : F === 2 ? 6.7 + hash3(x, z, 424) * 0.4 : 3.3;
      vines.push({ x, z, heading: headRoad(S), yo: yTop, col: fl ? pick([0xc8287a, 0xb02a8a, 0xd8508a, 0xe0702a, 0x9a3aa0], hash3(x, z, 425)) : 0x4f8a3a,
        sc: big ? [1.3 + hash3(x, z, 426) * 0.7, 1.4 + hash3(x, z, 427) * 0.5, 1.1] : [0.8 + hash3(x, z, 426) * 0.4, 0.75, 1] });
    }
  }
  st.vines = vines.length;
  // ---- BĂNG RÔN căng ngang phố + CỔNG CHÀO (pano nhắc) ----
  const evRows = P.evidence || [];
  for (const e of evRows) {
    if (!(e[9] & (2 | 4 | 128))) continue;   // băng rôn · cổng chào · xe ba gác
    if (Math.hypot(e[0], e[1]) > P.R_MAX) continue;
    // đoạn phố gần camera nhất (cả 2 bên cùng ri/si)
    let best = null, bd = 12 * 12;
    for (const S of sides) {
      const dx = e[0] - S.ax, dz = e[1] - S.az, t = dx * S.ux + dz * S.uz;
      if (t < 0 || t > S.L) continue;
      const lat = dx * S.nx + dz * S.nz; if (lat * lat < bd) { bd = lat * lat; best = { S, t }; }
    }
    if (!best) continue;
    const { S, t } = best; const X = XS(S);
    if (e[9] & 2) {
      for (const dt of [16, -16, 24, -24]) {
        const s = t + dt; if (s < 2 || s > S.L - 2) continue;
        const cx = S.ax + S.ux * s, cz = S.az + S.uz * s;
        if (roadIdx.blocked(cx, cz, S.ri, S.si, 2, false)) continue;
        const half = X.furn - 0.1;
        const ends = [[cx + S.nx * X.furn, cz + S.nz * X.furn], [cx - S.nx * X.furn, cz - S.nz * X.furn]];
        if (ends.some(([px, pz]) => inBuilding(px, pz) || onCarriage(px, pz) || obst.hit(px, pz, 0.3))) continue;
        banners.push({ x: cx, z: cz, heading: Math.atan2(S.nz, -S.nx), cell: (hash3(cx, cz, 401) * 3) | 0, sc: [half * 2, 1, 1], yo: 5.2 });
        for (const [px, pz] of ends) { posts.push({ x: px, z: pz, heading: 0, sc: [1, 1.6, 1] }); obst.add(px, pz, 0.3); P.addCollider(px, pz, 0.12); }
        st.banners++; break;
      }
    }
    if (e[9] & 128) {
      // xe ba gác đỗ sát mép lòng đường (dải đỗ ô tô) 7-14 m trước/sau camera — giao thông lách như xe đỗ
      for (const dt of [9, -9, 13, -13]) {
        const s = t + dt; if (s < 2 || s > S.L - 2) continue;
        const lat = X.hw - 0.85;
        const x = S.ax + S.ux * s + S.nx * lat, z = S.az + S.uz * s + S.nz * lat;
        if (P.onCarriageFast(x, z) || nearPano(x, z, CAM_R + 1.6) || roadIdx.nearCross?.(x, z, S.ri, 6, 3) || obst.hit(x, z, 1.4) || inBuilding(x, z)) continue;
        const hd = Math.atan2(S.ux * (S.side > 0 ? -1 : 1), S.uz * (S.side > 0 ? -1 : 1));   // xuôi chiều làn bên phải
        spillI.push({ x, z, heading: hd, v: 7, col: pick([0x2f5a90, 0x3f7a4a, 0x7a7e82, 0x8a3a2a], hash3(x, z, 411)), road: 1 });
        stallsRoad.push({ x, z, heading: Math.atan2(S.ux, S.uz), len: 2.9, hw: 0.7, kind: 'bagac' });
        obst.add(x, z, 1.5); P.addCollider(x, z, 0.7); st.bagac = (st.bagac || 0) + 1;
        break;
      }
    }
    if (e[9] & 4) {
      // cổng chào NGÕ (097/113/277/366/495/505: "cổng chào băng rôn đỏ vắt ngang lối vào khu dân cư/ngõ"): miệng ngõ h/w/r gần
      // camera nhất ≤ 40 m (đầu mút way không phải phố của camera), cổng lùi 3,5 m vào trong ngõ, 2 trụ ở mép ngõ + 0,4 m
      let bestG = null, bg = 40 * 40;
      for (let ri = 0; ri < P.ROADS_DT.length; ri++) {
        const R = P.ROADS_DT[ri];
        if (ri === S.ri || !(R.c === 'h' || R.c === 'w' || R.c === 'r') || R.pts.length < 2) continue;
        for (const end of [0, 1]) {
          const p0 = end ? R.pts[R.pts.length - 1] : R.pts[0], p1 = end ? R.pts[R.pts.length - 2] : R.pts[1];
          const d2 = (p0[0] - e[0]) ** 2 + (p0[1] - e[1]) ** 2; if (d2 >= bg) continue;
          // đầu mút phải chạm phố của camera (miệng ngõ): cách tim phố camera ≤ hw + vỉa + 3 m
          const ddx = p0[0] - S.ax, ddz = p0[1] - S.az, lat = Math.abs(ddx * S.nx + ddz * S.nz), tt = ddx * S.ux + ddz * S.uz;
          if (lat > X.fac + 3 || tt < -5 || tt > S.L + 5) continue;
          bg = d2; bestG = { R, p0, p1 };
        }
      }
      if (bestG) {
        const { R, p0, p1 } = bestG;
        const L0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, ax = (p1[0] - p0[0]) / L0, az = (p1[1] - p0[1]) / L0;
        // điểm cổng: từ miệng ngõ (mép mặt tiền phố chính) lùi vào trong ngõ 3,5 m
        const ddx = p0[0] - S.ax, ddz = p0[1] - S.az, lat0 = Math.abs(ddx * S.nx + ddz * S.nz);
        const inA = Math.max(0, X.fac - lat0) + 3.5;
        const cx = p0[0] + ax * inA, cz = p0[1] + az * inA;
        const ahw = (R.c === 'r' ? 2.75 : R.c === 'w' ? 1.75 : 1.5), half = ahw + 0.4;
        const nx = -az, nz = ax;
        const q1 = [cx + nx * half, cz + nz * half], q2 = [cx - nx * half, cz - nz * half];
        if (inA < L0 && !nearPano(cx, cz, 6) && flat(cx, cz) && flat(q1[0], q1[1]) && flat(q2[0], q2[1])) {
          gates.push({ x: cx, z: cz, heading: Math.atan2(ax, az), sc: [half / 2.15, 0.85, 1], w: half * 2, ux: ax, uz: az });
          P.addCollider(q1[0], q1[1], 0.3); P.addCollider(q2[0], q2[1], 0.3);
          st.gates++;
        }
      }
    }
  }
  st.ms = Math.round(performance.now() - T0);
  return { overI, groundI, spillI, greenI, stallsRoad, flagsHouse, banners, gates, posts, mkBikes, vines, stats: st };
}

// ---------------------------------------------------------------------------------------------------------------------
// DỰNG InstancedMesh (gọi trong 6.8 của props với `inst` + vật liệu props)
// ---------------------------------------------------------------------------------------------------------------------
export function buildStreetLifeMeshes(B, L) {
  const { G, inst, LITE } = B;
  const matMkt = G.propMaterial({ name: 'market',
    palA: [0x4f8a2b, 0xc2361f, 0xe08a1e, 0xe8c43a, 0x7a4a2a, 0x9fbf3a, 0x6b2a5a, 0xd9d2c0],
    palB: [0xf2f2ee, 0x1f5fb0, 0xf2f2ee, 0xc8282a, 0x2c8a4a, 0xf0f0ea, 0x2a4f9a, 0xe0c020].map((c) => fade(c, 0.7, 0.95)) });   // GFX N4: múi ô/sọc bạt thứ 2
  // hàng dưới đất ≤ 100 m (LITE 70): nhóm 6 biến thể ~900 tam giác/instance (đỉnh suy biến của biến thể khác) — bản ≤ 150 m: 533
  // instance thấy được ở khung chợ 446 = 479k tam giác (+ lượt bóng); hàng 0,5-1 m ở 100 m chỉ còn 3-6 px
  // Đ3-W5-C: chợ mức 3 dày hơn (+15% món) → hàng đất ≤ 100 → 80 m, đống nông sản ≤ 60 → 45 m (ở 80-100 m món 0,5-1 m còn 3-5 px;
  // A/B pano_446_h090: +17% tam giác trước khi thu)
  const NEAR_OVER = LITE ? 160 : 300, NEAR_GROUND = LITE ? 70 : 80;
  const out = [];
  // Incremental legacy flushes have their own empty stats and add only their new rows.
  if (L.stats.fishStalls?.length) {
    const sites = L.stats.fishStalls, anchor = sites[0];
    for (const mesh of buildFishStallMeshes(sites, TIER)) {
      out.push(inst(mesh.name, mesh.geometry, mesh.material, [anchor], { rMax: 110, cast: false }));
    }
  }
  if (L.overI.length) out.push(inst('props_market_over', G.variants([modelUmbrella(G), modelUmbrellaSq(G), modelTarp(G), modelTarpStriped(G), modelUmbrellaSq(G, true)]), matMkt, L.overI, { rMax: NEAR_OVER, keepBehind: 30, color: (it) => it.col }));
  // 2 nhóm (sạp+mẹt ~510 tam giác · sọt/bạt đất/bao tải/ghế ~390) thay 1 nhóm 6 biến thể ~900: mỗi instance chỉ gánh đỉnh suy
  // biến của nhóm mình (−50% đỉnh, +1 draw call)
  const gA = L.groundI.filter((it) => it.v <= 1), gB = L.groundI.filter((it) => it.v >= 2).map((it) => ({ ...it, v: it.v - 2 }));
  if (gA.length) out.push(inst('props_market_ground', G.variants([modelStall(G), modelBaskets(G)]), matMkt, gA, { rMax: NEAR_GROUND, keepBehind: 25, color: (it) => it.col }));
  if (gB.length) out.push(inst('props_market_ground2', G.variants([modelCrates(G), modelHeap(G), modelSacks(G), modelStool(G)]), matMkt, gB, { rMax: NEAR_GROUND, keepBehind: 25, color: (it) => it.col }));
  // ĐỐNG NÔNG SẢN chồng lên từng vòm hàng của sạp/mẹt/bạt đất (vòm = lõi; xa > 60 m chỉ còn vòm — đống ~4 px) — 1 draw call riêng (không
  // gộp biến thể vào nhóm hàng đất: mọi instance nhóm đó sẽ gánh ~300 đỉnh suy biến), không đổ bóng. Dẫn xuất từ groundI
  // (đã có y mặt đất) → không đổi kết quả đặt chỗ.
  const pile = [];
  const hh = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
  for (const it of L.groundI) {
    const slots = PRODUCE_SLOTS[it.v]; if (!slots) continue;
    const c = Math.cos(it.heading || 0), s = Math.sin(it.heading || 0), sc = it.sc || [1, 1, 1];
    for (let j = 0; j < slots.length; j++) {
      const [lx, ly, lz, r] = slots[j], ax = lx * sc[0], az = lz * sc[2];
      const x = it.x + ax * c + az * s, z = it.z - ax * s + az * c, k = r * Math.min(sc[0], sc[2]);
      pile.push({ x, z, y: it.y + ly * sc[1], heading: hh(x, z, 1) * 6.28, sc: [k, k, k], col: PRODUCE_COLS[(hh(x, z, 2) * PRODUCE_COLS.length) | 0] });
    }
  }
  if (pile.length) {
    const matPile = G.propMaterial({ name: 'produce', palA: PRODUCE_COLS, gate: [0.35, 0.4] });
    out.push(inst('props_market_produce', modelProduce(G), matPile, pile, { rMax: LITE ? 40 : 45, keepBehind: 15, cast: false, color: (it) => it.col }));
  }
  L.stats.produce = pile.length;
  if (L.spillI.length) out.push(inst('props_spill', G.variants([modelRack(G), modelFlowers(G), modelPotStub(G), modelFurniture(G), modelAltar(G), modelToys(G), modelGoods(G), modelBaGac(G)]), matMkt, L.spillI, { rMax: NEAR_GROUND, keepBehind: 25, color: (it) => it.col }));
  // Đợt 7 phần còn lại: BỤI/CHẬU/HÀNG RÀO CÂY (1 mô hình, biến thể trong shader qua aG) — ≤ 90 m (LITE 60): chậu 0,5–1 m ở 90 m ~6 px
  if (L.greenI && L.greenI.length) out.push(inst('props_green', modelGreen(), greenMaterial(LITE), L.greenI, { rMax: LITE ? 60 : 90, keepBehind: 15, cast: !LITE, color: (it) => it.col,
    extra: (m, l) => { const a = new Float32Array(l.length * 4); l.forEach((it, i) => { a.set(it.g, i * 4); }); m.geometry.setAttribute('aG', new THREE.InstancedBufferAttribute(a, 4)); } }));
  // Đ3-W5-C: dây leo/hoa giấy (y = mép trên khóm: chân mặt đất + yo)
  if (L.vines && L.vines.length) out.push(inst('props_vines', modelVine(G), matMkt, L.vines.map((v) => ({ ...v, y: (v.y || 0) + v.yo, yo: 0 })), { rMax: LITE ? 140 : 220, keepBehind: 25, color: (it) => it.col }));
  if (L.flagsHouse.length) {
    const tex = houseFlagTexture();
    const geo = G.mergeGeometriesRaw(houseFlagGeometry());
    out.push(inst('props_flags_house', geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), L.flagsHouse.map((f) => ({ ...f, y: (f.y || 0) + f.yo, yo: 0 })), { rMax: LITE ? 160 : 260, cast: false }));
  }
  if (L.banners.length || L.gates.length) {
    const tex = bannerTexture();
    const bm = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    bm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(vMapUv.x, (3.0 - aCell + vMapUv.y) * 0.25);\n#endif');
      // mặt SAU của tấm 2 mặt lật U → chữ đọc xuôi từ cả hai phía (phản biện W3-E: 248 h090 đọc ngược "IHT ỚƠ HNIM…")
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
        '#ifdef USE_MAP\n diffuseColor *= texture2D(map, vec2(gl_FrontFacing ? vMapUv.x : 1.0 - vMapUv.x, vMapUv.y));\n#endif');
    };
    bm.customProgramCacheKey = () => 'hp_props_banner_v2';
    const bg = new THREE.PlaneGeometry(1, 0.9);   // scale x = bề rộng phố
    // cổng chào: tấm chữ 2 mặt, nhô 0,17 m trước/sau dầm (dầm dày 0,3 m — tấm ở tâm sẽ bị dầm che)
    const list = [...L.banners.map((b) => ({ x: b.x, z: b.z, heading: b.heading, y: b.y, yo: b.yo, cell: b.cell, sc: b.sc })),
      ...L.gates.flatMap((g) => [1, -1].map((s) => ({ x: g.x + g.ux * 0.17 * s, z: g.z + g.uz * 0.17 * s, heading: g.heading, y: g.y, yo: 4.4 * g.sc[1], cell: 3, sc: [g.w - 0.9, g.sc[1], 1] })))];
    out.push(inst('props_banners', bg, bm, list, { rMax: LITE ? 200 : 380, cast: false, extra: (m, l) => {
      const a = new Float32Array(l.length); l.forEach((it, i) => { a[i] = it.cell; });
      m.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(a, 1));
    } }));
    if (L.gates.length) out.push(inst('props_gates', modelGate(G), matMkt, L.gates, { rMax: LITE ? 200 : 380, color: () => 0xffffff }));
  }
  return out;
}
