// js/lm/buudien.js — BƯU ĐIỆN TRUNG TÂM HẢI PHÒNG (góc Hoàng Văn Thụ × Nguyễn Tri Phương) TỰ DỰNG (LMPROC đợt 2, 23/10/2026) — THAY
// GLB Meshy assets/buudien.glb (registry.js LM_REPLACES). Nguồn tỉ lệ/hình (CHỈ đối chiếu nội bộ, không phát hành ảnh): footprint OSM
// LM_POLY.postoffice (9 đỉnh, 49 × 48 m); pano_220 h045/h090 (tháp góc chính diện), pano_362 h315/h270 (cánh Nguyễn Tri Phương sát),
// pano_219 h135 (cánh Hoàng Văn Thụ xa); vệ tinh audit/satellite real_8 (mặt bằng chữ L ôm SÂN TRONG, mái cánh sáng + dải sẫm).
// HÌNH KHỐI (đo footprint): 2 phố gặp nhau ~68° tại góc tây-nam; công trình = 2 CÁNH 2 tầng sâu 13 m chạy sát 2 mép phố (cánh HVT
// mép trái p5→p6, cánh NTP mép phải p3→p2 khi đứng ngoài góc nhìn vào) + KHỐI THÁP ở góc vát: mặt tiền vuông góc phân giác rộng
// 18,4 m (= dây cung góc vát OSM), 2 mặt hông dọc 2 phố dài 8,5 m nhô 0,6 m khỏi mặt cánh. Sân trong + tường sau theo mép sau OSM.
// ĐO TỪ ẢNH (tỉ lệ theo bề rộng mặt tháp W = 18,4 m, pano_220 h045 nhìn gần chính diện): đai sàn lầu 7,7 m; phào đỉnh 12,0 m;
// tường chắn mái 2 gian bên tháp 14,8 m; vòm lớn giữa nhịp 8,5 m (mép trắng), tâm vòm 8,3 m, đỉnh 12,55 m (CẮT ngang phào); băng đỏ
// chữ BƯU ĐIỆN TRUNG TÂM + viền khảm xanh trong lòng vòm; đồng hồ tâm 14,6 m trong vòng gạch đỏ; vai tường đầu hồi 16,9 m, đỉnh trán
// 18,6 m (GLB cũ cao 19,7 m); 3 cửa xanh dưới diềm trắng. Cánh: gian ~5,8 m — trệt vòm lớn (trụ vữa vàng kẻ mạch, tường gạch đỏ
// giữa trụ, mép vòm trắng, cửa kính khung xanh), lầu cụm 3 cửa chớp xanh trong ô gạch lõm, trụ áp trắng + công-xon thả dưới đai,
// phào + con sơn, tường chắn thấp, mái mansard 2 màu (dốc dưới ngói sáng có cửa mái, dốc trên sẫm — vệ tinh).
// Ngân sách (lm_check): stucco, brick, glass, slate, biển vòm (+ 'flat' gộp màu ≈ 0 call) = 5 call.
import * as THREE from 'three';
import { HI, seg, PROFILE, windowUnit, hipRoof, gableRoof, pediment, clockFace, steps } from './kit.js';
import { LITE } from '../device.js';
import POST_OFFICE_DATA from '../../content/v2/ui/post_office_labels.json' with { type: 'json' };
import { contentTable, contentText, uiSlice, uiPlain, drawUiText } from '../shared/ui_text.js';

const POST_OFFICE_LABELS = contentTable(POST_OFFICE_DATA, 'content/v2/ui/post_office_labels.json');

// ---- màu (sRGB) hiệu chỉnh theo pano_220/362 (nắng chiều, bù sáng) ----
const C = {
  wall: 0xf4dfa4,       // vữa vàng kem
  wallIn: 0xeedba6,     // mặt sân trong
  trim: 0xf6f1e3,       // phào/chỉ/trụ áp trắng
  groove: 0xc2a465,     // mạch ngang trụ trệt
  brick: 0xb45f45,      // gạch đỏ trần (ô lầu, tường trệt giữa trụ, vòng đồng hồ)
  green: 0x3d6f50, greenDark: 0x2a5038, slat: 0x24402e,
  glassG: 0x5e7067,     // kính cửa khung xanh
  plinth: 0xbcb2a0,
  roofLow: 0xc8a688,    // dốc dưới mansard (ngói sáng bạc màu — vệ tinh nhạt)
  roofUp: 0x5b5f62,     // dốc trên sẫm
  roofTower: 0x4f5459,  // mái tháp sau trán
  flatRoof: 0x9a958b, paving: 0xbdb5a3, stepC: 0xb8b1a3,
};
// ---- cao độ (m trên cốt nền) ----
const Y = { base: -0.4, rust: 3.5, band: 7.7, win0: 8.35, win1: 11.05, corn: 12.0, cornTop: 12.44, para: 12.95, roof: 12.5, pavPara: 14.8, pavRoof: 14.5, archC: 8.3, archR: 3.7, archW: 0.55, clock: 14.6, shoulder: 16.9, peak: 18.6 };
// cánh NTP dài hơn mép OSM p3→p2 (pano_362 h315: cánh còn chạy quá vị trí camera; vệ tinh ~40 m từ góc)
const NTP_EXT = 7.5;
const W = 18.4, SIDE = 8.5, PROUD = 0.6, DEPTH = 13.0;   // mặt tháp, hông tháp, nhô tháp, sâu cánh

