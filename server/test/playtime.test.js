// D0-4 — Đồng hồ giờ chơi (DOT0_SPEC §0.1, §2.4, §2.6, §2.7).
// The server counts play seconds per ACCOUNT + Vietnam day in RAM (loaded once from playtime_daily), sends
// EVENT PLAYTIME [REMINDER] to everyone, [WARN]/[OVER] to under-18 (NULL included), and after the grace
// SYSTEM KICK(PLAYTIME=8) + close 4009 (no limbo, no resume). /v1/join says 403 playtime_over until 00:00 VN.
// PLAYTIME_ENFORCE=false keeps counting/reminding but never warns, kicks or blocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, joinTicket, connectPlayer, sleep } from './core_util.mjs';
import { createPlaytime } from '../src/game/playtime.js';
import { loadConfig, generateSecrets } from '../src/config.js';
import { decodeS2C } from '../../js/shared/codec.js';
import { S2C, EVENT, PLAYTIME_KIND, KICK_REASON, SYS, CLOSE, API_ERR } from '../../js/shared/protocol.js';
import { vnDayKey } from '../../js/shared/safety.js';

const pt = (c, kind, ms = 8000) =>
  c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME && m.args[0] === kind, ms);

test('minor: REMINDER → WARN → OVER → SYS KICK(8) + close 4009; /v1/join → 403 playtime_over', async () => {
  const s = await bootCore({ PLAYTIME_MINOR_DAILY_S: '4', PLAYTIME_REMINDER_S: '2', PLAYTIME_WARN_BEFORE_S: '1', PLAYTIME_KICK_GRACE_MS: '300' });
  try {
    const g = await guest(s, 'BeNho', { ageBand: '14-15' });
    const { c } = await connectPlayer(s, 'BeNho', { auth: g });
    const reminder = await pt(c, PLAYTIME_KIND.REMINDER);
    assert.equal(reminder.args.length, 4);
    assert.equal(reminder.args[1], 0, 'usedMin = floor(used/60)');
    assert.equal(reminder.args[2], 1, 'limitMin = ceil(4 s / 60) — never 0 ("no limit") for a minor');
    assert.ok(reminder.args[3] >= 1 && reminder.args[3] <= 1440, 'minutes until the VN midnight');
    const warn = await pt(c, PLAYTIME_KIND.WARN);
    assert.equal(warn.args[1], 0); assert.equal(warn.args[2], 1); assert.ok(warn.args[3] >= 1);
    const over = await pt(c, PLAYTIME_KIND.OVER);
    assert.equal(over.args[2], 1); assert.ok(over.args[3] >= 1);
    // DEGRADE is also a legal SYSTEM packet when the machine is busy. Wait for
    // the actual kick, preserving the reason/deadline assertions below.
    const sys = await c.wait(m => m.op === S2C.SYSTEM && m.code === SYS.KICK, 5000);
    assert.equal(sys.code, SYS.KICK);
    assert.equal(sys.arg, KICK_REASON.PLAYTIME);
    assert.equal(KICK_REASON.PLAYTIME, 8);
    const closed = await c.close();
    assert.equal(closed.code, CLOSE.KICKED);
    assert.ok((await s.app.get('playtime').usedTodayS(g.account.id)) >= 4, 'the counter reaches the limit');
    // /v1/join refuses until 00:00 Vietnam time, with the exact reset instant (17:00 UTC)
    const j = await joinTicket(s, g.accessToken);
    assert.equal(j.status, 403);
    assert.equal(j.body.error, API_ERR.PLAYTIME_OVER);
    assert.equal(j.body.error, 'playtime_over');
    assert.ok(Number.isInteger(j.body.retryAfterS) && j.body.retryAfterS > 0 && j.body.retryAfterS <= 86400, JSON.stringify(j.body));
    assert.match(j.body.resetAt, /T17:00:00\.000Z$/);
    assert.ok(Date.parse(j.body.resetAt) > Date.now(), 'resetAt is in the future');
  } finally { await s.app.stop(); }
});

