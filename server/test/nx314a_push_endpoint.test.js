import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from '../src/api/platform_push.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';

const endpointBase = 'https://fcm.googleapis.com/fcm/send/';
const keys = () => ({ p256dh: 'a'.repeat(80), auth: 'b'.repeat(22) });
const subscription = endpoint => ({ endpoint, keys: keys() });
const isError = (status, code) => error => {
  assert.equal(error.status, status);
  assert.equal(error.code, code);
  assert.equal(error.message, code);
  return true;
};

// Exercise the real registered service; the fake records every transaction/read/write.
function memoryFake({ active = ['a', 'b'], beforeTx = () => {} } = {}) {
  const calls = [], rows = new Map();
  const q = {
    async one(sql, params) {
      calls.push({ method: 'one', sql, params });
      if (sql.startsWith('SELECT id FROM accounts')) {
        assert.match(sql, /status='active' FOR UPDATE/);
        return active.includes(params[0]) ? { id: params[0] } : null;
      }
      if (sql.startsWith('SELECT account_id FROM game.push_subscription')) return rows.get(params[0]) || null;
      if (sql.startsWith('SELECT count(*)')) return { n: [...rows.values()].filter(row => row.account_id === params[0]).length };
      assert.fail('unexpected read: ' + sql);
    },
    async query(sql, params) {
      calls.push({ method: 'query', sql, params });
      if (sql.startsWith('INSERT INTO game.push_subscription')) {
        const [account_id, endpoint, p256dh, auth] = params;
        rows.set(endpoint, { account_id, endpoint, p256dh, auth, enabled: true });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('DELETE FROM game.push_subscription')) {
        const [accountId, endpoint] = params;
        if (rows.get(endpoint)?.account_id === accountId) rows.delete(endpoint);
        return { rows: [], rowCount: 0 };
      }
      assert.fail('unexpected write: ' + sql);
    },
  };
  return { calls, rows, db: { ...q, async tx(fn) { beforeTx(); calls.push({ method: 'tx' }); return fn(q); } } };
}

async function harness(options = {}) {
  const fake = memoryFake(options), services = new Map(), routes = [];
  await register({
    db: fake.db,
    get: name => services.get(name),
    provide: (name, service) => services.set(name, service),
    http: Object.fromEntries(['get', 'post'].map(method => [method, (path, handler, options) => {
      routes.push({ method: method.toUpperCase(), path, handler, options });
    }])),
  });
  assert.ok(services.get('platformPush'), 'register must provide the real platformPush service');
  return { ...fake, push: services.get('platformPush'), routes, services };
}

function observeURL(t) {
  const NativeURL = globalThis.URL, parses = [];
  t.mock.method(globalThis, 'URL', function (...args) {
    parses.push(args);
    return new NativeURL(...args);
  });
  return parses;
}

test('NX314a T4 primary credentials reject bad_subscription before any DB call or insert', async t => {
  const { push, calls, rows } = await harness();
  const outcome = await push.subscribe('a', {
    endpoint: 'https://user:pass@fcm.googleapis.com/fcm/send/test',
    keys: { p256dh: 'a'.repeat(80), auth: 'b'.repeat(22) },
  }).then(value => ({ value }), error => ({ error }));
  t.diagnostic(JSON.stringify({ resolved: !!outcome.value, result: outcome.value,
    error: outcome.error?.code, dbCalls: calls.length, inserts: rows.size }));
  assert.equal(outcome.error?.code, 'bad_subscription', 'credentials must reject, even when the parsed provider hostname is allowed');
  assert.equal(outcome.error.status, 400);
  assert.deepEqual(calls, [], 'rejection must precede the transaction, reads and writes');
  assert.equal(rows.size, 0);
});

