// js/lm/dentamky.js — ĐỀN TAM KỲ (ven hồ Tam Bạc) TỰ DỰNG (LMPROC, 22/10/2026 — thay GLB Meshy gỡ vì bản quyền).
// NGUỒN TỶ LỆ (chỉ đối chiếu nội bộ, không phát hành): footprint OSM = LM_POLY.dentamky 22,4 (B–N) × 19,9 (Đ–T) m, mặt tiền
// ĐÔNG ra quảng trường vườn hoa; vệ tinh audit/satellite/real_1 (mái ngói đỏ phủ gần kín footprint, một nóc chạy Đ–T ở giữa ⇒
// mặt bằng chữ ĐINH: tiền tế nóc B–N + hậu cung nóc Đ–T); ảnh game cũ (GLB Meshy, mp2/c1/tour) cho BỐ CỤC mặt tiền: bức
// mặt tiền đá xám kiểu nghi môn — 4 trụ biểu (2 trụ giữa cao vượt mái, đỉnh lồng đèn + tượng chim phượng; 2 trụ biên thấp),
// gian giữa cửa lớn gỗ tối đầu vòm phẳng, 2 gian bên khám vòm nền xanh vẽ tượng hộ pháp, tầng trên đai hoa văn + bảng tên
// vàng + cuốn thư, sau là mái ngói đỏ đao cong + bờ nóc lưỡng long chầu nguyệt, sư tử đá trắng chân trụ biên.
// NGUỒN GỐC (FIXER v1, phản biện bản quyền): ảnh game cũ chỉ dùng như ảnh đối chiếu NỘI BỘ để ĐỌC bố cục/kích thước của một công
// trình công cộng có thật (cùng quy chế với ảnh Google: không phát hành, không dán texture, không lấy hình học GLB); mọi hoạ tiết vẽ lại.
// VẪN CẦN đối chiếu lại bằng ảnh chủ dự án tự chụp (không pano nào trong 120 m) — mục chờ duyệt ở KNOWLEDGE §10.
// Tỷ lệ mặt tiền đo trên ảnh cũ (rộng 850 px ≙ 14,4 m): cửa 4,6 × 3,15 m, đai tầng 3,9 m, đỉnh bức 5,3 m, chân mái 6,2 m,
// nóc ~8,5 m, đỉnh trụ giữa 8,6 m (+ tượng). Hoạ tiết (hộ pháp, câu đối, cửa, phù điêu) TỰ VẼ bằng canvas — không sao chép.
// Draw call: stone + stucco + tileVN + wood + 1 atlas canvas riêng ('tk_paint') = 5 (flat gộp vào mesh màu của ô).
import * as THREE from 'three';
import { LITE } from '../device.js';
import { COL, HI, seg, rng, hash2, rgb, holePoly, vnRoof, vnRidge, steps } from './kit.js';

