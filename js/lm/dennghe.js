// js/lm/dennghe.js — ĐỀN NGHÈ (đền thờ Nữ tướng Lê Chân, 53 Lê Chân, góc Mê Linh) TỰ DỰNG (LMPROC 22/10/2026 — thay GLB Meshy
// gỡ vì bản quyền). Chuẩn: cầu Hoàng Văn Thụ — tỉ lệ từ DỮ LIỆU, hình sạch, vật liệu thủ tục, LOD theo TIER.
//
// DỮ LIỆU (không đoán): 12 way OSM nhà đền CÓ TÊN (tools/osm_buildings.json, id 680305267…300) — Hau Cung (hậu cung, sát Mê
// Linh), Thieu Huong (thiêu hương), Giai Vu ×2 (giải vũ bắc/nam), Tien Bai (tiền bái 7 × 16 m, MẶT TIỀN QUAY ĐÔNG ra sân),
// Tu phu + Ta/Huu Mac (tứ phủ + 2 nhà mạc phía nam sân), Nha Khach, Nha Bep, Nha Bia, Lau Hoa Vang ⇒ bố cục chữ CÔNG
// tiền bái – thiêu hương – hậu cung trục đông–tây; sân đền phía đông, cổng chính ra phố Lê Chân (node OSM 6380148018 ở mép sân).
// Khung = khung PHỐ (Mê Linh × Lê Chân vuông góc, xoay 5,95° so với trục x): gốc O = giao 2 đường chỉ giới (tâm đường ROADS_DT
// + nửa lòng đường + vỉa hè, khớp mép RB 5408/5407), local x = a (đông, dọc Lê Chân), local z = s (nam, dọc Mê Linh).
// ẢNH THẬT (chỉ đối chiếu nội bộ): pano_482 h045/h090/h135/h180 (Mê Linh nhìn đông): hậu cung tường GẠCH ĐỎ TRẦN không cửa,
// đai xanh xám dưới diềm, mái 2 tầng chồng diêm ngói vảy nâu, DIỀM GỖ THẾP VÀNG chạm dưới cả 2 tầng mái, tầng diêm ô gỗ chạm
// sẫm; trụ góc xanh xám có ô chạm + đèn lồng ở góc tây-bắc (đo: phương vị 79°, cao ~7 m, đúng góc hậu cung OSM); tường rào
// gạch đỏ cao ~2,2 m, trụ áp + gờ xanh xám, dải gạch men xanh hoa chanh; cổng phụ trên Mê Linh (cách góc ~15 m, trụ xanh, viền
// vàng, cửa gỗ) rồi tới dãy shophouse; cờ hội ngũ sắc. Đo trong ảnh: mái dưới ~3,7–3,9 m, nóc trên ~8–8,5 m.
// Phần KHÔNG thấy từ phố (mặt tiền tiền bái, sân, tứ phủ) dựng theo kiểu đền Bắc Bộ cuối Nguyễn cùng vật liệu (gạch trần, trụ
// xanh xám, cửa gỗ son) — không sao chép công trình/hình ảnh nào.
//
// HIỆU NĂNG: 5 material lõi (gạch | vữa | ngói ta | gỗ | atlas chi tiết) + 'flat' (≈ 0 call) — biển tên vẽ trong atlas (không
// thêm call). TIER 1: bỏ rồng/cột hiên/câu đối/ô chạm nhỏ, ô diêm gộp, đoạn tròn ½.
import * as THREE from 'three';
import { LITE } from '../device.js';
import { SIDEWALK_TOP } from '../xsection.js';
import { rng, hashStr, HI, seg, vnRoof, vnRidge, gableRoof, material } from './kit.js';

// ---- khung phố (world): O + a·E + s·S ----
const O = [-174.08, 311.41], TH = 0.10389;   // local +x → (cos TH, −sin TH) = dọc Lê Chân về đông; +z → (sin TH, cos TH) = nam

// ---- màu (sRGB, đo trên ảnh pano_482 rồi bù sáng) ----
const C = {
  bg: 0x66788a, bgD: 0x55657a, bgL: 0x7d8d9c,     // xanh xám (trụ, gờ, đai)
  white: 0xf4f4f4, roofLo: 0x8e6a56, roofHi: 0x986452, roofHC: 0x8a6e60, ridge: 0x7f6d60,
  under: 0x9a7658,   // FIXER v1: mặt dưới mái (ván lót + rui) — bản đầu woodD 0x4a3122 úp xuống ra tấm đen trên đầu người đứng sân
  woodD: 0x4a3122, diem: 0xc08a5c, lacq: 0x8a2a1c, gold: 0xc9a24a, yellow: 0xd8b15c, cream: 0xe2d2a6,
  stone: 0xa7a296, pave: 0xaaa098, urn: 0x5d4b33, iron: 0x2b2b2b, flagPole: 0x6b5a46, hydrant: 0xc1201a,
};

