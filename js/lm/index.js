// js/lm/index.js — REGISTRY ĐỊA DANH TỰ DỰNG (LMPROC, 22/10/2026). Chủ dự án: "nếu các công trình hoàn thiện tốt như cầu Hoàng
// Văn Thụ thì không cần mô hình Meshy — tự vẽ luôn". Mỗi địa danh = 1 module js/lm/<tên>.js (export default {build(k), …});
// world.js gọi buildProcLandmarks() MỘT lần (sau khối địa danh cũ, trước cây/props/freezeStatic). Với mỗi tên ĐANG BẬT:
//   1. dựng vào bộ đệm (chưa đụng scene);  2. GỠ dấu vết cũ của key đó (va chạm viền GLB đã gỡ bản quyền, khối/hộp dự phòng,
//   collider tròn, nhóm mesh cũ — bảng TARGETS.legacy + module.suppress);  3. ghi mesh + va chạm + lmMasses mới.
// Builder lỗi ⇒ console.error (diag bắt) + giữ nguyên bản cũ của key đó.
//
// URL (A/B, QA): ?lmproc=off (tắt hết — y hệt trước LMPROC) · ?lmproc=only:baotang,lechan · ?lmproc=dummy (bật module kiểm hạ
// tầng _dummy.js thay chỗ Triển lãm — KHÔNG phát hành) · ?lmproc=dummy:<tên> (_dummy.js vào khung <tên>, GLB LM_REPLACES của
// tên đó thôi nạp — kiểm cơ chế thay GLB đợt 2) · ?lmproc=all (mặc định = các dòng LM_MODULES khác null). Xem js/lm/registry.js.
import * as THREE from 'three';
import { LM, LM_FACE, LM_DIR, LM_SIZE } from '../mapdata.js';
import { LM_POLY, LM_CENTROID } from '../landmark_polys.js';
import { TIER } from '../device.js';
import { Builder, initKit, signMaterial, HI, lod, seg, terraceSpec } from './kit.js';
import { LM_FLAG, LM_DUMMY_AT, LM_REPLACED, lmActiveList } from './registry.js';
import { entryPoint } from '../entrypoint.js';
import { createIdleScheduler, createLandmarkWorker, buildNearestFirst, hydrateGeometry, publishLandmark } from './idle_build.js';
import { HOANBIEN_SITE } from './hoanbien_site.js';
import { CVHKHU_SITE } from './cvhkhu_site.js';
import { GEAR_KIOSK, gearFootprint } from '../shared/life2_gear.js';

// ===== REGISTRY (LM_MODULES + LM_REPLACES — GLB Meshy mà module thay hẳn) ở js/lm/registry.js: tệp nhỏ không import, assets.js
// đọc đồng bộ để không preload/đăng ký GLB bị thay. Mỗi agent chỉ sửa dòng của mình. =====
export { LM_MODULES, LM_REPLACES } from './registry.js';

