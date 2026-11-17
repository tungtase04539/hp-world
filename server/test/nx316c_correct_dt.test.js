import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCorrector, PULL_S, SNAP_M } from '../../js/net/correct.js';

// No renderer or external packages: only the vector methods used by the corrector.
function vector(x = 0, y = 0, z = 0) {
  return {
    x, y, z,
    set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; },
  };
}

function harness(mounted = false, mesh = true) {
  let copies = 0;
  const surfaceCalls = [];
  const pState = { pos: vector(), yaw: 0.25, vy: -2, mounted: null };
  if (mounted) {
    const position = vector(0, 2, 0);
    position.copy = function (p) { copies++; return this.set(p.x, p.y, p.z); };
    pState.mounted = {
      pos: vector(0, 2, 0), vel: 12, heading: 0.75,
      mesh: mesh ? { position, rotation: { y: 0.75 } } : null,
    };
  }
  const corr = createCorrector({
    pState,
    surfaceY(...args) { surfaceCalls.push(args); return 7; },
  });
  return { pState, corr, surfaceCalls, copies: () => copies };
}

const coords = p => ({ x: p.x, y: p.y, z: p.z });
function snapshot(h) {
  const v = h.pState.mounted;
  return {
    pos: coords(h.pState.pos), yaw: h.pState.yaw, vy: h.pState.vy,
    mounted: v ? {
      pos: coords(v.pos), vel: v.vel, heading: v.heading,
      mesh: v.mesh ? { pos: coords(v.mesh.position), yaw: v.mesh.rotation.y } : null,
    } : null,
    pending: h.corr.pending, stats: h.corr.stats(), copies: h.copies(),
    surfaceCalls: h.surfaceCalls.map(args => [...args]),
  };
}

const close = (actual, expected, message) =>
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= 1e-9,
    `${message}: expected ${expected}, got ${actual}`);
const target = h => h.pState.mounted?.pos ?? h.pState.pos;
const applyPull = h => h.corr.apply({ x: 3, z: -4, y: 0, yaw: 0, reason: 1 });
const invalidDeltas = [
  ['NaN', NaN], ['negative', -0.05], ['zero', 0], ['negative zero', -0],
  ['Infinity', Infinity], ['-Infinity', -Infinity], ['positive string', '0.05'],
  ['zero string', '0'], ['empty string', ''], ['null', null], ['undefined', undefined],
  ['true', true], ['false', false], ['boxed number', new Number(0.05)],
  ['object', {}], ['array', [0.05]], ['bigint', 1n], ['symbol', Symbol('dt')],
  ['coercion trap', { valueOf() { throw new Error('dt must not be coerced'); } }],
];

function invalidFrame(h, dt, label) {
  const before = snapshot(h);
  assert.equal(h.corr.step(dt), false, `${label}: invalid frame must return false`);
  assert.deepEqual(snapshot(h), before, `${label}: invalid frame must be an exact no-op`);
}

test('NX316c primary: NaN preserves the pending 3 m pull, then PULL_S valid time completes it', () => {
  const h = harness();
  assert.deepEqual(h.corr.apply({ x: 3, z: 0, y: 0, yaw: 0, reason: 1 }),
    { dist: 3, snapped: false });
  const before = snapshot(h);
  const moved = h.corr.step(NaN);
  assert.equal(moved, false, 'step(NaN) must return false for an existing correction');
  assert.deepEqual(coords(h.pState.pos), { x: 0, y: 0, z: 0 });
  assert.equal(h.corr.pending, true);
  assert.deepEqual(snapshot(h), before);
  for (const [dt, expected, pending] of [
    [PULL_S / 4, 0.75, true], [PULL_S / 4, 1.5, true], [PULL_S / 2, 3, false],
  ]) {
    assert.equal(h.corr.step(dt), true, 'the final moving frame also returns true');
    close(h.pState.pos.x, expected, 'pull progress');
    assert.equal(h.corr.pending, pending);
  }
  assert.equal(h.corr.step(1 / 60), false);
});

