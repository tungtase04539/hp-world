// js/ui/bench.js — D1-21: ghế đá (Ngồi/Đứng dậy, tư thế ngồi, kênh chat "Ghế đá"). Không DOM lúc nạp.
import { on, addInteraction, setPose } from '../gamehooks.js';
import { t, tf } from '../i18n.js';
import { ACTION, ACTION_RESULT, BENCH_KIND } from '../shared/protocol.js';
import { BENCHES, benchSeatWorld } from '../shared/benches.js';

const { OK, BUSY, TOO_FAR } = ACTION_RESULT, { SEATED, LEFT, JOINED } = BENCH_KIND;

export const BENCH_RADIUS = 2.5;
const HIP = 0.86, SH = { stone: 0.5, tea: 0.42 };   // main.js hạ 0,86 cho mông chạm mặt ghế; SH đo từ js/benches.js

export function pickSeat(x, z, busy) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  let best = null, bd = BENCH_RADIUS;
  for (let i = 0; i < BENCHES.length; i++) for (let k = 0; k < BENCHES[i].seats.length; k++) {
    if (busy && busy.has(i + ':' + k)) continue;
    const p = benchSeatWorld(i, k), d = p ? Math.hypot(p.x - x, p.z - z) : Infinity;
    if (d <= bd) { bd = d; best = { i, seat: k, d }; }
  }
  return best;
}

export function seatPose(i, seat, groundY) {
  const b = BENCHES[i], p = benchSeatWorld(i, seat);
  if (!b || !p) return null;
  const s = Number.isInteger(seat) ? b.seats[seat] : seat;
  return {
    x: p.x, z: p.z, y: (Number.isFinite(groundY) ? groundY : 0) + (SH[b.kind] || SH.stone) - HIP,
    yaw: b.yaw + (b.kind === 'tea' && s ? Math.atan2(-s[0], -s[1]) : 0),
  };
}

// The merged props use one rendered ground height at the bench/table anchor.
export function benchGround(ctx, i) {
  const b = BENCHES[i];
  return ctx.world?.footSurfaceY ? ctx.world.footSurfaceY(b.x, b.z, 2) : ctx.surfaceY(b.x, b.z, 2);
}

// Table legs are authored in table-local space; IK consumes seat-local XZ.
export function teaFeetAvoid(i, k) {
  const b = BENCHES[i], p = seatPose(i, k, 0);
  if (!p || b.kind !== 'tea') return [];
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw), pc = Math.cos(p.yaw), ps = Math.sin(p.yaw);
  const boxes = [];
  for (const x of [-.45, .45]) for (const z of [-.28, .28]) {
    const dx = b.x + x * c + z * s - p.x, dz = b.z - x * s + z * c - p.z;
    const sx = dx * pc - dz * ps, sz = dx * ps + dz * pc;
    boxes.push({ x0: sx - .04, x1: sx + .04, z0: sz - .04, z1: sz + .04 });
  }
  return boxes;
}

export function teaSeat(i, k, groundY) {
  const p = seatPose(i, k, groundY);
  return p && BENCHES[i].kind === 'tea'
    ? { x: p.x, z: p.z, yaw: p.yaw, seatTop: SH.tea, feetAvoid: teaFeetAvoid(i, k), kneeMax: .43 } : null;
}

export function seatFromPose(p, groundY) {
  if (!p || p.riding || !p.sit) return null;
  // Providers subtract HIP before returning y; tolerate that subtraction's
  // rounding at the inclusive .2/.6 limits.
  const seatTop = Number.isFinite(p.seatTop) ? p.seatTop : Math.round((p.y + HIP - groundY) * 1e12) / 1e12;
  if (!Number.isFinite(seatTop) || seatTop < .2 || seatTop > .6) return null;
  return { seatTop, ...(p.feetAvoid ? { feetAvoid: p.feetAvoid } : {}), ...(Number.isFinite(p.kneeMax) ? { kneeMax: p.kneeMax } : {}) };
}

export function benchChannels(list, freeHere) {
  const rest = (Array.isArray(list) ? list : []).filter((c) => c && c.id !== 'bench');
  const b = { id: 'bench', label: t('chanBench') };
  return freeHere ? [b, ...rest] : [...rest, b];
}

let ctx0 = null, st = null, bound = false, sendFor = null, inpOn = false;
const busy = new Map();

const soc = (ctx) => (ctx && ctx.net && ctx.net.social) || null;
function chatOf(ctx) { try { return ctx && ctx.net && ctx.net.chat ? ctx.net.chat() : null; } catch (e) { return null; } }
function toast(ctx, text) { try { ctx.ui.toast(text, 3200); } catch (e) { } }
function busySet() {
  if (!busy.size) return null;
  const now = Date.now(), s = new Set();
  for (const [k, until] of busy) { if (until > now) s.add(k); else busy.delete(k); }
  return s;
}