// ===== MỤC TIÊU: key dữ liệu (LM_POLY/LM/lmMasses), tên chính thức, dấu vết CŨ cần gỡ khi bản tự dựng thay =====
// legacy: masses 'glb' (vòng va chạm viền GLB — GLB đã gỡ ⇒ TƯỜNG VÔ HÌNH) | 'all' (mọi khối key đó) · circles () ⇒ [[x,z,r]]
// (addCollider tròn) · groups (obj) ⇒ bool (nhóm/mesh cấp 1 của scene) · names [tên mesh]
const near = (o, p, d) => Math.abs(o.position.x - p[0]) < d && Math.abs(o.position.z - p[1]) < d;
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const ubndTitle = Object.freeze({ vi: 'Ủy ban nhân dân thành phố Hải Phòng', en: 'Hai Phong City People’s Committee' });
const stadiumTitle = Object.freeze({ vi: 'Sân vận động Lạch Tray', en: 'Lach Tray Stadium' });
const palaceTitle = Object.freeze({ vi: 'Cung Văn hóa Lao động Hữu nghị Việt-Tiệp', en: 'Viet-Tiep Friendship Labour Cultural Palace' });
const youthTitle = Object.freeze({ vi: 'Cung Văn hóa Thanh Thiếu nhi thành phố Hải Phòng', en: 'Hai Phong Youth Cultural Palace' });
export const TARGETS = {
  gear_kiosk: { key:'gear_kiosk',title:'Chợ Sắt',legacy:{},site:gearFootprint(GEAR_KIOSK) },
  hoanbien: { key: 'hoanbien', title: 'Hồ An Biên', legacy: {}, site: HOANBIEN_SITE },
  nhaken: { key: 'nhaken', title: 'Nhà Kèn', legacy: {} },
  viettiep: { key: 'viettiep', title: palaceTitle.vi, legacy: {} },
  cvhkhu: { key: 'cvhkhu', title: youthTitle.vi, legacy: {}, site: CVHKHU_SITE },
  svd_lachtray: { key:'svd_lachtray', title:stadiumTitle.vi, legacy:{}, site:[[726.58,724.43],[698.53,699.84],[686.11,688.61],[670.74,674.72],[661.11,666.02],[631.05,640.02],[616.13,627.1],[632.88,605.83],[632.44,590.16],[636.79,573.66],[644.88,561.17],[655.71,551],[670.8,544.72],[687.29,543.01],[695.93,539.92],[711.28,532.45],[719.29,538.52],[757.95,571.31],[779.73,590.16],[815.94,621.79],[821.77,627.65],[813.18,640.52],[816.37,656.75],[815.21,670.78],[810.68,686.7],[801.68,699.05],[789.19,707.85],[775.21,713.93],[760.97,716.1],[747.82,715.36],[746.15,719.53],[737.18,712.4],[733.77,716.39],[726.58,724.43]] },
  baotang: {
    key: 'museum', title: 'Bảo tàng Hải Phòng', legacy: { masses: 'glb' },
    // KHU ĐẤT phụ (FIXER v1): dải sân tây giữa tường bảo tàng và rào Đinh Tiên Hoàng — RB 14539 (5,3 × 6,5 m sát góc tây-nam) là
    // CÁNH PHỤ trắng đầu cong của bảo tàng (ảnh pano_046), citygen từng dựng thành nhà ống 2 tầng cửa cuốn. Builder dựng cánh phụ.
    site: [[65.8, -509.0], [73.9, -509.0], [73.9, -476.0], [65.8, -476.0]],
  },
  dennghe: {
    key: 'dennghe', title: 'Đền Nghè',
    legacy: { circles: () => [[LM.dennghe[0] - LM_FACE.dennghe[0] * 9, LM.dennghe[1] - LM_FACE.dennghe[1] * 9, 11]] },
    // KHU ĐẤT (không có LM_POLY: OSM chỉ có node cổng + 12 way nhà đền có tên — Hau Cung, Tien Bai, Thieu Huong, Giai Vu ×2,
    // Tu phu, Ta/Huu Mac, Nha Khach, Nha Bep, Nha Bia, Lau Hoa Vang, id 680305267…300). Vòng = bao các nhà đó trong khung
    // phố (Mê Linh × Lê Chân, xoay 5,95°), khoét góc tây-nam (dãy shophouse Mê Linh RB 5423/25995/5424 — ảnh pano_482 h180),
    // mép đông/nam lùi để nhà dân RB 25999/26017/25993 không chồng > 20 %. Claim TRƯỚC fabric (world.js lmProcSites) giết
    // dãy nhà góc RB đứng đúng chỗ hậu cung/giải vũ/tiền bái; thay vòng tròn r14 'dennghe_glb' cũ.
    site: [[-175.74, 310.88], [-139.44, 307.09], [-136.63, 334.05], [-141.11, 334.52], [-140.32, 342.07], [-163.39, 344.48], [-165.01, 328.96], [-173.76, 329.88]],
  },
  dentamky: { key: 'dentamky', title: 'Đền Tam Kỳ', legacy: { masses: 'glb' } },
  dinhhk: { key: 'dinhhk', title: 'Đình Hàng Kênh', legacy: { masses: 'glb' } },
  lechan: {
    key: 'lechan', title: 'Tượng đài Nữ tướng Lê Chân',
    // bệ đá + biển tên cũ (Group đặt ĐÚNG tâm LM.lechan) + collider r 4,6; quảng trường (lát, hàng cây cắt tỉa, chậu, cột cờ,
    // viền bụi 'lechan_hedge') GIỮ — builder muốn thay thì khai suppress.radius / names
    legacy: { circles: () => [[LM.lechan[0], LM.lechan[1], 4.6]], groups: (o) => o.isGroup && near(o, LM.lechan, 0.05) },
  },
  quanhoa: {
    key: 'quanhoa', title: 'Quán Hoa',
    legacy: { circles: () => [0, 1, 2, 3, 4].map((i) => [LM.quanhoa[0] + LM_DIR.quanhoa[0] * (i - 2) * 10.5, LM.quanhoa[1] + LM_DIR.quanhoa[1] * (i - 2) * 10.5, 4]) },
  },
  thptnq: { key: 'thptnq', title: 'Trường THPT Ngô Quyền', legacy: { masses: 'glb' } },   // cổng GLB; khối khuôn viên giữ trừ khi builder khai masses:'all' + names
  trienlam: {
    key: 'trienlam', title: 'Trung tâm Triển lãm và Mỹ thuật',
    legacy: { masses: 'all', groups: (o) => o.isGroup && inPoly(o.position.x, o.position.z, LM_POLY.trienlam) },
  },
  // ĐỢT 2 — THAY GLB MESHY ĐANG DÙNG (registry.js LM_REPLACES): khi module bật, GLB + va chạm viền GLB KHÔNG được tạo ngay từ
  // đầu (không cần legacy cho GLB). Phần thủ tục CŨ ngoài GLB vẫn dựng — muốn thay thì module khai suppress (gợi ý từng dòng).
  // Số đo khung GLB / pano / mô tả: C:/Users/Admin/hp-world-work/w2/lm2_survey.md (ngoài repo) — world.lmFit[key] trong game.
  nhatho: { key: 'cathedral', title: 'Nhà thờ chính tòa', legacy: {} },
  nhahat: {
    key: 'opera', title: 'Nhà hát lớn',
    // giữ: bệ 'lm_opera_plinth' + 3 bậc 'lm_opera_steps' (theo khung GLB), khối sau 'lm_opera_rear' (lmBlock: va chạm key opera),
    // quảng trường/đài phun/cột cờ. Thay hết: suppress { masses: 'all', names: ['lm_opera_plinth', 'lm_opera_steps', 'lm_opera_rear'] }
    legacy: {},
  },
  buudien: { key: 'postoffice', title: 'Bưu điện trung tâm', legacy: {} },
  ga: {
    key: 'station_bldg', title: 'Ga Hải Phòng',
    // giữ: 2 cánh + thân sau sảnh 'lm_station_wings' (lmBlock), sân ga + ray + tàu. Thay cánh: suppress { masses: 'all', names: ['lm_station_wings'] }
    legacy: {},
  },
  chuahang: {
    key: 'chuahang', title: 'Chùa Dư Hàng',
    // giữ: chính điện/hậu cung/2 dãy nhà 'lm_chuahang' (lmBlock) + 7 cây sân. Thay: suppress { masses: 'all', names: ['lm_chuahang'] }
    legacy: {},
  },
  nhnn: { key: 'nhnn', title: 'Ngân hàng Nhà nước', legacy: {} },
  ubnd: { key: 'ubnd', title: ubndTitle.vi, legacy: {} },
  rap78: { key: 'rap78', title: 'Rạp Tháng Tám', legacy: {} },
  thcsnq: { key: 'thcsnq', title: 'Trường THCS Ngô Quyền', legacy: {} },
  thcstp: { key: 'thcstp', title: 'Trường THCS Trần Phú', legacy: {} },
  bvviettiep: { key: 'bvviettiep', title: 'Bệnh viện Hữu nghị Việt Tiệp', legacy: {} },
};

