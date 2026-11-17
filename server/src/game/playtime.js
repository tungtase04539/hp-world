// game/playtime.js — OWNER: Đợt 0 D0-4. Daily play-time budget for under-18 accounts (DOT0_SPEC §0.1, §0.3, §2.7).
//
// Service 'playtime' (public names used by tests and other modules):
//   usedTodayS(accountId) → Promise<number>   seconds played TODAY (Vietnam day): playtime_daily + the part of the
//                                             running session that has not been flushed yet (RAM counter)
//   blocked(accountId, band) → Promise<{ blocked, retryAfterS }>
//   purge() → Promise<number>                 delete playtime_daily rows older than 30 days
//
// The SERVER clock is the only clock (§0.1): never the player's machine, never the client's "I played X minutes".
// The counter lives in RAM per ACCOUNT + Vietnam day. playtime_daily is read ONCE — the first time the account is seen
// that day — and the RAM value is the truth for the rest of the day: a reconnect cannot reset it, and the flush of the
// previous socket (still in flight) cannot double-count. A restart loses at most the last ~30 s that was not flushed
// yet (accepted, §2.7: sessions flush every 30 s).
//
// Midnight (00:00 UTC+7, fixed): the next tick sees a new vnDayKey, resets the day counter/flags and calls
// sessions.flush() ONCE. The session manager stamps each row with the day its seconds were earned in (R-2), so the
// last pre-midnight chunk lands on YESTERDAY's playtime_daily row whatever the write time; this service's RAM counter
// still starts the new day at 0.
// Only ACTIVE sessions (READY/resumed, socket attached) are counted — limbo and world-building sessions are not.
// PLAYTIME_ENFORCE=false still counts and sends REMINDER, but never WARN/OVER/kicks/blocked joins (an OVER without a
// kick would make the client show "time is over" and stop reconnecting for nothing).
//
// Known limitations (documented in KNOWLEDGE §8c): the age band is self-declared, and a second account only needs a
// new invite code — this is good faith, not compliance.
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
import { EVENT, KICK_REASON, PLAYTIME_KIND } from '../../../js/shared/protocol.js';
import { isMinor, dailyLimitS, vnDayKey, msUntilVnMidnight } from '../../../js/shared/safety.js';

const TICK_MS = 1000;
const MAX_DT_S = 5;                 // a suspended process must not add a huge jump to everyone's counter
const PURGE_FIRST_MS = 10_000;
const PURGE_EVERY_MS = 6 * 3_600_000;
const KEEP_DAYS = 30;               // playtime_daily retention (§0.1)

