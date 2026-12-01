import test from 'node:test';
import assert from 'node:assert/strict';
import { replayOwnedProtocol } from './fixtures/nx23/owned_protocol.mjs';
import { routeHarness, mutatedRegister, traceLoopback } from './fixtures/nx23/harness.mjs';
import { waitProbeStats, deadline } from './fixtures/nx23/wait_stats.mjs';
import { bootTestServer, openWs, nextMessage, waitClose } from './helpers/client.mjs';
import { PROBE } from '../src/api/netprobe.js';
import { Writer, encodePing, encodeReady } from '../../js/shared/codec.js';
import { S2C } from '../../js/shared/protocol.js';

async function stopLoopback(s, clients, trace) {
  try {
    const closes = [...clients].filter((ws) => ws.readyState !== 3).map((ws) => {
      const closed = waitClose(ws); ws.terminate(); return closed;
    });
    try { await deadline(Promise.all(closes), 5000, 'client teardown'); }
    finally { await deadline(s.app.stop('NX23 finally'), 10000, 'server teardown'); }
  } finally { trace.dispose(); trace.dispose(); }
}

test('NX23 netprobe lifecycle: actual owned protocol handles delayed server close', { timeout: 10000 }, async (t) => {
  const events = await replayOwnedProtocol();
  const client = events.findIndex((event) => event.event === 'client-close' && event.socket === 2);
  const server = events.findIndex((event) => event.event === 'server-close' && event.socket === 2);
  assert.ok(client >= 0 && server > client);
  assert.equal(events[client].open, 1, 'server accounting is deliberately still held at client close');
  assert.equal(events[server].open, 0);
  t.diagnostic('NX23_CONTROLLED_ORDER ' + JSON.stringify(events));
});

test('NX23 netprobe lifecycle: actual owned protocol also handles ordinary cleanup', { timeout: 10000 }, async () => {
  await replayOwnedProtocol({ schedule: 'normal' });
});

test('NX23 netprobe lifecycle: owned protocol rejects deliberately omitted cleanup', { timeout: 10000 }, async (t) => {
  await assert.rejects(replayOwnedProtocol({ omitCleanup: true }), (error) => {
    assert.match(error.message, /netprobe accounting deadline/);
    assert.match(error.message, /expected \{"open":0,"perIpKeys":0\}, last \{"open":1,"perIpKeys":1\}/);
    t.diagnostic('NX23_OMITTED_CLEANUP ' + error.message);
    return true;
  });
});

test('NX23 netprobe lifecycle: same-IP siblings, double close and slot reuse', async () => {
  const h = routeHarness();
  try {
    const siblings = Array.from({ length: PROBE.MAX_PER_IP }, () => h.open());
    assert.deepEqual(h.stats(), { open: PROBE.MAX_PER_IP, perIpKeys: 1 });
    assert.equal(h.guard('127.0.0.1').status, 429);
    const victim = siblings[0], timer = h.timers[0];
    victim.close(1000, 'reclaim');
    assert.deepEqual(h.stats(), { open: PROBE.MAX_PER_IP, perIpKeys: 1 }, 'requesting close does not decrement');
    assert.equal(timer.cancelCalls, 0);
    assert.equal(h.guard('127.0.0.1').status, 429, 'slot remains occupied until server delivery');
    h.deliver(victim);
    await waitProbeStats(h.app, { open: PROBE.MAX_PER_IP - 1, perIpKeys: 1 });
    assert.equal(timer.cancelCalls, 1);
    h.deliver(victim);
    assert.deepEqual(h.stats(), { open: PROBE.MAX_PER_IP - 1, perIpKeys: 1 });
    assert.equal(timer.cancelCalls, 1, 'second close neither decrements nor cancels twice');
    assert.equal(h.guard('127.0.0.1'), null);
    h.open();
    await waitProbeStats(h.app, { open: PROBE.MAX_PER_IP, perIpKeys: 1 });
    assert.equal(h.guard('127.0.0.1').status, 429);
    assert.ok(siblings.slice(1).every((conn) => !conn.closed), 'siblings stay open during reclaim');
  } finally { h.dispose(); }
  assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
  assert.equal(h.pendingTimers.size, 0);
  assert.ok(h.timers.every((timer) => timer.cancelCalls === 1));
});

