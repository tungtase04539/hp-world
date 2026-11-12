import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { EventEmitter } from 'node:events';
import { createHash } from 'node:crypto';
import { createTransport, loadUws, DEFAULT_LIMITS } from '../src/net/transport.js';
import { createRouter } from '../src/http/router.js';
import { API_ERR } from '../../js/shared/protocol.js';
import { fakeUwsTransport, drainMicrotasks, observe } from './fixtures/nx256/uws_fixture.mjs';

test('uWS partial-chunk abort settles the observed body promise', async () => {
  const { transport, request } = await fakeUwsTransport();
  try {
    let bodyPromise, outcome, response;
    let aborts = 0;
    transport.onHttp((req, res) => {
      bodyPromise = req.body();
      outcome = observe(bodyPromise);
      response = res;
      res.onAborted(() => { aborts++; });
      assert.equal(req.body(), bodyPromise);
    });
    const raw = request();
    await drainMicrotasks();
    raw.data(new Uint8Array([1, 2, 3]).buffer);
    assert.equal(outcome.state, 'pending');
    raw.abort();
    await drainMicrotasks();
    assert.equal(outcome.state, 'rejected', 'partial-chunk abort must settle the already-observed body promise');
    assert.equal(outcome.error.code, 'http_body_aborted');
    assert.equal(aborts, 1);
    assert.equal(response.aborted, true);
    assert.equal(response.send(200, {}, 'late'), false);
  } finally {
    await transport.close();
  }
});

function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
}

async function bounded(promise, label, ms = 5000) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

const turn = () => new Promise(resolve => setImmediate(resolve));
const bytes = values => new Uint8Array(values).buffer;
const hash = value => createHash('sha256').update(value).digest('hex');

async function inspectedUws(run, opts = {}) {
  let ownership;
  const fixture = await fakeUwsTransport(opts, view => { ownership = view; });
  let req, res;
  fixture.transport.onHttp((request, response) => { req = request; res = response; });
  try {
    const raw = fixture.request();
    await drainMicrotasks();
    await run({ raw, req, res, ownership });
  } finally {
    await fixture.transport.close();
  }
}

test('uWS abort releases copied chunks and ignores duplicate abort/data/end', async () => {
  await inspectedUws(async ({ raw, req, res, ownership }) => {
    const body = req.body(), outcome = observe(body);
    let aborts = 0, settlements = 0;
    res.onAborted(() => { aborts++; });
    body.then(() => { settlements++; }, () => { settlements++; });
    raw.data(bytes([10, 11, 12]));
    assert.equal(ownership.retainedChunks, 1);
    assert.equal(ownership.retainedBytes, 3);
    raw.abort();
    assert.equal(ownership.retainedChunks, 0, 'abort releases the owned chunk array synchronously');
    assert.equal(ownership.retainedBytes, 0);
    await drainMicrotasks();
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error.code, 'http_body_aborted');
    const error = outcome.error;
    raw.abort();
    raw.data(bytes([99]), true);
    raw.data(bytes([]), true);
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.error, error);
    assert.equal(ownership.retainedChunks, 0);
    assert.equal(ownership.retainedBytes, 0);
    assert.equal(settlements, 1);
    assert.equal(aborts, 1);
    assert.equal(res.send(200, {}, 'late'), false);
    assert.equal(raw.ends.length, 0);
  });
});

test('uWS overflow releases earlier chunks immediately and survives a later abort', async () => {
  await inspectedUws(async ({ raw, req, res, ownership }) => {
    const body = req.body(), outcome = observe(body);
    raw.data(bytes([1, 2]));
    assert.equal(ownership.retainedChunks, 1);
    raw.data(bytes([3, 4, 5]), true);
    assert.equal(ownership.retainedChunks, 0, 'overflow releases earlier copied chunks before abort');
    assert.equal(ownership.retainedBytes, 0);
    await drainMicrotasks();
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error.status, 413);
    const error = outcome.error;
    assert.equal(res.aborted, false);
    raw.abort(); raw.abort();
    raw.data(bytes([1]), true);
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.error, error, 'abort cannot replace the overflow error');
    assert.equal(ownership.retainedChunks, 0);
  }, { limits: { bodyLimit: 4 } });
});

