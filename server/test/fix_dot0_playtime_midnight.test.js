// R-2 — Mid-night attribution of play seconds (DOT0_SPEC §0.1 "Ranh giới ngày", D0-4: error ≤ 1 s).
// flushRows() used to stamp every row with vnDay(write time): the first playtime tick after 00:00 VN called
// sessions.flush() and the last ~20 s of YESTERDAY landed on today's playtime_daily row. A restart later that day
// (or a rejoin) then billed those seconds against today's 60 minutes.
//
// The rows now carry the Vietnam day their seconds were earned in; the tests inject the clock, so they do not depend
// on the wall clock. "today"/"yesterday" are anchored to the real Vietnam day on purpose: the OLD code stamped rows
// with vnDay(Date.now()), so anchoring makes the regression deterministic (old code → 20 s on the fake "today").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest } from './core_util.mjs';
import { createSessions } from '../src/game/session.js';
import { createPlaytime } from '../src/game/playtime.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';
import { vnDay, flushRows } from '../src/game/persist.js';
import { MODE } from '../../js/shared/constants.js';

const metrics = createMetrics({ processMetrics: false });
const bus = { emit() {}, on() { return () => {}; } };
const conn = () => ({ closed: false, data: {}, send() { return 1; }, close() { this.closed = true; } });
function join(mgr, id, x = 1, z = 2) {
  const s = mgr.create(id);
  s.entity.setPose(x, z, 2, 0, 0, MODE.WALK, 0);
  s.conn = conn();
  mgr.activate(s);
  return s;
}
const dayRow = (db, id, day) =>
  db.one('SELECT seconds FROM playtime_daily WHERE account_id = $1 AND day = $2::date', [id, day]);

test('R-2a: play across 00:00 VN — yesterday keeps its ≈20 s, today ≤ 1 s; a restarted service reads ≤ 1 s', async () => {
  const s = await bootCore();
  try {
    const today = vnDay(Date.now());
    const midnight = Date.parse(`${today}T00:00:00+07:00`);     // 00:00 VN of the real Vietnam day
    const yesterday = vnDay(midnight - 1000);
    let fakeNow = midnight - 20_000;                            // 23:59:40 VN
    const g = await guest(s, 'QuaNuaDem', { ageBand: '14-15' });
    const db = s.app.db;

    const mgr = createSessions({ log: nullLogger, metrics, bus, db, now: () => fakeNow });
    const p = createPlaytime({ db, safety: s.app.config.safety, now: () => fakeNow, getSessions: () => mgr });
    const sess = join(mgr, g.account.id);

    // 23:59:40 → 23:59:59: nineteen whole seconds earned before midnight
    for (let i = 0; i < 19; i++) { fakeNow += 1000; mgr.sweep(1); }
    assert.equal(sess.playAcc, 19);

    // the playtime timer fires at 00:00:00 and calls sessions.flush() (before the session sweep of the new day)
    fakeNow = midnight;
    await p.tick(1);
    // Lifecycle accounting has already settled the last second before midnight.
    // A second housekeeping call at that same instant must not count it again.
    mgr.sweep();
    await mgr.flush();

    const y = await dayRow(db, g.account.id, yesterday);
    const t = await dayRow(db, g.account.id, today);
    assert.ok(y && y.seconds >= 18 && y.seconds <= 20, `yesterday=${JSON.stringify(y)} (expected ≈ 20 s)`);
    assert.ok(!t || t.seconds <= 1, `today=${JSON.stringify(t)} (expected ≤ 1 s)`);
    assert.equal((y ? y.seconds : 0) + (t ? t.seconds : 0), 20, 'each counted second lands on exactly one day');

    // (a) restart at 00:01: a fresh playtime service must read today's row only
    fakeNow = midnight + 60_000;
    const p2 = createPlaytime({ db, safety: s.app.config.safety, now: () => fakeNow, getSessions: () => mgr });
    const used = await p2.usedTodayS(g.account.id);
    assert.ok(used <= 1, `a restarted service reads ${used} s for today (expected ≤ 1 s, not yesterday's 19)`);
    assert.equal((await p2.blocked(g.account.id, '14-15')).blocked, false);
  } finally { await s.app.stop(); }
});

test('R-2b: a quit at 23:59:40 lands on yesterday; a rejoin after midnight starts today from its own seconds', async () => {
  const s = await bootCore();
  try {
    const today = vnDay(Date.now());
    const midnight = Date.parse(`${today}T00:00:00+07:00`);
    const yesterday = vnDay(midnight - 1000);
    let fakeNow = midnight - 20_000;                            // 23:59:40 VN
    const g = await guest(s, 'ThoatDem', { ageBand: '14-15' });
    const db = s.app.db;
    const mgr = createSessions({ log: nullLogger, metrics, bus, db, now: () => fakeNow });

    const sess = join(mgr, g.account.id);
    for (let i = 0; i < 5; i++) { fakeNow += 1000; mgr.sweep(1); }   // five seconds, all before midnight
    assert.equal(sess.playAcc, 5);
    mgr.end(sess, 'leave');                                     // quit at ~23:59:45: the final row is stamped yesterday
    await mgr.flushing;

    fakeNow = midnight + 30_000;                                // the player rejoins after 00:00
    join(mgr, g.account.id);
    mgr.sweep(2);                                               // two seconds of the NEW day
    await mgr.flush();

    const y = await dayRow(db, g.account.id, yesterday);
    const t = await dayRow(db, g.account.id, today);
    assert.equal(y && y.seconds, 5, 'the quit row landed on yesterday');
    assert.equal(t && t.seconds, 2, 'today holds only the rejoin seconds');

    // a fresh service (honest restart) reads 2, never 5 + 2
    const p = createPlaytime({ db, safety: s.app.config.safety, now: () => fakeNow, getSessions: () => mgr });
    assert.equal(await p.usedTodayS(g.account.id), 2);
    assert.equal((await p.blocked(g.account.id, '14-15')).blocked, false);
  } finally { await s.app.stop(); }
});

test('R-2c: one batch holding two days of one account writes both days; the lifetime counter sums them', async () => {
  const s = await bootCore();
  try {
    const today = vnDay(Date.now());
    const yesterday = vnDay(Date.parse(`${today}T00:00:00+07:00`) - 1000);
    const g = await guest(s, 'HaiNgay', { ageBand: '14-15' });
    const db = s.app.db;
    // yesterday + today + one row WITHOUT a day (older caller → write-time fallback, i.e. today). The write clock is
    // pinned inside "today" so a real midnight cannot flip the fallback while the test runs.
    await flushRows(db, [
      { accountId: g.account.id, play: 10, day: yesterday },
      { accountId: g.account.id, play: 5, day: today },
      { accountId: g.account.id, play: 2 },
    ], Date.parse(`${today}T12:00:00+07:00`));
    const y = await dayRow(db, g.account.id, yesterday);
    const t = await dayRow(db, g.account.id, today);
    assert.equal(y && y.seconds, 10, 'yesterday is its own row, not summed into today');
    assert.equal(t && t.seconds, 7, 'today = its 5 s + the 2 s row without a day');
    const acc = await db.one('SELECT play_seconds FROM accounts WHERE id = $1', [g.account.id]);
    assert.equal(Number(acc.play_seconds), 17, 'accounts.play_seconds is the lifetime sum, each second once');
  } finally { await s.app.stop(); }
});
