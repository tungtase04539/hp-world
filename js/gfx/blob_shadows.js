// ============ BÓNG TIẾP ĐẤT TĨNH CHO ĐIỆN THOẠI (GFX-P2, 18/11/2026) ============
// TIER ≤ 1 không có shadow map ⇒ cây và xe đỗ "lơ lửng", phố phẳng. Module này vẽ đĩa bóng mềm dưới tán cây,
// ô tô đỗ và sạp lấn đường bằng MỘT InstancedMesh (1 lượt vẽ, ≤ CAP đĩa × 36 tam giác, không texture, không shadow map),
// dùng chung chương trình shader 'hp-kit-shadow' với bóng tiếp đất của giao thông (traffic_shadow) ⇒ không thêm program.
// Người chơi, NPC, xe đang chạy đã có bóng riêng (character.js blob, traffic.js traffic_shadow) — không lặp lại ở đây.
//
// Chỉ nạp lại bộ đệm instance khi người chơi đi quá STEP mét; đĩa mờ dần ở vành ngoài nên không "bật" ra.
// THUẦN (THREE, hình, vật liệu được tiêm vào) ⇒ phần chọn/đổ dữ liệu test được bằng node.

export const BLOB = Object.freeze({ CAP: 448, RADIUS: 92, FADE: 26, STEP: 9, CELL: 32, SEG: 12, STRIDE: 17,
  TREE_ALPHA: 0.34, CAR_ALPHA: 0.56, STALL_ALPHA: 0.4, MIN_TREE_R: 0.9, MAX_TREE_R: 5.6, LIFT: 0.03 });

/** ?blob=0|1 ép tắt/bật để thử; mặc định: chỉ TIER 1 (không shadow map). TIER 0 phần mềm và TIER ≥ 2: không. */
export function blobShadowsWanted({ tier, params = null } = {}) {
  let raw = null; try { raw = params?.get?.('blob') ?? null; } catch {}
  if (raw === '0') return false;
  if (raw === '1') return tier <= 1;
  return tier === 1;
}

/**
 * Gom vật tĩnh thành bản ghi đĩa bóng. trees: treeSystem().recs {x,y,z,Rr,kit,sxz,cs,full,cut}; kits: treeSystem().kits (kit.rad = bán
 * kính tán gốc; tán thật = rad·sxz·cs); cars/stalls: {x,z,heading,len,hw,y}. surfaceY(x,z,yRef): mặt NHÌN THẤY (world.footSurfaceY) —
 * mặt nhựa thật cao hơn LAND_H+ROAD_TOP ~2 cm và còn lớp vạch/vá phía trên, vỉa hè cao hơn nền 25 cm: đĩa đặt theo nền sẽ chìm mất
 * (đo 18/11: đĩa ở 2,13 dưới lớp phủ 2,156 ⇒ không thấy). Đĩa nằm trên mặt đó LIFT + 0,02 m.
 * Trả mảng phẳng Float32Array [x,y,z, rx,rz, cos,sin, alpha] × n.
 */
export function blobItems({ trees = [], kits = null, cars = [], stalls = [], roadY = 0, surfaceY = null } = {}) {
  const out = [];
  const ok = (...v) => v.every(Number.isFinite);
  const top = (x, z, base) => { let y = base; if (surfaceY) { const s = surfaceY(x, z, base); if (Number.isFinite(s) && s > y && s < base + 1.2) y = s; } return y + BLOB.LIFT; };
  for (const t of trees) {
    if (!t || !ok(t.x, t.y, t.z)) continue;
    const kr = kits?.[t.kit]?.rad;
    const rr = kr > 0 ? kr * (t.sxz || 1) * (t.cs || 1) : (t.Rr || 0);
    if (!(rr >= 0.5)) continue;   // gốc cụt / cây con quá nhỏ: không có tán để đổ bóng
    const r = Math.min(BLOB.MAX_TREE_R, Math.max(BLOB.MIN_TREE_R, rr * 0.92));
    const full = Number.isFinite(t.full) ? Math.min(1, Math.max(0, t.full)) : 0.8;
    out.push(t.x, top(t.x, t.z, t.y), t.z, r, r, 1, 0, BLOB.TREE_ALPHA * (0.62 + 0.38 * full) * (t.cut ? 0.6 : 1));
  }
  const body = (list, alpha) => {
    for (const c of list) {
      if (!c || !ok(c.x, c.z)) continue;
      const h = c.heading || 0, len = c.len > 0 ? c.len : 4.4, hw = c.hw > 0 ? c.hw : 0.95;
      out.push(c.x, top(c.x, c.z, Number.isFinite(c.y) ? c.y : roadY), c.z, hw + 0.18, len / 2 + 0.18, Math.cos(h), Math.sin(h), alpha);
    }
  };
  body(cars, BLOB.CAR_ALPHA); body(stalls, BLOB.STALL_ALPHA);
  return new Float32Array(out);
}

/** Lưới ô CELL m → chỉ số bản ghi. */
export function blobIndex(items, cell = BLOB.CELL) {
  const grid = new Map(), n = items.length / 8;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(items[i * 8] / cell) * 100003 + Math.floor(items[i * 8 + 2] / cell);
    let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i);
  }
  return { items, grid, cell, n };
}