// =================================================================================================================
// TEXTURE (canvas, cache module; LITE ½ độ phân giải). Gạch: 1 tile = 1 m (16 hàng, 4 viên/hàng, so le).
const _tx = new Map();
function canvasTex(key, w, h, draw, { repeat = true } = {}) {
  let t = _tx.get(key); if (t) return t;
  const q = LITE ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = Math.round(w * q); cv.height = Math.round(h * q);
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  draw(g, w, h, rng(hashStr(key)));
  t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _tx.set(key, t); return t;
}
const rgba = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
function drawBrick(g, w, h, r) {
  const rows = 16, cols = 4, rh = h / rows, cw = w / cols, m = rh * 0.16;
  g.fillStyle = rgba(186, 178, 164); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = rgba(r() < 0.5 ? 140 : 210, r() < 0.5 ? 132 : 200, 180, 0.25); g.fillRect(r() * w, r() * h, 2, 2); }
  const col = []; for (let j = 0; j < rows; j++) { col.push([]); for (let i = 0; i < cols; i++) {
    const t = r(); col[j].push(t < 0.12 ? [112 + r() * 20, 66 + r() * 12, 54 + r() * 10] : t < 0.27 ? [188 + r() * 16, 128 + r() * 16, 100 + r() * 12] : [158 + r() * 24, 96 + r() * 16, 76 + r() * 12]);
  } }
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * cw + (j & 1) * cw / 2, y = j * rh, [R, G, B] = col[j][((i % cols) + cols) % cols];
    g.fillStyle = rgba(R, G, B); g.fillRect(x + m * 0.6, y + m * 0.5, cw - m * 1.2, rh - m);
    g.fillStyle = rgba(255, 235, 215, 0.10); g.fillRect(x + m * 0.6, y + m * 0.5, cw - m * 1.2, rh * 0.2);
    g.fillStyle = rgba(30, 10, 5, 0.16); g.fillRect(x + m * 0.6, y + rh - m * 0.5 - rh * 0.18, cw - m * 1.2, rh * 0.18);
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = rgba(r() < 0.5 ? 60 : 230, r() < 0.5 ? 30 : 190, 20, 0.10 + r() * 0.08); g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  for (let i = 0; i < 14; i++) { const x = r() * w, L = 60 + r() * 260, gr = g.createLinearGradient(0, 0, 0, L); gr.addColorStop(0, rgba(40, 30, 25, 0.16)); gr.addColorStop(1, rgba(40, 30, 25, 0)); g.fillStyle = gr; g.fillRect(x, 0, 6 + r() * 14, L); }
}
// ATLAS chi tiết 1024²: vùng [x0, y0, x1, y1] px (y xuống). Nền trong suốt (alphaTest) cho ô tròn/cờ.
const AW = 1024;
const RG = {
  carve: [4, 4, 252, 316],          // ô gỗ chạm tầng diêm (≈ 1 × 1,25 m)
  fascia: [260, 4, 1020, 60],       // diềm gỗ thếp vàng (4 mô-típ lặp, mỗi ¼ ≈ 0,75 m)
  grill: [260, 68, 764, 188],       // dải gạch men hoa chanh 4 ô + khung
  grill1: [772, 68, 892, 188],      // 1 ô gạch men + khung
  door: [4, 324, 252, 700],         // cửa gỗ son 2 cánh
  round: [260, 196, 508, 444],      // cửa sổ tròn gạch men (góc trong suốt)
  sign: [516, 196, 1020, 316],      // biển "ĐỀN NGHÈ" (tên chính thức)
  couplet: [516, 324, 572, 700],    // câu đối đắp nổi trên trụ (nét hoa văn cách điệu, không phải chữ thật)
  flag: [580, 324, 828, 572],       // cờ hội ngũ sắc đuôi răng cưa (nền trong suốt)
  stele: [836, 324, 1020, 572],     // mặt bia đá
  lantern: [836, 580, 1020, 700],   // ô đèn lồng (giấy vàng khung đỏ)
  cart: [580, 580, 828, 700],       // ô hộc đắp nổi đầu trụ
  gable: [260, 452, 508, 700],      // đầu hồi: mặt nguyệt/chữ thọ tròn (nền trong suốt)
};
function rr(g, x, y, w, h, rad) { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); }
function scroll(g, cx, cy, s, a0, dir = 1) {   // hoa văn mây cuộn
  g.beginPath(); for (let t = 0; t <= 1; t += 0.05) { const a = a0 + dir * t * 4.2, rad = s * (1 - t * 0.8); const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad; if (t === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
}
function drawAtlas(g, W, H, r) {
  g.clearRect(0, 0, W, H);
  // --- ô gỗ chạm tầng diêm ---
  // FIX w2-minor (23/10): bản cũ nền #3a2418→#2a180f + nét #120a06 — tầng diêm nằm trong bóng mái trên (chỉ nhận sáng trời) nên
  // ra DẢI ĐEN như khe rỗng ở TIER 3 (pano_482 h090). Quy tắc §5b gỗ trong bóng hiên: màu SÁNG như gỗ lau dầu dưới nắng, tách
  // tầng sáng–tối rõ, lòng nâu không đen. Ảnh: ô chạm nâu vừa, khung gỗ sáng, giữa ô là SONG THOÁNG (lòng nâu sẫm + chấn song sáng).
  { const [x0, y0, x1, y1] = RG.carve, w = x1 - x0, h = y1 - y0;
    g.fillStyle = '#d6a272'; g.fillRect(x0, y0, w, h);                                   // đố khung (bắt sáng)
    const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#b98458'); gr.addColorStop(1, '#9a6a44');
    g.fillStyle = gr; g.fillRect(x0 + 14, y0 + 14, w - 28, h - 28);                       // tấm ô hộc
    g.strokeStyle = '#5c3c27'; g.lineWidth = 3; g.strokeRect(x0 + 15, y0 + 15, w - 30, h - 30);
    // song thoáng giữa ô: lòng nâu sẫm + chấn song dọc/ngang sáng
    const sx0 = x0 + w * 0.2, sx1 = x1 - w * 0.2, sy0 = y0 + h * 0.3, sy1 = y1 - h * 0.3;
    g.fillStyle = '#4c3828'; g.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
    g.fillStyle = '#d8aa78';
    for (let q = 1; q < 6; q++) g.fillRect(sx0 + q * (sx1 - sx0) / 6 - 3, sy0, 6, sy1 - sy0);
    for (let q = 1; q < 4; q++) g.fillRect(sx0, sy0 + q * (sy1 - sy0) / 4 - 2.5, sx1 - sx0, 5);
    g.strokeStyle = '#e2b47e'; g.lineWidth = 6; g.strokeRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
    // hoa văn mây cuộn chạm nổi trên/dưới song: bóng nâu + gờ sáng
    g.lineWidth = 5; g.lineCap = 'round';
    for (const [cx, cy, s, a, d] of [[0.32, 0.17, 0.11, 2, -1], [0.68, 0.17, 0.11, 1, 1], [0.32, 0.83, 0.11, 4, 1], [0.68, 0.83, 0.11, 3, -1]]) {
      g.strokeStyle = '#6a4630'; scroll(g, x0 + cx * w + 2, y0 + cy * h + 3, s * w, a, d);
      g.strokeStyle = '#ecc488'; scroll(g, x0 + cx * w, y0 + cy * h, s * w, a, d);
    }
    for (const [cx, cy] of [[0.13, 0.1], [0.87, 0.1], [0.13, 0.9], [0.87, 0.9]]) { g.fillStyle = '#e0b860'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x0 + cx * w + Math.cos(k * 1.571) * 7, y0 + cy * h + Math.sin(k * 1.571) * 7, 6, 4, k * 1.571, 0, 6.3); g.fill(); } }
  }
  // --- diềm thếp vàng: nền đỏ son, dải vàng trên, 4 mô-típ lá cuốn + răng cưa rủ ---
  { const [x0, y0, x1, y1] = RG.fascia, w = x1 - x0, h = y1 - y0, n = 4, mw = w / n;
    g.fillStyle = '#5c1d12'; g.fillRect(x0, y0, w, h);
    g.fillStyle = '#d6aa48'; g.fillRect(x0, y0, w, h * 0.16); g.fillStyle = '#8e6a26'; g.fillRect(x0, y0 + h * 0.16, w, h * 0.04);
    for (let k = 0; k < n; k++) {
      const mx = x0 + k * mw;
      g.strokeStyle = '#e0b858'; g.lineWidth = 4; g.lineCap = 'round';
      scroll(g, mx + mw * 0.3, y0 + h * 0.52, h * 0.24, 0, 1); scroll(g, mx + mw * 0.7, y0 + h * 0.52, h * 0.24, 3.14, -1);
      g.fillStyle = '#d6aa48'; g.beginPath(); g.ellipse(mx + mw * 0.5, y0 + h * 0.55, h * 0.13, h * 0.18, 0, 0, 6.3); g.fill();
      for (let q = 0; q < 6; q++) { const sx = mx + (q + 0.5) * mw / 6; g.beginPath(); g.moveTo(sx - mw / 14, y0 + h * 0.84); g.lineTo(sx + mw / 14, y0 + h * 0.84); g.lineTo(sx, y1); g.closePath(); g.fill(); }
    }
    g.fillStyle = '#a07a30'; g.fillRect(x0, y0 + h * 0.8, w, h * 0.05);
  }
  // --- gạch men hoa chanh (xanh ngọc) ---
  // FIXER v1: ô gạch men xanh lá kiểu song chữ nhật (ảnh 482 h090/h135: dải men xanh ô vuông/chữ nhật, không phải vòng tròn)
  const grillBlock = (x, y, s) => {
    g.fillStyle = '#26352c'; g.fillRect(x, y, s, s);
    const n = 3, c = s / n, m = s * 0.05;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const gx = x + i * c, gy = y + j * c;
      g.fillStyle = '#5f9a72'; g.fillRect(gx + m, gy + m, c - 2 * m, c - 2 * m);
      g.fillStyle = '#26352c'; g.fillRect(gx + c * 0.32, gy + c * 0.32, c * 0.36, c * 0.36);
      g.fillStyle = 'rgba(210,245,215,0.35)'; g.fillRect(gx + m, gy + m, c - 2 * m, c * 0.1);
    }
    g.strokeStyle = '#4a7d5c'; g.lineWidth = s * 0.05; g.strokeRect(x + s * 0.025, y + s * 0.025, s * 0.95, s * 0.95);
  };
  { const [x0, y0, x1, y1] = RG.grill, w = x1 - x0, h = y1 - y0, f = 12;
    g.fillStyle = '#6e7f8f'; g.fillRect(x0, y0, w, h); g.fillStyle = '#56667a'; g.fillRect(x0 + f - 3, y0 + f - 3, w - 2 * f + 6, h - 2 * f + 6);
    const s = (w - 2 * f) / 4; for (let k = 0; k < 4; k++) g.save(), g.beginPath(), g.rect(x0 + f + k * s, y0 + f, s, h - 2 * f), g.clip(), grillBlock(x0 + f + k * s, y0 + f, Math.max(s, h - 2 * f)), g.restore();
  }
  { const [x0, y0, x1, y1] = RG.grill1, w = x1 - x0, f = 12; g.fillStyle = '#6e7f8f'; g.fillRect(x0, y0, w, y1 - y0); grillBlock(x0 + f, y0 + f, w - 2 * f); }
  // --- cửa gỗ son 2 cánh ---
  { const [x0, y0, x1, y1] = RG.door, w = x1 - x0, h = y1 - y0;
    g.fillStyle = '#3a1810'; g.fillRect(x0, y0, w, h);
    for (const lx of [x0 + 6, x0 + w / 2 + 2]) {
      const lw = w / 2 - 8; g.fillStyle = '#8c2a1a'; g.fillRect(lx, y0 + 6, lw, h - 12);
      for (const [fy, fh, kind] of [[0.04, 0.34, 'lat'], [0.42, 0.26, 'pl'], [0.72, 0.24, 'pl']]) {
        const py = y0 + fy * h, ph = fh * h; g.fillStyle = '#6a1e12'; g.fillRect(lx + 10, py, lw - 20, ph);
        g.strokeStyle = '#c9a24a'; g.lineWidth = 3; g.strokeRect(lx + 12, py + 2, lw - 24, ph - 4);
        if (kind === 'lat') { g.strokeStyle = '#b8903e'; g.lineWidth = 3; for (let q = 1; q < 6; q++) { g.beginPath(); g.moveTo(lx + 12 + q * (lw - 24) / 6, py + 4); g.lineTo(lx + 12 + q * (lw - 24) / 6, py + ph - 4); g.stroke(); } for (let q = 1; q < 8; q++) { g.beginPath(); g.moveTo(lx + 14, py + q * ph / 8); g.lineTo(lx + lw - 14, py + q * ph / 8); g.stroke(); } }
        else { g.strokeStyle = '#a07a30'; g.lineWidth = 3; scroll(g, lx + lw / 2, py + ph / 2, ph * 0.28, 0, 1); }
      }
      g.fillStyle = '#d8b050'; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(lx + lw / 2, y0 + h * (0.12 + q * 0.19), 3, 0, 6.3); g.fill(); }
    }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x0 + w / 2 - 3, y0, 6, h);
  }
  // --- cửa sổ tròn gạch men (vành xanh xám) ---
  { const [x0, y0, x1] = RG.round, R = (x1 - x0) / 2, cx = x0 + R, cy = y0 + R;
    g.fillStyle = '#6e7f8f'; g.beginPath(); g.arc(cx, cy, R - 2, 0, 6.3); g.fill();
    g.fillStyle = '#4f5f72'; g.beginPath(); g.arc(cx, cy, R * 0.86, 0, 6.3); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, R * 0.8, 0, 6.3); g.clip();
    const s = R * 0.8 * 2 / 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) grillBlock(cx - R * 0.8 + i * s, cy - R * 0.8 + j * s, s);
    g.restore();
  }
  // --- biển tên chính thức ---
  { const [x0, y0, x1, y1] = RG.sign, w = x1 - x0, h = y1 - y0;
    g.fillStyle = '#7a1f15'; g.fillRect(x0, y0, w, h);
    g.strokeStyle = '#d9b25a'; g.lineWidth = 6; g.strokeRect(x0 + 8, y0 + 8, w - 16, h - 16); g.lineWidth = 2; g.strokeRect(x0 + 18, y0 + 18, w - 36, h - 36);
    g.fillStyle = '#f0c860'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 70; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`;
    while (g.measureText('ĐỀN NGHÈ').width > w * 0.8 && fs > 10) { fs -= 2; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`; }
    g.fillText('ĐỀN NGHÈ', x0 + w / 2, y0 + h * 0.55);
  }
  // --- câu đối đắp nổi: ô chữ cách điệu (nét ngang/dọc kiểu triện — KHÔNG phải chữ thật) ---
  { const [x0, y0, x1, y1] = RG.couplet, w = x1 - x0, h = y1 - y0;
    g.fillStyle = '#5a6a7c'; g.fillRect(x0, y0, w, h); g.fillStyle = '#4b5a6b'; g.fillRect(x0 + 6, y0 + 6, w - 12, h - 12);
    const n = 7, ch = (h - 24) / n, cs = Math.min(w - 20, ch - 8);
    for (let k = 0; k < n; k++) {
      const cx = x0 + w / 2, cy = y0 + 12 + (k + 0.5) * ch, X = cx - cs / 2, Y = cy - cs / 2;
      const strokes = [];
      const nh = 2 + Math.floor(r() * 3); for (let q = 0; q < nh; q++) { const yy = Y + cs * (0.12 + 0.76 * (q + r() * 0.3) / nh), a = r() * 0.35, b = 0.65 + r() * 0.35; strokes.push([X + cs * a, yy, X + cs * b, yy]); }
      const nv = 1 + Math.floor(r() * 2); for (let q = 0; q < nv; q++) { const xx = X + cs * (0.3 + 0.4 * r()), a = r() * 0.3, b = 0.7 + r() * 0.3; strokes.push([xx, Y + cs * a, xx, Y + cs * b]); }
      if (r() < 0.4) strokes.push([X + cs * 0.15, Y + cs * 0.15, X + cs * 0.15, Y + cs * 0.85], [X + cs * 0.85, Y + cs * 0.15, X + cs * 0.85, Y + cs * 0.85]);
      for (const [col, dx, dy] of [['#33404e', 1.5, 1.5], ['#a3b2be', 0, 0]]) { g.strokeStyle = col; g.lineWidth = 3.2; g.lineCap = 'square'; g.beginPath(); for (const [a, b, c, d] of strokes) { g.moveTo(a + dx, b + dy); g.lineTo(c + dx, d + dy); } g.stroke(); }
    }
  }
  // --- cờ đuôi nheo ngũ sắc: cạnh trên = cán, mũi rủ xuống; thân đỏ, viền răng cưa xanh lá/vàng/lam/trắng (nền trong suốt) ---
  { const [x0, y0, x1, y1] = RG.flag, w = x1 - x0;
    const A = [x0 + 4, y0 + 4], Bp = [x1 - 4, y0 + 4], Cc = [x0 + w * 0.68, y1 - 4];
    g.fillStyle = '#c7261b'; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(Bp[0], Bp[1]); g.lineTo(Cc[0], Cc[1]); g.closePath(); g.fill();
    const cols = ['#2f8a3a', '#f2cf3a', '#2d5fb8', '#f4f1e6'];
    for (const [P, Q] of [[Bp, Cc], [Cc, A]]) {
      const N = 9, L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), nx = -(Q[1] - P[1]) / L, ny = (Q[0] - P[0]) / L, d = 26;   // pháp tuyến vào trong
      for (let k = 0; k < N; k++) {
        const t0 = k / N, t1 = (k + 1) / N, p0 = [P[0] + (Q[0] - P[0]) * t0, P[1] + (Q[1] - P[1]) * t0], p1 = [P[0] + (Q[0] - P[0]) * t1, P[1] + (Q[1] - P[1]) * t1];
        g.fillStyle = cols[k % 4]; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineTo(p1[0] + nx * d, p1[1] + ny * d); g.lineTo(p0[0] + nx * d, p0[1] + ny * d); g.closePath(); g.fill();
        g.fillStyle = '#c7261b'; g.beginPath(); g.moveTo(p0[0] + nx * d, p0[1] + ny * d); g.lineTo(p1[0] + nx * d, p1[1] + ny * d); g.lineTo((p0[0] + p1[0]) / 2 + nx * d * 0.35, (p0[1] + p1[1]) / 2 + ny * d * 0.35); g.closePath(); g.fill();
      }
    }
    g.fillStyle = '#f2cf3a'; g.fillRect(A[0], A[1], Bp[0] - A[0], 12);
  }
  // --- mặt bia ---
  { const [x0, y0, x1, y1] = RG.stele, w = x1 - x0, h = y1 - y0;
    g.fillStyle = '#9a968c'; g.fillRect(x0, y0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = rgba(r() < 0.5 ? 70 : 200, r() < 0.5 ? 70 : 196, r() < 0.5 ? 66 : 186, 0.25); g.fillRect(x0 + r() * w, y0 + r() * h, 2, 2); }
    g.strokeStyle = '#6e6a62'; g.lineWidth = 4; g.strokeRect(x0 + 10, y0 + 40, w - 20, h - 50);
    g.strokeStyle = '#77736a'; g.lineWidth = 3; scroll(g, x0 + w * 0.35, y0 + 22, 12, 0, 1); scroll(g, x0 + w * 0.65, y0 + 22, 12, 3.1, -1);
    g.strokeStyle = 'rgba(60,58,52,0.75)'; g.lineWidth = 2;
    for (let c = 0; c < 6; c++) for (let k = 0; k < 9; k++) { const x = x0 + 26 + c * (w - 52) / 5.2, y = y0 + 54 + k * (h - 70) / 9; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y + 4); g.moveTo(x, y - 3); g.lineTo(x, y + 7); g.stroke(); }
  }
  // --- ô đèn lồng ---
  { const [x0, y0, x1, y1] = RG.lantern, w = x1 - x0, h = y1 - y0;
    g.fillStyle = '#7a1f15'; g.fillRect(x0, y0, w, h);
    const gr = g.createRadialGradient(x0 + w / 2, y0 + h / 2, 4, x0 + w / 2, y0 + h / 2, w * 0.5); gr.addColorStop(0, '#fff2c0'); gr.addColorStop(1, '#e0b060');
    g.fillStyle = gr; g.fillRect(x0 + 12, y0 + 12, w - 24, h - 24);
    g.strokeStyle = '#7a1f15'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 + w / 2, y0 + 12); g.lineTo(x0 + w / 2, y1 - 12); g.moveTo(x0 + 12, y0 + h / 2); g.lineTo(x1 - 12, y0 + h / 2); g.stroke();
  }
  // --- ô hộc đắp nổi (đầu trụ) ---
  { const [x0, y0, x1, y1] = RG.cart, w = x1 - x0, h = y1 - y0;
    g.fillStyle = '#5c6c7e'; g.fillRect(x0, y0, w, h);
    g.fillStyle = '#7f90a0'; rr(g, x0 + 12, y0 + 12, w - 24, h - 24, 18); g.fill(); g.fillStyle = '#4e5d6e'; rr(g, x0 + 20, y0 + 20, w - 40, h - 40, 14); g.fill();
    g.strokeStyle = '#9aaab6'; g.lineWidth = 4; g.lineCap = 'round'; scroll(g, x0 + w * 0.35, y0 + h * 0.5, h * 0.22, 0, 1); scroll(g, x0 + w * 0.65, y0 + h * 0.5, h * 0.22, 3.14, -1);
    g.fillStyle = '#9aaab6'; g.beginPath(); g.arc(x0 + w / 2, y0 + h / 2, 9, 0, 6.3); g.fill();
  }
  // --- đầu hồi: mặt nguyệt chữ thọ cách điệu ---
  { const [x0, y0, x1] = RG.gable, R = (x1 - x0) / 2, cx = x0 + R, cy = y0 + R;
    g.fillStyle = '#6e7f8f'; g.beginPath(); g.arc(cx, cy, R - 2, 0, 6.3); g.fill();
    g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(cx, cy, R * 0.78, 0, 6.3); g.fill();
    g.fillStyle = '#7a1f15'; g.beginPath(); g.arc(cx, cy, R * 0.66, 0, 6.3); g.fill();
    g.strokeStyle = '#e8c45e'; g.lineWidth = 10; g.lineCap = 'square';
    g.beginPath(); g.moveTo(cx - R * 0.4, cy - R * 0.3); g.lineTo(cx + R * 0.4, cy - R * 0.3); g.moveTo(cx - R * 0.4, cy + R * 0.3); g.lineTo(cx + R * 0.4, cy + R * 0.3);
    g.moveTo(cx, cy - R * 0.5); g.lineTo(cx, cy + R * 0.5); g.moveTo(cx - R * 0.25, cy - R * 0.05); g.lineTo(cx + R * 0.25, cy - R * 0.05); g.lineTo(cx + R * 0.25, cy + R * 0.12); g.stroke();
  }
}
let _brickMat = null, _atlasMat = null;
function mats() {
  if (!_brickMat) _brickMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('dn_brick', 512, 512, drawBrick) });
  if (!_atlasMat) _atlasMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex('dn_atlas', AW, AW, drawAtlas, { repeat: false }), alphaTest: 0.5, side: THREE.DoubleSide });
  _brickMat.name = 'lm_dn_brick'; _atlasMat.name = 'lm_dn_atlas';
  return { brick: _brickMat, atlas: _atlasMat };
}