test('uWS completion copies reused/detached buffers and remains fulfilled after abort/end', async () => {
  await inspectedUws(async ({ raw, req, res, ownership }) => {
    const body = req.body(), outcome = observe(body);
    const reused = new Uint8Array([1, 2, 3]);
    raw.data(reused.buffer);
    reused.set([4, 5, 6]);
    raw.data(reused.buffer, true);
    const detached = reused.buffer;
    structuredClone(detached, { transfer: [detached] });
    assert.equal(detached.byteLength, 0);
    assert.equal(ownership.retainedChunks, 0, 'completion releases the copied chunk list');
    assert.equal(ownership.retainedBytes, 0);
    await drainMicrotasks();
    assert.equal(outcome.state, 'fulfilled');
    assert.deepEqual(outcome.value, Buffer.from([1, 2, 3, 4, 5, 6]));
    const value = outcome.value;
    let aborts = 0;
    res.onAborted(() => { aborts++; });
    raw.abort(); raw.abort();
    raw.data(detached, true);
    raw.data(bytes([9]), true);
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.state, 'fulfilled');
    assert.equal(outcome.value, value);
    assert.equal(ownership.retainedChunks, 0);
    assert.equal(aborts, 1);
  });
});

test('uWS early abort rejects a later body() and isolates throwing/late registrations', async () => {
  const errors = [];
  const { transport, request } = await fakeUwsTransport({ log: { error: (...args) => errors.push(args) } });
  try {
    let req, res;
    const calls = [];
    transport.onHttp((request, response) => { req = request; res = response; });
    const raw = request();
    raw.data(bytes([1]));
    raw.abort(); raw.abort();
    await drainMicrotasks();
    assert.equal(res.aborted, true);
    const repeated = () => { calls.push('repeat'); };
    res.onAborted(() => { calls.push('throw'); throw new Error('fixture callback'); });
    res.onAborted(repeated);
    res.onAborted(repeated);
    assert.deepEqual(calls, ['throw', 'repeat', 'repeat'], 'late registrations run immediately, once each');
    const body = req.body(), outcome = observe(body);
    assert.equal(req.body(), body);
    await drainMicrotasks();
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error.code, 'http_body_aborted');
    raw.data(bytes([2]), true); raw.abort();
    assert.deepEqual(calls, ['throw', 'repeat', 'repeat']);
    assert.equal(errors.length, 1);
    assert.equal(res.send(200, {}, 'late'), false);
  } finally {
    await transport.close();
  }
});

test('uWS one throwing abort callback cannot prevent other registrations', async () => {
  const errors = [];
  await inspectedUws(async ({ raw, res }) => {
    const calls = [];
    const repeated = () => { calls.push('repeat'); };
    res.onAborted(() => { calls.push('throw'); throw new Error('fixture callback'); });
    res.onAborted(repeated); res.onAborted(repeated);
    raw.abort(); raw.abort();
    res.onAborted(() => { calls.push('late'); });
    assert.deepEqual(calls, ['throw', 'repeat', 'repeat', 'late']);
    assert.equal(errors.length, 1);
  }, { log: { error: (...args) => errors.push(args) } });
});

test('uWS ignored body rejections are handled for abort and overflow', async () => {
  const unhandled = [];
  const listener = error => unhandled.push(error);
  process.on('unhandledRejection', listener);
  const { transport, request } = await fakeUwsTransport({ limits: { bodyLimit: 4 } });
  try {
    transport.onHttp(() => {});
    const aborted = request();
    aborted.data(bytes([1])); aborted.abort();
    const overflow = request();
    overflow.data(bytes([1, 2])); overflow.data(bytes([3, 4, 5])); overflow.abort();
    await drainMicrotasks();
    await turn();
    assert.deepEqual(unhandled, []);
  } finally {
    process.off('unhandledRejection', listener);
    await transport.close();
  }
});

