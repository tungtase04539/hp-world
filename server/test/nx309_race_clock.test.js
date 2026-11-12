import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RaceGuard } from '../src/api/platform_core.js';

test('NaN clock cannot start a race or finish with NaN elapsed time', () => {
  const guard = new RaceGuard({
    checkpoints: [{ x: 0, z: 0, radius: 2 }],
    speedMps: { walk: 5, bike: 20 },
    now: () => NaN,
  });
  const sample = guard.sample('actor', 0, 0);
  const checkpoint = guard.checkpoint('actor', 0);
  assert.deepEqual({ sample, checkpoint, actors: guard.state.size }, {
    sample: { ok: false, reason: 'bad_position' },
    checkpoint: { ok: false, reason: 'checkpoint' },
    actors: 0,
  }, 'a non-finite server clock must be rejected before any race state mutation');
});

const badClocks = [
  ['NaN', NaN], ['Infinity', Infinity], ['-Infinity', -Infinity],
  ['string', '2000'], ['undefined', undefined], ['null', null],
  ['boolean', true], ['bigint', 2000n], ['object', {}], ['symbol', Symbol('clock')],
];

for (const [label, badClock] of badClocks) {
  test(`${label} clock cannot create or poison accepted race state`, () => {
    let now = badClock;
    const guard = new RaceGuard({
      checkpoints: [{ x: 0, z: 0, radius: 2 }, { x: 5, z: 0, radius: 0 }],
      speedMps: { walk: 5 }, minMs: 1000, now: () => now,
    });
    assert.deepEqual(guard.sample('actor', 0, 0), { ok: false, reason: 'bad_position' });
    assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
    assert.equal(guard.state.has('actor'), false);

    now = 1000;
    assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
    const seeded = { ...guard.state.get('actor') };
    now = badClock;
    assert.deepEqual(guard.sample('actor', 100, 0), { ok: false, reason: 'bad_position' });
    assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
    assert.deepEqual(guard.state.get('actor'), seeded);

    now = 2000;
    assert.deepEqual(guard.sample('actor', 1, 0), { ok: true });
    assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: false, elapsedMs: 1000 });
    const advanced = { ...guard.state.get('actor') };
    now = badClock;
    assert.deepEqual(guard.sample('actor', 100, 0), { ok: false, reason: 'bad_position' });
    assert.deepEqual(guard.checkpoint('actor', 1), { ok: false, reason: 'checkpoint' });
    assert.deepEqual(guard.state.get('actor'), advanced);

    now = 3000;
    assert.deepEqual(guard.sample('actor', 5, 0), { ok: true });
    assert.deepEqual(guard.checkpoint('actor', 1), { ok: true, finished: true, elapsedMs: 2000 });
  });
}

test('sample rollback preserves the last accepted position and clock', () => {
  let now = 1000;
  const guard = new RaceGuard({ checkpoints: [], speedMps: { walk: 5 }, now: () => now });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  now = 2000;
  assert.deepEqual(guard.sample('actor', 5, 0), { ok: true });
  const accepted = { ...guard.state.get('actor') };
  now = 1999;
  assert.deepEqual(guard.sample('actor', 6, 0), { ok: false, reason: 'speed', distance: 1 });
  assert.deepEqual(guard.sample('actor', 5, 0), { ok: false, reason: 'speed', distance: 0 });
  assert.deepEqual(guard.state.get('actor'), accepted);
  now = 3000;
  assert.deepEqual(guard.sample('actor', 10, 0), { ok: true });
  assert.equal(guard.state.get('actor').started, 1000);
});

test('samples cannot roll back an accepted checkpoint clock', () => {
  let now = 0;
  const guard = new RaceGuard({
    checkpoints: [{ x: 0, z: 0, radius: 2 }, { x: 1, z: 0, radius: 0 }],
    speedMps: { walk: 5 }, minMs: 1000, now: () => now,
  });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  now = 2000;
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: false, elapsedMs: 2000 });
  const accepted = { ...guard.state.get('actor') };
  now = 1999;
  assert.deepEqual(guard.sample('actor', 1, 0), { ok: false, reason: 'speed', distance: 1 });
  assert.deepEqual(guard.state.get('actor'), accepted);
  now = 2000;
  assert.deepEqual(guard.sample('actor', 1, 0), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: false, reason: 'checkpoint' });
  now = 3000;
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: true, finished: true, elapsedMs: 3000 });
});