// =================================================================================================================
// HÌNH HỌC (toạ độ local: x = a đông, z = s nam, y = m trên cốt nền)
const uvOf = (r, f0 = 0, f1 = 1) => { const [x0, y0, x1, y1] = r, u0 = (x0 + (x1 - x0) * f0 + 1) / AW, u1 = (x0 + (x1 - x0) * f1 - 1) / AW, v0 = 1 - (y1 - 1) / AW, v1 = 1 - (y0 + 1) / AW; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
// ô atlas trong khung tường hiện tại (onWall: u ngang, v lên, z ra ngoài): đáy-trái (u0,v0) → (u1,v1)
function apanel(B, u0, v0, u1, v1, z, r, f0, f1) { B.mat('atlas').color(C.white); B.poly([[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]], uvOf(r, f0, f1)); }
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// tứ giác 3D quay ra hướng `out` (tự đảo thứ tự nếu ngược)
function quadOut(B, q, uv, out) {
  const n = crs(sub3(q[1], q[0]), sub3(q[2], q[0]));
  if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0) B.poly(q, uv); else B.poly([q[1], q[0], q[3], q[2]], uv ? [uv[1], uv[0], uv[3], uv[2]] : null);
}
// 4 tường của hình chữ nhật [x0,z0,x1,z1]: p0/p1 theo quy ước onWall (người đứng NGOÀI thấy p0 bên trái)
const SIDES = {
  N: (x0, z0, x1) => [[x1, z0], [x0, z0]],
  S: (x0, z0, x1, z1) => [[x0, z1], [x1, z1]],
  E: (x0, z0, x1, z1) => [[x1, z1], [x1, z0]],
  W: (x0, z0, x1, z1) => [[x0, z0], [x0, z1]],
};
// tường gạch trần + chân xanh xám + đai trên xanh xám; holes theo cạnh {N: [...], ...}; deco(side, L) vẽ thêm trong khung tường
function brickBox(B, R, { h, sides = 'NSEW', holes = {}, deco = null, plinth = 0.32, band = 0.3, bandC = C.bg, brick = 'brick' } = {}) {
  const [x0, z0, x1, z1] = R;
  for (const sd of sides) {
    const [p0, p1] = SIDES[sd](x0, z0, x1, z1);
    B.push(); const L = B.onWall(p0, p1);
    B.mat(brick).color(brick === 'brick' ? C.white : C.cream); B.wall(L, plinth, h, holes[sd] || [], { depth: 0.32 });
    B.mat('stucco').color(C.bgD); B.box(L / 2, plinth / 2, 0.04, L + 0.08, plinth, 0.08, { skip: ['bottom'] });
    if (band > 0) { B.color(bandC); B.box(L / 2, h + band / 2, 0.03, L + 0.06, band, 0.06, { skip: ['bottom'] }); }
    if (deco) deco(sd, L);
    B.pop();
  }
  // khối trong (nắp đỉnh tường — mái che, nhưng tránh lộ trời qua khe diềm)
  B.mat('flat').color(0x2a2420); B.flatPoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h + band - 0.02, { up: false });
}
// diềm gỗ thếp vàng dưới mép mái vnRoof (theo đường mép thật kể cả đao cong)
function fascia(B, roof, { drop = 0.3, n = 10 } = {}) {
  const OUT = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < n; k++) {
      const s0 = 0.06 + 0.88 * k / n, s1 = 0.06 + 0.88 * (k + 1) / n;
      const a = roof.surf(i, s0, 0, -0.14), b = roof.surf(i, s1, 0, -0.14);
      const q = [[a[0], a[1] - drop, a[2]], [b[0], b[1] - drop, b[2]], [b[0], b[1], b[2]], [a[0], a[1], a[2]]];
      const f = (k % 4) / 4; quadOut(B, q, uvOf(RG.fascia, f, f + 0.25), OUT[i]);
    }
  }
}
// mái đình (vnRoof) trên chữ nhật tường cao wallTop: tính cốt mép để mặt dưới mái chạm đỉnh tường; độ dốc slope
function vnRoofOn(B, R, wallTop, { over = 0.9, slope = 0.5, steepEnds = 0.06, color = C.roofLo, lift = 0.5, flare = 0.45, sag = 0.12, ns, nt } = {}) {
  const [x0, z0, x1, z1] = R, Lx = x1 - x0 + 2 * over, Lz = z1 - z0 + 2 * over, L = Math.max(Lx, Lz), Wd = Math.min(Lx, Lz);
  const rise = slope * Wd / 2, y = wallTop - (over * slope - 0.16) - 0.04;
  const ridgeK = Math.min(0.85, Math.max(0.06, (L - Wd) / L + steepEnds));
  const roof = vnRoof(B, x0, z0, x1, z1, y, { rise, over, lift, flare, sag, ridgeK, color, under: C.under, ns: ns ?? seg(14), nt: nt ?? seg(6) });
  roof.over = over; roof.hw = Math.min(x1 - x0, z1 - z0) / 2 + over;
  return roof;
}
// RUI MÁI dưới đua (FIXER v1): thanh gỗ nhỏ mỗi ~0,42 m từ mép mái vào tới tường — mặt dưới mái không còn là tấm phẳng trơn
function rafters(B, roof, { pitch = 0.42, w = 0.07, h = 0.09, drop = 0.2, reach = null } = {}) {
  if (!HI) return;
  B.mat('wood').color(0x6e5038);
  const tw = Math.min(0.6, (reach ?? roof.over + 0.25) / roof.hw);
  for (let i = 0; i < 4; i++) {
    const a = roof.surf(i, 0, 0), b = roof.surf(i, 1, 0), L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / pitch));
    for (let j = 1; j < n; j++) {
      const sj = j / n, p0 = roof.surf(i, sj, 0.01, -drop), p1 = roof.surf(i, sj, tw, -drop);
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], lh = Math.hypot(dx, dz), Lr = Math.hypot(lh, dy);
      B.push().translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2).rotateY(Math.atan2(-dz, dx)).rotateZ(Math.atan2(dy, lh));
      B.box(0, 0, 0, Lr, h, w, { skip: ['top'] });
      B.pop();
    }
  }
}
// đầu đao góc + kìm đầu nóc NHỎ (kìm của kit.vnRidge r 0,45 m nhìn từ phố như đôi sừng — ảnh chỉ thấy đầu nóc cong nhẹ)
function ridgeEnds(B, roof, { w = 0.3, corner = true, kim = true, color = C.ridge } = {}) {
  B.mat('stucco').color(color);
  if (corner) for (let i = 0; i < 4; i++) {
    const c = roof.surf(i, 0, 0, 0.1), ux = c[0] - roof.cx, uz = c[2] - roof.cz, l = Math.hypot(ux, uz) || 1, pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([c[0] + ux / l * t * 0.55, c[1] + t * t * 0.75, c[2] + uz / l * t * 0.55]); }
    B.tube(pts, (t) => w * (0.42 - 0.3 * t), 4);
  }
  if (kim) {
    const { R0, R1, yr } = roof, dx = R1[0] - R0[0], dz = R1[2] - R0[2], L = Math.hypot(dx, dz) || 1;
    for (const [P, sg] of [[R0, -1], [R1, 1]]) {
      const ux = dx / L * sg, uz = dz / L * sg, c = [];
      for (let k = 0; k <= 8; k++) { const t = k / 8 * Math.PI * 1.25; c.push([P[0] + ux * (0.15 + 0.22 * Math.sin(t)), yr + 0.3 + 0.24 * (1 - Math.cos(t)), P[2] + uz * (0.15 + 0.22 * Math.sin(t))]); }
      B.tube(c, (t) => w * (0.48 - 0.22 * t), 5);
    }
  }
}
// TRỤ BIỂU / trụ góc xanh xám: đế, thân (câu đối), cổ (ô hộc), mũ bậc, đèn lồng + chóp mái cong
function tru(B, x, z, h, w, { lantern = true, couplet = HI, cart = true } = {}) {
  const yTop = h, yNeck = h - 0.8;
  B.mat('stucco').color(C.bgD);
  B.box(x, 0.22, z, w + 0.26, 0.44, w + 0.26, { skip: ['bottom'] });
  B.box(x, 0.5, z, w + 0.14, 0.12, w + 0.14, { skip: ['bottom'] });
  B.color(C.bg); B.box(x, (0.56 + yNeck) / 2, z, w, yNeck - 0.56, w, { skip: ['bottom', 'top'] });
  B.color(C.bgL); B.box(x, yNeck + 0.05, z, w + 0.1, 0.1, w + 0.1, { skip: ['bottom'] });
  B.color(C.bg); B.box(x, yNeck + 0.36, z, w + 0.04, 0.52, w + 0.04, { skip: ['bottom', 'top'] });
  B.color(C.bgL); B.box(x, yTop - 0.11, z, w + 0.22, 0.1, w + 0.22, { skip: ['bottom'] });
  B.color(C.bgD); B.box(x, yTop - 0.03, z, w + 0.3, 0.07, w + 0.3);
  const hw = w / 2 + 0.006, hn = (w + 0.04) / 2 + 0.006, faces = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  for (const [fx, , fz] of faces) {   // tấm atlas trên 4 mặt: câu đối thân + ô hộc cổ
    const tx = fz, tz = -fx;          // trục ngang của mặt (nhìn từ ngoài: trái → phải)
    const P = (d, u, y) => [x + fx * d + tx * u, y, z + fz * d + tz * u];
    if (couplet) { const cw = w * 0.32; B.mat('atlas').color(C.white); B.poly([P(hw, -cw, 0.9), P(hw, cw, 0.9), P(hw, cw, yNeck - 0.25), P(hw, -cw, yNeck - 0.25)], uvOf(RG.couplet)); }
    if (cart) { const cw = (w + 0.04) * 0.44; B.mat('atlas').color(C.white); B.poly([P(hn, -cw, yNeck + 0.16), P(hn, cw, yNeck + 0.16), P(hn, cw, yNeck + 0.56), P(hn, -cw, yNeck + 0.56)], uvOf(RG.cart)); }
  }
  if (!lantern) return;
  const lw = w * 0.42, y0 = yTop;
  B.mat('stucco').color(C.bgD); B.box(x, y0 + 0.05, z, lw * 2 + 0.12, 0.1, lw * 2 + 0.12, { skip: ['bottom'] });
  for (const [fx, , fz] of faces) {   // thân đèn: 4 ô giấy vàng
    const tx = fz, tz = -fx, P = (u, y) => [x + fx * lw + tx * u, y, z + fz * lw + tz * u];
    B.mat('atlas').color(C.white); B.poly([P(-lw, y0 + 0.1), P(lw, y0 + 0.1), P(lw, y0 + 0.62), P(-lw, y0 + 0.62)], uvOf(RG.lantern));
  }
  B.mat('flat').color(C.lacq); B.box(x, y0 + 0.36, z, lw * 2 - 0.02, 0.5, lw * 2 - 0.02, { skip: ['bottom', 'top'] });   // lõi (chặn nhìn xuyên)
  B.mat('stucco').color(C.bgD);
  B.lathe(x, z, [[lw * 1.75, y0 + 0.62], [lw * 1.9, y0 + 0.7], [lw * 1.05, y0 + 0.82], [lw * 0.45, y0 + 0.98], [0.001, y0 + 1.08]], 4, { facets: true, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2, capBottom: false });
  B.flatPoly([[x - lw * 1.34, z - lw * 1.34], [x + lw * 1.34, z - lw * 1.34], [x + lw * 1.34, z + lw * 1.34], [x - lw * 1.34, z + lw * 1.34]], y0 + 0.62, { up: false });
  if (HI) B.lathe(x, z, [[0.001, y0 + 1.06], [0.07, y0 + 1.12], [0.05, y0 + 1.22], [0.001, y0 + 1.3]], 6);
}
// cờ hội trên cán nghiêng: gốc (x,y,z), hướng ngả (dx,dz) đơn vị, dài L
function flag(B, x, y, z, dx, dz, { L = 2.5, lean = 0.5, fw = 1.25, fh = 0.95 } = {}) {
  const c = Math.cos(lean), sn = Math.sin(lean), ux = dx * sn, uy = c, uz = dz * sn, tx = x + ux * L, ty = y + uy * L, tz = z + uz * L;
  B.mat('flat').color(C.flagPole); B.tube([[x, y, z], [tx, ty, tz]], 0.025, 4, { cap: false });
  // lá cờ: cạnh trên dọc đoạn cuối cán (dài fw), mũi rủ xuống fh; mặt đứng chứa trục cán
  const bx = tx - ux * fw, by = ty - uy * fw, bz = tz - uz * fw;
  B.mat('atlas').color(C.white); B.poly([[bx, by - fh, bz], [tx, ty - fh, tz], [tx, ty, tz], [bx, by, bz]], uvOf(RG.flag));
}
// tường rào gạch: đường (a0,s0)→(a1,s1) (local), cao h; trụ áp mỗi ~3,2 m; dải gạch men; 2 mặt
function fenceWall(B, p0, p1, { h = 2.05, pitch = 3.2, both = true, panels = true } = {}) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(1, Math.round(L / pitch)), bw = L / n, t = 0.26;
  for (const side of both ? [1, -1] : [1]) {
    B.push();
    const ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, nx = -uz * side, nz = ux * side;   // pháp tuyến mặt (bên phải chiều đi khi side = 1)
    const a = side > 0 ? p0 : p1, b = side > 0 ? p1 : p0;   // onWall(a, b): mặt quay về pháp tuyến (bên phải chiều a→b)
    B.onWall([a[0] + nx * t / 2, a[1] + nz * t / 2], [b[0] + nx * t / 2, b[1] + nz * t / 2]);
    B.mat('brick').color(C.white); B.wall(L, 0.3, h, [], {});
    B.mat('stucco').color(C.bgD); B.box(L / 2, 0.15, 0.03, L, 0.3, 0.06, { skip: ['bottom'] });
    if (panels) for (let k = 0; k < n; k++) {
      const c = (k + 0.5) * bw, pw = Math.min(2.2, bw - 1.5);
      if (pw > 0.6) apanel(B, c - pw / 2, 1.22, c + pw / 2, 1.58, 0.012, RG.grill);
      if (HI && bw > 2.6) for (const sx of [-1, 1]) { const cx = c + sx * (pw / 2 + 0.38); apanel(B, cx - 0.18, 1.22, cx + 0.18, 1.58, 0.012, RG.grill1); }
    }
    B.pop();
  }
  // trụ áp + gờ đỉnh (vữa xanh xám)
  const ry = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
  B.mat('stucco').color(C.bg);
  B.box((p0[0] + p1[0]) / 2, h + 0.08, (p0[1] + p1[1]) / 2, L + 0.1, 0.16, t + 0.14, { ry, skip: ['bottom'] });
  B.color(C.bgD); B.box((p0[0] + p1[0]) / 2, h + 0.2, (p0[1] + p1[1]) / 2, L + 0.02, 0.08, t + 0.04, { ry, skip: ['bottom'] });
  for (let k = 0; k <= n; k++) { const f = k / n, x = p0[0] + (p1[0] - p0[0]) * f, z = p0[1] + (p1[1] - p0[1]) * f; B.color(C.bg); B.box(x, (h + 0.36) / 2, z, 0.4, h + 0.36, t + 0.16, { ry, skip: ['bottom'] }); B.color(C.bgL); B.box(x, h + 0.4, z, 0.5, 0.08, t + 0.26, { ry, skip: ['bottom'] }); }
  return L;
}

