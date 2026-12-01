import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { verifiedGoogleSubject } from '../src/api/linked-identity.js';

const config = { url: 'https://identity.example.invalid', anonKey: 'nx303-public-fixture' };
const token = 'nx303-token-fixture';
const expectedId = 'nx303-user-fixture';
const subject = 'nx303-google-fixture';
const verifiedUser = () => ({
  id: expectedId,
  is_anonymous: false,
  identities: [{ provider: 'google', identity_data: { sub: subject } }],
});

test('NX303 verified Auth requests refuse redirects', async () => {
  let captured;
  const request = async (url, options) => {
    captured = { url, options };
    return Response.json(verifiedUser());
  };
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, request), subject);
  assert.equal(captured.url, config.url + '/auth/v1/user');
  assert.equal(captured.options.headers.apikey, config.anonKey);
  assert.equal(captured.options.headers.authorization, 'Bearer ' + token);
  assert.ok(captured.options.signal instanceof AbortSignal);
  assert.equal(captured.options.redirect, 'error');
});

const maxBytes = 16 * 1024;
const encoder = new TextEncoder();
const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};
const sanitized = (status, code) => error => {
  assert.ok(error instanceof Error);
  assert.equal(error.status, status);
  assert.equal(error.code, code);
  assert.equal(error.message, code);
  assert.equal(error.extra, undefined);
  assert.equal('cause' in error, false);
  for (const privateValue of [token, config.anonKey, subject, 'nx303-provider-private']) {
    assert.equal((error.stack + JSON.stringify(error)).includes(privateValue), false);
  }
  return true;
};
const unavailable = sanitized(503, 'identity_unavailable');
const conflict = sanitized(401, 'identity_conflict');

// Only this test's timers advance. No wall-clock wait or provider connection.
function controlledClock(t) {
  let now = 0;
  const active = new Map(), delays = [];
  t.mock.method(globalThis, 'setTimeout', (callback, delay, ...args) => {
    const handle = { unref() { return this; } };
    active.set(handle, { at: now + delay, callback: () => callback(...args) });
    delays.push(delay);
    return handle;
  });
  t.mock.method(globalThis, 'clearTimeout', handle => active.delete(handle));
  return {
    active, delays,
    advance(ms) {
      now += ms;
      for (const [handle, timer] of active) {
        if (timer.at <= now) {
          active.delete(handle);
          timer.callback();
        }
      }
    },
  };
}

function streamed(t, text, { chunkSize = 64, headers, stall = false, cancelGate } = {}) {
  const bytes = encoder.encode(text), waiting = deferred();
  let controller, sent = 0, cancellations = 0, stopped = false;
  const body = new ReadableStream({
    start(value) { controller = value; },
    pull(value) {
      if (sent < bytes.byteLength) {
        const end = Math.min(sent + chunkSize, bytes.byteLength);
        value.enqueue(bytes.slice(sent, end));
        sent = end;
      } else if (stall) {
        waiting.resolve();
      } else {
        stopped = true;
        value.close();
      }
    },
    cancel() {
      cancellations++;
      stopped = true;
      return cancelGate?.promise;
    },
  }, { highWaterMark: 0 });
  t.after(() => {
    cancelGate?.resolve();
    if (!stopped) {
      stopped = true;
      try { controller.close(); } catch { /* Already errored or cancelled. */ }
    }
  });
  return {
    body, response: new Response(body, { headers }), waiting: waiting.promise,
    get sent() { return sent; },
    get cancellations() { return cancellations; },
  };
}

for (const [name, headers] of [
  ['no content length', undefined],
  ['a false short content length', { 'content-length': '1' }],
  ['a false in-range content length', { 'content-length': String(maxBytes) }],
]) {
  test(`NX303 byte-by-byte overflow with ${name} cancels and releases the stream`, async t => {
    const clock = controlledClock(t);
    const stream = streamed(t, JSON.stringify({ ...verifiedUser(), padding: 'x'.repeat(maxBytes) }), { chunkSize: 1, headers });
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => stream.response), unavailable);
    assert.equal(stream.sent, maxBytes + 1);
    assert.equal(stream.cancellations, 1);
    assert.equal(stream.body.locked, false);
    assert.equal(clock.active.size, 0);
  });
}