function sit(ctx, i, seat, onl, free) {
  const w = benchSeatWorld(i, seat);
  if (!w || !BENCHES[i]) return;
  let gy = 0;
  try { gy = benchGround(ctx, i); } catch (e) { }
  const p = seatPose(i, seat, gy);
  if (!p) return;
  const keep = st && st.i === i && st.seat === seat;
  const tea = BENCHES[i].kind === 'tea' ? teaSeat(i, seat, gy) : null;
  st = { i, seat, ...p, seatTop: SH[BENCHES[i].kind] || SH.stone,
    ...(tea ? { feetAvoid: tea.feetAvoid, kneeMax: tea.kneeMax } : {}),
    online: !!onl, freeHere: !!free, chan: !!keep && st.chan, said: !!keep && st.said };
}

function unchat(ctx) {
  const c = chatOf(ctx);
  if (!c) return;
  try {
    const cur = c.channel();
    c.setChannels(c.channels().filter((x) => x.id !== 'bench'));
    if (cur && cur !== 'bench') c.setChannel(cur);
  } catch (e) { }
}

function up(ctx, tell) {
  const had = st;
  st = null;
  freeInput(ctx, false);
  if (!had) return;
  if (had.chan) unchat(ctx);
  if (tell && had.online) { try { soc(ctx).action(ACTION.STAND); } catch (e) { } }
}

// Opus: chat.js ẩn ô gõ theo chế độ QUANH ĐÂY; ở ghế có freeHere (máy chủ cho) thì hiện lại khi đang chọn kênh ghế.
function freeInput(ctx, on) {
  if (typeof document === 'undefined') return;
  if (on) { for (const id of ['chatInput', 'chatSendBtn']) document.getElementById(id)?.classList.remove('hidden'); }
  else if (inpOn) { const c = chatOf(ctx); try { c && c.setMode(c.mode, c.modeReason, c.modeWaitMin); } catch (e) { } }
  inpOn = on;
}

function ensureChat(ctx) {
  if (!st || !st.online) return;
  const c = chatOf(ctx);
  if (!c) return;
  if (sendFor !== c) {
    sendFor = c;
    try {
      c.onSend((ch, text) => {
        if (ch !== 'bench') return undefined;
        const s = soc(ctx);
        return !!(s && s.sendBench && s.sendBench(text));
      });
    } catch (e) { }
  }
  if (st.chan) return;
  try {
    c.setChannels(benchChannels(c.channels(), st.freeHere));
    st.chan = true;
    if (!st.said) { st.said = true; c.system(t(st.freeHere ? 'benchFree' : 'benchPreset')); }
  } catch (e) { }
}

export function sitAt(ctx, i, seat) {
  const s = soc(ctx);
  if (!(ctx.net && ctx.net.online && s && s.enabled && s.enabled())) { sit(ctx, i, seat, false, false); return Promise.resolve(true); }
  let pr;
  try { pr = s.action(ACTION.SIT, i + 1, seat); } catch (e) { return; }
  if (!pr || !pr.then) return;
  return pr.then((r) => {
    try {
      if (r === OK) { if (!st || st.i !== i || st.seat !== seat) sit(ctx, i, seat, true, false); }
      else if (r === BUSY) { busy.set(i + ':' + seat, Date.now() + 1e4); toast(ctx, t('benchBusy')); }
      else if (r === TOO_FAR) toast(ctx, t('actRes_6'));
      return r === OK;
    } catch (e) { }
  }, () => { });
}
export function standUp(ctx) { up(ctx,true); }

function onBench(ctx, p) {
  if (!p) return;
  if (p.kind === SEATED) sit(ctx, p.benchIdx | 0, p.seat | 0, true, p.freeHere);
  else if (p.kind === LEFT) up(ctx, false);
  else if (p.kind === JOINED) {
    let n = '';
    try { n = soc(ctx).nameOf(p.netId); } catch (e) { }
    if (n) toast(ctx, tf('benchJoined', { NAME: n }));
  }
}

export function init(ctx) {
  if (!ctx) return;
  ctx0 = ctx;
  try { if (ctx.net && ctx.net.social && ctx.net.social.on) ctx.net.social.on('bench', (p) => onBench(ctx0, p)); } catch (e) { }
  if (bound) return;
  bound = true;
  addInteraction((pos, c) => {
    const cc = c || ctx0;
    if (!cc || !pos || (cc.pState && cc.pState.mounted)) return null;
    if (st) return [{ kind: 'stand', label: t('ctxStand'), d: 0, run: (x) => up(x || cc, true) }];
    const p = pickSeat(pos.x, pos.z, busySet());
    return p ? [{ kind: 'bench', label: t('ctxSit'), d: p.d, run: (x) => sitAt(x || cc, p.i, p.seat) }] : null;
  });
  setPose(() => (st ? { ...st, sit: true } : null));
  on('frame', (dt, time, c) => {
    const cc = c || ctx0;
    if (cc) ctx0 = cc;
    if (!st) return;
    if (cc && cc.pState && cc.pState.mounted) { up(cc, false); return; }
    if (cc && cc.input && (Math.abs(cc.input.forward) > 0.3 || Math.abs(cc.input.right) > 0.3)) { up(cc, true); return; }
    ensureChat(cc);
    const ch = chatOf(cc);
    freeInput(cc, !!(ch && st.freeHere && ch.channel() === 'bench'));
  });
  on('mount', (v) => { if (v) up(ctx0, false); });
}