for (const method of ['GET', 'HEAD', 'OPTIONS']) {
  test(`uWS ${method} keeps the same empty body promise across an early abort`, async () => {
    const { transport, request } = await fakeUwsTransport();
    try {
      let req;
      transport.onHttp(request => { req = request; });
      const raw = request({ method });
      assert.equal(raw.dataCallback, undefined);
      raw.abort();
      await drainMicrotasks();
      const body = req.body();
      assert.equal(req.body(), body);
      assert.deepEqual(await body, Buffer.alloc(0));
    } finally {
      await transport.close();
    }
  });
}

// Capture the real node:http server created by the fallback; restore the factory
// before any request is driven. No adapter code is duplicated in these fixtures.
async function nodeTransport() {
  const createServer = http.createServer;
  let server;
  try {
    http.createServer = (...args) => (server = createServer(...args));
    const transport = await createTransport({ kind: 'ws', workers: 0 });
    return { transport, server };
  } finally {
    http.createServer = createServer;
  }
}

async function fakeNodeRequest(run, { method = 'POST' } = {}) {
  const { transport, server } = await nodeTransport();
  const rawReq = Object.assign(new EventEmitter(), {
    url: '/upload', method, headers: {}, socket: { remoteAddress: '127.0.0.1' },
    complete: false, destroyed: false, aborted: false, resume() { this.resumed = true; },
  });
  const rawRes = Object.assign(new EventEmitter(), {
    writableFinished: false,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(data) { this.data = data; },
  });
  let req, res;
  transport.onHttp((request, response) => { req = request; res = response; });
  try {
    server.emit('request', rawReq, rawRes);
    await drainMicrotasks();
    await run({ rawReq, rawRes, req, res });
  } finally {
    rawReq.emit('close'); rawRes.emit('close');
    await transport.close();
  }
}

function assertNodeListenersReleased(req, res) {
  for (const event of ['data', 'end', 'aborted', 'error', 'close']) {
    assert.equal(req.listenerCount(event), 0, `request ${event} listener released`);
  }
  for (const event of ['close', 'finish']) {
    assert.equal(res.listenerCount(event), 0, `response ${event} listener released`);
  }
}

test('ws request abort settles once, isolates callbacks and cleans listeners after ECONNRESET', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req, res }) => {
    const body = req.body(), outcome = observe(body), calls = [];
    const repeated = () => calls.push('repeat');
    res.onAborted(() => { calls.push('throw'); throw new Error('fixture callback'); });
    res.onAborted(repeated); res.onAborted(repeated);
    rawReq.emit('data', Buffer.from([1, 2]));
    rawReq.aborted = rawReq.destroyed = true;
    rawReq.emit('aborted');
    assert.equal(rawReq.listenerCount('data'), 0);
    assert.equal(rawReq.listenerCount('end'), 0);
    rawReq.emit('error', Object.assign(new Error('reset'), { code: 'ECONNRESET' }));
    rawReq.emit('close'); rawRes.emit('close');
    await drainMicrotasks();
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error.code, 'http_body_aborted');
    const error = outcome.error;
    rawReq.emit('aborted'); rawReq.emit('end'); rawReq.emit('data', Buffer.from([9]));
    rawRes.emit('close');
    res.onAborted(() => calls.push('late'));
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.error, error);
    assert.deepEqual(calls, ['throw', 'repeat', 'repeat', 'late']);
    assert.equal(res.send(200, {}, 'late'), false);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

test('ws early abort before body() is handled and a later read cannot attach listeners', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req, res }) => {
    rawReq.aborted = rawReq.destroyed = true;
    rawReq.emit('aborted');
    rawReq.emit('error', new Error('reset'));
    rawReq.emit('close'); rawRes.emit('close');
    await turn();
    let aborts = 0;
    res.onAborted(() => { aborts++; });
    const body = req.body(), outcome = observe(body);
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error.code, 'http_body_aborted');
    assert.equal(aborts, 1);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

