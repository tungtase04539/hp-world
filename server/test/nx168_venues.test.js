import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { register as registerGateway } from '../src/game/gateway.js';
import { register as registerJobs } from '../src/api/jobs4.js';
import { readStoryFacts, STORY_FACT_READERS, loadOriginTables } from '../src/game/origin.js';
import { readV2StoryFacts } from '../src/game/v2/story_facts.js';
import { createRoleWage } from '../src/game/talent/v2.js';
import { createTalentBridge } from '../src/game/talent/bridge.js';
import { ledger } from '../src/game/quest3_store.js';
import { JOB_XP_THRESHOLDS } from '../../js/shared/jobs3.js';
import { createJobHost, settle } from '../../js/shared/v2/jobs/host.js';
import { realMsUntilGameHour } from '../../js/shared/v2/clock.js';
import { setup, solution } from '../../tests/v2/g4f_fixtures.test.mjs';

const env = setup(), { tables, plugins } = env;
const venueModule = new URL('../src/game/v2/venues.js', import.meta.url);
const readVenues = async (...args) => {
  assert.ok(existsSync(venueModule), 'the durable venue reader must exist');
  return (await import(venueModule)).readVenues(...args);
};
let db;
before(async () => {
  db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  const migration = await migrate(db);
  assert.ok(migration.applied.includes('223_shop4.sql'));
  assert.ok(migration.applied.includes('224_fleet.sql'));
});
after(async () => { await db?.close(); });

