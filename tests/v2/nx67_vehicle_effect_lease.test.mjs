import test from 'node:test';
import assert from 'node:assert/strict';
import {createVehicleState} from '../../js/v2/vehicle_state.js';
import {createSoloFleet} from '../../js/v2/solo/fleet.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet, applyInternal} from '../../js/v2/solo/wallet.js';
import {loadFleetTables} from '../../server/src/game/fleet.js';

const tables = loadFleetTables(), START = Date.UTC(2026, 10, 6);
const defaults = {weakAccelMultiplier: .7, pushSpeedMs: 1.2};

// Same real fleet/store/wallet harness as G5e; no test-module imports.
function fixture(t, backendPort) {
  let at = START, seq = 0, changes = 0;
  const store = createLocalSoloStore({storage: null});
  const wallet = createSoloWallet({store, tables, now: () => at});
  applyInternal(wallet, {kind: 'solo_merge', key: 'seed', balance: 50000000, pendingCredit: 0, inputs: {}});
  const solo = createSoloFleet({store, wallet, tables, now: () => at, transportLevel: () => 10});
  const act = (action, extra = {}) => solo.transact({action, requestId: `nx67_seed_${++seq}`, ...extra});
  assert.equal(act('licence').ok, true);
  assert.equal(act('buy', {kind: 'motorbike'}).ok, true);
  assert.equal(act('buy', {kind: 'car'}).ok, true);
  const calls = [], backend = body => {
    calls.push(structuredClone(body));
    return backendPort ? backendPort(body, solo) : solo.transact(body);
  };
  const api = createVehicleState({backend, clock: {now: () => at}, tables, defaults,
    kindRows: tables.fleet.rows, state: solo.state(), requestId: () => `nx67_use_${++seq}`,
    onChange: () => { changes++; }});
  t.after(() => api.dispose());
  const v = {id: 'vehicle.1', type: 'motorbike', accel: 3.2, speed: 11.11};
  assert.equal(api.select(v).reporting, true);
  let revision = solo.state().revision;
  const reconcile = extra => {
    const view = structuredClone(solo.state());
    view.revision = ++revision;
    Object.assign(view.vehicles[0], extra);
    assert.equal(api.reconcile(view).ok, true);
    return view;
  };
  return {api, v, solo, wallet, store, calls, reconcile,
    changes: () => changes, advance: ms => { at += ms; }};
}