// ===== chọn module theo URL (js/lm/registry.js) =====
const FLAG = LM_FLAG, activeList = lmActiveList;
// KHU ĐẤT của địa danh tự dựng ĐANG BẬT (TARGETS[..].site, toạ độ thế giới) — world.js claim TRƯỚC bước fabric (đồng bộ, không
// chờ nạp module) để citygen bỏ nhà RB đứng trong khu; ?lmproc=off ⇒ [] (y hệt trước LMPROC)
export function lmProcSites() { return activeList().map(([n]) => [n, TARGETS[n] && TARGETS[n].site]).filter(([, P]) => P); }
// nạp module NGAY khi index.js nạp (song song với boot) — tới lúc buildWorld gọi hook thì đã sẵn
const _entries = globalThis.__LM_WORKER ? [] : activeList();
const _worker = !globalThis.__LM_WORKER && _entries.length && typeof document !== 'undefined' && typeof Worker === 'function' ? createLandmarkWorker(_entries, TIER) : null;
const _loads = _entries.map(([name, file]) => import('./' + file)
  .then((m) => [name, m.default || m])
  .catch((e) => { console.error('[lmproc] không nạp được', file, e); return [name, null]; }));

// ===== NGỮ CẢNH cho builder =====
// OBB diện tích nhỏ nhất (= world.js lmOBB — dự phòng khi chạy ngoài world, vd tools/lm_check.mjs)
export function obbOf(P) {
  let best = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of P) { const u = x * ux + z * uz, v = -x * uz + z * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ux, uz, u0, u1, v0, v1 };
  }
  const { ux, uz, u0, u1, v0, v1 } = best, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  let o = { cx: cu * ux - cv * uz, cz: cu * uz + cv * ux, ux, uz, vx: -uz, vz: ux, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2 };
  if (o.hv > o.hu) o = { cx: o.cx, cz: o.cz, ux: o.vx, uz: o.vz, vx: -o.vz, vz: o.vx, hu: o.hv, hv: o.hu };
  return o;
}
export function siteCentroid(P) {
  if(!P?.length)return null;
  let area=0,x=0,z=0;
  for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i],q=a[0]*b[1]-b[0]*a[1];area+=q;x+=(a[0]+b[0])*q;z+=(a[1]+b[1])*q;}
  return Math.abs(area)>1e-8?[x/(3*area),z/(3*area)]:P.reduce((a,p)=>[a[0]+p[0]/P.length,a[1]+p[1]/P.length],[0,0]);
}
export function makeCtx(name, T, deps, scene) {
  const { world, LAND_H = 2, groundHeightNoDeck } = deps;
  const key = T.key, poly = LM_POLY[key] || T.site || null;
  const centroid = LM_CENTROID[key] || LM[key] || LM[name] || siteCentroid(T.site);
  const pend = { solids: [], colliders: [], builders: [], plants: [], terraces: [] };
  const k = {
    THREE, name, key, title: T.title, tier: TIER, hi: HI, lod, seg, LAND_H, world,
    poly, centroid, lm: LM[key] || LM[name] || centroid, face: LM_FACE[key] || LM_FACE[name] || [0, 1],
    dir: LM_DIR[key] || null, size: LM_SIZE[key] || null,
    obb: poly ? (deps.lmOBB || obbOf)(poly) : null,
    ground: (x, z) => groundHeightNoDeck(x, z),
    roadAt: (x, z) => (world.roadNet && world.roadNet.surfaceAt ? world.roadNet.surfaceAt(x, z) : 0),
    offStreet: (ring, m = 0.5) => (deps.lmOffStreet ? deps.lmOffStreet(ring, m) : ring),
    // cốt nền cho vòng thế giới: thấp nhất của đất (không mặt cầu) trong [LAND_H − 1,2, LAND_H + 0,6] (= world.js lmBase)
    baseAt(ring) { let y = 1e9; for (const [x, z] of ring) y = Math.min(y, groundHeightNoDeck(x, z)); return y > LAND_H - 1.2 ? Math.min(y, LAND_H + 0.6) : LAND_H; },
    // KHUNG LOCAL: gốc (ox,oz) + θ (rotation.y): local +Z → (sinθ, cosθ) = MẶT TIỀN, local +X → (cosθ, −sinθ)
    F: null,
    frame(ox, oz, th, y0 = null) { k.F = { ox, oz, th, y0: y0 ?? (poly ? k.baseAt(poly) : k.baseAt([[ox, oz]])) }; return k.F; },
    frameFace(face = k.face, at = centroid) { return k.frame(at[0], at[1], Math.atan2(face[0], face[1])); },
    // khung theo OBB footprint: X dọc cạnh DÀI (long = true) hoặc NGẮN, +Z quay về phía mặt tiền (LM_FACE)
    frameOBB({ long = true, face = k.face } = {}) {
      const o = k.obb; if (!o) return k.frameFace(face);
      let ax = long ? [o.ux, o.uz] : [o.vx, o.vz];
      let zx = -ax[1], zz = ax[0];   // local Z = X quay −90° quanh y: (sinθ, cosθ) khi X = (cosθ, −sinθ)
      if (zx * face[0] + zz * face[1] < 0) { ax = [-ax[0], -ax[1]]; zx = -zx; zz = -zz; }
      return k.frame(o.cx, o.cz, Math.atan2(zx, zz));
    },
    toWorld(lx, lz) { const { ox, oz, th } = k.F, c = Math.cos(th), s = Math.sin(th); return [ox + lx * c + lz * s, oz - lx * s + lz * c]; },
    toLocal(x, z) { const { ox, oz, th } = k.F, c = Math.cos(th), s = Math.sin(th), dx = x - ox, dz = z - oz; return [dx * c - dz * s, dx * s + dz * c]; },
    polyLocal(P = poly) { return P ? P.map(([x, z]) => k.toLocal(x, z)) : null; },
    builder(opt = {}) { if (!k.F) k.frameOBB(); const B = new Builder(k.F, opt); pend.builders.push(B); return B; },
    sign: signMaterial,
    terrace(spec) { const t=terraceSpec(spec,k.F);pend.terraces.push(t);return t; },
    // VA CHẠM: vòng (local mặc định) cao h → lmSolid + world.lmMasses (biển địa danh, camera, người đi bộ dùng)
    solid(ring, h, { local = true } = {}) { const R = local ? ring.map(([x, z]) => k.toWorld(x, z)) : ring; pend.solids.push({ ring: R, h }); return R; },
    collider(x, z, r, { local = true } = {}) { const [wx, wz] = local ? k.toWorld(x, z) : [x, z]; pend.colliders.push([wx, wz, r]); },
    plant(kind, x, z, o = {}, { local = true } = {}) { const [wx, wz] = local ? k.toWorld(x, z) : [x, z]; pend.plants.push([kind, wx, wz, o]); },
    log: (...a) => console.info('[lmproc]', name, ...a),
  };
  return { k, pend };
}