test('ws completed body survives response abort and removes body listeners', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req, res }) => {
    const body = req.body(), outcome = observe(body);
    rawReq.emit('data', Buffer.from([1, 2, 3]));
    rawReq.complete = true;
    rawReq.emit('end'); rawReq.emit('close');
    assert.equal(rawReq.listenerCount('data'), 0);
    assert.equal(rawReq.listenerCount('end'), 0);
    rawRes.emit('close'); rawRes.emit('close');
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.state, 'fulfilled');
    assert.deepEqual(outcome.value, Buffer.from([1, 2, 3]));
    assert.equal(res.aborted, true);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

test('ws sent but unfinished response close is an abort', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req, res }) => {
    const outcome = observe(req.body());
    let aborts = 0;
    res.onAborted(() => { aborts++; });
    assert.equal(res.send(200, {}, 'queued'), true);
    assert.equal(res.sent, true);
    rawRes.emit('close'); rawRes.emit('close');
    rawReq.emit('error', new Error('reset'));
    rawReq.emit('close');
    await drainMicrotasks();
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error.code, 'http_body_aborted');
    assert.equal(aborts, 1);
    assert.equal(res.aborted, true);
    assert.equal(res.send(200, {}, 'late'), false);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

test('ws successfully finished response close is not an abort', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req, res }) => {
    let aborts = 0;
    res.onAborted(() => { aborts++; });
    const body = req.body();
    rawReq.emit('data', Buffer.from([1]));
    rawReq.complete = true;
    rawReq.emit('end'); rawReq.emit('close');
    assert.equal(res.send(200, {}, 'ok'), true);
    rawRes.writableFinished = true;
    rawRes.emit('finish'); rawRes.emit('close');
    assert.deepEqual(await body, Buffer.from([1]));
    assert.equal(res.aborted, false);
    assert.equal(aborts, 0);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

test('ws early successful response cleans an unfinished body without a response abort', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req, res }) => {
    const body = req.body(), outcome = observe(body);
    let aborts = 0;
    res.onAborted(() => { aborts++; });
    rawReq.emit('data', Buffer.from([1]));
    assert.equal(res.send(200, {}, 'ok'), true);
    rawRes.writableFinished = true;
    rawRes.emit('finish'); rawRes.emit('close');
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error.code, 'http_body_aborted');
    assert.equal(res.aborted, false);
    assert.equal(aborts, 0);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

