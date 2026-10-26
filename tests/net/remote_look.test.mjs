// node --import ./tests/net/register.mjs --test tests/net/remote_look.test.mjs — D1-18: ngoại hình có TRANG PHỤC (b4) + ĐỒ CẦM
// (b7), EVENT LOOK đổi áo/mũ người khác, bong bóng cử chỉ (ra.emote) trong CÙNG atlas/mesh của bảng tên (không thêm draw call).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRemoteAvatars, decodeAppearance } from '../../js/net/remote_avatars.js';
import { withRoleplay } from '../../js/shared/roleplay.js';

const BASE = [7, 0, 3, 2, 0, 128, 0, 0];   // b1 = 0 → không mũ sẵn, KHẨU TRANG, không túi; b2 = 3 → SHIRT[3]
const fakeRenderer = { copyTextureToTexture() {} };

test('b4 = b7 = 0: mọi trường cũ GIỮ NGUYÊN (client cũ / bot), thêm outfit = prop = 0', () => {
  const a = decodeAppearance(BASE);
  assert.equal(a.seed, 7);
  assert.equal(a.nonla, false); assert.equal(a.cap, false);
  assert.equal(a.hairLong, false); assert.equal(a.mask, true); assert.equal(a.bag, false);
  assert.equal(a.shirt, 0x7a2b2b);                 // SHIRT[3]
  assert.equal(a.paint, 0xe8e7e2);                 // BIKE_PAINT[2]
  assert.ok(Math.abs(a.scale - (0.94 + (128 / 255) * 0.12)) < 1e-12);
  assert.equal(a.shorts, false); assert.equal(a.sleeve, false);
  assert.equal(a.outfit, 0); assert.equal(a.prop, 0);
  const z = decodeAppearance(new Uint8Array(8));
  assert.equal(z.outfit, 0); assert.equal(z.prop, 0);
  assert.doesNotThrow(() => decodeAppearance([1, 2, 3, 4, 5]));
});

test('trang phục: áo + mũ gần nhất (nonla / cap), các trường khác không đổi; b4/b7 sai → 0', () => {
  const base = decodeAppearance(BASE);
  const c = decodeAppearance(withRoleplay(BASE, 1, 0));      // courier: mũ bảo hiểm → cap
  assert.equal(c.outfit, 1); assert.equal(c.shirt, 0x24364f);
  assert.ok(c.cap && !c.nonla, 'mũ bảo hiểm vẽ bằng mũ lưỡi trai');
  const v = decodeAppearance(withRoleplay(BASE, 3, 0));      // bán hàng rong: nón lá
  assert.ok(v.nonla && !v.cap, 'nón lá');
  const t = decodeAppearance(withRoleplay(BASE, 4, 0));      // đồ tập thể dục: không mũ
  assert.ok(!t.nonla && !t.cap);
  const b = decodeAppearance(withRoleplay(BASE, 6, 0));      // ngư dân: mũ tai bèo → cap
  assert.ok(b.cap && !b.nonla);
  for (const k of ['seed', 'hairLong', 'mask', 'bag', 'scale', 'shorts', 'sleeve', 'paint']) {
    assert.deepEqual([c[k], v[k], t[k], b[k]], [base[k], base[k], base[k], base[k]], k);
  }
  const bad = new Uint8Array(BASE); bad[4] = 255; bad[7] = 200;   // ngoài bảng: như không mặc gì
  const x = decodeAppearance(bad);
  assert.equal(x.outfit, 0); assert.equal(x.prop, 0);
  assert.equal(x.shirt, base.shirt); assert.ok(!x.cap && !x.nonla);
  const p = decodeAppearance(withRoleplay(BASE, 0, 8));     // đồ cầm không đổi hình người
  assert.equal(p.prop, 8); assert.equal(p.outfit, 0); assert.equal(p.shirt, base.shirt);
});

