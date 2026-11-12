import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto, { createHash, createHmac } from 'node:crypto';
import { format, inspect } from 'node:util';
import { s3Storage } from '../src/api/storage_s3.js';

// All credentials, endpoints and response bodies in this file are synthetic.
const credentials = () => ({
  endpoint: 'https://fixture.invalid/storage/v1/s3',
  accessKeyId: 'nx259-synthetic-access',
  secretAccessKey: 'nx259-synthetic-secret',
  region: 'ap-south-1',
});
const png = 'a'.repeat(32) + '.png';
const nested = 'anticheat/account_01/2026-11-12-00/trace-01.json.gz';
const bytes = Buffer.from([0, 1, 2, 255]);
const operations = [
  ['put', store => store.put(png, bytes), 'PUT', 'image/png'],
  ['remove', store => store.remove(png), 'DELETE'],
  ['putNamed', store => store.putNamed(nested, bytes, 'application/gzip'), 'PUT', 'application/gzip'],
  ['removeNamed', store => store.removeNamed(nested), 'DELETE'],
  ['signed', store => store.signed(png), 'GET'],
  ['signedNamed', store => store.signedNamed(nested), 'GET'],
];

async function withFixture(run, initial = credentials()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx259-s3-'));
  const file = path.join(dir, 's3.json'), previousFetch = globalThis.fetch;
  const calls = [], logs = [], sensitive = new Set(['X-Amz-Signature', 'X-Amz-Credential', 'nx259-error-token']);
  const previousConsole = new Map();
  const fixture = {
    file, calls, logs, sensitive,
    respond: async () => new Response('synthetic unused body'),
    store: overrides => s3Storage({ s3File: file, bucket: 'private', ...overrides }),
    write(value) {
      for (const field of ['endpoint', 'accessKeyId', 'secretAccessKey']) {
        if (typeof value?.[field] === 'string' && value[field].trim()) sensitive.add(value[field]);
      }
      fs.writeFileSync(file, JSON.stringify(value));
    },
  };
  try {
    fixture.write(initial);
    for (const name of ['log', 'info', 'warn', 'error', 'debug', 'trace']) {
      previousConsole.set(name, console[name]);
      console[name] = (...args) => logs.push(format(...args));
    }
    globalThis.fetch = async (url, options) => {
      const call = { url: String(url), options };
      sensitive.add(call.url);
      calls.push(call);
      return fixture.respond(call);
    };
    await run(fixture);
  } finally {
    globalThis.fetch = previousFetch;
    for (const [name, original] of previousConsole) console[name] = original;
    fs.rmSync(dir, { recursive: true, force: true });
    for (const value of sensitive) assert.ok(!logs.join('\n').includes(value), 'captured logs must redact sensitive input');
  }
}

async function failure(run, fixture, message = 'operation must reject') {
  let error;
  try { await run(); } catch (caught) { error = caught; }
  assert.ok(error instanceof Error, message);
  const diagnostic = inspect(error, { depth: 8 });
  for (const value of fixture.sensitive) assert.ok(!diagnostic.includes(value), 'error must redact credentials, endpoint and signed query');
  return error;
}

function disposableResponse(status, state, cleanupError) {
  return new Response(new ReadableStream({
    start(controller) { controller.enqueue(Uint8Array.of(7)); },
    async cancel() {
      state.events.push('cancel-start');
      state.cancels++;
      await Promise.resolve();
      state.events.push('cancel-end');
      if (cleanupError) throw cleanupError;
    },
  }), { status });
}