/**
 * Đổ các đĩa trong bán kính quanh (px,pz) vào `out` (stride 17: ma trận 4×4 cột-trước + alpha). Quá `cap` ⇒ giữ đĩa GẦN nhất.
 * Alpha mờ tuyến tính trong dải `fade` mét cuối. Trả số đĩa đã ghi.
 */
export function blobFill(index, px, pz, out, { radius = BLOB.RADIUS, fade = BLOB.FADE, cap = BLOB.CAP } = {}) {
  const { items, grid, cell } = index, r2 = radius * radius, picked = [];
  const i0 = Math.floor((px - radius) / cell), i1 = Math.floor((px + radius) / cell), j0 = Math.floor((pz - radius) / cell), j1 = Math.floor((pz + radius) / cell);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const a = grid.get(i * 100003 + j); if (!a) continue;
    for (const id of a) { const dx = items[id * 8] - px, dz = items[id * 8 + 2] - pz, d2 = dx * dx + dz * dz; if (d2 < r2) picked.push(d2, id); }
  }
  let count = picked.length / 2;
  if (count > cap) {
    const order = Array.from({ length: count }, (_, k) => k).sort((a, b) => picked[a * 2] - picked[b * 2]).slice(0, cap);
    const kept = []; for (const k of order) kept.push(picked[k * 2], picked[k * 2 + 1]);
    picked.length = 0; for (const v of kept) picked.push(v); count = cap;
  }
  const S = BLOB.STRIDE;
  for (let k = 0; k < count; k++) {
    const d = Math.sqrt(picked[k * 2]), o = picked[k * 2 + 1] * 8, q = k * S;
    const rx = items[o + 3], rz = items[o + 4], c = items[o + 5], s = items[o + 6];
    out[q] = c * rx; out[q + 1] = 0; out[q + 2] = -s * rx; out[q + 3] = 0;
    out[q + 4] = 0; out[q + 5] = 1; out[q + 6] = 0; out[q + 7] = 0;
    out[q + 8] = s * rz; out[q + 9] = 0; out[q + 10] = c * rz; out[q + 11] = 0;
    out[q + 12] = items[o]; out[q + 13] = items[o + 1]; out[q + 14] = items[o + 2]; out[q + 15] = 1;
    out[q + 16] = items[o + 7] * Math.min(1, Math.max(0, (radius - d) / fade));
  }
  return count;
}

/** Đĩa đơn vị mềm: tâm + vành trong (r 0,5, đậm) + vành ngoài (r 1, trong suốt); alpha theo đỉnh `aSA` như contactShadowGeometry. */
export function blobDiscGeometry(THREE, seg = BLOB.SEG) {
  const pos = [0, 0.02, 0], al = [1], idx = [];
  for (const [r, a] of [[0.5, 1], [1, 0]]) for (let i = 0; i < seg; i++) { const t = i / seg * Math.PI * 2; pos.push(Math.sin(t) * r, 0.02, Math.cos(t) * r); al.push(a); }
  for (let i = 0; i < seg; i++) {
    const n = (i + 1) % seg, a = 1 + i, b = 1 + n, c = 1 + seg + i, d = 1 + seg + n;
    idx.push(0, a, b, a, c, d, a, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aSA', new THREE.BufferAttribute(new Float32Array(al), 1));
  g.setIndex(idx);
  return g;
}

/**
 * Dựng lớp bóng. deps: { THREE, material (kitShadowMaterial()), scene }. Trả null khi không có gì để vẽ.
 * update(px, pz): gọi mỗi khung (rẻ: chỉ so khoảng cách; nạp lại khi đi quá STEP m).
 */
export function createBlobShadows({ THREE, material, scene, items, cap = BLOB.CAP, radius = BLOB.RADIUS } = {}) {
  if (!THREE || !material || !scene || !items || items.length < 8) return null;
  const index = blobIndex(items), S = BLOB.STRIDE;
  const geo = blobDiscGeometry(THREE);
  const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * S), S, 1);
  ib.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.InstancedMesh(geo, material, cap);
  mesh.instanceMatrix = new THREE.InterleavedBufferAttribute(ib, 16, 0);
  geo.setAttribute('aShA', new THREE.InterleavedBufferAttribute(ib, 1, 16));
  mesh.name = 'blob_shadows'; mesh.count = 0; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.userData.noCull = true; mesh.raycast = () => {}; mesh.matrixAutoUpdate = false;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius + 8);
  scene.add(mesh);
  let lastX = Infinity, lastZ = Infinity, fills = 0;
  function update(px, pz, force = false) {
    if (!mesh.visible || !Number.isFinite(px) || !Number.isFinite(pz)) return;
    if (!force && (px - lastX) ** 2 + (pz - lastZ) ** 2 < BLOB.STEP * BLOB.STEP) return;
    lastX = px; lastZ = pz; fills++;
    const n = blobFill(index, px, pz, ib.array, { radius, cap });
    mesh.count = n;
    if (n) { ib.clearUpdateRanges(); ib.addUpdateRange(0, n * S); ib.needsUpdate = true; }
    mesh.boundingSphere.center.set(px, 2, pz);
  }
  return { mesh, update, setVisible(on) { mesh.visible = !!on; if (on) lastX = Infinity; }, stats: () => ({ items: index.n, drawn: mesh.count, fills, cap, tris: mesh.count * BLOB.SEG * 3 }) };
}
