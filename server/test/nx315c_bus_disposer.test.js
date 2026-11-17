import test from 'node:test';
import assert from 'node:assert/strict';
import { createV2Bus, bindV2Bus, v2bus } from '../src/game/v2/bus.js';
import { createV2Push, PUSH_KINDS } from '../src/game/v2/push.js';
import { register } from '../src/game/v2/registry.js';
import { BUS_EVENTS, validateBusEvent } from '../../js/shared/v2/bus_events.js';

const kind = 'v2.legacy.life.drink';
const pushKind = 'v2.till.filled';
const sample = (eventKind = kind) => structuredClone(BUS_EVENTS[eventKind].sample);
// Only ownership fixtures bypass validation; delivery/lifecycle controls use the catalog.
const ownershipBus = () => createV2Bus({ validate: () => true });

function host(enabled) {
  const services = new Map(), stops = [], events = [];
  return {
    config: { v2: { enabled } }, services, stops, events,
    provide(key, value) {
      assert.equal(services.has(key), false);
      services.set(key, value);
    },
    onStop(fn) { stops.push(fn); },
    bus: { emit: (...args) => events.push(structuredClone(args)) },
    stop() { for (const stop of [...stops].reverse()) stop(); },
  };
}

test('G1 primary: old off twice retains a replacement Set and delivers B exactly once', () => {
  const bus = ownershipBus(), received = [];
  const offA = bus.on(kind, () => received.push('A'));
  offA();
  assert.equal(bus.size(), 0);
  const offB = bus.on(kind, () => received.push('B'));
  try {
    offA();
    assert.equal(bus.size(), 1, 'used offA must retain the replacement generation');
    assert.equal(bus.emit(kind, { generation: 'B' }), true);
    assert.deepEqual(received, ['B'], 'replacement B receives exactly once');
    offA(); offA();
    assert.equal(bus.size(), 1);
  } finally { offB(); }
  assert.equal(bus.size(), 0);
});

test('G1 same Set: used offA cannot remove re-added A while a second callback remains', () => {
  const bus = ownershipBus(), received = [];
  const callbackA = () => received.push('A');
  const offA = bus.on(kind, callbackA);
  const offB = bus.on(kind, () => received.push('B'));
  offA();
  assert.equal(bus.size(), 1);
  const offNewA = bus.on(kind, callbackA);
  try {
    offA(); offA();
    assert.equal(bus.size(), 2, 'per-disposer idempotence also protects the same Set');
    assert.equal(bus.emit(kind, {}), true);
    assert.deepEqual(received, ['B', 'A']);
  } finally { offB(); offNewA(); }
  assert.equal(bus.size(), 0);
});

test('G1 repeated off before and after replacement remains harmless', () => {
  const bus = createV2Bus(), received = [];
  const oldOff = bus.on(kind, () => received.push('old'));
  oldOff(); oldOff(); oldOff();
  assert.equal(bus.size(), 0);
  const currentOff = bus.on(kind, () => received.push('current'));
  try {
    oldOff(); oldOff();
    assert.equal(bus.size(), 1);
    assert.equal(bus.emit(kind, sample()), true);
    assert.deepEqual(received, ['current']);
  } finally { currentOff(); currentOff(); oldOff(); }
  assert.equal(bus.size(), 0);
});

test('G2 duplicate function subscriptions deduplicate; two old disposers cannot detach its new Set', () => {
  const bus = createV2Bus();
  let calls = 0;
  const callback = () => calls++;
  const offFirst = bus.on(kind, callback), offDuplicate = bus.on(kind, callback);
  assert.equal(bus.size(), 1, 'duplicate subscriptions are a Set, not reference counted');
  assert.equal(bus.emit(kind, sample()), true);
  assert.equal(calls, 1);
  offFirst();
  assert.equal(bus.size(), 0, 'either duplicate disposer removes the single callback');
  const offCurrent = bus.on(kind, callback);
  try {
    offDuplicate(); // Its first call still owns the old, already detached Set.
    offFirst(); offDuplicate();
    assert.equal(bus.size(), 1, 'neither old disposer owns the new Set');
    assert.equal(bus.emit(kind, sample()), true);
    assert.equal(calls, 2);
  } finally { offCurrent(); }
  assert.equal(bus.size(), 0);
});

