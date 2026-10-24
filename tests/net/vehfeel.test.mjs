// tests/net/vehfeel.test.mjs — D1-3: VL-A lõi thuần (nghiêng dẫn lái, lái nghịch, chúi/ngóc,
// nhún 2 bánh, trơn mưa, số + rpm, thuyền 4 phao trên sóng thủ tục). Chỉ chấm HÀNH VI theo DOT1_SPEC §2.11/§4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEEL, createFeel, stepFeel, gripMul, waveHeight } from '../../js/vehfeel.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b} (±${eps})`);
const DT = 1 / 60;
const run = (st, inp, n, dt = DT) => { for (let k = 0; k < n; k++) stepFeel(st, inp, dt); return st; };

test('bảng hằng số §2.11 đúng nguyên văn và đóng băng', () => {
  assert.ok(Object.isFrozen(FEEL) && Object.isFrozen(FEEL.moto) && Object.isFrozen(FEEL.cyclo) && Object.isFrozen(FEEL.boat));
  // XE V2 (24/10/2026, chủ dự án): đổi hợp đồng CÓ CHỦ Ý — leanMax 0,62 → 0,75 (R ở 16 m/s ≈ 28 m)
  assert.equal(FEEL.moto.leanMax, 0.75);
  assert.equal(FEEL.moto.counterMs, 140);
  assert.equal(FEEL.moto.counterGain, 0.35);
  assert.equal(FEEL.moto.minLeanSpeed, 3);
  assert.equal(FEEL.moto.wheelbase, 1.25);
  assert.equal(FEEL.moto.wetGripMul, 0.75);
  assert.equal(FEEL.moto.brakeDecel, 8);
  assert.deepEqual(FEEL.moto.gears, [0, 3.5, 6.5, 9]);   // XE V2: số theo trần 40 km/h
  assert.equal(FEEL.moto.gearDownHyst, 0.6);
  assert.equal(FEEL.moto.rpmIdle, 0.18);
  assert.equal(FEEL.moto.rpmShiftDrop, 0.3);
  assert.equal(FEEL.cyclo.leanMax, 0.04);
  assert.equal(FEEL.cyclo.minLeanSpeed, 99);
  assert.equal(FEEL.cyclo.gears, null);
  assert.equal(FEEL.boat.floats.length, 4);
  assert.deepEqual(FEEL.boat.floats, [[0, 2.6], [-0.9, -1.2], [0.9, -1.2], [0, -2.9]]);
  assert.equal(FEEL.boat.waveAmpRiver, 0.08);
  assert.equal(FEEL.boat.waveAmpOpen, 0.22);
});

test('gripMul: khô 1, ướt ×0,75, thuyền không trơn, kẹp 0..1 và chịu rác', () => {
  assert.equal(gripMul(0), 1);
  assert.equal(gripMul(1), 0.75);
  assert.equal(gripMul(0.5), 0.875);
  assert.equal(gripMul(1, 'cyclo'), 0.75);
  assert.equal(gripMul(1, 'boat'), 1);
  assert.equal(gripMul(2), 0.75);
  assert.equal(gripMul(-3), 1);
  assert.equal(gripMul(undefined), 1);
  assert.equal(gripMul(NaN), 1);
});

test('xe máy: nghiêng dẫn lái + đánh lái nghịch rồi vào cua đúng dấu', () => {
  const st = createFeel('moto');
  stepFeel(st, { vel: 16, steer: 1, wet: 0 }, DT);
  assert.ok(st.lean < 0, `rẽ phải → lean âm (${st.lean})`);
  assert.ok(st.yawRate < -0.03, `bước đầu phải lệch NGƯỢC chiều cua (yaw ${st.yawRate})`);
  run(st, { vel: 16, steer: 1, wet: 0 }, 150);
  assert.ok(st.lean < -0.5, `nghiêng dẫn lái tới gần leanMax (${st.lean})`);
  assert.ok(st.yawRate > 0.3, `sau đó rẽ phải (yaw ${st.yawRate})`);
  assert.ok(Math.abs(st.lean) <= FEEL.moto.leanMax + 1e-9);

  const sl = createFeel('moto');
  run(sl, { vel: 16, steer: -1, wet: 0 }, 150);
  assert.ok(sl.lean > 0.5, 'rẽ trái → lean dương');
  assert.ok(sl.yawRate < -0.3, 'rẽ trái → yaw âm');
});

