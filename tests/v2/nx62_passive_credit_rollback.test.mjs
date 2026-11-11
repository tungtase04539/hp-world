import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet, applyInternal} from '../../js/v2/solo/wallet.js';
import {createSoloPassive, PASSIVE_STORE_KEY} from '../../js/v2/solo/passive.js';
import {vnDay} from '../../js/shared/v2/clock.js';

const TABLES = Object.fromEntries(['economy', 'shops', 'fleet'].map(name => [name,
  JSON.parse(readFileSync(new URL(`../../content/v2/${name}.json`, import.meta.url), 'utf8')),
]));
const START = Date.parse('2026-11-06T03:00:00Z'), DAY = vnDay(START);
const OWNER_KEY = 'v2.nx62.owner', MUTATION_KEY = 'v2.nx62.mutation';
const BUCKETS = ['shop', 'fleet', null];
const label = bucket => bucket ?? 'all';

function bindPassive(f, wallet, credit = (amount, key) => wallet.credit(key, amount, 'till_collect')) {
  // The phone/shop4.js raw adapter, with a transparent call counter. No checked I1 adapter.
  const passive = createSoloPassive({store: f.store, tables: f.tables, now: () => f.at, wallet: {
    balance: wallet.balance,
    credit(amount, key) { f.calls.push({amount, key}); return credit(amount, key); },
  }});
  passive.registerCapSource('nx62', (store, id, day) => {
    assert.equal(store, f.store);
    assert.equal(id, 'solo');
    assert.equal(day, vnDay(f.at));
    return store.get(OWNER_KEY);
  });
  f.passive = passive;
  return passive;
}

function fixture({limit} = {}) {
  const data = new Map(), writes = [], tables = structuredClone(TABLES);
  if (limit !== undefined) tables.economy.ledger.defaultCredit = limit;
  const storage = {getItem: key => data.get(key) ?? null, setItem(key, raw) {
    writes.push({key, raw}); data.set(key, raw);
  }};
  const store = createLocalSoloStore({storage});
  const f = {tables, storage, data, writes, store, at: START, calls: []};
  f.wallet = createSoloWallet({store, tables, now: () => f.at});
  assert.equal(f.wallet.credit('nx62:opening', 1).ok, true);
  store.set(OWNER_KEY, {shopLevel: 4, shops: [{place: 'front', open: true}], fleet: [
    {kind: 'car', npcDriver: true}, {kind: 'motorbike', npcDriver: true},
  ]});
  bindPassive(f, f.wallet);
  assert.equal(f.passive.capOf(), TABLES.shops.passiveTotal);
  return f;
}

function seed(f, bucket, amount, key = `nx62:${bucket}`) {
  const result = f.passive.credit({bucket, source: bucket === 'shop' ? 'shop4_passive' : 'fleet_passive', amount, key});
  assert.equal(result.applied, amount);
  assert.equal(result.replay, false);
  return result;
}

function seedBoth(f) { seed(f, 'shop', 17); seed(f, 'fleet', 29); }

function snapshot(f) {
  return {
    passive: f.store.get(PASSIVE_STORE_KEY), view: f.passive.load(),
    wallet: f.store.get('v2.wallet'), balance: f.wallet.balance(), pending: f.wallet.pendingCredit(),
    history: f.wallet.history(), owner: f.store.get(OWNER_KEY), mutation: f.store.get(MUTATION_KEY),
    persisted: [...f.data.entries()], writes: structuredClone(f.writes), status: f.store.status(),
  };
}

function assertRollback(f, request, expected, t) {
  const before = snapshot(f);
  let thrown;
  try { f.passive.collect(request); } catch (error) { thrown = error; }
  const after = snapshot(f);
  if (!thrown) t.diagnostic(JSON.stringify({unexpectedCommit: {before, after}}));
  assert.ok(thrown instanceof expected.type, `collection must throw ${expected.type.name}: ${expected.code}`);
  assert.equal(thrown.message, expected.code);
  if (expected.error) assert.equal(thrown, expected.error);
  assert.deepEqual(after, before, 'all same-store state, cap accounting, persisted bytes and write history must roll back');
  return before;
}

