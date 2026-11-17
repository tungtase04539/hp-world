// NX315d: reject unusable observations while preserving finite overload evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DegradeLadder, LADDER } from '../src/game/degrade.js';
import { DEGRADE } from '../../js/shared/constants.js';

const INVALID = [
  ['NaN', NaN], ['+Infinity', Infinity], ['-Infinity', -Infinity], [-1, -1],
  ["'10'", '10'], ['null', null], ['undefined', undefined], ['true', true],
  ['object', {}], ['bigint', 1n], ['symbol', Symbol('sample')],
  ['boxed number', new Number(10)],
  ['coercion trap', { valueOf() { throw new Error('must not coerce'); } }],
];
const ARRAYS = ['ring', 'lring', '_s'];
const CHANNELS = [
  { method: 'observe', ring: 'ring', count: 'n', cursor: 'h', offset: 0 },
  { method: 'observeLate', ring: 'lring', count: 'ln', cursor: 'lh', offset: LADDER.LATE_BASE_MS },
];

function state(ladder) {
  const copy = { ...ladder };
  for (const key of ARRAYS) copy[key] = Array.from(ladder[key]);
  return copy;
}

function buffers(ladder) {
  return ARRAYS.map(key => ({ key, array: ladder[key], buffer: ladder[key].buffer }));
}

function assertBuffers(ladder, original) {
  for (const { key, array, buffer } of original) {
    assert.equal(ladder[key], array, `${key} typed-array identity`);
    assert.equal(ladder[key].buffer, buffer, `${key} backing-buffer identity`);
    assert.equal(ladder[key].length, LADDER.WINDOW, `${key} capacity`);
    assert.equal(ladder[key].byteLength, LADDER.WINDOW * Float64Array.BYTES_PER_ELEMENT);
  }
}

function bytes(ladder) {
  return ARRAYS.map(key => {
    const view = ladder[key];
    return Buffer.from(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
  });
}

function assertFinite(ladder) {
  for (const [key, value] of Object.entries(ladder)) {
    if (ArrayBuffer.isView(value)) {
      for (const sample of value) assert.ok(Number.isFinite(sample), `${key} finite samples`);
    } else {
      assert.ok(Number.isFinite(value), `${key} finite state`);
    }
  }
  assert.ok(Number.isFinite(ladder.p99()), 'finite public p99');
}

function fill(ladder, channel, duration) {
  for (let i = 0; i < LADDER.WINDOW; i++) ladder[channel.method](channel.offset + duration);
}

function rank(values, q) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(q * sorted.length) - 1];
}

test('G2 constants: all LADDER and imported DEGRADE values remain at BASE', () => {
  assert.deepEqual(DEGRADE, { L1_MS: 25, L2_MS: 35, L3_MS: 45, BUDGET_MS: 50 });
  assert.deepEqual(LADDER, {
    TH: [0, 25, 35, 45, 50], Q: 0.9, WINDOW: 100, UP_HOLD: 2,
    DOWN_HOLD: 10, DOWN_FRAC: 0.7, MAX: 4, LATE_BASE_MS: 16,
  });
  assert.ok(Object.isFrozen(LADDER));
  assert.ok(Object.isFrozen(DEGRADE));
});

