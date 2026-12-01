import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { register, verifyTurnstile } from '../src/api/operations.js';

const options = { secret: 'fixture-secret', token: 'fixture-token', ip: '192.0.2.1', hostname: 'game.example' };
const valid = { success: true, hostname: 'game.example' };
const flush = () => new Promise(resolve => setImmediate(resolve));

function proxyFixture(t, { patchDefault = true } = {}) {
  const req = new EventEmitter(), res = new EventEmitter();
  let respond, requestOptions, requestBody;
  req.destroyed = res.destroyed = false;
  req.closed = res.closed = false;
  req.destroy = () => { req.destroyed = true; return req; };
  res.destroy = () => { res.destroyed = true; return res; };
  req.end = body => { requestBody = body; };
  res.statusCode = 200;
  res.headers = {};
  const requestFn = (opts, callback) => { requestOptions = opts; respond = callback; return req; };
  // The existing API uses https.request; the same fixture also exercises its default after the fix.
  if (patchDefault) t.mock.method(https, 'request', requestFn);
  const close = stream => { stream.closed = true; stream.emit('close'); };
  t.after(() => { close(res); close(req); });
  return { req, res, requestFn, close, respond: () => respond(res),
    get requestOptions() { return requestOptions; }, get requestBody() { return requestBody; } };
}

test('direct verification uses an actual Response and explicitly rejects redirects', async () => {
  let seen;
  const result = await verifyTurnstile({ ...options, fetchFn: async (url, init) => {
    seen = { url, init };
    return Response.json(valid);
  } });
  assert.equal(seen.init.redirect, 'error', 'direct verification must reject redirects');
  assert.equal(result, true);
  assert.equal(seen.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
});

test('proxy overflow then close without end promptly settles false', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = proxyFixture(t);
  let result = 'pending';
  const pending = verifyTurnstile({ ...options, via: 'proxy.example:443' }).then(
    value => { result = value; }, () => { result = 'rejected'; });
  f.respond();
  f.res.emit('data', Buffer.alloc(16385, 97));
  f.close(f.res);
  await flush();
  assert.equal(result, false, 'overflow plus premature close must settle before the total deadline');
  await pending;
  assert.equal(f.req.destroyed, true);
});

// Only the verification deadline uses this clock; event-loop barriers remain real.
function fakeClock(t) {
  let now = 0, sequence = 0;
  const timers = new Map();
  t.mock.method(globalThis, 'setTimeout', (callback, delay, ...args) => {
    const id = ++sequence;
    timers.set(id, { at: now + delay, callback: () => callback(...args) });
    return id;
  });
  t.mock.method(globalThis, 'clearTimeout', id => timers.delete(id));
  t.after(() => timers.clear());
  return {
    get pending() { return timers.size; },
    tick(ms) {
      const until = now + ms;
      for (;;) {
        const next = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; timers.delete(next[0]); next[1].callback();
      }
      now = until;
    },
  };
}

function directFixture(t, { status = 200, headers = {}, chunks = [], end = true, cancel } = {}) {
  let controller, cancelled = 0;
  const stream = new ReadableStream({
    start(value) {
      controller = value;
      for (const chunk of chunks) controller.enqueue(chunk);
      if (end) controller.close();
    },
    cancel() { cancelled++; return cancel?.(); },
  });
  const response = new Response(stream, { status, headers });
  // Any accidental return to the old unbounded API fails even for a small fixture.
  response.json = () => { throw new Error('unbounded json() is forbidden'); };
  t.after(() => { try { controller.error(new Error('fixture cleanup')); } catch {} });
  return { response, controller, get cancelled() { return cancelled; } };
}

