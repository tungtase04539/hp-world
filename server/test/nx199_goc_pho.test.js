import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createRouter} from '../src/http/router.js';
import {register as registerLimits} from '../src/game/ratelimit.js';
import {register} from '../src/game/v2/features/goals.js';
import * as goalsModule from '../src/game/v2/goals.js';
import {createPlayerRep} from '../src/game/v2/player_rep.js';
import {grantTitle} from '../src/game/v2/titles.js';

const lotId = 'lot.k2.f01', otherLot = 'lot.k2.f02';
const cornerGoal = data => {
  const goal = data.goals.find(row => row.id === 'goc_pho');
  assert.ok(goal, 'goc_pho must extend NX172 readGoals'); return goal;
};
async function fixture(t) {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'}); t.after(() => db.close());
  await migrate(db);
  const id = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,'An',199,'An#0199')", [id]);
  await db.query("INSERT INTO game.v2_home_owned(account_id,house_id,hold) VALUES($1,'townhouse','buy')", [id]);
  await db.query('INSERT INTO v2_shop4_accounts(account_id,level) VALUES($1,3)', [id]);
  await db.query("INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,'front','k2'),($2,'front','k2')", [lotId, otherLot]);
  await db.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,data)
    VALUES($1,'front',$2,'buy',100,'nx199-fixture',1,'2026-11-12','2026-11-12','{"reputation":99999}')`, [lotId, id]);
  const rep = createPlayerRep({db, bus: {emit() {}}});
  await db.tx(q => rep.record(q, {accountId: id, receiptKey: 'fixture', lotId, zone: 'k2', delta: 2000}));
  const services = new Map([
    ['so', {state: async () => ({progress: {overall: {pct: 0}}})}],
    ['auth', {verifyAccess: async marker => marker === 'fixture' ? {sub: id} : null}],
    ['quest3Authority', {context: async () => ({canPlay: true, dailyLimitReached: false})}],
  ]);
  let zone = 'k2';
  function appWith(resolver = true) {
    const local = new Map(services), app = {db, http: createRouter(), bus: {on() {}},
      get: key => local.get(key), provide: (key, value) => local.set(key, value)};
    registerLimits(app);
    register(app, {enabled: true, ...(resolver ? {resolveHomeZone: () => zone} : {})});
    return app;
  }
  const app = appWith();
  async function get(path = '/v1/goals', {target = app, auth = true, ip = '198.51.100.199', method = 'GET'} = {}) {
    let result; const [pathname, query = ''] = path.split('?');
    await target.http.handle({method, path: pathname, query, ip, headers: auth ? {authorization: 'Bearer fixture'} : {}},
      {sent: false, send(status, headers, bytes) {this.sent = true; result = {status, headers, body: JSON.parse(bytes)};}});
    return result;
  }
  const count = () => db.one("SELECT count(*)::int AS count,COALESCE(sum(quantity),0)::int AS quantity FROM account_entitlements WHERE account_id=$1 AND item_id='title_goc_pho'", [id]);
  return {db, id, app, appWith, get, count, setZone: value => {zone = value;}};
}

test('NX199 server Provides: corner route, title helper reuse and null default resolver', () => {
  assert.equal(typeof goalsModule.resolveTownhouseZone, 'function');
  assert.equal(goalsModule.resolveTownhouseZone(null, 'fixture'), null);
  assert.match(readFileSync(new URL('../src/game/v2/features/goals.js', import.meta.url), 'utf8'), /\/corner\//);
  assert.match(readFileSync(new URL('../src/game/v2/goals.js', import.meta.url), 'utf8'), /title_goc_pho/);
});

test('NX199 PGlite: two concurrent goal reads award once; public corner exposes only the filtered name', async t => {
  const f = await fixture(t);
  const before = await f.get('/v1/goals/corner/' + lotId, {auth: false});
  assert.equal(before.status, 200); assert.equal(before.body.owner, null, 'current criteria alone do not replace held title');
  assert.deepEqual(await f.count(), {count: 0, quantity: 0}, 'public reads never grant a title');
  const responses = await Promise.all([f.get(), f.get()]);
  for (const response of responses) {
    assert.equal(response.status, 200); assert.equal(response.body.schema, 'goals/1');
    assert.equal(response.body.goals[0].id, 'goal_nguoi_hai_phong'); assert.equal(cornerGoal(response.body).met, true);
    assert.deepEqual(response.body.titles, [{item_id: 'title_goc_pho', quantity: 1}]);
  }
  assert.deepEqual(await f.count(), {count: 1, quantity: 1});
  const response = await f.get('/v1/goals/corner/' + lotId, {auth: false});
  assert.equal(response.status, 200); assert.deepEqual(response.body, {lotId, zone: 'k2', owner: {displayName: 'An#0199'}});
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(JSON.stringify(response.body).includes(f.id), false);
  assert.doesNotMatch(JSON.stringify(response.body), /account|wallet|purchase|quantity|title_/i);
  assert.deepEqual((await f.get('/v1/goals/corner/' + otherLot, {auth: false})).body, {lotId: otherLot, zone: 'k2', owner: null});
  await f.db.query("UPDATE characters SET display_name='https://example.invalid' WHERE account_id=$1", [f.id]);
  assert.deepEqual((await f.get('/v1/goals/corner/' + lotId, {auth: false})).body, {lotId, zone: 'k2', owner: {displayName: null}});
});

test('NX199 PGlite: current criteria gate THIS front even with a permanent account title', async t => {
  const f = await fixture(t);
  await f.db.tx(q => grantTitle(q, f.id, 'title_goc_pho'));
  const cases = [
    ['rent', () => f.db.query("UPDATE v2_shop4_holders SET hold='rent',purchase_price=0 WHERE lot_id=$1", [lotId]),
      () => f.db.query("UPDATE v2_shop4_holders SET hold='buy',purchase_price=100 WHERE lot_id=$1", [lotId])],
    ['level 2', () => f.db.query('UPDATE v2_shop4_accounts SET level=2 WHERE account_id=$1', [f.id]),
      () => f.db.query('UPDATE v2_shop4_accounts SET level=3 WHERE account_id=$1', [f.id])],
    ['rep 1999', () => f.db.query('UPDATE v2_player_rep_ledger SET delta=1999 WHERE account_id=$1', [f.id]),
      () => f.db.query('UPDATE v2_player_rep_ledger SET delta=2000 WHERE account_id=$1', [f.id])],
    ['k3 townhouse', async () => f.setZone('k3'), async () => f.setZone('k2')],
    ['rented townhouse', () => f.db.query("UPDATE game.v2_home_owned SET hold='rent' WHERE account_id=$1", [f.id]),
      () => f.db.query("UPDATE game.v2_home_owned SET hold='buy' WHERE account_id=$1", [f.id])],
  ];
  for (const [name, change, restore] of cases) await t.test(name, async () => {
    await change();
    const response = await f.get(); assert.equal(response.status, 200); assert.equal(cornerGoal(response.body).met, false);
    assert.equal((await f.get('/v1/goals/corner/' + lotId, {auth: false})).body.owner, null);
    assert.deepEqual(await f.count(), {count: 1, quantity: 1}, 'the title is never revoked');
    await restore();
  });
  await f.db.query('DELETE FROM v2_shop4_holders WHERE lot_id=$1', [lotId]);
  assert.equal((await f.get('/v1/goals/corner/' + lotId, {auth: false})).body.owner, null);
});

test('NX199 PGlite: every missing criterion and default resolver produce no new title or corner owner', async t => {
  const f = await fixture(t), defaults = f.appWith(false);
  const unresolved = await f.get('/v1/goals', {target: defaults}); assert.equal(unresolved.status, 200);
  const result = cornerGoal(unresolved.body); assert.equal(result.met, false);
  assert.equal(result.criteria.find(row => row.id === 'homeZone').blocked, 'home_zone_undefined');
  assert.equal((await f.get('/v1/goals/corner/' + lotId, {target: defaults, auth: false})).body.owner, null);
  assert.deepEqual(await f.count(), {count: 0, quantity: 0});
  for (const [sql, restore] of [
    ["UPDATE v2_shop4_holders SET hold='rent',purchase_price=0", "UPDATE v2_shop4_holders SET hold='buy',purchase_price=100"],
    ['UPDATE v2_shop4_accounts SET level=2', 'UPDATE v2_shop4_accounts SET level=3'],
    ['UPDATE v2_player_rep_ledger SET delta=1999', 'UPDATE v2_player_rep_ledger SET delta=2000'],
  ]) {
    await f.db.query(sql); assert.equal(cornerGoal((await f.get()).body).met, false);
    assert.deepEqual(await f.count(), {count: 0, quantity: 0}); await f.db.query(restore);
  }
  f.setZone('k3'); assert.equal(cornerGoal((await f.get()).body).met, false); assert.deepEqual(await f.count(), {count: 0, quantity: 0});
  await f.db.tx(q => grantTitle(q, f.id, 'title_goc_pho'));
  assert.equal((await f.get('/v1/goals/corner/' + lotId, {target: defaults, auth: false})).body.owner, null,
    'an existing account title cannot bypass the production null resolver');
});

test('NX199 PGlite: grants roll back with caller transaction; ledger case is normalized', async t => {
  const f = await fixture(t);
  await f.db.query("UPDATE v2_player_rep_ledger SET zone='K2' WHERE account_id=$1", [f.id]);
  await assert.rejects(f.db.tx(async q => {
    const result = await goalsModule.readGoals(q, f.id, {resolveHomeZone: () => 'K2'});
    assert.equal(cornerGoal(result).met, true); throw Error('rollback');
  }), /rollback/);
  assert.deepEqual(await f.count(), {count: 0, quantity: 0});
  assert.equal(cornerGoal((await f.get()).body).met, true);
});

test('NX199 public corner: unknown lots, shared IP limit before DB work, query guard and disabled feature', async t => {
  const f = await fixture(t);
  assert.equal((await f.get('/v1/goals/corner/lot.k2.unknown', {auth: false})).status, 404);
  assert.equal((await f.get('/v1/goals/corner/' + lotId + '?account=other', {auth: false})).status, 400);
  assert.equal((await f.get('/v1/goals/corner/' + lotId, {auth: false, method: 'POST'})).status, 405);
  const limiter = f.app.get('ratelimit'), original = limiter.checkHttp, seen = [];
  limiter.checkHttp = (name, key, options) => {seen.push({name, key, options}); return {retryAfterS: 2};};
  try {
    const response = await f.get('/v1/goals/corner/' + lotId, {auth: false});
    assert.equal(response.status, 429); assert.equal(response.body.retryAfterS, 2);
    assert.deepEqual(seen, [{name: 'platformIp', key: '198.51.100.199', options: {ip: true}}]);
  } finally {limiter.checkHttp = original;}
  const clock = t.mock.method(Date, 'now', () => Date.UTC(2026, 10, 12));
  try {
    for (let i = 0; i < 200; i++) {
      assert.equal((await f.get('/v1/goals/corner/lot.k2.unknown', {auth: false, ip: '198.51.100.198'})).status, 404);
    }
    assert.equal((await f.get('/v1/goals/corner/lot.k2.unknown', {auth: false, ip: '198.51.100.198'})).status, 429);
    assert.equal((await f.get('/v1/goals/corner/lot.k2.unknown', {auth: false, ip: '198.51.100.197'})).status, 404);
  } finally {clock.mock.restore();}
  register(new Proxy({}, {get() {assert.fail('disabled feature touched app');}}), {enabled: false});
});