for (const end of ['dismount', 'dispose']) {
  for (const taken of [['accel'], ['speed'], ['accel', 'speed']]) {
    test(`NX67 ${taken.join('/')} and hook takeover survives update, reconcile and ${end}`, async t => {
      const f = fixture(t), staleHook = f.v.v2onBump;
      const externalHook = function () {};
      const external = {accel: 9, speed: 20};
      for (const key of taken) f.v[key] = external[key];
      f.v.v2onBump = externalHook;
      f.api.update({distanceM: 100, dtS: 1, driving: true});
      for (const key of taken) {
        assert.equal(f.v[key], external[key], `NX67 ${key} takeover survives positive-distance update`);
      }
      f.reconcile({condition: 9});
      assert.equal(f.v.accel, taken.includes('accel') ? 9 : 3.2 * .7,
        'NX67 accel ownership is independent during reconcile');
      assert.equal(f.v.speed, taken.includes('speed') ? 20 : 1.2,
        'NX67 speed ownership is independent during reconcile');
      assert.equal(f.v.v2onBump, externalHook);
      await f.api[end]();
      assert.equal(f.v.accel, taken.includes('accel') ? 9 : 3.2);
      assert.equal(f.v.speed, taken.includes('speed') ? 20 : 11.11);
      assert.equal(f.v.v2onBump, externalHook);
      const pending = f.api.snapshot(f.v.id).pending;
      staleHook.call(f.v, tables.running.bumpMinSpeedMs + 1);
      assert.deepEqual(f.api.snapshot(f.v.id).pending, pending, 'released hook is inert');
      f.api.dispose();
      const changes = f.changes(), calls = f.calls.length;
      f.api.dispose();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(f.changes(), changes);
      assert.equal(f.calls.length, calls);
      assert.equal(f.v.v2onBump, externalHook);
    });
  }

  test(`NX67 takeover immediately before ${end} keeps external scalars and hook`, async t => {
    const f = fixture(t), externalHook = function () {};
    f.v.accel = 9; f.v.speed = 20; f.v.v2onBump = externalHook;
    await f.api[end]();
    assert.equal(f.v.accel, 9, `NX67 ${end} must not restore an externally owned accel`);
    assert.equal(f.v.speed, 20, `NX67 ${end} must not restore an externally owned speed`);
    assert.equal(f.v.v2onBump, externalHook);
  });

  test(`NX67 nested weak-value save/restore resumes each scalar lease before ${end}`, async t => {
    const f = fixture(t);
    f.reconcile({condition: 29});
    const saved = {accel: f.v.accel, speed: f.v.speed};
    assert.deepEqual(saved, {accel: 3.2 * .7, speed: 11.11});
    f.v.accel = 9; f.v.speed = 20;
    f.reconcile({condition: 100, fuel: 0});
    assert.equal(f.v.accel, 9, 'nested owner retains accel while suspended');
    assert.equal(f.v.speed, 20, 'nested owner retains speed while suspended');
    f.v.accel = saved.accel;
    f.api.update({distanceM: 1, dtS: 1, driving: true});
    assert.equal(f.v.accel, 3.2, 'matching saved weak accel resumes ownership');
    assert.equal(f.v.speed, 20, 'resuming accel does not take over speed');
    f.v.speed = saved.speed;
    f.api.update({distanceM: 1, dtS: 1, driving: true});
    assert.equal(f.v.speed, 1.2, 'matching saved speed resumes the empty-fuel effect');
    f.reconcile({condition: 9, fuel: 120});
    assert.equal(f.v.accel, 3.2 * .7);
    assert.equal(f.v.speed, 1.2);
    await f.api[end]();
    assert.equal(f.v.accel, 3.2, 'nested release restores exact original accel');
    assert.equal(f.v.speed, 11.11, 'nested release restores exact original speed');
    assert.equal(Object.hasOwn(f.v, 'v2onBump'), false);
  });
}

test('NX67 selection switch preserves takeover and per-vehicle pending use', async t => {
  const f = fixture(t), externalHook = function () {};
  f.api.update({distanceM: 100, dtS: 1, driving: true});
  f.v.accel = 9; f.v.speed = 20; f.v.v2onBump = externalHook;
  const other = {id: 'vehicle.2', type: 'car', accel: 2.6, speed: 13.89};
  assert.equal(f.api.select(other).reporting, true);
  assert.equal(f.v.accel, 9, 'switch must not restore externally owned accel');
  assert.equal(f.v.speed, 20, 'switch must not restore externally owned speed');
  assert.equal(f.v.v2onBump, externalHook);
  f.api.update({distanceM: 200, dtS: 1, driving: true});
  assert.equal((await f.api.flush(f.v.id)).ok, true);
  assert.equal(f.api.snapshot(f.v.id).pending.km, 0);
  assert.equal(f.api.snapshot().vehicle.id, other.id);
  assert.equal(f.api.snapshot().pending.km, .2);
  assert.equal(other.accel, 2.6);
  assert.equal(other.speed, 13.89);
  assert.equal(f.v.accel, 9);
  assert.equal(f.v.speed, 20);
  await f.api.dismount();
  assert.deepEqual(f.calls.map(body => [body.vehicleId, body.km]), [['vehicle.1', .1], ['vehicle.2', .2]]);
});