const validEndpoints = [
  ['fcm', endpointBase + 'test'],
  ['mozilla', 'https://updates.push.services.mozilla.com/wpush/v2/test'],
  ['apple exact host', 'https://web.push.apple.com/Q/test'],
  ['apple subdomain', 'https://region.push.apple.com/Q/test'],
  ['apple nested subdomain', 'https://a.region.push.apple.com/Q/test'],
  ['windows subdomain', 'https://region.notify.windows.com/w/?token=test'],
  ['windows nested subdomain', 'https://a.region.notify.windows.com/w/test'],
  ['explicit default port', 'https://fcm.googleapis.com:443/fcm/send/test'],
  ['opaque encoded path and query', endpointBase + '%2f%2F%25?opaque=%23%40%5C%00%0D%0A%09%20%7F&x=a+b&x=%2f%2F'],
  ['at sign in path', endpointBase + 'test@device'],
  ['at sign in query', endpointBase + 'test?token=@device&other=x@y'],
  ['case and dot segments retain identity', 'https://FCM.GOOGLEAPIS.COM:443/fcm/../send/%2f?b=2&a=1'],
  ['2048 code units', endpointBase + 'x'.repeat(2048 - endpointBase.length)],
  ['2048 code units including astral path', endpointBase + 'x'.repeat(2046 - endpointBase.length) + '\u{1f642}'],
];
for (const [name, endpoint] of validEndpoints) {
  test('NX314a T1/T3 accepts ' + name + ' and preserves endpoint/key identity', async () => {
    const { push, rows, calls } = await harness();
    const sub = subscription(endpoint);
    assert.deepEqual(await push.subscribe('a', sub), { enabled: true });
    assert.deepEqual([...rows.keys()], [endpoint]);
    assert.deepEqual(rows.get(endpoint), { account_id: 'a', endpoint, ...sub.keys, enabled: true });
    assert.equal(calls[0].method, 'tx');
    assert.deepEqual(calls.find(call => call.method === 'query').params, ['a', endpoint, sub.keys.p256dh, sub.keys.auth]);
  });
}

const badEndpoints = [
  ['username credentials', 'https://user@fcm.googleapis.com/test'],
  ['password credentials', 'https://:pass@fcm.googleapis.com/test'],
  ['encoded credentials', 'https://%75ser:%70ass@fcm.googleapis.com/test'],
  ['empty userinfo', 'https://@fcm.googleapis.com/test'],
  ['empty userinfo and password', 'https://:@fcm.googleapis.com/test'],
  ['repeated authority at sign', 'https://@@fcm.googleapis.com/test'],
  ['non-default port 444', 'https://fcm.googleapis.com:444/test'],
  ['non-default port 80', 'https://fcm.googleapis.com:80/test'],
  ['non-default port zero', 'https://fcm.googleapis.com:0/test'],
  ['fragment', endpointBase + 'test#part'],
  ['bare fragment delimiter', endpointBase + 'test#'],
  ['fragment after opaque query', endpointBase + 'test?q=%23#'],
  ['backslash in authority', 'https://fcm.googleapis.com\\test'],
  ['backslash in path', endpointBase + 'test\\device'],
  ['backslash in query', endpointBase + 'test?q=\\'],
  ['http', 'http://fcm.googleapis.com/test'],
  ['invalid URL', 'https://[invalid/test'],
  ['relative URL', '/fcm/send/test'],
  ['empty endpoint', ''],
  ['lookalike fcm host', 'https://fcm.googleapis.com.invalid/test'],
  ['lookalike mozilla host', 'https://updates.push.services.mozilla.com.invalid/test'],
  ['lookalike apple suffix', 'https://evilpush.apple.com/test'],
  ['lookalike windows suffix', 'https://evilnotify.windows.com/test'],
  ['bare apple parent outside existing allowlist', 'https://push.apple.com/test'],
  ['bare windows parent outside existing allowlist', 'https://notify.windows.com/test'],
  ['2049 code units', endpointBase + 'x'.repeat(2049 - endpointBase.length), true],
  ['2049 code units including astral path', endpointBase + 'x'.repeat(2047 - endpointBase.length) + '\u{1f642}', true],
  ['undefined endpoint', undefined, true], ['null endpoint', null, true],
  ['numeric endpoint', 123, true], ['boolean endpoint', true, true],
  ['bigint endpoint', 1n, true], ['symbol endpoint', Symbol('endpoint'), true],
  ['array endpoint', [endpointBase + 'test'], true],
  ['boxed string endpoint', new String(endpointBase + 'test'), true],
  ['URL object endpoint', new URL(endpointBase + 'test'), true],
  ['coercible object endpoint', { toString: () => endpointBase + 'test' }, true],
  ['uncoercible object endpoint', { toString() { assert.fail('must not coerce endpoint'); } }, true],
];
// All C0/C1 controls, DEL and every ECMAScript whitespace code point, not just examples.
const forbiddenCodes = [...new Set([
  ...Array.from({ length: 33 }, (_, index) => index),
  ...Array.from({ length: 33 }, (_, index) => 0x7f + index),
  0xa0, 0x1680, ...Array.from({ length: 11 }, (_, index) => 0x2000 + index),
  0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff,
])];
for (const code of forbiddenCodes) {
  const label = 'U+' + code.toString(16).padStart(4, '0').toUpperCase();
  badEndpoints.push([label + ' in path', endpointBase + 'te' + String.fromCodePoint(code) + 'st']);
}
for (const [name, endpoint] of [
  ['leading space', ' ' + endpointBase + 'test'],
  ['trailing space', endpointBase + 'test '],
  ['authority TAB', 'https://fcm.google\tapis.com/test'],
  ['query CR', endpointBase + 'test?q=a\rb'],
  ['query LF', endpointBase + 'test?q=a\nb'],
  ['query Unicode whitespace', endpointBase + 'test?q=a\u00a0b'],
]) badEndpoints.push([name, endpoint]);