test('NX303 the byte cap is inclusive and UTF-8 can span chunks', async t => {
  const user = { ...verifiedUser(), identities: [{ provider: 'google', identity_data: { sub: 'đ'.repeat(255) } }], padding: '' };
  user.padding = 'x'.repeat(maxBytes - encoder.encode(JSON.stringify(user)).byteLength);
  const text = JSON.stringify(user);
  assert.equal(encoder.encode(text).byteLength, maxBytes);
  const stream = streamed(t, text, { chunkSize: 1 });
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, async () => stream.response), 'đ'.repeat(255));
  assert.equal(stream.body.locked, false);
});

test('NX303 streamed multibyte JSON is bounded by bytes rather than characters', async t => {
  const text = JSON.stringify({ ...verifiedUser(), padding: 'đ'.repeat(maxBytes / 2) });
  assert.ok(text.length < maxBytes);
  assert.ok(encoder.encode(text).byteLength > maxBytes);
  const stream = streamed(t, text, { chunkSize: 1 });
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => stream.response), unavailable);
  assert.equal(stream.cancellations, 1);
  assert.equal(stream.body.locked, false);
});

for (const useDefault of [false, true]) {
  test(`NX303 ${useDefault ? 'default fetch' : 'injected Response'} reads the stream without json fallback`, async t => {
    const stream = streamed(t, JSON.stringify(verifiedUser()));
    const json = t.mock.method(stream.response, 'json', async () => { throw Error('unbounded json forbidden'); });
    const request = async () => stream.response;
    if (useDefault) t.mock.method(globalThis, 'fetch', request);
    const result = useDefault
      ? await verifiedGoogleSubject(config, token, expectedId)
      : await verifiedGoogleSubject(config, token, expectedId, request);
    assert.equal(result, subject);
    assert.equal(json.mock.callCount(), 0);
    assert.equal(stream.body.locked, false);
  });
}

test('NX303 non-Response stream adapters also use bounded reading', async t => {
  const stream = streamed(t, JSON.stringify({ ...verifiedUser(), padding: 'x'.repeat(maxBytes) }));
  let jsonCalls = 0;
  const response = { ok: true, body: stream.body, json: async () => { jsonCalls++; return verifiedUser(); } };
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => response), unavailable);
  assert.equal(jsonCalls, 0);
  assert.equal(stream.cancellations, 1);
  assert.equal(stream.body.locked, false);
});

test('NX303 default fetch enforces the byte cap despite a false content length', async t => {
  const stream = streamed(t, 'x'.repeat(maxBytes + 1), { headers: { 'content-length': '1' } });
  t.mock.method(globalThis, 'fetch', async () => stream.response);
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId), unavailable);
  assert.equal(stream.cancellations, 1);
  assert.equal(stream.body.locked, false);
});

for (const [name, response] of [
  ['a real null-body Response', () => new Response(null)],
  ['an explicit null body', () => ({ ok: true, body: null })],
  ['an explicit undefined body', () => ({ ok: true, body: undefined })],
  ['an inherited body member', () => Object.assign(Object.create({ body: undefined }), { ok: true })],
]) {
  test(`NX303 ${name} cannot select the json-only fixture seam`, async () => {
    let jsonCalls = 0;
    const value = response();
    value.json = async () => { jsonCalls++; return verifiedUser(); };
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => value), unavailable);
    assert.equal(jsonCalls, 0);
  });
}

test('NX303 global fetch cannot select the json-only fixture seam', async t => {
  let jsonCalls = 0;
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => { jsonCalls++; return verifiedUser(); } }));
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId), unavailable);
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, globalThis.fetch), unavailable);
  assert.equal(jsonCalls, 0);
});

test('NX303 the json-only fixture response must be an object', async () => {
  let jsonCalls = 0;
  const response = Object.assign(() => {}, { ok: true, json: async () => { jsonCalls++; return verifiedUser(); } });
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => response), unavailable);
  assert.equal(jsonCalls, 0);
});

