// js/lm/night_glow.js — ĐÈN ĐÊM ĐỊA DANH + QUẦNG ĐÈN ĐƯỜNG (GFX N5, 18/11/2026).
// Chủ dự án: "ban đêm các địa điểm trong thành phố đèn rực rỡ… ngoài đường có đèn cột điện nữa".
// MỘT helper cho mọi địa danh, không đèn động, không texture mới, không pass mới:
//  1. applyPlaceGlow(material)  — đèn hắt mặt tiền: cộng vào phần TỰ PHÁT SÁNG một lớp "đèn pha ấm" = màu bề mặt × ấm ×
//     suy giảm theo cao độ (sáng ở chân tường, dịu dần lên mái) × hệ số pháp tuyến (tường 1 · mặt ngửa 0,24 · mặt úp 1,25)
//     × uPlaceNight (= NIGHT_U của daynight: 0 ban ngày ⇒ cộng đúng 0, ảnh ngày KHÔNG đổi). Hiển thị theo màn hình
//     (HP_UNLIT_K của post.js) nên không cháy khi phơi sáng đêm ×4. Material giữ nguyên object/thuộc tính (oracle độ sáng
//     của sân Ngô Quyền, facadeMats, lechan_lights vẫn đúng) — chỉ nối thêm onBeforeCompile + khoá program.
//  2. createPlaceLights()       — MỘT THREE.Points cho cả thành phố ('night_place_bulbs', chỉ hiện khi đêm): dây đèn/viền
//     đèn ở Nhà hát lớn, cổng + sân THPT Ngô Quyền (20/11), quầy Chợ Sắt, lan can + vòm cầu Hoàng Văn Thụ, và QUẦNG SÁNG
//     ở đầu mọi cột đèn đường (cobra / đèn trên cột điện / đèn gang / đèn dựng tay). +1 draw call ban đêm, 0 ban ngày.
//  3. placePools()              — vũng sáng ấm quanh chân địa danh: trả danh sách cho daynight.buildLampPools gộp vào
//     InstancedMesh 'night_lamp_pools' sẵn có (0 draw call thêm).
// TIER ≤ 1 (điện thoại): cùng đường đi, dây đèn thưa gấp đôi, sprite nhỏ hơn; không thêm gì ngoài 1 Points.
import * as THREE from 'three';
import { NQ_PLAN } from './thptnq_plan.js';
import { bridgeLampPlan } from '../bridges.js'; // HVTLAMP1R: HVT lanterns share the pole placement.

// ---------------------------------------------------------------------------------------------------------------
// 1. ĐÈN HẮT MẶT TIỀN
// ---------------------------------------------------------------------------------------------------------------
export const PLACE_GLOW = Object.freeze({
  strength: 0.80,            // độ sáng ở chân tường (thang hiển thị: × albedo × ấm ≈ 0,5–0,8 trước ACES — sáng, chưa loé bloom)
  floor: 0.34,               // phần còn lại ở trên cùng (tháp chuông/mái cao vẫn đọc được)
  base: 2.0,                 // cốt nền thành phố (LAND_H)
  height: 19,                // m — hết dải suy giảm
  warm: Object.freeze([1.0, 0.80, 0.52]),
  up: 0.24, soffit: 1.25,    // mặt ngửa (sân/mái) · mặt úp (trần hiên, mái đua — đèn hắt từ dưới lên)
});
export const PLACE_GLOW_KEY = 'place-glow-v1';

// Trọng số đèn hắt — CÙNG công thức với shader (test khoá: 0 ban ngày, > 0 ban đêm, giảm theo cao độ).
export function placeGlowLevel(night, y, normalY = 0, opt = PLACE_GLOW) {
  const n = Math.max(0, Math.min(1, night));
  const h = Math.max(0, Math.min(1, (y - opt.base) / opt.height));
  let w = 1 + (opt.floor - 1) * (h * (2 - h));
  w *= normalY > 0 ? 1 + (opt.up - 1) * normalY : 1 + (opt.soffit - 1) * -normalY;
  return opt.strength * w * n;
}

const GLOW_VS_PARS = `#include <common>
varying vec4 vPlaceGlow;`;
// Sau project_vertex: `transformed` + ma trận instance đã sẵn; objectNormal từ beginnormal_vertex.
const GLOW_VS = `#include <project_vertex>
{
  vec4 placeW = vec4( transformed, 1.0 );
  vec3 placeN = objectNormal;
  #ifdef USE_INSTANCING
    placeW = instanceMatrix * placeW;
    placeN = mat3( instanceMatrix ) * placeN;
  #endif
  placeW = modelMatrix * placeW;
  vPlaceGlow = vec4( placeW.xyz, normalize( mat3( modelMatrix ) * placeN ).y );
}`;
const GLOW_FS_PARS = `#include <common>
uniform float uPlaceNight;
uniform vec4 uPlaceGlow;
uniform vec3 uPlaceWarm;
uniform vec2 uPlaceFace;
varying vec4 vPlaceGlow;`;
const GLOW_FS = `#include <emissivemap_fragment>
{
  float placeH = clamp( ( vPlaceGlow.y - uPlaceGlow.x ) * uPlaceGlow.y, 0.0, 1.0 );
  float placeK = mix( 1.0, uPlaceGlow.w, placeH * ( 2.0 - placeH ) );
  float placeNy = gl_FrontFacing ? vPlaceGlow.w : -vPlaceGlow.w;
  placeK *= placeNy > 0.0 ? mix( 1.0, uPlaceFace.x, placeNy ) : mix( 1.0, uPlaceFace.y, -placeNy );
  // static ~6 m scallops of individual in-ground uplights, fading with height (no flicker)
  placeK *= 1.0 - 0.30 * ( 1.0 - placeH ) * ( 0.5 - 0.5 * cos( ( vPlaceGlow.x + vPlaceGlow.z ) * 1.05 ) );
  vec3 placeLit = diffuseColor.rgb * uPlaceWarm * ( uPlaceGlow.z * placeK * uPlaceNight );
  #ifdef HP_UNLIT_K
    placeLit *= HP_UNLIT_K;
  #endif
  totalEmissiveRadiance += placeLit;
}`;

