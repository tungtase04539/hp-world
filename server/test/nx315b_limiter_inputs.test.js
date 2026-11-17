import test from 'node:test';
import assert from 'node:assert/strict';
import { TokenBucket, createKeyedLimiter } from '../src/game/ratelimit.js';

const noCoercion = Object.freeze({
  [Symbol.toPrimitive]() { throw new Error('input must not be coerced'); },
});
const invalidCosts = [
  ['negative', -1], ['zero', 0], ['NaN', NaN],
  ['positive infinity', Infinity], ['negative infinity', -Infinity],
  ['numeric string', '1'], ['true', true], ['false', false],
  ['null', null], ['object', {}], ['bigint', 1n],
  ['negative zero', -0], ['boxed number', new Number(1)],
  ['symbol', Symbol('cost')], ['throwing coercion', noCoercion],
];
const invalidClocks = [
  ['NaN', NaN], ['positive infinity', Infinity], ['negative infinity', -Infinity],
  ['numeric string', '0'], ['true', true], ['null', null], ['object', {}],
  ['false', false], ['bigint', 1n], ['boxed number', new Number(0)],
  ['symbol', Symbol('clock')], ['throwing coercion', noCoercion],
];

function resultWithoutThrow(call, expected) {
  let result;
  assert.doesNotThrow(() => { result = call(); });
  assert.equal(result, expected);
}

test('G1 primary BASE-red: class negative cost cannot mint a token after exhaustion', () => {
  const b = new TokenBucket(1, 2, 0);
  assert.equal(b.take(0, 2), true);
  const before = { ...b };
  assert.equal(b.take(0, -1), false);
  assert.deepEqual({ ...b }, before);
  assert.equal(b.take(0), false);
  assert.equal(b.retryAfterMs(0), 1000);
});

test('G1 primary BASE-red: keyed negative cost cannot mint a token after exhaustion', () => {
  const b = createKeyedLimiter({ rate: 1, burst: 2, max: 2 });
  assert.equal(b.take('account', 0, 2), true);
  assert.equal(b.take('account', 0, -1), false);
  assert.equal(b.size, 1);
  assert.equal(b.take('account', 0), false);
  assert.equal(b.retryAfterS('account', 0), 1);
});

test('G1 class invalid cost/clock matrix: no throw, coercion, refill or state change', async t => {
  for (const [kind, inputs] of [['cost', invalidCosts], ['clock', invalidClocks]]) {
    for (const [label, value] of inputs) {
      for (const method of ['take', 'retryAfterMs']) {
        await t.test(`${kind} ${label}: ${method}`, () => {
          // Both an exhausted bucket and a partially full bucket, with time
          // available to refill for malformed costs, must remain untouched.
          for (const spent of [2, 1.25]) {
            const b = new TokenBucket(1, 2, 0);
            assert.equal(b.take(0, spent), true);
            const before = { ...b };
            const [now, n] = kind === 'cost' ? [2000, value] : [value, 0.25];
            resultWithoutThrow(() => b[method](now, n), method === 'take' ? false : Infinity);
            assert.deepEqual({ ...b }, before, 'tokens/last/rate/burst must not change');
            assert.equal(b.take(0, 1), false, 'malformed input must not mint quota');
          }
        });
      }
    }
  }
});

function fullPair() {
  const options = { rate: 0.5, burst: 2, max: 2 };
  const actual = createKeyedLimiter(options), control = createKeyedLimiter(options);
  for (const b of [actual, control]) {
    assert.equal(b.take('victim', 0, 2), true);
    assert.equal(b.take('neighbor', 0, 0.75), true);
    assert.equal(b.size, 2);
  }
  return { actual, control };
}

function sameRemaining(actual, control, keys, now) {
  assert.equal(actual.size, control.size);
  for (const key of keys) {
    assert.equal(actual.retryAfterS(key, now, 1.5), control.retryAfterS(key, now, 1.5), `${key}: retry`);
    for (const n of [0.25, 1, 0.25, 2]) {
      assert.equal(actual.take(key, now, n), control.take(key, now, n), `${key}: remaining debit ${n}`);
    }
    assert.equal(actual.retryAfterS(key, now), control.retryAfterS(key, now), `${key}: exhausted retry`);
  }
  assert.equal(actual.size, control.size);
}

