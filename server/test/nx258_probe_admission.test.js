import test from 'node:test';
import assert from 'node:assert/strict';
import { register, PROBE } from '../src/api/netprobe.js';
import { nullLogger } from '../src/log.js';
import { Writer, encodePing, encodeReady, decodeS2C } from '../../js/shared/codec.js';
import { CLOSE, S2C } from '../../js/shared/protocol.js';

// Capture the actual registration, keeping upgrade approval separate from open delivery.
// Close requests deliberately leave delivery queued, including for rejected sockets.
function admissionHarness() {
  const routes = new Map(), guards = [], services = new Map(), gauges = new Map(), counters = new Map();
  const connections = [], timers = [], liveTimers = new Set();
  let now = 1000;
  const app = {
    log: nullLogger, config: { adminDenyCidrs: [], adminAllowCidrs: [] },
    admin: { use() {} }, http: { post() {} }, bus: { on() {} },
    provide(name, service) { services.set(name, service); },
    nowMs: () => now,
    metrics: {
      counter(name) {
        counters.set(name, 0);
        return { inc: (n = 1) => counters.set(name, counters.get(name) + n) };
      },
      gauge(name, help, read) { gauges.set(name, read); },
    },
    ws: {
      guard(fn) { guards.push(fn); },
      route(path, handlers) { routes.set(path, handlers); },
    },
    timers: {
      after(ms, fn) {
        const timer = { ms, fn, cancelCalls: 0 };
        timers.push(timer); liveTimers.add(timer);
        return () => { timer.cancelCalls++; liveTimers.delete(timer); };
      },
    },
  };
  register(app);
  assert.equal(guards.length, 1, 'actual probe upgrade guard registered');
  const route = routes.get('/probe');
  for (const handler of ['open', 'message', 'close']) assert.equal(typeof route?.[handler], 'function', handler);
  const stats = () => services.get('netprobe').stats();
  const guard = (ip, path = '/probe') => guards[0]({ ip, path });
  function approve(ip) {
    assert.equal(guard(ip), null, 'upgrade approved before any held open callback');
    const conn = {
      ip, closed: false, data: null, sent: [], closeCalls: [],
      send(bytes) { this.sent.push(Uint8Array.from(bytes)); return 1; },
      close(code, reason) { this.closeCalls.push({ code, reason }); },
    };
    connections.push(conn);
    return conn;
  }
  function deliverOpen(conn) { route.open(conn); return conn; }
  function connect(ip) { return deliverOpen(approve(ip)); }
  function deliverClose(conn) { conn.closed = true; route.close(conn); }
  function snapshot() {
    const current = stats();
    assert.equal(gauges.get('netprobe_conns')(), current.open, 'gauge agrees with service stats');
    return { ...current, timersCreated: timers.length, liveTimers: liveTimers.size,
      pongs: counters.get('netprobe_pings_total') };
  }
  return { route, guard, approve, deliverOpen, connect, deliverClose, stats, snapshot, timers, liveTimers,
    now: () => now, advance: (ms = PROBE.MIN_GAP_MS) => { now += ms; },
    dispose() { for (const conn of connections) deliverClose(conn); } };
}

function assertPong(h, conn, clientTime) {
  const before = conn.sent.length;
  h.route.message(conn, encodePing(new Writer(64), clientTime), true);
  assert.equal(conn.sent.length, before + 1);
  const bytes = conn.sent.at(-1);
  const expected = new Uint8Array(13), view = new DataView(expected.buffer);
  view.setUint8(0, S2C.PONG);
  view.setUint32(1, clientTime, true);
  view.setFloat64(5, h.now(), true);
  assert.deepEqual(bytes, expected, 'accepted PONG retains the exact wire bytes');
  const pong = decodeS2C(bytes);
  assert.equal(pong.op, S2C.PONG);
  assert.equal(pong.clientTime, clientTime);
  assert.equal(pong.serverTime, h.now());
}

function assertIgnored(h, conn) {
  const before = h.snapshot(), state = { ...conn.data }, closes = conn.closeCalls.length;
  h.route.message(conn, encodePing(new Writer(64), 123), true);
  h.route.message(conn, encodeReady(new Writer(64)), true);
  h.route.message(conn, 'PING', false);
  assert.equal(conn.sent.length, 0, 'rejected socket never receives a PONG');
  assert.deepEqual(conn.data, state, 'queued messages cannot revive rejected state');
  assert.equal(conn.closeCalls.length, closes, 'rejected messages need no further close request');
  assert.deepEqual(h.snapshot(), before, 'rejected messages change no quota, timer or PING metric');
}

