// props.js — ĐỒ ĐẠC PHỐ (Đợt 3 WP7): xe máy đỗ, ô tô đỗ, cột điện + búi dây, đèn đường, đồ lặt vặt vỉa hè, người đi bộ.
// Thay các khối cũ trong world.js (scooters/cars/utilpoles/ornlamp/vendors/FOOD/cell_dens/night bulbs) — vốn rải theo
// THỨ TỰ ROADS_DT với trần cứng (90% xe máy nằm trên 7 đường đầu), mô hình hộp đồ chơi, ô tô đỗ TRÊN vỉa hè.
//
// NGUYÊN TẮC
//  • Mọi offset ngang lấy từ js/xsection.js (furnitureLine / parkingLine / facadeLine / curbLine / SIDEWALK_TOP).
//  • Mật độ theo BẰNG CHỨNG PANO (js/props_evidence.js, sinh từ audit_enriched.json): pano gần nhất ≤ 60 m quyết định
//    xe máy (0-3), ô tô đỗ (0-2), cột điện/búi dây (0-2), loại đèn, đồ lặt vặt. Không có pano → mặc định theo vùng.
//  • Tất định & ĐỘC LẬP THỨ TỰ: mọi quyết định = băm (hash) theo toạ độ, không có LCG chạy dọc vòng lặp → đổi một đoạn
//    đường không xáo trộn phần còn lại. Ngân sách = lấy mẫu ĐỀU theo hash (không "N đường đầu ăn hết").
//  • Tất cả là InstancedMesh (vài chục draw call cho cả thành phố). Mô hình thủ tục có màu theo ĐỈNH (vertex colour) +
//    mặt nạ sơn `aPaint` (phần thân nhận instanceColor; mũ bảo hiểm/thùng sau/hộp công tơ là PHỤ KIỆN bật/tắt theo
//    hash vị trí trong vertex shader). LOD 2 mức + culling theo khoảng cách & nửa không gian phía trước camera
//    (bộ cull riêng — instcull.js không nén được attribute tuỳ biến).
//  • Dây điện = 1 LineSegments cho cả thành phố, alpha giảm theo khoảng cách + bỏ (discard) xa > uFar (dây thật
//    mảnh dưới 1 px ở xa); ~336k đỉnh đường thẳng — rẻ hơn chia ô (thêm draw call) trên GPU tích hợp.
//  • Người đi bộ: đứng / ngồi ghế nhựa / đi lại — đi lại hoàn toàn trên GPU (uPropTime), không tốn CPU mỗi khung.
//
// API: buildProps(ctx) → { stats, update(cam), meshes, cableMeshes, parkedCars, cullStats } — gọi 1 lần trong buildWorld (SAU khi cây/công trình đã có collider để
//      né), trước freezeStatic. ctx xem chú thích ở buildProps.
import { STREET_ON, buildStreetDressing } from './gfx/street/index.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD_HW, SIDEWALK_W, ROAD_TOP, SIDEWALK_TOP, curbLine, facadeLine, parkingLine, furnitureLine, roadHW, sidewalkW } from './xsection.js';
import { PROPS_EVIDENCE } from './props_evidence.js';
import { LITE } from './device.js';
import { rbData, rbGrid } from './rbdata.js';   // footprint thật giải mã 1 lần cho cả trang (W2-F)
import { claimAt } from './claims.js';
import { motorbikeGeometry, motorbikeFarGeometry, carGeometry, carFarGeometry, carFar2Geometry, CAR_FAR_SCALE, pedestrianGeometry, pedestrianFarGeometry, kitMaterial, shared, KIT_U, OPT, optWord } from './models_kit.js';
import { onCarriage, onCarriageFast, onCarriageDisc, safeLightRuns, propFootprint, propFitsCarriageway, clearPt, clearDisc, nearPano } from './clearance.js';   // Đợt 3 W2-A: lòng đường thật (biết khe đường đôi/nút giao) + 3 m quanh camera pano
import { gateClearanceAt } from './gate_clearance.js'; // HVT1
import { bridgeClearanceAt } from './bridge_clearance.js'; // HVT1
import { PROPS_MARKETS } from './props_evidence.js';
import { HAS_VIEW_EV, evDensity, evLife, EV_BIKE, EV_CAR } from './viewev.js';   // Đợt 6 W6-D: đời sống phố theo TỪNG VIEW ảnh thật
import { trunkInSq } from './trees.js';   // Đ3-W5-C (phản biện): thân cây xuyên tán ô vuông hiên quán
import { SHOP_SIGNS } from './shopsigns.js';
// Đợt 3 W3-E (STREET LIFE): chợ dân sinh, hàng tràn hè theo biển hiệu, cờ treo nhà, băng rôn, cổng chào + mô hình xe khách,
// ô tô phủ bạt, trạm biến áp kiốt, đèn gang 2/5 cầu
import { marketLevels, newStreetLifeStats, placeStreetLife, buildStreetLifeMeshes, modelCoveredCar, modelCoach, modelKiosk, modelOrnate2, modelOrnate2Globes, modelOrnate5, modelOrnate5Globes } from './streetlife.js';

// =====================================================================================================================
// 0. TIỆN ÍCH: hash tất định theo toạ độ, màu
// =====================================================================================================================
function hash3(x, z, s) {
  let h = Math.imul((Math.round(x * 8) | 0) ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(((Math.round(z * 8) | 0) + Math.imul(s, 0x27d4eb2f)) | 0, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const _c = new THREE.Color();
const lin = (hex) => { _c.setHex(hex); return [_c.r, _c.g, _c.b]; };
const pick = (arr, u) => arr[Math.min(arr.length - 1, (u * arr.length) | 0)];
// GFX N4 (kiểm toán đồ hoạ 18/11/2026: ô dù/ghế/thùng "màu nhựa đồ chơi"): bạc màu kiểu bạt/nhựa/sơn phơi nắng — GIỮ sắc gốc, hạ
// bão hoà + hơi tối (HSL trong sRGB). Dùng cho bảng màu instance; không đổi hình, không thêm draw call.
const _hsl = { h: 0, s: 0, l: 0 };
const fade = (hex, sat = 0.7, lum = 0.94) => { _c.setHex(hex).getHSL(_hsl, THREE.SRGBColorSpace); return _c.setHSL(_hsl.h, _hsl.s * sat, Math.min(1, _hsl.l * lum), THREE.SRGBColorSpace).getHex(); };
// nhân màu ĐỈNH theo độ cao (k0 ở y0 → k1 ở y1) hoặc theo hàm (x, y, z, chỉ số tam giác) → hệ số: bóng múi ô, ố bẩn chân tủ.
// Chỉ sửa attribute color sẵn có của finish() — số tam giác/đỉnh giữ nguyên.
function shade(g, fn) {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i), (i / 3) | 0); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g;
}
// thay 2 tam giác (6 đỉnh từ `at`) của hình không-index bằng 1 tấm chữ nhật mảnh trên mặt ±z (khe cửa tủ điện). Lấy 2 tam giác
// của mặt đáy/đỉnh hộp vốn bị che kín → thêm chi tiết mà số tam giác KHÔNG đổi. BoxGeometry không index: 6 đỉnh/mặt theo thứ tự
// +x −x +y −y +z −z (mặt +y bắt đầu ở đỉnh 12, mặt −y ở đỉnh 18).
function seamZ(g, at, x0, x1, y0, y1, z, hex) {
  const p = g.attributes.position, nr = g.attributes.normal, c = g.attributes.color, sg = Math.sign(z), k = lin(hex);
  const q = sg > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]] : [[x1, y0], [x0, y0], [x0, y1], [x1, y0], [x0, y1], [x1, y1]];
  q.forEach(([x, y], i) => { p.setXYZ(at + i, x, y, z); nr.setXYZ(at + i, 0, 0, sg); c.setXYZ(at + i, k[0], k[1], k[2]); });
  return g;
}
const shadeY = (g, y0, k0, y1, k1) => shade(g, (x, y) => k0 + (k1 - k0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0))));
// góc rotation.y để trục LOCAL +Z (headZ) hoặc LOCAL +X (headX) chỉ theo hướng (dx,dz) — quy ước world.js:
// local X → (cosθ, −sinθ), local Z → (sinθ, cosθ)
const headZ = (dx, dz) => Math.atan2(dx, dz);
const headX = (dx, dz) => Math.atan2(-dz, dx);

// =====================================================================================================================
// 1. BỘ DỰNG HÌNH THỦ TỤC: mọi mảnh → non-indexed, có position/normal/color/aPaint (+aLimb cho người)
// =====================================================================================================================
// aPaint: 0 = màu cố định · (0,1] = pha màu instance · 2 = bảng màu A theo hash · 3 = bảng màu B theo hash
//         4 = phụ kiện cổng 1 (màu cố định) · 5 = phụ kiện cổng 1 (bảng A) · 6 = phụ kiện cổng 2 (cố định) · 7 = cổng 2 (bảng A)
function finish(geo, colors, paint = 0, limb = -1) {
  // colors: hex | [hex theo group] (CylinderGeometry: thân, nắp trên, nắp dưới; BoxGeometry: +x −x +y −y +z −z)
  let g = geo;
  const groups = geo.groups && geo.groups.length ? geo.groups.map((q) => [q.start, q.count, q.materialIndex]) : null;
  if (geo.index) { g = geo.toNonIndexed(); geo.dispose(); }
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const one = Array.isArray(colors) ? null : lin(colors);
  if (one) for (let i = 0; i < n; i++) { col[i * 3] = one[0]; col[i * 3 + 1] = one[1]; col[i * 3 + 2] = one[2]; }
  else {
    const cs = colors.map(lin);
    if (groups) for (const [st, cnt, mi] of groups) { const c = cs[Math.min(mi, cs.length - 1)]; for (let i = st; i < st + cnt && i < n; i++) { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; } }
    else for (let i = 0; i < n; i++) { col[i * 3] = cs[0][0]; col[i * 3 + 1] = cs[0][1]; col[i * 3 + 2] = cs[0][2]; }
  }
  g.clearGroups();
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(n).fill(paint), 1));
  if (limb >= 0) g.setAttribute('aLimb', new THREE.BufferAttribute(new Float32Array(n).fill(limb), 1));
  g.setAttribute('aVar', new THREE.BufferAttribute(new Float32Array(n), 1));   // chỉ số biến thể (gộp model — xem variants())
  return g;
}
// hộp tâm (x,y,z), xoay Euler (rx,ry,rz)
function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z); return g;
}
// hộp thuôn (đáy w0×d0, đỉnh w1×d1) — chân/thân người, ống xả, ghế nhựa
function taper(w0, d0, w1, d1, h, x, y0, z) {
  const g = new THREE.BoxGeometry(1, h, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setX(i, p.getX(i) * (top ? w1 : w0)); p.setZ(i, p.getZ(i) * (top ? d1 : d0)); }
  g.translate(x, y0 + h / 2, z); return g;
}
// trụ; axis 'y' | 'x' | 'z'
function cyl(rt, rb, h, seg, x, y, z, axis = 'y', open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z); return g;
}
// thanh hộp nối 2 điểm a→b (khung xe, gương, tay đèn)
function beam(a, b, w, h) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-3;
  const g = new THREE.BoxGeometry(w, L, h);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / L, dy / L, dz / L));
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
// GỘP NHIỀU MODEL vào 1 hình (aVar = chỉ số model); InstancedMesh chọn model theo iVar từng instance — vertex shader
// thu đỉnh của model khác về 0 (tam giác suy biến). Cột-đèn (6), đồ lặt vặt (6), kính đèn (4), người (2) → MỖI NHÓM
// 1 draw call. Xe máy/ô tô KHÔNG gộp (nhiều instance × đỉnh suy biến của 3-5 model khác — xem 6.8).
function variants(models) {
  models.forEach((g, i) => g.attributes.aVar.array.fill(i));
  const m = mergeGeometries(models, false);
  models.forEach((g) => g.dispose());
  m.computeBoundingSphere(); m.computeBoundingBox();
  return m;
}
function mergeParts(parts) {
  const m = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  m.computeBoundingSphere(); m.computeBoundingBox();
  return m;
}
const triCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// bộ dựng hình + vật liệu chung truyền cho js/streetlife.js (W3-E) — không tạo program shader mới
function mergeGeometriesRaw(parts) { const m = mergeGeometries(parts, false); parts.forEach((p) => p.dispose()); m.computeBoundingSphere(); m.computeBoundingBox(); return m; }
const G = { finish, box, taper, cyl, beam, mergeParts, variants, propMaterial: (o) => propMaterial(o), mergeGeometriesRaw, fade, shade, shadeY, seamZ };

// =====================================================================================================================
// 2. VẬT LIỆU: Lambert + vertex colour + mặt nạ sơn/phụ kiện (+ dáng đi bộ trên GPU), bóng đổ khớp (customDepthMaterial)
// =====================================================================================================================
const PROP_TIME = { value: 0 };
const PROP_HEAD = /* glsl */`
attribute float aPaint;
attribute float aVar;
attribute float iVar;
uniform float uPropTime;
uniform vec3 uPalA[8];
uniform vec3 uPalB[8];
uniform vec2 uGate;
float propHash(vec2 p, float k) { p = floor(p * 3.0) + k * 17.13; return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 propIP() {
#ifdef USE_INSTANCING
  return vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
  return vec2(0.0);
#endif
}
float propGate() {
  if (abs(aVar - iVar) > 0.5) return 0.0;      // không phải model của instance này
  vec2 ip = propIP();
  if (aPaint > 3.5 && aPaint < 5.5) return step(propHash(ip, 3.0), uGate.x);
  if (aPaint > 5.5) return step(propHash(ip, 4.0), uGate.y);
  return 1.0;
}
`;
const PROP_COLOR = /* glsl */`
#if defined( USE_COLOR_ALPHA )
  vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
  vColor *= color;
#elif defined( USE_COLOR )
  vColor.rgb *= color;
#endif
{
  vec2 ip = propIP();
  vec3 tint = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
  tint = instanceColor.xyz;
#endif
  vec3 pa = uPalA[int(propHash(ip, 1.0) * 7.999)];
  vec3 pb = uPalB[int(propHash(ip, 2.0) * 7.999)];
  if (aPaint <= 1.0) vColor.xyz *= mix(vec3(1.0), tint, aPaint);
  else if (aPaint < 2.5) vColor.xyz *= pa;
  else if (aPaint < 3.5) vColor.xyz *= pb;
  else if (aPaint > 4.5 && aPaint < 5.5) vColor.xyz *= pa;
  else if (aPaint > 6.5) vColor.xyz *= pa;
}
`;
const PROP_BEGIN = /* glsl */`
#include <begin_vertex>
  transformed *= propGate();
`;
function hookUniforms(sh, u) {
  sh.uniforms.uPropTime = PROP_TIME; sh.uniforms.uPalA = u.uPalA; sh.uniforms.uPalB = u.uPalB; sh.uniforms.uGate = u.uGate;
}
// palA/palB: 8 hex; gate: [xác suất phụ kiện cổng 1, cổng 2]
function propMaterial({ palA = [0xffffff], palB = [0xffffff], gate = [1, 1], name = '' } = {}) {
  const P = (a) => { const r = []; for (let i = 0; i < 8; i++) r.push(new THREE.Color(a[i % a.length])); return r; };
  const u = { uPalA: { value: P(palA) }, uPalB: { value: P(palB) }, uGate: { value: new THREE.Vector2(gate[0], gate[1]) } };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'props_' + name;
  m.onBeforeCompile = (sh) => {
    hookUniforms(sh, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PROP_HEAD)
      .replace('#include <color_vertex>', PROP_COLOR)
      .replace('#include <begin_vertex>', PROP_BEGIN);
  };
  m.customProgramCacheKey = () => 'hp_props_v2';
  // bóng đổ: cùng phụ kiện/dáng đi (nếu không, bóng của mũ "đã tắt" hay người đang đi sẽ đứng yên một chỗ)
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.defines = { PROP_DEPTH: '' };
  d.onBeforeCompile = (sh) => {
    hookUniforms(sh, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PROP_HEAD)
      .replace('#include <begin_vertex>', PROP_BEGIN);
  };
  d.customProgramCacheKey = () => 'hp_props_depth_v2';
  m.userData.depth = d;
  return m;
}

// Dây điện: LineSegments, màu tối, alpha giảm theo khoảng cách (dây 1-2 cm thật < 1 px ở xa → không thành vệt đen)
// GFX N4 (kiểm toán 18/11/2026, Chợ Sắt: "bó dây đen dày che nửa trời"): đường 1 px = độ phủ của sợi 1,5 cm chỉ tới ~14 m (màn
// 1080 px, FOV 60°) — hệ số cũ 34/d giữ nét đen đặc tới 34 m ⇒ dây dày gấp ~2,4 lần thật. Nay uThin/d với uThin tính MỖI KHUNG
// từ khung vẽ thật: uThin = 0,017 m × chiều cao đích vẽ (px) × P[1][1] / 2 (≈ 16 m ở 1080p; ≈ 6 m ở khung 430 px của điện
// thoại TIER 1 — ở đó 1 px to gấp 2,5 lần nên bản cũ thành dải đen đặc), kẹp 4..24, sàn alpha 0,06; camera trực giao (ảnh vệ
// tinh) giữ 34 như cũ. Màu xám than 0x34373b thay đen 0x1d1d1f; uNight (0 ngày → 1 đêm) kéo về gần đen để dây không sáng hơn
// trời đêm (vật liệu không nhận ánh sáng).
function cableMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(0x34373b) }, opacity: { value: 0.86 }, uFar: { value: 520 }, uThin: { value: 16 }, uNight: { value: 0 } }]),
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      varying float vDist;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        vDist = -mvPosition.z;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 color; uniform float opacity; uniform float uFar; uniform float uThin; uniform float uNight;
      #include <common>
      #include <fog_pars_fragment>
      varying float vDist;
      void main() {
        if (vDist > uFar) discard;
        float a = opacity * clamp(uThin / max(vDist, 1.0), 0.06, 1.0) * (1.0 - smoothstep(uFar * 0.7, uFar, vDist));
        gl_FragColor = vec4(color * (1.0 - 0.72 * uNight), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
  });
}

// =====================================================================================================================
// 3. MÔ HÌNH (local: +Z = mũi/đầu xe, X = ngang, bánh chạm y = 0). Số tam giác ghi ở cuối từng hàm.
// =====================================================================================================================
const C = {
  tyre: 0x19191b, rim: 0x3b3d42, hub: 0x9a9fa5, black: 0x1a1a1c, dark: 0x2e3034, steel: 0x8e9399, chrome: 0xb8bcc0,
  seat: 0x1c1c1e, light: 0xe9eef2, red: 0xa81c1c, amber: 0xd98a1c, plate: 0xe7e6dc, glass: 0x26313b, white: 0xf1f1ec,
};
// (xe máy / ô tô / người: js/models_kit.js — bộ mô hình chung với giao thông, W2-C)

// ---------- CỘT ĐIỆN BÊ TÔNG (local: +X = phía lòng đường, +Z = dọc phố) ----------
const POLE_H = 9.4;
function poleCore(P) {
  P.push(finish(cyl(0.105, 0.175, POLE_H, 8, 0, POLE_H / 2, 0), 0xa29e95, 0.35));                        // thân ly tâm
  P.push(finish(box(1.5, 0.1, 0.1, 0.1, POLE_H - 0.55, 0), C.dark));                                      // xà trung thế (ngang phố)
  for (const x of [-0.5, 0.1, 0.7]) P.push(finish(cyl(0.035, 0.05, 0.16, 5, x, POLE_H - 0.42, 0), 0xd8d6ce)); // sứ cách điện
  P.push(finish(box(1.1, 0.08, 0.08, 0.05, POLE_H - 1.35, 0), C.dark));                                   // xà hạ thế
  P.push(finish(box(0.34, 0.26, 0.34, 0, 6.4, 0), 0x2a2a2c));                                             // cụm kẹp cáp viễn thông
  P.push(finish(box(0.3, 0.18, 0.3, 0, 5.5, 0), 0x323234));
  // phụ kiện cổng 1: CUỘN CÁP dư treo cột (rất đặc trưng phố VN)
  P.push(finish(new THREE.TorusGeometry(0.26, 0.035, 3, 9).scale(1, 1.35, 1).rotateY(Math.PI / 2).rotateZ(0.25).translate(0.18, 5.0, 0), 0x18181a, 4));
  // phụ kiện cổng 2: CỤM HỘP CÔNG TƠ (2×3 hộp xám/kem) phía nhà dân (−X)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
    P.push(finish(box(0.14, 0.32, 0.24, -0.24, 2.7 + i * 0.36, -0.13 + j * 0.27), i === 1 && j === 0 ? 0xd9d3c3 : 0xb9bcbc, 6));
}
function modelPole() { const P = []; poleCore(P); return mergeParts(P); }
// cột có cần đèn cao áp (đèn trên cột điện — phố t/r) — đầu đèn sáng là InstancedMesh riêng (lampGlow)
const POLE_LAMP_ARM = { y: 7.7, reach: 1.7 };
// GFX N5 (18/11/2026): tỉ lệ cột điện CÓ đèn. Phố r (dân cư) không có đèn thép riêng — đo trước: 41 % chiều dài phố r cách đèn
// gần nhất > 25 m (phố t 8 %, s 14 %, p 3 %) ⇒ gần như mọi cột phố r mang đèn (cùng cột/dây, chỉ đổi biến thể instanced).
export const POLE_LAMP_SHARE = Object.freeze({ t: 0.65, r: 0.92 });
function modelPoleLamp() {
  const P = []; poleCore(P);
  P.push(finish(beam([0.1, POLE_LAMP_ARM.y - 0.4, 0], [0.7, POLE_LAMP_ARM.y + 0.15, 0], 0.06, 0.06), 0x8d9297));
  P.push(finish(beam([0.7, POLE_LAMP_ARM.y + 0.15, 0], [POLE_LAMP_ARM.reach, POLE_LAMP_ARM.y + 0.28, 0], 0.055, 0.055), 0x8d9297));
  P.push(finish(box(0.55, 0.12, 0.24, POLE_LAMP_ARM.reach + 0.2, POLE_LAMP_ARM.y + 0.25, 0, 0, 0, -0.08), 0x7f868c));
  return mergeParts(P);
}
// cột kép + giàn máy biến áp treo (3 máy) — ~300 tam giác
function modelTransformer() {
  const P = [];
  for (const z of [-0.95, 0.95]) {
    P.push(finish(cyl(0.11, 0.18, POLE_H, 8, 0, POLE_H / 2, z), 0xa29e95, 0.35));
  }
  P.push(finish(box(0.1, 0.1, 2.6, 0, POLE_H - 0.55, 0), C.dark));
  for (const z of [-0.9, 0, 0.9]) P.push(finish(cyl(0.035, 0.05, 0.16, 5, 0, POLE_H - 0.42, z), 0xd8d6ce));
  P.push(finish(box(1.2, 0.1, 2.3, 0.15, 4.4, 0), 0x55595e));                                            // giàn
  for (const z of [-0.6, 0, 0.6]) {
    P.push(shadeY(finish(cyl(0.26, 0.26, 0.8, 8, 0.25, 4.85, z), 0x7c857e), 4.45, 0.66, 5.25, 1));         // máy biến áp (GFX N4: đáy thùng ố dầu/bụi)
    P.push(finish(cyl(0.05, 0.06, 0.3, 5, 0.25, 5.4, z), 0xd8d6ce));
  }
  P.push(shadeY(finish(box(0.5, 0.7, 0.35, -0.3, 2.0, 0), 0xcfcabb), 1.65, 0.7, 2.35, 1));               // tủ hạ thế
  P.push(finish(box(0.32, 0.26, 0.34, 0, 6.4, 0.95), 0x2a2a2c));
  return mergeParts(P);
}
// LOD xa cột điện — 24 tam giác
function modelPoleFar() {
  const P = [];
  P.push(finish(cyl(0.11, 0.18, POLE_H, 5, 0, POLE_H / 2, 0, 'y', true), 0xa29e95, 0.35));
  P.push(finish(box(1.5, 0.1, 0.1, 0.1, POLE_H - 0.55, 0), C.dark));
  return mergeParts(P);
}
// LOD xa: cột kép biến áp (2 thân + giàn) — ~40 tam giác
function modelTransformerFar() {
  const P = [];
  for (const z of [-0.95, 0.95]) P.push(finish(cyl(0.11, 0.18, POLE_H, 5, 0, POLE_H / 2, z, 'y', true), 0xa29e95, 0.35));
  P.push(finish(box(1.2, 0.5, 2.3, 0.15, 4.7, 0), 0x6d7570));
  return mergeParts(P);
}
// CỘT ĐÈN CAO ÁP thép mạ kẽm (cần vươn ra lòng đường +X) — ~110 tam giác; đầu sáng tách riêng
const LAMP_H = 9.2, LAMP_REACH = 2.05;
function modelCobra() {
  const P = [];
  P.push(finish(box(0.38, 0.22, 0.38, 0, 0.11, 0), 0x8d8a84));
  P.push(finish(cyl(0.06, 0.115, LAMP_H, 8, 0, LAMP_H / 2, 0), 0xa3a9ad));
  P.push(finish(beam([0, LAMP_H - 0.5, 0], [0.55, LAMP_H + 0.05, 0], 0.07, 0.07), 0xa3a9ad));
  P.push(finish(beam([0.55, LAMP_H + 0.05, 0], [LAMP_REACH - 0.15, LAMP_H + 0.22, 0], 0.06, 0.06), 0xa3a9ad));
  P.push(finish(box(0.66, 0.13, 0.28, LAMP_REACH + 0.12, LAMP_H + 0.2, 0, 0, 0, -0.07), 0x858c92));
  return mergeParts(P);
}
// LOD xa đèn cao áp: thân 5 cạnh hở + cần + chao — ~34 tam giác
function modelCobraFar() {
  const P = [];
  P.push(finish(cyl(0.06, 0.115, LAMP_H, 5, 0, LAMP_H / 2, 0, 'y', true), 0xa3a9ad));
  P.push(finish(beam([0, LAMP_H - 0.3, 0], [LAMP_REACH, LAMP_H + 0.2, 0], 0.07, 0.07), 0xa3a9ad));
  return mergeParts(P);
}
// đầu đèn phát sáng (mặt kính dưới chao) — dùng sharedMats.lampGlow (daynight bật sáng ban đêm)
function modelLampGlass(reachX, y) { return mergeParts([finish(box(0.54, 0.07, 0.24, reachX + 0.12, y + 0.1, 0, 0, 0, -0.07), 0xffffff)]); }
// ĐÈN GANG 3 CẦU kiểu Pháp (chỉ vườn hoa/hồ/quảng trường) — thân (local) + 3 cầu sáng
function modelOrnate() {
  const P = [], H = 3.9;
  P.push(finish(cyl(0.34, 0.42, 0.7, 8, 0, 0.35, 0), 0x2b3a30));
  P.push(finish(cyl(0.1, 0.15, H, 8, 0, 0.7 + H / 2, 0), 0x2b3a30));
  P.push(finish(new THREE.SphereGeometry(0.14, 8, 6).translate(0, 0.7 + H + 0.12, 0), 0x2b3a30));
  const topY = 0.7 + H - 0.1;
  for (const s of [-1, 1]) P.push(finish(cyl(0.05, 0.05, 0.95, 5, 0, topY + 0.05, s * 0.48, 'z'), 0x2b3a30));
  return mergeParts(P);
}
// LOD xa đèn gang: đế + thân — ~26 tam giác
function modelOrnateFar() {
  const P = [];
  P.push(finish(cyl(0.34, 0.42, 0.7, 5, 0, 0.35, 0, 'y', true), 0x2b3a30));
  P.push(finish(cyl(0.1, 0.15, 3.9, 5, 0, 0.7 + 1.95, 0, 'y', true), 0x2b3a30));
  P.push(finish(box(0.08, 0.08, 1.9, 0, 4.55, 0), 0x2b3a30));
  return mergeParts(P);
}
function modelOrnateGlobes() {
  const topY = 0.7 + 3.9 - 0.1, P = [];
  // cầu đèn = khối 20 mặt (nhóm "đèn sáng" gộp biến thể → mỗi instance mang đủ hình của các biến thể: giữ nhỏ)
  P.push(finish(new THREE.IcosahedronGeometry(0.22, 0).translate(0, topY + 0.5, 0), 0xffffff));
  for (const s of [-1, 1]) P.push(finish(new THREE.IcosahedronGeometry(0.2, 0).translate(0, topY + 0.02, s * 0.92), 0xffffff));
  return mergeParts(P);
}