function observe(promise) {
  const state = { value: 'pending', count: 0 };
  state.done = promise.then(value => { state.value = value; state.count++; },
    () => { state.value = 'rejected'; state.count++; });
  return state;
}
async function expectResult(state, expected) {
  await flush();
  assert.equal(state.value, expected, 'verification must settle at the controlled barrier');
  await state.done;
  assert.equal(state.count, 1);
}
function closeProxy(f) {
  f.close(f.res); f.close(f.req);
  assert.deepEqual(f.res.eventNames(), [], 'response listeners are retired on close');
  assert.deepEqual(f.req.eventNames(), [], 'request listeners are retired on close');
}
async function checkBody(t, transport, { body = JSON.stringify(valid), chunks = [Buffer.from(body)], status = 200, headers = {}, hostname = options.hostname, expected }) {
  const clock = fakeClock(t);
  if (transport === 'direct') {
    // A 204 Response has no body by definition.
    const f = status === 204 ? { response: new Response(null, { status }) } : directFixture(t, { chunks, status, headers });
    let init;
    const state = observe(verifyTurnstile({ ...options, hostname, fetchFn: async (_url, opts) => { init = opts; return f.response; } }));
    await expectResult(state, expected);
    assert.equal(f.response.body?.locked ?? false, false);
    if (expected) assert.equal(init.signal.aborted, false);
  } else {
    const f = proxyFixture(t, { patchDefault: false });
    f.res.statusCode = status; f.res.headers = headers;
    const state = observe(verifyTurnstile({ ...options, hostname, via: 'proxy.example:443', requestFn: f.requestFn }));
    f.respond();
    if (status !== 204) for (const chunk of chunks) f.res.emit('data', chunk);
    f.res.emit('end');
    await expectResult(state, expected);
    closeProxy(f);
  }
  assert.equal(clock.pending, 0, 'settlement clears the total deadline');
  clock.tick(10000);
}

const jsonCases = [
  ['valid success', JSON.stringify(valid), true],
  ['hostname mismatch', JSON.stringify({ ...valid, hostname: 'other.example' }), false],
  ['explicit failure', JSON.stringify({ ...valid, success: false }), false],
  ['truthy success is insufficient', JSON.stringify({ ...valid, success: 'true' }), false],
  ['missing success', '{}', false],
  ['malformed JSON', '{"success":true', false],
  ['empty body', '', false],
  ['null JSON', 'null', false],
  ['array JSON', '[]', false],
  ['string JSON', '"success"', false],
  ['number JSON', '1', false],
  ['boolean JSON', 'true', false],
];
for (const transport of ['direct', 'via']) {
  for (const [name, body, expected] of jsonCases) {
    test(`${transport}: ${name}`, t => checkBody(t, transport, { body, expected }));
  }
  test(`${transport}: hostname remains optional`, t => checkBody(t, transport, {
    body: JSON.stringify({ success: true }), hostname: '', expected: true,
  }));
  for (const status of [204, 301, 302, 307, 308, 500]) {
    test(`${transport}: HTTP ${status} cannot verify`, t => checkBody(t, transport, { status, expected: false }));
  }
  const shell = JSON.stringify({ ...valid, padding: '' });
  const limit = Buffer.from(JSON.stringify({ ...valid, padding: 'x'.repeat(16384 - Buffer.byteLength(shell)) }));
  const multibyte = JSON.stringify({ ...valid, padding: '\u00e9'.repeat(8200) });
  for (const [name, headers] of [['absent length', {}], ['false length', { 'content-length': '1' }]]) {
    test(`${transport}: exactly 16384 bytes with ${name}`, async t => {
      assert.equal(limit.length, 16384);
      await checkBody(t, transport, { chunks: [limit.subarray(0, 8192), limit.subarray(8192)], headers, expected: true });
    });
    test(`${transport}: multibyte overflow with ${name}`, async t => {
      assert.ok(multibyte.length < 16384);
      const bytes = Buffer.from(multibyte);
      assert.ok(bytes.length > 16384);
      await checkBody(t, transport, { chunks: [bytes.subarray(0, 8000), bytes.subarray(8000, 16000), bytes.subarray(16000)], headers, expected: false });
    });
    test(`${transport}: single oversized chunk with ${name}`, t => checkBody(t, transport, {
      chunks: [Buffer.concat([limit, Buffer.from(' ')])], headers, expected: false,
    }));
  }
  test(`${transport}: UTF-8 split inside a character stays valid`, t => {
    const bytes = Buffer.from(JSON.stringify({ ...valid, padding: '\u00e9' }));
    const split = bytes.indexOf(Buffer.from('\u00e9')) + 1;
    return checkBody(t, transport, { chunks: [bytes.subarray(0, split), bytes.subarray(split)], expected: true });
  });
  test(`${transport}: an exaggerated length does not substitute for counting bytes`, t => checkBody(t, transport, {
    headers: { 'content-length': '999999' }, expected: true,
  }));
}

