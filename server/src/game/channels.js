// game/channels.js — OWNER: D2-7. Dịch vụ 'channels': bảng kênh (sub-world) của Đợt 2 (DOT2_SPEC §0.1 "Kênh", §2.2, §2.4).
//
// MỘT tiến trình, MỘT World (một byNetId, một `recent`), nhưng mỗi kênh có lưới AOI riêng (world.cellsOf). Dịch vụ này
// là nơi DUY NHẤT quyết định ai ở kênh nào: xếp người vào mới bằng pickChannel() thuần, mở/đóng kênh, quét 10 s bằng
// channelFate(), đổi kênh (KEYFRAME + NAMES lại) và bơm EVENT CHANNEL. Máy chủ là trọng tài: mọi con số đến từ phiên
// đang sống + vị trí đã kiểm; không bao giờ ép ai chuyển kênh (§0.1: kênh vãn tự hết người).
//
// Service 'channels': { stats(), force(id, 'open'|'drain'), channelOf(s), openCount(), ccu(id), reasonOf(s),
//   noteJoin(accountId, intent), takeJoin(accountId), pickFor(x, z, join), assign(s, id, reason),
//   assignFresh(s, x, z, join), move(s, k, reason), sweep() }
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
import { CAPS, CHANNEL_REASON, EVENT } from '../../../js/shared/protocol.js';
import { pickChannel, channelFate } from '../../../js/shared/channels.js';
import { cellOf } from '../../../js/shared/grid.js';

export const CHANNEL_SWEEP_MS = 10_000;
const JOIN_INTENT_MS = 65_000;     // fallback TTL of a /v1/join intent (the ticket lives 60 s)

const REASONS = new Set(Object.values(CHANNEL_REASON));
const normReason = (r) => (REASONS.has(Number(r)) ? Number(r) : CHANNEL_REASON.JOIN);
const normCh = (k) => {
  const n = Number(k);
  return Number.isInteger(n) && n >= 1 ? n : 1;
};