// Nối shader (thuần chuỗi — test Node chạy được). Trả false nếu shader thiếu mốc (không phải Lambert/Phong/Standard).
export function patchPlaceGlowShader(shader, uniforms) {
  const vs = shader.vertexShader, fs = shader.fragmentShader;
  if (!vs.includes('#include <project_vertex>') || !vs.includes('#include <common>')
    || !fs.includes('#include <emissivemap_fragment>') || !fs.includes('#include <common>')) return false;
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = vs.replace('#include <common>', GLOW_VS_PARS).replace('#include <project_vertex>', GLOW_VS);
  shader.fragmentShader = fs.replace('#include <common>', GLOW_FS_PARS).replace('#include <emissivemap_fragment>', GLOW_FS);
  return true;
}

// Bật đèn hắt cho MỘT material (tại chỗ, idempotent). nightU = { value } dùng chung (daynight.NIGHT_U).
export function applyPlaceGlow(material, nightU, opt = {}) {
  if (!material || material.userData?.placeGlow) return material;
  // Chỉ Lambert/Standard: mỗi tổ hợp tham số được bật = 1 program mới (đo TIER 1: 17 biến thể). Phong ở địa danh chỉ là tượng
  // đồng Lê Chân (đã có đèn pha riêng lechan_lights) và mái kẽm bảo tàng — bỏ, bớt 2 program.
  if (!(material.isMeshLambertMaterial || material.isMeshStandardMaterial)) return material;
  const o = { ...PLACE_GLOW, ...opt };
  const uniforms = {
    uPlaceNight: nightU,
    uPlaceGlow: { value: new THREE.Vector4(o.base, 1 / o.height, o.strength, o.floor) },
    uPlaceWarm: { value: new THREE.Vector3(o.warm[0], o.warm[1], o.warm[2]) },
    uPlaceFace: { value: new THREE.Vector2(o.up, o.soffit) },
  };
  const priorCompile = material.onBeforeCompile, priorKey = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    priorCompile?.call(this, shader, renderer);
    patchPlaceGlowShader(shader, uniforms);
  };
  // Khoá gốc mặc định của three = onBeforeCompile.toString(): tính trên hook CŨ (không phải lớp bọc) để hai material có hook cũ
  // khác nhau không dùng nhầm chung một program.
  material.customProgramCacheKey = function () {
    const base = priorKey ? priorKey.call(Object.create(this, { onBeforeCompile: { value: priorCompile } })) : '';
    return base + '|' + PLACE_GLOW_KEY;
  };
  material.userData.placeGlow = uniforms;
  material.needsUpdate = true;
  return material;
}