test('direct: transport options keep the fixed destination and encoded form', async t => {
  const clock = fakeClock(t);
  let calls = 0;
  const state = observe(verifyTurnstile({ ...options, fetchFn: (url, init) => {
    calls++;
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers['content-type'], 'application/x-www-form-urlencoded');
    assert.deepEqual(Object.fromEntries(new URLSearchParams(init.body)), {
      secret: options.secret, response: options.token, remoteip: options.ip,
    });
    assert.ok(init.signal instanceof AbortSignal);
    return Response.json(valid);
  } }));
  await expectResult(state, true);
  assert.equal(calls, 1); assert.equal(clock.pending, 0);
});

test('direct: a redirected injected Response is rejected and cancelled', async t => {
  const clock = fakeClock(t), f = directFixture(t, { end: false });
  Object.defineProperty(f.response, 'redirected', { value: true });
  const state = observe(verifyTurnstile({ ...options, fetchFn: async () => f.response }));
  await expectResult(state, false);
  assert.equal(f.cancelled, 1); assert.equal(f.response.body.locked, false);
  assert.equal(clock.pending, 0);
});

for (const name of ['synchronous throw', 'request rejection', 'redirect rejection']) {
  test(`direct: ${name} fails closed`, async t => {
    const clock = fakeClock(t);
    const state = observe(verifyTurnstile({ ...options, fetchFn: () => {
      if (name === 'synchronous throw') throw new Error('fixture request failure');
      return Promise.reject(new TypeError(name));
    } }));
    await expectResult(state, false); assert.equal(clock.pending, 0);
  });
}

test('direct: a stalled fetch ignores abort but still has one total deadline; its late body is cancelled', async t => {
  const clock = fakeClock(t), f = directFixture(t, { end: false });
  let deliver, signal;
  const state = observe(verifyTurnstile({ ...options, fetchFn: (_url, init) => {
    signal = init.signal; return new Promise(resolve => { deliver = resolve; });
  } }));
  clock.tick(4999); await flush(); assert.equal(state.value, 'pending');
  clock.tick(1); await expectResult(state, false);
  assert.equal(signal.aborted, true); assert.equal(clock.pending, 0);
  deliver(f.response); await flush();
  assert.equal(f.cancelled, 1); assert.equal(f.response.body.locked, false);
  assert.equal(state.value, false); assert.equal(state.count, 1);
});

test('direct: delayed headers and continuing chunks share the original five seconds', async t => {
  const clock = fakeClock(t), f = directFixture(t, { end: false });
  let deliver, signal;
  const state = observe(verifyTurnstile({ ...options, fetchFn: (_url, init) => {
    signal = init.signal; return new Promise(resolve => { deliver = resolve; });
  } }));
  clock.tick(4000); deliver(f.response); await flush();
  f.controller.enqueue(Buffer.from('{"success":')); await flush();
  clock.tick(999); await flush(); assert.equal(state.value, 'pending');
  f.controller.enqueue(Buffer.from('true')); await flush();
  clock.tick(1); await expectResult(state, false);
  assert.equal(signal.aborted, true); assert.equal(f.cancelled, 1);
  assert.equal(f.response.body.locked, false); assert.equal(clock.pending, 0);
});