// Independent RFC 3986 byte encoder and SigV4 oracle; no production helpers.
function percent(value) {
  return [...Buffer.from(value, 'utf8')].map(byte =>
    /[A-Za-z0-9_.~-]/.test(String.fromCharCode(byte)) ? String.fromCharCode(byte) : '%' + byte.toString(16).toUpperCase().padStart(2, '0')
  ).join('');
}
function sigv4Fixture({ method, pathname, host, accessKeyId, secretAccessKey, region = 'ap-south-1' }) {
  const timestamp = '20261112T003456Z', day = '20261112';
  const scope = [day, region, 's3', 'aws4_request'].join('/');
  const query = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'], ['X-Amz-Credential', accessKeyId + '/' + scope],
    ['X-Amz-Date', timestamp], ['X-Amz-Expires', '60'], ['X-Amz-SignedHeaders', 'host'],
  ].map(([key, value]) => percent(key) + '=' + percent(value)).join('&');
  const canonical = `${method}\n${pathname}\n${query}\nhost:${host}\n\nhost\nUNSIGNED-PAYLOAD`;
  let signingKey = Buffer.from('AWS4' + secretAccessKey, 'utf8');
  for (const part of [day, region, 's3', 'aws4_request']) signingKey = createHmac('sha256', signingKey).update(part, 'utf8').digest();
  const digest = createHash('sha256').update(canonical, 'utf8').digest('hex');
  const signature = createHmac('sha256', signingKey).update(['AWS4-HMAC-SHA256', timestamp, scope, digest].join('\n'), 'utf8').digest('hex');
  return { pathname, query, signature };
}
function assertSignature(value, fixture) {
  const url = new URL(value);
  assert.equal(url.pathname, fixture.pathname);
  assert.equal(url.search.slice(1), fixture.query + '&X-Amz-Signature=' + fixture.signature);
  assert.match(url.searchParams.get('X-Amz-Signature'), /^[a-f0-9]{64}$/);
  assert.equal(url.searchParams.get('X-Amz-Expires'), '60');
}

test('private PUT must set redirect: error before sending (base regression observer)', async () => {
  await withFixture(async f => {
    await f.store().put(png, bytes);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].options.redirect, 'error', 'private PUT must set redirect: error before sending');
  });
});

test('endpoint query/fragment must reject before fetch', async t => {
  for (const suffix of ['?token=nx259-query-token', '#nx259-fragment', '?', '#']) {
    await t.test('rejects ' + (suffix.startsWith('?') ? 'query' : 'fragment') + ' delimiter of length ' + suffix.length, async () => {
      await withFixture(async f => {
        f.write({ ...credentials(), endpoint: credentials().endpoint + suffix });
        await failure(() => f.store().put(png, bytes), f, 'endpoint query/fragment must reject before fetch');
        assert.equal(f.calls.length, 0, 'unsafe endpoint must fail before fetch');
      });
    });
  }
});

test('every signing and write operation validates its configuration snapshot', async t => {
  const cases = [
    ['non-object JSON', null], ['array JSON', []],
    ...['endpoint', 'accessKeyId', 'secretAccessKey'].flatMap(field => [
      [field + ' missing', Object.fromEntries(Object.entries(credentials()).filter(([key]) => key !== field))],
      ...['', '   ', 123, null, [], {}].map((value, index) => [field + ' invalid ' + index, { ...credentials(), [field]: value }]),
    ]),
    ...[' ', 'us/east-1', 'us-east-1?token', 'us-east-1\n', 'UPPER-1', 42, [], {}].map((region, index) => ['invalid region ' + index, { ...credentials(), region }]),
    ...[
      'http://fixture.invalid/storage/v1/s3', 'not-an-endpoint-nx259',
      'https://nx259-user:password@fixture.invalid/storage/v1/s3',
      'https://nx259-user@fixture.invalid/storage/v1/s3',
      'https://:password@fixture.invalid/storage/v1/s3',
      'https://@fixture.invalid/storage/v1/s3',
      'https://fixture.invalid/storage/v1/s3?token=nx259-query-token',
      'https://fixture.invalid/storage/v1/s3#nx259-fragment',
      'https://fixture.invalid\\storage/v1/s3',
      'https://fixture.invalid/\tstorage/v1/s3',
      ' https://fixture.invalid/storage/v1/s3',
      'https://fixture.invalid/storage/v1/s3 ',
      'https:fixture.invalid/storage/v1/s3',
    ].map((endpoint, index) => ['unsafe endpoint ' + index, { ...credentials(), endpoint }]),
  ];
  for (const [label, value] of cases) await t.test(label, async () => {
    await withFixture(async f => {
      f.write(value);
      for (const [, invoke] of operations) {
        const error = await failure(() => invoke(f.store()), f);
        assert.equal(error.message, 'S3 configuration or signing failed');
      }
      assert.equal(f.calls.length, 0, 'invalid config must fail before fetch');
    });
  });
  for (const kind of ['missing', 'corrupt', 'directory']) await t.test(kind + ' config file', async () => {
    await withFixture(async f => {
      if (kind === 'corrupt') fs.writeFileSync(f.file, '{"secretAccessKey":"nx259-synthetic-secret",invalid');
      else { fs.unlinkSync(f.file); if (kind === 'directory') fs.mkdirSync(f.file); }
      for (const [, invoke] of operations) {
        const error = await failure(() => invoke(f.store()), f);
        assert.equal(error.message, 'S3 configuration or signing failed');
      }
      assert.equal(f.calls.length, 0);
    });
  });
});

