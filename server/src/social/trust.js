// social/trust.js — OWNER: D1-6b. Đợt 1 trust ladder service (DOT1_SPEC §0.1, §2.2, §2.6, §2.8).
//
// The SERVER is the referee for every social right: the level is recomputed from the account row + the server clock +
// sanctions + reports, never from anything the client sends. js/shared/trust.js holds the pure policy (trustFor);
// this service only feeds it fresh inputs, adds the LIVE play seconds of the running session, caches the moderation
// backlog, records the "first reached" columns and emits EVENT TRUST for connections that completed the CAPS
// handshake (§2.8: never send TRUST/TEA/FRIEND/BENCH to a connection without CAPS).
//
// Live real play (§0.1 anti-farming): accounts.play_seconds − idle_seconds is the figure in the DB. The running
// session knows the unflushed part of play (`s.playSeconds − playAtLoad`) and the unflushed "standing still" seconds
// (`s.idleAcc`), so live real play = dbReal + (s.playSeconds − playAtLoad) − s.idleAcc, clamped at 0.
//
// Fails closed: missing inputs = level 0, a failed backlog query counts as an over-full backlog, and a session that
// never went through admit() keeps its level-0 trust object. Every DB error at admit is the caller's problem (the
// gateway answers BACKOFF + close: a session must never start with unknown trust inputs).
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
import { EVENT, CAPS, CHAT_MODE } from '../../../js/shared/protocol.js';
import { trustFor } from '../../../js/shared/trust.js';

const MAX_I32 = 0x7fffffff;
const INPUT_RELOAD_MS = 10 * 60_000;   // §2.8: cached inputs are re-read at most every 10 min (plus on every bus event)
const SWITCH_NAMES = Object.freeze(['tea', 'codes', 'dm', 'benchChat', 'meetLinks']);

// timestamptz arrives as Date (both drivers); strings / epoch numbers are accepted for tests; junk → null.
function msOrNull(v) {
  if (v == null) return null;
  if (v instanceof Date) { const t = v.getTime(); return Number.isFinite(t) ? t : null; }
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') { const t = new Date(v).getTime(); return Number.isFinite(t) ? t : null; }
  return null;
}
const int31 = (v) => {
  const n = Math.round(Number(v) || 0);
  return n < 0 ? 0 : n > MAX_I32 ? MAX_I32 : n;
};

