// js/lakebank.js — LAKEBANK1 (19/11/2026). Mô-đun thuần (chỉ three + terrain) để test node nạp được; water.js gắn vào
// coverLakeGround (mọi lưới đất).
import * as THREE from 'three';
import { LAKE_POLY } from './terrain.js';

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
export const HARD_BANKS = LAKEBANK_OFF ? [] : [
  { name: 'tambac', pts: LAKE_POLY, dIn: -0.6, level: 0 },
];
function hbPolySD(x, z, poly) {
  let d2 = Infinity, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d2 = Math.min(d2, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
    if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) inside = !inside;
  }
  return (inside ? -1 : 1) * Math.sqrt(d2);
}
export function hardBankSD(bank, x, z) { return hbPolySD(x, z, bank.pts); }
// Trường R8: texel (i,j) tâm tại (x0 + i·STEP, z0 + j·STEP); khối 8×8 texel xa bờ (> RANGE + nửa chéo) tô bão hoà.
export function makeHardBankField(bank) {
  const pad = HB_RANGE + 2, xs = bank.pts.map(p => p[0]), zs = bank.pts.map(p => p[1]);
  const x0 = Math.floor(Math.min(...xs) - pad), z0 = Math.floor(Math.min(...zs) - pad);
  const nx = Math.ceil((Math.max(...xs) + pad - x0) / HB_STEP) + 1, nz = Math.ceil((Math.max(...zs) + pad - z0) / HB_STEP) + 1;
  const data = new Uint8Array(nx * nz);
  const enc = sd => Math.round((Math.max(-HB_RANGE, Math.min(HB_RANGE, sd)) + HB_RANGE) / (2 * HB_RANGE) * 255);
  const B = 8, half = B * HB_STEP * Math.SQRT1_2;
  for (let bj = 0; bj < nz; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const c = hbPolySD(x0 + (bi + B / 2) * HB_STEP, z0 + (bj + B / 2) * HB_STEP, bank.pts), far = Math.abs(c) > HB_RANGE + half + 0.5;
    for (let j = bj; j < Math.min(nz, bj + B); j++) for (let i = bi; i < Math.min(nx, bi + B); i++)
      data[j * nx + i] = enc(far ? c : hbPolySD(x0 + i * HB_STEP, z0 + j * HB_STEP, bank.pts));
  }
  return { data, nx, nz, x0, z0 };
}
// CPU đọc đúng như GPU (song tuyến trên byte) — test/QA dùng.
export function hardBankFieldSD(f, x, z) {
  const u = (x - f.x0) / HB_STEP, v = (z - f.z0) / HB_STEP;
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
let _hardBanks = null;
export function hardBankTextures() {
  if (_hardBanks) return _hardBanks;
  _hardBanks = HARD_BANKS.map(bank => {
    const field = makeHardBankField(bank), tex = new THREE.DataTexture(field.data, field.nx, field.nz, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
    return { bank, field, tex };
  });
  return _hardBanks;
}
export function hardBankGLSL(banks) {
  const f2 = v => v.toFixed(2);
  return banks.map((b, k) => `uniform sampler2D tHardBank${k};\n`).join('') + 'void hardBankCut(vec3 w) {\n' + banks.map(({ bank, field: f }, k) => `
  if (w.y > ${bank.level.toFixed(3)} && w.x > ${f2(f.x0)} && w.z > ${f2(f.z0)} && w.x < ${f2(f.x0 + (f.nx - 1) * HB_STEP)} && w.z < ${f2(f.z0 + (f.nz - 1) * HB_STEP)}) {
    float sd = texture2D(tHardBank${k}, ((w.xz - vec2(${f2(f.x0)}, ${f2(f.z0)})) / ${f2(HB_STEP)} + 0.5) / vec2(${f.nx}.0, ${f.nz}.0)).r * ${(2 * HB_RANGE).toFixed(1)} - ${HB_RANGE.toFixed(1)};
    if (sd < ${(bank.dIn - HARD_BANK_TOL).toFixed(3)}) discard;
  }`).join('') + '\n}\n';
}