test('G1/G2 keyed invalid matrix: full map and absent key cannot allocate, evict or refill', async t => {
  for (const [kind, inputs] of [['cost', invalidCosts], ['clock', invalidClocks]]) {
    for (const [label, value] of inputs) {
      for (const method of ['take', 'retryAfterS']) {
        for (const key of ['victim', 'absent']) {
          await t.test(`${kind} ${label}: ${method} ${key}`, () => {
            const { actual, control } = fullPair();
            const [now, n] = kind === 'cost' ? [4000, value] : [value, 0.25];
            resultWithoutThrow(() => actual[method](key, now, n), method === 'take' ? false : Infinity);
            assert.equal(actual.size, 2, 'invalid request cannot allocate or evict');
            // An evicted exhausted victim would regain its whole burst here.
            sameRemaining(actual, control, ['victim', 'neighbor'], 0);
            assert.equal(actual.retryAfterS('absent', 0), 0);
            assert.equal(actual.size, 2, 'even a valid absent-key retry does not allocate');
          });
        }
      }
    }
  }
});

test('G2 invalid requests/retries on an empty keyed map never allocate', () => {
  const b = createKeyedLimiter({ rate: 1, burst: 2, max: 2 });
  for (const [, n] of invalidCosts) {
    resultWithoutThrow(() => b.take('absent', 0, n), false);
    resultWithoutThrow(() => b.retryAfterS('absent', 0, n), Infinity);
    assert.equal(b.size, 0);
  }
  for (const [, now] of invalidClocks) {
    resultWithoutThrow(() => b.take('absent', now), false);
    resultWithoutThrow(() => b.retryAfterS('absent', now), Infinity);
    assert.equal(b.size, 0);
  }
});

test('G2 class/keyed fractional costs, exact burst, refill boundary and backward clock', () => {
  const b = new TokenBucket(0.5, 1.5, 1000);
  const k = createKeyedLimiter({ rate: 0.5, burst: 1.5 });
  const take = (now, n, expected) => {
    assert.equal(b.take(now, n), expected);
    assert.equal(k.take('account', now, n), expected);
  };
  take(1000, 0.25, true);
  assert.equal(b.tokens, 1.25);
  take(1000, 1, true);
  take(1000, 0.25, true);
  take(1000, 0.25, false);
  take(1499, 0.25, false);
  assert.equal(b.last, 1499);
  take(1500, 0.25, true);
  assert.equal(b.tokens, 0);
  take(1400, 0.25, false);
  assert.equal(b.last, 1500, 'backward clock must not move last');
  take(1999, 0.25, false);
  take(2000, 0.25, true);
  take(5000, 1.5, true);
  take(5000, 0.25, false);
  take(100000, 1.75, false);
  assert.equal(b.tokens, 1.5, 'refill remains capped at the fractional burst');
  take(100000, 1.5, true);
});

test('G2 retry units/ceil, fractional retry, backward samples and absent-key BASE behavior', () => {
  const b = new TokenBucket(3, 2, 0);
  const k = createKeyedLimiter({ rate: 3, burst: 2 });
  assert.equal(b.take(0, 2), true);
  assert.equal(k.take('account', 0, 2), true);
  for (const [now, n, ms, s] of [
    [0, 1, 334, 1], [0, 0.25, 84, 1],
    [100, 1, 234, 1], [50, 1, 234, 1],
    [100, 0.25, 0, 0], [334, 1, 0, 0],
  ]) {
    assert.equal(b.retryAfterMs(now, n), ms);
    assert.equal(k.retryAfterS('account', now, n), s);
  }
  const slow = new TokenBucket(0.25, 1.5, 0);
  const slowKeyed = createKeyedLimiter({ rate: 0.25, burst: 1.5 });
  assert.equal(slow.take(0, 1.5), true);
  assert.equal(slowKeyed.take('account', 0, 1.5), true);
  assert.equal(slow.retryAfterMs(1, 0.5), 1999);
  assert.equal(slowKeyed.retryAfterS('account', 1, 0.5), 2);
  assert.equal(k.retryAfterS('absent', 0, 3), 0, 'valid absent-key retry retains BASE semantics');
  assert.equal(k.size, 1);
});

test('G2 omitted/explicit undefined retain performance.now and Date.now defaults (node:test mocks)', t => {
  let monotonic = 100, wall = 1000;
  const perf = t.mock.method(performance, 'now', () => monotonic);
  const date = t.mock.method(Date, 'now', () => wall);
  const b = new TokenBucket(1, 2);
  assert.equal(b.last, 100);
  assert.equal(b.take(), true);
  assert.equal(b.take(undefined, undefined), true);
  assert.equal(b.retryAfterMs(), 1000);
  assert.equal(b.retryAfterMs(undefined, undefined), 1000);
  monotonic = 1100;
  assert.equal(b.take(undefined), true);
  assert.equal(b.take(), false);
  assert.equal(b.last, 1100);

  const k = createKeyedLimiter({ rate: 1, burst: 2 });
  assert.equal(k.take('account'), true);
  assert.equal(k.take('account', undefined, undefined), true);
  assert.equal(k.retryAfterS('account'), 1);
  assert.equal(k.retryAfterS('account', undefined, undefined), 1);
  wall = 2000;
  assert.equal(k.take('account', undefined), true);
  assert.equal(k.take('account'), false);
  wall = 4000;
  assert.equal(k.sweep(), undefined);
  assert.equal(k.size, 0);
  assert.equal(k.take('next', undefined, undefined), true);
  wall = 5000;
  assert.equal(k.sweep(undefined), undefined);
  assert.equal(k.size, 0);
  assert.ok(perf.mock.callCount() >= 7);
  assert.ok(date.mock.callCount() >= 9);
});

