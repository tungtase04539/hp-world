// js/vehfeel.js — VL-A lõi "cảm giác xe" thuần (Đợt 1, D1-3; DOT1_SPEC §2.11).
// ESM thuần: KHÔNG import three/DOM, không giữ trạng thái toàn cục.
// Xe máy: nghiêng dẫn lái + đánh lái nghịch, chúi/ngóc, nhún 2 bánh, số 4 cấp + rpm, trơn mưa.
// Xích lô: gần như không nghiêng, chúi nhẹ. Thuyền: 4 phao trên sóng thủ tục → pitch/roll/heave.
// stepFeel() cập nhật TẠI CHỖ và KHÔNG cấp phát bộ nhớ (không tạo object/mảng mới); ≤ 5 µs/lần.
// Quy ước dấu (theo vehicles.js): steer phải = +; rẽ phải → lean ÂM, yawRate DƯƠNG (heading -= yaw·dt);
//   ngóc đầu → pitch DƯƠNG (phanh → accel âm → pitch âm = chúi).

import { HP_DRIVE2 } from './drive2/flag.js';

export const FEEL = Object.freeze({
  // XE V2 (24/10/2026): leanMax 0,62 → 0,75 = bán kính cua R = v²/(g·tan leanMax) ≈ 28 m ở 16 m/s (phương án dự phòng chủ dự
  // án duyệt ở Đợt 1); leanK 38 → 50 (vào cua nhanh hơn); lái xe đạp tốc độ thấp steerLow 0,62 → 0,7, giảm theo
  // 1 + v/steerFall (9 → 12) = bẻ lái nhạy hơn khi chậm. Số 4 cấp theo trần 40 km/h (11,1 m/s): vTop 12.
  moto: Object.freeze({ leanMax: 0.75, leanK: HP_DRIVE2 ? 2304 : 50, leanZeta: HP_DRIVE2 ? 1 : 0.75, counterMs: 140, counterGain: HP_DRIVE2 ? 0 : 0.35, minLeanSpeed: 3,
    pitchPerAccel: 0.0085, pitchDownMax: 0.08, pitchUpMax: 0.05, pitchK: 55, pitchZeta: 0.55,
    wheelbase: 1.25, susK: 220, susZeta: 0.45, wetGripMul: 0.75, brakeDecel: 8, g: 9.8, steerLow: HP_DRIVE2 ? Math.atan(1.25 / 3) : 0.7, steerFall: 12,
    gears: Object.freeze([0, 3.5, 6.5, 9]), vTop: 12, gearDownHyst: 0.6, rpmIdle: 0.18, rpmShiftDrop: 0.3 }),
  // XE V2: xe đạp — nghiêng nhẹ, không số; ô tô — không nghiêng (lăn thân rất nhỏ), lái Ackermann đơn giản:
  // ω = v/L·tan δ, δ = steerLow/(1 + v/steerFall) ⇒ bán kính nhỏ nhất L/tan(0,41) ≈ 6 m khi chậm; trần gia tốc ngang latCap.
  bike: Object.freeze({ leanMax: 0.38, leanK: 40, leanZeta: 0.8, counterMs: 0, counterGain: 0, minLeanSpeed: 1.5,
    pitchPerAccel: 0.005, pitchDownMax: 0.05, pitchUpMax: 0.03, pitchK: 50, pitchZeta: 0.6,
    wheelbase: 1.05, susK: 200, susZeta: 0.5, wetGripMul: 0.8, brakeDecel: 4, g: 9.8, steerLow: 0.6, steerFall: 10, gears: null }),
  car: Object.freeze({ leanMax: 0.03, leanK: 30, leanZeta: 0.9, counterMs: 0, counterGain: 0, minLeanSpeed: 99,
    pitchPerAccel: 0.006, pitchDownMax: 0.04, pitchUpMax: 0.03, pitchK: 40, pitchZeta: 0.7,
    wheelbase: 2.6, susK: 120, susZeta: 0.6, wetGripMul: 0.8, brakeDecel: 6.5, g: 9.8, steerLow: 0.41, steerFall: 15,
    latCap: HP_DRIVE2 ? 9.7 : 5.5, gears: null }),
  cyclo: Object.freeze({ leanMax: 0.04, leanK: 30, leanZeta: 0.9, counterMs: 0, counterGain: 0, minLeanSpeed: 99,
    pitchPerAccel: 0.006, pitchDownMax: 0.05, pitchUpMax: 0.03, pitchK: 45, pitchZeta: 0.6,
    wheelbase: 1.5, susK: 160, susZeta: 0.5, wetGripMul: 0.75, brakeDecel: 3, g: 9.8, gears: null }),
  boat: Object.freeze({ floats: Object.freeze([[0, 2.6], [-0.9, -1.2], [0.9, -1.2], [0, -2.9]]), heaveK: 10, heaveZeta: 0.35,
    bowRisePerMs: 0.012, bowRiseMax: 0.14, slamGain: 0.6, waveAmpRiver: 0.08, waveAmpOpen: 0.22, wetGripMul: 1 }),
});

