import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createRouter} from '../src/http/router.js';
import {listTitles} from '../src/game/v2/titles.js';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';

const ID = 'npc.n01_linh', TITLE = 'title_tri_ky_n01_linh';
const MIN = REL_LEVELS.find(row => row.id === 'tri_ky').min;
const load = () => Promise.all([import('../src/game/v2/tri_ky.js'), import('../src/game/v2/features/tri_ky.js')]);

async function fixture(t) {
  const [{readTriKy}, {register}] = await load();
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  t.after(() => db.close());
  await migrate(db);
  const services = new Map(), stops = [], checks = [], auth = new Map();
  const eligibility = {canPlay: true, dailyLimitReached: false};
  let limited = false, transactions = 0;
  services.set('auth', {verifyAccess: async token => auth.get(token) ?? null});
  services.set('ratelimit', {checkHttp(bucket, key) {checks.push({bucket, key}); return limited ? {retryAfterS: 1} : null;}});
  services.set('quest3Authority', {context: async () => eligibility});
  const app = {config: {v2: {enabled: true}}, http: createRouter(),
    db: {one: (...args) => db.one(...args), tx: fn => {transactions++; return db.tx(fn);}},
    get: name => services.get(name), has: name => services.has(name),
    provide: (name, value) => services.set(name, value), onStop: fn => stops.push(fn),
    timers: {every() {assert.fail('title reads must not create timers');}}};
  await register(app, {enabled: true});
  assert.equal(transactions, 0, 'registration does not read or write the DB');
  async function account(age = '18+') {
    const {id} = await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id', [age]);
    auth.set(id, {sub: id}); return id;
  }
  const seed = (id, npcId, points) => db.query(`INSERT INTO v2_npc_rel(account_id,npc_id,points,flags)
    VALUES($1,$2,$3,$4)`, [id, npcId, points, {g12: {talkDays: {'7': true}, purchaseDays: {'7': 2}, giftDays: {'2026-11-12': true}, completions: {help: 'event:' + npcId}}}]);
  async function get(id, {path = '/v1/npc/tri-ky', token = id, method = 'GET'} = {}) {
    const [pathname, query = ''] = path.split('?'); let response;
    await app.http.handle({method, path: pathname, query, headers: token ? {authorization: 'Bearer ' + token} : {}},
      {sent: false, send(status, headers, bytes) {this.sent = true; response = {status, headers, body: JSON.parse(bytes)};}});
    return response;
  }
  return {db, app, services, stops, checks, eligibility, account, seed, get, readTriKy,
    limit(value) {limited = value;}, get transactions() {return transactions;}};
}

test('NX202 feature is inert when disabled, including the resolved host flag', async () => {
  const [, {register}] = await load();
  await register(new Proxy({}, {get() {assert.fail('disabled feature touched app');}}), {enabled: false});
  await register({config: {v2: {enabled: false}}, provide() {assert.fail('host flag is off');}, http: {get() {assert.fail('host flag is off');}}});
});