test('adult (18+): REMINDER with limitMin 0, never WARN/OVER/kicked', async () => {
  const s = await bootCore({ PLAYTIME_MINOR_DAILY_S: '2', PLAYTIME_REMINDER_S: '2', PLAYTIME_WARN_BEFORE_S: '1', PLAYTIME_KICK_GRACE_MS: '100' });
  try {
    const { c, account } = await connectPlayer(s, 'NguoiLon');
    const first = await c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME, 8000);
    assert.equal(first.args[0], PLAYTIME_KIND.REMINDER);
    assert.equal(first.args[2], 0, 'adults have no limit');
    await sleep(2600);                                       // well past the 2 s minor limit
    const others = c.drain().filter((m) => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME && m.args[0] !== PLAYTIME_KIND.REMINDER);
    assert.deepEqual(others, [], 'adults never get WARN/OVER');
    assert.equal(c.closed, null, 'the adult socket stays open');
    assert.deepEqual(await s.app.get('playtime').blocked(account.id, '18+'), { blocked: false, retryAfterS: 0 });
    assert.ok((await s.app.get('playtime').usedTodayS(account.id)) >= 2, 'the adult is still counted');
    await c.close();
  } finally { await s.app.stop(); }
});

test('a legacy NULL band is treated as a minor (limit + kick + join refused)', async () => {
  const s = await bootCore({ PLAYTIME_MINOR_DAILY_S: '2', PLAYTIME_REMINDER_S: '60', PLAYTIME_WARN_BEFORE_S: '1', PLAYTIME_KICK_GRACE_MS: '100' });
  try {
    const g = await guest(s, 'NguoiCu', { ageBand: '16-17' });
    await s.app.db.query('UPDATE accounts SET age_band = NULL WHERE id = $1', [g.account.id]);
    const { c } = await connectPlayer(s, 'NguoiCu', { auth: g });
    const over = await pt(c, PLAYTIME_KIND.OVER);
    assert.equal(over.args[2], 1, 'limitMin is advertised even for an undeclared band');
    const sys = await c.op(S2C.SYSTEM, 5000);
    assert.equal(sys.arg, KICK_REASON.PLAYTIME);
    assert.equal((await c.close()).code, CLOSE.KICKED);
    const j = await joinTicket(s, g.accessToken);
    assert.equal(j.status, 403); assert.equal(j.body.error, API_ERR.PLAYTIME_OVER);
  } finally { await s.app.stop(); }
});

test('reconnect keeps the counter; the RAM value is the truth for the day (DB flush in flight cannot reset it)', async () => {
  const s = await bootCore({ PLAYTIME_MINOR_DAILY_S: '100', PLAYTIME_REMINDER_S: '60' });
  try {
    const g = await guest(s, 'ChoiLai', { ageBand: '14-15' });
    const p = s.app.get('playtime');
    const { c: c1 } = await connectPlayer(s, 'ChoiLai', { auth: g });
    await sleep(2200);
    const used1 = await p.usedTodayS(g.account.id);
    assert.ok(used1 >= 1, `used1=${used1}`);
    await c1.close();                                        // limbo: the session flush writes playtime_daily
    await sleep(400);
    // pretend the DB row is still 0 (the flush never landed): the RAM counter must win after the reconnect
    await s.app.db.query(`INSERT INTO playtime_daily (account_id, day, seconds) VALUES ($1, $2::date, 0)
      ON CONFLICT (account_id, day) DO UPDATE SET seconds = 0`, [g.account.id, vnDayKey(Date.now())]);
    const { c: c2 } = await connectPlayer(s, 'ChoiLai', { auth: g });
    await sleep(1200);
    const used2 = await p.usedTodayS(g.account.id);
    assert.ok(used2 >= used1, `used2=${used2} used1=${used1}`);
    await c2.close();
  } finally { await s.app.stop(); }
});

test('PLAYTIME_ENFORCE=false: counts and reminds, never warns/over/kicks or blocks joins', async () => {
  const s = await bootCore({ PLAYTIME_ENFORCE: 'false', PLAYTIME_MINOR_DAILY_S: '2', PLAYTIME_REMINDER_S: '2', PLAYTIME_WARN_BEFORE_S: '1', PLAYTIME_KICK_GRACE_MS: '100' });
  try {
    const g = await guest(s, 'TamTat', { ageBand: '14-15' });
    const { c } = await connectPlayer(s, 'TamTat', { auth: g });
    const first = await c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME, 8000);
    assert.equal(first.args[0], PLAYTIME_KIND.REMINDER);
    assert.equal(first.args[2], 0, 'no limit advertised while enforcement is off');
    await sleep(2600);
    const ptMsgs = c.drain().filter((m) => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME);
    assert.ok(ptMsgs.length >= 1 && ptMsgs.every((m) => m.args[0] === PLAYTIME_KIND.REMINDER), JSON.stringify(ptMsgs.map((m) => m.args)));
    assert.equal(c.closed, null);
    assert.ok((await s.app.get('playtime').usedTodayS(g.account.id)) >= 2, 'still counted');
    assert.deepEqual(await s.app.get('playtime').blocked(g.account.id, '14-15'), { blocked: false, retryAfterS: 0 });
    const j = await joinTicket(s, g.accessToken);
    assert.equal(j.status, 200, 'join is not refused with enforcement off');
    await c.close();
  } finally { await s.app.stop(); }
});

