import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {createFleet, fleetLedgerKey, loadFleetTables} from '../../server/src/game/fleet.js';
import {register as registerApi} from '../../server/src/api/fleet.js';
import {register as registerV2} from '../../server/src/game/v2/registry.js';
import {createSoloFleet} from '../../js/v2/solo/fleet.js';
import {createSoloWallet, applyInternal} from '../../js/v2/solo/wallet.js';
import {initialFleet, accrueFleet, applyFleet, fleetView} from '../../js/shared/v2/fleet.js';
import {createMemorySoloStore} from './harness.mjs';
const tables = loadFleetTables(), DAY = 86400000, START = Date.UTC(2026, 10, 5, 17);
let db, stops = [];
before(async () => {
  db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  await migrate(db);
  await registerV2({provide() {}, onStop(fn) {stops.push(fn);}}, {enabled: true, send() {}});
});
after(async () => {for (const stop of stops) stop(); await db?.close();});
async function fixture(money = 50000000, rank = 10) {
  const account = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,$2)", [account, rank]);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$3,'fixture',$2,$2,1)", [account, money, account]);
  let at = START, events = [];
  const options = {db, tables, now: () => at, bus: {emit: (kind, payload) => events.push({kind, payload})}};
  const fleet = createFleet(options);
  let seq = 0;
  const req = (action, extra = {}, requestId = `request_${++seq}`) => ({action, requestId, ...extra});
  return {account, fleet, req, options, events, setAt: n => at = n, advance: n => at += n};
}

