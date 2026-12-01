// tests/net/remote_feel.test.mjs — D2-11: VL-H cảm giác xe NGƯỜI KHÁC (DOT2_SPEC §2.12) — ESM thuần, chạy node.
// Chấm HÀNH VI: dấu nghiêng theo ω (rẽ trái nghiêng trái), nghiêng dẫn trước, trần leanMax, phanh → pitch chúi,
// đứng yên → về 0, tất định, hữu hạn với dữ liệu rác, feelEvery theo hạng, thuyền 4 phao trên sóng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REMOTE_FEEL, createRemoteFeel, reset, step, feelEvery } from '../../js/net/remote_feel.js';
import { FEEL } from '../../js/vehfeel.js';
import { createRemoteAvatars } from '../../js/net/remote_avatars.js';
import { MODE } from '../../js/shared/constants.js';
import { packState } from '../../js/shared/quant.js';

const DT = 1 / 60;
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b} (±${eps})`);

// Bẻ lái bậc thang: yaw tăng/giảm đều ω0 (rad/s) từ mép; spd không đổi. → {lean, om} theo từng khung.
// om = ω đã lọc thấp τ = yawRateTau, tính lại đúng công thức §2.12 để so mốc "dẫn trước".
function turn(type, w0, spd, frames, wet = 0) {
  const rf = createRemoteFeel(type);
  let yaw = 0;
  step(rf, yaw, spd, DT, wet);
  const lean = [], om = [];
  let omf = 0;
  for (let k = 0; k < frames; k++) {
    yaw += w0 * DT;
    step(rf, yaw, spd, DT, wet);
    omf += (w0 - omf) * (DT / (REMOTE_FEEL.yawRateTau + DT));
    lean.push(rf.lean); om.push(omf);
  }
  return { rf, lean, om };
}

test('§2.12 hằng số đúng nguyên văn và đóng băng', () => {
  assert.ok(Object.isFrozen(REMOTE_FEEL));
  assert.deepEqual({ ...REMOTE_FEEL }, { wheelbase: 1.3, steerMax: 0.6, yawRateTau: 0.08, accelTau: 0.15, farRank: 40 });
});

test('dấu nghiêng = dấu ω: rẽ trái (yaw tăng) → lean > 0, rẽ phải → lean < 0; |lean| ≤ leanMax', () => {
  const L = turn('moto', 0.5, 10, 120);   // 2 s rẽ trái
  assert.ok(L.rf.lean > 0.2, `rẽ trái → nghiêng trái (${L.rf.lean})`);
  assert.ok(L.rf.lean <= FEEL.moto.leanMax + 1e-9, `trần leanMax (${L.rf.lean})`);
  assert.ok(L.rf.steer > 0, `rf.steer cùng dấu ω (${L.rf.steer})`);
  const R = turn('moto', -0.5, 10, 120);
  assert.ok(R.rf.lean < -0.2, `rẽ phải → nghiêng phải (${R.rf.lean})`);
  assert.ok(R.rf.steer < 0);
  // cua gắt: nghiêng chạm trần nhưng KHÔNG vượt
  const H = turn('moto', 2, 16, 180);
  assert.ok(Math.abs(H.rf.lean) <= FEEL.moto.leanMax + 1e-9, `cua gắt kẹp trần (${H.rf.lean})`);
  assert.ok(Math.abs(H.rf.lean) > 0.45, `cua gắt nghiêng nhiều (${H.rf.lean})`);
});

test('nghiêng DẪN TRƯỚC: bắt đầu nghiêng khi ω lọc còn xa giá trị ổn định (counter-steer/lean dẫn lái)', () => {
  const w0 = 0.6, T = turn('moto', w0, 12, 90);
  let kLean = -1, kSteady = -1;
  for (let k = 0; k < T.lean.length; k++) {
    if (kLean < 0 && T.lean[k] > 0.02) kLean = k;
    if (kSteady < 0 && T.om[k] >= 0.9 * w0) kSteady = k;
  }
  assert.ok(kLean >= 0 && kSteady > kLean, `lean bắt đầu khung ${kLean} trước khi ω đạt 90 % ở khung ${kSteady}`);
  assert.ok(T.lean[kLean] > 0, 'nghiêng cùng chiều cua ngay từ đầu');
  // nghiêng ổn định ≈ atan(v·ω/g) — cùng mô hình nghiêng của VL-A
  near(T.rf.lean, Math.atan((12 * w0) / 9.8), 0.06, 'lean ổn định ≈ atan(v·ω/g)');
  near(T.rf.steer, Math.atan((REMOTE_FEEL.wheelbase * w0) / 12), 6e-3, 'rf.steer = atan(wheelbase·ω/v)');
});

test('phanh (giảm 6 m/s²) → pitch chúi (âm, cùng quy ước v.feel.pitch); tăng tốc → ngóc', () => {
  const rf = createRemoteFeel('moto');
  let yaw = 0, spd = 12;
  step(rf, yaw, spd, DT);
  for (let k = 0; k < 60; k++) { spd -= 6 * DT; step(rf, yaw, spd, DT); }
  assert.ok(rf.pitch < -0.02, `phanh → pitch âm (${rf.pitch})`);
  const acc = createRemoteFeel('moto');
  spd = 2;
  step(acc, 0, spd, DT);
  for (let k = 0; k < 60; k++) { spd += 3.6 * DT; step(acc, 0, spd, DT); }
  assert.ok(acc.pitch > 0.005, `ga → pitch dương (${acc.pitch})`);
  assert.ok(Number.isFinite(acc.pitch) && Number.isFinite(rf.pitch));
});

test('đứng yên lâu → lean/pitch/heave về 0 ± 1e-3; xích lô gần như không nghiêng', () => {
  for (const type of ['moto', 'cyclo']) {
    const rf = createRemoteFeel(type);
    let yaw = 0;
    step(rf, yaw, 10, DT);
    for (let k = 0; k < 90; k++) { yaw += 0.7 * DT; step(rf, yaw, 10, DT); }
    for (let k = 0; k < 240; k++) step(rf, yaw, 0, DT);   // 4 s đứng yên, yaw không đổi
    assert.ok(Math.abs(rf.lean) <= 1e-3, `${type}: lean về 0 (${rf.lean})`);
    assert.ok(Math.abs(rf.pitch) <= 1e-3, `${type}: pitch về 0 (${rf.pitch})`);
    assert.ok(Math.abs(rf.heave) <= 1e-3, `${type}: heave về 0 (${rf.heave})`);
    if (type === 'cyclo') assert.ok(Math.abs(rf.lean) < 0.01, `xích lô gần như không nghiêng (${rf.lean})`);
  }
});

test('mưa: trần bám giảm → cua gắt nghiêng ít hơn khô', () => {
  const dry = turn('moto', 1, 14, 180, 0).rf.lean;
  const wet = turn('moto', 1, 14, 180, 1).rf.lean;
  const capWet = Math.atan(Math.tan(FEEL.moto.leanMax) * FEEL.moto.wetGripMul);
  assert.ok(wet <= capWet + 1e-9, `ướt: |lean| ≤ ${capWet} (${wet})`);
  assert.ok(wet < dry - 0.03, `ướt nghiêng ít hơn khô (${wet} < ${dry})`);
});

test('thuyền: heave/pitch/roll chạy theo sóng 4 phao tại (x, z, t); rf.lean = roll', () => {
  const rf = createRemoteFeel('boat');
  let x = 0, t = 0, maxH = 0, maxP = 0, maxL = 0;
  for (let k = 0; k < 240; k++) {
    x += 8 * DT; t += DT;
    step(rf, 0.4, 8, DT, 0, t, x, 0);
    assert.ok(Number.isFinite(rf.lean) && Number.isFinite(rf.pitch) && Number.isFinite(rf.heave));
    if (Math.abs(rf.heave) > maxH) maxH = Math.abs(rf.heave);
    if (Math.abs(rf.pitch) > maxP) maxP = Math.abs(rf.pitch);
    if (Math.abs(rf.lean) > maxL) maxL = Math.abs(rf.lean);
  }
  assert.ok(maxH > 0.005, `heave chạy theo sóng (${maxH})`);
  assert.ok(maxP > 0.02, `pitch có mũi ngóc/sóng (${maxP})`);
  assert.ok(maxL < 0.3, `roll thuyền nhỏ (${maxL})`);
  // cùng (x, z, t) → cùng kết quả (tất định)
  const a = createRemoteFeel('boat'), b = createRemoteFeel('boat');
  step(a, 0.4, 8, DT, 0, 3, 10, -5); step(b, 0.4, 8, DT, 0, 3, 10, -5);
  for (let k = 0; k < 30; k++) { step(a, 0.4, 8, DT, 0, 3 + k * DT, 10 + k * 0.1, -5); step(b, 0.4, 8, DT, 0, 3 + k * DT, 10 + k * 0.1, -5); }
  assert.equal(a.heave, b.heave); assert.equal(a.pitch, b.pitch); assert.equal(a.lean, b.lean);
});

test('tất định: hai trạng thái giống nhau → mọi đầu ra giống hệt sau 240 bước', () => {
  const a = createRemoteFeel('moto'), b = createRemoteFeel('moto');
  let yaw = 0, spd = 9;
  for (let k = 0; k < 240; k++) {
    yaw += Math.sin(k * 0.07) * 0.09;
    spd = 6 + 4 * Math.cos(k * 0.05);
    step(a, yaw, spd, DT, 0.3); step(b, yaw, spd, DT, 0.3);
    assert.equal(a.lean, b.lean); assert.equal(a.pitch, b.pitch);
    assert.equal(a.heave, b.heave); assert.equal(a.steer, b.steer);
  }
});

test('hữu hạn với dt = 0 / âm / rác, spd = 0, yaw nhảy ±2π; dt ≤ 0 không đổi trạng thái', () => {
  const rf = createRemoteFeel('moto');
  step(rf, 0, 8, DT);
  for (let k = 0; k < 20; k++) step(rf, k * 0.1, 8, DT);
  const before = [rf.lean, rf.pitch, rf.heave, rf.steer];
  assert.equal(step(rf, 5, 8, 0), rf, 'trả chính rf');
  step(rf, 5, 8, -1); step(rf, 5, 8, NaN); step(rf, 5, 8, Infinity);
  assert.deepEqual([rf.lean, rf.pitch, rf.heave, rf.steer], before, 'dt ≤ 0 / không hữu hạn → không đổi');
  for (let k = 0; k < 60; k++) step(rf, (k & 1) ? 0 : Math.PI * 2, 0, DT);   // yaw nhảy ±2π, đứng yên
  assert.ok(Math.abs(rf.lean) < 0.05 && Math.abs(rf.pitch) < 0.05, `yaw nhảy ±2π không văng (${rf.lean}/${rf.pitch})`);
  step(rf, NaN, NaN, DT); step(rf, Infinity, -Infinity, DT); step(rf, 'a', undefined, DT);
  for (const k of ['lean', 'pitch', 'heave', 'steer']) assert.ok(Number.isFinite(rf[k]), `${k} hữu hạn (${rf[k]})`);
  // dt lớn kẹp 0,1 s: 0,2 s cho cùng kết quả 0,1 s
  const x = createRemoteFeel('moto'), y = createRemoteFeel('moto');
  step(x, 0, 10, DT); step(y, 0, 10, DT);
  step(x, 0.1, 10, 0.2); step(y, 0.1, 10, 0.1);
  assert.equal(x.lean, y.lean); assert.equal(x.pitch, y.pitch);
  // gọi sai thứ tự không ném lỗi
  assert.equal(step(null, 0, 0, DT), null);
  assert.doesNotThrow(() => { step(createRemoteFeel('moto'), 0, 0, DT); reset(null); });
});

test('reset: mọi đầu ra về 0, bước kế tiếp chỉ ghi mốc (không văng nghiêng); tên loại lạ → moto', () => {
  const rf = createRemoteFeel('moto');
  let yaw = 0;
  step(rf, yaw, 10, DT);
  for (let k = 0; k < 60; k++) { yaw += 0.6 * DT; step(rf, yaw, 10, DT); }
  assert.ok(Math.abs(rf.lean) > 0.1);
  assert.equal(reset(rf), rf);
  assert.equal(rf.lean, 0); assert.equal(rf.pitch, 0); assert.equal(rf.heave, 0); assert.equal(rf.steer, 0);
  step(rf, yaw, 10, DT);   // chỉ ghi mốc
  assert.equal(rf.lean, 0);
  step(rf, yaw, 10, DT);   // yaw không đổi → không nghiêng
  assert.ok(Math.abs(rf.lean) < 1e-6, `sau reset không văng (${rf.lean})`);
  assert.equal(createRemoteFeel('xe-ba-banh').type, 'moto');
  assert.equal(createRemoteFeel('cyclo').type, 'cyclo');
  assert.equal(createRemoteFeel('boat').type, 'boat');
});

test('feelEvery: hạng < 40 mỗi khung, ≥ 40 cách 1 khung; MỌI TIER như nhau', () => {
  for (const tier of [0, 1, 2, 3]) {
    assert.equal(feelEvery(0, tier), 1);
    assert.equal(feelEvery(39, tier), 1);
    assert.equal(feelEvery(40, tier), 2);
    assert.equal(feelEvery(41, tier), 2);
    assert.equal(feelEvery(96, tier), 2);
    assert.equal(feelEvery(Infinity, tier), 2);
  }
  assert.equal(feelEvery(39, 0), feelEvery(39, 3), 'không phụ thuộc TIER');
  // XE V2 (24/10/2026, chủ dự án): đổi hợp đồng CÓ CHỦ Ý — leanMax nới cho R(16 m/s) ≈ 28 m
  assert.equal(FEEL.moto.leanMax, 0.75);
});

test('tích hợp remote_avatars: xe máy rẽ trái → lean > 0 (áp vào ma trận), người đi bộ không nghiêng', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 3000);
  camera.position.set(0, 10, 30); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier: 2 });
  const R = 16, w = 0.5, spd = R * w;   // vòng tròn bán kính 16 m ở 8 m/s = ω 0,5 rad/s (rẽ trái)
  for (let k = 0; k <= 24; k++) {
    const t = k * 100, yaw = w * (k * 0.1);
    const rec = { x: R * Math.sin(yaw), z: R * Math.cos(yaw), y: 2, yaw, spd, state: packState(MODE.MOTO, 0) };
    const wrec = { x: R * Math.sin(yaw) + 3, z: R * Math.cos(yaw), y: 2, yaw, spd: 1.5, state: packState(MODE.WALK, 0) };
    if (k === 0) { ra.enter(500, rec, null, t); ra.enter(501, wrec, null, t); }
    else { ra.update(500, rec, t); ra.update(501, wrec, t); }
    for (let f = 0; f < 6; f++) ra.frame(1 / 60, t + 120 + f * 16.7, camera.position);
  }
  const d = ra.debug(500), p = ra.debug(501);
  assert.ok(d && d.mode === MODE.MOTO, 'vẫn là xe máy');
  assert.ok(d.lean > 0.15, `rẽ trái → nghiêng trái trong debug (${d.lean})`);
  assert.ok(Math.abs(d.lean) <= FEEL.moto.leanMax + 1e-9);
  assert.ok(Number.isFinite(d.pitch) && Number.isFinite(d.heave));
  assert.equal(d.feelType, 'moto');
  assert.equal(p.lean, 0, 'người đi bộ không nghiêng');
  assert.equal(p.pitch, 0);
  assert.equal(p.feelType, '');
  ra.dispose();
});

test('tích hợp remote_avatars: hạng theo KHOẢNG CÁCH trong tập đang vẽ (feelEvery: rank ≥ 40 cách 1 khung)', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 3000);
  camera.position.set(0, 10, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier: 3 });
  for (let i = 0; i < 60; i++) ra.enter(700 + i, { x: 5 + i, z: 0, y: 2, yaw: 0, spd: 0, state: packState(MODE.MOTO, 0) }, null, 0);
  for (let f = 0; f < 4; f++) ra.frame(1 / 60, 200 + f * 16.7, camera.position);
  for (let i = 0; i < 60; i++) {
    const d = ra.debug(700 + i);
    assert.equal(d.rank, i, `người thứ ${i} theo khoảng cách có hạng ${d.rank}`);
    assert.equal(feelEvery(d.rank, 3), i < 40 ? 1 : 2);
  }
  ra.dispose();
});