// ===== GỠ DẤU VẾT CŨ =====
function suppress(name, T, extra, deps, scene) {
  const { world, lmSolids, colliders } = deps;
  const s = { ...T.legacy, ...(extra || {}) }, rep = { masses: 0, solids: 0, colliders: 0, objects: 0 };
  const geometry = { tris: 0, meshes: 0 }, counted = new Set();
  Object.defineProperty(rep, 'geometry', { value: geometry });
  if (s.masses) {
    const dead = new Set(), keep = [];
    for (const m of world.lmMasses || []) { if (m.key === T.key && !m.proc && (s.masses === 'all' || m.glb)) { dead.add(m.ring); rep.masses++; } else keep.push(m); }
    if (world.lmMasses) { world.lmMasses.length = 0; world.lmMasses.push(...keep); }
    if (lmSolids) for (let i = lmSolids.length - 1; i >= 0; i--) { const q = lmSolids[i]; if (!q.proc && (dead.has(q.ring) || (s.masses === 'all' && q.key === T.key))) { lmSolids.splice(i, 1); rep.solids++; } }
  }
  const circ = typeof s.circles === 'function' ? s.circles() : (s.circles || []);
  for (const [x, z, r] of circ) for (const c of colliders || []) {
    if (!c.proc && Math.abs(c.x - x) < 0.05 && Math.abs(c.z - z) < 0.05 && Math.abs(c.r - r) < 0.01) { c.x = 1e7; c.z = 1e7; rep.colliders++; }   // = lmRemoveCell (chỉ mục ô có thể đã dựng)
  }
  const kill = [];
  if (s.groups) for (const o of scene.children) if (s.groups(o)) kill.push(o);
  if (s.radius) { const { x, z, r } = s.radius; for (const o of scene.children) if ((o.isMesh || o.isGroup) && !o.userData.noMerge && (o.position.x || o.position.z) && Math.hypot(o.position.x - x, o.position.z - z) < r) kill.push(o); }
  for (const n of s.names || []) { let o; while ((o = scene.getObjectByName(n))) {
    if (!o.parent) break;
    o.traverse(m => { if (m.isMesh && !counted.has(m)) { counted.add(m); geometry.meshes++; geometry.tris += (m.geometry?.index?.count ?? m.geometry?.attributes?.position?.count ?? 0) / 3; } });
    o.parent.remove(o); rep.objects++;
  } }
  for (const o of new Set(kill)) { if (o.parent) {
    o.traverse(m => { if (m.isMesh && !counted.has(m)) { counted.add(m); geometry.meshes++; geometry.tris += (m.geometry?.index?.count ?? m.geometry?.attributes?.position?.count ?? 0) / 3; } });
    o.parent.remove(o); rep.objects++;
  } }
  return rep;
}

