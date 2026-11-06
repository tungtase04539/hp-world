// js/ride.js — XE V2 (chủ dự án 24/10/2026): chở người — lời nhắc lên/xuống/xin/đồng ý trên PC + điện thoại.
// Chỉ nạp khi online (js/dot2.js). MÁY CHỦ quyết mọi thứ (ghế, khoảng cách, bạn bè/đồng ý, tuổi, kênh — server/src/social/
// ride.js); module này chỉ GỬI yêu cầu và HIỂN THỊ EVENT RIDE:
//   - đi bộ cạnh người đang lái xe có ghế khách → mục tương tác "E — Đi nhờ xe {tên}" (nút tương tác trên điện thoại);
//   - tài xế nhận lời xin của người lạ → thẻ "Đồng ý / Từ chối" (phím Y / N; nút ≥ 48 px), tự đóng sau 10 s;
//   - khách: tư thế NGỒI đúng ghế xe tài xế (gamehooks.addPose — js/vehseats.js), "E — Xuống xe";
//   - tài xế có khách: thẻ nhỏ liệt kê khách + nút "Mời xuống".
// DOM dựng LƯỜI (test node import được).
import { t, tf } from './i18n.js';
import { RIDE_KIND, RIDE_END, ACTION_RESULT } from './shared/protocol.js';
import { RIDE } from './shared/constants.js';
import { seatWorld, kindOfVmode } from './vehseats.js';
import * as hooks from './gamehooks.js';

const RIDE_LISTENERS = new Set();
export function onRideChange(fn) {
  if (typeof fn !== 'function') throw new TypeError('ride_listener_required');
  RIDE_LISTENERS.add(fn);
  return () => { RIDE_LISTENERS.delete(fn); };
}

const ASK_R = RIDE.ASK_R - 1;   // hiện nút sớm hơn máy chủ một chút là sai — dùng bán kính hẹp hơn (vị trí nội suy)
const _sp = { x: 0, y: 0, z: 0 };

// Trạng thái THUẦN (test node): seat = {driver, seat, kind} khi mình là khách; asks = Map reqId → {netId, until};
// pax = Map netId → seat khi mình là tài xế.
export function createRideState() {
  return { seat: null, asks: new Map(), pax: new Map(), pending: 0, lastPose: null };
}
// Áp một EVENT RIDE lên trạng thái → { toast?: [key, params], card?: true } (không DOM).
export function applyRideEvent(S, e, now = Date.now()) {
  const k = e && e.kind | 0;
  const r = {};
  switch (k) {
    case RIDE_KIND.SEATED: S.seat = { driver: e.netId | 0, seat: e.arg | 0, kind: kindOfVmode(e.extra | 0) }; S.pending = 0;
      r.toast = ['rideSeated', { N: '' }]; break;
    case RIDE_KIND.DECLINED: S.pending = 0; r.toast = ['rideDeclined']; break;
    case RIDE_KIND.EXPIRED: S.pending = 0; r.toast = ['rideExpired']; break;
    case RIDE_KIND.LEFT: if (S.seat && S.seat.driver === (e.netId | 0)) S.seat = null;
      r.toast = [e.extra === RIDE_END.DRIVER ? 'rideKicked' : e.extra === RIDE_END.SELF ? 'rideLeftSelf' : 'rideEnded']; r.left = true; break;
    case RIDE_KIND.ASK: S.asks.set(e.arg >>> 0, { netId: e.netId | 0, until: now + RIDE.ASK_TTL_S * 1000 }); r.card = true; break;
    case RIDE_KIND.JOINED: S.pax.set(e.netId | 0, e.arg | 0); r.toast = ['rideJoined']; r.card = true; break;
    case RIDE_KIND.GONE: S.pax.delete(e.netId | 0); r.card = true; break;
    default: return null;
  }
  return r;
}

