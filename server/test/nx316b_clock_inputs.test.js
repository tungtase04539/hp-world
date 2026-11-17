import test from 'node:test';
import assert from 'node:assert/strict';
import * as clockModule from '../../js/shared/clock.js';

const { ClockSync, CLOCK_WINDOW, CLOCK_BEST, SLEW_RATE, SNAP_MS } = clockModule;
const MAX = Number.MAX_VALUE;
const MIN = Number.MIN_VALUE;
const HIGH = 2 ** 1022;

// Keep identities, descriptors and raw bytes, including unused scratch/ring slots.
function snapshot(clock) {
  return Reflect.ownKeys(clock).map(key => {
    const descriptor = Object.getOwnPropertyDescriptor(clock, key);
    const value = descriptor.value;
    const bytes = ArrayBuffer.isView(value)
      ? Uint8Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) : null;
    return { key, descriptor, bytes };
  });
}

function unchanged(clock, before, label) {
  assert.deepEqual(Reflect.ownKeys(clock), before.map(row => row.key), label);
  for (const { key, descriptor, bytes } of before) {
    const after = Object.getOwnPropertyDescriptor(clock, key);
    assert.equal(after.value, descriptor.value, `${label}: ${String(key)} identity/value`);
    assert.deepEqual(after, descriptor, `${label}: ${String(key)} descriptor`);
    if (bytes) {
      assert.deepEqual(new Uint8Array(after.value.buffer, after.value.byteOffset, after.value.byteLength),
        bytes, `${label}: ${String(key)} bytes`);
    }
  }
}

function warmClock() {
  const clock = new ClockSync();
  for (let i = 0; i < 73; i++) {
    const sent = 10_000 + i * 100, rtt = (i * 13) % 37;
    clock.addSample(sent, sent + rtt / 2 + 1_000 + i, sent + rtt);
  }
  clock.serverNow(18_000);
  return clock;
}

const notFiniteNumbers = [
  NaN, Infinity, -Infinity, undefined, null, false, true, '', '0', '1000',
  1n, Symbol('local'), new Number(1), [], [1], {}, () => 1,
  { valueOf() { throw new Error('input must never be coerced'); } },
];

function rejectedSample(clock, args, label) {
  const before = snapshot(clock);
  const result = clock.addSample(...args);
  assert.ok(Number.isNaN(result), `${label}: expected NaN, received ${String(result)}`);
  unchanged(clock, before, label);
}

function close(actual, expected, label) {
  if (Object.is(actual, expected)) return;
  assert.ok(Number.isFinite(actual) && Number.isFinite(expected), `${label}: finite values required`);
  const delta = Math.abs(actual - expected);
  assert.ok(delta <= 1e-6, `${label}: absolute error ${delta}`);
  assert.ok(delta / Math.max(1, Math.abs(expected)) <= 1e-12, `${label}: relative error`);
}

function sameState(actual, expected, label) {
  assert.deepEqual(Reflect.ownKeys(actual), Reflect.ownKeys(expected), label);
  for (const key of Reflect.ownKeys(actual)) {
    if (ArrayBuffer.isView(actual[key])) {
      assert.equal(actual[key].constructor, expected[key].constructor, `${label}: ${key} type`);
      assert.equal(actual[key].length, expected[key].length, `${label}: ${key} length`);
      for (let i = 0; i < actual[key].length; i++) close(actual[key][i], expected[key][i], `${label}: ${key}[${i}]`);
    } else close(actual[key], expected[key], `${label}: ${key}`);
  }
  close(actual.rttMin, expected.rttMin, `${label}: min`);
  close(actual.rttMedian, expected.rttMedian, `${label}: median`);
  close(actual.offset, expected.offset, `${label}: offset`);
  assert.equal(actual.synced, expected.synced, `${label}: synced`);
}

test('NX316b primary BASE-red: an infinite RTT cannot create initial sync', () => {
  const clock = new ClockSync(), before = snapshot(clock);
  const result = clock.addSample(0, 1000, Infinity);
  assert.ok(Number.isNaN(result), `addSample(0,1000,Infinity) must return NaN; received ${result}`);
  assert.equal(clock.synced, false);
  unchanged(clock, before, 'first infinite RTT');
});