test('LOOK + EMOTE: đổi áo người khác, bong bóng cử chỉ dùng chung atlas (draw call KHÔNG đổi)', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 3000);
  camera.position.set(0, 2.2, 12); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier: 3 });
  const step = (n, t0 = 0) => {
    let s;
    for (let f = 0; f < n; f++) { s = ra.frame(1 / 60, t0 + f * 16.7, null); ra.tags.mesh.onBeforeRender(fakeRenderer); }
    return s;
  };
  ra.names([{ netId: 5, name: 'Trần Văn Bình#1234', badge: 0 }]);
  // Compare two procedural wardrobe looks. A default Meshy actor is hidden
  // while loading, so switching it to a kit outfit legitimately adds a body.
  ra.enter(5, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: 0 }, withRoleplay(BASE, 4, 0), 0);
  step(30);
  const calls = ra.stats().drawCalls;
  assert.ok(ra.stats().tags >= 1, 'có bảng tên');
  const q0 = ra.tags.stats().quads;

  // EVENT LOOK: mặc áo giao hàng → aShirt của hình người kit đổi màu (cùng lúc ô thẻ vai được vẽ lại có dòng "· vai")
  const d0 = ra.tags.stats().draws;
  ra.look(5, withRoleplay(BASE, 1, 0));
  step(3);
  assert.equal(ra.stats().drawCalls, calls, 'LOOK không thêm draw call');
  assert.ok(ra.tags.stats().draws > d0, 'ô bảng tên vẽ lại khi có dòng vai');
  const ped = ra.meshes.find((m) => m.name === 'mp_ped');
  const sh = ped.geometry.attributes.aShirt.array, want = new THREE.Color().setHex(0x24364f);   // aShirt: đệm xen kẽ 28 số/người, lệch 19
  assert.ok(Math.abs(sh[19] - want.r) < 1e-6 && Math.abs(sh[20] - want.g) < 1e-6 && Math.abs(sh[21] - want.b) < 1e-6,
    `áo ${sh[19]},${sh[20]},${sh[21]} ≠ ${want.r},${want.g},${want.b}`);

  // cử chỉ: tứ giác thêm trong CÙNG atlas + mesh → draw call giữ nguyên
  ra.emote(5, 1);   // 👋 2 s
  step(3, 1000);
  assert.equal(ra.stats().drawCalls, calls, 'bong bóng cử chỉ không thêm draw call');
  assert.ok(ra.tags.stats().quads > q0, 'có tứ giác bong bóng');
  ra.emote(5, 0);   // EMOTE 0 → tắt
  step(2, 1100);
  assert.equal(ra.tags.stats().quads, q0, 'EMOTE 0 xoá bong bóng');
  assert.equal(ra.stats().drawCalls, calls);

  // mã cử chỉ lạ / người lạ / bộ lọc / người đã chặn → không vẽ gì, không ném lỗi
  assert.doesNotThrow(() => { ra.emote(5, 99); ra.emote(777, 1); ra.emote('x', 'y'); ra.look(777, new Uint8Array(8)); ra.look(5, null); });
  step(2, 1200);
  assert.equal(ra.tags.stats().quads, q0);
  ra.setEmoteFilter((id) => id !== 5);
  ra.emote(5, 2); step(2, 1300);
  assert.equal(ra.tags.stats().quads, q0, 'bộ lọc từ chối');
  ra.setEmoteFilter(null);
  ra.hide(5, true); ra.emote(5, 2); ra.hide(5, false); step(2, 1400);
  assert.equal(ra.tags.stats().quads, q0, 'người đã chặn không có bong bóng');
  ra.dispose();
});

test('cử chỉ LẶP tắt khi người đó đi > 0,5 m; cử chỉ một lần tự hết theo durMs', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 3000);
  camera.position.set(0, 2.2, 12); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier: 3 });
  const step = (n, t0) => {
    for (let f = 0; f < n; f++) { ra.frame(1 / 60, t0 + f * 16.7, null); ra.tags.mesh.onBeforeRender(fakeRenderer); }
  };
  ra.names([{ netId: 8, name: 'Lê Thu Hà#4321', badge: 0 }]);
  ra.enter(8, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: 0 }, new Uint8Array(BASE), 0);
  step(30, 0);
  const q0 = ra.tags.stats().quads;
  ra.emote(8, 6);   // nhún nhảy = cử chỉ LẶP
  step(3, 1000);
  assert.ok(ra.tags.stats().quads > q0, 'cử chỉ lặp đang hiện');
  for (let k = 1; k <= 10; k++) ra.update(8, { x: 3, z: 0, y: 2, yaw: 0, spd: 0, state: 0 }, 1000 + k * 100);
  step(120, 1150);
  assert.equal(ra.tags.stats().quads, q0, 'đi xa > 0,5 m → tự tắt');
  // một lần: 1,2 s (gật đầu) tự hết
  for (let k = 1; k <= 10; k++) ra.update(8, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: 0 }, 3000 + k * 100);
  step(60, 3150);
  ra.emote(8, 7);   // gật đầu 1200 ms
  step(4, 4200);
  assert.ok(ra.tags.stats().quads > q0, 'đang hiện');
  step(100, 4300);
  assert.equal(ra.tags.stats().quads, q0, 'hết durMs → tắt');
  ra.dispose();
});