test('checkpoints cannot roll back an accepted sample or checkpoint clock', () => {
  let now = 1000;
  const guard = new RaceGuard({
    checkpoints: [{ x: 0, z: 0, radius: 0 }, { x: 0, z: 0, radius: 0 }],
    speedMps: { walk: 5 }, minMs: 0, now: () => now,
  });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  now = 2000;
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  const sampled = { ...guard.state.get('actor') };
  now = 1999;
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
  assert.deepEqual(guard.state.get('actor'), sampled);
  now = 3000;
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: false, elapsedMs: 2000 });
  const advanced = { ...guard.state.get('actor') };
  now = 2999;
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: false, reason: 'checkpoint' });
  assert.deepEqual(guard.state.get('actor'), advanced);
  now = 3000;
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: true, finished: true, elapsedMs: 2000 });
});

test('equal-clock stationary samples succeed and moving samples never accumulate slack', () => {
  const guard = new RaceGuard({ checkpoints: [], speedMps: { walk: 5 }, now: () => 1000 });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  const accepted = { ...guard.state.get('actor') };
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
    assert.deepEqual(guard.sample('actor', 1, 0), { ok: false, reason: 'speed', distance: 1 });
    assert.deepEqual(guard.sample('actor', 100, 0), { ok: false, reason: 'position_jump', distance: 100 });
    assert.deepEqual(guard.state.get('actor'), accepted);
  }
});

test('non-finite positions cannot start or replace an accepted sample', () => {
  let now = 0;
  const guard = new RaceGuard({ checkpoints: [], speedMps: { walk: 5 }, now: () => now });
  for (const bad of [NaN, Infinity, -Infinity, '0', undefined, null]) {
    assert.deepEqual(guard.sample('new', bad, 0), { ok: false, reason: 'bad_position' });
    assert.deepEqual(guard.sample('new', 0, bad), { ok: false, reason: 'bad_position' });
  }
  assert.equal(guard.state.size, 0);
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  const accepted = { ...guard.state.get('actor') };
  now = 1000;
  assert.deepEqual(guard.sample('actor', Infinity, 0), { ok: false, reason: 'bad_position' });
  assert.deepEqual(guard.state.get('actor'), accepted);
  assert.deepEqual(guard.sample('actor', 5, 0), { ok: true });
});

test('finite coordinates with overflowing subtraction or hypot cannot advance state', () => {
  for (const [from, to] of [
    [[-Number.MAX_VALUE, 0], [Number.MAX_VALUE, 0]],
    [[0, 0], [1.3e308, 1.3e308]],
  ]) {
    let now = 0;
    const guard = new RaceGuard({ checkpoints: [], speedMps: { walk: Number.MAX_VALUE }, now: () => now });
    assert.deepEqual(guard.sample('actor', ...from), { ok: true });
    const accepted = { ...guard.state.get('actor') };
    now = 1000;
    assert.deepEqual(guard.sample('actor', ...to), { ok: false, reason: 'bad_position' });
    assert.deepEqual(guard.state.get('actor'), accepted);
    assert.deepEqual(guard.sample('actor', ...from), { ok: true });
  }
});

test('overflowing checkpoint distance cannot finish even with the largest finite radius', () => {
  for (const [position, point] of [
    [[-Number.MAX_VALUE, 0], [Number.MAX_VALUE, 0]],
    [[0, 0], [1.3e308, 1.3e308]],
  ]) {
    const guard = new RaceGuard({
      checkpoints: [{ x: point[0], z: point[1], radius: Number.MAX_VALUE }],
      speedMps: { walk: 0 }, minMs: 0, now: () => 0,
    });
    assert.deepEqual(guard.sample('actor', ...position), { ok: true });
    const accepted = { ...guard.state.get('actor') };
    assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
    assert.deepEqual(guard.state.get('actor'), accepted);
  }
});

test('overflowing speed allowance is rejected and leaves a usable accepted sample', () => {
  let now = 0;
  const guard = new RaceGuard({ checkpoints: [], speedMps: { walk: Number.MAX_VALUE }, now: () => now });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  const accepted = { ...guard.state.get('actor') };
  now = 2000;
  assert.deepEqual(guard.sample('actor', 1, 0), { ok: false, reason: 'speed', distance: 1 });
  assert.deepEqual(guard.state.get('actor'), accepted);
  now = 1000;
  assert.deepEqual(guard.sample('actor', 1, 0), { ok: true });
});

