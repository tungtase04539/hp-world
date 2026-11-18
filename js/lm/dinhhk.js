// js/lm/dinhhk.js — ĐÌNH HÀNG KÊNH tự dựng (LMPROC đợt 1, 22/10/2026 — thay GLB Meshy gỡ vì bản quyền).
// Nguồn: footprint OSM way 240394078 (LM_POLY.dinhhk = viền MÁI nhìn từ trên) + ao "Hồ Bán Nguyệt" (WATER, OSM) + kiến thức
// kiến trúc đình Bắc Bộ (đình dựng 1718, di tích quốc gia). KHÔNG có pano trong 150 m ⇒ tỉ lệ/màu theo mẫu đình Bắc Bộ, nên
// hiệu chỉnh bằng ảnh chủ dự án tự chụp.
//
// HƯỚNG: mặt bằng chữ ĐINH (丁) rõ trong footprint — khối chính 30,4 × 14,4 m dài B-N + khối sau nhô về ĐÔNG đúng giữa
// (ống muống 4,4 m rồi hậu cung 12 × 6,7 m). Ao bán nguyệt (x 190..217) nằm PHÍA TÂY, cùng trục z với tâm đình ⇒ đình quay
// mặt TÂY ra sân + ao (LM_FACE trong mapdata ghi nam — ghi chú cũ cho GLB; builder dùng khung riêng theo trục footprint).
//
// KHUNG local: gốc = tâm khối chính, +Z = mặt tiền (tây), +X = phải người đứng ngoài nhìn vào (≈ nam), y = mét trên cốt nền.
//  ĐẠI ĐÌNH 5 gian 2 chái: 8 hàng cột ngang (gian 3,2/3,6/3,7/4,2/…) × 4 hàng cột dọc (quân 4,7 – cái 2,1), nền đá cao 0,55 m,
//  mái chảy 4 dốc phủ gần hết chiều cao: chân mái 2,8 m vươn 2,4 m qua hàng cột quân (bẩy gỗ đỡ), nóc 9,5 m, đao cong 4 góc,
//  ngói mũi hài nâu sẫm loang rêu, bờ nóc lưỡng long chầu nguyệt + kìm 2 đầu. Mặt tiền: 5 gian giữa cửa bức bàn gỗ lim (4 cánh
//  mỗi gian, ô hộc đố) + song gỗ phía trên, 2 chái tường gạch + cửa sổ song; hồi + hậu tường gạch trát vàng xỉn.
//  ỐNG MUỐNG + HẬU CUNG (3 gian) nằm trên trục (OSM lệch ~1 m — đình đối xứng thật), mái thấp hơn.
//  SÂN gạch phía tây (lối giữa lát đá + mạch chia ô) tới NGHI MÔN tứ trụ (lồng đèn, búp sen, tường cánh mái ngói) ở bờ đông ao,
//  bia đá tên đình trước tam cấp (biển: CHỈ tên chính thức). Sân + nghi môn nằm NGOÀI footprint (≤ 43 m) trên nền trống sẵn có
//  (citygen không đặt nhà giữa đình và ao) ⇒ lm_check chạy với --margin 45.
// A10: 6 draw thật (tileVN, wood, stucco, stone, pave, atlas rồng/biển); xem docs/A10_REPORT.md.
import * as THREE from 'three';
import { LITE } from '../device.js';
import { COL, rgb, mixc, hash2, rng, seg, steps, vnRoof, vnRidge, gableRoof, templeAtlas, ridgeDragonsSolid, ridgeMoon, lantern } from './kit.js';

