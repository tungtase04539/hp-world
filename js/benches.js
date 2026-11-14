// js/benches.js — HÌNH ghế đá + bàn trà đá (DOT1_SPEC D1-5). Toạ độ ở js/shared/benches.js.
// MỘT mesh gộp (1 draw call chính; TIER ≥ 2 thêm 1 lượt bóng): ghế đá = mặt + 2 chân đá mài xám; bàn trà đá = mặt
// gỗ thấp + 4 chân + 4 ghế đẩu nhựa xanh/đỏ (màu thường gặp, không nhãn). Một vật liệu Lambert vertex-colour dùng
// chung, không shader riêng. ≤ 400 tam giác/ghế (đá ~36, trà ~188) → tổng ~1,8 k tam giác, dưới trần +12 k (luật 9).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { on } from './gamehooks.js';
import { BENCHES } from './shared/benches.js';

let built = false;   // worldReady chỉ dựng một lần, phát lại cũng không nhân đôi

function paint(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  return geo;
}
function box(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function stool(x, z) { const g = new THREE.CylinderGeometry(0.16, 0.17, 0.42, 8); g.translate(x, 0.21, z); return g; }

// Hình cục bộ của một ghế (chưa xoay/dời). Trả mảng BufferGeometry đã tô màu.
function benchParts(b) {
  const out = [];
  if (b.kind === 'tea') {
    out.push(paint(box(1.12, 0.08, 0.82, 0, 0.56, 0), 0x8a5a33));       // mặt bàn gỗ
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.28, 0.28]) out.push(paint(box(0.08, 0.52, 0.08, sx, 0.26, sz), 0x6d4527));
    const cols = [0x2f6dbf, 0xc0392b, 0x2f6dbf, 0xc0392b];               // nhựa xanh/đỏ
    b.seats.forEach((s, k) => out.push(paint(stool(s[0], s[1]), cols[k % 4])));
  } else {
    out.push(paint(box(1.9, 0.12, 0.5, 0, 0.44, 0), 0x9c9c96));         // mặt đá mài
    for (const sx of [-0.72, 0.72]) out.push(paint(box(0.26, 0.38, 0.44, sx, 0.19, 0), 0x7d7d77));
  }
  return out;
}

// Dựng trên mặt chân nhìn thấy; thiếu footSurfaceY thì dùng nền surfaceY (hoặc 2 m).
// Trả Mesh (1 draw call) hoặc null khi thiếu scene.
export function createBenches(scene, { surfaceY, footSurfaceY, tier } = {}) {
  if (!scene || typeof scene.add !== 'function') return null;
  const parts = [];
  const M = new THREE.Matrix4();
  for (const b of BENCHES) {
    const y = typeof footSurfaceY === 'function' ? footSurfaceY(b.x, b.z, 2) : typeof surfaceY === 'function' ? surfaceY(b.x, b.z, 2) : 2;
    M.makeRotationY(b.yaw).setPosition(b.x, Number.isFinite(y) ? y : 2, b.z);
    for (const g of benchParts(b)) { g.applyMatrix4(M); parts.push(g); }
  }
  const geo = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  geo.computeBoundingSphere();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'benches';
  mesh.receiveShadow = true;
  mesh.castShadow = Number(tier) >= 2;   // TIER ≤ 1 không có bản đồ bóng (main.js); TIER ≥ 2 = +1 lượt bóng
  mesh.userData.benches = BENCHES.length;
  scene.add(mesh);
  return mesh;
}

// Gắn bằng móc worldReady (DOT1_SPEC §2.9). Đăng ký ngay lúc nạp module (dot1.js import TĨNH trước khi main.js
// emit('worldReady')) — `init()` giữ rỗng đúng khung D1-2, không cần sửa dot1.js/main.js.
on('worldReady', (ctx) => {
  if (built || !ctx) return;
  built = true;
  createBenches(ctx.scene, { surfaceY: ctx.surfaceY, footSurfaceY: ctx.world?.footSurfaceY, tier: ctx.tier });
});

export function init() {}