test('NX67 explicit same-object reselect creates a fresh lease from the external values', async t => {
  const f = fixture(t);
  f.reconcile({condition: 29});
  const staleHook = f.v.v2onBump, externalCalls = [];
  const externalHook = function (...args) { externalCalls.push({receiver: this, args}); };
  f.v.accel = 9; f.v.speed = 20; f.v.v2onBump = externalHook;
  f.api.select(f.v);
  assert.equal(f.v.accel, 9 * .7, 'fresh lease applies weak effect to external baseline');
  assert.equal(f.v.speed, 20);
  f.api.select(f.v);
  assert.equal(f.v.accel, 9 * .7, 'reselection must not compound the weak effect');
  staleHook.call(f.v, 5);
  assert.equal(f.api.snapshot().pending.bumps, 0, 'same-record stale hook stays inert');
  const payload = {};
  f.v.v2onBump.call(f.v, 5, payload);
  assert.equal(f.api.snapshot().pending.bumps, 1);
  assert.deepEqual(externalCalls, [{receiver: f.v, args: [5, payload]}]);
  f.api.dispose();
  assert.equal(f.v.accel, 9);
  assert.equal(f.v.speed, 20);
  assert.equal(f.v.v2onBump, externalHook);
});

for (const condition of [0, 9, 10, 29, 30, 100]) for (const fuel of [0, 120]) {
  test(`NX67 table effects and exact release at condition=${condition}, fuel=${fuel}`, async t => {
    const f = fixture(t);
    f.reconcile({condition, fuel});
    for (let i = 0; i < 5; i++) f.api.update({distanceM: 1, dtS: 0, driving: true});
    assert.equal(f.v.accel, 3.2 * (condition < tables.running.weakBelow ? .7 : 1));
    assert.equal(f.v.speed, condition < tables.running.stallBelow || fuel === 0 ? 1.2 : 11.11);
    await f.api.dismount();
    assert.equal(f.v.accel, 3.2);
    assert.equal(f.v.speed, 11.11);
    assert.equal(Object.hasOwn(f.v, 'v2onBump'), false);
  });
}

test('NX67 hooks forward this and every argument while released wrappers remain inert', async t => {
  const f = fixture(t), forwarded = [], receiver = {}, payload = {};
  await f.api.dismount();
  const prior = function (...args) { forwarded.push({receiver: this, args}); };
  f.v.v2onBump = prior;
  f.api.select(f.v);
  const staleHook = f.v.v2onBump;
  staleHook.call(receiver, tables.running.bumpMinSpeedMs, payload, 'threshold');
  assert.equal(f.api.snapshot().pending.bumps, 0);
  staleHook.call(receiver, -5, payload, 'impact');
  assert.equal(f.api.snapshot().pending.bumps, 1);
  assert.deepEqual(forwarded, [
    {receiver, args: [tables.running.bumpMinSpeedMs, payload, 'threshold']},
    {receiver, args: [-5, payload, 'impact']},
  ]);
  const externalHook = function (...args) { staleHook.apply(this, args); };
  f.v.v2onBump = externalHook;
  await f.api.dismount();
  assert.equal(f.v.v2onBump, externalHook);
  externalHook.call(receiver, 5, payload);
  assert.equal(f.api.snapshot(f.v.id).pending.bumps, 0);
  f.api.select(f.v);
  const currentHook = f.v.v2onBump;
  currentHook.call(receiver, 5, payload);
  assert.equal(f.api.snapshot().pending.bumps, 1, 'only the current hook records the bump');
  assert.deepEqual(forwarded.at(-1), {receiver, args: [5, payload]});
  f.api.dispose();
  const changes = f.changes();
  currentHook.call(receiver, 5, payload);
  f.api.dispose();
  assert.equal(f.api.snapshot(f.v.id).pending.bumps, 1);
  assert.equal(f.changes(), changes);
  assert.equal(f.v.v2onBump, externalHook);
});

