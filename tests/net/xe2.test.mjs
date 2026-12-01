// tests/net/xe2.test.mjs — XE V2 (chủ dự án 24/10/2026): bán kính cua, tốc độ theo loại, bảng ghế, trạng thái chở người.
// Chạy: node --import ./tests/net/register.mjs --test tests/net/xe2.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFeel, stepFeel, FEEL } from '../../js/vehfeel.js';
import { HP_DRIVE2, drivingFrameCap } from '../../js/drive2/flag.js';
import { SEAT_POS, seatWorld, kindOfVmode } from '../../js/vehseats.js';
import { SEATS, SPEED, VMODE, MODE } from '../../js/shared/constants.js';
import { RIDE_KIND, RIDE_END } from '../../js/shared/protocol.js';
import { createRideState, applyRideEvent } from '../../js/ride.js';

const { createVehicles } = await import('../../js/vehicles.js');

test('mounted mobile auto requests 60 fps while walking and explicit power limits keep their cadence', () => {
  const auto = { fps: 'auto', battery: false };
  assert.equal(drivingFrameCap(30, true, {}, auto), HP_DRIVE2 ? 60 : 30);
  assert.equal(drivingFrameCap(30, true, null, auto), 30);
  assert.equal(drivingFrameCap(30, true, {}, { ...auto, battery: true }), 30);
  assert.equal(drivingFrameCap(30, true, {}, { ...auto, fps: '30' }), 30);
  assert.equal(drivingFrameCap(30, false, {}, auto), 30);
  assert.equal(drivingFrameCap(120, false, {}, auto), 120);
});

function radius(type, v, steer = 1) {
  const st = createFeel(type);
  for (let i = 0; i < 600; i++) stepFeel(st, { vel: v, steer }, 1 / 60);
  return v / Math.abs(st.yawRate);
}

test('xe máy: bán kính cua ở 16 m/s ≈ 28 m (leanMax nới), chậm thì bẻ lái gắt hơn bản cũ', () => {
  const r16 = radius('moto', 16);
  assert.ok(r16 > 26.5 && r16 < 29.5, `R(16) = ${r16}`);
  assert.ok(Math.abs(FEEL.moto.leanMax - Math.atan(16 * 16 / (9.8 * 28))) < 0.01);
  // DRIVE1 (22/11): yaw tăng tới 8 m/s. Giới hạn nghiêng tại 8 m/s cho R(6) tối thiểu 5,26 m.
  const r6 = radius('moto', 6);
  if (HP_DRIVE2) assert.ok(r6 >= 5.25 && r6 < 5.30, `R(6) = ${r6}`);
  else assert.ok(r6 < 5.0, `R(6) = ${r6}`);
  assert.ok(radius('moto', 11.11) < 15, 'trần 40 km/h vẫn cua gọn');
});

test('ô tô: không nghiêng, bán kính nhỏ nhất ~6 m khi chậm, cồng kềnh hơn xe máy; xe đạp nghiêng nhẹ', () => {
  const rc = radius('car', 1);
  assert.ok(rc > 5.5 && rc < 7.5, `R ô tô 1 m/s = ${rc}`);
  const st = createFeel('car');
  for (let i = 0; i < 300; i++) stepFeel(st, { vel: 10, steer: 1 }, 1 / 60);
  assert.ok(Math.abs(st.lean) < 0.05, 'ô tô gần như không nghiêng');
  assert.ok(radius('car', 6) > radius('moto', 6) * 1.5, 'ô tô quay vòng rộng hơn xe máy');
  const sb = createFeel('bike');
  for (let i = 0; i < 300; i++) stepFeel(sb, { vel: 5, steer: 1 }, 1 / 60);
  assert.ok(sb.lean < -0.1 && sb.lean > -0.4, `xe đạp nghiêng ${sb.lean}`);
});

test('tốc độ tối đa theo loại (ga hết cỡ 60 s trên đường thẳng)', () => {
  const want = { bike: 18, cyclo: 12, motorbike: 40, car: 50, boat: 25 };
  for (const [type, kmh] of Object.entries(want)) {
    const scene = new THREE.Scene();
    const W = createVehicles(scene, () => 2, () => -2, [{ type, x: 0, z: 0, heading: 0 }], null, {});
    const v = W.vehicles[0];
    for (let i = 0; i < 3600; i++) W.update(v, 1 / 60, 1, 0, i / 60);
    assert.ok(Math.abs(v.vel * 3.6 - kmh) < 0.5, `${type}: ${v.vel * 3.6} km/h ≠ ${kmh}`);
  }
  assert.equal(SPEED.car, 13.89);
});

test('bảng ghế client khớp số ghế máy chủ; vị trí ghế ô tô quanh xe đúng phía', () => {
  for (const [kind, n] of Object.entries(SEATS)) assert.equal(SEAT_POS[kind].seats.length, n, kind);
  assert.equal(kindOfVmode(VMODE.CAR), 'car'); assert.equal(kindOfVmode(VMODE.BIKE), 'bike'); assert.equal(kindOfVmode(MODE.BOAT), 'boat');
  const o = {};
  seatWorld('car', -1, 0, 2, 0, 0, o);            // mũi +Z: tài xế bên TRÁI (x < 0)
  assert.ok(o.x < 0 && Math.abs(o.z - 0.15) < 1e-9);
  seatWorld('car', 0, 0, 2, 0, Math.PI / 2, o);   // mũi +X: ghế phụ bên phải chiều chạy = −Z
  assert.ok(o.z < 0, `ghế phụ z ${o.z}`);
  seatWorld('cyclo', 0, 0, 0, 0, 0, o);
  assert.ok(o.z > 0, 'xích lô: khách ngồi PHÍA TRƯỚC');
});

test('trạng thái chở người: ngồi / bị mời xuống / tài xế nhận lời xin + khách', () => {
  const S = createRideState();
  applyRideEvent(S, { kind: RIDE_KIND.SEATED, netId: 7, arg: 2, extra: VMODE.CAR });
  assert.deepEqual(S.seat, { driver: 7, seat: 2, kind: 'car' });
  const r = applyRideEvent(S, { kind: RIDE_KIND.LEFT, netId: 7, arg: 2, extra: RIDE_END.DRIVER });
  assert.equal(S.seat, null); assert.equal(r.toast[0], 'rideKicked'); assert.ok(r.left);
  applyRideEvent(S, { kind: RIDE_KIND.ASK, netId: 9, arg: 33 }, 1000);
  assert.equal(S.asks.get(33).netId, 9);
  applyRideEvent(S, { kind: RIDE_KIND.JOINED, netId: 9, arg: 0 });
  assert.equal(S.pax.get(9), 0);
  applyRideEvent(S, { kind: RIDE_KIND.GONE, netId: 9, arg: 0, extra: RIDE_END.SELF });
  assert.equal(S.pax.size, 0);
});
