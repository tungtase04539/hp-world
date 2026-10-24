import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { quest3DailyMetrics, purgeQuest3Metrics, register } from '../src/api/quest3_metrics.js';

test('D3-11: dashboard exports anonymous counts and economic sums, validates dates, keeps 180 days', async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await migrate(db);
    const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await db.query('INSERT INTO onboarding(account_id,step,skipped) VALUES($1,2,3)', [account]);
    await db.query("INSERT INTO passport_stamps(account_id,landmark_id) VALUES($1,'station')", [account]);
    const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    await db.query("INSERT INTO economy_daily(day,job_id,flow,source,transactions,total_amount) VALUES($1,'shipper','income','job_gross',1,30000),($1,'shipper','expense','job_cost',1,1000)", [day]);
    const result = await quest3DailyMetrics(db, day);
    assert.equal(result.grossWages, 30000); assert.equal(result.sinks, 1000);
    assert.equal(result.tutorial.enrolled, 1); assert.equal(result.tutorial.skippedSteps.length, 2);
    assert.equal(result.stamps[0].stamps, 1);
    assert.equal(JSON.stringify(result).includes(account), false);
    assert.equal(result.tutorial.completedIn20To30Minutes, null);
    await assert.rejects(quest3DailyMetrics(db, '2026-02-31'));
    await assert.rejects(quest3DailyMetrics(db, "2026-01-01' OR true"));
    const now = Date.UTC(2026,9,24);
    await db.query("INSERT INTO economy_daily(day,job_id,flow,source,transactions,total_amount) VALUES('2025-01-01','none','grant','test',1,1)");
    await purgeQuest3Metrics(db, now);
    assert.equal(await db.one("SELECT 1 FROM economy_daily WHERE day='2025-01-01'"), null);
  } finally { await db.close(); }
});

test('D3-11: route requires admin auth and purge uses managed six-hour timer', () => {
  let route, options, startup, timer;
  register({ db: {}, provide() {}, admin: { get(path, handler, opts) { route = path; options = opts; } },
    bus: { on(name, fn) { assert.equal(name, 'start'); startup = fn; } },
    timers: { every(ms) { timer = ms; } } });
  assert.equal(route, '/admin/api/quest3/metrics'); assert.equal(options.auth, 'admin');
  startup(); assert.equal(timer, 21600000);
});
