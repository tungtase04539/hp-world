import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices} from '../src/app.js';
import {createAuth} from '../src/api/auth.js';
import {createChat} from '../src/chat/index.js';
import {createRouter} from '../src/http/router.js';
import {createSo, loadSoCatalog} from '../src/game/so.js';
import {createPlaytime} from '../src/game/playtime.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {register} from '../src/game/v2/features/rare_items.js';
import {nullLogger} from '../src/log.js';
import {bootTestServer, getJson, testConfig} from './helpers/client.mjs';
import {Client, joinTicket} from './core_util.mjs';
import {whenI1Ready} from '../src/game/v2/integration/server.js';
import {S2C} from '../../js/shared/protocol.js';
import {vnDayKey} from '../../js/shared/safety.js';
import {RARE_ITEM_IDS, RARE_ITEM_SOURCES} from '../../js/shared/v2/collectibles/ids.js';

const path = '/v1/rare_items/sync';
const catalog = loadSoCatalog();
const entryId = RARE_ITEM_IDS.find(id => RARE_ITEM_SOURCES[id].job === 'giao_hang');
const allowed = () => ({canPlay: true, dailyLimitReached: false});
let db;
before(async () => {
  db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  await migrate(db);
});
after(async () => { await db?.close(); });

async function seedAccount(database = db, age = '18+') {
  return (await database.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id', [age])).id;
}
async function seedEvidence(database, id, at, jobId = 'giao_hang') {
  const taskId = 'j4:' + randomUUID();
  await database.query(`INSERT INTO v2_jobs4_task
    (account_id,task_id,job_id,rank,seed,task,status,valid,wage,finished_at,expires_at,min_duration_s)
    VALUES($1,$2,$5,'hoc_viec','1','{}','done',true,0,$3,$4,0)`,
  [id, taskId, new Date(at), new Date(at + 60000), jobId]);
  return taskId;
}
async function snapshot(database, id) {
  const result = {};
  for (const table of ['v2_kf1_rare_receipt', 'v2_so_entry', 'v2_so_evidence', 'v2_so_reward',
    'v2_so_receipt', 'v2_so_album', 'v2_so_claim', 'v2_so_told_story', 'wallet_ledger',
    'account_entitlements', 'life2_items', 'quest_progress', 'v2_jobs4_task']) {
    result[table] = (await database.query(`SELECT to_jsonb(t) AS row FROM ${table} t
      WHERE account_id=$1 ORDER BY to_jsonb(t)::text`, [id])).rows;
  }
  return result;
}
async function fixture(t, {authority = {context: async () => allowed()}, age = '18+', chatAvailable = true, playtime = true} = {}) {
  let at = Date.UTC(2026, 10, 12, 16, 59, 59), depth = 0;
  const calls = [], events = [], stops = [], bus = createV2Bus();
  const database = {...db,
    one(sql, params) { calls.push({kind: 'one', sql, depth}); return db.one(sql, params); },
    query(sql, params) { calls.push({kind: 'query', sql, depth}); return db.query(sql, params); },
    tx(work) {
      calls.push({kind: 'tx', depth});
      return db.tx(async q => { depth++; try { return await work(q); } finally { depth--; } });
    },
  };
  const config = testConfig();
  const app = {...createServices(), db: database, config, log: nullLogger,
    nowMs: () => at, http: createRouter(), onStop: fn => stops.push(fn)};
  const auth = createAuth({config, db: database, now: () => 0});
  const chat = createChat({db: database, now: () => at});
  await chat.init();
  const so = createSo({db: database, catalog, now: () => at, bus});
  app.provide('auth', auth); app.provide('so', so);
  if (chatAvailable) app.provide('chat', chat);
  if (playtime && age !== '18+') app.provide('playtime', createPlaytime({db: database, safety: config.safety, now: () => at}));
  if (authority !== null) app.provide('quest3Authority', authority);
  const id = await seedAccount(db, age), token = await auth.issueAccess({id, kind: 'guest'});
  // Prime the real verifier, then gate tests can also expose its stale active-row cache.
  assert.equal((await auth.verifyAccess(token)).sub, id);
  for (const kind of ['v2.so.confirmed', 'v2.rare.found']) bus.on(kind, value => events.push({kind, value}));
  t.after(async () => { for (const stop of stops.reverse()) await stop(); await chat.flush(); });
  await register(app, {enabled: true, bus});
  const rare = app.get('rareItems');
  const call = async (access = token, extra = {}) => {
    let status, body;
    await app.http.handle({method: 'GET', path, headers: access == null ? {} : {authorization: 'Bearer ' + access}, ...extra},
      {send(code, _headers, raw) { status = code; body = raw ? JSON.parse(raw) : null; }});
    return {status, body};
  };
  const wake = async () => {
    assert.equal(bus.emit('v2.shift.done', {accountId: id, shiftId: 'nx313-local', jobId: 'giao_hang', quality: 1, valid: true, amount: 0}), true);
    await rare.whenIdle();
  };
  return {app, auth, chat, so, bus, rare, id, token, calls, events, call, wake,
    now: () => at, setTime: value => { at = value; }, depth: () => depth};
}

test('NX313 existing GET fails closed when authority is omitted for an active adult with committed evidence', async t => {
  const f = await fixture(t, {authority: null});
  await seedEvidence(db, f.id, f.now());
  assert.equal((await db.one('SELECT status FROM accounts WHERE id=$1', [f.id])).status, 'active');
  const before = await snapshot(db, f.id);
  const reply = await f.call();
  assert.equal(reply.status, 503, 'missing authority must deny the existing GET before a rare grant');
  assert.deepEqual(reply.body, {error: 'service_unavailable'});
  assert.deepEqual(await snapshot(db, f.id), before, 'denied GET changes neither receipts nor Sor/economy/source rows');
  await f.wake();
  assert.deepEqual(await snapshot(db, f.id), before, 'bus wake-up uses the same fail-closed callback');
  assert.deepEqual(f.events, []);
});

test('NX313 existing GET rejects a timed chat ban even when authority permits an active adult', async t => {
  const f = await fixture(t);
  await seedEvidence(db, f.id, f.now());
  await f.chat.sanction({accountId: f.id, kind: 'ban', ms: 60000});
  assert.equal(f.chat.isBanned(f.id), true);
  assert.equal((await db.one('SELECT status FROM accounts WHERE id=$1', [f.id])).status, 'active');
  const before = await snapshot(db, f.id);
  const reply = await f.call();
  assert.equal(reply.status, 403, 'timed ban must deny the existing GET before a rare grant');
  assert.deepEqual(reply.body, {error: 'banned'});
  assert.deepEqual(await snapshot(db, f.id), before);
  await f.wake();
  assert.deepEqual(await snapshot(db, f.id), before);
  assert.deepEqual(f.events, []);
});

async function denied(f, status, code, {beforeTx = true, extra = {}} = {}) {
  const before = await snapshot(db, f.id), eventCount = f.events.length;
  f.calls.length = 0;
  assert.deepEqual(await f.call(), {status, body: {error: code, ...extra}});
  await assert.rejects(f.rare.reconcile(f.id), error => {
    assert.equal(error.status, status); assert.equal(error.code, code);
    if (Object.keys(extra).length) assert.deepEqual(error.extra, extra);
    return true;
  });
  await f.wake();
  assert.deepEqual(await snapshot(db, f.id), before, 'HTTP, direct and bus refusals have no durable side effects');
  assert.equal(f.events.length, eventCount, 'refusals emit no collection or rare facts');
  if (beforeTx) assert.equal(f.calls.filter(call => call.kind === 'tx').length, 0, 'gate refuses before reconciliation opens a transaction');
}

test('NX313 missing, malformed and invalid bearer tokens remain 401 before account/service I/O', async t => {
  const f = await fixture(t, {authority: null, chatAvailable: false});
  await seedEvidence(db, f.id, f.now());
  const before = await snapshot(db, f.id);
  f.calls.length = 0;
  for (const authorization of [undefined, '', 'Basic local', 'Bearer ', 'Bearer invalid-local', 'bearer invalid-local', 'Bearer ' + 'x'.repeat(4097)]) {
    assert.deepEqual(await f.call(null, {headers: authorization === undefined ? {} : {authorization}}),
      {status: 401, body: {error: 'unauthorized'}});
  }
  assert.deepEqual(f.calls, []);
  assert.deepEqual(await snapshot(db, f.id), before);
  assert.deepEqual(f.events, []);
});

test('NX313 current account rows override a previously verified active adult token', async t => {
  for (const state of ['missing', 'deleted', 'banned']) await t.test(state, async t => {
    const f = await fixture(t);
    await seedEvidence(db, f.id, f.now());
    if (state === 'missing') await db.query('DELETE FROM accounts WHERE id=$1', [f.id]);
    else await db.query('UPDATE accounts SET status=$2 WHERE id=$1', [f.id, state]);
    assert.equal((await f.auth.verifyAccess(f.token)).sub, f.id, 'local verifier retains its ordinary active-row cache');
    await denied(f, state === 'banned' ? 403 : 401, state === 'banned' ? 'banned' : 'unauthorized');
  });
});

test('NX313 core age gate and the existing stricter rare producer both remain enforced', async t => {
  for (const age of ['u12', '12-13', '14-15', null]) await t.test(String(age), async t => {
    const f = await fixture(t, {age});
    await seedEvidence(db, f.id, f.now());
    await denied(f, 403, age === 'u12' ? 'age_blocked' : 'not_eligible', {beforeTx: age === 'u12'});
  });
  for (const age of ['12-13', '14-15', null]) await t.test('public demo ' + age, async t => {
    const f = await fixture(t, {age}); f.app.config = {...f.app.config, demo: {...f.app.config.demo, public: true}};
    await seedEvidence(db, f.id, f.now());
    await denied(f, 403, 'age_blocked');
  });
});

test('NX313 required chat, authority and minor playtime services fail closed with sanitized errors', async t => {
  const outage = () => { throw Object.assign(Error('nx313-private-infrastructure-detail'), {status: 418, code: 'private_detail', extra: {private: true}}); };
  const cases = [
    ['chat missing', {chatAvailable: false}],
    ['chat method missing', {}, 'chat', {}],
    ['chat throws', {}, 'chat', {isBanned: outage}],
    ['chat rejects', {}, 'chat', {isBanned: async () => outage()}],
    ['authority missing', {authority: null}],
    ['authority method missing', {authority: {}}],
    ['authority method not callable', {authority: {context: true}}],
    ['authority throws', {authority: {context: outage}}],
    ['authority rejects', {authority: {context: async () => outage()}}],
    ['playtime missing', {age: '16-17', playtime: false}],
    ['playtime method missing', {age: '16-17'}, 'playtime', {}],
    ['playtime throws', {age: '16-17'}, 'playtime', {blocked: outage}],
    ['playtime rejects', {age: '16-17'}, 'playtime', {blocked: async () => outage()}],
    ['playtime returns null', {age: '16-17'}, 'playtime', {blocked: async () => null}],
    ['playtime returns malformed budget', {age: '16-17'}, 'playtime', {blocked: async () => ({blocked: 'false'})}],
  ];
  for (const [name, options, service, replacement] of cases) await t.test(name, async t => {
    const f = await fixture(t, options);
    if (service) f.app.replace(service, replacement);
    await seedEvidence(db, f.id, f.now());
    await denied(f, 503, 'service_unavailable');
  });
  for (const name of ['chat', 'quest3Authority', 'playtime']) await t.test(name + ' lookup throws', async t => {
    const f = await fixture(t, {age: '16-17'}), get = f.app.get;
    f.app.get = service => service === name ? outage() : get(service);
    await seedEvidence(db, f.id, f.now());
    await denied(f, 503, 'service_unavailable');
  });
  await t.test('account read throws', async t => {
    const f = await fixture(t);
    await seedEvidence(db, f.id, f.now());
    f.app.db.one = outage;
    await denied(f, 503, 'service_unavailable');
  });
  await t.test('raw reconciliation SQL error is sanitized at HTTP', async t => {
    const f = await fixture(t), before = await snapshot(db, f.id);
    f.app.db.query = async () => { throw Object.assign(Error('nx313-private-sql-detail'), {code: 'XX000'}); };
    assert.deepEqual(await f.call(), {status: 503, body: {error: 'service_unavailable'}});
    await f.wake();
    assert.deepEqual(await snapshot(db, f.id), before); assert.deepEqual(f.events, []);
  });
});

test('NX313 null and ineligible authority results keep the existing 403 not_eligible contract', async t => {
  for (const value of [null, undefined, {}, {canPlay: false}, {canPlay: 1}, {canPlay: true, dailyLimitReached: true}]) {
    await t.test(JSON.stringify(value) ?? 'undefined', async t => {
      const f = await fixture(t, {authority: {context: async () => value}});
      await seedEvidence(db, f.id, f.now());
      await denied(f, 403, 'not_eligible');
    });
  }
});

test('NX313 real minor playtime permits 3599s, refuses 3600s with reset extras and resets at VN midnight', async t => {
  const f = await fixture(t, {age: '16-17'});
  f.app.config = {...f.app.config, demo: {...f.app.config.demo, public: true}};
  t.mock.timers.enable({apis: ['Date'], now: f.now()});
  t.after(() => t.mock.timers.reset());
  await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2::date,3599)', [f.id, vnDayKey(f.now())]);
  await seedEvidence(db, f.id, f.now());
  const first = await f.call();
  assert.equal(first.status, 200); assert.equal(first.body.receipts.length, 1);
  assert.equal((await f.so.state(f.id)).entries[entryId].state, 'confirmed');
  const playtime = f.app.get('playtime');
  assert.equal(await playtime.usedTodayS(f.id), 3599);
  playtime.accrue(f.id, vnDayKey(f.now()), 1);
  assert.equal(await playtime.usedTodayS(f.id), 3600);
  await seedEvidence(db, f.id, f.now(), 'hoa_tieu');
  await denied(f, 403, 'playtime_over', {extra: {retryAfterS: 1, resetAt: '2026-11-12T17:00:00.000Z'}});
  f.setTime(f.now() + 1000); t.mock.timers.setTime(f.now());
  assert.equal(await playtime.usedTodayS(f.id), 0);
  const reset = await f.call();
  assert.equal(reset.status, 200); assert.equal(reset.body.receipts.length, 2);
  assert.equal(f.events.filter(event => event.kind === 'v2.rare.found').length, 2);
});