function capControl(t, { kind, limit, seedIps, approvalIps, global = false, unrelatedIp }) {
  const h = admissionHarness(), evidence = { kind };
  try {
    const seeds = seedIps.map(ip => h.connect(ip));
    evidence.seed = h.snapshot();
    assert.deepEqual(h.stats(), { open: limit - 1, perIpKeys: global ? limit - 1 : 1 });
    const approvals = approvalIps.map(ip => h.approve(ip));
    assert.equal(approvals.length, PROBE.MAX_PER_IP + 3);
    assert.deepEqual(h.snapshot(), evidence.seed, 'held approvals reserve no quota or timers');

    // Deliver every approved open without asking the guard again.
    evidence.opens = approvals.map(conn => { h.deliverOpen(conn); return h.snapshot(); });
    const admitted = approvals.filter(conn => conn.closeCalls.length === 0);
    const rejected = approvals.filter(conn => conn.closeCalls.length !== 0);
    evidence.batch = { approvals: approvals.length, accepted: admitted.length, rejected: rejected.length,
      newTimers: h.timers.length - evidence.seed.timersCreated, ...h.snapshot() };
    assert.equal(Math.max(...evidence.opens.map(s => s.open)), limit,
      global ? 'NX258 held global approvals never exceed MAX_CONNS' : 'NX258 held per-IP approvals never exceed MAX_PER_IP');
    assert.deepEqual(h.stats(), { open: limit, perIpKeys: global ? limit : 1 });
    assert.equal(admitted.length, 1, 'only the last free slot is admitted');
    assert.equal(rejected.length, PROBE.MAX_PER_IP + 2);
    assert.equal(evidence.batch.newTimers, 1, 'only one new lifetime timer is allocated');
    assert.equal(h.liveTimers.size, limit);
    assert.ok(h.timers.every(timer => timer.ms === PROBE.MAX_LIFE_MS && timer.cancelCalls === 0));
    assert.deepEqual(h.guard(approvalIps[0]), global
      ? { status: 503, reason: 'probe busy' }
      : { status: 429, reason: 'probe: too many from this address' });
    assert.equal(h.guard(approvalIps[0], '/other'), null);

    for (const conn of rejected) {
      assert.equal(conn.closed, false, 'close delivery is still queued');
      assert.deepEqual(conn.closeCalls, [{ code: CLOSE.RATE, reason: 'probe: limit' }]);
      assert.equal(conn.data?.counted, false, 'rejected state cannot own a sibling quota');
      assert.ok(!conn.data.timer, 'rejected state owns no lifetime timer');
      assertIgnored(h, conn);
      h.deliverClose(conn); h.deliverClose(conn);
      assertIgnored(h, conn);
    }
    evidence.rejectedClosed = h.snapshot();
    assert.deepEqual(evidence.rejectedClosed, evidence.opens.at(-1), 'duplicate rejected close cannot decrement admitted sockets');
    assert.ok([...seeds, ...admitted].every(conn => conn.data.counted && !conn.closed));
    assert.ok(h.timers.every(timer => timer.cancelCalls === 0), 'rejected closes cancel no sibling timers');
    assertPong(h, admitted[0], 0x12345678);

    if (unrelatedIp) {
      assert.equal(h.guard(unrelatedIp), null, 'another address group remains eligible');
      const unrelated = h.connect(unrelatedIp);
      assert.deepEqual(h.stats(), { open: limit + 1, perIpKeys: 2 });
      assertPong(h, unrelated, 99);
      evidence.unrelated = h.snapshot();
      h.deliverClose(unrelated); h.deliverClose(unrelated);
      assert.deepEqual(h.stats(), { open: limit, perIpKeys: 1 });
    }

    const victim = seeds[0], timer = h.timers[0];
    victim.close(CLOSE.NORMAL, 'reclaim');
    assert.equal(h.stats().open, limit, 'requesting close still holds the counted slot');
    assert.equal(timer.cancelCalls, 0);
    h.deliverClose(victim); h.deliverClose(victim);
    assert.equal(timer.cancelCalls, 1, 'counted close cancels its own timer exactly once');
    assert.deepEqual(h.stats(), { open: limit - 1, perIpKeys: global ? limit - 1 : 1 });
    evidence.freed = h.snapshot();
    const sent = victim.sent.length;
    h.route.message(victim, encodePing(new Writer(64), 999), true);
    assert.equal(victim.sent.length, sent, 'late message cannot revive a closed counted socket');
    for (const conn of rejected) { h.deliverClose(conn); assertIgnored(h, conn); }
    assert.deepEqual(h.snapshot(), evidence.freed, 'late rejected closes cannot consume the freed slot');

    const replacement = h.connect(rejected[0].ip);
    assert.deepEqual(h.stats(), { open: limit, perIpKeys: global ? limit : 1 });
    assert.equal(h.liveTimers.size, limit);
    assert.ok(replacement.data.counted);
    assertPong(h, replacement, 42);
    evidence.reused = h.snapshot();
    for (const conn of rejected) { h.deliverClose(conn); assertIgnored(h, conn); }
    assert.deepEqual(h.snapshot(), evidence.reused, 'old rejected callbacks cannot steal the replacement quota');
    assert.ok([...seeds.slice(1), ...admitted, replacement].every(conn => conn.data.counted));
  } finally {
    h.dispose();
    evidence.final = h.snapshot();
    t.diagnostic('NX258_CAP_COUNTS ' + JSON.stringify(evidence));
    assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
    assert.equal(h.liveTimers.size, 0);
    assert.ok(h.timers.every(timer => timer.cancelCalls === 1), 'every admitted timer is cancelled exactly once');
  }
}