// GATESIGN1 (19/11/2026): BIỂN TÊN THPT Ngô Quyền (cổng chính G1 + cổng phụ G2) nằm dưới mái cổng — chỉ nhận ánh sáng
// môi trường ⇒ chìm so với băng rôn tri ân tự sáng (emissive 0,55/0,45). Cộng phần tự sáng = màu bề mặt × hệ số (ngày/đêm)
// CHỈ trong 2 dải UV của atlas 'lm_sign_thptnq' (biển G1 = trang 0, v ≥ 11/12; biển G2 = DETAIL_CELLS.name, v = 1 − y/3).
// Tỉ lệ chữ/nền giữ nguyên (cùng hệ số), không texture/draw call mới; atlas đi qua worker → nối hook ở đây (main thread).
export const GATE_SIGN = Object.freeze({
  material: 'lm_sign_thptnq',
  day: 0.42,                  // thang hiển thị (× HP_UNLIT_K): nền ngà ≈ 0,8 × 0,42 — giữ giá trị trong bóng mái, không loé bloom
  night: 0.30,                // đêm: phơi sáng đêm cao — đủ sáng hơn băng rôn mà không cháy trắng
  main: Object.freeze([11 / 12 - 0.0012, 1]),                                          // [vMin, vMax]
  side: Object.freeze([0.01 - 0.002, 0.99 + 0.002, 1 - 1.13 / 3 - 0.0012, 1 - 1.01 / 3 + 0.0012]),   // [uMin, uMax, vMin, vMax]
});
export const GATE_SIGN_KEY = 'gate-sign-v1';
const SIGN_FS_PARS = `#include <common>
uniform float uGateNight;
uniform vec2 uGateSign;
uniform vec4 uGateSide;
uniform float uGateMain;`;
const SIGN_FS = `#include <emissivemap_fragment>
#ifdef USE_MAP
{
  float gsMain = step( uGateMain, vMapUv.y );
  float gsSide = step( uGateSide.x, vMapUv.x ) * step( vMapUv.x, uGateSide.y ) * step( uGateSide.z, vMapUv.y ) * step( vMapUv.y, uGateSide.w );
  vec3 gsLit = diffuseColor.rgb * ( max( gsMain, gsSide ) * mix( uGateSign.x, uGateSign.y, clamp( uGateNight, 0.0, 1.0 ) ) );
  #ifdef HP_UNLIT_K
    gsLit *= HP_UNLIT_K;
  #endif
  totalEmissiveRadiance += gsLit;
}
#endif`;
export function patchGateSignShader(shader, uniforms) {
  const fs = shader.fragmentShader;
  if (!fs.includes('#include <emissivemap_fragment>') || !fs.includes('#include <common>')) return false;
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = fs.replace('#include <common>', SIGN_FS_PARS).replace('#include <emissivemap_fragment>', SIGN_FS);
  return true;
}
// Giá trị tự sáng của biển theo đêm (0..1) — CÙNG công thức shader (test khoá).
export function gateSignLevel(night, opt = GATE_SIGN) { const n = Math.max(0, Math.min(1, night)); return opt.day + (opt.night - opt.day) * n; }
export function applyGateSignLight(material, nightU, opt = GATE_SIGN) {
  if (!material || material.userData?.gateSign || !(material.isMeshLambertMaterial || material.isMeshStandardMaterial)) return material;
  const uniforms = {
    uGateNight: nightU || { value: 0 },
    uGateSign: { value: new THREE.Vector2(opt.day, opt.night) },
    uGateMain: { value: opt.main[0] },
    uGateSide: { value: new THREE.Vector4(...opt.side) },
  };
  const priorCompile = material.onBeforeCompile, priorKey = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) { priorCompile?.call(this, shader, renderer); patchGateSignShader(shader, uniforms); };
  material.customProgramCacheKey = function () {
    const base = priorKey ? priorKey.call(Object.create(this, { onBeforeCompile: { value: priorCompile } })) : '';
    return base + '|' + GATE_SIGN_KEY;
  };
  material.userData.gateSign = uniforms; material.needsUpdate = true;
  return material;
}

// Mesh nào là "địa danh": module tự dựng js/lm (lmp_*), khối địa danh dựng tay của world.js (lm_*), dải trung tâm.
// Bỏ: chân dung/băng rôn/biển (đã tự sáng, phải đúng màu), kính (cửa sổ sáng riêng), cây/hoa/cờ, đèn/ghế sân vận động.
const PLACE_MESH = /^(lmp_|lm_(?!opera_square)|centralstrip_)/;
const PLACE_SKIP = /portrait|banner|bunting|sign|copy|flag|glow|lens|lamp|seat|vegetation|hedge|flower|leaf|water|glass|display|cutout/i;
export function wantsPlaceGlow(mesh) {
  if (!mesh || !mesh.isMesh || !PLACE_MESH.test(mesh.name || '')) return false;
  const m = mesh.userData?.lmOriginalMaterial || mesh.material;
  if (!m || Array.isArray(m) || m.transparent) return false;
  return !PLACE_SKIP.test(mesh.name) && !PLACE_SKIP.test(m.name || '');
}

// Trường học thường (kit trường, khối dựng tay) sáng dịu hơn địa danh biểu tượng — vật liệu riêng nên chỉnh được theo mesh.
export function placeGlowOptions(name = '') { return /^(lmp_school_|lm_thcs)/.test(name) ? { strength: 0.5, floor: 0.4 } : {}; }

