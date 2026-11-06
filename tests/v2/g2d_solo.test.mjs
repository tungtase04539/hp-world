import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {definePlugin} from '../../js/shared/v2/jobs_api.js';
import {gameTime, V2_CLOCK_EPOCH_MS, GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {createMemorySoloStore, loadTables, seededRandom} from './harness.mjs';
import {dummyPlugin, goodEvents} from './fixtures/dummy_plugin.mjs';

const tables = loadTables(), start = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
const required = definePlugin({...dummyPlugin, acceptPolicy: 'required'});
const keys = ['account','taskId','jobId','rank','role','groupId','reqId','acceptedAt','expiresAt','task','ctx'].sort();
const error = (message, status = 409) => Object.assign(new Error(message), {status});
const storeKeys = new WeakMap();
function fixture({balance = 100000, plugin = required, policy, store = createMemorySoloStore()} = {}) {
  // Observe key names only; the real harness store still owns all tx/rollback.
  if (!Object.isFrozen(store)) {
    const names = new Set(), set = store.set;
    store.set = (key, value) => { names.add(key); return set(key, value); };
    storeKeys.set(store, names);
  }
  let at = start;
  const wallet = createSoloWallet({store, tables, now: () => at}), inputs = [];
  const delta = balance - wallet.balance();
  if (delta > 0) assert.equal(wallet.credit('fixture:seed', delta, 'fixture').ok, true);
  if (delta < 0) assert.equal(wallet.debit('fixture:seed', -delta, 'fixture').ok, true);
  const accept = (q, input) => {
    inputs.push(input); assert.equal(q, store);
    const result = wallet.debit('g2dtest:' + input.taskId, 30000, 'job4_rental');
    if (!result.ok) throw error(result.code);
  };
  const options = {store, tables, plugins: [plugin], policies: {[plugin.id]: policy ?? {accept}}, now: () => at, rng: seededRandom(17)};
  const jobs = createSoloJobs4(options);
  const ctx = {canPlay: true, age: '18+', accountCreatedAt: start - 96 * 3600000, playedMinutesToday: 0,
    position: {x: 10, z: 20, y: 8}, weather: {rain: false, extra: 1}, vehicle: {kind: 'car'}, perform() {}};
  const offer = () => jobs.offers('solo', ctx).find(o => o.jobId === plugin.id);
  return {store, wallet, jobs, ctx, offer, inputs, options, advance: ms => at += ms};
}
const snapshot = store => JSON.stringify([...(storeKeys.get(store) ?? ['v2.wallet','v2.jobs4.account.solo','v2.jobs4.pendingWallet'])].sort().map(k => [k, store.get(k)]).filter(([, value]) => value !== undefined));
const rentalRows = wallet => wallet.history().filter(row => row.kind === 'job4_rental');
const positionPlugin = definePlugin({...required, validate(events, task, ctx) {
  const point = events.at(-1).payload;
  return ctx.position && Math.hypot(ctx.position.x - point.x, ctx.position.z - point.z) <= 30 ? {ok: true} : {ok: false, code: 'too_far'};
}});
const log = task => goodEvents(task).map(e => ({...e, payload: {x: 10, z: 20}}));

test('G2d solo fails construction for missing, unknown or invalid policy hooks', () => {
  const f = fixture();
  assert.throws(() => createSoloJobs4({...f.options, policies: {}}), /jobs4_policy_missing/);
  for (const policies of [null, [], new Date(), {unknown: {}}, {[required.id]: null}, {[required.id]: []}, {[required.id]: {finish() {}}}]) assert.throws(() => createSoloJobs4({...f.options, policies}), /jobs4_policy_unknown/);
  for (const entry of [{accept: 1}, {accept: undefined}, {offerContext: null, accept() {}}, Object.defineProperty({}, 'accept', {value: 1})]) assert.throws(() => createSoloJobs4({...f.options, policies: {[required.id]: entry}}), /jobs4_policy_invalid/);
});

test('G2d solo snapshots the policy map and honors present nonenumerable hooks', () => {
  let calls = 0;
  const entry = Object.defineProperty({}, 'accept', {value: () => { calls++; }, configurable: true});
  const f = fixture({policy: entry}), offer = f.offer();
  Object.defineProperty(entry, 'accept', {value: () => { throw Error('changed'); }});
  delete f.options.policies[required.id];
  f.jobs.accept('solo', {taskId: offer.taskId, reqId: 1}, f.ctx);
  assert.equal(calls, 1);
});

test('G2d solo accepts once with the exact frozen policy input; replay never charges twice', () => {
  const f = fixture(), offer = f.offer(), body = {taskId: offer.taskId, reqId: 1};
  const reply = f.jobs.accept('solo', body, f.ctx);
  assert.equal(f.wallet.balance(), 70000); assert.equal(rentalRows(f.wallet).length, 1);
  for (let i = 0; i < 8; i++) assert.deepEqual(f.jobs.accept('solo', body, f.ctx), reply);
  assert.equal(f.inputs.length, 1); assert.equal(f.wallet.balance(), 70000);
  const input = f.inputs[0]; assert.deepEqual(Object.keys(input).sort(), keys);
  assert.deepEqual(input, {account: 'solo', taskId: offer.taskId, jobId: offer.jobId, rank: offer.rank, role: 'cook', groupId: null, reqId: 1,
    acceptedAt: start, expiresAt: start + 20 * 60000, task: offer.task,
    ctx: {position: {x: 10, z: 20}, vehicle: {kind: 'car'}, weather: {rain: false}}});
  assert.ok(Object.isFrozen(input)); assert.ok(Object.isFrozen(input.task)); assert.ok(Object.isFrozen(input.ctx.vehicle));
  assert.equal(f.jobs.state().tasks.find(t => t.taskId === offer.taskId).status, 'accepted');
});

test('G2d solo short wallet and debit-then-throw roll back every store key, including nested wallet tx', () => {
  const persisted = new Map();
  for (const store of [createMemorySoloStore(), createLocalSoloStore({storage: {getItem: key => persisted.get(key) ?? null, setItem: (key, value) => persisted.set(key, value)}})]) {
    const f = fixture({balance: 10000, store}), offer = f.offer();
    store.set('fixture.marker', {value: 42});
    const before = snapshot(store), persistedBefore = JSON.stringify([...persisted]);
    assert.throws(() => f.jobs.accept('solo', {taskId: offer.taskId, reqId: 1}, f.ctx), {message: 'insufficient_funds', status: 409});
    assert.equal(snapshot(store), before); assert.equal(f.wallet.balance(), 10000); assert.equal(rentalRows(f.wallet).length, 0);
    assert.equal(JSON.stringify([...persisted]), persistedBefore);
  }
  let wallet;
  const f = fixture({policy: {accept(q, input) { assert.equal(wallet.debit('g2dtest:' + input.taskId, 30000, 'job4_rental').ok, true); q.set('policy.extra', {written: true}); throw error('abort'); }}});
  wallet = f.wallet;
  const offer = f.offer(), before = snapshot(f.store);
  assert.throws(() => f.jobs.accept('solo', {taskId: offer.taskId, reqId: 1}, f.ctx), /abort/);
  assert.equal(snapshot(f.store), before);
});

test('G2d solo rejects async accept and offer hooks as policy_async 500', async () => {
  for (const hook of ['accept', 'offerContext']) {
    const policy = {accept() {}, [hook]: async () => { throw Error('rejected_async_hook'); }};
    const f = fixture({policy});
    if (hook === 'accept') {
      const offer = f.offer(), before = snapshot(f.store);
      assert.throws(() => f.jobs.accept('solo', {taskId: offer.taskId, reqId: 1}, f.ctx), {message: 'policy_async', status: 500});
      assert.equal(snapshot(f.store), before);
    } else assert.throws(f.offer, {message: 'policy_async', status: 500});
  }
  await new Promise(resolve => setImmediate(resolve));
});

test('G2d solo offerContext merges server facts and protects clock/group fields, with refusal mapping', () => {
  let seen, hookInput;
  const plugin = definePlugin({...required, makeTask(seed, rank, ctx) { seen = ctx; return dummyPlugin.makeTask(seed, rank, ctx); }});
  const f = fixture({plugin, policy: {accept() {}, offerContext(q, input) {
    hookInput = input; assert.ok(Object.isFrozen(input.ctx)); assert.equal(q.get('marker'), 42);
    return {vehicle: {kind: 'car', owned: true}, gameHour: 99, role: 'fake', groupId: 'fake'};
  }}});
  f.store.set('marker', 42); assert.equal(f.offer().available, true);
  const time = gameTime(start);
  assert.deepEqual(seen.vehicle, {kind: 'car', owned: true}); assert.equal(seen.gameHour, time.hour + time.minute / 60);
  assert.equal(seen.role, undefined); assert.equal(seen.groupId, undefined);
  assert.deepEqual(Object.keys(hookInput).sort(), ['account','jobId','rank','role','groupId','at','ctx'].sort());
  assert.equal(hookInput.role, null); assert.equal(hookInput.groupId, null); assert.equal(hookInput.at, start);
  for (const [hook, reason] of [
    [() => { throw error('vehicle_required'); }, 'vehicle_required'],
    [() => { throw error('BAD'); }, 'offer_context_unavailable'],
    [() => [], 'offer_context_invalid'], [() => null, 'offer_context_invalid'],
    [() => new Date(), 'offer_context_invalid'], [() => ({v: 'ế'.repeat(3000)}), 'offer_context_invalid'],
    [() => ({fn() {}}), 'offer_context_invalid'],
  ]) {
    const g = fixture({policy: {accept() {}, offerContext: hook}}), offer = g.offer();
    assert.equal(offer.available, false); assert.equal(offer.reason, reason); assert.equal(g.jobs.state().tasks.length, 0);
  }
  const broken = fixture({policy: {accept() {}, offerContext() { throw Error('fault'); }}});
  assert.throws(broken.offer, /fault/);
});

test('G2d solo trusted near/far/missing finishes match the online balances and done statuses', () => {
  for (const [mode, position] of [['near', {x: 40, z: 20}], ['far', {x: 41, z: 20}], ['missing', undefined]]) {
    const f = fixture({plugin: positionPlugin}), offer = f.offer();
    f.jobs.accept('solo', {taskId: offer.taskId, reqId: 1}, f.ctx); f.advance(240000);
    const result = f.jobs.finish('solo', {taskId: offer.taskId, reqId: 2, events: log(offer.task)}, {...f.ctx, position});
    assert.equal(result.valid, mode === 'near'); assert.equal(f.jobs.state().tasks[0].status, 'done');
    assert.equal(f.wallet.balance(), 70000);
    const expectedMoney = mode === 'near' ? 16250 : 0;
    assert.equal(result.money, expectedMoney); assert.equal(result.jobXp, mode === 'near' ? 12 : 0);
    assert.equal(f.wallet.balance() + f.jobs.state().pendingWallet, 70000 + expectedMoney);
    if (result.money) assert.equal(f.wallet.credit('job4:' + offer.taskId, result.money, 'job4_wage').ok, true);
    assert.equal(f.wallet.balance(), 70000 + expectedMoney);
    assert.equal(rentalRows(f.wallet).length, 1);
  }
});
