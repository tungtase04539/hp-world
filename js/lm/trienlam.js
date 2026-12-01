// js/lm/trienlam.js — TRUNG TÂM TRIỂN LÃM VÀ MỸ THUẬT THÀNH PHỐ (LMPROC, 22/10/2026). Tự dựng thủ tục — thay hộp dự phòng
// buildTrienLam (57 × 10 × 9,5 m, mặt tiền sơn phẳng). Không dùng ảnh/mô hình ngoài: hình học + canvas tự vẽ.
//
// SỐ ĐO (nguồn: footprint OSM way 240463140 = LM_POLY.trienlam 57,4 × 10,0 m, trục dài 168°, mặt tiền nhìn ĐÔNG ra quảng trường
// tượng Lê Chân; tỉ lệ đứng đo trên ảnh pano đối chiếu nội bộ 037 h270 (gần chính diện), 427 h315 (góc đông-nam), 002 h225 (góc
// đông-bắc), 421 h225, 036 h000 — thước = nhịp cột 3,16 m):
//   • kiểu "cổ điển giản lược" 2 tầng, mái bằng tấm đua mỏng; cao tới mặt mái ≈ 9,2 m (+ chữ thép trên mái ≈ 11 m)
//   • mặt tiền ĐÔNG: 16 nhịp trụ vuông khổng lồ (trụ 0,85 m) chạy suốt 2 tầng tới dầm diềm; hành lang lõm sâu 2 m phía sau;
//     mỗi nhịp: lan can đặc trắng ban công tầng 2 (4,0–5,2 m) + lan can thấp tầng trệt, cửa sổ/cửa đi kính trên tường trong;
//     nhịp thứ 6 từ nam = lối vào: ô văng xám ~3 m + màn lam đứng phía trên + cửa xám
//   • dầm diềm 7,2–8,8 m với các nhóm 3 lỗ thông gió nhỏ mỗi nhịp; tấm mái đua 0,75 m, mép trắng
//   • 2 nhịp đầu hồi mặt tiền ĐẶC (≈ 3,4 m) mỗi nhịp 1 phù điêu đứng hẹp; 2 tường hồi bắc/nam gần như trơn, mỗi tường 1 phù điêu
//     lớn trắng xám (nam: lệch về phía đông, cửa sổ + máy lạnh phía tây; bắc: sát góc đông-bắc, cửa cuốn thép phía tây)
//   • phù điêu: TỰ SÁNG TÁC thủ tục (trường độ cao SDF: thiếu nữ áo dài cầm cành phượng + sóng + mặt trời / thuyền buồm + chim
//     hải âu / dây hoa phượng) — KHÔNG sao chép phù điêu thật (chỉ giữ VỊ TRÍ + KHỔ + sắc trắng xám)
//   • chữ khung thép xanh dọc mép mái: tên CÔNG KHAI chính thức của công trình (quy tắc biển hiệu §1 — chỉ tên công trình công)
//   • màu: vữa kem #e8dcb6, chi tiết trắng #f1eee4, phù điêu #d6d7d2, ô văng/cửa xám
// HIỆU NĂNG: material stucco + glass + stone + louvre (gộp freezeStatic theo ô) + 1 biển chữ (cutout riêng) + flat (≈ 0 call)
// = 5 call; TIER 3 ≈ 21 k tam giác (phù điêu lưới 9 cm), TIER 1 ≈ 7 k (lưới 20 cm, bỏ panô/giằng). Không JS mỗi khung.
import * as THREE from 'three';
import { LITE } from '../device.js';
import { windowUnit, PROFILE, HI, lod, rgb } from './kit.js';

// ---- màu (sRGB) ----
const C = {
  wall: 0xecd9a4, pier: 0xeedcaa, trim: 0xf3eedf, frieze: 0xf0e4c0, relief: 0xf2f2ee, reliefBg: 0xb9bbb8, soffit: 0xdcd5c2,
  plinth: 0xb9b2a2, grey: 0x9a9d9c, steel: 0x4c5258, frame: 0xf2efe6, glass: 0x7f939b, door: 0x8a8f91, ac: 0xd9dbd8, pave: 0xb3aea3,
};
const TEXT = 'TRUNG TÂM TRIỂN LÃM VÀ MỸ THUẬT THÀNH PHỐ';   // đúng chữ trên mái công trình (tên công khai chính thức)

