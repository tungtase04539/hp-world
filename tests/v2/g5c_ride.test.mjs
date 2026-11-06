import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { envSkip } from '../helpers/env_gate.mjs';
import { pathToFileURL } from 'node:url';
import { RIDE_KIND, RIDE_END } from '../../js/shared/protocol.js';

const baseRoot = process.env.HPW_G5C_BASE || '/work/base';
const baseSkip = envSkip('G5c ride/vehicle BASE', { missing: fs.existsSync(baseRoot + '/js/ride.js') ? [] : [baseRoot], owner: 'I1', hint: 'Provide dispatch archive root via HPW_G5C_BASE' });

async function boot(module) {
  let receive; const toasts = [], pState = { mounted: false, ride: null };
  const intervals = [], original = globalThis.setInterval, oldDoc = globalThis.document;
  globalThis.setInterval = fn => { intervals.push(fn); return 0; };
  globalThis.document = undefined;
  try { module.init({ pState, ui: { toast: (...args) => toasts.push(args) }, net: { social: {
    on: (kind, fn) => { assert.equal(kind, 'ride'); receive = fn; }, nameOf: () => 'Bạn đường',
  } } }); } finally { globalThis.setInterval = original; globalThis.document = oldDoc; }
  return { receive, toasts, pState, intervals };
}

test('G5c ride regression: actual init event notifies applied state once, before pState/UI; off removes observer', async () => {
  const ride = await import('../../js/ride.js?g5c-observer');
  assert.equal(typeof ride.onRideChange, 'function');
  const host = await boot(ride), calls = [];
  const off = ride.onRideChange((state, e) => calls.push({ seat: structuredClone(state.seat), kind: e.kind, laterRide: host.pState.ride, toastCount: host.toasts.length }));
  host.receive({ kind: RIDE_KIND.SEATED, netId: 23, arg: 0, extra: 4 });
  assert.equal(calls.length, 1); assert.deepEqual(calls[0].seat, { driver: 23, seat: 0, kind: 'motorbike' });
  assert.equal(calls[0].laterRide, null); assert.equal(calls[0].toastCount, 0);
  assert.deepEqual(host.pState.ride, { driver: 23, seat: 0 }); assert.equal(host.toasts.length, 1);
  host.receive({ kind: 9999 }); assert.equal(calls.length, 1);
  off(); off(); host.receive({ kind: RIDE_KIND.DECLINED }); assert.equal(calls.length, 1);
});

test('G5c ride: DECLINED/EXPIRED notify, throwing listener isolated, and no-listener BASE behavior deep-equal', { skip: baseSkip }, async () => {
  const now = await import('../../js/ride.js?g5c-parity');
  const base = await import(pathToFileURL(baseRoot + '/js/ride.js').href + '?g5c-parity-base');
  assert.equal(typeof now.onRideChange, 'function');
  const a = await boot(now), b = await boot(base), calls = [];
  const badOff = now.onRideChange(() => { throw Error('observer must not interrupt consent'); });
  const off = now.onRideChange((s, e) => calls.push({ kind: e.kind, pending: s.pending }));
  const events = [
    { kind: RIDE_KIND.DECLINED }, { kind: RIDE_KIND.EXPIRED }, { kind: 9999 },
    { kind: RIDE_KIND.SEATED, netId: 42, arg: 1, extra: 12 },
    { kind: RIDE_KIND.LEFT, netId: 42, extra: RIDE_END.SELF },
    { kind: RIDE_KIND.ASK, netId: 22, arg: 31 }, { kind: RIDE_KIND.JOINED, netId: 22, arg: 0 }, { kind: RIDE_KIND.GONE, netId: 22 },
  ];
  const s = now.createRideState(), t = base.createRideState();
  for (const e of events) {
    a.receive(e); b.receive(e);
    assert.deepEqual(a.toasts, b.toasts); assert.deepEqual(a.pState, b.pState);
    assert.deepEqual(now.applyRideEvent(s, e, 1000), base.applyRideEvent(t, e, 1000)); assert.deepEqual(s, t);
  }
  assert.deepEqual(calls.slice(0, 2), [{ kind: RIDE_KIND.DECLINED, pending: 0 }, { kind: RIDE_KIND.EXPIRED, pending: 0 }]);
  assert.equal(calls.length, events.length - 1);
  off(); badOff();
  const before = calls.length;
  for (const e of events) { a.receive(e); b.receive(e); }
  assert.deepEqual(a.toasts, b.toasts); assert.deepEqual(a.pState, b.pState); assert.equal(calls.length, before);
  const source = fs.readFileSync(new URL('../../js/ride.js', import.meta.url), 'utf8');
  const untouched = source.replace(/const RIDE_LISTENERS = new Set\(\);\nexport function onRideChange\(fn\) \{[\s\S]*?\n\}\n\n/, '')
    .replace('    for (const f of RIDE_LISTENERS) try { f(S,e); } catch {}\n', '');
  const baseSource = fs.readFileSync(baseRoot + '/js/ride.js', 'utf8');
  // Original G5c compares against pre-seam BASE; G5cF's archive already has it.
  // Keep exact byte parity in a fix round, and isolate both module instances
  // even when this test itself is run from the baseline checkout.
  assert.equal(baseSource.includes('export function onRideChange(') ? source : untouched, baseSource,
    'only the original authorized observer seam may differ; a fix round changes no ride bytes');
});

test('G5c flag-off regression: legacy vehicle constants, built geometry and one driving step deep-equal BASE', { skip: baseSkip }, async () => {
  const ride = await import('../../js/ride.js'); assert.equal(typeof ride.onRideChange, 'function');
  const current = await import('../../js/shared/constants.js'), base = await import(pathToFileURL(baseRoot + '/js/shared/constants.js').href);
  for (const k of ['SPEED', 'ACCEL', 'MODE_VMAX', 'SEATS', 'VMODE_KIND']) assert.deepEqual(current[k], base[k]);
  const THREE = await import('three');
  const a = await import('../../js/vehicles.js'), b = await import(pathToFileURL(baseRoot + '/js/vehicles.js').href);
  const snapshot = make => {
    const scene = new THREE.Scene();
    const api = make(scene, () => 2, () => -2, ['motorbike', 'bike', 'car', 'cyclo', 'boat'].map((type, i) => ({ type, x: i * 20, z: 0, heading: .2 })), null);
    const all = api.vehicles.map(v => { api.update(v, 1 / 60, .5, .1, 1); const meshes = [];
      v.mesh.traverse(m => { if (m.geometry) meshes.push({ name: m.name, vertices: m.geometry.getAttribute('position').count, index: m.geometry.index?.count ?? 0 }); });
      return { type: v.type, pos: v.pos.toArray(), vel: v.vel, heading: v.heading, speed: v.speed, accel: v.accel, meshes };
    });
    for (const v of [...api.vehicles]) api.remove(v);
    return all;
  };
  assert.deepEqual(snapshot(a.createVehicles), snapshot(b.createVehicles));
});