let ctx0 = null, S = createRideState(), card = null;
const dom = () => { try { return typeof document !== 'undefined' && document.body ? document : null; } catch (e) { return null; } };
const soc = () => (ctx0 && ctx0.net && ctx0.net.social) || null;
const ra = () => { try { return ctx0 && ctx0.net && ctx0.net.ra ? ctx0.net.ra() : null; } catch (e) { return null; } };
const nameOf = (id) => { const s = soc(); const n = s && s.nameOf ? s.nameOf(id) : ''; return n || t('rideSomeone'); };
function toast(key, params) {
  try { if (ctx0 && ctx0.ui && ctx0.ui.toast) ctx0.ui.toast(params ? tf(key, params) : t(key), 4500); } catch (e) { }
}

function btn(d, label, fn, bg) {
  const b = d.createElement('button');
  b.type='button';b.className='pc-btn'+(bg==='#2f8f4e'?' primary':bg==='#8a3a3a'?' danger':'');
  b.textContent = label;
  b.style.cssText = 'min-height:48px;min-width:96px;margin:var(--pc-space-1);';
  b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); });
  return b;
}
// Thẻ góc dưới giữa: lời xin đang chờ (tài xế) + danh sách khách (tài xế)
function renderCard() {
  const d = dom();
  if (!d) return;
  const now = Date.now();
  for (const [id, a] of S.asks) if (a.until <= now) S.asks.delete(id);
  const mounted = !!(ctx0 && ctx0.pState && ctx0.pState.mounted);
  if (!mounted) S.pax.clear();
  if (!S.asks.size && !S.pax.size) { if (card) card.style.display = 'none'; return; }
  if (!card) {
    card = d.createElement('div');
    card.id = 'rideCard';
    card.className='pc-kit pc-panel pc-glass';
    card.style.cssText = 'position:fixed;left:50%;bottom:132px;transform:translateX(-50%);z-index:40;max-width:92vw;'
      + 'background:var(--pc-color-panel);color:var(--pc-color-cream);border-radius:var(--pc-radius-medium);padding:var(--pc-space-3);text-align:center';
    d.body.appendChild(card);
  }
  card.style.display = '';
  card.textContent = '';
  const first = S.asks.entries().next().value;
  if (first) {
    const [id, a] = first;
    const p = d.createElement('div');
    p.textContent = tf('rideAskCard', { N: nameOf(a.netId), S: Math.max(1, Math.ceil((a.until - now) / 1000)) });
    card.appendChild(p);
    card.appendChild(btn(d, t('rideAccept'), () => answer(id, true), '#2f8f4e'));
    card.appendChild(btn(d, t('rideDecline'), () => answer(id, false), '#8a3a3a'));
  }
  for (const [netId] of S.pax) {
    const row = d.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:6px';
    const sp = d.createElement('span'); sp.textContent = tf('ridePassenger', { N: nameOf(netId) });
    row.appendChild(sp);
    row.appendChild(btn(d, t('rideInviteOff'), () => { const s = soc(); if (s && s.rideLeave) s.rideLeave(netId); }, '#5a6270'));
    card.appendChild(row);
  }
}
function answer(id, yes) {
  S.asks.delete(id);
  const s = soc();
  if (s && s.rideAnswer) s.rideAnswer(id, yes);
  renderCard();
}

function ask(netId) {
  const s = soc();
  if (!s || !s.rideAsk || S.pending) return;
  S.pending = Date.now();
  toast('rideAsking', { N: nameOf(netId) });
  s.rideAsk(netId).then((code) => {
    if (code === ACTION_RESULT.OK) return;      // bạn bè: SEATED tới ngay; người lạ: chờ tài xế (DECLINED/EXPIRED/SEATED)
    S.pending = 0;
    toast(code === ACTION_RESULT.BUSY ? 'rideFull' : code === ACTION_RESULT.TOO_FAR ? 'rideTooFar'
      : code === ACTION_RESULT.RATE ? 'rideRate' : 'rideNo');
  });
}
function getOff() {
  const s = soc();
  if (!S.seat) return;
  // thuyền giữa sông: không tự xuống (giống luật rời thuyền của tài xế — js/main.js dismount)
  if (S.seat.kind === 'boat' && ctx0 && ctx0.surfaceY && S.lastPose && ctx0.surfaceY(S.lastPose.x, S.lastPose.z, 2) < 0.35) {
    toast('rideBoatWait'); return;
  }
  if (s && s.rideLeave) s.rideLeave(0);
}
function leftSeat() {
  const ps = ctx0 && ctx0.pState;
  if (ps) ps.ride = null;
  // rơi khỏi ghế xuống nước (đi quá xa / mất mạng giữa sông): ra chỗ khô gần nhất
  const w = ctx0 && ctx0.world, lp = S.lastPose;
  if (lp && w && w.findFree && ctx0.surfaceY && ctx0.surfaceY(lp.x, lp.z, 2) < 0.35 && ctx0.place) {
    const [x, z] = w.findFree(lp.x, lp.z, 0.45, 30);
    try { ctx0.place(x, z, lp.yaw); } catch (e) { }
  }
  S.lastPose = null;
}

