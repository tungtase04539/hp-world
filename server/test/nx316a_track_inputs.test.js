import test from 'node:test';
import assert from 'node:assert/strict';
import { Track, INTERP, wrapAngle } from '../../js/net/interp.js';

const FIELDS = ['t', 'x', 'y', 'z', 'yaw', 'spd'];
const ARRAYS = [...FIELDS, 'st'];
const BAD = [
  ['NaN', NaN], ['+Infinity', Infinity], ['-Infinity', -Infinity],
  ['undefined', undefined], ['null', null], ['true', true], ['false', false],
  ['numeric string', '100'], ['empty string', ''], ['text', 'invalid'],
  ['object', {}], ['array', []], ['numeric array', [1]],
  ['boxed number', new Number(1)], ['bigint', 1n], ['symbol', Symbol('sample')],
  ['function', () => 1],
  ['coercion trap', { valueOf() { throw new Error('must not coerce'); } }],
];
const EPS = 1e-9;

// Copy every own field, including unused ring slots and all diagnostics. Raw
// bytes also detect changes that ordinary numeric equality would hide.
function snapshot(track) {
  const state = {};
  for (const key of Reflect.ownKeys(track)) {
    const value = track[key];
    state[key] = ArrayBuffer.isView(value)
      ? Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
      : value;
  }
  return { state, size: track.size, lastT: track.lastT };
}

function storage(track) {
  return ARRAYS.map(key => ({
    key, array: track[key], buffer: track[key].buffer,
    length: track[key].length, byteLength: track[key].byteLength,
    byteOffset: track[key].byteOffset,
  }));
}

function sameStorage(track, saved) {
  assert.equal(track.cap, 16);
  for (const item of saved) {
    const array = track[item.key];
    assert.equal(array, item.array, `${item.key} array identity`);
    assert.equal(array.buffer, item.buffer, `${item.key} buffer identity`);
    assert.equal(array.length, item.length);
    assert.equal(array.byteLength, item.byteLength);
    assert.equal(array.byteOffset, item.byteOffset);
  }
}

function rejectUnchanged(track, args, label) {
  const before = snapshot(track), saved = storage(track);
  assert.equal(track.push(...args), -1, label);
  assert.deepEqual(snapshot(track), before, `${label}: no state mutation`);
  sameStorage(track, saved);
}

function compareSample(track, reference, method, time, out, refOut, label) {
  assert.equal(track[method](time, out), out, `${label}: reused output`);
  assert.equal(reference[method](time, refOut), refOut);
  let error = 0;
  for (const key of ['x', 'y', 'z', 'yaw', 'spd', 'extrap', 'renderT', 'delay']) {
    assert.ok(Number.isFinite(out[key]), `${label}: finite ${key}`);
    assert.ok(Number.isFinite(refOut[key]), `${label}: finite reference ${key}`);
    const delta = Math.abs(out[key] - refOut[key]);
    assert.ok(delta <= EPS, `${label}: ${key} delta=${delta}`);
    if (['x', 'y', 'z'].includes(key)) error = Math.max(error, delta);
  }
  assert.equal(out.state, refOut.state, `${label}: state`);
  assert.equal(out.snapped, refOut.snapped, `${label}: snapped`);
  return error;
}

function prime(track, full = false) {
  track.push(100, -5, 2, -3, 3.1, 10, 4);
  track.push(200, -4, 2, -3, -3.1, 10, 4);
  track.sampleAt(400, {});
  track.push(300, -3.5, 2.25, -2.9, -3, 5, 4);
  // Exercise rejection with nonzero smoothing offsets and a wrapped ring head.
  assert.ok(Math.abs(track.ox) + Math.abs(track.oy) + Math.abs(track.oyaw) > 0);
  if (full) {
    for (let i = 4; i <= 24; i++) {
      track.push(i * 100, -3.5 + (i - 3) * 0.5, 2.25, -2.9, -3, 5, 4);
      track.sampleAt(i * 100 + 150, {});
    }
    assert.equal(track.size, 16);
    assert.ok(track.head > 0);
  }
}

function recover(track, reference, args, label) {
  const saved = storage(track);
  const result = track.push(...args);
  assert.ok(result === 0 || result === 1, `${label}: valid recovery accepted`);
  assert.equal(result, reference.push(...args));
  assert.deepEqual(snapshot(track), snapshot(reference), `${label}: valid-only state`);
  const out = {}, refOut = {};
  for (const offset of [-150, 0, 75, 250, 900]) {
    compareSample(track, reference, 'sampleAt', args[0] + offset, out, refOut, label);
  }
  compareSample(track, reference, 'sample', args[0] + 1200, out, refOut, label);
  sameStorage(track, saved);
}

