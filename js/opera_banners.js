// BĂNG RÔN + BIỂN CHỮ CHUẨN trên mặt tiền Nhà hát lớn (assets/nhahat.glb) — chủ dự án 22/10/2026 "sửa chuẩn".
// GLB Meshy nướng chữ VỠ vào texture (băng ngang "NHIET LIET CHAO MONO" + dòng 2 không đọc được, 2 băng dọc logo xanh + chữ
// vỡ, biển attic méo). Ở đây PHỦ 4 tấm lưới bám đúng mặt vải của GLB (đo trong hệ toạ độ root GLB bằng
// tools/opera_banners/ → js/opera_banners_data.js, SINH TỰ ĐỘNG): đỉnh lưới = max(mặt full, mặt lite) trong ô + 2,1 cm,
// mép ngoài băng dọc kẹp theo mép tường gợn sóng (không thò ra không trung), mép trong luồn sau cột/đầu cột.
// CHÂN DUNG BÁC HỒ (emissive dập ảnh chuẩn, KNOWLEDGE §5.6) KHÔNG bị phủ/đụng: lưới chỉ ở 4 vùng băng/biển.
// 1 mesh + 1 material + 1 canvas atlas ⇒ +1 draw call, 0 JS mỗi khung. Vật liệu Standard như GLB (cùng nắng/đèn/bóng đêm,
// không tự sáng). Nội dung = chữ công cộng phi thời hạn (tên chính thức + khẩu hiệu nhà nước), không ngày sự kiện hết hạn.
import * as THREE from 'three';
import { TIER } from './device.js';
import { OPERA_BANNER_GRIDS as G } from './opera_banners_data.js';

// ---- nội dung (signTextAllowed trong tools/pages_manifest.json; ' | ' = xuống dòng)
const MAIN_1 = 'NHIỆT LIỆT CHÀO MỪNG';
const MAIN_2 = 'KỶ NIỆM NGÀY GIẢI PHÓNG HẢI PHÒNG 13/5/1955';
const LEFT_TXT = 'ĐẢNG | CỘNG SẢN | VIỆT NAM | QUANG VINH | MUÔN NĂM';
const RIGHT_TXT = 'NƯỚC | CỘNG HÒA | XÃ HỘI | CHỦ NGHĨA | VIỆT NAM | MUÔN NĂM';
const PLAQUE_TXT = 'NHÀ HÁT THÀNH PHỐ';   // biển attic thật (đọc từ ảnh + chính bản GLB: chữ tối trên nền sáng)

const SANS = '"Be Vietnam Pro", "Segoe UI", Roboto, Arial, sans-serif';   // font của game (OFL, assets/fonts) — dấu chồng chuẩn
const SERIF = '"Times New Roman", "Noto Serif", Georgia, serif';
const RED = '#c0181f', RED_D = '#8e0f15', YEL = '#ffd23c';

// ---- atlas 2048×1024 (TIER ≤ 1: 1024×512, cùng bố cục): vùng [x, y, w, h] theo px của bản 2048 — tỉ lệ = hộp bao từng lưới
const AW = 2048, AH = 1024, BLEED = 8;
const box = (k) => { const g = G[k]; const xs = [...g.xl, ...g.xr]; return [Math.min(...xs), Math.max(...xs), g.y[0], g.y[1]]; };
const REG = (() => {
  const r = {}, bm = box('main'), bl = box('left'), br = box('right'), bp = box('plaque');
  r.main = [0, 0, AW, Math.round(AW * (bm[3] - bm[2]) / (bm[1] - bm[0]))];
  const sh = AH - r.main[3] - 24;
  r.left = [0, AH - sh, Math.round(sh * (bl[1] - bl[0]) / (bl[3] - bl[2])), sh];
  r.right = [r.left[2] + 24, AH - sh, Math.round(sh * (br[1] - br[0]) / (br[3] - br[2])), sh];
  const px0 = r.right[0] + r.right[2] + 24, pw = AW - px0 - 8;
  r.plaque = [px0, AH - sh, pw, Math.round(pw * (bp[3] - bp[2]) / (bp[1] - bp[0]))];
  return r;
})();

// nhiễu giá trị tất định (vải): không Math.random — ảnh giống nhau mọi lần nạp
const hash = (i) => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