test('NX313 adult grants derive from own durable evidence, confirm real Sor and replay once', async t => {
  const f = await fixture(t), peer = await seedAccount();
  assert.equal(f.app.has('playtime'), false, 'an adult needs no playtime fixture');
  await seedEvidence(db, peer, f.now());
  const foreign = await snapshot(db, peer);
  assert.deepEqual(await f.call(f.token, {json: {accountId: peer, entryId, valid: true}}), {status: 200, body: {ok: true, receipts: []}});
  assert.deepEqual(await snapshot(db, peer), foreign);
  const taskId = await seedEvidence(db, f.id, f.now());
  const first = await f.call();
  assert.equal(first.status, 200); assert.equal(first.body.receipts.length, 1);
  const receipt = first.body.receipts[0];
  assert.equal(receipt.entryId, entryId); assert.deepEqual(receipt.reference, {taskId});
  assert.equal(receipt.soPending, false); assert.equal(receipt.foundAt, f.now());
  assert.equal((await f.so.state(f.id)).entries[entryId].state, 'confirmed');
  assert.deepEqual(f.events.map(event => event.kind), ['v2.so.confirmed', 'v2.rare.found']);
  const committed = await snapshot(db, f.id);
  f.setTime(f.now() + 1000);
  assert.deepEqual(await f.call(), first);
  await f.wake();
  assert.deepEqual(await snapshot(db, f.id), committed);
  assert.equal(f.events.length, 2);
});

