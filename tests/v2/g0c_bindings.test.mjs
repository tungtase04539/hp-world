import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as serverBus from '../../server/src/game/v2/bus.js';
import { register } from '../../server/src/game/v2/registry.js';
import { createV2Push, PUSH_KINDS } from '../../server/src/game/v2/push.js';
import * as client from '../../js/v2/registry.js';
import { BUS_EVENTS } from '../../js/shared/v2/bus_events.js';
import { CAPS, EVENT } from '../../js/shared/protocol.js';
import { Writer, encodeEvent, decodeS2C } from '../../js/shared/codec.js';

const kind = 'v2.till.filled', payload = BUS_EVENTS[kind].sample;
function host(enabled) {
  const services = new Map(), stops = [], events = [];
  return {
    config: { v2: { enabled } }, services, stops, events,
    provide(key, value) { assert.equal(services.has(key), false); services.set(key, value); },
    onStop(fn) { stops.push(fn); },
    bus: { emit: (...args) => events.push(args) },
    stop() { for (const fn of stops) fn(); },
  };
}

test('G0c singleton is inert before registration and with an explicit disabled flag', async () => {
  assert.ok(serverBus.v2bus, 'module-level v2bus must exist');
  assert.equal(serverBus.v2bus.emit(kind, payload), false);
  let reads = 0;
  const unread = new Proxy(payload, { get() { reads++; throw Error('disabled payload read'); } });
  assert.equal(serverBus.v2bus.emit(kind, unread), false);
  assert.equal(reads, 0);
  let calls = 0;
  const off = serverBus.v2bus.on(kind, () => calls++);
  assert.equal(serverBus.v2bus.size(), 0);
  const app = host(false);
  await register(app, { send() { throw Error('disabled transport'); } });
  assert.equal(serverBus.v2bus.emit(kind, payload), false);
  assert.equal(calls, 0); off(); off();
  assert.equal(app.services.size, 0); assert.equal(app.stops.length, 0);
  assert.deepEqual(app.events, []);
});

test('G0c hooks and provided service share one bus; shutdown and restart isolate listeners', async () => {
  const app = host(true), imported = serverBus.v2bus;
  await register(app);
  try {
    assert.equal(app.services.get('v2bus'), imported);
    let calls = 0;
    imported.on(kind, () => calls++);
    assert.equal(imported.emit(kind, payload), true);
    assert.equal(calls, 1);
    assert.deepEqual(app.events, [['v2push', {
      target: { accountId: 'account-a' }, type: 66, args: [1000], caps: 32,
    }]]);
    const other = host(true);
    await assert.rejects(register(other), /v2bus_already_bound/);
    assert.equal(other.services.size, 0);
    assert.equal(imported.emit(kind, payload), true);
    assert.equal(calls, 2);
    app.stop(); app.stop();
    assert.equal(imported.emit(kind, payload), false);
    assert.equal(imported.size(), 0);
    const restarted = host(true);
    await register(restarted);
    try {
      assert.equal(restarted.services.get('v2bus'), imported);
      app.stop(); // A stale host shutdown must not unbind the restarted app.
      imported.emit(kind, payload);
      assert.equal(calls, 2, 'old listeners must not survive a restart');
      assert.equal(restarted.events.length, 1);
    } finally { restarted.stop(); }
  } finally { app.stop(); }
});

test('G0c failed registration releases its binding and injected send retains the factory API', async () => {
  const bad = host(true);
  bad.provide = () => { throw Error('host_failed'); };
  await assert.rejects(register(bad), /host_failed/);
  assert.ok(serverBus.v2bus);
  assert.equal(serverBus.v2bus.emit(kind, payload), false);
  const app = host(true), sent = [];
  await register(app, { send: (...args) => sent.push(args) });
  try {
    serverBus.v2bus.emit(kind, payload);
    assert.deepEqual(sent, [[{ accountId: payload.accountId }, kind, payload]]);
    assert.deepEqual(app.events, []);
  } finally { app.stop(); }
  const isolated = serverBus.createV2Bus();
  const push = createV2Push({ bus: isolated, send: (...args) => sent.push(args) });
  try { assert.equal(isolated.emit(kind, payload), true); }
  finally { push.stop(); }
  assert.equal(sent.length, 2);
});

