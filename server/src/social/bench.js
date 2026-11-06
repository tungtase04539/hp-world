// social/bench.js — OWNER: D1-10. Ghế đá phía máy chủ (DOT1_SPEC §2.8 "Ghế"): ACTION SIT/STAND, kênh BENCH, nhật ký
// RAM "ai ngồi ghế nào từ lúc nào" cho D1-7.
//
// The SERVER is the referee: the seat is decided from the entity position the validator already accepted (never from a
// client claim), the free-text right comes from s.trust (recomputed from the DB), and every EVENT BENCH goes only to a
// connection that completed the CAPS handshake (§0.5 / §2.8). Occupancy and the seat log live in RAM only — nothing
// is written to the database (§0.1 rule 11). A seat survives a disconnect into limbo and a RESUME/takeover (the same
// session object keeps it) and is released for good when the session ends (social.onLeave), so nobody can hold a bench
// for a stranger.
import { ACTION, ACTION_RESULT, BENCH_KIND, CHANNEL, CHAT_CODE, EVENT } from '../../../js/shared/protocol.js';
import { setBenchesV2, activeBenches, benchSeatWorld } from '../../../js/shared/benches.js';
import { parseBool } from '../game/v2/registry.js';
import { MODE, MODE_MOUNTED } from '../../../js/shared/constants.js';
import { Writer, encodeEvent } from '../../../js/shared/codec.js';

const LOG_KEEP_MS = 10 * 60_000;   // §2.8: the "who sat where when" ring for report evidence lives 10 minutes
const LOG_MAX = 128;               // per bench, before an eager prune (the 60 s timer is the normal path)
const v2On = app => (app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) === true;