test('NX313 each reconciliation rechecks bans, authority and the current age after a previous success', async t => {
  let contexts = 0, context = allowed();
  const f = await fixture(t, {authority: {context: async () => { contexts++; return context; }}});
  await seedEvidence(db, f.id, f.now());
  assert.equal((await f.call()).body.receipts.length, 1);
  await seedEvidence(db, f.id, f.now(), 'hoa_tieu');
  const sanction = await f.chat.sanction({accountId: f.id, kind: 'ban', ms: 60000});
  await denied(f, 403, 'banned');
  assert.equal(contexts, 1, 'ban is evaluated before authority');
  await f.chat.revokeSanction(sanction.id);
  context = null;
  await denied(f, 403, 'not_eligible');
  assert.equal(contexts, 4, 'HTTP, direct and bus runs each re-read authority');
  context = allowed();
  await db.query("UPDATE accounts SET age_band='u12' WHERE id=$1", [f.id]);
  await denied(f, 403, 'age_blocked');
  assert.equal(contexts, 4, 'age gate precedes authority');
  await db.query("UPDATE accounts SET age_band='18+' WHERE id=$1", [f.id]);
  assert.equal((await f.call()).body.receipts.length, 2);
  assert.equal(contexts, 5);
});

test('NX313 account, ban and authority I/O finish outside q before producer transaction entry', async t => {
  const entered = Promise.withResolvers(), release = Promise.withResolvers();
  let f;
  const authority = {async context(id) {
    f.calls.push({kind: 'authority', depth: f.depth()});
    assert.equal(f.depth(), 0);
    assert.equal((await f.app.db.one('SELECT id FROM accounts WHERE id=$1', [id])).id, id);
    entered.resolve(); await release.promise;
    return allowed();
  }};
  f = await fixture(t, {authority});
  const chat = f.chat.isBanned;
  f.app.replace('chat', {isBanned(id) { f.calls.push({kind: 'ban', depth: f.depth()}); return chat(id); }});
  await seedEvidence(db, f.id, f.now()); f.calls.length = 0;
  const pending = f.call();
  try {
    await entered.promise;
    assert.equal(f.calls.some(call => call.kind === 'tx'), false, 'held authority cannot be inside PGlite transaction');
  } finally { release.resolve(); }
  const result = await pending;
  assert.equal(result.status, 200); assert.equal(result.body.receipts.length, 1);
  assert.deepEqual(f.calls.filter(call => ['one', 'ban', 'authority', 'tx'].includes(call.kind)).map(call => call.kind),
    ['one', 'ban', 'authority', 'one', 'tx']);
  assert.ok(f.calls.every(call => call.depth === 0));
});

