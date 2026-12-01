import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../../js/shared/v2/fleet.js';
import {SPEED} from '../../js/shared/constants.js';
import {vnDay} from '../../js/shared/v2/clock.js';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {createFleet, loadFleetTables} from '../../server/src/game/fleet.js';
import {register as registerV2} from '../../server/src/game/v2/registry.js';
import {createSoloFleet} from '../../js/v2/solo/fleet.js';
import {createSoloWallet, applyInternal} from '../../js/v2/solo/wallet.js';
import {createMemorySoloStore} from './harness.mjs';

const tables = loadFleetTables(), START = Date.UTC(2026, 10, 5, 17), DAY = 86400000;
const vehicle = extra => ({id: 'vehicle.1', kind: 'motorbike', slot: null, tier: 0,
  condition: 100, fuel: 120, driverUntil: null, ...extra});

test('G9r running table: frozen exports, complete kind mappings, positive finite numbers and strict thresholds', () => {
  for (const name of ['validateRunningTable', 'vehicleRunning', 'applyVehicleUse', 'fuelQuote', 'repairQuote']) {
    assert.equal(typeof rules[name], 'function', name); assert.ok(Object.isFrozen(rules[name]), name);
  }
  assert.equal(rules.validateRunningTable(tables.running, tables), true);
  const invalid = running => assert.deepEqual(rules.validateRunningTable(running, tables), {ok: false, code: 'invalid_running_table'});
  for (const value of [undefined, null, [], 1, 'running']) invalid(value);
  for (const map of ['tankKm', 'fuelRateKind', 'speedKey']) {
    for (const {id} of tables.fleet.rows) {const r = structuredClone(tables.running); delete r[map][id]; invalid(r);}
    for (const bad of [null, [], 'map']) {const r = structuredClone(tables.running); r[map] = bad; invalid(r);}
  }
  const numericKeys = ['version', 'wearPerKm', 'wearPerBump', 'bumpMinSpeedMs', 'repairPerPoint',
    'weakBelow', 'stallBelow', 'speedSlack', 'firstReportWindowS', 'maxReportWindowS', 'maxReportKm', 'maxReportBumps'];
  for (const key of numericKeys) for (const value of [undefined, null, '1', 0, -1, NaN, Infinity, -Infinity]) {
    const r = structuredClone(tables.running); r[key] = value; invalid(r);
  }
  for (const value of [0, -1, NaN, Infinity, '120']) {const r = structuredClone(tables.running); r.tankKm.motorbike = value; invalid(r);}
  for (const map of ['fuelRateKind', 'speedKey']) for (const value of ['unknown', 'toString', 1, null]) {
    const r = structuredClone(tables.running); r[map].car = value; invalid(r);
  }
  for (const threshold of [tables.running.stallBelow, tables.running.stallBelow - 1]) {
    const r = structuredClone(tables.running); r.weakBelow = threshold; invalid(r);
  }
  const extra = structuredClone(tables.running); extra.futureNumber = NaN; invalid(extra);
  const badRate = structuredClone(tables); badRate.economy.living.fuelPerKm.motorbike = Infinity;
  assert.equal(rules.validateRunningTable(badRate.running, badRate).code, 'invalid_running_table');
  const extraKind = structuredClone(tables); extraKind.fleet.rows.push({id: 'new_kind'});
  assert.equal(rules.validateRunningTable(extraKind.running, extraKind).code, 'invalid_running_table');
  const malformed = structuredClone(tables); malformed.fleet.rows.push(null);
  assert.equal(rules.validateRunningTable(malformed.running, malformed).code, 'invalid_running_table');
  for (const key of Object.values(tables.running.speedKey)) assert.ok(SPEED[key] > 0);
});

