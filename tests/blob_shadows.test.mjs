// GFX-P2: bóng tiếp đất tĩnh cho điện thoại (js/gfx/blob_shadows.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../lib/three.module.js';
import { BLOB, blobShadowsWanted, blobItems, blobIndex, blobFill, blobDiscGeometry, createBlobShadows } from '../js/gfx/blob_shadows.js';

const q = s => new URLSearchParams(s);
const tree = (x, z, o = {}) => ({ x, y: 2.25, z, Rr: 3.5, sxz: 1, full: 0.8, cut: 0, ...o });

test('chỉ TIER 1 mặc định; ?blob=0 tắt; ?blob=1 không bật cho TIER ≥ 2 (PC có shadow map thật)', () => {
  assert.deepEqual([0, 1, 2, 3].map(tier => blobShadowsWanted({ tier, params: q('') })), [false, true, false, false]);
  assert.deepEqual([0, 1, 2, 3].map(tier => blobShadowsWanted({ tier, params: q('blob=0') })), [false, false, false, false]);
  assert.deepEqual([0, 1, 2, 3].map(tier => blobShadowsWanted({ tier, params: q('blob=1') })), [true, true, false, false]);
  assert.equal(blobShadowsWanted({ tier: 1 }), true);
});

test('blobItems: cây theo bán kính tán (kẹp), ô tô/sạp theo kích thước + hướng; bỏ bản ghi hỏng', () => {
  const items = blobItems({
    trees: [tree(10, 20), tree(0, 0, { Rr: 0.3 }), tree(5, 5, { Rr: 9 }), tree(NaN, 1), null, tree(1, 1, { cut: 1, full: 0.5 })],
    cars: [{ x: 3, z: 4, heading: Math.PI / 2, len: 4.4, hw: 0.9 }, { x: 7, z: 8, y: 5 }, { x: 'a', z: 1 }],
    stalls: [{ x: -3, z: -4, heading: 0, len: 2, hw: 1 }], roadY: 2.11,
  });
  assert.equal(items.length / 8, 6);
  const row = i => [...items.subarray(i * 8, i * 8 + 8)].map(v => +v.toFixed(3));
  assert.deepEqual(row(0).slice(0, 7), [10, 2.28, 20, 3.22, 3.22, 1, 0]);
  assert.ok(Math.abs(row(0)[7] - BLOB.TREE_ALPHA * (0.62 + 0.38 * 0.8)) < 1e-3);
  assert.equal(row(1)[3], BLOB.MAX_TREE_R, 'tán quá to bị kẹp');
  assert.ok(row(2)[7] < row(0)[7] * 0.7, 'cây cắt cụt + tán thưa: bóng nhạt hơn');
  assert.deepEqual(row(3).slice(0, 5), [3, 2.14, 4, 1.08, 2.38]); assert.ok(Math.abs(row(3)[5]) < 1e-6 && row(3)[6] === 1);
  assert.deepEqual(row(4).slice(0, 5), [7, 5.03, 8, 1.13, 2.38], 'y riêng của xe thắng roadY; thiếu kích thước ⇒ mặc định');
  assert.equal(row(5)[7], BLOB.STALL_ALPHA);
  assert.equal(blobItems().length, 0);
});

test('blobItems: đĩa nằm trên mặt NHÌN THẤY (vỉa hè/mặt nhựa thật), không nhảy lên mặt cầu phía trên; tán thật = kit.rad·sxz·cs', () => {
  const seen = [];
  const surfaceY = (x, z, yRef) => { seen.push(yRef); return x < 0 ? 2.25 : x < 100 ? 2.126 : x < 200 ? 9 : NaN; };
  const items = blobItems({ trees: [tree(-5, 0, { y: 2, kit: 1, sxz: 1.1, cs: 1.5, Rr: 99 }), tree(150, 0, { y: 2 }), tree(250, 0, { y: 2 })],
    kits: [{ rad: 9 }, { rad: 2 }], cars: [{ x: 5, z: 0 }], roadY: 2.11, surfaceY });
  const row = i => [...items.subarray(i * 8, i * 8 + 5)].map(v => +v.toFixed(3));
  assert.deepEqual(row(0), [-5, 2.28, 0, 3.036, 3.036], 'vỉa hè 2,25 + LIFT; bán kính 2·1,1·1,5·0,92');
  assert.equal(row(1)[1], 2.03, 'mặt cầu 9 m phía trên: bỏ qua, giữ nền');
  assert.equal(row(2)[1], 2.03, 'mặt không xác định: giữ nền');
  assert.equal(row(3)[1], 2.156, 'ô tô: mặt nhựa thật 2,126 + LIFT (không phải LAND_H + ROAD_TOP)');
  assert.deepEqual(seen, [2, 2, 2, 2.11]);
  assert.equal(BLOB.LIFT, 0.03);
});

