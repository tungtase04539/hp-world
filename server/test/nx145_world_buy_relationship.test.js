import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createBus, createServices } from '../src/app.js';
import { createRouter } from '../src/http/router.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { register as registerWorld, loadWorldTables, loadVendorData } from '../src/api/world_v2.js';
import { register as registerNpcs } from '../src/api/npc.js';
import { drainNpcCompletions, factRequestId } from '../src/game/v2/npc_completions.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH } from '../../js/shared/v2/clock.js';
import { vendorOf } from '../../js/shared/v2/npc80/vendor.js';

// Inline /work/attach/NX145-in/relationship-cases.json so CI needs no attachment.
const CASES = {
  schema: 'nxv.relationship-cases.v1', sourceSha: 'be619be7265ce107524cb4ee895279c330269e7e',
  favour: { questId: 'v2vp.vp_K3_01', gain: 10, repeatSameCycle: 0, foreignAccount: 0, giver: 'npc.n21_chi_yen', payKey: 'pay' },
  discount: {
    points: [0, 59, 60, 140, 260], percent: [0, 0, 5, 5, 5], formula: 'floor(basePrice*(100-discountPct)/100)', offShiftPercent: 0,
    policy: 'npc-vendor-map/1 explicit five-row map; dry stationary work only',
    sqlTime: 'floor(extract(epoch from now())*1000), identical to floor(extract(epoch from wallet_ledger.created_at)*1000)',
    tea: { full: 3000, discounted: 2850 }, vending: { full: 10000, discounted: 9500 },
    routeFixtures: 'real mapped NPC IDs, work 0-24 vs sleep 0-24, matching stationary anchors/paths; never derive shift from fake app.nowMs',
    soloIdentity: 'npcAccount() reads npc80:<hudIdentity.playerId>, default solo',
  },
  gifts: {
    likedGain: 6, neutralGain: 1, dislikedGain: 0, slot: 'one per NPC per Vietnam real calendar day', priceMin: 10000, priceMax: 200000,
    inventory: 'one committed owned purchase consumed once; no refund for a disliked gift',
    slotUsed: 'ok:false GIFT_SLOT_USED, NULL completion_key, no unit/relationship write',
    firstDisliked: 'check ORIGINAL slot: reducer GIFT_SLOT_USED also denotes first disliked zero gain; consumes unit+slot',
  },
  buy: {
    purchases: 4, gain: 3, cap: '3 per NPC per game day', offShiftGain: 0,
    requestId: "md5('npc-facts/1:'+lower(accountId)+':'+source+':'+completionId), 8-4-4-4-12",
    list: 'anti-join both completion_key and fixed request_id; ORDER BY id LIMIT 128; no cursor',
    starvation: { ineligiblePrefix: 200, eventualGain: 1 },
  },
  event: { gain: 8, replayGain: 0, foreignAccountGain: 0, blocked: 'PLAN_NEXT7 producer tag/path/export/schema TBD; NXVd remains .job.hold' },
};
const YEN = 'npc.n21_chi_yen', HONG = 'npc.n12_chi_hong';
const TEA = 'obj.tambac-tea', VENDING = 'obj.vending.k2.01';
const DAY_MS = GAME_DAY_S * 1000;
const instant = (day, hour = 10) => EPOCH + day * DAY_MS + Math.floor(hour * DAY_MS / 24);
const tea = reqId => ({ kind: 'tea', objectId: TEA, reqId });
const keyOf = body => `w15:${body.kind}:${body.objectId}:${body.reqId}`;

function vendorFixture(objects, schedule = [{ from: 0, to: 24, activity: 'work' }]) {
  const rows = [
    ['obj.buudien-tea', HONG], ['obj.chosat-tea', 'npc.n23_co_thoa'],
    ['obj.ga-tea', 'npc.n48_co_oanh'], [TEA, YEN], [VENDING, HONG],
  ].map(([objectId, npcId]) => ({ objectId, npcId, workAnchor: npcId + '.a0' }));
  const records = [...new Set(rows.map(r => r.npcId))].map(id => ({ id, schedule: structuredClone(schedule) }));
  const anchors = { points: {}, npcs: {} }, paths = { walkSpeed: 1, rideSpeed: 3, routes: {}, npcBlocks: {} };
  for (const record of records) {
    const anchor = record.id + '.a0', route = anchor + '>' + anchor;
    anchors.points[anchor] = { x: 0, z: 0, face: 0 };
    anchors.npcs[record.id] = { blocks: record.schedule.map(() => ({ dry: anchor, wet: anchor })) };
    paths.routes[route] = { points: [[0, 0]], cum: [0], length: 0 };
    paths.npcBlocks[record.id] = { dry: record.schedule.map(() => route), wet: record.schedule.map(() => route) };
  }
  return { vendorMap: { version: 1, schema: 'npc-vendor-map/1', rows }, records, anchors, paths, objects };
}

