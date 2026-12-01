import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate, MIGRATIONS_DIR } from '../src/db/migrate.js';
import { createNeeds, subscribeNeedsDrinks } from '../src/game/needs.js';
import { createDailyCosts } from '../src/game/v2/daily_costs.js';
import { register, loadNeedsTables, needsSessionSnapshot } from '../src/api/needs.js';
import { register as registerV2 } from '../src/game/v2/registry.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { createRouter } from '../src/http/router.js';
import { createLife } from '../src/game/life.js';
import { LIFE_POINTS, DRINKS } from '../../js/shared/life.js';
import { GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { NEEDS_POLICY } from '../../js/shared/v2/needs/daily_costs.js';
const tables = loadNeedsTables();

async function database(t) {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db); return db;
}
async function account(db, money = 1000000) {
  const id = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,$3,1)", [id, `seed:${id}`, money]);
  return id;
}
function fakeApp(db, id) {
  let clock = Date.parse('2026-11-05T03:00:00Z');
  const stops = [], timers = [], services = new Map(), pushes = [];
  const session = { state: 'active', conn: {}, lastActiveMs: clock, lastAcceptT: clock, entity: { mode: 0, spd: 0 } };
  const eligibility = { canPlay: true, dailyLimitReached: false, age: '18+' };
  services.set('sessions', { byAccount: new Map([[id, session]]) });
  services.set('auth', { verifyAccess: async token => { if (token !== 'good') throw Error('bad token'); return { sub: id }; } });
  services.set('quest3Authority', { context: async () => eligibility });
  services.set('playtime', { usedTodayS: async () => 0 });
  services.set('benches', { seatOf: s => s?.bench ? { i: 0 } : null });
  const app = { db, config: { v2: { enabled: true } }, http: createRouter(), nowMs: () => clock,
    get: key => { if (!services.has(key)) throw Error('missing service ' + key); return services.get(key); },
    has: key => services.has(key), provide: (key, value) => services.set(key, value), onStop: fn => stops.push(fn),
    timers: { every(ms, name, fn) { const timer = { ms, name, fn, active: true }; timers.push(timer); return () => { timer.active = false; }; } },
  };
  const request = async (body = { action: 'state' }, token = 'good') => {
    let response; const res = { sent: false, send(status, headers, raw) { this.sent = true; response = { status, body: JSON.parse(raw) }; } };
    await app.http.handle({ method: 'POST', path: '/v1/v2/needs', headers: token ? { authorization: `Bearer ${token}` } : {}, body: async () => Buffer.from(JSON.stringify(body)) }, res);
    return response;
  };
  return { app, session, eligibility, services, timers, pushes, request, now: () => clock,
    advance(ms) { clock += ms; }, async stop() { for (const fn of stops.reverse()) await fn(); } };
}