test('G9r intents: exact sorted frozen copies; optional fuel km and mandatory report km/bumps, strict 400 boundaries', () => {
  const base = {requestId: 'running_A', vehicleId: 'vehicle.1'};
  const valid = [
    {action: 'fuel', ...base}, {action: 'fuel', ...base, km: Number.MIN_VALUE}, {action: 'fuel', ...base, km: 1000},
    {action: 'repair', ...base}, {action: 'report_use', ...base, km: 0, bumps: 0},
    {action: 'report_use', ...base, km: 1000, bumps: 1000},
  ];
  for (const body of valid) {
    const out = rules.validateFleetIntent(body);
    assert.deepEqual(out, body); assert.ok(Object.isFrozen(out)); assert.notEqual(out, body);
    assert.deepEqual(Object.keys(out), Object.keys(body).sort()); assert.equal(Object.isFrozen(body), false);
  }
  const invalid = [
    {action: 'report_use', ...base}, {action: 'report_use', ...base, km: 1},
    {action: 'report_use', ...base, bumps: 0}, {action: 'repair', ...base, km: 1},
    ...[undefined, null, '1', false, 0, -1, 1000.001, NaN, Infinity].map(km => ({action: 'fuel', ...base, km})),
    ...[undefined, null, '1', false, -1, 1000.001, NaN, Infinity].map(km => ({action: 'report_use', ...base, km, bumps: 0})),
    ...[undefined, null, '1', false, -1, .5, 1001, NaN, Infinity].map(bumps => ({action: 'report_use', ...base, km: 1, bumps})),
    ...['fuel', 'repair', 'report_use'].map(action => ({...valid.find(body => body.action === action), accepted: 0})),
  ];
  for (const body of invalid) assert.deepEqual(rules.validateFleetIntent(body), {ok: false, code: 'bad_request', status: 400}, JSON.stringify(body));
});

test('G9r applyVehicleUse: formula grid, fractional carry, metre rounding, immutable input and zero floors', () => {
  for (const condition of [0, 1, 9, 30, 100]) for (const fuel of [0, .25, 120]) {
    for (const km of [0, .001, .5, 12.345, 1000]) for (const bumps of [0, 3, 50]) for (const wearCarry of [0, .25, .999]) {
      const v = Object.freeze(vehicle({condition, fuel, wearCarry, odometerM: 7}));
      const copy = structuredClone(v), out = rules.applyVehicleUse(v, {km, bumps}, tables);
      const total = wearCarry + km * .5 + bumps * 2, points = Math.floor(total);
      const remaining = Math.max(0, condition - points);
      assert.deepEqual(out, {vehicle: {...v, fuel: Math.max(0, fuel - km), condition: remaining,
        wearCarry: remaining === 0 ? 0 : total - points, odometerM: 7 + Math.round(km * 1000)}, accepted: {km, bumps}});
      assert.deepEqual(v, copy); assert.notEqual(out.vehicle, v);
      assert.ok(Object.isFrozen(out) && Object.isFrozen(out.vehicle) && Object.isFrozen(out.accepted));
      assert.ok(out.vehicle.fuel >= 0 && out.vehicle.condition >= 0 && out.vehicle.wearCarry >= 0 && out.vehicle.wearCarry < 1);
    }
  }
  let v = vehicle();
  for (let i = 0; i < 4; i++) v = rules.applyVehicleUse(v, {km: .5, bumps: 0}, tables).vehicle;
  assert.equal(v.condition, 99); assert.equal(v.wearCarry, 0); assert.equal(v.odometerM, 2000); assert.equal(v.fuel, 118);
  const rounded = rules.applyVehicleUse(vehicle(), {km: .0005, bumps: 0}, tables).vehicle;
  assert.equal(rounded.odometerM, 1); assert.equal(rounded.wearCarry, .00025);
});

test('G9r fuelQuote: every tank/rate, partial/full/overfull, missing-range clamp and upward money rounding', () => {
  for (const kind of Object.keys(tables.running.tankKm)) {
    const tank = tables.running.tankKm[kind], rate = tables.economy.living.fuelPerKm[tables.running.fuelRateKind[kind]];
    for (const fuel of [0, tank - .5, tank, tank + 1]) for (const km of [undefined, .0001, .25, 1000]) {
      const v = Object.freeze(vehicle({kind, fuel})), out = rules.fuelQuote(v, km, tables);
      const missing = Math.max(0, tank - fuel), buy = km === undefined ? missing : Math.min(km, missing);
      assert.deepEqual(out, {km: buy, amount: Math.ceil(buy * rate)}); assert.ok(Object.isFrozen(out));
      assert.ok(out.amount >= 0 && Number.isInteger(out.amount)); assert.equal(v.fuel, fuel);
    }
  }
  assert.deepEqual(rules.fuelQuote(vehicle({fuel: 119}), .0001, tables), {km: .0001, amount: 1});
});