test('xe máy: tốc độ thấp vẫn bẻ lái được (trộn mô hình xe đạp)', () => {
  const st = createFeel('moto');
  stepFeel(st, { vel: 1.5, steer: 1 }, DT);
  assert.ok(st.yawRate > 0.1, `1,5 m/s bẻ phải → yaw dương (${st.yawRate})`);
  const st2 = createFeel('moto');
  stepFeel(st2, { vel: 2.9, steer: 1 }, DT);
  assert.ok(st2.yawRate > 0.02, `2,9 m/s vẫn còn lái (${st2.yawRate})`);
});

test('xích lô: gần như không nghiêng nhưng vẫn lái', () => {
  const st = createFeel('cyclo');
  run(st, { vel: 4, steer: 1, wet: 0 }, 150);
  assert.ok(Math.abs(st.lean) < 0.01, `lean xích lô ≈ 0 (${st.lean})`);
  assert.ok(st.yawRate > 0.2, `xích lô vẫn bẻ lái (${st.yawRate})`);
  assert.equal(st.gear, 1);
});

test('trơn mưa: trần nghiêng và trần gia tốc ngang nhỏ hơn, slip ≈ 0,84 khi bẻ hết lái ở 16 m/s', () => {
  const dry = createFeel('moto');
  run(dry, { vel: 16, steer: 1, wet: 0 }, 150);
  const wet = createFeel('moto');
  run(wet, { vel: 16, steer: 1, wet: 1 }, 150);
  const capWet = Math.atan(Math.tan(FEEL.moto.leanMax) * 0.75);
  assert.ok(Math.abs(wet.lean) <= capWet + 1e-9, `ướt: |lean| ≤ ${capWet}`);
  assert.ok(Math.abs(wet.lean) < Math.abs(dry.lean) - 0.05, 'ướt nghiêng ít hơn khô');
  near(wet.latMax, 9.8 * Math.tan(FEEL.moto.leanMax) * 0.75, 1e-9);
  near(wet.brakeMax, 6, 1e-9);
  assert.ok(dry.latMax > wet.latMax && dry.brakeMax > wet.brakeMax);

  // slipLat theo đúng định nghĩa, không suy từ việc kẹp ω
  const s = createFeel('moto');
  stepFeel(s, { vel: 16, steer: 1, wet: 1, accel: 0 }, DT);
  // XE V2: cùng định nghĩa §2.11, leanMax 0,75 → (0,75 − atan(tan 0,75 · 0,75)) / 0,15 ≈ 0,93 (bản 0,62: ≈ 0,84)
  const want = (FEEL.moto.leanMax - Math.atan(Math.tan(FEEL.moto.leanMax) * 0.75)) / 0.15;
  assert.ok(Math.abs(s.slip - want) < 0.03, `slip ướt ≈ ${want} (${s.slip})`);
  const sd = createFeel('moto');
  stepFeel(sd, { vel: 16, steer: 1, wet: 0, accel: 0 }, DT);
  assert.equal(sd.slip, 0, 'đường khô bẻ hết lái → slip đúng bằng 0');
});

test('slip khi xin phanh quá độ bám; phanh trong giới hạn thì 0', () => {
  const ok = createFeel('moto');
  stepFeel(ok, { vel: 8, accel: -8, wet: 0 }, DT);
  assert.equal(ok.slip, 0);
  const hard = createFeel('moto');
  stepFeel(hard, { vel: 8, accel: -12, wet: 0 }, DT);
  assert.ok(hard.slip > 0.5, `phanh 12 > brakeMax 8 → slip (${hard.slip})`);
  const wet = createFeel('moto');
  stepFeel(wet, { vel: 8, accel: -8, wet: 1 }, DT);
  assert.equal(wet.slip, 1, 'ướt brakeMax 6, xin phanh 8 → trượt hết');
});