// =================================================================================================================
export default {
  // gỡ bộ tường v5 cũ (world.js khối (3) nút Mê Linh × Lê Chân: dải đỏ 24 m đặt NGANG miệng phố Lê Chân, ô men + 2 trụ + trụ cứu
  // hoả giữa lòng đường) — thay bằng tường rào đúng chỉ giới + trụ cứu hoả trên vỉa hè (ảnh pano_482 h090)
  suppress: {
    names: ['v5_dennghe_wall'],
    groups: (o) => {
      if (!o.isMesh || !o.geometry || Math.hypot(o.position.x + 179.06, o.position.z - 311.29) > 13.5) return false;
      const t = o.geometry.type, q = o.geometry.parameters || {};
      return (t === 'BoxGeometry' && ((q.width === 0.1 && q.height === 0.8 && q.depth === 1.6) || (q.width === 1 && q.height === 5 && q.depth === 1)))
        || (t === 'ConeGeometry' && q.radius === 0.8 && q.height === 1 && q.radialSegments === 4)
        || (t === 'CylinderGeometry' && q.radiusTop === 0.22 && q.radiusBottom === 0.26);
    },
  },
  build(k) {
    // cốt 0 = mặt VỈA HÈ (SIDEWALK_TOP trên nền): sân đền lát ngang vỉa hè, tường rào đứng trên vỉa hè không chìm
    k.frame(O[0], O[1], TH, k.baseAt(k.poly) + SIDEWALK_TOP);
    const B = k.builder(), M = mats();
    B.use('brick', M.brick, { tile: 1, raw: false }); B.use('pave', M.brick, { tile: 2.4, raw: false }); B.use('atlas', M.atlas, { tile: 1, raw: true });
    // vữa (trụ/gờ xanh xám) + gỗ (mặt dưới mái, khung diêm) → material 'flat' dùng chung: freezeStatic lượt 1 nhập mesh màu của ô
    // (≈ 0 call). Đo A/B 22/10: mỗi material riêng = +1 call ở MỌI góc (ô 450 m của đền vẫn được vẽ cả khi ở xa) ⇒ còn 3 call
    // thật: ngói ta | gạch (+ sân, cùng material) | atlas chi tiết
    B.use('stucco', material('flat'), { tile: 4, raw: false }); B.use('wood', material('flat'), { tile: 1.5, raw: false });
    B.mat('stucco');
    const R = {   // [x0, z0, x1, z1] — từ way OSM (bao trong khung phố, làm tròn 0,1 m; cắt chồng nhà dân RB 26017/25993)
      HC: [0.0, 0.8, 7.8, 9.8], TH: [7.8, 3.4, 14.0, 8.8], GVN: [7.8, -0.5, 14.0, 2.9], GVS: [7.8, 10.0, 14.0, 14.9],
      TB: [14.0, -0.3, 21.2, 15.9], TP: [16.8, 20.6, 32.6, 26.3], TM: [16.0, 26.3, 22.2, 33.9], HM: [26.8, 26.3, 30.2, 33.9],
      NK: [7.5, 19.3, 13.1, 28.2], NB: [9.5, 28.8, 15.7, 32.9], BIA: [32.0, 8.8, 34.2, 12.4], LHV: [31.7, 1.2, 33.1, 2.4],
    };
    const rect = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];

    // ---------- SÂN LÁT GẠCH ----------
    // 1 lớp phủ CẢ khu đất (nền thật thấp hơn vỉa hè 0,25 m); mép bắc/tây lấn 0,3 m dưới chân tường rào (chỉ giới game:
    // Mê Linh a = −0,5, Lê Chân s = +0,1 — xsection facadeLine)
    B.mat('pave').color(C.pave);
    B.flatPoly([[-0.8, -0.25], [34.9, -0.25], [34.9, 26.4], [30.4, 26.4], [30.4, 34.0], [7.2, 34.0], [7.2, 18.4], [-0.8, 18.4]], 0.012);

    // ---------- HẬU CUNG: tường gạch trần (mặt Mê Linh không cửa — ảnh), mái chồng diêm 2 tầng ----------
    const HC = R.HC, hcTop = 3.85;   // đo ảnh 482 h090 (camera cách tường hậu cung ≈ 9 m): đỉnh gạch ≈ 4 m, mép mái dưới ≈ 4 m
    brickBox(B, HC, { h: hcTop, sides: 'NSEW', holes: {}, deco: (sd, L) => { if (sd === 'N' || sd === 'S') apanel(B, L / 2 - 0.55, 1.6, L / 2 + 0.55, 2.7, 0.015, RG.round); } });
    // FIXER v2 (phản biện: khối mái hậu cung vẫn to/cao quá trên tường rào): ảnh 482 h090 cho dải mái dưới chỉ ≈ 0,9 m đứng
    // (tường gạch → chân diêm) và tầng diêm ô gỗ là phần nổi nhất ⇒ mái dưới thoải 0,62 → 0,42, diêm lùi 1,6 → 1,25 m, mái trên
    // thoải 0,68 → 0,5 + đao thấp: chân diêm ≈ 5,2 → 4,7 m, nóc ≈ 8,3 → 7,6 m, diện mái dưới nhìn từ phố giảm ~40 %.
    const lo = vnRoofOn(B, HC, hcTop + 0.3, { over: 0.8, slope: 0.42, color: C.roofHC, lift: 0.28, flare: 0.25, sag: 0.06 });
    vnRidge(B, lo, { w: 0.28, h: 0.3, color: C.ridge, dragons: false, pearl: false, curls: false }); 
    fascia(B, lo, { drop: 0.3, n: HI ? 10 : 5 });
    // tầng diêm: chân = mặt mái dưới tại đường tường diêm (lùi 1,6 m — lấy mẫu mặt mái), ô gỗ chạm ≈ 1,35 m (ảnh: 5,9→7,2 m ở 9 m)
    const DS = 1.25, U = [HC[0] + DS, HC[1] + DS, HC[2] - DS, HC[3] - DS], uy0 = lo.surf(3, 0.5, (lo.over + DS) / ((HC[2] - HC[0]) / 2 + lo.over))[1] - 0.06, uTop = uy0 + 1.4;
    { const [x0, z0, x1, z1] = U;
      for (const sd of 'NSEW') {
        const [p0, p1] = SIDES[sd](x0, z0, x1, z1);
        B.push(); const L = B.onWall(p0, p1);
        const np = Math.max(2, Math.round(L / (HI ? 1.0 : 1.6))), pw = L / np;
        for (let i = 0; i < np; i++) apanel(B, i * pw + 0.07, uy0 + 0.14, (i + 1) * pw - 0.07, uTop - 0.14, 0, RG.carve);
        B.mat('wood').color(C.diem);   // khung diêm trong bóng mái trên: gỗ SÁNG (woodD 0x4a3122 ra đen)
        for (let i = 0; i <= np; i++) B.box(i * pw, (uy0 + uTop) / 2, 0.03, 0.16, uTop - uy0, 0.12, { skip: ['bottom', 'top'] });
        B.box(L / 2, uy0 + 0.07, 0.03, L + 0.16, 0.14, 0.14, { skip: ['bottom'] }); B.box(L / 2, uTop - 0.07, 0.03, L + 0.16, 0.14, 0.14);
        B.pop();
      }
      B.mat('flat').color(0x5c4030); B.flatPoly(rect(U), uTop - 0.02, { up: false });
    }
    // FIXER v1 (ảnh 482 h090/h135: mái hậu cung thấp, nâu cũ, khuất sau tường + cây): màu nâu già, mặt nguyệt NHỎ màu vữa, bỏ rồng
    const hi = vnRoofOn(B, U, uTop, { over: 0.7, slope: 0.5, color: C.roofHC, lift: 0.4, flare: 0.35, sag: 0.1 });
    vnRidge(B, hi, { w: 0.32, h: 0.42, color: C.ridge, dragons: false, pearl: true, curls: false, pearlScale: 0.55, pearlColor: 0x8c7a62 }); ridgeEnds(B, hi, { w: 0.32 });
    fascia(B, hi, { drop: 0.26, n: HI ? 8 : 4 });
    // trụ góc (góc tây-bắc đo trên ảnh; tây-nam + đông-bắc cùng bộ)
    for (const [x, z] of [[HC[0] - 0.12, HC[1] - 0.12], [HC[0] - 0.12, HC[3] + 0.12], [HC[2] + 0.12, HC[1] - 0.12]]) tru(B, x, z, 6.0, 0.62);

    // ---------- THIÊU HƯƠNG + GIẢI VŨ (mái hai dốc ngói ta, nối hậu cung – tiền bái) ----------
    brickBox(B, R.TH, { h: 3.25, sides: 'NS', band: 0.25 });
    gableRoof(B, R.TH[0], R.TH[1], R.TH[2], R.TH[3], 3.45, { pitch: 0.62, over: 0.35, matKey: 'tileVN', color: C.roofLo, gable: false, along: 'x' });
    for (const [r, sides, win] of [[R.GVN, 'NSW', 'N'], [R.GVS, 'NSW', 'S']]) {
      brickBox(B, r, { h: 2.9, sides, band: 0.25, deco: (sd, L) => { if (sd === win) for (const f of [0.28, 0.72]) apanel(B, L * f - 0.42, 1.3, L * f + 0.42, 2.14, 0.015, RG.round); } });
      gableRoof(B, r[0], r[1], r[2], r[3], 3.1, { pitch: 0.5, over: 0.45, matKey: 'tileVN', color: C.roofLo, gable: 'brick', gableColor: C.white, along: 'x' });
    }

    // ---------- TIỀN BÁI: mặt tiền ĐÔNG ra sân, 5 gian (3 cửa giữa, 2 cửa sổ tròn), hiên cột, mái 4 dốc đao cong + lưỡng long ----------
    const TB = R.TB, tbTop = 3.9, bays = 5, bw = (TB[3] - TB[1]) / bays;
    B.mat('stucco').color(C.stone);
    B.box2(TB[2], 0, TB[1] - 0.2, TB[2] + 1.3, 0.36, TB[3] + 0.2, { skip: ['bottom'] });   // nền hiên
    for (let i = 0; i < 3; i++) B.box2(TB[2] + 1.3, 0, TB[1] + bw - 0.2 + i * 0.0, TB[2] + 1.3 + (3 - i) * 0.3, 0.12 * (i + 1), TB[3] - bw + 0.2, { skip: ['bottom'] });
    const tbHoles = []; for (let i = 1; i <= 3; i++) tbHoles.push({ u0: bw * (i + 0.5) - 0.78, u1: bw * (i + 0.5) + 0.78, v0: 0.36, v1: 2.95, arch: 'seg', rise: 0.22 });
    brickBox(B, TB, {
      h: tbTop, sides: 'NSEW', holes: { E: tbHoles },
      deco: (sd, L) => {
        if (sd === 'E') {
          for (const h of tbHoles) apanel(B, h.u0, h.v0, h.u1, h.v1, -0.26, RG.door);
          for (const i of [0, 4]) apanel(B, bw * (i + 0.5) - 0.62, 1.25, bw * (i + 0.5) + 0.62, 2.49, 0.015, RG.round);
          for (let i = 0; i < bays; i++) apanel(B, bw * i + 0.42, 3.12, bw * (i + 1) - 0.42, 3.5, 0.015, RG.grill);
          B.mat('stucco');
          for (let i = 0; i <= bays; i++) { B.color(C.bg); B.box(bw * i, 2.0, 0.08, 0.46, 3.3, 0.16, { skip: ['bottom'] }); B.color(C.bgL); B.box(bw * i, 3.68, 0.1, 0.56, 0.1, 0.2); }
        } else if (sd === 'N' || sd === 'S') {
          apanel(B, L / 2 - 0.6, 1.4, L / 2 + 0.6, 2.6, 0.015, RG.round);
          B.mat('stucco').color(C.bg); for (const u of [0, L]) B.box(u, 2.0, 0.08, 0.46, 3.3, 0.16, { skip: ['bottom'] });
        }
      },
    });
    if (HI) { B.mat('wood').color(C.lacq); for (let i = 0; i <= bays; i++) { const z = TB[1] + bw * i; B.mat('stucco').color(C.stone); B.box(TB[2] + 0.85, 0.44, z, 0.42, 0.16, 0.42); B.mat('wood').color(C.lacq); B.cyl(TB[2] + 0.85, z, 0.52, 3.36, 0.15, 0.13, seg(10)); } }
    const tbR = vnRoofOn(B, TB, tbTop + 0.3, { over: 1.05, slope: 0.6, color: C.roofHi, lift: 0.6, flare: 0.5, sag: 0.15 });
    vnRidge(B, tbR, { w: 0.34, h: 0.46, color: C.ridge, dragons: HI, pearl: true, curls: false }); ridgeEnds(B, tbR, { w: 0.34 });
    fascia(B, tbR, { drop: 0.3, n: HI ? 12 : 5 }); rafters(B, tbR);
    // cặp trụ biểu trước tiền bái (khung 3 gian giữa) + lư hương
    for (const z of [TB[1] + bw, TB[3] - bw]) tru(B, TB[2] + 2.6, z, 5.6, 0.6);
    // bệ lư hương: chân + thân thắt + mũ (vữa xanh xám như trụ đền) + ô hộc đắp 4 mặt (FIXER v1 — bản đầu hộp kem trơn)
    { const ux = TB[2] + 5.2, uz = (TB[1] + TB[3]) / 2;
      B.mat('stucco').color(C.bgD); B.box(ux, 0.1, uz, 1.36, 0.2, 1.36, { skip: ['bottom'] });
      B.color(C.bg); B.box(ux, 0.48, uz, 1.0, 0.56, 1.0, { skip: ['bottom', 'top'] });
      B.color(C.bgL); B.box(ux, 0.83, uz, 1.3, 0.14, 1.3);
      for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { B.push().translate(ux + fx * 0.506, 0, uz + fz * 0.506).rotateY(Math.atan2(fx, fz)); apanel(B, -0.36, 0.26, 0.36, 0.7, 0, RG.cart); B.pop(); }
    }
    B.mat('flat').color(C.urn); B.lathe(TB[2] + 5.2, (TB[1] + TB[3]) / 2, [[0.001, 0.9], [0.42, 0.92], [0.55, 1.15], [0.5, 1.45], [0.36, 1.5], [0.4, 1.58], [0.001, 1.58]], seg(12));

    // ---------- TỨ PHỦ + TẢ/HỮU MẠC (phía nam sân), NHÀ KHÁCH, NHÀ BẾP ----------
    const TP = R.TP, tpB = (TP[2] - TP[0]) / 5;
    const tpHoles = []; for (let i = 1; i <= 3; i++) tpHoles.push({ u0: tpB * (i + 0.5) - 0.7, u1: tpB * (i + 0.5) + 0.7, v0: 0.32, v1: 2.6, arch: 'seg', rise: 0.2 });
    brickBox(B, TP, { h: 3.2, sides: 'NSEW', holes: { N: tpHoles }, band: 0.28, deco: (sd, L) => {
      if (sd !== 'N') return;
      for (const h of tpHoles) apanel(B, h.u0, h.v0, h.u1, h.v1, -0.26, RG.door);
      for (const i of [0, 4]) apanel(B, tpB * (i + 0.5) - 0.5, 1.2, tpB * (i + 0.5) + 0.5, 2.2, 0.015, RG.round);
      B.mat('stucco').color(C.bg); for (let i = 0; i <= 5; i++) B.box(tpB * i, 1.75, 0.07, 0.42, 2.9, 0.14, { skip: ['bottom'] });
    } });
    const tpR = vnRoofOn(B, TP, 3.48, { over: 0.85, slope: 0.55, color: C.roofLo, lift: 0.45, flare: 0.35, sag: 0.12, ns: seg(12), nt: seg(5) });
    vnRidge(B, tpR, { w: 0.3, h: 0.36, color: C.ridge, dragons: false, pearl: true, curls: false }); ridgeEnds(B, tpR, { w: 0.3 });
    if (HI) fascia(B, tpR, { drop: 0.26, n: 8 });
    for (const r of [R.TM, R.HM]) {
      brickBox(B, r, { h: 2.9, sides: 'SEW', band: 0.22 });
      gableRoof(B, r[0], r[1], r[2], r[3], 3.06, { pitch: 0.5, over: 0.4, matKey: 'tileVN', color: C.roofLo, gable: 'brick', gableColor: C.white, along: 'z' });
    }
    for (const [r, along, h] of [[R.NK, 'z', 3.1], [R.NB, 'x', 2.8]]) {
      const L = along === 'z' ? r[3] - r[1] : r[2] - r[0];
      const hs = along === 'z' ? { E: [{ u0: L / 2 - 0.55, u1: L / 2 + 0.55, v0: 0.3, v1: 2.4 }, { u0: L * 0.2 - 0.5, u1: L * 0.2 + 0.5, v0: 1.0, v1: 2.1 }, { u0: L * 0.8 - 0.5, u1: L * 0.8 + 0.5, v0: 1.0, v1: 2.1 }] } : { N: [{ u0: L / 2 - 0.5, u1: L / 2 + 0.5, v0: 0.3, v1: 2.3 }] };
      brickBox(B, r, { h, sides: 'NSEW', band: 0.2, bandC: C.yellow, brick: 'stucco', holes: hs, deco: (sd) => { if (hs[sd]) { const d = hs[sd][0]; apanel(B, d.u0, d.v0, d.u1, d.v1, -0.26, RG.door); } } });
      gableRoof(B, r[0], r[1], r[2], r[3], h + 0.15, { pitch: 0.5, over: 0.4, matKey: 'tileVN', color: C.roofLo, gable: 'stucco', gableColor: C.cream, along });
    }

    // ---------- NHÀ BIA + LẦU HOÁ VÀNG (mép đông sân) ----------
    { const r = R.BIA, cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2;
      B.mat('stucco').color(C.stone); B.box2(r[0] - 0.1, 0, r[1] - 0.1, r[2] + 0.1, 0.25, r[3] + 0.1, { skip: ['bottom'] });
      for (const [x, z] of rect([r[0] + 0.15, r[1] + 0.15, r[2] - 0.15, r[3] - 0.15])) { B.mat('stucco').color(C.bg); B.box(x, 1.4, z, 0.26, 2.3, 0.26, { skip: ['bottom'] }); }
      B.mat('flat').color(0x8f8a80); B.box(cx, 0.95, cz, 0.22, 1.4, 1.3, { skip: ['bottom'] });
      for (const sgn of [-1, 1]) { B.push(); B.onWall(sgn < 0 ? [cx - 0.112, cz - 0.62] : [cx + 0.112, cz + 0.62], sgn < 0 ? [cx - 0.112, cz + 0.62] : [cx + 0.112, cz - 0.62]); apanel(B, 0.02, 0.3, 1.22, 1.62, 0, RG.stele); B.pop(); }
      const br = vnRoofOn(B, r, 2.6, { over: 0.45, slope: 0.7, color: C.roofHi, lift: 0.35, flare: 0.25, sag: 0.08, ns: seg(8), nt: seg(4) });
      vnRidge(B, br, { w: 0.2, h: 0.22, color: C.ridge, dragons: false, pearl: false, curls: false }); if (HI) ridgeEnds(B, br, { w: 0.2, kim: false });
      rafters(B, br, { pitch: 0.36, drop: 0.16 });
    }
    { const r = R.LHV; brickBox(B, r, { h: 2.0, sides: 'NSEW', band: 0.15, deco: (sd, L) => { if (sd === 'W') apanel(B, L / 2 - 0.3, 0.6, L / 2 + 0.3, 1.2, 0.015, RG.grill1); } });
      gableRoof(B, r[0], r[1], r[2], r[3], 2.15, { pitch: 0.7, over: 0.25, matKey: 'tileVN', color: C.roofHi, gable: 'brick', gableColor: C.white, along: 'x' }); }

    // ---------- TƯỜNG RÀO + CỔNG ----------
    const ML = -0.62, LC = -0.05;   // tuyến tường rào: Mê Linh (a), Lê Chân (s) — sát chỉ giới game, chừa vỉa hè/hàng xe đỗ
    const fW = (p0, p1, o) => fenceWall(B, p0, p1, o);
    fW([ML, LC], [ML, 15.2]);                // dọc Mê Linh (ảnh 482 h090: gạch đỏ, trụ áp, dải men)
    fW([ML, LC], [7.6, LC], { pitch: 3.0 });   // góc Lê Chân trước hậu cung
    fW([21.4, LC], [22.85, LC], { panels: false });
    fW([32.15, LC], [34.75, LC], { panels: false });
    fW([34.75, LC], [34.75, 26.3]);
    fW([34.75, 26.3], [32.6, 26.3], { panels: false });
    fW([22.2, 33.9], [26.8, 33.9], { panels: false });
    // cổng chính (tứ trụ) ra Lê Chân: 2 trụ giữa cao + 2 trụ bên, tường cánh, biển tên
    const gz = LC, gc = 27.5;
    for (const x of [gc - 1.75, gc + 1.75]) tru(B, x, gz, 5.4, 0.72);
    for (const x of [gc - 4.4, gc + 4.4]) tru(B, x, gz, 4.2, 0.56, { couplet: false });
    for (const [a, b] of [[gc - 4.1, gc - 2.15], [gc + 2.15, gc + 4.1]]) {
      fW([a, gz], [b, gz], { h: 2.3, pitch: 5, panels: false });
      B.push(); B.onWall([b, gz - 0.14], [a, gz - 0.14]); apanel(B, 0.25, 1.1, b - a - 0.25, 1.8, -0.001, RG.grill); B.pop();
    }
    { B.mat('stucco').color(C.lacq); B.box(gc, 3.98, gz, 2.9, 0.86, 0.18);
      B.push(); B.onWall([gc + 1.3, gz - 0.095], [gc - 1.3, gz - 0.095]); apanel(B, 0, 3.64, 2.6, 4.32, 0, RG.sign); B.pop();
      B.push(); B.onWall([gc - 1.3, gz + 0.095], [gc + 1.3, gz + 0.095]); apanel(B, 0, 3.64, 2.6, 4.32, 0, RG.sign); B.pop();
      B.mat('stucco').color(C.stone); B.box(gc, 0.06, gz, 2.8, 0.12, 0.7); }
    // cổng phụ Mê Linh: 2 trụ + khối cuốn vòm viền vàng + cửa gỗ + mái che nhỏ
    { const s0 = 15.45, s1 = 18.05, ax = ML;
      tru(B, ax, s0, 3.4, 0.5, { couplet: false }); tru(B, ax, s1, 3.4, 0.5, { couplet: false });
      const hole = [{ u0: 0.22, u1: 1.82, v0: 0.12, v1: 2.45, arch: 'semi', depth: 0.2, cap: false }];
      for (const [p0, p1] of [[[ax - 0.2, s0 + 0.25], [ax - 0.2, s1 - 0.25]], [[ax + 0.2, s1 - 0.25], [ax + 0.2, s0 + 0.25]]]) {
        B.push(); const L = B.onWall(p0, p1); B.mat('stucco').color(C.yellow); B.wall(L, 0, 2.95, hole, { depth: 0.2 }); apanel(B, 0.22, 0.12, 1.82, 2.45, -0.2, RG.door); B.pop();
      }
      gableRoof(B, ax - 0.2, s0 + 0.25, ax + 0.2, s1 - 0.25, 2.95, { pitch: 0.6, over: 0.3, matKey: 'tileVN', color: C.roofHi, gable: 'stucco', gableColor: C.yellow, along: 'z' });
    }
    // trụ cứu hoả đỏ trên vỉa hè Mê Linh (ảnh 482 h090: giữa 2 gốc cây, cách tường ~1,5 m)
    B.mat('flat').color(C.hydrant); B.lathe(-2.6, 3.0, [[0.16, 0], [0.16, 0.08], [0.12, 0.1], [0.12, 0.72], [0.15, 0.76], [0.13, 0.86], [0.001, 0.96]], seg(10));
    B.box(-2.6, 0.55, 3.0, 0.44, 0.1, 0.1);

    // ---------- CỜ HỘI ----------
    const flags = [[ML, 2.6, 1.8, -1, -0.8], [ML, 2.6, 8.2, -1, 0.8], [ML, 2.6, 12.9, -1, -0.8], [ML, 3.5, 15.45, -1, -0.6], [ML, 3.5, 18.05, -1, 0.6],
      [gc - 1.75, 5.4, gz, 0.3, -1], [gc + 1.75, 5.4, gz, -0.3, -1], [TB[2] + 2.6, 5.6, TB[1] + bw, 0.6, -0.8], [TB[2] + 2.6, 5.6, TB[3] - bw, 0.6, 0.8], [-0.12, 6.0, 0.68, -0.7, -0.7]];
    for (const [x, y, z, dx, dz] of HI ? flags : flags.filter((_, i) => i % 2 === 0)) { const l = Math.hypot(dx, dz); flag(B, x, y, z, dx / l, dz / l); }

    // ---------- CÂY sân (OSM node cây trước tứ phủ) ----------
    k.plant('da', 30.4, 18.6, { h: 12, r: 5.2, exact: 1 });

    // ---------- VA CHẠM: khối nhà + tường rào + trụ ----------
    for (const [r, h] of [[R.HC, 9], [R.TH, 5.5], [R.GVN, 4.3], [R.GVS, 4.3], [R.TB, 7.4], [R.TP, 5.6], [R.TM, 4.6], [R.HM, 4.6], [R.NK, 4.8], [R.NB, 4.4], [R.LHV, 3]]) k.solid(rect(r), h);
    k.solid(rect([R.BIA[0] - 0.1, R.BIA[1] - 0.1, R.BIA[2] + 0.1, R.BIA[3] + 0.1]), 3.4);
    const wallR = (p0, p1, t = 0.35) => { const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ux = (p1[0] - p0[0]) / L * t / 2, uz = (p1[1] - p0[1]) / L * t / 2; return [[p0[0] - ux + uz, p0[1] - uz - ux], [p1[0] + ux + uz, p1[1] + uz - ux], [p1[0] + ux - uz, p1[1] + uz + ux], [p0[0] - ux - uz, p0[1] - uz + ux]]; };
    for (const [p0, p1] of [[[ML, LC], [ML, 18.3]], [[ML, LC], [7.8, LC]], [[21.2, LC], [gc - 1.4, LC]], [[gc + 1.4, LC], [34.75, LC]], [[34.75, LC], [34.75, 26.3]], [[34.75, 26.3], [32.6, 26.3]], [[22.2, 33.9], [26.8, 33.9]]]) k.solid(wallR(p0, p1), 2.4);
    for (const z of [TB[1] + bw, TB[3] - bw]) k.collider(TB[2] + 2.6, z, 0.5);
    k.collider(TB[2] + 5.2, (TB[1] + TB[3]) / 2, 0.75);
    k.collider(-2.6, 3.0, 0.25);
    return { site: 'OSM 12 way + khung phố', flags: flags.length };
  },
};
