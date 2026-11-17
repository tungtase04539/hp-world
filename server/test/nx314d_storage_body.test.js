import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspect } from 'node:util';
import { privateStorage } from '../src/api/private_storage.js';

const LIMIT = 1048576;
const INVALID = 'Invalid private storage response';
const origin = 'https://nx314d.fixture.invalid';
const key = 'nx314d-synthetic-key';
const token = 'nx314d-synthetic-token';
const provider = 'nx314d-synthetic-provider-body';
const query = '?token=' + token;
const sensitive = () => new Error(provider + key + origin + query, { cause: new Error(token) });
const image = '0'.repeat(32) + '.png';

function safeError(error, message = INVALID) {
  assert.ok(error instanceof Error, 'Reject with an Error');
  assert.ok(error.message === message, 'Use only the existing generic error message');
  assert.ok(error.cause === undefined, 'Never retain a nested cause');
  const detail = inspect(error, { depth: 8 });
  for (const secret of [key, token, provider, origin, query, 'Authorization', 'Bearer']) {
    assert.ok(!detail.includes(secret), 'Never expose synthetic provider or credential details');
  }
  return true;
}

async function withStorage(run) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'nx314d-storage-'));
  const previousFetch = globalThis.fetch;
  try {
    const configFile = path.join(scratch, 'config.json');
    const keyFile = path.join(scratch, 'key.txt');
    fs.writeFileSync(configFile, JSON.stringify({ url: origin }));
    fs.writeFileSync(keyFile, key);
    // Override before constructing or calling storage; no home config or service is used.
    globalThis.fetch = async () => { throw new Error('Unexpected synthetic request'); };
    const store = privateStorage({ disableS3: true, configFile, keyFile, bucket: 'private' });
    const fetch = fake => {
      globalThis.fetch = (url, options) => {
        assert.equal(new URL(url).origin, origin);
        assert.equal(options.redirect, 'error');
        assert.ok(options.signal instanceof AbortSignal);
        return fake(url, options);
      };
    };
    await run({ store, fetch });
  } finally {
    globalThis.fetch = previousFetch;
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

const storageTest = (name, run) => test(name, { timeout: 10_000 }, t => withStorage(f => run(f, t)));
const wire = size => '["' + 'x'.repeat(size - 4) + '"]'; // Four JSON punctuation bytes count too.
function chunksOf(bytes, size = 127) {
  const chunks = [];
  for (let at = 0; at < bytes.length; at += size) chunks.push(bytes.subarray(at, at + size));
  return chunks;
}

function probe({ chunks = [Buffer.from('[]')], length = null, read, cancel, release, acquire } = {}) {
  const stats = { reads: 0, cancels: 0, releases: 0, acquires: 0, bodyCancels: 0, json: 0, text: 0, arrayBuffer: 0 };
  let at = 0;
  const reader = {
    read() {
      stats.reads++;
      if (read) return read(stats.reads);
      return Promise.resolve(at < chunks.length ? { done: false, value: chunks[at++] } : { done: true });
    },
    cancel() { stats.cancels++; return cancel ? cancel() : Promise.resolve(); },
    releaseLock() { stats.releases++; if (release) release(); },
  };
  const body = {
    getReader() { stats.acquires++; return acquire ? acquire(reader) : reader; },
    cancel() { stats.bodyCancels++; return Promise.resolve(); },
  };
  const response = {
    ok: true, status: 200, headers: new Headers(length === null ? {} : { 'Content-Length': length }), body,
    json: async () => { stats.json++; return []; },
    text: async () => { stats.text++; return '[]'; },
    arrayBuffer: async () => { stats.arrayBuffer++; return Buffer.from('[]').buffer; },
  };
  return { response, reader, body, stats };
}

function noFallback(stats) {
  assert.equal(stats.json, 0, 'Never call json()');
  assert.equal(stats.text, 0, 'Never call text()');
  assert.equal(stats.arrayBuffer, 0, 'Never call arrayBuffer()');
}

function cleaned(stats, reads) {
  assert.equal(stats.reads, reads, 'Stop reading immediately at the failing chunk');
  assert.equal(stats.cancels, 1, 'Best-effort cancel the owned reader once');
  assert.equal(stats.releases, 1, 'Release the owned reader exactly once');
  assert.equal(stats.bodyCancels, 0, 'Do not cancel a locked body through its response');
  noFallback(stats);
}

async function providerParseCount(text, run) {
  const previousParse = JSON.parse;
  let count = 0;
  try {
    JSON.parse = function (value, ...args) {
      if (value === text) count++;
      return previousParse.call(this, value, ...args);
    };
    await run(() => count);
  } finally {
    JSON.parse = previousParse;
  }
}

storageTest('T01 PRIMARY BASE-red: Response.json with LIMIT payload bytes must reject generically', async ({ store, fetch }) => {
  fetch(async () => Response.json(['x'.repeat(LIMIT)]));
  await assert.rejects(() => store.list(), safeError);
});

storageTest('T02 exact wire boundary: 1048576 bytes pass; 1048577 bytes reject before JSON.parse', async ({ store, fetch }, t) => {
  for (const size of [LIMIT, LIMIT + 1]) {
    await t.test(String(size), async () => {
      const text = wire(size);
      assert.equal(Buffer.byteLength(text, 'utf8'), size);
      const response = new Response(text);
      assert.equal(response.headers.get('Content-Length'), null);
      fetch(async () => response);
      await providerParseCount(text, async count => {
        if (size === LIMIT) {
          const result = await store.list();
          assert.equal(result[0].length, LIMIT - 4);
          assert.equal(count(), 1, 'Parse bounded provider JSON exactly once');
        } else {
          await assert.rejects(() => store.list(), safeError);
          assert.equal(count(), 0, 'Reject oversized wire bytes before parsing');
        }
      });
      assert.equal(response.body.locked, false);
    });
  }
});

storageTest('T03 Content-Length is only an early bound; actual bytes always govern', async ({ store, fetch }, t) => {
  const headers = [
    ['absent', null], ['zero', '0'], ['understated', '1'], ['boundary', String(LIMIT)],
    ['malformed word', 'unknown'], ['malformed suffix', '1048577oops'],
    ['malformed exponent', '1e9'], ['malformed negative', '-1048577'],
    ['malformed plus', '+1048577'], ['malformed fraction', '1048577.0'],
    ['malformed list', '1048577, 1'], ['empty', ''],
  ];
  for (const [name, length] of headers) {
    for (const size of [LIMIT, LIMIT + 1]) {
      await t.test(name + ' / ' + size, async () => {
        const text = wire(size);
        const parts = [Buffer.from(text.slice(0, LIMIT)), Buffer.from(text.slice(LIMIT))].filter(b => b.length);
        const p = probe({ length, chunks: parts });
        fetch(async () => p.response);
        await providerParseCount(text, async count => {
          if (size === LIMIT) {
            assert.equal((await store.list())[0].length, LIMIT - 4);
            assert.equal(count(), 1);
            assert.equal(p.stats.reads, 2);
            assert.equal(p.stats.cancels, 0);
            assert.equal(p.stats.releases, 1);
            noFallback(p.stats);
          } else {
            await assert.rejects(() => store.list(), safeError);
            assert.equal(count(), 0);
            cleaned(p.stats, 2);
          }
        });
      });
    }
  }
  for (const length of [String(LIMIT + 1), '0001048577', ' 1048577 ', '9'.repeat(400)]) {
    await t.test('valid oversized decimal length ' + (length.length > 30 ? 'huge' : length), async () => {
      const p = probe({ length, read: () => { throw sensitive(); } });
      fetch(async () => p.response);
      await assert.rejects(() => store.list(), safeError);
      cleaned(p.stats, 0);
    });
  }
  await t.test('overstated decimal within the cap still accepts a smaller body', async () => {
    const p = probe({ length: String(LIMIT) });
    fetch(async () => p.response);
    assert.deepEqual(await store.list(), []);
    assert.equal(p.stats.reads, 2);
    assert.equal(p.stats.releases, 1);
    assert.equal(p.stats.cancels, 0);
    noFallback(p.stats);
  });
});

storageTest('T04 split UTF-8 code points and many chunks obey byte boundaries', async ({ store, fetch }, t) => {
  const value = 'ấ🙂漢é';
  const small = JSON.stringify({ value });
  const p = probe({ chunks: [new Uint8Array(), ...chunksOf(Buffer.from(small), 1), new Uint8Array()] });
  fetch(async () => p.response);
  assert.deepEqual(await store.list(), { value });
  assert.equal(p.stats.releases, 1);
  assert.equal(p.stats.cancels, 0);
  noFallback(p.stats);
  for (const size of [LIMIT, LIMIT + 1]) {
    await t.test('many UTF-8 chunks / ' + size, async () => {
      const content = 'é'.repeat((LIMIT - 4) / 2) + (size > LIMIT ? 'x' : '');
      const text = JSON.stringify([content]);
      assert.equal(Buffer.byteLength(text), size);
      assert.ok(text.length < LIMIT, 'UTF-16 character count alone would miss overflow');
      const parts = chunksOf(Buffer.from(text), 127);
      assert.ok(parts.length > 8000);
      const q = probe({ chunks: parts });
      fetch(async () => q.response);
      if (size === LIMIT) {
        assert.equal((await store.list())[0], content);
        assert.equal(q.stats.reads, parts.length + 1);
        assert.equal(q.stats.cancels, 0);
        assert.equal(q.stats.releases, 1);
        noFallback(q.stats);
      } else {
        await assert.rejects(() => store.list(), safeError);
        cleaned(q.stats, parts.length);
      }
    });
  }
});

storageTest('T05 real Response stream overflow cancels upstream, releases lock and never pulls again', async ({ store, fetch }) => {
  const bytes = Buffer.from(wire(LIMIT + 1));
  let pulls = 0, cancels = 0;
  const body = new ReadableStream({
    pull(controller) {
      pulls++;
      if (pulls === 1) controller.enqueue(bytes.subarray(0, LIMIT));
      else if (pulls === 2) controller.enqueue(bytes.subarray(LIMIT));
      else throw sensitive();
    },
    cancel() { cancels++; },
  }, { highWaterMark: 0 });
  fetch(async () => new Response(body));
  await assert.rejects(() => store.list(), safeError);
  assert.equal(pulls, 2);
  assert.equal(cancels, 1);
  assert.equal(body.locked, false);
});

storageTest('T06 malformed, empty and primitive JSON reject; objects and arrays pass', async ({ store, fetch }, t) => {
  for (const text of ['', '{', '[1,]', 'null', 'false', 'true', '0', '42', '"' + provider + '"']) {
    await t.test('reject JSON case ' + (text.startsWith('"') ? 'string' : text || 'empty'), async () => {
      const p = probe({ chunks: [Buffer.from(text)] });
      fetch(async () => p.response);
      await assert.rejects(() => store.list(), safeError);
      cleaned(p.stats, 2);
    });
  }
  for (const data of [{}, [], { items: [null, 1, 'text'] }]) {
    fetch(async () => Response.json(data));
    assert.deepEqual(await store.list(), data);
  }
});

storageTest('T07 invalid UTF-8 and incomplete final code points reject with cleanup', async ({ store, fetch }) => {
  for (const chunks of [
    [Uint8Array.from([91, 34, 0xc3]), Uint8Array.from([0x28, 34, 93])],
    [Uint8Array.from([91, 34, 0xf0, 0x9f])],
  ]) {
    const p = probe({ chunks });
    fetch(async () => p.response);
    await assert.rejects(() => store.list(), safeError);
    cleaned(p.stats, 2);
  }
});

storageTest('T08 read throws or rejects: no further reads, cancel once, release once, no cause', async ({ store, fetch }, t) => {
  for (const mode of ['throw', 'reject']) {
    for (const failureAt of [1, 2]) {
      await t.test(mode + ' at read ' + failureAt, async () => {
        const p = probe({ read: n => {
          if (n < failureAt) return Promise.resolve({ done: false, value: Buffer.from('[') });
          if (mode === 'throw') throw sensitive();
          return Promise.reject(sensitive());
        } });
        fetch(async () => p.response);
        await assert.rejects(() => store.list(), safeError);
        cleaned(p.stats, failureAt);
      });
    }
  }
});

storageTest('T09 cancel throws, rejects or stays pending without masking error or delaying release', async ({ store, fetch }, t) => {
  for (const mode of ['throw', 'reject', 'pending']) {
    await t.test(mode, async () => {
      const cancelled = Promise.withResolvers();
      const p = probe({ chunks: [Buffer.from(wire(LIMIT + 1))], cancel: () => {
        if (mode === 'throw') throw sensitive();
        return mode === 'reject' ? Promise.reject(sensitive()) : cancelled.promise;
      } });
      fetch(async () => p.response);
      let settled;
      const outcome = store.list().then(value => { settled = { value }; }, error => { settled = { error }; });
      try {
        await new Promise(setImmediate);
        assert.ok(settled?.error, 'Generic rejection must settle while best-effort cancellation is pending');
        safeError(settled.error);
        cleaned(p.stats, 1);
      } finally {
        cancelled.resolve();
        await outcome;
      }
    });
  }
});

storageTest('T10 missing, null, unsupported, locked and json-only bodies never use allocating fallbacks', async ({ store, fetch }, t) => {
  const cases = [
    ['missing', () => undefined], ['null', () => null], ['unsupported', () => ({})],
    ['getReader non-function', () => ({ getReader: true })],
    ['getReader throws', () => ({ getReader() { throw sensitive(); } })],
    ['body getter throws', () => { throw sensitive(); }],
  ];
  for (const [name, makeBody] of cases) {
    await t.test(name, async () => {
      const p = probe();
      Object.defineProperty(p.response, 'body', { get: makeBody });
      fetch(async () => p.response);
      await assert.rejects(() => store.list(), safeError);
      noFallback(p.stats);
    });
  }
  const response = Response.json([]);
  const owner = response.body.getReader();
  fetch(async () => response);
  try {
    await assert.rejects(() => store.list(), safeError);
    assert.equal(response.body.locked, true, 'Do not release somebody else\'s reader');
  } finally {
    await owner.cancel();
    owner.releaseLock();
  }
});

storageTest('T11 acquired broken readers and malformed chunks reject generically and release once', async ({ store, fetch }, t) => {
  for (const method of ['read', 'cancel', 'releaseLock']) {
    await t.test('missing reader method ' + method, async () => {
      const p = probe();
      p.reader[method] = undefined;
      fetch(async () => p.response);
      await assert.rejects(() => store.list(), safeError);
      assert.equal(p.stats.reads, 0);
      if (method !== 'releaseLock') assert.equal(p.stats.releases, 1);
      noFallback(p.stats);
    });
  }
  for (const result of [undefined, null, {}, { done: 'yes' }, { done: false },
    { done: false, value: '[]' }, { done: false, value: new ArrayBuffer(2) },
    { done: false, value: new DataView(new ArrayBuffer(2)) }]) {
    await t.test('invalid read result ' + String(result?.value?.constructor?.name || result?.done), async () => {
      const p = probe({ read: async () => result });
      fetch(async () => p.response);
      await assert.rejects(() => store.list(), safeError);
      cleaned(p.stats, 1);
    });
  }
  const p = probe({ release: () => { throw sensitive(); } });
  fetch(async () => p.response);
  await assert.rejects(() => store.list(), safeError);
  cleaned(p.stats, 2);
});

storageTest('T12 getReader and header errors dispose without leaking details or double release', async ({ store, fetch }) => {
  const p = probe({ acquire: () => { throw sensitive(); } });
  fetch(async () => p.response);
  await assert.rejects(() => store.list(), safeError);
  assert.equal(p.stats.acquires, 1);
  assert.equal(p.stats.bodyCancels, 1);
  assert.equal(p.stats.reads, 0);
  assert.equal(p.stats.releases, 0, 'No reader was acquired');
  noFallback(p.stats);
  const q = probe();
  q.response.headers = { get() { throw sensitive(); } };
  fetch(async () => q.response);
  await assert.rejects(() => store.list(), safeError);
  cleaned(q.stats, 0);
});

storageTest('T13 existing 15000ms signal aborts a pending read promptly and cleans up once', async ({ store, fetch }) => {
  const previousTimeout = AbortSignal.timeout;
  const controller = new AbortController();
  const pending = Promise.withResolvers();
  const started = Promise.withResolvers();
  const deadlines = [];
  let added = 0, removed = 0, settled;
  const signal = controller.signal;
  const add = signal.addEventListener.bind(signal), remove = signal.removeEventListener.bind(signal);
  signal.addEventListener = (...args) => { if (args[0] === 'abort') added++; return add(...args); };
  signal.removeEventListener = (...args) => { if (args[0] === 'abort') removed++; return remove(...args); };
  const p = probe({ read: () => { started.resolve(); return pending.promise; }, cancel: () => Promise.reject(sensitive()) });
  let outcome;
  try {
    AbortSignal.timeout = ms => { deadlines.push(ms); return signal; };
    fetch(async (url, options) => { assert.equal(options.signal, signal); return p.response; });
    outcome = store.list().then(value => { settled = { value }; }, error => { settled = { error }; });
    await Promise.race([started.promise, outcome]);
    controller.abort(sensitive());
    await new Promise(setImmediate);
    assert.ok(settled?.error, 'Abort must promptly reject without waiting for the provider read');
    safeError(settled.error);
    assert.deepEqual(deadlines, [15000], 'Reuse the existing deadline; never create another timer');
    cleaned(p.stats, 1);
    assert.ok(added > 0, 'Observe abort throughout body consumption');
    assert.equal(removed, added, 'Remove every owned abort listener');
  } finally {
    pending.resolve({ done: true });
    controller.abort();
    await outcome;
    AbortSignal.timeout = previousTimeout;
  }
});

storageTest('T14 signal already aborted when fetch resolves rejects before the first read', async ({ store, fetch }) => {
  const previousTimeout = AbortSignal.timeout;
  const controller = new AbortController();
  const p = probe();
  try {
    AbortSignal.timeout = ms => { assert.equal(ms, 15000); return controller.signal; };
    fetch(async () => { controller.abort(sensitive()); return p.response; });
    await assert.rejects(() => store.list(), safeError);
    cleaned(p.stats, 0);
  } finally {
    AbortSignal.timeout = previousTimeout;
  }
});

storageTest('T15 204 and non-OK disposal remains compatible even if cancellation throws or rejects', async ({ store, fetch }, t) => {
  for (const status of [204, 302, 403, 500]) {
    for (const mode of ['ok', 'throw', 'reject']) {
      await t.test(status + ' / ' + mode, async () => {
        let cancels = 0, reads = 0, parsed = 0;
        fetch(async () => ({
          ok: status === 204, status, headers: new Headers({ 'Content-Length': String(LIMIT + 1) }),
          body: {
            getReader() { reads++; throw sensitive(); },
            cancel() { cancels++; if (mode === 'throw') throw sensitive(); return mode === 'reject' ? Promise.reject(sensitive()) : Promise.resolve(); },
          },
          json() { parsed++; throw sensitive(); },
        }));
        if (status === 204) assert.equal(await store.remove(image), null);
        else await assert.rejects(() => store.remove(image), error => safeError(error, 'Private storage request failed: ' + status));
        assert.equal(cancels, 1);
        assert.equal(reads, 0);
        assert.equal(parsed, 0);
      });
    }
  }
  fetch(async () => new Response(null, { status: 204 }));
  assert.equal(await store.dropEmptyBucket(), null);
});

storageTest('T16 concurrent small and oversized calls have independent budgets and no response cache', async ({ store, fetch }) => {
  const small = wire(600000), large = wire(LIMIT + 1);
  const responses = [probe({ chunks: chunksOf(Buffer.from(small), 8192) }), probe({ chunks: chunksOf(Buffer.from(large), 8192) }), probe({ chunks: chunksOf(Buffer.from(small), 8192) })];
  let calls = 0;
  fetch(async (url, options) => {
    calls++;
    return responses[JSON.parse(options.body).offset].response;
  });
  const results = await Promise.allSettled([store.list(0), store.list(1), store.list(2)]);
  assert.equal(calls, 3);
  for (const index of [0, 2]) {
    assert.equal(results[index].status, 'fulfilled');
    assert.equal(results[index].value[0].length, 599996);
    assert.equal(responses[index].stats.cancels, 0);
    assert.equal(responses[index].stats.releases, 1);
    noFallback(responses[index].stats);
  }
  assert.equal(results[1].status, 'rejected');
  safeError(results[1].reason);
  cleaned(responses[1].stats, Math.ceil((LIMIT + 1) / 8192));
});

storageTest('T17 every REST operation shares the bound without changing operation signatures', async ({ store, fetch }, t) => {
  const operations = [
    ['ensureBucket', []], ['dropEmptyBucket', []], ['remove', [image]], ['put', [image, Buffer.from('png')]],
    ['putNamed', ['trace/file.gz', Buffer.from('gzip')]], ['removeNamed', ['trace/file.gz']],
    ['list', [2]], ['signed', [image]], ['signedNamed', ['trace/file.gz']],
  ];
  for (const [method, args] of operations) {
    await t.test(method, async () => {
      const p = probe({ length: String(LIMIT + 1) });
      fetch(async () => p.response);
      await assert.rejects(() => store[method](...args), safeError);
      cleaned(p.stats, 0);
    });
  }
});