test('usedTodayS/blocked read the daily row; purge keeps 30 days', async () => {
  const s = await bootCore({ PLAYTIME_MINOR_DAILY_S: '4', PLAYTIME_REMINDER_S: '1800', PLAYTIME_WARN_BEFORE_S: '1' });
  try {
    const p = s.app.get('playtime');
    const a = await guest(s, 'DemGio', { ageBand: '14-15' });
    assert.equal(await p.usedTodayS(a.account.id), 0);
    assert.deepEqual(await p.blocked(a.account.id, '14-15'), { blocked: false, retryAfterS: 0 });
    assert.deepEqual(await p.blocked(a.account.id, '18+'), { blocked: false, retryAfterS: 0 });
    // a fresh account whose row is already at the limit
    const b = await guest(s, 'HetGio', { ageBand: '14-15' });
    const today = vnDayKey(Date.now());
    await s.app.db.query('INSERT INTO playtime_daily (account_id, day, seconds) VALUES ($1, $2::date, 4)', [b.account.id, today]);
    const blk = await p.blocked(b.account.id, '14-15');
    assert.equal(blk.blocked, true);
    assert.ok(Number.isInteger(blk.retryAfterS) && blk.retryAfterS > 0 && blk.retryAfterS <= 86400);
    assert.equal(await p.usedTodayS(b.account.id), 4, 'the row is what usedTodayS reports');
    // u12 has a zero budget
    assert.equal((await p.blocked(a.account.id, 'u12')).blocked, true);
    // retention: exactly 30 days old is kept, older is deleted
    await s.app.db.query(`INSERT INTO playtime_daily (account_id, day, seconds) VALUES
      ($1, $2::date - 30, 7), ($1, $2::date - 31, 7), ($1, $2::date - 40, 7)`, [a.account.id, today]);
    const n = await p.purge();
    assert.ok(n >= 2, `purged ${n}`);
    const kept = await s.app.db.one('SELECT seconds FROM playtime_daily WHERE account_id = $1 AND day = $2::date - 30', [a.account.id, today]);
    assert.equal(kept.seconds, 7, '30-day-old row kept');
    const gone = await s.app.db.one('SELECT count(*)::int AS n FROM playtime_daily WHERE account_id = $1 AND day < $2::date - 30', [a.account.id, today]);
    assert.equal(gone.n, 0, 'older rows deleted');
  } finally { await s.app.stop(); }
});

test('config: PLAYTIME_* defaults and NODE_ENV-dependent bounds', () => {
  const cfg = loadConfig({ env: {}, envFile: null, overrides: { NODE_ENV: 'test' } });
  // D0-5 adds the CHAT_FREE_* keys, D0-7 adds TRADE_P2P — the playtime defaults below are unchanged.
  assert.deepEqual(cfg.safety, {
    playtimeEnforce: true, minorDailyS: 3600, reminderS: 1800, warnBeforeS: 300, kickGraceMs: 3000,
    chatFreeText: true, chatFreeMinPlayS: 3600, chatFreeMinAccountAgeS: 86400, chatFreeCleanDays: 7,
    tradeP2P: false,
  });
  // dev/test accept a 1-second limit so a test can cross it without waiting 10 minutes
  const dev = loadConfig({ env: {}, envFile: null, overrides: { NODE_ENV: 'test', PLAYTIME_MINOR_DAILY_S: '1', PLAYTIME_REMINDER_S: '1' } });
  assert.equal(dev.safety.minorDailyS, 1); assert.equal(dev.safety.reminderS, 1);
  // production refuses values under its floor
  const prodEnv = { NODE_ENV: 'production', ...generateSecrets() };
  assert.throws(() => loadConfig({ env: { ...prodEnv, PLAYTIME_MINOR_DAILY_S: '5' }, envFile: null }), /PLAYTIME_MINOR_DAILY_S/);
  assert.throws(() => loadConfig({ env: { ...prodEnv, PLAYTIME_REMINDER_S: '299' }, envFile: null }), /PLAYTIME_REMINDER_S/);
  // out of range everywhere
  assert.throws(() => loadConfig({ env: {}, envFile: null, overrides: { NODE_ENV: 'test', PLAYTIME_WARN_BEFORE_S: '3601' } }), /PLAYTIME_WARN_BEFORE_S/);
  assert.throws(() => loadConfig({ env: {}, envFile: null, overrides: { NODE_ENV: 'test', PLAYTIME_KICK_GRACE_MS: '30001' } }), /PLAYTIME_KICK_GRACE_MS/);
  assert.throws(() => loadConfig({ env: {}, envFile: null, overrides: { NODE_ENV: 'test', PLAYTIME_ENFORCE: 'maybe' } }), /PLAYTIME_ENFORCE/);
});