test('NX316a primary BASE-red: Infinity time must not poison _ts/lastT', () => {
  const track = new Track(), reference = new Track();
  assert.equal(track.push(100, 0, 0, 0, 0, 0, 0), 1);
  reference.push(100, 0, 0, 0, 0, 0, 0);
  const before = snapshot(track), saved = storage(track);
  assert.equal(track.push(Infinity, 1, 0, 1, 0, 0, 0), -1,
    'Infinity timestamp is rejected before touching the existing sample');
  assert.deepEqual(snapshot(track), before);
  sameStorage(track, saved);
  recover(track, reference, [200, 1, 0, 1, 0, 0, 0], 'after Infinity');
});

for (const field of ['y', 'yaw', 'spd']) {
  for (const [name, value] of BAD.slice(0, 3)) {
    test(`NX316a overwrite control: ${field}=${name}`, () => {
      const track = new Track(), reference = new Track();
      prime(track); prime(reference);
      const args = [300, -3.5, 2.25, -2.9, -3, 5, 4];
      args[FIELDS.indexOf(field)] = value;
      rejectUnchanged(track, args, `duplicate timestamp ${field}=${name}`);
      recover(track, reference, [400, -3, 2.25, -2.8, -2.9, 5, 4], field);
    });
  }
}

for (const context of ['empty', 'append', 'duplicate', 'stale', 'full ring']) {
  for (const [index, field] of FIELDS.entries()) {
    test(`NX316a finite primitive matrix: ${context}/${field}`, () => {
      for (const [name, value] of BAD) {
        const track = new Track(), reference = new Track();
        if (context !== 'empty') {
          prime(track, context === 'full ring');
          prime(reference, context === 'full ring');
        }
        const nextT = context === 'empty' ? 100 : track._ts + 100;
        const candidateT = context === 'duplicate' ? track._ts
          : context === 'stale' ? track._ts - 100 : nextT;
        const args = [candidateT, -3, 2.25, -2.8, -2.9, 5, 4];
        args[index] = value;
        const label = `${context}/${field}=${name}`;
        rejectUnchanged(track, args, label);
        recover(track, reference, [nextT, -3, 2.25, -2.8, -2.9, 5, 4], label);
      }
    });
  }
}

test('NX316a rejects before coercing st or entering append/overwrite logic', () => {
  for (const duplicate of [false, true]) {
    const track = new Track();
    prime(track);
    const state = { valueOf() { assert.fail('invalid samples must not pack st'); } };
    rejectUnchanged(track, [duplicate ? 300 : 400, -3, NaN, -2.8, -2.9, 5, state], 'st untouched');
  }
});

test('NX316a valid negatives, yaw wrapping, speed and st packing stay unchanged', () => {
  const track = new Track(), saved = storage(track), out = {};
  assert.equal(track.push(-100, -12, -2, -7, 9 * Math.PI, -3, 257), 1);
  assert.equal(track.sampleAt(-100, out), out);
  assert.equal(out.x, -12); assert.equal(out.y, -2); assert.equal(out.z, -7);
  assert.equal(out.spd, -3); assert.equal(out.state, 1);
  assert.equal(out.yaw, wrapAngle(9 * Math.PI));
  for (const [state, packed] of [[257, 1], [-1, 255], [3.9, 3], ['258', 2], [null, 0]]) {
    assert.equal(track.push(-100, -11, -2, -8, -9 * Math.PI, 80, state), 0);
    assert.equal(track.size, 1);
    assert.equal(track.sampleAt(-100, out), out);
    assert.equal(out.x, -11); assert.equal(out.spd, 80); assert.equal(out.state, packed);
    assert.equal(out.yaw, wrapAngle(-9 * Math.PI));
  }
  sameStorage(track, saved);
});

test('NX316a cap16 and 250ms extrapolation keep storage and output identity', () => {
  const ring = new Track(), saved = storage(ring), out = {};
  assert.equal(INTERP.CAP, 16); assert.equal(INTERP.EXTRAP_MAX_MS, 250);
  for (let i = 0; i < 48; i++) {
    assert.ok(ring.push(i * 100, -20 + i * 0.3, 2, -5, 0, 3, 0) >= 0);
    assert.ok(ring.size <= 16);
    assert.equal(ring.sample(i * 100 + 120, out), out);
    assert.equal(ring.sampleAt(i * 100 + 150, out), out);
  }
  assert.equal(ring.size, 16);
  sameStorage(ring, saved);
  const track = new Track(), buffers = storage(track);
  track.push(0, 0, 2, 0, Math.PI / 2, 10, 4);
  track.push(100, 1, 2, 0, Math.PI / 2, 10, 4);
  assert.equal(track.sampleAt(350, out), out);
  assert.equal(out.x, 3.5);
  assert.equal(track.sampleAt(1100, out), out);
  assert.equal(out.x, 3.5); assert.equal(out.extrap, 1000);
  sameStorage(track, buffers);
});