for (const mounted of [false, true]) {
  for (const [label, dt] of invalidDeltas) {
    test(`NX316c ${mounted ? 'mounted' : 'on foot'}: ${label} preserves partial progress and stats`, () => {
      const h = harness(mounted);
      applyPull(h);
      assert.equal(h.corr.step(PULL_S / 4), true);
      invalidFrame(h, dt, label);
      assert.equal(h.corr.pending, true);
      assert.equal(h.corr.step(PULL_S / 4), true);
      close(target(h).x, 1.5, 'half-time x');
      close(target(h).z, -2, 'half-time z');
      assert.equal(h.corr.pending, true, 'invalid dt must not consume remaining pull time');
      assert.equal(h.corr.step(PULL_S / 2), true);
      close(target(h).x, 3, 'completed x');
      close(target(h).z, -4, 'completed z');
      assert.equal(h.corr.pending, false);
      assert.equal(h.copies(), mounted ? 3 : 0, 'only moving frames copy the vehicle mesh');
      if (mounted) {
        assert.deepEqual(coords(h.pState.pos), { x: 0, y: 0, z: 0 });
        assert.deepEqual(coords(h.pState.mounted.mesh.position), coords(target(h)));
        assert.equal(h.pState.mounted.vel, 6, 'apply still halves vehicle speed');
      }
    });
  }

  test(`NX316c ${mounted ? 'mounted' : 'on foot'}: no pending correction is always a no-op`, () => {
    const h = harness(mounted);
    for (const [label, dt] of [...invalidDeltas, ['positive', 1 / 60], ['large', Number.MAX_VALUE]]) {
      invalidFrame(h, dt, label);
      assert.equal(h.corr.pending, false);
    }
  });

  for (const fps of [30, 60]) {
    test(`NX316c ${mounted ? 'mounted' : 'on foot'} ${fps} Hz: interleaved invalid frames match every valid-only frame`, t => {
      t.mock.method(performance, 'now', () => 1234.5);
      const validOnly = harness(mounted), interleaved = harness(mounted);
      applyPull(validOnly); applyPull(interleaved);
      assert.deepEqual(snapshot(interleaved), snapshot(validOnly));
      let frames = 0;
      while (validOnly.corr.pending && frames < fps) {
        for (const [label, dt] of invalidDeltas) invalidFrame(interleaved, dt, label);
        // Ordinary movement during a pull remains additive, as in the cascade caller.
        for (const h of [validOnly, interleaved]) {
          target(h).x += 2.8 / fps;
          target(h).z -= 0.7 / fps;
        }
        assert.equal(validOnly.corr.step(1 / fps), true);
        assert.equal(interleaved.corr.step(1 / fps), true);
        close(target(interleaved).x, target(validOnly).x, 'trajectory x');
        close(target(interleaved).z, target(validOnly).z, 'trajectory z');
        assert.deepEqual(snapshot(interleaved), snapshot(validOnly));
        frames++;
      }
      assert.equal(validOnly.corr.pending, false, 'bounded valid-only completion');
      assert.equal(interleaved.corr.pending, false, 'invalid frames never consume or discard the pull');
      close(target(interleaved).x, 3 + frames * 2.8 / fps, 'correction plus player movement x');
      close(target(interleaved).z, -4 - frames * 0.7 / fps, 'correction plus player movement z');
      for (const [label, dt] of invalidDeltas) invalidFrame(interleaved, dt, label);
      invalidFrame(interleaved, 1 / fps, 'positive after completion');
      assert.deepEqual(snapshot(interleaved), snapshot(validOnly));
    });
  }

  for (const dt of [PULL_S, 1, Number.MAX_VALUE]) {
    test(`NX316c ${mounted ? 'mounted' : 'on foot'}: finite positive dt=${dt} completes on the moving frame`, () => {
      const h = harness(mounted);
      applyPull(h);
      assert.equal(h.corr.step(dt), true);
      assert.deepEqual(coords(target(h)), { x: 3, y: mounted ? 2 : 0, z: -4 });
      assert.equal(h.corr.pending, false);
      invalidFrame(h, dt, 'completed pull');
      assert.equal(h.copies(), mounted ? 1 : 0);
    });
  }
}

test('NX316c mounted without a mesh: invalid frames preserve the pull and a valid frame completes it', () => {
  const h = harness(true, false);
  applyPull(h);
  for (const [label, dt] of invalidDeltas) invalidFrame(h, dt, label);
  assert.equal(h.corr.step(PULL_S), true);
  assert.deepEqual(coords(target(h)), { x: 3, y: 2, z: -4 });
  assert.equal(h.corr.pending, false);
  assert.equal(h.copies(), 0);
});

test('NX316c compatibility: threshold, snap, surface, stats and mounted ownership remain unchanged', t => {
  assert.equal(SNAP_M, 6);
  assert.equal(PULL_S, 0.15);
  t.mock.method(performance, 'now', () => 1234.5);
  for (const mounted of [false, true]) {
    const h = harness(mounted);
    assert.deepEqual(h.corr.apply({ x: SNAP_M, z: 0, y: 2, yaw: 1, reason: 2 }),
      { dist: SNAP_M, snapped: false });
    assert.equal(h.corr.pending, true);
    assert.deepEqual(h.surfaceCalls, []);
    const x = SNAP_M + 0.25;
    assert.deepEqual(h.corr.apply({ x, z: 0, y: 2, yaw: 1, reason: 5 }),
      { dist: x, snapped: true });
    assert.equal(h.corr.pending, false, 'snap still replaces an existing pull');
    assert.deepEqual(coords(target(h)), { x, y: 7, z: 0 });
    assert.deepEqual(h.surfaceCalls, [[x, 0, 2.5]]);
    assert.deepEqual(h.corr.stats(), { count: 2, snaps: 1, lastAt: 1234.5, lastDist: x, lastReason: 5 });
    assert.equal(h.corr.wrapPI(3 * Math.PI), Math.PI);
    assert.equal(h.corr.wrapPI(-3 * Math.PI), -Math.PI);
    if (mounted) {
      assert.equal(h.pState.mounted.vel, 0);
      assert.equal(h.pState.mounted.heading, 1);
      assert.equal(h.pState.mounted.mesh.rotation.y, 1);
      assert.deepEqual(coords(h.pState.mounted.mesh.position), coords(target(h)));
      assert.deepEqual(coords(h.pState.pos), { x: 0, y: 0, z: 0 });
      assert.equal(h.copies(), 1);
    } else {
      assert.equal(h.pState.yaw, 1);
      assert.equal(h.pState.vy, 0);
    }
    invalidFrame(h, NaN, 'after snap');
  }
});