function assertCollected(f, before, request, result) {
  const bucket = request.bucket ?? null, key = `till:solo:${request.requestId}`;
  const amount = bucket ? before.passive.till[bucket] : before.view.till.total;
  assert.deepEqual(result, {amount, balance: before.balance + amount, replay: false});
  const after = snapshot(f), expectedTill = {...before.passive.till};
  if (bucket) expectedTill[bucket] = 0;
  else { expectedTill.shop = 0; expectedTill.fleet = 0; }
  assert.deepEqual(after.passive.till, expectedTill);
  assert.deepEqual(after.passive.earned, before.passive.earned);
  assert.deepEqual(after.passive.credits, before.passive.credits);
  assert.deepEqual(after.passive.collections, {...before.passive.collections,
    [key]: {...result, bucket, vnDay: vnDay(f.at)},
  });
  assert.equal(after.pending, before.pending);
  assert.equal(after.writes.length, before.writes.length + 1, 'wallet and till commit in one storage write');
  assert.equal(after.status.bytes, Buffer.byteLength(f.data.get(after.status.key), 'utf8'));
  assert.deepEqual(JSON.parse(f.data.get(after.status.key)).data[PASSIVE_STORE_KEY], after.passive);
  assert.deepEqual(JSON.parse(f.data.get(after.status.key)).data['v2.wallet'], after.wallet);
  assert.deepEqual(f.wallet.receipt(key), {key, kind: 'till_collect', amount, direction: 'credit',
    at: f.at, balance: result.balance, pendingCredit: before.pending});
  assert.equal(f.wallet.history().filter(row => row.key === key).length, 1);
}

for (const bucket of BUCKETS) {
  test(`NX62 primary raw phone adapter: real G20 over_limit preserves ${label(bucket)} till, retry and replay`, t => {
    const f = fixture({limit: 1});
    seedBoth(f);
    const request = {bucket, requestId: 'nx62_primary'}, key = `till:solo:${request.requestId}`;
    const amount = bucket ? f.passive.load().till[bucket] : f.passive.load().till.total;
    assert.ok(amount > f.tables.economy.ledger.defaultCredit, 'the real applied credit must exceed the fixture limit of one');
    const before = assertRollback(f, request, {type: RangeError, code: 'over_limit'}, t);
    assert.equal(f.wallet.receipt(key), null, 'G20 refusal must not create a wallet receipt');
    assert.deepEqual(f.calls, [{amount, key}]);

    // G20 freezes its economy at construction: retry with a new normal-limit wallet on the SAME store.
    f.wallet = createSoloWallet({store: f.store, tables: TABLES, now: () => f.at});
    bindPassive(f, f.wallet);
    const paid = f.passive.collect(request);
    assertCollected(f, before, request, paid);
    assert.deepEqual(f.calls, [{amount, key}, {amount, key}]);
    const committed = snapshot(f);
    assert.deepEqual(f.passive.collect(request), {...paid, replay: true});
    assert.equal(f.calls.length, 2, 'replay must not call the wallet again');
    assert.deepEqual(snapshot(f), committed);
    assert.throws(() => f.passive.collect({...request, bucket: bucket === 'shop' ? 'fleet' : 'shop'}),
      {name: 'RangeError', message: 'idempotency_conflict'});
    assert.deepEqual(snapshot(f), committed);
    assert.equal(f.calls.length, 2);

    // Reload the persisted document and replay without another credit or storage write.
    f.store = createLocalSoloStore({storage: f.storage});
    f.wallet = createSoloWallet({store: f.store, tables: TABLES, now: () => f.at});
    bindPassive(f, f.wallet);
    const reloaded = snapshot(f);
    assert.deepEqual(reloaded.passive, committed.passive);
    assert.deepEqual(reloaded.wallet, committed.wallet);
    assert.deepEqual(f.passive.collect(request), {...paid, replay: true});
    assert.deepEqual(snapshot(f), reloaded);
    assert.equal(f.calls.length, 2);
  });
}

