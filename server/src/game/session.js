// game/session.js — OWNER: S2. Session objects (one per connected account) and the session manager:
// netId allocation (world.js), per-client AOI state, lastSeq / corrEpoch, one-session-per-account, the 60 s resume
// window ("limbo": the avatar stays, flagged AWAY), staggered snapshot phases, persistence rows (dirty flush every
// 30 s + on disconnect + on shutdown) and play time. Play-time rows are stamped with the Vietnam day their seconds
// were EARNED in (R-2): at 00:00 VN the pre-midnight whole seconds become a row of the OLD day before the new day's
// tick is added, and rows are merged/written per (account, day) — a delayed flush can never bill yesterday to today.
//
// Service 'sessions' (also used by S3's admin page):
//   load()                       live + resumable sessions (capacity accounting)
//   count()                      sessions receiving snapshots (CCU)
//   get(accountId) / byNetId(netId)
//   list() → [{netId, accountId, displayName, x, z, mode, away, connectedS, ip, tier, corrections, violations}]
//   kick(accountId, kickReason = KICK_REASON.ADMIN) → bool
//   sendSystem(accountId, code, arg) → bool ;  broadcastSystem(code, arg) → n
//   broadcastChat(text, channel = CHANNEL.SYSTEM) → n       (S2C CHAT from netId 0)
//   flush() → Promise<number>   write dirty characters + play time now
//   world                        the World (entities, grid) — read-only for other modules
import { Writer, encodeSystem, encodeChatS } from '../../../js/shared/codec.js';
import { SYS, KICK_REASON, CLOSE, CHANNEL, PROTO_VERSION } from '../../../js/shared/protocol.js';
import { NET, RATE, SFLAG, TICK_HZ, SNAP_HZ } from '../../../js/shared/constants.js';
import { World } from './world.js';
import { AoiState } from './aoi.js';
import { TokenBucket } from './ratelimit.js';
import { flushRows, persistSpoolPath, replayPersistSpool, writePersistSpool, vnDay } from './persist.js';
import { trustFor } from '../../../js/shared/trust.js';
import { randomUUID } from 'node:crypto';

export const SESSION = Object.freeze({
  LIMBO_MS: NET.RESUME_S * 1000,
  FLUSH_MS: 2000,
  CHAT_GW_RATE: [2, 6],         // gateway hard cap for CHAT (S3 applies the real policy: 1 / 2 s, burst 3)
  RATE_DROP_CLOSE: 500,         // messages dropped by rate limits within RATE_DROP_WINDOW_MS → close 4006
  RATE_DROP_WINDOW_MS: 10000,
});

export const PENDING_COMPACT_ROWS = 4000;
export const PENDING_COMPACT_BATCHES = 8;
export const PENDING_HARD_ROWS = 10000;
export const PENDING_HARD_BATCHES = 32;
// Lost-ACK resolution: a locking upsert, never a plain SELECT (see flush()). The placeholder value 1 satisfies
// CHECK (sequence > 0); `inserted` tells the caller that no receipt existed so it can remove the placeholder.
export const RESOLVE_WATERMARK_SQL = `INSERT INTO persist_writers (writer_id, sequence) VALUES ($1, 1)
  ON CONFLICT (writer_id) DO UPDATE SET sequence = persist_writers.sequence
  RETURNING sequence, (xmax = 0) AS inserted`;

let SID = 0;