test('NX316b rejects every non-finite/nonprimitive input in all three sample positions', () => {
  for (const make of [() => new ClockSync(), warmClock]) {
    const clock = make();
    for (let position = 0; position < 3; position++) {
      for (let i = 0; i < notFiniteNumbers.length; i++) {
        const args = [10, 1000, 30];
        args[position] = notFiniteNumbers[i];
        rejectedSample(clock, args, `samples=${clock.samples}, position=${position}, input=${i}`);
      }
    }
  }
});

test('NX316b rejects negative RTT and finite-input RTT/offset overflow before any write', () => {
  const cases = [
    [10, 1000, 5], [MAX, 0, -MAX],
    [-MAX, 0, MAX], [-MAX, 0, MAX / 2],
    [MAX, -MAX, MAX], [-MAX, MAX, -MAX],
    [MAX / 2, -MAX, MAX], [-MAX, MAX, -MAX / 2],
  ];
  for (const make of [() => new ClockSync(), warmClock]) {
    const clock = make();
    for (const args of cases) rejectedSample(clock, args, `finite overflow/negative ${args}`);
  }
});

test('NX316b serverNow rejects invalid locals without changing cold or populated state', () => {
  for (const make of [() => new ClockSync(), warmClock]) {
    const clock = make();
    for (let i = 0; i < notFiniteNumbers.length; i++) {
      const before = snapshot(clock);
      assert.ok(Number.isNaN(clock.serverNow(notFiniteNumbers[i])), `invalid local ${i}`);
      unchanged(clock, before, `invalid local ${i}`);
    }
  }
});

test('NX316b valid sync recovers after serverNow(Infinity) and a subsequent finite sample', () => {
  const clock = new ClockSync(), reference = new ClockSync();
  for (const c of [clock, reference]) {
    c.addSample(0, 1000, 0);
    assert.equal(c.serverNow(200), 1200);
  }
  const before = snapshot(clock);
  assert.ok(Number.isNaN(clock.serverNow(Infinity)));
  unchanged(clock, before, 'infinite local after sync');
  for (const c of [clock, reference]) assert.equal(c.addSample(400, 1500, 400), 0);
  assert.equal(clock.serverNow(600), 1602, 'finite elapsed time still slews by 2 ms');
  assert.equal(reference.serverNow(600), 1602);
  sameState(clock, reference, 'recovery');
});

test('NX316b mandatory BASE-red: repeated MAX offsets retain a finite MAX target', () => {
  const clock = new ClockSync();
  assert.equal(clock.addSample(0, MAX, 0), 0);
  assert.equal(clock.addSample(0, MAX, 0), 0);
  assert.equal(clock.target, MAX);
  assert.equal(clock.offset, MAX);
  assert.equal(clock.samples, 2);
});

test('NX316b mandatory BASE-red: repeated MAX RTTs retain a finite MAX RTT median', () => {
  const clock = new ClockSync();
  assert.equal(clock.addSample(0, 0, MAX), MAX);
  assert.equal(clock.addSample(0, 0, MAX), MAX);
  assert.equal(clock.rttMedian, MAX);
  assert.equal(clock.target, -MAX / 2);
  assert.equal(clock.samples, 2);
});

test('NX316b accepts representable extremes, zero RTT, epoch and monotonic samples', () => {
  const epoch = 1_790_000_000_000;
  const cases = [
    [0, 1000, 0, 0, 1000], [-0, 0, 0, 0, 0],
    [1000, epoch + 20, 1040, 40, epoch - 1000],
    [epoch, epoch + 1020, epoch + 40, 40, 1000],
    [-200, -50, -100, 100, 100],
    [MAX, MAX, MAX, 0, 0], [-MAX, -MAX, -MAX, 0, 0],
    [2 * HIGH, 3 * HIGH, 3 * HIGH, HIGH, HIGH / 2],
    [-3 * HIGH, -3 * HIGH, -2 * HIGH, HIGH, -HIGH / 2],
    [-MAX / 2, 0, MAX / 2, MAX, 0],
    [-MAX, 0, 0, MAX, MAX / 2], [0, 0, MAX, MAX, -MAX / 2],
    [MIN, MIN, MIN, 0, 0], [-MIN, -MIN, -MIN, 0, 0],
    [MIN, 2 * MIN, 2 * MIN, MIN, 0],
    [-MIN, 0, MIN, 2 * MIN, 0], [0, MIN, 0, 0, MIN],
  ];
  for (const [sent, server, recv, rtt, offset] of cases) {
    const clock = new ClockSync();
    assert.equal(clock.addSample(sent, server, recv), rtt, `RTT ${sent}/${recv}`);
    close(clock.target, offset, `offset ${sent}/${server}/${recv}`);
    assert.equal(clock.target, offset, 'exact representable offset control');
    assert.equal(clock.applied, offset);
    assert.equal(clock.lastLocal, recv);
    assert.equal(clock.synced, true);
    assert.equal(clock.samples, 1);
  }
});