test('chúi khi phanh, ngóc khi ga; phẳng thì bump = 0 tuyệt đối', () => {
  const st = createFeel('moto');
  run(st, { vel: 4, accel: 3.6, hF: 0, hR: 0 }, 90);
  assert.ok(st.pitch > 0.02 && st.pitch < 0.045, `ga → ngóc (${st.pitch})`);
  assert.equal(st.bump, 0);
  run(st, { vel: 6, accel: -8, hF: 0, hR: 0 }, 90);
  assert.ok(st.pitch < -0.04, `phanh → chúi (${st.pitch})`);
  assert.equal(st.bump, 0);
  assert.ok(Math.abs(st.heave) < 1e-12, 'đường phẳng: heave = 0');
});

test('nhún bó vỉa: bump theo đạo hàm độ cao bánh, heave đi theo mặt đường', () => {
  const st = createFeel('moto');
  stepFeel(st, { vel: 6, hF: 0, hR: 0 }, DT);          // mốc đường phẳng
  assert.equal(st.bump, 0);
  stepFeel(st, { vel: 6, hF: 0.1, hR: 0 }, DT);        // bánh trước nhảy 10 cm trong 1 bước
  near(st.bump, 0.1 / DT, 1e-6, 'bump = |dh/dt| của bánh vừa nhảy');
  run(st, { vel: 6, hF: 0.1, hR: 0.1 }, 60);
  assert.ok(st.heave > 0.05, `thân xe nâng theo bó vỉa (${st.heave})`);
  assert.ok(st.bump === 0, 'giữ nguyên độ cao → không còn xóc');
  const slope = createFeel('moto');
  run(slope, { vel: 6, hF: 0.12, hR: 0 }, 60);
  assert.ok(slope.pitch > 0.03, `bánh trước cao hơn → mũi ngóc (${slope.pitch})`);
});

test('số 4 cấp: sang số đúng ngưỡng, rpm rơi ≥ rpmShiftDrop ngay bước sang số', () => {
  const st = createFeel('moto');
  let prevRpm = st.rpm;
  const shifts = [];
  for (let v = 0; v <= 16.001; v += 0.05) {
    stepFeel(st, { vel: v, accel: 3.6 }, DT);
    if (st.shift) shifts.push({ v: Number(v.toFixed(2)), drop: prevRpm - st.rpm, gear: st.gear });
    prevRpm = st.rpm;
  }
  assert.equal(shifts.length, 3, `đúng 3 lần sang số (${JSON.stringify(shifts)})`);
  for (const s of shifts) assert.ok(s.drop >= FEEL.moto.rpmShiftDrop - 1e-9, `rpm rơi ${s.drop} khi lên số ${s.gear}`);
  assert.equal(st.gear, 4);
  assert.ok(st.rpm > 0.8 && st.rpm <= 1, `số 4 ở 16 m/s: rpm ${st.rpm}`);
});

test('số: hysteresis xuống số và rpm liên tục trong một số', () => {
  const st = createFeel('moto');
  run(st, { vel: 16, accel: 0 }, 10);
  assert.equal(st.gear, 4);
  stepFeel(st, { vel: 8.45, accel: 0 }, DT);            // XE V2: trên ngưỡng 9 − 0,6 = 8,4
  assert.equal(st.gear, 4);
  stepFeel(st, { vel: 8.35, accel: 0 }, DT);
  assert.equal(st.gear, 3, 'dưới ngưỡng trễ → xuống số 3');
  const a = createFeel('moto');
  stepFeel(a, { vel: 5, accel: 1 }, DT);
  const rpm5 = a.rpm;
  stepFeel(a, { vel: 5.2, accel: 1 }, DT);
  assert.ok(a.rpm > rpm5, 'trong một số rpm tăng liên tục');
});

