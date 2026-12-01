import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createBus, createServices } from '../src/app.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { register, loadWorldTables, loadVendorData } from '../src/api/world_v2.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH } from '../../js/shared/v2/clock.js';
import { vendorOf } from '../../js/shared/v2/npc80/vendor.js';
import { relLevel, discountPct } from '../../js/shared/v2/npc80/rel.js';
import { quote } from '../../js/shared/v2/world/objects.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const YEN = 'npc.n21_chi_yen', HONG = 'npc.n12_chi_hong';
const TEA = 'obj.tambac-tea', VENDING = 'obj.vending.k2.01';
// Real mapped identities; stationary all-day blocks make route tests independent
// of SQL now(). App time only controls session freshness, never vendor shifts.
function vendorFixture(objects, activity = 'work') {
  const rows = [
    { objectId: TEA, npcId: YEN, workAnchor: YEN + '.a0' },
    { objectId: VENDING, npcId: HONG, workAnchor: HONG + '.a0' },
  ];
  const records = [YEN, HONG].map(id => ({ id, schedule: [{ from: 0, to: 24, activity }] }));
  const anchors = { points: {}, npcs: {} }, paths = { walkSpeed: 1, rideSpeed: 3, routes: {}, npcBlocks: {} };
  for (const id of [YEN, HONG]) {
    const anchor = id + '.a0', route = anchor + '>' + anchor;
    anchors.points[anchor] = { x: 0, z: 0, face: 0 };
    anchors.npcs[id] = { blocks: records.find(r => r.id === id).schedule.map(() => ({ dry: anchor, wet: anchor })) };
    paths.routes[route] = { points: [[0, 0]], cum: [0], length: 0 };
    paths.npcBlocks[id] = { dry: records.find(r => r.id === id).schedule.map(() => route) };
  }
  return { vendorMap: { version: 1, schema: 'npc-vendor-map/1', rows }, records, anchors, paths, objects };
}

async function fixture(t, options = {}) {
  let db = await createDb({ driver: 'pglite', pgliteDir: options.pgliteDir ?? 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const tables = loadWorldTables(), sessions = new Map(), contexts = new Map(), effects = [];
  const vendorData = options.vendorData ?? vendorFixture(tables.objects);
  let at = EPOCH + GAME_DAY_S * 1000 * 10 / 24, world, routes;
  async function mount(extra = {}) {
    await world?.stop();
    const services = createServices(), bus = createV2Bus();
    routes = new Map();
    services.provide('sessions', { byAccount: sessions });
    services.provide('v2bus', bus);
    services.provide('auth', { verifyAccess: async token => sessions.has(token) ? { sub: token } : null });
    services.provide('quest3Authority', { context: async id => {
      await db.one('SELECT 1'); // same cold authority DB seam as production
      return contexts.get(id) ?? { canPlay: true, dailyLimitReached: false };
    } });
    bus.on('v2.legacy.life.drink', p => effects.push(p));
    const app = { ...services, db, config: { v2: { enabled: true } }, bus: createBus({ error() {} }),
      nowMs: () => at, log: { warn() {} }, onStop() {}, timers: { every: () => () => {} },
      http: { get: (p, f) => routes.set('GET ' + p, f), post: (p, f) => routes.set('POST ' + p, f) } };
    world = await register(app, { tables, vendorData, ...extra });
    return { app, world };
  }
  await mount();
  t.after(() => world.stop());
  async function account(points = 60, balance = 100000, npcId = YEN, band = '18+') {
    const { id } = await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id', [band]);
    await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,$3,1)", [id, 'fixture:' + id, balance]);
    await db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)', [id, npcId, points]);
    sessions.set(id, { accountId: id, conn: {}, state: 'active', v: { pending: false }, entity: { x: 0, z: 0, state: 0, mode: 0 }, lastAcceptT: at });
    put(id, TEA);
    return id;
  }
  function put(id, objectId) {
    const socket = tables.transit_geo.objects.find(o => o.id === objectId).interaction;
    Object.assign(sessions.get(id), { state: 'active', lastAcceptT: at });
    Object.assign(sessions.get(id).entity, { x: socket.x, z: socket.z });
  }
  const buy = (id, body) => routes.get('POST /v1/world/buy')({ headers: { authorization: 'Bearer ' + id }, json: body });
  const rows = async () => (await db.query("SELECT *,floor(extract(epoch from created_at)*1000)::bigint AS at FROM wallet_ledger WHERE idempotency_key LIKE 'w15:%' ORDER BY id")).rows;
  async function restart() {
    await world.stop(); await db.close();
    db = await createDb({ driver: 'pglite', pgliteDir: options.pgliteDir });
    await mount();
  }
  return { get db() { return db; }, tables, vendorData, sessions, contexts, effects, account, put, buy, rows, mount, restart,
    setNow: value => at = value };
}
const tea = reqId => ({ kind: 'tea', objectId: TEA, reqId });
const refuses = (pending, code, status = 409) => assert.rejects(pending, e => e.status === status && e.message === code);