test('G2 removing one of two distinct callbacks preserves the other', () => {
  const bus = createV2Bus(), received = [];
  const offA = bus.on(kind, () => received.push('A'));
  const offB = bus.on(kind, () => received.push('B'));
  try {
    assert.equal(bus.size(), 2);
    offA(); offA();
    assert.equal(bus.size(), 1);
    assert.equal(bus.emit(kind, sample()), true);
    assert.deepEqual(received, ['B']);
  } finally { offA(); offB(); }
  assert.equal(bus.size(), 0);
});

test('G1 reentrant old off inside the new callback preserves later delivery', () => {
  const bus = createV2Bus();
  const oldOff = bus.on(kind, () => assert.fail('retired callback delivered'));
  oldOff();
  let calls = 0;
  const offCurrent = bus.on(kind, () => { calls++; oldOff(); });
  try {
    assert.equal(bus.emit(kind, sample()), true);
    assert.equal(calls, 1);
    assert.equal(bus.size(), 1, 'reentrant stale off leaves the current subscriber attached');
    assert.equal(bus.emit(kind, sample()), true);
    assert.equal(calls, 2);
    assert.equal(bus.size(), 1);
  } finally { offCurrent(); oldOff(); }
  assert.equal(bus.size(), 0);
});

test('G2 mid-emit unsubscribe/resubscribe preserves the selected snapshot and next-emit order', () => {
  const bus = createV2Bus(), received = [], offs = [];
  let first = true, offB;
  const callbackB = () => received.push('B');
  offs.push(bus.on(kind, () => {
    received.push('A');
    if (first) {
      first = false;
      offB();
      offs.push(bus.on(kind, callbackB));
      offs.push(bus.on(kind, () => received.push('D')));
    }
  }));
  offs.push(offB = bus.on(kind, callbackB));
  offs.push(bus.on(kind, () => received.push('C')));
  try {
    assert.equal(bus.emit(kind, sample()), true);
    assert.deepEqual(received, ['A', 'B', 'C'], 'selected B runs once; new D waits');
    assert.equal(bus.size(), 4);
    offB(); // The used disposer must not remove re-added B from the same Set.
    assert.equal(bus.size(), 4);
    received.length = 0;
    assert.equal(bus.emit(kind, sample()), true);
    assert.deepEqual(received, ['A', 'C', 'B', 'D']);
  } finally { for (const off of offs) off(); }
  assert.equal(bus.size(), 0);
});

test('G2 a throwing, mutating subscriber cannot alter the publisher or next subscriber payload', () => {
  const warnings = [], bus = createV2Bus({ log: row => warnings.push(row) });
  const payload = sample(), original = structuredClone(payload), received = [], mutated = [];
  const offA = bus.on(kind, value => {
    mutated.push(value);
    value.amount = -1;
    value.accountId = 'changed';
    throw new Error('synthetic subscriber failure');
  });
  const offB = bus.on(kind, value => received.push(value));
  try {
    assert.equal(bus.emit(kind, payload), true);
    assert.equal(bus.emit(kind, payload), true);
    assert.deepEqual(payload, original);
    assert.deepEqual(received, [original, original]);
    assert.notEqual(received[0], payload);
    assert.notEqual(received[0], received[1]);
    assert.notEqual(received[0], mutated[0]);
    assert.deepEqual(warnings, [
      { kind, code: 'subscriber_threw' }, { kind, code: 'subscriber_threw' },
    ]);
    assert.equal(bus.size(), 2);
  } finally { offA(); offB(); }
  assert.equal(bus.size(), 0);
});