// ---------------------------------------------------------------------------------------------------------------
// ATLAS CANVAS 1024² (TỰ VẼ): [0..1024]×[0..256] bảng tên · [0..256]/[256..512]×[256..768] hộ pháp (2 dạng) ·
// [512..1024]×[256..768] cửa bức bàn · [0..512]×[768..1024] câu đối khắc (dải ngang, dán xoay dọc) · [512..768] phù điêu tròn ·
// [768..1024] mây cuốn (mặt cuốn thư)
const AW = 1024;
const TITLE = 'ĐỀN TAM KỲ';
let _mat = null;
function paintAtlas(g, W, H, r) {
  // --- bảng tên: nền vàng son, viền đỏ, chữ đỏ sẫm ---
  let gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#e4c46a'); gr.addColorStop(0.5, '#cfa646'); gr.addColorStop(1, '#b48a32');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#7a1e14'; g.lineWidth = 14; g.strokeRect(14, 14, 996, 228);
  g.strokeStyle = '#f2dc96'; g.lineWidth = 4; g.strokeRect(34, 34, 956, 188);
  g.fillStyle = '#7a1e14'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 150; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`;
  while (g.measureText(TITLE).width > 880 && fs > 20) { fs -= 4; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`; }
  g.fillText(TITLE, 512, 134);
  // --- 2 tượng hộ pháp (vẽ cách điệu, tự sáng tác): nền khám xanh, giáp vàng, áo đỏ, đai xanh lá, mũ kim khôi ---
  for (const [x0, face] of [[0, '#c8402c'], [256, '#f1d2b0']]) guardian(g, x0, 256, 256, 512, face, r);
  // --- cửa bức bàn gỗ: 4 cánh, mỗi cánh 3 ô pa-nô + đố, đinh đồng ---
  door(g, 512, 256, 512, 512, r);
  // --- câu đối khắc (xám): khung viền + 7 khối "chữ" cách điệu (nét khắc trừu tượng, không phải văn bản) ---
  g.fillStyle = '#d9dad6'; g.fillRect(0, 768, 512, 256);
  for (const [y0, flip] of [[768, 0], [896, 1]]) {
    g.strokeStyle = '#8c8e8a'; g.lineWidth = 6; g.strokeRect(6, y0 + 8, 500, 112);
    g.strokeStyle = '#a9aba7'; g.lineWidth = 2; g.strokeRect(16, y0 + 18, 480, 92);
    for (let i = 0; i < 7; i++) {
      const cx = 48 + i * 67, cy = y0 + 64;
      g.strokeStyle = '#6f716d'; g.lineWidth = 5; g.lineCap = 'round';
      for (let s = 0; s < 5; s++) {
        const a = r() * 6.28, L = 10 + r() * 22, ox = (r() - 0.5) * 30, oy = (r() - 0.5) * 34;
        g.beginPath(); g.moveTo(cx + ox, cy + oy); g.lineTo(cx + ox + Math.cos(a) * L, cy + oy + Math.sin(a) * L * (flip ? 0.8 : 1)); g.stroke();
      }
      g.beginPath(); g.moveTo(cx - 20, cy - 26); g.lineTo(cx + 20, cy - 26); g.stroke();
    }
  }
  // --- phù điêu tròn (chữ thọ cách điệu + vòng hồi văn) ---
  g.fillStyle = '#cfd0cc'; g.fillRect(512, 768, 256, 256);
  const mx = 640, my = 896;
  for (const [rr, c, w] of [[118, '#8a8c88', 10], [100, '#b4b6b2', 6], [70, '#8a8c88', 5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(mx, my, rr, 0, 6.3); g.stroke(); }
  g.strokeStyle = '#6c6e6a'; g.lineWidth = 9; g.lineCap = 'square';
  g.beginPath(); g.moveTo(mx - 44, my - 40); g.lineTo(mx + 44, my - 40); g.moveTo(mx - 52, my); g.lineTo(mx + 52, my); g.moveTo(mx - 44, my + 40); g.lineTo(mx + 44, my + 40);
  g.moveTo(mx, my - 58); g.lineTo(mx, my + 58); g.moveTo(mx - 30, my - 40); g.lineTo(mx - 30, my - 16); g.lineTo(mx + 30, my - 16); g.lineTo(mx + 30, my + 16); g.lineTo(mx - 30, my + 16); g.lineTo(mx - 30, my + 40); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; g.fillStyle = '#7e807c'; g.fillRect(mx + Math.cos(a) * 85 - 4, my + Math.sin(a) * 85 - 4, 8, 8); }
  // --- mây cuốn (mặt cuốn thư/đầu hồi): xoắn ốc nổi xám ---
  g.fillStyle = '#c9cac6'; g.fillRect(768, 768, 256, 256);
  g.strokeStyle = '#8b8d89'; g.lineWidth = 6;
  for (let i = 0; i < 9; i++) {
    const cx = 790 + r() * 212, cy = 790 + r() * 212, R = 18 + r() * 26;
    g.beginPath(); for (let t = 0; t < 14; t++) { const a = t * 0.55, rr = R * (1 - t / 16); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke();
  }
  // hạt nhám đá toàn atlas (trừ bảng tên)
  for (let i = 0; i < 9000; i++) { const y = 256 + r() * 768; g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)'; g.fillRect(r() * W, y, 2, 2); }
}
function guardian(g, x0, y0, w, h, faceCol, r) {
  const cx = x0 + w / 2;
  let gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, '#7d949a'); gr.addColorStop(1, '#56707a');
  g.fillStyle = gr; g.fillRect(x0, y0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.10)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(x0 + r() * w, y0 + r() * h * 0.5, 16 + r() * 22, 6 + r() * 8, 0, 0, 6.3); g.fill(); }   // mây
  const P = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(cx + x, y0 + y) : g.moveTo(cx + x, y0 + y))); g.closePath(); g.fill(); };
  // chân + hia
  P([[-40, 360], [-6, 360], [-10, 470], [-44, 470]], '#8c4f40'); P([[6, 360], [40, 360], [44, 470], [10, 470]], '#8c4f40');
  P([[-50, 466], [-6, 466], [-6, 490], [-56, 490]], '#1d1a18'); P([[6, 466], [50, 466], [56, 490], [6, 490]], '#1d1a18');
  // vạt áo đỏ xoè + đai xanh lá bay
  P([[-62, 250], [62, 250], [80, 400], [-80, 400]], '#9a5543');
  P([[-70, 300], [-118, 340], [-104, 380], [-60, 330]], '#5e7a5e'); P([[70, 300], [118, 340], [104, 380], [60, 330]], '#5e7a5e');
  P([[-60, 290], [60, 290], [60, 312], [-60, 312]], '#5e7a5e');
  // giáp ngực vàng + vảy
  P([[-58, 150], [58, 150], [64, 292], [-64, 292]], '#b9a066');
  g.strokeStyle = '#8c7a4e'; g.lineWidth = 3;
  for (let yy = 165; yy < 285; yy += 16) for (let xx = -52; xx < 56; xx += 18) { g.beginPath(); g.arc(cx + xx + ((yy / 16) & 1) * 9, y0 + yy, 8, 0, Math.PI); g.stroke(); }
  P([[-22, 200], [22, 200], [16, 240], [-16, 240]], '#9a5543');   // hộ tâm kính
  // tay + vũ khí (chuỳ dài)
  P([[-58, 156], [-92, 210], [-84, 262], [-62, 250], [-66, 214], [-48, 184]], '#b9a066'); P([[58, 156], [92, 210], [84, 262], [62, 250], [66, 214], [48, 184]], '#b9a066');
  g.fillStyle = '#5a4632'; g.fillRect(cx + 78, y0 + 60, 9, 400); g.fillStyle = '#b49c62'; g.beginPath(); g.ellipse(cx + 82, y0 + 64, 16, 28, 0, 0, 6.3); g.fill();
  g.fillStyle = faceCol; g.beginPath(); g.arc(cx - 86, y0 + 262, 12, 0, 6.3); g.arc(cx + 88, y0 + 256, 12, 0, 6.3); g.fill();
  // đầu: mặt + râu + kim khôi
  g.fillStyle = faceCol; g.beginPath(); g.ellipse(cx, y0 + 116, 34, 40, 0, 0, 6.3); g.fill();
  g.fillStyle = '#1d1a18'; g.fillRect(cx - 22, y0 + 104, 14, 5); g.fillRect(cx + 8, y0 + 104, 14, 5); g.fillRect(cx - 18, y0 + 114, 8, 6); g.fillRect(cx + 10, y0 + 114, 8, 6);
  P([[-20, 136], [20, 136], [10, 176], [0, 186], [-10, 176]], '#1d1a18');
  P([[-40, 92], [-30, 50], [0, 30], [30, 50], [40, 92]], '#b9a066'); P([[-8, 34], [0, 6], [8, 34]], '#9a5543');
  P([[-40, 80], [-70, 60], [-60, 90]], '#b9a066'); P([[40, 80], [70, 60], [60, 90]], '#b9a066');
  // FIXER v1: lớp men cũ + bụi phủ (phù điêu sơn đã phai — bản đầu màu cơ bản bão hoà đọc như tranh dán) + viền khám
  g.fillStyle = 'rgba(128,124,112,0.26)'; g.fillRect(x0, y0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,36,30,0.10)' : 'rgba(235,228,210,0.10)'; g.fillRect(x0 + r() * w, y0 + r() * h, 2, 2); }
  for (let i = 0; i < 8; i++) { const x = x0 + r() * w, L = 40 + r() * 160, gr2 = g.createLinearGradient(0, y0, 0, y0 + L); gr2.addColorStop(0, 'rgba(50,45,38,0.16)'); gr2.addColorStop(1, 'rgba(50,45,38,0)'); g.fillStyle = gr2; g.fillRect(x, y0, 4 + r() * 10, L); }
  g.strokeStyle = 'rgba(60,66,64,0.55)'; g.lineWidth = 8; g.strokeRect(x0 + 4, y0 + 4, w - 8, h - 8);
}
function door(g, x0, y0, w, h, r) {
  g.fillStyle = '#4a2c1c'; g.fillRect(x0, y0, w, h);
  const lw = w / 4;
  for (let i = 0; i < 4; i++) {
    const lx = x0 + i * lw;
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(${r() < 0.5 ? '20,10,5' : '120,80,50'},0.18)`; g.lineWidth = 1 + r() * 2; const xx = lx + r() * lw; g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx + (r() - 0.5) * 6, y0 + h); g.stroke(); }
    for (const [py, ph] of [[0.06, 0.26], [0.36, 0.16], [0.56, 0.38]]) {
      const ix = lx + lw * 0.14, iy = y0 + h * py, iw = lw * 0.72, ih = h * ph;
      g.fillStyle = '#3a2216'; g.fillRect(ix, iy, iw, ih);
      g.strokeStyle = '#6d4a30'; g.lineWidth = 4; g.strokeRect(ix + 4, iy + 4, iw - 8, ih - 8);
      g.strokeStyle = '#26150c'; g.lineWidth = 3; g.strokeRect(ix, iy, iw, ih);
    }
    g.fillStyle = '#1c0f08'; g.fillRect(lx, y0, 3, h);
  }
  g.fillStyle = '#b8954a'; for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(x0 + (i + 0.5) * lw, y0 + h * (0.33 + k * 0.004), 0, 0, 6.3); g.fill(); }
  g.fillStyle = '#c9a04a'; for (const xx of [x0 + w / 2 - 18, x0 + w / 2 + 18]) { g.beginPath(); g.arc(xx, y0 + h * 0.5, 9, 0, 6.3); g.fill(); }
}
function paintMat() {
  if (_mat) return _mat;
  const q = LITE ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = AW * q; cv.height = AW * q;
  const g = cv.getContext('2d');
  if (g) { if (q !== 1) g.scale(q, q); paintAtlas(g, AW, AW, rng(0x7a3c19)); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;
  _mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: t });
  _mat.name = 'lm_dentamky_paint';
  return _mat;
}
// vùng atlas (px) → hàm (s,t) ∈ [0,1]² (s trái→phải, t dưới→trên) → uv
const REG = (px0, py0, px1, py1) => (s, t) => [(px0 + s * (px1 - px0)) / AW, 1 - (py1 - t * (py1 - py0)) / AW];
const R_TITLE = REG(0, 0, 1024, 256), R_GUARD = [REG(0, 256, 256, 768), REG(256, 256, 512, 768)], R_DOOR = REG(512, 256, 1024, 768);
const R_PANEL = [REG(0, 768, 512, 896), REG(0, 896, 512, 1024)], R_MEDAL = REG(512, 768, 768, 1024), R_CLOUD = REG(768, 768, 1024, 1024);

// ---------------------------------------------------------------------------------------------------------------
// HÌNH HỌC PHỤ
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// mặt phẳng lồi có pháp tuyến mong muốn n (tự đảo chiều) — uvs đi theo đỉnh
function face(B, q, n, uvs = null) {
  const f = crs(sub(q[1], q[0]), sub(q[q.length - 1], q[0]));
  if (f[0] * n[0] + f[1] * n[1] + f[2] * n[2] >= 0) B.poly(q, uvs); else B.poly(q.slice().reverse(), uvs ? uvs.slice().reverse() : null);
}
// tấm đùn: đa giác (x,y) lõm được, từ z0 (sau) tới z1 (trước); mặt trước/sau + cạnh
function slabXY(B, P, z0, z1, { back = true, sides = true, uvFront = null } = {}) {
  const T = THREE.ShapeUtils.triangulateShape(P.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const [a, b, c] of T) {
    const tri = [P[a], P[b], P[c]];
    face(B, tri.map(([x, y]) => [x, y, z1]), [0, 0, 1], uvFront ? tri.map(([x, y]) => uvFront(x, y)) : null);
    if (back) face(B, tri.map(([x, y]) => [x, y, z0]), [0, 0, -1]);
  }
  if (sides) {
    let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; }
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dy = q[1] - p[1];
      const n = s > 0 ? [dy, -dx, 0] : [-dy, dx, 0];
      face(B, [[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]], n);
    }
  }
}
// đa giác (u,v) trong mặt z của khung hiện tại, uv theo hàm map(u,v)
function paintPoly(B, P, z, map) {
  const T = THREE.ShapeUtils.triangulateShape(P.map(([u, v]) => new THREE.Vector2(u, v)), []);
  for (const [a, b, c] of T) face(B, [[P[a][0], P[a][1], z], [P[b][0], P[b][1], z], [P[c][0], P[c][1], z]], [0, 0, 1], [map(...P[a]), map(...P[b]), map(...P[c])]);
}
// tấm dán atlas chữ nhật (x0..x1, y0..y1) ở mặt z (pháp tuyến +z của khung hiện tại); rot: dán xoay 90° (dải ngang → dọc)
function decal(B, x0, y0, x1, y1, z, R, { rot = false, flipS = false } = {}) {
  const uv = (s, t) => (rot ? R(t, 1 - s) : R(flipS ? 1 - s : s, t));
  B.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1)]);
}
// phù điêu tròn: đĩa đá gờ + mặt khắc (atlas) — khung hiện tại, mặt +z, tâm (cx, cy, z)
function medal(B, cx, cy, z, r, C) {
  B.mat('stone').color(C.stoneTrim);
  B.push().translate(cx, cy, z).rotateX(Math.PI / 2);
  B.lathe(0, 0, [[0.001, 0.0], [r, 0.0], [r, 0.06], [r * 0.88, 0.1], [0.001, 0.1]], seg(18));
  B.pop();
  B.mat('tk_paint').color(C.panel);
  const n = seg(18), r0 = r * 0.84, zc = z + 0.105;
  for (let j = 0; j < n; j++) {
    const a0 = j / n * 6.283, a1 = (j + 1) / n * 6.283;
    face(B, [[cx, cy, zc], [cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0, zc], [cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0, zc]], [0, 0, 1],
      [R_MEDAL(0.5, 0.5), R_MEDAL(0.5 + Math.cos(a0) * 0.48, 0.5 + Math.sin(a0) * 0.48), R_MEDAL(0.5 + Math.cos(a1) * 0.48, 0.5 + Math.sin(a1) * 0.48)]);
  }
}
// mái hai dốc dọc Z (nóc song song Z): chân mái y ở x0/x1, nóc yr ở xc; za..zb; đua ngang ov; mặt dưới gỗ
function gableZ(B, x0, x1, za, zb, y, yr, { ov = 0.5, tile = 0xa9473a, under = COL.woodDark } = {}) {
  const xc = (x0 + x1) / 2, sl = (yr - y) / ((x1 - x0) / 2), X0 = x0 - ov, X1 = x1 + ov, yo = y - ov * sl;
  B.mat('tileVN').color(tile);
  face(B, [[X0, yo, za], [X0, yo, zb], [xc, yr, zb], [xc, yr, za]], [-sl, 1, 0]);
  face(B, [[X1, yo, za], [X1, yo, zb], [xc, yr, zb], [xc, yr, za]], [sl, 1, 0]);
  B.mat('wood').color(under);
  face(B, [[X0, yo - 0.12, za], [X0, yo - 0.12, zb], [xc, yr - 0.12, zb], [xc, yr - 0.12, za]], [sl, -1, 0]);
  face(B, [[X1, yo - 0.12, za], [X1, yo - 0.12, zb], [xc, yr - 0.12, zb], [xc, yr - 0.12, za]], [-sl, -1, 0]);
  for (const [X, sg] of [[X0, -1], [X1, 1]]) face(B, [[X, yo - 0.12, za], [X, yo - 0.12, zb], [X, yo, zb], [X, yo, za]], [sg, 0, 0]);   // bìa mái
  return { xc, yr, sl };
}
// mái một dốc (lean-to) dọc Z: cao yHi ở xHi, thấp yLo ở xLo (+ đua ov ra phía xLo)
function shedZ(B, xHi, xLo, za, zb, yHi, yLo, { ov = 0.5, tile = 0xa9473a, under = COL.woodDark } = {}) {
  const dir = Math.sign(xLo - xHi), sl = (yHi - yLo) / Math.abs(xLo - xHi), XL = xLo + dir * ov, yl = yLo - ov * sl;
  B.mat('tileVN').color(tile);
  face(B, [[xHi, yHi, za], [xHi, yHi, zb], [XL, yl, zb], [XL, yl, za]], [dir * sl, 1, 0]);
  B.mat('wood').color(under);
  face(B, [[xHi, yHi - 0.12, za], [xHi, yHi - 0.12, zb], [XL, yl - 0.12, zb], [XL, yl - 0.12, za]], [-dir * sl, -1, 0]);
  face(B, [[XL, yl - 0.12, za], [XL, yl - 0.12, zb], [XL, yl, zb], [XL, yl, za]], [dir, 0, 0]);
  for (const [z, sg] of [[za, -1], [zb, 1]]) face(B, [[xHi, yHi - 0.12, z], [XL, yl - 0.12, z], [XL, yl, z], [xHi, yHi, z]], [0, 0, sg]);
}

// ---------------------------------------------------------------------------------------------------------------
// TRỤ BIỂU (đá xám): đế, thân vuông, gờ đai theo tầng, đầu trụ, lồng đèn rỗng, mũ, tượng đỉnh
function pillar(B, x, z, y0, { w, top, bands, lantern, crown, panelSides = false, C }) {
  const hw = w / 2;
  B.mat('stone').color(C.stone);
  B.box(x, y0 + 0.28, z, w + 0.2, 0.56, w + 0.2, { skip: ['bottom'] });                       // đế
  B.box(x, y0 + 0.6, z, w + 0.1, 0.08, w + 0.1);
  B.box(x, (y0 + 0.56 + top) / 2, z, w, top - y0 - 0.56, w, { skip: ['bottom', 'top'] });     // thân
  B.color(C.stoneTrim);
  for (const yb of bands) { B.box(x, yb, z, w + 0.14, 0.16, w + 0.14); B.box(x, yb + 0.12, z, w + 0.07, 0.08, w + 0.07); }
  // câu đối khắc: mặt trước (+ 2 mặt bên cho trụ giữa)
  const pTop = bands[0] - 0.25, pBot = y0 + 0.85;
  B.mat('tk_paint').color(C.panel);
  decal(B, x - hw + 0.08, pBot, x + hw - 0.08, pTop, z + hw + 0.006, R_PANEL[0], { rot: true });
  if (panelSides) for (const sg of [-1, 1]) { B.push().translate(x + sg * (hw + 0.006), 0, z).rotateY(sg * Math.PI / 2); decal(B, -hw + 0.1, pBot, hw - 0.1, pTop, 0, R_PANEL[1], { rot: true }); B.pop(); }
  if (HI) {   // khung nổi quanh câu đối
    B.mat('stone').color(C.stoneTrim);
    const zf = z + hw + 0.03;
    B.box(x, pTop + 0.04, zf, w - 0.08, 0.06, 0.06); B.box(x, pBot - 0.04, zf, w - 0.08, 0.06, 0.06);
    B.box(x - hw + 0.06, (pTop + pBot) / 2, zf, 0.05, pTop - pBot + 0.1, 0.06); B.box(x + hw - 0.06, (pTop + pBot) / 2, zf, 0.05, pTop - pBot + 0.1, 0.06);
  }
  // đầu trụ + lồng đèn (khung 4 cột góc + lõi tối) + mũ chóp 4 mái
  B.mat('stone').color(C.stoneTrim);
  B.box(x, top + 0.07, z, w + 0.24, 0.14, w + 0.24); B.box(x, top + 0.19, z, w + 0.12, 0.1, w + 0.12);
  const l0 = top + 0.24, l1 = l0 + lantern, lw = w + 0.04;
  B.color(C.stone);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(x + sx * (lw / 2 - 0.06), (l0 + l1) / 2, z + sz * (lw / 2 - 0.06), 0.12, lantern, 0.12, { skip: ['bottom', 'top'] });
  B.mat('flat').color(0x2a2724); B.box(x, (l0 + l1) / 2, z, lw - 0.2, lantern, lw - 0.2, { skip: ['bottom', 'top'] });
  B.mat('stone').color(C.stoneTrim);
  B.box(x, l0 - 0.04, z, lw + 0.06, 0.08, lw + 0.06); B.box(x, l1 + 0.05, z, lw + 0.14, 0.1, lw + 0.14);
  B.lathe(x, z, [[(lw + 0.2) * 0.71, l1 + 0.1], [(lw + 0.2) * 0.71, l1 + 0.16], [0.12, l1 + 0.16 + lantern * 0.55], [0.001, l1 + 0.2 + lantern * 0.6]], 4, { facets: true, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 });
  const yt = l1 + 0.2 + lantern * 0.6;
  if (crown === 'phoenix') phoenix(B, x, z, yt - 0.05, C);
  else if (crown === 'bud') { B.color(C.statue); B.lathe(x, z, [[0.001, yt - 0.05], [0.13, yt + 0.04], [0.15, yt + 0.22], [0.07, yt + 0.4], [0.001, yt + 0.52]], seg(8)); }
  return yt;
}
// chim phượng đắp (cách điệu): thân ống cong, đầu + mỏ, 2 cánh vút, đuôi cuộn — quay mặt ra phía trước (+z)
function phoenix(B, x, z, y, C) {
  B.mat('stucco').color(C.statue);
  B.lathe(x, z, [[0.001, y], [0.16, y + 0.04], [0.12, y + 0.14], [0.001, y + 0.18]], seg(8));          // đế mây
  if (!HI) { B.lathe(x, z, [[0.001, y + 0.16], [0.12, y + 0.3], [0.08, y + 0.6], [0.001, y + 0.75]], 6); return; }
  const P = (t, a, b, c) => [x + a, y + b, z + c];
  const body = []; for (let i = 0; i <= 8; i++) { const t = i / 8; body.push(P(t, 0, 0.16 + t * 0.55, -0.12 + Math.sin(t * 2.6) * 0.2)); }
  B.tube(body, (t) => 0.1 * (1 - t * 0.55) + 0.025, 6);
  const hd = body[8]; B.lathe(hd[0], hd[2], [[0.001, hd[1] - 0.06], [0.07, hd[1]], [0.05, hd[1] + 0.08], [0.001, hd[1] + 0.11]], 6);
  B.tube([[hd[0], hd[1] + 0.01, hd[2]], [hd[0], hd[1] - 0.01, hd[2] + 0.16]], (t) => 0.03 * (1 - t) + 0.005, 4);   // mỏ
  B.tube([[hd[0], hd[1] + 0.06, hd[2] - 0.02], [hd[0], hd[1] + 0.2, hd[2] - 0.1], [hd[0], hd[1] + 0.26, hd[2] - 0.22]], (t) => 0.025 * (1 - t) + 0.01, 4);   // mào
  for (const sg of [-1, 1]) {
    const wg = []; for (let i = 0; i <= 7; i++) { const t = i / 7; wg.push(P(t, sg * (0.06 + t * 0.42), 0.42 + t * 0.32 + Math.sin(t * 3.1) * 0.1, -0.05 - t * 0.12)); }
    B.tube(wg, (t) => 0.07 * (1 - t) + 0.015, 5);
  }
  const tl = []; for (let i = 0; i <= 9; i++) { const t = i / 9; tl.push(P(t, 0, 0.2 + Math.sin(t * 2.4) * 0.35, -0.12 - t * 0.45 + Math.sin(t * 5) * 0.04)); }
  B.tube(tl, (t) => 0.06 * (1 - t) + 0.012, 5);
}
// sư tử đá trắng (ngồi, cách điệu) trên bệ, nhìn ra +z
function lion(B, x, z, y, C, mir = 1) {
  B.mat('stone').color(C.stoneTrim); B.box(x, y + 0.18, z, 0.62, 0.36, 0.86, { skip: ['bottom'] });
  B.box(x, y + 0.39, z, 0.68, 0.06, 0.92);
  const y0 = y + 0.42, n = seg(10);
  B.mat('stucco').color(C.lion);
  B.lathe(x, z - 0.14, [[0.001, y0], [0.22, y0 + 0.04], [0.27, y0 + 0.18], [0.2, y0 + 0.34], [0.001, y0 + 0.4]], n);          // hông
  B.lathe(x, z + 0.06, [[0.001, y0 + 0.12], [0.18, y0 + 0.2], [0.19, y0 + 0.45], [0.14, y0 + 0.62], [0.001, y0 + 0.68]], n); // ngực
  B.lathe(x, z + 0.16, [[0.001, y0 + 0.56], [0.2, y0 + 0.62], [0.22, y0 + 0.78], [0.16, y0 + 0.92], [0.001, y0 + 0.98]], n); // bờm
  B.lathe(x, z + 0.27, [[0.001, y0 + 0.66], [0.11, y0 + 0.7], [0.12, y0 + 0.8], [0.06, y0 + 0.86], [0.001, y0 + 0.87]], n);  // mõm
  for (const sx of [-0.1, 0.1]) B.box(x + sx, y0 + 0.2, z + 0.24, 0.09, 0.42, 0.1);   // 2 chân trước
  if (HI) { B.lathe(x + mir * 0.18, z + 0.3, [[0.001, y0], [0.1, y0 + 0.02], [0.1, y0 + 0.14], [0.001, y0 + 0.16]], 8); B.tube([[x, y0 + 0.25, z - 0.36], [x - mir * 0.08, y0 + 0.45, z - 0.42], [x - mir * 0.04, y0 + 0.6, z - 0.32]], (t) => 0.05 * (1 - t) + 0.02, 5); }   // cầu + đuôi
}

// ---------------------------------------------------------------------------------------------------------------
export default {
  build(k) {
    k.frameOBB({ long: true });   // X dọc cạnh dài (B–N, 22,4 m), +Z ra mặt tiền ĐÔNG (quảng trường vườn hoa)
    const PL = k.polyLocal();
    const xs = PL.map((p) => p[0]), zs = PL.map((p) => p[1]);
    const XA = Math.min(...xs), XB = Math.max(...xs), ZA = Math.min(...zs), ZB = Math.max(...zs);
    const XM = (XA + XB) / 2;                          // ~0 (OBB) — mọi toạ độ X dưới đây tính quanh XM
    const B = k.builder();
    B.custom.set('tk_paint', { m: paintMat(), tile: 1, raw: true });
    const C = {
      stone: 0xa9adab, stoneTrim: 0x9a9e9c, stoneDark: 0x7e8280, panel: 0xc4c7c3, statue: 0xc9c9c1, lion: 0xeceae3,
      // FIXER v1: tường vàng đất phai (bản đầu mù tạt 0xd6b56c), ngói đỏ nâu cũ + loang (bản đầu đỏ bão hoà đều)
      wall: 0xdcc796, wallTrim: 0xeee0b8, plinth: 0x8f8a7e, tile: 0x9c5c4a, under: 0x7a5a44, lacquer: 0x8f2a1c,
      pave: 0xaba79c, paveEdge: 0x8f8b82, ridge: 0xbcbab2,
    };
    const P = 0.3;                                     // cốt nền (bệ) khối chính
    const FZ = ZB - 0.85;                              // mặt trước bức mặt tiền
    const HW = 7.2;                                    // nửa rộng bức mặt tiền (14,4 m — đo ảnh)
    const XI = 2.75, WI = 0.74, XO = 6.92, WO = 0.58;  // trụ giữa / trụ biên: tâm X, cạnh
    const ZP = FZ - 0.15;                              // tâm trụ (nhô trước mặt bức 0,22 m)
    const YB1 = 3.9, YTOP = 5.3, YE = 6.2;             // đai tầng, đỉnh bức, chân mái tiền tế
    const ZH0 = 1.4;                                   // tường hậu tiền tế
    const XR = 4.4, ZR0 = ZA + 0.7;                    // hậu cung: nửa rộng, tường hồi sau
    const XW0 = 6.85, XW1 = XB - XM - 0.25, ZW1 = FZ - 2.6;   // dải nhà phụ hai bên (tả/hữu vu)

    // ===== SÂN LÁT ĐÁ (phủ ô đất citygen dọn = footprint + 3 m) + bó vỉa =====
    const m = 3.0, pv = [[XA - m, ZA - m], [XB + m, ZA - m], [XB + m, ZB + m], [XA - m, ZB + m]];
    B.mat('stone').color(C.pave); B.flatPoly(pv, 0.12);   // 0,12 m: tránh tranh z với cỏ công viên ở góc xiên
    B.color(C.paveEdge);
    for (let i = 0; i < 4; i++) { const a = pv[i], b = pv[(i + 1) % 4]; B.box((a[0] + b[0]) / 2, 0.06, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) + 0.2, 0.14, Math.abs(b[1] - a[1]) + 0.2, { skip: ['bottom', 'top'] }); }
    if (HI) {   // mạch lát lớn 1,5 m (vạch phẳng sẫm — flat)
      B.mat('flat').color(0x96928a);
      for (let x = XA - m + 1.5; x < XB + m - 0.5; x += 1.5) B.box(x, 0.125, FZ + 2.6, 0.04, 0.01, 2.6, { skip: ['bottom'] });
    }

    // ===== BỆ KHỐI CHÍNH (tiền tế + hậu cung) + bậc tam cấp =====
    B.mat('stone').color(C.stoneDark);
    B.box2(XM - HW - 0.35, -0.2, ZH0 - 0.2, XM + HW + 0.35, P, FZ + 1.15, { skip: ['bottom'] });
    B.box2(XM - XR - 0.3, -0.2, ZR0 - 0.3, XM + XR + 0.3, P, ZH0, { skip: ['bottom'] });
    steps(B, XM, FZ + 1.15, P - 0.1, 5.4, 2, { rise: 0.1, tread: 0.34, color: C.stoneTrim });

    // ===== BỨC MẶT TIỀN ĐÁ XÁM (nghi môn kiêm tiền tế) =====
    const doorH = { u0: HW - 2.3, u1: HW + 2.3, v0: P, v1: P + 3.15, arch: 'seg', rise: 0.42, depth: 0.55, cap: false };
    const niches = [-1, 1].map((sg) => { const c = HW + sg * 4.88; return { u0: c - 1.18, u1: c + 1.18, v0: P + 0.5, v1: P + 3.25, arch: 'semi', depth: 0.16, cap: false }; });
    B.push(); B.onWall([XM - HW, FZ], [XM + HW, FZ]);
    B.mat('stone').color(C.stone);
    B.wall(2 * HW, P, YTOP, [doorH, ...niches]);
    // cửa bức bàn (atlas) lùi trong lòng cửa + ngạch đá
    B.mat('tk_paint').color(0xffffff);
    const dP = holePoly(doorH);
    paintPoly(B, dP, -doorH.depth + 0.02, (u, v) => R_DOOR((u - doorH.u0) / (doorH.u1 - doorH.u0), (v - doorH.v0) / (doorH.v1 - doorH.v0)));
    // khám hộ pháp (atlas, 2 dạng) + viền vòm nổi
    niches.forEach((h, i) => {
      const NP = holePoly(h);
      B.mat('tk_paint').color(0xffffff);
      paintPoly(B, NP, -h.depth + 0.01, (u, v) => R_GUARD[i]((u - h.u0) / (h.u1 - h.u0), (v - h.v0) / (h.v1 - h.v0)));
      B.mat('stone').color(C.stoneTrim);
      const rr = (h.u1 - h.u0) / 2, cu = (h.u0 + h.u1) / 2, vs = h.v1 - rr, nA = HI ? 14 : 7;
      const arc = []; for (let j = 0; j <= nA; j++) { const t = j / nA * Math.PI; arc.push([cu + (rr + 0.08) * Math.cos(t), 0.05, vs + (rr + 0.08) * Math.sin(t)]); }
      // viền vòm: ống dẹt theo cung (dải 0,12 m)
      B.tube(arc.map(([u, d, v]) => [u, v, d]), 0.07, 4);
      B.box(h.u0 - 0.08, (h.v0 + vs) / 2, 0.05, 0.12, vs - h.v0, 0.1); B.box(h.u1 + 0.08, (h.v0 + vs) / 2, 0.05, 0.12, vs - h.v0, 0.1);
      B.box(cu, h.v0 - 0.06, 0.08, h.u1 - h.u0 + 0.4, 0.12, 0.18);   // bậu khám
    });
    // viền cửa giữa (khung đá nổi) + ngạch
    B.mat('stone').color(C.stoneTrim);
    B.box(doorH.u0 - 0.1, P + 1.5, 0.05, 0.18, 3.0, 0.12); B.box(doorH.u1 + 0.1, P + 1.5, 0.05, 0.18, 3.0, 0.12);
    { const pts = []; const n = HI ? 12 : 6, w = doorH.u1 - doorH.u0, rise = doorH.rise, R = (w * w / 4 + rise * rise) / (2 * rise), cy = doorH.v1 - R, a = Math.asin(w / 2 / R);
      for (let j = 0; j <= n; j++) { const t = Math.PI / 2 - a + 2 * a * j / n; pts.push([HW + (R + 0.1) * Math.cos(t), cy + (R + 0.1) * Math.sin(t), 0.06]); }
      B.tube(pts, 0.09, 4); }
    B.box(HW, P + 0.06, -doorH.depth / 2, 4.6, 0.12, doorH.depth);                                   // ngạch cửa
    // tầng trên: phù điêu tròn 2 gian bên + ô hồi văn; bảng tên vàng gian giữa
    for (const sg of [-1, 1]) {
      const c = HW + sg * 4.88;
      B.mat('stone').color(C.stoneTrim);
      B.box(c, (YB1 + 0.2 + YTOP - 0.12) / 2, 0.03, 3.2, YTOP - YB1 - 0.45, 0.06);                  // ô nổi
      medal(B, c, (YB1 + YTOP) / 2 + 0.06, 0.06, 0.5, C);
    }
    B.mat('stone').color(C.stoneTrim); B.box(HW, 4.55, 0.05, 4.3, 1.02, 0.1);                       // khung bảng
    B.mat('tk_paint').color(0xffffff); decal(B, HW - 2.0, 4.12, HW + 2.0, 4.98, 0.105, R_TITLE);
    B.pop();
    // đai tầng (phào) + gờ chân + mũ bức
    B.mat('stone').color(C.stoneTrim);
    B.sweep([[XM - HW, FZ], [XM + HW, FZ]], [[0, 0], [0.08, 0], [0.08, 0.1], [0.16, 0.16], [0.24, 0.2], [0.24, 0.3], [0, 0.34]], { y: YB1 - 0.17, side: 1 });
    B.sweep([[XM - HW, FZ], [XM + HW, FZ]], [[0, 0], [0.1, 0], [0.1, 0.3], [0.04, 0.36], [0, 0.38]], { y: P, side: 1 });
    B.box(XM, YTOP + 0.08, FZ - 0.3, 2 * HW, 0.16, 0.86);
    B.box(XM, YTOP + 0.2, FZ - 0.3, 2 * HW - 0.2, 0.08, 0.7);
    // mặt bên của bức (dày 0,7) — kín 2 đầu sau trụ biên
    B.mat('stone').color(C.stone);
    for (const sg of [-1, 1]) face(B, [[XM + sg * HW, P, FZ - 0.72], [XM + sg * HW, P, FZ], [XM + sg * HW, YTOP, FZ], [XM + sg * HW, YTOP, FZ - 0.72]], [sg, 0, 0]);
    // ô hồi văn trên mũ bức 2 gian bên (lan can đá thấp con tiện vuông)
    for (const sg of [-1, 1]) {
      const x0 = XM + sg * (XI + WI / 2 + 0.1), x1 = XM + sg * (XO - WO / 2 - 0.1), y = YTOP + 0.24, n = HI ? 7 : 0;
      B.box((x0 + x1) / 2, y + 0.5, FZ - 0.3, Math.abs(x1 - x0), 0.1, 0.32);
      for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; B.box(x, y + 0.22, FZ - 0.3, 0.12, 0.45, 0.18); }
      if (!HI) { B.mat('flat').color(C.stoneTrim); B.box((x0 + x1) / 2, y + 0.22, FZ - 0.3, Math.abs(x1 - x0), 0.45, 0.1); B.mat('stone'); }
    }
    // CUỐN THƯ trên gian giữa (đá, viền mây cuốn, ngọc giữa)
    {
      const y0 = YTOP + 0.24, cw = XI - WI / 2 - 0.05, sh = [];
      const N = HI ? 18 : 9;
      for (let i = 0; i <= N; i++) { const t = i / N, x = -cw + 2 * cw * t; sh.push([XM + x, y0 + 0.55 + 0.55 * Math.pow(Math.cos((t - 0.5) * Math.PI), 1.6) + 0.12 * Math.sin(t * Math.PI * 4)]); }
      const shape = [[XM - cw, y0], [XM + cw, y0], ...sh.reverse()];
      B.mat('stone').color(C.stone);
      slabXY(B, shape, FZ - 0.36, FZ - 0.14);
      B.mat('tk_paint').color(C.panel);
      decal(B, XM - cw + 0.25, y0 + 0.1, XM + cw - 0.25, y0 + 0.5, FZ - 0.135, R_CLOUD);
      B.mat('stucco').color(C.statue);
      B.lathe(XM, FZ - 0.25, [[0.001, y0 + 1.15], [0.12, y0 + 1.2], [0.18, y0 + 1.36], [0.1, y0 + 1.52], [0.001, y0 + 1.6]], seg(10));   // ngọc lửa
      if (HI) for (const sg of [-1, 1]) {   // 2 cuộn mây hai đầu
        const c = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 1.6, rr = 0.28 * (1 - i / 14); c.push([XM + sg * (cw - 0.25 + Math.sin(a) * rr * 0.9), y0 + 0.45 + 0.28 - Math.cos(a) * rr, FZ - 0.1]); }
        B.tube(c, 0.06, 5);
      }
    }
    // dải gỗ tối dưới chân mái (cổ diêm, lùi sau bức) — bóng hiên giữa đỉnh bức và mái
    B.mat('wood').color(0x3d2a1e);
    B.box(XM, (YTOP + YE) / 2 + 0.05, FZ - 1.25, 2 * 6.85, YE - YTOP + 0.1, 0.12);
    if (HI) { B.mat('flat').color(0x2c1e15); for (let x = -6.4; x <= 6.41; x += 0.8) B.box(XM + x, (YTOP + YE) / 2 + 0.05, FZ - 1.17, 0.06, YE - YTOP, 0.05); }

    // ===== 4 TRỤ BIỂU =====
    const yTopI = 8.3, yTopO = 6.85;   // ảnh cũ: lồng đèn trụ biên ngang chân mái, trụ giữa ngang nóc
    for (const sg of [-1, 1]) {
      pillar(B, XM + sg * XI, ZP, P, { w: WI, top: yTopI, bands: [YB1, YTOP + 0.1, 7.25], lantern: 0.66, crown: 'phoenix', panelSides: true, C });
      pillar(B, XM + sg * XO, ZP, P, { w: WO, top: yTopO, bands: [YB1, YTOP + 0.1], lantern: 0.5, crown: 'bud', C });
    }
    // sư tử đá trắng chân trụ biên (trên bệ, trước khám)
    for (const sg of [-1, 1]) {   // tỉ lệ ×1,3 (ảnh: sư tử cao ~1/3 khám) — scale đều trong khung
      B.push().translate(XM + sg * 6.05, P, FZ + 0.5); B.M = B.M.map((v, i) => (i % 4 === 3 ? v : v * 1.3));
      lion(B, 0, 0, 0, C, sg); B.pop();
    }

    // ===== TIỀN TẾ: tường hồi + tường hậu (vữa vàng) + mái đao cong ngói đỏ + bờ nóc lưỡng long chầu nguyệt =====
    B.mat('stucco').color(C.wall);
    for (const sg of [-1, 1]) face(B, [[XM + sg * 6.85, P, ZH0], [XM + sg * 6.85, P, FZ - 0.72], [XM + sg * 6.85, YE, FZ - 0.72], [XM + sg * 6.85, YE, ZH0]], [sg, 0, 0]);
    face(B, [[XM - 6.85, P, ZH0], [XM + 6.85, P, ZH0], [XM + 6.85, YE, ZH0], [XM - 6.85, YE, ZH0]], [0, 0, -1]);
    for (const sg of [-1, 1]) for (const zz of [ZH0 + 1.6, FZ - 3.3]) {   // lỗ thoáng tròn trên tường hồi (trên mái nhà phụ)
      B.push().translate(XM + sg * 6.85, 0, zz).rotateY(sg * Math.PI / 2); medal(B, 0, 5.15, 0, 0.42, C); B.pop();
    }
    const roofF = vnRoof(B, XM - 6.6, ZH0 + 0.2, XM + 6.6, FZ - 1.5, YE, { rise: 2.3, over: 0.95, lift: 0.6, flare: 0.5, sag: 0.14, ridgeK: 0.56, color: C.tile, under: C.under });
    vnRidge(B, roofF, { w: 0.34, h: 0.42, color: C.ridge });
    if (HI) {
      B.mat('stucco').color(C.ridge);
      for (const t of [0.12, 0.88]) {   // 2 phượng đắp trên bờ nóc (ảnh cũ: bờ nóc nhiều tượng đắp)
        const x = roofF.R0[0] + (roofF.R1[0] - roofF.R0[0]) * t, z = roofF.R0[2] + (roofF.R1[2] - roofF.R0[2]) * t;
        phoenix(B, x, z, roofF.yr + 0.3, C);
      }
    }

    // ===== HẬU CUNG (nóc Đ–T, mái hai dốc, tường hồi bít đốc phía tây) =====
    const yR = P + 4.25, yRr = yR + 2.75, ZRe = 3.6;   // nóc chìm vào mái sau tiền tế (khớp chữ Đinh)
    B.mat('stucco').color(C.wall);
    B.push(); let L = B.onWall([XM - XR, ZR0], [XM - XR, ZH0]);   // tường dọc hậu cung (mặt −X)
    const winR = (L2) => { const hs = []; for (const c of [L2 * 0.3, L2 * 0.7]) hs.push({ u0: c - 0.55, u1: c + 0.55, v0: P + 1.4, v1: P + 2.6, depth: 0.25 }); return hs; };
    let hs = winR(L); B.wall(L, P, yR, hs, { depth: 0.25 });
    for (const h of hs) { B.mat('wood').color(C.lacquer); for (let i = 1; i < 5; i++) B.box(h.u0 + (h.u1 - h.u0) * i / 5, (h.v0 + h.v1) / 2, -0.12, 0.07, h.v1 - h.v0, 0.07); B.mat('stucco').color(C.wallTrim); B.box((h.u0 + h.u1) / 2, h.v0 - 0.05, 0.06, 1.4, 0.1, 0.16); B.box((h.u0 + h.u1) / 2, h.v1 + 0.1, 0.05, 1.4, 0.18, 0.12); B.mat('stucco').color(C.wall); }
    B.pop();
    B.push(); L = B.onWall([XM + XR, ZH0], [XM + XR, ZR0]);   // mặt +X
    hs = winR(L); B.wall(L, P, yR, hs, { depth: 0.25 });
    for (const h of hs) { B.mat('wood').color(C.lacquer); for (let i = 1; i < 5; i++) B.box(h.u0 + (h.u1 - h.u0) * i / 5, (h.v0 + h.v1) / 2, -0.12, 0.07, h.v1 - h.v0, 0.07); B.mat('stucco').color(C.wallTrim); B.box((h.u0 + h.u1) / 2, h.v0 - 0.05, 0.06, 1.4, 0.1, 0.16); B.box((h.u0 + h.u1) / 2, h.v1 + 0.1, 0.05, 1.4, 0.18, 0.12); B.mat('stucco').color(C.wall); }
    B.pop();
    // FIXER v1: trụ áp + đai dưới mái + khung ô cửa cho 2 tường dọc hậu cung (bản đầu hộp trơn đọc như nhà kho từ tk_rear)
    for (const [p0, p1] of [[[XM - XR, ZR0], [XM - XR, ZH0]], [[XM + XR, ZH0], [XM + XR, ZR0]]]) {
      B.push(); const Lr = B.onWall(p0, p1); B.mat('stucco').color(C.wallTrim);
      for (const u of [0.25, Lr / 2, Lr - 0.25]) B.box(u, (P + yR) / 2, 0.07, 0.42, yR - P, 0.14, { skip: ['nz', 'bottom'] });
      B.box(Lr / 2, yR - 0.22, 0.06, Lr, 0.26, 0.12, { skip: ['nz'] }); B.box(Lr / 2, P + 0.85, 0.05, Lr, 0.1, 0.1, { skip: ['nz'] });
      for (const h of winR(Lr)) { for (const u of [h.u0 - 0.08, h.u1 + 0.08]) B.box(u, (h.v0 + h.v1) / 2, 0.04, 0.12, h.v1 - h.v0 + 0.2, 0.08, { skip: ['nz'] }); }
      B.pop();
    }
    // tường hồi bít đốc phía sau (đầu hồi nhô 0,3 m trên mái, gờ mũ, phù điêu mây giữa hồi)
    B.mat('stucco').color(C.wall);
    const gab = [[XM - XR - 0.2, P], [XM + XR + 0.2, P], [XM + XR + 0.2, yR + 0.05], [XM, yRr + 0.35], [XM - XR - 0.2, yR + 0.05]];
    slabXY(B, gab, ZR0, ZR0 + 0.4, { back: true });
    B.color(C.wallTrim);
    for (const sg of [-1, 1]) {   // gờ mũ dọc 2 mái hồi (dải dày 0,14 m bám mép hồi)
      const a = [XM + sg * (XR + 0.3), yR + 0.02], b = [XM, yRr + 0.33];
      slabXY(B, [a, b, [b[0], b[1] + 0.14], [a[0], a[1] + 0.14]], ZR0 - 0.06, ZR0 + 0.46);
    }
    B.push().translate(XM, 0, ZR0).rotateY(Math.PI); medal(B, 0, yR + 0.55, 0, 0.62, C); B.pop();   // phù điêu tròn giữa hồi (mặt TÂY)
    gableZ(B, XM - XR, XM + XR, ZR0 + 0.4, ZRe, yR, yRr, { ov: 0.55, tile: C.tile, under: C.under });
    B.mat('stucco').color(C.ridge);
    B.box(XM, yRr + 0.12, (ZR0 + 0.4 + ZRe) / 2, 0.3, 0.32, ZRe - ZR0 - 0.4);
    // ===== NHÀ PHỤ HAI BÊN (tả vu / hữu vu): tường vàng, mái một dốc ngói đỏ dựa vào tiền tế/hậu cung =====
    const yWl = 3.05, yWh = 4.15;
    for (const sg of [-1, 1]) {
      const xi = XM + sg * XW0, xo = XM + sg * XW1;
      // tường ngoài (mặt ±X) có 4 cửa sổ chấn song
      B.mat('stucco').color(C.wall);
      B.push(); L = sg > 0 ? B.onWall([xo, ZW1], [xo, ZA + 0.3]) : B.onWall([xo, ZA + 0.3], [xo, ZW1]);
      const nW = 4, hw2 = []; for (let i = 0; i < nW; i++) { const c = (i + 0.5) * L / nW; hw2.push({ u0: c - 0.5, u1: c + 0.5, v0: 1.1, v1: 2.3, depth: 0.22 }); }
      B.wall(L, 0, yWl, hw2, { depth: 0.22 });
      for (const h of hw2) { B.mat('wood').color(C.lacquer); for (let i = 1; i < 5; i++) B.box(h.u0 + (h.u1 - h.u0) * i / 5, (h.v0 + h.v1) / 2, -0.1, 0.06, h.v1 - h.v0, 0.06); B.mat('stucco').color(C.wallTrim); B.box((h.u0 + h.u1) / 2, h.v0 - 0.05, 0.06, 1.3, 0.1, 0.14); B.mat('stucco').color(C.wall); }
      B.sweep([[0, 0], [L, 0]], [[0, 0], [0.08, 0], [0.08, 0.5], [0, 0.56]], { y: 0, side: 1 });
      // FIXER v1: trụ áp giữa các cửa + đai đầu tường + khung cửa (bản đầu hộp vàng trơn = nhà kho)
      B.mat('stucco').color(C.wallTrim);
      for (let i = 0; i <= nW; i++) B.box(i * L / nW + (i === 0 ? 0.2 : i === nW ? -0.2 : 0), yWl / 2, 0.07, 0.36, yWl, 0.14, { skip: ['nz', 'bottom'] });
      B.box(L / 2, yWl - 0.2, 0.06, L, 0.24, 0.12, { skip: ['nz'] });
      for (const h of hw2) { for (const u of [h.u0 - 0.07, h.u1 + 0.07]) B.box(u, (h.v0 + h.v1) / 2, 0.04, 0.1, h.v1 - h.v0 + 0.16, 0.08, { skip: ['nz'] }); B.box((h.u0 + h.u1) / 2, h.v1 + 0.1, 0.05, 1.3, 0.16, 0.1, { skip: ['nz'] }); }
      B.pop();
      // mặt trước (đông): cửa gỗ son + ô thoáng; mặt sau (tây) kín
      const zf = ZW1, zb = ZA + 0.3;
      B.mat('stucco').color(C.wall);
      B.push(); L = sg > 0 ? B.onWall([xi, zf], [xo, zf]) : B.onWall([xo, zf], [xi, zf]);
      const dh = { u0: L / 2 - 0.75, u1: L / 2 + 0.75, v0: 0.1, v1: 2.45, depth: 0.25, cap: false };
      B.wall(L, 0, yWl, [dh], { depth: 0.25 });
      { const tri = sg > 0 ? [[0, yWl], [L, yWl], [0, yWh]] : [[0, yWl], [L, yWl], [L, yWh]]; face(B, tri.map(([u, v]) => [u, v, 0]), [0, 0, 1]); }
      B.mat('wood').color(C.lacquer); B.flatPolyZ(holePoly(dh), -0.23);
      B.mat('flat').color(0x5e1a10); B.box(L / 2, 1.27, -0.2, 0.05, 2.3, 0.04);
      B.mat('stucco').color(C.wallTrim); B.box(L / 2, 2.6, 0.06, 1.9, 0.2, 0.14);
      B.pop();
      B.mat('stucco').color(C.wall);
      face(B, [[xi, 0, zb], [xo, 0, zb], [xo, yWl, zb], [xi, yWh, zb]], [0, 0, -1]);
      // tường trong (giáp sân trong, sau tiền tế) — chỉ phần lộ Z < ZH0
      face(B, [[xi, 0, zb], [xi, 0, ZH0], [xi, yWh, ZH0], [xi, yWh, zb]], [-sg, 0, 0]);
      shedZ(B, xi, xo, zb - 0.35, zf + 0.45, yWh, yWl, { ov: 0.5, tile: C.tile, under: C.under });
    }
    // sân trong (giữa hậu cung và nhà phụ) — gạch đỏ
    B.mat('flat').color(0x9c6a52);
    for (const sg of [-1, 1]) { const x0 = XM + sg * (XR + 0.3), x1 = XM + sg * XW0; B.flatPoly([[Math.min(x0, x1), ZA + 0.3], [Math.max(x0, x1), ZA + 0.3], [Math.max(x0, x1), ZH0], [Math.min(x0, x1), ZH0]], 0.15); }

    // ===== ĐỈNH HƯƠNG ĐÁ giữa sân trước =====
    {
      const zc = FZ + 3.4, n = seg(12);
      B.mat('stone').color(C.stoneTrim);
      B.box(XM, 0.3, zc, 1.1, 0.5, 1.1, { skip: ['bottom'] }); B.box(XM, 0.6, zc, 0.86, 0.1, 0.86);
      B.lathe(XM, zc, [[0.3, 0.65], [0.22, 0.75], [0.22, 0.95], [0.42, 1.05], [0.48, 1.35], [0.4, 1.5], [0.44, 1.56]], n);
      B.mat('flat').color(0x3a3530); B.flatPoly(Array.from({ length: n }, (_, i) => [XM + Math.cos(i / n * 6.283) * 0.4, zc + Math.sin(i / n * 6.283) * 0.4]), 1.5);
      B.mat('stone').color(C.stoneTrim);
      B.lathe(XM, zc, [[0.001, 1.56], [0.3, 1.6], [0.18, 1.75], [0.07, 1.9], [0.12, 2.0], [0.001, 2.15]], n);
      k.collider(XM, zc, 0.7);
    }

    // ===== VA CHẠM =====
    k.solid([[XM - HW - 0.3, ZH0], [XM + HW + 0.3, ZH0], [XM + HW + 0.3, FZ + 0.25], [XM - HW - 0.3, FZ + 0.25]], 8.6);
    k.solid([[XM - XR - 0.2, ZR0], [XM + XR + 0.2, ZR0], [XM + XR + 0.2, ZH0], [XM - XR - 0.2, ZH0]], 7.3);
    for (const sg of [-1, 1]) { const a = XM + sg * XW0, b = XM + sg * XW1; k.solid([[Math.min(a, b), ZA + 0.3], [Math.max(a, b), ZA + 0.3], [Math.max(a, b), ZW1], [Math.min(a, b), ZW1]], 4.2); }
    for (const sg of [-1, 1]) k.collider(XM + sg * 6.05, FZ + 0.5, 0.6);
    // FIXER v1: LOANG mái ngói (rêu xám xanh mảng lớn + viên thay mới sáng lác đác) theo nhiễu vị trí thế giới — bản đầu 1 màu đỏ đều
    { const tb = B.bufs.get('tileVN|core');
      if (tb) { const moss = rgb(0x7f8068), light = rgb(0xc08670);
        const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz), a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; };
        for (let i = 0; i < tb.p.length / 3; i++) {
          const x = tb.p[i * 3], z = tb.p[i * 3 + 2], km = Math.min(0.5, Math.max(0, vn(x / 2.6, z / 2.6) - 0.42) * 1.4), kl = Math.max(0, vn(x / 0.7 + 17, z / 0.7 - 3) - 0.74) * 1.5;
          for (let c = 0; c < 3; c++) { const v = tb.c[i * 3 + c]; const m = v + (moss[c] - v) * km; tb.c[i * 3 + c] = m + (light[c] - m) * kl; }
        } } }
    return { plan: 'dinh', facadeW: 2 * HW, ridge: +(roofF.yr + 0.42).toFixed(2) };
  },
};