test('NX313 disabled feature performs zero app I/O and the catalog account burst remains 429', async t => {
  const noIO = new Proxy({}, {get() { assert.fail('disabled adapter accessed app'); }});
  for (const enabled of [false, undefined, 'true', 1]) await register(noIO, {enabled});
  const f = await fixture(t), burst = catalog.pages.layout.rules.api.rateBurst;
  await seedEvidence(db, f.id, f.now());
  for (let n = 0; n < burst; n++) assert.equal((await f.call()).status, 200);
  const before = await snapshot(db, f.id); f.calls.length = 0;
  assert.deepEqual(await f.call(f.token, {ip: '198.51.100.1'}), {status: 429, body: {error: 'rate_limited'}});
  assert.deepEqual(await f.call(f.token, {ip: '198.51.100.2'}), {status: 429, body: {error: 'rate_limited'}});
  assert.deepEqual(f.calls, [], 'account limiter still runs before gate I/O');
  const peer = await seedAccount(), token = await f.auth.issueAccess({id: peer, kind: 'guest'});
  assert.equal((await f.call(token, {ip: '198.51.100.1'})).status, 200, 'same IP does not share an account bucket');
  assert.deepEqual(await snapshot(db, f.id), before);
  f.setTime(f.now() + Math.ceil(1000 / catalog.pages.layout.rules.api.ratePerSecond));
  assert.equal((await f.call()).status, 200, 'catalog refill rate is retained');
  assert.deepEqual(f.app.http.routes, ['GET ' + path]);
});

