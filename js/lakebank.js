// js/lakebank.js — LAKEBANK1 (19/11/2026). Mô-đun thuần (chỉ three + terrain) để test node nạp được; water.js gắn vào
// coverLakeGround (mọi lưới đất).
import * as THREE from 'three';
import { LAKE_POLY, WATER, WATER_ALL, WATER_MP, WATER_LAKE_IDX, R_POLY, R_POLY_END, TB_POLY, TB_LEVEL, tbRamp } from './terrain.js';

// ---------- LAKEBANK1: bờ kè cứng — không lộ đất giữa mặt nước và mép kè ----------
// Luật (19/11/2026, chủ dự án thấy "vệt đất" ở góc bờ hồ Tam Bạc trong cảnh trailer): ở mọi bờ có dải lát/kè cứng, phía nước
// của MẶT ĐỨNG kè (khoảng cách có dấu sd < dIn) không được có mặt đất nào cao hơn mặt nước. Lưới đất (ground_lake 5 m nắn
// đỉnh về mép polygon, lưới local dìm 1 m) có tam giác dây cung cắt ngang mũi lồi của mặt nước (cả 3 đỉnh trên bờ ⇒ nêm đất
// cao 1,5–2,05 m thò tới 3,4 m vào hồ ở góc đông (−383,8; 218,5)) và dải taluy 2 m nhô khỏi nước tới sd −0,86 dọc mọi bờ.
// Sửa ở fragment của MỌI lưới đất (coverLakeGround — chỗ WLAKE đã gắn mọi lưới đất, kể cả HLOD/CITYX đến muộn): y > mặt nước
// và sd < dIn − HARD_BANK_TOL ⇒ discard, lộ mặt nước y 0 có sẵn bên dưới; tường kè (paving.js LAKE_WALL_FOOT) che phần còn
// lại. sd đọc từ trường khoảng cách R8 bước 0,5 m (±HB_RANGE m, song tuyến). Không đổi địa hình/va chạm/isWater, không thêm
// tam giác. dIn khớp dải lát world.js (buildLakeRibbon dIn −0,6).
export const HARD_BANK_TOL = 0.02, HB_STEP = 0.5, HB_RANGE = 4;
// ?lakebank=off (chỉ QA A/B, ảnh "trước"): tắt luật — không cắt đất, tường kè về chân cũ (paving.js đọc cùng cờ).
export const LAKEBANK_OFF = /[?&]lakebank=off/.test(globalThis.location?.search || '');
// Hồ Tam Bạc: dIn = mép trong dải lát (tường kè). Các hồ/ao/bể/kênh nhỏ khác (polygon OSM, không phải WLAKE — WLAKE đã có
// dải đường đồng mức riêng — không phải sông lớn): dIn = −0,95 ngay ngoài đường mặt nước THIẾT KẾ của taluy 2 m
// (lerp(−3; 1,7; smoothstep(−2,0,sd)) = 0 ở sd −0,86) ⇒ chỉ xoá phần lưới thô (dây cung ô 5–10 m) dựng đất trên mặt nước,
// bờ thiết kế giữ nguyên. Sông (Tam Bạc/Đào Hạ Lý/Cấm) bbox 0,5–1,5 km: trường 0,5 m quá nặng ⇒ chưa phủ (KNOWLEDGE LAKEBANK1).
export const HB_SMALL_DIN = -0.95, HB_SMALL_MAX = 600;
const fullLakeIdx = new Set((WATER_LAKE_IDX || []).concat((WATER_MP || []).map((_, i) => WATER.length + i)));
export const HARD_BANKS = LAKEBANK_OFF ? [] : [
  { name: 'Hồ Tam Bạc', pts: LAKE_POLY, dIn: -0.6, level: 0 },
  ...WATER_ALL.map((w, i) => ({ w, i })).filter(({ w, i }) => {
    if (w.n === 'Hồ Tam Bạc' || fullLakeIdx.has(i) || /^Sông/i.test(w.n || '')) return false;
    const xs = w.pts.map(p => p[0]), zs = w.pts.map(p => p[1]);
    const w0 = Math.max(...xs) - Math.min(...xs), h0 = Math.max(...zs) - Math.min(...zs);
    return w0 <= HB_SMALL_MAX && h0 <= HB_SMALL_MAX && Math.hypot((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...zs) + Math.min(...zs)) / 2) < R_POLY;
  }).map(({ w, i }) => ({ name: (w.n || 'water') + '#' + i, pts: w.pts, holes: w.holes, dIn: HB_SMALL_DIN, level: 0, step: 1 })),
];
function hbPolySD(x, z, poly, holes = []) {
  let d2 = Infinity, inside = false;
  for (const ring of [poly, ...holes]) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d2 = Math.min(d2, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
    if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) inside = !inside;
  }
  return (inside ? -1 : 1) * Math.sqrt(d2);
}
export function hardBankSD(bank, x, z) { return hbPolySD(x, z, bank.pts, bank.holes); }
// Trường R8: texel (i,j) tâm tại (x0 + i·STEP, z0 + j·STEP); khối 8×8 texel xa bờ (> RANGE + nửa chéo) tô bão hoà.
export function makeHardBankField(bank) {
  const pad = HB_RANGE + 2, xs = bank.pts.map(p => p[0]), zs = bank.pts.map(p => p[1]), st = bank.step || HB_STEP;
  const x0 = Math.floor(Math.min(...xs) - pad), z0 = Math.floor(Math.min(...zs) - pad);
  const nx = Math.ceil((Math.max(...xs) + pad - x0) / st) + 1, nz = Math.ceil((Math.max(...zs) + pad - z0) / st) + 1;
  const data = new Uint8Array(nx * nz);
  const enc = sd => Math.round((Math.max(-HB_RANGE, Math.min(HB_RANGE, sd)) + HB_RANGE) / (2 * HB_RANGE) * 255);
  const B = 8, half = B * st * Math.SQRT1_2;
  for (let bj = 0; bj < nz; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const c = hbPolySD(x0 + (bi + B / 2) * st, z0 + (bj + B / 2) * st, bank.pts, bank.holes), far = Math.abs(c) > HB_RANGE + half + 0.5;
    for (let j = bj; j < Math.min(nz, bj + B); j++) for (let i = bi; i < Math.min(nx, bi + B); i++)
      data[j * nx + i] = enc(far ? c : hbPolySD(x0 + i * st, z0 + j * st, bank.pts, bank.holes));
  }
  return { data, nx, nz, x0, z0, step: st };
}
// CPU đọc đúng như GPU (song tuyến trên byte) — test/QA dùng.
export function hardBankFieldSD(f, x, z) {
  const u = (x - f.x0) / f.step, v = (z - f.z0) / f.step;
  if (u < 0 || v < 0 || u > f.nx - 1 || v > f.nz - 1) return HB_RANGE;
  const i = Math.min(f.nx - 2, Math.floor(u)), j = Math.min(f.nz - 2, Math.floor(v)), fu = u - i, fv = v - j, d = f.data;
  const b = (d[j * f.nx + i] * (1 - fu) + d[j * f.nx + i + 1] * fu) * (1 - fv) + (d[(j + 1) * f.nx + i] * (1 - fu) + d[(j + 1) * f.nx + i + 1] * fu) * fv;
  return b / 255 * 2 * HB_RANGE - HB_RANGE;
}
// Ground fragment rule, identical on CPU (tests) and GPU.
export function hardBankCuts(banks, x, y, z) {
  for (const { bank, field } of banks) if (y > bank.level && hardBankFieldSD(field, x, z) < bank.dIn - HARD_BANK_TOL) return true;
  return false;
}
// MỘT texture R8 cho mọi bờ (xếp chồng theo hàng; tránh thêm sampler vào vật liệu đất — giới hạn 16/fragment).
let _hardBanks = null;
export function hardBankTextures() {
  if (_hardBanks) return _hardBanks;
  const t0 = performance.now(); // RIVERBANK1: measure the complete cold build, lakes included.
  const banks = HARD_BANKS.map(bank => ({ bank, field: makeHardBankField(bank), row: 0, col: 0 }));
  // Xếp kệ (shelf): rộng = trường rộng nhất; trường cao trước. Ô kề không rò vì phép thử bbox giữ cả 4 điểm song tuyến trong trường.
  const W = Math.max(1, ...banks.map(b => b.field.nx));
  let H = 0, x = 0, shelf = 0;
  for (const b of [...banks].sort((p, q) => q.field.nz - p.field.nz)) {
    if (x + b.field.nx > W) { H += shelf; x = 0; shelf = 0; }
    b.col = x; b.row = H; x += b.field.nx; shelf = Math.max(shelf, b.field.nz);
  }
  H += shelf;
  const data = new Uint8Array(W * Math.max(1, H));
  for (const { field: f, row, col } of banks) for (let j = 0; j < f.nz; j++) data.set(f.data.subarray(j * f.nx, (j + 1) * f.nx), (row + j) * W + col);
  const tex = new THREE.DataTexture(data, W, Math.max(1, H), THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const rivers = makeRiverBankIndex(); // RIVERBANK1
  _hardBanks = { banks, tex, W, H, bytes: data.length, rivers, buildMs: performance.now() - t0 };
  return _hardBanks;
}
export function hardBankGLSL(hb) {
  const f2 = v => v.toFixed(2);
  return riverBankGLSL(hb.rivers) + 'uniform sampler2D tHardBank;\nvoid hardBankCut(vec3 w) {\n' + hb.banks.map(({ bank, field: f, row, col }) => `
  if (w.y > ${bank.level.toFixed(3)} && w.x > ${f2(f.x0)} && w.z > ${f2(f.z0)} && w.x < ${f2(f.x0 + (f.nx - 1) * f.step)} && w.z < ${f2(f.z0 + (f.nz - 1) * f.step)}) {
    float sd = texture2D(tHardBank, ((w.xz - vec2(${f2(f.x0)}, ${f2(f.z0)})) / ${f2(f.step)} + vec2(${col}.5, ${row}.5)) / vec2(${hb.W}.0, ${hb.H}.0)).r * ${(2 * HB_RANGE).toFixed(1)} - ${HB_RANGE.toFixed(1)};
    if (sd < ${(bank.dIn - HARD_BANK_TOL).toFixed(3)}) discard;
  }`).join('') + '\n  riverBankCut(w);\n}\n';
}

// RIVERBANK1: exact bank segments per cell, not a river-sized distance image.
// Complete city rivers and Cam's verified submerged blend banks remain covered
// through R_POLY_END. Other regional coastlines retain the core limit.
export const RB_CELL = 64, RB_RADIUS = R_POLY_END, RB_MARGIN = 2;
export const RIVERBANK_OFF = LAKEBANK_OFF || /[?&]riverbank=off/.test(globalThis.location?.search || '');
const coveredPolys = new Set(HARD_BANKS.map(b => b.pts));
export const RIVER_BANKS = RIVERBANK_OFF ? [] : WATER_ALL.flatMap((w, i) => {
  if (fullLakeIdx.has(i) || coveredPolys.has(w.pts)) return [];
  const xs = w.pts.map(p => p[0]), zs = w.pts.map(p => p[1]);
  const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  const radius = w.n === 'Sông Cấm' || w.pts.every(([x, z]) => Math.hypot(x, z) < R_POLY_END) ? R_POLY_END : R_POLY;
  if (box[0] > radius || box[1] > radius || box[2] < -radius || box[3] < -radius) return [];
  return [{ name: (w.n || 'water') + '#' + i, pts: w.pts, holes: w.holes, box, radius }];
});

export function makeRiverBankIndex(banks = RIVER_BANKS) {
  const t0 = performance.now(), records = [], fields = [];
  for (const bank of banks) {
    const radius = bank.radius ?? R_POLY;
    const box = bank.box || [Math.min(...bank.pts.map(p => p[0])), Math.min(...bank.pts.map(p => p[1])),
      Math.max(...bank.pts.map(p => p[0])), Math.max(...bank.pts.map(p => p[1]))];
    const x0 = Math.floor(Math.max(-radius, box[0] - RB_MARGIN) / RB_CELL) * RB_CELL;
    const z0 = Math.floor(Math.max(-radius, box[1] - RB_MARGIN) / RB_CELL) * RB_CELL;
    const nx = Math.ceil((Math.min(radius, box[2] + RB_MARGIN) - x0) / RB_CELL);
    const nz = Math.ceil((Math.min(radius, box[3] + RB_MARGIN) - z0) / RB_CELL);
    if (nx <= 0 || nz <= 0) continue;
    const edges = [];
    for (const ring of [bank.pts, ...(bank.holes || [])]) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
      edges.push([...ring[j], ...ring[i]].map(Math.fround));
    const cells = Array.from({ length: nx * nz }, () => []), inside = new Uint8Array(nx * nz);
    // Scanline parity costs O(rows * edges), including holes, rather than
    // re-testing every polygon edge at every cell center.
    for (let j = 0; j < nz; j++) {
      const z = z0 + (j + 0.5) * RB_CELL, crossings = [];
      for (const [ax, az, bx, bz] of edges) if ((az > z) !== (bz > z)) crossings.push(ax + (bx - ax) * (z - az) / (bz - az));
      crossings.sort((a, b) => a - b);
      let k = 0;
      for (let i = 0; i < nx; i++) {
        const x = x0 + (i + 0.5) * RB_CELL;
        while (k < crossings.length && crossings[k] <= x) k++;
        inside[j * nx + i] = k % 2;
      }
    }
    for (const e of edges) {
      const i0 = Math.max(0, Math.floor((Math.min(e[0], e[2]) - RB_MARGIN - x0) / RB_CELL));
      const j0 = Math.max(0, Math.floor((Math.min(e[1], e[3]) - RB_MARGIN - z0) / RB_CELL));
      const i1 = Math.min(nx - 1, Math.floor((Math.max(e[0], e[2]) + RB_MARGIN - x0) / RB_CELL));
      const j1 = Math.min(nz - 1, Math.floor((Math.max(e[1], e[3]) + RB_MARGIN - z0) / RB_CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * nx + i].push(e);
    }
    const start = records.length / 4;
    for (let k = 0; k < cells.length; k++) records.push(0, cells[k].length, inside[k], 0);
    let maxEdges = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, mx = x0 + (i + 0.5) * RB_CELL, mz = z0 + (j + 0.5) * RB_CELL;
      records[(start + k) * 4] = records.length / 4;
      maxEdges = Math.max(maxEdges, cells[k].length);
      // Local coordinates keep the half-open crossing test precise on mobile.
      for (const [ax, az, bx, bz] of cells[k]) records.push(ax - mx, az - mz, bx - mx, bz - mz);
    }
    fields.push({ name: bank.name, x0, z0, nx, nz, start, maxEdges, radius, raised: bank.pts === TB_POLY });
  }
  const W = 1024, H = Math.max(1, Math.ceil(records.length / 4 / W));
  const data = new Float32Array(W * H * 4); data.set(records);
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { fields, tex, W, H, bytes: data.byteLength, buildMs: performance.now() - t0 };
}

// Reads the same Float32 records and half-open parity rule as the shader.
// The result is exact within RB_MARGIN, clamped beyond it (only the sign matters).
export function riverBankDistance(index, x, z, groundY = Infinity) {
  if (x * x + z * z > RB_RADIUS * RB_RADIUS) return RB_MARGIN;
  const data = index.tex.image.data;
  let sd = RB_MARGIN;
  for (const f of index.fields) {
    if (x * x + z * z > f.radius * f.radius) continue;
    if (groundY <= (f.raised ? TB_LEVEL * tbRamp(x, z) : 0)) continue;
    const i = Math.floor((x - f.x0) / RB_CELL), j = Math.floor((z - f.z0) / RB_CELL);
    if (i < 0 || j < 0 || i >= f.nx || j >= f.nz) continue;
    const px = x - f.x0 - (i + 0.5) * RB_CELL, pz = z - f.z0 - (j + 0.5) * RB_CELL;
    const h = (f.start + j * f.nx + i) * 4, start = data[h], count = data[h + 1];
    let inside = data[h + 2] !== 0, d2 = RB_MARGIN * RB_MARGIN;
    for (let k = start * 4; k < (start + count) * 4; k += 4) {
      const ax = data[k], az = data[k + 1], bx = data[k + 2], bz = data[k + 3], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
      d2 = Math.min(d2, (px - ax - t * dx) ** 2 + (pz - az - t * dz) ** 2);
      if ((dx * -az - dz * -ax > 0) !== (dx * (pz - az) - dz * (px - ax) > 0) &&
          (px * az - pz * ax > 0) !== (px * bz - pz * bx > 0)) inside = !inside;
    }
    sd = Math.min(sd, (inside ? -1 : 1) * Math.sqrt(d2));
  }
  return sd;
}
export function riverBankCuts(index, x, y, z) {
  return y > 0 && riverBankDistance(index, x, z, y) < HB_SMALL_DIN - HARD_BANK_TOL;
}
function riverBankGLSL(index) {
  if (!index?.fields.length) return 'void riverBankCut(vec3 w) {}\n';
  return `uniform highp sampler2D tRiverBank;
vec4 riverBankRecord(int k) { return texelFetch(tRiverBank, ivec2(k % ${index.W}, k / ${index.W}), 0); }
void riverBankCut(vec3 w) {
  if (w.y <= 0.0 || dot(w.xz, w.xz) > ${(RB_RADIUS * RB_RADIUS).toFixed(1)}) return;
  ${index.fields.map(f => `{
    ivec2 cell = ivec2(floor((w.xz - vec2(${f.x0}.0, ${f.z0}.0)) / ${RB_CELL}.0));
    if (dot(w.xz, w.xz) <= ${(f.radius * f.radius).toFixed(1)} && all(greaterThanEqual(cell, ivec2(0))) && all(lessThan(cell, ivec2(${f.nx}, ${f.nz})))) {
      vec2 p = w.xz - vec2(${f.x0}.0, ${f.z0}.0) - (vec2(cell) + 0.5) * ${RB_CELL}.0;
      vec4 h = riverBankRecord(${f.start} + cell.y * ${f.nx} + cell.x);
      bool inside = h.z > 0.5; float d2 = ${(RB_MARGIN * RB_MARGIN).toFixed(1)};
      for (int k = 0; k < ${f.maxEdges}; k++) {
        if (k >= int(h.y)) break;
        vec4 e = riverBankRecord(int(h.x) + k);
        vec2 ab = e.zw - e.xy, ap = p - e.xy;
        float t = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-12), 0.0, 1.0);
        vec2 delta = ap - t * ab; d2 = min(d2, dot(delta, delta));
        if ((ab.x * -e.y - ab.y * -e.x > 0.0) != (ab.x * ap.y - ab.y * ap.x > 0.0) &&
            (p.x * e.y - p.y * e.x > 0.0) != (p.x * e.w - p.y * e.z > 0.0)) inside = !inside;
      }
      float level = ${f.raised ? `${TB_LEVEL.toFixed(3)} * smoothstep(-900.0, -620.0, w.z) * smoothstep(-1205.0, -1120.0, w.x)` : '0.0'};
      if (inside && w.y > level && d2 > ${((HB_SMALL_DIN - HARD_BANK_TOL) ** 2).toFixed(6)}) discard;
    }
  }`).join('\n')}
}\n`;
}

