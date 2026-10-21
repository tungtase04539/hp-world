// tools/gen_icons.mjs — sinh biểu tượng PWA tự vẽ: hình vector → PNG thuần JS.
//
// Vì sao có tệp này: biểu tượng cũ là glyph emoji đặt trong manifest/favicon — hình của hãng font,
// không phải tác phẩm của dự án. Ở đây toàn bộ hình được mô tả bằng đa giác do chính mã này dựng
// (không chép glyph, không nạp font, không gọi dịch vụ ngoài), rồi tô mẫu 4×4 mỗi điểm ảnh.
//
// Chạy:  node tools/gen_icons.mjs [thư-mục-ra]
//        (mặc định assets/icons/; cùng đầu vào → cùng bộ byte ở mỗi lần chạy)
// Xuất:  icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png (180),
//        icon-32.png (favicon) và icon.svg (bản vector của cùng hình).
//
// Hoa phượng đỏ (Delonix regia): 5 cánh hình thìa mép gợn, 4 cánh đỏ cam, cánh trên vàng
// có đốm/vệt đỏ, nhị dài cong màu đỏ sẫm. Nền đỏ #c62828.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const DESIGN = 512;                 // hệ toạ độ vẽ (viewBox)
const CX = DESIGN / 2;
const CY = DESIGN / 2;
const SS = 4;                              // siêu mẫu 4×4 mỗi điểm ảnh (≥ 4×4 theo đặc tả)
const MASKABLE_SCALE = 0.92;               // bản maskable thu nhỏ để hình nằm gọn trong vòng an toàn 80 %

export const PALETTE = Object.freeze({
  background: '#c62828',                   // nền đỏ (theme_color của app)
  petalEdge: '#8e1a10',                    // viền cánh đỏ sẫm — tách cánh khỏi nền
  petalFill: '#ff5a3c',                    // cam-đỏ sáng
  petalInner: '#ff7448',                   // sáng hơn ở nửa trong cánh
  petalVein: '#ab2412',                    // gân cánh
  standardEdge: '#e08a1e',                 // viền cánh trên (vàng cam, mảnh)
  standardOuter: '#ffcf4a',
  standardMid: '#ffdc72',
  standardInner: '#ffeaa6',
  standardCore: '#fff6d8',                 // trắng ngà ở gốc cánh trên
  spotDark: '#b71c1c',                     // đốm/vệt đỏ trên cánh vàng
  spotLight: '#d32f2f',
  stamen: '#a3160f',                       // chỉ nhị
  anther: '#3e2723',                       // bao phấn
  centreOuter: '#7a0f0c',
  centreInner: '#a3160f',
});

// Cấu hình cánh: cánh trên (−90°, cánh "chuẩn") to hơn và có đốm.
const PETALS = [
  { angleDeg: -88, radius: 190, halfWidth: 66, phase: 0.7, asym: 0.03, standard: true },
  { angleDeg: -21, radius: 172, halfWidth: 57, phase: 2.1, asym: -0.04 },
  { angleDeg: 56, radius: 172, halfWidth: 57, phase: 4.0, asym: 0.03 },
  { angleDeg: 124, radius: 172, halfWidth: 57, phase: 1.3, asym: -0.03 },
  { angleDeg: 201, radius: 172, halfWidth: 57, phase: 3.2, asym: 0.04 },
];

// Nhị: cung tròn a0 → a1; chừa khoảng quanh −90° để cánh trên vàng không bị che.
const STAMENS = [
  { a0: -158, a1: -138, len: 166 },
  { a0: -128, a1: -108, len: 156 },
  { a0: -72, a1: -52, len: 160 },
  { a0: -44, a1: -22, len: 148 },
  { a0: -16, a1: 6, len: 158 },
  { a0: 18, a1: 38, len: 150 },
  { a0: 52, a1: 74, len: 162 },
  { a0: 98, a1: 118, len: 166 },
  { a0: 136, a1: 156, len: 152 },
  { a0: 172, a1: 194, len: 158 },
];