test('NX23 netprobe lifecycle: lifetime close and late queued callbacks cannot revive a socket', () => {
  const h = routeHarness();
  try {
    const conn = h.open(), timer = h.timers[0];
    assert.equal(timer.ms, 60000, 'unchanged production lifetime');
    assert.equal(timer.ms, PROBE.MAX_LIFE_MS);
    h.fire(timer);
    assert.deepEqual(conn.closeCalls, [{ code: 1000, reason: 'probe: done' }]);
    assert.deepEqual(h.stats(), { open: 1, perIpKeys: 1 }, 'expiry requests close, accounting awaits delivery');
    assert.equal(timer.cancelCalls, 0);
    h.deliver(conn);
    assert.equal(timer.cancelCalls, 1);
    h.fire(timer); // Already queued before cancellation: transport has marked conn.closed.
    h.deliver(conn);
    assert.equal(conn.closeCalls.length, 1, 'late expiry does not close again');
    assert.equal(timer.cancelCalls, 1);
    assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
    const normal = h.open(), cancelled = h.timers[1];
    h.deliver(normal);
    h.fire(cancelled);
    assert.equal(normal.closeCalls.length, 0, 'queued callback after ordinary close is harmless too');
    assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
    assert.equal(h.pendingTimers.size, 0);
  } finally { h.dispose(); }
});

test('NX23 netprobe lifecycle: total guard uses distinct IPs without real sockets', () => {
  const h = routeHarness();
  try {
    assert.equal(PROBE.MAX_CONNS, 256);
    assert.equal(PROBE.MAX_PER_IP, 8);
    for (let i = 0; i < PROBE.MAX_CONNS; i++) h.open(`10.23.${Math.floor(i / 250)}.${i % 250 + 1}`);
    assert.deepEqual(h.stats(), { open: PROBE.MAX_CONNS, perIpKeys: PROBE.MAX_CONNS });
    assert.deepEqual(h.guard('192.0.2.1'), { status: 503, reason: 'probe busy' });
    assert.equal(h.guard('192.0.2.1', '/other'), null);
    assert.equal(h.timers.length, PROBE.MAX_CONNS, 'rejection creates no timer');
    h.deliver([...h.active][0]);
    assert.equal(h.guard('192.0.2.1'), null);
    h.open('192.0.2.1');
    assert.deepEqual(h.stats(), { open: PROBE.MAX_CONNS, perIpKeys: PROBE.MAX_CONNS });
  } finally { h.dispose(); }
  assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
  assert.equal(h.pendingTimers.size, 0);
  assert.ok(h.timers.every((timer) => timer.cancelCalls === 1));
});

test('NX23 netprobe lifecycle: real route retains the 64-ping limit and cancellation', () => {
  const h = routeHarness();
  try {
    const conn = h.open(), w = new Writer(64);
    assert.equal(PROBE.MAX_PINGS, 64);
    assert.equal(PROBE.MIN_GAP_MS, 80);
    for (let i = 0; i < PROBE.MAX_PINGS; i++) {
      h.advance(); h.route.message(conn, encodePing(w, i), true);
    }
    assert.equal(conn.sent.length, PROBE.MAX_PINGS);
    assert.equal(conn.closeCalls.length, 0);
    h.advance(); h.route.message(conn, encodePing(w, PROBE.MAX_PINGS), true);
    assert.deepEqual(conn.closeCalls, [{ code: 4006, reason: 'probe: limit' }]);
    assert.deepEqual(h.stats(), { open: 1, perIpKeys: 1 });
  } finally { h.dispose(); }
  assert.equal(h.pendingTimers.size, 0);
});