// ---------- XE MÁY PHỦ BẠT / ÁO TRÙM (Đ3-W4-B — ảnh 004/107/239/492; sửa 2026-10-15 — ảnh 097 h180) ----------
// local +Z = mũi. Áo trùm CHỈ phủ YÊN + THÂN SAU (ảnh thật: tấm áo bạc/xám phủ yên, rủ hai bên tới nửa bánh sau; đầu xe —
// tay lái, gương, đèn, phuộc, bánh trước — LỘ RA). Bản W4-B trùm cả đầu (gù tay lái) mép 0,33 m ⇒ ở 5-15 m đọc thành "túi"
// xanh/xám không hình (088 h90, 166 h90/h180). Mặt cắt chữ U ngược (siêu elip) loft dọc trục; mép bạt 0,42 m (lộ gần hết 2
// bánh); nếp nhăn = nhiễu theo đỉnh. ~330 tam giác.
function modelCoveredBike() {
  const key = (K, s) => { for (let i = 1; i < K.length; i++) if (s <= K[i][0]) { const [a, va] = K[i - 1], [b, vb] = K[i]; const t = (s - a) / (b - a); return va + (vb - va) * t * t * (3 - 2 * t); } return K[K.length - 1][1]; };
  // nóc: đuôi 0,70 → yên 0,86-0,88 → mép trước áo (sau sàn để chân) 0,78; bề ngang ≤ 0,25
  const TOP = [[-0.95, 0.7], [-0.78, 0.82], [-0.2, 0.88], [0.12, 0.86], [0.3, 0.78]];
  const WID = [[-0.95, 0.16], [-0.75, 0.23], [0, 0.25], [0.3, 0.21]];
  const Zs = [-0.95, -0.88, -0.7, -0.45, -0.15, 0.08, 0.22, 0.3], M = 11, BOT = 0.42;
  const pos = [], idx = [];
  let nz = 0;
  const wr = (a, b) => { const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return (n - Math.floor(n) - 0.5) * 0.03; };   // nếp nhăn
  for (let i = 0; i < Zs.length; i++) {
    const z = Zs[i], top = key(TOP, z), w = key(WID, z);
    for (let j = 0; j < M; j++) {
      const th = Math.PI * (1 - j / (M - 1)), c = Math.cos(th), s = Math.sin(th);
      const ww = w + wr(i, j), hh = top - BOT + wr(j, i) * 0.6;
      pos.push(Math.sign(c) * Math.pow(Math.abs(c), 0.45) * ww, BOT + Math.pow(s, 0.45) * hh, z + wr(i + 7, j) * 0.4);
    }
    nz++;
  }
  for (let i = 0; i + 1 < nz; i++) for (let j = 0; j + 1 < M; j++) { const a = i * M + j, b = a + M; idx.push(a, b + 1, a + 1, a, b, b + 1); }   // pháp tuyến hướng RA
  for (const [ii, fl] of [[0, true], [nz - 1, false]]) {   // nắp đuôi/đầu áo
    const c0 = pos.length / 3, z = Zs[ii]; pos.push(0, BOT + (key(TOP, z) - BOT) * 0.45, z + (fl ? -0.02 : 0.02));
    for (let j = 0; j + 1 < M; j++) { const a = ii * M + j; if (fl) idx.push(c0, a, a + 1); else idx.push(c0, a + 1, a); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const gc = finish(g, 0xffffff, 1);
  // mép bạt sẫm hơn (bẩn/bóng dưới gầm)
  { const p = gc.attributes.position, c = gc.attributes.color; for (let i = 0; i < p.count; i++) { const k = p.getY(i) < BOT + 0.12 ? 0.74 : 1; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } }
  const P = [gc];
  const DK = 0x2c2e32, BLK = 0x141416, PL = 0x4a4d53;
  // ĐẦU XE LỘ: sàn để chân, yếm (ốp chắn gió chân), cổ lái, ốp đèn + mặt đèn, ghi đông + tay nắm, 2 gương, phuộc, chắn bùn
  P.push(finish(box(0.24, 0.05, 0.36, 0, 0.32, 0.46), DK));
  P.push(finish(box(0.34, 0.5, 0.07, 0, 0.62, 0.64, -0.28, 0, 0), PL));
  P.push(finish(beam([0, 0.6, 0.68], [0, 0.98, 0.74], 0.07, 0.07), DK));
  P.push(finish(box(0.24, 0.13, 0.16, 0, 0.99, 0.78), PL));
  P.push(finish(box(0.15, 0.08, 0.03, 0, 0.98, 0.87), 0xd6d4c8));
  P.push(finish(box(0.68, 0.035, 0.035, 0, 1.04, 0.72), BLK));
  for (const sx of [-1, 1]) {
    P.push(finish(beam([sx * 0.22, 1.05, 0.72], [sx * 0.27, 1.24, 0.69], 0.02, 0.02), BLK));
    P.push(finish(box(0.1, 0.06, 0.02, sx * 0.28, 1.27, 0.69), BLK));
    P.push(finish(beam([sx * 0.06, 0.62, 0.74], [sx * 0.06, 0.27, 0.68], 0.035, 0.035), 0x7c7f84));
  }
  P.push(finish(box(0.12, 0.04, 0.34, 0, 0.57, 0.68, 0.18, 0, 0), DK));
  for (const z of [0.68, -0.6]) {   // 2 bánh ĐỦ vòng + đùm
    P.push(finish(cyl(0.27, 0.27, 0.09, 12, 0, 0.27, z, 'x'), BLK));
    P.push(finish(cyl(0.1, 0.1, 0.1, 8, 0, 0.27, z, 'x'), 0x8a8c90));
  }
  return mergeParts(P);
}
// ---------- ĐỒ LẶT VẶT ----------
// bộ BÀN + 4 GHẾ NHỰA thấp (ghế màu instance, bàn bảng A) — ~130 tam giác
function modelStoolSet() {
  const P = [];
  // bàn nhựa thấp: mặt 0,6 m + 4 chân choãi
  P.push(finish(box(0.62, 0.035, 0.62, 0, 0.43, 0), 0xffffff, 2));
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) P.push(finish(beam([sx * 0.27, 0.42, sz * 0.27], [sx * 0.31, 0, sz * 0.31], 0.045, 0.045), 0xffffff, 2));
  // 4 ghế đẩu nhựa: mặt 0,28 m chìa + thân thuôn (đáy 0,34 → đỉnh 0,22)
  for (const [sx, sz] of [[0.55, 0.05], [-0.53, -0.06], [0.04, 0.58], [-0.05, -0.56]]) {
    P.push(finish(taper(0.34, 0.34, 0.2, 0.2, 0.24, sx, 0, sz), 0xffffff, 0.85));
    P.push(finish(box(0.29, 0.03, 0.29, sx, 0.255, sz), 0xffffff, 1));
  }
  return mergeParts(P);
}
// Ô DÙ bán hàng (tán bát giác, màu instance) — ~44 tam giác
function modelParasol() {
  const P = [];
  P.push(finish(cyl(0.025, 0.03, 2.3, 5, 0, 1.15, 0), 0xd8d8d0));
  // GFX N4: 8 múi xen kẽ sáng/sẫm nhẹ + mép tán sẫm hơn đỉnh (bạt bạc nắng, không còn 1 mảng màu phẳng); mặt dưới tối.
  // Nón hở 8 cạnh = đúng 1 tam giác/múi → chỉ số tam giác = chỉ số múi. Số tam giác giữ nguyên.
  P.push(shade(finish(new THREE.ConeGeometry(1.25, 0.42, 8, 1, true).translate(0, 2.3, 0), 0xffffff, 1), (x, y, z, t) => (t & 1 ? 0.84 : 1) * (y > 2.4 ? 1 : 0.9)));
  P.push(finish(new THREE.ConeGeometry(1.25, 0.06, 8, 1, true).rotateX(Math.PI).translate(0, 2.06, 0), 0xb4b4b4, 0.7));
  return mergeParts(P);
}
// XE ĐẨY bán hàng: thùng + tủ kính + 2 bánh + mái che (màu instance) — ~150 tam giác
function modelCart() {
  const P = [];
  P.push(finish(box(0.75, 0.55, 1.2, 0, 0.6, 0), 0xb8b2a2));
  P.push(finish(box(0.7, 0.42, 0.9, 0, 1.08, 0.1), [0x9fb6c0, 0x9fb6c0, 0xdde4e6, 0x9fb6c0, 0x9fb6c0, 0x9fb6c0]));
  for (const s of [-1, 1]) P.push(finish(cyl(0.24, 0.24, 0.07, 10, s * 0.42, 0.24, -0.2, 'x'), C.tyre));
  P.push(finish(box(0.05, 0.05, 0.6, 0, 0.88, -0.85), C.steel));
  for (const [x, z] of [[0.33, 0.55], [-0.33, 0.55], [0.33, -0.55], [-0.33, -0.55]]) P.push(finish(cyl(0.015, 0.015, 1.1, 4, x, 1.6, z), C.steel));
  P.push(finish(box(1.0, 0.06, 1.45, 0, 2.15, 0), 0xffffff, 1));
  return mergeParts(P);
}
// THÙNG RÁC 240 L có nắp (màu instance xanh/cam/vàng) — ~40 tam giác
function modelBin() {
  const P = [];
  P.push(shadeY(finish(taper(0.52, 0.6, 0.58, 0.72, 0.95, 0, 0, 0), 0xffffff, 1), 0, 0.7, 0.95, 1));   // GFX N4: chân thùng bám bẩn
  P.push(finish(box(0.62, 0.06, 0.78, 0, 0.98, 0.02), 0xe6e6e6, 0.8));
  for (const s of [-1, 1]) P.push(finish(cyl(0.09, 0.09, 0.06, 8, s * 0.26, 0.09, -0.3, 'x'), C.tyre));
  return mergeParts(P);
}
// TRỤ CỨU HOẢ đỏ — ~50 tam giác
function modelHydrant() {
  const P = [];
  P.push(finish(cyl(0.11, 0.13, 0.75, 8, 0, 0.375, 0), 0xc0261d));
  P.push(finish(new THREE.SphereGeometry(0.12, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.75, 0), 0xc0261d));
  P.push(finish(cyl(0.05, 0.05, 0.36, 6, 0, 0.5, 0, 'x'), 0xd6d0c4));
  return mergeParts(P);
}
// TỦ ĐIỆN / tủ cáp vỉa hè — 12 tam giác
// GFX N4: hết là hộp xám trơn — chân tủ ố bẩn dần lên (màu đỉnh) + khe cửa đôi phía lòng đường (2 tam giác của mặt đáy bị che)
function modelCabinet() {
  const b = shadeY(finish(box(0.85, 1.35, 0.5, 0, 0.675, 0), 0xffffff, 1), 0, 0.62, 1.35, 1);
  return mergeParts([seamZ(b, 18, -0.014, 0.014, 0.1, 1.27, 0.26, 0x4a4c4e)]);
}
// BIỂN ĐỨNG chữ A (2 mặt, texture atlas chữ chung chung — KHÔNG tên thương hiệu)
const AFRAME_WORDS = [['CÀ PHÊ', 'GIẢI KHÁT'], ['PHỞ BÒ', 'BÚN CÁ'], ['CƠM', 'VĂN PHÒNG'], ['SỬA XE', 'VÁ SĂM'], ['GỘI ĐẦU', 'CẮT TÓC'], ['TRÀ ĐÁ', 'NƯỚC MÍA'], ['BÁNH MÌ', 'XÔI'], ['SIM THẺ', 'PHOTO']];
const AFRAME_BG = ['#c62828', '#1565c0', '#f9a825', '#2e7d32', '#ffffff', '#e65100', '#6a1b9a', '#00838f'];
function aframeTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384;
  const g = cv.getContext('2d');
  for (let k = 0; k < 8; k++) {
    const x0 = (k % 4) * 128, y0 = ((k / 4) | 0) * 192, bg = AFRAME_BG[k];
    g.fillStyle = '#2a2a2a'; g.fillRect(x0, y0, 128, 192);
    g.fillStyle = bg; g.fillRect(x0 + 6, y0 + 6, 116, 180);
    const fg = bg === '#ffffff' || bg === '#f9a825' ? '#b71c1c' : '#ffffff';
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 25px Arial, sans-serif'; g.fillText(AFRAME_WORDS[k][0], x0 + 64, y0 + 62);
    g.font = 'bold 19px Arial, sans-serif'; g.fillText(AFRAME_WORDS[k][1], x0 + 64, y0 + 112);
    g.fillRect(x0 + 24, y0 + 140, 80, 4);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function modelAFrame() {
  const parts = [];
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.56, 0.86);
    if (s < 0) g.rotateY(Math.PI);
    g.rotateX(s * -0.2); g.translate(0, 0.42, s * 0.09);
    parts.push(g);
  }
  const m = mergeGeometries(parts); parts.forEach((p) => p.dispose());
  return m;
}

// =====================================================================================================================
// 4. CHỈ MỤC KHÔNG GIAN: đoạn đường, bằng chứng pano, vật cản nhỏ
// =====================================================================================================================
function makeRoadIndex(ROADS_DT, HW, SW) {
  const CELL = 32, map = new Map();
  const segs = [];   // [ax,az,bx,bz,hw,sw,ri,si]
  const key = (i, j) => (i + 4096) * 8192 + (j + 4096);
  for (let ri = 0; ri < ROADS_DT.length; ri++) {
    const r = ROADS_DT[ri], hw = roadHW(r), sw = sidewalkW(r);   // Đợt 3 W3-A: bề rộng riêng từng phố
    for (let si = 0; si < r.pts.length - 1; si++) {
      const [ax, az] = r.pts[si], [bx, bz] = r.pts[si + 1];
      const id = segs.length; segs.push([ax, az, bx, bz, hw, sw, ri, si]);
      const m = hw + sw + 4;
      for (let i = Math.floor((Math.min(ax, bx) - m) / CELL); i <= Math.floor((Math.max(ax, bx) + m) / CELL); i++)
        for (let j = Math.floor((Math.min(az, bz) - m) / CELL); j <= Math.floor((Math.max(az, bz) + m) / CELL); j++) {
          const k = key(i, j); let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(id);
        }
    }
  }
  const segD = (px, pz, s) => {
    const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz;
    let t = l2 ? ((px - s[0]) * dx + (pz - s[1]) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (s[0] + dx * t), pz - (s[1] + dz * t));
  };
  // true nếu (x,z) nằm trong LÒNG/VỈA HÈ của đường KHÁC (miệng giao lộ, ngõ) hoặc trong lòng chính đường ri ở đoạn
  // khác (góc trong khúc cua). extra: lề thêm quanh đường khác (ô tô đỗ cần cách góc phố xa hơn).
  function blocked(x, z, ri, si, extra = 0.6, sameRoad = true) {
    const a = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!a) return false;
    for (const id of a) {
      const s = segs[id];
      if (s[6] === ri) {
        if (s[7] === si || !sameRoad) continue;
        if (segD(x, z, s) < s[4] + 0.25) return true;
      } else if (segD(x, z, s) < s[4] + s[5] + extra) return true;
    }
    return false;
  }
  // khoảng cách tới lòng đường gần nhất (mép nhựa); âm = đang ở trong lòng
  function carriageGap(x, z) {
    const a = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!a) return 99;
    let best = 99;
    for (const id of a) { const s = segs[id]; const d = segD(x, z, s) - s[4]; if (d < best) best = d; }
    return best;
  }
  // W3-E: (x,z) trong hành lang (lòng + vỉa) của một phố KHÁC có nửa lòng ≥ minHw (phố rộng/nút giao lớn) — dây điện không
  // giăng qua đó (pano_363: lưới dây trên nút giao mở)
  function wideAt(x, z, ri, minHw = 4) {
    const a = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!a) return false;
    for (const id of a) { const s = segs[id]; if (s[6] !== ri && s[4] >= minHw && segD(x, z, s) < s[4] + s[5]) return true; }
    return false;
  }
  // W3-E: (x,z) cách LÒNG một phố khác < dMain (phố có vỉa) / < dAlley (ngõ h/w) — luật không đỗ ô tô gần nút giao
  function nearCross(x, z, ri, dMain, dAlley) {
    const R = Math.max(dMain, dAlley) + 8;
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), n = Math.ceil(R / CELL);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const a = map.get(key(i, j)); if (!a) continue;
      // phố rộng p/s cắt ngang (nửa lòng ≥ 5 m — làn rẽ thật): dMain; phố t/r cắt ngang: ~½ dMain (nút nhỏ lưới phố cũ —
      // 15 m ở mọi nút bỏ ~25% ô tô, đo bằng nh_run: 1.486 ứng viên bị loại vì nút giao)
      for (const id of a) { const s = segs[id]; if (s[6] === ri) continue; if (segD(x, z, s) < s[4] + (s[5] > 0 ? (s[4] >= 5 ? dMain : dMain * 0.55) : dAlley)) return true; }
    }
    return false;
  }
  // hướng (đơn vị) của trục phố GẦN NHẤT trong ô lưới của (x,z) — mép vỉa/bồn cây chạy dọc nó; null nếu ô không có phố
  function tangentAt(x, z) {
    const a = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!a) return null;
    let best = 1e9, bs = null;
    for (const id of a) { const s = segs[id], d = segD(x, z, s) - s[4]; if (d < best) { best = d; bs = s; } }
    if (!bs) return null;
    const dx = bs[2] - bs[0], dz = bs[3] - bs[1], L = Math.hypot(dx, dz);
    return L > 1e-6 ? [dx / L, dz / L] : null;
  }
  return { blocked, carriageGap, wideAt, nearCross, tangentAt, segs };
}
// MẶT ĐI ĐƯỢC của bộ dựng đường CŨ (world.js layRoad, dot3 trước WP6 roadnet) — để prop đứng ĐÚNG mặt đang vẽ, không
// lơ lửng (phản biện WP7: hằng LAND_H+SIDEWALK_TOP = +0,25 m nổi +0,07 trên vỉa p/s/t và +0,24 trên phố r):
//   lòng nhựa: hộp 0,14 m tâm h+0,04 → đỉnh h+0,11 (= ROAD_TOP) · vạch giữa h+0,155 (bỏ qua, prop không đứng trên vạch)
//   vỉa hè: CHỈ phố p/s/t, hộp 0,24 m tâm h+0,06 → đỉnh h+0,18, phủ [hw, hw + 0,28·w] (KHÔNG theo SIDEWALK_W — WP1 đã
//   nới SIDEWALK_W nhưng layRoad vẫn vẽ 0,28·w) · phố r/w/h không vỉa → lưới nền local h+0,012
//   h = max(groundHeightNoDeck, LAND_H) như layRoad. Mặt cao nhất thắng (vỉa đè lên lòng ở miệng giao lộ = mặt đang vẽ).
// Khi WP6 (js/roadnet.js) đã gộp: world.js truyền LAND_H + roadNet.surfaceAt thay cho hàm này (xem lời gọi buildProps).
export function layRoadSurfaceY(ROADS_DT, groundHeightNoDeck, LAND_H) {
  const W = { p: 13, s: 10, t: 8, r: 5.5, w: 3.5, h: 3 };   // = ROAD_W của world.js (bề rộng hộp lòng layRoad)
  const CELL = 32, map = new Map(), segs = [];
  const key = (i, j) => (i + 4096) * 8192 + (j + 4096);
  for (const r of ROADS_DT) {
    const w = W[r.c] ?? 5.5, hw = w / 2, sw = (r.c === 'p' || r.c === 's' || r.c === 't') ? w * 0.28 : 0;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      const id = segs.length; segs.push([ax, az, bx, bz, hw, sw]);
      const m = hw + sw + 1;
      for (let a = Math.floor((Math.min(ax, bx) - m) / CELL); a <= Math.floor((Math.max(ax, bx) + m) / CELL); a++)
        for (let b = Math.floor((Math.min(az, bz) - m) / CELL); b <= Math.floor((Math.max(az, bz) + m) / CELL); b++) {
          const k = key(a, b); let l = map.get(k); if (!l) map.set(k, (l = [])); l.push(id);
        }
    }
  }
  return (x, z) => {
    const h = Math.max(groundHeightNoDeck(x, z), LAND_H);
    const l = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    let top = 0.012;
    if (l) for (const id of l) {
      const s = segs[id];
      const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz;
      let t = l2 ? ((x - s[0]) * dx + (z - s[1]) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - (s[0] + dx * t), z - (s[1] + dz * t));
      if (d <= s[4]) { if (top < 0.11) top = 0.11; } else if (d <= s[4] + s[5]) { top = 0.18; break; }
    }
    return h + top;
  };
}
function makeEvidence() {
  const CELL = 60, map = new Map(), key = (i, j) => (i + 4096) * 8192 + (j + 4096);
  for (const r of PROPS_EVIDENCE) { const k = key(Math.floor(r[0] / CELL), Math.floor(r[1] / CELL)); let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(r); }
  return (x, z, R = 60) => {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); let best = null, bd = R * R;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const a = map.get(key(i, j)); if (!a) continue;
      for (const r of a) { const d = (r[0] - x) ** 2 + (r[1] - z) ** 2; if (d < bd) { bd = d; best = r; } }
    }
    return best;
  };
}
// Đợt 6 W6-D: BẰNG CHỨNG THEO VIEW (js/viewev.js — ảnh Street View thật đọc thành số) phủ lên dòng pano thô ở MỌI chỗ một view
// thấy điểm (≤ 40 m): mức xe máy/ô tô từ MẬT ĐỘ của nửa khung chứa điểm (xe máy ≥ 0,6/m → 3 · ≥ 0,25 → 2 · > 0,03 → 1 · còn 0;
// ô tô ≥ 0,1/m → 2 · > 0,02 → 1), cột/dây (dense_tangle hoặc many + ≥ 2 cột → búi 2 · có dây/cột → 1 · không dây không cột → 0),
// chợ (cảnh "market" hoặc ≥ 8 sạp → 3 · ≥ 3 → 2 · ≥ 1 → 1 · 0 → 0), quán ghế nhựa (bit 8) / ô dù (bit 1) / đông người (deco 2048:
// ≥ 10 người; ≤ 2 người → bỏ). Trả BẢN SAO (dòng gốc dùng chung giữa các ô). Không có view → dòng gốc y nguyên.
export const EV_BIKE_ROW = 0.5;   // xe máy thực đặt trên 1 m hàng kín (đo tools/qa/life_count.mjs — KNOWLEDGE §10 W6-D)
export const EV_CAR_K = 3.0;      // hệ số bù ô tô thực đặt ÷ mật độ ảnh
function withViewEvidence(base) {
  return (x, z, R = 60) => {
    const e = base(x, z, R);
    if (!e) return e;
    const L = evLife(x, z, 40), b = evDensity(x, z, EV_BIKE), c = evDensity(x, z, EV_CAR);
    if (!L && b < 0 && c < 0) return e;
    const r = e.slice();
    if (b >= 0) { r[2] = b >= 0.6 ? 3 : b >= 0.25 ? 2 : b > 0.03 ? 1 : 0; if (b < 0.25) r[8] &= ~16; }   // ảnh thưa xe → không dãy xe trưng bày
    if (c >= 0) r[3] = c >= 0.1 ? 2 : c > 0.02 ? 1 : 0;
    if (L) {
      r[4] = L.wires >= 3 || (L.wires === 2 && L.poles >= 2) ? 2 : L.wires >= 1 || L.poles > 0 ? 1 : 0;
      r[7] = L.scene === 8 || L.stalls >= 8 ? 3 : L.stalls >= 3 ? 2 : L.stalls >= 1 ? 1 : 0;
      // evLife trả TRUNG BÌNH TRỌNG SỐ (số thực, phản biện Đợt 6 W6D-EVLIFE) ⇒ "không ô dù" = umb < 0,5. spill 8 (dù/bàn ghế quán) +
      // 2048 (hiên quán) chỉ gỡ khi ảnh không ghế nhựa VÀ không ô dù (ô dù quán vẫn có thể có bàn ghế) — giữ có chủ đích (panel D3 bác)
      if (L.stools) r[8] |= 8; else if (L.umb < 0.5) r[8] &= ~(8 | 2048);
      if (L.umb >= 2) r[8] |= 1; else if (L.umb < 0.5) r[8] &= ~1;
      if (L.people >= 10) r[9] |= 2048; else if (L.people <= 2) r[9] &= ~2048;
    }
    return r;
  };
}
function makeCircleGrid(cell = 8, source = null) {
  const map = source ? new Map([...source].map(([key, rows]) => [key, rows.slice()])) : new Map(), key = (i, j) => (i + 8192) * 16384 + (j + 8192);
  return {
    snapshot() { return makeCircleGrid(cell, map); },
    add(x, z, r) {
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
        for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) {
          const k = key(i, j); let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(x, z, r);
        }
    },
    hit(x, z, pad = 0) {
      const a = map.get(key(Math.floor(x / cell), Math.floor(z / cell))); if (!a) return false;
      for (let i = 0; i < a.length; i += 3) { const r = a[i + 2] + pad; if ((a[i] - x) ** 2 + (a[i + 1] - z) ** 2 < r * r) return true; }
      return false;
    },
    // W3-E: có vòng tròn nào chạm HÌNH CHỮ NHẬT (tâm cx,cz; trục dọc u; nửa dài ha, nửa rộng hb)? — thân ô tô đỗ (hit() chỉ thử
    // 1 điểm: phản biện W3-E đo 25 xe đỗ trùm hàng chợ lấn lòng đường nằm cách tâm xe 1-2,5 m dọc thân)
    rectHit(cx, cz, ux, uz, ha, hb) {
      const R = Math.hypot(ha, hb);
      for (let i = Math.floor((cx - R) / cell); i <= Math.floor((cx + R) / cell); i++)
        for (let j = Math.floor((cz - R) / cell); j <= Math.floor((cz + R) / cell); j++) {
          const a = map.get(key(i, j)); if (!a) continue;
          for (let q = 0; q < a.length; q += 3) {
            const dx = a[q] - cx, dz = a[q + 1] - cz;
            const da = Math.max(0, Math.abs(dx * ux + dz * uz) - ha), db = Math.max(0, Math.abs(dz * ux - dx * uz) - hb);
            if (da * da + db * db < a[q + 2] * a[q + 2]) return true;
          }
        }
      return false;
    },
  };
}