// Đốm/vệt đỏ trên cánh vàng: toạ độ (t dọc cánh, lane ngang theo nửa rộng), elip xoay theo trục cánh.
// Như hoa thật: vệt đỏ mảnh chạy dọc cánh từ gốc ra (không chấm tròn — chấm tròn trên nền vàng trông như đồ ăn).
const STANDARD_SPOTS = [
  { t: 0.30, lane: -0.20, rx: 16, ry: 2.6, color: 'spotDark' },
  { t: 0.31, lane: 0.22, rx: 15, ry: 2.6, color: 'spotDark' },
  { t: 0.36, lane: 0.0, rx: 18, ry: 2.4, color: 'spotLight' },
  { t: 0.42, lane: -0.46, rx: 13, ry: 2.2, color: 'spotLight' },
  { t: 0.43, lane: 0.46, rx: 13, ry: 2.2, color: 'spotLight' },
  { t: 0.52, lane: -0.22, rx: 11, ry: 2.0, color: 'spotDark' },
  { t: 0.53, lane: 0.24, rx: 11, ry: 2.0, color: 'spotDark' },
  { t: 0.60, lane: -0.56, rx: 8, ry: 1.8, color: 'spotLight' },
  { t: 0.61, lane: 0.58, rx: 8, ry: 1.8, color: 'spotLight' },
];

// Tệp PNG cần sinh (tên tệp khớp manifest.json và index.html).
export const ICON_SPECS = Object.freeze([
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
  { file: 'apple-touch-icon.png', size: 180, maskable: false },
  { file: 'icon-32.png', size: 32, maskable: false },
]);

// ---------------------------------------------------------------------------
// Hình học: mọi đường bao là đa giác do mã dựng, không dùng font/glyph.
// ---------------------------------------------------------------------------

// Nội suy Hermite đơn điệu (Fritsch–Carlson) qua các mốc [t, nửa-rộng].
function makeSpline(points) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const n = xs.length;
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      const k = 3 / h;
      m[i] = k * a * d[i];
      m[i + 1] = k * b * d[i];
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const u = (x - xs[i]) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i]
      + (u3 - 2 * u2 + u) * h * m[i]
      + (-2 * u3 + 3 * u2) * ys[i + 1]
      + (u3 - u2) * h * m[i + 1];
  };
}

// Nửa-rộng cánh theo t (0 = gốc, 1 = đầu cánh): cuống hẹp, nở thành thìa, đầu cánh bo tròn như nửa vòng
// (rộng nhất ở t ≈ 0,7 rồi khép dần theo cung tròn — không thành hình quạt/hình nêm đầu bằng).
const petalProfile = makeSpline([
  [0.00, 0.045],
  [0.08, 0.08],
  [0.18, 0.15],
  [0.30, 0.36],
  [0.42, 0.60],
  [0.53, 0.81],
  [0.63, 0.95],
  [0.72, 1.00],
  [0.80, 0.96],
  [0.87, 0.84],
  [0.93, 0.65],
  [0.97, 0.44],
  [0.99, 0.26],
  [1.00, 0.00],
]);

const rad = (deg) => (deg * Math.PI) / 180;

function circle(cx, cy, r, n = 40) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function ellipse(cx, cy, rx, ry, rot, n = 18) {
  const pts = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return pts;
}

// Thu/phóng đa giác quanh một điểm (dùng để lồng các lớp màu và viền cánh).
function scaleAbout(pts, [px, py], k) {
  return pts.map(([x, y]) => [px + (x - px) * k, py + (y - py) * k]);
}

// Đường bao cánh: hai bên đối xứng lệch nhau chút (asym), mép gợn sóng nhẹ.
function petalOutline({ angleDeg, radius, halfWidth, phase, asym = 0, baseRadius = 18, samples = 64 }) {
  const a = rad(angleDeg);
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const nx = -dy;
  const ny = dx;
  const left = [];
  const right = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    let w = halfWidth * petalProfile(t);
    const fade = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.05) / 0.9)));
    w *= 1 + 0.075 * fade * Math.sin(2 * Math.PI * 2.5 * t + phase);
    const wl = Math.max(0, w * (1 + asym));
    const wr = Math.max(0, w * (1 - asym));
    const r = baseRadius + (radius - baseRadius) * t;
    left.push([CX + dx * r + nx * wl, CY + dy * r + ny * wl]);
    right.push([CX + dx * r - nx * wr, CY + dy * r - ny * wr]);
  }
  return left.concat(right.slice(0, -1).reverse());
}