// Quét scene (cấp 1 + con trực tiếp của Group) và bật đèn hắt cho địa danh mới xuất hiện. Material dùng chung với mesh
// KHÔNG phải địa danh (vật liệu phong cách của world.js) được NHÂN BẢN cho riêng mesh địa danh (giữ facadeMats/signMats).
export function installPlaceGlow({ scene, world = {}, nightU }) {
  const done = new WeakSet(), shared = new WeakMap();
  let seen = -1, patched = 0, cloned = 0, signs = 0;
  const foreign = new Set();
  const visit = (fn) => { for (const o of scene.children) { if (o.isMesh) fn(o); else if (o.isGroup) for (const c of o.children) if (c.isMesh) fn(c); } };
  function scan() {
    foreign.clear();
    visit((o) => { if (!PLACE_MESH.test(o.name || '') && o.material && !Array.isArray(o.material)) foreign.add(o.material); });
    visit((o) => {
      if (done.has(o) || !wantsPlaceGlow(o)) return;
      done.add(o);
      const slot = o.userData.lmOriginalMaterial ? 'userData' : 'mesh';
      let m = slot === 'userData' ? o.userData.lmOriginalMaterial : o.material;
      if (foreign.has(m) && !m.userData.placeGlow) {
        let c = shared.get(m);
        if (!c) {
          c = m.clone(); c.name = (m.name || 'lm') + '_place'; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
          c.userData = { ...m.userData }; shared.set(m, c); cloned++;
          for (const key of ['facadeMats', 'signMats']) if (world[key]?.includes(m)) world[key].push(c);
        }
        m = c; if (slot === 'userData') o.userData.lmOriginalMaterial = c; else o.material = c;
      }
      if (!m.userData.placeGlow) { applyPlaceGlow(m, nightU, placeGlowOptions(o.name)); if (m.userData.placeGlow) patched++; }
    });
    // GATESIGN1: biển tên THPT Ngô Quyền (atlas chung — worker lẫn fallback đều ra material tên 'lm_sign_thptnq').
    visit((o) => {
      for (const m of [o.userData?.lmOriginalMaterial, o.material]) if (m && !Array.isArray(m) && m.name === GATE_SIGN.material && !m.userData.gateSign) { applyGateSignLight(m, nightU); signs++; }
    });
    return patched;
  }
  scan();
  return {
    scan,
    get patched() { return patched; }, get cloned() { return cloned; }, get signs() { return signs; },
    // gọi mỗi khung (rẻ: so 1 số nguyên) — địa danh dựng trễ trong worker xuất hiện sau khi vào game
    poll() {
      const st = world.lmProc; if (!st) return;
      const n = Object.keys(st.built || {}).length * 64 + (st.pending | 0);
      if (n !== seen) { seen = n; scan(); }
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 2. DÂY ĐÈN / VIỀN ĐÈN / QUẦNG ĐÈN ĐƯỜNG — dữ liệu thuần (test được), rồi 1 THREE.Points
// ---------------------------------------------------------------------------------------------------------------
// Màu là giá trị TUYẾN TÍNH (0–255 → 0–1) đã chọn đậm: lõi sprite đi qua ACES ở mức ~1,2 nên màu nhạt sẽ ra trắng lạnh
// (đo ảnh TIER 1: (255,198,122) × 1,5 → gần trắng) — đèn phố phải ấm kiểu sodium.
export const BULB = Object.freeze({
  warm: Object.freeze([255, 184, 104]), gold: Object.freeze([255, 160, 50]), red: Object.freeze([255, 80, 56]),
  lamp: Object.freeze([255, 158, 72]), globe: Object.freeze([255, 190, 110]),
});
class Bulbs {
  constructor() { this.p = []; this.c = []; this.s = []; this.counts = {}; }
  add(kind, x, y, z, size, color) { this.p.push(x, y, z); this.c.push(color[0], color[1], color[2]); this.s.push(size); this.counts[kind] = (this.counts[kind] || 0) + 1; }
  // dây thẳng/võng giữa 2 điểm: step m/bóng, sag m ở giữa nhịp; palette lặp theo bóng
  line(kind, a, b, { step = 0.5, sag = 0, size = 0.3, palette = [BULB.warm], ends = true } = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / step));
    for (let i = ends ? 0 : 1; i <= (ends ? n : n - 1); i++) {
      const t = i / n;
      this.add(kind, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, size, palette[i % palette.length]);
    }
  }
  get n() { return this.s.length; }
}

// khung địa phương của kit (js/lm/kit.js Builder): local +Z = mặt tiền; (lx, lz) → thế giới
const framePoint = (f, lx, y, lz) => { const c = Math.cos(f.th), s = Math.sin(f.th); return [f.ox + c * lx + s * lz, f.y0 + y, f.oz - s * lx + c * lz]; };

// NHÀ HÁT LỚN (số đo js/lm/nhahat.js): phào chính 14,1 · khối biển attic 16,4 · nhịp bên 12 · cánh thấp 6 · ban công 6,4
function operaBulbs(B, f, step) {
  const P = (x, y, z) => framePoint(f, x, y, z), o = { step, size: 0.34 };
  const run = (pts) => { for (let i = 0; i + 1 < pts.length; i++) B.line('opera', P(...pts[i]), P(...pts[i + 1]), { ...o, ends: i === 0 }); };
  run([[-10.55, 12.25, 6.5], [-10.55, 12.25, 9.55], [-8.05, 12.25, 9.55], [-8.05, 14.3, 9.55], [-3.1, 14.3, 9.55], [-3.1, 16.6, 9.55],
    [3.1, 16.6, 9.55], [3.1, 14.3, 9.55], [8.05, 14.3, 9.55], [8.05, 12.25, 9.55], [10.55, 12.25, 9.55], [10.55, 12.25, 6.5]]);
  for (const s of [-1, 1]) run([[s * 10.5, 6.3, 6.65], [s * 14.75, 6.3, 6.65], [s * 14.75, 6.3, -2.4]]);   // 2 cánh thấp
  run([[-6.4, 6.55, 9.0], [6.4, 6.55, 9.0]]);                                                               // lan can ban công giữa hàng cột
}
// THPT NGÔ QUYỀN (js/lm/thptnq_plan.js): cổng G1 (trụ 5,05 · vòm 3,5 · 2 cổng bên 3,25) + dây đèn 20/11 vắt qua sân giữa 2 hàng cây
function nqBulbs(B, ground, step) {
  const E = NQ_PLAN.elements, g = E.G1;
  if (!g) return;
  const a = g.facing_deg * Math.PI / 180, t = [Math.cos(a), Math.sin(a)], poly = g.poly;
  // pháp tuyến ra phố = phía mép ngoài (2 đỉnh đầu của poly là mặt phố? lấy phía XA tâm sân Y1)
  let n = [-t[1], t[0]]; const yard = E.Y1?.poly?.[0] || [g.point[0] - 30, g.point[1]];
  if ((yard[0] - g.point[0]) * n[0] + (yard[1] - g.point[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const y0 = ground(g.point[0], g.point[1]);
  const P = (u, y, out = 0.62) => [g.point[0] + t[0] * u + n[0] * out, y0 + y, g.point[1] + t[1] * u + n[1] * out];
  const fest = [BULB.warm, BULB.warm, BULB.gold, BULB.warm, BULB.warm, BULB.red];
  const o = { step, size: 0.3 };
  // viền: 2 gian bên (đỉnh 3,4) → trụ → mái gian giữa (mép mái 5,05)
  const prof = [[-9.6, 3.55], [-3.3, 3.55], [-3.3, 5.2], [3.3, 5.2], [3.3, 3.55], [9.6, 3.55]];
  for (let i = 0; i + 1 < prof.length; i++) B.line('nq_gate', P(prof[i][0], prof[i][1]), P(prof[i + 1][0], prof[i + 1][1]), { ...o, ends: i === 0 });
  // vòm cổng chính (rộng passage, đỉnh archCrown, mũi tên archRise)
  const half = (g.passage || 4.2) / 2, crown = g.archCrown || 3.5, rise = g.archRise || 0.7, N = Math.max(6, Math.round(4.6 / step));
  for (let i = 0; i <= N; i++) { const u = -half + 2 * half * i / N, k = u / half; const p = P(u, crown - rise * k * k - 0.08, 0.5); B.add('nq_gate', p[0], p[1], p[2], 0.28, BULB.gold); }
  // dây đèn hội 20/11: hàng cây bắc ↔ hàng cây nam của sân chính + 1 dây từ cổng vào sân
  const T = (id) => E[id]?.point, pairs = [['T7', 'T5'], ['T15', 'T4'], ['T16', 'T3'], ['T18', 'T2'], ['T23', 'T1']];
  for (const [p, q] of pairs) {
    const A = T(p), C = T(q); if (!A || !C) continue;
    B.line('nq_yard', [A[0], ground(A[0], A[1]) + 6.2, A[1]], [C[0], ground(C[0], C[1]) + 6.2, C[1]], { step: step * 1.5, sag: 1.5, size: 0.32, palette: fest });
  }
}
// QUẦY CHỢ SẮT (js/shared/life2_gear.js GEAR_KIOSK): mép mái hiên + dây đèn dọc đỉnh hàng rào công trường
function marketBulbs(B, kiosk, ground, step) {
  if (!kiosk) return;
  const y0 = ground(kiosk.x, kiosk.z), c = Math.cos(kiosk.yaw || 0), s = Math.sin(kiosk.yaw || 0), w = kiosk.width / 2 + 0.2, d = kiosk.depth / 2 + 0.34;
  const P = (lx, y, lz) => [kiosk.x + c * lx + s * lz, y0 + y, kiosk.z - s * lx + c * lz];
  B.line('market', P(-w, kiosk.height + 0.14, d), P(w, kiosk.height + 0.14, d), { step: step * 0.7, size: 0.26, palette: [BULB.warm, BULB.gold] });
  const h = kiosk.hoarding;
  if (h && h.length === 2) {
    const dx = h[1][0] - h[0][0], dz = h[1][1] - h[0][1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
    const sgn = (kiosk.counter && ((kiosk.counter.x - h[0][0]) * nx + (kiosk.counter.z - h[0][1]) * nz) < 0) ? -1 : 1;   // phía phố
    const A = [h[0][0] + nx * sgn * 0.12, y0 + 3.05, h[0][1] + nz * sgn * 0.12], C = [h[1][0] + nx * sgn * 0.12, y0 + 3.05, h[1][1] + nz * sgn * 0.12];
    const n = Math.max(2, Math.round(L / 5.5));
    for (let i = 0; i < n; i++) {
      const p = [A[0] + (C[0] - A[0]) * i / n, A[1], A[2] + (C[2] - A[2]) * i / n], q = [A[0] + (C[0] - A[0]) * (i + 1) / n, A[1], A[2] + (C[2] - A[2]) * (i + 1) / n];
      B.line('market', p, q, { step: step * 1.4, sag: 0.32, size: 0.28, palette: [BULB.warm, BULB.warm, BULB.gold, BULB.warm, BULB.red], ends: i === 0 });
    }
  }
}
// CẦU (mapdata.BRIDGE_WAYS: pts [x, z, y mặt cầu], w bề rộng): đèn lan can 2 mép; vòm đỏ HVT: viền biên trên 2 sườn
// (cùng công thức js/bridges.js: RIB 16, TILT 0,24, env chân vòm)
function bridgeBulbs(B, ways, arch, step, R) {
  for (const b of ways || []) {
    const P = b.pts, off = (b.w || 8) / 2 + 0.25;
    let acc = step / 2;
    for (let k = 0; k + 1 < P.length; k++) {
      const dx = P[k + 1][0] - P[k][0], dz = P[k + 1][1] - P[k][1], L = Math.hypot(dx, dz); if (L < 1e-6) continue;
      const ux = dx / L, uz = dz / L;
      for (; acc < L; acc += step) {
        const x = P[k][0] + ux * acc, z = P[k][1] + uz * acc, y = P[k][2] + (P[k + 1][2] - P[k][2]) * acc / L + 1.15;
        if (y < 3.6 || x * x + z * z > R * R) continue;     // đoạn dốc sát mặt đất: đèn đường thường lo
        for (const sg of [-1, 1]) B.add('bridge', x - uz * sg * off, y, z + ux * sg * off, 0.5, BULB.warm);
      }
      acc -= L;
    }
  }
  // HVTLAMP1R: move the existing HVT halos with the real lanterns, including
  // lower ramps; the ornamental rail and red arch lighting above/below stays.
  for (const p of bridgeLampPlan(ways || [])) {
    const x = p.x - p.nx * p.side * 1.9, z = p.z - p.nz * p.side * 1.9;
    if (x * x + z * z <= R * R) B.add('lampBridge', x, p.y + p.height - .1, z, 3.1, BULB.lamp);
  }
  // Other bridge rows retain their existing lighting.
  for (const b of ways || []) {
    if (b.kind === 'span' || b.kind === 'ramp') continue; // HVTLAMP1R
    const P = b.pts, hw = (b.w || 8) / 2;
    let s = 0, k = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dz); if (L < 1e-6) continue;
      const nx = -dz / L, nz = dx / L;
      for (let u = (36 - (s % 36)) % 36; u < L; u += 36) {
        const t = u / L, sg = (k++ & 1) ? 1 : -1, l = sg * (hw - 0.2 - 1.9);
        const x = P[i][0] + dx * t + nx * l, z = P[i][1] + dz * t + nz * l, y = P[i][2] + (P[i + 1][2] - P[i][2]) * t + 9.0;
        if (x * x + z * z <= R * R) B.add('lampBridge', x, y, z, 3.1, BULB.lamp);
      }
      s += L;
    }
  }
  if (!arch) return;
  const spans = (ways || []).filter((b) => b.kind === 'span');
  const mid = (z) => { let sx = 0, sy = 0, n = 0; for (const b of spans) { const P = b.pts; for (let k = 0; k < P.length - 1; k++) { const z0 = P[k][1], z1 = P[k + 1][1]; if ((z - z0) * (z - z1) > 0 || z0 === z1) continue; const t = (z - z0) / (z1 - z0); sx += P[k][0] + (P[k + 1][0] - P[k][0]) * t; sy += P[k][2] + (P[k + 1][2] - P[k][2]) * t; n++; break; } } return n ? [sx / n, sy / n] : null; };
  const A0 = mid(arch.z0), A1 = mid(arch.z1); if (!A0 || !A1) return;
  const ax = A1[0] - A0[0], az = arch.z1 - arch.z0, AL = Math.hypot(ax, az), ux = ax / AL, uz = az / AL, nx = -uz, nz = ux, H = arch.h || 40, RIB = 16, TILT = 0.24;
  const N = Math.max(12, Math.round(AL * 1.25 / (step * 0.6)));
  for (const sg of [-1, 1]) for (let k = 0; k <= N; k++) {
    const t = k / N, along = t * AL, yb = A0[1] + (A1[1] - A0[1]) * t, hh = Math.sin(t * Math.PI) * H, lat = sg * (RIB - Math.sin(TILT) * hh);
    const x = A0[0] + ux * along + nx * lat, z = arch.z0 + uz * along + nz * lat;
    if (x * x + z * z > R * R) continue;
    B.add('arch', x, yb + 0.5 + hh * Math.cos(TILT) + 0.9, z, 0.95, BULB.gold);
  }
}
// VIỀN ĐÈN MÁI theo vòng va chạm world.lmMasses (key, ring, h = cao khối) — CHỈ các địa danh đã soi ảnh thấy vòng trùng mép
// phào/mái (NHNN, Bưu điện). Nhà thờ: h = nóc mái dốc ⇒ vòng đèn lơ lửng trên mái (ảnh r4) — không dùng cho khối mái dốc.
export const OUTLINE_KEYS = Object.freeze(['nhnn', 'postoffice']);
function outlineBulbs(B, lmMasses, ground, step) {
  for (const m of lmMasses || []) {
    if (!OUTLINE_KEYS.includes(m.key) || !m.ring || m.ring.length < 3 || !(m.h >= 6)) continue;
    const R = m.ring, y = ground(R[0][0], R[0][1]) + m.h + 0.2;
    for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length]; B.line('outline', [p[0], y, p[1]], [q[0], y, q[1]], { step, size: 0.36, ends: false }); B.add('outline', p[0], y, p[1], 0.36, BULB.warm); }
  }
}
// QUẦNG ĐẦU ĐÈN ĐƯỜNG: props (cobra 9,2 m vươn 2,05 · đèn trên cột 7,7 m vươn 1,7 · đèn gang cầu ~4,9 m) + đèn dựng tay
function lampHalos(B, lists, hand, ground) {
  const yOf = (p) => (typeof p.y === 'number' ? p.y : ground(p.x, p.z));
  for (const p of lists.cobraI || []) B.add('lampCobra', p.x + (p.rx || 0) * 2.17, yOf(p) + 9.18, p.z + (p.rz || 0) * 2.17, 3.1, BULB.lamp);
  for (const p of lists.poleLampI || []) { const rx = p.rx ?? -(p.S?.nx ?? 0), rz = p.rz ?? -(p.S?.nz ?? 0); B.add('lampPole', p.x + rx * 1.9, yOf(p) + 7.72, p.z + rz * 1.9, 2.8, BULB.lamp); }
  for (const p of lists.ornI || []) B.add('lampOrnate', p.x, yOf(p) + 4.85, p.z, 3.0, BULB.globe);
  for (const p of hand || []) B.add('lampHand', p.x, p.y - 0.1, p.z, 2.7, BULB.globe);
}

// Gom toàn bộ điểm sáng. Mọi nguồn đều tuỳ chọn (thiếu ⇒ bỏ qua) — test Node gọi với dữ liệu giả.
export function collectPlaceBulbs({ tier = 3, lmFit = {}, lmMasses = [], ground = () => 2, lists = {}, handHeads = [], bridgeWays = [], bridgeArch = null, kiosk = null, built = null, radius = 1e9 } = {}) {
  const B = new Bulbs(), step = tier <= 1 ? 1.0 : 0.5, has = (name) => !built || !!built[name];
  const op = lmFit.opera;
  if (op && has('nhahat')) operaBulbs(B, { ox: op.cx, oz: op.cz, th: op.th || 0, y0: ground(op.cx, op.cz + 12) }, step);
  if (has('thptnq')) nqBulbs(B, ground, step);
  if (has('gear_kiosk')) marketBulbs(B, kiosk, ground, step);
  outlineBulbs(B, lmMasses, ground, tier <= 1 ? 1.6 : 0.8);
  bridgeBulbs(B, bridgeWays, bridgeArch, tier <= 1 ? 9 : 6, radius);
  lampHalos(B, lists, handHeads, ground);
  return { position: new Float32Array(B.p), color: new Uint8Array(B.c), size: new Float32Array(B.s), n: B.n, counts: B.counts };
}

// VŨNG SÁNG quanh chân địa danh: gom vòng va chạm world.lmMasses theo key → các cạnh NGOÀI dài nhất (điểm lùi 3,5 m không rơi
// vào vòng nào cùng key), cách nhau ≥ 9 m, tối đa perPlace vũng mỗi địa danh.
const inRing = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; } return c; };
export function placePools(lmMasses = [], { perPlace = 6, radius = 1e9 } = {}) {
  const byKey = new Map();
  for (const m of lmMasses) { if (!m.ring || m.ring.length < 3 || !(m.h >= 3) || /^(general_|school_)/.test(m.key || '')) continue; let a = byKey.get(m.key); if (!a) byKey.set(m.key, a = []); a.push(m.ring); }
  const out = [];
  for (const rings of byKey.values()) {
    const cand = [];
    for (const R of rings) {
      let cx = 0, cz = 0; for (const p of R) { cx += p[0]; cz += p[1]; } cx /= R.length; cz /= R.length;
      if (cx * cx + cz * cz > radius * radius) continue;
      for (let i = 0; i < R.length; i++) {
        const p = R[i], q = R[(i + 1) % R.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 7) continue;
        const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
        let nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L;
        if (inRing(mx + nx * 0.5, mz + nz * 0.5, R)) { nx = -nx; nz = -nz; }
        const x = mx + nx * 3.5, z = mz + nz * 3.5;
        if (!rings.some((Q) => inRing(x, z, Q))) cand.push({ x, z, L });
      }
    }
    cand.sort((a, b) => b.L - a.L);
    const picked = [];
    for (const c of cand) {
      if (picked.length >= perPlace) break;
      if (picked.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 9)) continue;
      picked.push(c); out.push({ x: c.x, z: c.z, s: Math.max(11, Math.min(20, c.L * 0.9)) });
    }
  }
  return out;
}

