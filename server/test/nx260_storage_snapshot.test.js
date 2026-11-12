import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspect } from 'node:util';
import { privateStorage } from '../src/api/private_storage.js';
import { s3Storage } from '../src/api/storage_s3.js';

const image = '0'.repeat(32) + '.png';
const nested = 'anticheat/short/hour/trace.json.gz';
const originA = 'https://project-a.fixture.invalid';
const originB = 'https://project-b.fixture.invalid';
const keyA = 'nx260-fake-key-a';
const keyB = 'nx260-fake-key-b';
const token = 'nx260-fake-signed-token';
const providerBody = 'nx260-fake-provider-body';

async function withStorage(run) {
  const scratch = fs.mkdtempSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '.nx260-storage-'));
  const previousFetch = globalThis.fetch;
  try {
    const configFile = path.join(scratch, 'config.json');
    const keyFile = path.join(scratch, 'key.txt');
    const s3File = path.join(scratch, 's3.json');
    const rotate = (url = originA, key = keyA) => {
      fs.writeFileSync(configFile, JSON.stringify({ url }));
      fs.writeFileSync(keyFile, key);
    };
    rotate();
    globalThis.fetch = async () => { throw new Error('Unexpected fake storage request'); };
    const options = { disableS3: true, configFile, keyFile, s3File, bucket: 'private' };
    await run({
      configFile, keyFile, s3File, rotate, options,
      store: privateStorage(options),
      fetch: fake => { globalThis.fetch = fake; },
    });
  } finally {
    globalThis.fetch = previousFetch;
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

const storageTest = (name, run) => test(name, { timeout: 10_000 }, t => withStorage(f => run(f, t)));
const signedPath = id => '/object/sign/private/' + id + '?token=' + token;
const safeError = message => error => {
  assert.equal(error.message, message);
  const detail = inspect(error, { depth: 5 });
  for (const secret of [keyA, keyB, token, providerBody, 'Authorization', 'Bearer']) {
    assert.ok(!detail.includes(secret), 'Storage errors must redact fake sensitive data');
  }
  assert.equal(error.cause, undefined);
  return true;
};

storageTest('REST redirect-policy observer requires redirect error and the existing 15 s deadline', async ({ store, fetch }) => {
  const previousTimeout = AbortSignal.timeout;
  const deadlines = [];
  let count = 0;
  try {
    AbortSignal.timeout = milliseconds => {
      deadlines.push(milliseconds);
      return previousTimeout(milliseconds);
    };
    fetch(async (url, options) => {
      count++;
      assert.equal(options.redirect, 'error', 'REST requests must refuse redirects');
      assert.ok(options.signal instanceof AbortSignal);
      assert.equal(options.signal.aborted, false);
      return Response.json([]);
    });
    await store.list();
    assert.equal(count, 1);
    assert.deepEqual(deadlines, [15000]);
    const source = fs.readFileSync(new URL('../src/api/private_storage.js', import.meta.url), 'utf8');
    assert.match(source, /export function privateStorage\(/);
    assert.match(source, /redirect\s*:\s*['"]error['"]/);
    assert.equal(typeof privateStorage, 'function');
  } finally {
    AbortSignal.timeout = previousTimeout;
  }
});

storageTest('signed links reject missing, absolute, foreign-object and ambiguous provider paths', async ({ store, fetch }, t) => {
  for (const [method, id] of [['signed', image], ['signedNamed', nested]]) {
    const valid = signedPath(id);
    const cases = [
      ['missing', undefined], ['null', null], ['non-string', { token }], ['empty', ''],
      ['absolute', originB + valid], ['authority', '//project-b.fixture.invalid' + valid],
      ['relative without slash', valid.slice(1)], ['wrong route', valid.replace('/object/sign/', '/object/public/')],
      ['foreign bucket', valid.replace('/private/', '/other/')],
      ['foreign object', signedPath('1'.repeat(32) + '.png')],
      ['prefix object', signedPath(id + '.extra')],
      ['missing token', valid.split('?')[0]], ['empty token', valid.split('?')[0] + '?token='],
      ['other query', valid.split('?')[0] + '?download=true'],
      ['blank token', valid.split('?')[0] + '?token=%20'],
      ['fragment', valid + '#fragment'], ['empty fragment', valid + '#'],
      ['parent traversal', valid.replace('/private/', '/private/../private/')],
      ['encoded parent traversal', valid.replace('/private/', '/private/%2e%2e/private/')],
      ['dot traversal', valid.replace('/private/', '/private/./')],
      ['encoded slash', valid.replace('/private/', '/private%2f')],
      ['encoded backslash', valid.replace('/private/', '/private%5C')],
      ['double encoded slash', valid.replace('/private/', '/private%252f')],
      ['raw backslash', valid.replace('/private/', '/private\\')],
      ['control character', valid.replace('/private/', '/private/\n')],
      ['malformed escape', valid.replace('/private/', '/private/%zz')],
      ['malformed token escape', valid + '%zz'],
    ];
    if (method === 'signedNamed') {
      cases.push(['encoded nested separator', valid.replace('/short/', '%2Fshort/')]);
      cases.push(['double encoded nested separator', valid.replace('/short/', '%252fshort/')]);
    }
    for (const [label, signedURL] of cases) {
      await t.test(method + ': ' + label, async () => {
        let count = 0;
        fetch(async () => { count++; return Response.json({ signedURL }); });
        await assert.rejects(() => store[method](id), safeError('Invalid private storage signed URL'));
        assert.equal(count, 1, 'Invalid signed responses must not trigger another request');
      });
    }
  }
});

storageTest('signed PNG and nested named links preserve provider percent encoding and 60 s TTL', async ({ store, fetch }) => {
  const paths = [
    signedPath(image).replace('/' + image, '/%30' + image.slice(1)),
    signedPath(nested).replace('/anticheat/short/', '/%61nticheat/sh%6Frt/'),
  ].map(value => value + '%2F%2B%3D&download=trace');
  const calls = [];
  fetch(async (url, options) => {
    calls.push({ url, options });
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), { expiresIn: 60 });
    return Response.json({ signedURL: paths[calls.length - 1] });
  });
  assert.equal(await store.signed(image), originA + '/storage/v1' + paths[0]);
  assert.equal(await store.signedNamed(nested), originA + '/storage/v1' + paths[1]);
  assert.deepEqual(calls.map(call => call.url), [
    originA + '/storage/v1/object/sign/private/' + image,
    originA + '/storage/v1/object/sign/private/' + nested,
  ]);
});

storageTest('rotation inside fake fetch binds each signed link to the dispatched project and key', async ({ store, fetch, rotate }) => {
  for (const [method, id] of [['signed', image], ['signedNamed', nested]]) {
    rotate();
    const calls = [];
    fetch(async (url, options) => {
      calls.push({ url, options });
      if (calls.length === 1) rotate(originB, keyB);
      await Promise.resolve();
      return Response.json({ signedURL: signedPath(id) });
    });
    assert.equal(await store[method](id), originA + '/storage/v1' + signedPath(id));
    assert.equal(await store[method](id), originB + '/storage/v1' + signedPath(id));
    assert.deepEqual(calls.map(call => new URL(call.url).origin), [originA, originB]);
    assert.deepEqual(calls.map(call => call.options.headers.apikey), [keyA, keyB]);
    assert.deepEqual(calls.map(call => call.options.headers.Authorization), ['Bearer ' + keyA, 'Bearer ' + keyB]);
  }
});

storageTest('overlapping signing operations retain independent credential snapshots', async ({ store, fetch, rotate }) => {
  const pending = [];
  fetch((url, options) => new Promise(resolve => pending.push({ url, options, resolve })));
  const first = store.signed(image);
  rotate(originB, keyB);
  const second = store.signedNamed(nested);
  assert.equal(pending.length, 2);
  pending[1].resolve(Response.json({ signedURL: signedPath(nested) }));
  assert.equal(await second, originB + '/storage/v1' + signedPath(nested));
  pending[0].resolve(Response.json({ signedURL: signedPath(image) }));
  assert.equal(await first, originA + '/storage/v1' + signedPath(image));
  assert.deepEqual(pending.map(call => call.options.headers.apikey), [keyA, keyB]);
});

storageTest('every REST public operation reads config and key exactly once without caching', async ({ store, fetch, configFile, keyFile, rotate }) => {
  const previousRead = fs.readFileSync;
  const reads = [];
  const calls = [];
  try {
    fs.readFileSync = function (file, ...args) {
      if (file === configFile || file === keyFile) reads.push(file);
      return previousRead.call(this, file, ...args);
    };
    fetch(async (url, options) => {
      calls.push({ url, options });
      const route = new URL(url).pathname.slice('/storage/v1/'.length);
      if (route === 'bucket') return Response.json([{ id: 'private', public: false }]);
      if (route.startsWith('object/sign/')) return Response.json({ signedURL: '/' + route + '?token=' + token });
      return Response.json([]);
    });
    const operations = [
      () => store.ensureBucket(), () => store.put(image, Buffer.from([0])),
      () => store.putNamed(nested, Buffer.from([1]), 'application/gzip'),
      () => store.remove(image), () => store.removeNamed(nested),
      () => store.list(17), () => store.dropEmptyBucket(),
      () => store.signed(image), () => store.signedNamed(nested),
    ];
    for (let index = 0; index < operations.length; index++) {
      rotate(originA, index % 2 ? keyB : keyA);
      reads.length = 0;
      await operations[index]();
      assert.deepEqual(reads, [configFile, keyFile], 'Each operation needs one credential snapshot');
      assert.equal(calls.at(-1).options.headers.apikey, index % 2 ? keyB : keyA);
    }
    assert.equal(calls.length, operations.length, 'No credential preflight request');
  } finally {
    fs.readFileSync = previousRead;
  }
});

storageTest('ensureBucket creation uses one snapshot across both requests and rereads next operation', async ({ store, fetch, rotate, configFile, keyFile }) => {
  const previousRead = fs.readFileSync;
  const reads = [];
  const calls = [];
  try {
    fs.readFileSync = function (file, ...args) {
      if (file === configFile || file === keyFile) reads.push(file);
      return previousRead.call(this, file, ...args);
    };
    fetch(async (url, options) => {
      calls.push({ url, options });
      if (calls.length === 1) {
        rotate(originB, keyB);
        await Promise.resolve();
        return Response.json([]);
      }
      return Response.json({ ok: true });
    });
    await store.ensureBucket();
    assert.deepEqual(reads, [configFile, keyFile]);
    assert.deepEqual(calls.map(call => new URL(call.url).origin), [originA, originA]);
    assert.deepEqual(calls.map(call => call.options.headers.apikey), [keyA, keyA]);
    assert.deepEqual(JSON.parse(calls[1].options.body), {
      id: 'private', name: 'private', public: false,
      file_size_limit: 8 * 1024 * 1024, allowed_mime_types: ['image/png'],
    });
    await store.dropEmptyBucket();
    assert.equal(new URL(calls[2].url).origin, originB);
    assert.equal(calls[2].options.headers.apikey, keyB);
  } finally {
    fs.readFileSync = previousRead;
  }
});

storageTest('PNG, nested gzip upsert, listing and deletion retain request order and body encoding', async ({ store, fetch }) => {
  const calls = [], png = Buffer.from([0, 1]), gzip = Buffer.from([2, 3]);
  const rows = [{ name: image }];
  fetch(async (url, options) => {
    calls.push({ url, options });
    return Response.json(url.endsWith('/bucket') ? [{ id: 'private', public: false }] : rows);
  });
  await store.ensureBucket();
  await store.put(image, png);
  await store.putNamed(nested, gzip, 'application/gzip');
  assert.equal(calls[1].options.headers['Content-Type'], 'image/png');
  assert.equal(calls[1].options.body, png);
  assert.equal(calls[2].options.headers['Content-Type'], 'application/gzip');
  assert.equal(calls[2].options.headers['x-upsert'], 'true');
  assert.equal(calls[2].options.body, gzip);
  assert.ok(calls[2].url.endsWith('/object/private/' + nested));
  assert.deepEqual(await store.list(17), rows);
  assert.deepEqual(JSON.parse(calls[3].options.body), { prefix: '', limit: 1000, offset: 17, sortBy: { column: 'created_at', order: 'desc' } });
  await store.remove(image);
  await store.removeNamed(nested);
  await store.dropEmptyBucket();
  assert.deepEqual(JSON.parse(calls[4].options.body), { prefixes: [image] });
  assert.deepEqual(JSON.parse(calls[5].options.body), { prefixes: [nested] });
  assert.deepEqual(calls.slice(4).map(call => call.options.method), ['DELETE', 'DELETE', 'DELETE']);
  assert.ok(calls[6].url.endsWith('/bucket/private'));
  assert.equal(calls.length, 7);
  for (const { options } of calls) assert.equal(options.redirect, 'error');
});

storageTest('public buckets are refused without writes and configured creation policy is retained', async ({ store, fetch, options }) => {
  let calls = 0;
  fetch(async () => { calls++; return Response.json([{ id: 'private', public: true }]); });
  await assert.rejects(() => store.ensureBucket(), /Storage bucket must be private/);
  assert.equal(calls, 1);
  const configured = privateStorage({ ...options, fileSizeLimit: 12345, allowedMimeTypes: ['image/png', 'application/gzip'] });
  fetch(async (url, request) => {
    if (request.method === 'GET') return Response.json([]);
    assert.deepEqual(JSON.parse(request.body), {
      id: 'private', name: 'private', public: false,
      file_size_limit: 12345, allowed_mime_types: ['image/png', 'application/gzip'],
    });
    return Response.json({ ok: true });
  });
  await configured.ensureBucket();
});

storageTest('invalid image and named object messages remain stable before fetch', async ({ store, fetch }) => {
  let calls = 0;
  fetch(async () => { calls++; throw new Error('Must not fetch'); });
  for (const id of ['wrong.png', '../escape', 'A'.repeat(32) + '.png']) {
    assert.throws(() => store.put(id, Buffer.from([0])), /Invalid image id/);
    assert.throws(() => store.remove(id), /Invalid image id/);
    await assert.rejects(() => store.signed(id), /Invalid image id/);
  }
  for (const id of ['../escape', '/absolute', 'a\\b', 'a%2fb', 'a'.repeat(241)]) {
    assert.throws(() => store.putNamed(id, Buffer.from([0])), /Invalid private object name/);
    assert.throws(() => store.removeNamed(id), /Invalid private object name/);
    await assert.rejects(() => store.signedNamed(id), /Invalid private object name/);
  }
  assert.equal(calls, 0);
});

storageTest('REST configuration requires HTTPS without URL credentials, query or fragment', async ({ store, fetch, rotate, configFile, keyFile }, t) => {
  let calls = 0;
  fetch(async () => { calls++; return Response.json([]); });
  const origins = [undefined, null, 12, '', 'bad URL', 'http://fixture.invalid', 'file:///fixture',
    'ftp://fixture.invalid', 'https://user:password@fixture.invalid',
    'https://fixture.invalid?token=' + token, 'https://fixture.invalid?',
    'https://fixture.invalid#' + token, 'https://fixture.invalid#'];
  for (let index = 0; index < origins.length; index++) {
    await t.test('invalid origin ' + index, async () => {
      rotate(origins[index]);
      if (origins[index] === undefined) fs.writeFileSync(configFile, '{}');
      await assert.rejects(() => store.list(), safeError('Invalid private storage configuration'));
    });
  }
  fs.writeFileSync(configFile, '{"url":"' + providerBody);
  await assert.rejects(() => store.list(), safeError('Invalid private storage configuration'));
  rotate();
  for (const key of ['', ' \n ', keyA + '\r\nAuthorization: ' + keyB]) {
    fs.writeFileSync(keyFile, key);
    await assert.rejects(() => store.list(), safeError('Invalid private storage configuration'));
  }
  fs.unlinkSync(keyFile);
  await assert.rejects(() => store.list(), safeError('Invalid private storage configuration'));
  fs.unlinkSync(configFile);
  await assert.rejects(() => store.list(), safeError('Invalid private storage configuration'));
  assert.equal(calls, 0);
});

storageTest('accepted base URLs retain origin semantics, fixture.invalid and explicit ports', async ({ store, fetch, rotate }) => {
  const urls = [];
  fetch(async url => { urls.push(url); return Response.json([]); });
  rotate('https://fixture.invalid', '  ' + keyA + '\n');
  await store.list();
  rotate('https://FiXtUrE.invalid:443/ignored/base/');
  await store.list();
  rotate('https://fixture.invalid:9443/ignored/base');
  await store.list();
  assert.deepEqual(urls, [
    'https://fixture.invalid/storage/v1/object/list/private',
    'https://fixture.invalid/storage/v1/object/list/private',
    'https://fixture.invalid:9443/storage/v1/object/list/private',
  ]);
});

storageTest('redirect refusal is sanitized and never retries with credentials', async ({ store, fetch }) => {
  let calls = 0;
  fetch(async (url, options) => {
    calls++;
    if (options.redirect === 'error') throw new TypeError('Authorization: Bearer ' + keyA + ' ' + token);
    return Response.json([]);
  });
  await assert.rejects(() => store.list(), safeError('Private storage request failed'));
  assert.equal(calls, 1);
});

storageTest('non-OK bodies are cancelled without parsing or exposing provider content', async ({ store, fetch }) => {
  for (const status of [302, 403, 500]) {
    for (const cancelFails of [false, true]) {
      let cancelled = 0, parsed = 0, calls = 0;
      fetch(async () => {
        calls++;
        return {
          ok: false, status,
          body: { cancel: async () => { cancelled++; if (cancelFails) throw new Error(providerBody + token); } },
          json: async () => { parsed++; throw new Error(providerBody + keyA); },
        };
      });
      await assert.rejects(() => store.remove(image), safeError('Private storage request failed: ' + status));
      assert.equal(cancelled, 1);
      assert.equal(parsed, 0);
      assert.equal(calls, 1);
    }
  }
});

storageTest('204 responses dispose unused bodies even when cancellation fails', async ({ store, fetch }) => {
  for (const cancelFails of [false, true]) {
    let cancelled = 0, parsed = 0;
    fetch(async () => ({
      ok: true, status: 204,
      body: { cancel: async () => { cancelled++; if (cancelFails) throw new Error(providerBody); } },
      json: async () => { parsed++; throw new Error(providerBody); },
    }));
    assert.equal(await store.removeNamed(nested), null);
    assert.equal(cancelled, 1);
    assert.equal(parsed, 0);
  }
  fetch(async () => new Response(null, { status: 204 }));
  assert.equal(await store.dropEmptyBucket(), null);
});

storageTest('invalid fetch responses, JSON and bucket schemas yield sanitized errors', async ({ store, fetch }) => {
  const invalidResponses = [
    undefined, null, {}, { ok: true, status: '200' },
    { ok: true, status: 200, json: async () => { throw new Error(providerBody + keyA + token); } },
    { ok: false, status: keyA + providerBody },
  ];
  for (const response of invalidResponses) {
    fetch(async () => response);
    await assert.rejects(() => store.list(), safeError('Invalid private storage response'));
  }
  for (const body of [providerBody, 'null', '42', '"' + providerBody + '"']) {
    fetch(async () => new Response(body));
    await assert.rejects(() => store.list(), safeError('Invalid private storage response'));
  }
  for (const body of [{}, [null], [{ id: 'private' }]]) {
    fetch(async () => Response.json(body));
    await assert.rejects(() => store.ensureBucket(), safeError('Invalid private storage response'));
  }
});

storageTest('fetch failures redact keys, authorization, signed tokens and provider bodies', async ({ store, fetch }) => {
  fetch(async () => {
    throw new Error('Authorization: Bearer ' + keyA + ' ' + token + ' ' + providerBody, { cause: new Error(keyB) });
  });
  await assert.rejects(() => store.signed(image), safeError('Private storage request failed'));
});

storageTest('S3 delegation signs PNG and nested keys with current signed methods without REST or fetch', async ({ options, configFile, keyFile, s3File, fetch }) => {
  fs.writeFileSync(s3File, JSON.stringify({
    endpoint: 'https://fixture.invalid/storage/v1/s3',
    accessKeyId: 'nx260-fake-access', secretAccessKey: 'nx260-fake-secret', region: 'ap-south-1',
  }));
  fs.unlinkSync(configFile);
  fs.unlinkSync(keyFile);
  let calls = 0;
  fetch(async () => { calls++; throw new Error('S3 signing must not fetch'); });
  const delegated = privateStorage({ ...options, disableS3: false });
  const direct = s3Storage({ s3File, bucket: 'private' });
  for (const [method, id] of [['signed', image], ['signedNamed', nested]]) {
    const actual = new URL(await delegated[method](id));
    const expected = new URL(await direct[method](id));
    assert.equal(actual.origin, expected.origin);
    assert.equal(actual.pathname, expected.pathname);
    assert.equal(actual.pathname, '/storage/v1/s3/private/' + id);
    assert.equal(actual.searchParams.get('X-Amz-Expires'), '60');
    assert.ok(actual.searchParams.get('X-Amz-Signature'));
  }
  await assert.rejects(() => delegated.signedNamed('../escape'), /Invalid private object name/);
  await assert.rejects(() => delegated.ensureBucket(), /Provision and verify private bucket/);
  assert.equal(calls, 0);
});