for (const status of [302, 401, 500]) {
  test(`NX303 upstream ${status} fails closed and cancels its unread body`, async t => {
    const clock = controlledClock(t), stream = streamed(t, 'nx303-provider-private');
    const response = new Response(stream.body, { status });
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => response), unavailable);
    assert.equal(stream.sent, 0);
    assert.equal(stream.cancellations, 1);
    assert.equal(stream.body.locked, false);
    assert.equal(clock.active.size, 0);
  });
}

for (const [name, text] of [['invalid JSON', '{nx303-provider-private'], ['an empty body', '']]) {
  test(`NX303 ${name} is sanitized and releases its reader`, async t => {
    const clock = controlledClock(t), stream = streamed(t, text);
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => stream.response), unavailable);
    assert.equal(stream.body.locked, false);
    assert.equal(clock.active.size, 0);
  });
}

test('NX303 transport and body errors never escape or log provider details', async t => {
  const clock = controlledClock(t), logs = [];
  for (const method of ['log', 'warn', 'error', 'info']) t.mock.method(console, method, (...args) => logs.push(args));
  const privateError = () => Error([token, config.anonKey, subject, 'nx303-provider-private'].join(' '));
  for (const request of [() => { throw privateError(); }, async () => { throw privateError(); }]) {
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, request), unavailable);
  }
  const body = new ReadableStream({ start(controller) { controller.error(privateError()); } });
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => new Response(body)), unavailable);
  assert.equal(body.locked, false);
  assert.equal(clock.active.size, 0);
  assert.deepEqual(logs, []);
});

test('NX303 a stalled request expires at the one ten-second deadline', async t => {
  const clock = controlledClock(t), gate = deferred(), started = deferred();
  t.after(() => gate.resolve(new Response(null)));
  let signal, settled = false;
  const pending = verifiedGoogleSubject(config, token, expectedId, async (_url, options) => {
    signal = options.signal;
    started.resolve();
    return gate.promise;
  });
  pending.then(() => { settled = true; }, () => { settled = true; });
  const rejected = assert.rejects(pending, unavailable);
  await started.promise;
  clock.advance(9999);
  await nextTurn();
  assert.equal(settled, false);
  assert.equal(signal.aborted, false);
  clock.advance(1);
  await rejected;
  assert.equal(signal.aborted, true);
  assert.deepEqual(clock.delays, [10000]);
  assert.equal(clock.active.size, 0);
});

test('NX303 request time and stalled body time share the same deadline', async t => {
  const clock = controlledClock(t), gate = deferred(), started = deferred();
  const stream = streamed(t, JSON.stringify(verifiedUser()), { stall: true });
  t.after(() => gate.resolve(stream.response));
  let settled = false;
  const pending = verifiedGoogleSubject(config, token, expectedId, async () => { started.resolve(); return gate.promise; });
  pending.then(() => { settled = true; }, () => { settled = true; });
  const rejected = assert.rejects(pending, unavailable);
  await started.promise;
  clock.advance(6000);
  gate.resolve(stream.response);
  await stream.waiting;
  clock.advance(3999);
  await nextTurn();
  assert.equal(settled, false);
  clock.advance(1);
  await rejected;
  assert.deepEqual(clock.delays, [10000]);
  assert.equal(stream.cancellations, 1);
  assert.equal(stream.body.locked, false);
  assert.equal(clock.active.size, 0);
});

test('NX303 a response arriving after request timeout is cancelled', async t => {
  const clock = controlledClock(t), gate = deferred(), started = deferred();
  const stream = streamed(t, JSON.stringify(verifiedUser()));
  t.after(() => gate.resolve(stream.response));
  const pending = verifiedGoogleSubject(config, token, expectedId, async () => { started.resolve(); return gate.promise; });
  const rejected = assert.rejects(pending, unavailable);
  await started.promise;
  clock.advance(10000);
  await rejected;
  gate.resolve(stream.response);
  await nextTurn();
  assert.equal(stream.cancellations, 1);
  assert.equal(stream.sent, 0);
  assert.equal(stream.body.locked, false);
});