export function register(app, social) {
  setBenchesV2(v2On(app));
  // ---- RAM state ---------------------------------------------------------------------------------------------------
  // Occupancy: "channel:benchIndex:seatIndex" → session (§0.1 "Kênh": two channels may sit on the same bench without
  // seeing each other; BENCH chat recipients come from this map, so the conversation follows the channel). The session
  // keeps its own seat as s.bench = { i, seat, since, ch }.
  const seats = new Map();
  // Seat log per bench (0-based index): [{ accountId, seat, ch, from, to|null }]. `to` stays null while seated; an
  // entry stays queryable for 10 minutes after `to` (a report about a line older than that is out of the window).
  const seatLogs = activeBenches().map(() => []);
  const entryOfSession = new WeakMap();
  const w = new Writer(64);

  // Opus: the SAME clock as chat line.at (Date.now) — app.nowMs (timeOrigin + performance.now) drifts by ms and made
  // seatedAt() miss a line sent right after sitting down.
  const now = () => Date.now();
  const benchRadius = () => {
    const r = Number(app.config?.social?.benchRadiusM);
    return Number.isFinite(r) && r > 0 ? r : 3;
  };
  const seatKey = (ch, i, seat) => `${ch}:${i}:${seat}`;
  // Đợt 2: the session's channel (bare test objects / old sessions → 1). A seated session remembers the channel of its
  // seat, so a release still finds the right key if anything moved the session object first.
  const chanOf = (s) => {
    const k = Number(s && s.channel);
    if (Number.isInteger(k) && k >= 1) return k;
    const b = s && s.bench;
    return b && Number.isInteger(b.ch) && b.ch >= 1 ? b.ch : 1;
  };
  const netIdOf = (s) => ((s && s.entity && s.entity.netId) || (s && s.netId) || 0) & 0xffff;

  // A session seated on the bench — s.entity in a real session, plain x/z/mode on a bare test object.
  function posOf(s) {
    const e = s && s.entity;
    return {
      x: e && Number.isFinite(e.x) ? e.x : s.x,
      z: e && Number.isFinite(e.z) ? e.z : s.z,
      mode: e ? e.mode : s.mode,
    };
  }
  // Riding anything (moto/cyclo/boat/pillion) or holding a shared-vehicle claim → cannot sit (§2.8 SIT → INVALID).
  const inVehicle = (s) => !!(s && (MODE_MOUNTED[s.entity ? s.entity.mode : s.mode] === true || (Number(s.vehicleRef) || 0) !== 0));
  // freeHere is the SERVER's free-text grant for this bench, never a client flag.
  const freeHere = (s) => (s && s.trust && s.trust.caps && s.trust.caps.freeBench === true ? 1 : 0);

  // Every live session seated on bench i of channel ch (closed sessions are dropped from the map on sight).
  function seatedOn(i, ch) {
    const out = [];
    for (const [k, s] of seats) {
      if (!s || s.state === 'closed') { seats.delete(k); continue; }
      if (s.bench && s.bench.i === i && chanOf(s) === ch && !out.includes(s)) out.push(s);
    }
    return out;
  }
  // The live holder of one seat of channel ch, or null. A seat held by a closed session is free again.
  function holderOf(i, seat, ch) {
    const k = seatKey(ch, i, seat);
    const s = seats.get(k) || null;
    if (!s) return null;
    if (s.state === 'closed' || !s.bench || s.bench.i !== i || s.bench.seat !== seat) { seats.delete(k); return null; }
    return s;
  }

  // ---- event helpers (CAPS-gated, encoded once per identical event) -------------------------------------------------
  function emitTo(s, kind, i, seat, freeHereArg, netId) {
    if (!social.capsOn(s)) return;
    social.send(s, encodeEvent(w, EVENT.BENCH, [kind, i + 1, seat, freeHereArg, netId]));
  }
  function emitToMates(i, ch, except, kind, seat, netId) {
    let bytes = null;
    for (const r of seatedOn(i, ch)) {
      if (r === except || !social.capsOn(r)) continue;
      if (!bytes) bytes = encodeEvent(w, EVENT.BENCH, [kind, i + 1, seat, 0, netId]);
      social.send(r, bytes);
    }
  }

  // ---- seat lifecycle -----------------------------------------------------------------------------------------------
  function pruneList(list, t) {
    let k = 0;
    while (k < list.length) {
      const e = list[k];
      if (e.to != null && e.to < t - LOG_KEEP_MS) list.splice(k, 1); else k++;
    }
  }

  function sit(s, i, seat, t) {
    const ch = chanOf(s);
    seats.set(seatKey(ch, i, seat), s);
    s.bench = { i, seat, since: t, ch };
    const list = seatLogs[i];
    const entry = { accountId: s.accountId, seat, ch, from: t, to: null };
    list.push(entry);
    entryOfSession.set(s, entry);
    if (list.length > LOG_MAX) pruneList(list, t);
    emitTo(s, BENCH_KIND.SEATED, i, seat, freeHere(s), 0);
    emitToMates(i, ch, s, BENCH_KIND.JOINED, seat, netIdOf(s));
  }

  // Leave the current seat. notifySelf=false when the connection is already gone (session end): no one to tell.
  function release(s, { notifySelf = true } = {}) {
    const b = s && s.bench;
    if (!b) return false;
    const t = now();
    const ch = Number.isInteger(b.ch) && b.ch >= 1 ? b.ch : chanOf(s);
    const entry = entryOfSession.get(s);
    if (entry && entry.to == null) entry.to = t;
    entryOfSession.delete(s);
    if (seats.get(seatKey(ch, b.i, b.seat)) === s) seats.delete(seatKey(ch, b.i, b.seat));
    s.bench = null;
    const netId = netIdOf(s);
    if (notifySelf) emitTo(s, BENCH_KIND.LEFT, b.i, b.seat, 0, 0);
    emitToMates(b.i, ch, s, BENCH_KIND.LEFT_OTHER, b.seat, netId);
    return true;
  }

  // ---- ACTION SIT / STAND -------------------------------------------------------------------------------------------
  social.onAction(ACTION.SIT, (s, msg) => {
    if (!s || s.state === 'closed') return ACTION_RESULT.INVALID;
    const target = Number(msg && msg.target);
    const seat = Number(msg && msg.arg);
    if (!Number.isInteger(target) || target < 1 || target > activeBenches().length) return ACTION_RESULT.INVALID;
    const i = target - 1;
    if (!Number.isInteger(seat) || seat < 0 || seat >= activeBenches()[i].seats.length) return ACTION_RESULT.INVALID;
    if (inVehicle(s)) return ACTION_RESULT.INVALID;
    // Distance is judged from the SERVER position (the validator already accepted it), never from the request.
    const p = benchSeatWorld(i, seat);
    const pos = posOf(s);
    if (!p || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return ACTION_RESULT.INVALID;
    if (Math.hypot(pos.x - p.x, pos.z - p.z) > benchRadius()) return ACTION_RESULT.TOO_FAR;
    const holder = holderOf(i, seat, chanOf(s));               // same seat, same channel only (§0.1 "Kênh")
    if (holder && holder !== s) return ACTION_RESULT.BUSY;     // includes a session waiting in limbo
    const b = s.bench;
    if (b && b.i === i && b.seat === seat) {                   // already on that very seat: OK + re-send SEATED
      emitTo(s, BENCH_KIND.SEATED, i, seat, freeHere(s), 0);
      return ACTION_RESULT.OK;
    }
    if (b) release(s);                                         // change of seat = STAND (LEFT + LEFT_OTHER) then sit
    sit(s, i, seat, now());
    return ACTION_RESULT.OK;
  });

  social.onAction(ACTION.STAND, (s) => {
    if (!s || s.state === 'closed') return ACTION_RESULT.INVALID;
    if (s.bench) release(s);                                   // STAND while standing is still OK
    return ACTION_RESULT.OK;
  });

  // ---- lifecycle ----------------------------------------------------------------------------------------------------
  // After every ACCEPTED STATE: walking away (> radius) or any mode other than SIT/WALK (vehicle, jump, run) stands up.
  // The no-seat early-out keeps this at a few nanoseconds for everybody else (§2.8 onState budget).
  social.onState((s) => {
    const b = s && s.bench;
    if (!b) return;
    const p = benchSeatWorld(b.i, b.seat);
    const pos = posOf(s);
    if (!p || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)
        || Math.hypot(pos.x - p.x, pos.z - p.z) > benchRadius()) { release(s); return; }
    if (pos.mode !== MODE.SIT && pos.mode !== MODE.WALK) release(s);
  });
  // Session ended for good (limbo expired / kick / ban): the seat is freed, the mates are told, the dead connection is
  // not. Limbo itself does NOT pass through here, so a 60 s reconnect keeps its seat.
  social.onLeave((s) => { if (s && s.bench) release(s, { notifySelf: false }); });
  // Đợt 2 D2-7: a channel change stands the player up (BENCH LEFT for them + LEFT_OTHER for the mates of the OLD
  // channel) — emitted while the session is still in its current channel.
  if (app.bus && typeof app.bus.on === 'function') {
    app.bus.on('channel:before_move', ({ session } = {}) => { if (session && session.bench) release(session); });
  }
  // CAPS after a RESUME/takeover: the new connection learns its current seat (and the current freeHere) again.
  social.onCaps((s) => {
    const b = s && s.bench;
    if (!b) return;
    if (!benchSeatWorld(b.i, b.seat)) { release(s); return; }
    emitTo(s, BENCH_KIND.SEATED, b.i, b.seat, freeHere(s), 0);
  });

  // ---- CHANNEL.BENCH route (§2.8 order: switch → seated → free text) ------------------------------------------------
  // Delivery itself is the D1-7 default: same bench, CAPS only, two-way block filter, and the receive filter for free
  // text (a sender still gets its own line back — on purpose: it never reveals who on the bench can read free text).
  social.onChannel(CHANNEL.BENCH, {
    route(s, { isPreset } = {}) {
      const trust = app.has('trust') ? app.get('trust') : null;
      if (!trust || typeof trust.switch !== 'function' || trust.switch('benchChat') !== true) {
        return { ok: false, code: CHAT_CODE.CHANNEL };
      }
      const b = s && s.bench;
      if (!b) return { ok: false, code: CHAT_CODE.NOT_SEATED };
      const p = benchSeatWorld(b.i, b.seat);
      if (!p) return { ok: false, code: CHAT_CODE.NOT_SEATED };
      if (!isPreset && freeHere(s) !== 1) return { ok: false, code: CHAT_CODE.PRESET_ONLY };
      const recipients = seatedOn(b.i, chanOf(s));
      if (!recipients.includes(s)) recipients.push(s);   // the sender always sees the line back (like SAY)
      return {
        ok: true,
        recipients,
        from: () => netIdOf(s),
        // §0.1 rule 11: a bench line is logged at the SEAT coordinates, not at the sender's position.
        ctx: { bench: b.i + 1, x: p.x, z: p.z },
      };
    },
  });

  // ---- read helpers for the other WPs (D1-7 report evidence) --------------------------------------------------------
  const service = {
    // Was this account sitting on bench `benchIdx` (0-based), channel `ch` at epoch ms `atMs`? False for anybody who
    // was not on that bench then; junk arguments fail closed. `to == null` means still seated (up to now). `ch` omitted
    // = any channel (lines logged before Đợt 2 carry no channel).
    seatedAt(accountId, benchIdx, atMs, ch = null) {
      if (accountId == null) return false;
      const i = Number(benchIdx);
      if (!Number.isInteger(i) || i < 0 || i >= seatLogs.length) return false;
      const t = Number(atMs);
      if (!Number.isFinite(t)) return false;
      const wantCh = ch == null || ch === '' ? null : Number(ch);
      const who = String(accountId);
      const tNow = now();
      const list = seatLogs[i];
      // prune FIRST: an entry older than the 10-minute retention must not become evidence again on a lazy read
      pruneList(list, tNow);
      for (const e of list) {
        if (String(e.accountId) !== who) continue;
        if (wantCh != null && e.ch !== wantCh) continue;
        const to = e.to == null ? tNow : e.to;
        if (e.from <= t && t <= to) return true;
      }
      return false;
    },
    seatOf(session) {
      const b = session && session.bench;
      return b ? { i: b.i, seat: b.seat, since: b.since } : null;
    },
  };
  app.provide('benches', service);

  // Lazy pruning is enough for correctness; the timer keeps a long-lived server bounded even when nobody reports.
  app.bus.on('start', () => {
    if (!app.timers || typeof app.timers.every !== 'function') return;
    app.timers.every(60_000, 'bench_seat_log_prune', () => {
      const t = now();
      for (const list of seatLogs) pruneList(list, t);
    });
  });
}