const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function createPlaytime({ log = null, db, safety, config = null, now, getSessions = null, sessions = null, timers = null }) {
  const cfg = safety || (config && config.safety) || {};
  const enforce = cfg.playtimeEnforce !== false;
  const minorDailyS = Math.max(0, Math.floor(num(cfg.minorDailyS, 3600)));
  const reminderS = Math.max(1, Math.floor(num(cfg.reminderS, 1800)));
  const warnBeforeS = Math.max(0, Math.floor(num(cfg.warnBeforeS, 300)));
  const graceMs = Math.max(0, Math.floor(num(cfg.kickGraceMs, 3000)));

  const clock = typeof now === 'function' ? now : () => performance.timeOrigin + performance.now();
  const w = new Writer(64);
  const records = new Map();     // accountId → { day, used (float s), remindK, warned, over }
  const loading = new Map();     // accountId → Promise (single-flight DB read)
  let lastTick = clock();
  let lastDay = vnDayKey(lastTick);
  let lastDbLog = 0;

  const sessionsNow = () => {
    try { return getSessions ? getSessions() : sessions; } catch { return null; }
  };
  function dbError(e) {
    const t = Date.now();
    if (t - lastDbLog < 60_000) return;     // a DB outage must not flood the log every second
    lastDbLog = t;
    if (log && typeof log.error === 'function') log.error('playtime: database error', { err: e });
  }

  // Today's record, loaded from playtime_daily the first time this account is seen this Vietnam day. Once installed,
  // the RAM record is authoritative for the rest of the day (reconnects must not re-read: the previous flush may
  // still be in flight and would double/under-count). Single-flight per account so two concurrent loads cannot both
  // install a record; the second re-checks the Map after the await.
  function ensure(accountId, day) {
    const cur = records.get(accountId);
    if (cur && cur.day === day) return Promise.resolve(cur);
    const pending = loading.get(accountId);
    if (pending) return pending.then((r) => (r && r.day === day ? r : ensure(accountId, day)));
    // Publish the flight before db.one can throw synchronously.
    const p = Promise.resolve().then(async () => {
      try {
        const row = await db.one('SELECT seconds FROM playtime_daily WHERE account_id = $1 AND day = $2::date', [accountId, day]);
        const used = Math.max(0, Math.floor(Number(row && row.seconds) || 0));
        const again = records.get(accountId);
        if (again && again.day === day) return again;    // appeared while we were reading
        const rec = { day, used, remindK: Math.floor(used / reminderS), warned: false, over: false };
        records.set(accountId, rec);
        return rec;
      } finally {
        if (loading.get(accountId) === p) loading.delete(accountId);
      }
    });
    loading.set(accountId, p);
    return p;
  }

  function sendEvent(s, kind, used, limitMin, resetMin) {
    if (!s.conn) return;
    // args [PLAYTIME_KIND, usedMinToday, limitMin (0 = no limit), minutesUntilReset] — i32 on the wire
    s.conn.send(encodeEvent(w, EVENT.PLAYTIME, [kind, Math.floor(used / 60), limitMin, resetMin]));
  }

  // HELLO preloads the daily row before a session can become active. Session
  // lifecycle accounting then adds intervals synchronously, before any flush.
  // A reconnect therefore retains both fractional seconds and the RAM budget.
  function accrue(accountId, day, seconds) {
    let rec = records.get(accountId);
    if (!rec) return;
    if (rec.day !== day) {
      if (day !== vnDayKey(clock())) return; // an old day's final persistence tail
      rec = {day, used:0, remindK:0, warned:false, over:false};
      records.set(accountId, rec);
    }
    rec.used += seconds;
  }

  async function currentRecord(accountId) {
    for (;;) {
      const day = vnDayKey(clock());
      const rec = await ensure(accountId, day);
      sessionsNow()?.accountPlayTime?.(accountId);
      if (day === vnDayKey(clock())) return records.get(accountId) || rec;
    }
  }

  // The grace timer: the player may have reconnected or taken over in between, so look the session up by ACCOUNT.
  // Kick only if it is still the same Vietnam day, enforcement is still on and the account is still over.
  function scheduleKick(accountId, overDay) {
    if (!timers || typeof timers.after !== 'function') return;
    timers.after(graceMs, () => {
      try {
        if (!enforce) return;
        if (vnDayKey(clock()) !== overDay) return;      // 00:00 VN: a fresh day's budget
        const sessions = sessionsNow();
        const s = sessions && typeof sessions.get === 'function' ? sessions.get(accountId) : null;
        if (!s || s.state === 'closed') return;
        const band = s.ageBand ?? null;
        if (!isMinor(band)) return;
        const rec = records.get(accountId);
        if (!rec || rec.day !== overDay) return;
        if (rec.used < dailyLimitS(band, minorDailyS)) return;
        sessions.kick(s, KICK_REASON.PLAYTIME);          // SYS KICK + CLOSE.KICKED (4009), final row saved
      } catch (e) { dbError(e); }
    });
  }

  async function tick(dtOverride) {
    const t = clock();
    const day = vnDayKey(t);
    const sessions = sessionsNow();
    if (day !== lastDay) {
      lastDay = day;
      // New Vietnam day: a continuously-playing account starts from 0 (§2.7). Its record is installed here instead of
      // being re-read from playtime_daily — the midnight flush may still be in flight, and the session manager stamps
      // its rows with the day the seconds were earned in (R-2), which must never be billed to the new day. Accounts
      // with no session are dropped
      // (keeps the Map bounded); usedTodayS/blocked of such accounts read the new day's row lazily when needed.
      try {
        for (const [id, rec] of records) {
          if (rec.day === day) continue;                       // a session that began right after 00:00 keeps today's count
          const s = sessions && typeof sessions.get === 'function' ? sessions.get(id) : null;
          if (s) records.set(id, { day, used: 0, remindK: 0, warned: false, over: false });
          else records.delete(id);
        }
      } catch { /* ignore */ }
      // write the last pre-midnight chunk right away (§2.7): one flush only, never awaited inside the tick loop
      try {
        const r = sessions && typeof sessions.flush === 'function' ? sessions.flush() : null;
        if (r && typeof r.catch === 'function') r.catch((e) => dbError(e));
      } catch (e) { dbError(e); }
    }
    let dt = dtOverride == null ? (t - lastTick) / 1000 : Number(dtOverride);
    lastTick = t;
    if (!(dt > 0)) return;
    if (dt > MAX_DT_S) dt = MAX_DT_S;
    if (!sessions || !Array.isArray(sessions.active)) return;
    const managed = typeof sessions.accountPlayTime === 'function';
    if (managed) sessions.accountPlayTime();
    const resetMin = Math.ceil(msUntilVnMidnight(t) / 60000);
    for (const s of [...sessions.active]) {
      // only a live, attached session counts (not 'welcomed' world-building, not limbo)
      if (!s || s.state !== 'active' || !s.conn) continue;
      let rec;
      try { rec = await ensure(s.accountId, day); } catch (e) { dbError(e); continue; }
      if (!rec || rec.day !== day) continue;
      if (!managed) rec.used += dt; // standalone service/test session providers
      // the band is read from the SESSION every tick: lowering it through POST /v1/account/age applies immediately
      const band = s.ageBand ?? null;                 // null = legacy account, treated as a minor
      const enforced = isMinor(band) && enforce;
      const limit = enforced ? dailyLimitS(band, minorDailyS) : Infinity;
      const limitMin = enforced ? Math.ceil(limit / 60) : 0;   // ceil: a short test limit must not read as "no limit"
      // REMINDER for every account (adults too), one event even when several thresholds were crossed in one tick
      const k = Math.floor(rec.used / reminderS);
      if (k > rec.remindK) {
        rec.remindK = k;
        sendEvent(s, PLAYTIME_KIND.REMINDER, rec.used, limitMin, resetMin);
      }
      if (!enforced) continue;
      if (!rec.warned && warnBeforeS > 0 && rec.used >= limit - warnBeforeS && rec.used < limit) {
        rec.warned = true;
        sendEvent(s, PLAYTIME_KIND.WARN, rec.used, limitMin, resetMin);
      }
      if (!rec.over && rec.used >= limit) {
        rec.over = true;
        sendEvent(s, PLAYTIME_KIND.OVER, rec.used, limitMin, resetMin);
        scheduleKick(s.accountId, day);
      }
    }
  }

  async function usedTodayS(accountId) {
    const rec = await currentRecord(accountId);
    return Math.floor(rec.used);
  }

  async function blocked(accountId, band) {
    // Preload for adults/enforcement-off too: their active intervals must be
    // counted immediately if the account later declares a minor age band.
    const rec = await currentRecord(accountId);
    if (!enforce || !isMinor(band)) return { blocked: false, retryAfterS: 0 };
    const t = clock();
    if (rec.used >= dailyLimitS(band, minorDailyS)) {
      return { blocked: true, retryAfterS: Math.ceil(msUntilVnMidnight(t) / 1000) };
    }
    return { blocked: false, retryAfterS: 0 };
  }

  async function purge() {
    const day = vnDayKey(clock());                    // the DB's current_date is not Vietnam time; pass the key
    const r = await db.query('DELETE FROM playtime_daily WHERE day < ($1::date - $2::int)', [day, KEEP_DAYS]);
    return r.rowCount || 0;
  }

  function start() {
    lastTick = clock();
    lastDay = vnDayKey(lastTick);
    if (!timers) return;
    timers.every(TICK_MS, 'playtime_tick', () => tick());
    timers.after(PURGE_FIRST_MS, () => { purge().catch((e) => dbError(e)); });
    timers.every(PURGE_EVERY_MS, 'playtime_purge', () => purge().catch((e) => dbError(e)));
  }

  return { usedTodayS, blocked, purge, tick, start, accrue };
}

export function register(app) {
  const svc = createPlaytime({
    log: app.log.child({ mod: 'playtime' }),
    db: app.db,
    safety: app.config.safety,
    now: app.nowMs,
    getSessions: () => (app.has('sessions') ? app.get('sessions') : null),
    timers: app.timers,
  });
  app.provide('playtime', svc);
  app.bus.on('start', () => svc.start());
}