for (const channel of CHANNELS) {
  const { method, ring, count, cursor, offset } = channel;

  test(`G1 primary ${method}: one overload followed by WINDOW NaNs still raises L1`, () => {
    const ladder = new DegradeLadder();
    ladder[method](offset + 60);
    for (let i = 0; i < LADDER.WINDOW; i++) ladder[method](NaN);
    const changes = [];
    for (let i = 0; i < LADDER.UP_HOLD; i++) changes.push(ladder.evaluate());
    assert.equal(ladder.level, 1, 'finite overload evidence must survive a WINDOW of NaNs');
    assert.deepEqual(changes, [null, { level: 1, prev: 0 }]);
    assert.equal(ladder.lastQ, 60);
    assert.equal(ladder.lastTickQ, method === 'observe' ? 60 : 0);
    assert.equal(ladder.lastLateQ, method === 'observeLate' ? LADDER.LATE_BASE_MS + 60 : 0);
    assert.equal(ladder.lastP99, method === 'observe' ? 60 : 0);
    assert.equal(ladder[count], 1);
    assert.equal(ladder[cursor], 1);
    assert.equal(ladder[ring][0], offset + 60);
    assertFinite(ladder);
  });

  for (const populated of [false, true]) {
    test(`G1 invalid matrix ${method}: ${populated ? 'populated' : 'empty'} state is byte/value-identical`, () => {
      const ladder = new DegradeLadder();
      if (populated) {
        for (let i = 0; i < 2 * LADDER.WINDOW + 17; i++) {
          ladder.observe(60 + i % 3);
          ladder.observeLate(LADDER.LATE_BASE_MS + 60 + i % 5);
        }
        ladder.evaluate(); // Include nonzero hold counters and populated scratch storage.
      }
      const original = buffers(ladder), before = state(ladder), beforeBytes = bytes(ladder);
      for (const [label, value] of INVALID) {
        assert.doesNotThrow(() => ladder[method](value), `${method} ${label}: no coercion/throw`);
        assert.deepEqual(state(ladder), before, `${method} ${label}: complete state unchanged`);
        assert.deepEqual(bytes(ladder), beforeBytes, `${method} ${label}: exact bytes unchanged`);
        assertBuffers(ladder, original);
      }
      assert.doesNotThrow(() => ladder[method](), 'missing argument is ignored');
      assert.deepEqual(state(ladder), before);
      assert.deepEqual(bytes(ladder), beforeBytes);
    });
  }

  test(`G1 valid ${method}: zero, signed zero, tiny and largest finite durations are retained`, () => {
    const ladder = new DegradeLadder();
    const samples = [0, -0, Number.MIN_VALUE, Number.MAX_VALUE];
    for (const [i, sample] of samples.entries()) {
      ladder[method](sample);
      assert.ok(Object.is(ladder[ring][i], sample), `retained finite sample ${i}`);
      assert.equal(ladder[count], i + 1);
      assert.equal(ladder[cursor], i + 1);
    }
    ladder.evaluate();
    assert.equal(ladder.lastQ, Number.MAX_VALUE);
    assert.equal(ladder.p99(), method === 'observe' ? Number.MAX_VALUE : 0);
    assert.equal(ladder[method === 'observe' ? 'ln' : 'n'], 0, 'other channel remains empty');
    assertFinite(ladder);
  });

  test(`G2 parity ${method}: invalid samples interleaved through a valid stream preserve every evaluation/state`, () => {
    const actual = new DegradeLadder(), reference = new DegradeLadder();
    const original = buffers(actual), transitions = [];
    for (let i = 0; i < 40 * LADDER.WINDOW; i++) {
      const block = Math.floor(i / LADDER.WINDOW) % 20;
      const duration = block < 2 ? (i % 20 === 0 ? 70 : 12)
        : block < 6 ? 60 + (i % 7) / 8 : block === 6 ? 30 : 5 + (i % 3) / 4;
      actual[method](INVALID[i % INVALID.length][1]);
      actual[method](offset + duration);
      actual[method](INVALID[(i + 5) % INVALID.length][1]);
      reference[method](offset + duration);
      if ((i + 1) % 20 === 0) {
        const expected = reference.evaluate();
        assert.deepEqual(actual.evaluate(), expected, `evaluation at valid sample ${i + 1}`);
        assert.deepEqual(state(actual), state(reference), 'all counters, quantiles, level, cursors and rings');
        assert.equal(actual.p99(), reference.p99());
        assertBuffers(actual, original);
        if (expected) transitions.push(expected.level);
      }
    }
    assert.deepEqual(transitions, [1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 0]);
    assertFinite(actual);
  });

  test(`G2 wraparound ${method}: invalid bursts do not consume positions or evict retained samples`, () => {
    const ladder = new DegradeLadder();
    const original = buffers(ladder);
    for (let i = 0; i < 2 * LADDER.WINDOW + 29; i++) {
      ladder[method](i + 0.5);
      if (i === LADDER.WINDOW + 16) {
        const before = state(ladder), beforeBytes = bytes(ladder);
        for (let k = 0; k < LADDER.WINDOW + 3; k++) ladder[method](INVALID[k % INVALID.length][1]);
        assert.deepEqual(state(ladder), before);
        assert.deepEqual(bytes(ladder), beforeBytes);
      }
    }
    for (let i = LADDER.WINDOW + 29; i < 2 * LADDER.WINDOW + 29; i++) {
      assert.equal(ladder[ring][i % LADDER.WINDOW], i + 0.5);
    }
    assert.equal(ladder[count], LADDER.WINDOW);
    assert.equal(ladder[cursor], 29);
    assertBuffers(ladder, original);
    ladder.evaluate();
    assertFinite(ladder);
  });

  test(`G2 jitter ${method}: exactly 5/100 slow samples keep ordinary jitter at L0`, () => {
    const ladder = new DegradeLadder();
    for (let window = 0; window < 12; window++) {
      let slow = 0;
      for (let i = 0; i < LADDER.WINDOW; i++) {
        const stalled = i % 20 === 0;
        if (stalled) slow++;
        ladder[method](offset + (stalled ? 70 : 12));
      }
      assert.equal(slow, 5);
      assert.equal(ladder.evaluate(), null);
      assert.equal(ladder.level, 0);
      assert.equal(ladder.up, 0);
      assert.equal(ladder.down, 0);
      assert.equal(ladder.lastQ, 12);
      assert.equal(ladder.lastP99, method === 'observe' ? 70 : 0, 'p99 remains reporting-only');
      assert.equal(ladder.lastLateQ, method === 'observeLate' ? offset + 12 : 0);
    }
  });

  test(`G2 sustained overload/recovery ${method}: each step honors UP_HOLD and DOWN_HOLD`, () => {
    const ladder = new DegradeLadder();
    fill(ladder, channel, 60);
    for (let level = 1; level <= LADDER.MAX; level++) {
      for (let held = 1; held <= LADDER.UP_HOLD; held++) {
        const change = ladder.evaluate();
        assert.equal(ladder.lastQ, 60);
        assert.equal(ladder.down, 0);
        assert.equal(ladder.level, held < LADDER.UP_HOLD ? level - 1 : level);
        assert.equal(ladder.up, held < LADDER.UP_HOLD ? held : 0);
        assert.deepEqual(change, held < LADDER.UP_HOLD ? null : { level, prev: level - 1 });
      }
    }
    assert.equal(ladder.evaluate(), null);
    assert.equal(ladder.level, LADDER.MAX);
    fill(ladder, channel, 0);
    for (let previous = LADDER.MAX; previous > 0; previous--) {
      for (let held = 1; held <= LADDER.DOWN_HOLD; held++) {
        const change = ladder.evaluate();
        assert.equal(ladder.lastQ, 0);
        assert.equal(ladder.up, 0);
        assert.equal(ladder.level, held < LADDER.DOWN_HOLD ? previous : previous - 1);
        assert.equal(ladder.down, held < LADDER.DOWN_HOLD ? held : 0);
        assert.deepEqual(change, held < LADDER.DOWN_HOLD ? null : { level: previous - 1, prev: previous });
      }
    }
    assert.equal(ladder.evaluate(), null);
    assert.equal(ladder.level, 0);
  });
}