// ---------------------------------------------------------------------------------------------------------------
// SDF 2D (toạ độ panel, mét) cho phù điêu
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
const sdEll = (x, y, cx, cy, rx, ry) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
function sdSeg(x, y, ax, ay, bx, by, ra, rb = ra) {
  const dx = bx - ax, dy = by - ay, t = cl(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1);
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) - (ra + (rb - ra) * t);
}
function sdPoly(x, y, P) {   // đa giác bất kỳ (iq)
  let d = (x - P[0][0]) ** 2 + (y - P[0][1]) ** 2, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1];
    const t = cl((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
// khối nổi: cao h, mép bo tròn rộng soft (mặt cắt 1/4 elip — gờ mềm như vữa đắp)
const bump = (d, h, soft = 0.12) => (d >= 0 ? 0 : h * Math.sqrt(1 - (1 - cl(-d / soft, 0, 1)) ** 2));
// rãnh khắc (nếp áo, gân buồm): sâu dep, rộng w
const groove = (d, dep, w = 0.04) => (Math.abs(d) >= w ? 0 : -dep * (1 - Math.abs(d) / w));

// CẢNH PHÙ ĐIÊU — mỗi hàm trả H(x,y) mét (≥ 0 nổi, < 0 khắc). Tự sáng tác, chủ đề "nghệ thuật — thành phố cảng — hoa phượng".
function waves(x, y, y0, n, amp = 0.09, gap = 0.28, k = 2.4, h = 0.06) {
  let v = 0;
  for (let i = 0; i < n; i++) { const yc = y0 + i * gap + amp * Math.sin(x * k + i * 1.7); v = Math.max(v, bump(Math.abs(y - yc) - 0.06, h, 0.06)); }
  return v;
}
function sunRays(x, y, cx, cy, r, nr = 12, h = 0.05) {
  let v = bump(sdCircle(x, y, cx, cy, r), h, 0.14);
  const a = Math.atan2(y - cy, x - cx), aa = Math.round(a / (2 * Math.PI / nr)) * (2 * Math.PI / nr);
  const r0 = r * 1.28, r1 = r * 1.95, ax = cx + Math.cos(aa) * r0, ay = cy + Math.sin(aa) * r0, bx = cx + Math.cos(aa) * r1, by = cy + Math.sin(aa) * r1;
  return Math.max(v, bump(sdSeg(x, y, ax, ay, bx, by, 0.045, 0.02), h * 0.7, 0.04));
}
function flower(x, y, cx, cy, s = 1, h = 0.09) {   // hoa phượng cách điệu 5 cánh
  let v = 0;
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; v = Math.max(v, bump(sdEll(x, y, cx + Math.cos(a) * 0.11 * s, cy + Math.sin(a) * 0.11 * s, 0.085 * s, 0.085 * s), h, 0.05)); }
  return Math.max(v, bump(sdCircle(x, y, cx, cy, 0.05 * s), h * 1.25, 0.03));
}
// NAM (4,2 × 6,4): thiếu nữ áo dài giơ cành phượng, cuộn giấy bên hông; mặt trời góc phải, chim bồ câu, sóng dưới chân
function sceneSouth(x, y) {
  let v = waves(x, y, 0.32, 3);
  v = Math.max(v, sunRays(x, y, 3.15, 5.35, 0.38));
  // chim (2 nét cong chữ V)
  for (const [bx, by, s] of [[0.75, 5.7, 1], [1.15, 5.95, 0.8]]) v = Math.max(v, bump(sdSeg(x, y, bx - 0.28 * s, by + 0.1 * s, bx, by, 0.035, 0.05), 0.05, 0.04), bump(sdSeg(x, y, bx, by, bx + 0.26 * s, by + 0.14 * s, 0.05, 0.03), 0.05, 0.04));
  // thân người
  const fig = [
    bump(sdEll(x, y, 1.85, 5.12, 0.29, 0.36), 0.17, 0.16),                       // đầu
    bump(sdEll(x, y, 1.63, 5.25, 0.24, 0.3), 0.13, 0.12),                        // tóc búi
    bump(sdSeg(x, y, 1.6, 5.05, 1.42, 4.35, 0.14, 0.07), 0.11, 0.08),            // tóc xoã
    bump(sdSeg(x, y, 1.86, 4.82, 1.87, 4.58, 0.1), 0.12, 0.06),                  // cổ
    bump(sdSeg(x, y, 1.86, 4.36, 1.92, 3.5, 0.42, 0.34), 0.17, 0.2),             // thân
    bump(sdPoly(x, y, [[1.5, 3.55], [2.3, 3.55], [2.9, 0.85], [0.95, 0.85]]), 0.14, 0.24),   // tà áo dài
    bump(sdEll(x, y, 1.92, 0.92, 1.0, 0.13), 0.1, 0.08),                         // gấu áo
    bump(sdSeg(x, y, 2.18, 4.42, 2.6, 4.88, 0.13, 0.11), 0.15, 0.09),            // tay giơ: cánh tay
    bump(sdSeg(x, y, 2.6, 4.88, 2.86, 5.5, 0.11, 0.09), 0.15, 0.08),             //   cẳng tay
    bump(sdSeg(x, y, 1.56, 4.38, 1.3, 3.82, 0.12, 0.1), 0.14, 0.08),             // tay kia
    bump(sdSeg(x, y, 1.3, 3.82, 1.66, 3.46, 0.1, 0.09), 0.15, 0.07),
    bump(sdSeg(x, y, 1.12, 3.58, 2.02, 3.24, 0.09), 0.2, 0.06),                  // cuộn giấy
  ];
  for (const f of fig) v = Math.max(v, f);
  // cành phượng từ tay giơ vươn sang phải-trên + chùm hoa
  v = Math.max(v, bump(sdSeg(x, y, 2.86, 5.5, 3.25, 5.88, 0.045), 0.1, 0.04), bump(sdSeg(x, y, 3.25, 5.88, 3.75, 5.82, 0.035), 0.1, 0.03), bump(sdSeg(x, y, 3.0, 5.65, 2.95, 6.05, 0.03), 0.1, 0.03));
  for (const [fx, fy, s] of [[2.92, 5.68, 1], [3.18, 5.98, 0.9], [3.45, 5.78, 1], [3.72, 5.95, 0.8], [2.98, 6.08, 0.8], [3.62, 5.62, 0.75]]) v = Math.max(v, flower(x, y, fx, fy, s, 0.11));
  // nếp áo (rãnh) + đường eo
  for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; v += groove(sdSeg(x, y, 1.62 + t * 0.56, 3.45, 1.12 + t * 1.6, 1.0, 0), 0.04, 0.035) * (v > 0.05 ? 1 : 0); }
  v += groove(sdSeg(x, y, 1.55, 3.62, 2.25, 3.62, 0), 0.03, 0.03) * (v > 0.05 ? 1 : 0);
  return v;
}
// BẮC (4,0 × 5,6): thuyền buồm trên sóng, mặt trời trái, hải âu
function sceneNorth(x, y) {
  let v = waves(x, y, 0.3, 3, 0.1, 0.26, 2.1);
  v = Math.max(v, sunRays(x, y, 0.95, 4.4, 0.45, 14));
  v = Math.max(v, bump(sdPoly(x, y, [[0.75, 1.62], [3.3, 1.62], [2.95, 1.08], [1.08, 1.08]]), 0.15, 0.12));   // thân thuyền
  v = Math.max(v, bump(sdSeg(x, y, 2.05, 1.6, 2.05, 4.3, 0.05), 0.13, 0.04));                                 // cột buồm
  let sail = bump(sdPoly(x, y, [[2.13, 4.15], [2.13, 1.78], [3.3, 1.78]]), 0.11, 0.14);
  sail = Math.max(sail, bump(sdPoly(x, y, [[1.97, 3.85], [1.97, 1.78], [0.98, 1.78]]), 0.09, 0.12));
  for (let i = 1; i < 5; i++) sail += groove(y - (1.78 + i * 0.47), 0.03, 0.025) * (sail > 0.03 ? 1 : 0);   // gân buồm
  v = Math.max(v, sail);
  for (const [bx, by, s] of [[2.85, 4.75, 1], [3.35, 4.42, 0.8], [2.55, 5.12, 0.7]]) v = Math.max(v, bump(sdSeg(x, y, bx - 0.3 * s, by + 0.12 * s, bx, by, 0.035, 0.05), 0.05, 0.04), bump(sdSeg(x, y, bx, by, bx + 0.3 * s, by + 0.12 * s, 0.05, 0.035), 0.05, 0.04));
  return v;
}
// NHỊP ĐẦU HỒI MẶT TIỀN (1,5 × 5,0): dây hoa phượng uốn lên, mặt trời nhỏ trên đỉnh, sóng dưới chân; seed đổi pha
function sceneVine(seed) {
  return (x, y) => {
    let v = waves(x, y, 0.2, 2, 0.06, 0.24, 4.2, 0.05);
    v = Math.max(v, sunRays(x, y, 0.68, 4.45, 0.22, 10, 0.05));
    const sx = (yy) => 0.68 + 0.24 * Math.sin(yy * 1.7 + seed);
    for (let i = 0; i < 12; i++) { const y0 = 0.75 + i * 0.27, y1 = y0 + 0.27; v = Math.max(v, bump(sdSeg(x, y, sx(y0), y0, sx(y1), y1, 0.04), 0.09, 0.04)); }
    for (let i = 0; i < 5; i++) {
      const fy = 1.0 + i * 0.62, side = (i + (seed > 1 ? 1 : 0)) % 2 ? 1 : -1, fx = sx(fy) + side * 0.26;
      v = Math.max(v, flower(x, y, fx, fy + 0.08, 0.9, 0.1), bump(sdEll(x, y, sx(fy) + side * 0.12, fy - 0.08, 0.16, 0.06), 0.07, 0.05));
    }
    return v;
  };
}