// khai báo HP_UNLIT_K giống post.js UNLIT_DECL (hiển thị theo màn hình: không nhân phơi sáng đêm)
const UNLIT = `
#ifndef TONE_MAPPING
uniform float toneMappingExposure;
#endif
#define PLACE_UNLIT_K ( 1.18 / max( toneMappingExposure, 1e-3 ) )
`;
export const BULB_VS = /* glsl */`
  attribute vec3 aColor;
  attribute float aSize;
  uniform float uPx, uNight, uMaxPx, uFog, uSmall;
  varying vec4 vBulb;
  void main() {
    vec4 mv = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mv;
    float dist = max( -mv.z, 0.1 );
    float px = ( aSize < 1.0 ? aSize * uSmall : aSize ) * uPx / dist;
    float fade = exp( - uFog * uFog * dist * dist ) * ( 1.0 - smoothstep( 520.0, 700.0, dist ) );
    // far away: keep >= 2 px but dim by true area (no sparkle, no swelling)
    float k = clamp( px / 2.0, 0.18, 1.0 );
    vBulb = vec4( aColor, uNight * fade * k * k );
    gl_PointSize = clamp( px, 2.0, uMaxPx );
    if ( vBulb.a <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  }`;
// Màu đỉnh qua tone mapping TRƯỚC, nhân hình quầng SAU: TIER ≤ 1 vẽ thẳng có "toe" của grade — nhân trước sẽ cộng một đĩa xám
// lên nền (đo ảnh r2 TIER 1). Quầng gauss + lõi nhỏ, về 0 ở mép ⇒ không thấy viền sprite. (Chú thích trong chuỗi GLSL viết
// ASCII: tools/check_i18n_js.mjs đếm chữ Việt trong template literal.)
export const BULB_FS = /* glsl */`
  ${UNLIT}
  varying vec4 vBulb;
  void main() {
    float d = length( gl_PointCoord - 0.5 ) * 2.0;
    if ( d > 1.0 ) discard;
    // tone-map the peak colour first, apply the halo shape after (see note above BULB_FS)
    gl_FragColor = vec4( vBulb.rgb * 1.2 * PLACE_UNLIT_K, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float shape = 0.62 * ( exp( - d * d * 4.0 ) - 0.0183 ) + 0.38 * exp( - d * d * 40.0 );
    gl_FragColor.rgb *= max( shape, 0.0 ) * vBulb.a;
  }`;