const EMPTY = Object.freeze({});
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
// Đầu vào thiếu/không hữu hạn → giá trị mặc định (không bao giờ để NaN lan vào trạng thái).
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
// Trần gia tốc ngang KHÔ (m/s²). Thuyền không có g/leanMax trong FEEL → dùng trần danh định của xe máy để latMax luôn là số
// (Opus duyệt D1-3: bản cũ cho thuyền NaN; D1-22/D1-23 đọc trường này).
const latDry = (C) => (typeof C.g === 'number' ? C.g : FEEL.moto.g) * Math.tan(typeof C.leanMax === 'number' ? C.leanMax : FEEL.moto.leanMax);

// s(v): 0 ở minLeanSpeed, tăng mượt (smoothstep) tới 1 ở 8 m/s. Xích lô có minLeanSpeed = 99 → gần như luôn 0.
function leanScale(av, minV) {
  if (av <= minV) return 0;
  if (av >= 8) return 1;
  const u = (av - minV) / (8 - minV);
  return u * u * (3 - 2 * u);
}

// Độ bám còn lại khi ướt: 1 (khô) → wetGripMul (ướt hoàn toàn). Thiếu số liệu = khô (0).
export function gripMul(wet, type = 'moto') {
  const C = FEEL[type] || FEEL.moto;
  const w = clamp(num(wet, 0), 0, 1);
  return 1 - (1 - C.wetGripMul) * w;
}

// Trường sóng thủ tục: tổng 3 sóng sin tất định, biên độ ≤ waveAmpRiver + (waveAmpOpen − waveAmpRiver)·open.
export function waveHeight(x, z, t, open) {
  const B = FEEL.boat;
  const o = clamp(num(open, 0), 0, 1);
  const amp = B.waveAmpRiver + (B.waveAmpOpen - B.waveAmpRiver) * o;
  const X = num(x, 0), Z = num(z, 0), T = num(t, 0);
  // Tổng hệ số = 0,55 + 0,30 + 0,15 = 1 → |h| ≤ amp với mọi đầu vào.
  const h = 0.55 * Math.sin(0.13 * X + 0.11 * Z + 0.31 * T + 0.7)
    + 0.30 * Math.sin(0.19 * Z - 0.23 * T + 1.9)
    + 0.15 * Math.sin(0.09 * (X + Z) + 0.17 * T + 3.1);
  return amp * h;
}

// Trạng thái cảm giác của MỘT xe. Mọi trường ra của stepFeel() đều có sẵn ở đây (số, không NaN).
export function createFeel(type, opts = {}) {
  const kind = FEEL[type] && type !== 'moto' ? type : 'moto';
  const C = FEEL[kind];
  const o = opts || EMPTY;
  // 'manual' (xe số) là mặc định của xe máy; 'cvt' cho xe ga (đợt sau); xích lô/thuyền không sang số.
  const trans = kind !== 'moto' ? 'fixed' : o.trans === 'cvt' ? 'cvt' : 'manual';
  const brake = typeof C.brakeDecel === 'number' ? C.brakeDecel : 2.2; // thuyền: 2,2 như TEMPLATES
  return {
    type: kind, trans,
    lean: 0, leanVel: 0, yawRate: 0,
    pitch: 0, pitchVel: 0,
    heave: 0, heaveVel: 0, roll: 0,
    gear: 1, rpm: typeof C.rpmIdle === 'number' ? C.rpmIdle : 0.18, shift: false,
    slip: 0, bump: 0,
    latMax: o.transport && kind === 'car' ? 5.5 : latDry(C),
    brakeMax: brake,
    _steerAbs: 0, _counterT: -1, _counterSign: 0,
    _hF: 0, _hR: 0, _hasRoad: false,
    _plane: 0, _hasPlane: false,
  };
}

