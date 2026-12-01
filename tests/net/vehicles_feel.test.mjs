// tests/net/vehicles_feel.test.mjs — D1-22: VL-A tích hợp xe (hướng hình YXZ, heave, phanh ướt, dò mặt đường).
// Chạy: node --import ./tests/net/register.mjs --test tests/net/vehicles_feel.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// vehicles.js nạp assets.js ĐỘNG (node không có Worker/DOM) → import tĩnh ở đây an toàn.
const { createVehicles, setVehicleEnv, vehicleEuler } = await import('../../js/vehicles.js');

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b} (±${eps})`);
const DT = 1 / 60;
const flatProbe = (opts = {}) => ({
  at: () => ({ kind: 'road', top: opts.top ?? 0, cls: 'r', d: 0 }),
  pothole: opts.pothole || (() => 0),
  potholesNear: () => 0,
});
function rig(type, extra = {}) {
  const scene = new THREE.Scene();
  const world = createVehicles(scene, () => 2, () => -2, [{ type, x: 0, z: 0, heading: 0 }], null, extra);
  return world;
}
const nose = (e) => new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(e.x, e.y, e.z, e.order));

test('vehicleEuler YXZ: pitch −0,06 là CHÚI (mũi xuống), không thành nghiêng ngang; lean −0,4 giữ mũi ngang', () => {
  const a = vehicleEuler(-0.06, Math.PI / 2, 0);
  assert.equal(a.order, 'YXZ');
  const n = nose(a);
  assert.ok(n.y < -0.05, `pitch −0,06 → mũi y < −0,05 (${n.y})`);
  const flat = nose(vehicleEuler(0, Math.PI / 2, 0));
  assert.ok(Math.abs(n.x - flat.x) <= 0.01, `chúi không lệch ngang (${n.x} so với ${flat.x})`);
  const rolled = nose(vehicleEuler(0, Math.PI / 2, -0.4));
  assert.ok(Math.abs(rolled.y) < 1e-6, `lean −0,4 → mũi vẫn ngang (${rolled.y})`);
  // FEEL: pitch dương = ngóc → Euler X âm (three: +Z là mũi, rotation.x dương = chúi)
  assert.ok(vehicleEuler(0.05, 0, 0).x < 0);
  assert.deepEqual(vehicleEuler(NaN, Infinity, undefined), { order: 'YXZ', x: 0, y: 0, z: 0 });
});

test('mỗi xe có v.feel + v.pitch/lean/heave; mesh Euler YXZ và mesh.position = v.pos (heave nằm trong pos)', () => {
  setVehicleEnv({ wet: 0, probe: flatProbe() });
  const { vehicles, update } = rig('motorbike');
  const v = vehicles[0];
  assert.equal(v.feel.type, 'moto');
  assert.equal(v.mesh.rotation.order, 'YXZ');
  for (let i = 0; i < 400; i++) update(v, DT, 1, 0, i * DT);
  assert.ok(v.vel > 10.5 && v.vel <= 11.11 + 1e-9, `tốc độ tối đa XE V2 40 km/h (${v.vel})`);
  assert.equal(v.feel.gear, 4);
  for (const k of ['pitch', 'lean', 'heave']) assert.ok(Number.isFinite(v[k]), `${k} hữu hạn`);
  assert.equal(v.mesh.rotation.x, v.pitch, 'mesh Euler X = v.pitch (main.js đọc v.pitch)');
  assert.equal(v.mesh.rotation.z, v.lean);
  near(v.mesh.position.y, v.pos.y, 1e-12, 'heave chỉ cộng vào v.pos.y');
  near(v.pos.y, 2 + v.heave, 1e-12, 'pos.y = mặt đất + heave');
});

test('xe máy dùng yawRate của vehfeel: nghiêng vượt trần cũ 0,45 và trần gia tốc ngang ≤ latMax', () => {
  setVehicleEnv({ wet: 0, probe: flatProbe() });
  const { vehicles, update } = rig('motorbike');
  const v = vehicles[0];
  const h0 = v.heading;
  for (let i = 0; i < 300; i++) update(v, DT, 1, 1, i * DT);
  assert.ok(Math.abs(v.lean) > 0.45, `lean theo mô hình nghiêng (${v.lean})`);
  assert.ok(Math.abs(v.lean) <= 0.75 + 1e-9);   // XE V2 leanMax
  assert.ok(Math.abs(v.vel * v.feel.yawRate) <= v.feel.latMax * 1.001 + 0.05, 'trần gia tốc ngang');
  assert.ok(Math.abs(v.heading - h0) > 0.2, 'xe đã đổi hướng');
  assert.equal(v.mesh.rotation.z, v.lean);
});

test('ướt: brakeMax = 6 (8 × 0,75) và phanh bị kẹp theo brakeMax', () => {
  setVehicleEnv({ wet: 1, probe: flatProbe() });
  const { vehicles, update } = rig('motorbike');
  const v = vehicles[0];
  update(v, DT, 1, 0, 0);
  near(v.feel.brakeMax, 6, 1e-9, 'brakeMax ướt');
  near(v.feel.latMax, 9.8 * Math.tan(0.75) * 0.75, 1e-9, 'latMax ướt');
  v.vel = 8;
  const before = v.vel;
  update(v, DT, -1, 0, DT);
  near(before - v.vel, 6 * DT, 1e-9, 'phanh ướt 6 m/s²');
  setVehicleEnv({ wet: 0 });
  update(v, DT, 0, 0, 2 * DT);
  near(v.feel.brakeMax, 8, 1e-9, 'khô: brakeMax 8');
});

test('dò mặt đường: ổ gà dưới bánh trước → bump, chúi đầu, heave hạ; đường phẳng bump = 0', () => {
  let pot = 0;
  setVehicleEnv({ wet: 0, probe: flatProbe({ pothole: (x, z) => (z > 0.3 ? pot : 0) }) });
  const { vehicles, update } = rig('motorbike');
  const v = vehicles[0];
  update(v, DT, 0, 0, 0);
  assert.equal(v.feel.bump, 0, 'bước đầu chưa có mốc so sánh');
  pot = 0.05;
  update(v, DT, 0, 0, DT);
  assert.ok(v.feel.bump > 0, `bánh trước tụt 5 cm → bump (${v.feel.bump})`);
  for (let i = 2; i < 90; i++) update(v, DT, 0, 0, i * DT);
  assert.ok(v.feel.pitch < -0.02, `mũi chúi theo ổ gà (${v.feel.pitch})`);
  assert.ok(v.heave < 0, `thân hạ theo ổ gà (${v.heave})`);
  pot = 0;
  for (let i = 90; i < 400; i++) update(v, DT, 0, 0, i * DT);
  near(v.feel.heave, 0, 1e-3, 'về đường phẳng: heave về 0');
  assert.ok(Number.isFinite(v.feel.bump) && v.feel.bump >= 0);
});

test('thuyền: stepFeel cho pitch/roll/heave, Euler YXZ, pos.y = mặt nước + heave', () => {
  setVehicleEnv({ wet: 0, probe: flatProbe() });
  const { vehicles, update } = rig('boat');
  const b = vehicles[0];
  assert.equal(b.feel.type, 'boat');
  assert.equal(b.mesh.rotation.order, 'YXZ');
  for (let i = 0; i < 180; i++) update(b, DT, 1, 0, i * DT);
  assert.ok(Number.isFinite(b.pitch) && Number.isFinite(b.lean) && Number.isFinite(b.heave), 'góc hữu hạn');
  assert.equal(b.mesh.rotation.z, b.lean, 'roll thuyền nằm ở Euler Z');
  near(b.mesh.position.y, b.pos.y, 1e-12);
  assert.ok(Math.abs(b.heave) < 0.5, `heave thuyền nhỏ (${b.heave})`);
});

test('xích lô: gần như không nghiêng, vẫn lái và chúi nhẹ; API createVehicles giữ nguyên', () => {
  setVehicleEnv({ wet: 0, probe: flatProbe() });
  const { vehicles, update, spawn } = rig('cyclo');
  const c = vehicles[0];
  for (let i = 0; i < 200; i++) update(c, DT, 1, 1, i * DT);
  assert.ok(Math.abs(c.lean) < 0.01, `lean xích lô ≈ 0 (${c.lean})`);
  assert.ok(Math.abs(c.feel.pitch) < 0.05);
  assert.equal(c.feel.gear, 1);
  const extra = spawn('motorbike', 5, 5, 0);
  assert.ok(extra && extra.feel && extra.feel.type === 'moto', 'xe gọi thêm cũng có feel');
  assert.equal(extra.mesh.rotation.order, 'YXZ');
});