test('NX202 real migrated title store: lazy concurrent reads, isolation and unchanged relationships', async t => {
  const f = await fixture(t), id = await f.account(), other = await f.account(), below = await f.account();
  await f.seed(id, ID, MIN); await f.seed(id, 'npc.n02_binh', MIN + 1);
  await f.seed(id, 'npc.n03_an', MIN - 1); await f.seed(other, ID, MIN); await f.seed(below, ID, MIN - 1);
  await f.db.query("INSERT INTO account_entitlements(account_id,item_id,quantity) VALUES($1,'title_future_package',2)", [id]);
  const before = (await f.db.query('SELECT * FROM v2_npc_rel ORDER BY account_id,npc_id')).rows;
  const expected = {titles: [{npcId: ID, titleId: TITLE}, {npcId: 'npc.n02_binh', titleId: 'title_tri_ky_n02_binh'}]};

  await t.test('260 grants one title per NPC, two concurrent GETs and replay add nothing', async () => {
    const results = await Promise.all([f.get(id), f.get(id)]);
    for (const result of results) {
      assert.equal(result.status, 200); assert.deepEqual(result.body, expected);
      assert.equal(result.headers['cache-control'], 'no-store');
    }
    assert.deepEqual((await f.get(id)).body, expected);
    assert.deepEqual(await listTitles(f.db, id), [{item_id: 'title_future_package', quantity: 2},
      {item_id: TITLE, quantity: 1}, {item_id: 'title_tri_ky_n02_binh', quantity: 1}]);
    assert.equal(f.transactions, 3, 'each read owns exactly one account transaction');
  });
  await t.test('259 grants nothing and another account is untouched until its own read', async () => {
    assert.deepEqual(await listTitles(f.db, other), []);
    assert.deepEqual((await f.get(below)).body, {titles: []}); assert.deepEqual(await listTitles(f.db, below), []);
    assert.deepEqual((await f.get(other)).body, {titles: [{npcId: ID, titleId: TITLE}]});
    assert.deepEqual(await listTitles(f.db, other), [{item_id: TITLE, quantity: 1}]);
  });
  await t.test('relation points, counters, flags and timestamps are byte-equivalent', async () => {
    assert.deepEqual((await f.db.query('SELECT * FROM v2_npc_rel ORDER BY account_id,npc_id')).rows, before);
  });
  await t.test('non-canonical rows are ignored defensively; only NX172 entitlement INSERTs are allowed', async () => {
    const fresh = await f.account(); await f.seed(fresh, ID, MIN);
    const writes = [];
    await f.db.tx(async q => {
      const guarded = {...q, async query(sql, params) {
        if (/^\s*(INSERT|UPDATE|DELETE|ALTER|CREATE)/i.test(sql)) writes.push(sql);
        const result = await q.query(sql, params);
        // The migrated table rejects these IDs. Inject corrupt read rows without
        // weakening its constraint or replacing the real migrated title store.
        return /^SELECT npc_id,points/.test(sql) ? {...result, rows: [...result.rows,
          {npc_id: 'n01_linh', points: MIN}, {npc_id: 'npc.Bad', points: MIN},
          {npc_id: 'npc.n01_linh', points: MIN}]} : result;
      }};
      assert.deepEqual(await f.readTriKy(guarded, fresh), {titles: [{npcId: ID, titleId: TITLE}]});
    });
    assert.equal(writes.length, 1); assert.match(writes[0], /^INSERT INTO account_entitlements/);
    assert.deepEqual(await listTitles(f.db, fresh), [{item_id: TITLE, quantity: 1}]);
  });
  await t.test('all awards roll back with the caller transaction and held titles are never revoked', async () => {
    const rollback = await f.account(); await f.seed(rollback, ID, MIN);
    await assert.rejects(f.db.tx(async q => {await f.readTriKy(q, rollback); throw Error('rollback');}), /rollback/);
    assert.deepEqual(await listTitles(f.db, rollback), []);
    await f.db.query('UPDATE v2_npc_rel SET points=$3 WHERE account_id=$1 AND npc_id=$2', [id, ID, MIN - 1]);
    await f.get(id); assert.ok((await listTitles(f.db, id)).some(row => row.item_id === TITLE && row.quantity === 1));
  });
  await t.test('missing/invalid auth, account policy, playtime, query and method guards precede award', async () => {
    const young = await f.account('14-15'); await f.seed(young, ID, MIN);
    const prior = f.transactions;
    assert.equal((await f.get(id, {token: null})).status, 401);
    assert.equal((await f.get(id, {token: 'invalid-fixture'})).status, 401);
    assert.equal((await f.get(young)).status, 403);
    f.eligibility.canPlay = false; assert.equal((await f.get(id)).status, 403); f.eligibility.canPlay = true;
    f.eligibility.dailyLimitReached = true; assert.equal((await f.get(id)).status, 403); f.eligibility.dailyLimitReached = false;
    assert.equal((await f.get(id, {path: '/v1/npc/tri-ky?accountId=' + other})).status, 400);
    assert.equal((await f.get(id, {method: 'POST'})).status, 405);
    await f.db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [young]);
    assert.equal((await f.get(young)).status, 403); assert.equal(f.transactions, prior);
    assert.deepEqual(await listTitles(f.db, young), []);
  });
  await t.test('existing account read limiter and service stop reject before new title writes', async () => {
    f.limit(true); assert.equal((await f.get(id)).status, 429);
    assert.deepEqual(f.checks.at(-1), {bucket: 'platformRead', key: id}); f.limit(false);
    const prior = f.transactions;
    for (const stop of f.stops.toReversed()) await stop();
    assert.equal((await f.get(id)).status, 503); assert.equal(f.transactions, prior);
    await assert.rejects(f.app.get('triKy').read(id), /SERVICE_STOPPED/);
  });
});
