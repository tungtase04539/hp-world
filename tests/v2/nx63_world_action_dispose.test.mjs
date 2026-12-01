import assert from 'node:assert/strict';
import test from 'node:test';
import { createObjectActions, registerFuelTank } from '../../js/v2/world_objects.js';

const teaStall = 'obj.tea_stall.k3.01';
const pump = 'obj.fuel.k3.01';
const orderTea = actions => actions.use('tea', teaStall, 'tea');
const worldDisposed = { ok: false, code: 'world_disposed' };
const worldUnavailable = { ok: false, code: 'world_unavailable' };
const fuelUnavailable = { ok: false, code: 'fuel_unavailable' };

const tank = (refill, km = 4.125) => ({
  vehicleClass: () => 'motorbike',
  missingKm: () => km,
  refill,
});

test('NX63 dispose before buy invokes no authority call', async () => {
  let calls = 0;
  const actions = createObjectActions({ buy() { calls++; return { ok: true }; } });
  try {
    const queued = orderTea(actions);
    actions.dispose();
    const result = await queued;
    assert.equal(calls, 0, 'disposed queued buy must not call the authority');
    assert.deepEqual(result, worldDisposed);
  } finally {
    actions.dispose();
    registerFuelTank(null);
  }
});

test('NX63 dispose before refill invokes no provider call', async () => {
  let calls = 0;
  const actions = createObjectActions({});
  try {
    registerFuelTank(tank(() => { calls++; return { ok: true }; }));
    const queued = actions.refill(pump);
    actions.dispose();
    const result = await queued;
    assert.equal(calls, 0, 'disposed queued refill must not call the provider');
    assert.deepEqual(result, fuelUnavailable);
  } finally {
    actions.dispose();
    registerFuelTank(null);
  }
});

for (const [label, change] of [
  ['replacement', (_old, replacement) => registerFuelTank(replacement)],
  ['unregister with null', () => registerFuelTank(null)],
  ['unregister with the returned disposer', (_old, _replacement, unregister) => unregister()],
  ['re-register the same provider', old => registerFuelTank(old)],
  ['replace and restore the same provider', (old, replacement) => {
    registerFuelTank(replacement);
    registerFuelTank(old);
  }],
  ['unregister and restore the same provider', old => {
    registerFuelTank(null);
    registerFuelTank(old);
  }],
]) {
  test(`NX63 ${label} before invoke cancels the queued refill`, async () => {
    let oldCalls = 0, newCalls = 0;
    const old = tank(() => { oldCalls++; return { ok: true }; });
    const replacement = tank(() => { newCalls++; return { ok: true }; });
    const actions = createObjectActions({});
    try {
      const unregister = registerFuelTank(old);
      const queued = actions.refill(pump);
      change(old, replacement, unregister);
      const result = await queued;
      assert.equal(oldCalls, 0, 'obsolete queued refill must not invoke its provider');
      assert.equal(newCalls, 0, 'the queued refill must not move to another provider');
      assert.deepEqual(result, fuelUnavailable);

      registerFuelTank(replacement);
      assert.deepEqual(await actions.refill(pump), { ok: true });
      assert.equal(newCalls, 1, 'settled cancellation allows a new refill intent');
      assert.equal(oldCalls, 0);
    } finally {
      actions.dispose();
      registerFuelTank(null);
    }
  });
}

test('NX63 live buy retries keep the ID through a throw and a lost receipt', async () => {
  const calls = [], receipts = new Map();
  let debits = 0;
  const actions = createObjectActions({
    buy(kind, body) {
      calls.push({ kind, body });
      if (calls.length === 1) throw Error('before debit');
      if (receipts.has(body.reqId)) return receipts.get(body.reqId);
      const receipt = { ok: true, balance: 100 - ++debits * 10 };
      receipts.set(body.reqId, receipt);
      if (calls.length === 2) return Promise.reject(Error('receipt lost after debit'));
      return receipt;
    },
  });
  try {
    assert.deepEqual(await orderTea(actions), worldUnavailable);
    assert.equal(debits, 0);
    const uncertain = await Promise.all([orderTea(actions), orderTea(actions)]);
    assert.deepEqual(uncertain, [worldUnavailable, worldUnavailable]);
    assert.equal(calls.length, 2, 'duplicate intents share the authority call');
    assert.equal(debits, 1, 'the rejected response followed a committed debit');

    const result = await orderTea(actions);
    const reqId = calls[0].body.reqId;
    const intent = { kind: 'tea', body: { objectId: teaStall, reqId, itemId: 'tea' } };
    assert.ok(typeof reqId === 'string' && reqId.length > 0);
    assert.deepEqual(calls, [intent, intent, intent]);
    assert.strictEqual(result, receipts.get(reqId));
    assert.deepEqual(result, { ok: true, balance: 90 });
    assert.equal(debits, 1, 'retrying an uncertain buy cannot debit it again at the authority');

    assert.deepEqual(await orderTea(actions), { ok: true, balance: 80 });
    assert.equal(calls.length, 4);
    assert.notEqual(calls[3].body.reqId, reqId, 'success retires the request ID');
    assert.equal(debits, 2, 'the next intentional buy is a new transaction');
  } finally {
    actions.dispose();
    registerFuelTank(null);
  }
});