function petalBase({ angleDeg, baseRadius = 18 }) {
  const a = rad(angleDeg);
  return [CX + Math.cos(a) * baseRadius, CY + Math.sin(a) * baseRadius];
}

// Điểm trên cánh theo (t dọc cánh, lane = tỉ lệ nửa-rộng ngang).
function petalPoint({ angleDeg, radius, halfWidth, baseRadius = 18 }, t, lane) {
  const a = rad(angleDeg);
  const r = baseRadius + (radius - baseRadius) * t;
  const w = halfWidth * petalProfile(t) * lane;
  return [CX + Math.cos(a) * r - Math.sin(a) * w, CY + Math.sin(a) * r + Math.cos(a) * w];
}

// Gân cánh: dải mảnh men theo lane, nhọn dần về phía đầu cánh.
function petalVein(spec, lane) {
  const { angleDeg, radius, halfWidth, baseRadius = 18 } = spec;
  const a = rad(angleDeg);
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const nx = -dy;
  const ny = dx;
  const steps = 18;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = 0.16 + (0.86 - 0.16) * (i / steps);
    const r = baseRadius + (radius - baseRadius) * t;
    const lateral = lane * halfWidth * petalProfile(t) * 0.85;
    pts.push([CX + dx * r + nx * lateral, CY + dy * r + ny * lateral]);
  }
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const w = 1.6 - 0.9 * (i / (pts.length - 1));
    left.push([pts[i][0] - ty * w, pts[i][1] + tx * w]);
    right.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
  }
  return left.concat(right.reverse());
}

function addPetal(shapes, spec) {
  const pts = petalOutline(spec);
  const base = petalBase(spec);
  if (spec.standard) {
    // viền mảnh + chuyển màu êm từ vàng ở mép vào trắng ngà ở gốc (không dải màu đậm ở mép)
    shapes.push({ points: scaleAbout(pts, base, 1.025), fill: PALETTE.standardEdge });
    shapes.push({ points: scaleAbout(pts, base, 0.995), fill: PALETTE.standardOuter });
    shapes.push({ points: scaleAbout(pts, base, 0.9), fill: PALETTE.standardMid });
    shapes.push({ points: scaleAbout(pts, base, 0.62), fill: PALETTE.standardInner });
    shapes.push({ points: scaleAbout(pts, base, 0.34), fill: PALETTE.standardCore });
  } else {
    shapes.push({ points: scaleAbout(pts, base, 1.03), fill: PALETTE.petalEdge });
    shapes.push({ points: scaleAbout(pts, base, 0.985), fill: PALETTE.petalFill });
    shapes.push({ points: scaleAbout(pts, base, 0.62), fill: PALETTE.petalInner });
    for (const lane of [-0.55, -0.22, 0.22, 0.55]) {
      shapes.push({ points: petalVein(spec, lane), fill: PALETTE.petalVein });
    }
  }
}

// Đốm/vệt đỏ trên cánh vàng (cánh "chuẩn" phía trên).
function addStandardSpots(shapes, spec) {
  const rot = rad(spec.angleDeg);
  for (const spot of STANDARD_SPOTS) {
    const [x, y] = petalPoint(spec, spot.t, spot.lane);
    shapes.push({ points: ellipse(x, y, spot.rx, spot.ry, rot, 16), fill: PALETTE[spot.color] });
  }
}