test('private writes preserve method/body/MIME, a 15s deadline and awaited body disposal', async t => {
  const durations = [], timeout = AbortSignal.timeout.bind(AbortSignal);
  t.mock.method(AbortSignal, 'timeout', ms => { durations.push(ms); return timeout(ms); });
  try {
    for (const [name, invoke, method, mime] of operations.filter(([, , method]) => method !== 'GET')) {
      await t.test(name, async () => withFixture(async f => {
        const state = { cancels: 0, events: [] };
        f.respond = async () => { state.events.push('fetch'); return disposableResponse(200, state); };
        await invoke(f.store());
        state.events.push('resolved');
        assert.equal(f.calls.length, 1);
        const { options } = f.calls[0];
        assert.equal(options.redirect, 'error');
        assert.equal(options.method, method);
        assert.equal(options.body, method === 'PUT' ? bytes : undefined);
        assert.deepEqual(options.headers, mime ? { 'Content-Type': mime } : {});
        assert.ok(options.signal instanceof AbortSignal);
        assert.equal(options.signal.aborted, false);
        assert.equal(state.cancels, 1);
        assert.deepEqual(state.events, ['fetch', 'cancel-start', 'cancel-end', 'resolved']);
      }));
    }
    assert.deepEqual(durations, [15000, 15000, 15000, 15000]);
  } finally { t.mock.restoreAll(); }
});

test('301/302/307/308 policy rejections make one attempt and redact transport details', async t => {
  for (const status of [301, 302, 307, 308]) for (const [name, invoke, method] of operations.filter(([, , method]) => method !== 'GET')) {
    await t.test(status + ' ' + name, async () => withFixture(async f => {
      f.respond = async ({ url, options }) => {
        assert.equal(options.redirect, 'error');
        throw new TypeError('redirect ' + status + ' nx259-error-token ' + url + ' ' + credentials().secretAccessKey);
      };
      const error = await failure(() => invoke(f.store()), f);
      assert.match(error.message, /^S3 request failed/);
      assert.equal(f.calls.length, 1);
      assert.equal(f.calls[0].options.method, method);
      assert.equal(new URL(f.calls[0].url).host, 'fixture.invalid');
    }));
  }
});