async function account() {
  return (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
}
async function hold(id, { kind = 'front', shopType = 'banh_da_cua', open = false, lotId } = {}) {
  lotId ??= kind === 'cart' ? `lot.k1.cart_${id.replaceAll('-', '')}_1` : `lot.k1.nx168_${id.replaceAll('-', '')}`;
  await db.query('INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,$2,$3)', [lotId, kind, 'k1']);
  await db.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open,data)
    VALUES($1,$2,$3,'buy',0,$4,1,'2026-11-12','2026-11-12',$5,$6)`,
  [lotId, kind, id, 'nx168:' + lotId, open, { shopType }]);
  return lotId;
}
function gateway(id, database = db) {
  let at = Date.parse('2026-11-12T00:00:00Z');
  at = Math.ceil(at + realMsUntilGameHour(at, 8));
  const session = { id: 'nx168-session', accountId: id, state: 'active', conn: {}, ageBand: '18+',
    entity: { x: 12, z: 34, mode: 0 }, accountCreatedMs: at - 96 * 3600000,
    questJobActionAt: at, questJobIdleMs: 123, lastActiveMs: at - 50 };
  const facts = { cameraYaw: .5, orders: ['order'], pickups: ['pickup'], nextCheckpoint: 'next', dialogueNode: 'node' };
  const performed = { ok: true }, target = { x: 1, z: 2 };
  const services = new Map(Object.entries({
    sessions: { byAccount: new Map([[id, session]]), active: [] }, validate: {}, queue: {}, resume: {}, tickets: {},
    worldclock: { activityHour: () => 8 },
    playtime: { blocked: async () => ({ blocked: false }), usedTodayS: async () => 0 },
    quest3World: { verifiedContext: () => facts, supportsQuest: q => q === 'supported',
      perform: async () => performed, resolveTarget: () => target },
  }));
  const log = { child: () => log, warn() {}, error() {} }, bus = new EventEmitter(), routes = new Map();
  const app = { db: database, config: { v2: { enabled: true }, quest3: { xe2BikeSeatReady: true }, channels: {} },
    log, metrics: { counter: () => ({ inc() {} }) }, nowMs: () => at, bus,
    timers: { every() {} }, ws: { route() {}, guard() {} }, onStop() {},
    http: { get: (path, fn) => routes.set(path, fn), post() {} },
    has: name => services.has(name), get: name => services.get(name), provide: (name, value) => services.set(name, value) };
  registerGateway(app); bus.emit('start');
  return { app, session, services, routes, facts, performed, target, authority: services.get('quest3Authority'),
    now: () => at, advance: ms => { at += ms; } };
}

test('NX168 online: held closed front reaches Chu offers, the Chu pay row, and story facts', async () => {
  const id = await account(), lotId = await hold(id), g = gateway(id);
  await db.query('INSERT INTO v2_job_xp(account_id,job_id,xp) VALUES($1,$2,$3)', [id, 'banh_da_cua', JOB_XP_THRESHOLDS[9]]);
  await registerJobs(g.app, { tables, plugins, context: async () => ({ weather: 'clear', streetEvents: [] }) });
  const jobs = g.services.get('jobs4'), ctx = await g.authority.context(id);
  assert.ok(ctx.venues?.includes('banh_da_cua'), 'live authority must produce the owned job');
  const offer = (await jobs.offers(id, ctx)).find(row => row.jobId === 'banh_da_cua');
  assert.equal(offer.available, true, offer.reason); assert.equal(offer.rank, 'chu');
  assert.equal((await db.tx(q => readStoryFacts(q, id, { tables, chapters: [] }))).ranks.banh_da_cua, 'chu');
  assert.equal((await db.tx(q => readV2StoryFacts(q, id, { tables }))).ranks.phu_bep, 'hoc_viec', 'ownership alone never grants XP');
  const events = solution(offer.task), host = createJobHost({ tables, plugins });
  await jobs.accept(id, { taskId: offer.taskId, reqId: 1 });
  g.advance(offer.task.durationS * 1000);
  g.session.questJobActionAt = g.now(); g.session.questJobIdleMs = 0;
  const result = await jobs.finish(id, { taskId: offer.taskId, reqId: 2, events });
  const evaluation = host.evaluate({ jobId: offer.jobId, task: offer.task, events, elapsedS: offer.task.durationS, afkMs: 0 });
  const pay = rank => settle(tables, { evaluation, rank, jobId: offer.jobId, modifiers: offer.modifiers,
    accountAgeMs: g.now() - g.session.accountCreatedMs });
  assert.equal(result.valid, true, JSON.stringify(result)); assert.equal(result.money, pay('chu').money);
  assert.ok(pay('chu').money > pay('tho_ca').money, 'the actual Chu rate differs from Tho ca');
  await db.query('DELETE FROM v2_shop4_holders WHERE lot_id=$1', [lotId]);
  const next = (await jobs.offers(id, await g.authority.context(id))).find(row => row.jobId === 'banh_da_cua');
  assert.equal(next.rank, 'tho_ca');
  assert.equal((await db.tx(q => readStoryFacts(q, id, { tables, chapters: [] }))).ranks.banh_da_cua, 'tho_ca');
});

test('NX168 gateway: exactly one new key, every old value and behavior preserved, null session does no reads', async () => {
  const id = await account(); await hold(id);
  let calls = 0;
  const g = gateway(id, { query: (...args) => { calls++; return db.query(...args); }, one: (...args) => { calls++; return db.one(...args); } });
  const ctx = await g.authority.context(id), { venues, ...old } = ctx;
  assert.deepEqual(venues, ['banh_da_cua', 'phu_bep']);
  assert.ok(calls <= 2, 'at most two ownership queries');
  const { questSupported, perform, ...values } = old;
  assert.deepEqual(values, { canPlay: true, dailyLimitReached: false, age: '18+', sessionId: g.session.id, gameHour: 8,
    position: { x: 12, z: 34 }, accountCreatedAt: g.session.accountCreatedMs, jobIdleMs: 123,
    cameraYaw: g.facts.cameraYaw, vehicle: 0, orders: g.facts.orders, pickups: g.facts.pickups,
    nextCheckpoint: 'next', dialogueNode: 'node', features: { QUEST3_ENABLED: true,
      QUEST3_XE2_BIKE_SEAT_READY: true, QUEST3_XE2_CAR_SEAT_READY: false, QUEST3_DOSON_READY: false } });
  assert.equal(questSupported('supported'), true); assert.equal(questSupported('other'), false);
  assert.deepEqual(await perform({ kind: 'job' }), g.performed);
  assert.deepEqual(g.authority.resolveTarget('target', ctx), g.target);
  const before = calls;
  for (const change of [{ state: 'limbo' }, { entity: null }, { conn: null }]) {
    const saved = { ...g.session }; Object.assign(g.session, change);
    assert.equal(await g.authority.context(id), null); Object.assign(g.session, saved);
  }
  assert.equal(await g.authority.context('absent'), null); assert.equal(calls, before);
});

test('NX168 durable reader: licence plus vehicle, cart metadata, isolation and deletion', async () => {
  const id = await account(), other = await account();
  await hold(other);
  await db.query('INSERT INTO v2_fleet(account_id,licensed_at) VALUES($1,now())', [id]);
  assert.deepEqual(await readVenues(db, id, tables), []);
  await db.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
  assert.deepEqual(await readVenues(db, id, tables), ['giao_hang', 'taxi', 'xe_om', 'xe_tai']);
  await db.query('UPDATE v2_fleet SET licensed_at=NULL WHERE account_id=$1', [id]);
  assert.deepEqual(await readVenues(db, id, tables), []);
  const lotId = await hold(id, { kind: 'cart', shopType: 'banh_mi' });
  assert.deepEqual(await readVenues(db, id, tables), ['banh_mi_que']);
  await db.query('DELETE FROM v2_shop4_holders WHERE lot_id=$1', [lotId]);
  assert.deepEqual(await readVenues(db, id, tables), []);
});

test('NX168 story: legacy and v2 ranks read venues through the caller transaction only', async () => {
  const id = await account(); await hold(id);
  await db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',10,0)", [id]);
  await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp) VALUES($1,'phu_bep',$2)", [id, JOB_XP_THRESHOLDS[9]]);
  await db.tx(async q => {
    const facts = {};
    await STORY_FACT_READERS[2](q, id, { tables }, facts);
    assert.equal(facts.ranks.phu_bep, 'chu');
    const before = await readStoryFacts(q, id, { tables, chapters: [] });
    assert.equal(before.ranks.phu_bep, 'chu');
    assert.equal((await readStoryFacts(q, id, { tables: await loadOriginTables(), chapters: [] })).ranks.phu_bep, 'chu',
      'the existing cached story table shape also resolves auxiliary shop jobs');
    await q.query('DELETE FROM v2_shop4_holders WHERE account_id=$1', [id]);
    const after = await readStoryFacts(q, id, { tables, chapters: [] });
    assert.equal(after.ranks.phu_bep, 'tho_ca');
    assert.deepEqual(Object.keys(after), Object.keys(before));
  });
});

test('NX168 durable reader: broken queries fail closed with one safe diagnostic', async t => {
  let logs = 0;
  t.mock.method(console, 'warn', (...args) => { logs++; assert.equal(args.length, 1); });
  const result = await readVenues({ query() { throw Error('query unavailable'); }, one() { throw Error('query unavailable'); } }, await account(), tables);
  assert.deepEqual(result, []); assert.ok(Object.isFrozen(result)); assert.equal(logs, 1);
});

test('NX168 durable read cost: bounded rows, at most two statements, read-only indexed plan', async t => {
  const id = await account(); await hold(id);
  await db.query('INSERT INTO v2_fleet(account_id,licensed_at) VALUES($1,now())', [id]);
  await db.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
  const statements = [];
  const q = {
    async query(sql, params) { const start = performance.now(), result = await db.query(sql, params);
      statements.push({ sql, params, ms: performance.now() - start, rows: result.rows.length }); return result; },
    async one(sql, params) { return (await this.query(sql, params)).rows[0] ?? null; },
  };
  const start = performance.now(), venues = await readVenues(q, id, tables), ms = performance.now() - start;
  assert.ok(venues.includes('banh_da_cua')); assert.ok(venues.includes('xe_om'));
  assert.ok(statements.length > 0 && statements.length <= 2);
  assert.ok(statements.reduce((n, s) => n + s.rows, 0) <= 3 * Object.keys(tables.jobs_food.shopJobs).length + 1);
  for (const s of statements) {
    assert.match(s.sql.trim(), /^SELECT\b/i); assert.doesNotMatch(s.sql, /\b(?:INSERT|UPDATE|DELETE)\b/i);
  }
  const plans = await db.tx(async tx => {
    await tx.query('SET LOCAL enable_seqscan=off');
    const result = [];
    for (const s of statements) {
      const plan = (await tx.query('EXPLAIN (FORMAT JSON) ' + s.sql, s.params)).rows[0]['QUERY PLAN'];
      assert.doesNotMatch(JSON.stringify(plan), /"Node Type":"Seq Scan"/);
      result.push(plan);
    }
    return result;
  });
  t.diagnostic('NX168_QUERY_COST ' + JSON.stringify({ ms, statements, plans }));
});

test('NX168 Provides: durable reader and gateway symbols', async () => {
  assert.ok(existsSync(venueModule), 'durable reader export is required');
  assert.match(readFileSync(venueModule, 'utf8'), /export async function readVenues\(/);
  assert.match(readFileSync(new URL('../src/game/gateway.js', import.meta.url), 'utf8'), /venues:/);
});

test('NX168 gateway transaction: context sees uncommitted venues without waiting for commit', async () => {
  const id = await account(), g = gateway(id);
  assert.deepEqual((await g.authority.context(id)).venues, []);
  let pending, timer;
  try {
    await db.tx(async q => {
      await q.query('INSERT INTO v2_fleet(account_id,licensed_at) VALUES($1,now())', [id]);
      await q.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
      pending = g.authority.context(id, { q });
      const ctx = await Promise.race([pending, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('authority context waited for its own transaction to commit')), 1000);
      })]);
      assert.deepEqual(ctx.venues, ['giao_hang', 'taxi', 'xe_om', 'xe_tai']);
      assert.equal(ctx.canPlay, true);
      assert.equal((await q.one('SELECT count(*) AS n FROM v2_fleet_vehicles WHERE account_id=$1', [id])).n, 1);
    });
  } finally {
    clearTimeout(timer);
    await pending?.catch(() => {});
  }
});

test('NX168 integration transaction: mixed authority refreshes venues through its caller q', async () => {
  const { createI1JobComposition } = await import('../src/game/v2/integration/jobs.js');
  const id = await account(), g = gateway(id), weather = { kind: 'clear', rain: false, key: null };
  const { mixed } = await createI1JobComposition(g.app, {
    tables, weather: { snapshot: () => ({ weather, state: { wind: 0 } }) },
  });
  const warmed = await mixed.authority.context(id);
  assert.deepEqual(warmed.venues, []);
  await db.tx(async q => {
    await q.query('INSERT INTO v2_fleet(account_id,licensed_at) VALUES($1,now())', [id]);
    await q.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
    const ctx = await mixed.authority.contextInTx(q, id);
    assert.deepEqual(ctx.venues, ['giao_hang', 'taxi', 'xe_om', 'xe_tai']);
    assert.deepEqual(ctx, { ...warmed, venues: ctx.venues, weather, weatherState: 'clear' });
  });
});

test('NX168 talent transaction: live context must finish while the wage caller transaction is open', async () => {
  const id = await account(), g = gateway(id);
  await db.query('INSERT INTO v2_fleet(account_id,licensed_at) VALUES($1,now())', [id]);
  await db.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
  await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'xe_om',$2,10)", [id, JOB_XP_THRESHOLDS[9]]);
  const instance = randomUUID();
  await db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state) VALUES($1,'role','drive',$2,'active')", [instance, id]);
  let pending, completedInside, settling;
  const payWork = createRoleWage({ economy: tables.economy, tables, ledger, now: g.now,
    authority: { context(...args) {
      pending = g.authority.context(...args);
      return pending;
    } } });
  const bridge = createTalentBridge({ db, payWork, now: g.now, v2: { enabled: true } });
  const { slotId } = await db.tx(q => bridge.workSlots.reserve(q, id, instance, g.now() - 600000, g.now()));
  try {
    await db.tx(async q => {
      settling = bridge.workSlots.settle(q, id, slotId, 'talent_role:nx168');
      settling.catch(() => {});
      let timer;
      try {
        completedInside = await Promise.race([settling.then(() => true),
          new Promise(resolve => { timer = setTimeout(() => resolve(false), 500); })]);
        assert.ok(pending, 'the real drive-wage path must request live authority context');
        assert.equal(completedInside, true, 'talent wage context must not wait for its own transaction to commit');
        assert.ok((await settling).wage > 0, 'the real wage must settle inside the transaction');
      } finally { clearTimeout(timer); }
    });
  } finally {
    await Promise.allSettled([pending, settling]);
  }
  assert.equal((await pending).canPlay, true);
  assert.equal(completedInside, true, 'talent wage context must not wait for its own transaction to commit');
});

// Fail at the authority boundary if a production adapter drops q, before a
// global PGlite query can deadlock. Successful calls still use the real gateway.
function tracedGateway(id) {
  let current;
  const database = { ...db, tx: work => db.tx(async q => {
    current = q;
    try { return await work(q); } finally { current = null; }
  }) };
  const g = gateway(id, database), contexts = [];
  g.services.set('quest3Authority', { ...g.authority, async context(accountId, options) {
    if (current) assert.equal(options?.q, current, 'the production adapter must forward its open transaction');
    const ctx = await g.authority.context(accountId, options);
    if (current) contexts.push(ctx);
    return ctx;
  } });
  return { ...g, database, contexts };
}

test('NX168 port transaction: default registered authority forwards q to the gateway', async () => {
  const { register } = await import('../src/game/jobs4/port.js');
  const id = await account(), g = tracedGateway(id);
  g.session.channel = 1;
  g.services.set('social', { sessionOf: accountId => accountId === id ? g.session : null });
  await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'lai_cau',800,6)", [id]);
  const party = await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [id]);
  await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [id, party.id]);
  const port = await register(g.app, { tables, weatherOf: () => 'clear' });
  const result = await port.create(id, { role: 'lai_cau', reqId: 'nx168-context' });
  assert.ok(result.state.shiftId);
  assert.ok(g.contexts.length > 0, 'port creation must read live context inside its transaction');
});

test('NX168 talent API transaction: registered bridge preserves q through its wage adapter', async () => {
  const { register } = await import('../src/api/talents.js');
  const id = await account(), g = tracedGateway(id), instance = randomUUID();
  await register(g.app);
  const bridge = g.services.get('talentBridge'), at = Date.now();
  await db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state) VALUES($1,'role','drive',$2,'active')", [instance, id]);
  const { slotId } = await g.database.tx(q => bridge.workSlots.reserve(q, id, instance, at - 600000, at));
  await g.database.tx(async q => {
    await q.query('INSERT INTO v2_fleet(account_id,licensed_at) VALUES($1,now())', [id]);
    await q.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
    const result = await bridge.workSlots.settle(q, id, slotId, 'talent_role:nx168-api');
    assert.ok(result.wage > 0);
    assert.ok(g.contexts.at(-1).venues.includes('xe_om'), 'the wage context must see ownership written in the source transaction');
  });
});

test('NX168 group transaction: registered talent policy forwards its source q', async () => {
  const { register } = await import('../src/api/talents.js');
  const id = await account(), g = tracedGateway(id);
  await register(g.app);
  const result = await g.services.get('talents').command(id, {
    apiVersion: 1, reqId: randomUUID(), expectedRevision: 0,
    kind: 'group_create', missionId: 'dinner', ranked: false,
  });
  assert.equal(result.result.state, 'forming');
  assert.ok(g.contexts.length > 0, 'group creation must check policy inside its transaction');
});

test('NX168 NPC transaction: default registered talk authority forwards its source q', async () => {
  const { register } = await import('../src/api/npc.js');
  const { content } = await import('../../tests/v2/fixtures/nx74/nx74_content.mjs');
  const id = await account(), g = tracedGateway(id), loaded = content();
  g.services.set('v2bus', new EventEmitter());
  const mounted = register(g.app, { content: loaded, weather: () => false });
  try {
    const npc = g.services.get('npcRel'), record = loaded.records.find(row => {
      const state = npc.npcState(row.id);
      return state.talkable && !state.moving;
    });
    assert.ok(record, 'the authored schedule must contain an available talk target');
    const position = npc.npcState(record.id);
    Object.assign(g.session.entity, { x: position.x, z: position.z });
    const result = await npc.talk(id, { npcId: record.id, requestId: randomUUID() });
    assert.equal(result.ok, true, result.code);
    assert.equal(g.contexts.length, 1);
  } finally { await mounted.stop(); }
});
