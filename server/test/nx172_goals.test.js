import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {readStoryFacts, loadOriginTables, loadOriginStory} from '../src/game/origin.js';
import {createSo, loadSoCatalog, importLegacySo} from '../src/game/so.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {createRouter} from '../src/http/router.js';
import {register as registerRateLimit} from '../src/game/ratelimit.js';
import {nullLogger} from '../src/log.js';
import {chapterClaims} from '../../js/shared/v2/story/side_arcs.js';
import {confirmEntry, FOOD_STAMPS} from '../../js/shared/v2/so.js';
import {JOB_XP_THRESHOLDS} from '../../js/shared/jobs3.js';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
import {grantTitle, listTitles} from '../src/game/v2/titles.js';
import {readGoals} from '../src/game/v2/goals.js';
import {register} from '../src/game/v2/features/goals.js';

test('NX172 server Provides: named helpers and inert feature export', async () => {
  for (const [path, pattern] of [
    ['server/src/game/v2/titles.js', /export async function grantTitle\(/],
    ['server/src/game/v2/titles.js', /export async function listTitles\(/],
    ['server/src/game/v2/goals.js', /export async function readGoals\(/],
    ['server/src/game/v2/features/goals.js', /export (?:async )?function register\(/],
  ]) assert.match(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'), pattern, path);
  await register(new Proxy({}, {get() { assert.fail('disabled feature touched app'); }}), {enabled: false});
});

async function fixture(t) {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'}); t.after(() => db.close());
  await migrate(db);
  const tables = await loadOriginTables(), story = await loadOriginStory(), catalog = loadSoCatalog();
  const so = createSo({db, catalog, bus: createV2Bus()});
  const claims = chapterClaims(story.chapters).filter(row => /^ch[1-6]$/.test(row.chapter));
  const jobs = ['port', 'food', 'transport', 'service'].map(group => tables.jobs.rows.find(row => row.group === group));
  let entries = {entries: {}};
  for (const row of catalog.rows) {
    const stamps = row.page === 'am_thuc' ? FOOD_STAMPS : [undefined];
    for (const stamp of stamps) {
      entries = confirmEntry(entries, row.id, {kind: stamp ? {tim: 'find', nem: 'taste', hoc: 'cook'}[stamp] : 'legacy', serverConfirmed: true, atMs: 0, ...(stamp ? {stamp} : {})});
      assert.notEqual(entries.ok, false, row.id);
    }
  }
  async function account({chapters = 6, age = '18+', complete = true} = {}) {
    const id = (await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id', [age])).id;
    if (!complete) return id;
    await db.tx(async q => {
      for (const row of claims.slice(0, chapters)) await q.query("INSERT INTO quest_progress(account_id,quest_id,quest_version,status) VALUES($1,$2,1,'claimed')", [id, row.lastQuestId]);
      for (const job of jobs) await q.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,$3,1)', [id, job.id, JOB_XP_THRESHOLDS[3]]);
      for (const npc of tables.npc_index.rows.slice(0, 20)) await q.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)', [id, npc.id, REL_LEVELS.find(row => row.id === 'than').min]);
      await q.query(`INSERT INTO v2_so_entry(account_id,entry_id,entry)
        SELECT $1, e->>'id', e FROM jsonb_array_elements($2::jsonb) e`, [id, JSON.stringify(Object.values(entries.entries))]);
    });
    return id;
  }
  const services = new Map([['so', so]]), eligibility = {canPlay: true, dailyLimitReached: false};
  let who = null;
  services.set('auth', {verifyAccess: async marker => marker === 'fixture' ? {sub: who} : null});
  services.set('quest3Authority', {context: async () => eligibility});
  const app = {db, config: {v2: {enabled: true}}, http: createRouter(), log: nullLogger, nowMs: Date.now,
    has: name => services.has(name), get: name => services.get(name), provide: (name, service) => services.set(name, service),
    onStop() {}, bus: {on() {}}, timers: {every() { throw Error('goals must not start timers'); }}};
  registerRateLimit(app);
  await register(app, {enabled: true});
  async function get(id, {auth = true, path = '/v1/goals', method = 'GET'} = {}) {
    who = id;
    let result;
    const [pathname, query = ''] = path.split('?');
    await app.http.handle({method, path: pathname, query, headers: auth ? {authorization: 'Bearer fixture'} : {}},
      {sent: false, send(status, headers, bytes) {this.sent = true; result = {status, headers, body: JSON.parse(bytes)};}});
    return result;
  }
  return {db, tables, story, so, account, get, app, services, eligibility};
}
const titleCount = (db, id) => db.one("SELECT count(*)::int AS count, COALESCE(sum(quantity),0)::int AS quantity FROM account_entitlements WHERE account_id=$1 AND item_id='title_nguoi_hai_phong'", [id]);

test('NX172 PGlite real migrations: GET goals, concurrent grant exactly once, progress, auth, Sổ reconcile and rollback', async t => {
  const f = await fixture(t), id = await f.account(), partial = await f.account({chapters: 5}), empty = await f.account({complete: false});
  const before = await f.so.state(id); assert.ok(before.progress.overall.pct >= 90);
  const observed = await f.db.tx(q => readStoryFacts(q, id));
  assert.equal(observed.chaptersDone.filter(chapter => /^ch[1-6]$/.test(chapter)).length, 6);

  await t.test('two concurrent GETs grant one durable title and return a stable schema', async () => {
    const results = await Promise.all([f.get(id), f.get(id)]);
    for (const {status, body, headers} of results) {
      assert.equal(status, 200); assert.equal(body.schema, 'goals/1'); assert.equal(body.goals.length, 2);
      assert.equal(body.goals[1].id, 'goc_pho');
      assert.equal(body.goals[1].met, false);
      assert.equal(body.goals[1].criteria.find(row => row.id === 'homeZone').blocked, 'home_zone_undefined');
      assert.equal(body.goals[0].id, 'goal_nguoi_hai_phong'); assert.equal(body.goals[0].met, true);
      assert.equal(body.goals[0].criteria.filter(row => row.met).length, 4);
      assert.deepEqual(body.titles, [{item_id: 'title_nguoi_hai_phong', quantity: 1}]);
      assert.equal(headers['cache-control'], 'no-store');
    }
    assert.deepEqual(await titleCount(f.db, id), {count: 1, quantity: 1});
    assert.ok(Object.isFrozen(f.app.get('goals'))); assert.equal(typeof f.app.get('goals').read, 'function');
  });
  await t.test('one missing criterion gives three of four with no title; zero progress is still accessible', async () => {
    const response = await f.get(partial); assert.equal(response.status, 200);
    assert.equal(response.body.goals[0].met, false); assert.equal(response.body.goals[0].criteria.filter(row => row.met).length, 3);
    assert.deepEqual(response.body.goals[0].criteria[0], {id: 'chapters', have: 5, need: 6, met: false});
    assert.deepEqual(response.body.titles, []); assert.equal((await titleCount(f.db, partial)).count, 0);
    const zero = await f.get(empty); assert.equal(zero.status, 200); assert.equal(zero.body.goals[0].met, false); assert.deepEqual(zero.body.titles, []);
  });
  await t.test('generic title listing is account scoped and requires a literal title underscore', async () => {
    await f.db.query("INSERT INTO account_entitlements(account_id,item_id,quantity) VALUES($1,'title_future_package',2),($1,'titlex_decoy',1),($1,'starter_hat',1)", [id]);
    assert.deepEqual(await f.db.tx(q => listTitles(q, id)), [{item_id: 'title_future_package', quantity: 2}, {item_id: 'title_nguoi_hai_phong', quantity: 1}]);
    assert.deepEqual(await f.db.tx(q => listTitles(q, partial)), []);
    assert.deepEqual((await f.get(id)).body.titles, await f.db.tx(q => listTitles(q, id)));
  });
  await t.test('Sổ reconcile accepts new unmapped title without changing collection percentage or entries', async () => {
    const imported = await f.db.tx(q => importLegacySo(q, id));
    assert.ok(imported.unmapped.some(row => row.source === 'account_entitlements' && row.id === 'title_nguoi_hai_phong'));
    const after = await f.so.state(id);
    assert.equal(after.progress.overall.pct, before.progress.overall.pct); assert.deepEqual(after.entries, before.entries);
    assert.equal(after.rewards.titles.includes('title_nguoi_hai_phong'), false);
    t.diagnostic('title_nguoi_hai_phong: unmapped account_entitlements title; no Sổ entry, reward, or progress inflation');
  });
  await t.test('readGoals and grants share the caller transaction and roll back together', async () => {
    const rollback = await f.account(), soState = await f.so.state(rollback);
    await assert.rejects(f.db.tx(async q => {const result = await readGoals(q, rollback, {soState}); assert.equal(result.goals[0].met, true); throw Error('rollback');}), /rollback/);
    assert.deepEqual(await titleCount(f.db, rollback), {count: 0, quantity: 0});
    const [a, b] = await Promise.all([f.db.tx(q => grantTitle(q, rollback, 'title_nguoi_hai_phong')), f.db.tx(q => grantTitle(q, rollback, 'title_nguoi_hai_phong'))]);
    assert.equal([a, b].filter(row => row.granted).length, 1);
    assert.deepEqual(await titleCount(f.db, rollback), {count: 1, quantity: 1});
    for (const title of ['hat', 'title_', 'title_bad-name', 'title_' + 'x'.repeat(64)]) await assert.rejects(f.db.tx(q => grantTitle(q, rollback, title)), /invalid_title/);
  });
  await t.test('auth, active age policy, playtime gate and existing named platformRead bucket', async () => {
    assert.equal((await f.get(id, {auth: false})).status, 401);
    const young = await f.account({age: '14-15', complete: false}); assert.equal((await f.get(young)).status, 403);
    f.eligibility.dailyLimitReached = true; assert.equal((await f.get(id)).status, 403); f.eligibility.dailyLimitReached = false;
    assert.equal((await f.get(id, {path: '/v1/goals?account=' + partial})).status, 400);
    assert.equal((await f.get(id, {method: 'POST'})).status, 405);
    const limiter = f.app.get('ratelimit'), original = limiter.checkHttp, seen = [];
    limiter.checkHttp = (bucket, key) => {seen.push({bucket, key}); return {retryAfterS: 1};};
    try {assert.equal((await f.get(id)).status, 429); assert.deepEqual(seen, [{bucket: 'platformRead', key: id}]);}
    finally {limiter.checkHttp = original;}
    await f.db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]); assert.equal((await f.get(id)).status, 403);
  });
});