test('G2 quantiles: nearest-rank p90, tick p99 and adjusted lateness keep their independent roles', () => {
  const ladder = new DegradeLadder();
  for (let i = LADDER.WINDOW - 1; i >= 0; i--) {
    ladder.observe(i);
    ladder.observeLate(LADDER.LATE_BASE_MS + 2 * i);
  }
  assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.lastTickQ, 89);
  assert.equal(ladder.lastP99, 98);
  assert.equal(ladder.p99(), 98);
  assert.equal(ladder.lastLateQ, LADDER.LATE_BASE_MS + 178);
  assert.equal(ladder.lastQ, 178);
  assertFinite(ladder);
});

test('G2 lateness floor: valid lateness at or below LATE_BASE_MS does not cause overload', () => {
  const ladder = new DegradeLadder();
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < LADDER.WINDOW; i++) {
      ladder.observe(5);
      ladder.observeLate(i % (LADDER.LATE_BASE_MS + 1));
    }
    assert.equal(ladder.evaluate(), null);
    assert.equal(ladder.level, 0);
    assert.equal(ladder.lastQ, 5);
  }
});

test('G2 hysteresis: strict thresholds and interrupted holds retain BASE behavior', () => {
  const ladder = new DegradeLadder(), channel = CHANNELS[0];
  fill(ladder, channel, LADDER.TH[1]);
  for (let i = 0; i < LADDER.UP_HOLD + 1; i++) assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.level, 0);
  fill(ladder, channel, 60);
  assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.up, 1);
  fill(ladder, channel, LADDER.TH[1]);
  assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.up, 0);
  fill(ladder, channel, 60);
  assert.equal(ladder.evaluate(), null);
  assert.deepEqual(ladder.evaluate(), { level: 1, prev: 0 });
  fill(ladder, channel, LADDER.TH[1] * LADDER.DOWN_FRAC);
  for (let i = 0; i < LADDER.DOWN_HOLD + 1; i++) assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.down, 0, 'equality at the recovery boundary does not count');
  fill(ladder, channel, 0);
  for (let i = 0; i < LADDER.DOWN_HOLD - 1; i++) assert.equal(ladder.evaluate(), null);
  fill(ladder, channel, LADDER.TH[1]);
  assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.down, 0, 'an interrupted down-hold resets');
  fill(ladder, channel, 0);
  for (let i = 0; i < LADDER.DOWN_HOLD - 1; i++) assert.equal(ladder.evaluate(), null);
  assert.deepEqual(ladder.evaluate(), { level: 0, prev: 1 });
});