// vải đỏ: nền + nếp gấp mềm (dọc với băng dọc, chéo nhẹ với băng ngang căng 2 đầu) + viền gấu tối + thớ dệt rất nhẹ
function cloth(g, x, y, w, h, vertical, seed) {
  g.save();
  g.fillStyle = RED; g.fillRect(x - BLEED, y - BLEED, w + 2 * BLEED, h + 2 * BLEED);
  g.beginPath(); g.rect(x - BLEED, y - BLEED, w + 2 * BLEED, h + 2 * BLEED); g.clip();
  const n = vertical ? 7 : 16;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.3 + hash(seed + i) * 0.4) / n, a = 0.05 + hash(seed + 50 + i) * 0.06;
    const c = vertical ? x + t * w : y + h * 0.5;
    const gr = vertical ? g.createLinearGradient(c - w * 0.09, 0, c + w * 0.09, 0)
      : g.createLinearGradient(x + t * w - h * 0.6, y, x + t * w + h * 0.6, y + h);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, `rgba(60,0,0,${a})`);
    gr.addColorStop(0.55, `rgba(255,190,170,${a * 0.55})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - BLEED, y - BLEED, w + 2 * BLEED, h + 2 * BLEED);
  }
  // gấu: dải may tối ở 4 mép (vải gập đôi), mép trên băng dọc dày hơn (thanh treo)
  const hm = Math.max(3, Math.round((vertical ? w : h) * 0.035));
  g.fillStyle = RED_D;
  g.globalAlpha = 0.55;
  g.fillRect(x - BLEED, y - BLEED, w + 2 * BLEED, hm * (vertical ? 1.6 : 1) + BLEED);
  g.fillRect(x - BLEED, y + h - hm, w + 2 * BLEED, hm + BLEED);
  g.fillRect(x - BLEED, y - BLEED, hm + BLEED, h + 2 * BLEED);
  g.fillRect(x + w - hm, y - BLEED, hm + BLEED, h + 2 * BLEED);
  g.globalAlpha = 1;
  // thớ dệt: chấm rất mờ (nhìn gần 12 m không phẳng lì như nhựa)
  g.fillStyle = 'rgba(40,0,0,0.05)';
  const dots = Math.round(w * h / 90);
  for (let i = 0; i < dots; i++) g.fillRect(x + hash(seed * 7919 + i) * w, y + hash(seed * 104729 + i) * h, 1.2, 1.2);
  g.restore();
}

// ngôi sao vàng 5 cánh (không biểu tượng nào khác)
function star(g, cx, cy, R) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.382 : R;
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath(); g.fillStyle = YEL; g.fill();
}

// 1 dòng chữ: đo hộp chữ THẬT (actualBoundingBox — dấu chồng Ệ/Ộ/Ủ không bị cắt), co ngang tối đa tới cmin nếu quá rộng
function line(g, txt, cx, top, maxW, font, px, cmin = 0.72) {
  g.font = `${font.w} ${px}px ${font.f}`;
  const m = g.measureText(txt), asc = m.actualBoundingBoxAscent, des = m.actualBoundingBoxDescent;
  const sx = Math.max(cmin, Math.min(1, maxW / m.width));
  g.save(); g.translate(cx, top + asc); g.scale(sx, 1);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(txt, 0, 0);
  g.restore();
  return asc + des;
}
// cỡ chữ lớn nhất để mọi dòng vừa (rộng ≤ maxW với co ≥ cmin; tổng cao + khoảng ≤ maxH)
function fitPx(g, lines, maxW, maxH, font, gap, cmin = 0.86) {
  let lo = 4, hi = 400;
  const ok = (px) => {
    g.font = `${font.w} ${px}px ${font.f}`;
    let hsum = 0;
    for (const t of lines) {
      const m = g.measureText(t);
      if (m.width * cmin > maxW) return false;
      hsum += m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    }
    return hsum + gap * px * (lines.length - 1) <= maxH;
  };
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(mid)) lo = mid; else hi = mid; }
  return lo;
}
// khối nhiều dòng căn giữa dọc trong [top, top+maxH], khoảng cách đều
function block(g, lines, cx, top, maxW, maxH, font, px, cmin) {
  g.font = `${font.w} ${px}px ${font.f}`;
  const hs = lines.map((t) => { const m = g.measureText(t); return m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; });
  const gap = (maxH - hs.reduce((a, b) => a + b, 0)) / Math.max(1, lines.length + 1);
  let y = top + gap;
  g.fillStyle = YEL;
  lines.forEach((t, i) => { line(g, t, cx, y, maxW, font, px, cmin); y += hs[i] + gap; });
}

function drawAtlas(g) {
  const F = { w: 700, f: SANS };
  // băng ngang: dòng 1 to, dòng 2 nhỏ hơn; lề 4 % (mép băng nằm trên 2 cột ngoài)
  {
    const [x, y, w, h] = REG.main;
    cloth(g, x, y, w, h, false, 11);
    g.fillStyle = YEL;
    const mw = w * 0.92, p1 = fitPx(g, [MAIN_1], mw * 0.75, h * 0.42, F, 0), p2 = fitPx(g, [MAIN_2], mw, h * 0.31, F, 0, 0.8);
    line(g, MAIN_1, x + w / 2, y + h * 0.09, mw, F, p1);
    line(g, MAIN_2, x + w / 2, y + h * 0.58, mw, F, p2, 0.8);
  }
  // băng dọc: sao vàng ở đầu (thay logo xanh của bản Meshy), chữ xếp dòng; vùng chữ tránh mép tường gợn sóng (u ≤ 0,09 trái /
  // ≥ 0,97 phải) và cột đứng trước mép trong (cột che u ≥ 0,95 trái / ≤ 0,075 phải khi nhìn thẳng; cột nhô 0,84 m trước vải ⇒
  // nhìn từ trục quảng trường cột che thêm ~0,4 m ⇒ chừa 0,15) — số đo ở tools/opera_banners
  const L = LEFT_TXT.split(' | '), R = RIGHT_TXT.split(' | ');
  const side = (k) => { const [x, y, w, h] = REG[k], u0 = k === 'left' ? 0.11 : 0.22, u1 = k === 'left' ? 0.79 : 0.94; return { x, y, w, h, tx: x + w * u0, tw: w * (u1 - u0) }; };
  const sl = side('left'), sr = side('right');
  const top = (s) => s.y + s.h * 0.27, th = (s) => s.h * 0.68;
  const px = Math.min(fitPx(g, L, sl.tw, th(sl), F, 0.28), fitPx(g, R, sr.tw, th(sr), F, 0.28));   // cùng cỡ 2 băng
  for (const [s, lines, seed] of [[sl, L, 23], [sr, R, 37]]) {
    cloth(g, s.x, s.y, s.w, s.h, true, seed);
    star(g, s.tx + s.tw / 2, s.y + s.h * 0.145, Math.min(s.tw * 0.36, s.h * 0.095));
    block(g, lines, s.tx + s.tw / 2, top(s), s.tw, th(s), F, px, 0.86);
  }
  // biển attic: nền đá sáng (như bản GLB và ảnh thật), chữ đồng sẫm có chân, viền khắc mảnh
  {
    const [x, y, w, h] = REG.plaque;
    g.fillStyle = '#e4e2da'; g.fillRect(x - BLEED, y - BLEED, w + 2 * BLEED, h + 2 * BLEED);
    for (let i = 0; i < 40; i++) {   // vân đá loang rất nhẹ
      g.fillStyle = `rgba(${hash(i) > 0.5 ? '120,115,100' : '255,255,250'},${0.025 + hash(i + 99) * 0.03})`;
      g.beginPath(); g.ellipse(x + hash(i + 7) * w, y + hash(i + 13) * h, w * (0.04 + hash(i + 3) * 0.1), h * (0.1 + hash(i + 5) * 0.3), 0, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(90,75,50,0.55)'; g.lineWidth = Math.max(1, h * 0.03);
    g.strokeRect(x + h * 0.09, y + h * 0.09, w - h * 0.18, h - h * 0.18);
    const P = { w: 700, f: SERIF };
    const pp = fitPx(g, [PLAQUE_TXT], w * 0.84, h * 0.5, P, 0, 1);
    g.font = `${P.w} ${pp}px ${P.f}`;
    const m = g.measureText(PLAQUE_TXT), hh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const ty = y + (h - hh) / 2;
    g.fillStyle = 'rgba(255,255,255,0.45)'; line(g, PLAQUE_TXT, x + w / 2 + 1, ty + 1.2, w * 0.84, P, pp, 1);   // gờ sáng chữ đúc
    g.fillStyle = '#4b3a20'; line(g, PLAQUE_TXT, x + w / 2, ty, w * 0.84, P, pp, 1);
  }
}

// lưới: hàng y đều từ y[0] → y[1]; mỗi hàng x đều giữa xl..xr (băng dọc: theo hàng; băng ngang/biển: 1 giá trị), z = z0 + z/1e5
function addGrid(k, pos, uv, idx, lite) {
  const g = G[k], [bx0, bx1, by0, by1] = box(k), [rx, ry, rw, rh] = REG[k];
  const base = pos.length / 3;
  for (let r = 0; r <= g.ny; r++) {
    const y = g.y[0] + (g.y[1] - g.y[0]) * r / g.ny;
    const xl = g.xl[g.xl.length > 1 ? r : 0], xr = g.xr[g.xr.length > 1 ? r : 0];
    for (let c = 0; c <= g.nx; c++) {
      const x = xl + (xr - xl) * c / g.nx, z = g.z0 + (lite ? g.zl : g.z)[r * (g.nx + 1) + c] * 1e-5;
      pos.push(x, y, z);
      const u = (x - bx0) / (bx1 - bx0), v = (y - by0) / (by1 - by0);   // v = 1 ở mép trên băng
      uv.push((rx + u * rw) / AW, 1 - (ry + (1 - v) * rh) / AH);         // CanvasTexture flipY: v = 1 là hàng trên canvas
    }
  }
  for (let r = 0; r < g.ny; r++) for (let c = 0; c < g.nx; c++) {
    const a = base + r * (g.nx + 1) + c, b = a + 1, d = a + g.nx + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);   // CCW nhìn từ +Z (mặt tiền)
  }
}

// ATLAS DÙNG CHUNG (1 CanvasTexture, cache): GLB cũ (buildOperaBanners) và Nhà hát TỰ DỰNG js/lm/nhahat.js (LMPROC đợt 2 —
// tấm phẳng cùng chữ). rect(k) = [u0, v0, u1, v1] UV của vùng k ('main' | 'left' | 'right' | 'plaque'); box(k) = hộp bao lưới
// trong hệ ROOT GLB [x0, x1, y0, y1] (nhân scale 21 = mét).
let _atlas = null;
export function operaBannerAtlas() {
  if (_atlas) return _atlas;
  const q = TIER <= 1 ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = AW * q; cv.height = AH * q;
  const g = cv.getContext('2d');
  const paint = () => { g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, AW, AH); drawAtlas(g); };
  const tex = new THREE.CanvasTexture(cv);
  // vẽ chữ (~40 ms trên 890M) KHÔNG chặn khởi động: Nhà hát tự dựng gọi atlas trong bước dựng thế giới (trước hpReady) — hoãn
  // tới lúc rảnh (còn sau màn tiêu đề, người chơi không kịp thấy tấm trống), trần 2 s
  const later = () => { paint(); tex.needsUpdate = true; };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(later, { timeout: 2000 }); else setTimeout(later, 0);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = TIER <= 1 ? 4 : 8;
  // font game (Be Vietnam Pro, bộ vietnamese nạp theo unicode-range) có thể chưa về lúc dựng ⇒ vẽ lại 1 LẦN khi có
  try {
    const want = `700 64px "Be Vietnam Pro"`, sample = MAIN_1 + MAIN_2 + LEFT_TXT + RIGHT_TXT;
    if (document.fonts && !document.fonts.check(want, sample)) {
      document.fonts.load(want, sample).then((fs) => { if (fs && fs.length) { paint(); tex.needsUpdate = true; } }).catch(() => { });
    }
  } catch (e) { /* trình duyệt cũ: giữ font dự phòng */ }
  const rect = (k) => { const [x, y, w, h] = REG[k]; return [x / AW, 1 - (y + h) / AH, (x + w) / AW, 1 - y / AH]; };
  _atlas = { tex, rect, box };
  return _atlas;
}

// Gọi trong place() của nhahat.glb: trả 1 Mesh trong HỆ ROOT GLB (đặt cùng position/quaternion/scale với root).
// lite = file đặt là assets_lite/nhahat.glb (TIER ≤ 1): độ sâu lưới theo mặt bản lite (zl) — bản full dùng z (max full/lite,
// phủ được cả twin lite LOD ≥ 280 m của TIER ≥ 2).
export function buildOperaBanners(lite = false) {
  const pos = [], uv = [], idx = [];
  for (const k of ['main', 'left', 'right', 'plaque']) addGrid(k, pos, uv, idx, lite);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();   // pháp tuyến theo mặt vải gợn ⇒ nắng/bóng đổ như vải thật
  // …nhưng KẸP độ nghiêng ≤ 10°: gợn vải giữa băng nghiêng ~3–4° (giữ nguyên), còn bậc ~0,3 m lưới dựng lên để bọc 2 vạt
  // Meshy sát cột băng trái (bản lite; z = max full/lite nên bản gốc cũng có) nghiêng tới ~55° ⇒ tối sẫm thành "khối đỏ bậc
  // thang" cạnh đuôi chữ khi nhìn thẳng/chéo. Đã thử 22/10/2026 trên 890M lite: 20° còn khối mờ, 10° ≈ pháp tuyến phẳng (hết
  // khối) mà vẫn giữ nếp gợn dọc.
  {
    const n = geo.attributes.normal, S = Math.sin(10 * Math.PI / 180), C = Math.cos(10 * Math.PI / 180);
    for (let i = 0; i < n.count; i++) {
      const x = n.getX(i), y = n.getY(i), s = Math.hypot(x, y);
      if (s > S) n.setXYZ(i, x * S / s, y * S / s, C);
    }
  }
  geo.computeBoundingSphere();

  const { tex } = operaBannerAtlas();
  const mat = new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.92, metalness: 0,
    // lưới đã cách mặt vải ≥ 2 cm; polygonOffset giữ thứ tự sâu ở tầm xa (độ phân giải depth thô) — không bao giờ z-fight
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  mat.name = 'opera_banners';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'opera_banners';
  mesh.castShadow = false;      // tấm mỏng sát tường: bóng của chính GLB đã đủ
  mesh.receiveShadow = true;    // nhận bóng cột/phào như mặt tiền (không "sáng rực" trong bóng)
  return mesh;
}