// Cập nhật st tại chỗ; trả lại chính st. i = { vel, accel, steer, wet, hF, hR, x, z, heading, t, open }.
export function stepFeel(st, i, dt) {
  if (!st) return st;
  const C = FEEL[st.type] || FEEL.moto;
  const d0 = num(dt, 0);
  if (!(d0 > 0)) return st;                 // dt ≤ 0 / rác: không đổi gì (không chia 0)
  const h = d0 > 0.05 ? 0.05 : d0;          // dt kẹp vào (0, 0,05]
  const inp = i || EMPTY;
  const vel = num(inp.vel, 0);
  const av = vel < 0 ? -vel : vel;
  const accel = num(inp.accel, 0);
  const steer = clamp(num(inp.steer, 0), -1, 1);
  const wet = clamp(num(inp.wet, 0), 0, 1);
  const gm = gripMul(wet, st.type || 'moto');
  const brakeBase = typeof C.brakeDecel === 'number' ? C.brakeDecel : 2.2;
  const transport = inp.transport && st.type === 'car';
  const latMax = (transport ? 5.5 : latDry(C)) * gm;   // Job trucks retain their authored handling.
  const brakeMax = brakeBase * gm;                 // trần phanh (m/s²)
  st.latMax = latMax;
  st.brakeMax = brakeMax;
  st.shift = false;

  if (st.type === 'boat') return stepBoat(st, C, inp, h, av, accel, brakeMax);

  // ——— Nghiêng dẫn lái: lò xo bậc hai bám độ nghiêng ĐÒI ———
  const sv = leanScale(av, C.minLeanSpeed);
  const leanCap = Math.atan(Math.tan(C.leanMax) * gm);   // kẹp nghiêng theo độ bám
  const targetLean = -steer * C.leanMax * sv;            // rẽ phải (steer +) → nghiêng âm
  let lean = num(st.lean, 0);
  let leanVel = num(st.leanVel, 0);
  const wLean = Math.sqrt(C.leanK);
  const driveMoto = HP_DRIVE2 && st.type === 'moto';
  if (driveMoto) {
    // Closed-form critically damped spring, stable even at the 50 ms physics cap.
    const offset = lean - targetLean, c = leanVel + wLean * offset, decay = Math.exp(-wLean * h);
    lean = targetLean + (offset + c * h) * decay;
    leanVel = (leanVel - wLean * c * h) * decay;
  } else {
    leanVel += (C.leanK * (targetLean - lean) - 2 * C.leanZeta * wLean * leanVel) * h;
    lean += leanVel * h;
  }
  if (lean > leanCap) { lean = leanCap; if (leanVel > 0) leanVel = 0; }
  else if (lean < -leanCap) { lean = -leanCap; if (leanVel < 0) leanVel = 0; }
  st.lean = lean;
  st.leanVel = leanVel;

  // ——— Tốc độ góc: mô hình nghiêng ở tốc độ cao, trộn lái xe đạp ở tốc độ thấp ———
  // Trọng số trộn = s(v) (0 dưới minLeanSpeed → thuần xe đạp; 1 từ 8 m/s → thuần mô hình nghiêng).
  // Nhờ vậy xe vẫn bẻ lái được ở 2–4 m/s (nếu trộn theo v/minLeanSpeed thì đúng ngưỡng 3 m/s
  // lean = 0 mà lái xe đạp cũng đã tắt → xe không cua được — lỗi cảm giác).
  let bikeSteer = steer * (C.steerLow || 0.62) / (1 + av / (C.steerFall || 9));
  if (HP_DRIVE2 && st.type === 'car' && !transport) {
    const prior = st.wheelAngle || 0;
    bikeSteer = st.wheelAngle = prior + clamp(bikeSteer - prior, -2.5 * h, 2.5 * h);
  }
  const bikeYaw = av > 1e-6 ? (vel / C.wheelbase) * Math.tan(bikeSteer) : 0;
  const leanYaw = av > 1e-6 ? -C.g * Math.tan(lean) / av : 0;
  let omega = sv * leanYaw + (1 - sv) * bikeYaw;

  if (driveMoto) {
    // Blend immediate low-speed steering with measured lean. At 8 m/s both limits meet.
    const lock = clamp(steer * (1 - sv) - lean / C.leanMax, -1, 1);
    const wheel = lock * C.steerLow / (1 + av / C.steerFall);
    const wheelRate = av / C.wheelbase * Math.tan(Math.abs(wheel));
    const leanRate = C.g * Math.tan(Math.abs(lock) * C.leanMax) / Math.max(8, av);
    omega = Math.sign(vel * lock) * Math.min(wheelRate, leanRate);
  }

  // ——— Đánh lái nghịch: ~140 ms đầu kể từ lúc |steer| vượt 0,1 (hoặc đổi chiều) ———
  const sgn = steer > 0 ? 1 : -1;
  let counterT = num(st._counterT, -1);
  let counterSign = num(st._counterSign, 0);
  if (steer * steer > 0.01 && (num(st._steerAbs, 0) <= 0.1 || counterSign !== sgn)) {
    counterT = 0;
    counterSign = sgn;
  } else if (counterT >= 0) {
    counterT += h;
    if (!(C.counterMs > 0) || counterT > C.counterMs / 1000) counterT = -1;
  }
  st._steerAbs = steer < 0 ? -steer : steer;
  st._counterT = counterT;
  st._counterSign = counterSign;
  // Đánh lái nghịch là hiện tượng của mô hình nghiêng: chỉ áp từ minLeanSpeed trở lên.
  if (counterT >= 0 && C.counterMs > 0 && av >= C.minLeanSpeed) {
    const frac = 1 - counterT / (C.counterMs / 1000);
    // |ω đích|: yaw ổn định của độ nghiêng ĐÒI (xe lệch ngược rồi mới vào cua).
    let wTarget = -C.g * Math.tan(targetLean) / av;
    if (wTarget < 0) wTarget = -wTarget;
    if (frac > 0) omega += -counterSign * C.counterGain * wTarget * frac;
  }

  // ——— Trần gia tốc ngang chỉ áp cho mô hình nghiêng (xe đạp ở tốc độ rất thấp / xích lô không bị trần này) ———
  if ((av >= C.minLeanSpeed || C.latCap) && av > 0.05) {
    const cap = (C.latCap ? C.latCap * gm : latMax) / av;
    if (omega > cap) omega = cap;
    else if (omega < -cap) omega = -cap;
  }
  st.yawRate = omega;
  st.roll = 0;

  // ——— Trượt (rít lốp): xin nghiêng quá độ bám, hoặc xin phanh quá độ bám ———
  const leanDemand = (steer < 0 ? -steer : steer) * C.leanMax * sv;
  let slipLat = (leanDemand - leanCap) / 0.15;
  if (slipLat < 1e-9) slipLat = 0; else if (slipLat > 1) slipLat = 1;
  let slipBrake = (-accel - brakeMax) / 2;
  if (slipBrake < 0) slipBrake = 0; else if (slipBrake > 1) slipBrake = 1;
  st.slip = slipLat > slipBrake ? slipLat : slipBrake;

  // ——— Chúi/ngóc: lò xo bám gia tốc dọc + độ dốc mặt đường ———
  const hF = num(inp.hF, 0);
  const hR = num(inp.hR, 0);
  const roadPitch = Math.atan2(hF - hR, C.wheelbase || 1.25);
  let pitch = num(st.pitch, 0);
  let pitchVel = num(st.pitchVel, 0);
  const pitchTarget = clamp(accel * C.pitchPerAccel, -C.pitchDownMax, C.pitchUpMax) + roadPitch;
  const wP = Math.sqrt(C.pitchK);
  pitchVel += (C.pitchK * (pitchTarget - pitch) - 2 * C.pitchZeta * wP * pitchVel) * h;
  pitch += pitchVel * h;
  st.pitch = pitch;
  st.pitchVel = pitchVel;

  // ——— Nhún: độ cao thân = trung bình 2 bánh qua lò xo; bump khi bánh nhảy > 3 cm trong bước ———
  let bump = 0;
  if (st._hasRoad) {
    const dF = hF - num(st._hF, 0);
    const dR = hR - num(st._hR, 0);
    const jumpedF = dF > 0.03 || dF < -0.03;
    const jumpedR = dR > 0.03 || dR < -0.03;
    if (jumpedF || jumpedR) {
      const vF = (dF < 0 ? -dF : dF) / h;
      const vR = (dR < 0 ? -dR : dR) / h;
      bump = jumpedF ? vF : 0;
      if (jumpedR && vR > bump) bump = vR;
    }
  }
  st._hF = hF;
  st._hR = hR;
  st._hasRoad = true;
  st.bump = bump;

  let heave = num(st.heave, 0);
  let heaveVel = num(st.heaveVel, 0);
  const heaveTarget = (hF + hR) * 0.5;
  const wS = Math.sqrt(C.susK);
  heaveVel += (C.susK * (heaveTarget - heave) - 2 * C.susZeta * wS * heaveVel) * h;
  heave += heaveVel * h;
  st.heave = heave;
  st.heaveVel = heaveVel;

  // ——— Số + vòng tua ———
  if (C.gears && st.trans !== 'cvt') {
    let g = Math.round(num(st.gear, 1));
    if (g < 1) g = 1; else if (g > 4) g = 4;
    let shifted = false;
    while (g < 4 && av >= C.gears[g]) { g++; shifted = true; }                    // lên số ở ngưỡng
    while (g > 1 && av < C.gears[g - 1] - C.gearDownHyst) { g--; shifted = true; } // xuống số trễ hơn (hysteresis)
    const vLo = C.gears[g - 1];
    const vHi = g < 4 ? C.gears[g] : (C.vTop || 16.5);                            // số 4: 9 → 12 m/s (XE V2)
    let rpm = C.rpmIdle + (1 - C.rpmIdle) * (av - vLo) / (vHi - vLo);
    if (rpm < C.rpmIdle) rpm = C.rpmIdle; else if (rpm > 1) rpm = 1;
    st.gear = g;
    st.rpm = rpm;
    st.shift = shifted;
  } else {
    // cvt / xích lô / thuyền: 1 "số"; rpm tăng đơn điệu theo tốc độ.
    st.gear = 1;
    const idle = typeof C.rpmIdle === 'number' ? C.rpmIdle : 0.18;
    let rpm = idle + (1 - idle) * (av / 16.5);
    if (rpm > 1) rpm = 1;
    st.rpm = rpm;
  }
  return st;
}