test('NX23 netprobe lifecycle: held server cleanup expires with both last stats, then release passes', { timeout: 3000 }, async (t) => {
  const h = routeHarness();
  try {
    const conn = h.open();
    conn.close(1000, 'held');
    const start = performance.now();
    await assert.rejects(waitProbeStats(h.app, { open: 0, perIpKeys: 0 }, { timeoutMs: 30 }), (error) => {
      assert.match(error.message, /deadline \(30ms\): expected \{"open":0,"perIpKeys":0\}, last \{"open":1,"perIpKeys":1\}/);
      t.diagnostic('NX23_HELD_DEADLINE ' + error.message);
      return true;
    });
    assert.ok(performance.now() - start >= 30, 'deadline uses elapsed monotonic time');
    assert.equal(h.pendingTimers.size, 1, 'cleanup has not run');
    assert.equal(h.timers[0].cancelCalls, 0);
    h.deliver(conn);
    await waitProbeStats(h.app, { open: 0, perIpKeys: 0 });
    assert.equal(h.pendingTimers.size, 0);
    assert.equal(h.timers[0].cancelCalls, 1);
  } finally { h.dispose(); }
});

for (const [kind, last] of [['no-decrement', { open: 1, perIpKeys: 0 }], ['ip-key-leak', { open: 0, perIpKeys: 1 }]]) {
  test(`NX23 netprobe lifecycle: barrier rejects ${kind} mutation of actual register`, { timeout: 3000 }, async (t) => {
    const h = routeHarness(await mutatedRegister(kind));
    try {
      const conn = h.open(); h.deliver(conn);
      assert.deepEqual(h.stats(), last);
      await assert.rejects(waitProbeStats(h.app, { open: 0, perIpKeys: 0 }, { timeoutMs: 30 }), (error) => {
        assert.ok(error.message.includes('last ' + JSON.stringify(last)));
        t.diagnostic(`NX23_MUTATION ${kind} ` + error.message);
        return true;
      });
      assert.equal(h.pendingTimers.size, 0, 'mutation does not hide an uncancelled timer');
    } finally { h.dispose(); }
  });
}