// Nhị: sợi cong (Bezier bậc 2) + bao phấn sẫm ở đầu.
function addStamen(shapes, { a0, a1, len }) {
  const p0 = [CX + Math.cos(rad(a0)) * 12, CY + Math.sin(rad(a0)) * 12];
  const mid = (a0 + a1) / 2;
  const p1 = [CX + Math.cos(rad(mid)) * len * 0.54, CY + Math.sin(rad(mid)) * len * 0.54];
  const p2 = [CX + Math.cos(rad(a1)) * len, CY + Math.sin(rad(a1)) * len];
  const steps = 22;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const v = 1 - u;
    pts.push([
      v * v * p0[0] + 2 * v * u * p1[0] + u * u * p2[0],
      v * v * p0[1] + 2 * v * u * p1[1] + u * u * p2[1],
    ]);
  }
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const w = 2.2 - 0.8 * (i / (pts.length - 1));
    left.push([pts[i][0] - ty * w, pts[i][1] + tx * w]);
    right.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
  }
  shapes.push({ points: left.concat(right.reverse()), fill: PALETTE.stamen });
  const back = pts[pts.length - 2];
  const tip = pts[pts.length - 1];
  const rot = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
  shapes.push({ points: ellipse(tip[0], tip[1], 8.5, 3.6, rot, 16), fill: PALETTE.anther });
}

// Toàn bộ hình (thứ tự vẽ = thứ tự mảng). Toạ độ trong hệ 512×512.
export function buildIconShapes() {
  const shapes = [];
  for (const spec of PETALS) if (!spec.standard) addPetal(shapes, spec);
  const standard = PETALS.find((p) => p.standard);
  addPetal(shapes, standard);
  addStandardSpots(shapes, standard);
  shapes.push({ points: circle(CX, CY, 26, 40), fill: PALETTE.centreOuter });
  shapes.push({ points: circle(CX, CY, 17, 36), fill: PALETTE.centreInner });
  for (const s of STAMENS) addStamen(shapes, s);
  return shapes;
}