for (const [name, endpoint, noParse = false] of badEndpoints) {
  test('NX314a T1/T3 rejects ' + name + ' with zero DB calls', async t => {
    const { push, calls, rows } = await harness();
    const parses = observeURL(t);
    await assert.rejects(push.subscribe('a', subscription(endpoint)), isError(400, 'bad_subscription'));
    assert.deepEqual(calls, [], 'invalid input must not start a transaction or perform any DB operation');
    assert.equal(rows.size, 0);
    assert.ok(parses.length <= 1, 'never parse an endpoint twice');
    if (noParse) assert.equal(parses.length, 0, 'primitive type and code-unit length must be checked before URL parsing');
  });
}

test('NX314a T1 parses the complete valid endpoint exactly once before db.tx', async t => {
  const parses = observeURL(t), endpoint = validEndpoints[8][1];
  const { push } = await harness({ beforeTx: () => assert.deepEqual(parses, [[endpoint]]) });
  await push.subscribe('a', subscription(endpoint));
  assert.deepEqual(parses, [[endpoint]], 'parse the complete URL without a base or normalization');
});

const badSubscriptions = [
  ['missing subscription', undefined], ['null subscription', null],
  ['missing keys', { endpoint: endpointBase + 'test' }],
  ['null keys', { endpoint: endpointBase + 'test', keys: null }],
  ...[
    ['missing p256dh', { p256dh: undefined }], ['missing auth', { auth: undefined }],
    ['short p256dh', { p256dh: 'a'.repeat(39) }], ['long p256dh', { p256dh: 'a'.repeat(151) }],
    ['invalid p256dh alphabet', { p256dh: '+'.repeat(80) }], ['non-string p256dh', { p256dh: 123 }],
    ['short auth', { auth: 'b'.repeat(15) }], ['long auth', { auth: 'b'.repeat(101) }],
    ['invalid auth alphabet', { auth: '/'.repeat(22) }], ['non-string auth', { auth: [] }],
  ].map(([name, invalid]) => [name, { endpoint: endpointBase + 'test', keys: { ...keys(), ...invalid } }]),
];
for (const [name, sub] of badSubscriptions) {
  test('NX314a T2 retains key validation: ' + name + ' before DB', async () => {
    const { push, calls } = await harness();
    await assert.rejects(push.subscribe('a', sub), isError(400, 'bad_subscription'));
    assert.deepEqual(calls, []);
  });
}
for (const [p256dh, auth] of [['a'.repeat(40), 'b'.repeat(16)], ['_'.repeat(150), '-'.repeat(100)]]) {
  test(`NX314a T2 retains key boundary lengths ${p256dh.length}/${auth.length}`, async () => {
    const { push, rows } = await harness();
    const endpoint = endpointBase + 'key-boundary';
    assert.deepEqual(await push.subscribe('a', { endpoint, keys: { p256dh, auth } }), { enabled: true });
    assert.deepEqual(rows.get(endpoint), { account_id: 'a', endpoint, p256dh, auth, enabled: true });
  });
}