test('cvt: gear 1, không bao giờ shift, rpm đơn điệu không giảm khi tăng tốc', () => {
  const st = createFeel('moto', { trans: 'cvt' });
  let prev = st.rpm;
  for (let v = 0; v <= 16; v += 0.25) {
    stepFeel(st, { vel: v, accel: 2 }, DT);
    assert.equal(st.gear, 1);
    assert.equal(st.shift, false);
    assert.ok(st.rpm >= prev - 1e-12, `rpm không giảm khi tăng tốc (${prev} → ${st.rpm})`);
    prev = st.rpm;
  }
});

test('thuyền: waveHeight tất định, đúng biên độ theo open', () => {
  for (const open of [0, 0.5, 1]) {
    const amp = 0.08 + (0.22 - 0.08) * open;
    for (let k = 0; k < 400; k++) {
      const x = (k * 13.7) % 500 - 250, z = (k * 7.3) % 500 - 250, t = (k % 37) * 0.13;
      const h = waveHeight(x, z, t, open);
      assert.ok(Math.abs(h) <= amp + 1e-12, `|h| ${h} ≤ ${amp}`);
      assert.equal(h, waveHeight(x, z, t, open), 'tất định');
    }
  }
  // sông hẹp yên hơn cửa sông
  let maxRiver = 0, maxOpen = 0;
  for (let k = 0; k < 2000; k++) {
    const v0 = Math.abs(waveHeight(k * 1.7, k * 2.3, k * 0.07, 0));
    const v1 = Math.abs(waveHeight(k * 1.7, k * 2.3, k * 0.07, 1));
    if (v0 > maxRiver) maxRiver = v0;
    if (v1 > maxOpen) maxOpen = v1;
  }
  assert.ok(maxOpen > maxRiver * 2, `sóng ngoài cửa sông cao hơn (${maxRiver} / ${maxOpen})`);
});

test('thuyền: 4 phao cho pitch/roll/heave; mũi ngóc thêm theo tốc độ', () => {
  const base = { x: 0, z: 0, heading: 0.3, t: 2, open: 1, accel: 0, wet: 0 };
  const slow = createFeel('boat');
  const fast = createFeel('boat');
  stepFeel(slow, { ...base, vel: 0 }, DT);
  stepFeel(fast, { ...base, vel: 10 }, DT);
  near(fast.pitch - slow.pitch, Math.min(0.14, 0.012 * 10), 1e-9, 'mũi ngóc theo tốc độ');
  assert.ok(Number.isFinite(slow.roll) && Math.abs(slow.roll) < 0.2, `roll hữu hạn (${slow.roll})`);
  assert.equal(slow.lean, 0);
  assert.equal(slow.gear, 1);

  const st = createFeel('boat');
  let maxBump = 0, maxHeave = 0, maxPitch = 0;
  for (let k = 0; k < 240; k++) {
    stepFeel(st, { x: k * 0.17, z: 10, heading: 0.8, t: k * DT, open: 1, vel: 10, accel: 0, wet: 0 }, DT);
    if (st.bump > maxBump) maxBump = st.bump;
    if (Math.abs(st.heave) > maxHeave) maxHeave = Math.abs(st.heave);
    if (Math.abs(st.pitch) > maxPitch) maxPitch = Math.abs(st.pitch);
    assert.ok(st.bump >= 0 && st.slip >= 0 && st.slip <= 1);
  }
  assert.ok(maxHeave > 0.01, `heave chạy theo sóng (${maxHeave})`);
  assert.ok(maxPitch > 0.02, `pitch chạy theo sóng (${maxPitch})`);
  assert.ok(maxBump > 0, `thuyền nhanh vượt sóng → bump (${maxBump})`);
});