test('NX316b safe even offset medians cover same/opposite signs and subnormals', () => {
  const pairs = [
    [MAX, MAX, MAX], [-MAX, -MAX, -MAX],
    [MAX / 2, MAX, MAX * 0.75], [-MAX, -MAX / 2, -MAX * 0.75],
    [-MAX, MAX, 0], [-MAX / 2, MAX, MAX / 4],
    [MIN, MIN, MIN], [-MIN, -MIN, -MIN],
    [MIN, 2 * MIN, 2 * MIN], [-2 * MIN, -MIN, -2 * MIN],
    [-MIN, MIN, 0], [-3 * MIN, MIN, -MIN],
  ];
  for (const [a, b, expected] of pairs) {
    const clock = new ClockSync();
    assert.equal(clock.addSample(0, a, 0), 0);
    assert.equal(clock.addSample(0, b, 0), 0);
    assert.equal(clock.target, expected, `median(${a},${b})`);
    assert.ok(Number.isFinite(clock.target));
  }
});

test('NX316b safe even RTT medians retain subnormals and large accepted samples', () => {
  for (const [a, b, expected] of [
    [MAX, MAX, MAX], [MAX / 2, MAX, MAX * 0.75],
    [MIN, MIN, MIN], [MIN, 2 * MIN, 2 * MIN], [0, 2 * MIN, MIN],
  ]) {
    const clock = new ClockSync();
    assert.equal(clock.addSample(0, 0, a), a);
    assert.equal(clock.addSample(0, 0, b), b);
    assert.equal(clock.rttMedian, expected);
    assert.ok(Number.isFinite(clock.target));
  }
});

test('NX316b default API, unsynced behavior, slew boundary, snap and backward time stay unchanged', () => {
  assert.deepEqual(Object.keys(clockModule).sort(), [
    'CLOCK_BEST', 'CLOCK_WINDOW', 'ClockSync', 'SLEW_RATE', 'SNAP_MS',
    'dayHours', 'dayTAt', 'nextDayT', 'nowMs',
  ].sort());
  const clock = new ClockSync(), before = snapshot(clock);
  assert.equal(CLOCK_WINDOW, 32); assert.equal(CLOCK_BEST, 8);
  assert.equal(SLEW_RATE, 0.005); assert.equal(SNAP_MS, 1000);
  assert.equal(clock.window, 32); assert.equal(clock.best, 8);
  assert.equal(clock.slew, 0.005); assert.equal(clock.snapMs, 1000);
  assert.ok(Number.isNaN(clock.serverNow(0)));
  assert.ok(Number.isNaN(clock.rttMedian)); assert.equal(clock.rttMin, Infinity);
  unchanged(clock, before, 'unsynced finite local');
  clock.addSample(0, 0, 0);
  clock.addSample(0, 2000, 0);
  assert.equal(clock.target, 1000);
  assert.equal(clock.serverNow(1000), 1005, 'exactly 1000 ms error slews by 5 ms');
  clock.addSample(1000, 3002, 1000);
  assert.equal(clock.target, 2000);
  const at1000 = snapshot(clock);
  assert.equal(clock.serverNow(900), 905);
  unchanged(clock, at1000, 'backward local');
  assert.equal(clock.serverNow(1000), 1005);
  unchanged(clock, at1000, 'equal local');
  assert.equal(clock.serverNow(1001), 3001, 'error above 1000 ms snaps');
  assert.equal(clock.offset, 2000);
  const custom = new ClockSync({ window: 5, best: 3, slew: 0.01, snapMs: 20 });
  assert.equal(custom.rtt.length, 5); assert.equal(custom.off.length, 5);
  assert.equal(custom.best, 3); assert.equal(custom.slew, 0.01); assert.equal(custom.snapMs, 20);
});