test('NX63 live refusals and empty replies keep the ID until successful settlement', async () => {
  const calls = [], refusal = { ok: false, code: 'authority_refused' };
  const replies = [refusal, null, undefined, { ok: true }, { ok: true }];
  const actions = createObjectActions({ buy(kind, body) {
    calls.push({ kind, body });
    return replies[calls.length - 1];
  } });
  try {
    assert.strictEqual(await orderTea(actions), refusal);
    assert.deepEqual(await orderTea(actions), worldUnavailable);
    assert.deepEqual(await orderTea(actions), worldUnavailable);
    assert.strictEqual(await orderTea(actions), replies[3]);
    assert.equal(new Set(calls.map(call => call.body.reqId)).size, 1);
    assert.strictEqual(await orderTea(actions), replies[4]);
    assert.notEqual(calls[4].body.reqId, calls[0].body.reqId);
  } finally {
    actions.dispose();
    registerFuelTank(null);
  }
});

test('NX63 re-registration while reading the synchronous quote cancels queued refill', async () => {
  let calls = 0;
  const provider = tank(() => { calls++; return { ok: true }; });
  provider.missingKm = () => { registerFuelTank(provider); return 4.125; };
  const actions = createObjectActions({});
  try {
    registerFuelTank(provider);
    const result = await actions.refill(pump);
    assert.equal(calls, 0);
    assert.deepEqual(result, fuelUnavailable);
  } finally {
    actions.dispose();
    registerFuelTank(null);
  }
});

test('NX63 live refill preserves the quote and provider receiver after errors', async () => {
  const calls = [];
  let quotes = 0;
  const success = { ok: true, addedKm: 4.125 };
  const provider = tank(function (km) {
    calls.push({ receiver: this, km });
    if (calls.length === 1) throw Error('refill threw');
    if (calls.length === 2) return Promise.reject(Error('refill rejected'));
    return success;
  });
  provider.missingKm = () => { quotes++; return 4.125; };
  const actions = createObjectActions({});
  try {
    registerFuelTank(provider);
    assert.deepEqual(await actions.refill(pump), fuelUnavailable);
    assert.deepEqual(await actions.refill(pump), fuelUnavailable);
    const queued = actions.refill(pump);
    const duplicate = actions.refill(pump);
    const quotesBeforeInvoke = quotes;
    const callsBeforeInvoke = calls.length;
    assert.throws(() => registerFuelTank({}), /invalid_fuel_tank_provider/);
    const results = await Promise.all([queued, duplicate]);
    assert.equal(quotesBeforeInvoke, 3, 'the quote is read synchronously once per refill');
    assert.equal(callsBeforeInvoke, 2, 'refill itself is queued');
    for (const result of results) assert.strictEqual(result, success);
    assert.deepEqual(calls, Array.from({ length: 3 }, () => ({ receiver: provider, km: 4.125 })));
  } finally {
    actions.dispose();
    registerFuelTank(null);
  }
});

function pendingWorld(km) {
  const buy = Promise.withResolvers(), refill = Promise.withResolvers();
  const buys = [], refills = [];
  const actions = createObjectActions({
    buy(kind, body) { buys.push({ kind, body }); return buy.promise; },
  });
  const provider = tank(function (km) {
    refills.push({ receiver: this, km });
    return refill.promise;
  }, km);
  return { actions, provider, buy, refill, buys, refills };
}