test('HTTP errors keep status and dispose bodies even when cancellation rejects', async t => {
  for (const status of [301, 302, 307, 308, 403, 500]) for (const cancelFails of [false, true]) for (const [name, invoke] of operations.filter(([, , method]) => method !== 'GET')) {
    await t.test(status + ' ' + name + ' cleanup rejects=' + cancelFails, async () => withFixture(async f => {
      const state = { cancels: 0, events: [] };
      f.respond = async ({ url }) => disposableResponse(status, state, cancelFails ? new Error('nx259-error-token ' + url) : undefined);
      const error = await failure(() => invoke(f.store()), f);
      assert.equal(error.message, 'S3 request failed: ' + status);
      assert.equal(f.calls.length, 1);
      assert.equal(state.cancels, 1);
      assert.deepEqual(state.events, ['cancel-start', 'cancel-end']);
    }));
  }
});

test('successful writes tolerate body-cancel failure and absent response bodies without retry', async () => {
  await withFixture(async f => {
    const state = { cancels: 0, events: [] };
    f.respond = async ({ url }) => disposableResponse(200, state, new Error('nx259-error-token ' + url));
    await f.store().put(png, bytes);
    assert.equal(f.calls.length, 1);
    assert.equal(state.cancels, 1);
    f.respond = async () => new Response(null, { status: 204 });
    await f.store().remove(png);
    assert.equal(f.calls.length, 2);
    f.respond = async () => new Response(null, { status: 503 });
    const error = await failure(() => f.store().remove(png), f);
    assert.equal(error.message, 'S3 request failed: 503');
    assert.equal(f.calls.length, 3);
  });
});

test('transport, abort and timeout errors are generic and never retry private writes', async t => {
  for (const kind of ['transport', 'AbortError', 'TimeoutError']) for (const [name, invoke] of operations.filter(([, , method]) => method !== 'GET')) {
    await t.test(kind + ' ' + name, async sub => {
      const controller = new AbortController();
      try {
        if (kind !== 'transport') sub.mock.method(AbortSignal, 'timeout', ms => {
          assert.equal(ms, 15000);
          return controller.signal;
        });
        await withFixture(async f => {
          f.respond = async ({ url, options }) => {
            assert.ok(options.signal instanceof AbortSignal);
            if (kind === 'transport') throw new TypeError('nx259-error-token ' + url + ' ' + credentials().accessKeyId);
            assert.equal(options.signal, controller.signal);
            return new Promise((resolve, reject) => {
              options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
              queueMicrotask(() => controller.abort(new DOMException('nx259-error-token ' + url, kind)));
            });
          };
          const error = await failure(() => invoke(f.store()), f);
          assert.match(error.message, /^S3 request failed/);
          assert.equal(f.calls.length, 1);
          if (kind !== 'transport') assert.equal(f.calls[0].options.signal.aborted, true);
        });
      } finally { sub.mock.restoreAll(); }
    });
  }
});

test('clock, encoding and cryptographic signing errors are generic before fetch', async t => {
  for (const kind of ['clock', 'encoding', 'crypto']) await t.test(kind, async () => {
    try {
      await withFixture(async f => {
        const detail = credentials().secretAccessKey + ' ' + credentials().endpoint;
        if (kind === 'clock') t.mock.method(Date.prototype, 'toISOString', () => { throw new Error(detail); });
        if (kind === 'crypto') t.mock.method(crypto, 'createHmac', () => { throw new Error(detail); });
        const store = f.store(kind === 'encoding' ? { bucket: 'invalid-\ud800' } : {});
        const error = await failure(() => store.put(png, bytes), f);
        assert.equal(error.message, 'S3 configuration or signing failed');
        assert.equal(f.calls.length, 0);
      });
    } finally { t.mock.restoreAll(); }
  });
});