// PHÙ ĐIÊU: trường độ cao (lưới cell m) trên khung tường hiện tại (onWall: x = u, y = v, z = ra ngoài). Tấm nền nhô base m,
// viền khung nổi 'frame' m; màu nướng theo hốc (thấp hơn trung bình lân cận ⇒ tối) — đọc được khối cả khi trời râm.
// Ghi thẳng vào bộ đệm của Builder (đỉnh chung + pháp tuyến mịn = mặt đắp vữa tròn trịa, không lộ mặt phẳng).
function relief(B, u0, v0, w, h, H, { cell = 0.09, base = 0.06, frame = 0.14, color = C.relief, ground = C.reliefBg, gain = 1.4 } = {}) {
  const nu = Math.max(6, Math.round(w / cell)), nv = Math.max(6, Math.round(h / cell)), du = w / nu, dv = h / nv;
  B.mat('stucco').color(ground);
  // má tấm (từ mặt tường ra mặt nền)
  B.quad([u0, v0, 0], [u0 + w, v0, 0], [u0 + w, v0, base], [u0, v0, base]);
  B.quad([u0 + w, v0 + h, 0], [u0, v0 + h, 0], [u0, v0 + h, base], [u0 + w, v0 + h, base]);
  B.quad([u0, v0 + h, 0], [u0, v0, 0], [u0, v0, base], [u0, v0 + h, base]);
  B.quad([u0 + w, v0, 0], [u0 + w, v0 + h, 0], [u0 + w, v0 + h, base], [u0 + w, v0, base]);
  // lưới độ cao
  const Z = new Float32Array((nu + 1) * (nv + 1)), id = (i, j) => j * (nu + 1) + i;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const x = i * du, y = j * dv, e = Math.min(x, y, w - x, h - y);
    let z = 0;
    if (e < 0.02) z = 0;                                                       // mép = mặt nền (khớp má tấm)
    else if (e < frame) z = 0.05 * Math.sin(Math.PI * Math.min(1, (e - 0.02) / (frame - 0.02)));   // viền khung gờ tròn
    else z = Math.max(-0.04, gain * H(x - frame, y - frame));
    Z[id(i, j)] = z;
  }
  const b = B._buf(), i0 = b.p.length / 3, tile = 4, c0 = rgb(color), cg = rgb(ground);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const z = Z[id(i, j)];
    const zl = Z[id(Math.max(0, i - 1), j)], zr = Z[id(Math.min(nu, i + 1), j)], zd = Z[id(i, Math.max(0, j - 1))], zu = Z[id(i, Math.min(nv, j + 1))];
    const nx = -(zr - zl) / (du * (Math.min(nu, i + 1) - Math.max(0, i - 1))), ny = -(zu - zd) / (dv * (Math.min(nv, j + 1) - Math.max(0, j - 1)));
    const p = B._tp([u0 + i * du, v0 + j * dv, base + z]), n = B._tn([nx, ny, 1]);
    // hốc: thấp hơn trung bình 4 lân cận ⇒ tối; nền phẳng hơi tối hơn khối nổi (bóng nướng nhẹ)
    // màu: nền tấm xám (cg) → khối nổi trắng (c0) theo độ cao; hốc tối, gờ sáng
    const cav = cl(((zl + zr + zd + zu) / 4 - z) / 0.025, -1, 1), t = cl(z / 0.1, 0, 1), f = (1 - 0.16 * Math.max(0, cav)) * (1 + 0.05 * Math.max(0, -cav));
    b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]); b.c.push((cg[0] + (c0[0] - cg[0]) * t) * f, (cg[1] + (c0[1] - cg[1]) * t) * f, (cg[2] + (c0[2] - cg[2]) * t) * f);
    b.u.push((u0 + i * du) / tile, (v0 + j * dv) / tile);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = i0 + id(i, j), bb = i0 + id(i + 1, j), c = i0 + id(i + 1, j + 1), d = i0 + id(i, j + 1);
    b.i.push(a, bb, c, a, c, d);
  }
  B.tris += nu * nv * 2;
  return B;
}

