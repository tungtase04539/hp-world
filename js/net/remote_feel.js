// js/net/remote_feel.js — VL-H (D2-11): "cảm giác xe" cho NGƯỜI KHÁC, suy từ yaw + spd trong snapshot (DOT2_SPEC §2.12).
// ESM thuần: CHỈ import ../vehfeel.js (không three/DOM, không trạng thái toàn cục).
//
// Quy ước dấu: yaw người chơi TĂNG khi rẽ TRÁI (main.js: heading -= yawRate·dt; vehfeel rẽ trái → yawRate âm)
//   ⇒ ω = wrapPI(Δyaw)/dt > 0 = rẽ trái ⇒ nghiêng TRÁI ⇒ rf.lean > 0.
// stepFeel() nhận steer chuẩn hoá với + = PHẢI (rẽ phải → lean âm) nên đầu vào là ÂM của dấu cua. rf.steer (rad) giữ
// đúng công thức §2.12; lái đưa vào stepFeel là lái chuẩn hoá KHỚP độ nghiêng quan sát atan(v·ω/g) / leanMax, để lò xo
// nghiêng của vehfeel (dẫn lái + đánh lái nghịch + trần bám đường + leanScale tốc độ thấp) cho cùng cảm giác với VL-A.
//
// Không cấp phát khi step(): trạng thái vehfeel + 1 object đầu vào tái dùng + bộ lọc trong Float64Array.
import { FEEL, createFeel, stepFeel } from '../vehfeel.js';

export const REMOTE_FEEL = Object.freeze({ wheelbase: 1.3, steerMax: 0.6, yawRateTau: 0.08, accelTau: 0.15, farRank: 40 });