test('fixed-clock nested and PNG signatures match an independent UTF-8 SigV4 fixture', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 10, 12, 0, 34, 56) });
  try {
    await withFixture(async f => {
      const c = { ...credentials(), endpoint: 'https://café.invalid:9443/préfixe/%E2%98%83/storage/v1/s3/', accessKeyId: 'nx259-id/clé +!()*' };
      f.write(c);
      const bucket = "preuve/été !'()*?#", prefix = '/pr%C3%A9fixe/%E2%98%83/storage/v1/s3/';
      const encodedBucket = 'preuve%2F%C3%A9t%C3%A9%20%21%27%28%29%2A%3F%23';
      const store = f.store({ bucket });
      for (const [key, sign] of [[nested, () => store.signedNamed(nested)], [png, () => store.signed(png)]]) {
        const value = await sign();
        const url = new URL(value);
        assert.equal(url.host, 'xn--caf-dma.invalid:9443');
        assert.equal(url.searchParams.get('X-Amz-Credential'), c.accessKeyId + '/20261112/ap-south-1/s3/aws4_request');
        assertSignature(value, sigv4Fixture({ ...c, method: 'GET', pathname: prefix + encodedBucket + '/' + key, host: url.host }));
      }
      assert.equal(f.calls.length, 0, 'signed helpers must not fetch');
    });
    await withFixture(async f => {
      const c = credentials(); delete c.region; f.write(c);
      assertSignature(await f.store().signedNamed(nested), sigv4Fixture({ ...c, method: 'GET', pathname: '/storage/v1/s3/private/' + nested, host: 'fixture.invalid' }));
      assert.equal(f.calls.length, 0);
    });
  } finally { t.mock.timers.reset(); }
});

test('credentials and endpoint are reread between two operations on the same storage object', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 10, 12, 0, 34, 56) });
  try {
    await withFixture(async f => {
      const store = f.store(), first = await store.signedNamed(nested);
      assertSignature(first, sigv4Fixture({ ...credentials(), method: 'GET', pathname: '/storage/v1/s3/private/' + nested, host: 'fixture.invalid' }));
      const next = { endpoint: 'https://second.invalid/prefix', accessKeyId: 'nx259-second-access', secretAccessKey: 'nx259-second-secret', region: 'eu-west-2' };
      f.write(next);
      await store.putNamed(nested, bytes);
      assert.equal(f.calls.length, 1);
      assertSignature(f.calls[0].url, sigv4Fixture({ ...next, method: 'PUT', pathname: '/prefix/private/' + nested, host: 'second.invalid' }));
      assert.equal(f.calls[0].options.headers['Content-Type'], 'application/octet-stream');
      f.write({ ...next, secretAccessKey: '' });
      await failure(() => store.removeNamed(nested), f);
      assert.equal(f.calls.length, 1, 'later invalid configuration must not reuse cached credentials');
    });
  } finally { t.mock.timers.reset(); }
});

test('exported storage surface retains PNG/named-key restrictions and administrative boundaries', async () => {
  assert.equal(typeof s3Storage, 'function');
  await withFixture(async f => {
    const store = f.store();
    assert.deepEqual(Object.keys(store).sort(), ['ensureBucket', 'list', 'put', 'putNamed', 'remove', 'removeNamed', 'signed', 'signedNamed']);
    for (const id of ['', 'a'.repeat(31) + '.png', 'A'.repeat(32) + '.png', png + '/other', '../' + png, png.replace('.png', '.jpg')]) {
      for (const method of ['put', 'remove', 'signed']) {
        const error = await failure(() => store[method](id, bytes), f);
        assert.equal(error.message, 'Invalid image id');
      }
    }
    for (const id of ['', '/absolute', 'a/../b', 'a..b', 'a b', 'été', 'a?b', 'a#b', 'a%b', 'a'.repeat(241)]) {
      for (const method of ['putNamed', 'removeNamed', 'signedNamed']) {
        const error = await failure(() => store[method](id, bytes), f);
        assert.equal(error.message, 'Invalid private object name');
      }
    }
    await failure(() => store.ensureBucket(), f);
    await failure(() => store.list(), f);
    assert.equal(f.calls.length, 0);
    await store.signed(png); await store.signedNamed(nested);
    assert.equal(f.calls.length, 0);
  });
});