// CHỮ KHUNG THÉP: canvas trong suốt, chữ xanh viền sáng, giãn đều đủ chiều dài; cutout (alphaTest) 2 mặt — 1 draw call
let _signMat = null;
function letterMaterial() {
  if (_signMat) return _signMat;
  const q = LITE ? 0.5 : 1, W = Math.round(4096 * q), Hh = Math.round(128 * q);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, W, Hh);
  // chữ hoa đậm không chân (ảnh 037/421), khoảng chữ bình thường, giãn NGANG cho vừa chiều dài khung (chữ thật trên mái rộng bản ~ bằng cao)
  // dấu tiếng Việt CHỒNG (Ể, Ố, Ậ): đo hộp chữ thật rồi co cỡ chữ cho dấu trên + dấu nặng dưới nằm trọn trong canvas
  const FAM = 'Arial, "Helvetica Neue", sans-serif';
  let fs = Math.round(Hh * 0.8);
  g.font = `bold ${fs}px ${FAM}`; g.textBaseline = 'alphabetic';
  let m = g.measureText(TEXT), asc = m.actualBoundingBoxAscent || fs * 0.95, dsc = m.actualBoundingBoxDescent || fs * 0.2;
  fs = Math.floor(fs * Math.min(1, (Hh * 0.94) / (asc + dsc))); g.font = `bold ${fs}px ${FAM}`;
  m = g.measureText(TEXT); asc = m.actualBoundingBoxAscent || fs * 0.95; dsc = m.actualBoundingBoxDescent || fs * 0.2;
  const tw = m.width, sx = (W * 0.99) / Math.max(1, tw);
  g.save(); g.translate(W * 0.005, Hh * 0.03 + asc + Math.max(0, (Hh * 0.94 - asc - dsc) / 2)); g.scale(sx, 1);
  g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, Hh * 0.04) / Math.sqrt(sx);
  g.strokeStyle = '#dfe6f0'; g.strokeText(TEXT, 0, 0); g.fillStyle = '#1d3a92'; g.fillText(TEXT, 0, 0);
  g.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;
  _signMat = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
  _signMat.name = 'lm_sign_trienlam';
  return _signMat;
}