test('NX96 online registered buy: 60 points and stationary work debit tea 2850', async t => {
  const f = await fixture(t), id = await f.account();
  const result = await f.buy(id, tea('nx96_red_tea'));
  assert.equal(result.ok, true);
  assert.equal((await f.rows())[0].amount, -2850, 'Quen tea must debit 2850, base debits 3000');
  assert.equal(result.balance, 100000 - 2850);
  assert.equal(f.effects[0].amount, 2850);
});

test('NX96 online threshold, mapped vending and shared higher levels; unmapped/default/foreign points remain full price', async t => {
  const f = await fixture(t);
  for (const points of [0, 59, 60, 140, 260]) {
    const id = await f.account(points), body = tea('threshold_' + points);
    const expected = Math.floor(3000 * (100 - discountPct(relLevel(points))) / 100);
    const result = await f.buy(id, body);
    assert.equal(result.balance, 100000 - expected);
    assert.equal(f.effects.at(-1).amount, expected);
    assert.equal((await f.db.one('SELECT points FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, YEN])).points, points, 'NX96 grants no gain');
  }
  const id = await f.account(60, 100000, HONG);
  f.put(id, VENDING);
  assert.equal((await f.buy(id, { kind: 'vending', objectId: VENDING, itemId: 'tea', reqId: 'vending_tea' })).balance, 90500);
  assert.equal(f.effects.at(-1).amount, 9500);
  const unfamiliar = await f.account(59, 100000, HONG); f.put(unfamiliar, VENDING);
  assert.equal((await f.buy(unfamiliar, { kind: 'vending', objectId: VENDING, itemId: 'tea', reqId: 'vending_59' })).balance, 90000);
  const unmapped = f.tables.objects.positions.find(o => o.kind === 'tea_stall' && ![TEA, 'obj.buudien-tea', 'obj.chosat-tea', 'obj.ga-tea'].includes(o.id)).id;
  f.put(id, unmapped);
  assert.equal((await f.buy(id, { kind: 'tea', objectId: unmapped, reqId: 'unmapped_tea' })).balance, 87500);
  const other = await f.account(59);
  assert.equal((await f.buy(other, tea('other_account'))).balance, 97000);
  await f.db.query('DELETE FROM v2_npc_rel WHERE account_id=$1', [other]);
  assert.equal((await f.buy(other, tea('missing_points'))).balance, 94000);
});

test('NX96 online sleep/moving/invalid-map fail closed independently of fake app time', async t => {
  const f = await fixture(t), id = await f.account(260);
  for (const mode of ['sleep', 'moving', 'invalid']) {
    const data = vendorFixture(f.tables.objects, mode === 'sleep' ? 'sleep' : 'work');
    if (mode === 'moving') for (const route of Object.values(data.paths.routes)) {
      route.length = GAME_DAY_S * 100; route.points = [[0, 0], [1, 1]]; route.cum = [0, route.length];
    }
    if (mode === 'invalid') data.vendorMap.rows[0].npcId = 'npc.n99_missing';
    await f.mount({ vendorData: data });
    // Contradictory app time proves shift is not selected from this clock.
    f.setNow(EPOCH + GAME_DAY_S * 1000 * 3 / 24); f.put(id, TEA);
    await f.buy(id, tea('full_' + mode));
    assert.equal((await f.rows()).at(-1).amount, -3000, mode);
  }
});

test('NX96 real production route price equals vendor policy at immutable ledger SQL created_at', async t => {
  const f = await fixture(t), data = loadVendorData();
  await f.mount({ vendorData: undefined }); // default loader, not fixture-only attribution
  for (const [i, mapping] of data.vendorMap.rows.entries()) {
    const id = await f.account(60, 100000, mapping.npcId);
    f.setNow(EPOCH + (i % 2 ? 3 : 10) * GAME_DAY_S * 1000 / 24);
    f.put(id, mapping.objectId);
    const kind = mapping.objectId === VENDING ? 'vending' : 'tea';
    const body = { kind, objectId: mapping.objectId, reqId: 'production_' + i, ...(kind === 'vending' ? { itemId: 'tea' } : {}) };
    const result = await f.buy(id, body), row = (await f.rows()).at(-1);
    const at = Number(row.at), vendorId = vendorOf(mapping.objectId, at, data);
    const points = vendorId ? (await f.db.one('SELECT points FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, vendorId]))?.points ?? 0 : 0;
    const full = quote(f.tables, kind, { objectId: body.objectId, itemId: body.itemId }).price;
    const expected = Math.floor(full * (100 - discountPct(relLevel(points))) / 100);
    assert.equal(row.amount, -expected);
    assert.equal(result.balance, 100000 - expected);
    assert.equal(f.effects.at(-1).amount, expected);
    // Read SQL conversion directly; JS Date loses sub-millisecond precision.
    assert.ok(Math.abs(at - Date.now()) < 120000);
    console.log('NX96 production SQL instant', JSON.stringify({ objectId: body.objectId, at, vendorId, points, full, charged: -row.amount }));
  }
});

test('NX96 online immutable full/discounted replays bypass shift/points/funds/session and both receipt lookup paths', async t => {
  const f = await fixture(t), id = await f.account(), body = tea('replay_discount');
  const first = await f.buy(id, body);
  const full = tea('replay_legacy_full');
  await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'v2_tea',-3000,84231,50)", [id, `w15:tea:${TEA}:${full.reqId}`]);
  const vending = [];
  for (const [itemId, amounts] of [['water', [8000, 7600]], ['tea', [10000, 9500]], ['juice', [12000, 11400]]]) {
    for (const amount of amounts) {
      const body = { kind: 'vending', objectId: VENDING, itemId, reqId: 'legacy_vend_' + amount };
      await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'v2_vending',$3,81234,60)", [id, `w15:vending:${VENDING}:${body.reqId}`, -amount]);
      vending.push(body);
    }
  }
  const before = await f.rows();
  await f.db.query('UPDATE v2_npc_rel SET points=0 WHERE account_id=$1', [id]);
  await f.mount({ vendorData: vendorFixture(f.tables.objects, 'sleep') });
  f.setNow(EPOCH + 100 * GAME_DAY_S * 1000); f.sessions.get(id).lastAcceptT = -1;
  f.sessions.get(id).entity.x = 1500; f.contexts.set(id, { canPlay: false, dailyLimitReached: true });
  assert.deepEqual(await f.buy(id, body), { ...first, replay: true });
  assert.deepEqual(await f.buy(id, full), { ok: true, balance: 84231, replay: true });
  const tx = f.db.tx;
  let missed = 0, ledgerReplays = 0;
  f.db.tx = fn => tx(q => fn({ ...q, one: async (sql, args) => {
    const row = await q.one(sql, args);
    if (sql.startsWith('SELECT account_id,source,amount,balance,balance_version FROM wallet_ledger') && missed++ === 0) return null;
    if (sql.startsWith('WITH prior AS MATERIALIZED')) { assert.equal(row.already, true); ledgerReplays++; }
    return row;
  } }));
  try { assert.deepEqual(await f.buy(id, body), { ...first, replay: true }); } finally { f.db.tx = tx; }
  assert.equal(ledgerReplays, 1);
  for (const body of vending) assert.deepEqual(await f.buy(id, body), { ok: true, balance: 81234, replay: true });
  assert.deepEqual(await f.rows(), before);
  assert.equal(f.effects.length, 1);
});

test('NX96 discounted ledger.already replay passes stored amount and never repeats drink', async t => {
  const f = await fixture(t), id = await f.account(), body = tea('ledger_already');
  const first = await f.buy(id, body), tx = f.db.tx;
  await f.db.query('UPDATE v2_npc_rel SET points=0 WHERE account_id=$1', [id]);
  await f.mount({ vendorData: vendorFixture(f.tables.objects, 'sleep') });
  f.contexts.set(id, { canPlay: false, dailyLimitReached: true }); f.sessions.get(id).lastAcceptT = -1;
  let reads = 0, ledgerReplays = 0;
  // Emulate pre-read misses while preserving the real SQL ledger. The account
  // and advisory locks preclude this race in normal operation.
  f.db.tx = fn => tx(q => fn({ ...q, one: async (sql, args) => {
    const row = await q.one(sql, args);
    if (sql.startsWith('SELECT account_id,source,amount,balance,balance_version FROM wallet_ledger') && reads++ === 0) return null;
    if (sql.startsWith('WITH prior AS MATERIALIZED')) { assert.equal(row.already, true); ledgerReplays++; assert.equal(args[3], -2850); }
    return row;
  } }));
  try { assert.deepEqual(await f.buy(id, body), { ...first, replay: true }); } finally { f.db.tx = tx; }
  assert.equal(ledgerReplays, 1);
  assert.equal((await f.rows()).length, 1); assert.equal(f.effects.length, 1);
  await f.db.query('UPDATE v2_npc_rel SET points=60 WHERE account_id=$1', [id]);
  await f.mount(); f.contexts.clear(); f.put(id, TEA);
  reads = 0; ledgerReplays = 0;
  f.db.tx = fn => tx(q => fn({ ...q, one: async (sql, args) => {
    const row = await q.one(sql, args);
    if (sql.startsWith('SELECT floor(extract(epoch from now())')) return { ...row, stored: null };
    if (sql.startsWith('SELECT account_id,source,amount,balance,balance_version FROM wallet_ledger') && reads++ === 0) return null;
    if (sql.startsWith('WITH prior AS MATERIALIZED')) { assert.equal(row.already, true); ledgerReplays++; assert.equal(args[3], -2850); }
    return row;
  } }));
  try { assert.deepEqual(await f.buy(id, body), { ...first, replay: true }); } finally { f.db.tx = tx; }
  assert.equal(ledgerReplays, 2, 'late ledger.already also revalidates the stored price without repeating effect');
  assert.equal((await f.rows()).length, 1); assert.equal(f.effects.length, 1);
});

test('NX96 online union price collisions and item swaps reject full-discount intersections', async t => {
  const f = await fixture(t), id = await f.account(60, 100000, HONG);
  f.put(id, VENDING);
  const body = { kind: 'vending', objectId: VENDING, itemId: 'tea', reqId: 'union_replay' };
  await f.buy(id, body);
  for (const itemId of ['water', 'juice']) await refuses(f.buy(id, { ...body, itemId }), 'idempotency_conflict');
  for (const collision of [9500, 10000]) {
    f.tables.world_v2.vending.find(i => i.id === 'water').price = collision;
    await refuses(f.buy(id, { ...body, reqId: 'union_' + collision }), 'ambiguous_item');
    await refuses(f.buy(id, { ...body, itemId: 'water', reqId: 'union_other_' + collision }), 'ambiguous_item');
  }
  assert.equal((await f.rows()).length, 1); assert.equal(f.effects.length, 1);
});

test('NX96 online funds/atomic rollback/concurrent buys/account-source-amount spoofing and eligibility', async t => {
  const f = await fixture(t), poor = await f.account(60, 2849), exact = await f.account(60, 2850), other = await f.account();
  await refuses(f.buy(poor, tea('poor_discount')), 'insufficient_funds');
  const competing = await Promise.allSettled(['competing_a', 'competing_b'].map(k => f.buy(exact, tea(k))));
  assert.equal(competing.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(competing.find(r => r.status === 'rejected').reason.message, 'insufficient_funds');
  const body = tea('concurrent_same'), results = await Promise.all(Array.from({ length: 4 }, () => f.buy(other, body)));
  assert.equal(results.filter(r => !r.replay).length, 1);
  await refuses(f.buy(poor, body), 'idempotency_conflict');
  for (const patch of [{ vendorId: YEN }, { points: 260 }, { accountId: other }, { amount: 1 }, { at: EPOCH }])
    await refuses(f.buy(poor, { ...tea('spoof_claims'), ...patch }), 'invalid_request', 400);
  const before = (await f.rows()).length, effects = f.effects.length, tx = f.db.tx;
  f.db.tx = fn => tx(async q => { await fn(q); throw Error('forced_rollback'); });
  try { await refuses(f.buy(other, tea('rollback_discount')), 'service_unavailable', 503); } finally { f.db.tx = tx; }
  assert.equal((await f.rows()).length, before); assert.equal(f.effects.length, effects);
  assert.equal((await f.buy(other, tea('rollback_discount'))).replay, false);
  for (const [source, amount, name] of [['wrong_source', -2850, 'bad_source'], ['v2_tea', -2849, 'bad_amount']]) {
    await f.db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,$3,$4,12345,90)', [other, `w15:tea:${TEA}:${name}`, source, amount]);
    await refuses(f.buy(other, tea(name)), 'idempotency_conflict');
  }
  const under = await f.account(60, 100000, YEN, '14-15');
  await refuses(f.buy(under, tea('u18_blocked')), 'not_eligible', 403);
  f.contexts.set(other, { canPlay: true, dailyLimitReached: true });
  await refuses(f.buy(other, tea('limit_blocked')), 'not_eligible', 403);
});

test('NX96 real file-backed discounted receipt survives database restart with no repeated effect', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nx96-receipt-'));
  const f = await fixture(t, { pgliteDir: dir }), id = await f.account(), body = tea('restart_discount');
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const first = await f.buy(id, body), before = await f.rows();
  await f.restart();
  f.sessions.get(id).lastAcceptT = -1; f.contexts.set(id, { canPlay: false });
  assert.deepEqual(await f.buy(id, body), { ...first, replay: true });
  assert.deepEqual(await f.rows(), before); assert.equal(f.effects.length, 1);
});

test('NX96 disabled registration has no IO/app calls and preserves loadWorldTables contract', async () => {
  const app = new Proxy({}, { get() { throw Error('disabled app access'); } });
  assert.equal(await register(app, { enabled: false, get vendorData() { throw Error('disabled vendor IO'); } }), undefined);
  assert.deepEqual(Object.keys(loadWorldTables()), ['transit', 'transit_geo', 'world_v2', 'objects', 'events', 'economy', 'needs']);
});