test('midnight rollover with an injected clock: counter resets, flags reset, blocked account unblocked, one flush', async () => {
  const s = await bootCore({ PLAYTIME_MINOR_DAILY_S: '4', PLAYTIME_REMINDER_S: '2', PLAYTIME_WARN_BEFORE_S: '1', PLAYTIME_KICK_GRACE_MS: '30000' });
  try {
    const g = await guest(s, 'QuaDem', { ageBand: '14-15' });
    let fakeNow = Date.parse('2026-10-21T16:59:50.000Z');      // 23:59:50 Vietnam time
    const events = [];
    const flushes = [];
    const fakeSession = {
      accountId: g.account.id, ageBand: '14-15', state: 'active',
      conn: { send: (b) => events.push(decodeS2C(Buffer.from(b))) },
    };
    const fakeSessions = {
      active: [fakeSession],
      get: (id) => (id === g.account.id ? fakeSession : null),
      flush: () => { flushes.push(1); return Promise.resolve(0); },
    };
    const p = createPlaytime({ db: s.app.db, safety: s.app.config.safety, now: () => fakeNow, getSessions: () => fakeSessions });
    const kinds = () => events.filter((m) => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME).map((m) => m.args[0]);

    await p.tick(1); await p.tick(1); await p.tick(1);
    assert.equal(kinds().filter((k) => k === PLAYTIME_KIND.REMINDER).length, 1, 'REMINDER at 2 s');
    assert.equal(kinds().filter((k) => k === PLAYTIME_KIND.WARN).length, 1, 'WARN at 3 s (limit 4, warn 1)');
    assert.equal((await p.blocked(g.account.id, '14-15')).blocked, false);
    await p.tick(1);                                            // used = 4 = limit
    assert.equal(kinds().filter((k) => k === PLAYTIME_KIND.OVER).length, 1);
    assert.equal((await p.blocked(g.account.id, '14-15')).blocked, true);
    assert.equal(flushes.length, 0, 'no flush before midnight');

    // simulate the in-flight midnight flush landing the last pre-midnight chunk on the NEW day's row
    await s.app.db.query('INSERT INTO playtime_daily (account_id, day, seconds) VALUES ($1, $2::date, 25)', [g.account.id, '2026-10-22']);
    fakeNow = Date.parse('2026-10-21T17:00:02.000Z');           // 00:00:02 Vietnam time, next day
    await p.tick(0.5);
    assert.equal(flushes.length, 1, 'sessions.flush() once right after 00:00 VN');
    assert.equal(await p.usedTodayS(g.account.id), 0, 'the new day starts at 0, not from the flush spill-over row');
    assert.equal((await p.blocked(g.account.id, '14-15')).blocked, false, 'unblocked after midnight');

    // WARN and OVER flags are reset for the new day: cross the thresholds again
    await p.tick(2.5);                                          // used = 3.0
    assert.equal(kinds().filter((k) => k === PLAYTIME_KIND.WARN).length, 2);
    assert.equal(kinds().filter((k) => k === PLAYTIME_KIND.OVER).length, 1);
    await p.tick(1);                                            // used = 4.0 again
    assert.equal(kinds().filter((k) => k === PLAYTIME_KIND.OVER).length, 2);
    assert.equal(flushes.length, 1, 'still the same day: no second flush');
  } finally { await s.app.stop(); }
});