test('G2 forced mode: observations/quantiles continue, holds freeze and force(-1) resumes unchanged', () => {
  const ladder = new DegradeLadder();
  fill(ladder, CHANNELS[0], 60);
  fill(ladder, CHANNELS[1], 60);
  ladder.evaluate();
  assert.equal(ladder.up, 1);
  ladder.force(2);
  assert.equal(ladder.level, 2, 'force applies immediately');
  for (let i = 0; i < LADDER.DOWN_HOLD + LADDER.UP_HOLD; i++) {
    const before = state(ladder);
    for (const [, invalid] of INVALID) { ladder.observe(invalid); ladder.observeLate(invalid); }
    assert.deepEqual(state(ladder), before);
    assert.equal(ladder.evaluate(), null);
    assert.equal(ladder.level, 2);
    assert.equal(ladder.up, 1, 'force preserves the preexisting up counter');
    assert.equal(ladder.down, 0);
    assert.equal(ladder.lastQ, 60);
  }
  ladder.force(-1);
  assert.equal(ladder.level, 2);
  assert.deepEqual(ladder.evaluate(), { level: 3, prev: 2 }, 'release resumes the preserved hold');
  ladder.force(4);
  fill(ladder, CHANNELS[0], 0);
  fill(ladder, CHANNELS[1], 0);
  assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.lastQ, 0, 'forced evaluations still refresh finite quantiles');
  assert.equal(ladder.level, 4);
  assert.equal(ladder.down, 0);
  ladder.force(-1);
  for (let i = 0; i < LADDER.DOWN_HOLD - 1; i++) assert.equal(ladder.evaluate(), null);
  assert.deepEqual(ladder.evaluate(), { level: 3, prev: 4 });
  ladder.force(0);
  fill(ladder, CHANNELS[0], 60);
  assert.equal(ladder.evaluate(), null);
  assert.equal(ladder.level, 0);
  ladder.force(-1);
  assert.equal(ladder.evaluate(), null);
  assert.deepEqual(ladder.evaluate(), { level: 1, prev: 0 });
});

test('G3 1200*WINDOW samples: both rings wrap with original finite storage, bounded counts and finite state', () => {
  const ladder = new DegradeLadder(), original = buffers(ladder);
  const total = 1200 * LADDER.WINDOW;
  const tickAt = i => i % (4 * LADDER.WINDOW) < 2 * LADDER.WINDOW ? 60 + i % 7 : i % 13;
  const lateAt = i => LADDER.LATE_BASE_MS + (i * 17) % 83;
  for (let i = 0; i < total; i++) {
    ladder.observe(tickAt(i));
    ladder.observeLate(lateAt(i));
    assert.equal(ladder.n, Math.min(i + 1, LADDER.WINDOW));
    assert.equal(ladder.ln, Math.min(i + 1, LADDER.WINDOW));
    assert.equal(ladder.h, (i + 1) % LADDER.WINDOW);
    assert.equal(ladder.lh, (i + 1) % LADDER.WINDOW);
    assert.equal(ladder.ring[i % LADDER.WINDOW], tickAt(i));
    assert.equal(ladder.lring[i % LADDER.WINDOW], lateAt(i));
    assertBuffers(ladder, original);
    if ((i + 1) % 20 === 0) {
      ladder.evaluate();
      const ticks = Array.from(ladder.ring.subarray(0, ladder.n));
      const late = Array.from(ladder.lring.subarray(0, ladder.ln));
      assert.equal(ladder.lastTickQ, rank(ticks, LADDER.Q));
      assert.equal(ladder.lastLateQ, rank(late, LADDER.Q));
      assert.equal(ladder.lastP99, rank(ticks, 0.99));
      assert.equal(ladder.lastQ, Math.max(ladder.lastTickQ, ladder.lastLateQ - LADDER.LATE_BASE_MS));
      assertFinite(ladder);
    }
  }
  for (let i = total - LADDER.WINDOW; i < total; i++) {
    assert.equal(ladder.ring[i % LADDER.WINDOW], tickAt(i));
    assert.equal(ladder.lring[i % LADDER.WINDOW], lateAt(i));
  }
  assert.equal(ladder.n, LADDER.WINDOW);
  assert.equal(ladder.ln, LADDER.WINDOW);
  assert.equal(ladder.h, 0);
  assert.equal(ladder.lh, 0);
  assertBuffers(ladder, original);
  assertFinite(ladder);
});