test('overflowing clock differences and total elapsed time never advance a race', () => {
  let now = -Number.MAX_VALUE;
  const guard = new RaceGuard({
    checkpoints: [{ x: 0, z: 0, radius: 0 }, { x: 0, z: 0, radius: 0 }],
    speedMps: { walk: 0 }, minMs: 0, now: () => now,
  });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  const seeded = { ...guard.state.get('actor') };
  now = Number.MAX_VALUE;
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: false, reason: 'bad_position' });
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
  assert.deepEqual(guard.state.get('actor'), seeded);
  now = 0;
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: false, elapsedMs: Number.MAX_VALUE });
  const advanced = { ...guard.state.get('actor') };
  now = Number.MAX_VALUE;
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: false, reason: 'bad_position' });
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: false, reason: 'checkpoint' });
  assert.deepEqual(guard.state.get('actor'), advanced);
  now = 0;
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: true, finished: true, elapsedMs: Number.MAX_VALUE });
});

test('constructor rejects invalid coordinates, radius, every configured speed and minMs', () => {
  const make = overrides => new RaceGuard({
    checkpoints: [{ x: 0, z: 0, radius: 2 }], speedMps: { walk: 5 }, ...overrides,
  });
  const nonNumbers = [NaN, Infinity, -Infinity, '0', undefined, null, true, 0n, Symbol('value')];
  for (const field of ['x', 'z', 'radius']) {
    for (const value of nonNumbers) {
      assert.throws(() => make({ checkpoints: [{ x: 0, z: 0, radius: 2, [field]: value }] }), TypeError, field);
    }
  }
  assert.throws(() => make({ checkpoints: [{ x: 0, z: 0, radius: -1 }] }), TypeError);
  const vehicle = Symbol('vehicle');
  for (const value of [...nonNumbers, -1]) {
    assert.throws(() => make({ speedMps: { walk: value } }), TypeError);
    assert.throws(() => make({ speedMps: { walk: 5, bike: value } }), TypeError);
    assert.throws(() => make({ speedMps: { walk: 5, [vehicle]: value } }), TypeError);
    if (value !== undefined) assert.throws(() => make({ minMs: value }), TypeError);
  }
  assert.throws(() => make({ checkpoints: [undefined] }), TypeError);
  assert.throws(() => make({ checkpoints: Array(1) }), TypeError);
});

test('zero limits and negative world coordinates remain valid', () => {
  const guard = new RaceGuard({
    checkpoints: [{ x: -3, z: -4, radius: 0 }], speedMps: { walk: 0 }, minMs: 0, now: () => 0,
  });
  assert.deepEqual(guard.sample('actor', -3, -4), { ok: true });
  assert.deepEqual(guard.sample('actor', -3, -4), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: true, elapsedMs: 0 });
});

test('missing vehicle caps reject samples without requiring a complete speed map', () => {
  const guard = new RaceGuard({ checkpoints: [], speedMps: { bike: 20 }, now: () => 0 });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: false, reason: 'speed', distance: 0 });
  assert.deepEqual(guard.sample('actor', 0, 0, 'unknown'), { ok: false, reason: 'speed', distance: 0 });
  assert.equal(guard.state.size, 0);
  assert.deepEqual(guard.sample('actor', 0, 0, 'bike'), { ok: true });
  const accepted = { ...guard.state.get('actor') };
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: false, reason: 'speed', distance: 0 });
  assert.deepEqual(guard.state.get('actor'), accepted);
  const empty = new RaceGuard({ checkpoints: [], speedMps: {}, now: () => 0 });
  assert.deepEqual(empty.sample('actor', 0, 0), { ok: false, reason: 'speed', distance: 0 });
});

test('default minimum time stays 2000ms for omitted and undefined minMs', () => {
  for (const overrides of [{}, { minMs: undefined }]) {
    let now = 0;
    const guard = new RaceGuard({
      checkpoints: [{ x: 0, z: 0, radius: 0 }], speedMps: { walk: 5 }, now: () => now, ...overrides,
    });
    assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
    now = 1999;
    assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
    assert.equal(guard.state.get('actor').checkpoint, 0);
    now = 2000;
    assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: true, elapsedMs: 2000 });
  }
});

test('radius boundary is inclusive and outside points do not advance checkpoints', () => {
  for (const [x, expected] of [[2, true], [2 + 1e-9, false]]) {
    const guard = new RaceGuard({
      checkpoints: [{ x: 0, z: 0, radius: 2 }], speedMps: { walk: 5 }, minMs: 0, now: () => 0,
    });
    assert.deepEqual(guard.sample('actor', x, 0), { ok: true });
    assert.deepEqual(guard.checkpoint('actor', 0), expected
      ? { ok: true, finished: true, elapsedMs: 0 }
      : { ok: false, reason: 'checkpoint' });
    assert.equal(guard.state.get('actor').checkpoint, expected ? 1 : 0);
  }
});