test('NX314a T2/T3 renewal at cap, ownership, unsubscribe and active-account lock remain intact', async () => {
  const { push, rows, calls } = await harness();
  const endpoints = Array.from({ length: 6 }, (_, i) => endpointBase + 'cap-' + i);
  for (const endpoint of endpoints.slice(0, 5)) await push.subscribe('a', subscription(endpoint));
  rows.get(endpoints[0]).enabled = false;
  const renewed = { p256dh: 'c'.repeat(40), auth: 'd'.repeat(16) };
  assert.deepEqual(await push.subscribe('a', { endpoint: endpoints[0], keys: renewed }), { enabled: true });
  assert.deepEqual(rows.get(endpoints[0]), { account_id: 'a', endpoint: endpoints[0], ...renewed, enabled: true });
  assert.equal(rows.size, 5);
  const before = [...rows.entries()].map(([key, value]) => [key, { ...value }]);
  await assert.rejects(push.subscribe('a', subscription(endpoints[5])), isError(429, 'subscription_limit'));
  await assert.rejects(push.subscribe('b', subscription(endpoints[0])), isError(409, 'subscription_owned'));
  const start = calls.length;
  await assert.rejects(push.subscribe('inactive', subscription(endpoints[5])), isError(403, 'account_deleted'));
  assert.deepEqual(calls.slice(start).map(call => call.method), ['tx', 'one']);
  assert.deepEqual([...rows.entries()], before, 'business rejections must preserve all rows and keys');
  assert.deepEqual(await push.unsubscribe('b', endpoints[0]), { enabled: false });
  assert.equal(rows.size, 5, 'another account cannot unsubscribe the owner');
  assert.deepEqual(await push.unsubscribe('a', endpoints[0]), { enabled: false });
  await push.subscribe('a', subscription(endpoints[5]));
  assert.equal(rows.size, 5);
  assert.ok(!rows.has(endpoints[0]) && rows.has(endpoints[5]));
});

test('NX314a T2 route definitions, auth/actor gate forwarding and response vocabulary remain intact', async () => {
  const { push, services, routes, calls, rows } = await harness();
  assert.deepEqual(routes.map(({ method, path, options }) => ({ method, path, options })), [
    { method: 'GET', path: '/v1/platform/push/key', options: undefined },
    { method: 'POST', path: '/v1/platform/push/subscribe', options: { bodyLimit: 4096 } },
    { method: 'POST', path: '/v1/platform/push/unsubscribe', options: { bodyLimit: 4096 } },
  ]);
  const admissions = [];
  let rejection;
  services.set('platform', { async account(req, options) {
    admissions.push({ req, options });
    if (rejection) throw rejection;
    return 'a';
  } });
  const req = { json: subscription(endpointBase + 'route') };
  assert.deepEqual(await routes[1].handler(req), { enabled: true });
  assert.deepEqual(admissions.shift(), { req, options: undefined });
  assert.deepEqual(await routes[2].handler(req), { enabled: false });
  assert.deepEqual(admissions.shift(), { req, options: { gate: false } });
  for (const [status, code] of [[401, 'unauthorized'], [403, 'banned'], [403, 'playtime_over']]) {
    rejection = Object.assign(new Error(code), { status, code });
    calls.length = 0;
    await assert.rejects(routes[1].handler(req), isError(status, code));
    assert.deepEqual(calls, [], 'actor rejection precedes endpoint persistence');
    assert.equal(rows.size, 0);
  }
  assert.equal(typeof push.publicKey, 'function');
  assert.equal(typeof push.send, 'function');
  // Never invoke either: this fixture uses no VAPID keys or push transport.
});

test('NX314a T3 PGlite memory roundtrip preserves raw endpoint identity and renewal/unsubscribe', { timeout: 60000 }, async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await migrate(db);
    const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const services = new Map();
    await register({ db, provide: (name, service) => services.set(name, service), http: { get() {}, post() {} } });
    const push = services.get('platformPush');
    const endpoint = 'https://FCM.GOOGLEAPIS.COM:443/fcm/../send/test@device?q=%23%40%5C%0A&x=a+b&x=%2f';
    await push.subscribe(account, subscription(endpoint));
    const read = () => db.one('SELECT account_id,endpoint,p256dh,auth,enabled FROM game.push_subscription WHERE endpoint=$1', [endpoint]);
    assert.deepEqual(await read(), { account_id: account, endpoint, ...keys(), enabled: true });
    await db.query('UPDATE game.push_subscription SET enabled=false WHERE endpoint=$1', [endpoint]);
    const renewed = { p256dh: 'c'.repeat(40), auth: 'd'.repeat(16) };
    await push.subscribe(account, { endpoint, keys: renewed });
    assert.deepEqual(await read(), { account_id: account, endpoint, ...renewed, enabled: true });
    assert.equal(Number((await db.one('SELECT count(*) AS n FROM game.push_subscription WHERE account_id=$1', [account])).n), 1);
    assert.deepEqual(await push.unsubscribe(account, endpoint), { enabled: false });
    assert.equal(await read(), null);
  } finally { await db.close(); }
});