test('ws overflow stays 413 after abort and releases data/end listeners while draining', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req, res }) => {
    const body = req.body(), outcome = observe(body);
    rawReq.emit('data', Buffer.alloc(DEFAULT_LIMITS.bodyLimit));
    rawReq.emit('data', Buffer.from([1]));
    assert.equal(rawReq.resumed, true);
    assert.equal(rawReq.listenerCount('data'), 0);
    assert.equal(rawReq.listenerCount('end'), 0);
    await drainMicrotasks();
    assert.equal(outcome.error.status, 413);
    const error = outcome.error;
    assert.equal(res.send(413, { 'content-type': 'application/json' }, '{}'), true);
    assert.equal(rawRes.headers.connection, 'close');
    rawReq.aborted = rawReq.destroyed = true;
    rawReq.emit('aborted'); rawReq.emit('error', new Error('reset'));
    rawReq.emit('close'); rawRes.emit('close');
    assert.equal(outcome.error, error);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

test('ws ordinary body errors release listeners and preserve the original error', async () => {
  await fakeNodeRequest(async ({ rawReq, rawRes, req }) => {
    const body = req.body(), outcome = observe(body), error = new Error('fixture read error');
    rawReq.emit('data', Buffer.from([1]));
    rawReq.emit('error', error);
    assert.equal(rawReq.listenerCount('data'), 0);
    assert.equal(rawReq.listenerCount('end'), 0);
    rawReq.complete = true;
    rawReq.emit('close'); rawRes.writableFinished = true;
    rawRes.emit('finish'); rawRes.emit('close');
    await drainMicrotasks();
    assert.equal(req.body(), body);
    assert.equal(outcome.state, 'rejected');
    assert.equal(outcome.error, error);
    assertNodeListenersReleased(rawReq, rawRes);
  });
});

for (const method of ['GET', 'HEAD', 'OPTIONS']) {
  test(`ws ${method} keeps its empty body promise after abort without body listeners`, async () => {
    await fakeNodeRequest(async ({ rawReq, rawRes, req }) => {
      const body = req.body();
      rawReq.aborted = rawReq.destroyed = true;
      rawReq.emit('aborted'); rawReq.emit('error', new Error('reset'));
      rawReq.emit('close'); rawRes.emit('close');
      assert.equal(req.body(), body);
      assert.deepEqual(await body, Buffer.alloc(0));
      assertNodeListenersReleased(rawReq, rawRes);
    }, { method });
  });
}

const requestEvents = ['data', 'end', 'aborted', 'error', 'close'];
const responseEvents = ['close', 'finish'];
const listeners = (emitter, events) => new Map(events.map(event => [event, emitter.rawListeners(event)]));
const addedListeners = (emitter, before) => new Map([...before].map(([event, previous]) =>
  [event, emitter.rawListeners(event).filter(fn => !previous.includes(fn))]));

async function withLoopback(kind, handler, run) {
  const clients = new Set(), clientCloses = [], requests = [], errors = [];
  let transport, port;
  const track = socket => {
    if (clients.has(socket)) return;
    clients.add(socket);
    socket.on('error', () => {}); // upload-abort clients deliberately reset their sockets
    clientCloses.push(new Promise(resolve => socket.once('close', () => { clients.delete(socket); resolve(); })));
  };
  const connect = async () => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    track(socket);
    await bounded(new Promise((resolve, reject) => {
      socket.once('connect', resolve); socket.once('error', reject);
    }), 'loopback connect');
    return socket;
  };
  const upload = async (path, payload) => {
    let client;
    try {
      return await bounded(new Promise((resolve, reject) => {
        client = http.request({ host: '127.0.0.1', port, path, method: 'POST', agent: false,
          headers: { 'content-length': payload.length, origin: 'https://client.example',
            'content-type': 'application/json', connection: 'close' } }, response => {
          const chunks = [];
          response.on('data', chunk => chunks.push(chunk));
          response.once('error', reject);
          response.once('end', () => {
            try {
              resolve({ status: response.statusCode, headers: response.headers,
                body: JSON.parse(Buffer.concat(chunks).toString()) });
            } catch (error) { reject(error); }
          });
        });
        client.on('socket', track);
        client.once('error', reject);
        client.end(payload);
      }), 'loopback upload');
    } finally {
      client?.destroy();
    }
  };
  try {
    if (kind === 'uws') {
      assert.ok(loadUws(), 'native uWS admission is required; no fallback or skip');
      transport = await createTransport({ kind: 'uws', workers: 0, log: { error: (...args) => errors.push(args) } });
    } else {
      const node = await nodeTransport();
      transport = node.transport;
      node.server.prependListener('request', (req, res) => {
        const requestClosed = deferred(), responseClosed = deferred();
        req.once('close', requestClosed.resolve); res.once('close', responseClosed.resolve);
        requests.push({ req, res, requestClosed, responseClosed,
          beforeReq: listeners(req, requestEvents), beforeRes: listeners(res, responseEvents) });
      });
    }
    assert.equal(transport.kind, kind);
    assert.equal(transport.workers, 0);
    transport.onHttp((req, res) => {
      const entry = requests.find(request => !request.ownedReq);
      if (entry) {
        entry.ownedReq = addedListeners(entry.req, entry.beforeReq);
        entry.ownedRes = addedListeners(entry.res, entry.beforeRes);
      }
      return handler(req, res);
    });
    port = await bounded(transport.listen('127.0.0.1', 0), 'loopback listen');
    await run({ port, connect, upload, requests });
    assert.deepEqual(errors, [], 'native HTTP handlers must not throw');
  } finally {
    for (const socket of clients) socket.destroy();
    if (transport) await bounded(transport.close(), 'transport cleanup');
    await bounded(Promise.all(clientCloses), 'client socket cleanup');
    assert.equal(clients.size, 0);
    if (transport) assert.equal(transport.connections, 0);
    for (const entry of requests) {
      await bounded(entry.responseClosed.promise, 'node response cleanup');
      // Node can leave an unread IncomingMessage open after an early successful response.
      if (entry.req.destroyed) await bounded(entry.requestClosed.promise, 'node request cleanup');
      for (const [emitter, owned] of [[entry.req, entry.ownedReq], [entry.res, entry.ownedRes]]) {
        for (const [event, fns] of owned || []) {
          for (const fn of fns) assert.ok(!emitter.rawListeners(event).includes(fn), `loopback ${event} listener released`);
        }
      }
    }
    if (port) {
      // The port was allocated by this fixture. A new connection must be refused after close.
      const probe = net.createConnection({ host: '127.0.0.1', port });
      const probeClosed = new Promise(resolve => probe.once('close', resolve));
      try {
        const result = await bounded(new Promise(resolve => {
          probe.once('connect', () => resolve('connected'));
          probe.once('error', error => resolve(error.code));
        }), 'closed listener probe');
        assert.equal(result, 'ECONNREFUSED', 'owned loopback listener was closed');
      } finally {
        probe.destroy();
        await bounded(probeClosed, 'closed listener probe cleanup');
      }
    }
  }
}