export function createChannels({ app, log = null }) {
  const w = new Writer(64);
  const cfg = () => app.config.channels;
  const now = () => app.nowMs();
  const sessionsSvc = () => (app.has('sessions') ? app.get('sessions') : null);
  const worldOf = () => {
    const S = sessionsSvc();
    return S ? S.world : null;
  };
  const sessionOf = (accountId) => {
    const S = sessionsSvc();
    const s = S ? S.get(accountId) : null;
    return s && s.state !== 'closed' ? s : null;
  };

  // id → {id, openedAt, draining, lowSinceMs}. Channel 1 always exists and is never drained/closed (§0.1).
  const open = new Map([[1, { id: 1, openedAt: now(), draining: false, lowSinceMs: null }]]);
  // accountId → {meetCreatorId, kind, until}: the one-use intent written by api/join.js and read at HELLO.
  const joins = new Map();

  const channelOf = (s) => normCh(s && s.channel);

  function ensureOpen(k) {
    const id = normCh(k);
    let c = open.get(id);
    if (!c) { c = { id, openedAt: now(), draining: false, lowSinceMs: null }; open.set(id, c); }
    return c;
  }

  // `except` = a session not counted yet (the joiner whose channel is being decided: S.create exists but has no
  // channel, so leaving it in would count it twice for channel 1 and overflow one player too early).
  function countChannel(id, except = null) {
    const S = sessionsSvc();
    if (!S) return 0;
    let n = 0;
    for (const s of S.byAccount.values()) if (s !== except && s.state !== 'closed' && channelOf(s) === id) n++;
    return n;
  }

  function cellCount(id, cell) {
    const world = worldOf();
    if (!world || !Number.isInteger(cell)) return 0;
    const arr = world.cellsOf(id)[cell];
    return arr ? arr.length : 0;
  }

  // Rows for pickChannel(): one per OPEN channel + the cell crowding of THAT channel at the joiner's spawn cell.
  function rowsFor(cell, except = null) {
    const out = [];
    for (const [id, ch] of open) {
      out.push({ id, open: true, draining: ch.draining === true, ccu: countChannel(id, except), cellCount: cellCount(id, cell) });
    }
    return out;
  }

  function openCount() { return open.size; }
  function ccu(id) { return countChannel(normCh(id)); }
  function reasonOf(s) { return normReason(s && s.channelReason); }

  // ---- admin (D2-14) ------------------------------------------------------------------------------------------------
  function stats() {
    return [...open.values()].sort((a, b) => a.id - b.id)
      .map((c) => ({ id: c.id, ccu: countChannel(c.id), open: true, draining: c.draining === true, openedAt: c.openedAt }));
  }

  function announceDraining(ch) {
    const S = sessionsSvc();
    if (!S) return;
    const bytes = encodeEvent(w, EVENT.CHANNEL, [ch.id, open.size, CHANNEL_REASON.DRAINING]);
    for (const s of S.byAccount.values()) {
      if (s.state === 'closed' || channelOf(s) !== ch.id || !s.conn) continue;
      if (((Number(s.caps) || 0) & CAPS.CHANNELS) === 0) continue;
      try { s.conn.send(bytes); } catch { /* stale socket */ }
    }
  }

  // 'open' also clears a draining mark (the owner re-opened the channel); channel 1 can never drain.
  function force(id, action) {
    const k = Number(id);
    if (!Number.isInteger(k) || k < 1 || k > cfg().max) return false;
    if (action === 'open') { const c = ensureOpen(k); c.draining = false; c.lowSinceMs = null; return true; }
    if (action === 'drain') {
      if (k === 1) return false;
      const c = ensureOpen(k);
      if (!c.draining) { c.draining = true; announceDraining(c); }
      return true;
    }
    return false;
  }

  // ---- join intent (api/join.js → HELLO) ----------------------------------------------------------------------------
  function noteJoin(accountId, intent) {
    if (accountId == null || !intent || typeof intent !== 'object') return;
    const until = Number(intent.until);
    joins.set(String(accountId), {
      meetCreatorId: typeof intent.meetCreatorId === 'string' && intent.meetCreatorId ? intent.meetCreatorId : null,
      kind: typeof intent.kind === 'string' ? intent.kind.slice(0, 16) : '',
      until: Number.isFinite(until) ? until : now() + JOIN_INTENT_MS,
    });
    if (joins.size > 4096) { const t = now(); for (const [k, v] of joins) if (v.until < t) joins.delete(k); }
  }

  function takeJoin(accountId) {     // one use, even when expired
    const k = String(accountId);
    const v = joins.get(k);
    if (!v) return null;
    joins.delete(k);
    return v.until >= now() ? v : null;
  }

  // ---- assignment ---------------------------------------------------------------------------------------------------
  // The channel a FRESH session joins (§2.4). A meet intent whose creator is online wins (MEET, bypassing softCap and
  // the hot cell); otherwise pickChannel() reads the counters exactly once.
  function pickFor(x, z, join, except = null) {
    const creatorId = join && join.meetCreatorId ? String(join.meetCreatorId) : null;
    if (creatorId) {
      const cs = sessionOf(creatorId);
      if (cs) return { id: channelOf(cs), reason: CHANNEL_REASON.MEET };
    }
    const cell = Number.isFinite(x) && Number.isFinite(z) ? cellOf(x, z) : 0;
    return pickChannel(rowsFor(cell, except), cfg());
  }

  function assign(s, id, reason) {
    const k = normCh(id);
    ensureOpen(k);
    s.channel = k;
    s.channelReason = normReason(reason);
    if (s.entity) s.entity.channel = k;
    return k;
  }

  function assignFresh(s, x, z, join) {
    const pick = pickFor(x, z, join, s);
    assign(s, pick.id, pick.reason);
    return { id: pick.id, reason: s.channelReason };
  }

  // ---- move (FOLLOW / CHANNEL_MOVE) ---------------------------------------------------------------------------------
  // Leaves the old channel's grid (others get LEAVE from their next aoiStep), joins the new one, keeps the position,
  // forgets the AOI view (KEYFRAME) and re-queues every NAMES entry. Benches/emotes react to 'channel:before_move'
  // while they are still on the OLD channel, so LEFT / EMOTE stop reach the people who saw them.
  function move(s, k, reason) {
    if (!s) return false;
    const dest = normCh(k);
    const from = channelOf(s);
    if (dest === from) return false;
    if (app.bus) app.bus.emit('channel:before_move', { session: s, from, to: dest });
    const world = worldOf();
    const e = s.entity;
    if (e && world) {
      const inWorld = e.inWorld;
      if (inWorld) world.remove(e);
      e.channel = dest;
      if (inWorld) world.add(e);
    }
    assign(s, dest, reason);
    if (s.aoi) {
      s.aoi.keyframe = true;
      s.aoi.namesSent.clear();
      s.aoi.pendingNames.length = 0;
    }
    const rs = reasonOf(s);
    // the mover may have been the last member of the old channel: close it BEFORE announcing the open count
    closeIfEmpty(from);
    if (s.conn && ((Number(s.caps) || 0) & CAPS.CHANNELS) !== 0) {
      try { s.conn.send(encodeEvent(w, EVENT.CHANNEL, [dest, open.size, rs])); } catch { /* stale socket */ }
    }
    try {
      const f = app.has('friends') ? app.get('friends') : null;
      if (f && typeof f.channelChanged === 'function') {
        const p = f.channelChanged(s);
        if (p && typeof p.catch === 'function') p.catch((err) => log?.warn?.('friends channel fan-out failed', { err: err.message }));
      }
    } catch (err) { log?.warn?.('friends channel fan-out failed', { err: err.message }); }
    return true;
  }

  function closeIfEmpty(id) {
    if (id <= 1 || !open.has(id)) return;
    if (countChannel(id) === 0) open.delete(id);
  }

  // ---- 10 s sweep (§2.4 channelFate) --------------------------------------------------------------------------------
  function sweep() {
    const S = sessionsSvc();
    if (!S) return;
    const t = now();
    const c = cfg();
    const counts = new Map();
    for (const s of S.byAccount.values()) {
      if (s.state === 'closed') continue;
      const k = channelOf(s);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    for (const ch of [...open.values()]) {
      if (ch.id === 1) continue;
      const n = counts.get(ch.id) || 0;
      if (n === 0) { open.delete(ch.id); continue; }             // empty → close at once
      if (n < c.closeBelow) { if (ch.lowSinceMs == null) ch.lowSinceMs = t; } else ch.lowSinceMs = null;
      let lower = false;                                          // a smaller open channel still has room
      for (const [id, other] of open) {
        if (id >= ch.id || other.draining) continue;
        if ((counts.get(id) || 0) < c.softCap) { lower = true; break; }
      }
      const fate = channelFate({ id: ch.id, ccu: n, lowSinceMs: ch.lowSinceMs }, t, lower, c);
      if (fate === 'drain' && !ch.draining) { ch.draining = true; announceDraining(ch); }
    }
  }

  // A session ended for good (player:leave runs AFTER world.destroy + byAccount.delete): close its channel if empty.
  function sessionEnded(s) {
    if (s) closeIfEmpty(channelOf(s));
  }

  return {
    stats, force, channelOf, openCount, ccu, reasonOf,
    noteJoin, takeJoin, pickFor, assign, assignFresh, move, sweep, sessionEnded,
    get draining() { return [...open.values()].filter((c) => c.draining).map((c) => c.id); },
  };
}

// Called from game/gateway.js register() (this file is not a feature module of main.js).
export function registerChannels(app) {
  const log = app.log && typeof app.log.child === 'function' ? app.log.child({ mod: 'channels' }) : null;
  const svc = createChannels({ app, log });
  app.provide('channels', svc);
  if (app.bus && typeof app.bus.on === 'function') {
    app.bus.on('start', () => {
      if (app.timers && typeof app.timers.every === 'function') {
        app.timers.every(CHANNEL_SWEEP_MS, 'channels_sweep', () => svc.sweep());
      }
    });
    // the last member ended for good → an empty channel closes at once (§2.4)
    app.bus.on('player:leave', ({ session } = {}) => { svc.sessionEnded(session); });
  }
  return svc;
}