const failures = [
  {name: 'false', type: RangeError, code: 'solo_credit_failed', result: () => false},
  {name: 'ok false without code', type: RangeError, code: 'solo_credit_failed', result: () => ({ok: false})},
  {name: 'refusal string code', type: RangeError, code: 'nx62_refused', result: () => ({ok: false, code: 'nx62_refused'})},
  {name: 'refusal nonstring code', type: RangeError, code: 'solo_credit_failed', result: () => ({ok: false, code: 17})},
  {name: 'refusal empty string code', type: RangeError, code: '', result: () => ({ok: false, code: ''})},
  {name: 'thrown error', type: Error, code: 'nx62_thrown', run() {
    const error = new Error(this.code); return {error, result: () => { throw error; }};
  }},
  {name: 'resolved Promise', type: TypeError, code: 'synchronous_wallet_required', result: () => Promise.resolve({ok: true})},
  {name: 'rejected Promise', type: TypeError, code: 'synchronous_wallet_required', result: () => {
    const rejected = Promise.reject(new Error('nx62_async_refusal'));
    rejected.catch(() => {});
    return rejected;
  }},
  {name: 'refusing thenable', type: TypeError, code: 'synchronous_wallet_required', result: () => ({
    ok: false, code: 'nx62_refused', then() { assert.fail('a synchronous wallet port must never await a thenable'); },
  })},
];

for (const bucket of BUCKETS) for (const mutate of [false, true]) for (const failure of failures) {
  test(`NX62 ${label(bucket)}: ${failure.name}${mutate ? ' after same-store wallet and cap mutations' : ''} rolls back`, t => {
    const f = fixture();
    seedBoth(f);
    const request = {bucket, requestId: 'nx62_rollback'}, key = `till:solo:${request.requestId}`;
    const before = snapshot(f), outcome = {...failure, ...failure.run?.()};
    bindPassive(f, f.wallet, (amount, receiptKey) => {
      if (mutate) {
        assert.equal(f.wallet.credit(receiptKey, amount, 'till_collect').ok, true);
        assert.ok(f.wallet.receipt(receiptKey), 'the nested wallet really changed before refusal');
        seed(f, bucket === 'fleet' ? 'shop' : 'fleet', 7, 'nx62:nested');
        assert.equal(f.store.get(PASSIVE_STORE_KEY).earned[DAY], before.passive.earned[DAY] + 7);
        f.store.set(OWNER_KEY, {shopLevel: 0, shops: [], fleet: []});
        f.store.set(MUTATION_KEY, {receiptKey, amount});
        assert.equal(f.passive.capOf(), 0, 'the nested cap source mutation really applied');
        assert.equal(f.writes.length, before.writes.length, 'nested changes cannot persist before the outer commit');
      }
      return outcome.result();
    });
    assertRollback(f, request, outcome, t);
    assert.equal(f.calls.length, 1);
    assert.equal(f.wallet.receipt(key), null);
    assert.equal(f.store.get(PASSIVE_STORE_KEY).credits['nx62:nested'], undefined);
    assert.equal(f.passive.capOf(), before.view.cap);
  });
}

const successes = [
  {name: 'documented ok true', result: () => ({ok: true})},
  {name: 'legacy undefined', result: () => undefined},
  {name: 'null', result: () => null},
  {name: 'true', result: () => true},
  {name: 'zero', result: () => 0},
  {name: 'number', result: () => 7},
  {name: 'empty string', result: () => ''},
  {name: 'string', result: () => 'accepted'},
  {name: 'plain object', result: () => ({})},
  {name: 'object ok zero', result: () => ({ok: 0})},
  {name: 'object ok null', result: () => ({ok: null})},
  {name: 'callable with ok false', result: () => Object.assign(() => {}, {ok: false})},
];
for (const [i, success] of successes.entries()) {
  // Exercise both documented and undefined success for every bucket; distribute other legacy values.
  for (const bucket of i < 2 ? BUCKETS : [BUCKETS[i % BUCKETS.length]]) {
    test(`NX62 ${label(bucket)}: synchronous ${success.name} commits once`, () => {
      const f = fixture();
      seedBoth(f);
      bindPassive(f, f.wallet, (amount, key) => {
        assert.equal(f.wallet.credit(key, amount, 'till_collect').ok, true);
        return success.result();
      });
      const request = {bucket, requestId: 'nx62_success'}, before = snapshot(f);
      const paid = f.passive.collect(request);
      assertCollected(f, before, request, paid);
      const after = snapshot(f);
      assert.deepEqual(f.passive.collect(request), {...paid, replay: true});
      assert.equal(f.calls.length, 1);
      assert.deepEqual(snapshot(f), after);
    });
  }
}