test('native loadUws retains its public loader contract', () => {
  const native = loadUws();
  assert.ok(native, 'native uWS must load on the acceptance runner');
  assert.equal(typeof native.App, 'function');
  assert.equal(loadUws(), native);
});

for (const kind of ['ws', 'uws']) {
  test(`${kind} workers=0 loopback partial upload abort rejects the observed body`, { timeout: 20000 }, async () => {
    const ready = deferred(), aborted = deferred();
    let req, res, body, outcome, aborts = 0;
    await withLoopback(kind, (request, response) => {
      req = request; res = response; body = req.body(); outcome = observe(body);
      res.onAborted(() => { aborts++; aborted.resolve(); });
      ready.resolve();
    }, async ({ connect }) => {
      const socket = await connect();
      socket.write('POST /upload HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\nConnection: close\r\n\r\npartial');
      await bounded(ready.promise, 'upload handler');
      await turn();
      assert.equal(outcome.state, 'pending');
      assert.equal(req.body(), body);
      socket.destroy();
      await bounded(aborted.promise, 'upload abort notification');
      await drainMicrotasks();
      assert.equal(outcome.state, 'rejected');
      assert.equal(outcome.error.code, 'http_body_aborted');
      assert.equal(req.body(), body);
      assert.equal(aborts, 1);
      let late = 0;
      res.onAborted(() => { late++; });
      assert.equal(late, 1);
      assert.equal(res.aborted, true);
      assert.equal(res.send(200, {}, 'late'), false);
    });
  });

  test(`${kind} workers=0 loopback abort before body() rejects a later read`, { timeout: 20000 }, async () => {
    const ready = deferred(), aborted = deferred();
    let req, res;
    await withLoopback(kind, (request, response) => {
      req = request; res = response;
      res.onAborted(aborted.resolve);
      ready.resolve();
    }, async ({ connect }) => {
      const socket = await connect();
      socket.write('POST /upload HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\nConnection: close\r\n\r\npartial');
      await bounded(ready.promise, 'ignored upload handler');
      socket.destroy();
      await bounded(aborted.promise, 'ignored upload abort');
      await turn(); // the rejection must already be handled while nobody reads the body
      const body = req.body(), outcome = observe(body);
      await drainMicrotasks();
      assert.equal(req.body(), body);
      assert.equal(outcome.state, 'rejected');
      assert.equal(outcome.error.code, 'http_body_aborted');
      assert.equal(res.send(200, {}, 'late'), false);
    });
  });

  test(`${kind} workers=0 loopback completed body stays fulfilled when response is aborted`, { timeout: 20000 }, async () => {
    const received = deferred(), aborted = deferred();
    let body, outcome, res;
    await withLoopback(kind, (req, response) => {
      res = response; body = req.body(); outcome = observe(body);
      body.then(received.resolve, received.resolve);
      res.onAborted(aborted.resolve);
    }, async ({ connect }) => {
      const socket = await connect();
      socket.write('POST /upload HTTP/1.1\r\nHost: localhost\r\nContent-Length: 7\r\nConnection: close\r\n\r\npayload');
      await bounded(received.promise, 'complete upload');
      assert.equal(outcome.state, 'fulfilled');
      assert.equal(outcome.value.toString(), 'payload');
      const value = outcome.value;
      socket.destroy();
      await bounded(aborted.promise, 'response abort');
      await drainMicrotasks();
      assert.equal(outcome.state, 'fulfilled');
      assert.equal(outcome.value, value);
      assert.equal(res.aborted, true);
      assert.equal(res.send(200, {}, 'late'), false);
    });
  });

  test(`${kind} workers=0 loopback successful early response close is not an abort`, { timeout: 20000 }, async () => {
    let response, aborts = 0;
    await withLoopback(kind, (_req, res) => {
      response = res;
      res.onAborted(() => { aborts++; });
      res.send(200, { 'content-type': 'text/plain', 'content-length': 2, connection: 'close' }, 'ok');
    }, async ({ connect }) => {
      const socket = await connect();
      let wire = '';
      const closed = new Promise(resolve => socket.once('close', resolve));
      socket.on('data', chunk => { wire += chunk; });
      socket.write('POST /upload HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\nConnection: close\r\n\r\npartial');
      await bounded(closed, 'successful response close');
      await turn();
      assert.match(wire, /^HTTP\/1\.1 200 /);
      assert.ok(wire.endsWith('ok'));
      assert.equal(response.sent, true);
      assert.equal(response.aborted, false);
      assert.equal(aborts, 0);
    });
  });

  for (const [path, limit] of [['/upload', DEFAULT_LIMITS.bodyLimit], ['/v1/feedback/image', 2 * 1024 * 1024]]) {
    for (const extra of [0, 1]) {
      test(`${kind} workers=0 loopback ${path} ${limit}+${extra} bytes preserves JSON/CORS and limits`, { timeout: 20000 }, async () => {
        const image = path === '/v1/feedback/image';
        const router = createRouter({ allowedOrigins: ['https://client.example'] });
        const summarize = req => {
          const content = image ? req.rawBody : Buffer.from(JSON.stringify(req.json));
          return { bytes: content.length, hash: hash(content) };
        };
        router.post(path, summarize, image ? { raw: true, bodyLimit: limit } : {});
        const size = limit + extra;
        const payload = image ? Buffer.alloc(size, 97) : Buffer.from(JSON.stringify({ value: 'a'.repeat(size - 12) }));
        assert.equal(payload.length, size);
        await withLoopback(kind, router.handle, async ({ upload }) => {
          const result = await upload(path + '?source=nx256', payload);
          assert.equal(result.status, extra ? 413 : 200);
          assert.equal(result.headers['access-control-allow-origin'], 'https://client.example');
          assert.equal(result.headers.vary, 'Origin');
          assert.match(result.headers['content-type'], /^application\/json/);
          assert.equal(result.headers['cache-control'], 'no-store');
          if (extra) assert.deepEqual(result.body, { error: API_ERR.PAYLOAD_TOO_LARGE });
          else assert.deepEqual(result.body, { bytes: limit, hash: hash(payload) });
        });
      });
    }
  }
}