test('NX303 malformed late responses cannot leak a cleanup rejection', async t => {
  const clock = controlledClock(t), gate = deferred(), started = deferred();
  t.after(() => gate.resolve(null));
  const pending = verifiedGoogleSubject(config, token, expectedId, async () => { started.resolve(); return gate.promise; });
  const rejected = assert.rejects(pending, unavailable);
  await started.promise;
  clock.advance(10000);
  await rejected;
  gate.resolve(Object.defineProperty({ ok: true }, 'body', { get() { throw Error('nx303-provider-private'); } }));
  await nextTurn();
  assert.equal(clock.active.size, 0);
});

test('NX303 an uncooperative cancellation cannot extend the deadline or retain a lock', async t => {
  const clock = controlledClock(t), cancelGate = deferred();
  const stream = streamed(t, 'x'.repeat(maxBytes + 1), { chunkSize: maxBytes + 1, cancelGate });
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => stream.response), unavailable);
  assert.equal(stream.cancellations, 1);
  assert.equal(stream.body.locked, false);
  assert.equal(clock.active.size, 0);
});

const malformed = [
  ['null user', null], ['array user', []], ['scalar user', 'nx303-provider-private'],
  ['wrong user', { ...verifiedUser(), id: 'another-user' }],
  ['anonymous user', { ...verifiedUser(), is_anonymous: true }],
  ['missing anonymous flag', { ...verifiedUser(), is_anonymous: undefined }],
  ['false-like anonymous flag', { ...verifiedUser(), is_anonymous: 0 }],
  ['null identities', { ...verifiedUser(), identities: null }],
  ['object identities', { ...verifiedUser(), identities: { provider: 'google' } }],
  ['string identities', { ...verifiedUser(), identities: 'google' }],
  ['missing identities', { ...verifiedUser(), identities: undefined }],
  ['empty identities', { ...verifiedUser(), identities: [] }],
  ['null identity', { ...verifiedUser(), identities: [null, ...verifiedUser().identities] }],
  ['scalar identity', { ...verifiedUser(), identities: [7, ...verifiedUser().identities] }],
  ['sparse identity', { ...verifiedUser(), identities: [, ...verifiedUser().identities] }],
  ['duplicate identical Google identities', { ...verifiedUser(), identities: [...verifiedUser().identities, ...verifiedUser().identities] }],
  ['conflicting Google identities', { ...verifiedUser(), identities: [...verifiedUser().identities, { provider: 'google', identity_data: { sub: 'another-subject' } }] }],
  ['missing subject', { ...verifiedUser(), identities: [{ provider: 'google', identity_data: {} }] }],
  ['empty subject', { ...verifiedUser(), identities: [{ provider: 'google', identity_data: { sub: '' } }] }],
  ['oversized subject', { ...verifiedUser(), identities: [{ provider: 'google', identity_data: { sub: 'x'.repeat(256) } }] }],
  ['non-string subject', { ...verifiedUser(), identities: [{ provider: 'google', identity_data: { sub: 123 } }] }],
  ['null identity data', { ...verifiedUser(), identities: [{ provider: 'google', identity_data: null }] }],
  ['untrusted metadata subject', { ...verifiedUser(), identities: [], user_metadata: { sub: subject } }],
];
for (const [adapter, response] of [
  ['Response', user => Response.json(user)],
  ['trusted json-only mock', user => ({ ok: true, json: async () => user })],
]) {
  for (const [name, user] of malformed) {
    test(`NX303 ${adapter} rejects ${name} with a sanitized conflict`, async t => {
      const clock = controlledClock(t);
      await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => response(user)), conflict);
      assert.equal(clock.active.size, 0);
    });
  }
}

test('NX303 valid provider evidence wins over metadata and allows other providers', async () => {
  const user = { ...verifiedUser(), user_metadata: { sub: 'untrusted-subject' } };
  user.identities.unshift({ provider: 'email' });
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, async () => Response.json(user)), subject);
});

test('NX303 the unchanged D9 and QA json-only mock shapes remain compatible without a status', async () => {
  const verifiedUser = { id: expectedId, is_anonymous: false, identities: [{ provider: 'google', identity_data: { sub: 'verified-google-fixture' } }] };
  const d9Mock = async () => ({ok:true,json:async()=>verifiedUser});
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, d9Mock), 'verified-google-fixture');
  const sub = expectedId;
  const qaMock = async () => ({ok:true,json:async()=>({id:sub,is_anonymous:false,identities:[{provider:'google',identity_data:{sub:'fixture-google-sub'}}]})});
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, qaMock), 'fixture-google-sub');
});