for (const bucket of BUCKETS) {
  test(`NX62 ${label(bucket)}: wallet cap refuses before calling credit and retains the request for retry`, t => {
    const f = fixture();
    seedBoth(f);
    assert.equal(applyInternal(f.wallet, {kind: 'solo_merge', key: 'merge:nx62_full',
      balance: TABLES.economy.walletCap, pendingCredit: 0, inputs: {}}).ok, true);
    const request = {bucket, requestId: 'nx62_capfull'};
    assertRollback(f, request, {type: RangeError, code: 'wallet_full'}, t);
    assert.equal(f.calls.length, 0);
    const amount = bucket ? f.passive.load().till[bucket] : f.passive.load().till.total;
    assert.equal(f.wallet.debit('nx62:make_room', amount).ok, true);
    const before = snapshot(f);
    const paid = f.passive.collect(request);
    assert.equal(paid.balance, TABLES.economy.walletCap, 'exactly fitting the cap is still allowed');
    assertCollected(f, before, request, paid);
    assert.equal(f.calls.length, 1);
  });

  test(`NX62 ${label(bucket)}: zero till audits and replays without a wallet call`, () => {
    const f = fixture();
    seed(f, 'shop', 0);
    const request = {bucket, requestId: 'nx62_zero_00'}, before = snapshot(f);
    const paid = f.passive.collect(request);
    assert.deepEqual(paid, {amount: 0, balance: before.balance, replay: false});
    const after = snapshot(f);
    assert.deepEqual(after.wallet, before.wallet);
    assert.deepEqual(after.passive.earned, before.passive.earned);
    assert.deepEqual(after.passive.credits, before.passive.credits);
    assert.deepEqual(after.passive.till, before.passive.till);
    assert.deepEqual(after.passive.collections, {[`till:solo:${request.requestId}`]: {...paid, bucket, vnDay: DAY}});
    assert.equal(f.writes.length, before.writes.length + 1);
    assert.equal(f.wallet.receipt(`till:solo:${request.requestId}`), null);
    assert.deepEqual(f.passive.collect(request), {...paid, replay: true});
    assert.deepEqual(snapshot(f), after);
    assert.equal(f.calls.length, 0);
  });
}

test('NX62 shared passive cap and earned VN day survive refusal, collection and midnight', t => {
  const f = fixture({limit: 1}), cap = f.passive.capOf();
  seed(f, 'shop', cap - 11);
  assert.equal(f.passive.credit({bucket: 'fleet', source: 'fleet_passive', amount: 22, key: 'nx62:cap_fill'}).applied, 11);
  assert.deepEqual(f.passive.load(), {cap, earned: cap, till: {shop: cap - 11, fleet: 11, total: cap}, room: 0});
  const request = {requestId: 'nx62_day_cap'};
  assertRollback(f, request, {type: RangeError, code: 'over_limit'}, t);
  f.wallet = createSoloWallet({store: f.store, tables: TABLES, now: () => f.at});
  bindPassive(f, f.wallet);
  const before = snapshot(f), paid = f.passive.collect(request);
  assertCollected(f, before, request, paid);
  assert.equal(f.passive.load().earned, cap);
  assert.equal(f.passive.credit({bucket: 'fleet', source: 'fleet_passive', amount: 23, key: 'nx62:spent_day'}).applied, 0);
  assert.equal(f.passive.load().till.total, 0, 'collection does not replenish the shared earned-day budget');
  f.at += 86400000;
  assert.equal(f.passive.load().earned, 0);
  seed(f, 'shop', 17, 'nx62:next_day');
  const s = f.store.get(PASSIVE_STORE_KEY);
  assert.deepEqual(s.earned, {[DAY]: cap, [vnDay(f.at)]: 17});
  assert.equal(f.passive.load().room, cap - 17);
  const committed = snapshot(f);
  assert.deepEqual(f.passive.collect(request), {...paid, replay: true});
  assert.deepEqual(snapshot(f), committed, 'yesterday collection replay cannot consume today till');
  assert.equal(f.calls.length, 2);
});