for (const cancel of [() => undefined, () => Promise.reject(new Error('fixture cancellation failure')), () => new Promise(() => {})]) {
  test(`direct: overflow without end settles despite ${cancel.toString().includes('reject') ? 'rejected' : cancel.toString().includes('new Promise') ? 'stalled' : 'normal'} cancellation`, async t => {
    const clock = fakeClock(t), f = directFixture(t, { end: false, cancel, chunks: [Buffer.alloc(16385)] });
    const state = observe(verifyTurnstile({ ...options, fetchFn: async () => f.response }));
    await expectResult(state, false);
    assert.equal(f.cancelled, 1); assert.equal(f.response.body.locked, false); assert.equal(clock.pending, 0);
  });
}
for (const error of [new Error('fixture response error'), new DOMException('fixture abort', 'AbortError')]) {
  test(`direct: ${error.name} during the body fails closed and releases the reader`, async t => {
    const clock = fakeClock(t), f = directFixture(t, { end: false });
    const state = observe(verifyTurnstile({ ...options, fetchFn: async () => f.response }));
    await flush(); f.controller.error(error);
    await expectResult(state, false);
    assert.equal(f.response.body.locked, false); assert.equal(clock.pending, 0);
  });
}

test('via: the request seam preserves TLS servername, Host, destination path and form bytes', async t => {
  const clock = fakeClock(t), f = proxyFixture(t, { patchDefault: false });
  const state = observe(verifyTurnstile({ ...options, via: 'proxy.example:8444', requestFn: f.requestFn,
    fetchFn: () => assert.fail('via verification must not use direct fetch') }));
  assert.deepEqual(f.requestOptions, {
    host: 'proxy.example', port: 8444, servername: 'challenges.cloudflare.com',
    path: '/turnstile/v0/siteverify', method: 'POST', timeout: 5000,
    headers: { host: 'challenges.cloudflare.com', 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(f.requestBody) },
  });
  assert.deepEqual(Object.fromEntries(new URLSearchParams(f.requestBody)), {
    secret: options.secret, response: options.token, remoteip: options.ip,
  });
  f.respond(); f.res.emit('data', Buffer.from(JSON.stringify(valid))); f.res.emit('end');
  await expectResult(state, true); closeProxy(f); assert.equal(clock.pending, 0);
});

for (const event of ['aborted', 'error', 'close']) {
  test(`via: response ${event} before end settles false`, async t => {
    const clock = fakeClock(t), f = proxyFixture(t, { patchDefault: false });
    const state = observe(verifyTurnstile({ ...options, via: 'proxy.example:443', requestFn: f.requestFn }));
    f.respond(); f.res.emit('data', Buffer.from(JSON.stringify(valid)));
    if (event === 'close') f.close(f.res); else f.res.emit(event, new Error('fixture response failure'));
    await expectResult(state, false);
    assert.equal(f.req.destroyed, true); assert.equal(f.res.destroyed, true);
    f.res.emit('end'); clock.tick(5000); await expectResult(state, false);
    closeProxy(f); assert.equal(clock.pending, 0);
  });
}
for (const event of ['timeout', 'error', 'close']) {
  test(`via: request ${event} before headers settles false and discards late responses`, async t => {
    const clock = fakeClock(t), f = proxyFixture(t, { patchDefault: false });
    const state = observe(verifyTurnstile({ ...options, via: 'proxy.example:443', requestFn: f.requestFn }));
    if (event === 'close') f.close(f.req); else f.req.emit(event, new Error('fixture request failure'));
    await expectResult(state, false); assert.equal(f.req.destroyed, true);
    f.respond(); assert.equal(f.res.destroyed, true);
    f.res.emit('data', Buffer.from(JSON.stringify(valid))); f.res.emit('end');
    clock.tick(5000); await expectResult(state, false); closeProxy(f); assert.equal(clock.pending, 0);
  });
}

test('via: overflow without end settles before close, tolerates destroy errors and cleans up owned listeners', async t => {
  const clock = fakeClock(t), f = proxyFixture(t, { patchDefault: false });
  const state = observe(verifyTurnstile({ ...options, via: 'proxy.example:443', requestFn: f.requestFn }));
  f.respond(); f.res.emit('data', Buffer.alloc(16385));
  await expectResult(state, false);
  assert.equal(f.req.destroyed, true); assert.equal(f.res.destroyed, true);
  assert.equal(f.req.listenerCount('timeout'), 0); assert.equal(f.res.listenerCount('data'), 0);
  // Real destroy may report errors asynchronously, before the close notifications.
  assert.doesNotThrow(() => { f.req.emit('error', new Error('late request error')); f.res.emit('error', new Error('late response error')); });
  closeProxy(f); assert.equal(clock.pending, 0);
});