test('G2 real-validator control accepts a cloned catalog sample and rejects malformed payloads', () => {
  const bus = createV2Bus(), received = [], payload = sample();
  assert.equal(validateBusEvent(kind, payload), true);
  const oldOff = bus.on(kind, () => assert.fail('retired validator-control callback'));
  oldOff();
  const off = bus.on(kind, value => received.push(value));
  try {
    oldOff();
    assert.equal(bus.size(), 1);
    assert.equal(bus.emit(kind, payload), true);
    const missing = sample(); delete missing.requestId;
    for (const malformed of [{ ...payload, amount: -1 }, { ...payload, extra: 1 }, missing, null]) {
      assert.notEqual(validateBusEvent(kind, malformed), true);
      assert.equal(bus.emit(kind, malformed), false);
    }
    assert.equal(bus.emit('v2.unknown', payload), false);
    assert.deepEqual(received, [payload], 'rejected payloads never reach the subscriber');
    assert.equal(bus.size(), 1);
  } finally { off(); }
  assert.equal(bus.size(), 0);
});

test('G2 public bus/disposer APIs remain frozen; invalid subscriptions are inert', () => {
  const bus = createV2Bus();
  assert.equal(Object.isFrozen(bus), true);
  assert.equal(Object.isFrozen(v2bus), true);
  assert.deepEqual(Object.keys(bus), ['emit', 'on', 'size']);
  assert.deepEqual(Object.keys(v2bus), ['emit', 'on', 'size']);
  const off = bus.on(kind, () => {});
  const invalidOff = bus.on('v2.unknown', () => assert.fail('unknown subscriber'));
  const invalidFnOff = bus.on(kind, null);
  assert.equal(Object.isFrozen(off), true);
  assert.equal(Object.isFrozen(invalidOff), true);
  assert.equal(Object.isFrozen(invalidFnOff), true);
  invalidOff(); invalidOff(); invalidFnOff();
  assert.equal(bus.size(), 1);
  off(); off();
  assert.equal(bus.size(), 0);
});

test('G3 1200 replacement lifecycle cycles deliver once per cycle and end with size zero', () => {
  const bus = createV2Bus();
  let calls = 0;
  for (let cycle = 0; cycle < 1200; cycle++) {
    const oldOff = bus.on(kind, () => assert.fail('retired cycle callback'));
    oldOff(); oldOff();
    const off = bus.on(kind, () => calls++);
    try {
      oldOff(); oldOff();
      assert.equal(bus.size(), 1, `cycle ${cycle}: replacement is attached`);
      assert.equal(bus.emit(kind, sample()), true);
      assert.equal(calls, cycle + 1);
    } finally { off(); off(); oldOff(); }
    assert.equal(bus.size(), 0, `cycle ${cycle}: no listener leak`);
  }
  assert.equal(calls, 1200);
  assert.equal(bus.size(), 0);
});

test('G3 production push stop/start and repeated stale stop retain only the next push listeners', () => {
  const bus = createV2Bus(), sentA = [], sentB = [], payload = sample(pushKind);
  const first = createV2Push({ bus, send: (...args) => sentA.push(args) });
  let second;
  try {
    assert.equal(Object.isFrozen(first), true);
    assert.equal(bus.size(), PUSH_KINDS.length);
    assert.equal(bus.emit(pushKind, payload), true);
    assert.deepEqual(sentA, [[{ accountId: payload.accountId }, pushKind, payload]]);
    first.stop(); first.stop();
    assert.equal(bus.size(), 0);
    second = createV2Push({ bus, send: (...args) => sentB.push(args) });
    first.stop(); first.stop();
    assert.equal(bus.size(), PUSH_KINDS.length);
    assert.equal(bus.emit(pushKind, payload), true);
    assert.deepEqual(sentB, [[{ accountId: payload.accountId }, pushKind, payload]]);
    assert.equal(sentA.length, 1);
  } finally { second?.stop(); first.stop(); }
  assert.equal(bus.size(), 0);
});