for (const label of ['replacement', 'unregister', 'same provider']) {
  for (const outcome of [{ ok: true }, { ok: false, code: 'authority_refused' }]) {
    test(`NX63 ${label} after refill invocation preserves ok=${outcome.ok}`, async () => {
      const refill = Promise.withResolvers(), calls = [];
      const provider = tank(function (km) {
        calls.push({ receiver: this, km });
        return refill.promise;
      });
      const replacement = tank(function (km) {
        calls.push({ receiver: this, km });
        return { ok: true };
      }, 2.5);
      const actions = createObjectActions({});
      const pending = [];
      try {
        registerFuelTank(provider);
        pending.push(actions.refill(pump));
        await Promise.resolve();
        assert.equal(calls.length, 1);
        registerFuelTank(label === 'replacement' ? replacement : label === 'unregister' ? null : provider);
        if (label !== 'unregister') pending.push(actions.refill(pump));
        refill.resolve(outcome);
        for (const result of await Promise.all(pending)) assert.strictEqual(result, outcome);
        assert.deepEqual(calls, [{ receiver: provider, km: 4.125 }]);
        if (label === 'unregister') {
          assert.deepEqual(await actions.refill(pump), fuelUnavailable);
          assert.equal(calls.length, 1);
        } else if (label === 'replacement') {
          assert.deepEqual(await actions.refill(pump), { ok: true });
          assert.deepEqual(calls[1], { receiver: replacement, km: 2.5 });
        }
      } finally {
        actions.dispose();
        registerFuelTank(null);
        refill.resolve(outcome);
        await Promise.allSettled(pending);
      }
    });
  }
}

for (const [label, outcome] of [
  ['success', { ok: true }],
  ['refusal', { ok: false, code: 'authority_refused' }],
]) {
  test(`NX63 invoked work returns its delayed ${label} without clearing newer work`, async () => {
    const old = pendingWorld(4.125), next = pendingWorld(2.5);
    const oldBuy = { ...outcome, receipt: 'old-buy' };
    const oldRefill = { ...outcome, receipt: 'old-refill' };
    const nextBuy = { ok: true, receipt: 'next-buy' };
    const nextRefill = { ok: true, receipt: 'next-refill' };
    const pending = [];
    function request(world) {
      const pair = [orderTea(world.actions), world.actions.refill(pump)];
      pending.push(...pair);
      return pair;
    }
    try {
      const unregisterOld = registerFuelTank(old.provider);
      const prior = request(old);
      await Promise.resolve();
      assert.equal(old.buys.length, 1);
      assert.deepEqual(old.refills, [{ receiver: old.provider, km: 4.125 }]);

      old.actions.dispose();
      registerFuelTank(next.provider);
      unregisterOld();
      const current = request(next);
      await Promise.resolve();
      assert.equal(next.buys.length, 1);
      assert.deepEqual(next.refills, [{ receiver: next.provider, km: 2.5 }]);
      assert.notEqual(next.buys[0].body.reqId, old.buys[0].body.reqId);
      const whileOld = request(next);

      old.buy.resolve(oldBuy);
      old.refill.resolve(oldRefill);
      const [buyResult, refillResult] = await Promise.all(prior);
      assert.strictEqual(buyResult, oldBuy);
      assert.strictEqual(refillResult, oldRefill);
      const afterOld = request(next);
      const disposed = request(old);

      next.buy.resolve(nextBuy);
      next.refill.resolve(nextRefill);
      for (const pair of [current, whileOld, afterOld]) {
        const [buyResult, refillResult] = await Promise.all(pair);
        assert.strictEqual(buyResult, nextBuy);
        assert.strictEqual(refillResult, nextRefill);
      }
      assert.deepEqual(await Promise.all(disposed), [worldDisposed, fuelUnavailable]);
      assert.equal(old.buys.length, 1);
      assert.equal(old.refills.length, 1);
      assert.equal(next.buys.length, 1, 'old buy settlement must not release the new intent');
      assert.equal(next.refills.length, 1, 'old refill settlement must not release the new intent');
    } finally {
      old.actions.dispose();
      next.actions.dispose();
      registerFuelTank(null);
      old.buy.resolve(oldBuy);
      old.refill.resolve(oldRefill);
      next.buy.resolve(nextBuy);
      next.refill.resolve(nextRefill);
      await Promise.allSettled(pending);
    }
  });
}