// UBND và rạp được world dựng SAU hook. Chỉ giữ accessor tới lần freeze đầu;
// trả lại thuộc tính trước cleanup/call, kể cả khi suppress hoặc freeze ném lỗi.
function installLateSuppression(list, state, deps, scene) {
  const late = list.filter(e => (e.name === 'ubnd' || e.name === 'rap78') && state.planned[e.name]);
  if (!late.length) return;
  const { world } = deps, descriptor = Object.getOwnPropertyDescriptor(world, 'freezeStatic');
  let original = world.freezeStatic, finalized = false;
  state.finalized = {};
  function freeze(...args) {
    if (finalized) return Reflect.apply(original, this, args);
    finalized = true;
    Object.defineProperty(world, 'freezeStatic', descriptor && !('value' in descriptor) ? descriptor :
      { configurable: true, enumerable: true, writable: true, ...descriptor, value: original });
    for (const e of late) {
      const removed = suppress(e.name, e.target, e.mod.suppress, deps, scene);
      for (const key of ['masses', 'solids', 'colliders', 'objects']) e.removed[key] += removed[key];
      e.removed.geometry.tris += removed.geometry.tris;
      e.removed.geometry.meshes += removed.geometry.meshes;
      state.finalized[e.name] = { removed, removedGeometry: removed.geometry };
      if (Object.hasOwn(state.built, e.name)) state.built[e.name].removedGeometry = e.removed.geometry;
    }
    return Reflect.apply(original, this, args);
  }
  Object.defineProperty(world, 'freezeStatic', { configurable: true, enumerable: descriptor?.enumerable ?? true,
    get() { return freeze; }, set(value) { original = value; descriptor?.set?.call(this, value); } });
}