export function init(ctx) {
  ctx0 = ctx;
  const s = soc();
  if (!s || !s.on) return;
  s.on('ride', (e) => {
    const r = applyRideEvent(S, e);
    if (!r) return;
    for (const f of RIDE_LISTENERS) try { f(S,e); } catch {}
    if (e.kind === RIDE_KIND.SEATED && ctx0.pState) {
      ctx0.pState.ride = { driver: S.seat.driver, seat: S.seat.seat };
      if (ctx0.pState.mounted && ctx0.dismountNow) ctx0.dismountNow();
      toast('rideSeated', { N: nameOf(S.seat.driver) });
    } else if (r.toast) toast(r.toast[0], { N: nameOf(e.netId) });
    if (r.left) leftSeat();
    if (r.card) renderCard();
  });
  // mục tương tác: xin đi nhờ / xuống xe
  hooks.addInteraction((pos) => {
    if (S.seat) return [{ kind: 'rideOff', d: 0, label: `<b>E</b> — ${t('rideGetOff')}`, run: getOff }];
    const ps = ctx0.pState;
    if (!ps || ps.mounted || ps.sit || S.pending) return [];
    const R = ra();
    if (!R || !R.driversNear) return [];
    const near = R.driversNear(pos.x, pos.z, ASK_R);
    if (!near.length) return [];
    near.sort((a, b) => a.d - b.d);
    const n = near[0];
    return [{ kind: 'rideAsk', d: n.d, label: `<b>E</b> — ${tf('rideAskBtn', { N: nameOf(n.netId), V: t('v' + n.kind.charAt(0).toUpperCase() + n.kind.slice(1)) })}`, run: () => ask(n.netId) }];
  });
  // tư thế khách: ngồi đúng ghế xe tài xế đang VẼ (nội suy)
  hooks.addPose(() => {
    if (!S.seat) return null;
    const R = ra();
    const p = R && R.poseOf ? R.poseOf(S.seat.driver) : null;
    if (p && seatWorld(S.seat.kind || p.kind, S.seat.seat, p.x, p.y, p.z, p.yaw, _sp)) {
      S.lastPose = { x: _sp.x, z: _sp.z, y: _sp.y - 0.86, yaw: p.yaw, sit: true, riding: S.seat.kind === 'motorbike' };
    }
    return S.lastPose;
  });
  // phím Y / N cho thẻ lời xin (PC); thẻ đếm ngược 1 Hz
  try {
    const d = dom();
    if (d) d.addEventListener('keydown', (ev) => {
      if (!S.asks.size || ev.repeat) return;
      const tg = ev.target && ev.target.tagName;
      if (tg === 'INPUT' || tg === 'TEXTAREA') return;
      const k = (ev.key || '').toLowerCase();
      if (k !== 'y' && k !== 'n') return;
      const id = S.asks.keys().next().value;
      answer(id, k === 'y');
    });
  } catch (e) { }
  setInterval(() => {
    if (S.pending && Date.now() - S.pending > (RIDE.ASK_TTL_S + 3) * 1000) S.pending = 0;
    if (S.asks.size || S.pax.size || (card && card.style.display !== 'none')) renderCard();
  }, 1000);
}
