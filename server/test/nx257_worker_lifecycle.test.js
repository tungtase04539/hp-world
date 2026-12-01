import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import WebSocket from 'ws';
import { loadUws, createTransport } from '../src/net/transport.js';
import * as workerModule from '../src/net/workers.js';
import { Writer, encodePing, encodePong, decodeC2S, decodeS2C } from '../../js/shared/codec.js';
import { C2S, S2C } from '../../js/shared/protocol.js';
import { fakeWorkers, useLoaderWorker, trackTimers, deferred, turn, until, ownedChild } from './fixtures/nx257/fake_worker.mjs';

let createWorkerTransport = workerModule.createWorkerTransport;
if (createWorkerTransport.length < 3 && !process.argv.includes('--nx257-native-child')) {
  const fixture = new URL('./fixtures/nx257/fake_worker.mjs', import.meta.url).href;
  const replacement = 'data:text/javascript,' + encodeURIComponent(`export { WorkerForLoader as Worker } from ${JSON.stringify(fixture)};`);
  const hook = registerHooks({ resolve(specifier, context, next) {
    return specifier === 'node:worker_threads' ? { url: replacement, shortCircuit: true } : next(specifier, context);
  } });
  try { ({ createWorkerTransport } = await import('../src/net/workers.js?nx257-unchanged')); }
  finally { hook.deregister(); }
}

async function scenario(t, config, body) {
  const timers = trackTimers(), h = fakeWorkers(config);
  useLoaderWorker(h.WorkerCtor);
  let transport;
  const record = phase => t.diagnostic(JSON.stringify({ phase, ...h.snapshot(timers) }));
  record('initial');
  const start = (workers = 2, extra = {}) => createWorkerTransport(h.uWS,
    { workers, log: h.log, ...extra }, { WorkerCtor: h.WorkerCtor });
  const admitted = value => { transport = value; return value; };
  const empty = () => {
    record('remaining');
    assert.deepEqual(h.snapshot(timers), { workers: h.workers.length, live: 0, descriptors: 0, timers: 0, http: 0 },
      'all owned worker, descriptor, timer and HTTP resources must be zero');
  };
  try { await body({ h, timers, start, admitted, record, empty }); }
  finally { try { await h.dispose(transport); } finally { timers.restore(); } }
}

function observeFailure(promise) {
  return promise.then(value => ({ value }), error => ({ error }));
}

async function observeLink(transport, worker, h) {
  let link;
  transport.route('/play', { open(conn) { link = conn.link; h.observedLinks.add(link); } });
  const { RING, C, SAB_IN, ringViews, ringWrite } = workerModule;
  const sab = worker.workerData.sab, ctrl = new Int32Array(sab, 0, 16);
  assert.ok(ringWrite(ringViews(sab, SAB_IN, RING.IN_BYTES), ctrl, C.IN_HEAD, C.IN_TAIL, 1,
    workerModule.IN_KIND.OPEN, Buffer.from('/play\u0000127.0.0.1\u0000\u00000')));
  Atomics.add(ctrl, C.IN_WAKE, 1); Atomics.notify(ctrl, C.IN_WAKE, 1);
  await until(() => !!link, 'fake worker OPEN must reach the unchanged Conn API');
  return link;
}

async function nativeSmoke() {
  assert.ok(loadUws(), 'native uWS is required');
  const transport = await createTransport({ kind: 'uws', workers: 2 });
  let ws;
  try {
    assert.equal(transport.workers, 2);
    transport.onHttp((req, res) => res.send(200, { 'content-type': 'application/json' },
      JSON.stringify({ ok: true, workers: transport.workers, method: req.method, body: 'native' })));
    transport.route('/play', { message(conn, bytes) {
      const message = decodeC2S(bytes);
      assert.equal(message.op, C2S.PING);
      conn.send(encodePong(new Writer(64), message.clientTime, 1));
    } });
    const port = await transport.listen('127.0.0.1', 0);
    const res = await fetch(`http://127.0.0.1:${port}/healthz`, { signal: AbortSignal.timeout(5000) });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, workers: 2, method: 'GET', body: 'native' });
    ws = new WebSocket(`ws://127.0.0.1:${port}/play`, { handshakeTimeout: 5000 });
    await once(ws, 'open');
    const pong = once(ws, 'message', { signal: AbortSignal.timeout(5000) });
    ws.send(encodePing(new Writer(64), 257));
    const message = decodeS2C((await pong)[0]);
    assert.equal(message.op, S2C.PONG); assert.equal(message.clientTime, 257);
    const closed = once(ws, 'close', { signal: AbortSignal.timeout(5000) });
    const first = transport.close(), second = transport.close();
    assert.strictEqual(first, second, 'native double-close preserves promise identity');
    await first; await closed;
    assert.equal(transport.workers, 0);
    assert.equal(transport.connections, 0);
    await turn();
    const ports = process.getActiveResourcesInfo().filter(type => type === 'MessagePort').length;
    assert.equal(ports, 0, 'native worker MessagePorts must all be joined');
    console.log(JSON.stringify({ native: true, bootWorkers: 2, http: true, ping: true,
      closeSamePromise: true, joinedWorkers: 2, remainingWorkers: transport.workers, messagePorts: ports }));
  } finally {
    ws?.terminate();
    await transport.close();
  }
}