test('G3 singleton bind/release rejects concurrent ownership and old release/off retain the next app', () => {
  assert.equal(v2bus.size(), 0);
  assert.equal(v2bus.emit(kind, sample()), false);
  const unboundOff = v2bus.on(kind, () => assert.fail('unbound subscription survived'));
  let releaseA, releaseB, offA, offB, callsA = 0, callsB = 0;
  try {
    releaseA = bindV2Bus();
    assert.throws(() => bindV2Bus(), /v2bus_already_bound/);
    offA = v2bus.on(kind, () => callsA++);
    assert.equal(v2bus.emit(kind, sample()), true);
    assert.equal(callsA, 1);
    offA(); releaseA(); releaseA();
    assert.equal(v2bus.size(), 0);
    assert.equal(v2bus.emit(kind, sample()), false);
    releaseB = bindV2Bus();
    offB = v2bus.on(kind, () => callsB++);
    offA(); offA(); unboundOff(); unboundOff(); releaseA(); releaseA();
    assert.equal(v2bus.size(), 1);
    assert.equal(v2bus.emit(kind, sample()), true);
    assert.equal(callsA, 1);
    assert.equal(callsB, 1);
  } finally { offB?.(); releaseB?.(); offA?.(); releaseA?.(); }
  assert.equal(v2bus.size(), 0);
  assert.equal(v2bus.emit(kind, sample()), false);
});

test('G3 registry defaults OFF and explicit OFF binds nothing even with an opted-in environment', async () => {
  const previous = process.env.V2_ENABLED, calls = [];
  const app = { config: {},
    provide: () => calls.push('provide'), onStop: () => calls.push('onStop'),
  };
  const rejectCall = () => { throw new Error('disabled registry touched the app'); };
  app.provide = app.onStop = rejectCall;
  try {
    delete process.env.V2_ENABLED;
    await register(app);
    assert.equal(v2bus.size(), 0);
    assert.equal(v2bus.emit(kind, sample()), false);
    process.env.V2_ENABLED = 'true';
    app.config.v2 = { enabled: false };
    await register(app);
    await register({ ...app, config: { v2: { enabled: true } } }, { enabled: false });
    assert.deepEqual(calls, []);
    assert.equal(v2bus.size(), 0);
    assert.equal(v2bus.emit(kind, sample()), false);
  } finally {
    if (previous === undefined) delete process.env.V2_ENABLED;
    else process.env.V2_ENABLED = previous;
  }
});

test('G3 production registry stop/re-register and stale stops retain next app delivery without leaks', async () => {
  const first = host(true), second = host(true), payload = sample(pushKind);
  let offA, offB, callsA = 0, callsB = 0;
  try {
    await register(first, { features: [] });
    assert.equal(first.services.get('v2bus'), v2bus);
    assert.equal(v2bus.size(), PUSH_KINDS.length);
    offA = v2bus.on(kind, () => callsA++);
    assert.equal(v2bus.emit(kind, sample()), true);
    assert.equal(v2bus.emit(pushKind, payload), true);
    assert.equal(callsA, 1);
    assert.equal(first.events.length, 1);
    first.stop(); first.stop();
    assert.equal(v2bus.size(), 0);
    assert.equal(v2bus.emit(pushKind, payload), false);
    await register(second, { features: [] });
    assert.equal(second.services.get('v2bus'), v2bus);
    assert.equal(v2bus.size(), PUSH_KINDS.length);
    offB = v2bus.on(kind, () => callsB++);
    first.stop(); first.stop(); offA(); offA();
    assert.equal(v2bus.size(), PUSH_KINDS.length + 1);
    assert.equal(v2bus.emit(kind, sample()), true);
    assert.equal(callsA, 1, 'previous app callbacks cannot leak into the next app');
    assert.equal(callsB, 1);
    assert.equal(v2bus.emit(pushKind, payload), true);
    assert.deepEqual(second.events, first.events, 'next app receives the same validated numeric push');
    assert.equal(first.events.length, 1, 'stopped app receives no extra push');
  } finally { offB?.(); second.stop(); offA?.(); first.stop(); }
  assert.equal(v2bus.size(), 0);
  assert.equal(v2bus.emit(pushKind, payload), false);
});