test('G9r repairQuote: strict stall boundary, account day, VN midnight, cost cap and immutable inputs', () => {
  for (const condition of [0, 9, 10, 29, 100]) for (const day of [undefined, null, '2026-11-05', '2026-11-06']) {
    const v = Object.freeze(vehicle({condition})), s = Object.freeze({freeRepairDay: day});
    const free = condition < 10 && day !== '2026-11-06';
    const out = rules.repairQuote(v, s, tables, START);
    assert.deepEqual(out, {points: 100 - condition, amount: free ? 0 : Math.min(60000, Math.ceil((100 - condition) * 600)), free});
    assert.ok(Object.isFrozen(out)); assert.equal(v.condition, condition); assert.equal(s.freeRepairDay, day);
  }
  assert.equal(rules.repairQuote(vehicle({condition: 9}), {freeRepairDay: '2026-11-06'}, tables, START + DAY - 1).free, false);
  assert.equal(rules.repairQuote(vehicle({condition: 9}), {freeRepairDay: '2026-11-06'}, tables, START + DAY).free, true);
  const tuned = structuredClone(tables); tuned.running.repairPerPoint = 1200;
  assert.deepEqual(rules.repairQuote(vehicle({condition: 10}), {}, tuned, START), {points: 90, amount: 60000, free: false});
});

test('G9r vehicleRunning: all tanks, percentages and strict weak/stall boundaries including an empty tank', () => {
  for (const kind of Object.keys(tables.running.tankKm)) for (const condition of [0, 9, 10, 29, 30, 100]) {
    const tankKm = tables.running.tankKm[kind];
    for (const [fuel, pct] of [[-1, 0], [0, 0], [tankKm / 2, 50], [tankKm, 100], [tankKm + 1, 100]]) {
      const out = rules.vehicleRunning(vehicle({kind, fuel, condition}), tables);
      assert.deepEqual(out, {tankKm, rangeKm: Math.max(0, fuel), fuelPct: pct, condition,
        weak: condition < 30, stalled: condition < 10 || fuel <= 0});
      assert.ok(Object.isFrozen(out));
    }
  }
});

test('G9r older solo save: missing odometer/carry/usedAt/freeRepairDay default on read and run without refuelling', () => {
  const store = createMemorySoloStore(), wallet = createSoloWallet({store, tables, now: () => START});
  applyInternal(wallet, {kind: 'solo_merge', key: 'seed', balance: 50000000, pendingCredit: 0, inputs: {}});
  const old = structuredClone(rules.initialFleet(START)); delete old.freeRepairDay;
  old.licensedAt = START; old.vehicles = [vehicle({fuel: 20, condition: 80})]; old.nextVehicleId = 2;
  store.set('fleet.state', old);
  const solo = createSoloFleet({store, wallet, tables, now: () => START, transportLevel: () => 10});
  const read = solo.state().vehicles[0];
  assert.equal(read.fuel, 20); assert.equal(read.odometerM, 0); assert.equal(read.wearCarry, 0); assert.equal(read.usedAt, null);
  assert.equal(store.get('fleet.state').freeRepairDay, null);
  const result = solo.transact({action: 'report_use', requestId: 'oldsave_A', vehicleId: 'vehicle.1', km: .5, bumps: 3});
  assert.equal(result.ok, true); assert.deepEqual(result.use, {km: .5, bumps: 3, clampedKm: false, clampedBumps: false});
  assert.equal(result.state.vehicles[0].fuel, 19.5); assert.equal(result.state.vehicles[0].condition, 74);
  assert.equal(result.state.vehicles[0].wearCarry, .25); assert.equal(result.state.vehicles[0].odometerM, 500);
  assert.equal(result.state.vehicles[0].usedAt, START);
  const direct = rules.fleetView(old, tables, wallet.balance(), 10).vehicles[0];
  assert.equal(direct.odometerM, 0); assert.equal(direct.wearCarry, 0); assert.equal(direct.usedAt, null);
});

