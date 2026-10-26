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
import { Builder, initKit, signMaterial, HI, lod, seg } from './kit.js';
import { LM_FLAG, LM_DUMMY_AT, LM_REPLACED, lmActiveList } from './registry.js';
import { EXP_MALL, EXP_TOWER_SITE, EXP_ROUNDABOUT_SITE } from './exp_data.js';

// ===== REGISTRY (LM_MODULES + LM_REPLACES — GLB Meshy mà module thay hẳn) ở js/lm/registry.js: tệp nhỏ không import, assets.js
// đọc đồng bộ để không preload/đăng ký GLB bị thay. Mỗi agent chỉ sửa dòng của mình. =====
export { LM_MODULES, LM_REPLACES } from './registry.js';

// ===== MỤC TIÊU: key dữ liệu (LM_POLY/LM/lmMasses), tên chính thức, dấu vết CŨ cần gỡ khi bản tự dựng thay =====
// legacy: masses 'glb' (vòng va chạm viền GLB — GLB đã gỡ ⇒ TƯỜNG VÔ HÌNH) | 'all' (mọi khối key đó) · circles () ⇒ [[x,z,r]]
// (addCollider tròn) · groups (obj) ⇒ bool (nhóm/mesh cấp 1 của scene) · names [tên mesh]
const near = (o, p, d) => Math.abs(o.position.x - p[0]) < d && Math.abs(o.position.z - p[1]) < d;
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
export const TARGETS = {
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
  expmall: { key: 'expmall', title: 'Trung tâm thương mại', legacy: {}, site: EXP_MALL },
  exptowers: { key: 'exptowers', title: 'Cụm cao tầng Lê Hồng Phong', legacy: {}, site: EXP_TOWER_SITE },
  exproundabout: { key: 'exproundabout', title: 'Vòng xuyến Ngô Quyền', legacy: {}, site: EXP_ROUNDABOUT_SITE },
};

// ===== chọn module theo URL (js/lm/registry.js) =====
const FLAG = LM_FLAG, activeList = lmActiveList;
// KHU ĐẤT của địa danh tự dựng ĐANG BẬT (TARGETS[..].site, toạ độ thế giới) — world.js claim TRƯỚC bước fabric (đồng bộ, không
// chờ nạp module) để citygen bỏ nhà RB đứng trong khu; ?lmproc=off ⇒ [] (y hệt trước LMPROC)
export function lmProcSites() { return activeList().map(([n]) => [n, TARGETS[n] && TARGETS[n].site]).filter(([, P]) => P); }
// nạp module NGAY khi index.js nạp (song song với boot) — tới lúc buildWorld gọi hook thì đã sẵn
const _loads = activeList().map(([name, file]) => import('./' + file)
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
export function makeCtx(name, T, deps, scene) {
  const { world, LAND_H = 2, groundHeightNoDeck } = deps;
  const key = T.key, poly = LM_POLY[key] || T.site || null;
  const centroid = LM_CENTROID[key] || LM[key] || LM[name] || (poly && [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length]);
  const pend = { solids: [], colliders: [], builders: [], plants: [] };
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
  if (s.masses) {
    const dead = new Set(), keep = [];
    for (const m of world.lmMasses || []) { if (m.key === T.key && !m.proc && (s.masses === 'all' || m.glb)) { dead.add(m.ring); rep.masses++; } else keep.push(m); }
    if (world.lmMasses) { world.lmMasses.length = 0; world.lmMasses.push(...keep); }
    if (lmSolids) for (let i = lmSolids.length - 1; i >= 0; i--) { const q = lmSolids[i]; if (dead.has(q.ring) || (s.masses === 'all' && q.key === T.key && !q.proc)) { lmSolids.splice(i, 1); rep.solids++; } }
  }
  const circ = typeof s.circles === 'function' ? s.circles() : (s.circles || []);
  for (const [x, z, r] of circ) for (const c of colliders || []) {
    if (Math.abs(c.x - x) < 0.05 && Math.abs(c.z - z) < 0.05 && Math.abs(c.r - r) < 0.01) { c.x = 1e7; c.z = 1e7; rep.colliders++; }   // = lmRemoveCell (chỉ mục ô có thể đã dựng)
  }
  const kill = [];
  if (s.groups) for (const o of scene.children) if (s.groups(o)) kill.push(o);
  if (s.radius) { const { x, z, r } = s.radius; for (const o of scene.children) if ((o.isMesh || o.isGroup) && !o.userData.noMerge && (o.position.x || o.position.z) && Math.hypot(o.position.x - x, o.position.z - z) < r) kill.push(o); }
  for (const n of s.names || []) { let o; while ((o = scene.getObjectByName(n))) { if (!o.parent) break; o.parent.remove(o); rep.objects++; } }
  for (const o of new Set(kill)) { if (o.parent) { o.parent.remove(o); rep.objects++; } }
  return rep;
}

// ===== HOOK (world.js gọi 1 lần) =====
// deps: { world, LAND_H, groundHeightNoDeck, colliders, addCollider, lmSolid, lmSolids, lmOBB, lmOffStreet, veg }
export async function buildProcLandmarks(scene, deps) {
  const { world } = deps;
  world.lmProc = { flag: FLAG || 'all', tier: TIER, built: {}, replaced: [...LM_REPLACED] };
  if (!_loads.length) return world.lmProc;
  initKit(world);
  const loaded = await Promise.all(_loads);
  for (const [name, mod] of loaded) {
    if (!mod || typeof mod.build !== 'function') continue;
    const T = TARGETS[name === LM_DUMMY_AT ? name : (mod.target || name)];
    if (!T) { console.error('[lmproc] mục tiêu lạ', name); continue; }
    const t0 = performance.now();
    const { k, pend } = makeCtx(name, T, deps, scene);
    let info;
    try { info = (await mod.build(k)) || {}; }
    catch (e) { console.error('[lmproc] builder lỗi — giữ bản cũ:', name, e); continue; }
    const rep = suppress(name, T, mod.suppress, deps, scene);
    let tris = 0; const calls = new Set(), meshes = [];
    for (const B of pend.builders) { const r = B.flush(scene, 'lmp_' + name); tris += r.tris; r.calls.forEach((c) => calls.add(c)); meshes.push(...r.meshes); }
    // Expansion sites must survive the permanent core's final radius trim. Keep
    // their ownership/name through static batching for runtime and visual QA.
    if(name.startsWith('exp'))for(const mesh of meshes){mesh.userData.detailLandmark=true;mesh.userData.noMerge=true;}
    for (const { ring, h } of pend.solids) { deps.lmSolid(ring, T.key); const q = deps.lmSolids && deps.lmSolids[deps.lmSolids.length - 1]; if (q) q.proc = true; world.lmMasses.push({ key: T.key, ring, h, proc: true }); }
    for (const [x, z, r] of pend.colliders) deps.addCollider(x, z, r);
    if (deps.veg) for (const [kind, x, z, o] of pend.plants) { deps.veg.plant(kind, x, z, o); deps.addCollider(x, z, 0.55); }
    const st = { tris, calls: [...calls], meshes: meshes.length, solids: pend.solids.length, colliders: pend.colliders.length, removed: rep, ms: +(performance.now() - t0).toFixed(1), ...info };
    world.lmProc.built[name] = st;
    if (info.signMove) Object.assign(world.lmProc.signMove || (world.lmProc.signMove = {}), info.signMove);   // biển địa danh (landmarks.js) dời chỗ
    console.info('[lmproc]', name, JSON.stringify(st));
  }
  return world.lmProc;
}