async function fixture(t, options = {}) {
  let raw = await createDb({ driver: 'pglite', pgliteDir: options.pgliteDir ?? 'memory' });
  const stops = [], timers = new Set(), sessions = new Map(), events = [], drinks = [], warnings = [], lists = [];
  let at = instant(10), depth = 0, fault, app;
  const db = { ...raw, async tx(fn) {
    let entered = false;
    try { return await raw.tx(async q => {
      entered = true; depth++;
      let rollback = false;
      const inspect = sql => {
        if (!fault?.match.test(sql)) return;
        const mode = fault.mode; fault = undefined;
        if (mode === 'before') throw Error('nx145_transient');
        rollback = true;
      };
      const scoped = { ...q,
        one(sql, args) { inspect(sql); return q.one(sql, args); },
        async query(sql, args) {
          inspect(sql);
          const result = await q.query(sql, args);
          if (sql.includes('FROM wallet_ledger w')) lists.push({ sql, args, count: result.rows.length });
          return result;
        },
      };
      const value = await fn(scoped);
      if (rollback) throw Error('nx145_rollback');
      return value;
    }); } finally { if (entered) depth--; }
  } };
  t.after(async () => {
    for (const stop of stops.reverse()) await stop();
    await raw.close();
    assert.equal(timers.size, 0, 'all scheduler handles disposed');
  });
  await migrate(db);
  const tables = loadWorldTables(), vendorData = options.vendorData ?? vendorFixture(tables.objects);
  const bus = createV2Bus();
  bus.on('v2.relationship.gain', event => events.push({ ...event, txDepth: depth }));
  bus.on('v2.legacy.life.drink', event => drinks.push({ ...event, txDepth: depth }));
  async function mount() {
    for (const stop of stops.splice(0).reverse()) await stop();
    app = { ...createServices(), db, http: createRouter(), bus: createBus({ error() {} }),
      config: { v2: { enabled: true } }, nowMs: () => at, onStop: stop => stops.push(stop),
      log: { warn: (...args) => warnings.push(args) },
      timers: { every() { const handle = {}; timers.add(handle); return () => timers.delete(handle); } },
    };
    app.provide('sessions', { byAccount: sessions });
    app.provide('auth', { verifyAccess: async token => sessions.has(token) ? { sub: token } : null });
    app.provide('chat', { isBanned: async () => false });
    app.provide('playtime', { blocked: async () => ({ blocked: false }) });
    app.provide('v2bus', bus);
    app.provide('quest3Authority', { context: async () => {
      await db.one('SELECT 1');
      return { canPlay: true, dailyLimitReached: false, age: '18+' };
    } });
    // Both real APIs receive the SAME records/anchors/paths, not two fixtures.
    registerNpcs(app, { content: vendorData, context: { vendorMap: vendorData.vendorMap, tables, ...options.context } });
    await registerWorld(app, { tables, vendorData });
  }
  await mount();
  function put(id, objectId = TEA) {
    const socket = tables.transit_geo.objects.find(o => o.id === objectId).interaction;
    const session = sessions.get(id);
    session.lastAcceptT = at;
    Object.assign(session.entity, { x: socket.x, z: socket.z });
  }
  async function account(points = 0, npcId = YEN) {
    const { id } = await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id");
    await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,100000,1)", [id, 'fixture:' + id]);
    await db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)', [id, npcId, points]);
    sessions.set(id, { accountId: id, conn: {}, state: 'active', v: { pending: false }, entity: { x: 0, z: 0, state: 0, mode: 0 } });
    put(id);
    return id;
  }
  async function request(id, method, path, json) {
    let reply;
    await app.http.handle({ method, path, headers: id ? { authorization: 'Bearer ' + id } : {},
      body: async () => Buffer.from(JSON.stringify(json ?? {})) },
    { sent: false, send(status, _headers, body) { this.sent = true; reply = { status, body: JSON.parse(body) }; } });
    return reply;
  }
  const rows = async () => (await db.query("SELECT *,floor(extract(epoch from created_at)*1000)::bigint AS at FROM wallet_ledger WHERE idempotency_key LIKE 'w15:%' ORDER BY id")).rows;
  const receipts = async id => (await db.query('SELECT * FROM v2_npc_rel_receipts WHERE account_id=$1 ORDER BY created_at,request_id', [id])).rows;
  const points = async (id, npcId = YEN) => (await db.one('SELECT points FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, npcId]))?.points ?? 0;
  const get = id => request(id, 'GET', '/v1/npc');
  const buy = (id, body) => request(id, 'POST', '/v1/world/buy', body);
  async function restart() {
    assert.ok(options.pgliteDir && options.pgliteDir !== 'memory');
    for (const stop of stops.splice(0).reverse()) await stop();
    await raw.close();
    raw = await createDb({ driver: 'pglite', pgliteDir: options.pgliteDir });
    for (const name of ['one', 'query', 'exec', 'ping', 'close']) db[name] = raw[name];
    await mount();
  }
  return { db, get raw() { return raw; }, tables, vendorData, bus, events, drinks, warnings, lists, sessions, account, put, request, get, buy, rows, receipts, points, mount, restart,
    npc: () => app.get('npcRel'), setTime: value => { at = value; },
    fault: (match, mode = 'rollback') => { fault = { match, mode }; },
  };
}

async function seed(f, id, reqId, { kind = 'tea', objectId = TEA, source = 'v2_' + kind, amount = -3000, at, key } = {}, q = f.db) {
  const completionId = key ?? keyOf({ kind, objectId, reqId });
  const args = [id, completionId, source, amount];
  // Only explicit time/shift cases override created_at; other seeded rows use SQL's default clock.
  const column = at === undefined ? '' : ',created_at';
  const value = at === undefined ? '' : ',to_timestamp($5::double precision/1000)';
  if (at !== undefined) args.push(at);
  await q.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version${column})
    VALUES($1,$2,$3,$4,50000,50${value})`, args);
  return completionId;
}
const scheduled = () => [
  { from: 0, to: 6, activity: 'sleep' }, { from: 6, to: 18, activity: 'work' }, { from: 18, to: 24, activity: 'sleep' },
];
const worldSource = () => import('../src/game/v2/npc_facts/world_buy.js');
const sourceRow = result => result.sources.find(row => row.source === 'world_buy');
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('NX145 real world-buy + authenticated NPC GET: four debits, +1 each until the +3 cap', async t => {
  const f = await fixture(t), id = await f.account();
  for (let i = 0; i < CASES.buy.purchases; i++) {
    const purchased = await f.buy(id, tea('nx145_red_' + i));
    assert.equal(purchased.status, 200, JSON.stringify(purchased.body));
    assert.equal(purchased.body.balance, 100000 - (i + 1) * CASES.discount.tea.full);
  }
  const before = await f.rows();
  assert.equal(before.length, CASES.buy.purchases);
  assert.deepEqual(before.map(row => row.amount), [-3000, -3000, -3000, -3000]);
  assert.equal(f.drinks.length, 4);
  assert.equal(await f.points(id), 0, 'no relationship before the normal state-read reconciliation');
  const state = await f.get(id);
  assert.equal(state.status, 200, JSON.stringify(state.body));
  assert.equal(state.body.state.npcs[YEN]?.points ?? 0, CASES.buy.gain,
    'four committed vendor purchases must grant +3; unchanged production grants 0');
  assert.equal(await f.points(id), 3);
  assert.deepEqual(await f.rows(), before, 'reconciliation never changes wallet rows or their original timestamps');
  assert.equal(f.drinks.length, 4, 'reconciliation never repeats drink effects');
  assert.deepEqual(f.events.map(event => [event.gained, event.points, event.txDepth]), [[1, 1, 0], [1, 2, 0], [1, 3, 0]]);
  assert.deepEqual((await f.receipts(id)).map(row => row.result.gained).sort(), [0, 1, 1, 1]);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 3);
  assert.equal(f.events.length, 3);
  assert.equal((await f.receipts(id)).length, 4);
});

test('NX145 real 59/60-point purchases: full and discounted receipts each earn one, including the threshold crossing', async t => {
  const f = await fixture(t);
  for (const [i, initial] of CASES.discount.points.entries()) {
    const id = await f.account(initial), body = tea('threshold_' + initial);
    assert.equal((await f.buy(id, body)).status, 200);
    const row = (await f.rows()).find(row => row.account_id === id);
    const expected = Math.floor(CASES.discount.tea.full * (100 - CASES.discount.percent[i]) / 100);
    assert.equal(row.amount, -expected);
    assert.equal((await f.get(id)).body.state.npcs[YEN].points, initial + 1);
    assert.equal(f.events.at(-1).gained, 1);
    if (initial === 59) {
      assert.equal((await f.buy(id, tea('crossed_sixty'))).status, 200);
      assert.equal((await f.rows()).filter(row => row.account_id === id).at(-1).amount, -CASES.discount.tea.discounted);
      assert.equal((await f.get(id)).body.state.npcs[YEN].points, 61);
    }
  }
  const id = await f.account(0, HONG);
  for (let i = 0; i < 4; i++) {
    f.put(id, VENDING);
    assert.equal((await f.buy(id, { kind: 'vending', objectId: VENDING, itemId: 'tea', reqId: 'vend_cap_' + i })).status, 200);
  }
  assert.equal((await f.get(id)).body.state.npcs[HONG].points, 3);
  f.put(id, TEA);
  assert.equal((await f.buy(id, tea('other_npc_cap'))).status, 200);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 1, 'the cap is per NPC');
  assert.ok(f.events.every(event => event.txDepth === 0));
});

test('NX145 original purchase time selects the operator in both shift directions; SQL milliseconds are floored', async t => {
  const tables = loadWorldTables(), vendorData = vendorFixture(tables.objects, scheduled());
  const f = await fixture(t, { vendorData }), off = await f.account(), on = await f.account();
  const offKey = await seed(f, off, 'off_then_on', { at: instant(1, 3) });
  f.setTime(instant(10, 10));
  assert.equal(vendorOf(TEA, instant(10, 10), vendorData), YEN);
  assert.equal((await f.get(off)).body.state.npcs[YEN].points, CASES.buy.offShiftGain);
  const refusal = (await f.receipts(off))[0];
  assert.equal(refusal.completion_key, null);
  assert.equal(refusal.request_id, factRequestId(off, 'world_buy', offKey));
  assert.equal(refusal.result.code, 'COMPLETION_UNAVAILABLE');
  const onKey = await seed(f, on, 'on_then_off', { at: instant(1, 10) });
  f.setTime(instant(10, 3));
  assert.equal(vendorOf(TEA, instant(10, 3), vendorData), null);
  assert.equal((await f.get(on)).body.state.npcs[YEN].points, 1);
  assert.equal((await f.receipts(on))[0].completion_key, 'world_buy:' + onKey);
  const edge = await f.account();
  const edgeKey = await seed(f, edge, 'floor_edge_6', { at: instant(1, 6) + 0.999 });
  const row = (await f.rows()).find(row => row.idempotency_key === edgeKey);
  assert.equal(Number(row.at), instant(1, 6), 'read SQL floor, not a rounded JS timestamp');
  assert.equal((await f.get(edge)).body.state.npcs[YEN].points, 1);
  f.setTime(instant(11, 10));
  assert.equal((await f.get(off)).body.state.npcs[YEN].points, 0, 'an off-shift refusal stays terminal on a later day');
  assert.equal((await f.receipts(off)).length, 1);
  assert.equal(f.events.length, 2);
});

test('NX145 delayed reconciliation uses the reducer application day and consumes the capped fourth receipt forever', async t => {
  const tables = loadWorldTables(), f = await fixture(t, { vendorData: vendorFixture(tables.objects, scheduled()) });
  const id = await f.account(), keys = [];
  for (let day = 1; day <= 4; day++) keys.push(await seed(f, id, 'delayed_day_' + day, { at: instant(day, 10) }));
  const before = await f.rows();
  f.setTime(instant(30, 3));
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 3);
  let rel = await f.db.one('SELECT * FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, YEN]);
  assert.equal(Number(rel.buy_game_day), 30);
  assert.deepEqual(rel.flags.g12.purchaseDays, { 30: 3 });
  const receipts = await f.receipts(id);
  assert.equal(receipts.length, 4);
  assert.equal(receipts.find(row => row.completion_key === 'world_buy:' + keys[3]).result.gained, 0);
  f.setTime(instant(31, 10));
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 3, 'the fourth receipt cannot wait for a fresh cap');
  assert.equal(f.events.length, 3);
  assert.deepEqual(await f.rows(), before);
  await seed(f, id, 'delayed_new_fact', { at: instant(1, 10) });
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 4, 'a still-pending old purchase does not expire');
  rel = await f.db.one('SELECT flags FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, YEN]);
  assert.deepEqual(rel.flags.g12.purchaseDays, { 30: 3, 31: 1 });
  assert.equal(f.drinks.length, 0);
});

test('NX145 same/new request replay and concurrent drains keep one durable gain per purchase', async t => {
  const f = await fixture(t), id = await f.account(), body = tea('replay_original');
  const first = await f.buy(id, body);
  assert.equal(first.status, 200);
  assert.deepEqual(await f.buy(id, body), { status: 200, body: { ...first.body, replay: true } });
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 1);
  // Replays reference a real committed API receipt; no synthetic trusted fact.
  const intent = { source: 'world_buy', completionId: keyOf(body), requestId: factRequestId(id, 'world_buy', keyOf(body)) };
  assert.equal((await f.npc().trustedCompletion(id, intent)).gained, 1);
  assert.equal((await f.npc().trustedCompletion(id, { ...intent, requestId: randomUUID() })).gained, 1);
  const drained = await Promise.all(Array.from({ length: 8 }, () => drainNpcCompletions(f.db, id)));
  assert.ok(drained.every(result => sourceRow(result).listed === 0));
  assert.equal(await f.points(id), 1); assert.equal(f.events.length, 1); assert.equal(f.drinks.length, 1);
  assert.equal((await f.receipts(id)).length, 2);
  assert.equal((await f.receipts(id)).filter(row => row.completion_key !== null).length, 1);
  assert.equal((await f.buy(id, tea('replay_new_purchase'))).status, 200);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 2);
  assert.equal((await f.rows()).length, 2); assert.equal(f.drinks.length, 2); assert.equal(f.events.length, 2);
});

test('NX145 pending real purchases drain concurrently, survive a database restart, and cannot reuse a capped receipt tomorrow', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nx145-committed-'));
  const f = await fixture(t, { pgliteDir: dir }), id = await f.account();
  t.after(() => rm(dir, { recursive: true, force: true }));
  const bodies = Array.from({ length: 4 }, (_, i) => tea('pending_concurrent_' + i));
  for (const body of bodies) assert.equal((await f.buy(id, body)).status, 200);
  const before = await f.rows();
  const results = await Promise.all(Array.from({ length: 8 }, () => drainNpcCompletions(f.db, id)));
  assert.deepEqual(results.map(result => sourceRow(result).listed), [4, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(await f.points(id), 3); assert.equal(f.events.length, 3);
  const cappedKey = keyOf(bodies[3]), cappedIntent = { source: 'world_buy', completionId: cappedKey, requestId: factRequestId(id, 'world_buy', cappedKey) };
  assert.equal((await f.npc().trustedCompletion(id, cappedIntent)).gained, 0);
  await f.restart();
  f.setTime(instant(11));
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 3);
  assert.equal((await f.npc().trustedCompletion(id, { ...cappedIntent, requestId: randomUUID() })).gained, 0);
  for (const body of bodies) assert.equal((await f.buy(id, body)).body.replay, true);
  assert.deepEqual(await f.rows(), before);
  assert.equal(f.events.length, 3); assert.equal(f.drinks.length, 4);
  // The current day is already capped when this delayed receipt arrives.
  f.setTime(instant(10));
  const delayed = await seed(f, id, 'already_capped_day', { at: instant(1) });
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 3);
  assert.equal((await f.receipts(id)).find(row => row.completion_key === 'world_buy:' + delayed).result.gained, 0);
  f.setTime(instant(12));
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 3);
  assert.equal(f.events.length, 3, 'capped/replayed receipts emit no gain after restart or day change');
});

test('NX145 200 terminal refusals cannot starve an eligible receipt across bounded drains and a disk restart', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nx145-backlog-'));
  const tables = loadWorldTables(), f = await fixture(t, { pgliteDir: dir, vendorData: vendorFixture(tables.objects, scheduled()) });
  t.after(() => rm(dir, { recursive: true, force: true }));
  const id = await f.account();
  await f.db.tx(async q => {
    for (let i = 0; i < CASES.buy.starvation.ineligiblePrefix; i++)
      await seed(f, id, 'prefix_' + String(i).padStart(4, '0'), { at: instant(1, 3) }, q);
    await seed(f, id, 'eligible_after_prefix', { at: instant(1, 10) }, q);
  });
  const before = await f.rows();
  const first = await drainNpcCompletions(f.db, id);
  assert.deepEqual([sourceRow(first).listed, first.processed, first.refused, first.applied], [128, 128, 128, 0]);
  assert.equal((await f.receipts(id)).length, 128);
  await f.restart();
  const second = await drainNpcCompletions(f.db, id);
  assert.deepEqual([sourceRow(second).listed, second.processed, second.refused, second.applied], [73, 73, 72, 1]);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, CASES.buy.starvation.eventualGain);
  const receipts = await f.receipts(id);
  assert.equal(receipts.filter(row => row.result.ok === false && row.completion_key === null).length, 200);
  assert.equal(receipts.length, 201);
  const expected = new Set(before.map(row => factRequestId(id, 'world_buy', row.idempotency_key)));
  assert.deepEqual(new Set(receipts.map(row => row.request_id)), expected);
  assert.deepEqual(await f.rows(), before);
  assert.deepEqual(f.lists.map(row => row.count), [128, 73, 0]);
  assert.ok(f.lists.every(row => row.args[0] === id && row.args[2] === 128));
  assert.equal(f.events.length, 1); assert.equal(f.drinks.length, 0);
  console.log('NX145 backlog', JSON.stringify({ pages: f.lists.map(row => row.count), refusals: 200, gains: 1, restart: true }));
});

test('NX145 both anti-joins work: completion under a different request ID and SQL/JS fixed MD5 refusal identity', async t => {
  const f = await fixture(t), id = await f.account(), body = tea('different_request');
  await f.buy(id, body);
  const first = await f.npc().trustedCompletion(id, { source: 'world_buy', completionId: keyOf(body), requestId: randomUUID() });
  assert.equal(first.gained, 1);
  assert.equal(sourceRow(await drainNpcCompletions(f.db, id)).listed, 0, 'completion_key alone excludes an earlier success');
  const refused = await seed(f, id, 'fixed_refusal', { amount: -2999 });
  assert.equal(sourceRow(await drainNpcCompletions(f.db, id)).listed, 1);
  const md5 = await f.db.one("SELECT md5('npc-facts/1:'||$1::uuid::text||':world_buy:'||$2)::uuid AS id", [id.toUpperCase(), refused]);
  assert.equal(md5.id, factRequestId(id.toUpperCase(), 'world_buy', refused));
  assert.equal(sourceRow(await drainNpcCompletions(f.db, id)).listed, 0, 'fixed request_id excludes a NULL-key refusal');
  assert.equal((await f.receipts(id)).length, 2); assert.equal(f.events.length, 1);
});

test('NX145 source validates account, kind, exact immutable full/discount item identity and excludes non-purchases', async t => {
  const f = await fixture(t), id = await f.account(), other = await f.account();
  const plugin = await worldSource(), ctx = { ...f.vendorData, tables: f.tables, limit: 128 };
  const valid = [];
  for (const amount of [3000, 2850]) valid.push(await seed(f, id, 'tea_amount_' + amount, { amount: -amount }));
  for (const amount of [8000, 7600, 10000, 9500, 12000, 11400])
    valid.push(await seed(f, id, 'vend_amount_' + amount, { kind: 'vending', objectId: VENDING, amount: -amount }));
  await f.db.tx(async q => {
    for (const key of valid) {
      const fact = await plugin.resolve(q, id, key, ctx);
      assert.deepEqual(fact, { kind: 'buy', npcId: key.includes(':vending:') ? HONG : YEN, completionId: key });
      assert.equal(await plugin.resolve(q, other, key, ctx), null);
    }
  });
  const invalid = [];
  for (const [source, amount, req] of [['v2_vending', -3000, 'kind_source'], ['v2_tea', -2999, 'wrong_amount'],
    ['v2_tea', 3000, 'credit_positive'], ['front_refund', 2850, 'refund_positive'], ['npc_gift', -3000, 'gift_not_buy'],
    ['quan_meal', -3000, 'player_meal'], ['v2_tap', -3000, 'tap_wrong_key']])
    invalid.push(await seed(f, id, req, { source, amount }));
  for (const kind of ['tap', 'fuel', 'bus', 'ferry'])
    invalid.push(await seed(f, id, 'excluded_' + kind, { kind, source: 'v2_tea' }));
  invalid.push(await seed(f, id, 'wrong_object_kind', { kind: 'vending', objectId: TEA, source: 'v2_vending' }));
  invalid.push(await seed(f, id, 'no_such_vendor', { objectId: 'obj.missing' }));
  const unmapped = f.tables.objects.positions.find(o => o.kind === 'tea_stall' && !f.vendorData.vendorMap.rows.some(r => r.objectId === o.id));
  invalid.push(await seed(f, id, 'unmapped_vendor', { objectId: unmapped.id }));
  for (const key of ['w15:tea:' + TEA + ':short', 'w15:tea:' + TEA + ':BAD_UPPER', keyOf(tea('newline_key')) + '\n',
    'w15:tea:' + TEA + ':' + 'z'.repeat(170), 'legacy:tea:' + TEA + ':legacy_key'])
    invalid.push(await seed(f, id, '', { key }));
  await f.db.tx(async q => {
    for (const key of invalid) assert.equal(await plugin.resolve(q, id, key, ctx), null, key);
    const listed = await plugin.list(q, id, ctx);
    assert.ok(valid.every(key => listed.includes(key)));
    assert.ok(invalid.filter(key => listed.includes(key)).every(key => ['kind_source', 'wrong_amount'].some(suffix => key.endsWith(suffix))));
  });
  const result = await f.get(id);
  assert.equal(result.status, 200);
  assert.equal(result.body.state.npcs[YEN].points, 2);
  assert.equal(result.body.state.npcs[HONG].points, 3);
  assert.equal((await f.get(other)).body.state.npcs[YEN].points, 0);
  assert.equal(f.drinks.length, 0);
  assert.equal((await f.receipts(id)).filter(row => !row.result.ok).length, 2);
});

test('NX145 query/content faults and relationship rollback leave no receipt or notification and retry cleanly', async t => {
  const f = await fixture(t), id = await f.account();
  assert.equal((await f.buy(id, tea('transient_purchase'))).status, 200);
  const before = await f.rows();
  f.fault(/FROM wallet_ledger w/, 'before');
  assert.equal(sourceRow(await drainNpcCompletions(f.db, id)).failed, 1);
  assert.equal((await f.receipts(id)).length, 0); assert.equal(f.events.length, 0);
  f.fault(/SELECT source,amount,floor/, 'before');
  assert.equal(sourceRow(await drainNpcCompletions(f.db, id)).failed, 1);
  assert.equal((await f.receipts(id)).length, 0); assert.equal(f.events.length, 0);
  f.fault(/INSERT INTO v2_npc_rel\(/);
  assert.equal(sourceRow(await drainNpcCompletions(f.db, id)).failed, 1);
  assert.equal(await f.points(id), 0); assert.equal((await f.receipts(id)).length, 0); assert.equal(f.events.length, 0);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 1);
  assert.deepEqual(await f.rows(), before); assert.equal(f.drinks.length, 1);
  assert.deepEqual(f.events.map(event => event.txDepth), [0]);
  const brokenContext = { tables: null }, broken = await fixture(t, { context: brokenContext }), bid = await broken.account();
  await broken.buy(bid, tea('content_retry'));
  assert.equal(sourceRow(await drainNpcCompletions(broken.db, bid)).failed, 1);
  assert.equal((await broken.receipts(bid)).length, 0);
  brokenContext.tables = broken.tables;
  await broken.mount();
  assert.equal((await broken.get(bid)).body.state.npcs[YEN].points, 1);
  assert.equal(broken.events.length, 1);
});

test('NX145 list parameterizes exact mapped prefixes, escapes LIKE wildcards, and never accepts an unbounded limit', async t => {
  const f = await fixture(t), id = await f.account(), other = await f.account(), plugin = await worldSource();
  const ctx = structuredClone({ ...f.vendorData, tables: f.tables, limit: 2 });
  const objectId = 'obj.test_mapped-tea';
  ctx.vendorMap.rows = [{ objectId, npcId: YEN, workAnchor: YEN + '.a0' }];
  ctx.tables.objects.positions.push({ ...ctx.tables.objects.positions.find(row => row.id === TEA), id: objectId });
  const own = [];
  for (let i = 0; i < 3; i++) own.push(await seed(f, id, 'exact_prefix_' + i, { objectId }));
  await seed(f, id, 'wildcard_lookalike', { objectId: 'obj.testXmapped-tea' });
  await seed(f, other, 'foreign_prefix', { objectId });
  await f.db.tx(async q => {
    assert.deepEqual(await plugin.list(q, id, ctx), own.slice(0, 2), 'stable ledger ID order and bound');
    assert.equal((await plugin.resolve(q, id, own[0], ctx)).npcId, YEN);
  });
  const query = f.lists.at(-1);
  assert.deepEqual(query.args, [id, ['w15:tea:obj.test\\_mapped-tea:%'], 2]);
  assert.ok(!query.sql.includes(objectId), 'object IDs are bound parameters');
  for (const limit of [0, 129, 1000000, null, NaN]) {
    const unbounded = { ...ctx, limit };
    // null is an omitted bound, so it must still be safely capped at 128.
    if (limit === null) assert.equal((await f.db.tx(q => plugin.list(q, id, unbounded))).length, 3);
    else await f.db.tx(q => assert.rejects(plugin.list(q, id, unbounded), /npc_world_buy_limit/));
  }
});

test('NX145 real route rollback, uncommitted source, account/client spoofing never create a gain', async t => {
  const f = await fixture(t), id = await f.account(), foreign = await f.account();
  f.fault(/WITH prior AS MATERIALIZED/);
  assert.equal((await f.buy(id, tea('route_rollback'))).status, 503);
  assert.equal((await f.rows()).length, 0); assert.equal(f.drinks.length, 0);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 0);
  const staged = deferred(), release = deferred();
  const transaction = f.db.tx(async q => {
    await seed(f, id, 'uncommitted_row', {}, q);
    staged.resolve(); await release.promise;
    throw Error('source_rollback');
  });
  const rolledBack = assert.rejects(transaction, /source_rollback/);
  await staged.promise;
  let settled = false;
  const draining = drainNpcCompletions(f.db, id).then(value => { settled = true; return value; });
  await new Promise(setImmediate);
  assert.equal(settled, false, 'a normal drain cannot consume an uncommitted row');
  release.resolve(); await rolledBack;
  assert.equal(sourceRow(await draining).listed, 0);
  assert.equal((await f.rows()).length, 0); assert.equal((await f.receipts(id)).length, 0);
  for (const patch of [{ accountId: foreign }, { vendorId: YEN }, { amount: 1 }, { at: instant(1) }, { gameDay: 1 }, { points: 60 }])
    assert.equal((await f.buy(id, { ...tea('spoof_request'), ...patch })).status, 400);
  assert.equal((await f.request(id, 'POST', '/v1/npc/buy', { npcId: YEN })).status, 404);
  assert.equal((await f.request(id, 'POST', '/v1/npc/talk', { npcId: YEN, requestId: randomUUID(), completionId: 'spoof' })).status, 400);
  assert.equal((await f.request(null, 'POST', '/v1/world/buy', tea('missing_auth'))).status, 401);
  assert.equal((await f.buy(id, tea('owned_purchase'))).status, 200);
  assert.equal((await f.buy(foreign, tea('owned_purchase'))).status, 409);
  assert.equal((await f.get(foreign)).body.state.npcs[YEN].points, 0);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 1);
  assert.equal(f.events.length, 1); assert.equal(f.drinks.length, 1);
});

test('NX145 lazy production map/tables and untouched loader discover all five authored roles', async t => {
  const data = loadVendorData(), f = await fixture(t, { vendorData: data, context: { vendorMap: undefined, tables: undefined } });
  const id = await f.account();
  for (const [i, row] of data.vendorMap.rows.entries()) {
    const kind = row.objectId === VENDING ? 'vending' : 'tea';
    await seed(f, id, 'default_load_' + i, { kind, objectId: row.objectId, amount: kind === 'tea' ? -2850 : -9500, at: instant(1, 10) });
  }
  f.setTime(instant(20, 3));
  const state = await f.get(id);
  assert.equal(state.status, 200);
  assert.equal(state.body.state.npcs[YEN].points, 1);
  assert.equal(state.body.state.npcs[HONG].points, 2);
  assert.equal(state.body.state.npcs['npc.n23_co_thoa'].points, 1);
  assert.equal(state.body.state.npcs['npc.n48_co_oanh'].points, 1);
  assert.equal((await f.receipts(id)).length, 5);
  assert.equal(f.events.length, 5); assert.equal(f.drinks.length, 0); assert.equal(f.warnings.length, 0);
});

test('NX145 missing/corrupt map, prices, schedule or paths throw transiently; no terminal null for broken content', async t => {
  const f = await fixture(t), id = await f.account(), completionId = await seed(f, id, 'corrupt_inputs');
  const plugin = await worldSource();
  const good = { ...f.vendorData, tables: f.tables, limit: 128 };
  const mutations = [
    c => { c.vendorMap = null; }, c => { c.vendorMap.schema = 'bad'; }, c => { c.records = []; },
    c => { c.anchors = null; }, c => { c.paths = {}; }, c => { delete c.paths.routes[Object.keys(c.paths.routes)[0]]; },
    c => { c.records[0].schedule[0].to = 20; }, c => { c.tables = null; },
    c => { c.tables.objects.rows.find(row => row.id === 'tea_stall').price = '3000'; },
    c => { c.tables.world_v2.vending[0].price = 9500; },
    c => { c.tables.world_v2.vending.push({ ...c.tables.world_v2.vending[0] }); },
  ];
  for (const mutate of mutations) {
    const ctx = structuredClone(good); mutate(ctx);
    await f.db.tx(async q => {
      await assert.rejects(plugin.list(q, id, ctx), TypeError);
      await assert.rejects(plugin.resolve(q, id, completionId, ctx), TypeError);
    });
  }
  const retry = structuredClone(good);
  const paths = retry.paths; retry.paths = null;
  await f.db.tx(q => assert.rejects(plugin.list(q, id, retry), TypeError));
  retry.paths = paths;
  assert.equal((await f.db.tx(q => plugin.list(q, id, retry))).length, 1, 'content cache retries a failed load');
  assert.equal((await f.receipts(id)).length, 0); assert.equal(f.events.length, 0);
  assert.equal((await f.get(id)).body.state.npcs[YEN].points, 1);
});
