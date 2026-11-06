import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../src/db/db.js';
import {migrate, listMigrations} from '../src/db/migrate.js';
import {createFleet, loadFleetTables, fleetLedgerKey} from '../src/game/fleet.js';
import {register as registerV2} from '../src/game/v2/registry.js';

const tables = loadFleetTables(), START = Date.UTC(2026, 10, 5, 17), DAY = 86400000;
const migrationURL = new URL('../src/db/migrations/240_fleet_running.sql', import.meta.url);
let db;
const stops = [];
before(async () => {
  db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  await migrate(db);
  await registerV2({provide() {}, onStop(fn) {stops.push(fn);}}, {enabled: true, send() {}});
});
after(async () => {for (const stop of stops) stop(); await db?.close();});

async function fixture({kind = 'motorbike', money = 50000000, config = tables, buy = true} = {}) {
  const account = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,10)", [account]);
  await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
    VALUES($1,$3,'fixture',$2,$2,1)`, [account, money, account]);
  let at = START, sequence = 0;
  const events = [], options = {db, tables: config, now: () => at, bus: {emit: (...event) => events.push(event)}};
  const fleet = createFleet(options);
  const req = (action, extra = {}, requestId = `running_${++sequence}`) => ({action, requestId, ...extra});
  const act = (action, extra = {}, requestId) => fleet.transact(account, req(action, extra, requestId));
  if (buy) {await act('licence'); await act('buy', {kind});}
  return {account, fleet, options, req, act, events, setAt: value => {at = value;}};
}
async function vehicle(f, id = 'vehicle.1') {
  return (await f.fleet.state(f.account)).vehicles.find(row => row.id === id);
}
async function snapshot(f) {
  const out = {};
  for (const name of ['v2_fleet', 'v2_fleet_vehicles', 'v2_fleet_till', 'v2_fleet_receipts', 'wallet_ledger']) {
    out[name] = (await db.query(`SELECT * FROM ${name} WHERE account_id=$1 ORDER BY 1,2`, [f.account])).rows;
  }
  out.events = structuredClone(f.events);
  return out;
}

test('G9r migration 240: real migrate twice, partial-DDL retry, selective backfill, constants, CHECKs and existing RLS', async () => {
  const sql = await fs.readFile(migrationURL, 'utf8');
  const constants = /CASE kind WHEN 'car' THEN (\d+) WHEN 'small_truck' THEN (\d+) ELSE (\d+) END/.exec(sql);
  assert.ok(constants, 'backfill must expose all three fixed tank constants');
  assert.deepEqual({motorbike: +constants[3], ba_gac: +constants[3], car: +constants[1], small_truck: +constants[2]}, tables.running.tankKm);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'g9r-migrations-'));
  let legacy;
  try {
    for (const m of listMigrations().filter(m => m.version < 240)) await fs.writeFile(path.join(dir, m.name), m.sql);
    legacy = await createDb({driver: 'pglite', pgliteDir: 'memory'});
    await migrate(legacy, {dir});
    const account = (await legacy.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
    await legacy.query('INSERT INTO v2_fleet(account_id) VALUES($1)', [account]);
    // Simulate a partial DDL deployment, also allowing a nonzero odometer witness.
    await legacy.exec('ALTER TABLE v2_fleet_vehicles ADD COLUMN odometer_m bigint NOT NULL DEFAULT 0 CHECK (odometer_m >= 0)');
    const expected = [];
    for (const kind of Object.keys(tables.running.tankKm)) {
      for (const [fuel, odo] of [[0, 0], [17, 0], [0, 1]]) {
        const id = `vehicle.${expected.length + 1}`;
        await legacy.query('INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind,fuel,odometer_m) VALUES($1,$2,$3,$4,$5)', [account, id, kind, fuel, odo]);
        expected.push({vehicle_id: id, fuel: fuel === 0 && odo === 0 ? tables.running.tankKm[kind] : fuel});
      }
    }
    assert.deepEqual((await migrate(legacy)).applied, ['240_fleet_running.sql']);
    assert.deepEqual((await migrate(legacy)).applied, []);
    await legacy.exec(sql); await legacy.exec(sql);
    const rows = (await legacy.query('SELECT vehicle_id,fuel,wear_carry,used_at FROM v2_fleet_vehicles ORDER BY length(vehicle_id),vehicle_id')).rows;
    assert.deepEqual(rows.map(row => ({vehicle_id: row.vehicle_id, fuel: Number(row.fuel)})), expected);
    assert.ok(rows.every(row => Number(row.wear_carry) === 0 && row.used_at === null));
    assert.equal((await legacy.one('SELECT free_repair_day FROM v2_fleet')).free_repair_day, null);
    for (const value of ['1', '-0.1', "'NaN'", "'Infinity'"]) {
      await assert.rejects(legacy.query(`UPDATE v2_fleet_vehicles SET wear_carry=${value} WHERE vehicle_id='vehicle.1'`), /check constraint/);
    }
    await assert.rejects(legacy.query("UPDATE v2_fleet_vehicles SET odometer_m=-1 WHERE vehicle_id='vehicle.1'"), /check constraint/);
    await legacy.query("UPDATE v2_fleet_vehicles SET fuel=999999 WHERE vehicle_id='vehicle.1'");
    const security = (await legacy.query("SELECT relrowsecurity FROM pg_class WHERE relname IN ('v2_fleet','v2_fleet_vehicles','v2_fleet_receipts','v2_fleet_till')")).rows;
    assert.equal(security.length, 4); assert.ok(security.every(row => row.relrowsecurity));
  } finally {await legacy?.close(); await fs.rm(dir, {recursive: true, force: true});}
});

test('G9r report_use: exact grid for distance, bumps, fractional carry, first/repeated windows and both clamps', async () => {
  const cases = [
    {name: 'zero first', km: 0, bumps: 0, accepted: 0, hits: 0, condition: 100, carry: 0},
    {name: 'half km', km: .5, bumps: 0, accepted: .5, hits: 0, condition: 100, carry: .25},
    {name: 'three bumps', km: .5, bumps: 3, accepted: .5, hits: 3, condition: 94, carry: .25},
    {name: '12.345 after 2000s', km: 12.345, bumps: 3, ago: 2000, accepted: 12.345, hits: 3, condition: 88, carry: 12.1725 - 12},
    {name: 'first window', km: 12.345, bumps: 0, accepted: 7.999, hits: 0, condition: 97, carry: 3.9995 - 3},
    {name: '60s since used_at', km: 12.345, bumps: 0, ago: 60, accepted: .8, hits: 0, condition: 100, carry: .4},
    {name: 'same instant', km: 1, bumps: 3, ago: 0, accepted: 0, hits: 3, condition: 94, carry: 0},
    {name: 'future used_at', km: 1, bumps: 0, ago: -60, accepted: 0, hits: 0, condition: 100, carry: 0},
    {name: 'max window', km: 1000, bumps: 0, ago: 7200, accepted: 47.995, hits: 0, condition: 77, carry: 23.9975 - 23},
    {name: 'bump cap', km: .5, bumps: 1000, accepted: .5, hits: 50, condition: 0, carry: 0},
  ];
  for (const c of cases) {
    const f = await fixture();
    if (c.ago !== undefined) await db.query('UPDATE v2_fleet_vehicles SET used_at=$2 WHERE account_id=$1', [f.account, new Date(START - c.ago * 1000)]);
    const result = await f.act('report_use', {vehicleId: 'vehicle.1', km: c.km, bumps: c.bumps});
    assert.deepEqual(result.use, {km: c.accepted, bumps: c.hits, clampedKm: c.km !== c.accepted, clampedBumps: c.bumps !== c.hits}, c.name);
    assert.equal(result.amount, 0, c.name);
    const v = result.state.vehicles[0];
    assert.equal(v.fuel, 120 - c.accepted, c.name);
    assert.equal(v.condition, c.condition, c.name);
    assert.equal(v.wearCarry, c.carry, c.name);
    assert.equal(v.odometerM, Math.round(c.accepted * 1000), c.name);
    assert.equal(v.usedAt, START, c.name);
    assert.deepEqual(await vehicle(f), v, 'database read preserves every running field');
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [f.account])).n, 3);
    assert.equal(result.state.revision, 3);
  }
  // At the shipped speeds the 3600s limit binds before 100km. Tune only this
  // fixture's slack so that the independently authored 100km cap also binds.
  const config = structuredClone(tables); config.running.speedSlack = 10;
  const capped = await fixture({config});
  await db.query('UPDATE v2_fleet_vehicles SET used_at=$2 WHERE account_id=$1', [capped.account, new Date(START - 3600000)]);
  const result = await capped.act('report_use', {vehicleId: 'vehicle.1', km: 1000, bumps: 0});
  assert.deepEqual(result.use, {km: 100, bumps: 0, clampedKm: true, clampedBumps: false});
  assert.equal(result.state.vehicles[0].fuel, 20);
  assert.equal(result.state.vehicles[0].odometerM, 100000);
  const carry = await fixture();
  await carry.act('report_use', {vehicleId: 'vehicle.1', km: .5, bumps: 0});
  carry.setAt(START + 600000);
  const next = await carry.act('report_use', {vehicleId: 'vehicle.1', km: 1.5, bumps: 0});
  assert.equal(next.state.vehicles[0].condition, 99);
  assert.equal(next.state.vehicles[0].wearCarry, 0);
  assert.equal(next.state.vehicles[0].odometerM, 2000);
});

test('G9r driver_active and ownership/licence checks reject report_use without effects', async () => {
  const f = await fixture();
  await f.act('assign', {vehicleId: 'vehicle.1', slot: 1});
  await f.act('driver_hire', {vehicleId: 'vehicle.1'});
  const before = await snapshot(f);
  await assert.rejects(f.act('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 0}), {message: 'driver_active', status: 409});
  assert.deepEqual(await snapshot(f), before);
  await f.act('driver_release', {vehicleId: 'vehicle.1'});
  assert.equal((await f.act('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 0})).use.km, 1);
  const unlicensed = await fixture({buy: false});
  for (const action of ['fuel', 'repair', 'report_use']) {
    const extra = {vehicleId: 'vehicle.1', ...(action === 'report_use' ? {km: 1, bumps: 0} : {})};
    await assert.rejects(unlicensed.act(action, extra), {message: 'licence_required', status: 403});
    await assert.rejects(f.act(action, {...extra, vehicleId: 'vehicle.2'}), {message: 'vehicle_not_owned', status: 403});
  }
});

test('G9r fuel: full new tanks, partial/full quotes for every rate, tank_full and durable replay/conflict', async () => {
  for (const kind of Object.keys(tables.running.tankKm)) {
    const f = await fixture({kind}), full = await vehicle(f);
    assert.equal(full.fuel, tables.running.tankKm[kind]);
    assert.equal(full.range.fuelPct, 100);
    await assert.rejects(f.act('fuel', {vehicleId: 'vehicle.1'}), {message: 'tank_full', status: 409});
    await f.act('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 0});
    const body = f.req('fuel', {vehicleId: 'vehicle.1', km: .25});
    const beforeEvents = f.events.length, result = await f.fleet.transact(f.account, body);
    const rate = tables.economy.living.fuelPerKm[tables.running.fuelRateKind[kind]];
    assert.deepEqual(result.fuel, {km: .25, amount: Math.ceil(.25 * rate)});
    assert.equal(result.amount, -result.fuel.amount);
    assert.equal(result.state.vehicles[0].fuel, full.fuel - .75);
    assert.deepEqual(await createFleet(f.options).transact(f.account, body), result);
    assert.equal(f.events.length, beforeEvents + 1);
    const ledger = (await db.query('SELECT amount,source FROM wallet_ledger WHERE idempotency_key=$1', [fleetLedgerKey(f.account, body.requestId)])).rows;
    assert.deepEqual(ledger, [{amount: result.amount, source: 'fleet_buy'}]);
    await assert.rejects(f.fleet.transact(f.account, {...body, km: .5}), {message: 'idempotency_conflict', status: 409});
    const refill = await f.act('fuel', {vehicleId: 'vehicle.1'});
    assert.deepEqual(refill.fuel, {km: .75, amount: Math.ceil(.75 * rate)});
    assert.equal(refill.state.vehicles[0].fuel, full.fuel);
    await assert.rejects(f.act('fuel', {vehicleId: 'vehicle.1', km: .1}), {message: 'tank_full', status: 409});
  }
  const f = await fixture();
  await f.act('report_use', {vehicleId: 'vehicle.1', km: .5, bumps: 0});
  const result = await f.act('fuel', {vehicleId: 'vehicle.1', km: 1000});
  assert.deepEqual(result.fuel, {km: .5, amount: 500});
});

test('G9r fuel and paid repair: insufficient funds rolls back vehicle, revision, ledger, receipt and fact', async () => {
  const money = tables.fleet.licencePrice + tables.fleet.rows.find(row => row.id === 'motorbike').price;
  const f = await fixture({money});
  await f.act('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 3});
  for (const action of ['fuel', 'repair']) {
    const before = await snapshot(f);
    await assert.rejects(f.act(action, {vehicleId: 'vehicle.1'}), {message: 'insufficient_funds', status: 409});
    assert.deepEqual(await snapshot(f), before);
  }
  assert.equal((await f.fleet.state(f.account)).balance, 0);
});

test('G9r repair: paid points, cleared fractional wear, cap, not_damaged and one free repair per account/VN day', async () => {
  const f = await fixture();
  await assert.rejects(f.act('repair', {vehicleId: 'vehicle.1'}), {message: 'not_damaged', status: 409});
  await f.act('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 3});
  const paidBody = f.req('repair', {vehicleId: 'vehicle.1'}), paid = await f.fleet.transact(f.account, paidBody);
  assert.deepEqual(paid.repair, {points: 6, amount: 3600, free: false});
  assert.equal(paid.amount, -3600);
  assert.equal(paid.state.vehicles[0].condition, 100); assert.equal(paid.state.vehicles[0].wearCarry, 0);
  assert.equal(paid.state.vehicles[0].fuel, 119);
  assert.deepEqual(await f.fleet.transact(f.account, paidBody), paid);
  await f.act('buy', {kind: 'car'});
  for (const id of ['vehicle.1', 'vehicle.2']) await f.act('report_use', {vehicleId: id, km: 0, bumps: 50});
  const freeBody = f.req('repair', {vehicleId: 'vehicle.1'}), free = await f.fleet.transact(f.account, freeBody);
  assert.deepEqual(free.repair, {points: 100, amount: 0, free: true});
  assert.equal(free.amount, 0); assert.equal(Object.is(free.amount, -0), false);
  assert.equal((await db.one('SELECT free_repair_day FROM v2_fleet WHERE account_id=$1', [f.account])).free_repair_day, '2026-11-06');
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE idempotency_key=$1', [fleetLedgerKey(f.account, freeBody.requestId)])).n, 0);
  assert.deepEqual(await createFleet(f.options).transact(f.account, freeBody), free);
  const second = await f.act('repair', {vehicleId: 'vehicle.2'});
  assert.deepEqual(second.repair, {points: 100, amount: tables.economy.living.repair[1], free: false});
  assert.equal(second.amount, -60000);
  await f.act('report_use', {vehicleId: 'vehicle.1', km: 0, bumps: 50});
  f.setAt(START + DAY - 1);
  assert.equal((await f.act('repair', {vehicleId: 'vehicle.1'})).repair.free, false);
  await f.act('report_use', {vehicleId: 'vehicle.1', km: 0, bumps: 50});
  f.setAt(START + DAY);
  const tomorrow = await f.act('repair', {vehicleId: 'vehicle.1'});
  assert.equal(tomorrow.repair.free, true);
  assert.equal((await db.one('SELECT free_repair_day FROM v2_fleet WHERE account_id=$1', [f.account])).free_repair_day, '2026-11-07');
  assert.equal(tomorrow.state.vehicles.length, 2);
});

test('G9r use receipts survive replay/restart, reject changed intent, and preserve exhausted vehicles', async () => {
  const f = await fixture();
  await db.query('UPDATE v2_fleet_vehicles SET fuel=0.25,condition=1,wear_carry=0.75 WHERE account_id=$1', [f.account]);
  const body = f.req('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 50});
  const result = await f.fleet.transact(f.account, body), before = await snapshot(f);
  assert.equal(result.state.vehicles.length, 1);
  assert.deepEqual(result.use, {km: 1, bumps: 50, clampedKm: false, clampedBumps: false});
  const v = result.state.vehicles[0];
  assert.equal(v.fuel, 0); assert.equal(v.condition, 0); assert.equal(v.wearCarry, 0); assert.equal(v.odometerM, 1000);
  assert.equal(v.range.stalled, true);
  f.setAt(START + DAY);
  assert.deepEqual(await createFleet(f.options).transact(f.account, body), result);
  assert.deepEqual(await snapshot(f), before);
  await assert.rejects(f.fleet.transact(f.account, {...body, bumps: 49}), {message: 'idempotency_conflict', status: 409});
  assert.deepEqual(await snapshot(f), before);
  const repairBody = f.req('repair', {vehicleId: 'vehicle.1'}), repaired = await f.fleet.transact(f.account, repairBody);
  assert.deepEqual(await createFleet(f.options).transact(f.account, repairBody), repaired);
  assert.equal((await vehicle(f)).fuel, 0, 'repair does not create fuel or remove a stalled vehicle');
});

test('G9r capability absent stays 501; malformed running tables fail closed with 503 and no effects', async () => {
  const without = {...tables}; delete without.running;
  const f = await fixture({config: without});
  assert.equal((await vehicle(f)).fuel, 0);
  assert.equal((await f.fleet.state(f.account)).running, null);
  for (const action of ['fuel', 'repair', 'report_use']) {
    const before = await snapshot(f);
    await assert.rejects(f.act(action, {vehicleId: 'vehicle.1', ...(action === 'report_use' ? {km: 1, bumps: 0} : {})}), {message: 'not_available', status: 501});
    assert.deepEqual(await snapshot(f), before);
  }
  const ready = await fixture();
  for (const change of [r => {delete r.tankKm.motorbike;}, r => {r.wearPerKm = NaN;}, r => {r.speedKey.car = 'unknown';}, r => {r.fuelRateKind.ba_gac = 'unknown';}, r => {r.weakBelow = r.stallBelow;}]) {
    const config = structuredClone(tables); change(config.running);
    const broken = createFleet({...ready.options, tables: config});
    for (const action of ['fuel', 'repair', 'report_use']) {
      const before = await snapshot(ready);
      await assert.rejects(broken.transact(ready.account, ready.req(action, {vehicleId: 'vehicle.1', ...(action === 'report_use' ? {km: 1, bumps: 0} : {})})), {message: 'invalid_running_table', status: 503});
      assert.deepEqual(await snapshot(ready), before);
    }
  }
});