export default {
  build(k) {
    k.frameOBB();   // X dọc trục dài (+X = BẮC, phải khi đứng quảng trường nhìn vào), +Z = mặt tiền ĐÔNG
    const o = k.obb, L = o.hu * 2, D = o.hv * 2;
    const x0 = -L / 2, x1 = L / 2, zf = D / 2, zb = -D / 2;
    // ---- kích thước (m, trên cốt nền) ----
    const N = 16, E = (L - N * 3.16) / 2, xa = x0 + E, xb = x1 - E, bw = (xb - xa) / N;   // nhịp đầu hồi đặc E ≈ 3,4 m
    const LD = 2.0, zl = zf - LD;           // hành lang sâu 2 m
    const FL = 0.3;                         // nền hành lang
    const S1 = 4.0, S1t = 4.2;              // sàn tầng 2 (đáy/mặt)
    const FR0 = 7.2, FR1 = 8.8;             // dầm diềm
    const RT = 9.12, RO = 0.75;             // mặt tấm mái (tấm đua mỏng 0,32 m), đua
    const PW = 0.85;                        // bề rộng trụ
    const ENT = 5;                          // nhịp lối vào (0 = nhịp nam nhất)
    const cell = lod(0.09, 0.2);
    const B = k.builder();
    const bayC = (i) => xa + bw * (i + 0.5);

    // ===== TƯỜNG BAO (vữa kem) =====
    B.mat('stucco').color(C.wall);
    // TƯỜNG HỒI NAM (x = x0): đứng ngoài nhìn lên bắc ⇒ trái = tây (z−), phải = đông. Phù điêu lớn lệch đông; cửa sổ + máy lạnh tây
    {
      B.push(); const Lw = B.onWall([x0, zb], [x0, zf]);
      const win = { u0: 1.3, u1: 3.1, v0: 5.4, v1: 6.8 };
      B.mat('stucco').color(C.wall); B.wall(Lw, -0.4, FR1, [win], { depth: 0.25 });
      windowUnit(B, win.u0, win.v0, win.u1 - win.u0, win.v1 - win.v0, { depth: 0.25, frame: 0.1, frameColor: C.frame, glassColor: C.glass, seed: 3 });
      B.mat('stucco').color(C.trim); B.box((win.u0 + win.u1) / 2, win.v1 + 0.32, 0.3, 2.5, 0.1, 0.6);   // ô văng nhỏ trên cửa sổ
      B.mat('flat').color(C.ac); B.box((win.u0 + win.u1) / 2, 4.3, 0.17, 0.85, 0.6, 0.32);             // cục nóng máy lạnh
      relief(B, 4.8, 1.25, 4.2, 6.4, sceneSouth, { cell });
      B.pop();
    }
    // TƯỜNG HỒI BẮC (x = x1): trái = đông. Phù điêu sát góc đông-bắc; cửa cuốn thép phía tây
    {
      B.push(); const Lw = B.onWall([x1, zf], [x1, zb]);
      const door = { u0: 6.2, u1: 8.6, v0: 0, v1: 2.9 }, win = { u0: 6.6, u1: 8.2, v0: 5.4, v1: 6.8 };
      B.mat('stucco').color(C.wall); B.wall(Lw, -0.4, FR1, [door, win], { depth: 0.22 });
      B.mat('louvre').color(C.door); B.flatPolyZ([[door.u0, 0], [door.u1, 0], [door.u1, door.v1], [door.u0, door.v1]], -0.18);
      B.mat('stucco').color(C.trim); B.box((door.u0 + door.u1) / 2, door.v1 + 0.12, 0.05, door.u1 - door.u0 + 0.3, 0.24, 0.1);
      windowUnit(B, win.u0, win.v0, win.u1 - win.u0, win.v1 - win.v0, { depth: 0.22, frame: 0.1, frameColor: C.frame, glassColor: C.glass, seed: 7 });
      B.mat('flat').color(C.ac); B.box(4.9, 1.1, 0.16, 0.6, 0.9, 0.3); B.box(5.6, 0.9, 0.12, 0.45, 0.6, 0.22);   // tủ điện
      relief(B, 0.85, 1.7, 4.0, 5.6, sceneNorth, { cell });
      B.pop();
    }
    // TƯỜNG SAU (tây, z = zb): trái = bắc. 2 hàng cửa sổ theo nhịp mặt tiền
    {
      B.push(); const Lw = B.onWall([x1, zb], [x0, zb]);
      const hs = [];
      for (let i = 0; i < N; i++) { const u = x1 - bayC(i); hs.push({ u0: u - 0.7, u1: u + 0.7, v0: 1.1, v1: 2.8 }, { u0: u - 0.7, u1: u + 0.7, v0: 5.0, v1: 6.8 }); }
      B.mat('stucco').color(C.wall); B.wall(Lw, -0.4, FR1, hs, { depth: 0.25 });
      hs.forEach((q, i) => windowUnit(B, q.u0, q.v0, 1.4, q.v1 - q.v0, { depth: 0.25, frame: 0.09, frameColor: C.frame, glassColor: C.glass, sill: HI, seed: 100 + i }));
      B.pop();
      B.mat('stucco').color(C.trim); B.sweep([[x1, zb], [x0, zb]], PROFILE.band(0.9), { y: S1t, side: 1 });   // đai sàn
    }
    // chân tường (bệ) quanh 3 mặt kín
    B.mat('stucco').color(C.plinth);
    B.sweep([[x0, zf], [x0, zb], [x1, zb], [x1, zf]], PROFILE.plinth(0.55), { y: -0.05, side: -1 });

    // ===== MẶT TIỀN ĐÔNG =====
    // 2 nhịp đầu hồi đặc (hộp kín từ tường trong ra mặt trụ) + phù điêu đứng hẹp
    for (const [a, b2, seed] of [[x0, xa, 0.4], [xb, x1, 2.3]]) {
      B.mat('stucco').color(C.wall); B.box2(a, -0.4, zl, b2, FR0, zf, { skip: ['bottom', 'top', a === x0 ? 'nx' : 'px'] });
      B.push(); B.onWall([a, zf], [b2, zf]);
      relief(B, (b2 - a) / 2 - 0.78, 1.15, 1.56, 5.3, sceneVine(seed), { cell, frame: 0.1 });
      B.pop();
    }
    // tường trong hành lang (z = zl): cửa sổ trệt + cửa đi kính tầng 2; nhịp lối vào: cửa xám rộng
    {
      B.push(); const Lw = B.onWall([xa, zl], [xb, zl]);
      const hs = [], kinds = [];
      for (let i = 0; i < N; i++) {
        const u = bayC(i) - xa;
        if (i !== ENT) { hs.push({ u0: u - 0.75, u1: u + 0.75, v0: 1.0, v1: 2.95 }); kinds.push('casement'); }
        if (i !== ENT) { hs.push({ u0: u - 0.72, u1: u + 0.72, v0: S1t, v1: 6.75 }); kinds.push('casement'); }
      }
      B.mat('stucco').color(C.wall); B.wall(Lw, 0, FR0, hs, { depth: 0.22 });
      hs.forEach((q, i) => windowUnit(B, q.u0, q.v0, q.u1 - q.u0, q.v1 - q.v0, { depth: 0.22, kind: kinds[i], frame: 0.08, frameColor: C.frame, glassColor: C.glass, shutterColor: C.door, sill: kinds[i] === 'casement' && q.v0 > 0.5 && HI, seed: 200 + i }));
      B.pop();
    }
    // sàn tầng 2 (bản sàn hành lang) + trần hành lang dưới dầm diềm + nền hành lang (bậc đá)
    B.mat('stucco').color(C.soffit);
    { const cE = bayC(ENT); B.box2(xa, S1, zl, cE - 0.75, S1t, zf - 0.24); B.box2(cE + 0.75, S1, zl, xb, S1t, zf - 0.24); }   // khe lối vào thông suốt
    B.quad([xa, FR0, zf], [xb, FR0, zf], [xb, FR0, zl], [xa, FR0, zl]);   // trần (úp xuống)
    B.mat('stone').color(C.plinth); B.box2(xa, -0.4, zl, xb, FL, zf + 0.35, { skip: ['bottom'] });
    // trụ khổng lồ (15 trụ giữa; 2 trụ biên = nhịp đặc): đế + thân suốt 2 tầng tới dầm diềm
    for (let i = 1; i < N; i++) {
      const px = xa + bw * i;
      B.mat('stucco').color(C.pier); B.box2(px - PW / 2, FL, zl, px + PW / 2, FR0, zf, { skip: ['bottom', 'top', 'nz'] });
      B.color(C.plinth); B.box2(px - PW / 2 - 0.05, FL, zf - 0.6, px + PW / 2 + 0.05, FL + 0.35, zf + 0.05, { skip: ['bottom'] });
    }
    // lan can đặc trắng: ban công tầng 2 + lan can thấp tầng trệt (trừ nhịp lối vào), ô panô lõm nhẹ
    for (let i = 0; i < N; i++) {
      const c = bayC(i), hw = (bw - PW) / 2;
      const rows = i === ENT ? [] : [[S1 - 0.02, 5.2], [FL, 1.2]];
      for (const [ya, yb] of rows) {
        B.mat('stucco').color(C.trim); B.box2(c - hw, ya, zf - 0.42, c + hw, yb, zf - 0.24, { skip: ['bottom'] });
        if (HI) { B.color(0xe9e5d9); B.box2(c - hw + 0.18, ya + 0.18, zf - 0.24, c + hw - 0.18, yb - 0.16, zf - 0.22, { skip: ['bottom', 'nz'] }); }
      }
    }
    // NHỊP LỐI VÀO (ảnh 037 gần chính diện): khối ĐẶC 2 má tường phẳng mặt trụ, giữa là KHE lõm rộng 1,5 m chứa cửa thép xám,
    // ô văng xám nhỏ ở ~3 m, phía trên màn lam đứng xám nhạt suốt tới dầm diềm; bậc đá trước cửa
    {
      const c = bayC(ENT), hw = (bw - PW) / 2, SW = 0.75;
      B.mat('stucco').color(C.pier);
      for (const [a, b2] of [[c - hw - 0.01, c - SW], [c + SW, c + hw + 0.01]]) B.box2(a, FL, zl, b2, FR0, zf, { skip: ['bottom', 'top', 'nz'] });
      B.mat('stucco').color(C.grey); B.box2(c - SW - 0.12, 2.9, zl, c + SW + 0.12, 3.12, zf + 0.45);
      const zs = zf - 0.5;   // khe nông 0,5 m (ảnh: màn lam gần mặt trụ, sáng như mặt tường)
      B.color(0xd6d7d3); B.box2(c - SW, FL, zl, c + SW, FR0, zs, { skip: ['bottom', 'top', 'nz'] });   // tấm nền khe
      B.mat('louvre').color(C.door); B.quad([c - 0.62, FL, zs + 0.01], [c + 0.62, FL, zs + 0.01], [c + 0.62, 2.85, zs + 0.01], [c - 0.62, 2.85, zs + 0.01]);   // cửa thép
      B.mat('flat').color(0xc9cbc8);
      const nf = 7;
      for (let f = 0; f < nf; f++) { const fx = c - SW + 0.08 + (2 * SW - 0.16) * f / (nf - 1); B.box(fx, (3.12 + FR0) / 2, zs + 0.13, 0.06, FR0 - 3.12, 0.26); }
      B.mat('stone').color(C.plinth); B.box2(c - 1.3, -0.4, zf + 0.35, c + 1.3, FL - 0.15, zf + 0.7, { skip: ['bottom'] });
    }
    // DẦM DIỀM mặt tiền (tường có lỗ thông gió nhóm 3 mỗi nhịp)
    {
      B.push(); const Lw = B.onWall([x0, zf], [x1, zf]);
      const hs = [];
      for (let i = 0; i < N; i++) { const u = bayC(i) - x0; for (const d of [-0.55, 0, 0.55]) hs.push({ u0: u + d - 0.15, u1: u + d + 0.15, v0: 8.04, v1: 8.16, depth: 0.08 }); }
      B.mat('stucco').color(C.frieze); B.wall(Lw, FR0, FR1, hs, { depth: 0.08, capColor: 0x7a7266 });
      B.sweep([[0, 0], [Lw, 0]], [[0, 0], [0.05, 0], [0.05, 0.07], [0, 0.08]], { y: 7.55, side: 1 });   // gờ mảnh giữa dầm
      B.pop();
    }
    // TẤM MÁI ĐUA (mép trắng, đáy tối nướng) + mặt mái xám + bờ gờ thấp
    B.mat('stucco').color(C.trim);
    B.box2(x0 - RO, FR1, zb - RO, x1 + RO, RT, zf + RO, { skip: ['top'] });
    B.mat('flat').color(0x8f8c86); B.flatPoly([[x0 - RO, zb - RO], [x1 + RO, zb - RO], [x1 + RO, zf + RO], [x0 - RO, zf + RO]], RT);
    B.mat('stucco').color(C.trim);
    B.sweep([[x0 - RO + 0.08, zf + RO - 0.08], [x0 - RO + 0.08, zb - RO + 0.08], [x1 + RO - 0.08, zb - RO + 0.08], [x1 + RO - 0.08, zf + RO - 0.08]], PROFILE.coping(1.2), { y: RT, closed: true });
    if (HI) { B.mat('flat').color(0x6f6c66); B.box(x1 - 6, RT + 0.6, zb + 2.2, 2.2, 1.2, 1.6); B.box(x0 + 9, RT + 0.45, zb + 1.8, 1.4, 0.9, 1.1); }   // tum thang/bể nước trên mái (thấp, khuất)

    // Owner reference: ten red flags above the slab; solid static folds and
    // five-point stars on both faces, using the existing flat buffer.
    const flagScale=1.3;
    for(let i=0;i<10;i++) {
      const fx=x0+2+(L-4)*i/9,fy=RT+2.4*flagScale,fz=zf+.1,fw=.85*flagScale;
      B.mat('flat').color(0xb7b8ad);B.box(fx,RT+1.2*flagScale,fz,.028,2.4*flagScale,.028);
      const q=[[fx,fy,fz],[fx+fw,fy-.12*flagScale,fz+.08],[fx+fw,fy-.70*flagScale,fz+.08],[fx,fy-.58*flagScale,fz]];
      B.color(0xbc242a);B.quad(...q.map(p=>[p[0],p[1],p[2]+.002]));B.quad(...q.map(p=>[p[0],p[1],p[2]-.002]).reverse());
      const P=Array.from({length:10},(_,j)=>{const a=Math.PI/2+j*Math.PI/5,r=(j%2?.062:.16)*flagScale;return [fx+.42*flagScale+r*Math.cos(a),fy-.36*flagScale+r*Math.sin(a),fz+.08*(.42*flagScale+r*Math.cos(a))/fw+.004];});
      B.color(0xf6d65e);
      const stars=k.THREE.ShapeUtils.triangulateShape(P.map(p=>new k.THREE.Vector2(p[0],p[1])),[]);
      for(const indices of stars){const tri=indices.map(j=>P[j]);if((tri[1][0]-tri[0][0])*(tri[2][1]-tri[0][1])-(tri[1][1]-tri[0][1])*(tri[2][0]-tri[0][0])<0)tri.reverse();B.poly(tri);B.poly(tri.map(p=>[p[0],p[1],p[2]-.008]).reverse());}
    }

    // ===== CHỮ KHUNG THÉP trên mép mái =====
    const sx0 = -23.6, sx1 = 23.6, sy0 = RT + 0.32, sy1 = sy0 + 1.3, sz = zf + RO - 0.42;
    B.mat('flat').color(C.steel);
    B.box((sx0 + sx1) / 2, sy0 - 0.08, sz - 0.12, sx1 - sx0 + 0.4, 0.09, 0.09);
    B.box((sx0 + sx1) / 2, sy1 - 0.25, sz - 0.12, sx1 - sx0 + 0.4, 0.07, 0.07);
    const np = Math.round((sx1 - sx0) / 2.4);
    for (let i = 0; i <= np; i++) {
      const px = sx0 + (sx1 - sx0) * i / np;
      B.box(px, (RT + sy1) / 2 - 0.1, sz - 0.12, 0.08, sy1 - RT - 0.2, 0.08);
      if (HI && i % 2 === 0) { B.push().translate(px, (RT + sy1) / 2 - 0.15, sz - 0.62).rotateX(-0.72); B.box(0, 0, 0, 0.06, 1.55, 0.06); B.pop(); }   // giằng chéo về mái
    }
    const S = k.builder();
    S.use('sign_trienlam', letterMaterial());
    S.quad([sx0, sy0, sz], [sx1, sy0, sz], [sx1, sy1, sz], [sx0, sy1, sz], [[0, 0], [1, 0], [1, 1], [0, 1]]);

    // ===== SÂN LÁT TRƯỚC MẶT TIỀN (quảng trường thật lát đá xám tới chân nhà) =====
    {
      const ax0 = x0 - 0.5, ax1 = x1 + 0.5, az1 = zf + 6.5, nseg = 8, pts = [];
      B.mat('stone').color(C.pave);
      for (let i = 0; i < nseg; i++) {
        const xa2 = ax0 + (ax1 - ax0) * i / nseg, xb2 = ax0 + (ax1 - ax0) * (i + 1) / nseg;
        const yAt = (x, z) => { const [wx, wz] = k.toWorld(x, z); return k.ground(wx, wz) - k.F.y0 + 0.1; };
        B.quad([xa2, yAt(xa2, az1), az1], [xb2, yAt(xb2, az1), az1], [xb2, yAt(xb2, zf), zf], [xa2, yAt(xa2, zf), zf]);
        pts.push(xa2);
      }
      void pts;
    }

    // ===== VA CHẠM: cả footprint (hành lang hẹp không cho vào) =====
    k.solid([[x0, zb], [x1, zb], [x1, zf], [x0, zf]], RT);
    return { entrance: { point: k.toWorld(bayC(ENT), zf), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 1.4 }, /* LMSIGN1: recessed public door bay */ bays: N, endBay: +E.toFixed(2), L: +L.toFixed(1), D: +D.toFixed(1), storeys:2, flags:10 };
  },
};