export class Session {
  constructor(accountId, now) {
    this.id = ++SID;
    this.accountId = accountId;
    this.conn = null;
    this.state = 'new';            // new → welcomed → active ⇄ limbo → closed
    this.entity = null;
    this.aoi = new AoiState();
    this.v = null;                 // Validator
    this.nickname = ''; this.displayName = ''; this.characterId = null; this.kind = 'guest';
    this.playSeconds = 0;          // lifetime (chat slow mode reads this)
    this.playAcc = 0;              // seconds not flushed yet
    this.dirty = false;
    this.corrEpoch = 0;
    this.lastSeq = -1;
    this.snapPhase = 0;
    this.vehicleRef = 0;
    this.resumeHex = null; this.resumeToken = null;
    this.limboUntil = 0;
    this.joinedAt = now; this.connectedAt = now;
    this.ready = false;            // entity has been added to the world at least once (player:join emitted)
    this.ip = ''; this.tier = 0; this.worldVersion = 0;
    this.blocked = null;           // Set of accountIds this player blocked (fallback when chat has no block API)
    this.lastMsgRef = 0;
    this.rateDrops = 0; this.rateDropT = 0;
    // Đợt 0 D0-5 — the interim chat gate. 'preset' until the gateway has computed the mode from the DB row: a session
    // that never went through admit() must fail closed (only the 44 quick phrases), never open free text.
    this.chatMode = 'preset';      // 'preset' | 'free' (the chat gate in chat.handle reads exactly 'preset')
    this.chatReason = -1;          // last CHAT_MODE_REASON sent (-1 = none yet)
    this.chatModeAt = 0;           // last periodic re-evaluation (gateway sweep, §2.7 ≤ 60 s)
    this.ageBand = null;           // copied from accounts.age_band at admit (game/playtime.js also reads it)
    this.accountCreatedMs = 0;     // accounts.created_at as epoch ms (0 only until admit() fills it in)
    this.lastSanctionMs = 0;       // newest mute/shadow/ban starts_at, 0 = never sanctioned
    // Đợt 1 D1-6a — trust fails CLOSED: a session that never went through admit() has level 0 and no capability bits.
    // D1-6b recomputes this from the account row (trustFor) in the gateway; nothing here trusts the client.
    this.trust = trustFor({}, now); // { level: 0, caps: emote/presetSay/roleplay only, say.reason: SWITCH_OFF, next: null }
    this.caps = 0;                 // CAPS bits of the CURRENT connection (ACTION CAPS, D1-6b); reset on every attach
    this.lastActiveMs = now;       // last accepted STATE move > 0.5 m / ACTION / CHAT (gateway updates it, D1-6b)
    // Accepted server activity timestamps used by production GROUP XP. This
    // is intentionally separate from playAcc/idleAcc: group completion needs
    // verified active intervals and must drop a five-minute AFK gap.
    this.groupActivity = [];
    this.idleAcc = 0;              // unflushed "standing still" seconds → accounts.idle_seconds (§0.1)
    this.idleSeconds = 0;          // monotonic idle seconds of this session object (the trust ladder subtracts the part
                                   // since its last DB read — idleAcc is zeroed by every 2 s flush; vòng sửa 1)
    const t = performance.now();
    this.bState = new TokenBucket(RATE.STATE[0], RATE.STATE[1], t);
    this.bAction = new TokenBucket(RATE.ACTION[0], RATE.ACTION[1], t);
    this.bChat = new TokenBucket(SESSION.CHAT_GW_RATE[0], SESSION.CHAT_GW_RATE[1], t);
    this.bPing = new TokenBucket(RATE.PING[0], RATE.PING[1], t);
    this.bReport = new TokenBucket(RATE.REPORT[0], RATE.REPORT[1], t);
    this.snapBytes = 0; this.snapCount = 0;
  }
  get netId() { return this.entity ? this.entity.netId : 0; }
  // position for S3 (chat line x/z, report context within 60 m, admin map) — read from the entity
  get x() { return this.entity ? this.entity.x : NaN; }
  get z() { return this.entity ? this.entity.z : NaN; }
  get mode() { return this.entity ? this.entity.mode : 0; }
  get active() { return this.state === 'active' && !!this.conn; }
}