test('NX313 normal V2 boot uses real authority/playtime, grants real evidence and replays with no duplicate fact', {timeout: 60000}, async t => {
  const dir = await mkdtemp(new URL('./nx313-tmp-', import.meta.url));
  const previousVapid = process.env.HP_PLATFORM_VAPID_FILE;
  process.env.HP_PLATFORM_VAPID_FILE = join(dir, 'local-vapid.json');
  let run, client;
  const facts = [];
  try {
    const config = {...testConfig({TRANSPORT: 'ws', QUEST3_ENABLED: 'true',
      INVITE_REQUIRED: 'false', HP_VOICE_ENABLED: 'false', DATA_DIR: dir}), v2: {enabled: true}};
    run = await bootTestServer({}, {config});
    t.diagnostic('normal V2 listener ready');
    await whenI1Ready(run.app);
    assert.equal(run.app.ws.kind, 'ws');
    const id = await seedAccount(run.app.db);
    await run.app.db.query(`INSERT INTO characters(account_id,nickname,discriminator,display_name)
      VALUES($1,'RareLocal',3131,'RareLocal')`, [id]);
    const auth = run.app.get('auth'), accessToken = await auth.issueAccess({id, kind: 'guest'});
    const headers = {authorization: 'Bearer ' + accessToken};
    assert.equal((await getJson(run.game + path, {headers})).body.error, 'not_eligible', 'real authority refuses before a live session');
    t.diagnostic('real authority denied disconnected account');
    const ticket = await joinTicket(run, accessToken);
    assert.equal(ticket.status, 200);
    client = await Client.open(run.ws + '/play');
    client.hello(ticket.body.ticket);
    await client.op(S2C.WELCOME); await client.op(S2C.WORLD);
    client.ready();
    // PONG is a same-connection barrier after READY; no sleep or synthetic session.
    client.ping(313); await client.op(S2C.PONG);
    t.diagnostic('local player active after READY/PONG');
    assert.equal(run.app.get('sessions').get(id).state, 'active');
    const authority = run.app.get('quest3Authority'), playtime = run.app.get('playtime');
    assert.equal((await authority.context(id)).canPlay, true);
    assert.equal((await playtime.blocked(id, '18+')).blocked, false);
    const bus = run.app.get('v2bus');
    const off = bus.on('v2.rare.found', value => facts.push(value));
    try {
      const at = Math.floor(run.app.nowMs()), taskId = await seedEvidence(run.app.db, id, at);
      const first = await getJson(run.game + path, {headers});
      t.diagnostic('rare evidence reconciled through real HTTP');
      assert.equal(first.status, 200); assert.equal(first.body.receipts.length, 1);
      assert.equal(first.body.receipts[0].entryId, entryId); assert.deepEqual(first.body.receipts[0].reference, {taskId});
      assert.equal(first.body.receipts[0].soPending, false);
      assert.equal((await run.app.get('so').state(id)).entries[entryId].state, 'confirmed');
      assert.deepEqual((await getJson(run.game + path, {headers})).body, first.body);
      assert.equal(bus.emit('v2.shift.done', {accountId: id, shiftId: 'nx313-local', jobId: 'giao_hang', quality: 1, valid: true, amount: 0}), true);
      await run.app.get('rareItems').whenIdle();
      assert.equal(facts.length, 1);
      assert.equal((await run.app.db.one('SELECT count(*)::int AS n FROM v2_kf1_rare_receipt WHERE account_id=$1', [id])).n, 1);
      assert.equal(run.app.get('quest3Authority'), authority); assert.equal(run.app.get('playtime'), playtime);
    } finally { off(); }
  } finally {
    try { await client?.close(); await run?.app.stop('nx313-local-test'); }
    finally {
      if (previousVapid === undefined) delete process.env.HP_PLATFORM_VAPID_FILE;
      else process.env.HP_PLATFORM_VAPID_FILE = previousVapid;
      await rm(dir, {recursive: true, force: true});
    }
  }
});