test('NX258 held per-IP upgrade approvals admit only the last free slot', t => {
  capControl(t, { kind: 'per-IP', limit: PROBE.MAX_PER_IP,
    seedIps: Array(PROBE.MAX_PER_IP - 1).fill('192.0.2.58'),
    approvalIps: Array(PROBE.MAX_PER_IP + 3).fill('192.0.2.58') });
});

test('NX258 held global upgrade approvals use distinct grouped IPs', t => {
  const ip = i => `2001:db8:${(i + 1).toString(16)}::1`;
  capControl(t, { kind: 'global', limit: PROBE.MAX_CONNS, global: true,
    seedIps: Array.from({ length: PROBE.MAX_CONNS - 1 }, (_, i) => ip(i)),
    approvalIps: Array.from({ length: PROBE.MAX_PER_IP + 3 }, (_, i) => ip(PROBE.MAX_CONNS + i)) });
});

test('NX258 held IPv6 /48 sibling approvals leave an unrelated group eligible', t => {
  const sibling = i => `2001:db8:1258:${(i + 1).toString(16)}::1`;
  capControl(t, { kind: 'IPv6 /48', limit: PROBE.MAX_PER_IP,
    seedIps: Array.from({ length: PROBE.MAX_PER_IP - 1 }, (_, i) => sibling(i)),
    approvalIps: Array.from({ length: PROBE.MAX_PER_IP + 3 }, (_, i) => sibling(PROBE.MAX_PER_IP + i)),
    unrelatedIp: '2001:db8:1259::1' });
});

test('NX258 admitted probes retain PONG bytes and the 64-ping control', () => {
  const h = admissionHarness();
  try {
    assert.ok(Object.isFrozen(PROBE));
    assert.equal(PROBE.MAX_CONNS, 256);
    assert.equal(PROBE.MAX_PER_IP, 8);
    assert.equal(PROBE.MAX_PINGS, 64);
    const conn = h.connect('192.0.2.58');
    for (let i = 0; i < PROBE.MAX_PINGS; i++) {
      h.advance(); assertPong(h, conn, i);
    }
    assert.equal(conn.closeCalls.length, 0);
    assert.equal(h.snapshot().pongs, 64);
    h.advance(); h.route.message(conn, encodePing(new Writer(64), 64), true);
    assert.equal(conn.sent.length, 64);
    assert.equal(h.snapshot().pongs, 64);
    assert.deepEqual(conn.closeCalls, [{ code: CLOSE.RATE, reason: 'probe: limit' }]);
  } finally { h.dispose(); }
  assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
  assert.equal(h.liveTimers.size, 0);
});

test('NX258 admitted probes retain gap, policy and lifetime close controls', () => {
  const h = admissionHarness();
  try {
    assert.equal(PROBE.MIN_GAP_MS, 80);
    assert.equal(PROBE.MAX_LIFE_MS, 60000);
    const fast = h.connect('192.0.2.1');
    assertPong(h, fast, 1);
    h.advance(PROBE.MIN_GAP_MS - 1);
    h.route.message(fast, encodePing(new Writer(64), 2), true);
    assert.deepEqual(fast.closeCalls, [{ code: CLOSE.RATE, reason: 'probe: too fast' }]);
    assert.equal(fast.sent.length, 1);
    const exact = h.connect('192.0.2.2');
    assertPong(h, exact, 1); h.advance(); assertPong(h, exact, 2);
    assert.equal(exact.closeCalls.length, 0, 'exact minimum gap is allowed');
    h.route.message(exact, encodeReady(new Writer(64)), true);
    assert.deepEqual(exact.closeCalls, [{ code: CLOSE.POLICY, reason: 'probe: PING only' }]);
    const lifetime = h.connect('192.0.2.3'), timer = h.timers.at(-1);
    timer.fn();
    assert.deepEqual(lifetime.closeCalls, [{ code: CLOSE.NORMAL, reason: 'probe: done' }]);
    assert.equal(h.stats().open, 3, 'lifetime requests close before accounting delivery');
    h.deliverClose(lifetime); h.deliverClose(lifetime); timer.fn();
    assert.equal(lifetime.closeCalls.length, 1, 'late lifetime callback cannot close again');
    assert.equal(timer.cancelCalls, 1);
    assert.equal(h.stats().open, 2);
  } finally { h.dispose(); }
  assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
  assert.equal(h.liveTimers.size, 0);
  assert.ok(h.timers.every(timer => timer.cancelCalls === 1));
});