export function createPlaceLights({ scene, world = {}, nightU, tier = 3, data, fogDensity = () => 0 }) {
  if (!data || !data.n) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(data.color, 3, true));
  geo.setAttribute('aSize', new THREE.BufferAttribute(data.size, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e5);
  const mat = new THREE.ShaderMaterial({
    name: 'night_place_bulbs', vertexShader: BULB_VS, fragmentShader: BULB_FS,
    uniforms: { uPx: { value: 900 }, uNight: nightU, uMaxPx: { value: tier <= 1 ? 56 : 110 }, uFog: { value: 0 },
      uSmall: { value: tier <= 1 ? 1.7 : 1.0 } },   // màn hình điện thoại ít điểm ảnh: bóng dây đèn (< 1 m) to hơn để còn đọc được
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false,
  });
  const mesh = new THREE.Points(geo, mat);
  mesh.name = 'night_place_bulbs'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 4;
  mesh.matrixAutoUpdate = false; mesh.userData.dyn = true; mesh.userData.noCull = true; mesh.raycast = () => {};
  const _v = new THREE.Vector2();
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    const rt = renderer.getRenderTarget();
    const h = rt ? rt.height : renderer.getDrawingBufferSize(_v).y;
    mat.uniforms.uPx.value = 0.5 * h * camera.projectionMatrix.elements[5];   // px màn hình cho 1 m ở khoảng cách 1 m
    mat.uniforms.uFog.value = fogDensity();
  };
  scene.add(mesh);
  // NQMISC2: fade with the shared uniform all the way to zero, with no dusk threshold.
  return { mesh, n: data.n, counts: data.counts, update(night) { mesh.visible = night > 0; } };
}