if (process.argv.includes('--nx257-native-child')) {
  await nativeSmoke();
} else {
  test('NX257 startup second-worker failure joins every worker and removes the first descriptor before rejection', async t => {
    await scenario(t, { plans: [{ ignoreStop: true }, { start: 'exit' }] }, async ({ h, timers, start, record, empty }) => {
      const result = observeFailure(start());
      await until(() => h.workers.length >= 2, 'both initial fake workers must start');
      record('failure');
      await turn();
      timers.fire(2000);
      const { error } = await result;
      assert.match(error?.message || '', /worker 1 exited \(23\)/);
      record('rejected');
      assert.equal(h.workers.filter(w => !w.exited).length, 0,
        'startup rejection must join every spawned worker');
      assert.ok(h.workers.every(w => !w.terminateCalls || w.terminateDone), 'startup must await termination promises');
      assert.deepEqual(h.removed, [1], 'startup rejection must remove the first admitted descriptor once');
      assert.equal(h.workers.length, 2, 'failed startup must never respawn');
      assert.equal(h.closed, 1, 'failed startup must close the acceptor');
      empty();
    });
  });

  test('NX257 worker death aborts an awaiting HTTP handler exactly once before stale send', async t => {
    await scenario(t, {}, async ({ h, start, admitted, record, empty }) => {
      const transport = admitted(await start(1));
      const worker = h.workers[0], link = await observeLink(transport, worker, h);
      const release = deferred(); let response, lateSend, calls = 0;
      transport.onHttp(async (_req, res) => { response = res; res.onAborted(() => { calls++; });
        await release.promise; lateSend = res.send(200, {}, 'late'); });
      worker.message({ t: 'http', id: 1, method: 'GET', path: '/healthz' });
      await turn();
      assert.equal(link.httpById.size, 1); record('awaiting HTTP');
      try {
        worker.finishExit(1);
        assert.equal(response.aborted, true, 'worker death must mark the awaiting HTTP response aborted');
        assert.equal(calls, 1);
        worker.message({ t: 'habort', id: 1 });
        assert.equal(calls, 1, 'habort racing exit must not double-abort');
        release.resolve(); await turn();
        assert.equal(lateSend, false, 'stale HTTP send must fail');
        assert.equal(worker.posts.filter(m => m.t === 'res').length, 0);
      } finally { release.resolve(); }
      await transport.close(); empty();
    });
  });

  test('NX257 descriptor-add failure retains its cause and cleanup diagnostics', async t => {
    const cause = new Error('injected descriptor add failure'), removeError = new Error('injected remove failure'),
      closeError = new Error('injected acceptor close failure');
    await scenario(t, { addErrorAt: 2, addError: cause, removeError, closeError }, async ({ h, start, record, empty }) => {
      const { error } = await observeFailure(start());
      assert.strictEqual(error, cause, 'cleanup must preserve the original descriptor-add failure');
      record('rejected');
      assert.deepEqual(h.removed, [1], 'only successfully added descriptors may be removed');
      assert.ok(error.cleanupErrors?.includes(removeError), 'descriptor cleanup failure must be retained');
      assert.ok(error.cleanupErrors?.includes(closeError), 'acceptor cleanup failure must be retained');
      assert.equal(h.closed, 1); assert.equal(h.workers.length, 2); empty();
    });
  });

  test('NX257 startup ready timeout cancels deadlines and joins a non-cooperating worker', async t => {
    await scenario(t, { plans: [{}, { start: 'manual', ignoreStop: true }] }, async ({ h, timers, start, record, empty }) => {
      const result = observeFailure(start());
      await until(() => h.workers.length === 2, 'second worker must be awaiting readiness');
      record('awaiting ready');
      // Fire the actual production deadline callback, without changing its duration.
      while (timers.fire(20000)) await turn();
      await turn(); timers.fire(2000);
      const { error } = await result;
      assert.match(error?.message || '', /worker 1 did not become ready/);
      assert.ok(h.workers[1].terminateDone, 'timeout rejection must await forced termination');
      assert.deepEqual(h.removed, [1]); assert.equal(h.workers.length, 2); empty();
    });
  });

  test('NX257 a fatal message during startup cleanup is retained without replacing the readiness failure', async t => {
    await scenario(t, { plans: [{ stopFatal: 'injected stop failure' }, { start: 'exit' }] }, async ({ h, start, empty }) => {
      const { error } = await observeFailure(start());
      assert.match(error?.message || '', /worker 1 exited \(23\)/);
      assert.ok(error.cleanupErrors?.some(err => err.message === 'worker 0: injected stop failure'),
        'cleanup fatal must be retained without replacing readiness failure');
      assert.deepEqual(h.removed, [1]); assert.equal(h.workers.length, 2); empty();
    });
  });

  test('NX257 early error and constructor failure stop prior workers without respawning', async t => {
    for (const failure of ['error', 'constructor']) {
      const cause = new Error(`injected ${failure} failure`);
      await scenario(t, { plans: [{}, failure === 'error' ? { start: 'error', error: cause } : { constructError: cause }] },
        async ({ h, start, empty }) => {
          const { error } = await observeFailure(start());
          assert.strictEqual(error, cause, 'startup must preserve the original worker error');
          assert.deepEqual(h.removed, [1]); assert.equal(h.closed, 1); empty();
        });
    }
  });

  test('NX257 exit during descriptor admission rejects startup and removes the descriptor once', async t => {
    await scenario(t, { duringAdd: worker => worker.finishExit(26) }, async ({ h, start, empty }) => {
      const { error } = await observeFailure(start(1));
      assert.match(error?.message || '', /worker 0 exited \(26\)/);
      assert.deepEqual(h.removed, [1]); assert.equal(h.workers.length, 1); empty();
    });
  });

  test('NX257 close joins a respawn awaiting ready and preserves double-close identity', async t => {
    for (const lateReady of [false, true]) {
      await scenario(t, { plans: [{}, { start: 'manual', ignoreStop: true }] }, async ({ h, timers, start, admitted, record, empty }) => {
        const transport = admitted(await start(1));
        h.workers[0].finishExit(27);
        await until(() => h.workers.length === 2, 'crash must start a replacement');
        assert.equal(transport.workers, 0, 'health counts admitted live workers only'); record('respawning');
        const first = transport.close(), second = transport.close();
        assert.strictEqual(first, second, 'double-close must return the same closePromise');
        await turn(); if (lateReady) h.workers[1].ready(); await turn();
        timers.fire(10); await turn(); timers.fire(2000);
        await first;
        assert.ok(h.workers[1].terminateDone, 'close must await the in-flight respawn termination');
        assert.deepEqual(h.added, [1], 'a late ready after close must never be admitted');
        assert.equal(transport.workers, 0); assert.equal(h.workers.length, 2); empty();
      });
    }
  });

  test('NX257 successful readiness cancels deadlines; shutdown cancels queued FREE retries', async t => {
    await scenario(t, {}, async ({ h, timers, start, admitted, empty, record }) => {
      const transport = admitted(await start(1)), worker = h.workers[0];
      assert.equal(timers.active.size, 0, 'successful readiness must cancel its deadline');
      const link = await observeLink(transport, worker, h), conn = [...link.conns.values()][0];
      const { C, RING } = workerModule;
      Atomics.store(link.ctrl, C.OUT_HEAD, RING.OUT_BYTES - RING.HEADER);
      Atomics.store(link.ctrl, C.OUT_TAIL, 0);
      link.free(conn);
      assert.equal(link.pendingFree.length, 1); assert.equal(timers.active.size, 1); record('queued FREE');
      const closing = transport.close(); timers.fire(10); await closing;
      assert.equal(link.pendingFree.length, 0, 'shutdown must discard dead-worker FREE retries'); empty();
    });
  });

  test('NX257 HTTP abort callbacks tolerate exceptions, reentrancy, duplicates and late registration', async t => {
    for (const firstEvent of ['habort', 'exit', 'close']) {
      await scenario(t, {}, async ({ h, start, admitted, record, empty }) => {
        const transport = admitted(await start(1)), worker = h.workers[0];
        const link = await observeLink(transport, worker, h);
        const responses = [], calls = []; let racingSend, reentrantClose;
        transport.onHttp((_req, res) => { responses.push(res); });
        for (let id = 1; id <= 3; id++) worker.message({ t: 'http', id, method: 'GET', path: '/healthz' });
        await turn();
        const [pending, other, sent] = responses;
        pending.onAborted(() => { calls.push('throw'); throw new Error('injected abort callback failure'); });
        pending.onAborted(() => {
          calls.push('reenter'); pending.onAborted(() => calls.push('nested'));
          worker.message({ t: 'habort', id: 1 });
          racingSend = other.send(200, {}, 'racing send');
          if (firstEvent === 'close') reentrantClose = transport.close();
        });
        const duplicate = () => calls.push('duplicate');
        pending.onAborted(duplicate); pending.onAborted(duplicate);
        other.onAborted(() => calls.push('other'));
        sent.onAborted(() => calls.push('sent'));
        assert.equal(sent.send(200, {}, 'sent'), true);
        record('before abort');
        if (firstEvent === 'habort') worker.message({ t: 'habort', id: 1 });
        else if (firstEvent === 'exit') worker.finishExit(28);
        else await transport.close();
        assert.equal(pending.aborted, true);
        assert.equal(racingSend, firstEvent === 'habort', 'drop must abort all HTTP state before callbacks');
        if (firstEvent === 'close') assert.strictEqual(reentrantClose, transport.close(), 'abort reentrancy must reuse closePromise');
        pending.onAborted(() => calls.push('late'));
        assert.equal(pending.send(200, {}, 'late'), false);
        worker.message({ t: 'habort', id: 1 }); worker.message({ t: 'habort', id: 3 });
        assert.deepEqual(calls.filter(value => value !== 'other'), ['throw', 'reenter', 'nested', 'duplicate', 'duplicate', 'late']);
        assert.equal(sent.aborted, false); assert.equal(sent.sent, true);
        assert.equal(h.errors.filter(entry => entry.err?.message === 'injected abort callback failure').length, 1);
        await transport.close();
        assert.equal(link.httpById.size, 0);
        assert.equal(calls.filter(value => value === 'other').length, firstEvent === 'habort' ? 0 : 1);
        empty();
      });
    }
  });

  test('NX257 an admitted worker exiting while another awaits ready fails the whole startup', async t => {
    await scenario(t, { plans: [{}, { start: 'manual' }] }, async ({ h, start, record, empty }) => {
      let result;
      observeFailure(start()).then(value => { result = value; });
      await until(() => h.workers.length === 2, 'second worker must be awaiting ready');
      record('partially admitted');
      h.workers[0].finishExit(29);
      for (let i = 0; i < 20 && !result; i++) await turn();
      assert.ok(result?.error, 'startup must reject when an admitted worker dies while another awaits ready');
      const { error } = result;
      assert.match(error?.message || '', /worker 0 exited \(29\)/);
      assert.deepEqual(h.removed, [1]); assert.equal(h.workers.length, 2); empty();
    });
  });

  test('NX257 HTTP abort and worker exit during the shutdown flush reject stale messages and sends', async t => {
    for (const event of ['habort', 'exit']) {
      await scenario(t, {}, async ({ h, timers, start, admitted, empty }) => {
        const transport = admitted(await start(1)), worker = h.workers[0];
        const link = await observeLink(transport, worker, h);
        let response, calls = 0;
        transport.onHttp((_req, res) => { response = res; res.onAborted(() => { calls++; }); });
        worker.message({ t: 'http', id: 1, method: 'GET', path: '/healthz' }); await turn();
        const closing = transport.close(); await turn();
        if (event === 'habort') worker.message({ t: 'habort', id: 1 }); else worker.finishExit(30);
        assert.equal(response.aborted, true, 'shutdown flush must still process HTTP abort or exit');
        assert.equal(calls, 1); assert.equal(response.send(200, {}, 'late'), false);
        worker.message({ t: 'http', id: 2, method: 'GET', path: '/healthz' });
        assert.equal(link.httpById.size, 0, 'shutdown must reject stale HTTP messages');
        timers.fire(10); await closing; empty();
      });
    }
  });

  test('NX257 real native two-worker HTTP/PING/shutdown child exits cleanly with every worker joined', { timeout: 125000 }, async t => {
    const result = await ownedChild(spawn, process.execPath, [fileURLToPath(import.meta.url), '--nx257-native-child'], 120000);
    t.diagnostic(JSON.stringify(result));
    assert.equal(result.expired, false, 'required native smoke must finish before its deadline');
    assert.equal(result.signal, null, result.stderr);
    assert.equal(result.code, 0, 'native smoke must exit 0, never abort 134: ' + result.stderr);
    assert.deepEqual(JSON.parse(result.stdout.trim()), { native: true, bootWorkers: 2, http: true, ping: true,
      closeSamePromise: true, joinedWorkers: 2, remainingWorkers: 0, messagePorts: 0 });
  });
}