test('NX316a teleport snap, hold insertion and speed phase adjustment are preserved', () => {
  const snap = new Track(), saved = storage(snap), out = {};
  prime(snap);
  assert.equal(snap.push(400, 50, 2, 0, 0, 3, 0), 1);
  assert.equal(snap.size, 1); assert.equal(snap.nSnap, 1);
  assert.deepEqual([snap.ox, snap.oy, snap.oz, snap.oyaw], [0, 0, 0, 0]);
  assert.equal(snap.sampleAt(400, out), out);
  assert.equal(out.x, 50); assert.equal(out.snapped, true);
  sameStorage(snap, saved);
  const hold = new Track();
  hold.push(0, -3, 2, 0, 0, 0, 0);
  assert.equal(hold.push(5000, -2.7, 2, 0, 0, 3, 0), 0);
  assert.equal(hold.size, 3); assert.equal(hold.nHold, 1);
  assert.equal(hold.t[hold._k(1)], 4900);
  hold.sampleAt(4800, out); assert.equal(out.x, -3);
  hold.sampleAt(4950, out); assert.ok(Math.abs(out.x + 2.85) <= EPS);
  const phase = new Track();
  phase.push(0, 0, 2, 0, 0, 10, 4);
  assert.equal(phase.push(100, 0.5, 2, 0, 0, 10, 4), 0);
  assert.equal(phase._ts, 100); assert.equal(phase.lastT, 56);
  phase.sampleAt(28, out); assert.equal(out.x, 0.25);
  assert.equal(phase.push(100, 0.6, 2, 0, 0, 10, 4), 0);
  assert.equal(phase.size, 2); assert.equal(phase.lastT, 56);
});

test('NX316a seeded 1200-track malformed interleave matches valid-only trajectories', t => {
  const seed = 0x316a2026, tracks = 1200, steps = 48;
  t.diagnostic(`seed=${seed} (0x${seed.toString(16)}) tracks=${tracks} steps=${steps} tolerance=${EPS}`);
  let randomState = seed, rejected = 0, compared = 0, maxError = 0;
  const random = () => ((randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0) / 4294967296);
  const coverage = new Set();
  for (let id = 0; id < tracks; id++) {
    const track = new Track(), reference = new Track(), saved = storage(track);
    const out = {}, refOut = {};
    let time = -200 + id * 10, x = -50 - random() * 20, y = -2, z = -30, yaw = random() * 8 - 4;
    for (let step = 0; step < steps; step++) {
      const gap = step % 16 === 8 ? 900 : 50 + Math.floor(random() * 151);
      time += gap;
      const speed = step % 16 === 6 || step % 16 === 7 ? 0
        : step % 16 === 8 ? 3 : [3, 7, 16][Math.floor(random() * 3)];
      yaw += (random() - 0.5) * 0.3;
      const distance = step % 16 === 8 ? 0.3 : speed * gap / 1000;
      x += Math.sin(yaw) * distance; z += Math.cos(yaw) * distance;
      y += (random() - 0.5) * 0.05;
      if (step === 30) x += 40;
      const args = [time, x, y, z, yaw, speed, speed >= 10 ? 4 : speed >= 7 ? 1 : 0];
      const field = (id + step) % FIELDS.length, badIndex = Math.floor(random() * BAD.length);
      const bad = args.slice(); bad[field] = BAD[badIndex][1];
      const label = `seed=${seed} track=${id} step=${step} ${FIELDS[field]}=${BAD[badIndex][0]}`;
      rejectUnchanged(track, bad, label); rejected++;
      coverage.add(`${field}:${badIndex}`);
      const result = track.push(...args);
      assert.ok(result === 0 || result === 1, `${label}: valid accepted`);
      assert.equal(result, reference.push(...args));
      if (step % 11 === 5) {
        const duplicate = args.slice(); duplicate[1] += 0.01;
        assert.equal(track.push(...duplicate), 0);
        assert.equal(reference.push(...duplicate), 0);
        const invalidDuplicate = duplicate.slice();
        const duplicateField = 1 + (id + step) % 5;
        invalidDuplicate[duplicateField] = BAD[badIndex][1];
        rejectUnchanged(track, invalidDuplicate, `${label}: duplicate`); rejected++;
      }
      maxError = Math.max(maxError, compareSample(track, reference, 'sampleAt', time + 75, out, refOut, label));
      maxError = Math.max(maxError, compareSample(track, reference, 'sample', time + 250, out, refOut, label));
      compared += 2;
    }
    compareSample(track, reference, 'sampleAt', time + 1000, out, refOut, `track=${id} final extrapolation`);
    compared++;
    assert.deepEqual(snapshot(track), snapshot(reference), `track=${id}: final valid-only state`);
    sameStorage(track, saved);
  }
  assert.equal(coverage.size, FIELDS.length * BAD.length, 'every field/value pair interleaved');
  t.diagnostic(`rejected=${rejected} compared=${compared} maxCoordinateError=${maxError} fieldValuePairs=${coverage.size}`);
});