test('NX303 json-only mock payloads must be plain user objects', async () => {
  class User { constructor() { Object.assign(this, verifiedUser()); } }
  for (const user of [new User(), Object.create(verifiedUser())]) {
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => ({ ok: true, json: async () => user })), conflict);
  }
  const user = Object.assign(Object.create(null), verifiedUser());
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, async () => ({ ok: true, json: async () => user })), subject);
});

test('NX303 json-only mock size uses serialized UTF-8 bytes and an inclusive cap', async () => {
  const user = { ...verifiedUser(), padding: '' };
  user.padding = 'x'.repeat(maxBytes - encoder.encode(JSON.stringify(user)).byteLength);
  const request = async () => ({ ok: true, json: async () => user });
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, request), subject);
  user.padding += 'x';
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, request), unavailable);
  user.padding = 'đ'.repeat(maxBytes / 2);
  assert.ok(JSON.stringify(user).length < maxBytes);
  assert.ok(encoder.encode(JSON.stringify(user)).byteLength > maxBytes);
  await assert.rejects(verifiedGoogleSubject(config, token, expectedId, request), unavailable);
});

test('NX303 unserializable and throwing json-only mocks fail closed', async t => {
  const clock = controlledClock(t), cyclic = verifiedUser();
  cyclic.self = cyclic;
  for (const json of [
    async () => cyclic, async () => undefined, async () => 1n,
    async () => { throw Error('nx303-provider-private'); },
  ]) {
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => ({ ok: true, json })), unavailable);
  }
  assert.equal(clock.active.size, 0);
});

test('NX303 request time and stalling json-only mock time share the deadline', async t => {
  const clock = controlledClock(t), gate = deferred(), started = deferred(), jsonStarted = deferred(), jsonGate = deferred();
  t.after(() => { gate.resolve({ ok: true, json: async () => verifiedUser() }); jsonGate.resolve(verifiedUser()); });
  let settled = false;
  const pending = verifiedGoogleSubject(config, token, expectedId, async () => { started.resolve(); return gate.promise; });
  pending.then(() => { settled = true; }, () => { settled = true; });
  const rejected = assert.rejects(pending, unavailable);
  await started.promise;
  clock.advance(4000);
  gate.resolve({ ok: true, json: async () => { jsonStarted.resolve(); return jsonGate.promise; } });
  await jsonStarted.promise;
  clock.advance(5999);
  await nextTurn();
  assert.equal(settled, false);
  clock.advance(1);
  await rejected;
  assert.deepEqual(clock.delays, [10000]);
  assert.equal(clock.active.size, 0);
});

test('NX303 completion clears its deadline without a later abort', async t => {
  const clock = controlledClock(t);
  let signal;
  assert.equal(await verifiedGoogleSubject(config, token, expectedId, async (_url, options) => {
    signal = options.signal;
    return Response.json(verifiedUser());
  }), subject);
  assert.equal(clock.active.size, 0);
  clock.advance(10000);
  assert.equal(signal.aborted, false);
});

for (const adapter of ['stream', 'json-only mock']) {
  test(`NX303 ${adapter} completion cannot outrun an already expired deadline`, async t => {
    const clock = controlledClock(t);
    let response;
    if (adapter === 'stream') {
      response = Response.json(verifiedUser());
      const getReader = response.body.getReader.bind(response.body);
      t.mock.method(response.body, 'getReader', () => {
        const reader = getReader(), read = reader.read.bind(reader);
        t.mock.method(reader, 'read', () => { clock.advance(10000); return read(); });
        return reader;
      });
    } else {
      response = { ok: true, json: () => { clock.advance(10000); return Promise.resolve(verifiedUser()); } };
    }
    await assert.rejects(verifiedGoogleSubject(config, token, expectedId, async () => response), unavailable);
    if (adapter === 'stream') assert.equal(response.body.locked, false);
    assert.equal(clock.active.size, 0);
  });
}