test('speed boundary keeps exactly three metres of slack for positive time', () => {
  for (const cap of [0, 5]) {
    let now = 0;
    const guard = new RaceGuard({ checkpoints: [], speedMps: { walk: cap }, now: () => now });
    assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
    const accepted = { ...guard.state.get('actor') };
    now = 1000;
    assert.deepEqual(guard.sample('actor', cap + 3 + 1e-9, 0), { ok: false, reason: 'speed', distance: cap + 3 });
    assert.deepEqual(guard.state.get('actor'), accepted);
    assert.deepEqual(guard.sample('actor', cap + 3, 0), { ok: true });
  }
});

test('validated checkpoint and speed configuration is independent of later caller mutation', () => {
  let now = 0;
  const point = { x: 0, z: 0, radius: 0 }, checkpoints = [point], speedMps = { walk: 5 };
  const guard = new RaceGuard({ checkpoints, speedMps, minMs: 1000, now: () => now });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  point.x = NaN; point.z = Infinity; point.radius = Infinity;
  checkpoints.push({ x: 1, z: 0, radius: 0 });
  checkpoints[0] = { x: 1, z: 0, radius: 100 };
  speedMps.walk = Infinity; speedMps.bike = -1;
  now = 1000;
  assert.deepEqual(guard.sample('actor', 9, 0), { ok: false, reason: 'speed', distance: 9 });
  assert.deepEqual(guard.sample('actor', 1, 0), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
  now = 2000;
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: true, elapsedMs: 2000 });
});

test('normal multi-checkpoint finish keeps order and exact minimum time between checkpoints', () => {
  let now = 0;
  const guard = new RaceGuard({
    checkpoints: [{ x: -5, z: -5, radius: 0 }, { x: 0, z: -5, radius: 0 }, { x: 0, z: 0, radius: 0 }],
    speedMps: { walk: 5 }, minMs: 1000, now: () => now,
  });
  assert.deepEqual(guard.sample('actor', -10, -5), { ok: true });
  now = 999;
  assert.deepEqual(guard.sample('actor', -5, -5), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
  now = 1000;
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: false, elapsedMs: 1000 });
  assert.deepEqual(guard.checkpoint('actor', 2), { ok: false, reason: 'checkpoint' });
  now = 1999;
  assert.deepEqual(guard.sample('actor', 0, -5), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: false, reason: 'checkpoint' });
  now = 2000;
  assert.deepEqual(guard.checkpoint('actor', 1), { ok: true, finished: false, elapsedMs: 2000 });
  now = 3000;
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 2), { ok: true, finished: true, elapsedMs: 3000 });
  const finished = { ...guard.state.get('actor') };
  assert.deepEqual(guard.checkpoint('actor', 2), { ok: false, reason: 'checkpoint' });
  assert.deepEqual(guard.state.get('actor'), finished);
});

test('restart resets only that actor and accepted clock ordering is actor-local', () => {
  let now = 1000;
  const guard = new RaceGuard({
    checkpoints: [{ x: 5, z: 0, radius: 0 }], speedMps: { walk: 5 }, minMs: 1000, now: () => now,
  });
  assert.deepEqual(guard.sample('actor', 0, 0), { ok: true });
  now = 5000;
  assert.deepEqual(guard.sample('other', 5, 0), { ok: true });
  const other = { ...guard.state.get('other') };
  now = 2000;
  assert.deepEqual(guard.sample('actor', 5, 0), { ok: true });
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: true, finished: true, elapsedMs: 1000 });
  assert.deepEqual(guard.checkpoint('other', 0), { ok: false, reason: 'checkpoint' });
  guard.start('actor');
  assert.equal(guard.state.has('actor'), false);
  assert.deepEqual(guard.state.get('other'), other);
  assert.deepEqual(guard.checkpoint('actor', 0), { ok: false, reason: 'checkpoint' });
  now = 100;
  assert.deepEqual(guard.sample('actor', 500, 0), { ok: true });
  assert.equal(guard.state.get('actor').started, 100);
  assert.equal(guard.state.get('actor').checkpoint, 0);
  now = 6000;
  assert.deepEqual(guard.sample('other', 5, 0), { ok: true });
  assert.deepEqual(guard.checkpoint('other', 0), { ok: true, finished: true, elapsedMs: 1000 });
});