test('224 migrates twice; four fleet tables, eight legacy economy tables, CHECKs, RLS and cascade', async () => {
  assert.deepEqual((await migrate(db)).applied, []);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'economy_%'")).n, 8);
  const {account} = await fixture();
  await db.query('INSERT INTO v2_fleet(account_id) VALUES($1)', [account]);
  await db.query("INSERT INTO v2_fleet_till(account_id,earned_day,accrued_at) VALUES($1,'2026-11-06',$2)", [account, new Date(START)]);
  for (const [i, row] of tables.fleet.rows.entries()) await db.query(
    'INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind,slot,tier,condition,fuel) VALUES($1,$2,$3,$4,3,100,999999)',
    [account, `vehicle.${i + 1}`, row.id, i + 1]); // deliberately no tank ceiling
  const rejects = ["kind='bus'", 'slot=0', 'slot=5', 'tier=-1', 'tier=4', 'condition=-1', 'condition=101', 'fuel=-1', "fuel='NaN'", "fuel='Infinity'"];
  for (const update of rejects) await assert.rejects(db.query(`UPDATE v2_fleet_vehicles SET ${update} WHERE account_id=$1 AND vehicle_id='vehicle.1'`, [account]), /check constraint/);
  await assert.rejects(db.query("UPDATE v2_fleet_vehicles SET slot=2 WHERE account_id=$1 AND vehicle_id='vehicle.1'", [account]), /unique constraint/);
  await db.query("INSERT INTO v2_fleet_receipts(account_id,request_id,intent,result) VALUES($1,'Receipt_A','{}','{}')", [account]);
  const security = (await db.query("SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('v2_fleet','v2_fleet_vehicles','v2_fleet_receipts','v2_fleet_till')")).rows;
  assert.equal(security.length, 4); assert.ok(security.every(row => row.relrowsecurity));
  await db.query('DELETE FROM accounts WHERE id=$1', [account]);
  for (const table of ['v2_fleet', 'v2_fleet_vehicles', 'v2_fleet_receipts', 'v2_fleet_till']) {
    assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${table} WHERE account_id=$1`, [account])).n, 0);
  }
});

test('licence uses trusted transport level >=10; rejects non-transport, bad intents and all fenced actions', async () => {
  const {account, fleet, req} = await fixture(5000000, 9);
  await assert.rejects(fleet.transact(account, req('licence')), /licence_rank_required/);
  await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'guide',100,10)", [account]);
  await assert.rejects(fleet.transact(account, req('licence')), /licence_rank_required/);
  await db.query("UPDATE job_levels SET level=10 WHERE account_id=$1 AND job_id='xeom'", [account]);
  const receipt = await fleet.transact(account, req('licence'));
  assert.equal(receipt.state.balance, 4000000); assert.equal(receipt.state.slots, 2);
  for (const action of ['fuel', 'repair', 'report_use']) await assert.rejects(
    createFleet({db, tables: {...tables, running: undefined}}).transact(account,
      req(action, {vehicleId: 'vehicle.1', ...(action === 'report_use' ? {km: 0, bumps: 0} : {})})), {message: 'not_available', status: 501});
  await assert.rejects(fleet.transact(account, {...req('buy', {kind: 'car'}), price: 0}), /bad_request/);
  for (const requestId of ['short', 'x'.repeat(81), 'request_A\n', 'request_A:', 'request_à']) {
    await assert.rejects(fleet.transact(account, req('buy', {kind: 'car'}, requestId)), /bad_request/);
  }
  await assert.rejects(fleet.transact(account, req('tier_up', {vehicleId: 'vehicle.1\n'})), /bad_request/);
  await assert.rejects(fleet.transact(account, req('buy', {kind: 'bus'})), /bad_kind/);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_fleet_receipts WHERE account_id=$1', [account])).n, 1);
});

test('buy/slots/tiers are atomic, same case-sensitive receipt survives restart, failures leave no vehicle', async () => {
  const {account, fleet, req, options, events} = await fixture(5000000);
  await fleet.transact(account, req('licence'));
  const first = req('buy', {kind: 'motorbike'}, 'Vehicle_A'), second = {...first, requestId: 'Vehicle_a'};
  assert.notEqual(fleetLedgerKey(account, first.requestId), fleetLedgerKey(account, second.requestId));
  assert.match(fleetLedgerKey(account, first.requestId), /^[a-z0-9:-]+$/);
  const results = await Promise.all(Array.from({length: 4}, () => fleet.transact(account, first)));
  assert.ok(results.every(r => r.vehicleId === 'vehicle.1'));
  assert.deepEqual(await createFleet(options).transact(account, first), results[0]);
  await fleet.transact(account, second);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_fleet_vehicles WHERE account_id=$1', [account])).n, 2);
  const keys = (await db.query('SELECT request_id FROM v2_fleet_receipts WHERE account_id=$1 ORDER BY request_id', [account])).rows.map(r => r.request_id);
  assert.ok(keys.includes('Vehicle_A') && keys.includes('Vehicle_a'));
  await assert.rejects(fleet.transact(account, {...first, kind: 'car'}), /idempotency_conflict/);
  await fleet.transact(account, req('assign', {vehicleId: 'vehicle.1', slot: 1}));
  await assert.rejects(fleet.transact(account, req('assign', {vehicleId: 'vehicle.2', slot: 1})), /slot_occupied/);
  await assert.rejects(fleet.transact(account, req('assign', {vehicleId: 'vehicle.2', slot: 3})), /slot_locked/);
  assert.equal((await fleet.transact(account, req('level_up'))).state.slots, 4);
  await fleet.transact(account, req('assign', {vehicleId: 'vehicle.2', slot: 4}));
  await fleet.transact(account, req('unassign', {vehicleId: 'vehicle.1'}));
  for (const tier of [1, 2]) assert.equal((await fleet.transact(account, req('tier_up', {vehicleId: 'vehicle.1'}))).state.vehicles[0].tier, tier);
  await assert.rejects(fleet.transact(account, req('tier_up', {vehicleId: 'vehicle.1'})), /insufficient_funds/);
  await assert.rejects(fleet.transact(account, req('buy', {kind: 'small_truck'})), /insufficient_funds/);
  assert.equal((await fleet.state(account)).vehicles.length, 2);
  assert.equal(events.length, 9); // committed transitions only, never replay or failure
});

test('online and SoloStore run the same implemented sequence, including restart, collection and driver expiry', async () => {
  const f = await fixture(), store = createMemorySoloStore();
  const wallet = createSoloWallet({store, tables, now: f.options.now});
  applyInternal(wallet, {kind: 'solo_merge', key: 'seed', balance: 50000000, pendingCredit: 0, inputs: {}});
  const soloOptions = {store, wallet, tables, now: f.options.now, transportLevel: () => 10};
  let solo = createSoloFleet(soloOptions);
  const step = async body => {
    const online = await f.fleet.transact(f.account, body), local = solo.transact(body);
    assert.deepEqual(local, online);
    assert.deepEqual(solo.state(), await f.fleet.state(f.account));
    return online;
  };
  await step(f.req('licence')); await step(f.req('level_up'));
  for (const [i, row] of tables.fleet.rows.entries()) {
    await step(f.req('buy', {kind: row.id}));
    await step(f.req('assign', {vehicleId: `vehicle.${i + 1}`, slot: i + 1}));
  }
  for (let i = 0; i < 3; i++) await step(f.req('tier_up', {vehicleId: 'vehicle.1'}));
  await step(f.req('driver_hire', {vehicleId: 'vehicle.1'}));
  f.advance(DAY / 2);
  const collect = f.req('collect'), collected = await step(collect);
  assert.equal(collected.amount, 10000);
  solo = createSoloFleet(soloOptions);
  assert.deepEqual(solo.transact(collect), collected);
  assert.deepEqual(await createFleet(f.options).transact(f.account, collect), collected);
  f.advance(DAY / 4);
  assert.equal((await step(f.req('collect'))).amount, 5000);
  await step(f.req('driver_release', {vehicleId: 'vehicle.1'}));
  await step(f.req('unassign', {vehicleId: 'vehicle.1'}));
  await step(f.req('driver_hire', {vehicleId: 'vehicle.2'}));
  f.advance(DAY * 3);
  assert.equal((await step(f.req('collect'))).amount, 30000);
  assert.equal((await f.fleet.state(f.account)).vehicles[1].driverUntil, null);
  const over = f.req('level_up'); assert.equal(solo.transact(over).status, 501);
  await assert.rejects(f.fleet.transact(f.account, over), {status: 501});
});

test('passive room uses both earned and till; many reads, midnight, cap saturation, collection and clock rollback', () => {
  let s = structuredClone(initialFleet(START));
  s.licensedAt = START;
  s.vehicles = Array.from({length: 4}, (_, i) => ({id: `vehicle.${i+1}`, kind: 'small_truck', slot: i+1, tier: 0,
    condition: 100, fuel: 0, driverUntil: START + 10 * DAY}));
  s.level = 2;
  const capped = structuredClone(tables); capped.shops.passiveTotal = 50000;
  const once = accrueFleet(s, capped, START + DAY / 2);
  for (let i = 1; i <= 1000; i++) s = accrueFleet(s, capped, START + i * DAY / 2000);
  assert.deepEqual(s, once); assert.equal(s.till, 25000);
  s = applyFleet(s, {action: 'collect', requestId: 'collect_A'}, {tables: capped, now: START + DAY / 2, transportLevel: 10}).state;
  assert.equal(s.earnedPassive, 25000);
  s = accrueFleet(s, capped, START + DAY * .999);
  assert.ok(s.earnedPassive <= 50000 && s.till <= 25000);
  assert.deepEqual(accrueFleet(s, capped, START), s);
  s = accrueFleet(s, capped, START + DAY * 2);
  assert.equal(s.till, 50000); assert.equal(s.earnedPassive, 0);
  assert.equal(fleetView(s, capped, 0, 10).passiveCap, 50000);
  s = accrueFleet(s, capped, START + DAY * 10000);
  assert.equal(s.till, 50000); assert.equal(s.earnedPassive, 0);
});

test('a full wallet retains till online and solo, and another account cannot mutate an owned vehicle', async () => {
  const f = await fixture(), store = createMemorySoloStore();
  const wallet = createSoloWallet({store, tables, now: f.options.now});
  applyInternal(wallet, {kind: 'solo_merge', key: 'seed', balance: 50000000, pendingCredit: 0, inputs: {}});
  const solo = createSoloFleet({store, wallet, tables, now: f.options.now, transportLevel: () => 10});
  for (const body of [f.req('licence'), f.req('buy', {kind: 'car'}), f.req('assign', {vehicleId: 'vehicle.1', slot: 1}), f.req('driver_hire', {vehicleId: 'vehicle.1'})]) {
    assert.deepEqual(solo.transact(body), await f.fleet.transact(f.account, body));
  }
  f.advance(DAY / 2);
  await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
    VALUES($1,$2,'fixture',1,2000000000,99)`, [f.account, f.account + ':full']);
  applyInternal(wallet, {kind: 'solo_merge', key: 'full', balance: 2000000000, pendingCredit: 0, inputs: {}});
  const body = f.req('collect');
  await assert.rejects(f.fleet.transact(f.account, body), /insufficient_funds/);
  assert.equal(solo.transact(body).code, 'insufficient_funds');
  assert.equal((await f.fleet.state(f.account)).till, 15000);
  assert.deepEqual(solo.state(), await f.fleet.state(f.account));
  assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_fleet_receipts WHERE account_id=$1 AND request_id=$2', [f.account, body.requestId])).n, 0);
  const other = await fixture(); await other.fleet.transact(other.account, other.req('licence'));
  await assert.rejects(other.fleet.transact(other.account, other.req('tier_up', {vehicleId: 'vehicle.1'})), /vehicle_not_owned/);
  assert.equal((await f.fleet.state(f.account)).vehicles[0].tier, 0);
});

