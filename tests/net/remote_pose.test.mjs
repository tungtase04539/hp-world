// node --import ./tests/net/register.mjs --test tests/net/remote_pose.test.mjs — D1-24: dáng cử chỉ của người chơi khác trong
// shader người kit. Kênh = thuộc tính aWalk/aPhase SẴN CÓ (aWalk = 2·dáng + trọng số; giao thông ≤ 1 = dáng 0) → 0 thuộc tính,
// 0 chương trình, 0 draw call mới; trộn 150 ms; một lần hết durMs; lặp tới EMOTE 0; đi > 0,5 m / lên xe → thôi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRemoteAvatars, poseOfEmote } from '../../js/net/remote_avatars.js';
import { kitMaterial, KIT_POSE, kitPoseWalk } from '../../js/models_kit.js';
import { EMOTES } from '../../js/shared/emotes.js';
import { MODE } from '../../js/shared/constants.js';

const BASE = [7, 0, 3, 2, 0, 128, 0, 0];
const fakeRenderer = { copyTextureToTexture() {} };

test('bảng cử chỉ → dáng: đủ 8 dáng, chỉ giá trị 0..8; cử chỉ đầu/mặt (gật, lắc, cười…) chỉ có bong bóng', () => {
  const used = new Set();
  for (const e of EMOTES) {
    const p = poseOfEmote(e.id);
    assert.ok(Number.isInteger(p) && p >= 0 && p <= 8, `${e.key} → ${p}`);
    if (p) used.add(p);
  }
  assert.deepEqual([...used].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
  for (const k of ['nod', 'shake', 'laugh', 'photo', 'sing', 'sad']) assert.equal(poseOfEmote(EMOTES.find((e) => e.key === k).id), 0, k);
  assert.equal(poseOfEmote(EMOTES.find((e) => e.key === 'wave').id), KIT_POSE.WAVE);
  assert.equal(poseOfEmote(EMOTES.find((e) => e.key === 'squat').id), KIT_POSE.SQUAT);
  assert.equal(poseOfEmote(0), 0); assert.equal(poseOfEmote(99), 0);
});

test('mã hoá kênh: floor(aWalk/2) = dáng, phần dư = trọng số; mọi biên độ đi của giao thông [0, 1] → dáng 0', () => {
  for (let p = 1; p <= 8; p++) for (const w of [0, 0.3, 1, 1.7, -2]) {
    const v = kitPoseWalk(p, w), pz = Math.floor(v * 0.5);
    assert.equal(pz, p); assert.ok(v - 2 * pz >= 0 && v - 2 * pz <= 1);
  }
  for (const a of [0, 0.001, 0.5, 0.999, 1]) assert.equal(Math.floor(a * 0.5), 0);
});

test('shader: KHÔNG thêm thuộc tính; nhánh dáng nằm sau cổng pz > 0.5; props (path) truyền 0', () => {
  for (const walk of ['cpu', 'path']) {
    const m = kitMaterial({ name: 'traffic_walk', shirts: true, walk, std: true });
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(sh);
    const attrs = [...sh.vertexShader.matchAll(/^\s*attribute\s+\w+\s+(\w+)\s*;/gm)].map((x) => x[1]).sort();
    assert.deepEqual(attrs, ['aKit', 'aOpt', 'aPath', 'aPhase', 'aShirt', 'aShirt2', 'aWalk'].sort(), walk);
    assert.match(sh.vertexShader, /if \(pz > 0\.5\) \{\s*vec4 aL, aR, lg; vec2 bd;/);
    if (walk === 'path') assert.match(sh.vertexShader, /kitPose\(kp, kn, ph, amp, sit, 0\.0, 0\.0, 0\.0\)/);
    else assert.match(sh.vertexShader, /float pz = floor\(aWalk \* 0\.5\);/);
    // depth (bóng đổ) cùng nhánh
    const d = { uniforms: {}, vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: THREE.ShaderLib.depth.fragmentShader };
    m.userData.depth.onBeforeCompile(d);
    assert.match(d.vertexShader, /kitPose\(kp, kn, ph, amp, sit, /);
  }
});

function rig() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 3000);
  camera.position.set(0, 2.2, 12); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier: 3 });
  const ped = ra.meshes.find((m) => m.name === 'mp_ped');
  let t = 0;
  const step = (n) => { let s; for (let f = 0; f < n; f++) { s = ra.frame(1 / 60, t, null); t += 1000 / 60; ra.tags.mesh.onBeforeRender(fakeRenderer); } return s; };
  // người thứ i trong lượt vẽ: đệm xen kẽ 28 số/người — aPhase lệch 25, aWalk lệch 26
  const wk = (i = 0) => ped.geometry.attributes.aWalk.array[i * 28 + 26];
  const ph = (i = 0) => ped.geometry.attributes.aPhase.array[i * 28 + 25];
  return { ra, ped, step, wk, ph, now: () => t };
}