test('G2 invalid sweep preserves size and quota; valid/backward sweep and FIFO eviction match BASE', async t => {
  for (const [label, now] of invalidClocks) {
    await t.test(`invalid sweep ${label}`, () => {
      const { actual, control } = fullPair();
      for (const b of [actual, control]) assert.equal(b.take('full', 0, 3), false);
      resultWithoutThrow(() => actual.sweep(now), undefined);
      sameRemaining(actual, control, ['neighbor', 'full'], 0);
    });
  }
  const k = createKeyedLimiter({ rate: 0.5, burst: 1.5, max: 2 });
  assert.equal(k.take('oldest', 1000, 0.25), true);
  assert.equal(k.take('newer', 1000, 1.5), true);
  k.sweep(900);
  assert.equal(k.size, 2);
  k.sweep(1499);
  assert.equal(k.size, 2, 'not yet full');
  k.sweep(1500);
  assert.equal(k.size, 1, 'only the full bucket is swept at the exact boundary');
  assert.equal(k.retryAfterS('newer', 1500, 1.5), 3);
  k.sweep(4000);
  assert.equal(k.size, 0);
  assert.equal(k.take('a', 4000, 1.5), true);
  assert.equal(k.take('b', 4000, 1.5), true);
  assert.equal(k.take('a', 4000, 0.25), false, 'access does not reorder FIFO');
  assert.equal(k.take('c', 4000, 1.5), true);
  assert.equal(k.size, 2);
  assert.equal(k.take('b', 4000), false, 'newer bucket is retained');
  assert.equal(k.retryAfterS('a', 4000), 0, 'valid allocation evicted the oldest key');
});

test('G3 deterministic 1280-account bounded sequence: malformed traffic cannot evict, mint or poison controls', () => {
  const max = 1280;
  const actual = createKeyedLimiter({ rate: 0.5, burst: 1.5, max });
  const control = createKeyedLimiter({ rate: 0.5, burst: 1.5, max });
  const keys = Array.from({ length: max }, (_, i) => `account-${i}`);
  for (const [i, key] of keys.entries()) {
    const cost = i % 2 ? 1.25 : 1.5;
    assert.equal(actual.take(key, 0, cost), true);
    assert.equal(control.take(key, 0, cost), true);
    const n = invalidCosts[i % invalidCosts.length][1];
    resultWithoutThrow(() => actual.take(`invalid-fill-${i}`, 4000, n), false);
    resultWithoutThrow(() => actual.retryAfterS(`invalid-retry-${i}`, NaN), Infinity);
    assert.equal(actual.size, i + 1);
    assert.ok(actual.size <= max);
  }
  for (let i = 0; i < max; i++) {
    const key = keys[(i * 769) % max]; // Coprime stride visits every account.
    const n = invalidCosts[i % invalidCosts.length][1];
    const now = invalidClocks[i % invalidClocks.length][1];
    for (const target of [key, `invalid-full-${i}`]) {
      resultWithoutThrow(() => actual.take(target, 4000, n), false);
      resultWithoutThrow(() => actual.retryAfterS(target, 4000, n), Infinity);
      resultWithoutThrow(() => actual.take(target, now, 0.25), false);
      resultWithoutThrow(() => actual.retryAfterS(target, now, 0.25), Infinity);
      assert.equal(actual.size, max);
    }
    resultWithoutThrow(() => actual.sweep(now), undefined);
    sameRemaining(actual, control, [key, keys[0]], 0);
    assert.equal(actual.size, max, 'oldest victim is never evicted by malformed traffic');
  }
  for (const now of [499, 500, 499, 1000, 4000]) {
    sameRemaining(actual, control, keys, now);
    assert.ok(actual.size <= max);
  }
  actual.sweep(10000);
  control.sweep(10000);
  assert.equal(actual.size, 0);
  assert.equal(actual.size, control.size);
});