// GỘP: daynight.createDayNight gọi MỘT lần sau freezeStatic (js/daynight.js), rồi update(night) mỗi khung.
export function installPlaceNight({ scene, world = {}, nightU, tier = 3, ground = () => 2, lists = null, bridgeWays = [], kiosk = null, radius = 1e9, fogDensity = () => 0 }) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const glow = installPlaceGlow({ scene, world, nightU });
  const arch = world.bridges?.stats?.arch ? { ...world.bridges.stats.arch, h: 40 } : null;   // h = world.js buildBridges({ arch: { h: 40 } })
  const data = collectPlaceBulbs({ tier, lmFit: world.lmFit || {}, lmMasses: world.lmMasses || [], ground, lists: lists || {}, handHeads: world.handLampHeads || [],
    bridgeWays, bridgeArch: arch, kiosk, built: world.lmProc?.planned || null, radius });
  const lights = typeof document === 'undefined' ? null : createPlaceLights({ scene, world, nightU, tier, data, fogDensity });
  const api = { glow, lights, counts: data.counts, bulbs: data.n, ms: +((typeof performance !== 'undefined' ? performance.now() : 0) - t0).toFixed(1), update(night) { glow.poll(); if (lights) lights.update(night); } };
  world.placeNight = api;
  if (typeof console !== 'undefined') console.info('[night_glow] place lights:', JSON.stringify({ ms: api.ms, materials: glow.patched, cloned: glow.cloned, points: data.n, ...data.counts }));
  return api;
}