test('via: a stalled request has a total deadline even if no timeout/error/close event arrives', async t => {
  const clock = fakeClock(t), f = proxyFixture(t, { patchDefault: false });
  const state = observe(verifyTurnstile({ ...options, via: 'proxy.example:443', requestFn: f.requestFn }));
  clock.tick(4999); await flush(); assert.equal(state.value, 'pending');
  clock.tick(1); await expectResult(state, false);
  assert.equal(f.req.destroyed, true); assert.equal(clock.pending, 0);
  f.respond(); assert.equal(f.res.destroyed, true); closeProxy(f);
});

test('via: headers and regular data cannot reset the original total deadline', async t => {
  const clock = fakeClock(t), f = proxyFixture(t, { patchDefault: false });
  const state = observe(verifyTurnstile({ ...options, via: 'proxy.example:443', requestFn: f.requestFn }));
  clock.tick(4000); f.respond(); f.res.emit('data', Buffer.from('{"success":'));
  clock.tick(999); f.res.emit('data', Buffer.from('true')); await flush(); assert.equal(state.value, 'pending');
  clock.tick(1); await expectResult(state, false);
  assert.equal(f.req.destroyed, true); assert.equal(f.res.destroyed, true);
  f.res.emit('end'); await expectResult(state, false); closeProxy(f); assert.equal(clock.pending, 0);
});

for (const failure of ['request throws', 'end throws', 'synchronous response failure']) {
  test(`via: ${failure} fails closed`, async t => {
    const clock = fakeClock(t), f = proxyFixture(t, { patchDefault: false });
    if (failure === 'end throws') f.req.end = () => { throw new Error('fixture end failure'); };
    const state = observe(verifyTurnstile({ ...options, via: 'proxy.example:443', requestFn: (opts, callback) => {
      if (failure === 'request throws') throw new Error('fixture request failure');
      const req = f.requestFn(opts, callback);
      if (failure === 'synchronous response failure') { f.res.statusCode = 500; callback(f.res); }
      return req;
    } }));
    await expectResult(state, false);
    if (failure !== 'request throws') assert.equal(f.req.destroyed, true);
    closeProxy(f); assert.equal(clock.pending, 0);
  });
}

test('invalid tokens never start either transport', async t => {
  const clock = fakeClock(t);
  for (const via of [undefined, 'proxy.example:443']) for (const token of ['', 'x'.repeat(2049), null, 42, {}, undefined]) {
    const state = observe(verifyTurnstile({ ...options, via, token,
      fetchFn: () => assert.fail('invalid token reached fetch'), requestFn: () => assert.fail('invalid token reached request') }));
    await expectResult(state, false);
  }
  assert.equal(clock.pending, 0);
});

test('HTTP verification failures keep public registration blocked with a configured secret', async t => {
  const services = new Map([['sessions', { load: () => 0 }]]), routes = new Map();
  const app = {
    config: { env: 'test', db: { schema: 'fixture' }, demo: { public: true, hostname: options.hostname }, secrets: { turnstileSecret: options.secret } },
    paths: { dataDir: '.' }, db: { one: async () => null },
    provide: (key, value) => services.set(key, value), get: key => services.get(key),
    http: { get: (key, handler) => routes.set(key, handler), post() {} }, admin: { get() {} },
    bus: { on() {} }, timers: { every() { assert.fail('registration must not start a timer'); } },
  };
  await register(app);
  const before = services.get('operations').publicStatus();
  const policy = routes.get('/v1/registration')({ ip: options.ip });
  assert.equal(policy.proof, null);
  for (const status of [204, 302, 500]) {
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status }));
    await assert.rejects(services.get('operations').registration({ ip: options.ip }, {
      birthYear: 2000, turnstileToken: options.token, proofNonce: 'fixture-proof', proofAnswer: '1',
    }), error => error.status === 403 && error.code === 'bot_check_failed');
    assert.deepEqual(services.get('operations').publicStatus(), before);
  }
});