// =====================================================================================================================
// 5. BỘ CULL RIÊNG: vành khuyên [rMin, rMax] quanh camera + bỏ instance SAU LƯNG camera (xa > 30 m), nén MỌI attribute
//    instanced (ma trận, màu, aWalk…). Nhịp 0,3 s theo đồng hồ thật; camera xoay > 25° hoặc dời > 20 m → cập nhật ngay.
// =====================================================================================================================
const CULL = [];
function cullRegister(mesh, rMin, rMax, keepBehind = 30) {
  mesh.userData.noCull = true;            // instcull.js bỏ qua (nó chỉ nén instanceMatrix/instanceColor)
  const n = mesh.count;
  const attrs = [{ a: mesh.instanceMatrix, size: 16 }];
  if (mesh.instanceColor) attrs.push({ a: mesh.instanceColor, size: 3 });
  for (const k in mesh.geometry.attributes) { const a = mesh.geometry.attributes[k]; if (a.isInstancedBufferAttribute) attrs.push({ a, size: a.itemSize }); }
  for (const t of attrs) t.src = new Float32Array(t.a.array);
  const px = new Float32Array(n), pz = new Float32Array(n), src = attrs[0].src;
  // bán kính bao của model sau scale lớn nhất (vũng sáng scale 12) + tâm cầu lệch gốc → cầu bao rẻ cho cullUpdate
  let sMax = 1, yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < n; i++) {
    const o = i * 16; px[i] = src[o + 12]; pz[i] = src[o + 14];
    const y = src[o + 13]; if (y < yMin) yMin = y; if (y > yMax) yMax = y;
    const s2 = Math.max(src[o] ** 2 + src[o + 1] ** 2 + src[o + 2] ** 2, src[o + 4] ** 2 + src[o + 5] ** 2 + src[o + 6] ** 2, src[o + 8] ** 2 + src[o + 9] ** 2 + src[o + 10] ** 2);
    if (s2 > sMax * sMax) sMax = Math.sqrt(s2);
  }
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const gs = mesh.geometry.boundingSphere, gR = sMax * (gs.center.length() + gs.radius);
  CULL.push({ mesh, attrs, px, pz, n, r0: rMin * rMin, r1: rMax * rMax, kb: keepBehind * keepBehind, last: -1, idx: new Int32Array(n).fill(-1), hidden: false, gR, yC: (yMin + yMax) / 2, yH: (yMax - yMin) / 2 });
}
const _fw = new THREE.Vector3();
let _cullAt = -1e9, _cx = 1e9, _cz = 1e9, _fx = 0, _fz = 1;
function cullUpdate(camera, force = false) {
  const now = performance.now();
  camera.getWorldDirection(_fw);
  let fl = Math.hypot(_fw.x, _fw.z); const fx = fl > 1e-3 ? _fw.x / fl : _fx, fz = fl > 1e-3 ? _fw.z / fl : _fz;
  const cx = camera.position.x, cz = camera.position.z;
  const turned = fx * _fx + fz * _fz < 0.9, moved = (cx - _cx) ** 2 + (cz - _cz) ** 2 > 400;
  // nhìn từ trên cao (aerial / camera chúc xuống) → không bỏ nửa sau
  const topDown = camera.isOrthographicCamera || _fw.y < -0.8;
  if (!force && !turned && !moved && now - _cullAt < 300) return false;
  _cullAt = now; _cx = cx; _cz = cz; _fx = fx; _fz = fz;
  for (const t of CULL) {
    const { mesh, attrs, px, pz, n, r0, r1, kb, idx } = t;
    let k = 0, lo = -1, hi = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const dx = px[i] - cx, dz = pz[i] - cz, d2 = dx * dx + dz * dz;
      if (d2 > r1 || d2 < r0) continue;
      if (t.streetMask?.[i]) continue;
      // sau lưng camera (góc > ~100°) và đủ xa → bỏ (camera xoay nhanh → cập nhật ngay ở khung kế)
      if (!topDown && d2 > kb && dx * fx + dz * fz < -0.18 * Math.sqrt(d2)) continue;
      const X = px[i], Z = pz[i];
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
      if (idx[k] !== i) {
        idx[k] = i; if (lo < 0) lo = k; hi = k + 1;
        // chép thủ công (subarray() cấp phát 1 view/instance/attribute → hàng chục nghìn object rác mỗi lượt)
        for (let a = 0; a < attrs.length; a++) {
          const at = attrs[a], s = at.size, dst = at.a.array, src = at.src;
          for (let j = 0, o = k * s, p = i * s; j < s; j++) dst[o + j] = src[p + j];
        }
      }
      k++;
    }
    if (lo >= 0 || k !== t.last) {
      mesh.count = k; t.last = k;
      // chỉ tải lên GPU đoạn ô [lo, hi) vừa đổi (phản biện: needsUpdate trơn tải lại TOÀN bộ ~1 MB của 15,9k xe xa mỗi
      // lần cull đổi). Ô ngoài đoạn giữ nguyên dữ liệu đã tải; chỉ giảm count thì không cần tải gì.
      if (lo >= 0) for (const at of attrs) { at.a.clearUpdateRanges(); at.a.addUpdateRange(lo * at.size, (hi - lo) * at.size); at.a.needsUpdate = true; }
      if (k > 0) {
        // cầu bao: tâm hộp toạ độ instance đã giữ, bán kính = xa nhất từ tâm (O(k) phép cộng/so sánh, không sqrt
        // từng instance) + bán kính model×scale — thay computeBoundingSphere (O(k) phép nhân ma trận + hợp cầu)
        if (!mesh.boundingSphere) mesh.boundingSphere = new THREE.Sphere();
        const bs = mesh.boundingSphere, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        let r2 = 0;
        for (let j = 0; j < k; j++) { const q = idx[j], dx = px[q] - mx, dz = pz[q] - mz, d2 = dx * dx + dz * dz; if (d2 > r2) r2 = d2; }
        bs.center.set(mx, t.yC, mz);
        bs.radius = Math.sqrt(r2 + t.yH * t.yH) + t.gR;
        if (t.hidden) { t.hidden = false; mesh.visible = true; }
      }
      else if (!t.hidden) { t.hidden = true; mesh.visible = false; }
    }
  }
  return true;
}

// =====================================================================================================================
// 6. buildProps
// =====================================================================================================================
// ctx: {
//   scene, LAND_H, ROADS_DT, groundHeightNoDeck, isWater, lakeSD,
//   sharedMats            — lampGlow (daynight điều khiển emissiveIntensity = đêm·1,6)
//   addCollider(x,z,r), colliders (mảng {x,z,r} đã có: cây/cột/… r ≤ 1 m dùng làm vật cản cho xe máy/cột)
//   updaters              — đẩy hàm (dt,time) cập nhật uPropTime
//   featuredClear         — FEATURED_CLEAR [[x,z,r],…] (lưới hoá 1 lần)
//   avoid(x,z)            — vùng cấm cứng (clearedZone, inSuperblock, …)
//   openSpace(x,z)        — không gian mở (công viên/quảng trường/kè): KHÔNG xe máy/đồ quán, VẪN cột điện/đèn/ô tô
//   gardens, square, lakeSD — vùng đèn gang cổ điển
//   footprints            — tuỳ chọn {D, grid} (buildings_data.decodeRB + makeFootprintGrid, đã đánh D.dead) để né nhà THẬT
//   nearPanoCam(x,z,r)    — né điểm camera pano
//   reserved              — [[x,z,r],…] cột đã có (băng rôn) để xe máy né
//   keepClear             — [[x,z,r],…] giữ trống đồ vỉa hè + ô tô (điểm hồi sinh)
//   surfaceY(x,z)         — tuỳ chọn: cao độ TUYỆT ĐỐI mặt đang vẽ (vỉa hè/nền/lòng) để chân prop chạm đất; thiếu →
//                           hằng LAND_H + SIDEWALK_TOP (đúng với vỉa hè WP6 roadnet). dot3 cũ: layRoadSurfaceY(...)
// }
// =====================================================================================================================
// 5b. GFX N4 — TÔNG MÀU CÂY CẢNH CẮT TỈA + THẢM CỎ DỰNG TAY CỦA world.js (không sửa world.js, không thêm mesh/draw call)
// =====================================================================================================================
// Kiểm toán đồ hoạ 18/11/2026: bóng cây cảnh quảng trường Nhà hát / đảo giao thông là Lambert MỘT màu xanh tươi (0x3d8a44) →
// đọc thành "bóng nhựa"; thảm cỏ nút cầu Hoàng Văn Thụ xanh nõn phẳng. buildProps chạy NGAY TRƯỚC lượt gộp tĩnh của world.js,
// và lượt gộp GIỮ attribute color có sẵn (chỉ bake material.color khi hình CHƯA có màu đỉnh) ⇒ ghi màu đỉnh loang lổ ở đây:
//   · khối lá: màu nền dịu × nhiễu theo VỊ TRÍ đỉnh (đỉnh trùng nhau cùng màu, không lộ cạnh) × lệch nhẹ theo từng tam giác
//     (búi lá) × tối dần xuống đáy khối (bóng tự che); ít đỉnh ngả vàng (lộc non);
//   · cỏ: nền ô liu + mảng cỏ khô (nhiễu giá trị 9 m, liên tục theo toạ độ thế giới) — giữ độ loang theo đỉnh sẵn có.
// Mesh lẻ không vào lượt gộp (vật liệu gốc không vertexColors) vẫn dịu nhờ đổi màu vật liệu dùng chung. Số tam giác không đổi.
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const l2s = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const LEAF_TONE = new Map([   // màu vật liệu gốc → nền sRGB mới
  [0x3d8a44, [0.285, 0.44, 0.21]],   // sharedMats.leafDark: bóng cây cảnh quảng trường/đảo giao thông, tàu cau hòn non bộ
  [0x3f7a3a, [0.275, 0.42, 0.21]],   // vòm cắt tỉa quanh tượng đài Lê Chân
  [0x4b6d2c, [0.27, 0.395, 0.185]],  // tùng xén tầng + bụi tròn đảo giao thông nút cầu HVT (hvt_island_topiary)
]);
const LAWN_TONE = { hvt_island_lawn: [0.315, 0.39, 0.215], rockery_mound: [0.325, 0.4, 0.22] }, LAWN_DRY = [0.46, 0.43, 0.25];
function valueNoise(x, z, cell, seed) {
  const fx = x / cell, fz = z / cell, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = hash3(ix, iz, seed), b = hash3(ix + 1, iz, seed), c = hash3(ix, iz + 1, seed), d = hash3(ix + 1, iz + 1, seed);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}
export function toneGreens(scene) {
  const leaf = [], lawn = [], foreign = new Set(), st = { leafMeshes: 0, leafVerts: 0, lawnMeshes: 0, lawnVerts: 0 };
  if (!scene || typeof scene.traverse !== 'function') return st;   // scene giả của test (chỉ có add) — không có gì để tông
  const toneOf = (m) => (m && !Array.isArray(m) && m.isMeshLambertMaterial && !m.map && !m.vertexColors ? LEAF_TONE.get(m.color.getHex()) : undefined);
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return;
    if (LAWN_TONE[o.name]) { lawn.push(o); return; }
    if (toneOf(o.material)) leaf.push(o); else foreign.add(o.geometry);
  });
  const done = new Map(), mats = new Set();
  for (const o of leaf) {
    const base = toneOf(o.material), src = o.geometry;
    mats.add(o.material);
    if (foreign.has(src) || src.attributes.color) continue;   // hình dùng chung với vật liệu khác / đã có màu đỉnh: để nguyên
    let g = done.get(src);
    if (!g) {
      g = src.index ? src.toNonIndexed() : src;
      const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
      let y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < n; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const hy = Math.max(1e-3, y1 - y0);
      for (let i = 0; i < n; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = (i / 3) | 0;
        const n1 = hash3(x * 1.7 + y * 3.1, z * 1.7 - y * 2.3, 191), n2 = hash3(x * 2.3 - y * 1.9, z * 2.3 + y * 2.7, 192);
        const t = Math.min(1, (y - y0) / hy), ao = 0.7 + 0.3 * t * t * (3 - 2 * t);
        const k = (0.76 + 0.42 * n1) * (0.9 + 0.2 * hash3(f, f * 0.37, 193)) * ao, yel = n2 > 0.8 ? (n2 - 0.8) * 0.5 : 0;
        col[i * 3] = s2l(Math.min(1, (base[0] + yel) * k)); col[i * 3 + 1] = s2l(Math.min(1, (base[1] + yel * 0.6) * k)); col[i * 3 + 2] = s2l(Math.min(1, (base[2] - yel * 0.2) * k));
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      done.set(src, g); st.leafVerts += n;
    }
    if (g !== src) o.geometry = g;
    st.leafMeshes++;
  }
  for (const g of done.keys()) if (done.get(g) !== g) g.dispose();
  for (const m of mats) { const b = LEAF_TONE.get(m.color.getHex()); if (b) m.color.setRGB(b[0] * 0.92, b[1] * 0.92, b[2] * 0.92, THREE.SRGBColorSpace); }
  for (const o of lawn) {
    const g = o.geometry, p = g.attributes.position, n = p.count, base = LAWN_TONE[o.name];
    if (g.userData.n4Tone) continue;   // gọi lại không chồng tông
    g.userData.n4Tone = true;
    let c = g.attributes.color;
    const had = !!c;
    if (!c) { c = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('color', c); }
    o.updateMatrixWorld(true);
    const e = o.matrixWorld.elements;
    for (let i = 0; i < n; i++) {
      const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i), x = e[0] * lx + e[4] * ly + e[8] * lz + e[12], z = e[2] * lx + e[6] * ly + e[10] * lz + e[14];
      // độ loang theo đỉnh: giữ của world.js nếu có (kênh G sRGB ÷ 0,47 → 0,82..1,08), không thì hash theo vị trí
      const t0 = had ? l2s(c.getY(i)) / 0.47 : 0.84 + 0.24 * hash3(x, z, 194);
      const t = 0.88 + (Math.min(1.1, Math.max(0.8, t0)) - 0.82) * 0.92;
      const dry = Math.min(0.4, Math.max(0, (valueNoise(x, z, 9, 195) - 0.58) * 2.2)) * (0.6 + 0.4 * valueNoise(x, z, 2.3, 196));
      c.setXYZ(i, s2l((base[0] + (LAWN_DRY[0] - base[0]) * dry) * t), s2l((base[1] + (LAWN_DRY[1] - base[1]) * dry) * t), s2l((base[2] + (LAWN_DRY[2] - base[2]) * dry) * t));
    }
    c.needsUpdate = true; st.lawnMeshes++; st.lawnVerts += n;
  }
  return st;
}