for (const schema of ['public', 'game']) test(`G10 migration 225: ${schema}, rerun, v2-only, cascade, RLS and economy isolation`, async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' }); t.after(() => db.close());
  if (schema === 'game') { await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;'); db.schema = 'game'; }
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'g10-migrations-')); t.after(() => fs.rmSync(base, { recursive: true }));
  for (const file of fs.readdirSync(MIGRATIONS_DIR)) if (/^\d{3}_.*\.sql$/.test(file) && Number(file.slice(0, 3)) < 225) fs.copyFileSync(path.join(MIGRATIONS_DIR, file), path.join(base, file));
  await migrate(db, { dir: base });
  const names = async () => (await db.query('SELECT tablename FROM pg_tables WHERE schemaname=$1 ORDER BY tablename', [schema])).rows.map(r => r.tablename);
  const old = await names(); const first = await migrate(db);
  assert.ok(first.current >= 225); assert.ok(first.applied.includes('225_needs.sql')); assert.deepEqual((await migrate(db)).applied, []);
  const final = await names(), added = final.filter(n => !old.includes(n) && n.startsWith('v2_needs'));
  assert.deepEqual(added, ['v2_needs', 'v2_needs_cost_days', 'v2_needs_receipts']);
  assert.deepEqual(final.filter(n => n.startsWith('economy_')), old.filter(n => n.startsWith('economy_')));
  const sql = fs.readFileSync(new URL('../src/db/migrations/225_needs.sql', import.meta.url), 'utf8');
  for (const match of sql.matchAll(/ALTER TABLE\s+(\w+)/g)) assert.ok(added.includes(match[1]));
  const id = await account(db);
  const needs = createNeeds({ db, tables, now: () => 100000, context: () => ({}) });
  await needs.state(id); await db.tx(q => needs.consumeTx(q, id, { kind: 'drink', id: 'tea', key: 'tea' }));
  await createDailyCosts({ db, tables, now: () => 100000, playtime: { usedTodayS: () => 600 } }).run(id);
  const security = (await db.query('SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class WHERE relname=ANY($1)', [added])).rows;
  for (const r of security) { assert.equal(r.relrowsecurity, true); assert.equal(r.relforcerowsecurity, schema === 'game'); }
  assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_constraint WHERE contype='f' AND conrelid IN ('v2_needs'::regclass,'v2_needs_receipts'::regclass,'v2_needs_cost_days'::regclass) AND confdeltype<>'c'")).n, 0);
  await db.query('DELETE FROM accounts WHERE id=$1', [id]);
  for (const name of added) assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${name}`)).n, 0);
});

test('G10 disabled: POST is 404; no service, timer, subscription or database access', async () => {
  const old = process.env.V2_ENABLED; delete process.env.V2_ENABLED;
  try {
    const f = fakeApp(null, 'unused'); f.app.config = {};
    for (const name of ['get', 'provide', 'onStop']) f.app[name] = () => assert.fail('disabled ' + name);
    f.app.timers.every = () => assert.fail('disabled timer');
    assert.equal(register(f.app), undefined); assert.equal((await f.request()).status, 404);
    assert.equal(f.timers.length, 0);
  } finally { if (old === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = old; }
});

test('G10 API: auth, eligibility, exact keys, bench authority, rate limit and RAM-only timer', async t => {
  const db = await database(t), id = await account(db), f = fakeApp(db, id); t.after(() => f.stop());
  await registerV2(f.app, { send() {} });
  const registered = register(f.app, { tables, now: f.now, pushStats: (...p) => f.pushes.push(p) });
  assert.equal((await f.request(undefined, '')).status, 401); assert.equal((await f.request(undefined, 'bad')).status, 401);
  f.eligibility.canPlay = false; assert.equal((await f.request()).status, 403); f.eligibility.canPlay = true;
  f.eligibility.dailyLimitReached = true; assert.equal((await f.request()).status, 403); f.eligibility.dailyLimitReached = false;
  f.eligibility.age = '12-15'; assert.equal((await f.request()).status, 403); f.eligibility.age = '16-17';
  for (const body of [{ action: 'food' }, { action: 'state', hunger: 100 }, { action: 'bench_rest', duration: 180 }, { action: 'sleep' }, []]) assert.equal((await f.request(body)).status, 400);
  assert.equal((await f.request({ action: 'bench_rest' })).status, 409);
  f.advance(10000); f.session.bench = { i: 0 };
  const seated = await f.request({ action: 'bench_rest' }); assert.equal(seated.status, 200);
  assert.deepEqual(Object.keys(seated.body).sort(), ['buffUntil', 'bungNo', 'effects', 'serverNow', 'suc']);
  assert.deepEqual(Object.keys(seated.body.effects).sort(), ['canRun', 'heavyTaskMul', 'moveMul']);
  const queries = { query: db.query, one: db.one, tx: db.tx, exec: db.exec };
  for (const key of Object.keys(queries)) db[key] = () => assert.fail('database in timer: ' + key);
  try {
    for (const timer of f.timers) for (let n = 0; n < 20; n++) { f.advance(1000); timer.fn(); }
    f.services.get('sessions').byAccount.clear(); for (const timer of f.timers) timer.fn();
  } finally { Object.assign(db, queries); }
  f.services.get('sessions').byAccount.set(id, f.session);
  const statuses = []; for (let n = 0; n < 14; n++) statuses.push((await f.request()).status);
  assert.ok(statuses.includes(429)); assert.ok(statuses.includes(200));
  assert.equal(f.timers.length, 1); assert.ok(registered.needs); assert.ok(needsSessionSnapshot(f.app, id).bench);
});

test('G10 life drink bus: one committed debit, one needs receipt; replay/rollback and subscriber cleanup', async t => {
  const db = await database(t), id = await account(db), f = fakeApp(db, id); t.after(() => f.stop());
  await registerV2(f.app, { send() {} }); const { needs, drinks } = register(f.app, { tables, now: f.now });
  await needs.state(id); await db.query('UPDATE v2_needs SET energy=0 WHERE account_id=$1', [id]);
  const point = LIFE_POINTS.find(p => p.kind === 'cafe');
  const life = createLife({ db, now: f.now, position: () => ({ ...point, mode: 0 }) });
  await life.command(id, { action: 'join', point: point.id, requestId: 'join_test' });
  const command = { action: 'drink', point: point.id, item: 'tea', requestId: 'drink_test' };
  const first = await life.command(id, command); await drinks.drain();
  assert.deepEqual(await life.command(id, command), JSON.parse(JSON.stringify(first))); await drinks.drain();
  assert.equal((await needs.state(id)).suc, tables.needs.teaEnergy);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='life_drink'")).n, 1);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_needs_receipts')).n, 1);
  assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id])).balance, 1000000 - DRINKS.find(d => d.id === 'tea').price);
  await assert.rejects(db.tx(async q => { await needs.consumeTx(q, id, { kind: 'drink', id: 'tea', key: 'rollback' }); throw Error('rollback'); }), /rollback/);
  assert.equal((await needs.state(id)).suc, tables.needs.teaEnergy);
  const bus = createV2Bus(), link = subscribeNeedsDrinks({ bus, needs, db }); assert.equal(bus.size(), 1); link.stop(); assert.equal(bus.size(), 0);
});

test('G10 injected STATS: owner only, throttle, both threshold directions, zero and buff start/end', async t => {
  const db = await database(t), id = await account(db); let at = 1000000; const pushes = [];
  const needs = createNeeds({ db, tables, now: () => at, context: () => ({}), pushStats: (accountId, values) => pushes.push({ accountId, values, at }) });
  await needs.state(id); assert.equal(pushes.length, 1);
  await db.query('UPDATE v2_needs SET hunger=80,energy=80 WHERE account_id=$1', [id]); at += 1000; await needs.state(id);
  assert.equal(pushes.length, 1); at += NEEDS_POLICY.pushEveryMs; await needs.state(id); assert.equal(pushes.length, 2);
  for (const column of ['hunger', 'energy']) {
    await db.query(`UPDATE v2_needs SET ${column}=29 WHERE account_id=$1`, [id]); at++; await needs.state(id);
    let count = pushes.length;
    await db.query(`UPDATE v2_needs SET ${column}=0 WHERE account_id=$1`, [id]); at++; await needs.state(id); assert.equal(pushes.length, count + 1);
    await db.query(`UPDATE v2_needs SET ${column}=40 WHERE account_id=$1`, [id]); at++; await needs.state(id); assert.equal(pushes.length, count + 2);
  }
  let count = pushes.length;
  await db.tx(q => needs.consumeTx(q, id, { kind: 'food', id: 'banh_da_cua', tasty: true, key: 'buff' })); await needs.state(id);
  assert.equal(pushes.length, count + 1);
  // Force the last ordinary push shortly before expiry; expiry still bypasses throttle.
  at += GAME_DAY_S * 1000 / 24 - 1000; await needs.state(id); count = pushes.length;
  at += 1000; await needs.state(id); assert.equal(pushes.length, count + 1);
  assert.ok(pushes.every(p => p.accountId === id));
  assert.ok(pushes.every(p => Object.keys(p.values).sort().join(',') === 'hunger,rate,stamina'));
  assert.ok(pushes.every(p => Number.isFinite(p.values.hunger) && Number.isFinite(p.values.stamina)));
  at += NEEDS_POLICY.pushEveryMs;
  await db.query('UPDATE v2_needs SET hunger=$2,evaluated_ms=$3 WHERE account_id=$1', [id, tables.needs.lowThreshold + .001, at]);
  await needs.state(id); count = pushes.length;
  at++; await db.query('UPDATE v2_needs SET hunger=$2,evaluated_ms=$3 WHERE account_id=$1', [id, tables.needs.lowThreshold - .001, at]);
  await needs.state(id); assert.equal(pushes.length, count + 1, 'fractional threshold must bypass throttle before u8 packing');
});

test('G10 daily runner: durable ledger restart receipts and atomic source fallback', async t => {
  const db = await database(t), id = await account(db, 20000), opts = { db, tables, now: () => Date.parse('2026-11-05T03:00:00Z'), playtime: { usedTodayS: () => 600 } };
  let shorts = 0;
  const make = () => {
    const runner = createDailyCosts(opts);
    runner.registerSource('home', { holdings: () => [{ ref: `${id}:home`, id: 'apartment', hold: 'rent' }], onShort: async (q, accountId) => {
      shorts++; await q.query("INSERT INTO v2_account(account_id,flags) VALUES($1,'{\"fallback\":true}') ON CONFLICT(account_id) DO UPDATE SET flags=EXCLUDED.flags", [accountId]);
    } });
    runner.registerSource('place', { holdings: () => [{ ref: `${id}:cart`, id: 'cart', hold: 'buy', open: true }], onShort: () => assert.fail('cart is affordable') });
    return runner;
  };
  await Promise.all([make().run(id), make().run(id)]); await make().run(id);
  assert.equal(shorts, 1); assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='v2_daily_cost'")).n, 1);
  assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id])).balance, 15000);
  assert.equal((await db.one('SELECT flags FROM v2_account WHERE account_id=$1', [id])).flags.fallback, true);
});

test('G10 owner10: 48 game hours at zero preserve durable wallet/items and the live session', async t => {
  const db = await database(t), id = await account(db, 42000); let at = 1000000;
  const session = { age: '16-17', online: true, lastActiveMs: at, jobIdleMs: 0, vehicle: 0, speed: 0, conn: { active: true } };
  await db.query("INSERT INTO economy_items(account_id,item_id) VALUES($1,'fixture_coat')", [id]);
  const opts = { db, tables, now: () => at };
  const dailyCosts = createDailyCosts({ ...opts, playtime: { usedTodayS: () => 600 } });
  const needs = createNeeds({ ...opts, dailyCosts, context: () => session });
  await needs.state(id); await db.query('UPDATE v2_needs SET hunger=0,energy=0 WHERE account_id=$1', [id]);
  const wallet = await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1', [id]);
  const items = await db.query('SELECT * FROM economy_items WHERE account_id=$1', [id]);
  const live = structuredClone(session);
  at += 2 * GAME_DAY_S * 1000;
  const state = await needs.state(id);
  assert.equal(state.bungNo, 0); assert.equal(state.suc, 0); assert.equal(state.effects.canRun, false);
  assert.deepEqual((await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1', [id])).rows, wallet.rows);
  assert.deepEqual((await db.query('SELECT * FROM economy_items WHERE account_id=$1', [id])).rows, items.rows);
  assert.deepEqual(session, live); assert.equal(await needs.qualityMul(id), 1);
});

test('G10 injected STATS: async publication serializes per owner and retries a failed urgent crossing', async t => {
  const db = await database(t), id = await account(db), other = await account(db);
  let at = 1000000, release, enter, failNext = false;
  const gate = new Promise(resolve => { release = resolve; });
  const entered = new Promise(resolve => { enter = resolve; });
  const calls = [];
  const needs = createNeeds({ db, tables, now: () => at, context: () => null,
    async pushStats(accountId, values) {
      calls.push({ accountId, values });
      if (calls.length === 1) { enter(); await gate; }
      if (failNext) { failNext = false; throw Error('transport unavailable'); }
    },
  });
  const first = needs.state(id); await entered;
  const second = needs.state(id);
  // A separate owner remains independent of the blocked callback. PGlite's
  // serial transaction queue also puts its read after the second owner's read.
  await needs.state(other);
  release(); await Promise.all([first, second]);
  assert.equal(calls.filter(c => c.accountId === id).length, 1, 'concurrent reads must share the throttle');
  assert.equal(calls.filter(c => c.accountId === other).length, 1);
  at++;
  await db.query('UPDATE v2_needs SET hunger=0 WHERE account_id=$1', [id]);
  failNext = true; await needs.state(id);
  assert.equal(calls.filter(c => c.accountId === id).length, 2);
  await needs.state(id);
  assert.equal(calls.filter(c => c.accountId === id).length, 3, 'failed urgent push retries without waiting ten seconds');
  await needs.state(id);
  assert.equal(calls.filter(c => c.accountId === id).length, 3);
});