// ===== HOOK (world.js gọi 1 lần) =====
// Kế hoạch nhẹ chạy trong worker trước cây/props: giữ collision, signMove, cây
// đúng thứ tự cũ. Chỉ hai mesh gần spawn nhất phải xong trước khi trả world.
// Phần còn lại tessellate/cache ở worker SAU boot-ready; xuất từng buffer idle.
export async function buildProcLandmarks(scene, deps) {
  const { world } = deps;
  const state = world.lmProc = { flag: FLAG || 'all', tier: TIER, built: {}, planned: {}, replaced: [...LM_REPLACED], pending: 0,
    slices: { count: 0, maxMs: 0, over8: 0 }, cache: { hits: 0, misses: 0, errors: 0 }, fallback: false };
  // Legacy readers place the Le Chan GLB/lights from built.lechan.statueBase.
  // Layout is available before geometry; own enumerable built entries are ONLY
  // published geometry. Expose the layout separately for diagnostics/tests.
  state.layout = Object.create(null);
  state.built = Object.create(state.layout);
  if (!_loads.length) return state;
  initKit(world);
  const loaded = (await Promise.all(_loads)).filter(([,m]) => typeof m?.build === 'function');
  const materialCache = new Map();
  const scheduler = createIdleScheduler({ onSlice({start,duration,steps,maxStep,kind}) {
    state.slices.count++; state.slices.maxMs=Math.max(state.slices.maxMs,duration); if(duration>8)state.slices.over8++;
    if(duration>8)(state.slices.slow||(state.slices.slow=[])).push({start,duration,maxStep,kind});
    if (steps) performance.measure('lm:publish-slice', { start, duration });
  } });
  let xb9=null;
  if(/[?&]gfx2=/.test(globalThis.location?.search||'')){
    const {parseGfx2}=await import(new URL('../gfx/flags.js',import.meta.url).href);
    if(parseGfx2(globalThis.location.search).has('materials')){
      const module=await import(new URL('../gfx/lm/index.js',import.meta.url).href);
      xb9=await module.landmarkMaterialPass({scene,world,state,THREE,scheduler});
    }
  }
  let worker = _worker;
  if (!worker) state.fallback = true;
  if (worker) try { const init=await worker.ready;state.sourceHash=init.signature;state.fonts=init.fonts;state.bitmapTextures=init.bitmapTextures; }
  catch (e) { console.warn('[lmproc] worker unavailable, fallback', e.message); worker.close();worker=null;state.fallback=true; }
  if(xb9&&worker)await xb9.configureWorker(worker);
  let saved = null;try { saved = localStorage.getItem('hp3d.lastPos'); } catch {}
  const point = entryPoint(globalThis.location?.hash, saved);
  const spawn = point.src === 'center' ? {x:15,z:80} : point;
  state.spawn = spawn;
  const list = loaded.map(([name,mod]) => {
    const target=TARGETS[name === LM_DUMMY_AT ? name : (mod.target || name)];
    return { name, mod, target, center: LM_CENTROID[target.key] || LM[target.key] || LM[name] || siteCentroid(target.site) };
  });
  function schoolPlan(e, p) {
    // Opt-in schools share a two-tree world ledger. Keep the first producer
    // placement per school, including on worker cache hits and local fallback.
    if (e.name === 'thcsnq' || e.name === 'thcstp') {
      let kept = false;
      const plants = p.plants.filter(([kind]) => kind !== 'phuong' || (!kept && (kept = true)));
      const positions = plants.filter(([kind]) => kind === 'phuong').map(([,x,z]) => [x,z]);
      return { ...p, plants, info: { ...p.info, trees: { ...p.info.trees, count: positions.length, positions,
        triangles: { 3: positions.length * 1056, 1: positions.length * 562 } } } };
    }
    return p;
  }
  function installPlan(e, p) {
    const start=performance.now();
    state.planned[e.name] = p;
    state.layout[e.name] = { ...p.info, state: 'planned' };
    e.removed = suppress(e.name,e.target,e.mod.suppress,deps,scene);
    for(const t of p.terraces||[]){
      world.decks?.addTerrace(t);
      // Camera and ambient pedestrians still need a footprint after the fabric
      // replacement. Player collision uses the steps, never a bowl lmSolid.
      world.lmMasses.push({key:e.target.key,ring:t.ring,h:Math.max(...t.rows.map(r=>r.y))-(deps.LAND_H??2),proc:true});
    }
    if(p.seats?.length)(state.seats||(state.seats={}))[e.name]=p.seats;
    if(e.mod.camSlabs?.length)(world.camSlabs||(world.camSlabs=[])).push(...e.mod.camSlabs);
    for (const {ring,h} of p.solids) {
      deps.lmSolid(ring,e.target.key);const q=deps.lmSolids?.[deps.lmSolids.length-1];if(q)q.proc=true;
      world.lmMasses.push({key:e.target.key,ring,h,proc:true});
    }
    for (const [x,z,r] of p.colliders) {
      deps.addCollider(x,z,r);const c=deps.colliders?.[deps.colliders.length-1];if(c)c.proc=true;
    }
    if(deps.veg)for(const [kind,x,z,o] of p.plants){deps.veg.plant(kind,x,z,o);deps.addCollider(x,z,.55);const c=deps.colliders?.[deps.colliders.length-1];if(c)c.proc=true;}
    if(p.info.signMove)Object.assign(state.signMove||(state.signMove={}),p.info.signMove);
    performance.measure('lm:plan:'+e.name,{start,duration:performance.now()-start});
  }
  // The fallback is explicit diagnostic state; normal browser path never runs a
  // monolithic builder on the main thread. IDB failures alone do not take it.
  async function localBuild(e) {
    const {k,pend}=makeCtx(e.name,e.target,deps,scene),start=performance.now();
    const info=(await e.mod.build(k))||{},meshes=[];let tris=0;const calls=[];
    const staging=new THREE.Group(),gfx=xb9?.local(e.name,pend.builders);
    for(const B of pend.builders){const r=B.flush(staging,'lmp_'+e.name);tris+=r.tris;calls.push(...r.calls);meshes.push(...r.meshes);}
    performance.measure('lm:fallback:'+e.name,{start,duration:performance.now()-start});
    return {name:e.name,plan:{solids:pend.solids,colliders:pend.colliders,plants:pend.plants,terraces:pend.terraces,seats:e.mod.seats||[],frame:k.F,info},meshes,tris,calls,...(gfx?{gfx}:{})};
  }
  // Metadata uses the exact ground function and road/off-street queries. Queries
  // are batched back to the owning world, never approximated by a flat terrain.
  for(const e of list){
    if(worker){
      const start=performance.now();
      const poly=LM_POLY[e.target.key]||e.target.site;
      const offStreet={};if(poly&&deps.lmOffStreet)for(const m of e.name==='buudien'?[.3]:e.name==='thptnq'?[.4]:[])offStreet[m]=deps.lmOffStreet(poly,m);
      const data={name:e.name,target:{key:e.target.key,title:e.target.title,site:e.target.site},LAND_H:deps.LAND_H??2,
        world:{lmFit:world.lmFit,lechanGLB:!!world.lechanGLB},offStreet,roads:{}};
      performance.measure('lm:context:'+e.name,{start,duration:performance.now()-start});
      let r=await worker.plan(data);
      if(r.queries){
        await scheduler.run((function*(){for(const [key,[x,z]] of r.queries){data.roads[key]=world.roadNet?.surfaceAt?.(x,z)||0;yield;}})());
        r=await worker.plan(data);
      }
      if(!r.plan)throw new Error('lm unresolved metadata '+e.name);
      installPlan(e,schoolPlan(e,r.plan));
    }else{
      e.local=await localBuild(e);installPlan(e,schoolPlan(e,e.local.plan));
    }
  }
  installLateSuppression(list, state, deps, scene);
  let release;
  const ready = new Promise(resolve => {release=resolve;});
  let idleReleased = false;
  const releaseIdle = state.releaseIdle = () => {
    if (idleReleased) return;
    idleReleased = true;
    globalThis.removeEventListener?.('hp3d:boot-ready', releaseIdle);
    performance.mark('lm:idle-start');release();
  };
  if(typeof globalThis.addEventListener==='function')globalThis.addEventListener('hp3d:boot-ready',releaseIdle,{once:true});
  else releaseIdle();
  state.pending=list.length;
  const build = async (e,initial) => {
    const start=performance.now();
    let packet,meshes;
    try {
      if(worker){packet=await (xb9?xb9.build(worker,e.name,initial):worker.build(e.name));meshes=await scheduler.run(hydrateGeometry(packet,THREE,materialCache,world,xb9?.library()));state.cache=packet.cache;}
      else {packet=e.local;meshes=xb9?await xb9.localMeshes(e.name,packet.meshes,initial):packet.meshes;if(xb9)packet.calls=meshes.map(m=>m.name);}
      const p=packet.plan;
      // CVHKHU2's opaque batches own their surfaces and add no shadow draws.
      // Apply once in both worker/cache and fallback, before publication/freeze.
      if(e.name==='viettiep'||e.name==='cvhkhu'){
        e.mod.finishMeshes(meshes,p.info);
        const frame=p.info.towerFrame||p.frame;
        let youthArchitecture=false;
        for(const m of meshes){
          m.castShadow=false;m.userData.noMerge=true;
          if(m.name.endsWith('_far'))m.userData.farHide={x:frame.ox,z:frame.oz,r:220,far:true};
          else if(e.name==='viettiep'||m.name==='lmp_cvhkhu_cvh_signs'||m.name==='lmp_cvhkhu_stucco'&&!youthArchitecture){
            m.userData.farHide={x:frame.ox,z:frame.oz,r:220,far:false};
            if(e.name==='cvhkhu'&&m.name==='lmp_cvhkhu_stucco')youthArchitecture=true;
          }
        }
      }
      if(e.name==='nhaken')e.mod.bindNhakenSharedMaterials?.(meshes,world,scene);
      const publishStart=performance.now();
      if(!initial&&e.name==='lechan'&&world.lechanLighting){for(const m of meshes)if(m.name.startsWith('lmp_lechan_bronze')){
        // Same private fallback bronze used by createLeChanLights at eager boot.
        m.material=m.material.clone();m.material.emissive=new THREE.Color(0x9b764d);world.lechanLighting.bronze.push(m.material);
      }}
      publishLandmark(scene,meshes,world,{late:!initial,reduced:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||TIER===0});
      state.built[e.name]={tris:packet.tris,calls:packet.buffers?.map(b=>b.mk+'|'+b.bk).concat((packet.gfx||[]).map((b,i)=>'gfx_'+b.kind+i+'|'+b.bk))||packet.calls,meshes:meshes.length,
        solids:p.solids.length,colliders:p.colliders.length,removed:e.removed,removedGeometry:e.removed.geometry,workerMs:packet.workerMs||0,ms:performance.now()-start,
        cacheHit:!!packet.cacheHit,bitmapFallbacks:packet.bitmapFallbacks||0,initial,...p.info,
        ...(['thcsnq','thcstp'].includes(e.name) ? { trees: state.planned[e.name].info.trees } : {})};
      xb9?.published(e.name,meshes);
      // world.js creates these immediately only when Le Chan is initially built.
      // Late construction reconnects the same live world property read by main.
      if(!initial&&e.name==='lechan'&&world.lechanCenter&&!world.lechanLighting){const {createLeChanLights}=await import('./lechan_lights.js');world.lechanLighting=createLeChanLights(scene,world,deps.addCollider);}

      performance.measure('lm:publish:'+e.name,{start:publishStart,duration:performance.now()-publishStart});
      console.info('[lmproc]',e.name,JSON.stringify(state.built[e.name]));
    } catch(error){state.error=String(error.stack||error);console.error('[lmproc] deferred build failed',e.name,error);throw error;}
    finally {state.pending--;}
  };
  const scheduled=await buildNearestFirst(list,spawn,{build,ready,idle:async fn=>{
    await scheduler.run((function*(){yield;})());return fn();
  }});
  state.initial=scheduled.initial;state.order=scheduled.ordered;
  performance.mark('lm:initial-ready');
  // No unhandled promise on a builder failure; diagnostics retain the failure.
  state.done=scheduled.done.then(async()=>{if(xb9)await xb9.complete();state.complete=true;performance.mark('lm:all-ready');worker?.close();},error=>{state.error=String(error.stack||error);worker?.close();});
  return state;
}