test('NX23 netprobe lifecycle: real loopback protocol, close/terminate, IP reclaim and idempotent shutdown', { timeout: 45000 }, async (t) => {
  const trace = traceLoopback();
  const s = await bootTestServer({}, { features: [['nx23/netprobe', trace]] });
  const clients = new Set();
  async function connect() {
    const ws = await openWs(s.ws + '/probe'); clients.add(ws);
    trace.observeClient(ws, [...trace.active].at(-1).id);
    return ws;
  }
  try {
    const w = new Writer(64);
    const ping = await connect();
    const pong = nextMessage(ping); ping.send(encodePing(w, 123));
    const reply = await pong;
    assert.equal(reply.op, S2C.PONG); assert.equal(reply.clientTime, 123);
    const normalClose = waitClose(ping); ping.close(1000, 'NX23 normal');
    assert.deepEqual(await normalClose, { code: 1000, reason: 'NX23 normal' });
    await waitProbeStats(s.app, { open: 0, perIpKeys: 0 });

    const policy = await connect();
    const policyClose = waitClose(policy); policy.send(encodeReady(w));
    const denied = await policyClose;
    assert.equal(denied.code, 1008); assert.equal(denied.reason, 'probe: PING only');
    await waitProbeStats(s.app, { open: 0, perIpKeys: 0 });

    const burst = await connect();
    const burstClose = waitClose(burst);
    for (let i = 0; i < 3; i++) burst.send(encodePing(w, i));
    const rate = await burstClose;
    assert.equal(rate.code, 4006); assert.equal(rate.reason, 'probe: too fast');
    await waitProbeStats(s.app, { open: 0, perIpKeys: 0 });

    const hard = await connect();
    const hardClose = waitClose(hard); hard.terminate();
    assert.equal((await hardClose).code, 1006);
    await waitProbeStats(s.app, { open: 0, perIpKeys: 0 });

    const siblings = [];
    for (let i = 0; i < PROBE.MAX_PER_IP; i++) siblings.push(await connect());
    await waitProbeStats(s.app, { open: PROBE.MAX_PER_IP, perIpKeys: 1 });
    const beforeReject = trace.timers.length;
    await assert.rejects(openWs(s.ws + '/probe'), (error) => error.status === 429);
    assert.equal(trace.timers.length, beforeReject, 'refused upgrade owns no lifetime timer');
    const reclaim = siblings.pop(), reclaimed = waitClose(reclaim);
    reclaim.close(1000, 'NX23 reclaim');
    assert.deepEqual(await reclaimed, { code: 1000, reason: 'NX23 reclaim' });
    await waitProbeStats(s.app, { open: PROBE.MAX_PER_IP - 1, perIpKeys: 1 });
    assert.ok(siblings.every((ws) => ws.readyState === 1));
    siblings.push(await connect());
    await waitProbeStats(s.app, { open: PROBE.MAX_PER_IP, perIpKeys: 1 });

    const shutdownCloses = siblings.map((ws) => waitClose(ws));
    const stopped = s.app.stop('NX23 shutdown');
    const stoppedAgain = s.app.stop('NX23 second stop');
    const [, closed] = await deadline(Promise.all([stopped, Promise.all(shutdownCloses)]), 10000, 'shutdown');
    assert.equal(stoppedAgain, stopped, 'existing stop API reuses its promise');
    for (const result of closed) { assert.equal(result.code, 1001); assert.equal(result.reason, 'shutdown'); }
    await waitProbeStats(s.app, { open: 0, perIpKeys: 0 });
    assert.equal(s.app.ws.connections, 0);
    assert.equal(s.app.timers.count, 0);
    assert.equal(trace.active.size, 0, 'no route-held live connection');
    assert.equal(trace.pendingTimers.size, 0, 'no owned socket timer');
    assert.equal(trace.listeners.size, 0, 'all owned client close listeners completed');
    assert.ok(trace.timers.every((timer) => timer.cancelCalls === 1));
    t.diagnostic('NX23_LOOPBACK ' + JSON.stringify({ transport: s.app.ws.kind, events: trace.events,
      final: s.app.get('netprobe').stats(), timers: trace.pendingTimers.size, listeners: trace.listeners.size }));
  } finally { await stopLoopback(s, clients, trace); }
});

test('NX23 netprobe lifecycle: failed assertion still cleans real loopback resources', { timeout: 30000 }, async (t) => {
  const trace = traceLoopback();
  const s = await bootTestServer({}, { features: [['nx23/netprobe', trace]] });
  const clients = new Set();
  try {
    await assert.rejects(async () => {
      try {
        const ws = await openWs(s.ws + '/probe'); clients.add(ws);
        trace.observeClient(ws, [...trace.active].at(-1).id);
        await waitProbeStats(s.app, { open: 1, perIpKeys: 1 });
        assert.fail('NX23 controlled assertion before teardown');
      } finally { await stopLoopback(s, clients, trace); }
    }, { message: 'NX23 controlled assertion before teardown' });
    assert.deepEqual(s.app.get('netprobe').stats(), { open: 0, perIpKeys: 0 });
    assert.equal(s.app.ws.connections, 0);
    assert.equal(s.app.timers.count, 0);
    assert.equal(trace.active.size, 0);
    assert.equal(trace.pendingTimers.size, 0);
    assert.equal(trace.listeners.size, 0);
    assert.equal(trace.timers[0].cancelCalls, 1);
    t.diagnostic('NX23_FAILED_ASSERTION_CLEANUP stats={"open":0,"perIpKeys":0} timers=0 listeners=0');
  } finally { await stopLoopback(s, clients, trace); }
});