test('G9r real online/solo parity: running sequence, durable result blocks/replays, rollback and wallet after every step', async t => {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'}), stops = [];
  let steps = 0;
  try {
    await migrate(db);
    await registerV2({provide() {}, onStop(fn) {stops.push(fn);}}, {enabled: true, send() {}});
    async function pair(money = 50000000) {
      const account = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
      await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,10)", [account]);
      await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
        VALUES($1,$3,'fixture',$2,$2,1)`, [account, money, account]);
      let at = START, seq = 0;
      const store = createMemorySoloStore(), wallet = createSoloWallet({store, tables, now: () => at}), facts = [];
      applyInternal(wallet, {kind: 'solo_merge', key: 'seed', balance: money, pendingCredit: 0, inputs: {}});
      const onlineOptions = {db, tables, now: () => at, bus: {emit: (...event) => facts.push(event)}};
      const soloOptions = {store, wallet, tables, now: () => at, transportLevel: () => 10};
      let online = createFleet(onlineOptions), solo = createSoloFleet(soloOptions);
      const req = (action, extra = {}) => ({action, requestId: `parity_${++seq}`, ...extra});
      const counts = async () => Number((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [account])).n);
      const step = async (body, code) => {
        const prior = await db.one('SELECT result FROM v2_fleet_receipts WHERE account_id=$1 AND request_id=$2', [account, body.requestId]);
        const ledgerBefore = await counts(), factsBefore = facts.length;
        let remote;
        try {remote = await online.transact(account, body);}
        catch (error) {if (!code) throw error; remote = {ok: false, code: error.message, status: error.status};}
        const local = solo.transact(body);
        assert.deepEqual(local, remote, `reply ${body.action} #${steps}`);
        if (code) {assert.equal(local.code, code); assert.equal(local.status, 409);}
        if (remote.ok) {
          const detail = {report_use: 'use', fuel: 'fuel', repair: 'repair'}[body.action];
          assert.deepEqual(Object.keys(remote).sort(), ['ok', 'action', 'requestId', 'vehicleId', 'amount', 'state', ...(detail ? [detail] : [])].sort());
          const receipt = (await db.one('SELECT result FROM v2_fleet_receipts WHERE account_id=$1 AND request_id=$2', [account, body.requestId])).result;
          assert.deepEqual(receipt, remote, 'stored JSON result matches first reply');
          assert.deepEqual(store.get(`fleet.receipt.${body.requestId}`).result, receipt);
        }
        const debit = !code && !prior && remote.amount !== 0 ? 1 : 0;
        assert.equal(await counts(), ledgerBefore + debit);
        assert.equal(facts.length, factsBefore + (!code && !prior ? 1 : 0));
        const current = await online.state(account);
        assert.deepEqual(solo.state(), current, `state ${body.action} #${steps}`);
        assert.equal(wallet.balance(), current.balance);
        assert.ok(current.balance >= 0 && current.vehicles.every(v => v.fuel >= 0 && v.condition >= 0));
        const day = (await db.one('SELECT free_repair_day FROM v2_fleet WHERE account_id=$1', [account])).free_repair_day;
        assert.equal(store.get('fleet.state').freeRepairDay, day);
        steps++; return remote;
      };
      return {step, req, setAt: value => {at = value;}, restart() {online = createFleet(onlineOptions); solo = createSoloFleet(soloOptions);}};
    }
    const f = await pair();
    await f.step(f.req('licence'));
    for (const kind of ['motorbike', 'car', 'ba_gac', 'small_truck']) await f.step(f.req('buy', {kind}));
    const first = await f.step(f.req('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 0}));
    assert.deepEqual(first.use, {km: 1, bumps: 0, clampedKm: false, clampedBumps: false});
    assert.equal(first.state.vehicles[0].fuel, 119); assert.equal(first.state.vehicles[0].wearCarry, .5);
    await f.step(f.req('assign', {vehicleId: 'vehicle.1', slot: 1}));
    await f.step(f.req('driver_hire', {vehicleId: 'vehicle.1'}));
    await f.step(f.req('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 0}), 'driver_active');
    f.setAt(START + 600000);
    await f.step(f.req('driver_release', {vehicleId: 'vehicle.1'}));
    await f.step(f.req('report_use', {vehicleId: 'vehicle.1', km: .5, bumps: 3}));
    const fuel = f.req('fuel', {vehicleId: 'vehicle.1', km: .25});
    await f.step(fuel); f.restart(); await f.step(fuel);
    await f.step({...fuel, km: .5}, 'idempotency_conflict');
    await f.step(f.req('fuel', {vehicleId: 'vehicle.1'}));
    await f.step(f.req('fuel', {vehicleId: 'vehicle.1'}), 'tank_full');
    const paid = f.req('repair', {vehicleId: 'vehicle.1'}); await f.step(paid); f.restart(); await f.step(paid);
    await f.step(f.req('repair', {vehicleId: 'vehicle.1'}), 'not_damaged');
    f.setAt(START + 2000000);
    await f.step(f.req('report_use', {vehicleId: 'vehicle.2', km: 12.345, bumps: 0}));
    const use = f.req('report_use', {vehicleId: 'vehicle.2', km: 1000, bumps: 1000});
    const clamped = await f.step(use); assert.equal(clamped.use.clampedKm, true); assert.equal(clamped.use.clampedBumps, true);
    f.restart(); await f.step(use); await f.step({...use, bumps: 999}, 'idempotency_conflict');
    const free = f.req('repair', {vehicleId: 'vehicle.2'}); assert.equal((await f.step(free)).repair.free, true);
    f.restart(); await f.step(free);
    const zero = f.req('report_use', {vehicleId: 'vehicle.2', km: -0, bumps: -0});
    const zeroResult = await f.step(zero);
    assert.equal(Object.is(zeroResult.use.km, -0), false); assert.equal(Object.is(zeroResult.use.bumps, -0), false);
    f.restart(); await f.step(zero);
    await f.step(f.req('report_use', {vehicleId: 'vehicle.3', km: 0, bumps: 50}));
    assert.equal((await f.step(f.req('repair', {vehicleId: 'vehicle.3'}))).repair.free, false);
    f.setAt(START + DAY - 1);
    await f.step(f.req('report_use', {vehicleId: 'vehicle.4', km: 1000, bumps: 50}));
    f.setAt(START + DAY);
    assert.equal((await f.step(f.req('repair', {vehicleId: 'vehicle.4'}))).repair.free, true);
    await f.step(f.req('fuel', {vehicleId: 'vehicle.4', km: .0001}));
    await f.step(fuel); // Old receipt retains its original accepted values and wallet snapshot.
    const empty = await pair(tables.fleet.licencePrice + tables.fleet.rows.find(row => row.id === 'motorbike').price);
    await empty.step(empty.req('licence')); await empty.step(empty.req('buy', {kind: 'motorbike'}));
    await empty.step(empty.req('report_use', {vehicleId: 'vehicle.1', km: 1, bumps: 3}));
    await empty.step(empty.req('fuel', {vehicleId: 'vehicle.1'}), 'insufficient_funds');
    await empty.step(empty.req('repair', {vehicleId: 'vehicle.1'}), 'insufficient_funds');
    t.diagnostic(`real PGlite/createFleet + createMemorySoloStore/createSoloWallet/createSoloFleet: ${steps} steps; deep-equal replies, durable blocks, states and wallet balances`);
    assert.equal(vnDay(START + DAY), '2026-11-07');
  } finally {for (const stop of stops) stop(); await db.close();}
});
