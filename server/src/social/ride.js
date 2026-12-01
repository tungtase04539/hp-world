// social/ride.js — XE V2 (chủ dự án 24/10/2026): chở người trên MỌI loại xe — ghế theo loại xe, máy chủ quyết.
//
// Luật (đóng khi đầu vào lạ — DOT1_SPEC §0):
//   - Số ghế khách theo loại xe của TÀI XẾ (constants.js SEATS qua vmode của thực thể đã kiểm): xe đạp 0, xe máy 1,
//     xích lô 1, ô tô 3, thuyền 3. Ghế do máy chủ cấp; STATE PILLION chỉ hợp lệ khi gần ĐÚNG tài xế đó (validate.js).
//   - Cùng KÊNH, trong RIDE.ASK_R (vị trí máy chủ), không chặn nhau (social.blocked đóng khi chưa rõ).
//   - BẠN BÈ: lên ngay. NGƯỜI LẠ: xin → tài xế đồng ý/từ chối trong RIDE.ASK_TTL_S. Người lạ chỉ được khi đúng ma trận
//     tuổi trà đá (trust.js canRideStranger: người lớn không bao giờ chở trẻ lạ, dưới 16/chưa khai không đi nhờ người lạ).
//     Lời xin bị ma trận chặn (hoặc tài xế chưa CAPS.RIDE) là lời xin "câm": người xin vẫn nhận OK rồi EXPIRED như bị lờ —
//     không lộ tuổi của ai (giống trà đá).
//   - Tài xế mời khách xuống (RIDE_LEAVE target = netId khách); khách tự xuống (target 0). Tài xế xuống xe / đổi kênh /
//     rời mạng / đi quá xa → mọi khách xuống (EVENT RIDE LEFT/GONE kèm RIDE_END).
// Mọi thứ chỉ trong RAM (không ghi CSDL — §0.1 luật 11).
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
import { ACTION, ACTION_RESULT, CAPS, EVENT, RIDE_KIND, RIDE_END } from '../../../js/shared/protocol.js';
import { MODE, RIDE, SEATS, VMODE_KIND, vmodeOf } from '../../../js/shared/constants.js';
import { isMountedMode } from '../../../js/shared/move.js';
import { canRideStranger } from '../../../js/shared/trust.js';

const MAX_REQ_ID = 0x7fffffff;
const SWEEP_MS = 500;
const SEAT_GRACE_MS = 2500;   // sau SEATED: client cần ≤ 1 RTT để đổi sang PILLION; STATE đi bộ trong khoảng này không tính là "tự xuống"
const FAR_MS = 3000;          // khách xa tài xế quá RIDE.SEAT_R + 6 m liên tục chừng này → xuống (FAR)

// Số ghế khách của xe tài xế đang lái (0 nếu không lái / đang là khách).
export function seatsOf(entity) {
  if (!entity) return 0;
  const vm = vmodeOf(entity.state ?? entity.mode);
  if (!isMountedMode(vm) || (vm & 7) === MODE.PILLION) return 0;
  return SEATS[VMODE_KIND[vm]] || 0;
}