// ---------------------------------------------------------------------------
// Rasterize: tô đa giác bằng scanline + siêu mẫu 4×4, ghép màu theo thứ tự vẽ.
// ---------------------------------------------------------------------------

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rasterizeShape(points, s, ox, oy, size, cov) {
  const n = points.length;
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = points[i][0] * s + ox;
    const y = points[i][1] * s + oy;
    px[i] = x;
    py[i] = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (maxX <= 0 || maxY <= 0 || minX >= size || minY >= size) return;

  const row0 = Math.max(0, Math.floor(minY * SS));
  const row1 = Math.min(size * SS - 1, Math.ceil(maxY * SS) - 1);
  const xs = [];
  for (let row = row0; row <= row1; row++) {
    const sy = (row + 0.5) / SS;
    xs.length = 0;
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const y1 = py[i];
      const y2 = py[j];
      if ((y1 <= sy) !== (y2 <= sy)) {
        const x1 = px[i];
        const x2 = px[j];
        // Cắt ngang: lấy giao điểm cạnh với đường quét (luật chẵn-lẻ).
        xs.push(x1 + ((sy - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    const rowBase = Math.floor(row / SS) * size;
    for (let k = 0; k + 1 < xs.length; k += 2) {
      // Chỉ cộng cho các MẪU có tâm nằm trong đoạn [xa, xb].
      let m0 = Math.ceil(xs[k] * SS - 0.5);
      let m1 = Math.ceil(xs[k + 1] * SS - 0.5) - 1;
      if (m0 < 0) m0 = 0;
      if (m1 > size * SS - 1) m1 = size * SS - 1;
      for (let m = m0; m <= m1; m++) cov[rowBase + ((m / SS) | 0)]++;
    }
  }
}

function renderIconRgba(size, { maskable = false } = {}) {
  const nPix = size * size;
  const buf = new Float32Array(nPix * 4);
  const [br, bg, bb] = hexToRgb(PALETTE.background);
  for (let i = 0; i < nPix; i++) {
    buf[i * 4] = br;
    buf[i * 4 + 1] = bg;
    buf[i * 4 + 2] = bb;
    buf[i * 4 + 3] = 255;
  }

  const s = (size / DESIGN) * (maskable ? MASKABLE_SCALE : 1);
  const ox = size / 2 - CX * s;
  const oy = size / 2 - CY * s;
  const cov = new Uint16Array(nPix);

  for (const shape of buildIconShapes()) {
    rasterizeShape(shape.points, s, ox, oy, size, cov);
    const [r, g, b] = hexToRgb(shape.fill);
    for (let i = 0; i < nPix; i++) {
      const c = cov[i];
      if (!c) continue;
      const a = c / (SS * SS);
      const k = i * 4;
      buf[k] = buf[k] * (1 - a) + r * a;
      buf[k + 1] = buf[k + 1] * (1 - a) + g * a;
      buf[k + 2] = buf[k + 2] * (1 - a) + b * a;
    }
    cov.fill(0);
  }

  const out = new Uint8Array(nPix * 4);
  for (let i = 0; i < nPix * 4; i++) {
    const v = Math.round(buf[i]);
    out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// PNG: tự đóng gói (chữ ký, IHDR, IDAT zlib, IEND) — không phụ thuộc npm.
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // lọc None cho mọi hàng
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

// ---------------------------------------------------------------------------
// API công khai (import không có tác dụng phụ).
// ---------------------------------------------------------------------------

// PNG RGBA, cạnh `size` điểm ảnh. maskable = hình thu vào vòng tròn an toàn 80 %.
export function renderIconPng(size, { maskable = false } = {}) {
  if (!Number.isInteger(size) || size < 16 || size > 4096) throw new RangeError('cỡ biểu tượng không hợp lệ');
  return encodePng(size, size, renderIconRgba(size, { maskable }));
}

// SVG cùng hình (cùng đa giác), để dùng làm mục vector trong manifest.
export function renderIconSvg({ maskable = false } = {}) {
  const k = maskable ? MASKABLE_SCALE : 1;
  const tf = ([x, y]) => [
    (CX + (x - CX) * k).toFixed(2),
    (CY + (y - CY) * k).toFixed(2),
  ];
  let body = '';
  for (const shape of buildIconShapes()) {
    const pts = shape.points.map((p) => tf(p).join(',')).join(' ');
    body += `<polygon points="${pts}" fill="${shape.fill}"/>`;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
    + `<rect width="512" height="512" fill="${PALETTE.background}"/>${body}</svg>\n`;
}

// Thư mục mặc định: <gốc repo>/assets/icons/
export const ICON_DIR = path.resolve(fileURLToPath(new URL('../assets/icons/', import.meta.url)));

// Ghi đủ bộ tệp; trả về danh sách đã ghi (để test đối chiếu).
export function writeIcons(outDir = ICON_DIR) {
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const spec of ICON_SPECS) {
    const png = renderIconPng(spec.size, { maskable: spec.maskable });
    const file = path.join(outDir, spec.file);
    fs.writeFileSync(file, png);
    written.push({ file, size: spec.size, maskable: spec.maskable, bytes: png.length });
  }
  const svg = renderIconSvg();
  const svgFile = path.join(outDir, 'icon.svg');
  fs.writeFileSync(svgFile, svg);
  written.push({ file: svgFile, size: 'any', maskable: false, bytes: Buffer.byteLength(svg) });
  return written;
}

function isMain() {
  if (!process.argv[1]) return false;
  const self = path.resolve(fileURLToPath(import.meta.url));
  let entry = path.resolve(process.argv[1]);
  try { entry = fs.realpathSync(entry); } catch { /* giữ đường dẫn đã resolve */ }
  let real = self;
  try { real = fs.realpathSync(self); } catch { /* giữ đường dẫn đã resolve */ }
  return process.platform === 'win32'
    ? entry.toLowerCase() === real.toLowerCase()
    : entry === real;
}

if (isMain()) {
  const outDir = process.argv[2] ? path.resolve(process.argv[2]) : ICON_DIR;
  for (const w of writeIcons(outDir)) {
    const kind = w.size === 'any' ? 'SVG' : `${w.size}×${w.size} ${w.maskable ? 'maskable' : 'any'}`;
    console.log(`Đã ghi ${w.file} — ${kind}, ${w.bytes} byte`);
  }
}