test('register(app) is inert off; on installs authenticated GET/POST with play/age checks and private state', async () => {
  assert.doesNotThrow(() => registerApi({config: {v2: {enabled: false}}}));
  const f = await fixture(), routes = new Map(), services = new Map();
  const app = {config: {v2: {enabled: true}}, db, nowMs: f.options.now,
    has: key => services.has(key), get: key => services.get(key), provide: (key, value) => services.set(key, value),
    http: {get: (path, fn) => routes.set('GET ' + path, fn), post: (path, fn) => routes.set('POST ' + path, fn)}};
  registerApi(app); assert.deepEqual([...routes.keys()], ['GET /v1/fleet', 'POST /v1/fleet']);
  services.set('auth', {verifyAccess: async () => ({sub: f.account})});
  services.set('quest3Authority', {context: async () => ({canPlay: true, dailyLimitReached: false})});
  const get = routes.get('GET /v1/fleet'), post = routes.get('POST /v1/fleet');
  const res = {json: (data, status, headers) => ({data, status, headers})};
  await assert.rejects(get({headers: {}}, res), {status: 401});
  const request = {headers: {authorization: 'Bearer fixture'}};
  assert.equal((await get(request, res)).headers['cache-control'], 'private, no-store');
  assert.equal((await post({...request, json: f.req('licence')})).ok, true);
  services.set('quest3Authority', {context: async () => ({canPlay: true, dailyLimitReached: true})});
  await assert.rejects(get(request, res), {status: 403});
  await db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [f.account]);
  await assert.rejects(get(request, res), {status: 403});
});