export function createRide({ social, friends, now = () => Date.now(), log = null } = {}) {
  const w = new Writer(64);
  const reqs = new Map();          // id → {id, from (khách), to (tài xế), expiresAt, mute}
  const lastAsk = new Map();       // accountId khách → ms
  const coolUntil = new Map();     // 'khách|tài xế' → ms (bị từ chối)
  const cars = new Map();          // tài xế session → {vm, seats: [session|null …]}
  let nextId = 1;

  const chanOf = (s) => { const k = Number(s && s.channel); return Number.isInteger(k) && k >= 1 ? k : 1; };
  const active = (s) => !!(s && s.state === 'active' && s.conn && s.entity);
  const rideOn = (s) => !!(s && s.conn && ((Number(s.caps) || 0) & CAPS.RIDE) !== 0);
  function ev(s, args) { if (rideOn(s)) social.send(s, encodeEvent(w, EVENT.RIDE, args)); }
  const netOf = (s) => (s && s.entity ? s.entity.netId : 0);
  const dist2 = (a, b) => { const dx = a.entity.x - b.entity.x, dz = a.entity.z - b.entity.z; return dx * dx + dz * dz; };

  function carOf(driver) {
    const n = seatsOf(driver.entity);
    let c = cars.get(driver);
    const vm = vmodeOf(driver.entity.state ?? driver.entity.mode);
    if (!c) { c = { vm, seats: new Array(n).fill(null) }; cars.set(driver, c); }
    return c;
  }
  function freeSeat(driver) {
    const n = seatsOf(driver.entity);
    if (!n) return -1;
    const c = carOf(driver);
    for (let i = 0; i < n; i++) if (!c.seats[i]) return i;
    return -1;
  }

  function seat(p, d, k) {
    const c = carOf(d);
    c.seats[k] = p;
    p.ride = { driver: d, seat: k, at: now(), farSince: 0 };
    ev(p, [RIDE_KIND.SEATED, netOf(d), k, c.vm]);
    ev(d, [RIDE_KIND.JOINED, netOf(p), k]);
  }
  function unseat(p, why) {
    const r = p && p.ride;
    if (!r) return;
    p.ride = null;
    const d = r.driver, c = cars.get(d);
    if (c && c.seats[r.seat] === p) c.seats[r.seat] = null;
    if (c && !c.seats.some(Boolean)) cars.delete(d);
    ev(p, [RIDE_KIND.LEFT, netOf(d), r.seat, why]);
    ev(d, [RIDE_KIND.GONE, netOf(p), r.seat, why]);
  }
  function emptyCar(d, why) {
    const c = cars.get(d);
    if (!c) return;
    for (const p of [...c.seats]) if (p) unseat(p, why);
    cars.delete(d);
  }
  function dropReq(q) { reqs.delete(q.id); }
  function dropReqsOf(s) { for (const q of [...reqs.values()]) if (q.from === s || q.to === s) dropReq(q); }

  // Kiểm chung cho lúc xin và lúc tài xế đồng ý. → mã ACTION_RESULT hoặc 0 (được).
  function reach(p, d) {
    if (!active(p) || !active(d) || p === d) return ACTION_RESULT.INVALID;
    if (chanOf(p) !== chanOf(d) || (p.entity.channel ?? 1) !== (d.entity.channel ?? 1)) return ACTION_RESULT.TOO_FAR;
    if (isMountedMode(p.entity.mode) || p.vehicleRef) return ACTION_RESULT.INVALID;   // đang lái/đang ngồi xe khác
    if (!seatsOf(d.entity)) return ACTION_RESULT.INVALID;
    if (dist2(p, d) > RIDE.ASK_R * RIDE.ASK_R) return ACTION_RESULT.TOO_FAR;
    if (social.blocked(p, d) !== false) return ACTION_RESULT.DENIED;
    if (freeSeat(d) < 0) return ACTION_RESULT.BUSY;
    return 0;
  }
  const isFriend = async (a, b) => { try { return !!(friends && await friends.isFriend(a.accountId, b.accountId)); } catch { return false; } };
  const matrixOk = (a, b) => canRideStranger(a.ageBand ?? null, b.ageBand ?? null);

  async function ask(s, msg) {
    if (!active(s)) return ACTION_RESULT.INVALID;
    if (s.ride) return ACTION_RESULT.ALREADY;
    const S = social.sessions ? social.sessions() : null;
    const d = S ? S.byNetId((Number(msg.target) || 0) & 0xffff) : null;
    const bad = reach(s, d);
    if (bad) return bad;
    const t = now();
    if (t - (lastAsk.get(s.accountId) || 0) < RIDE.ASK_GAP_S * 1000) return ACTION_RESULT.RATE;
    if ((coolUntil.get(s.accountId + '|' + d.accountId) || 0) > t) return ACTION_RESULT.RATE;
    lastAsk.set(s.accountId, t);
    if (await isFriend(s, d)) {
      if (reach(s, d) || s.ride) return ACTION_RESULT.INVALID;   // đã đổi trong lúc chờ CSDL
      seat(s, d, freeSeat(d));
      return ACTION_RESULT.OK;
    }
    for (const q of reqs.values()) if (q.from === s) dropReq(q);   // mỗi khách một lời xin mở
    if (nextId > MAX_REQ_ID) nextId = 1;
    const q = { id: nextId++, from: s, to: d, expiresAt: t + RIDE.ASK_TTL_S * 1000, mute: false };
    // từ đây luôn OK: lời xin câm (ma trận tuổi / tài xế chưa hiểu RIDE) hết hạn như bị lờ đi
    if (!matrixOk(s, d) || !rideOn(d)) q.mute = true;
    reqs.set(q.id, q);
    if (!q.mute) ev(d, [RIDE_KIND.ASK, netOf(s), q.id]);
    return ACTION_RESULT.OK;
  }

  async function answer(s, msg) {
    if (!active(s)) return ACTION_RESULT.INVALID;
    const q = reqs.get(Number(msg.target) >>> 0);
    if (!q || q.to !== s || q.mute || now() >= q.expiresAt) return ACTION_RESULT.INVALID;
    dropReq(q);
    const p = q.from;
    if (Number(msg.arg) !== 1) {
      if (p && p.accountId) coolUntil.set(p.accountId + '|' + s.accountId, now() + RIDE.DECLINE_COOL_S * 1000);
      ev(p, [RIDE_KIND.DECLINED, netOf(s), q.id]);
      return ACTION_RESULT.OK;
    }
    // đồng ý: xét LẠI mọi điều kiện bằng dữ liệu HIỆN TẠI (ma trận, chặn, kênh, khoảng cách, ghế)
    if (p.ride || !matrixOk(p, s)) { ev(p, [RIDE_KIND.EXPIRED, netOf(s), q.id]); return ACTION_RESULT.INVALID; }
    const bad = reach(p, s);
    if (bad) { ev(p, [RIDE_KIND.EXPIRED, netOf(s), q.id]); return bad; }
    seat(p, s, freeSeat(s));
    return ACTION_RESULT.OK;
  }

  function leave(s, msg) {
    if (!s) return ACTION_RESULT.INVALID;
    const target = (Number(msg.target) || 0) & 0xffff;
    if (!target) {
      if (!s.ride) return ACTION_RESULT.INVALID;
      unseat(s, RIDE_END.SELF);
      return ACTION_RESULT.OK;
    }
    const c = cars.get(s);
    const p = c && c.seats.find((x) => x && netOf(x) === target);
    if (!p) return ACTION_RESULT.INVALID;
    unseat(p, RIDE_END.DRIVER);
    return ACTION_RESULT.OK;
  }

  // Sau mỗi STATE được nhận (thực thể đã cập nhật).
  function onState(s) {
    const c = cars.get(s);
    if (c) {
      const vm = vmodeOf(s.entity.state ?? s.entity.mode);
      if (vm !== c.vm || !seatsOf(s.entity)) emptyCar(s, RIDE_END.DISMOUNT);
    }
    const r = s.ride;
    if (!r) return;
    const d = r.driver, t = now();
    if (!active(d) || cars.get(d) == null) { unseat(s, RIDE_END.OFFLINE); return; }
    if (chanOf(s) !== chanOf(d)) { unseat(s, RIDE_END.CHANNEL); return; }
    if ((s.entity.mode & 7) !== MODE.PILLION) {
      if (t - r.at > SEAT_GRACE_MS) unseat(s, RIDE_END.SELF);
      return;
    }
    const far = RIDE.SEAT_R + 6;
    if (dist2(s, d) > far * far) {
      if (!r.farSince) r.farSince = t;
      else if (t - r.farSince > FAR_MS) unseat(s, RIDE_END.FAR);
    } else r.farSince = 0;
  }
  function onLeave(s) {
    dropReqsOf(s);
    if (s.ride) unseat(s, RIDE_END.OFFLINE);
    emptyCar(s, RIDE_END.OFFLINE);
    lastAsk.delete(s.accountId);
  }
  function sweep() {
    const t = now();
    for (const q of [...reqs.values()]) {
      if (t < q.expiresAt) continue;
      dropReq(q);
      ev(q.from, [RIDE_KIND.EXPIRED, netOf(q.to), q.id]);
    }
    for (const [k, until] of coolUntil) if (until <= t) coolUntil.delete(k);
    // tài xế không gửi STATE (đứng yên 2 Hz vẫn gửi) nhưng đã rời phiên mà onLeave chưa tới: dọn
    for (const d of [...cars.keys()]) if (!active(d)) emptyCar(d, RIDE_END.OFFLINE);
  }

  return { ask, answer, leave, onState, onLeave, sweep, seatsOf, cars, reqs, unseat };
}

export function register(app, social) {
  const log = app.log && app.log.child ? app.log.child({ mod: 'ride' }) : null;
  const sessionsSvc = () => (app.has('sessions') ? app.get('sessions') : null);
  social.sessions = social.sessions || sessionsSvc;
  const friends = { isFriend: (a, b) => (app.has('friends') ? app.get('friends').isFriend(a, b) : false) };
  const R = createRide({ social, friends, log });
  social.onAction(ACTION.RIDE_ASK, R.ask);
  social.onAction(ACTION.RIDE_ANSWER, R.answer);
  social.onAction(ACTION.RIDE_LEAVE, R.leave);
  social.onState(R.onState);
  social.onLeave(R.onLeave);
  if (app.timers && typeof app.timers.every === 'function') app.timers.every(SWEEP_MS, 'ride_sweep', R.sweep);
  app.provide('ride', R);
}