// SÂN GẠCH BÁT TRÀNG (FIXER v1): viên vuông ~0,3 m mạch vữa xám, loang màu từng viên — 1 tile texture = 2,4 m (8 × 8 viên).
// Bản đầu: ô 5 m + mạch đá sẫm đọc thành "bãi đỗ xe", làm đình trông nhỏ (phản biện vòng 1).
let _paveMat = null;
function paveMat() {
  if (_paveMat) return _paveMat;
  const q = LITE ? 0.5 : 1, W = 512, cv = document.createElement('canvas'); cv.width = cv.height = W * q;
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  const r = rng(0x5a7e), n = 8, c = W / n, m = 5;
  g.fillStyle = '#9a948a'; g.fillRect(0, 0, W, W);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const t = r(), R = t < 0.15 ? 150 + r() * 20 : t < 0.3 ? 205 + r() * 20 : 180 + r() * 22;
    const G = R * (0.72 + r() * 0.05), Bc = R * (0.63 + r() * 0.05);   // đỏ gạch cũ ngả xám (không cam)
    g.fillStyle = `rgb(${R | 0},${G | 0},${Bc | 0})`; g.fillRect(i * c + m / 2, j * c + m / 2, c - m, c - m);
    g.fillStyle = 'rgba(255,240,220,0.08)'; g.fillRect(i * c + m / 2, j * c + m / 2, c - m, (c - m) * 0.25);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() < 0.5 ? 60 : 235},${r() < 0.5 ? 50 : 210},${r() < 0.5 ? 40 : 190},0.18)`; g.fillRect(i * c + m / 2 + r() * (c - m), j * c + m / 2 + r() * (c - m), 2, 2); }
    if (r() < 0.12) { g.strokeStyle = 'rgba(60,45,35,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(i * c + r() * c, j * c + m); g.lineTo(i * c + r() * c, j * c + c - m); g.stroke(); }   // viên nứt
  }
  for (let k = 0; k < 18; k++) { g.fillStyle = 'rgba(70,80,50,0.10)'; g.beginPath(); g.ellipse(r() * W, r() * W, 12 + r() * 40, 8 + r() * 24, 0, 0, 6.3); g.fill(); }   // rêu
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _paveMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: t }); _paveMat.name = 'lm_dhk_pave';
  return _paveMat;
}

// ---- màu (sRGB) — mẫu đình Bắc Bộ: gỗ lim già, ngói mũi hài rêu, tường trát vôi vàng xỉn, đá xanh ----
// FIXER v1: mái + gỗ SÁNG hơn (bản đầu ra gần đen dưới nắng cả 2 GPU — ngói mũi hài cũ đọc nâu đỏ → xám rêu, gỗ lim sơn dầu
// đọc nâu ấm; mặt dưới mái là mặt úp xuống nên cần màu sáng hơn thực tế mới ra đúng độ sáng)
// FIXER v2: mặt tiền dưới đua 2,4 m CHỈ nhận ánh sáng trời (bóng mái) ⇒ gỗ dưới hiên phải sáng hơn gỗ ngoài nắng nhiều mới đọc
// được cửa bức bàn: cánh gỗ lim lau dầu (đố khung SÁNG bắt sáng, ô hộc chạm trầm hơn, khe cánh nâu chứ không đen), ô song phía
// trên cửa có lòng nâu tối VỪA + chấn song sáng (bản v1: gỗ 0x84593a × map 0,58 ≈ 1/4 độ sáng tường ⇒ cả dãy 5 gian là 1 dải tối)
const C = {
  lim: 0x946645, limDoor: 0xb98458, limDark: 0x6a4630, lattice: 0x6e4b32,
  doorFrame: 0xd6a272, doorCarve: 0x93633f, doorGap: 0x5c3c27, latBar: 0xd8aa78, latBack: 0x4c3828,
  under: 0x9a7a60,              // gầm mái (rui mè, ván lót)
  tile: 0xe2b59c, tileMoss: 0xb9b99a, tileLight: 0xf2cdb0,   // map tileVN ≈ ×0,4 tuyến tính ⇒ màu đỉnh phải sáng
  ridge: 0x9b9384, ridgeBand: 0x6b655c,
  wall: 0xcdb98c, wallBase: 0x9a8f7c,
  stone: 0x8b867c, stoneDark: 0x6f6b64, brickFloor: 0x9a6c58, yard: 0x9a7c6c, yardEdge: 0x8a857b, path: 0xa29d92,
  stele: 0x77736b, gate: 0xd2c49c, gateTrim: 0xe2d8bc, gatePanel: 0xc1b089, gateDeep: 0x8c7d5e, pave: 0xd2c8bc,
  shadowIn: 0x3a2b20,           // lòng nhà sau song (bản đầu 0x120d09 = lỗ đen; v1 0x2a1f17 vẫn đọc như dải đen dưới hiên)
};

// dầm hộp theo đoạn 3D a→b (tiết diện w × h), trong khung hiện tại
function beam(B, a, b, w, h) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], lh = Math.hypot(dx, dz), L = Math.hypot(lh, dy);
  B.push().translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2).rotateY(Math.atan2(-dz, dx)).rotateZ(Math.atan2(dy, lh));
  B.box(0, 0, 0, L, h, w);
  return B.pop();
}
// nhiễu giá trị liền mạch (song tuyến hash lưới) — màu loang không bị vá theo từng ô quad
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
// loang màu ngói (rêu xanh xám + ngói mới sáng) theo nhiễu vị trí THẾ GIỚI — sau khi vnRoof ghi đỉnh vào bộ đệm tileVN
function mottle(B, from) {
  const b = B.bufs.get('tileVN|core'); if (!b) return;
  const moss = rgb(C.tileMoss), light = rgb(C.tileLight);
  for (let i = from; i < b.p.length / 3; i++) {
    const x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2];
    const n1 = vnoise(x / 3.1, z / 3.1) * 0.65 + vnoise(x / 1.1 + 7.3, (y + z) / 1.1) * 0.35;
    const n2 = vnoise(x / 0.8 + 31, z / 0.8 - 5);
    const k = Math.max(0, n1 - 0.45) * 1.3;               // rêu: mảng lớn
    const c = [b.c[i * 3], b.c[i * 3 + 1], b.c[i * 3 + 2]];
    const m = mixc(c, moss, Math.min(0.55, k));
    const out = mixc(m, light, Math.max(0, n2 - 0.72) * 1.6);     // ngói thay mới lác đác
    b.c[i * 3] = out[0]; b.c[i * 3 + 1] = out[1]; b.c[i * 3 + 2] = out[2];
  }
}
const tileVerts = (B) => { const b = B.bufs.get('tileVN|core'); return b ? b.p.length / 3 : 0; };
// điểm mặt mái vnRoof (cạnh i: 0 = −Z, 1 = +X, 2 = +Z, 3 = −X) gần nhất theo phương ngang với (x, z): dò lưới (s, t) rồi tinh
function roofPt(roof, i, x, z, dy = 0) {
  let best = null, bs = 0, bt = 0;
  const test = (s, t) => { if (s < 0 || s > 1 || t < 0 || t > 1) return; const p = roof.surf(i, s, t); const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (!best || d < best) { best = d; bs = s; bt = t; } };
  for (let a = 0; a <= 48; a++) for (let b = 0; b <= 32; b++) test(a / 48, b / 32);
  for (let h = 1 / 48; h > 1e-4; h /= 3) { const s0 = bs, t0 = bt; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) test(s0 + a * h / 3, t0 + b * h / 3); }
  return roof.surf(i, bs, bt, dy);
}

export default {
  build(k) {
    // khung theo trục khối chính (cạnh tây/đông của footprint, lệch 1,5° so với bắc-nam) — mặt tiền TÂY
    const P = k.poly;
    const ox = (P[0][0] + P[1][0] + P[2][0] + P[11][0]) / 4, oz = (P[0][1] + P[1][1] + P[2][1] + P[11][1]) / 4;
    let ux = (P[1][0] - P[0][0] + P[2][0] - P[11][0]) / 2, uz = (P[1][1] - P[0][1] + P[2][1] - P[11][1]) / 2;
    const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;    // local X (≈ nam); local Z = (−uz, ux) ≈ tây
    k.frame(ox, oz, Math.atan2(-uz, ux), k.baseAt(P));
    const B = k.builder({ night: { wash: 0.16, height: 12 }, aliases: { flat: 'stone' } });
    const sheet = templeAtlas('ĐÌNH HÀNG KÊNH', { sub: 'DI TÍCH LỊCH SỬ – VĂN HOÁ QUỐC GIA' });
    const HI = k.hi;

    // ======== ĐẠI ĐÌNH ========
    const PL = 0.55;                                              // nền đá
    const bays = [3.2, 3.6, 3.7, 4.2, 3.7, 3.6, 3.2];             // chái, gian, gian, gian giữa, …
    const W2 = bays.reduce((s, v) => s + v, 0) / 2;               // 12,6
    const CX = [-W2]; for (const b of bays) CX.push(CX[CX.length - 1] + b);
    const ZQ = 4.7, ZC = 2.1;                                     // hàng cột quân / cột cái
    const OVER = 2.4, EAVE = 2.7, RISE = 7.2, TH = 0.24;          // mái: đua 2,4 m, chân mái 2,8 m, nóc 9,5 m, dày 0,24
    const PX = 14.0, PZ = 6.35;                                   // nền (trong đường giọt gianh)

    // -- mái chảy 4 dốc (dựng TRƯỚC: cột/tường/bẩy bám đúng mặt mái thật, kể cả độ võng + đao cong) --
    const t0 = tileVerts(B);
    const roof = vnRoof(B, -W2, -ZQ, W2, ZQ, EAVE, { rise: RISE, over: OVER, lift: 1.2, flare: 0.8, sag: 0.34, ridgeK: 0.56, color: C.tile, under: C.under, ns: seg(HI ? 30 : 22), nt: seg(HI ? 10 : 8), thick: TH, large: true });
    mottle(B, t0);
    vnRidge(B, roof, { w: 0.62, h: 0.9, color: C.ridge, dragons: false, pearl: false });
    ridgeDragonsSolid(B, roof, { width: 3.6, height: 1.8, y: 0.8 });
    ridgeMoon(B, roof);
    {   // dải chỉ tối giữa thân bờ nóc (đắp gờ) — 2 mặt
      const { R0, R1, yr } = roof, L = R1[0] - R0[0];
      B.mat('stucco').color(C.ridgeBand);
      for (const s of [1, -1]) B.box((R0[0] + R1[0]) / 2, yr + 0.38, s * 0.32, L + 0.5, 0.16, 0.02);
    }
    const sideOf = (x, z) => (Math.abs(z) / ZQ >= Math.abs(x) / W2 ? (z > 0 ? 2 : 0) : (x > 0 ? 1 : 3));
    const gam = (x, z, i = sideOf(x, z)) => roofPt(roof, i, x, z, -TH)[1];   // cốt GẦM mái tại (x, z)
    // tường bao lên sát gầm (điểm thấp nhất dọc tường — giữa tường, chỗ võng nhất)
    let yTop = 1e9; for (let x = -W2; x <= W2; x += W2 / 6) yTop = Math.min(yTop, gam(x, ZQ, 2) - 0.04, gam(x, -ZQ, 0) - 0.04);
    for (let z = -ZQ; z <= ZQ; z += ZQ / 3) yTop = Math.min(yTop, gam(W2, z, 1) - 0.04, gam(-W2, z, 3) - 0.04);

    // -- nền: thân đá + gờ bó nền + mặt lát gạch bát; tam cấp 3 gian giữa; bậc phụ 2 hồi --
    B.mat('stone').color(C.stone);
    B.box2(-PX, -0.35, -PZ, PX, PL - 0.08, PZ, { skip: ['bottom', 'top'] });
    B.color(C.stoneDark);
    for (const [x0, z0, x1, z1] of [[-PX - 0.05, PZ - 0.3, PX + 0.05, PZ + 0.05], [-PX - 0.05, -PZ - 0.05, PX + 0.05, -PZ + 0.3], [-PX - 0.05, -PZ + 0.3, -PX + 0.3, PZ - 0.3], [PX - 0.3, -PZ + 0.3, PX + 0.05, PZ - 0.3]]) B.box2(x0, PL - 0.1, z0, x1, PL, z1, { skip: ['bottom'] });
    B.color(C.brickFloor).flatPoly([[-PX + 0.3, -PZ + 0.3], [PX - 0.3, -PZ + 0.3], [PX - 0.3, PZ - 0.3], [-PX + 0.3, PZ - 0.3]], PL - 0.015);
    const SW = CX[5] - CX[2] - 0.6;
    steps(B, 0, PZ + 0.05, PL - 0.18, SW, 3, { rise: 0.18, tread: 0.34, color: C.stone });
    for (const sx of [-1, 1]) {
      B.push().rotateY(sx * Math.PI / 2); steps(B, 0, PX + 0.05, PL - 0.18, 2.4, 3, { rise: 0.18, tread: 0.3, color: C.stone }); B.pop();
      const x = sx * (SW / 2 + 0.2); B.mat('stone').color(C.stoneDark); beam(B, [x, PL + 0.12, PZ + 0.1], [x, 0.2, PZ + 1.05], 0.38, 0.3);   // tay bò đá
    }

    // -- cột: chân tảng đá + thân gỗ lim, ngọn chui vào gầm mái (hàng quân 4 phía; cột cái trong nhà thấy qua song cửa) --
    const nC = seg(14);
    const col = (x, z, r, top) => {
      B.mat('stone').color(C.stone).lathe(x, z, [[r * 1.55, PL - 0.01], [r * 1.55, PL + 0.08], [r * 1.25, PL + 0.2], [r * 1.12, PL + 0.22]], nC, { cap: false });
      B.mat('wood').color(C.lim).lathe(x, z, [[r * 1.04, PL + 0.2], [r, PL + 0.6], [r * 0.93, top]], nC);
    };
    // ngọn cột = gầm mái ở mép NGOÀI thân cột (mái dốc ~45°: lấy tâm thì mép ngoài thủng mặt ngói)
    const colTop = (x, z, r) => Math.min(gam(x, z), gam(x + Math.sign(x) * r * (Math.abs(x) >= W2 - 0.01), z + Math.sign(z) * r)) - 0.05;
    for (const x of CX) for (const z of [ZQ, -ZQ]) col(x, z, 0.24, colTop(x, z, 0.26));
    for (const x of [-W2, W2]) for (const z of [-ZC, ZC]) col(x, z, 0.24, colTop(x, z, 0.26));
    if (HI) for (const x of CX.slice(1, -1)) for (const z of [ZC, -ZC]) col(x, z, 0.3, colTop(x, z, 0.33) - 0.1);

    // -- mặt tiền: ngưỡng + cửa bức bàn (5 gian giữa) + xà + song gỗ trên; 2 chái tường gạch + cửa sổ song con tiện --
    const yTh = PL + 0.28, yDoor = 3.25, yXa = 3.5;
    B.push(); B.onWall([-W2, ZQ], [W2, ZQ]);                      // u = X + W2, z ra ngoài (+Z)
    B.mat('wood').color(C.limDark);
    B.box(W2, PL + 0.14, 0.0, 2 * W2, 0.28, 0.24, { skip: ['bottom'] });   // ngưỡng suốt mặt tiền
    B.color(C.lim).box(W2, (yDoor + yXa) / 2, 0.0, 2 * W2, yXa - yDoor, 0.26);   // xà lòng
    B.box(W2, yTop - 0.09, 0.0, 2 * W2, 0.18, 0.24);             // xà đầu cột (dưới gầm)
    for (let i = 0; i < bays.length; i++) {
      const u0 = CX[i] + W2 + 0.24, u1 = CX[i + 1] + W2 - 0.24, w = u1 - u0, chai = i === 0 || i === bays.length - 1;
      // ô song trên xà: nền tối + chấn song gỗ (HI) | thưa (LO)
      const ys0 = yXa, ys1 = yTop - 0.18;
      B.mat('flat').color(0x865d36).light(0.07); B.quad([u0, ys0, -0.14], [u1, ys0, -0.14], [u1, ys1, -0.14], [u0, ys1, -0.14]); B.light(0);
      B.mat('wood').color(C.latBar);
      const nb = Math.max(2, Math.round(w / (HI ? 0.13 : 0.3)));
      for (let j = 1; j < nb; j++) B.box(u0 + w * j / nb, (ys0 + ys1) / 2, -0.06, HI ? 0.045 : 0.06, ys1 - ys0, 0.06, { skip: ['top', 'bottom', 'nz'] });
      B.box(u0 + w / 2, (ys0 + ys1) / 2, -0.03, w, 0.06, 0.05, { skip: ['nz'] });   // đố ngang giữa
      if (chai) {
        B.mat('stucco').color(C.wall);
        const wy0 = yTh, wy1 = yDoor, wx0 = u0 - 0.02, wx1 = u1 + 0.02, hx0 = u0 + w * 0.22, hx1 = u1 - w * 0.22, hy0 = 1.55, hy1 = 2.75;
        B.poly([[wx0, wy0, 0], [wx1, wy0, 0], [wx1, hy0, 0], [wx0, hy0, 0]]);
        B.poly([[wx0, hy1, 0], [wx1, hy1, 0], [wx1, wy1, 0], [wx0, wy1, 0]]);
        B.poly([[wx0, hy0, 0], [hx0, hy0, 0], [hx0, hy1, 0], [wx0, hy1, 0]]);
        B.poly([[hx1, hy0, 0], [wx1, hy0, 0], [wx1, hy1, 0], [hx1, hy1, 0]]);
        B.color(C.wallBase).box((wx0 + wx1) / 2, wy0 + 0.2, 0.03, wx1 - wx0, 0.4, 0.06, { skip: ['nz', 'bottom'] });
        B.mat('flat').color(C.shadowIn); B.quad([hx0, hy0, -0.2], [hx1, hy0, -0.2], [hx1, hy1, -0.2], [hx0, hy1, -0.2]);
        B.mat('wood').color(C.doorFrame);
        B.box((hx0 + hx1) / 2, hy0 - 0.05, 0.02, hx1 - hx0 + 0.2, 0.1, 0.16); B.box((hx0 + hx1) / 2, hy1 + 0.05, 0.02, hx1 - hx0 + 0.2, 0.1, 0.16);
        for (const hx of [hx0, hx1]) B.box(hx, (hy0 + hy1) / 2, 0.0, 0.08, hy1 - hy0, 0.12, { skip: ['nz'] });
        const ns = HI ? 7 : 4;
        for (let j = 0; j < ns; j++) { const x = hx0 + (hx1 - hx0) * (j + 0.5) / ns; if (HI) B.lathe(x, -0.08, [[0.035, hy0], [0.05, hy0 + 0.3], [0.03, (hy0 + hy1) / 2], [0.05, hy1 - 0.3], [0.035, hy1]], 6); else B.box(x, (hy0 + hy1) / 2, -0.08, 0.07, hy1 - hy0, 0.07); }
        continue;
      }
      // cửa bức bàn: 4 cánh / gian; mỗi cánh: tấm ván + khung (2 đố đứng, 6 đố ngang) chia ô song trên (thoáng), ô hộc nhỏ,
      // ô lớn chạm giữa, ô dưới. FIXER v2: ô trên cùng là SONG THOÁNG (lòng tối vừa + chấn song sáng) — đọc được từ sân 24 m.
      const nl = 4, lw = w / nl, H = yDoor - yTh, yL0 = yTh + H * 0.79, yL1 = yDoor - 0.09;
      B.mat('wood').color(C.limDoor);
      B.quad([u0, yTh, -0.06], [u1, yTh, -0.06], [u1, yL0, -0.06], [u0, yL0, -0.06]);
      B.mat('flat').color(C.latBack); B.quad([u0, yL0, -0.06], [u1, yL0, -0.06], [u1, yDoor, -0.06], [u0, yDoor, -0.06]);
      B.mat('wood');
      if (!HI) {   // TIER 1: đố ngang suốt gian + chấn song thưa (vẫn đọc 3 tầng ô + song thoáng)
        B.color(C.doorFrame);
        for (const f of [0.235, 0.755]) B.box((u0 + u1) / 2, yTh + H * f, -0.035, w, 0.13, 0.05, { skip: ['nz'] });
        B.box((u0 + u1) / 2, yDoor - 0.05, -0.035, w, 0.1, 0.05, { skip: ['nz'] });
        B.color(C.latBar); const nb = Math.max(4, Math.round(w / 0.22));
        for (let j = 1; j < nb; j++) B.box(u0 + w * j / nb, (yL0 + yL1) / 2, -0.04, 0.05, yL1 - yL0, 0.04, { skip: ['nz', 'top', 'bottom'] });
      }
      for (let j = 0; j < nl; j++) {
        const a = u0 + j * lw, cxl = a + lw / 2;
        if (j) B.color(C.doorGap).box(a, (yTh + yDoor) / 2, -0.025, 0.035, H, 0.05, { skip: ['nz', 'top', 'bottom'] });   // khe cánh
        if (!HI) continue;
        B.color(C.doorFrame);
        for (const s of [-1, 1]) B.box(cxl + s * (lw / 2 - 0.06), (yTh + yDoor) / 2, -0.03, 0.09, H, 0.06, { skip: ['nz', 'top', 'bottom'] });
        for (const f of [0.0, 0.2, 0.27, 0.72, 0.79, 1.0]) B.box(cxl, yTh + H * f + (f === 0 ? 0.045 : f === 1 ? -0.045 : 0), -0.03, lw - 0.12, 0.09, 0.06, { skip: ['nz'] });
        B.color(C.doorCarve).box(cxl, yTh + H * 0.495, -0.045, lw * 0.42, H * 0.3, 0.03, { skip: ['nz'] });   // ô hộc chạm nổi giữa
        B.color(C.latBar);
        const ns = 4; for (let q = 1; q < ns; q++) B.box(a + 0.1 + (lw - 0.2) * q / ns, (yL0 + yL1) / 2, -0.04, 0.035, yL1 - yL0, 0.035, { skip: ['nz', 'top', 'bottom'] });   // chấn song ô trên
        B.box(cxl, (yL0 + yL1) / 2 + 0.02, -0.04, lw - 0.16, 0.035, 0.035, { skip: ['nz'] });
      }
    }
    B.pop();

    // -- tường hồi (2 đầu) + tường hậu: gạch trát vàng xỉn, chân tường; ô thoáng song gỗ --
    const wallSeg = (p0, p1, holeW, open = null) => {
      B.push(); const L = B.onWall(p0, p1);
      const holes = [];
      if (holeW) holes.push({ u0: L / 2 - holeW / 2, u1: L / 2 + holeW / 2, v0: 1.7, v1: 2.9 });
      if (open) holes.push({ u0: open[0], u1: open[1], v0: yTh, v1: yDoor, cap: C.shadowIn });
      B.mat('stucco').color(C.wall); B.wall(L, PL, yTop, holes, { depth: 0.3 });
      B.color(C.wallBase); B.box(L / 2, PL + 0.2, 0.03, L, 0.4, 0.06, { skip: ['nz', 'bottom'] });   // chân tường
      if (holeW) {
        B.mat('wood').color(C.lim);
        const n = HI ? 6 : 3; for (let j = 0; j < n; j++) B.box(L / 2 - holeW / 2 + holeW * (j + 0.5) / n, 2.3, -0.12, 0.07, 1.2, 0.07);
      }
      B.mat('wood').color(C.lim).box(L / 2, yTop - 0.09, 0.03, L, 0.18, 0.08, { skip: ['nz'] });   // xà đầu tường
      B.pop();
    };
    wallSeg([W2, ZQ], [W2, -ZQ], 1.4);                           // hồi phải (+X ≈ nam)
    wallSeg([-W2, -ZQ], [-W2, ZQ], 1.4);                         // hồi trái
    wallSeg([W2, -ZQ], [-W2, -ZQ], 0, [W2 - 3.0, W2 + 3.0]);     // hậu (cửa giữa thông ống muống)

    // -- bẩy hiên: thanh gỗ chéo từ đầu cột quân vươn ra đỡ tàu mái (bám mặt mái thật) + đấu kê --
    B.mat('wood').color(C.lim);
    const bay = (x, z, dx, dz) => {   // cột (x,z), hướng ra ngoài (dx,dz)
      const i = sideOf(x + dx * 3, z + dz * 3);
      const pi = [x, gam(x + dx * 0.3, z + dz * 0.3, i) - 0.3, z];
      const xo = x + dx * (OVER - 0.3), zo = z + dz * (OVER - 0.3), po = [xo, gam(xo, zo, i) - 0.14, zo];
      beam(B, pi, po, 0.15, 0.2);
      if (HI) B.box(x + dx * 0.2, pi[1] - 0.05, z + dz * 0.2, Math.abs(dx) > 0.5 ? 0.42 : 0.3, 0.2, Math.abs(dx) > 0.5 ? 0.3 : 0.42);   // đấu kê
    };
    for (const x of CX) { bay(x, ZQ, 0, 1); bay(x, -ZQ, 0, -1); }
    for (const sx of [1, -1]) for (const z of [-ZC, ZC, -ZQ, ZQ]) bay(sx * W2, z, sx, 0);
    // tàu mái: dầm viền bám dưới mép mái suốt 4 cạnh (cong theo đao)
    for (let i = 0; i < 4; i++) {
      const pts = [], n = seg(HI ? 40 : 24), dE = 0.3 / (ZQ + OVER);
      for (let j = 0; j <= n; j++) pts.push(roof.surf(i, j / n, dE, -TH - 0.1));
      B.tube(pts, 0.09, 4);
    }

    // ======== ỐNG MUỐNG + HẬU CUNG (trên trục) ========
    const PL2 = 0.45, OMX = 3.1, OMZ1 = -12.1, HCX = 4.7, HCZ1 = -16.9, E2 = 3.0, TH2 = 0.2;
    // mái hậu cung: chảy 4 dốc nhỏ, đao thấp (dựng trước để tường bám gầm)
    const t2 = tileVerts(B);
    const roof2 = vnRoof(B, -HCX, HCZ1, HCX, OMZ1, E2, { rise: 3.6, over: 1.15, lift: 0.55, flare: 0.45, sag: 0.18, ridgeK: 0.42, color: C.tile, under: C.under, ns: seg(HI ? 18 : 12), nt: seg(HI ? 7 : 5), thick: TH2 });
    mottle(B, t2);
    vnRidge(B, roof2, { w: 0.4, h: 0.5, color: C.ridge, dragons: false, pearl: HI });
    const hcTop = Math.min(roofPt(roof2, 2, 0, OMZ1, -TH2)[1], roofPt(roof2, 0, 0, HCZ1, -TH2)[1], roofPt(roof2, 1, HCX, (OMZ1 + HCZ1) / 2, -TH2)[1]) - 0.04;
    // mái ống muống: 2 dốc dọc trục, đâm vào gầm mái đại đình và mái hậu cung (giao tuyến tự nhiên)
    const t1 = tileVerts(B), OMY = E2 + 0.35, OMP = 0.62;
    gableRoof(B, -OMX, OMZ1 - 0.6, OMX, -3.6, OMY, { pitch: OMP, over: 0.75, matKey: 'tileVN', color: C.tile, gable: null, along: 'z' });
    mottle(B, t1);
    // nền
    B.mat('stone').color(C.stone);
    B.box2(-OMX - 0.5, -0.35, OMZ1, OMX + 0.5, PL2, -PZ, { skip: ['bottom'] });
    B.box2(-HCX - 0.5, -0.35, HCZ1 - 0.5, HCX + 0.5, PL2, OMZ1, { skip: ['bottom'] });
    // tường ống muống (2 bên) + hậu cung (4 phía; mặt trước chỉ phần lộ 2 bên ống muống)
    const wall2 = (p0, p1, h, win = false) => {
      B.push(); const L = B.onWall(p0, p1);
      const holes = win ? [{ u0: L / 2 - 0.5, u1: L / 2 + 0.5, v0: 1.4, v1: 2.2 }] : [];
      B.mat('stucco').color(C.wall); B.wall(L, PL2, h, holes, { depth: 0.25 });
      B.color(C.wallBase); B.box(L / 2, PL2 + 0.2, 0.03, L, 0.4, 0.06, { skip: ['nz', 'bottom'] });
      if (win) { B.mat('wood').color(C.lim); for (let j = 0; j < 4; j++) B.box(L / 2 - 0.5 + (j + 0.5) / 4, 1.8, -0.1, 0.06, 0.8, 0.06); }
      B.mat('wood').color(C.lim).box(L / 2, h - 0.08, 0.03, L, 0.16, 0.08, { skip: ['nz'] });
      B.pop();
    };
    const omTop = OMY - 0.08;                                     // gầm mái ống muống tại tường
    wall2([OMX, -ZQ], [OMX, OMZ1], omTop, true);
    wall2([-OMX, OMZ1], [-OMX, -ZQ], omTop, true);
    wall2([HCX, OMZ1], [HCX, HCZ1], hcTop, true);
    wall2([HCX, HCZ1], [-HCX, HCZ1], hcTop);
    wall2([-HCX, HCZ1], [-HCX, OMZ1], hcTop, true);
    wall2([-HCX, OMZ1], [-OMX, OMZ1], hcTop);
    wall2([OMX, OMZ1], [HCX, OMZ1], hcTop);

    // ======== NGHI MÔN tứ trụ (bờ đông ao bán nguyệt, x ≈ 223) + tường cánh ========
    const GZ = k.toLocal(223.5, k.F.oz)[1];   // cách bờ ao ~6 m
    const tru = (x, h, w) => {
      B.mat('stone').color(C.stone).box(x, 0.3, GZ, w + 0.4, 0.6, w + 0.4, { skip: ['bottom'] });
      const y0 = 0.6, yl = h - 1.55;
      B.mat('stucco').color(C.gate).box(x, (y0 + yl) / 2, GZ, w, yl - y0, w, { skip: ['bottom', 'top'] });
      B.color(C.gateTrim).box(x, y0 + 0.12, GZ, w + 0.12, 0.24, w + 0.12, { skip: ['bottom'] });
      B.box(x, yl + 0.09, GZ, w + 0.18, 0.18, w + 0.18);
      B.box(x, yl + 0.18 + 0.42, GZ, w * 0.9, 0.84, w * 0.9, { skip: ['bottom'] });             // lồng đèn
      B.box(x, yl + 1.02 + 0.08, GZ, w + 0.3, 0.16, w + 0.3);                                     // mũ
      const s = (w + 0.3) / 2;
      B.lathe(x, GZ, [[s * Math.SQRT2, yl + 1.18], [s * 0.55 * Math.SQRT2, yl + 1.42], [0.001, yl + 1.5]], 4, { facets: true, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 });
      B.color(C.gateTrim).lathe(x, GZ, [[0.001, yl + 1.45], [w * 0.22, yl + 1.55], [w * 0.24, yl + 1.78], [w * 0.12, yl + 2.0], [0.001, yl + 2.2]], seg(8));   // búp sen
      // ô CÂU ĐỐI (mặt trước/sau): tấm vữa nền sẫm hơn thân trụ + khung gờ sáng + nét chữ đắp nổi cách điệu (không phải chữ thật);
      // ô thoáng lồng đèn: lòng sẫm VỪA + chữ thập gờ sáng (FIXER v1 — bản đầu tấm đen suốt thân + lỗ đen vuông ⇒ "nhà hiện đại")
      for (const sz of [1, -1]) {
        const zf = GZ + sz * (w / 2 + 0.006), a = x - w * 0.27, b = x + w * 0.27, ya = y0 + 0.55, yb = yl - 0.35;
        const fq = (x0, x1, y0q, y1q, z) => { const q = [[x0, y0q, z], [x1, y0q, z], [x1, y1q, z], [x0, y1q, z]]; B.poly(sz > 0 ? q : [q[1], q[0], q[3], q[2]]); };
        B.mat('stucco').color(C.gatePanel); fq(a, b, ya, yb, zf);
        B.color(C.gateTrim);
        for (const [x0, x1, y0q, y1q] of [[a - 0.05, b + 0.05, ya - 0.05, ya], [a - 0.05, b + 0.05, yb, yb + 0.05], [a - 0.05, a, ya, yb], [b, b + 0.05, ya, yb]]) fq(x0, x1, y0q, y1q, zf + sz * 0.012);
        if (HI) { B.color(0x9e8f6c); const nch = Math.max(3, Math.floor((yb - ya) / 0.42)); for (let c = 0; c < nch; c++) { const yc = ya + (c + 0.5) * (yb - ya) / nch, hw = (b - a) * 0.28; fq(x - hw, x + hw, yc - 0.03, yc + 0.03, zf + sz * 0.01); fq(x - 0.03, x + 0.03, yc - 0.13, yc + 0.13, zf + sz * 0.01); } }
        const zl = GZ + sz * (w * 0.45 + 0.006), c = x - w * 0.2, d = x + w * 0.2, l0 = yl + 0.4, l1 = yl + 0.86;
        B.mat('flat').color(0xe2bc7c).light(0.52); fq(c, d, l0, l1, zl); B.light(0);
        B.mat('stucco').color(C.gateTrim); fq(x - 0.035, x + 0.035, l0, l1, zl + sz * 0.012); fq(c, d, (l0 + l1) / 2 - 0.035, (l0 + l1) / 2 + 0.035, zl + sz * 0.012);
      }
      k.collider(x, GZ, w * 0.75);
    };
    const GX1 = 2.3, GX2 = 5.9;
    // ---- SÂN TRƯỚC NGHI MÔN + BỜ AO (FIXER v1): bản đầu nghi môn đứng sát mép ao đất trơ (vách bê tông dựng đứng, không bờ).
    // Dò mép ao theo đất thật (k.ground < LAND_H − 0,6) dọc +Z (ra ao) cho từng x; lát đá từ chân nghi môn tới mép, bờ kè đá
    // (gờ đá + lan can đá thấp, trụ vuông mỗi ~1,8 m) chạy theo đúng đường cong ao.
    {
      const edge = [], XS = 10.5;
      for (let x = -XS; x <= XS + 1e-6; x += XS / 7) {
        let z = GZ + 0.8;
        for (; z < GZ + 16; z += 0.25) { const [wx, wz] = k.toWorld(x, z); if (k.ground(wx, wz) < k.LAND_H - 0.6) break; }
        edge.push([x, Math.max(GZ + 1.2, z - 0.35)]);
      }
      B.mat('stone').color(0xa29d92);
      B.flatPoly([[-XS, GZ - 0.6], [XS, GZ - 0.6], ...edge.slice().reverse()], 0.03);
      const top = 0.55;
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i], b = edge[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        B.color(0x8f8a7f).box(mx, -0.45, mz + 0.05, L + 0.06, 1.0 + 0.0, 0.5, { ry });                  // gờ kè (che mép vách ao)
        B.color(0xb2ada2).box(mx, top + 0.05, mz, L + 0.04, 0.1, 0.24, { ry, skip: ['bottom'] });          // tay vịn đá
        B.color(0x9c978b).box(mx, 0.22, mz, L, 0.2, 0.2, { ry, skip: ['bottom'] });                         // thanh dưới
        if (HI) for (let q = 1; q < 4; q++) { const t = q / 4; B.box(a[0] + (b[0] - a[0]) * t, (0.32 + top) / 2, a[1] + (b[1] - a[1]) * t, 0.12, top - 0.32, 0.12, { ry, skip: ['bottom', 'top'] }); }   // con tiện vuông
        B.color(0xa7a296).box(a[0], (top + 0.2) / 2, a[1], 0.3, top + 0.2, 0.3, { ry, skip: ['bottom'] });    // trụ
        if (i === edge.length - 2) B.box(b[0], (top + 0.2) / 2, b[1], 0.3, top + 0.2, 0.3, { ry, skip: ['bottom'] });
        k.solid([[a[0], a[1] - 0.2], [b[0], b[1] - 0.2], [b[0], b[1] + 0.2], [a[0], a[1] + 0.2]], 0.9);
      }
    }
    tru(-GX1, 6.4, 0.95); tru(GX1, 6.4, 0.95); tru(-GX2, 4.9, 0.75); tru(GX2, 4.9, 0.75);
    for (const sx of [-1, 1]) {   // tường cánh giữa trụ chính và trụ phụ: mái ngói nhỏ + ô hoa gió
      const a = sx * (GX1 + 0.48), b = sx * (GX2 - 0.38), x0 = Math.min(a, b), x1 = Math.max(a, b);
      // tường cánh: ô hộc đắp nổi (khung gờ sáng + nền sẫm nhẹ + mặt nguyệt tròn) — KHÔNG lỗ (bản đầu 4 ô đen đọc như cửa sổ nhà)
      B.mat('stucco').color(C.gate).box((x0 + x1) / 2, 1.35, GZ, x1 - x0, 2.7, 0.42, { skip: ['bottom'] });
      const pw = (x1 - x0) * 0.62, pcx = (x0 + x1) / 2;
      B.color(C.gateTrim).box(pcx, 1.65, GZ, pw + 0.12, 1.12, 0.46);
      B.color(C.gatePanel).box(pcx, 1.65, GZ, pw - 0.06, 0.94, 0.48);
      if (HI) for (const sz of [1, -1]) { B.push().translate(pcx, 1.65, GZ + sz * 0.24).rotateX(sz * Math.PI / 2); B.color(C.gateTrim).lathe(0, 0, [[0.001, 0], [0.26, 0], [0.26, 0.03], [0.2, 0.05], [0.001, 0.05]], seg(12)); B.pop(); }
      B.color(C.gateTrim).box((x0 + x1) / 2, 0.3, GZ, x1 - x0 + 0.04, 0.6, 0.48, { skip: ['bottom'] });   // chân tường cánh
      gableRoof(B, x0 - 0.05, GZ - 0.21, x1 + 0.05, GZ + 0.21, 2.7, { pitch: 0.5, over: 0.28, matKey: 'tileVN', color: C.tile, gable: 'stucco', gableColor: C.gate, along: 'x' });
      k.solid([[x0, GZ - 0.3], [x1, GZ - 0.3], [x1, GZ + 0.3], [x0, GZ + 0.3]], 3.2);
    }

    // ======== SÂN GẠCH + BIA TÊN ========
    const YZ0 = PZ + 1.1, YZ1 = GZ - 0.9, YX = 13.5;
    B.use('pave', paveMat(), { tile: 2.4, raw: false });
    B.color(C.pave).flatPoly([[-YX, YZ0], [YX, YZ0], [YX, YZ1], [-YX, YZ1]], 0.05);
    B.mat('stone');
    B.color(C.yardEdge);
    for (const [a, b] of [[[-YX, YZ0], [-YX, YZ1]], [[YX, YZ1], [YX, YZ0]], [[-YX, YZ1], [YX, YZ1]]]) beam(B, [a[0], 0.04, a[1]], [b[0], 0.04, b[1]], 0.3, 0.1);
    B.flatPoly([[-PX - 0.3, PZ], [PX + 0.3, PZ], [PX + 0.3, YZ0], [-PX - 0.3, YZ0]], 0.05);   // dải đá trước nền
    B.color(C.path).flatPoly([[-1.6, YZ0], [1.6, YZ0], [1.6, YZ1], [-1.6, YZ1]], 0.07);   // lối giữa lát đá (nghi môn → tam cấp)
    for (const sx of [-1, 1]) beam(B, [sx * 1.7, 0.05, YZ0], [sx * 1.7, 0.05, YZ1], 0.2, 0.08);
    // (bỏ mạch đá chia ô 5 m của bản đầu — gạch Bát Tràng 0,3 m cho đúng tỉ lệ)
    // bia: bệ đá + thân bia + mũ, mặt bia quay ra sân (+Z), đặt lệch phải tam cấp
    const SX = 7.6, SZ = PZ + 3.2;
    B.mat('stone').color(C.stoneDark).box(SX, 0.2, SZ, 2.5, 0.4, 0.9, { skip: ['bottom'] });
    B.color(C.stele).box(SX, 0.4 + 0.75, SZ, 2.1, 1.5, 0.42, { skip: ['bottom'] });
    B.color(C.stoneDark).box(SX, 1.9 + 0.1, SZ, 2.35, 0.2, 0.56, { skip: ['bottom'] });
    const S = B;
    S.use('templeDetail', sheet.material).color(0xffffff);
    S.quad([SX - 0.95, 0.55, SZ + 0.215], [SX + 0.95, 0.55, SZ + 0.215], [SX + 0.95, 1.75, SZ + 0.215], [SX - 0.95, 1.75, SZ + 0.215], sheet.sign);

    // Đèn hiên theo năm gian giữa; tĩnh ở mọi TIER/reduced-motion.
    for (let i=1;i<=5;i++) lantern(B,(CX[i]+CX[i+1])/2,ZQ+2.0,3.0,{size:1.12});

    // ======== VA CHẠM ========
    k.solid([[-PX, -PZ], [PX, -PZ], [PX, PZ], [-PX, PZ]], EAVE + RISE);
    k.solid([[-HCX - 0.5, HCZ1 - 0.5], [HCX + 0.5, HCZ1 - 0.5], [HCX + 0.5, OMZ1], [OMX + 0.5, OMZ1], [OMX + 0.5, -PZ], [-OMX - 0.5, -PZ], [-OMX - 0.5, OMZ1], [-HCX - 0.5, OMZ1]], E2 + 3.6);
    k.collider(SX, SZ, 1.2);
    return { entrance: { point: k.toWorld(0, PZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: west-facing main steps */ face: 'west', plan: 'chữ Đinh', ridge: +(EAVE + RISE).toFixed(1) };
  },
};