// tứ giác 3D quay ra hướng out (tự đảo thứ tự)
function qOut(B, q, out, uv = null) {
  const ax = q[1][0] - q[0][0], ay = q[1][1] - q[0][1], az = q[1][2] - q[0][2], bx = q[3][0] - q[0][0], by = q[3][1] - q[0][1], bz = q[3][2] - q[0][2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  if (nx * out[0] + ny * out[1] + nz * out[2] >= 0) B.poly(q, uv); else B.poly([q[1], q[0], q[3], q[2]], uv && [uv[1], uv[0], uv[3], uv[2]]);
}
// chữ nhật phẳng trong khung tường (mặt +z) ở độ nổi z
const rectZ = (B, u0, v0, u1, v1, z) => B.quad([u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]);
// vành khuyên phẳng (mặt +z) tâm (cu,cv), góc a0..a1
function ringZ(B, cu, cv, r0, r1, z, a0 = 0, a1 = Math.PI * 2, n = seg(28), uvf = null) {
  for (let i = 0; i < n; i++) {
    const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
    const P = [[r0, t0], [r1, t0], [r1, t1], [r0, t1]].map(([r, t]) => [cu + r * Math.cos(t), cv + r * Math.sin(t), z]);
    B.poly(P, uvf ? P.map(uvf) : null);
  }
}

// BIỂN VÒM: băng đỏ chữ vàng "BƯU ĐIỆN TRUNG TÂM" + viền khảm xanh (pano_220) — tên CHÍNH THỨC công trình công cộng (luật §1);
// canvas tự vẽ, ánh xạ phẳng lên vành khuyên r 2,35..3,7 m (1 call)
const R_IN = 2.35, R_RED = 3.36, R_OUT = Y.archR;
let _arcMat = null;
function arcSignMat() {
  if (_arcMat) return _arcMat;
  const S = 1024, q = LITE ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = cv.height = S * q;
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  const c = S / 2, px = c / R_OUT;
  const ring = (r0, r1, fill) => { g.beginPath(); g.arc(c, c, r1 * px, 0, Math.PI * 2); g.arc(c, c, r0 * px, 0, Math.PI * 2, true); g.fillStyle = fill; g.fill(); };
  g.clearRect(0, 0, S, S);
  // viền khảm xanh: nền xanh lam + 3 hàng viên khảm sáng/tối so le
  ring(R_RED, R_OUT, '#34467c');
  for (let row = 0; row < 3; row++) {
    const r = (R_RED + 0.05 + (row + 0.5) * (R_OUT - R_RED - 0.1) / 3) * px, n = Math.round(2 * Math.PI * r / 11);
    for (let i = 0; i < n; i++) {
      const t = (i + (row & 1) * 0.5) / n * Math.PI * 2;
      g.fillStyle = (i + row) % 3 === 0 ? '#c9b45a' : (i + row) % 3 === 1 ? '#5a6fae' : '#22305c';
      g.fillRect(c + r * Math.cos(t) - 3.5, c - r * Math.sin(t) - 3.5, 7, 7);
    }
  }
  ring(R_IN, R_RED, '#b3302a');                          // băng đỏ
  ring(R_RED - 0.035, R_RED, '#e9c15a'); ring(R_IN, R_IN + 0.035, '#e9c15a');   // chỉ vàng 2 mép
  // chữ dọc cung: tâm chữ trên bán kính giữa băng, chân chữ hướng tâm
  const title = contentText(POST_OFFICE_LABELS, 'title', 'vi'), rm = (R_IN + R_RED) / 2 * px;
  let offset = 0;
  const glyphs = [...uiPlain(title)].map((ch) => {
    const start = offset; offset += ch.length;
    return { ch, start, end: offset };
  });
  let fs = 92; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`;
  const gap = 6, wOf = () => glyphs.map(({ start, end }) => g.measureText(uiPlain(uiSlice(title, start, end))).width + gap);
  let ws = wOf(), span = ws.reduce((s, w) => s + w, 0) / rm;
  while (span > Math.PI * 0.86 && fs > 20) { fs -= 2; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`; ws = wOf(); span = ws.reduce((s, w) => s + w, 0) / rm; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let th = Math.PI / 2 + span / 2;
  glyphs.forEach(({ ch, start, end }, i) => {
    const t = th - ws[i] / 2 / rm; th -= ws[i] / rm;
    if (ch === ' ') return;
    const glyph = uiSlice(title, start, end);
    g.save(); g.translate(c + rm * Math.cos(t), c - rm * Math.sin(t)); g.rotate(Math.PI / 2 - t);
    g.fillStyle = 'rgba(60,10,6,0.55)'; drawUiText(g, glyph, 2, 4);
    g.fillStyle = '#f3cb5e'; drawUiText(g, glyph, 0, 2);
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;
  _arcMat = new THREE.MeshLambertMaterial({ map: t }); _arcMat.name = 'lm_sign';
  return _arcMat;
}

// ---- lấp lỗ cửa (đều 'flat'/'glass' — 0 call thêm) ----
// cửa chớp xanh đóng: tấm + nan ngang tối + khe giữa (HI)
function shutter(B, u0, v0, u1, v1, z) {
  const keep = B.mk; B.mat('flat').color(C.green); rectZ(B, u0, v0, u1, v1, z);
  if (HI) {
    B.color(C.slat);
    for (let y = v0 + 0.1; y < v1 - 0.08; y += 0.13) rectZ(B, u0 + 0.05, y, u1 - 0.05, y + 0.028, z + 0.006);
    const um = (u0 + u1) / 2; rectZ(B, um - 0.025, v0, um + 0.025, v1, z + 0.01);
  }
  B.mat(keep);
}
// cửa đi xanh: pa-nô dưới + kính trên (khung xanh)
function door(B, u0, v0, u1, v1, z, lit = 0.5) {
  const keep = B.mk, h = v1 - v0, vg = v0 + h * 0.42;
  B.mat('flat').color(C.green); rectZ(B, u0, v0, u1, v1, z);
  B.mat('glass').color(C.glassG); B.quad([u0 + 0.1, vg, z + 0.01], [u1 - 0.1, vg, z + 0.01], [u1 - 0.1, v1 - 0.1, z + 0.01], [u0 + 0.1, v1 - 0.1, z + 0.01], [[lit, 0], [lit + 0.5, 0], [lit + 0.5, 1], [lit, 1]]);
  if (HI) {
    B.mat('flat').color(C.greenDark);
    const um = (u0 + u1) / 2; rectZ(B, um - 0.035, v0, um + 0.035, v1, z + 0.02);
    rectZ(B, u0 + 0.1, vg - 0.06, u1 - 0.1, vg, z + 0.02);
    for (const s of [0.18, 0.62]) { const uu = u0 + (u1 - u0) * s; rectZ(B, uu, v0 + 0.25, uu + (u1 - u0) * 0.2, vg - 0.3, z + 0.015); }   // pa-nô nổi
  }
  B.mat(keep);
}
// mạch ngang (rusticated) trên mặt trụ rộng w (tâm u) nổi z, từ y0 tới y1
function grooves(B, u, w, y0, y1, z) {
  if (!HI) return;
  const keep = B.mk; B.mat('flat').color(C.groove);
  for (let y = y0 + 0.45; y < y1 - 0.1; y += 0.45) rectZ(B, u - w / 2 + 0.02, y, u + w / 2 - 0.02, y + 0.045, z);
  B.mat(keep);
}
// TRỤ ÁP vữa vàng kẻ mạch (trệt) — mặt tường onWall
function pierRust(B, u0, u1, y0, y1, d = 0.22) {
  B.mat('stucco').color(C.wall); B.box2(u0, y0, 0, u1, y1, d, { skip: ['nz', 'bottom'] });
  grooves(B, (u0 + u1) / 2, u1 - u0, 0.6, Y.rust, d + 0.004);
}
// TRỤ ÁP trắng lầu + công-xon thả dưới đai (pano_362) — tâm u
function pilasterW(B, u, w = 0.78) {
  B.mat('stucco').color(C.trim);
  B.box2(u - w / 2, Y.band, 0, u + w / 2, Y.corn, 0.2, { skip: ['nz', 'bottom'] });
  B.box2(u - w * 0.38, Y.band - 1.05, 0, u + w * 0.38, Y.band + 0.05, 0.27, { skip: ['nz'] });              // công-xon
  if (HI) {
    B.box2(u - w * 0.22, Y.band - 1.45, 0, u + w * 0.22, Y.band - 1.05, 0.2, { skip: ['nz', 'top'] });     // giọt
    B.box2(u - w * 0.3, Y.band + 0.6, 0.2, u + w * 0.3, Y.corn - 0.55, 0.25, { skip: ['nz', 'bottom', 'top'] });   // ô nổi hoa văn
    B.box2(u - w / 2 - 0.06, Y.corn - 0.35, 0, u + w / 2 + 0.06, Y.corn, 0.28, { skip: ['nz'] });          // đầu trụ
  }
}

// MANSARD 2 MÀU trên chữ nhật trục thẳng [x0,x1]×[z0,z1] ở cốt y: dốc dưới gần đứng (sáng) + gờ trắng + dốc trên thoải (sẫm);
// cửa mái chỉ ở cạnh +z (mặt phố) — kit.mansardRoof 1 màu + cửa mái 2 phía
function mansard2(B, x0, z0, x1, z1, y, { lowerH = 2.3, inset = 1.5, upperPitch = 0.22, over = 0.12, dormers = 0, dW = 1.1, dH = 1.5 } = {}) {
  const keep = B.mk, X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over;
  const a0 = X0 + inset, a1 = X1 - inset, b0 = Z0 + inset, b1 = Z1 - inset, yt = y + lowerH;
  B.mat('flat').color(C.trim);
  for (const [p, q2, o] of [[[X0, Z1], [X1, Z1], [0, 0, 1]], [[X1, Z0], [X0, Z0], [0, 0, -1]], [[X1, Z1], [X1, Z0], [1, 0, 0]], [[X0, Z0], [X0, Z1], [-1, 0, 0]]]) qOut(B, [[p[0], y - 0.2, p[1]], [q2[0], y - 0.2, q2[1]], [q2[0], y, q2[1]], [p[0], y, p[1]]], o);
  B.mat('slate').color(C.roofLow);
  B.quad([X0, y, Z1], [X1, y, Z1], [a1, yt, b1], [a0, yt, b1]);
  B.quad([X1, y, Z0], [X0, y, Z0], [a0, yt, b0], [a1, yt, b0]);
  B.quad([X1, y, Z1], [X1, y, Z0], [a1, yt, b0], [a1, yt, b1]);
  B.quad([X0, y, Z0], [X0, y, Z1], [a0, yt, b1], [a0, yt, b0]);
  B.mat('stucco').color(C.trim); B.sweep([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], PROFILE.band(0.9), { y: yt - 0.08, closed: true });
  hipRoof(B, a0, b0, a1, b1, yt + 0.06, { pitch: upperPitch, over: 0, matKey: 'slate', color: C.roofUp, fascia: 0 });
  if (dormers > 0) {   // cửa mái mặt +z: thân trắng, kính, mái hồi nhỏ (pano_220: hàng cửa mái hồi trắng)
    const L = a1 - a0 - 1.2, k = inset / lowerH, yb = y + 0.35, ytop = yb + dH;
    for (let i = 0; i < dormers; i++) {
      const c = a0 + 0.6 + L * (i + 0.5) / dormers;
      const front = Z1 - k * (yb - y) + 0.05, back = Z1 - inset - 0.3;
      B.mat('stucco').color(C.trim); B.box2(c - dW / 2, yb, back, c + dW / 2, ytop, front, { skip: ['bottom', 'top'] });
      B.mat('glass').color(C.glassG); B.quad([c - dW / 2 + 0.16, yb + 0.12, front + 0.02], [c + dW / 2 - 0.16, yb + 0.12, front + 0.02], [c + dW / 2 - 0.16, ytop - 0.1, front + 0.02], [c - dW / 2 + 0.16, ytop - 0.1, front + 0.02], [[0.5, 0], [1, 0], [1, 1], [0.5, 1]]);
      gableRoof(B, c - dW / 2 - 0.08, back, c + dW / 2 + 0.08, front + 0.1, ytop, { along: 'z', pitch: 0.85, over: 0.1, matKey: 'slate', color: C.roofLow, gable: 'stucco', gableColor: C.trim });
    }
  }
  B.mat(keep);
  return { top: yt + Math.min(a1 - a0, b1 - b0) / 2 * Math.tan(upperPitch) };
}

export default {
  build(k) {
    // ---- 1. khung GLB cũ (LM_FIT.postoffice — world.lmFit trong game; ngoài game: hằng số y world.js) để nhận đỉnh footprint ----
    const fit = (k.world && k.world.lmFit && k.world.lmFit.postoffice) || { cx: k.centroid[0] + 9, cz: k.centroid[1] - 1, th: -0.7511 };
    k.frame(fit.cx, fit.cz, fit.th);
    const PW = (k.offStreet(k.poly, 0.3) || k.poly).map((p) => [p[0], p[1]]);   // né vỉa hè game (roadNet; ngoài game = nguyên)
    const PL = PW.map(([x, z]) => k.toLocal(x, z));
    const near = (q) => { let bi = 0, bd = 1e9; PL.forEach((p, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
    // đỉnh survey (khung GLB): A = đầu góc vát phía HVT, B = phía NTP, D = cuối cánh HVT, E = cuối cánh NTP
    const iA = near([-12.33, 31.34]), iB = near([7.15, 28.76]), iD = near([-35.33, 6.99]), iE = near([22.43, -4.25]);
    const Aw = PW[iA], Bw = PW[iB], Dw = PW[iD], Ew = PW[iE];
    const nrm2 = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
    const uL = nrm2([Dw[0] - Aw[0], Dw[1] - Aw[1]]), uR = nrm2([Ew[0] - Bw[0], Ew[1] - Bw[1]]);
    // góc 2 phố C0 = giao 2 đường mép (thế giới)
    const den = uL[0] * (-uR[1]) - uL[1] * (-uR[0]);
    const s0 = ((Bw[0] - Aw[0]) * (-uR[1]) - (Bw[1] - Aw[1]) * (-uR[0])) / den;
    const C0 = [Aw[0] + uL[0] * s0, Aw[1] + uL[1] * s0];
    const bis = nrm2([-uL[0] - uR[0], -uL[1] - uR[1]]);   // phân giác HƯỚNG RA góc phố = pháp tuyến mặt tháp
    // ---- 2. KHUNG CHÍNH: gốc = góc phố, +Z = phân giác ra ngoài (mặt tháp), +X = phía cánh NTP ----
    k.frame(C0[0], C0[1], Math.atan2(bis[0], bis[1]));
    const L = (w) => k.toLocal(w[0], w[1]);
    const A = L(Aw), Bp = L(Bw), D = L(Dw), E = L(Ew);
    const eL = nrm2([D[0] - A[0], D[1] - A[1]]), eR = nrm2([E[0] - Bp[0], E[1] - Bp[1]]);
    const alpha = (Math.atan2(-eL[0], -eL[1]) + Math.atan2(eR[0], -eR[1])) / 2;   // nửa góc mở so với −Z (≈ 34°)
    const sa = Math.sin(alpha), ca = Math.cos(alpha);
    const dl = [-sa, -ca], dr = [sa, -ca];            // hướng 2 mép phố từ góc đi vào (đối xứng qua trục)
    const nl = [ca, -sa], nr = [-ca, -sa];             // pháp tuyến VÀO TRONG của 2 mép
    const at = (d, n, s, o) => [d[0] * s + n[0] * o, d[1] * s + n[1] * o];
    const zF = (W / 2) / Math.tan(alpha), sF = zF / ca, sP = sF + SIDE;
    const sEndL = D[0] * dl[0] + D[1] * dl[1], sEndR = E[0] * dr[0] + E[1] * dr[1];
    const FL = at(dl, nl, sF, 0), FR = at(dr, nr, sF, 0), PLb = at(dl, nl, sP, 0), PRb = at(dr, nr, sP, 0);
    const Q = [0, -(PROUD + DEPTH) / sa];
    const B = k.builder();
    const inf = { alpha: +(alpha * 360 / Math.PI).toFixed(1), W, wings: [+(sEndL - sP).toFixed(1), +(sEndR - sP).toFixed(1)] };

    // ======================= KHỐI THÁP GÓC =======================
    // một MẶT có gian (mặt tháp: 3 gian; hông: 1 gian) — tường tới phào, lỗ cửa trệt/lầu, trụ áp kẻ mạch, ô gạch, cửa xanh
    const sideBay = (uc, seed) => {   // gian bên: cửa đi trệt + ô gạch + cửa sổ lầu chớp xanh + ô gạch 2 bên
      door(B, uc - 0.65, 0.3, uc + 0.65, 4.55, -0.34, (seed & 1) * 0.5);
      B.mat('stucco').color(C.trim);
      B.box2(uc - 0.92, 4.55, 0, uc + 0.92, 4.85, 0.12, { skip: ['nz'] });                               // lanh tô
      B.box2(uc - 0.85, 8.2, 0, uc + 0.85, 8.32, 0.16, { skip: ['nz'] });                                // bậu cửa lầu
      B.mat('brick').color(C.brick);
      for (const s of [-1, 1]) { rectZ(B, uc + s * 0.18, 5.3, uc + s * 1.0, 7.2, 0.02); rectZ(B, uc + s * 0.66, Y.win0, uc + s * 1.16, Y.win1, 0.02); }
      B.mat('stucco').color(C.trim); rectZ(B, uc - 0.18, 5.3, uc + 0.18, 7.2, 0.03); B.box2(uc - 1.08, 5.15, 0, uc + 1.08, 5.3, 0.06, { skip: ['nz'] }); B.box2(uc - 1.08, 7.2, 0, uc + 1.08, 7.35, 0.06, { skip: ['nz'] });
      shutter(B, uc - 0.62, Y.win0, uc + 0.62, Y.win1, -0.28);
      B.mat('stucco').color(C.trim); B.box2(uc - 0.72, Y.win1, 0, uc + 0.72, Y.win1 + 0.16, 0.1, { skip: ['nz'] });
    };
    const bayHoles = (uc) => [{ u0: uc - 0.65, u1: uc + 0.65, v0: 0.3, v1: 4.55, cap: false, depth: 0.34 }, { u0: uc - 0.62, u1: uc + 0.62, v0: Y.win0, v1: Y.win1, cap: false, depth: 0.28 }];
    // mặt hông tháp (dọc phố): 1 gian giữa + trụ góc
    const pavSide = (p0, p1) => {
      B.push(); const Lw = B.onWall(p0, p1), uc = Lw / 2;
      B.mat('stucco').color(C.wall); B.wall(Lw, Y.base, Y.cornTop, bayHoles(uc), { depth: 0.3 });
      sideBay(uc, 3);
      pierRust(B, 0, 1.25, Y.base, Y.corn); pierRust(B, Lw - 1.25, Lw, Y.base, Y.corn);
      B.pop();
    };
    pavSide(PLb, FL); pavSide(FR, PRb);
    // MẶT THÁP (FL → FR): gian bên trái | vòm lớn | gian bên phải
    {
      B.push(); const Lw = B.onWall(FL, FR), cu = Lw / 2, ub = 4.7;
      const archHole = { u0: cu - Y.archR, u1: cu + Y.archR, v0: 0.25, v1: Y.archC + Y.archR, arch: 'semi', cap: false, depth: 0.62 };
      B.mat('stucco').color(C.wall); B.wall(Lw, Y.base, Y.cornTop, [...bayHoles(ub / 2 + 0.1), ...bayHoles(Lw - ub / 2 - 0.1), archHole], { depth: 0.3 });
      sideBay(ub / 2 + 0.1, 5); sideBay(Lw - ub / 2 - 0.1, 6);
      pierRust(B, 0, 1.2, Y.base, Y.corn); pierRust(B, Lw - 1.2, Lw, Y.base, Y.corn);
      pierRust(B, ub - 0.05, cu - Y.archR - Y.archW + 0.02, Y.base, Y.corn, 0.16); pierRust(B, cu + Y.archR + Y.archW - 0.02, Lw - ub + 0.05, Y.base, Y.corn, 0.16);
      // ---- lòng vòm (lùi 0,62): tường nền, 3 cửa xanh, diềm trắng, ô gạch + cửa lunette, BIỂN VÒM ----
      const zb = -0.62, aR = Y.archR;
      B.mat('stucco').color(C.wall);
      const hp = []; { const n = HI ? 24 : 12; hp.push([cu - aR, 0.25], [cu + aR, 0.25]); for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; hp.push([cu + aR * Math.cos(t), Y.archC + aR * Math.sin(t)]); } }
      B.flatPolyZ(hp.filter((p, i) => i < 2 || i > 2), zb);
      door(B, cu - 1.1, 0.3, cu + 1.1, 4.95, zb + 0.04, 0.5);
      door(B, cu - 2.95, 0.3, cu - 1.6, 4.95, zb + 0.04, 0); door(B, cu + 1.6, 0.3, cu + 2.95, 4.95, zb + 0.04, 0.5);
      B.mat('stucco').color(C.trim);
      B.box2(cu - aR, 5.05, zb, cu + aR, 7.25, zb + 0.12);                       // diềm trắng (biển hiệu cơ quan — để trơn, không logo)
      B.box2(cu - aR, 7.25, zb, cu + aR, 7.45, zb + 0.3);                        // gờ diềm
      if (HI) B.box2(cu - aR + 0.3, 5.45, zb + 0.12, cu + aR - 0.3, 5.6, zb + 0.16);
      for (const s of [-1, 1]) B.box2(cu + s * 1.35 - 0.12, 0.3, zb, cu + s * 1.35 + 0.12, 5.05, zb + 0.14);   // trụ nhỏ giữa cửa
      B.mat('brick').color(C.brick);
      { const P = [[cu - R_IN, 7.45], [cu + R_IN, 7.45]]; const n = HI ? 16 : 8; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; P.push([cu + R_IN * Math.cos(t), Y.archC + R_IN * Math.sin(t)]); } B.flatPolyZ(P.filter((p, i) => i < 2 || i > 2), zb + 0.02); }
      shutter(B, cu - 0.95, 7.55, cu + 0.95, 10.0, zb + 0.06);
      B.mat('stucco').color(C.trim); B.box2(cu - 1.05, 10.0, zb, cu + 1.05, 10.18, zb + 0.14);
      // biển vòm (vành khuyên chữ) sát mặt lòng vòm
      const S = k.builder(); S.use('bd_arcsign', arcSignMat()); S.M = B.M.slice();
      const uvf = ([x, y]) => [(x - cu) / (2 * R_OUT) + 0.5, (y - Y.archC) / (2 * R_OUT) + 0.5];
      ringZ(S, cu, Y.archC, R_IN, R_OUT, zb + 0.05, -0.12, Math.PI + 0.12, HI ? 48 : 24, uvf);
      // mép vòm trắng (archivolt) nổi 0,16 + 2 má thẳng + đá khoá
      B.mat('stucco').color(C.trim);
      B.push().translate(cu, Y.archC, 0).rotateX(Math.PI / 2);
      B.lathe(0, 0, [[aR + Y.archW, 0], [aR + Y.archW, 0.16], [aR, 0.16]], seg(40), { a0: Math.PI, a1: Math.PI * 2 });
      B.pop();
      for (const s of [-1, 1]) B.box(cu + s * (aR + Y.archW / 2), (0.25 + Y.archC) / 2, 0.08, Y.archW, Y.archC - 0.25, 0.16, { skip: ['nz'] });
      B.box(cu, Y.archC + aR + Y.archW * 0.5, 0.12, 0.7, 0.9, 0.24, { skip: ['nz'] });   // đá khoá
      // ---- ATTIC GIỮA: tường tới vai 16,9, đồng hồ trong vòng gạch, 2 công-xon dọc, trán tường ----
      const ax0 = cu - 5.5, ax1 = cu + 5.5;
      B.mat('stucco').color(C.wall);
      B.box2(ax0, Y.cornTop - 0.05, -1.2, ax1, Y.shoulder, 0, { skip: ['bottom', 'nz'] });
      B.mat('brick').color(C.brick); ringZ(B, cu, Y.clock, 0.98, 1.45, 0.02);
      clockFace(B, cu, Y.clock, 0.95, { z0: 0.05, h: 10, m: 8 });
      B.mat('stucco').color(C.trim);
      ringZ(B, cu, Y.clock, 1.45, 1.6, 0.04);
      for (const s of [-1, 1]) {   // công-xon dọc 2 bên đồng hồ (pano_220: dải trắng chạm, đầu cuộn, giọt dưới)
        const u = cu + s * 2.85;
        B.box2(u - 0.3, 12.9, 0, u + 0.3, 16.5, 0.32, { skip: ['nz'] });
        B.box2(u - 0.4, 16.2, 0, u + 0.4, 16.65, 0.45, { skip: ['nz'] });
        B.box2(u - 0.22, 12.45, 0, u + 0.22, 12.9, 0.26, { skip: ['nz'] });
        if (HI) { B.box2(u - 0.18, 13.3, 0.32, u + 0.18, 15.9, 0.38, { skip: ['nz', 'bottom'] }); B.lathe(u, 0.3, [[0.001, 12.1], [0.13, 12.25], [0.001, 12.45]], seg(8)); }
        B.box2(cu + s * 4.8 - 0.35, 13.4, 0, cu + s * 4.8 + 0.35, 13.9, 0.14, { skip: ['nz'] });   // ô vuông nổi 2 góc dưới
      }
      B.sweep([[ax0, -1.2], [ax0, 0], [ax1, 0], [ax1, -1.2]], PROFILE.cornice(0.95), { y: Y.shoulder - 0.42, side: 1 });
      pediment(B, ax0 + 0.2, ax1 - 0.2, Y.shoulder, 0.05, { rise: Y.peak - Y.shoulder - 0.25, depth: 1.25, cornice: 0.42, color: C.trim, tympanum: C.wall });
      B.pop();
    }
    // phào đỉnh + đai sàn + bệ quanh tháp: mặt hông trái → mặt tháp (dừng ở vòm) / (sau vòm) → hông phải
    {
      const u = [FR[0] - FL[0], FR[1] - FL[1]], Lf = Math.hypot(u[0], u[1]); u[0] /= Lf; u[1] /= Lf;
      const fu = (t) => [FL[0] + u[0] * t, FL[1] + u[1] * t];
      const gapA = Lf / 2 - Y.archR - Y.archW - 0.05, gapB = Lf / 2 + Y.archR + Y.archW + 0.05;
      const left = [PLb, FL, fu(gapA)], right = [fu(gapB), FR, PRb];
      B.mat('stucco').color(C.trim);
      for (const P of [left, right]) {
        B.sweep(P, PROFILE.cornice(1.05), { y: Y.corn, side: 1 });
        B.sweep(P, PROFILE.band(1.3), { y: Y.band, side: 1 });
        B.color(C.plinth); B.sweep(P, PROFILE.plinth(1.25), { y: Y.base, side: 1 }); B.color(C.trim);
      }
      // tường chắn mái tháp (2 gian bên + hông): ô lõm + gờ trắng; khối trụ nổi ở góc
      const para = (p0, p1, cornerA, cornerB) => {
        B.push(); const Lw = B.onWall(p0, p1);
        B.mat('stucco').color(C.wall); B.box2(0, Y.cornTop - 0.05, -0.45, Lw, Y.pavPara - 0.15, 0, { skip: ['bottom'] });
        B.mat('stucco').color(C.trim); B.box2(-0.05, Y.pavPara - 0.18, -0.55, Lw + 0.05, Y.pavPara, 0.1, { skip: [] });
        if (Lw > 2.6) { B.mat('flat').color(0xd9bf84); rectZ(B, 0.9, Y.cornTop + 0.45, Lw - 0.9, Y.pavPara - 0.55, 0.01); }
        B.mat('stucco').color(C.wall);
        if (cornerA) B.box2(0, Y.cornTop - 0.05, -0.6, 1.25, Y.pavPara + 0.55, 0.12, { skip: ['bottom'] });
        if (cornerB) B.box2(Lw - 1.25, Y.cornTop - 0.05, -0.6, Lw, Y.pavPara + 0.55, 0.12, { skip: ['bottom'] });
        if (cornerA || cornerB) { B.mat('stucco').color(C.trim); if (cornerA) B.box2(-0.06, Y.pavPara + 0.55, -0.66, 1.31, Y.pavPara + 0.7, 0.18); if (cornerB) B.box2(Lw - 1.31, Y.pavPara + 0.55, -0.66, Lw + 0.06, Y.pavPara + 0.7, 0.18); }
        B.pop();
      };
      para(PLb, FL, false, true); para(FL, fu(Lf / 2 - 5.5), true, false); para(fu(Lf / 2 + 5.5), FR, false, true); para(FR, PRb, true, false);
      // mái bằng tháp + mái sẫm sau trán tường (pano_220: mái dốc đá sẫm viền trắng sau đầu hồi)
      B.mat('flat').color(C.flatRoof); B.flatPoly([FL, FR, PRb, Q, PLb].slice().reverse(), Y.pavRoof);
      const cx = (FL[0] + FR[0]) / 2, cz = (FL[1] + FR[1]) / 2;
      B.push().translate(cx, 0, cz);
      const r = mansard2(B, -4.7, -9.2, 4.7, -1.1, Y.pavRoof, { lowerH: 2.7, inset: 0.75, upperPitch: 0.42, over: 0.05 });
      inf.towerRoof = +r.top.toFixed(2);
      B.pop();
      // bậc cửa chính (3 bậc)
      B.push(); B.onWall(FL, FR); steps(B, Lf / 2, 0, 0.25, 7.6, 3, { rise: 0.15, tread: 0.34, color: C.stepC, matKey: 'stucco' }); B.pop();
      // tường sau tháp (phía sân)
      for (const [p0, p1] of [[Q, PLb], [PRb, Q]]) { B.push(); const Lw = B.onWall(p0, p1); B.mat('stucco').color(C.wallIn); B.wall(Lw, Y.base, Y.pavPara, []); B.pop(); }
    }

    // ======================= 2 CÁNH 2 TẦNG =======================
    // khung cánh: gốc O, trục x dọc phố (t), +z = ra phố. pavAt: đầu x = 0 ('start') hay x = Lr ('end') giáp tháp.
    const wing = (O, t, Lr, pavAt, seed) => {
      B.push().translate(O[0], 0, O[1]).rotateY(Math.atan2(-t[1], t[0]));
      const xa = pavAt === 'start' ? 3 : 0, xb = pavAt === 'start' ? Lr : Lr - 3, Lf = xb - xa;   // mặt có gian (3 m đầu chui vào tháp)
      const nb = Math.max(2, Math.round(Lf / 5.8)), p = Lf / nb, D2 = DEPTH;
      // --- mặt phố: trệt tường GẠCH giữa trụ vàng + vòm lớn; lầu vữa vàng + ô gạch lõm 3 cửa chớp; trụ áp trắng ---
      B.push(); B.onWall([xa, 0], [xb, 0]);
      const arches = [];
      for (let i = 0; i < nb; i++) { const c = (i + 0.5) * p, w = Math.min(4.4, p - 1.5); arches.push({ u0: c - w / 2, u1: c + w / 2, v0: 0.25, v1: 6.7, arch: 'semi', cap: false, depth: 0.45 }); }
      B.mat('brick').color(C.brick); B.wall(Lf, Y.base, Y.band, arches, { depth: 0.45 });
      arches.forEach((h, i) => {
        windowUnit(B, h.u0, h.v0, h.u1 - h.u0, h.v1 - h.v0, { arch: 'semi', depth: 0.45, kind: 'casement', frame: 0.32, keystone: true, sill: false, frameColor: C.trim, glassColor: C.glassG, seed: seed + i });
        if (HI) { B.mat('flat').color(C.green); const um = (h.u0 + h.u1) / 2, vs = h.v1 - (h.u1 - h.u0) / 2; rectZ(B, h.u0 + 0.05, vs - 0.06, h.u1 - 0.05, vs + 0.06, -0.37); rectZ(B, um - 0.05, h.v0, um + 0.05, h.v1 - 0.05, -0.37); }
      });
      for (let i = 0; i <= nb; i++) { const u = i * p, a = Math.max(0, u - 0.65), b = Math.min(Lf, u + 0.65); pierRust(B, a, b, Y.base, Y.band - 0.02); }
      // lầu: tường vàng, ô lõm gạch mỗi gian (lỗ không nắp) — trong ô: tường gạch lùi 0,12 với 3 cửa chớp
      const recess = []; for (let i = 0; i < nb; i++) { const c = (i + 0.5) * p, w = Math.min(3.9, p - 1.6); recess.push({ u0: c - w / 2, u1: c + w / 2, v0: Y.win0 - 0.15, v1: Y.win1 + 0.15, cap: false, depth: 0.12 }); }
      B.mat('stucco').color(C.wall); B.wall(Lf, Y.band, Y.cornTop, recess, { depth: 0.12 });
      recess.forEach((h) => {
        B.push().translate(h.u0, 0, -0.12);
        const w = h.u1 - h.u0, ww = 0.82, gap = (w - 3 * ww) / 4, win = [0, 1, 2].map((j) => ({ u0: gap + j * (ww + gap), u1: gap + j * (ww + gap) + ww, v0: Y.win0, v1: Y.win1, cap: false, depth: 0.25 }));
        B.mat('brick').color(C.brick); B.wall(w, h.v0, h.v1, win, { depth: 0.25 });
        for (const q of win) { shutter(B, q.u0, q.v0, q.u1, q.v1, -0.22); B.mat('stucco').color(C.trim); B.box2(q.u0 - 0.06, q.v0 - 0.1, 0, q.u1 + 0.06, q.v0, 0.12, { skip: ['nz'] }); }
        B.pop();
      });
      for (let i = 0; i <= nb; i++) { const u = Math.min(Lf - 0.4, Math.max(0.4, i * p)); pilasterW(B, u); }
      if (HI) {   // con sơn dưới phào
        B.mat('stucco').color(C.trim);
        for (let u = 0.5; u < Lf - 0.3; u += 0.75) B.box2(u - 0.07, Y.corn - 0.16, 0, u + 0.07, Y.corn + 0.02, 0.32, { skip: ['nz'] });
      }
      // tường chắn thấp + bệ trụ ở mỗi trụ áp
      B.mat('stucco').color(C.wall); B.box2(0, Y.cornTop - 0.05, -0.55, Lf, Y.para, -0.15, { skip: ['bottom'] });
      B.mat('stucco').color(C.trim); B.box2(-0.02, Y.para, -0.6, Lf + 0.02, Y.para + 0.1, -0.1);
      for (let i = 0; i <= nb; i++) { const u = Math.min(Lf - 0.45, Math.max(0.45, i * p)); B.box2(u - 0.42, Y.cornTop - 0.05, -0.65, u + 0.42, Y.para + 0.42, -0.05, { skip: ['bottom'] }); }
      B.pop();
      // --- đầu cánh (xa tháp) + mặt sân trong ---
      const xFar = pavAt === 'start' ? Lr : 0;
      const endP = pavAt === 'start' ? [[Lr, 0], [Lr, -D2]] : [[0, -D2], [0, 0]];
      B.push(); { const Lw = B.onWall(endP[0], endP[1]); const hs = [3.4, Lw - 3.4].flatMap((c) => [{ u0: c - 0.7, u1: c + 0.7, v0: 1.2, v1: 4.6, arch: 'seg', rise: 0.25 }, { u0: c - 0.6, u1: c + 0.6, v0: Y.win0, v1: Y.win1 }]);
        B.mat('stucco').color(C.wall); B.wall(Lw, Y.base, Y.cornTop, hs, { depth: 0.3 });
        hs.forEach((h, i) => windowUnit(B, h.u0, h.v0, h.u1 - h.u0, h.v1 - h.v0, { arch: h.arch || false, rise: h.rise, depth: 0.3, kind: 'casement', frame: 0.16, frameColor: C.trim, glassColor: C.glass, shutterColor: C.green, seed: seed + 40 + i }));
        pierRust(B, 0, 1.0, Y.base, Y.band - 0.02); pierRust(B, Lw - 1.0, Lw, Y.base, Y.band - 0.02);
        B.mat('stucco').color(C.wall); B.box2(0, Y.cornTop - 0.05, -0.55, Lw, Y.para, -0.15, { skip: ['bottom'] });
      } B.pop();
      // mặt sân trong (lùi khỏi tháp 3 m — phần trong tháp bị che)
      const yIn = pavAt === 'start' ? [[Lr, -D2], [0, -D2]] : [[Lr, -D2], [0, -D2]];
      B.push(); { const Lw = B.onWall(yIn[0], yIn[1]), pitch = HI ? 3.6 : 4.8, n = Math.max(1, Math.floor((Lw - 2) / pitch)), hs = [];
        for (let i = 0; i < n; i++) { const c = 1 + (i + 0.5) * (Lw - 2) / n; hs.push({ u0: c - 0.7, u1: c + 0.7, v0: 1.1, v1: 4.4, arch: 'seg', rise: 0.25 }, { u0: c - 0.6, u1: c + 0.6, v0: Y.win0, v1: Y.win1 }); }
        B.mat('stucco').color(C.wallIn); B.wall(Lw, Y.base, Y.cornTop, hs, { depth: 0.25 });
        hs.forEach((h, i) => windowUnit(B, h.u0, h.v0, h.u1 - h.u0, h.v1 - h.v0, { arch: h.arch || false, rise: h.rise, depth: 0.25, kind: 'casement', frame: 0.14, sill: !!HI, frameColor: C.trim, glassColor: C.glass, shutterColor: C.green, seed: seed + 60 + i }));
        B.mat('stucco').color(C.wallIn); B.box2(0, Y.cornTop - 0.05, -0.55, Lw, Y.para, -0.15, { skip: ['bottom'] });
      } B.pop();
      // phào/đai/bệ chạy quanh 3 mặt lộ (mặt phố → đầu cánh → sân trong)
      const ring = pavAt === 'start' ? [[xa, 0], [Lr, 0], [Lr, -D2], [0, -D2]] : [[Lr, -D2], [0, -D2], [0, 0], [xb, 0]];
      B.mat('stucco').color(C.trim);
      B.sweep(ring, PROFILE.cornice(1.05), { y: Y.corn, side: 1 });
      B.sweep(ring, PROFILE.band(1.3), { y: Y.band, side: 1 });
      if (HI) B.sweep(ring, PROFILE.band(0.7), { y: Y.win0 - 0.42, side: 1 });   // đai bậu lầu
      B.color(C.plinth); B.sweep(ring, PROFILE.plinth(1.25), { y: Y.base, side: 1 });
      // mái mansard (dốc dưới sáng + cửa mái phía phố, dốc trên sẫm); hồi phía tháp chui vào khối tháp
      mansard2(B, 0, -D2, Lr, 0, Y.roof, { lowerH: 2.3, inset: 1.5, upperPitch: 0.22, over: 0.15, dormers: HI ? nb * 2 - 1 : nb });
      B.pop();
      void xFar;
      return { bays: nb, pitch: +p.toFixed(2) };
    };
    // cánh NTP (+X): gốc ở mép cánh lùi PROUD, bắt đầu 3 m trong hông tháp, dài tới E
    const s0R = sP - 3, OR = at(dr, nr, s0R, PROUD);
    inf.ntp = wing(OR, dr, sEndR + NTP_EXT - s0R, 'start', 100);
    // cánh HVT (−X): gốc ở đầu xa D, trục x hướng về tháp
    const OL = at(dl, nl, sEndL, PROUD);
    inf.hvt = wing(OL, [-dl[0], -dl[1]], sEndL - s0R, 'end', 200);
    // gờ nối mặt hông tháp ↔ mặt cánh (tháp nhô PROUD)
    for (const [d, n] of [[dl, nl], [dr, nr]]) {
      const p0 = at(d, n, sP, 0), p1 = at(d, n, sP, PROUD);
      B.push(); const Lw = B.onWall(d === dl ? p1 : p0, d === dl ? p0 : p1); B.mat('stucco').color(C.wall); B.box2(0, Y.base, -0.3, Lw, Y.pavPara - 0.15, 0, { skip: ['bottom'] }); B.pop();
    }

    // ======================= SÂN TRONG + TƯỜNG SAU =======================
    const PLf = PW.map(([x, z]) => k.toLocal(x, z));
    B.mat('flat').color(C.paving); B.flatPoly(PLf.slice(), 0.04);
    {
      const n = PLf.length; let chain = [], i = iD;
      const fwd = (() => { let j = iD; while (j !== iE) { j = (j + 1) % n; if (j === iA || j === iB) return false; } return true; })();
      for (;;) { chain.push(PLf[i]); if (i === iE) break; i = fwd ? (i + 1) % n : (i - 1 + n) % n; }
      // tường rào sau xây 3 m (vệ tinh: dải sáng mép sau) — trên mép OSM sau lùi 0,2
      for (let j = 0; j < chain.length - 1; j++) {
        const a = chain[j], b = chain[j + 1], Ls = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Ls < 0.5) continue;
        const ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        B.mat('stucco').color(C.wallIn); B.box(mx, 1.3, mz, Ls + 0.3, 3.4, 0.35, { ry, skip: ['bottom'] });
        B.color(C.trim); B.box(mx, 3.05, mz, Ls + 0.4, 0.12, 0.5, { ry, skip: ['bottom'] });
      }
      // va chạm tường sau (vòng mỏng theo chuỗi)
      for (let j = 0; j < chain.length - 1; j++) {
        const a = chain[j], b = chain[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], Ls = Math.hypot(dx, dz); if (Ls < 0.5) continue;
        const ox = -dz / Ls * 0.2, oz = dx / Ls * 0.2;
        k.solid([[a[0] - ox, a[1] - oz], [b[0] - ox, b[1] - oz], [b[0] + ox, b[1] + oz], [a[0] + ox, a[1] + oz]], 3.2);
      }
    }

    // ======================= VA CHẠM =======================
    k.solid([FL, FR, PRb, Q, PLb], Y.pavPara);
    const wingRing = (d, n, sa0, sa1) => [at(d, n, sa0, PROUD), at(d, n, sa1, PROUD), at(d, n, sa1, PROUD + DEPTH), at(d, n, sa0, PROUD + DEPTH)];
    k.solid(wingRing(dl, nl, s0R, sEndL), Y.para);
    k.solid(wingRing(dr, nr, s0R, sEndR + NTP_EXT), Y.para);
    inf.entrance = { point: k.toWorld(0, -zF), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }; // LMSIGN1: corner tower portal
    return inf;
  },
};