export function createTrust({ db, log, config, bus, timers = null, now = () => Date.now(), safetySwitch = null, sessions = null, identityRequired = () => false } = {}) {
  const w = new Writer(64);
  const trustCfg = config?.trust || {};
  const reportDays = Number(trustCfg.l2?.reportDays) || 30;
  const switches = { ...(config?.socialSwitches || {}) };
  let backlogCache = { open: 0, over: false };
  let backlogAt = 0;
  let backlogInflight = null;

  const getSessions = () => (typeof sessions === 'function' ? sessions() : sessions);
  const warn = (msg, ctx) => log?.warn?.(msg, ctx);

  // ---- moderation backlog (§0.1 "Van tải kiểm duyệt") ---------------------------------------------------------------
  // Distinct (reporter, target) pairs with evidence in OPEN player reports. One reporter cannot push the valve up:
  // the DISTINCT pair is counted once. Cached TRUST_REFRESH_S seconds; a DB failure counts as OVER (fail closed: a
  // newcomer never gets the faster path while the moderation queue state is unknown).
  async function refreshBacklog(force = false) {
    if (!db) return backlogCache;
    const t = now();
    if (!force && backlogAt && t - backlogAt < (Number(trustCfg.refreshS) || 60) * 1000) return backlogCache;
    if (backlogInflight) return backlogInflight;
    backlogInflight = (async () => {
      try {
        const row = await db.one(`SELECT count(*)::int AS n FROM (
          SELECT DISTINCT reporter_id, target_id FROM reports
           WHERE status = 'open' AND source = 'player' AND evidence) x`);
        const open = Number(row?.n) || 0;
        backlogCache = { open, over: open > (Number(trustCfg.backlogOpenMax) || 150) };
      } catch (e) {
        warn('trust backlog count failed — treating the backlog as over', { err: e.message });
        backlogCache = { open: (Number(trustCfg.backlogOpenMax) || 150) + 1, over: true };
      } finally {
        backlogAt = now();
        backlogInflight = null;
      }
      return backlogCache;
    })();
    return backlogInflight;
  }
  function backlog() {
    if (!backlogAt || now() - backlogAt > (Number(trustCfg.refreshS) || 60) * 1000) refreshBacklog().catch(() => {});
    return { open: backlogCache.open, over: backlogCache.over === true };
  }

  // ---- inputs (§2.2 "Rơi mức") -------------------------------------------------------------------------------------
  // lastSanctionMs = the END of the last COUNTED sanction (§0.1): mute/shadow/ban not revoked; source admin/system,
  // OR the linked report was confirmed by the owner, OR it is still in force. An auto_* lock that expired and whose
  // report was never actioned costs NOTHING. sanctionReloadAtMs = earliest future `until` (reload the inputs right
  // after a live sanction ends, so the ladder climbs back without waiting for the next 10-minute reload).
  async function readInputs(accountId) {
    if (!db) return null;
    const row = await db.one(
      `SELECT kind, google_linked_at, age_band, created_at, trust_since, trust_cap, trust_l1_at, trust_l2_at, trust_free_at,
              play_seconds, idle_seconds, last_play_at,
              (SELECT google_linked FROM supabase_accounts WHERE account_id=accounts.id) AS identity_linked
         FROM accounts WHERE id = $1`, [accountId]);
    if (!row) return null;
    const srow = await db.one(
      `SELECT max(CASE WHEN s.until IS NULL OR s.until > now() THEN now() ELSE s.until END) AS at,
              min(CASE WHEN s.until IS NOT NULL AND s.until > now() THEN s.until END) AS next
         FROM sanctions s LEFT JOIN reports r ON r.id = s.report_id
        WHERE s.account_id = $1 AND s.revoked_at IS NULL AND s.kind IN ('mute','shadow','ban')
          AND (s.source IN ('admin','system') OR r.status = 'actioned' OR s.until IS NULL OR s.until > now())`,
      [accountId]);
    const rrow = await db.one(
      `SELECT count(*)::int AS n FROM reports WHERE target_id = $1 AND status = 'actioned'
        AND resolved_at > now() - make_interval(days => $2)`, [accountId, reportDays]);
    const play = Number(row.play_seconds) || 0;
    const idle = Number(row.idle_seconds) || 0;
    const real = Math.max(0, play - idle);
    return {
      band: row.age_band ?? null,
      accountCreatedMs: msOrNull(row.created_at),
      trustSinceMs: msOrNull(row.trust_since),
      dbRealPlayS: real,
      playSeconds: real,        // §2.2 name: play_seconds − idle_seconds (the figure trustFor() consumes)
      trustCap: row.identity_linked === false || (identityRequired() && row.kind === 'guest' && !row.google_linked_at) ? 0 : row.trust_cap == null ? null : Number(row.trust_cap),
      l1ReachedMs: msOrNull(row.trust_l1_at),
      l2ReachedMs: msOrNull(row.trust_l2_at),
      freeReachedMs: msOrNull(row.trust_free_at),
      lastSanctionMs: msOrNull(srow?.at) ?? 0,
      sanctionReloadAtMs: msOrNull(srow?.next),
      actionedReports: Number(rrow?.n) || 0,
      lastPlayAtMs: msOrNull(row.last_play_at),
    };
  }

  // §0.1 "Rơi mức" (3): away ≥ TRUST_INACTIVE_DAYS (last_play_at; NULL = created_at — NEVER last_seen, which
  // /v1/auth/refresh and /recover write) → the effective age restarts now and the "first reached" marks are cleared.
  // One idempotent UPDATE, run at admit only, BEFORE this session's persist can stamp last_play_at.
  async function resetIfInactive(accountId) {
    if (!db) return;
    await db.query(
      `UPDATE accounts SET trust_since = now(), trust_l1_at = NULL, trust_l2_at = NULL, trust_free_at = NULL
        WHERE id = $1 AND COALESCE(last_play_at, created_at) < now() - make_interval(days => $2)`,
      [accountId, Number(trustCfg.inactiveDays) || 60]);
  }

  // Public contract: trust.inputs(accountId) → Promise<p>. opts.resetInactive is for the ADMIT path only (a live
  // session's last_play_at may not have been flushed yet; the reset must never run mid-session).
  async function inputs(accountId, opts = {}) {
    if (!db || !accountId) return null;
    if (opts.resetInactive === true) {
      await resetIfInactive(accountId);
      // A newcomer must never be judged on a queue count older than TRUST_REFRESH_S (a report may have just landed).
      await refreshBacklog().catch(() => {});
    }
    return readInputs(accountId);
  }

  // ---- evaluation ---------------------------------------------------------------------------------------------------
  function livePlaySeconds(session, inp) {
    const dbReal = Math.max(0, Number(inp.dbRealPlayS) || 0);
    const atLoad = Math.max(0, Number(inp.playAtLoad) || 0);
    const played = Math.max(0, Number(session.playSeconds) || 0) - atLoad;
    // Vòng sửa 1: idle since the DB read = monotonic session.idleSeconds − idleAtLoad. session.idleAcc alone is zeroed by
    // every 30 s persist flush while dbRealPlayS is only re-read every 10 min, so flushed idle used to count as play.
    const idle = Number.isFinite(Number(session.idleSeconds)) && Number.isFinite(Number(inp.idleAtLoad))
      ? Math.max(0, Number(session.idleSeconds) - Number(inp.idleAtLoad))
      : Math.max(0, Number(session.idleAcc) || 0);
    return Math.max(0, dbReal + played - idle);
  }

  function freeTextEnabled() {
    try {
      const sw = typeof safetySwitch === 'function' ? safetySwitch() : safetySwitch;
      if (sw && typeof sw.chatFreeText === 'function') return sw.chatFreeText() === true;
      return config?.safety?.chatFreeText === true;
    } catch (e) {
      warn('safety switch threw — keeping free text closed', { err: e.message });
      return false;
    }
  }

  // §2.8 EVENT TRUST args: [level, nextLevel (−1 = none), waitS, needPlayS, needAgeS, reason, capsBits] — i32 on the wire.
  function sendTrust(session, r) {
    const n = r.next;
    const args = [
      int31(r.level),
      n ? int31(n.level) : -1,
      n ? int31(n.waitS) : 0,
      n ? int31(n.needPlayS) : 0,
      n ? int31(n.needAgeS) : 0,
      int31(r.say.reason),
      int31(r.capsBits),
    ];
    session.conn.send(encodeEvent(w, EVENT.TRUST, args));
  }
  function sendChatMode(session, say) {
    session.conn.send(encodeEvent(w, EVENT.CHAT_MODE, [say.mode, say.reason, Math.ceil(say.waitS / 60)]));
  }

  // §2.8 / D1-6b: each "first reached" column is written by ONE idempotent UPDATE, at most once per session per
  // column (kept in RAM), fire-and-forget — a failed write is logged and never blocks the game loop.
  function noteFirstReached(session, r, inp) {
    if (!db || !session.accountId) return;
    const wrote = session._trustWrites || (session._trustWrites = { l1: false, l2: false, free: false });
    const once = (key, sql) => {
      if (wrote[key]) return;
      wrote[key] = true;
      db.query(sql, [session.accountId]).catch((e) => warn('trust: writing the first-reached column failed', { col: key, err: e.message }));
    };
    if (r.level >= 1 && inp.l1ReachedMs == null) {
      once('l1', 'UPDATE accounts SET trust_l1_at = now() WHERE id = $1 AND trust_l1_at IS NULL');
    }
    if (r.level >= 2 && inp.l2ReachedMs == null) {
      once('l2', 'UPDATE accounts SET trust_l2_at = now() WHERE id = $1 AND trust_l2_at IS NULL');
    }
    if ((r.caps.freeBench || r.caps.freeSay) && inp.freeReachedMs == null) {
      once('free', 'UPDATE accounts SET trust_free_at = now() WHERE id = $1 AND trust_free_at IS NULL');
    }
  }

  function evaluate(session, nowMs, opts = {}) {
    if (!session || typeof session !== 'object') return null;
    const t = Number.isFinite(nowMs) ? nowMs : now();
    const inp = session.trustInputs || {};
    const prev = session.trust || null;
    const p = {
      band: session.ageBand ?? inp.band ?? null,
      accountCreatedMs: inp.accountCreatedMs,
      trustSinceMs: inp.trustSinceMs,
      playSeconds: livePlaySeconds(session, inp),
      lastSanctionMs: inp.lastSanctionMs ?? 0,
      actionedReports: inp.actionedReports ?? 0,
      trustCap: inp.trustCap ?? null,
      l2ReachedMs: inp.l2ReachedMs ?? null,
      freeReachedMs: inp.freeReachedMs ?? null,
      freeTextEnabled: freeTextEnabled(),
      backlog: backlog().over,
    };
    const r = trustFor(p, t, trustCfg);
    session.trust = r;
    session.chatMode = r.say.mode === CHAT_MODE.FREE ? 'free' : 'preset';
    noteFirstReached(session, r, inp);

    const quiet = opts.quiet === true;
    if (!quiet && session.conn) {
      const capsOk = ((Number(session.caps) || 0) & CAPS.SOCIAL1) !== 0;
      const trustChanged = !prev || prev.level !== r.level || prev.say.reason !== r.say.reason
        || prev.capsBits !== r.capsBits;
      if (capsOk && (trustChanged || opts.forceTrust === true)) sendTrust(session, r);
      const sayChanged = !prev || prev.say.mode !== r.say.mode || prev.say.reason !== r.say.reason;
      if (opts.force === true || sayChanged) {
        session.chatReason = r.say.reason;
        sendChatMode(session, r.say);
      }
    }
    return r;
  }

  // Attach freshly read inputs to a session. playAtLoad = the play seconds that were ALREADY in the DB when the row
  // was read = live playSeconds − unflushed playAcc (a takeover must not re-count unflushed seconds as "just played"
  // — that would hide real play; on a fresh session playAcc is 0 and this is exactly play_seconds).
  function bind(session, inp) {
    if (!session) return null;
    const pending = Math.max(0, Number(session.playAcc) || 0);
    const flushed = Math.max(0, (Number(session.playSeconds) || 0) - pending);
    // idleAtLoad: idle already IN the DB row = monotonic idle − the unflushed part (still to be subtracted live)
    const idleAtLoad = Number.isFinite(Number(session.idleSeconds))
      ? Math.max(0, Number(session.idleSeconds) - Math.max(0, Number(session.idleAcc) || 0)) : undefined;
    session.trustInputs = { ...(inp || {}), playAtLoad: flushed, idleAtLoad };
    session._trustInputsAt = now();
    return session.trustInputs;
  }

  async function reload(session) {
    if (!session || !session.accountId || !db) return session?.trust ?? null;
    let inp;
    try { inp = await readInputs(session.accountId); } catch (e) {
      warn('trust: reloading the inputs failed — keeping the previous level', { accountId: session.accountId, err: e.message });
      return session.trust ?? null;
    }
    if (!inp || session.state === 'closed') return session.trust ?? null;
    bind(session, inp);
    return evaluate(session);
  }

  // Every TRUST_REFRESH_S seconds: refresh the backlog, evaluate every active session and re-read cached inputs at
  // most every 10 min (or right after a counted sanction ends) — §2.8 / D1-6b.
  async function refreshAll() {
    await refreshBacklog(true).catch(() => {});
    const S = getSessions();
    if (!S || !Array.isArray(S.active)) return;
    const t = now();
    for (const s of S.active) {
      if (!s || !s.conn) continue;
      const inp = s.trustInputs;
      const due = !inp || !s._trustInputsAt || t - s._trustInputsAt >= INPUT_RELOAD_MS
        || (Number.isFinite(inp.sanctionReloadAtMs) && t >= inp.sanctionReloadAtMs);
      try {
        if (due) await reload(s);
        else evaluate(s);
      } catch (e) {
        warn('trust refresh failed for one session — continuing', { accountId: s.accountId, err: e.message });
      }
    }
  }

  // ---- per-feature switches (§0.1) ----------------------------------------------------------------------------------
  function switchOn(name) {
    return Object.hasOwn(switches, name) ? switches[name] === true : false;
  }
  async function setSwitch(name, on, actor = 'owner') {
    if (!Object.hasOwn(switches, name)) return false;
    switches[name] = on === true;
    const who = typeof actor === 'string' ? actor : (actor && actor.actor) || 'owner';
    if (db) {
      try {
        await db.query('INSERT INTO admin_audit (actor, action, target, detail, ip) VALUES ($1,$2,$3,$4,$5)',
          [String(who).slice(0, 100), 'trust_switch', name, JSON.stringify({ on: switches[name] }), null]);
      } catch (e) { warn('admin_audit insert failed', { err: e.message }); }
    }
    bus?.emit?.('trust:switch', { name, on: switches[name], actor: who });
    return true;
  }

  const service = {
    inputs, evaluate, reload, bind, backlog, refreshAll,
    switch: switchOn,
    setSwitch,
    names: () => SWITCH_NAMES.slice(),
    livePlaySeconds,
  };

  // ---- bus wiring (§2.8) --------------------------------------------------------------------------------------------
  bus?.on?.('sanction', ({ accountId, kind } = {}) => {
    if (!accountId || (kind !== 'mute' && kind !== 'shadow' && kind !== 'ban')) return;
    const s = getSessions()?.get?.(accountId);
    if (s) reload(s).catch(() => {});
  });
  bus?.on?.('account:age_band', ({ accountId } = {}) => {
    if (!accountId) return;
    const s = getSessions()?.get?.(accountId);
    if (s && s.conn) evaluate(s);       // api/auth.js already stored the fresh band on the live session
  });
  bus?.on?.('trust:cap', ({ accountId } = {}) => {
    if (!accountId) return;
    const s = getSessions()?.get?.(accountId);
    if (s) reload(s).catch(() => {});
  });
  bus?.on?.('safety:switch', () => {
    const S = getSessions();
    if (!S || !Array.isArray(S.active)) return;
    for (const s of S.active) if (s && s.conn) evaluate(s);
  });
  // A new report changes the moderation backlog: mark the cached count stale so the next evaluate would re-read it
  // and the next admit (which awaits a stale count) sees the real queue.
  bus?.on?.('report:new', () => { backlogAt = 0; });
  if (timers) timers.every(Math.max(1000, (Number(trustCfg.refreshS) || 60) * 1000), 'trust_refresh', () => refreshAll());

  return service;
}

export async function register(app) {
  const log = app.log.child({ mod: 'trust' });
  const service = createTrust({
    db: app.db,
    log,
    config: app.config,
    bus: app.bus,
    timers: app.timers,
    now: () => app.nowMs(),
    safetySwitch: () => (app.has('safetySwitch') ? app.get('safetySwitch') : null),
    sessions: () => (app.has('sessions') ? app.get('sessions') : null),
    identityRequired: () => app.has('supabaseIdentity') && app.get('supabaseIdentity').enabled === true,
  });
  // Count the queue once before the first admit; a failure is already handled fail-closed inside.
  await service.refreshAll().catch(() => {});
  app.provide('trust', service);
}