// deps: object whose (possibly lazy getter) properties resume / vehicles / queue are the other services (optional)
// idleS: seconds without a move/ACTION/CHAT before an active second counts as "standing still" (TRUST_IDLE_S, §0.1).
export function createSessions({ log, metrics, bus, db, now = () => performance.timeOrigin + performance.now(), deps = {}, tickHz = TICK_HZ, snapHz = SNAP_HZ, idleS = 120, spoolFile = null }) {
  // spoolFile: production passes persistSpoolPath(config). Without one (tests, tools) the running-time overflow
  // spool is skipped instead of writing a stray file into the checkout's server/data.
  const world = new World();
  const byAccount = new Map();
  const active = [];             // sessions receiving snapshots (swap-remove via s._ai)
  const w = new Writer(2048);
  const ended = [];              // persistence rows of sessions that ended since the last flush
  // Keep immutable batches until COMMIT is acknowledged, including batches currently in flight.
  // Their sequence numbers survive retries/spooling; a lost COMMIT response cannot bill the same seconds twice.
  const pending = [];
  const ambiguous = new Set(), inFlight = new Set();
  let thresholdWarned = false, spooling = false;
  const writerId = randomUUID();
  let sequence = 0, closing = false, shutdown = null;
  // R-2: rows are keyed by ACCOUNT + VIETNAM DAY. Two days of one account are two rows (their seconds are never
  // summed), while a second row of the same day merges as before (play sums, the newest position wins).
  const dayOf = (r) => r.day || vnDay(now());
  const rowKey = (r) => `${r.accountId}\u0000${dayOf(r)}`;
  let failing = false;           // a failure streak logs once; a successful flush resets it
  let phaseRR = 0;
  let flushing = Promise.resolve(0);
  // The Vietnam day the whole seconds sitting in playAcc were earned in. Advanced by sweep() (and by flush(), so a
  // flush that beats the next sweep cannot bill pre-midnight seconds to the new day).
  let playDay = vnDay(now());

  // merge row r (newer) into a Map keyed by accountId + day: play sums per day, the newest position wins.
  function mergeRow(map, r) {
    const key = rowKey(r);
    const old = map.get(key);
    if (!old) {
      // The position follows the NEWEST row: one account must appear at most once in the position UPDATE … FROM
      // jsonb_to_recordset (PostgreSQL would otherwise pick a source row arbitrarily). Yesterday's row stays a
      // play-only row, today's carries the avatar.
      if (r.x !== undefined) {
        for (const o of map.values()) {
          if (o.accountId === r.accountId && o.x !== undefined) {
            delete o.x; delete o.z; delete o.y; delete o.yaw; delete o.cell;
          }
        }
      }
      map.set(key, { ...r, idle: r.idle || 0, day: dayOf(r) });
      return;
    }
    old.play += r.play;
    old.idle = (old.idle || 0) + (r.idle || 0);
    if (r.x !== undefined) { old.x = r.x; old.z = r.z; old.y = r.y; old.yaw = r.yaw; old.cell = r.cell; }
  }
  const pendingRows = () => pending.reduce((n, b) => n + b.rows.length, 0);
  const forget = batches => {
    const removed = new Set(batches);
    for (let i = pending.length - 1; i >= 0; i--) if (removed.has(pending[i])) {
      ambiguous.delete(pending[i]);
      pending.splice(i, 1);
    }
  };
  function boundPending() {
    const rows = pendingRows(), batches = pending.length;
    if (rows > PENDING_COMPACT_ROWS || batches > PENDING_COMPACT_BATCHES) {
      if (!thresholdWarned) {
        log.warn('persist pending threshold', { rows, batches });
        thresholdWarned = true;
      }
      // Never renumber an uncertain or in-flight transaction: its old receipt may already be committed.
      const compactable = pending.filter(b => !ambiguous.has(b) && !inFlight.has(b));
      if (compactable.length > 1) {
        const merged = new Map();
        for (const b of compactable) for (const row of b.rows) mergeRow(merged, row);
        forget(compactable);
        pending.push({ version: 1, writerId, sequence: ++sequence, rows: [...merged.values()] });
      }
    }
    // Distinct account/day rows cannot be discarded to meet a RAM target. Protect that irreducible queue (or
    // a protected in-flight prefix) on disk now, and refresh it on every capture until the queue drains.
    if (spoolFile && (spooling || pendingRows() >= PENDING_HARD_ROWS || pending.length >= PENDING_HARD_BATCHES)) {
      // A disk failure must not turn the backstop into a liveness failure: keep `spooling` so the next capture
      // retries, and let the caller continue to the DB write (which drains the queue once the DB recovers).
      try {
        writePersistSpool(spoolFile, pending);
        spooling = pending.length > 0;
      } catch {
        spooling = true;
        log?.error('persist overflow spool failed', { batches: pending.length, rows: pendingRows() });
      }
    }
    if (!pending.length) thresholdWarned = false;
  }
  // 00:00 VN while sessions are playing: the whole seconds accumulated in playAcc were EARNED before midnight, so
  // they are queued as a row stamped with the OLD day (exactly like an `ended` row) before the new day's seconds are
  // added. Every session is visited (a just-taken-over/welcomed one may still hold unflushed whole seconds).
  // Idempotent: playDay only moves forward when a caller reports a different Vietnam day.
  function rollPlayDay(day) {
    if (day === playDay) return;
    for (const s of byAccount.values()) {
      const play = Math.floor(s.playAcc);
      if (play < 1) continue;
      s.playAcc -= play;
      ended.push({ accountId: s.accountId, day: playDay, play });
    }
    playDay = day;
  }
  // Settle the actual attached interval, including its fractional tail at a
  // disconnect/takeover. Sampling only the current active list at 1 Hz lets a
  // reconnect miss every sample. Explicit dtS remains a synthetic-clock hook.
  function settlePlay(s, t, dtS) {
    if (s._playAt == null) return;
    const seconds = dtS == null ? Math.min(5, Math.max(0, t - s._playAt) / 1000) : Math.max(0, dtS);
    s._playAt = Math.max(s._playAt, t);
    if (!(seconds > 0)) return;
    s.playAcc += seconds; s.playSeconds += seconds;
    deps.playtime?.accrue(s.accountId, playDay, seconds);
    if (t - s.lastActiveMs > idleS * 1000) {
      s.idleAcc += seconds; s.idleSeconds = (s.idleSeconds || 0) + seconds;
    }
  }
  function checkPlayDay(t) {
    const day = vnDay(t);
    if (day === playDay) return;
    // Credit the old day's tail BEFORE moving its persistence rows. The same
    // timestamp then begins the new day's interval, so it cannot be billed twice.
    const midnight = Date.parse(`${day}T00:00:00+07:00`);
    for (const s of active) settlePlay(s, midnight);
    rollPlayDay(day);
  }
  const div = Math.max(1, Math.round(tickHz / snapHz));   // snapshot phases (sim.js uses the same formula)

  const mCcu = metrics.gauge('ccu', 'sessions receiving snapshots', () => active.length);
  const mLimbo = metrics.gauge('sessions_limbo', 'sessions waiting for resume (60 s)', () => byAccount.size - active.length);
  const mJoin = metrics.counter('session_join_total', 'sessions that became active (READY or resume)');
  const mLeave = metrics.counter('session_end_total', 'sessions ended');
  const mFlush = metrics.histogram('persist_flush_ms', 'character + play-time flush duration (ms)');
  const mFlushRows = metrics.counter('persist_rows_total', 'character rows written');
  metrics.gauge('persist_pending_rows', 'persistence rows awaiting an acknowledged commit', pendingRows);
  metrics.gauge('persist_pending_batches', 'persistence batches awaiting an acknowledged commit', () => pending.length);
  metrics.gauge('persist_pending_ambiguous_batches', 'persistence batches with an unknown COMMIT outcome', () => ambiguous.size);
  void mCcu; void mLimbo;

  const send = (s, bytes) => (s.conn ? s.conn.send(bytes) : 2);

  const mgr = {
    world,
    div,
    active,
    byAccount,
    load: () => byAccount.size,
    count: () => active.length,
    get: (accountId) => byAccount.get(accountId) || null,
    // Resume expiry must use the same clock that stamped limboUntil. Gateway
    // tests and adapters may replace app.nowMs after service registration; a
    // second clock there could reject a valid token or revive an expired one.
    canResume(s) {
      return !!s && s.state !== 'closed' && (s.state !== 'limbo' || s.limboUntil > now());
    },
    recordActivity(s, at = now()) {
      if (!s || !Number.isSafeInteger(at)) return;
      const list = s.groupActivity || (s.groupActivity = []);
      if (list.length && at < list[list.length - 1]) return;
      if (list[list.length - 1] === at) return;
      list.push(at);
      // A mission is at most twenty minutes. Keep a generous bounded tail so
      // a long-running session cannot turn this proof cache into unbounded RAM.
      if (list.length > 100000) list.splice(0, list.length - 100000);
    },
    activityIntervals(accountId, fromMs, toMs, { afkMs = 300000 } = {}) {
      const s = byAccount.get(accountId);
      if (!s || !Number.isSafeInteger(fromMs) || !Number.isSafeInteger(toMs) || toMs <= fromMs) return [];
      const points = (s.groupActivity || []).filter(t => t >= fromMs && t <= toMs);
      if (!points.length) return [];
      const spans = [];
      let start = points[0] - fromMs <= 2500 ? fromMs : points[0];
      let last = points[0];
      for (let i = 1; i < points.length; i++) {
        const point = points[i];
        if (point - last >= afkMs) {
          if (last > start) spans.push({ fromMs: start, toMs: last });
          start = point;
        }
        last = point;
      }
      // A fresh accepted STATE is valid for the same 2.5 s freshness window
      // used by group positions; a stale tail is excluded from XP.
      const end = toMs - last <= 2500 ? toMs : last;
      if (end > start) spans.push({ fromMs: start, toMs: end });
      return spans;
    },
    byNetId(netId) { const e = world.byNetId.get(netId); return e ? e.session : null; },

    create(accountId) {
      const s = new Session(accountId, now());
      s.entity = world.createEntity(accountId);
      s.entity.session = s;
      byAccount.set(accountId, s);
      return s;
    },
    setActive(s) {
      if (s._ai !== undefined && s._ai >= 0) return;
      checkPlayDay(now());
      s._playAt = now();
      s._ai = active.length;
      active.push(s);
      s.snapPhase = phaseRR++ % div;
    },
    unsetActive(s) {
      const i = s._ai;
      if (i === undefined || i < 0) return;
      const t = now();
      checkPlayDay(t);
      settlePlay(s, t);
      s._playAt = null;
      const last = active.pop();
      if (last !== s) { active[i] = last; last._ai = i; }
      s._ai = -1;
    },
    // a NEW client (fresh page, takeover) knows no slots and no names yet; a resumed client keeps both
    resetView(s) { s.aoi = new AoiState(); },
    // READY / resume: avatar visible, snapshots start with a keyframe
    activate(s) {
      s.state = 'active';
      s.aoi.keyframe = true;
      const e = s.entity;
      if (e.flags & SFLAG.AWAY) { e.flags &= ~SFLAG.AWAY; e.requant(); }
      if (!e.inWorld) world.add(e);
      mgr.setActive(s);
      mJoin.inc();
      if (!s.ready) { s.ready = true; bus.emit('player:join', { session: s }); }
    },
    // the socket went away: keep the avatar for LIMBO_MS (resume), flagged AWAY; flush its character now
    toLimbo(s) {
      if (s.state === 'closed') return;
      mgr.unsetActive(s);
      s.conn = null;
      s.state = 'limbo';
      s.limboUntil = now() + SESSION.LIMBO_MS;
      const e = s.entity;
      if (e.inWorld && !(e.flags & SFLAG.AWAY)) { e.flags |= SFLAG.AWAY; e.requant(); }
      mgr.flush([s]);
    },
    // end for good: avatar leaves, netId released, resume revoked, final persistence row queued
    end(s, why = 'end') {
      if (s.state === 'closed') return;
      mgr.unsetActive(s);
      const wasReady = s.ready;
      ended.push(mgr._row(s, true));
      s.state = 'closed';
      if (s.conn) { const c = s.conn; s.conn = null; if (c.data) c.data.session = null; }
      world.destroy(s.entity, Date.now());
      if (byAccount.get(s.accountId) === s) byAccount.delete(s.accountId);
      deps.resume?.revoke(s);
      deps.vehicles?.release(s);
      deps.queue?.noteDeparture();
      mLeave.inc(1, { why });
      if (wasReady) bus.emit('player:leave', { session: s, why });
      mgr.flush([]);
    },
    // close the socket with a SYSTEM message first; no limbo
    kick(accountIdOrSession, reason = KICK_REASON.ADMIN, closeCode = CLOSE.KICKED) {
      const s = typeof accountIdOrSession === 'string' ? byAccount.get(accountIdOrSession) : accountIdOrSession;
      if (!s || s.state === 'closed') return false;
      const c = s.conn;
      if (c) { c.send(encodeSystem(w, SYS.KICK, reason)); c.data.kicked = true; c.close(closeCode, 'kicked'); }
      mgr.end(s, 'kick');
      return true;
    },
    sendSystem(accountId, code, arg = 0) {
      const s = byAccount.get(accountId);
      if (!s || !s.conn) return false;
      return send(s, encodeSystem(w, code, arg)) !== 2;
    },
    broadcastSystem(code, arg = 0) {
      const b = encodeSystem(w, code, arg);
      let n = 0;
      for (const s of byAccount.values()) if (s.conn) { s.conn.send(b); n++; }
      return n;
    },
    broadcastChat(text, channel = CHANNEL.SYSTEM, ref = 0) {
      const b = encodeChatS(w, 0, channel, ref >>> 0, String(text || ''));
      let n = 0;
      for (const s of active) { s.conn.send(b); n++; }
      return n;
    },
    list() {
      const t = now();
      const out = [];
      for (const s of byAccount.values()) {
        const e = s.entity;
        out.push({
          netId: e.netId, accountId: s.accountId, displayName: s.displayName, x: Math.round(e.x * 10) / 10,
          z: Math.round(e.z * 10) / 10, mode: e.mode, away: s.state !== 'active', state: s.state,
          connectedS: Math.round((t - s.connectedAt) / 1000), ip: s.ip, tier: s.tier,
          corrections: s.v ? s.v.corrections : 0, points: s.v ? Math.round(s.v.pointsNow * 10) / 10 : 0,
        });
      }
      return out;
    },
    // per-second housekeeping: play time, limbo expiry
    sweep(dtS) {
      const t = now();
      checkPlayDay(t);
      for (const s of active) settlePlay(s, t, dtS);
      for (const s of [...byAccount.values()]) {
        if (s.state === 'limbo' && t >= s.limboUntil) mgr.end(s, 'limbo_expired');
        else if (s.conn && s.conn.closed && s.state !== 'closed') mgr.toLimbo(s);   // safety net
      }
    },
    // The playtime budget uses these SAME intervals as durable persistence.
    // HTTP budget checks need only settle their account, not scan all players.
    accountPlayTime(accountId) {
      const t = now();
      checkPlayDay(t);
      if (accountId != null) {
        const s = byAccount.get(accountId);
        if (s) settlePlay(s, t);
      } else for (const s of active) settlePlay(s, t);
    },
    _row(s, final) {
      // R-2: if 00:00 VN has passed since the last sweep (a kick/quit can land between the midnight flush and the
      // next tick), move the whole pre-midnight seconds first so they are stamped with the day they were earned in.
      checkPlayDay(now());
      const e = s.entity;
      const play = Math.floor(s.playAcc);
      s.playAcc -= play;
      const idle = Math.floor(s.idleAcc);
      s.idleAcc -= idle;
      // The row is stamped with the Vietnam day at the moment it is built; persist.flushRows writes it to THAT
      // day's playtime_daily row even if the write itself lands after midnight. `idle` is a lifetime counter, not
      // per-day, so it is simply added to accounts.idle_seconds by the same flush.
      const row = { accountId: s.accountId, play, idle, day: vnDay(now()) };
      if ((s.dirty || final) && s.ready) {
        row.x = e.x; row.z = e.z; row.y = e.y; row.yaw = e.yaw; row.cell = e.cell >= 0 ? e.cell : null;
      }
      s.dirty = false;
      return row;
    },
    _capture(only) {
      // R-2: a flush can run between 00:00 and the next sweep; roll the day here too so the last pre-midnight chunk
      // is queued for yesterday before _row() takes today's stamp.
      mgr.accountPlayTime();
      const rows = ended.splice(0);
      const list = only || byAccount.values();
      for (const s of list) {
        if (s.state === 'closed') continue;
        if (s.dirty || s.playAcc >= 1 || s.idleAcc >= 1) rows.push(mgr._row(s, false));
      }
      const batch = new Map();
      for (const r of rows) if (r.x !== undefined || r.play >= 1 || r.idle >= 1) mergeRow(batch, r);
      if (batch.size) pending.push({ version: 1, writerId, sequence: ++sequence, rows: [...batch.values()] });
      boundPending();
    },
    // write dirty characters + play time. only: list of sessions (disconnect) or undefined = all dirty
    flush(only) {
      if (mgr.stopped) return flushing;
      if (!closing) mgr._capture(only);
      if (!pending.length) return flushing;
      flushing = flushing.catch(() => 0).then(async () => {
        if (mgr.stopped) return 0;
        let batches = pending.slice();
        if (!batches.length) return 0;
        for (const b of batches) inFlight.add(b);
        const outcome = { commitSent: false, commitReplied: false };
        let out = [];
        const mergedRows = () => {
          const batch = new Map();
          for (const b of batches) for (const r of b.rows) mergeRow(batch, r);
          return [...batch.values()];
        };
        const t0 = performance.now();
        try {
          // Real DB adapters have a driver; capture-only adapters can still exercise the legacy SQL contract.
          if (db?.driver) {
            await flushRows(db, [], now(), { outcome, prepare: async q => {
              if (ambiguous.size) {
                // A plain SELECT would read the OLD watermark while the ambiguous transaction is still committing
                // on its dead connection; compaction would then re-apply it. The upsert waits for that transaction
                // (unique-index wait for a first INSERT, row lock for an UPDATE) and returns the committed value.
                const receipt = await q.one(RESOLVE_WATERMARK_SQL, [writerId]);
                let watermark = Number(receipt?.sequence || 0);
                if (receipt?.inserted) {
                  // No committed receipt: the placeholder must not count as one (the batch receipt below re-inserts).
                  await q.query('DELETE FROM persist_writers WHERE writer_id=$1', [writerId]);
                  watermark = 0;
                }
                forget([...ambiguous].filter(b => b.sequence <= watermark));
                ambiguous.clear(); // Every remaining uncertain batch is now known to be unapplied.
              }
              for (const b of batches) inFlight.delete(b);
              boundPending();
              batches = pending.slice();
              for (const b of batches) inFlight.add(b);
              out = mergedRows();
              return batches;
            } });
          } else {
            out = mergedRows();
            await flushRows(db, out, now(), { outcome });
          }
          forget(batches);
          mFlushRows.inc(out.length);
          if (failing) log.info('persist flush recovered', { rows: out.length });
          failing = false;
          return out.length;
        } catch (e) {
          if (outcome.commitSent && !outcome.commitReplied) for (const b of batches) ambiguous.add(b);
          if (!failing) log.error('persist flush failed', { rows: pendingRows() });
          failing = true;
          return 0;
        } finally {
          for (const b of batches) inFlight.delete(b);
          boundPending();
          mFlush.observe(performance.now() - t0);
        }
      });
      return flushing;
    },
    prepareShutdown() {
      if (closing || mgr.stopped) return;
      for (const s of byAccount.values()) s.dirty = s.dirty || s.ready;
      mgr._capture();
      closing = true;
      // Disconnect callbacks during shutdown must not accrue the retry/backoff time as play.
      for (const s of byAccount.values()) s._playAt = null;
    },
    shutdown({ file, deadlineMs = 1500 } = {}) {
      if (shutdown) return shutdown;
      if (file) spoolFile = file;
      mgr.prepareShutdown();
      shutdown = (async () => {
        const deadline = performance.now() + deadlineMs;
        let attempts = 0;
        while (pending.length && attempts < 8 && performance.now() < deadline) {
          let timer;
          try {
            await Promise.race([
              Promise.resolve().then(() => mgr.flush()),
              new Promise(resolve => { timer = setTimeout(resolve, Math.max(0, deadline - performance.now())); }),
            ]);
          } catch { /* the queue is still owned here even if an adapter throws */ }
          finally { clearTimeout(timer); }
          attempts++;
          const left = deadline - performance.now();
          if (!pending.length || left <= 0) break;
          await new Promise(resolve => setTimeout(resolve, Math.min(left, 25 * 2 ** Math.min(attempts - 1, 4))));
        }
        if (pending.length) {
          if (!spoolFile) throw new Error('persist shutdown spool path missing');
          writePersistSpool(spoolFile, pending);
          log.warn('persist shutdown spooled', { batches: pending.length, rows: pending.reduce((n, b) => n + b.rows.length, 0) });
        }
        mgr.stopped = true;
      })().catch(error => {
        // The queue remains owned by this manager if the disk also fails. A caller can retry shutdown after
        // storage recovers; do not permanently cache a rejected promise or mark these rows as saved.
        shutdown = null;
        throw error;
      });
      return shutdown;
    },
    get flushing() { return flushing; },
    proto: PROTO_VERSION,
  };
  return mgr;
}

export async function register(app) {
  const has = (n) => (app.has(n) ? app.get(n) : null);
  const sessions = createSessions({
    log: app.log.child({ mod: 'sessions' }), metrics: app.metrics, bus: app.bus, db: app.db, now: app.nowMs,
    tickHz: app.config.tickHz, snapHz: app.config.snapHz, idleS: app.config.trust?.idleS ?? 120,
    spoolFile: persistSpoolPath(app.config),
    deps: { get resume() { return has('resume'); }, get vehicles() { return has('validate')?.vehicles; }, get queue() { return has('queue'); }, get playtime() { return has('playtime'); } },
  });
  // Replay before the transport is listening, so no HELLO can observe a half-restored account.
  await replayPersistSpool(app.db, persistSpoolPath(app.config), { log: app.log.child({ mod: 'persist' }) });
  app.provide('sessions', sessions);
}