// Thuyền: đo sóng tại 4 phao (toạ độ thân → thế giới theo heading), khớp mặt phẳng → pitch/roll,
// heave qua lò xo, mũi ngóc thêm theo tốc độ, bump khi mặt nước hạ nhanh lúc chạy.
function stepBoat(st, C, inp, h, av, accel, brakeMax) {
  const x = num(inp.x, 0), z = num(inp.z, 0);
  const hd = num(inp.heading, 0);
  const t = num(inp.t, 0);
  const open = clamp(num(inp.open, 0), 0, 1);
  const ch = Math.cos(hd), sh = Math.sin(hd);
  const fl = C.floats;
  let sH = 0, sBxH = 0, sBzH = 0;
  for (let k = 0; k < 4; k++) {
    const bx = fl[k][0], bz = fl[k][1];
    // trục thân: +bz = mũi (forward = (sin h, cos h)), +bx = mạn phải (right = (cos h, −sin h))
    const hh = waveHeight(x + bx * ch + bz * sh, z - bx * sh + bz * ch, t, open);
    sH += hh;
    sBxH += bx * hh;
    sBzH += bz * hh;
  }
  // Mặt phẳng h = c0 + c1·bx + c2·bz khớp 4 phao (bình phương bé nhất, giải sẵn cho layout FEEL.boat.floats):
  //   c1 tách riêng (Σbx² = 1,62); khối (c0,c2) nghịch đảo = 1/64,91·[[18,05, 2,7],[2,7, 4]].
  const c0 = (18.05 * sH + 2.7 * sBzH) / 64.91;
  const c1 = sBxH / 1.62;                       // dốc ngang → roll
  const c2 = (2.7 * sH + 4 * sBzH) / 64.91;     // dốc dọc → pitch

  let heave = num(st.heave, 0);
  let heaveVel = num(st.heaveVel, 0);
  const wH = Math.sqrt(C.heaveK);
  heaveVel += (C.heaveK * (c0 - heave) - 2 * C.heaveZeta * wH * heaveVel) * h;
  heave += heaveVel * h;
  st.heave = heave;
  st.heaveVel = heaveVel;

  const bow = C.bowRisePerMs * av < C.bowRiseMax ? C.bowRisePerMs * av : C.bowRiseMax;
  st.pitch = Math.atan(c2) + bow;               // ngóc mũi → dương
  st.roll = Math.atan(c1);
  st.lean = 0;
  st.yawRate = 0;                               // hướng thuyền do vehicles.js giữ như cũ
  st.pitchVel = 0;

  let bump = 0;
  if (st._hasPlane) {
    const drop = (num(st._plane, 0) - c0) / h;  // mặt nước hạ xuống dương
    if (drop > 0) bump = C.slamGain * drop * (av > 5 ? 1 : av / 5);
  }
  st._plane = c0;
  st._hasPlane = true;
  st.bump = bump;

  st.gear = 1;
  st.shift = false;
  let rpm = 0.18 + 0.82 * (av / 16.5);
  if (rpm > 1) rpm = 1;
  st.rpm = rpm;

  let slipBrake = (-accel - brakeMax) / 2;
  if (slipBrake < 0) slipBrake = 0; else if (slipBrake > 1) slipBrake = 1;
  st.slip = slipBrake;
  return st;
}