export function buildProps(ctx) {
  const T0 = performance.now();
  const { scene, LAND_H, ROADS_DT, groundHeightNoDeck, isWater, lakeSD } = ctx;
  const greenTone = toneGreens(scene);   // GFX N4: trước lượt gộp tĩnh của world.js (xem 5b)
  const R_MAX = ctx.radius || 1600;
  // W3-E: pedsMarket = ngân sách RIÊNG người chợ (bán ngồi ghế đẩu/khách đứng trước sạp — chỉ trong ô chợ, xa > 60 m là LOD
  // 0,24k); peds giữ như dot3 cho người đi bộ + đứng/ngồi quán
  const BUDGET = {
    bikes: LITE ? 8000 : 30000, cars: LITE ? 1400 : 3600, peds: LITE ? 450 : 1100, pedsMarket: LITE ? 500 : 1800,   // Đ3-W5-C: 350/1100 → 500/1800 (chợ mức 3 dày hơn: ~2,9k ứng viên, bản cũ giữ ~38%)
    pedsSpill: LITE ? 120 : 380,   // Đ3-W5-C: 90/220 → 120/380 (+ khách hiên quán)
    // Đ3-W5-C: + khách ngồi HIÊN QUÁN (nhóm sp) và CỤM NGƯỜI đứng/ngồi trước nhà (nhóm cl — ngân sách riêng, không ăn người đi bộ)
    pedsCluster: LITE ? 160 : 520,
  };
  const stats = { cells: 0, valid: 0 };
  const rej = { far: 0, junction: 0, notFlat: 0, featured: 0, building: 0, lake: 0, verge: 0 };
  const vergeAt = typeof ctx.vergeAt === 'function' ? ctx.vergeAt : null;   // Đ3-W5 r2: lề bãi đỗ dải bờ (riverbank.js)
  stats.reject = rej;
  const roadIdx = makeRoadIndex(ROADS_DT, ROAD_HW, SIDEWALK_W);
  const evAt = HAS_VIEW_EV ? withViewEvidence(makeEvidence()) : makeEvidence();
  // FEATURED_CLEAR → lưới (1.687 vòng tròn quét tuyến tính từng là điểm nóng). Vòng FC là vùng cấm NHÀ infill (bán kính
  // = khối nhà + lề rộng, phủ cả vỉa hè trước mặt) → với đồ vỉa hè chỉ lấy LÕI 60% bán kính (đo: dùng nguyên vòng
  // loại 7.749/48k ô mặt phố — cả dãy vỉa hè trước công trình dựng tay mất xe máy).
  const fcGrid = makeCircleGrid(16);
  for (const f of ctx.featuredClear || []) fcGrid.add(f[0], f[1], f[2] * 0.6);
  // vùng giữ chỗ (claims.js: địa danh/khuôn viên/ô dựng tay giữ lại — WP2/WP3 đăng ký) → không đặt đồ vỉa hè bên trong
  const CLAIM_KINDS = ['landmark', 'civic', 'cell', 'plaza', 'park', 'water'];
  // vật cản nhỏ đã có (thân cây, cột, trụ …) — để cột điện/xe máy không đè lên
  const obst = makeCircleGrid(8);
  for (const c of ctx.colliders || []) if (c.r <= 1.0) obst.add(c.x, c.z, c.r);
  for (const r of ctx.reserved || []) obst.add(r[0], r[1], r[2]);
  // footprint nhà THẬT (RB01): ưu tiên bản WP2 truyền vào (đã đánh D.dead theo claims); không có → tự giải mã (~12 ms)
  let fp = ctx.footprints || null;
  if (!fp && ctx.useRealFootprints !== false) fp = { D: rbData(), grid: rbGrid() };
  const inBuilding = fp ? (x, z) => fp.grid.at(x, z) >= 0 : () => false;
  const flat = (x, z) => Math.abs(groundHeightNoDeck(x, z) - LAND_H) < 0.35 && !isWater(x, z);
  const panoNear = ctx.nearPanoCam || (() => false);
  const openSpace = ctx.openSpace || (() => false);
  // W3-E: KHÔNG GIAN MỞ THẬT (claim park/plaza của world.js + kè hồ Tam Bạc 16 m). `openSpace` của world.js còn gồm các vùng
  // "cấm nhà infill" CÓ nhà thật (Z-TTB1/2/3 phố công sở/bệnh viện/nút Nguyễn Tri Phương, siêu khối Hải quân, chợ Nguyễn
  // Khuyến…) → dùng nó cho luật ô tô/chợ/dây điện W3-E thì xoá sạch ô tô đỗ 2 bên pano_395 (ảnh thật kín xe) và chợ.
  // lakeSD (đa giác hồ Tam Bạc, khoảng cách CÓ DẤU chính xác) là truy vấn đắt nhất của props (hồ sơ CPU node: ~115 ms tự thân).
  // `lakeLess(x,z,R)` ≡ lakeSD(x,z) < R nhưng chặn nhanh bằng lưới 8 m nhớ giá trị ở TÂM ô: khoảng cách 1-Lipschitz →
  // |sd(p) − sd(tâm)| ≤ 4√2 = 5,66 m → chỉ tính chính xác khi tâm ô gần ngưỡng (kết quả y hệt, đã so chữ ký đặt chỗ)
  const _lk = new Map();
  const lakeLess = (x, z, R) => {
    const i = Math.floor(x / 8), j = Math.floor(z / 8), k = (i + 4096) * 8192 + j + 4096;
    let c = _lk.get(k); if (c === undefined) { c = lakeSD(i * 8 + 4, j * 8 + 4); _lk.set(k, c); }
    if (c - 5.66 >= R) return false; if (c + 5.66 < R) return true;
    return lakeSD(x, z) < R;
  };
  // + MẶT NƯỚC bất kỳ (isWater: hồ Sen/sông/kênh ngoài đa giác hồ Tam Bạc của lakeSD) — phố kè nhìn ra nước = promenade,
  //   không đỗ ô tô/bày chợ phía đó (AUDIT3 PARKVEH 322: xe đỗ sát lan can kè hồ; ảnh thật trống) — gọi SAU 2 kiểm rẻ
  const openReal = (x, z) => !!claimAt(x, z, ['park', 'plaza']) || lakeLess(x, z, 16) || isWater(x, z);
  // bên phố nhìn ra công viên/quảng trường: từ điểm (px,pz) trên vỉa dò theo pháp tuyến ra phía nhà (nx,nz) tới +18 m — đa giác
  // công viên OSM thường lùi sau dải cỏ/hàng rào (542: claim cách bó vỉa ~16 m); DỪNG khi gặp nhà thật (có dãy nhà đứng trước
  // thì bên này là phố, công viên phía sau không tính)
  const parkBehind = (px, pz, nx, nz, d0 = 0) => {
    if (d0 && openReal(px, pz)) return true;   // chính điểm trên vỉa
    for (const d of [0, 2, 6, 10, 14, 18]) { const ox = px + nx * (d0 + d), oz = pz + nz * (d0 + d); if (d && inBuilding(ox, oz)) return false; if (openReal(ox, oz)) return true; }
    return false;
  };
  const avoid = (x, z) => !!gateClearanceAt(x, z, .35) || !!bridgeClearanceAt(x, z, .35) || !!ctx.avoid?.(x, z); // HVT1
  // vùng giữ trống cho đồ vỉa hè + ô tô (điểm hồi sinh người chơi: khung hình đầu tiên không bị xe đỗ che) — [[x,z,r],…]
  const keepClear = ctx.keepClear || [];
  const clearAt = (x, z) => { for (const c of keepClear) if ((x - c[0]) ** 2 + (z - c[1]) ** 2 < c[2] * c[2]) return true; return false; };
  const yWalk = LAND_H + SIDEWALK_TOP, yRoad = LAND_H + ROAD_TOP;
  // cao độ chân prop vỉa hè: theo MẶT ĐANG VẼ (ctx.surfaceY) — gán it.y cho từng instance (cột: ngay sau 6.2 vì dây điện
  // neo theo đỉnh cột; còn lại: lượt cuối trước 6.8). Ô tô giữ yRoad (lòng nhựa); phố r: nghiêng theo mặt phía lề.
  const surfY = typeof ctx.surfaceY === 'function' ? ctx.surfaceY : null;
  const yAt = surfY ? (x, z) => surfY(x, z) : () => yWalk;
  const groundAll = (lists) => { for (const L of lists) for (const it of L) if (typeof it.y !== 'number') it.y = yAt(it.x, it.z); };

  // ---------------------------------------------------------------------------------------------------------------
  // 6.1 LẤY MẪU MẶT PHỐ: mỗi (đường, đoạn, bên) → các Ô 3 m dọc vỉa hè, có cờ hợp lệ + mức bằng chứng
  // ---------------------------------------------------------------------------------------------------------------
  const CELL = 3;
  const sides = [];   // {ri, si, c, side, ax, az, ux, uz, nx, nz, L, n, ok:Uint8Array, occ:Uint8Array, ev:[]}
  for (let ri = 0; ri < ROADS_DT.length; ri++) {
    const r = ROADS_DT[ri];
    if (r.c !== 'p' && r.c !== 's' && r.c !== 't' && r.c !== 'r') continue;
    const pk = parkingLine(r);
    for (let si = 0; si < r.pts.length - 1; si++) {
      const [ax, az] = r.pts[si], [bx, bz] = r.pts[si + 1];
      const L = Math.hypot(bx - ax, bz - az); if (L < 4) continue;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (Math.hypot(mx, mz) - L / 2 > R_MAX) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      const n = Math.floor(L / CELL);
      let pairS = null;   // W3-E r2: S.opp = bên kia của CÙNG đoạn (cùng ax/ux/off/n, pháp tuyến ngược) — tuyến cột đổi bên
      for (const side of [1, -1]) {
        // pháp tuyến hướng RA vỉa hè bên này: side·(uz, −ux)
        const nx = side * uz, nz = -side * ux;
        // rj[k]: lý do loại ô (QA qua window.__hpProps.sides): 1 xa · 2 giao lộ · 3 dốc/nước · 4 công trình/claim · 5 nhà thật · 6 kè hồ · 7 lề bãi đỗ hẹp
        const S = { ri, si, c: r.c, w: r.w, sw: r.sw, side, ax, az, ux, uz, nx, nz, L, n, ok: new Uint8Array(n), occ: new Uint8Array(n), rj: new Uint8Array(n), ev: new Array(n) };
        const off = (L - n * CELL) / 2;
        // Đ3-W5 r2: LỀ BÃI ĐỖ trước lan can dải bờ (riverbank STRIP_VERGE, pano_336) — bên phố có lề → vỉa của BÊN NÀY rộng
        // thêm bề lề (dải đỗ xe lùi ra lề); ô nào lề tại dải đỗ < 3 m (quãng vuốt) → bỏ ô (xe không chồm lên/qua lan can)
        let vS = 0, pkS = pk;
        if (vergeAt) {
          const lv = roadHW(r) + sidewalkW(r) + 1.0;
          for (let k = 0; k < n; k++) { const s = off + (k + 0.5) * CELL; vS = Math.max(vS, vergeAt(ax + ux * s + nx * lv, az + uz * s + nz * lv)); }
          if (vS > 0) { S.sw = sidewalkW(r) + vS; S.verge = vS; pkS = parkingLine(S); stats.vergeSides = (stats.vergeSides || 0) + 1; }
        }
        for (let k = 0; k < n; k++) {
          const s = off + (k + 0.5) * CELL;
          const x = ax + ux * s + nx * pkS, z = az + uz * s + nz * pkS;
          stats.cells++;
          if (vS > 0 && vergeAt(x, z) < 3) { rej.verge++; S.rj[k] = 7; continue; }
          if (x * x + z * z > R_MAX * R_MAX) { rej.far++; S.rj[k] = 1; continue; }
          if (roadIdx.blocked(x, z, ri, si)) { rej.junction++; S.rj[k] = 2; continue; }
          if (!flat(x, z)) { rej.notFlat++; S.rj[k] = 3; continue; }
          if (fcGrid.hit(x, z) || avoid(x, z) || clearAt(x, z) || claimAt(x, z, CLAIM_KINDS)) { rej.featured++; S.rj[k] = 4; continue; }
          if (inBuilding(x, z)) { rej.building++; S.rj[k] = 5; continue; }
          if (lakeLess(x, z, 14)) { rej.lake++; S.rj[k] = 6; continue; }   // kè hồ Tam Bạc có đồ riêng (lan can/ghế/đèn đôi)
          S.ok[k] = 1; stats.valid++;
          S.ev[k] = evAt(x, z);
        }
        S.off = off;
        if (pairS) { S.opp = pairS; pairS.opp = S; } else pairS = S;
        sides.push(S);
      }
    }
  }
  const cellPos = (S, k, lat, along = 0) => {
    const s = S.off + (k + 0.5) * CELL + along;
    return [S.ax + S.ux * s + S.nx * lat, S.az + S.uz * s + S.nz * lat];
  };
  // mức mặc định khi không có pano gần: lõi phố cổ dày hơn ngoại vi
  const defLevel = (x, z) => { const r = Math.hypot(x, z); return r < 700 ? 2 : r < 1150 ? 1 : 1; };
  const OCC_POLE = 1, OCC_SHOP = 2, OCC_BIKE = 4, OCC_PED = 8, OCC_CAR = 16, OCC_MKT = 32;
  // MẶT CẮT CỦA MỘT BÊN PHỐ S — MỘT chỗ cho mọi phần W3-E (chợ/hàng hè/quán/xe máy/ô tô/xe khách/kiốt): mọi chỗ gọi XS(S)
  // (KHÔNG XS(S.c)), nhớ trên S (bề rộng của bên phố không đổi). Hợp nhất W3-A (bề rộng RIÊNG từng way: S.w/S.sw, xsection
  // nhận object {c,w?,sw?}): chỉ đổi THÂN hàm này thành curbLine(S)/sidewalkW(S)/parkingLine(S)/furnitureLine(S)/
  // facadeLine(S) — mọi hunk xung đột props.js khác lấy bản W3-E. (xsection dot3 coi object là cấp 'r' → giữ S.c ở đây.)
  // tích hợp W3: thân hàm đã đổi sang bề rộng RIÊNG way (S mang w/sw từ ROADS_DT — W3-A; thiếu → theo cấp như cũ)
  const XS = (S) => S.xs || (S.xs = { hw: roadHW(S), sw: sidewalkW(S), curb: curbLine(S), park: parkingLine(S), furn: furnitureLine(S), fac: facadeLine(S) });
  // W3-E: phân loại ô (mức chợ S.mk, sân trước công trình S.fore) — trước mọi đồ hè (js/streetlife.js)
  const slStats = newStreetLifeStats();
  const bikeDisplay = [];
  const SL = {
    sides, CELL, cellPos, hash3, evAt, inBuilding, obst, flat, roadIdx, nearPano, onCarriage, onCarriageFast, openReal, parkBehind, claimAt, XS,
    OCC: { POLE: OCC_POLE, SHOP: OCC_SHOP, BIKE: OCC_BIKE, PED: OCC_PED, CAR: OCC_CAR, MKT: OCC_MKT }, addCollider: ctx.addCollider, R_MAX,
    SHOP_SIGNS, MARKETS: PROPS_MARKETS, evidence: PROPS_EVIDENCE, st: slStats, LITE, ROADS_DT,
    bldFloors: fp ? (x, z) => { const b = fp.grid.at(x, z); return b >= 0 ? fp.D.floors[b] : 0; } : null,   // Đ3-W5-C (dây leo theo số tầng)
    featured: (x, z) => fcGrid.hit(x, z) || avoid(x, z) || clearAt(x, z),   // vòng giữ trống địa danh/công trình (lọc lấy mẫu ô 6.1)
  };
  marketLevels(SL);

  // ---------------------------------------------------------------------------------------------------------------
  // 6.2 CỘT ĐIỆN + ĐÈN: tuyến cột điện 1 bên/đường (bên theo hash), đèn cao áp bên kia (p/s) — dây theo từng nhịp
  // ---------------------------------------------------------------------------------------------------------------
  const poleI = [], poleLampI = [], trafoI = [], cobraI = [], glassI = [], ornI = [], cabI = [], flagI = [];
  const spans = [];   // [poleA, poleB, tangle, side-info]
  // W3-E: loại đèn gang theo vùng — 5 cầu quanh quảng trường Nhà hát, 2 cầu ven hồ (ảnh pano 005/198/294: đèn đôi), 3 cầu
  // vườn hoa / pano nói "đèn cổ điển"; 0 = không phải vùng đèn gang
  const ornateZone = (x, z, e) => {
    if (ctx.square && Math.hypot(x - ctx.square[0], z - ctx.square[1]) < 95) return 5;
    if (lakeLess(x, z, 34)) return 2;
    for (const g of ctx.gardens || []) if (Math.abs(x - g.x) < g.w / 2 + 22 && Math.abs(z - g.z) < g.d / 2 + 22) return 3;
    return e && e[5] === 2 ? 3 : 0;
  };
  // gom đoạn theo đường để đi liên tục dọc tuyến (khoảng cách cột tính theo chiều dài cung)
  const byRoad = new Map();
  for (const S of sides) { const k = S.ri * 2 + (S.side > 0 ? 1 : 0); let a = byRoad.get(k); if (!a) byRoad.set(k, (a = [])); a.push(S); }
  for (const a of byRoad.values()) a.sort((p, q) => p.si - q.si);
  for (let ri = 0; ri < ROADS_DT.length; ri++) {
    const r = ROADS_DT[ri]; if (r.c !== 'p' && r.c !== 's' && r.c !== 't' && r.c !== 'r') continue;
    const p0 = r.pts[0];
    const hs = hash3(p0[0], p0[1], 11);
    const powerSide = hs < 0.5 ? 1 : -1;
    const fl = furnitureLine(r);
    // ---- tuyến cột điện ----
    {
      // vị trí cột ở mốc acc của bên Sx (dải cột furnitureLine) — null nếu không đặt được
      // W3-E r2: cột sát camera pano (< 3,6 m, W2-A) giờ DỊCH dọc ±2/±4 m thay vì bỏ — bỏ cột = mất CẢ 2 nhịp dây kề đúng chỗ
      // camera đứng (pano_092 Hạ Lý: ảnh thật búi dây dày, game trống 50 m quanh camera)
      const tryPole = (Sx, acc) => {
        const fl = XS(Sx).furn;   // dải cột (mặt cắt của bên phố — hợp đồng XS(S))
        let x = Sx.ax + Sx.ux * acc + Sx.nx * fl, z = Sx.az + Sx.uz * acc + Sx.nz * fl;
        if (!(Sx.n > 0 && x * x + z * z < R_MAX * R_MAX && !roadIdx.blocked(x, z, ri, Sx.si, 0.3) && flat(x, z) && !avoid(x, z) && !inBuilding(x, z))) return null;
        const x0 = x, z0 = z;
        for (const sh of [0, 2, -2, 4, -4]) {
          x = x0 + Sx.ux * sh; z = z0 + Sx.uz * sh;
          // cột DỊCH phải cách MỌI camera pano ≥ 6 m (dịch để giữ nhịp dây, không để dựng cột lù lù 3,6-4 m trước ống kính —
          // bản đầu: cột ≤ 4,5 m quanh 551 camera 10 → 20, pano_060 cột to choán 2 hướng)
          if (sh && (roadIdx.blocked(x, z, ri, Sx.si, 0.3) || !flat(x, z) || avoid(x, z) || inBuilding(x, z) || nearPano(x, z, 6))) continue;
          if (panoNear(x, z, 3)) continue;
          if (obst.hit(x, z, 0.35)) {               // né thân cây/trụ có sẵn: dịch dọc ±1,5 m
            let moved = false;
            for (const dd of [1.5, -1.5, 3, -3]) { const x2 = x + Sx.ux * dd, z2 = z + Sx.uz * dd; if (!obst.hit(x2, z2, 0.35)) { x = x2; z = z2; moved = true; break; } }
            if (!moved) { if (sh) continue; return null; }
          }
          if (clearDisc(x, z, 0.3, 3.3)) return [x, z];   // W2-A: chân cột trên nhựa (khe đường đôi/nút giao) hoặc < 3,6 m camera pano
          if (!nearPano(x, z, 4)) return null;            // hỏng vì nhựa (không phải camera) → như cũ: bỏ
        }
        return null;
      };
      // mặt phố trống: không nhà thật trong 20 m sau mặt tiền (dò 3 điểm dọc ±4 m × 6 độ sâu)
      const bareFront = (Sx, acc) => {
        for (const da of [-4, 0, 4]) for (const d of [0.8, 3, 6, 10, 15, 20]) {
          const t = acc + da, q = XS(Sx).fac + d;
          if (inBuilding(Sx.ax + Sx.ux * t + Sx.nx * q, Sx.az + Sx.uz * t + Sx.nz * q)) return false;
        }
        return true;
      };
      const openPole = (Sx, p) => parkBehind(p[0], p[1], Sx.nx, Sx.nz, XS(Sx).fac - XS(Sx).furn);   // công viên/quảng trường/nước sau mặt tiền
      const list = byRoad.get(ri * 2 + (powerSide > 0 ? 1 : 0)) || [];
      let acc = 6 + hash3(p0[0], p0[1], 12) * 20, prev = null, prevSeg = -9, stepNext = 31, swapped = false, placeFail = false;
      for (const S of list) {
        if (S.si !== prevSeg + 1) { prev = null; swapped = false; placeFail = false; }
        prevSeg = S.si;
        for (; acc < S.L; acc += stepNext) {
          // khoảng cột: 31-40 m; W3-E: phố cũ chằng chịt dây (lõi ≤ 900 m, phố t/r, pano búi dây hoặc không có pano trong
          // lõi 700 m) → 23-29 m (ảnh pano: cột dày, búi cáp ~25 m/cột ở Hạ Lý/Lý Thường Kiệt/Cát Cụt)
          {
            const ex = S.ax + S.ux * acc, ez = S.az + S.uz * acc, rr = Math.hypot(ex, ez), e0 = evAt(ex, ez);
            const old = (r.c === 't' || r.c === 'r') && rr < 900 && (e0 ? e0[4] === 2 : rr < 700);
            stepNext = old ? 23 + hash3(ex, ez, 13) * 6 : 31 + hash3(S.ax + acc, S.az, 13) * 9;
          }
          const k = Math.min(S.n - 1, Math.max(0, Math.floor((acc - S.off) / CELL)));
          // W3-E r2: tuyến cột KHÔNG chạy dọc mặt phố TRỐNG (không nhà thật 20 m sau mặt tiền — bareFront) nhất là khi phía
          // đó là công viên/quảng trường/mặt nước (pano_363: lưới dây dọc vỉa phía vườn hoa ĐBP mà ảnh thật trống; dây thật ở
          // dãy nhà bên kia, h270) → tuyến sang bên NHÀ đối diện của cùng đoạn (cột điện để kéo dây vào nhà) và Ở LẠI bên đó
          // (trễ — không zic-zắc qua phố mỗi nhịp) tới khi bên đó lại trống. Không bên nào có nhà: phía công viên/nước → bỏ
          // cột (đường xuyên công viên); chỉ trống (bãi đất, khuôn viên lùi sâu) → giữ như cũ. "Công viên" = trống VÀ claim
          // park/plaza/nước sau mặt tiền (claim tròn thô như hành lang Quán Hoa/chợ Cột Đèn phủ cả dãy nhà → có nhà thì không tính)
          let Sp = swapped && S.opp ? S.opp : S, pos = tryPole(Sp, acc), cut = false;
          // bên đã đổi không đặt được cột (cây/vật cản/khe đường đôi suốt dãy) → về bên gốc nếu được (không kẹt cả tuyến)
          if (!pos && Sp !== S) { const pb = tryPole(S, acc); if (pb && !(bareFront(S, acc) && openPole(S, pb))) { pos = pb; Sp = S; swapped = false; } }
          if (pos && bareFront(Sp, acc)) {
            const openA = openPole(Sp, pos);
            const Sb = Sp === S ? S.opp : S, p2 = Sb ? tryPole(Sb, acc) : null, bareB = p2 ? bareFront(Sb, acc) : true;
            if (p2 && (!bareB || (openA && !openPole(Sb, p2)))) { pos = p2; Sp = Sb; swapped = !swapped; slStats.poleSwap = (slStats.poleSwap || 0) + 1; }
            else if (openA) { const ep = evAt(pos[0], pos[1]); if (!(ep && ep[4] === 2)) { pos = null; cut = true; slStats.poleOpen = (slStats.poleOpen || 0) + 1; } }   // pano "búi dây dày" giữ cột
          }
          // không đặt được cột ở mốc này (nút giao + camera pano cả 2 bên, nhà…) → GIỮ nhịp trước: dây vắt qua tới cột kế
          // (≤ 60 m, 1 mốc hỏng — dot3 cách cột 31-40 m vô tình vắt qua nút giao Hạ Lý ở pano_092; khoảng 23-29 m của W3-E
          // rơi đúng nút giao → hở 53 m không dây ngay camera). Bỏ do bằng chứng/công viên → cắt tuyến như cũ
          if (!pos && !cut && !placeFail && prev) { placeFail = true; continue; }
          let ok = !!pos;
          const x = pos ? pos[0] : 0, z = pos ? pos[1] : 0;
          const e = ok ? evAt(x, z) : null;
          if (ok && e && e[4] === 0) ok = false;                         // pano nói không có cột điện
          if (ok && !e && r.c === 'p' && hash3(x, z, 14) < 0.5) ok = false; // đại lộ: phần lớn đã hạ ngầm
          if (!ok) { prev = null; placeFail = false; continue; }
          const heading = headX(-Sp.nx, -Sp.nz);         // local +X → lòng đường (= −n)
          const tangle = e ? e[4] : (Math.hypot(x, z) < 900 ? 2 : 1);
          const hT = hash3(x, z, 15);
          let kind = 0;
          if (hT < 0.07 || (e && (e[6] & 16) && hT < 0.16)) kind = 2;      // trạm biến áp treo
          else if ((r.c === 't' || r.c === 'r') && hash3(x, z, 16) < (r.c === 'r' ? POLE_LAMP_SHARE.r : POLE_LAMP_SHARE.t)) kind = 1;   // đèn trên cột điện (N5: phố r 0,5 → 0,92 — phố dân cư chỉ có đèn này)
          const P = { x, z, heading, kind, tangle, S: Sp, c: r.c, e4: e ? e[4] : -1 };
          (kind === 2 ? trafoI : kind === 1 ? poleLampI : poleI).push(P);
          if (kind === 1) glassI.push({ x, z, heading, rx: -Sp.nx, rz: -Sp.nz, reach: POLE_LAMP_ARM.reach });
          ctx.addCollider(x, z, kind === 2 ? 0.45 : 0.22);
          obst.add(x, z, kind === 2 ? 1.2 : 0.3);
          if (kind === 2 && hash3(x, z, 17) < 0.5) {
            const cx2 = x - Sp.nx * 0.9 + S.ux * 1.6, cz2 = z - Sp.nz * 0.9 + S.uz * 1.6;
            if (!inBuilding(cx2, cz2)) { cabI.push({ x: cx2, z: cz2, heading, col: 0xcfcab9 }); obst.add(cx2, cz2, 0.6); }
          }
          // nhịp dây: không giăng qua nút giao ĐẠI LỘ (nửa lòng ≥ 6 m — p; W3-A: way rộng ≥ 12 m) hay khoảng mở công viên/
          // quảng trường/nước ở GIỮA nhịp. Phản biện r2: ngưỡng 4 m (mọi phố t/s) + openReal ở 3 điểm từng xoá lưới dây
          // THẬT qua nút phố cũ (457 h270, 469 h0) — dây thật vắt qua nút giao phố t/s
          if (prev && Math.hypot(prev.x - x, prev.z - z) < (placeFail ? 60 : 52)) {
            let clearSpan = !openReal((prev.x + x) / 2, (prev.z + z) / 2);
            for (const f of [0.25, 0.5, 0.75]) if (clearSpan && roadIdx.wideAt(prev.x + (x - prev.x) * f, prev.z + (z - prev.z) * f, ri, 6)) clearSpan = false;
            if (clearSpan) spans.push([prev, P]);
          }
          prev = P; placeFail = false;
          if (Sp.n) Sp.occ[k] |= OCC_POLE;
        }
        acc -= S.L;
      }
    }
    // ---- đèn cao áp thép (p/s/t), đèn gang ở vùng vườn hoa/hồ/quảng trường ----
    if (r.c === 'p' || r.c === 's' || r.c === 't') {
      const lampSides = r.c === 'p' ? [1, -1] : [-powerSide];
      for (const side of lampSides) {
        const list = byRoad.get(ri * 2 + (side > 0 ? 1 : 0)) || [];
        let acc = 10 + hash3(p0[0], p0[1], 21 + side) * 22 + (side < 0 && r.c === 'p' ? 17 : 0);
        for (const S of list) {
          const step = r.c === 't' ? 36 : 33;
          for (; acc < S.L; acc += step) {
            const x0 = S.ax + S.ux * acc, z0 = S.az + S.uz * acc;
            let x = x0 + S.nx * fl, z = z0 + S.nz * fl;
            if (x * x + z * z > R_MAX * R_MAX) continue;
            if (roadIdx.blocked(x, z, ri, S.si, 0.3) || !flat(x, z) || panoNear(x, z, 3) || avoid(x, z) || inBuilding(x, z)) continue;
            if (lakeLess(x, z, 22)) continue;          // kè hồ: đèn đôi riêng của promenade
            const e = evAt(x, z);
            const orn = ornateZone(x, z, e);
            if (!orn && e && !(e[5] & 1) && r.c === 't' && hash3(x, z, 22) < 0.5) continue; // phố t không thấy đèn → thưa
            if (obst.hit(x, z, 0.4)) {
              let moved = false;
              for (const dd of [1.6, -1.6, 3.2, -3.2]) { const x2 = x + S.ux * dd, z2 = z + S.uz * dd; if (!obst.hit(x2, z2, 0.4)) { x = x2; z = z2; moved = true; break; } }
              if (!moved) continue;
            }
            if (!clearDisc(x, z, 0.3, 3.3)) continue;   // W2-A: chân đèn (đĩa 0,3 m — mép nhựa đã vẽ) trên nhựa hoặc sát camera pano
            const heading = headX(-S.nx, -S.nz);
            if (orn) {
              ornI.push({ x, z, heading: headZ(S.ux, S.uz), globes: orn });
              ctx.addCollider(x, z, 0.35); obst.add(x, z, 0.5);
            } else {
              cobraI.push({ x, z, heading, rx: -S.nx, rz: -S.nz, c: r.c });
              glassI.push({ x, z, heading, rx: -S.nx, rz: -S.nz, reach: LAMP_REACH });
              ctx.addCollider(x, z, 0.2); obst.add(x, z, 0.32);
              // cờ đỏ sao vàng treo cột đèn các đại lộ (thay cột cờ rời cũ đứng giữa vỉa hè)
              if (r.c === 'p' && Math.hypot(x, z) < 1300) flagI.push({ x, z, heading: headX(S.ux, S.uz) });
            }
            const k = Math.floor((acc - S.off) / CELL); if (k >= 0 && k < S.n) S.occ[k] |= OCC_POLE;
          }
          acc -= S.L;
        }
      }
    }
  }
  // cột băng rôn / vật cản có sẵn: đánh dấu ô
  const markObstCells = () => {
    for (const S of sides) for (let k = 0; k < S.n; k++) {
      if (!S.ok[k]) continue;
      const [x, z] = cellPos(S, k, parkingLine(S));
      if (obst.hit(x, z, 0.3)) S.occ[k] |= OCC_POLE;
    }
  };
  markObstCells();
  // W3-E: TRẠM BIẾN ÁP KIỐT dưới đất (hộp tôn 2,0 × 1,3 × 2,1 m sát mặt tiền) — pano nói trạm biến áp/tủ điện lớn trên hè
  // (pano_207/092: 2 tủ trắng-xám trên promenade) → 1-2 trạm ≤ 35 m; nền lõi ≤ 900 m phố s/t vỉa ≥ 3 m: ~1/700 m
  const kioskI = [];
  for (const S of sides) {
    const X = XS(S);
    if (X.sw < 2.4) continue;
    for (let k = 1; k < S.n - 1; k++) {
      if (!S.ok[k] || S.occ[k]) continue;
      const e = S.ev[k], hk = hash3(S.ax + k * 3.1, S.az + S.side, 171);
      if (hk >= (e && (e[9] & 512) ? 0.12 : 0.003)) continue;   // lọc rẻ trước khi tính toạ độ
      const [x, z] = cellPos(S, k, X.fac - 0.9);
      const near = e && (e[9] & 512) && Math.hypot(e[0] - x, e[1] - z) < 35;
      const p = near ? 0.12 : (S.c === 's' || S.c === 't') && X.sw >= 3 && Math.hypot(x, z) < 900 ? 0.003 : 0;
      if (hk >= p) continue;
      const ok = [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]].every(([a, b]) => { const qx = x + S.ux * a + S.nx * b, qz = z + S.uz * a + S.nz * b; return !inBuilding(qx, qz) && !onCarriage(qx, qz); });
      // khối 2 m cao: ≥ 7 m camera pano (khối xám sát ống kính pano_276 mà ảnh thật trống) — trừ pano có bằng chứng (≥ 4,2 m)
      if (!ok || obst.hit(x, z, 1.2) || nearPano(x, z, near ? 4.2 : 7) || !flat(x, z)) continue;
      // nền (không bằng chứng): không trên vỉa phía công viên/quảng trường/promenade (phản biện r2: 230 h0, 542 h270 — trạm
      // đứng giữa vỉa vườn hoa mà ảnh thật trống). Pano NÓI có trạm (207/092 promenade) vẫn đặt
      if (!near && parkBehind(x, z, S.nx, S.nz, 0.9)) continue;
      kioskI.push({ x, z, heading: headZ(-S.nx, -S.nz), v: 8, col: pick([0xd8d4c8, 0xc0c4c2, 0xb8c0b4], hash3(x, z, 172)) });
      ctx.addCollider(x, z, 1.0); obst.add(x, z, 1.3); S.occ[k] |= OCC_POLE;
    }
  }
  // chân cột/đèn/tủ/cờ/kính đèn theo mặt đang vẽ (dây điện bên dưới neo vào đỉnh cột → phải gán TRƯỚC 6.3)
  groundAll([poleI, poleLampI, trafoI, cobraI, ornI, glassI, cabI, flagI, kioskI]);
  const tPoles = performance.now();
  const GS = STREET_ON ? buildStreetDressing({ SL: { ...SL, obst: SL.obst.snapshot() }, poleI, poleLampI, trafoI, spans, glassI }, ctx) : null;
  const streetColliderStart = GS ? ctx.colliders?.length ?? 0 : 0;
  if (GS) {
    for (const c of GS.plan.colliders) obst.add(c.x, c.z, c.r);
    SL.streetCoverage = GS;
  }
  const placeLegacy = (category, S, k, place) => {
    if (GS && GS.deferLegacy(category, S, k, place)) return;
    place();
  };

  // ---------------------------------------------------------------------------------------------------------------
  // 6.3 DÂY ĐIỆN: mỗi nhịp 6-30 sợi võng ngẫu nhiên + dây vào nhà 2 bên + cuộn rối gần cột; 1 LineSegments
  // ---------------------------------------------------------------------------------------------------------------
  // bộ đệm đỉnh tăng dần (Float32Array) — mảng JS 1 triệu số từng tốn ~80 ms + GC
  let cableBuf = new Float32Array(1 << 18), cableN = 0;
  const cableArr = { push(...v) { if (cableN + v.length > cableBuf.length) { const nb = new Float32Array(cableBuf.length * 2); nb.set(cableBuf); cableBuf = nb; } for (let i = 0; i < v.length; i++) cableBuf[cableN++] = v[i]; } };
  const pushLine = (arr, ax, ay, az, bx, by, bz, sag, wob, seed, nSeg) => {
    let px = ax, py = ay, pz = az;
    const ox = (hash3(ax + seed, az, 31) - 0.5) * wob, oz = (hash3(ax, az + seed, 32) - 0.5) * wob;
    for (let i = 1; i <= nSeg; i++) {
      const t = i / nSeg, sgy = 4 * t * (1 - t);
      const x = ax + (bx - ax) * t + ox * sgy, y = ay + (by - ay) * t - sag * sgy, z = az + (bz - az) * t + oz * sgy;
      arr.push(px, py, pz, x, y, z); px = x; py = y; pz = z;
    }
  };
  let nCables = 0;
  for (const [A, B] of (GS ? [] : spans)) {
    const arr = cableArr;
    const hs = hash3(A.x, A.z, 33);
    const yA = A.y, yB = B.y;
    // ngang tuyến (xà nằm ngang, vuông góc tuyến): xà dọc theo local Z của cột = dọc phố → sứ ở ±0.72 dọc phố
    // → 3 dây trung thế đi song song, lệch ngang = trục pháp tuyến
    const nxA = -A.S.nx, nzA = -A.S.nz;
    for (const lat of [-0.5, 0.1, 0.7]) {
      const a = [A.x + nxA * lat, yA + POLE_H - 0.35, A.z + nzA * lat], b = [B.x + nxA * lat, yB + POLE_H - 0.35, B.z + nzA * lat];
      pushLine(arr, a[0], a[1], a[2], b[0], b[1], b[2], 0.35 + hs * 0.25, 0, lat, 6); nCables++;
    }
    // bó dây viễn thông/hạ thế: số sợi theo mức rối
    const tg = Math.max(A.tangle, B.tangle);
    // GFX N4: 12-30 / 6-12 / 4-7 sợi → 8-16 / 5-8 / 3-5 (các sợi cùng nhịp chồng lên nhau thành mảng đen; bó thật là vài cáp
    // gộp + ít sợi lẻ) — bớt ~40% đỉnh đường thẳng toàn thành phố, vẫn 1 draw call
    const nB = tg >= 2 ? 8 + ((hs * 9) | 0) : tg === 1 ? 5 + ((hs * 4) | 0) : 3 + ((hs * 3) | 0);
    for (let i = 0; i < nB; i++) {
      const u1 = hash3(A.x + i, A.z, 34), u2 = hash3(B.x, B.z + i, 35), u3 = hash3(A.x + i, B.z, 36);
      const ya = yA + 5.5 + u1 * 1.6, yb = yB + 5.5 + u2 * 1.6;
      const la = (u2 - 0.5) * 0.45, lb = (u1 - 0.5) * 0.45;
      const sag = 0.3 + u3 * u3 * (tg >= 2 ? 1.9 : 1.1);
      pushLine(arr, A.x + nxA * la, ya, A.z + nzA * la, B.x + nxA * lb, yb, B.z + nzA * lb, sag, tg >= 2 ? 0.45 : 0.2, i, 8); nCables++;
    }
  }
  // dây vào nhà (2 bên phố) + cuộn rối quanh cột
  for (const P of (GS ? [] : [...poleI, ...poleLampI, ...trafoI])) {
    const arr = cableArr;
    const S = P.S, nxA = -S.nx, nzA = -S.nz, y0 = P.y;
    const nDrop = P.tangle >= 2 ? 3 + ((hash3(P.x, P.z, 41) * 3) | 0) : 1 + ((hash3(P.x, P.z, 41) * 3) | 0);   // GFX N4: 4-8 → 3-5 dây vào nhà ở cột rối
    const fl = facadeLine(P.S), fl0 = furnitureLine(P.S);
    for (let i = 0; i < nDrop; i++) {
      const u1 = hash3(P.x + i, P.z, 42), u2 = hash3(P.x, P.z + i, 43), u3 = hash3(P.x + i, P.z + i, 44);
      const along = (u1 - 0.5) * 22;
      // sang nhà bên kia phố: phố hẹp t/r; phố s chỉ khi pano nói búi dây dày (e[4] = 2 — ảnh 469/046 dây vắt ngang ĐBP).
      // Không qua công viên/nước (phải có nhà bên kia) hay lòng phố s/p khác ở nút giao (W3-E, pano_363)
      let cross = u2 < 0.35 && (P.c === 't' || P.c === 'r' || (P.c === 's' && P.e4 === 2));
      const lat = (cr) => cr ? -(fl + fl0) : (fl - fl0) - 0.1;   // từ cột → mặt tiền (theo −n là lòng đường)
      if (cross) {
        const mx = P.x + S.ux * along * 0.5 - nxA * lat(true) * 0.5, mz = P.z + S.uz * along * 0.5 - nzA * lat(true) * 0.5;
        const ox = P.x + S.ux * along - nxA * lat(true), oz = P.z + S.uz * along - nzA * lat(true);
        if (!inBuilding(ox + nxA * 1.2, oz + nzA * 1.2) || roadIdx.wideAt(mx, mz, S.ri, 5) || openReal(ox, oz)) cross = false;   // phải có nhà bên kia
      }
      const la = lat(cross);
      const tx = P.x + S.ux * along - nxA * la, tz = P.z + S.uz * along - nzA * la;
      const ty = y0 + (cross ? 5.0 : 3.8) + u3 * 1.6;
      pushLine(arr, P.x, y0 + 6.2 + u3 * 0.8, P.z, tx, ty, tz, 0.15 + u3 * 0.4, 0.1, i, 6); nCables++;
    }
    if (P.tangle >= 2) {   // búi dây thõng quanh cột (vòng hở) — đặc trưng ảnh pano
      const nL = 2 + ((hash3(P.x, P.z, 45) * 3) | 0);
      for (let i = 0; i < nL; i++) {
        const ang0 = hash3(P.x + i, P.z, 46) * 6.28, rr = 0.25 + hash3(P.x, P.z + i, 47) * 0.35, yc = y0 + 5.2 + i * 0.35;
        let pxx = P.x + Math.cos(ang0) * rr, pyy = yc, pzz = P.z + Math.sin(ang0) * rr;
        for (let j = 1; j <= 8; j++) {
          const a = ang0 + j / 8 * 5.6, x = P.x + Math.cos(a) * rr, z = P.z + Math.sin(a) * rr, y = yc - Math.sin(j / 8 * Math.PI) * 0.5;
          arr.push(pxx, pyy, pzz, x, y, z); pxx = x; pyy = y; pzz = z;
        }
      }
    }
  }
  // 1 draw call cho cả thành phố: GPU xử lý ~0,3 M đỉnh đường thẳng (rẻ), shader bỏ đoạn xa > uFar (dây < 0,1 px)
  const cableMat = cableMaterial();
  cableMat.uniforms.uFar.value = LITE ? 280 : 520;
  const cableMeshes = [];
  if (cableN) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(cableBuf.slice(0, cableN), 3));
    g.computeBoundingSphere();
    const ls = new THREE.LineSegments(g, cableMat);
    ls.name = 'props_cables';
    ls.renderOrder = 2; ls.frustumCulled = false;
    // không nhận raycast: LineSegments phủ cả thành phố + ngưỡng 1 m mặc định từng chặn MỌI __hp.pick (phản biện WP7)
    ls.raycast = () => {};
    scene.add(ls); cableMeshes.push(ls);
  }
  const cableVerts = cableN / 3; cableBuf = null;
  const tCables = performance.now();

  // ---------------------------------------------------------------------------------------------------------------
  // 6.4 QUÁN VỈA HÈ / XE ĐẨY / BIỂN ĐỨNG / THÙNG RÁC / TRỤ CỨU HOẢ (neo mặt tiền, trước xe máy để xe máy né)
  // ---------------------------------------------------------------------------------------------------------------
  const stoolI = [], paraI = [], cartI = [], aframeI = [], binI = [], hydI = [], sitI = [], standI = [], walkI = [];
  const FOOD = [[95.9, 40.2], [185, 94.5], [33.7, -229.6], [40.5, -340.6], [355.9, -243], [-429.1, 73.9], [461.4, 20.8], [-459.1, 255.3], [591.5, 50.1], [-325.2, 513.1], [-143.5, 601.5], [347.3, 513.3], [-49, -627.1], [650.3, -5.6], [-405, 528.9], [-357.2, -619.9], [-298.5, -704.8], [-400.7, -688.1], [-245.3, -766], [-783.2, 185.2], [724.5, -395.6], [-47.8, 842.8], [-825, -274.3], [-935, -96.6], [656.4, 779.3], [929.7, -442.6], [-50.2, -1080.8], [-427, 943], [-450, 940]];
  // 1) cụm quán đã biết (FOOD, từ pano): ô hợp lệ gần nhất trong 30 m
  for (const [fx, fz] of FOOD) {
    let best = null, bd = 30 * 30;
    for (const S of sides) {
      const mx = S.ax + S.ux * S.L / 2, mz = S.az + S.uz * S.L / 2;
      if (Math.abs(mx - fx) > S.L / 2 + 40 || Math.abs(mz - fz) > S.L / 2 + 40) continue;
      for (let k = 0; k < S.n; k++) {
        if (!S.ok[k]) continue;
        const [x, z] = cellPos(S, k, parkingLine(S));
        const d = (x - fx) ** 2 + (z - fz) ** 2; if (d < bd) { bd = d; best = [S, k]; }
      }
    }
    if (best) placeFood(best[0], best[1], 3 + ((hash3(fx, fz, 51) * 3) | 0));
  }
  // cafe (W3-E, biển hiệu CÀ PHÊ/TRÀ/GIẢI KHÁT… — pano 267/294/023 thấy dù quán): mỗi bộ bàn ghế 70% có dù
  function placeFood(S, k, nSet, cafe = false) {
    const X = XS(S), sw = X.sw, fl = X.fac;
    const lat0 = fl - Math.min(1.1, sw * 0.35);
    for (let j = 0; j < nSet; j++) {
      const kk = k + (j % 2 ? 1 : -1) * Math.ceil(j / 2);
      if (kk < 0 || kk >= S.n || !S.ok[kk] || (S.occ[kk] & (OCC_POLE | OCC_SHOP)) || (S.fore && S.fore[kk])) continue;
      const u = hash3(S.ax + kk, S.az + j, 52);
      const lat = Math.max(X.curb + 0.55, lat0 - u * Math.max(0, sw - 1.6));
      const [x, z] = cellPos(S, kk, lat, (u - 0.5) * 1.4);
      if (inBuilding(x, z) || obst.hit(x, z, 0.55) || !clearPt(x, z, 1.6)) continue;   // W2-A: bộ bàn ghế + khách ~1,1 m (+ lề)
      const rot = hash3(x, z, 53) * 6.28;
      placeLegacy('seating', S, kk, () => {
        if (GS && obst.hit(x, z, 0.55)) return;
        stoolI.push({ x, z, heading: rot });
        S.occ[kk] |= OCC_SHOP;
      });
      // khách ngồi 1-3 người quanh bàn
      const nSit = 1 + ((hash3(x, z, 54) * 2.6) | 0);
      const seats = [[0.52, 0.05], [-0.5, -0.06], [0.04, 0.55], [-0.05, -0.53]];
      for (let q = 0; q < nSit; q++) {
        const [sx, sz] = seats[(q + ((u * 4) | 0)) % 4];
        const cs = Math.cos(rot), sn = Math.sin(rot);
        const wx = x + sx * cs + sz * sn, wz = z - sx * sn + sz * cs;
        // quay mặt vào bàn
        sitI.push({ x: wx, z: wz, heading: headZ(x - wx, z - wz), yo: -0.03 });
      }
      if ((j === 0 || hash3(x, z, 55) < (cafe ? 0.7 : 0.35)) && clearPt(x + S.ux * 0.4, z + S.uz * 0.4, 1.8)) placeLegacy('umbrellas', S, kk, () => paraI.push({ x: x + S.ux * 0.4, z: z + S.uz * 0.4, heading: rot, cafe }));
    }
    // 1 xe đẩy cạnh cụm quán (40%)
    if (hash3(S.ax, S.az + k, 56) < 0.4) {
      const kk = Math.min(S.n - 1, k + 2);
      if (S.ok[kk] && !(S.occ[kk] & OCC_POLE)) {
        const [x, z] = cellPos(S, kk, parkingLine(S));
        if (!inBuilding(x, z) && !obst.hit(x, z, 0.7) && clearPt(x, z, 1.2)) placeLegacy('carts', S, kk, () => { if (GS && obst.hit(x, z, 0.7)) return; cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) }); S.occ[kk] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); });
      }
    }
  }
  // 2) theo bằng chứng pano + ngẫu nhiên thưa (W3-E: bỏ sân trước công trình + ô chợ mức ≥ 2 — chợ tự dựng ở dưới)
  for (const S of sides) {
    for (let k = 0; k < S.n; k++) {
      if (!S.ok[k] || S.occ[k] || S.fore[k] || S.mk[k] >= 2) continue;
      const e = S.ev[k];
      const [x, z] = cellPos(S, k, parkingLine(S));
      const cl = e ? e[6] : 0;
      const h1 = hash3(x, z, 61), h2 = hash3(x, z, 62), h3 = hash3(x, z, 63);
      const open = openSpace(x, z);
      // quán vỉa hè (ghế nhựa): ~1 cụm/60-80 m nơi pano thấy ghế nhựa; ~1/400 m nơi không có pano (lõi)
      const pFood = (cl & 1) ? 0.06 : e ? 0.006 : (Math.hypot(x, z) < 900 ? 0.008 : 0.003);
      if (!open && h1 < pFood) { placeFood(S, k, 2 + ((h2 * 4) | 0)); continue; }
      // xe đẩy hàng rong
      const pCart = (cl & 2) ? 0.03 : 0.004;
      if (!open && h2 < pCart && !obst.hit(x, z, 0.7) && clearPt(x, z, 1.2)) { placeLegacy('carts', S, k, () => { if (GS && obst.hit(x, z, 0.7)) return; cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) + (h3 < 0.5 ? 0 : Math.PI) }); S.occ[k] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); }); if (h3 < 0.7) standI.push({ x: x + S.ux * 0.9, z: z + S.uz * 0.9, heading: Math.atan2(-S.nx, -S.nz) }); continue; }
      // biển đứng chữ A trước cửa hàng
      const pA = (cl & 8) ? 0.06 : 0.012;
      if (!open && h3 < pA) {
        const lat = facadeLine(S) - 0.45;
        const [ax2, az2] = cellPos(S, k, lat, (h1 - 0.5) * 2);
        if (!inBuilding(ax2, az2) && !obst.hit(ax2, az2, 0.4) && clearPt(ax2, az2, 0.4)) placeLegacy('standees', S, k, () => { if (GS && obst.hit(ax2, az2, 0.4)) return; aframeI.push({ x: ax2, z: az2, heading: Math.atan2(-S.nx, -S.nz) + (h2 - 0.5) * 0.5, cell: (hash3(ax2, az2, 64) * 8) | 0 }); S.occ[k] |= OCC_SHOP; });
        continue;
      }
    }
  }
  // thùng rác + trụ cứu hoả: dọc p/s/t theo chiều dài (mỗi ~90 m / ~160 m), sát dải cột
  for (const S of sides) {
    if (S.c === 'r') continue;
    for (let k = 0; k < S.n; k++) {
      if (!S.ok[k] || S.occ[k] & (OCC_SHOP | OCC_POLE) || S.fore[k]) continue;
      const [x, z] = cellPos(S, k, XS(S).furn + 0.15);
      const e = S.ev[k], cl = e ? e[6] : 0;
      const hb = hash3(x, z, 71);
      if (hb < ((cl & 4) ? 0.06 : 0.03)) {
        if (obst.hit(x, z, 0.45) || !clearPt(x, z, 0.4)) continue;   // W2-A: không trên nhựa, ≥ 3,4 m camera pano
        binI.push({ x, z, heading: Math.atan2(-S.nx, -S.nz), col: fade(pick([0x2f7d3e, 0x2f7d3e, 0xe07a1f, 0xe8c12c, 0x2b6cb3], hash3(x, z, 72)), 0.8, 0.9) });
        ctx.addCollider(x, z, 0.35); obst.add(x, z, 0.45); S.occ[k] |= OCC_SHOP;
      } else if (hb > 1 - ((cl & 32) ? 0.03 : 0.006)) {
        if (obst.hit(x, z, 0.3) || !clearPt(x, z, 0.3)) continue;
        hydI.push({ x, z, heading: 0 }); obst.add(x, z, 0.3); S.occ[k] |= OCC_SHOP;
      } else if (hb > 0.5 && hb < 0.5 + ((cl & 16) ? 0.02 : 0.004)) {
        const [x2, z2] = cellPos(S, k, facadeLine(S) - 0.35);
        if (inBuilding(x2, z2) || obst.hit(x2, z2, 0.5) || !clearPt(x2, z2, 0.5)) continue;
        cabI.push({ x: x2, z: z2, heading: Math.atan2(-S.nx, -S.nz), col: pick([0xbfc3c4, 0xd6d0bf, 0x9aa69c], hash3(x2, z2, 73)) });
        obst.add(x2, z2, 0.55); ctx.addCollider(x2, z2, 0.45); S.occ[k] |= OCC_SHOP;
      }
    }
  }
  // W3-E: CHỢ + hàng tràn hè theo biển hiệu/bằng chứng + chậu cây + cờ treo nhà + băng rôn + cổng chào (js/streetlife.js)
  Object.assign(SL, { placeFood, lists: { sitI, standI, bikeDisplay, stoolI, paraI } });   // Đ3-W5-C: + stoolI/paraI (hiên quán)
  // Đ3-W5-C (phản biện): VẬT CAO xuyên mái che (cột điện/đèn/trạm/kiốt 6.2 + gốc cây trees.js) — hình chữ nhật nửa cạnh ha (dọc
  // ux,uz) × hb (pháp tuyến) quanh (x,z): tán dù vuông hiên quán (v4) + bạt/ô chợ không bị thân cây/cột đâm thủng
  {
    const PG = new Map(), pk = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
    for (const arr of [poleI, poleLampI, trafoI, cobraI, ornI, kioskI]) for (const o of arr) { const k = pk(o.x, o.z); let l = PG.get(k); if (!l) PG.set(k, (l = [])); l.push(o.x, o.z); }
    SL.poleInRect = (x, z, ux, uz, ha, hb) => {
      const r = Math.max(ha, hb) + 0.3;
      for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++) for (let j = Math.floor((z - r) / 4); j <= Math.floor((z + r) / 4); j++) {
        const l = PG.get(i * 100003 + j); if (!l) continue;
        for (let q = 0; q < l.length; q += 2) { const dx = l[q] - x, dz = l[q + 1] - z; if (Math.abs(dx * ux + dz * uz) < ha + 0.25 && Math.abs(dz * ux - dx * uz) < hb + 0.25) return true; }
      }
      return false;
    };
    SL.tallInSq = (x, z, ux, uz, h) => trunkInSq(x, z, ux, uz, h + 0.3) || SL.poleInRect(x, z, ux, uz, h, h);
  }
  const LIFE = placeStreetLife(SL);
  { let w = 0; for (const p of paraI) if (!p.dead) paraI[w++] = p; paraI.length = w; }   // dù nhỏ nằm dưới tán hiên quán
  const tShops = performance.now();
  if (GS) GS.bindLegacyColliders({ seating: stoolI, umbrellas: [...paraI, ...LIFE.overI.filter(p => [0, 1, 4].includes(p.v))],
    carts: cartI, standees: aframeI, bins: binI, stalls: LIFE.groundI.filter(p => p.v === 0), people: [...sitI, ...standI] }, ctx.colliders || [], streetColliderStart);

  // ---------------------------------------------------------------------------------------------------------------
  // 6.5 XE MÁY ĐỖ: hàng 2-25 chiếc vuông góc/xiên 70-90° tại parkingLine, mật độ theo bằng chứng; ngân sách lấy mẫu đều
  // ---------------------------------------------------------------------------------------------------------------
  const bikeRows = [];   // {S, k0, k1(exclusive), mode}
  // tham số theo mức: [tỉ lệ khởi hàng mỗi ô trống, số ô tối thiểu, tối đa của 1 hàng]
  // W3-E: mức 3 ("xe máy đỗ dày/kín/san sát" — mặt tiền thương mại) dài hơn: 3-10 ô (9-30 m) ≈ 1 xe / 0,7-0,8 m
  // Đ3-W4-B (AUDIT4 D5 "hàng xe máy đỗ quá thưa" 023/083/088/336/345/492): đo node (xe ≤ 20 m quanh pano): mức 3 TB 23,8
  // xe (ảnh thật: hàng 10-40 xe kín mặt tiền 2 bên ≈ 50+), mức 2 11,2 → mức 3: khởi hàng 0,3 → 0,5, 4-13 ô (12-39 m); mức 2
  // 0,12 → 0,2, 2-7 ô; mức 1 0,05 → 0,06, 1-3 ô
  const LEVEL = [[0.012, 1, 2], [0.06, 1, 3], [0.28, 3, 9], [0.75, 6, 16]];
  // W4-B: phố xe máy DÀY (mức ≥ 2) — hàng xe đi XUYÊN ô có đồ cửa hàng (quán ghế nhựa, biển chữ A, chậu, hàng tràn, thùng
  // rác…): đo quanh pano_023 (mức 3) các ô OCC_SHOP cắt hàng xe thành khúc 2-6 ô (ảnh thật: xe đỗ liền mạch trước quán,
  // ghế quán sát mặt tiền). Từng chiếc vẫn né vật qua `obst` + `bikeObst` (ghế quán/biển chữ A — không có trong obst để
  // không đổi chỗ đặt của các lớp khác) và lùi ra dải sát bó vỉa nếu dải giữa bị chiếm. Hết hàng: mức 3 nối liền 50%
  // (khe cụm 0,5-0,9 m đã là lối vào), còn lại chừa 1 ô như cũ
  const bikeObst = makeCircleGrid(8);
  for (const it of stoolI) bikeObst.add(it.x, it.z, 0.75);
  for (const it of aframeI) bikeObst.add(it.x, it.z, 0.35);
  for (const it of paraI) bikeObst.add(it.x, it.z, 0.12);
  // phản biện W4-B: khách ngồi quán / người đứng cạnh xe đẩy (6.4) — xe máy không đỗ đè lên người (4 → 26 / 8 → 30 ở bản đầu)
  for (const it of sitI) bikeObst.add(it.x, it.z, 0.3);
  for (const it of standI) bikeObst.add(it.x, it.z, 0.3);
  // phản biện W4-B: THÂN XE ĐÃ ĐỖ (hộp định hướng 1,7 × 0,44 m) — dải sát bó vỉa, cụm "lộn xộn", hàng nối liền ở mức 3 từng
  // xuyên nhau (cặp chồng 539 → 1.468): mọi ứng viên SAT với xe đã đặt trong lưới 2 m; chạm → thử song song xe bị chạm
  const BHL = 0.85, BHW = 0.22, placedB = new Map(), pbKey = (i, j) => i * 100003 + j;
  const addPlaced = (x, z, fx, fz) => { const k = pbKey(Math.floor(x / 2), Math.floor(z / 2)); let l = placedB.get(k); if (!l) placedB.set(k, (l = [])); l.push(x, z, fx, fz); };
  let bikeHit = null;   // [fx,fz] xe đầu tiên bị chạm ở lần tryBike gần nhất
  // điểm (x,z) bán kính r chạm thân xe đã đỗ (hộp 1,8 × 0,66 m — gồm ghi-đông/gương)? — lối đi bộ sát mặt tiền (6.7)
  const nearPlaced = (x, z, r) => {
    const ci = Math.floor(x / 2), cj = Math.floor(z / 2);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const l = placedB.get(pbKey(i, j)); if (!l) continue;
      for (let q = 0; q < l.length; q += 4) {
        const dx = x - l[q], dz = z - l[q + 1], gx = l[q + 2], gz = l[q + 3];
        if (Math.abs(dx * gx + dz * gz) < 0.9 + r && Math.abs(dx * gz - dz * gx) < 0.33 + r) return true;
      }
    }
    return false;
  };
  const hitPlaced = (x, z, fx, fz) => {
    const ci = Math.floor(x / 2), cj = Math.floor(z / 2);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const l = placedB.get(pbKey(i, j)); if (!l) continue;
      for (let q = 0; q < l.length; q += 4) {
        const dx = l[q] - x, dz = l[q + 1] - z; if (dx * dx + dz * dz > 3.6) continue;
        const gx = l[q + 2], gz = l[q + 3];
        let sep = false;
        for (const [ax, az] of [[fx, fz], [fz, -fx], [gx, gz], [gz, -gx]]) {
          const ra = Math.abs(fx * ax + fz * az) * BHL + Math.abs(fz * ax - fx * az) * BHW;
          const rb = Math.abs(gx * ax + gz * az) * BHL + Math.abs(gz * ax - gx * az) * BHW;
          if (Math.abs(dx * ax + dz * az) > ra + rb) { sep = true; break; }
        }
        if (!sep) { bikeHit = [gx, gz]; return true; }
      }
    }
    return false;
  };
  // Đ3-W5-C: CỤM NGƯỜI TĨNH (graders 469/446/460 "phố đông người", AUDIT người thưa): nhóm 2-4 người ĐỨNG nói chuyện sát mặt
  // tiền, hoặc NGỒI ghế nhựa quanh bàn thấp (trà đá/hàng xóm — 30%). Xác suất mỗi ô: pano ≤ 40 m "đông người" (deco 2048) 16%,
  // pano ≤ 45 m phố xe máy dày/chợ/quán ghế nhựa 5%, lõi < 900 m 1,2%, ngoài 0,4% (ô "đông người": 30%, đứng cả giữa vỉa). Né nhà thật/vật cản/thân xe đã đỗ/ghế quán/
  // camera pano; ô đồ cửa hàng/cột/ô tô/chợ/lối người đi bộ bỏ qua. Ngân sách RIÊNG (nhóm `cl`, BUDGET.pedsCluster).
  // 2 LƯỢT: crowd = true (TRƯỚC hàng xe máy 6.5 — chỉ ô "đông người": hàng xe né cụm qua bikeObst, ảnh 469: khách đứng giữa
  // các xe đỗ) · crowd = false (sau người đi bộ 6.7 — mọi ô còn lại)
  function placeClusters(crowd) {
    const SEATS = [[0.52, 0.05], [-0.5, -0.06], [0.04, 0.55], [-0.05, -0.53]];
    let nCl = 0;
    for (const S of sides) {
      const X = XS(S); if (X.sw < 1.8) continue;
      for (let k = 0; k < S.n; k++) {
        if (!S.ok[k] || S.fore[k] || (S.occ[k] & (OCC_SHOP | OCC_POLE | OCC_CAR | OCC_MKT | OCC_PED))) continue;
        const hk = hash3(S.ax + k * 2.7, S.az - S.side * 1.3, 131);
        if (hk > 0.3) continue;   // lọc rẻ trước khi tính toạ độ (35k ô)
        const [px, pz] = cellPos(S, k, X.park);
        let p = Math.hypot(px, pz) < 900 ? 0.012 : 0.004;
        const e = S.ev[k];
        let isCrowd = false;
        if (e) { const d = Math.hypot(e[0] - px, e[1] - pz); if ((e[9] & 2048) && d < 40) { p = 0.3; isCrowd = true; } else if (d < 45 && (e[2] >= 3 || e[7] >= 1 || (e[6] & 1))) p = 0.05; }
        if (isCrowd !== crowd || hk > p || openSpace(px, pz)) continue;
        const hs = hash3(px, pz, 132), sitMode = hs < 0.3 && X.sw >= 2.4;
        const R0 = sitMode ? 0.95 : 0.65;
        // chỗ đứng: sát mặt tiền; bị chiếm → giữa vỉa (ô "đông người": khách đứng chen giữa vỉa — ảnh 469/460)
        let cx = 0, cz = 0, okC = false;
        for (const lat of [X.fac - (sitMode ? 1.0 : 0.62 + hash3(px, pz, 133) * 0.3), ...(crowd && !sitMode ? [X.hw + X.sw * 0.5] : [])]) {
          [cx, cz] = cellPos(S, k, lat, (hash3(px, pz, 134) - 0.5) * 1.2);
          if (!(inBuilding(cx, cz) || obst.hit(cx, cz, R0) || nearPlaced(cx, cz, R0 - 0.2) || bikeObst.hit(cx, cz, R0 - 0.2) || !clearPt(cx, cz, R0 + 0.3))) { okC = true; break; }
        }
        if (!okC) continue;
        const n = 2 + ((hash3(px, pz, 135) * 2.4) | 0);
        // nice-to-have phản biện: lấy mẫu ngân sách THEO NHÓM (cl = hash tâm nhóm ∈ (0,1]) — không còn người lẻ quay vào khoảng trống
        const gH = 0.001 + hash3(cx, cz, 141) * 0.998;
        let c = 0;
        if (sitMode) {
          const rot = hash3(cx, cz, 136) * 6.28, cs = Math.cos(rot), sn = Math.sin(rot);
          stoolI.push({ x: cx, z: cz, heading: rot, cl: gH });
          for (let q = 0; q < n; q++) {
            const [sx, sz] = SEATS[q % 4], wx = cx + sx * cs + sz * sn, wz = cz - sx * sn + sz * cs;
            if (inBuilding(wx, wz)) continue;
            sitI.push({ x: wx, z: wz, heading: headZ(cx - wx, cz - wz), yo: -0.03, cl: gH }); c++;
          }
        } else {
          const a0 = hash3(cx, cz, 137) * 6.28;
          for (let q = 0; q < n; q++) {
            const a = a0 + (q / n) * 6.28 + (hash3(cx + q, cz, 138) - 0.5) * 0.5, r = 0.42 + hash3(cx, cz + q, 139) * 0.14;
            const wx = cx + Math.cos(a) * r, wz = cz + Math.sin(a) * r;
            if (inBuilding(wx, wz) || nearPlaced(wx, wz, 0.2)) continue;
            standI.push({ x: wx, z: wz, heading: headZ(cx - wx, cz - wz) + (hash3(wx, wz, 140) - 0.5) * 0.6, cl: gH }); c++;
          }
        }
        if (c) { obst.add(cx, cz, R0); bikeObst.add(cx, cz, R0); S.occ[k] |= OCC_PED; nCl += c; } else if (sitMode) stoolI.pop();   // ghế không ai ngồi
      }
    }
    stats.pedsCluster = (stats.pedsCluster || 0) + nCl;
  }
  placeClusters(true);   // lượt 1: ô "đông người" trước hàng xe máy
  for (const S of sides) {
    let k = 0;
    // Đợt 6 W6-D: mật độ xe máy ảnh thật từng ô (−1 = không view nào thấy) — hàng KHÔNG bằng chứng dừng ở ô có bằng chứng
    // (hàng mức cũ dài tới 16 ô từng tràn 30-48 m vào vùng ảnh thấy vỉa trống: pano_371/509)
    if (HAS_VIEW_EV) { S.vb = new Float32Array(S.n).fill(-1); for (let q = 0; q < S.n; q++) if (S.ok[q]) { const [qx, qz] = cellPos(S, q, XS(S).park); S.vb[q] = evDensity(qx, qz, EV_BIKE); } }
    while (k < S.n) {
      if (!S.ok[k] || S.fore[k]) { k++; continue; }
      const [x, z] = cellPos(S, k, XS(S).park);
      // Đợt 6 W6-D: ô có view ảnh thật thấy (dải xe máy 3–40 m) → SỐ xe theo ảnh: phủ tỉ lệ f = ρ ÷ EV_BIKE_ROW của dải bằng các
      // KHÚC lô 1–3 ô (3–9 m, bật theo băm < f) — cụm không đều thay lưới khởi hàng theo mức; KHÔNG giảm phía công viên (nửa khung
      // nhìn dọc phố = đúng vỉa đó: pano_238 ảnh thật 12-14 xe dọc vỉa vườn hoa — bản ×0,3 chỉ còn 5 ô xe); hàng bằng chứng xuyên ô
      // đồ cửa hàng khi f ≥ 0,25 và không bị lấy mẫu ngân sách
      const vb = S.vb ? S.vb[k] : -1;
      if (vb >= 0) {
        const f = vb / EV_BIKE_ROW;
        const blen = 1 + ((hash3(x, z, 141) * 3) | 0);
        if (f > 0 && hash3(x, z, 142) < f) {
          const thru = f >= 0.25;
          let k1 = k;
          while (k1 < S.n && k1 - k < blen && S.ok[k1] && (thru || !(S.occ[k1] & OCC_SHOP)) && !S.fore[k1]) k1++;
          if (k1 > k) { bikeRows.push({ S, k0: k, k1, x, z, evf: f }); for (let q = k; q < k1; q++) S.occ[q] |= OCC_BIKE; }
          k = Math.max(k1, k + 1);
        } else k += blen;
        stats.evBikeCells = (stats.evBikeCells || 0) + 1;
        continue;
      }
      const e = S.ev[k];
      let lv = e ? e[2] : defLevel(x, z);
      if (lv > 0 && openSpace(x, z)) lv = 0;
      if (S.c === 'p' && lv > 2) lv = 2;
      const thru = lv >= 2;   // xuyên ô đồ cửa hàng
      if (!thru && (S.occ[k] & OCC_SHOP)) { k++; continue; }
      const [pStart, nMin, nMax] = LEVEL[lv];
      if (hash3(x, z, 81) >= pStart) { k++; continue; }
      const want = nMin + ((hash3(x, z, 82) * (nMax - nMin + 1)) | 0);
      let k1 = k;
      while (k1 < S.n && k1 - k < want && S.ok[k1] && (thru || !(S.occ[k1] & OCC_SHOP)) && !S.fore[k1] && !(S.vb && S.vb[k1] >= 0)) k1++;
      if (k1 > k) { bikeRows.push({ S, k0: k, k1, x, z }); for (let q = k; q < k1; q++) S.occ[q] |= OCC_BIKE; }
      k = k1 + (lv === 3 && hash3(x, z, 79) < 0.65 ? 0 : 1);
    }
  }
  // Đ3-W5-C: VỈA RỘNG (≥ 3,4 m) mức 3 → HAI DẢI xe (ảnh 088/083/267: hàng xiên sát bó vỉa + hàng sát mặt tiền) — ước lượng ×2
  const twoLanes = (S, R) => { const X = XS(S); if (R.evf !== undefined) return R.evf > 1.15 && S.c !== 'p' && X.sw >= 3.0; if (X.sw < 3.4) return false; const e = S.ev[R.k0]; return !!(e && e[2] >= 3 && Math.hypot(e[0] - R.x, e[1] - R.z) < 60) && !(S.c === 'p'); };
  for (const R of bikeRows) R.two = twoLanes(R.S, R);
  // đếm chiếc dự kiến (~ ô×CELL/0.72) → lấy mẫu đều theo hash hàng nếu vượt ngân sách
  let estBikes = bikeDisplay.length; for (const R of bikeRows) estBikes += (R.k1 - R.k0) * CELL / 0.72 * (R.two ? 1.6 : 1);
  // đo (W3-E, cụm theo lô + khe lối vào): số xe thật ≈ 0,5 × ước lượng (dot3: 0,57 — chú thích cũ 0,8 đã lỗi thời)
  const keepRow = Math.min(1, BUDGET.bikes / Math.max(1, estBikes * 0.5));
  const bikeI = [[], [], [], []];
  const BIKE_MIX = [0.42, 0.72, 0.88, 1.0];   // xe số 42% · ga nhỏ 30% · ga lớn 16% · cub 12%
  const BIKE_ORDER = [1, 0, 2, 3];            // chỉ số model theo BIKE_MIX: underbone, scooter, big, cub
  // W3-E: bảng màu theo ảnh pano tháng 10 (W2-C ghi nhận: phần lớn đen/trắng/xám/bạc; bản cũ hồng/kem/xanh rêu tươi
  // → hàng xe "pastel đồ chơi" ở 336/529): đen 36%, xám/bạc 22%, trắng/ngọc trai 21%, đỏ đô/xanh đậm/nâu 21%
  const BIKE_COLS = [0x16171a, 0x16171a, 0x1d1e21, 0x1d1e21, 0x222326, 0x3a3c40, 0x5c6066, 0x8e9297, 0xa9adb1, 0xd6d4ce, 0xe6e4de, 0xcfccc4,
    0x6e1c1a, 0x8d1f1c, 0x1f2f55, 0x2a3c66, 0x4a3426, 0x2e3a33];
  // xe trưng bày cửa hàng xe máy (mới, sơn bóng tươi hơn)
  const DISPLAY_COLS = [0xb12a22, 0xd8d6d0, 0x16171a, 0x24396b, 0x8e9297, 0xe9e7e1, 0x8d1f1c, 0x2a5fb0];
  let nBikes = 0;
  // Đ3-W4-B: XE PHỦ BẠT/ÁO TRÙM (ảnh 004/107/239/492: xe đỗ lâu trên hè trùm bạt bạc/xanh/hoa) — mô hình riêng `bikeCov`
  // (1 InstancedMesh vật liệu props; LOD xa dùng chung bóng dáng xe máy). Tỉ lệ: pano nói "xe máy … phủ bạt" (deco 1024,
  // ≤ 40 m) 22%, phố r khu dân cư 6%, còn lại 2,5%
  const bikeCov = [];
  const bikeRej = [0, 0, 0, 0, 0, 0];   // QA: lý do bỏ 1 chiếc — nhà · vật cản · chồm lòng đường · nhựa/camera pano · khe ngẫu nhiên · chạm xe đã đỗ
  stats.bikeRej = bikeRej;
  const COVER_COLS = [0xb9bcbf, 0xb9bcbf, 0xa6aaad, 0xc9cbca, 0x9a9fa2, 0x8d97a3, 0x7f8a97, 0x8e6f6a, 0xb8ae98, 0xaab0b2];   // phản biện W4-B: bạt tối (xanh đậm/đỏ đô) đọc thành "đống đen" trong bóng (492 h0) → sáng/nhạt hơn
  // Đ3-W4-B: thử MỘT chiếc tại mốc t với (lat, góc a, mũi vào nhà?) — trả {x,z,fx,fz} hoặc null (cùng bộ kiểm như W3-E)
  const tryBike = (S, t, lat, a, noseIn, narrowL) => {
    const x = S.ax + S.ux * t + S.nx * lat, z = S.az + S.uz * t + S.nz * lat;
    const dirAlong = Math.cos(a), dirOut = Math.sin(a) * (noseIn ? 1 : -1);
    const fx = S.ux * dirAlong + S.nx * dirOut, fz = S.uz * dirAlong + S.nz * dirOut;
    const nxp = x + fx * 0.9, nzp = z + fz * 0.9, txp = x - fx * 0.9, tzp = z - fz * 0.9;
    if (inBuilding(nxp, nzp) || inBuilding(txp, tzp)) { bikeRej[0]++; return null; }
    if (obst.hit(x, z, 0.32) || obst.hit(nxp, nzp, 0.22) || obst.hit(txp, tzp, 0.22) || bikeObst.hit(x, z, 0.3) || bikeObst.hit(nxp, nzp, 0.2) || bikeObst.hit(txp, tzp, 0.2)) { bikeRej[1]++; return null; }
    if (roadIdx.carriageGap(narrowL ? x : txp, narrowL ? z : tzp) < (narrowL ? -0.15 : -0.05)) { bikeRej[2]++; return null; }
    if (!clearPt(x, z, 1.6) || onCarriage(nxp, nzp) || onCarriage(txp, tzp)) { bikeRej[3]++; return null; }
    bikeHit = null;
    if (hitPlaced(x, z, fx, fz)) { bikeRej[5]++; return null; }
    return { x, z, fx, fz };
  };
  for (const R of bikeRows) {
    const { S } = R;
    if (R.evf === undefined && hash3(R.x, R.z, 83) > keepRow) { for (let q = R.k0; q < R.k1; q++) S.occ[q] &= ~OCC_BIKE; continue; }
    // vỉa ≤ 2 m (phố r: 1,5 m nhánh này / 2,0 m sau WP1) → xe xiên 55-70° sát bó vỉa, không vuông góc chạm mặt tiền
    const X = XS(S), narrow = X.sw <= 2.0;
    // W4-B: dải SÁT BÓ VỈA (xe xiên 45-58°) khi dải đỗ giữa vỉa bị hàng hoá/sạp/chậu chiếm (phố chợ 492/124/446: ảnh thật xe
    // máy đỗ ngoài, hàng trong) — chỉ vỉa ≥ 2,2 m
    // Đợt 6 W6-D: hàng BẰNG CHỨNG (ảnh thấy xe) — dải sát bó vỉa được thử từ vỉa ≥ 1,8 m (đo life_count: chỗ ảnh 8-15 xe/nửa khung,
    // game chỉ ~3-6 vì sạp/ô/ghế quán do chính ảnh đó nâng mức chợ chiếm dải giữa → xe bị loại vì vật cản)
    const latC = X.curb + 0.82, curbOK = R.evf !== undefined ? X.sw >= 1.8 && !narrow : !narrow && X.sw >= 2.2;
    const e0 = R.ev || S.ev[R.k0];
    const pCov = (e0 && (e0[9] & 1024) && Math.hypot(e0[0] - R.x, e0[1] - R.z) < 40) ? 0.16 : S.c === 'r' ? 0.03 : 0.012;
    const t1 = S.off + R.k1 * CELL - 0.35;
    // Đ3-W5-C: 2 DẢI (R.two): dải 1 sát bó vỉa (curb + 0,8, xiên 42-52° — đuôi cách mép ~0,1 m) + dải 2 sát mặt tiền (fac − 0,95,
    // 52-65° — mũi cách tường ~0,2 m); bản 1 dải giữ nguyên (lane 0). Dải 2 lệch pha 0,37 m (hash khác dải 1)
    const LANES = R.two ? [[X.curb + 0.8, 1], [X.fac - 0.95, 2]] : [[narrow ? X.curb + 0.78 : X.park, 0]];
    // phản biện W5-C: dải 2 (sát mặt tiền) lấp lối đi bộ W4-B (vỉa 3,4-4 m: 2 dải xe chừa < 0,6 m giữa) → hàng 2 dải dài ≥ 12 m
    // chừa 1 KHE 6,8 m liền (vị trí theo hash hàng) ở dải 2 — đủ 1 quãng đi bộ sát mặt tiền (fit 6.7 cần ≥ 6 m trống)
    let winA = -1, winB = -1;
    // — trừ khi khe rơi trong 25 m quanh camera pano bằng chứng (ảnh thật ở đó: 2 dải xe kín — 088/083)
    if (R.two && (R.k1 - R.k0) * CELL >= 12) {
      const Lr = (R.k1 - R.k0) * CELL, e = S.ev[R.k0];
      winA = S.off + R.k0 * CELL + 1 + hash3(R.x, R.z, 1531) * (Lr - 8.8); winB = winA + 6.8;
      const wm = (winA + winB) / 2, wx = S.ax + S.ux * wm, wz = S.az + S.uz * wm;
      if (e && Math.hypot(e[0] - wx, e[1] - wz) < 25) winA = winB = -1;
    }
    for (const [lat, lane] of LANES) {
    const t0 = S.off + R.k0 * CELL + 0.35 + (lane === 2 ? 0.37 : 0);
    // W3-E: hàng = CHUỖI CỤM theo lô nhà (3,2-6 m — mỗi cửa hàng 1 cụm) cách nhau khe lối vào 0,5-0,9 m; mỗi cụm góc
    // nền/mũi ra-vào/khoảng cách riêng (ảnh pano: không phải 1 hàng đều tắp suốt 20 m). Trong cụm: xe KỀ NHAU không xuyên
    // nhau (phản biện WP7: lệch so với xe TRƯỚC giới hạn ±0,1 rad; xe đỗ xiên hẳn ±25° chừa thêm 0,3 m trước và sau).
    // W4-B: KIỂU CỤM (ảnh 345/023/492: góc đỗ lẫn lộn): 66% vuông góc 70-90° · 22% xiên 40-55° (bước dọc ÷ sin góc) ·
    // 12% "lộn xộn" (mỗi xe ±20° quanh 57-80°, bước 0,85-1,0 m, không kẹp theo xe trước)
    let prevA = null, padNext = 0, cEnd = -1, baseAng = 0, noseIn = true, spacing = 0.72, step = 0, messy = false;
    for (let t = t0; t <= t1; t += step) {
      if (t > cEnd) {   // cụm mới
        const hc = hash3(S.ax + S.ux * t, S.az + S.uz * t, 84);
        if (cEnd > 0) { t += 0.5 + hc * 0.4; prevA = null; if (t > t1) break; }
        cEnd = t + 3.2 + hash3(S.ax + t, S.az, 85) * 2.8;
        const hm = hash3(S.az + t, S.ax, 98);
        messy = !narrow && !lane && hm >= 0.88;
        baseAng = lane === 1 ? 0.74 + hc * 0.16 : lane === 2 ? 0.92 + hc * 0.22
          : narrow ? 0.95 + hc * 0.25 : hm < 0.66 ? 1.22 + hc * 0.35 : hm < 0.88 ? 0.7 + hc * 0.26 : 1.0 + hc * 0.4;   // rad so với trục phố
        noseIn = hash3(R.x + t, R.z, 85) < 0.82;                  // phần lớn mũi vào nhà
        spacing = (0.68 + hash3(R.x, R.z + t, 86) * 0.12) / Math.max(0.72, Math.sin(baseAng)) + (messy ? 0.18 : 0);
      }
      step = spacing + padNext + (hash3(R.x + t, R.z, 87) < 0.06 ? 0.45 : 0) + (hash3(t, R.z, 94) - 0.5) * 0.08;
      padNext = 0;
      if (lane === 2 && t > winA && t < winB) { prevA = null; continue; }   // khe lối đi bộ (dưới)
      const ha = hash3(S.ax + S.ux * t, S.az + S.uz * t, 89);
      const skew = messy ? 0 : ha > 0.95 ? 0.42 : ha < 0.05 ? -0.42 : 0;
      if (skew && prevA !== null) { t += 0.3; padNext = 0.3; if (t > t1) break; }
      const x0 = S.ax + S.ux * t + S.nx * lat, z0 = S.az + S.uz * t + S.nz * lat;
      const hb = hash3(x0, z0, 88);
      if (hb < 0.05) { prevA = null; bikeRej[4]++; continue; }  // khe trống ngẫu nhiên giữa hàng
      // góc lệch từng xe: phần lớn ±8°, ~10% xe đỗ xiên hẳn (±25°); cụm lộn xộn ±20°
      let a = baseAng + (hash3(x0, z0, 89) - 0.5) * (messy ? 0.7 : 0.28);
      if (prevA !== null && !skew && !messy) a = Math.min(prevA + 0.1, Math.max(prevA - 0.1, a));
      a += skew;
      // mũi/đuôi không vào nhà/vật cản/nhựa (tryBike); dải giữa vỉa bị chiếm → thử dải sát bó vỉa, xe xiên
      let p = tryBike(S, t, lat, a, noseIn, narrow), ac = a;
      if (!p && bikeHit) {   // chạm thân xe đã đỗ → đỗ SONG SONG xe đó (cùng trục, mũi theo hướng gần nhất) tại cùng mốc
        const al = bikeHit[0] * S.ux + bikeHit[1] * S.uz, ou = bikeHit[0] * S.nx + bikeHit[1] * S.nz;
        const ni = ou >= 0, a2 = Math.atan2(Math.abs(ou), al);
        p = tryBike(S, t, lat, a2, ni, narrow);
        if (p) ac = a2 + 9;   // ≠ a → xe kế tự do
      }
      if (!p && curbOK && !lane) {
        // xe trước vừa đỗ dải giữa (prevA ≠ null) → lùi thêm 0,35 m (thân xe xiên chồm dọc phố ±0,63 m)
        const tc = t + (prevA !== null ? 0.35 : 0);
        ac = 0.8 + (hash3(x0, z0, 97) - 0.5) * 0.2;
        if (tc <= t1) p = tryBike(S, tc, latC, ac, true, false);
        if (p) { t = tc; stats.bikeCurb = (stats.bikeCurb || 0) + 1; padNext = 0.25; }
      }
      if (!p) { prevA = null; continue; }
      prevA = skew || ac !== a ? null : a;   // sau xe xiên hẳn: xe kế tự do (đã chừa padNext)
      const { x, z, fx, fz } = p;
      const mu = hash3(x, z, 90);
      const mi = BIKE_ORDER[BIKE_MIX.findIndex((t) => mu < t)];
      addPlaced(x, z, fx, fz);
      if (hash3(x, z, 99) < pCov) { bikeCov.push({ x, z, heading: headZ(fx, fz), col: pick(COVER_COLS, hash3(x, z, 100)), sc: [1 + (hash3(x, z, 101) - 0.5) * 0.12, 1, 1] }); nBikes++; continue; }
      const lean = hash3(x, z, 91) < 0.62 ? -0.11 - hash3(x, z, 92) * 0.05 : 0;   // chân chống nghiêng
      bikeI[mi].push({ x, z, heading: headZ(fx, fz), lean, col: pick(BIKE_COLS, hash3(x, z, 93)) });
      nBikes++;
    }
    }   // Đ3-W5-C: hết vòng dải (LANES)
  }
  // Đ3-W5-C: xe máy đỗ dải lòng sát bó vỉa trong CHỢ mức 3 (streetlife mkBikes — đã né sạp/camera/nút giao, có stallsRoad cho
  // giao thông lách) — `road: 1` (QA clearance: vào nhóm mkRoad như hàng chợ lấn lòng, không tính "vật trên nhựa")
  for (const b of LIFE.mkBikes || []) {
    const fx = Math.sin(b.heading), fz = Math.cos(b.heading);
    if (hitPlaced(b.x, b.z, fx, fz)) { bikeRej[5]++; continue; }
    addPlaced(b.x, b.z, fx, fz);
    const mu = hash3(b.x, b.z, 90), mi = BIKE_ORDER[BIKE_MIX.findIndex((t) => mu < t)];
    bikeI[mi].push({ x: b.x, z: b.z, heading: b.heading, lean: -0.12, col: pick(BIKE_COLS, hash3(b.x, b.z, 93)), road: 1 });   // y: mặt đang vẽ (groundAll — lòng nhựa)
    nBikes++;
  }
  // xe trưng bày (streetlife: biển XE MÁY/XE ĐIỆN, pano "trưng bày") — thẳng hàng, không chân chống nghiêng, không mũ treo
  for (const b of bikeDisplay) {
    if (!clearPt(b.x, b.z, 1.4)) continue;
    const mu = hash3(b.x, b.z, 90), mi = mu < 0.45 ? 0 : mu < 0.8 ? 1 : 2;
    bikeI[mi].push({ x: b.x, z: b.z, heading: b.heading, lean: -0.1, col: pick(DISPLAY_COLS, hash3(b.x, b.z, 95)), display: 1 });
    nBikes++;
  }
  const tBikes = performance.now();

  // ---------------------------------------------------------------------------------------------------------------
  // 6.6 Ô TÔ ĐỖ: song song mép đường TRONG LÒNG (curbLine − 0,95 m); phố r: 2 bánh trên vỉa (nghiêng nhẹ)
  // ---------------------------------------------------------------------------------------------------------------
  const carI = [[], [], [], [], [], []];   // sedan, suv, hatch, taxi, truck, van
  const coachI = [], coveredI = [];          // W3-E: xe khách 11,4 m · ô tô phủ bạt
  // QA (W3-E): lý do loại ứng viên ô tô — 1 xa/dốc · 2 avoid/keepClear · 3 phía kè hồ · 4 phía công viên/quảng trường
  // · 5 sát camera pano · 6 gần nút giao · 7 vật cản (window.__hpProps.carRej / carRejPts [x,z,lý do]…)
  // carRejPts (≤ 180k số) chỉ giữ khi QA (trình duyệt tự động navigator.webdriver hoặc ?qa=1) — không nằm trong heap game thật
  const carRej = [0, 0, 0, 0, 0, 0, 0, 0], carRejPts = [];
  const QA_PTS = (() => { try { return navigator.webdriver === true || /[?&]qa=1/.test(location.search); } catch (e) { return false; } })();
  const CAR_COLS = [0xeeeeec, 0xeeeeec, 0xe4e4e1, 0x16171a, 0x16171a, 0xb4b8bc, 0x8e9398, 0x6c7176, 0x9a1d1d, 0x24406e, 0x6b5a48, 0xcfc4ae];
  const TAXI_COLS = [0xf4f4f0, 0x2f8f4e, 0x3aa35a, 0xe9e9e4, 0x2c5aa0].map((c) => fade(c, 0.78, 0.95));   // GFX N4: sơn xe bớt 'nhựa đồ chơi'   // trắng · xanh lá · xanh dương-trắng (taxi HP)
  const CAR_LEN = [4.5, 4.6, 3.9, 3.9, 4.8, 5.25];
  // hàng chợ lấn dải lòng đường + ba gác (LIFE.stallsRoad, hình chữ nhật dọc phố của chúng) — lưới 16 m; thân xe (tâm, trục u,
  // nửa dài ha, nửa rộng hb) chạm hình chữ nhật nào (SAT trên 2 trục của xe — đủ vì 2 bên gần như song song)?
  const STRIP = new Map(), skey = (i, j) => i * 65536 + j;
  for (const it of LIFE.stallsRoad) { const k = skey(Math.floor(it.x / 16), Math.floor(it.z / 16)); let a = STRIP.get(k); if (!a) STRIP.set(k, (a = [])); a.push(it); }
  const stripHit = (cx, cz, ux, uz, ha, hb) => {
    const ci = Math.floor(cx / 16), cj = Math.floor(cz / 16);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const it of STRIP.get(skey(i, j)) || []) {
      const dx = it.x - cx, dz = it.z - cz, su = Math.sin(it.heading), cu = Math.cos(it.heading);
      const c = Math.abs(su * ux + cu * uz), sn = Math.sqrt(Math.max(0, 1 - c * c));
      if (Math.abs(dx * ux + dz * uz) < ha + c * it.len / 2 + sn * it.hw && Math.abs(dz * ux - dx * uz) < hb + sn * it.len / 2 + c * it.hw) return true;
    }
    return false;
  };
  // lượt 1: gom ỨNG VIÊN (mọi kiểm tra) · lượt 2: lấy mẫu ĐỀU theo hash nếu vượt ngân sách (không "N đường đầu ăn hết")
  const carCand = [];
  // W3-E: đi dọc TỪNG TUYẾN (byRoad: cùng phố + cùng bên, đoạn nối tiếp) — phần dư bước được MANG sang đoạn kế (trước: mỗi
  // đoạn polyline tự bắt đầu lại ở 2-8 m và chừa 3 m cuối → phố cong bờ hồ chia đoạn 10-25 m gần như không còn chỗ đỗ:
  // pano_028/033 Nguyễn Đức Cảnh ảnh thật kín ô tô phía nhà, game không chiếc nào trong 18 m)
  const carSides = [];
  for (const list of byRoad.values()) for (let i = 0; i < list.length; i++) {
    const S = list[i], nx2 = list[i + 1];
    const pv = i > 0 && list[i - 1].si === S.si - 1 ? list[i - 1] : null;
    const ang = (A, B) => Math.acos(Math.max(-1, Math.min(1, A.ux * B.ux + A.uz * B.uz)));
    const nn = nx2 && nx2.si === S.si + 1 ? nx2 : null;
    carSides.push([S, !!pv, !!nn && S.ux * nn.ux + S.uz * nn.uz > 0.978, pv ? ang(pv, S) : 0, nn ? ang(S, nn) : 0]);
  }
  let carry = 0;
  for (const [S, cont, straightNext, bend, bendNext] of carSides) {
    // mức 0 CÓ pano (ảnh không thấy ô tô đỗ): 0,1 từng cho 68% pano "không ô tô" vẫn có xe ≤ 30 m (đo khớp bằng
    // chứng) → 0,04; mức 0 do KHÔNG có pano (ngoại vi > 900 m): s/t 0,1 → 0,2 (W3-E, FP-5 "nâng nền s/t không bằng chứng").
    // Phố r (W3-E): pano "ô tô đỗ ven đường" 0,1 → 0,4, "đỗ kín hai bên" 0,3 → 0,75 (pano_501/506/496/547/432: phố biệt
    // thự/khu dân cư kín ô tô 2 bên mà game trống); r không pano trong lõi 0,1 → 0,15.
    // W3-E: mức lấp tính TẠI TỪNG Ô ĐỖ theo pano gần nhất (≤ 60 m) — trước: 1 pano ở GIỮA đoạn polyline cho cả đoạn
    // (Quang Trung = 1 đoạn thẳng 858 m: pano giữa đoạn "không ô tô" → 0,04 suốt phố, pano_005 ảnh thật 2 xe sát camera)
    const fillAt = (x, z) => {
      // Đợt 6 W6-D: view ảnh thật thấy chỗ đỗ → tỉ lệ lấp từ MẬT ĐỘ ô tô ρ của nửa khung: đi dọc phố lấp được = xe ~6 m (dài +
      // khe 0,7–2,3), trượt = ~11 m ⇒ ρ = f/(6f + 11(1−f)) ⇒ f = 11ρ/(1 + 5ρ)
      // (tra ở DẢI ĐỖ curb − 0,95, không ở tim đường: tim đường nằm ngay trục nhìn dọc phố → nửa khung trái/phải lật ngẫu nhiên)
      if (HAS_VIEW_EV) { const la = XS(S).curb - 0.95, q = evDensity(x + S.nx * la, z + S.nz * la, EV_CAR); if (q >= 0) { const r = q * EV_CAR_K; return Math.min(0.95, 11 * r / (1 + 5 * r)); } }
      const e = evAt(x, z), lvl = e ? e[3] : (Math.hypot(x, z) < 900 ? 1 : 0);
      const f = S.c === 'r' ? (e ? [0.0, 0.4, 0.75][lvl] : [0.0, 0.15, 0.15][lvl]) : [e ? 0.04 : 0.2, 0.42, 0.78][lvl];
      return S.c === 'p' && !(e && e[3] >= 1) ? f * 0.7 : f;   // đại lộ: bớt 30% — trừ khi pano thấy ô tô đỗ
    };
    const roll = S.c === 'r';
    const X = XS(S);
    const lat = roll ? X.curb - 0.05 : X.curb - 0.95;
    // khúc cua > 12° (phản biện r2: sedan + van chồng thân ở góc trong khúc cua 76° phố r, −439,885): xe đầu đoạn mới lùi
    // khỏi khớp |lat|·tan(θ/2) + 1 m (phía trong khúc cua 2 đoạn chụm lại)
    let s = cont ? Math.max(bend > 0.21 ? 1 + Math.abs(lat) * Math.tan(Math.min(bend, 1.4) / 2) : 0.3, carry) : 2 + hash3(S.ax, S.az + S.side, 101) * 6;
    while (s < S.L - 0.5) {
      const x0 = S.ax + S.ux * s, z0 = S.az + S.uz * s;
      const hc = hash3(x0, z0, 102);
      const mu = hash3(x0, z0, 103);
      // sedan 32% · SUV 22% · hatch 18% · van/minibus 11% · taxi 8% · tải nhỏ 9%
      let mi = mu < 0.32 ? 0 : mu < 0.54 ? 1 : mu < 0.72 ? 2 : mu < 0.83 ? 5 : mu < 0.91 ? 3 : 4;
      // W3-E: dãy XE KHÁCH (pano ≤ 40 m "xe khách đỗ nối đuôi" — Bến Bính 441, bến Tam Bạc…) thay ô tô ở phố s/t/p
      const ex = evAt(x0, z0, 40);
      // (W6-D: chỗ ảnh thật thấy dải đỗ — có số ô tô theo view — KHÔNG đổi thành xe khách: số đếm ảnh là ô tô con; pano_273_h180 cả
      // dãy xe khách trắng nơi ảnh thật là sedan)
      if (!roll && ex && (ex[9] & 32) && hash3(x0, z0, 109) < 0.7 && !(HAS_VIEW_EV && evDensity(x0 + S.nx * (XS(S).curb - 0.95), z0 + S.nz * (XS(S).curb - 0.95), EV_CAR) >= 0)) mi = 6;
      const len = mi === 6 ? 11.4 : CAR_LEN[mi];
      if (hc >= fillAt(x0, z0)) { s += len + 2 + hash3(x0, z0, 104) * 9; continue; }
      const sc = s + len / 2;
      // xe phải nằm trọn trong đoạn (đầu xe chừa 1 m), trừ khi đoạn kế THẲNG hàng (< 12°): được chồm qua khớp tới 0,3 m cuối
      if (sc > S.L - (straightNext ? 0.3 : len / 2 + 1 + (bendNext > 0.21 ? Math.abs(lat) * Math.tan(Math.min(bendNext, 1.4) / 2) : 0))) break;
      // xe khách rộng 2,5 m (nửa 1,26): tâm lùi curbLine − 1,35 (ở −0,95 thân chồm 0,31 m lên bó vỉa — phản biện W3-E, 441)
      const latV = mi === 6 ? X.curb - 1.35 : lat;
      const x = S.ax + S.ux * sc + S.nx * latV, z = S.az + S.uz * sc + S.nz * latV;
      // camera pano nằm giữa lòng đường: ô tô đỗ có ĐẦU XE sát camera che gần nửa khung hình mà ảnh thật ở đó trống
      // (đo: van 5,25 m trước pano_102 — tâm 8,5 m nhưng đầu xe ~6 m, ảnh thật không có xe) → kiểm tra viên nang (tâm
      // + 2 đầu xe) quanh 551 điểm chụp: 6,5 m (van/tải 8 m); pano ghi "ô tô đỗ dày/hai bên" (car 2) thì xe đỗ sát
      // camera là ĐÚNG ảnh thật → chỉ 4/5 m. (Vòng tròn 7,5/9 m quanh TÂM cho mọi pano từng bớt 16% ô tô — quá tay.)
      // Phản biện: pano "ô tô dày" vẫn để van+taxi đỗ 3-5 m trước camera (pano_024 kín khung, ảnh thật xe ở xa hơn) →
      // pano "dày": TÂM xe ≥ 7,5 m (van/tải 8,5 m), 2 đầu xe ≥ 5,5/6,5 m (thay 4/5 m chỉ xét viên nang; 7 m vẫn để
      // SUV tâm 7,3 m chiếm 1/4 khung pano_024). Không "dày": đầu xe ≥ 6,5/8 m (tâm tự ≥ ~8 m vì xe song song lề).
      const ec = evAt(x, z), dense = !!(ec && ec[3] >= 2);
      // W3-E: pano KHÔNG nhắc ô tô đỗ giữ luật WP7 (pano_024/102: van đỗ sát camera che nửa khung mà ảnh thật trống).
      const seen = !!(ec && ec[3] >= 1);
      const coachEv = mi === 6;   // xe khách: CHÍNH là bằng chứng của pano (441 "xe khách đỗ nối đuôi" trước camera)
      // AUDIT3 FP-5 PARKVEH: "viên nang 6,5-8 m quanh MỌI camera pano bỏ chính những xe gần camera nhất" — pano CÓ ô tô đỗ:
      // xe con tâm ≥ 4,5 m / đầu xe ≥ 3,5 m (đỗ sát cạnh camera như ảnh 005/501/506). VAN/TẢI (khối cao 2,1-2,5 m che nửa
      // khung): nới 6,5/5,5 m CHỈ khi pano "ô tô đỗ dày" (car 2) — phản biện r2: car 1 "taxi đỗ/chạy" (102) / "ô tô con đỏ
      // đỗ" (276) từng đặt lại van trắng / tải xanh 4-6 m trước camera mà ảnh thật trống → car 1 giữ luật WP7 8/8 m cho van/tải
      const rp = coachEv ? 5 : mi >= 4 ? (dense ? 5.5 : 8) : (seen ? 3.5 : 6.5), rc = coachEv ? 6 : mi >= 4 ? (dense ? 6.5 : 8) : (seen ? 4.5 : 6.5), hx = S.ux * len / 2, hz = S.uz * len / 2;
      // W3-E: bỏ luật cũ "lakeSD > 18" (cấm ô tô trong 18 m quanh MỌI hồ → phố Quang Trung/Nguyễn Đức Cảnh ven hồ trống
      // trơn, pano 005/028/033 thật có ô tô đỗ phía NHÀ). Nay chỉ cấm phía KÈ/promenade (đi ra phía vỉa hè này lại gần hồ
      // hơn) và sát mép nước (< 6 m); cấm cả bên phố mà phía vỉa là công viên/quảng trường/promenade (322, 542, 065).
      const lakeSide = () => { if (!lakeLess(x, z, 40)) return false; const lk = lakeSD(x, z); return lk < 6 || (lk < 40 && lakeSD(x + S.nx * 6, z + S.nz * 6) < lk - 1.5); };
      // phía công viên/quảng trường (giữa vỉa, rồi sau mặt tiền tới +18 m — parkBehind)
      const parkSide = () => openReal(x + S.nx * (X.sw * 0.5 + 0.95), z + S.nz * (X.sw * 0.5 + 0.95)) || parkBehind(x, z, S.nx, S.nz, X.fac - lat);
      // thứ tự kiểm: rẻ trước (camera pano, nút giao, vật cản) — lakeSD (đa giác hồ) + openReal là 2 truy vấn đắt nhất
      let why = !(x * x + z * z < R_MAX * R_MAX && flat(x, z)) ? 1 : (avoid(x, z) || clearAt(x, z)) ? 2
        : (panoNear(x, z, rc) || panoNear(x + hx, z + hz, rp) || panoNear(x - hx, z - hz, rp)) ? 5 : 0;
      // nút giao: không đỗ trong 12 m tính từ LÒNG phố p/s cắt ngang (t/r 6,6 m); ngõ h/w (không vỉa) 4,5 m như cũ (pano 065/193/327:
      // ô tô đỗ chắn làn rẽ ở miệng giao lộ)
      // Đợt 6 W6-D: ảnh thật thấy ô tô đỗ ở đây (mật độ view > 0) → nút giao chỉ cấm 7 m (ảnh: xe đỗ sát miệng giao lộ là thường;
      // 12 m từng loại 1.341 ứng viên quanh 32 pano đọc ảnh — ô tô game chỉ ~0,5 số ảnh)
      const xr = HAS_VIEW_EV && evDensity(x, z, EV_CAR) > 0 ? 7 : 12;
      if (!why) for (const dd of [-len / 2 - 0.5, 0, len / 2 + 0.5]) { if (roadIdx.nearCross(x + S.ux * dd, z + S.uz * dd, S.ri, xr, 4.5)) { why = 6; break; } }
      if (!why && obst.hit(x, z, mi === 6 ? 1.2 : 0.9)) why = 7;
      // phản biện W3-E: cả THÂN xe (không chỉ tâm) — 25 xe đỗ từng trùm hàng chợ lấn lòng đường / cọc bạt / cán ô cách tâm
      // 1-2,5 m dọc thân (353, 518, 125). Vòng tròn trong obst (cột, gốc cây, cọc) + hình chữ nhật THẬT của hàng lấn lòng đường
      // và ba gác (obst chỉ ghi 0,6 m cho sạp dài 2,2 m)
      if (!why && (obst.rectHit(x, z, S.ux, S.uz, len / 2, mi === 6 ? 1.26 : 0.85) || stripHit(x, z, S.ux, S.uz, len / 2 + 0.15, mi === 6 ? 1.3 : 0.95))) why = 7;
      if (!why) why = lakeSide() ? 3 : parkSide() ? 4 : 0;
      let ok = !why;
      if (why) { carRej[why]++; if (QA_PTS && carRejPts.length < 60000) carRejPts.push(+x.toFixed(1), +z.toFixed(1), why); }
      if (ok && mi === 6) for (const dd of [-4, 4]) if (obst.hit(x + S.ux * dd, z + S.uz * dd, 0.9)) { ok = false; break; }
      // phố r: 2 bánh trên vỉa → không đè hàng xe máy / quán / xe đẩy đã đặt trên các ô vỉa hè dọc thân xe
      let k0 = 0, k1 = -1;
      if (ok && roll) {
        if (inBuilding(x + S.nx * 1.0, z + S.nz * 1.0)) ok = false;
        k0 = Math.max(0, Math.floor((s - 0.3 - S.off) / CELL)); k1 = Math.min(S.n - 1, Math.floor((s + len + 0.3 - S.off) / CELL));
        for (let q = k0; ok && q <= k1; q++) if (S.occ[q] & (OCC_BIKE | OCC_SHOP)) ok = false;
      }
      // ô tô phủ bạt: CHỈ phố r khu dân cư (5%) hoặc pano nói "phủ bạt" (35%) — bản đầu 6% mọi phố ngoài lõi đặt khối xanh
      // xám ngay cạnh camera pano_028 (ảnh thật: sedan đen)
      if (ok) carCand.push({ S, x, z, mi, len, roll, k0, k1, cov: mi < 6 && hash3(x, z, 110) < ((ec && (ec[9] & 64)) ? 0.35 : roll ? 0.05 : 0) });
      s += len + 0.7 + hash3(x0, z0, 107) * 1.6;
    }
    carry = s - S.L;   // mang phần dư sang đoạn nối tiếp (âm = xe vừa bị chặn ở cuối đoạn → bắt đầu sát khớp)
  }
  const keepCar = Math.min(1, BUDGET.cars / Math.max(1, carCand.length));
  let nCars = 0;
  for (const C of carCand) {
    const { S, x, z, mi, len, roll } = C;
    if (keepCar < 1 && hash3(x, z, 108) >= keepCar) continue;
    if (gateClearanceAt(x, z, Math.hypot(len / 2, mi === 6 ? 1.26 : .95)) || bridgeClearanceAt(x, z, Math.hypot(len / 2, mi === 6 ? 1.26 : .95))) continue; // HVT1: whole parked body
    // giao thông bên PHẢI: bên side>0 (pháp tuyến (uz,−ux)) là bên TRÁI khi nhìn theo u → xe đỗ đó quay ngược u
    const dirSign = S.side > 0 ? -1 : 1;
    const heading = headZ(S.ux * dirSign, S.uz * dirSign) + (hash3(x, z, 105) - 0.5) * 0.04;
    // nâng phía vỉa hè: local +X = (cosθ, −sinθ); nếu nó chỉ ra vỉa (n) → quay dương quanh trục dọc
    const lxDotN = Math.cos(heading) * S.nx - Math.sin(heading) * S.nz;
    const col = mi === 3 ? pick(TAXI_COLS, hash3(x, z, 106)) : mi === 4 ? pick([0xf0f0ec, 0xf0f0ec, 0x35568a, 0xd8d4c8], hash3(x, z, 106))
      : mi === 5 ? pick([0xf2f2ef, 0xf2f2ef, 0xe6e6e2, 0xb9bdc1, 0x9aa0a6, 0x1f3f73], hash3(x, z, 106)) : pick(CAR_COLS, hash3(x, z, 106));
    // phố r: bánh phía lề đứng trên MẶT ĐANG VẼ ở đó (vỉa +0,14 so với lòng → nghiêng lên ~0,09 rad như cũ; dot3 cũ
    // phố r không vỉa → nền thấp hơn lòng ~0,1 m → nghiêng xuống mép lòng). Vệt bánh ~1,55 m.
    let rl = 0, yo = 0;
    if (roll) {
      const dy = Math.max(-0.12, Math.min(0.16, surfY ? yAt(x + S.nx * 0.78, z + S.nz * 0.78) - yRoad : SIDEWALK_TOP - ROAD_TOP));
      rl = (lxDotN > 0 ? 1 : -1) * Math.atan2(dy, 1.55); yo = dy * 0.46;
    }
    if (mi === 6) {   // xe khách: sơn trắng + sọc hãng (màu instance), không nghiêng
      coachI.push({ x, z, heading, col: pick([0x2c5aa0, 0xc8302a, 0x2f8f4e, 0xe08a1e, 0x1f3f73, 0x6a2a7a], hash3(x, z, 111)), len, hw: 1.3 });
      for (const dd of [-4, 0, 4]) ctx.addCollider(x + S.ux * dd, z + S.uz * dd, 1.25);
    } else if (C.cov) {   // ô tô phủ bạt (khu dân cư; pano "ô tô phủ bạt") — vẫn là xe đỗ cho giao thông né
      coveredI.push({ x, z, heading, roll: rl, yo, col: pick([0xb9bcc0, 0xc8cacb, 0x9fa4a8, 0xaeb2b4, 0x3a5f8a], hash3(x, z, 112)), len: 4.6, hw: 0.95 });   // bạt bạc (đa số) / xanh
      for (const dd of [-len * 0.28, len * 0.28]) ctx.addCollider(x + S.ux * dd, z + S.uz * dd, 0.85);
    } else {
      carI[mi].push({ x, z, heading, roll: rl, yo, col, len });
      for (const dd of [-len * 0.28, len * 0.28]) ctx.addCollider(x + S.ux * dd, z + S.uz * dd, 0.85);
    }
    obst.add(x, z, len / 2);
    if (roll) for (let q = C.k0; q <= C.k1; q++) S.occ[q] |= OCC_CAR;   // người đi bộ phố r không xuyên xe
    nCars++;
  }
  // ô tô đỗ trong BÃI XE của địa danh (world.js khối 'bvviettiep' → ctx.lotCars {x, z, heading, y, mi?, col?}; collider do world.js
  // đặt) — vào cùng kit carI (instanced gần/vừa/xa) → 0 draw call thêm; ngoài BUDGET.cars (không bớt xe đỗ ven phố)
  let nLotCars = 0;
  for (const c of (ctx.lotCars || [])) {
    const mi = c.mi >= 0 && c.mi < 6 ? c.mi : 0;
    // HVT1: authored parking lots share the rule; detach their two prebuilt body colliders.
    if (gateClearanceAt(c.x, c.z, Math.hypot(CAR_LEN[mi] / 2, .95)) || bridgeClearanceAt(c.x, c.z, Math.hypot(CAR_LEN[mi] / 2, .95))) {
      for (const d of [-1.3, 1.3]) {
        const x = c.x + Math.sin(c.heading) * d, z = c.z + Math.cos(c.heading) * d;
        const hit = ctx.colliders?.find(q => q.r === .85 && Math.hypot(q.x - x, q.z - z) < .01);
        if (hit) hit.x = hit.z = 1e7;
      }
      continue;
    }
    carI[mi].push({ x: c.x, z: c.z, heading: c.heading, roll: 0, yo: 0, y: c.y, col: c.col ?? pick(CAR_COLS, hash3(c.x, c.z, 106)), len: CAR_LEN[mi] });
    nLotCars++;
  }
  const tCars = performance.now();

  // ---------------------------------------------------------------------------------------------------------------
  // 6.7 NGƯỜI: đứng cạnh hàng xe/cửa hàng, đi qua-lại trên khoảng vỉa hè trống (GPU), ngồi ghế nhựa (ở 6.4)
  // ---------------------------------------------------------------------------------------------------------------
  for (const S of sides) {
    let k = 0;
    // W4-B: vỉa ≥ 3,4 m — người đi bộ đi được dải SÁT MẶT TIỀN sau mũi hàng xe máy (mũi xe ở parkingLine + 0,9 m, còn ≥ 0,6 m)
    // → ô xe máy không chặn lối đi (hàng xe dày hơn từng bớt người đi bộ 404 → 317 trong đo node)
    const wideW = sidewalkW(S) >= 3.4, BLK = (wideW ? (OCC_SHOP | OCC_CAR | OCC_MKT) : (OCC_BIKE | OCC_SHOP | OCC_CAR | OCC_MKT)) | OCC_PED;   // Đ3-W5-C: + OCC_PED (cụm người lượt 1 đặt trước 6.7)
    while (k < S.n) {
      if (!S.ok[k] || S.occ[k] & BLK) { k++; continue; }
      let k1 = k, bikeRun = false; while (k1 < S.n && S.ok[k1] && !(S.occ[k1] & BLK)) { if (S.occ[k1] & OCC_BIKE) bikeRun = true; k1++; }
      const runL = (k1 - k) * CELL;
      const [x, z] = cellPos(S, k, parkingLine(S));
      const r0 = Math.hypot(x, z);
      const dens = r0 < 700 ? 1 / 34 : r0 < 1150 ? 1 / 60 : 1 / 110;
      if (runL >= 6 && hash3(x, z, 111) < runL * dens && !openSpace(x, z)) {
        let L = Math.min(runL - 2, 8 + hash3(x, z, 112) * 18);
        let sMid = (k + (k1 - k) / 2) * CELL;
        const lat0 = sidewalkW(S) >= 2.2 ? parkingLine(S) + (hash3(x, z, 113) - 0.5) * 0.6 : curbLine(S) + sidewalkW(S) * 0.55;
        // phản biện W4-B: lối đi SÁT MẶT TIỀN (facadeLine − 0,4) từng xuyên tường nhà thật chồm qua mặt tiền danh nghĩa
        // (người đi bộ vào nhà 7/404 → 34/338) → lấy mẫu CẢ QUÃNG đi (±L/2, mỗi 0,5 m, lat và lat ± 0,3) với inBuilding;
        // thử facadeLine − 0,4 → − 0,25 → − 0,7; vẫn chạm thì rút quãng đi về khúc trống dài nhất (≥ 6 m, quãng ngắn: gần trọn), không có thì bỏ.
        // Lối thường (không qua hàng xe) cũng kiểm như vậy
        // + lối qua hàng xe: không chạm thân xe đã đỗ (mũi xe ra tới ~0,9 m sau parkingLine; bản đầu 55/338 người đi xuyên xe)
        const clearAt = (la, s) => {
          for (const d of [-0.3, 0, 0.3]) { const [px, pz] = cellPos(S, 0, la + d, s - 0.5 * CELL); if (inBuilding(px, pz)) return false; }
          if (bikeRun) { const [px, pz] = cellPos(S, 0, la, s - 0.5 * CELL); if (nearPlaced(px, pz, 0.25)) return false; }
          return true;
        };
        const fit = (la) => {   // khúc trống dài nhất quanh sMid trong ±L/2 → [s giữa, dài] hoặc null
          let best = null, a0 = null; const sA = sMid - L / 2, sB = sMid + L / 2;
          for (let s = sA; s <= sB + 1e-6; s += 0.5) {
            const ok = clearAt(la, s);
            if (ok && a0 === null) a0 = s;
            if ((!ok || s + 0.5 > sB + 1e-6) && a0 !== null) { const e = ok ? s : s - 0.5; if (!best || e - a0 > best[1]) best = [(a0 + e) / 2, e - a0]; a0 = null; }
          }
          return best;
        };
        let lat = lat0, seg = null;
        // + phản biện W5-C: vỉa 2 dải xe (≥ 3,4 m) → thử thêm dải GIỮA 2 hàng xe (bó vỉa + 1,8 m — đuôi xe dải 1 tới ~+1,5 m)
        const midL = curbLine(S) + 1.8, midOK = wideW && midL < facadeLine(S) - 1.0;
        for (const la of bikeRun ? [facadeLine(S) - 0.4, facadeLine(S) - 0.25, facadeLine(S) - 0.7, ...(midOK ? [midL] : [])] : [lat0]) { const f = fit(la); if (f && (!seg || f[1] > seg[1] + 0.25)) { seg = f; lat = la; } if (seg && seg[1] >= L - 0.01) break; }
        if (seg && seg[1] >= Math.max(3.5, Math.min(6, L - 0.6))) {
          if (seg[1] < L - 0.01) { sMid = seg[0]; L = seg[1]; }
          const [wx, wz] = cellPos(S, 0, lat, sMid - 0.5 * CELL);
          walkI.push({ x: wx, z: wz, heading: Math.atan2(S.ux, S.uz), walk: [L, 1.05 + hash3(wx, wz, 114) * 0.45, hash3(wx, wz, 115), 1 + hash3(wx, wz, 116) * 4] });
          for (let q = k; q < k1; q++) S.occ[q] |= OCC_PED;
        }
      }
      k = k1 + 1;
    }
  }
  // người đứng: đầu hàng xe máy (chủ xe/trông xe) ~14%
  for (const R of bikeRows) {
    const S = R.S; if (!(S.occ[R.k0] & OCC_BIKE)) continue;
    if (hash3(R.x, R.z, 121) > 0.14) continue;
    const kk = R.k1 < S.n ? R.k1 : R.k0 - 1; if (kk < 0 || !S.ok[kk] || S.occ[kk] & (OCC_SHOP | OCC_POLE | OCC_CAR)) continue;
    const [x, z] = cellPos(S, kk, parkingLine(S) + 0.3, (hash3(R.x, R.z, 122) - 0.5));
    if (inBuilding(x, z) || obst.hit(x, z, 0.3)) continue;
    standI.push({ x, z, heading: Math.atan2(-S.nx, -S.nz) + (hash3(x, z, 123) - 0.5) * 2.4 });
  }
  placeClusters(false);   // Đ3-W5-C: cụm người tĩnh còn lại (sau người đi bộ)
  // ngân sách người: lấy mẫu đều TRONG 2 NHÓM (W3-E) — người chợ (bán ngồi ghế đẩu/khách đứng trước sạp, cờ `vendor`/`mk`,
  // dồn ở ~6.000 ô chợ) có ngân sách RIÊNG; nhóm chung (đi bộ + đứng/ngồi quán) giữ ngân sách cũ của dot3. Bản lấy mẫu
  // chung 1 nhóm: 7.500 ứng viên → giữ 26% → người đi bộ cả thành phố tụt 428 → 266 vì chợ đông người
  // + nhóm 3 (phản biện W3-E): khách ngồi quán đặt theo BIỂN HIỆU/bằng chứng (cờ `sp`, js/streetlife.js) — ~670 ứng viên mới
  // từng chen vào nhóm chung (người đi bộ 444 → 350)
  // Đ3-W5-C: + nhóm 4 `cl` (cụm người tĩnh) — ngân sách riêng
  const isMk = (p) => !!(p.mk || p.vendor), isSp = (p) => !!p.sp && !p.cl, isCl = (p) => !!p.cl;
  stats.pedsPre = [walkI.length, standI.length, sitI.length, standI.filter(isMk).length, sitI.filter(isMk).length, sitI.filter(isSp).length, standI.filter(isCl).length + sitI.filter(isCl).length];
  {
    const nMk = stats.pedsPre[3] + stats.pedsPre[4], nSp = stats.pedsPre[5], nCl = stats.pedsPre[6], nGen = walkI.length + standI.length + sitI.length - nMk - nSp - nCl;
    const kGen = Math.min(1, BUDGET.peds / Math.max(1, nGen)), kMk = Math.min(1, BUDGET.pedsMarket / Math.max(1, nMk)), kSp = Math.min(1, BUDGET.pedsSpill / Math.max(1, nSp)), kCl = Math.min(1, BUDGET.pedsCluster / Math.max(1, nCl));
    // phản biện W4-B: hàng xe máy dày + bỏ lối đi xuyên nhà làm người ĐI BỘ tụt 404 → 288 (ứng viên ngồi quán tăng theo ghế
    // nhựa) → trong nhóm chung người đi bộ được hệ số × 1,25, đứng/ngồi chia phần còn lại (tổng ngân sách người KHÔNG đổi)
    const nW = walkI.length, kW = Math.min(1, kGen * 1.4), kO = nGen > nW ? Math.max(0, Math.min(1, (kGen * nGen - kW * nW) / (nGen - nW))) : kGen;
    if (kGen < 1 || kMk < 1 || kSp < 1 || kCl < 1) for (const arr of [walkI, standI, sitI]) { const kg = arr === walkI ? kW : kO; let w = 0; for (const p of arr) if ((isCl(p) ? p.cl : hash3(p.x, p.z, 124)) < (isMk(p) ? kMk : isCl(p) ? kCl : isSp(p) ? kSp : kg)) arr[w++] = p; arr.length = w; }
    if (kCl < 1) { let w = 0; for (const p of stoolI) if (!(p.cl && p.cl >= kCl)) stoolI[w++] = p; stoolI.length = w; }   // ghế nhóm bị bỏ đi theo nhóm
  }
  // chân mọi đồ vỉa hè còn lại theo mặt đang vẽ (ô tô: yRoad riêng; dây đèn trang trí: y nền riêng)
  groundAll([...bikeI, bikeCov, stoolI, paraI, cartI, aframeI, binI, hydI, cabI, walkI, standI, sitI,
    LIFE.overI, LIFE.groundI, LIFE.spillI, LIFE.flagsHouse, LIFE.banners, LIFE.gates, LIFE.posts, LIFE.vines || [], LIFE.greenI || []]);   // + bụi/chậu cây (Đợt 7)
  const tPeds = performance.now();

  // ---------------------------------------------------------------------------------------------------------------
  // 6.8 DỰNG InstancedMesh + đăng ký cull
  // ---------------------------------------------------------------------------------------------------------------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), SC = new THREE.Vector3(), COL = new THREE.Color();
  const QR = new THREE.Quaternion(), ZAX = new THREE.Vector3(0, 0, 1);
  const meshes = [];
  let drawGroups = 0;
  const rejectedSupports = new Set(), placementRejects = [];
  const supportKey = it => it.x.toFixed(4)+','+it.z.toFixed(4);
  const solidGround = /^props_(furniture|clutter|aframes|market_(over|ground)|spill|green|gates)/;
  const supportDependents = /^props_(furniture|lamp_glow|lamp_pools|flags|people|market_produce)/;

  // list: item {x,z,heading,lean?,roll?,y?,yo?,sc?, v (biến thể), col?}
  function inst(name, geo, material, list, { y = yWalk, cast = true, rMin = 0, rMax = 900, keepBehind = 30, color = null, extra = null } = {}) {
    // Final emission contract: validate the actual selected model's support footprint.
    // This also covers late offsets, variants and generated market placements.
    if (solidGround.test(name) || supportDependents.test(name)) {
      const solid = solidGround.test(name), fresh = [];
      list = list.filter(it => {
        const key = supportKey(it);
        const bad = rejectedSupports.has(key) || (solid && !propFitsCarriageway(propFootprint(geo,it.v||0,it.g,1.6/(it.sc?.[1]||1)),it));
        if (!bad) return true;
        if (!rejectedSupports.has(key)) {
          rejectedSupports.add(key);placementRejects.push({type:name,x:it.x,z:it.z,variant:it.v||0});
          fresh.push(it);
        }
        return false;
      });
      // Detach only the collider belonging to each rejected support; the index
      // may already exist, so follow clearance's established detached sentinel.
      // GFX-N3: the old code rescanned every collider once per rejected support
      // (rejects x colliders). The filter above never reads colliders and a
      // detached collider (x = 1e7) can no longer match, so one pass after the
      // filter with the rejects bucketed per metre applies the SAME exact test
      // to every (collider, reject) pair that can pass it: a match needs
      // |dx| < .01 and |dz| < .01, hence the reject's cell is one of the (at most
      // four) cells of col +/- .011.
      if (fresh.length && ctx.colliders) {
        const cellsOf = new Map(), cellKey = (i, j) => i * 2097152 + j;
        for (const it of fresh) { const k = cellKey(Math.floor(it.x), Math.floor(it.z)); const a = cellsOf.get(k); if (a) a.push(it); else cellsOf.set(k, [it]); }
        for (const col of ctx.colliders) {
          if (!(col.r <= 2.2)) continue;
          const i0 = Math.floor(col.x - .011), i1 = Math.floor(col.x + .011), j0 = Math.floor(col.z - .011), j1 = Math.floor(col.z + .011);
          scan: for (let p = 0; p < 2; p++) {
            if (p && i1 === i0) break;
            for (let q = 0; q < 2; q++) {
              if (q && j1 === j0) break;
              const a = cellsOf.get(cellKey(p ? i1 : i0, q ? j1 : j0)); if (!a) continue;
              for (const it of a) if (Math.abs(col.x - it.x) < .01 && Math.abs(col.z - it.z) < .01) { col.x = 1e7; break scan; }
            }
          }
        }
      }
    }
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, material, list.length);
    const iv = new Float32Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      E.set(0, it.heading || 0, it.lean || 0, 'YXZ');      // lean = nghiêng quanh trục dọc xe (chân chống)
      Q.setFromEuler(E);
      if (it.roll) Q.multiply(QR.setFromAxisAngle(ZAX, it.roll));   // ô tô 2 bánh trên vỉa
      const yy = (typeof it.y === 'number' ? it.y : y) + (it.yo || 0);
      V.set(it.x, yy, it.z);
      M.compose(V, Q, it.sc ? SC.set(it.sc[0], it.sc[1], it.sc[2]) : S1);
      m.setMatrixAt(i, M);
      iv[i] = it.v || 0;
      if (color) { COL.setHex(color(it, i)); m.setColorAt(i, COL); }
    }
    // geometry RIÊNG mỗi InstancedMesh (attribute instanced gắn vào geometry) — clone rẻ (dùng chung buffer đỉnh)
    if (geo.attributes.iVar) { const g2 = new THREE.BufferGeometry(); for (const k in geo.attributes) if (k !== 'iVar') g2.setAttribute(k, geo.attributes[k]); g2.boundingSphere = geo.boundingSphere; m.geometry = g2; }
    m.geometry.setAttribute('iVar', new THREE.InstancedBufferAttribute(iv, 1));
    if (extra) extra(m, list);
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.name = name; m.castShadow = cast; m.receiveShadow = true;
    m.userData.propCast = cast;
    if (material.userData.depth) m.customDepthMaterial = material.userData.depth;
    scene.add(m); meshes.push(m); drawGroups++;
    cullRegister(m, rMin, rMax, keepBehind);
    if (GS) GS.bindLegacyBatch(CULL[CULL.length - 1], list);
    return m;
  }
  const tag = (list, v) => { for (const it of list) it.v = v; return list; };
  // XE MÁY / Ô TÔ / NGƯỜI = BỘ MÔ HÌNH CHUNG js/models_kit.js (W2-C — cùng nguồn với giao thông): MeshStandard (sơn
  // bóng, kính phản chiếu trời) từ TIER 2; xe ĐỖ không bật đèn ban đêm (lamps:false). Phụ kiện bật theo bit aOpt
  // (hash toạ độ: mũ treo gương, thùng sau, rổ xe cub, taxi, giá nóc, nón lá/mũ/tóc dài/khẩu trang/túi, ngồi).
  // gần: xe máy ~0,85-0,95k tam giác (≤ 50 m — xe 1,1 m cao ở 50 m còn ~16 px); xa: bóng dáng ~0,1k
  const NEAR_BIKE = LITE ? 40 : 50, FAR_BIKE = LITE ? 260 : 420;
  const matVeh = kitMaterial({ name: 'veh', shirts: true, std: !LITE });   // CHUNG với giao thông (bit PARKED tắt đèn)
  const kitOpt = (fn) => (m, list) => { const a = new Float32Array(list.length); list.forEach((it, i) => { a[i] = fn(it); }); m.geometry.setAttribute('aOpt', new THREE.InstancedBufferAttribute(a, 1)); };
  const seedOf = (it, k) => Math.floor(hash3(it.x, it.z, k) * 256);
  const parkedFar = () => optWord([OPT.PARKED], 0);
  const matPole = propMaterial({ name: 'pole', gate: [0.55, 0.45] });
  const matClut = propMaterial({ name: 'clutter', palA: [0xd8322a, 0x2a62c4, 0x2f9a4c, 0xe8e2d4, 0xd8322a, 0xf0b52c, 0x2a62c4, 0xe8e2d4].map((c) => fade(c, 0.8, 0.95)) });
  const matPed = kitMaterial({ name: 'props_ped', std: !LITE, walk: 'path' });
  const SHIRT = [0xe9e6df, 0xe9e6df, 0x3a6ea5, 0xb5473a, 0x4a7a52, 0x6a6f76, 0xd8b24a, 0xc86a92, 0x2f3540, 0xf2f2f0, 0x8a5a3c, 0x5c8fbf, 0xd96b2b];
  // vật liệu kính đèn/bóng đèn của RIÊNG props (cùng program với propMaterial) — cường độ chép từ sharedMats.lampGlow mỗi khung
  const glow = ctx.sharedMats && ctx.sharedMats.lampGlow;
  const matGlow = propMaterial({ name: 'glow' });
  matGlow.color.setHex(0xfff2c8); matGlow.emissive.setHex(0xffd890); matGlow.emissiveIntensity = 0;

  // xe máy: 3 kiểu kit (cub = xe số + rổ trước) — MỖI KIỂU 1 InstancedMesh (gộp biến thể bắt GPU xử lý mọi bộ đỉnh
  // cho mỗi xe: đo +0,27 M tam giác suy biến ở cam_spawn) + LOD xa chung. bikeI: 0 ga nhỏ · 1 xe số · 2 ga lớn · 3 cub
  const bikeKit = [['scooter', bikeI[0]], ['underbone', [...bikeI[1], ...bikeI[3].map((b) => ({ ...b, cub: 1 }))]], ['bigscooter', bikeI[2]]];
  const bikeOpt = (it) => optWord([OPT.PARKED, ...(hash3(it.x, it.z, 94) < 0.38 ? [OPT.MIRRORHELM] : []), ...(it.top ? [OPT.TOPBOX] : []), ...(it.cub ? [OPT.BASKET] : [])], seedOf(it, 96));
  for (const it of bikeI[2]) it.top = hash3(it.x, it.z, 95) < 0.4;
  const bikeTris = {};
  const allBikes = [...bikeI.flat(), ...bikeCov];   // W4-B: LOD xa (bóng dáng) chung cho cả xe phủ bạt
  const bikeColor = (it) => it.col;
  for (const [nm, list] of bikeKit) {
    const g = shared('bike_' + nm, () => motorbikeGeometry(nm)); bikeTris[nm] = triCount(g);
    inst('props_bike_' + nm, g, matVeh, list, { rMax: NEAR_BIKE, keepBehind: 25, color: bikeColor, extra: kitOpt(bikeOpt) });
  }
  inst('props_bikes_far', shared('bike_far_parked', () => motorbikeFarGeometry({ rider: false })), matVeh, allBikes, { rMin: NEAR_BIKE, rMax: FAR_BIKE, cast: false, color: bikeColor, extra: kitOpt(parkedFar) });
  // ô tô: 6 kiểu kit gần (taxi = hatchback + hộp đèn; ~40% "SUV" là MPV 7 chỗ) + 2 LOD xa CHUNG (scale theo kiểu):
  // ≤ 60 m đủ chi tiết (~1,9k tam giác) · 60-260 m thân loft thô (~0,28k, ô tô 1,5 m cao ở 60 m còn ~25 px) ·
  // 260-750 m hộp (~30 tam giác, vài px)
  const NEAR_CAR = LITE ? 50 : 60, MID_CAR = LITE ? 200 : 260, FAR_CAR = LITE ? 420 : 750;
  const carKit = {
    sedan: carI[0], suv: carI[1].filter((c) => hash3(c.x, c.z, 97) >= 0.4), mpv: carI[1].filter((c) => hash3(c.x, c.z, 97) < 0.4),
    hatch: [...carI[2], ...carI[3].map((c) => ({ ...c, taxi: 1 }))], truck: carI[4], van: carI[5],
  };
  const carOpt = (it) => optWord([OPT.PARKED, ...(it.taxi ? [OPT.TAXI] : []), ...(hash3(it.x, it.z, 98) < 0.3 ? [OPT.RACK] : [])], seedOf(it, 99));
  const carTris = {};
  const farCars = [];
  for (const nm in carKit) {
    const g = shared('car_' + nm, () => carGeometry(nm)); carTris[nm] = triCount(g);
    inst('props_car_' + nm, g, matVeh, carKit[nm], { y: yRoad, rMax: NEAR_CAR, color: (it) => it.col, extra: kitOpt(carOpt) });
    const f = CAR_FAR_SCALE[nm];
    // hw: nửa bề ngang THẬT của mô hình (kể cả gương) — cho giao thông né xe đỗ (xe 16 chỗ 1,18 m, SUV ~1,1 m; không phải 0,9 m)
    const hw = +Math.max(g.boundingBox.max.x, -g.boundingBox.min.x).toFixed(3);
    for (const c of carKit[nm]) { c.hw = hw; farCars.push({ ...c, sc: [f[2], f[1], f[0]] }); }
    if (nm === 'hatch') for (const c of carI[3]) c.hw = hw;   // taxi: bản sao {...c, taxi} ở trên, gốc trong carI[3]
  }
  // = parkedCars (mỗi phần tử có hw) — W3-E: + xe khách (hw 1,3, dài 11,4) + ô tô phủ bạt
  const allCars = [...carI.flat(), ...coachI, ...coveredI];
  // W3-E: xe khách / ô tô phủ bạt — mô hình riêng (vật liệu props, sơn = instanceColor)
  const matCar2 = propMaterial({ name: 'car2' });
  inst('props_coaches', modelCoach(G), matCar2, coachI, { y: yRoad, rMax: LITE ? 260 : 500, color: (it) => it.col });
  inst('props_cars_covered', modelCoveredCar(G), matCar2, coveredI, { y: yRoad, rMax: LITE ? 200 : 400, color: (it) => it.col });
  // W4-B: xe máy phủ bạt (gần ≤ NEAR_BIKE như xe máy kit; xa = bóng dáng xe máy chung ở props_bikes_far)
  inst('props_bike_cov', modelCoveredBike(), matCar2, bikeCov, { rMax: NEAR_BIKE, keepBehind: 25, color: (it) => it.col });
  inst('props_cars_mid', shared('car_far', carFarGeometry), matVeh, farCars, { y: yRoad, rMin: NEAR_CAR, rMax: MID_CAR, cast: false, color: (it) => it.col, extra: kitOpt(parkedFar) });
  inst('props_cars_far', shared('car_far2', carFar2Geometry), matVeh, farCars, { y: yRoad, rMin: MID_CAR, rMax: FAR_CAR, cast: false, color: (it) => it.col, extra: kitOpt(parkedFar) });
  // CỘT & ĐÈN (gần: 6 biến thể / xa: 5 biến thể)
  const NEAR_POLE = LITE ? 140 : 200, FAR_POLE = LITE ? 600 : 1100;
  const poleTint = (it) => { if (it.col) return it.col; const v = 0.86 + hash3(it.x, it.z, 131) * 0.2; COL.setRGB(v, v, v * 0.98); return COL.getHex(); };
  const posts = [], bulbs = [];
  const lightRuns = safeLightRuns(ctx.stringLightPaths || [], {
    surfaceAt: ctx.roadSurfaceAt || (() => 0), groundHeight: groundHeightNoDeck, isWater, landH: LAND_H,
  });
  for (const run of lightRuns) {
    let prev = null;
    for (const p of run) {
      posts.push({ ...p, heading: 0, col: 0xffffff });
      if (prev) for (let k = 1; k < 7; k++) {
        const t = k / 7, sag = Math.sin(t * Math.PI) * 0.55;
        bulbs.push({ x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t,
          heading: 0, y: prev.y + (p.y - prev.y) * t + 3.55 - sag });
      }
      prev = p;
    }
  }
  for (const L of cobraI) L.col = 0xffffff;
  for (const L of ornI) L.col = 0xffffff;
  // W3-E: nhóm cột/đèn CHÍNH (~1.300 cột: 5 biến thể — gộp thêm biến thể làm mọi cột gánh đỉnh suy biến) + nhóm 2 riêng
  // (đèn gang 3 cầu vườn hoa / 2 cầu ven hồ / 5 cầu quảng trường Nhà hát + trạm biến áp kiốt — vài trăm instance);
  // cọc băng rôn = cọc dây đèn (scale y)
  for (const p of LIFE.posts) posts.push(p);
  const furnNear = [tag(GS ? [] : poleI, 0), tag(GS ? [] : poleLampI, 1), tag(GS ? [] : trafoI, 2), tag(cobraI, 3), tag(posts, 4)].flat();
  const postGeo = () => mergeParts([finish(cyl(0.07, 0.09, 3.6, 6, 0, 1.8, 0), 0x5a5f66)]);
  inst('props_furniture', variants([modelPole(), modelPoleLamp(), modelTransformer(), modelCobra(), postGeo()]), matPole, furnNear, { rMax: NEAR_POLE, color: poleTint });
  const furn2 = [...ornI.map((o) => ({ ...o, v: o.globes === 2 ? 1 : o.globes === 5 ? 2 : 0 })), ...kioskI.map((k) => ({ ...k, v: 3 }))];
  inst('props_furniture2', variants([modelOrnate(), modelOrnate2(G), modelOrnate5(G), modelKiosk(G)]), matPole, furn2, { rMax: NEAR_POLE, color: poleTint });
  const farVar = { 0: 0, 1: 0, 2: 1, 3: 2 };
  const furnFar = [...furnNear.filter((it) => it.v in farVar).map((it) => ({ ...it, v: farVar[it.v] })), ...ornI.map((o) => ({ ...o, v: 3 }))];
  inst('props_furniture_far', variants([modelPoleFar(), modelTransformerFar(), modelCobraFar(), modelOrnateFar()]), matPole, furnFar, { rMin: NEAR_POLE, rMax: FAR_POLE, cast: false, color: poleTint });
  // KÍNH ĐÈN / CẦU ĐÈN / BÓNG ĐÈN DÂY (1 draw call, không đổ bóng)
  const glowList = [
    ...glassI.filter((g) => g.reach === LAMP_REACH).map((g) => ({ ...g, v: 0 })),
    ...(GS ? [] : glassI.filter((g) => g.reach !== LAMP_REACH)).map((g) => ({ ...g, v: 1 })),
    ...ornI.filter((o) => o.globes !== 2 && o.globes !== 5).map((o) => ({ x: o.x, z: o.z, y: o.y, heading: o.heading, v: 2 })),
    ...bulbs.map((b) => ({ ...b, v: 3 })),
  ];
  const bulbGeo = () => mergeParts([finish(new THREE.IcosahedronGeometry(0.07, 0), 0xffffff)]);
  inst('props_lamp_glow', variants([modelLampGlass(LAMP_REACH, LAMP_H + 0.01), modelLampGlass(POLE_LAMP_ARM.reach + 0.08, POLE_LAMP_ARM.y + 0.07), modelOrnateGlobes(), bulbGeo()]), matGlow, glowList, { rMax: FAR_POLE, cast: false });
  // W3-E: cầu đèn gang 2/5 cầu (35 cột) — nhóm RIÊNG: gộp làm biến thể 4/5 của nhóm kính đèn (~460 instance thấy được, đa số
  // bóng đèn dây/kính đèn cao áp) khiến MỌI instance gánh +140 tam giác suy biến (đo khung chợ 446: +64k tam giác)
  const glow2 = ornI.filter((o) => o.globes === 2 || o.globes === 5).map((o) => ({ x: o.x, z: o.z, y: o.y, heading: o.heading, v: o.globes === 2 ? 0 : 1 }));
  if (glow2.length) inst('props_lamp_glow2', variants([modelOrnate2Globes(G), modelOrnate5Globes(G)]), matGlow, glow2, { rMax: FAR_POLE, cast: false });
  // ĐỒ LẶT VẶT (1 draw call): ghế nhựa, ô dù, xe đẩy, thùng rác, trụ cứu hoả, tủ điện
  const NEAR_CL = LITE ? 140 : 260;
  // GFX N4: bảng màu gốc (đỏ/xanh/vàng thuần) qua fade() — nhựa ghế bạc nhẹ, bạt ô dù bạc nhiều hơn
  const STOOL_COLS = [0xd8322a, 0xd8322a, 0x2a62c4, 0x2a62c4, 0x2f9a4c, 0xe8e2d4].map((c) => fade(c, 0.82, 0.95));
  const PARA_COLS = [0xd8322a, 0x2a62c4, 0xe8a42c, 0x2f9a4c, 0xe8e2d4, 0xc0392b].map((c) => fade(c, 0.66, 0.95));
  const CART_COLS = [0x2a62c4, 0xd8322a, 0xe8e2d4, 0x2f9a4c, 0xe8a42c].map((c) => fade(c, 0.72, 0.95));
  for (const it of stoolI) it.col = pick(STOOL_COLS, hash3(it.x, it.z, 141));
  for (const it of paraI) if (it.col === undefined) it.col = pick(PARA_COLS, hash3(it.x, it.z, 142));
  for (const it of cartI) it.col = pick(CART_COLS, hash3(it.x, it.z, 143));
  for (const it of hydI) it.col = 0xffffff;
  const clutter = [tag(stoolI, 0), tag(paraI, 1), tag(cartI, 2), tag(binI, 3), tag(hydI, 4), tag(cabI, 5)].flat();
  inst('props_clutter', variants([modelStoolSet(), modelParasol(), modelCart(), modelBin(), modelHydrant(), modelCabinet()]), matClut, clutter, { rMax: NEAR_CL, color: (it) => it.col });
  // W3-E: chợ (ô dù/bạt · sạp/mẹt/sọt/bạt đất/bao tải/ghế đẩu · giá áo/hoa/chậu cây/nội thất/bàn thờ/đồ chơi/hàng chồng),
  // cờ treo nhà, băng rôn, cổng chào — js/streetlife.js
  for (const m of buildStreetLifeMeshes({ G, inst, LITE }, LIFE)) if (m) m.userData.streetLife = true;
  function emitAFrames(rows) {
    if (!rows.length) return;
    const aTex = aframeTexture();
    const aMat = new THREE.MeshLambertMaterial({ map: aTex, side: THREE.DoubleSide });
    aMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vMapUv * vec2(0.25, 0.5) + vec2(mod(aCell, 4.0) * 0.25, (1.0 - floor(aCell / 4.0)) * 0.5);\n#endif');
    };
    aMat.customProgramCacheKey = () => 'hp_props_aframe_v1';
    inst('props_aframes', modelAFrame(), aMat, rows, { rMax: NEAR_CL * 0.7, extra: (m, list) => {
      const a = new Float32Array(list.length); list.forEach((it, i) => { a[i] = it.cell; });
      m.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(a, 1));
    } });
  }
  emitAFrames(aframeI);
  if (GS) {
    const lists = [stoolI, paraI, cartI, aframeI, LIFE.overI, LIFE.groundI];
    const emitted = lists.map(list => list.length);
    GS.onLegacyFlush(() => {
      const [stools, parasols, carts, aframes, overI, groundI] = lists.map((list, i) => {
        const rows = list.slice(emitted[i]); emitted[i] = list.length; return rows;
      });
      groundAll([stools, parasols, carts, aframes, overI, groundI]);
      for (const it of stools) it.col = pick(STOOL_COLS, hash3(it.x, it.z, 141));
      for (const it of parasols) if (it.col === undefined) it.col = pick(PARA_COLS, hash3(it.x, it.z, 142));
      for (const it of carts) it.col = pick(CART_COLS, hash3(it.x, it.z, 143));
      const rows = [tag(stools, 0), tag(parasols.filter(it => !it.dead), 1), tag(carts, 2)].flat();
      if (rows.length) inst('props_clutter', variants([modelStoolSet(), modelParasol(), modelCart(), modelBin(), modelHydrant(), modelCabinet()]), matClut, rows, { rMax: NEAR_CL, color: it => it.col });
      emitAFrames(aframes);
      if (overI.length || groundI.length) buildStreetLifeMeshes({ G, inst, LITE }, { ...LIFE, overI, groundI, spillI: [], greenI: [], flagsHouse: [], banners: [], gates: [], posts: [], vines: [], stats: {} });
      GS.bindLegacyColliders({ seating: stools, umbrellas: [...parasols, ...overI], carts, standees: aframes, stalls: groundI, people: [...sitI, ...standI] }, ctx.colliders || [], streetColliderStart);
    });
  }
  // cờ treo cột đèn đại lộ
  if (flagI.length) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 86;
    const g = cv.getContext('2d');
    g.fillStyle = '#da251d'; g.fillRect(0, 0, 128, 86);
    g.fillStyle = '#ffdd00'; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 11.7 : 28; const xx = 64 + Math.cos(a) * rr, yy = 43 + Math.sin(a) * rr; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
    g.closePath(); g.fill();
    const ft = new THREE.CanvasTexture(cv); ft.colorSpace = THREE.SRGBColorSpace;
    const fg = new THREE.PlaneGeometry(1.2, 0.8); fg.translate(0.62, 0, 0);
    inst('props_flags', fg, new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide }), flagI.map((f) => ({ ...f, y: f.y + 6.1 })), { rMax: FAR_POLE * 0.6, cast: false });
  }
  // NGƯỜI (kit, 1 draw call): đi qua-lại / đứng / NGỒI ghế nhựa — CÙNG một mô hình, dáng do vertex shader (bit SIT:
  // đùi gập 109°, cẳng thẳng đứng, hông hạ xuống mặt ghế); nón lá ~16%, tóc dài (nữ) ~45%, mũ, khẩu trang, túi, quần
  // đùi, áo dài tay theo hash; chiều cao 1,56-1,80 m (instance scale)
  // gần ≤ 60 m: người đủ (~0,9k tam giác, gập gối, bóng đổ) · 60-240 m: người thu gọn (~0,2k, không đổ bóng)
  const NEAR_PED = LITE ? 140 : 240, MID_PED = LITE ? 45 : 60;
  const pedGeo = shared('ped', pedestrianGeometry), pedTris = triCount(pedGeo);
  const people = [
    ...walkI.map((p) => ({ ...p, npc4Kind: 'walk' })),
    ...standI.map((p) => ({ ...p, walk: [0, 0, hash3(p.x, p.z, 151), 0], npc4Kind: 'stand' })),
    ...sitI.map((p) => ({ ...p, walk: [0, 0, 0, 0], sit: 1, npc4Kind: 'sit' })),
  ];
  // N4 reuses the authored pavement, stall and cafe placements. These are
  // placement data only; the legacy batches remain available for fallback.
  scene.userData.npc4PropsPeople = people;
  for (const it of people) { const f = hash3(it.x, it.z, 153) < 0.45, s = f ? 0.92 + hash3(it.x, it.z, 154) * 0.06 : 0.97 + hash3(it.x, it.z, 154) * 0.07; it.fem = f; it.sc = [s, s, s]; }
  const pedOpt = (it) => {
    const h = (k) => hash3(it.x, it.z, k), b = [];
    if (it.sit) b.push(OPT.SIT);
    const r = h(155); if (r < 0.16) b.push(OPT.NONLA); else if (r < 0.26) b.push(OPT.CAP);
    if (it.fem) b.push(OPT.HAIR_A); else if (h(156) < 0.2) b.push(OPT.SHORTS_A);
    if (h(157) < 0.14) b.push(OPT.MASK_A);
    if (h(158) < 0.2) b.push(OPT.BAG);
    if (h(159) < (it.fem ? 0.35 : 0.12)) b.push(OPT.SLEEVE_A);
    return optWord(b, seedOf(it, 160));
  };
  const pedExtra = (m, list) => {
    const a = new Float32Array(list.length * 4); list.forEach((it, i) => a.set(it.walk, i * 4));
    m.geometry.setAttribute('aPath', new THREE.InstancedBufferAttribute(a, 4));
    kitOpt(pedOpt)(m, list);
  };
  inst('props_people', pedGeo, matPed, people, { rMax: MID_PED, keepBehind: 40, color: (it) => pick(SHIRT, hash3(it.x, it.z, 152)), extra: pedExtra });
  inst('props_people_far', shared('ped_far', pedestrianFarGeometry), matPed, people, { rMin: MID_PED, rMax: NEAR_PED, keepBehind: 40, cast: false, color: (it) => pick(SHIRT, hash3(it.x, it.z, 152)), extra: pedExtra });
  // vũng sáng đèn đêm (cộng sáng, chỉ hiện khi đêm). Phản biện: quad đặt ở lòng +0,03 nằm DƯỚI vỉa hè (+0,18/+0,25)
  // và dưới vạch kẻ → vũng bị bó vỉa cắt thẳng, vạch tối giữa vũng; opacity 0,42 + lõi phẳng → "đĩa sơn" vàng sáng hơn
  // mặt tiền. Nay: quad ở yWalk+0,02 (trên MỌI mặt lát: lòng, vạch, vỉa dot3/WP6) → một vũng mềm phủ cả lòng + mép vỉa;
  // falloff ~ (1+(r/0,55)²)^-1,5 (dạng cos³ của đèn chiếu xuống) tắt mượt về 0 ở mép; opacity đỉnh 0,2 (update()) —
  // năng lượng ~43% bản cũ (0,38/0,17 = 23%: vũng tầm trung ở night_022 gần như biến mất).
  let pools = null;
  if (glow && (cobraI.length || poleLampI.length || ornI.length)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 10; i++) { const t = i / 10; const a = Math.pow(1 + (t / 0.55) ** 2, -1.5) * (1 - t * t * t * t); gr.addColorStop(t, `rgba(255,255,255,${a.toFixed(3)})`); }
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const pt = new THREE.CanvasTexture(cv);
    const pm = new THREE.MeshBasicMaterial({ map: pt, color: 0xffc78a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    const list = [], yP = yWalk + 0.02;
    for (const L of cobraI) list.push({ x: L.x + L.rx * (LAMP_REACH + 0.25), z: L.z + L.rz * (LAMP_REACH + 0.25), heading: L.heading, y: yP, sc: [12, 1, 10] });
    for (const L of poleLampI) { const rx = -L.S.nx, rz = -L.S.nz; list.push({ x: L.x + rx * (POLE_LAMP_ARM.reach + 0.25), z: L.z + rz * (POLE_LAMP_ARM.reach + 0.25), heading: L.heading, y: yP, sc: [10, 1, 8.5] }); }
    // W2-F: đèn gang 3 bóng (vườn hoa/hồ/quảng trường) cũng có vũng — trước chỉ cobra/đèn cột → lòng đường dải vườn hoa
    // Quang Trung / Trần Hưng Đạo 21:00 đen kịt (sRGB ≈ 37) dù đèn sáng. Đèn toả đều quanh cột (cầu ở ~4 m) → vũng tròn.
    for (const L of ornI) list.push({ x: L.x, z: L.z, heading: L.heading, y: yP, sc: [11, 1, 11] });
    pools = inst('props_lamp_pools', pg, pm, list, { rMax: 600, cast: false });
    if (pools) { pools.receiveShadow = false; pools.renderOrder = 3; pools.visible = false; pools.userData.poolMat = pm; }
  }
  const tInst = performance.now();

  // ---------------------------------------------------------------------------------------------------------------
  // 6.9 CẬP NHẬT MỖI KHUNG: cull theo camera (scene.onBeforeRender), dây điện theo ô, vũng sáng đêm, thời gian người đi
  // ---------------------------------------------------------------------------------------------------------------
  let viewH = 1080;   // GFX N4: chiều cao (px) của đích vẽ lượt render hiện tại — móc onBeforeRender bên dưới gán trước mỗi lần gọi update
  const update = (camera) => {
    if (GS) GS.update(camera);
    // freezeStatic gán castShadow cho MỌI mesh không trong suốt → trả lại ý định của ta (LOD xa/kính/cờ không đổ bóng).
    // Gán MỖI khung (20 phép gán): freezeStatic có thể chạy SAU khung đầu (khởi động bất đồng bộ / làm nóng shader).
    for (const m of meshes) m.castShadow = m.userData.propCast;
    cullUpdate(camera, GS ? GS.takeLegacyChange() : false);
    const gI = glow ? glow.emissiveIntensity / 1.6 : 0;      // daynight: lampGlow = đêm·1,6
    matGlow.emissiveIntensity = gI * 1.9;
    if (camera.isOrthographicCamera) { cableMat.uniforms.uFar.value = 4000; cableMat.uniforms.uThin.value = 34; }   // ảnh vệ tinh (aerial): không cắt theo khoảng cách, độ đậm như cũ
    else {
      cableMat.uniforms.uFar.value = LITE ? 280 : 520;
      // GFX N4: khoảng cách mà sợi 1,7 cm phủ đúng 1 px của ĐÍCH VẼ hiện tại (xem cableMaterial)
      cableMat.uniforms.uThin.value = Math.min(24, Math.max(4, 0.0085 * viewH * camera.projectionMatrix.elements[5]));
    }
    cableMat.uniforms.uNight.value = Math.min(1, gI);
    if (pools) {
      const on = gI > 0.03;
      pools.visible = on && pools.count > 0;
      pools.userData.poolMat.opacity = Math.min(1, gI) * (glow.userData.poolOpacity ?? 0.2);   // N5: cùng núm LIGHT.poolOpacity của daynight
    }
  };
  if (ctx.updaters) ctx.updaters.push((dt, time) => { PROP_TIME.value = time; KIT_U.uKitTime.value = time; });
  // móc vào scene.onBeforeRender (gọi 1 lần/lượt render với camera CHÍNH — không gọi trong pass bóng)
  const prevHook = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, rt) {
    if (prevHook) prevHook.call(this, renderer, sc, camera, rt);
    if (camera && camera.isCamera) { viewH = rt ? rt.height : renderer.domElement.height; update(camera); }
  };

  const T1 = performance.now();
  let tris = 0; for (const m of meshes) tris += triCount(m.geometry) * m.count;
  Object.assign(stats, {
    ms: Math.round(T1 - T0),
    msBreak: { sample: Math.round(tPoles - T0), cables: Math.round(tCables - tPoles), shops: Math.round(tShops - tCables), bikes: Math.round(tBikes - tShops), cars: Math.round(tCars - tBikes), peds: Math.round(tPeds - tCars), inst: Math.round(tInst - tPeds) },
    bikes: nBikes, bikeRows: bikeRows.length, bikeKeep: +keepRow.toFixed(3), cars: nCars, lotCars: nLotCars, carCand: carCand.length, carKeep: +keepCar.toFixed(3),
    poles: poleI.length + poleLampI.length, trafos: trafoI.length, spans: spans.length, cables: nCables, cableVerts,
    greenTone,
    lampsCobra: cobraI.length, lampsOrnate: ornI.length, lampsOnPole: poleLampI.length, flags: flagI.length,
    ornate2: ornI.filter((o) => o.globes === 2).length, ornate5: ornI.filter((o) => o.globes === 5).length, kiosks: kioskI.length,
    coaches: coachI.length, carsCovered: coveredI.length, bikesDisplay: bikeDisplay.length, bikesCovered: bikeCov.length, life: LIFE.stats, carRej,
    stools: stoolI.length, parasols: paraI.length, carts: cartI.length, aframes: aframeI.length, bins: binI.length, hydrants: hydI.length, cabinets: cabI.length,
    walkers: walkI.length, standing: standI.length, sitting: sitI.length,
    instancedMeshes: drawGroups, trisAllInstances: Math.round(tris),
    modelTris: { ...bikeTris, ...carTris, ped: pedTris },
  });
  console.log('[props]', JSON.stringify(stats));
  // móc gỡ lỗi/QA (không dùng trong game): window.__hpProps.sides / .cull()
  stats.placementRejects = placementRejects;
  if (typeof window !== 'undefined') window.__hpProps = { stats, sides, carRejPts, spans: QA_PTS ? spans : null, cull: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]), bikeRows, lists: { stoolI, cartI, aframeI, walkI, standI, sitI, cars: carI.flat(), bikes: bikeI.flat().filter((b) => !b.road), bikesCov: bikeCov, cobraI, ornI, poleI, poleLampI, trafoI, binI,
    // W3-E (mkRoad = hàng chợ CỐ Ý lấn dải 1,1 m lòng đường sát bó vỉa — clearance_page bỏ qua như ô tô đỗ)
    mkOver: LIFE.overI.filter((g) => !g.road), mkGround: LIFE.groundI.filter((g) => !g.road), mkRoad: [...LIFE.groundI, ...LIFE.overI, ...LIFE.spillI, ...bikeI.flat()].filter((g) => g.road), spill: LIFE.spillI.filter((g) => !g.road),
    kioskI, coaches: coachI, covered: coveredI, flagsHouse: LIFE.flagsHouse, banners: LIFE.banners, gates: LIFE.gates, vines: LIFE.vines, green: LIFE.greenI } };
  // parkedCars: ô tô đỗ {x,z,heading,len,hw,…} (tâm ở curbLine − 0,95; phố r: curbLine − 0,05) — cho WP8 giao thông né
  // làn đỗ (xe chạy cách bó vỉa ≥ 1,9 m nơi có xe đỗ) mà không phải đọc lại collider
  // stalls (W3-E): hàng chợ lấn dải lòng đường sát bó vỉa {x,z,heading,len,hw} — traffic.js lách như ô tô đỗ
  return { stats, update, meshes, cableMeshes, gfxStreet: GS, parkedCars: allCars, stalls: LIFE.stallsRoad, cullStats: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]) };
}
