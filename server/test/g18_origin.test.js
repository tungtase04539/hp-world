import { createOrigin, registerOrigin, loadOriginTables, v2On } from '../src/game/origin.js';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createQuest3Engine, loadQuest3Content } from '../src/game/quest3_engine.js';
import { tutorialTransition, STARTER_ITEMS } from '../../js/shared/quest3.js';
import { createTalents } from '../src/game/talent/core.js';
import { createTalentBridge } from '../src/game/talent/bridge.js';
import { createRouter } from '../src/http/router.js';
import { createServices } from '../src/app.js';
import { createV2Bus } from '../src/game/v2/bus.js';
fs.readFileSync(new URL('../src/db/migrations/231_origin_story.sql', import.meta.url), 'utf8');

const ctx = { canPlay: true, age: 18, gameHour: 10, position: { x: 0, z: 0 } };
const tables = await loadOriginTables();
const account = async db => (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
function evidence(name, value) {
  if (!process.env.G18_EVIDENCE_DIR) return;
  fs.mkdirSync(process.env.G18_EVIDENCE_DIR, { recursive: true });
  fs.writeFileSync(path.join(process.env.G18_EVIDENCE_DIR, `${name}.json.gz`), gzipSync(JSON.stringify(value)));
}
async function dump(db) {
  const names = (await db.query("SELECT schemaname,tablename FROM pg_tables WHERE schemaname IN ('public','game') AND tablename NOT LIKE 'v2_%' ORDER BY schemaname,tablename")).rows;
  const result = {};
  for (const { schemaname, tablename } of names) {
    result[`${schemaname}.${tablename}`] = (await db.query(`SELECT to_jsonb(t) AS row FROM "${schemaname}"."${tablename}" t ORDER BY to_jsonb(t)::text`)).rows.map(row => row.row);
  }
  return result;
}

for (const schema of ['public', 'game']) test(`G18 origin migration: ${schema}, rerun, own tables, constraints, RLS and cascade`, async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  if (schema === 'game') {
    await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');
    db.schema = 'game';
  }
  const first = await migrate(db);
  assert.ok(first.applied.includes('231_origin_story.sql'));
  assert.deepEqual((await migrate(db)).applied, []);
  const security = (await db.query("SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=$1 AND relname IN ('v2_origin','v2_origin_days') ORDER BY relname", [schema])).rows;
  assert.deepEqual(security.map(row => row.relname), ['v2_origin', 'v2_origin_days']);
  for (const row of security) { assert.equal(row.relrowsecurity, true); assert.equal(row.relforcerowsecurity, schema === 'game'); }
  const id = await account(db);
  for (const origin of tables.origins.rows) {
    await db.query(`INSERT INTO v2_origin(account_id,origin,chosen_at,legacy_account,base_used_s,items) VALUES($1,$2,now(),false,0,'[]')
      ON CONFLICT(account_id) DO UPDATE SET origin=EXCLUDED.origin`, [id, origin.id]);
  }
  for (const sql of ["origin='unknown'", 'base_used_s=-1', 'revision=-1', "items='{}'"]) await assert.rejects(db.query(`UPDATE v2_origin SET ${sql} WHERE account_id=$1`, [id]), /check constraint/);
  await db.query("INSERT INTO v2_origin_days VALUES($1,'2026-11-05',10)", [id]);
  await assert.rejects(db.query("UPDATE v2_origin_days SET seconds=-1 WHERE account_id=$1", [id]), /check constraint/);
  const fks = (await db.query("SELECT confdeltype FROM pg_constraint WHERE contype='f' AND conrelid IN ('v2_origin'::regclass,'v2_origin_days'::regclass)")).rows;
  assert.equal(fks.length, 2); assert.ok(fks.every(row => row.confdeltype === 'c'));
  if (schema === 'game') {
    assert.equal((await db.query("SELECT policyname FROM pg_policies WHERE schemaname='game' AND tablename IN ('v2_origin','v2_origin_days') AND policyname='server_only'")).rows.length, 2);
  }
  await db.query('DELETE FROM accounts WHERE id=$1', [id]);
  for (const name of ['v2_origin', 'v2_origin_days']) assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${name}`)).n, 0);
});

test('G18 origin choice: eight concurrent requests, unchanged legacy rows, tutorial replacement and no money grant', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db);
  const store = createQuest3Store(db);
  const service = createOrigin({ db, tables });
  const newId = await account(db);
  assert.deepEqual(await service.state(newId), { origin: null, legacyAccount: false, mentor: null, items: [], bonus: { groups: [], remainingS: 0, active: false } });
  await store.grantStartMoney(newId);
  const beforeNew = await dump(db);
  const second = createOrigin({ db, tables });
  const replies = await Promise.all(Array.from({ length: 8 }, (_, reqId) => (reqId % 2 ? second : service).choose(newId, { origin: 'dan_chai', reqId }, ctx)));
  assert.equal(replies.filter(reply => !reply.replay).length, 1);
  assert.equal(replies.filter(reply => reply.replay).length, 7);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_origin WHERE account_id=$1', [newId])).n, 1);
  assert.equal((await db.one('SELECT origin FROM v2_account WHERE account_id=$1', [newId])).origin, 'dan_chai');
  const chosen = await db.one('SELECT * FROM v2_origin WHERE account_id=$1', [newId]);
  assert.equal(chosen.legacy_account, false);
  assert.equal(chosen.items.find(item => item.id === 'origin.bait').count, 10);
  assert.deepEqual(replies[0].items, ['origin.bamboo_rod', 'origin.bait']);
  assert.equal((await store.getState(newId)).onboarding.finished, true);
  assert.deepEqual((await store.getState(newId)).entitlements.map(row => row.item_id).sort(), [...STARTER_ITEMS].sort());
  const afterNew = await dump(db);
  assert.deepEqual(afterNew['public.wallet_ledger'], beforeNew['public.wallet_ledger']);
  assert.equal((await store.getState(newId)).wallet.balance, 150000);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='start_money'", [newId])).n, 1);
  await assert.rejects(service.choose(newId, { origin: 'sinh_vien', reqId: 9 }, ctx), { status: 409, code: 'already_chosen' });
  assert.equal((await service.choose(newId, { origin: 'dan_chai', reqId: 65535 }, ctx)).replay, true);
  assert.deepEqual(await dump(db), afterNew);
  evidence('origin_new', { before: beforeNew, after: afterNew });

  const oldId = await account(db);
  await store.grantStartMoney(oldId);
  await store.saveOnboarding(oldId, tutorialTransition({ step: 'T0', skipped: [], finished: false, starterGranted: false, appearancePending: false }, { type: 'skipAll' }).state);
  await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'shipper',1500,6)", [oldId]);
  const talents = createTalents({ db, authority: { verifyFact: async () => true } });
  db.talentHooks = createTalentBridge({ db, talents });
  const q = (await loadQuest3Content()).main.quests.find(q => q.id === 'story.2.3');
  await store.saveProgress(oldId, { questId: q.id, version: q.version, status: 'done', stepId: null, counters: {}, choices: { definition: q }, eventIds: [] });
  await store.claimQuest(oldId, q.id, { expectedRevision: 1 });
  const milestone = await db.one("SELECT * FROM game.talent_unlocks WHERE account_id=$1 AND milestone_id='story.2.3.claimed'", [oldId]);
  assert.ok(milestone);
  const beforeOld = await dump(db);
  const oldReply = await service.choose(oldId, { origin: 'van_phong', reqId: 1 }, ctx);
  assert.equal(oldReply.legacyAccount, true);
  const afterOld = await dump(db);
  assert.deepEqual(afterOld, beforeOld); // EVERY non-v2 table, both schemas.
  evidence('origin_existing', { before: beforeOld, after: afterOld });

  const unfinished = await account(db);
  await store.saveOnboarding(unfinished, tutorialTransition({ step: 'T0', skipped: [], finished: false, starterGranted: false, appearancePending: false }, { type: 'skipAll' }).state);
  await db.query('UPDATE onboarding SET finished=false,step=7 WHERE account_id=$1', [unfinished]);
  const beforePartial = await dump(db);
  await service.choose(unfinished, { origin: 'tai_xe', reqId: 1 }, ctx);
  const afterPartial = await dump(db);
  const changed = Object.keys(beforePartial).filter(key => JSON.stringify(beforePartial[key]) !== JSON.stringify(afterPartial[key]));
  // Base's onboarding trigger necessarily increments this technical cache stamp.
  assert.deepEqual(changed, ['public.accounts', 'public.onboarding']);
  for (const row of afterPartial['public.accounts']) if (row.id === unfinished) row.quest_cache_version--;
  assert.deepEqual(afterPartial['public.accounts'], beforePartial['public.accounts']);
  evidence('origin_unfinished', { before: beforePartial, after: await dump(db), changed });
});

test('G18 origin bonus: choice-relative seconds across VN midnight, idempotent roll and permanent expiry after purge', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db);
  const id = await account(db);
  let time = Date.UTC(2026, 10, 5, 16, 59), used = 7200;
  const svc = createOrigin({ db, tables, playtime: { usedTodayS: async () => used }, now: () => time });
  await db.query("INSERT INTO playtime_daily VALUES($1,'2026-11-05',7200)", [id]);
  await svc.choose(id, { origin: 'sinh_vien', reqId: 1 }, ctx);
  assert.equal((await svc.state(id)).bonus.remainingS, 36000);
  await db.query('UPDATE playtime_daily SET seconds=25200 WHERE account_id=$1', [id]);
  time += 60000; used = 17999;
  assert.equal(await svc.originBonus(id, 'chup_anh'), true);
  assert.equal((await svc.state(id)).bonus.remainingS, 1);
  assert.equal(await svc.originBonus(id, 'boc_xep'), false);
  const rolled = (await db.query('SELECT * FROM v2_origin_days WHERE account_id=$1', [id])).rows;
  assert.equal(rolled.length, 1); assert.equal(rolled[0].seconds, 18000);
  await svc.rollDays(); await svc.originBonus(id, 'chup_anh');
  assert.deepEqual((await db.query('SELECT * FROM v2_origin_days WHERE account_id=$1', [id])).rows, rolled);
  used++;
  assert.equal(await svc.originBonus(id, 'chup_anh'), false);
  const expired = await db.one('SELECT bonus_expired_at,revision FROM v2_origin WHERE account_id=$1', [id]);
  assert.ok(expired.bonus_expired_at); assert.equal(expired.revision, 1);
  await db.query('DELETE FROM playtime_daily WHERE account_id=$1', [id]);
  time += 40 * 86400000; used = 0;
  assert.equal(await svc.originBonus(id, 'chup_anh'), false);
  assert.equal((await svc.state(id)).bonus.remainingS, 0);
  assert.deepEqual(await db.one('SELECT bonus_expired_at,revision FROM v2_origin WHERE account_id=$1', [id]), expired);
  evidence('origin_bonus', { rolled, expired, afterPurge: await svc.state(id) });
  const waitingId = await account(db);
  time = Date.UTC(2026, 10, 5, 16, 59, 59); used = 7200;
  let moveDay = true;
  const waiting = createOrigin({ db: { ...db, tx(fn) {
    if (moveDay) { moveDay = false; time += 2000; used = 0; }
    return db.tx(fn);
  } }, tables, playtime: { usedTodayS: async () => used }, now: () => time });
  await waiting.choose(waitingId, { origin: 'sinh_vien', reqId: 0 }, ctx);
  assert.equal((await db.one('SELECT base_used_s FROM v2_origin WHERE account_id=$1', [waitingId])).base_used_s, 0);
  assert.equal((await waiting.state(waitingId)).bonus.remainingS, 36000);
  await db.query("INSERT INTO playtime_daily VALUES($1,'2026-11-06',500)", [waitingId]);
  await db.query("UPDATE accounts SET status='banned' WHERE id=$1", [waitingId]);
  time += 86400000;
  await waiting.rollDays();
  assert.equal((await db.one('SELECT seconds FROM v2_origin_days WHERE account_id=$1', [waitingId])).seconds, 500);
});

test('G18 legacy story.2.3 still claims its original talent milestone through the final engine', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db);
  const id = await account(db), store = createQuest3Store(db), content = await loadQuest3Content();
  const talents = createTalents({ db, authority: { verifyFact: async () => true } });
  db.talentHooks = createTalentBridge({ db, talents });
  const engine = createQuest3Engine({ db, store, content, config: { enabled: true } });
  t.after(() => engine.close());
  const q = content.main.quests.find(q => q.id === 'story.2.3');
  await store.saveProgress(id, { questId: q.id, version: q.version, status: 'done', stepId: null, counters: {}, choices: { definition: q }, eventIds: [] });
  const s = await engine.state(id, ctx);
  await engine.command(id, { reqId: 1, kind: 'claim', targetId: q.id, sessionRevision: s.revision }, ctx);
  assert.ok(await db.one("SELECT * FROM game.talent_unlocks WHERE account_id=$1 AND milestone_id='story.2.3.claimed' AND source_id='quest3:story.2.3:once'", [id]));
});

test('G18 origin HTTP: exact 200/400/404/409 shapes, auth/age guards and lazy bus lifecycle', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db);
  const id = await account(db), stops = [], timers = [], warnings = [];
  const http = createRouter({ allowNoOrigin: true });
  const app = { ...createServices(), db, config: { v2: { enabled: true }, quest3: { enabled: true } }, http,
    timers: { after(ms, fn) { const row = { ms, fn }; timers.push(row); return () => { row.cancelled = true; }; },
      every(ms, name, fn) { const row = { ms, name, fn }; timers.push(row); return () => { row.cancelled = true; }; } },
    log: { warn: msg => warnings.push(msg) }, onStop: fn => stops.push(fn) };
  app.provide('auth', { verifyAccess: async token => token === 'good' ? { sub: id } : Promise.reject(Error('SQL private')) });
  let context = ctx;
  app.provide('quest3Authority', { context: async () => context });
  await registerOrigin(app); await registerOrigin(app);
  assert.equal(timers.length, 2);
  const bus = createV2Bus(); app.provide('v2bus', bus);
  async function request(method, path, body, token = 'good', router = http) {
    let result;
    await router.handle({ method, path, headers: { authorization: token ? `Bearer ${token}` : '' }, body: async () => Buffer.from(JSON.stringify(body ?? {})) },
      { send(status, _headers, payload) { result = { status, body: JSON.parse(payload) }; } });
    return result;
  }
  const empty = await request('GET', '/v1/origin');
  assert.deepEqual(empty, { status: 200, body: { origin: null, legacyAccount: false, mentor: null, items: [], bonus: { groups: [], remainingS: 0, active: false } } });
  assert.equal(bus.size(), 5);
  await app.get('v2origin').state(id); assert.equal(bus.size(), 5);
  for (const body of [{}, { origin: 'unknown', reqId: 1 }, { origin: 'tai_xe', reqId: -1 }, { origin: 'tai_xe', reqId: 65536 }, { origin: 'tai_xe', reqId: 1.5 }, { origin: 'tai_xe', reqId: '1' }, { origin: 'tai_xe', reqId: 1, extra: true }, null, []]) {
    assert.deepEqual(await request('POST', '/v1/origin/choose', body), { status: 400, body: { error: 'bad_request' } });
  }
  const chosen = await request('POST', '/v1/origin/choose', { origin: 'tai_xe', reqId: 0 });
  assert.equal(chosen.status, 200); assert.equal(chosen.body.origin, 'tai_xe'); assert.equal(chosen.body.mentor, 'n44_chu_lam');
  assert.deepEqual((await request('GET', '/v1/origin')).body, chosen.body);
  assert.deepEqual(await request('POST', '/v1/origin/choose', { origin: 'tai_xe', reqId: 65535 }), { status: 200, body: { ...chosen.body, replay: true } });
  assert.deepEqual(await request('POST', '/v1/origin/choose', { origin: 'bep_que', reqId: 1 }), { status: 409, body: { error: 'already_chosen' } });
  assert.deepEqual(await request('GET', '/v1/origin', null, ''), { status: 401, body: { error: 'unauthorized' } });
  assert.deepEqual(await request('GET', '/v1/origin', null, 'bad'), { status: 401, body: { error: 'unauthorized' } });
  context = { ...ctx, canPlay: false }; assert.equal((await request('GET', '/v1/origin')).status, 403);
  context = { ...ctx, dailyLimitReached: true };
  assert.deepEqual((await request('GET', '/v1/origin')).body, chosen.body);
  assert.equal((await request('POST', '/v1/origin/choose', { origin: 'tai_xe', reqId: 65535 })).status, 403);
  context = ctx;
  await db.query("UPDATE accounts SET age_band='u12' WHERE id=$1", [id]);
  assert.equal((await request('GET', '/v1/origin')).status, 403);
  await db.query("UPDATE accounts SET age_band='18+',status='banned' WHERE id=$1", [id]);
  assert.equal((await request('GET', '/v1/origin')).status, 401);
  const disabled = createRouter();
  await registerOrigin({ config: { v2: { enabled: false } }, http: disabled });
  assert.equal((await request('GET', '/v1/origin', null, 'good', disabled)).status, 404);
  assert.equal((await request('POST', '/v1/origin/choose', {}, 'good', disabled)).status, 404);
  for (const stop of stops.reverse()) stop();
  assert.equal(bus.size(), 0); assert.ok(timers.every(row => row.cancelled));
  const prior = process.env.V2_ENABLED;
  try { process.env.V2_ENABLED = 'true'; assert.equal(v2On({ config: {} }), true); assert.equal(v2On({ config: { v2: { enabled: false } } }), false); }
  finally { if (prior === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = prior; }
  assert.deepEqual(warnings, []);
});