test('dt kẹp vào (0, 0,05]; dt ≤ 0 không đổi trạng thái; trả chính st', () => {
  const a = createFeel('moto');
  const b = createFeel('moto');
  const inp = { vel: 12, steer: 0.5, accel: 1, wet: 0.3, hF: 0.01, hR: 0 };
  const ra = stepFeel(a, inp, 0.2);
  stepFeel(b, inp, 0.05);
  assert.equal(ra, a, 'trả chính st');
  near(a.lean, b.lean, 1e-12, 'dt lớn bị kẹp 0,05');
  near(a.pitch, b.pitch, 1e-12);
  const before = { lean: a.lean, yaw: a.yawRate, pitch: a.pitch, gear: a.gear };
  stepFeel(a, inp, 0);
  stepFeel(a, inp, -1);
  assert.deepEqual({ lean: a.lean, yaw: a.yawRate, pitch: a.pitch, gear: a.gear }, before);
});

test('tất định: hai trạng thái giống nhau cho cùng kết quả sau 120 bước', () => {
  const inp = { vel: 11, steer: 0.7, accel: 2, wet: 0.4, hF: 0.02, hR: -0.01, x: 5, z: 6, heading: 1, t: 3, open: 0.5 };
  const a = createFeel('moto');
  const b = createFeel('moto');
  run(a, inp, 120);
  run(b, inp, 120);
  for (const k of ['lean', 'yawRate', 'pitch', 'heave', 'gear', 'rpm', 'slip', 'bump', 'latMax', 'brakeMax']) {
    assert.equal(a[k], b[k], `${k} giống hệt`);
  }
});

test('đầu vào rác không làm NaN lan vào trạng thái', () => {
  const st = createFeel('moto');
  stepFeel(st, {}, DT);
  stepFeel(st, { vel: NaN, steer: NaN, accel: NaN, wet: NaN, hF: NaN, hR: Infinity }, DT);
  for (const k of ['lean', 'yawRate', 'pitch', 'heave', 'roll', 'gear', 'rpm', 'slip', 'bump', 'latMax', 'brakeMax']) {
    assert.ok(Number.isFinite(st[k]), `${k} hữu hạn (${st[k]})`);
  }
  const bt = createFeel('boat');
  stepFeel(bt, { x: NaN, z: undefined, heading: NaN, t: NaN, open: NaN }, DT);
  assert.ok(Number.isFinite(bt.pitch) && Number.isFinite(bt.roll) && Number.isFinite(bt.heave));
});

test('chi phí: stepFeel ≤ 5 µs/lần (node, máy dev)', () => {
  const st = createFeel('moto');
  const inp = { vel: 12, accel: 1, steer: 0.4, wet: 0.5, hF: 0.01, hR: 0, x: 10, z: 20, heading: 0.3, t: 1, open: 0 };
  for (let k = 0; k < 2000; k++) { inp.t = k * DT; stepFeel(st, inp, DT); }   // hâm nóng
  let best = Infinity;
  for (let batch = 0; batch < 3; batch++) {
    const t0 = process.hrtime.bigint();
    for (let k = 0; k < 5000; k++) { inp.t = k * DT; stepFeel(st, inp, DT); }
    const us = Number(process.hrtime.bigint() - t0) / 1000 / 5000;
    if (us < best) best = us;
  }
  assert.ok(best < 5, `stepFeel ${best.toFixed(3)} µs > 5 µs`);
});

test('thuyền: latMax/brakeMax luôn là số hữu hạn (Opus duyệt D1-3: bản đầu cho NaN vì FEEL.boat không có g/leanMax)', () => {
  const st = createFeel('boat');
  assert.ok(Number.isFinite(st.latMax) && Number.isFinite(st.brakeMax));
  stepFeel(st, { vel: 6, x: 3, z: 4, heading: 0.5, t: 2, open: 1 }, 1 / 60);
  for (const k of ['latMax', 'brakeMax', 'pitch', 'roll', 'heave', 'rpm', 'bump', 'slip']) assert.ok(Number.isFinite(st[k]), k);
});