test('cử chỉ một lần: trộn vào 150 ms, giữ durMs, trộn ra → về dáng đứng (aWalk ≤ 1); draw call không đổi', () => {
  const { ra, step, wk, ph } = rig();
  ra.names([{ netId: 5, name: 'Bình#1234', badge: 0 }]);
  ra.enter(5, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: 0 }, new Uint8Array(BASE), 0);
  step(30);
  const calls = ra.stats().drawCalls;
  assert.ok(wk() <= 1, 'chưa có cử chỉ');
  ra.emote(5, 1);   // vẫy tay 2 s
  step(3);
  const v1 = wk();
  assert.equal(Math.floor(v1 / 2), KIT_POSE.WAVE);
  assert.ok(v1 - 2 < 0.5, `đang trộn vào (${v1})`);
  step(15);
  assert.equal(wk(), 2 * KIT_POSE.WAVE + 1, 'trộn đủ sau 150 ms');
  assert.ok(ph() > 0.25 && ph() < 0.35, `aPhase = giây cử chỉ (${ph()})`);
  assert.equal(ra.stats().drawCalls, calls, 'dáng không thêm draw call');
  assert.equal(ra.debug(5).pose, KIT_POSE.WAVE);
  step(120);   // ~2,3 s > 2 s + 150 ms
  assert.ok(wk() <= 1, `hết durMs → về đứng (${wk()})`);
  assert.equal(ra.debug(5).pose, 0);
  ra.emote(5, 7);   // gật đầu: không có dáng → chỉ bong bóng
  step(5);
  assert.ok(wk() <= 1);
  ra.dispose();
});

test('cử chỉ lặp: giữ tới EMOTE 0; đi > 0,5 m tự thôi; đổi sang cử chỉ không dáng → trộn ra', () => {
  const { ra, step, wk, now } = rig();
  ra.enter(8, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: 0 }, new Uint8Array(BASE), 0);
  step(30);
  ra.emote(8, 20);   // ngồi xổm (lặp)
  step(300);
  assert.equal(wk(), 2 * KIT_POSE.SQUAT + 1, 'lặp vẫn giữ sau 5 s');
  ra.emote(8, 0);
  step(12);
  assert.ok(wk() <= 1, 'EMOTE 0 → về đứng');
  ra.emote(8, 6);   // nhún (lặp)
  step(20);
  assert.equal(Math.floor(wk() / 2), KIT_POSE.BOUNCE);
  const t0 = now();
  for (let k = 1; k <= 10; k++) ra.update(8, { x: 3, z: 0, y: 2, yaw: 0, spd: 1.5, state: 0 }, t0 + k * 100);
  step(90);
  assert.ok(wk() <= 1, `đi xa → thôi (${wk()})`);
  assert.equal(ra.debug(8).pose, 0);
  ra.emote(8, 16);   // quạt (lặp, dáng vẫy)
  step(20);
  assert.equal(Math.floor(wk() / 2), KIT_POSE.WAVE);
  ra.emote(8, 8);    // lắc đầu: không dáng → dáng cũ trộn ra
  step(15);
  assert.ok(wk() <= 1);
  ra.dispose();
});

test('ngồi ghế: dáng tay vẫn ghi (bit SIT do shader giữ chân); xe máy / người bị chặn / bộ lọc → không dáng', () => {
  const { ra, step, wk, ped, now } = rig();
  ra.enter(3, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: MODE.SIT }, new Uint8Array(BASE), 0);
  step(30);
  ra.emote(3, 23);   // ngủ gật (chỉ khi ngồi) → dáng cúi (shader: chỉ cúi đầu khi ngồi)
  step(20);
  assert.equal(wk(), 2 * KIT_POSE.BOW + 1);
  ra.emote(3, 0); step(15);
  // lên xe máy giữa cử chỉ → bỏ ngay
  ra.emote(3, 1); step(5);
  const t0 = now();
  for (let k = 1; k <= 6; k++) ra.update(3, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: MODE.MOTO }, t0 + k * 100);
  step(60);
  assert.equal(ra.debug(3).pose, 0);
  assert.equal(ped.count, 0, 'đi xe → không còn trong nhóm người');
  ra.emote(3, 1); step(3);
  assert.equal(ra.debug(3).pose, 0, 'đang đi xe → không nhận dáng');
  ra.dispose();

  const r2 = rig();
  r2.ra.enter(4, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: 0 }, new Uint8Array(BASE), 0);
  r2.step(30);
  r2.ra.setEmoteFilter((id) => id !== 4);
  r2.ra.emote(4, 3); r2.step(20);
  assert.ok(r2.wk() <= 1, 'bộ lọc từ chối → không dáng');
  r2.ra.setEmoteFilter(null);
  r2.ra.emote(4, 3); r2.step(5);
  r2.ra.hide(4, true); r2.ra.hide(4, false); r2.step(5);
  assert.equal(r2.ra.debug(4).pose, 0, 'chặn → bỏ dáng');
  r2.ra.dispose();
});