// Explicit fixtures pin the wire contract independently of the implementation.
const wireRows = [
  ['v2.shift.done', 'V2_SHIFT_DONE', 64, [1000, 1, 1000]],
  ['v2.shop.sale', 'V2_SHOP_SALE', 65, [1000, 1000]],
  ['v2.till.filled', 'V2_TILL_FILLED', 66, [1000]],
  ['v2.lot.changed', 'V2_LOT_CHANGED', 67, [1, 1]],
  ['v2.queue.offer', 'V2_QUEUE_OFFER', 68, [1, 0]],
  ['v2.so.seen', 'V2_SO_SEEN', 69, []],
  ['v2.so.confirmed', 'V2_SO_CONFIRMED', 70, []],
  ['v2.relationship.gain', 'V2_RELATIONSHIP_GAIN', 71, [1, 1, 2]],
  ['v2.street.start', 'V2_STREET_START', 72, [1, 0, 1, 2]],
  ['v2.street.end', 'V2_STREET_END', 73, [1]],
  ['v2.rep.updated', 'V2_REP_UPDATED', 74, [1, 1]],
  ['v2.cup.updated', 'V2_CUP_UPDATED', 75, [1, 20261105, 1]],
  ['v2.needs.buff', 'V2_NEEDS_BUFF', 76, [1, 1, 0]],
  ['v2.service.done', 'V2_SERVICE_DONE', 77, [1]],
  ['v2.fleet.changed', 'V2_FLEET_CHANGED', 78, [1]],
  ['v2.home.changed', 'V2_HOME_CHANGED', 79, [1]],
  ['v2.story.progress', 'V2_STORY_PROGRESS', 80, []],
  ['v2.rep.changed', 'V2_REP_CHANGED', 81, [0, 1]],
];

test('G0c reserves unique EVENT codes and a capability without changing legacy enumeration', () => {
  assert.equal(CAPS.V2, 32);
  assert.equal(Object.keys(CAPS).includes('V2'), false);
  assert.deepEqual(Object.keys(CAPS), ['SOCIAL1', 'SNAP2', 'CHANNELS', 'RIDE']);
  for (const [, name, code] of wireRows) {
    assert.equal(EVENT[name], code, name);
    assert.equal(Object.keys(EVENT).includes(name), false);
  }
  const codes = Object.getOwnPropertyNames(EVENT).map(key => EVENT[key]);
  assert.equal(new Set(codes).size, codes.length);
});

test('G0c every push maps to a fixed numeric frame; legacy facts never become pushes', async () => {
  const { toV2Push, V2_PUSH_EVENT } = await import('../../js/shared/v2/push_wire.js');
  assert.equal(V2_PUSH_EVENT, 'v2push');
  assert.deepEqual(wireRows.map(r => r[0]), PUSH_KINDS);
  for (const [eventKind, , code, args] of wireRows) {
    const p = BUS_EVENTS[eventKind].sample, message = toV2Push(eventKind, p);
    assert.deepEqual(message, {
      target: BUS_EVENTS[eventKind].push === 'area' ? { area: 'K1' } : { accountId: 'account-a' },
      type: code, args, caps: 32,
    });
    assert.ok(Object.isFrozen(message)); assert.ok(Object.isFrozen(message.args));
    assert.ok(Object.isFrozen(message.target));
    assert.ok(message.args.length <= 8);
    assert.ok(message.args.every(n => Number.isInteger(n) && n >= -2147483648 && n <= 2147483647));
    const decoded = decodeS2C(encodeEvent(new Writer(128), message.type, message.args));
    assert.equal(decoded.type, code);
    assert.deepEqual(decoded.args, args);
  }
  assert.equal(toV2Push('v2.legacy.life.drink', BUS_EVENTS['v2.legacy.life.drink'].sample), null);
  for (const [k, p] of [['unknown', {}], [kind, { ...payload, amount: -1 }], [kind, { ...payload, text: 'no' }]])
    assert.equal(toV2Push(k, p), null);
});