test('NX67 real G9 dismount flush accepts use once and leaves fuel charging to the authority', async t => {
  const f = fixture(t), before = f.solo.state(), balance = f.wallet.balance();
  f.api.update({distanceM: 250, dtS: 59, driving: true});
  f.v.v2onBump(tables.running.bumpMinSpeedMs + 1);
  assert.equal(f.calls.length, 0);
  const reply = await f.api.dismount();
  assert.equal(reply.ok, true);
  assert.deepEqual(reply.use, {km: .25, bumps: 1, clampedKm: false, clampedBumps: false});
  assert.equal(reply.amount, 0);
  assert.equal(reply.state.revision, before.revision + 1);
  assert.equal(reply.state.vehicles[0].fuel, before.vehicles[0].fuel - .25);
  assert.equal(reply.state.vehicles[0].condition, before.vehicles[0].condition - 2);
  assert.equal(reply.state.vehicles[0].wearCarry, .125);
  assert.equal(reply.state.vehicles[0].odometerM, before.vehicles[0].odometerM + 250);
  assert.deepEqual(f.api.snapshot(f.v.id).pending, {km: 0, bumps: 0});
  assert.deepEqual(f.store.get(`fleet.receipt.${reply.requestId}`).result, reply);
  assert.equal(f.wallet.balance(), balance);
  const accepted = f.solo.state();
  assert.equal((await f.api.flush(f.v.id)).noop, true);
  assert.equal((await f.api.dismount()).noop, true);
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.solo.state(), accepted, 'repeated flush does not consume or charge again');
  f.api.select(f.v);
  const refill = await f.api.fuelTank.refill(.25);
  assert.equal(refill.ok, true);
  assert.equal(refill.amount, -Math.ceil(.25 * tables.economy.living.fuelPerKm.motorbike));
  assert.equal(f.wallet.balance(), balance + refill.amount);
  assert.equal(f.api.snapshot().authoritative.fuel, before.vehicles[0].fuel);
  assert.equal((await f.api.fuelTank.refill(.25)).noop, true);
  assert.equal(f.wallet.balance(), balance + refill.amount, 'a full tank does not incur a duplicate debit');
});

test('NX67 dispose cancels scheduled sends and preserves records for explicit final flush/retry', async t => {
  let first = true;
  const f = fixture(t, (body, solo) => {
    if (first) { first = false; throw Error('before_receipt'); }
    return solo.transact(body);
  });
  f.api.update({distanceM: 100, dtS: 1, driving: true});
  f.api.select({id: 'vehicle.2', type: 'car', accel: 2.6, speed: 13.89});
  f.api.dispose();
  const changes = f.changes();
  f.api.dispose();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.calls.length, 0, 'dispose prevents an already scheduled autonomous send');
  assert.equal(f.changes(), changes);
  assert.equal(f.api.snapshot(f.v.id).pending.km, .1);
  assert.equal((await f.api.flush(f.v.id)).code, 'before_receipt');
  assert.equal(f.api.snapshot(f.v.id).pending.km, .1);
  const reply = await f.api.retry(f.v.id);
  assert.equal(reply.ok, true);
  assert.deepEqual(f.calls[0], f.calls[1], 'explicit retry preserves the exact request and receipt ID');
  assert.deepEqual(f.api.snapshot(f.v.id).pending, {km: 0, bumps: 0});
  assert.deepEqual(f.api.snapshot(f.v.id).authoritative, reply.state.vehicles[0]);
  assert.equal((await f.api.flush(f.v.id)).noop, true);
  assert.equal(f.calls.length, 2);
  assert.equal(f.changes(), changes, 'explicit replies do not notify observers after disposal');
  assert.equal(f.api.update({distanceM: 1}).code, 'disposed');
});

test('NX67 rental and job-provided selections do not lease or report an owned record', async t => {
  const f = fixture(t);
  await f.api.dismount();
  for (const flag of ['rental', 'jobProvided']) {
    const externalHook = function () {};
    const excluded = {...f.v, [flag]: true, v2onBump: externalHook};
    assert.equal(f.api.select(excluded).reporting, false);
    assert.equal(f.api.update({distanceM: 1000, dtS: 60, driving: true}).reporting, false);
    await f.api.dismount();
    assert.equal(excluded.accel, 3.2);
    assert.equal(excluded.speed, 11.11);
    assert.equal(excluded.v2onBump, externalHook);
  }
  assert.equal(f.calls.length, 0);
});