test('NX316b lowest-eight offset median, RTT statistics and 32-slot ring survive skew/outliers and wrap', () => {
  const clock = new ClockSync(), ring = Array(32);
  const buffers = [clock.rtt, clock.off, clock._idx, clock._tmp];
  for (let i = 0; i < 137; i++) {
    const sent = i * 100, rtt = (i * 11) % 37 + 1;
    const offset = i % 9 === 0 ? -1_000_000 : rtt > 15 ? 1_000_000 : 1000 + i;
    assert.equal(clock.addSample(sent, sent + rtt / 2 + offset, sent + rtt), rtt);
    ring[i % 32] = { rtt, offset };
    const live = ring.filter(Boolean), best = live.toSorted((a, b) => a.rtt - b.rtt).slice(0, 8);
    const offsets = best.map(s => s.offset).sort((a, b) => a - b);
    const rtts = live.map(s => s.rtt).sort((a, b) => a - b);
    const median = values => values.length % 2 ? values[(values.length - 1) / 2]
      : (values[values.length / 2 - 1] + values[values.length / 2]) / 2;
    assert.equal(clock.target, median(offsets), `best8 at sample ${i}`);
    assert.equal(clock.rttMedian, median(rtts), `RTT median at sample ${i}`);
    assert.equal(clock.rttMin, rtts[0]);
    assert.equal(clock.n, Math.min(i + 1, 32));
    assert.equal(clock.head, (i + 1) % 32); assert.equal(clock.samples, i + 1);
  }
  for (const [i, key] of ['rtt', 'off', '_idx', '_tmp'].entries()) {
    assert.equal(clock[key], buffers[i]); assert.equal(clock[key].length, 32);
  }
  rejectedSample(clock, [-MAX, 0, MAX], 'overflow after multiple wraps');
  assert.equal(clock.addSample(20_000, 21_005, 20_010), 10);
  assert.ok(Number.isFinite(clock.serverNow(20_100)));
});

test('NX316b 1200 deterministic interleavings equal a valid-only reference', t => {
  const seed = 0x316b2026;
  let state = seed;
  const random = () => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return state >>> 0;
  };
  t.diagnostic(`seed=0x${seed.toString(16)} operations=1200 absTolerance=1e-6 relativeTolerance=1e-12`);
  const clock = new ClockSync(), reference = new ClockSync();
  const keys = Reflect.ownKeys(clock), buffers = [clock.rtt, clock.off, clock._idx, clock._tmp];
  const counts = { sample: 0, now: 0, rejectedSample: 0, rejectedNow: 0 };
  let local = 5000;
  for (let i = 0; i < 1200; i++) {
    const op = random() % 6;
    local += random() % 100 + 1;
    if (op < 2) {
      const rtt = random() % 200, offset = 1000 + (random() % 2401) - 1200;
      const args = [local, local + rtt / 2 + offset, local + rtt];
      close(clock.addSample(...args), reference.addSample(...args), `sample ${i}`);
      counts.sample++;
    } else if (op < 4) {
      const time = local - (random() % 401);
      close(clock.serverNow(time), reference.serverNow(time), `serverNow ${i}`);
      counts.now++;
    } else if (op === 4) {
      const args = [local, local + 1000, local + 20], position = random() % 3;
      args[position] = notFiniteNumbers[random() % notFiniteNumbers.length];
      rejectedSample(clock, args, `interleaved invalid sample ${i}`);
      rejectedSample(clock, i % 2 ? [-MAX, 0, MAX] : [MAX, -MAX, MAX], `interleaved overflow ${i}`);
      counts.rejectedSample += 2;
    } else {
      const before = snapshot(clock);
      assert.ok(Number.isNaN(clock.serverNow(notFiniteNumbers[random() % notFiniteNumbers.length])));
      unchanged(clock, before, `interleaved invalid serverNow ${i}`);
      counts.rejectedNow++;
    }
    sameState(clock, reference, `operation ${i}`);
    assert.deepEqual(Reflect.ownKeys(clock), keys);
    for (const [j, key] of ['rtt', 'off', '_idx', '_tmp'].entries()) {
      assert.equal(clock[key], buffers[j]); assert.equal(clock[key].length, 32);
    }
  }
  assert.ok(counts.sample > 320 && counts.now > 0 && counts.rejectedSample > 0 && counts.rejectedNow > 0);
  t.diagnostic(JSON.stringify(counts));
});