test('G0c int32 boundaries reject overflow; millisecond deadlines survive the wire exactly', async () => {
  const { toV2Push } = await import('../../js/shared/v2/push_wire.js');
  assert.deepEqual(toV2Push(kind, { ...payload, amount: 2147483647 }).args, [2147483647]);
  for (const amount of [2147483648, Number.MAX_SAFE_INTEGER, Infinity, NaN, 1.1])
    assert.equal(toV2Push(kind, { ...payload, amount }), null);
  for (const expiresAt of [0, 2147483648, 4294967295, 4294967296, 1793880000123, Number.MAX_SAFE_INTEGER]) {
    const result = toV2Push('v2.queue.offer', { ...BUS_EVENTS['v2.queue.offer'].sample, expiresAt });
    const { args } = decodeS2C(encodeEvent(new Writer(128), result.type, result.args));
    assert.equal((args[0] >>> 0) + args[1] * 4294967296, expiresAt);
  }
  const p = BUS_EVENTS['v2.street.start'].sample;
  assert.deepEqual(toV2Push('v2.street.start', { ...p, area: 'K8', gameDay: -1 }).args, [8, -1, 1, 2]);
  assert.equal(toV2Push('v2.street.start', { ...p, gameDay: -2147483649 }), null);
});

test('G0c client init resolves opt-in once per call and exposes state independently of the pure parser', () => {
  assert.equal(typeof client.init, 'function');
  assert.equal(typeof client.getV2Enabled, 'function');
  assert.equal(client.getV2Enabled(), false);
  const ctx = { v2: { search: '?v2=1' } };
  const registry = client.init(ctx);
  assert.equal(client.getV2Enabled(), true);
  assert.equal(registry.enabled(), true);
  ctx.v2.search = '?v2=0';
  assert.equal(client.getV2Enabled(), true, 'consumers read the resolved decision');
  assert.equal(client.isV2Enabled({ search: '?v2=0' }), false, 'existing pure flag parser stays pure');
  assert.equal(client.init(ctx), registry);
  assert.equal(client.getV2Enabled(), false);
  client.init({ v2: { search: '?v2=0', buildFlag: true } });
  assert.equal(client.getV2Enabled(), true);
  client.init({ v2: { search: '?v2=0', buildFlag: 'true' } });
  assert.equal(client.getV2Enabled(), false);
  const isolated = client.createV2Registry();
  isolated.init({ v2: { search: '?v2=1' } });
  assert.equal(isolated.enabled(), true);
  assert.equal(client.getV2Enabled(), false);
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  try {
    Object.defineProperty(globalThis, 'location', { configurable: true, value: { search: '?v2=1' } });
    assert.equal(isolated.init({}).enabled(), true);
    assert.equal(isolated.init({ v2: { search: '?v2=0' } }).enabled(), false);
  } finally {
    if (location) Object.defineProperty(globalThis, 'location', location);
    else delete globalThis.location;
  }
});

test('G0c disabled client init touches no host service and server import stays inert even with env opt-in', () => {
  assert.equal(typeof client.init, 'function');
  const ctx = new Proxy({ v2: { search: '?v2=0' } }, { get(o, key) {
    if (key !== 'v2') throw Error('disabled init touched ' + String(key));
    return o[key];
  } });
  assert.doesNotThrow(() => client.init(ctx));
  assert.equal(client.getV2Enabled(), false);
  const script = `process.env.V2_ENABLED='true'; const {v2bus}=await import(${JSON.stringify(new URL('../../server/src/game/v2/bus.js', import.meta.url).href)}); if(!v2bus||v2bus.emit('bad',{})!==false||v2bus.size()!==0)throw Error('eager bus');`;
  assert.doesNotThrow(() => execFileSync(process.execPath, ['--input-type=module', '-e', script]));
});