// Ô của rf.f (Float64Array): yaw trước, cờ "đã có mốc", spd trước, ω đã lọc, gia tốc dọc đã lọc.
const Y_PREV = 0, HAS = 1, SP_PREV = 2, OMEGA = 3, ACCEL = 4, NF = 5;
const G = 9.8;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function wrapPI(a) {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

// Đặt lại TẠI CHỖ trạng thái vehfeel (không cấp phát: giữ nguyên object st).
function resetFeel(st) {
  st.lean = 0; st.leanVel = 0; st.yawRate = 0;
  st.pitch = 0; st.pitchVel = 0; st.heave = 0; st.heaveVel = 0; st.roll = 0;
  st.gear = 1; st.shift = false; st.slip = 0; st.bump = 0;
  const C = FEEL[st.type] || FEEL.moto;
  st.rpm = typeof C.rpmIdle === 'number' ? C.rpmIdle : 0.18;
  st._steerAbs = 0; st._counterT = -1; st._counterSign = 0;
  st._hF = 0; st._hR = 0; st._hasRoad = false; st._plane = 0; st._hasPlane = false;
}

// type: 'moto' | 'cyclo' | 'boat' (tên như FEEL của vehfeel.js); tên lạ → 'moto'.
export function createRemoteFeel(type) {
  const kind = type === 'cyclo' || type === 'boat' || type === 'car' || type === 'bike' ? type : 'moto';
  const rf = {
    type: kind,
    st: createFeel(kind),
    // Object đầu vào TÁI DÙNG (stepFeel đọc i.vel, i.accel, i.steer, i.wet, i.x, i.z, i.t, i.heading, i.open).
    // Tạo đủ trường ngay từ đầu để không đổi hidden class lúc chạy.
    inp: { vel: 0, accel: 0, steer: 0, wet: 0, hF: 0, hR: 0, x: 0, z: 0, heading: 0, t: 0, open: 0 },
    lean: 0, pitch: 0, heave: 0, steer: 0,
    f: new Float64Array(NF),
  };
  rf.f[HAS] = 0; rf.f[Y_PREV] = NaN;
  return rf;
}

// Đặt lại cảm giác (đổi chế độ đi bộ ↔ xe, hoặc snapshot NHẢY): mọi giá trị về 0, bước kế tiếp chỉ ghi mốc yaw.
export function reset(rf) {
  if (!rf || !rf.f) return rf;
  const f = rf.f;
  f[Y_PREV] = NaN; f[HAS] = 0; f[SP_PREV] = 0; f[OMEGA] = 0; f[ACCEL] = 0;
  if (rf.st) resetFeel(rf.st);
  rf.lean = 0; rf.pitch = 0; rf.heave = 0; rf.steer = 0;
  return rf;
}

// Độ mở mặt nước (sông nội đô → cửa sông) như vehicles.js openFactor — thuyền người khác cùng trường sóng.
function openFactor(x, z) {
  const r = Math.sqrt(x * x + z * z);
  return r <= 1200 ? 0 : r >= 1800 ? 1 : (r - 1200) / 600;
}

// step(rf, yaw, spd, dt, wet = 0, t = 0, x = 0, z = 0) → ghi rf.lean, rf.pitch, rf.heave (m), rf.steer (rad); trả rf.
// dt ≤ 0 / không hữu hạn → KHÔNG đổi trạng thái (mọi đầu ra vẫn hữu hạn). dt kẹp ≤ 0,1 s.
// yaw/spd không hữu hạn → dùng giá trị trước. Bước đầu sau create/reset: không có ω (chỉ ghi mốc).
export function step(rf, yaw, spd, dt, wet = 0, t = 0, x = 0, z = 0) {
  if (!rf || !rf.f || !rf.st) return rf;
  const d0 = +dt;
  if (!(d0 > 0) || !Number.isFinite(d0)) return rf;
  const d = d0 > 0.1 ? 0.1 : d0;
  const f = rf.f;
  let y = +yaw, v = +spd;
  if (!Number.isFinite(y)) y = f[HAS] ? f[Y_PREV] : 0;
  if (!Number.isFinite(v)) v = f[HAS] ? f[SP_PREV] : 0;
  if (!f[HAS]) { f[Y_PREV] = y; f[SP_PREV] = v; f[HAS] = 1; return rf; }   // bước đầu: chưa có Δ → chưa có ω
  // ω = Δyaw (gói về [−π, π] TRƯỚC khi chia) / dt, lọc thấp τ = yawRateTau.
  const rawOm = wrapPI(y - f[Y_PREV]) / d;
  f[OMEGA] += (rawOm - f[OMEGA]) * (d / (REMOTE_FEEL.yawRateTau + d));
  // gia tốc dọc = Δspd / dt, lọc thấp τ = accelTau (phanh → âm → pitch chúi, cùng quy ước v.feel.pitch).
  const rawAcc = (v - f[SP_PREV]) / d;
  f[ACCEL] += (rawAcc - f[ACCEL]) * (d / (REMOTE_FEEL.accelTau + d));
  f[Y_PREV] = y; f[SP_PREV] = v;
  const om = f[OMEGA], av = v < 0 ? -v : v;
  // §2.12: steer = clamp(atan(wheelbase·ω / max(spd, 1)), ±steerMax) — góc lái vật lý (rad), dấu theo ω.
  rf.steer = clamp(Math.atan((REMOTE_FEEL.wheelbase * om) / (v > 1 ? v : 1)), -REMOTE_FEEL.steerMax, REMOTE_FEEL.steerMax);
  // Lái chuẩn hoá đưa vào vehfeel: nghiêng ổn định của mô hình là atan(v·ω/g) (dấu ngược steer vì + = phải).
  const st = rf.st, C = FEEL[st.type] || FEEL.moto;
  const leanMax = typeof C.leanMax === 'number' && C.leanMax > 1e-6 ? C.leanMax : FEEL.moto.leanMax;
  const sIn = clamp(-Math.atan((av * om) / G) / leanMax, -1, 1);
  const w = +wet;
  const i = rf.inp;
  i.vel = v; i.accel = f[ACCEL]; i.steer = sIn; i.wet = Number.isFinite(w) ? clamp(w, 0, 1) : 0;
  i.hF = 0; i.hR = 0;   // không có đầu dò mặt đường cho người khác → heave theo mặt phẳng (0)
  if (st.type === 'boat') {
    // Thuyền: heave/pitch/roll từ waveHeight tại 4 phao (x, z, yaw, t) như xe mình.
    const bx = +x, bz = +z, bt = +t;
    i.x = Number.isFinite(bx) ? bx : 0; i.z = Number.isFinite(bz) ? bz : 0;
    i.heading = y; i.t = Number.isFinite(bt) ? bt : 0;
    i.open = openFactor(i.x, i.z);
  }
  stepFeel(st, i, d);
  rf.lean = st.type === 'boat' ? st.roll : st.lean;   // thuyền: nghiêng ngang = roll của 4 phao
  rf.pitch = st.pitch;
  rf.heave = st.heave;
  return rf;
}

// Nhịp tính lại cảm giác: gần (hạng < farRank) = mỗi khung; xa = cách 1 khung. MỌI TIER như nhau.
export function feelEvery(rank, tier) {
  void tier;
  return rank >= REMOTE_FEEL.farRank ? 2 : 1;
}
