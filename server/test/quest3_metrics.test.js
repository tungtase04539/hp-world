import test from 'node:test';
import { bootTestServer } from './helpers/client.mjs';
import { rawRequest } from './helpers/safety.mjs';
import assert from 'node:assert/strict';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { quest3DailyMetrics, quest3MetricsHistory, purgeQuest3Metrics, register } from '../src/api/quest3_metrics.js';

test('D3-11: dashboard exports anonymous counts and economic sums, validates dates, keeps 180 days', async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await migrate(db);
    const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await db.query(`INSERT INTO onboarding(account_id,step,skipped,history) VALUES($1,2,3,jsonb_build_array(jsonb_build_object('at',now()-interval '1 second','step',2,'skipped',3,'finished',false)))`, [account]);
    await db.query("INSERT INTO passport_stamps(account_id,landmark_id) VALUES($1,'station')", [account]);
    const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    await db.query("INSERT INTO economy_daily(day,job_id,flow,source,transactions,total_amount) VALUES($1,'shipper','income','job_gross',1,30000),($1,'shipper','expense','job_cost',1,1000)", [day]);
    const result = await quest3DailyMetrics(db, day);
    assert.equal(result.grossWages, 30000); assert.equal(result.sinks, 1000);
    assert.equal(result.tutorial.enrolled, 1); assert.equal(result.tutorial.skippedSteps.length, 2);
    assert.equal(result.stamps[0].stamps, 1);
    assert.equal(JSON.stringify(result).includes(account), false);
    assert.equal(result.tutorial.completedIn20To30Minutes, 0);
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


test('D3-14: entry and completion survive reconnect; historical days retain steps, skips and stuck state', async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await migrate(db);
    const store = createQuest3Store(db);
    const id = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await store.enterOnboarding(id);
    const entry = (await store.getState(id)).onboarding;
    await store.enterOnboarding(id);
    assert.equal(String((await store.getState(id)).onboarding.started_at), String(entry.started_at));
    assert.equal(entry.revision, 0);
    await store.saveOnboarding(id, { step: 'T1', skipped: [], finished: false, appearancePending: true, starterGranted: false });
    assert.equal((await db.one('SELECT jsonb_array_length(history)::int AS n FROM onboarding WHERE account_id=$1', [id])).n, 2);
    // A dated server history fixture crosses the Vietnam midnight boundary.
    await db.query(`UPDATE onboarding SET started_at='2026-10-20 16:50Z',completed_at='2026-10-20 17:15Z',finished=true,step=NULL,
      history='[{"at":"2026-10-20T16:50:00Z","step":0,"skipped":0,"finished":false},
        {"at":"2026-10-20T16:55:00Z","step":1,"skipped":0,"finished":false},
        {"at":"2026-10-20T17:15:00Z","step":null,"skipped":0,"finished":true}]'::jsonb WHERE account_id=$1`, [id]);
    let daily = await quest3DailyMetrics(db, '2026-10-20');
    assert.equal(daily.tutorial.enteredToday, 1);
    assert.deepEqual(daily.tutorial.steps, [{ step: 1, finished: false, players: 1, stuck: 0 }]);
    daily = await quest3DailyMetrics(db, '2026-10-21');
    assert.equal(daily.tutorial.enteredToday, 0);
    assert.equal(daily.tutorial.completedToday, 1);
    assert.equal(daily.tutorial.completedIn20To30Minutes, 1);
    const history = await quest3MetricsHistory(db, '2026-10-21', 2);
    assert.deepEqual(history.map(r => r.day), ['2026-10-20', '2026-10-21']);
    assert.equal(history[0].tutorial.steps[0].step, 1);
    await assert.rejects(quest3MetricsHistory(db, '2026-10-21', 32));
    // Skip journeys never count as a full 20?30 minute journey.
    await db.query("UPDATE onboarding SET skipped=1,history=history || '[{\"at\":\"2026-10-22T00:00:00Z\",\"step\":2,\"skipped\":1,\"finished\":false}]'::jsonb WHERE account_id=$1", [id]);
    daily = await quest3DailyMetrics(db, '2026-10-23');
    assert.equal(daily.tutorial.steps[0].stuck, 1);
    assert.equal(daily.tutorial.skippedSteps[0].players, 1);
    assert.equal(JSON.stringify(daily).includes(id), false);
    // Real store completion writes server time once, with no client timing input.
    const second = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await store.enterOnboarding(second);
    await store.saveOnboarding(second, { step: null, skipped: ['T0'], finished: true, appearancePending: true, starterGranted: true });
    const complete = (await store.getState(second)).onboarding;
    assert.ok(complete.completed_at); assert.ok(complete.started_at);
    await store.enterOnboarding(second);
    assert.equal(String((await store.getState(second)).onboarding.completed_at), String(complete.completed_at));
  } finally { await db.close(); }
});


test('D3-19: full admin router serves real aggregate history to bearer and cookie sessions only', async () => {
  const server = await bootTestServer({ TRANSPORT: 'ws' });
  try {
    const account = (await server.app.db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const store = createQuest3Store(server.app.db);
    await store.enterOnboarding(account);
    const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0,10);
    const url = server.admin + '/admin/api/quest3/metrics?day=' + day + '&days=2';
    assert.equal((await rawRequest(url)).status, 401);
    assert.equal((await rawRequest(url, {headers:{authorization:'Bearer invalid-admin-token'}})).status, 401);
    assert.equal((await rawRequest(url, {headers:{origin:'https://evil.example'}})).status, 403);
    const bearer = {authorization:'Bearer ' + server.config.secrets.adminToken};
    const result = await rawRequest(url, {headers:bearer});
    assert.equal(result.status,200);assert.equal(result.json.history.length,2);
    assert.equal(result.json.history[1].tutorial.enteredToday,1);
    assert.equal(result.json.history[1].tutorial.steps.find(s=>s.step===0).players,1);
    assert.equal(result.text.includes(account),false,'no account identifiers in aggregate output');
    const login = await rawRequest(server.admin + '/admin/api/login', {method:'POST',headers:{'content-type':'application/json'},body:{token:server.config.secrets.adminToken}});
    assert.equal(login.status,200);
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    const session = await rawRequest(url,{headers:{cookie}});
    assert.equal(session.status,200);assert.deepEqual(session.json,result.json);
    assert.equal((await rawRequest(url.replace('days=2','days=32'),{headers:{cookie}})).status,400);
    assert.equal((await rawRequest(url.replace(day,'2026-02-31'),{headers:bearer})).status,400);
    assert.equal((await rawRequest(server.admin+'/admin/api/quest3/metrics',{headers:bearer})).status,200);
  } finally { await server.app.stop(); }
});