test('blobFill: chỉ đĩa trong bán kính, mờ dần ở vành ngoài, quá trần ⇒ giữ đĩa gần nhất; ma trận cột-trước đúng', () => {
  const trees = []; for (let i = 0; i < 40; i++) trees.push(tree(i * 10, 0));
  const index = blobIndex(blobItems({ trees, cars: [{ x: 0, z: 6, heading: Math.PI / 2, len: 4, hw: 1 }] }));
  const out = new Float32Array(64 * BLOB.STRIDE);
  const n = blobFill(index, 0, 0, out, { radius: 92, fade: 26, cap: 64 });
  assert.equal(n, 11);   // cây x = 0..90 (10 cây) + 1 ô tô
  const rows = [...Array(n)].map((_, k) => out.subarray(k * BLOB.STRIDE, (k + 1) * BLOB.STRIDE));
  const near = rows.find(r => r[12] === 0 && r[14] === 0), far = rows.find(r => r[12] === 90), car = rows.find(r => r[14] === 6);
  assert.ok(Math.abs(near[16] - BLOB.TREE_ALPHA * (0.62 + 0.38 * 0.8)) < 1e-6, 'gần: đủ đậm');
  assert.ok(far[16] > 0 && far[16] < near[16] * 0.1, 'sát vành: gần như trong suốt');
  assert.deepEqual([near[0], near[5], near[10], near[15], near[13]].map(v => +v.toFixed(3)), [3.22, 1, 3.22, 1, 2.28]);
  // ô tô quay 90°: trục dài (rz = 2,18) nằm theo x thế giới, trục ngang (rx = 1,18) theo −z
  assert.deepEqual([car[8], car[10], car[0], car[2]].map(v => +v.toFixed(3)), [2.18, 0, 0, -1.18]);
  const capped = blobFill(index, 0, 0, out, { radius: 92, fade: 26, cap: 4 });
  assert.equal(capped, 4);
  const xs = [...Array(4)].map((_, k) => Math.hypot(out[k * BLOB.STRIDE + 12], out[k * BLOB.STRIDE + 14])).sort((a, b) => a - b);
  assert.deepEqual(xs, [0, 6, 10, 20]);
  assert.equal(blobFill(index, 5000, 5000, out), 0);
});

test('hình đĩa: 2·SEG+1 đỉnh, 3·SEG tam giác, mặt ngửa lên, alpha đỉnh 1 → 0', () => {
  const g = blobDiscGeometry(THREE), P = g.attributes.position, A = g.attributes.aSA, I = g.index;
  assert.equal(P.count, 2 * BLOB.SEG + 1); assert.equal(I.count, BLOB.SEG * 9);
  assert.equal(A.getX(0), 1); assert.equal(A.getX(1), 1); assert.equal(A.getX(1 + BLOB.SEG), 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < I.count; t += 3) {
    a.fromBufferAttribute(P, I.getX(t)); b.fromBufferAttribute(P, I.getX(t + 1)); c.fromBufferAttribute(P, I.getX(t + 2));
    assert.ok(b.sub(a).cross(c.sub(a)).y > 0, 'tam giác ' + t / 3 + ' phải ngửa lên');
  }
});

test('createBlobShadows: 1 InstancedMesh, chỉ nạp lại khi đi quá STEP m, ngân sách tam giác có trần', () => {
  const scene = new THREE.Scene(), material = new THREE.MeshBasicMaterial();
  assert.equal(createBlobShadows({ THREE, material, scene, items: new Float32Array(0) }), null);
  const trees = []; for (let i = -60; i <= 60; i++) for (let j = -6; j <= 6; j++) trees.push(tree(i * 8, j * 8));
  const layer = createBlobShadows({ THREE, material, scene, items: blobItems({ trees }) });
  assert.equal(scene.children.length, 1); assert.ok(layer.mesh.isInstancedMesh); assert.equal(layer.mesh.name, 'blob_shadows');
  assert.equal(layer.mesh.castShadow, false); assert.equal(layer.mesh.userData.noCull, true); assert.equal(layer.mesh.count, 0);
  assert.ok(layer.mesh.geometry.attributes.aShA.isInterleavedBufferAttribute && layer.mesh.instanceMatrix.isInterleavedBufferAttribute);
  layer.update(0, 0); const s1 = layer.stats();
  assert.equal(s1.fills, 1); assert.ok(s1.drawn > 100 && s1.drawn <= BLOB.CAP); assert.ok(s1.tris <= BLOB.CAP * BLOB.SEG * 3);
  assert.ok(BLOB.CAP * BLOB.SEG * 3 <= 20000, 'trần tam giác của lớp bóng');
  layer.update(3, 3); assert.equal(layer.stats().fills, 1, 'đi chưa tới STEP: không nạp lại');
  layer.update(BLOB.STEP + 1, 0); assert.equal(layer.stats().fills, 2);
  assert.deepEqual([layer.mesh.boundingSphere.center.x, layer.mesh.boundingSphere.radius], [BLOB.STEP + 1, BLOB.RADIUS + 8]);
  layer.update(NaN, 0); assert.equal(layer.stats().fills, 2);
  layer.setVisible(false); layer.update(500, 0); assert.equal(layer.stats().fills, 2);
  layer.setVisible(true); layer.update(BLOB.STEP + 1, 0); assert.equal(layer.stats().fills, 3, 'bật lại ⇒ nạp lại ngay');
});

test('main.js nối đúng và không đổi số dòng; module không nhập gì (THREE/vật liệu tiêm vào)', () => {
  const src = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(src, /const _blob = blobShadowsWanted\(\{ tier: TIER, params \}\) \? createBlobShadows\(\{ THREE, material: kitShadowMaterial\(\), scene, items: blobItems\(\{ trees: treeSystem\(\)\?\.recs, kits: treeSystem\(\)\?\.kits, cars: world\.props\?\.parkedCars, stalls: world\.props\?\.stalls, roadY: 2 \+ ROAD_TOP, surfaceY: footSurfaceY \}\)/);
  assert.match(src, /updateNearCull\(\); _blob\?\.update\(cullX, cullZ\);/);
  // tests/hfc_gpu_evict ghim nguyên văn mọi dòng có _gpuEvict ⇒ không nối gì vào các dòng đó
  for (const line of src.split('\n')) if (/_gpuEvict|GpuEvictor/.test(line) && !/^\s*\/\//.test(line)) assert.doesNotMatch(line, /_blob|_sharp/);
  assert.equal(src.trimEnd().split('\n').length, 1798);
  const mod = fs.readFileSync(new URL('../js/gfx/blob_shadows.js', import.meta.url), 'utf8');
  assert.doesNotMatch(mod, /^import /m);
});
