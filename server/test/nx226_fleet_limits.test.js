import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { bootTestServer } from './helpers/client.mjs';
import { FEATURES } from '../src/main.js';
import { LIMITS } from '../src/game/ratelimit.js';
import { register as registerFleetApi } from '../src/api/fleet.js';
import { runRouteCensus } from '../scripts/route_census.mjs';

const root = new URL('../../', import.meta.url);
const read = file => fs.readFile(new URL(file, root), 'utf8');
const readJson = async file => JSON.parse(await read(file));
const key = row => `${row.mode} ${row.method} ${row.template} ${row.probe}`;
const evidence = async (name, value) => {
  if (process.env.OUT) await fs.writeFile(path.join(process.env.OUT,
    `${process.env.NX226_PHASE || 'final'}-${name}.json`), JSON.stringify(value, null, 2) + '\n');
};
const refusedChecks = name => [
  { name: 'platformIp', bucket: 'ip', rejected: false },
  { name, bucket: 'account', rejected: true },
];
function rateReply(reply) {
  assert.equal(reply.status, 429);
  assert.deepEqual(Object.keys(reply.body).sort(), ['error', 'retryAfterS']);
  assert.equal(reply.body.error, 'rate_limited');
  assert.ok(Number.isInteger(reply.body.retryAfterS) && reply.body.retryAfterS >= 1);
  assert.equal(reply.retryAfter, String(reply.body.retryAfterS));
  assert.equal(reply.text, JSON.stringify({ error: 'rate_limited', retryAfterS: reply.body.retryAfterS }));
}
function burstMargin(replies, elapsedS, name) {
  const [rate, burst] = LIMITS[name], accepted = replies.filter(row => row.status !== 429).length;
  assert.ok(accepted >= burst && accepted <= burst + Math.ceil(rate * elapsedS),
    `${name}: ${accepted} accepted, burst ${burst}, elapsed ${elapsedS}s`);
  assert.ok(replies.some(row => row.status === 429), `${name} must refuse an oversized concurrent burst`);
  assert.ok(replies.every(row => row.status < 500), 'business responses must not become service failures');
}

async function accountFixture(app, index) {
  const label = 'FleetLimit' + index;
  const { id } = await app.db.one(`WITH account AS (
    INSERT INTO accounts(age_band,created_at,play_seconds) VALUES('18+',$1,7200) RETURNING id
  ), character AS (
    INSERT INTO characters(account_id,nickname,discriminator,display_name) SELECT id,$2,1000,$2 FROM account
  ) INSERT INTO identities(provider,subject,account_id)
    SELECT 'google','nx226:' || id,id FROM account RETURNING account_id AS id`,
  [new Date(Date.now() - 8 * 86400000), label]);
  await app.db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,10)", [id]);
  await app.db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
    VALUES($1,$2,'fixture',5000000,5000000,1)`, [id, 'nx226:' + id]);
  await app.get('playtime').usedTodayS(id);
  const live = app.get('sessions').create(id);
  Object.assign(live, { ageBand: '18+', state: 'active', conn: { send: () => 1, close() {} },
    displayName: label, playSeconds: 7200, accountCreatedMs: Date.now() - 8 * 86400000,
    lastActiveMs: app.nowMs(), lastAcceptT: Math.floor(app.nowMs()), blocked: new Set(), channel: 1 });
  assert.equal((await app.get('quest3Authority').context(id))?.canPlay, true, 'real authority accepts the adult fixture');
  return { id, live, token: await app.get('auth').issueAccess({ id, kind: 'guest' }) };
}

test('NX226 real fleet HTTP uses the shared named account buckets', { timeout: 120000 }, async t => {
  const dir = await fs.mkdtemp(path.join(process.env.OUT || os.tmpdir(), 'nx226-http-'));
  const previousFlag = process.env.V2_ENABLED, previousVapid = process.env.HP_PLATFORM_VAPID_FILE;
  const traces = new Map(), context = new AsyncLocalStorage();
  let server, serial = 0, address = 0;
  try {
    process.env.V2_ENABLED = 'true';
    process.env.HP_PLATFORM_VAPID_FILE = path.join(dir, 'test-vapid.json');
    const observe = ['nx226-observe', { register(app) {
      app.http.use(req => {
        const trace = traces.get(req.headers['x-nx226']);
        if (trace) { trace.ip = req.ip; context.enterWith(trace); }
      });
    } }];
    const observeLimits = ['nx226-observe-limits', { register(app) {
      const service = app.get('ratelimit'), check = service.checkHttp;
      service.checkHttp = (name, bucketKey, options) => {
        const result = check(name, bucketKey, options), trace = context.getStore();
        trace?.checks.push({ name, bucket: bucketKey === trace.accountId ? 'account' : bucketKey === trace.ip ? 'ip' : 'other', rejected: !!result });
        return result;
      };
    } }];
    server = await bootTestServer({ DATA_DIR: dir, QUEST3_ENABLED: 'true', HP_VOICE_ENABLED: 'false', TRUST_PROXY: 'cloudflare' },
      { features: [observe, ...FEATURES.flatMap(feature => feature[0] === 'game/ratelimit' ? [feature, observeLimits] : [feature])] });
    const { app, game } = server, accounts = [];
    for (let i = 0; i < 18; i++) accounts.push(await accountFixture(app, i));
    const [a, b, c] = accounts;
    const auth = app.get('auth'), verify = auth.verifyAccess;
    auth.verifyAccess = async (...args) => {
      const trace = context.getStore();
      if (trace) trace.verifications++;
      return verify(...args);
    };
    const ip = () => '198.51.100.' + ++address;
    async function request(fixture, method, route, body, address, bearer = fixture?.token) {
      const traceId = String(++serial), trace = { accountId: fixture?.id, checks: [], verifications: 0 };
      traces.set(traceId, trace);
      if (fixture) fixture.live.lastAcceptT = Math.floor(app.nowMs());
      const headers = { 'x-nx226': traceId, 'cf-connecting-ip': address };
      if (bearer) headers.authorization = 'Bearer ' + bearer;
      if (body) headers['content-type'] = 'application/json';
      try {
        const response = await fetch(game + route, { method, headers, body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(15000) });
        const text = await response.text();
        return { requestId: body?.requestId, method, route, status: response.status, text,
          body: text ? JSON.parse(text) : null, retryAfter: response.headers.get('retry-after'),
          cacheControl: response.headers.get('cache-control'), checks: [...trace.checks], verifications: trace.verifications };
      } finally { traces.delete(traceId); }
    }
    const licence = () => ({ action: 'licence', requestId: 'nx226_' + randomUUID() });
    async function burst(name, calls) {
      const started = performance.now(), replies = await Promise.all(calls.map(call => call()));
      const elapsedS = (performance.now() - started) / 1000;
      await evidence(name, { elapsedS, replies });
      console.log('NX226_BURST ' + JSON.stringify({ name, elapsedS, accepted: replies.filter(row => row.status !== 429).length,
        rejected: replies.filter(row => row.status === 429).length }));
      return { replies, elapsedS };
    }

    await t.test('3a: sixteen valid fleet writes are limited before receipt commits', async () => {
      const address = ip();
      const { replies, elapsedS } = await burst('writes', Array.from({ length: 16 }, () =>
        () => request(a, 'POST', '/v1/fleet', licence(), address)));
      assert.ok(replies.some(row => row.status === 429), 'fleet POST must return a named 429 on base-red');
      burstMargin(replies, elapsedS, 'platformWrite');
      assert.ok(replies.some(row => row.status === 200 && row.body.ok === true), 'a valid licence must commit');
      for (const reply of replies) assert.equal(reply.verifications, 1, 'verify the bearer once per fleet request');
      for (const reply of replies.filter(row => row.status === 429)) {
        rateReply(reply);
        assert.deepEqual(reply.checks, refusedChecks('platformWrite'));
        const receipt = await app.db.one('SELECT count(*)::int AS n FROM v2_fleet_receipts WHERE account_id=$1 AND request_id=$2', [a.id, reply.requestId]);
        assert.equal(receipt.n, 0, 'a refused request must leave no receipt');
      }
    });

    await t.test('3b: fleet and economy share one platformWrite allowance for account C', async () => {
      const address = ip();
      const { replies, elapsedS } = await burst('shared', Array.from({ length: 16 }, (_, i) => i % 2 === 0
        ? () => request(c, 'POST', '/v1/fleet', licence(), address)
        : () => request(c, 'POST', '/v1/economy', {}, address)));
      burstMargin(replies, elapsedS, 'platformWrite');
      for (const reply of replies.filter(row => row.status === 429)) {
        rateReply(reply);
        assert.ok(reply.checks.some(check => check.name === 'platformWrite' && check.bucket === 'account' && check.rejected));
        if (reply.route === '/v1/fleet') assert.deepEqual(reply.checks, refusedChecks('platformWrite'));
      }
    });

    await t.test('3c: forty-six fleet reads exhaust platformRead for account A', async () => {
      const address = ip();
      const { replies, elapsedS } = await burst('reads', Array.from({ length: 46 }, () =>
        () => request(a, 'GET', '/v1/fleet', undefined, address)));
      assert.ok(replies.some(row => row.status === 429), 'fleet GET must return a named 429 on base-red');
      burstMargin(replies, elapsedS, 'platformRead');
      for (const reply of replies) assert.equal(reply.verifications, 1, 'verify the bearer once per fleet read');
      for (const reply of replies.filter(row => row.status === 429)) {
        rateReply(reply);
        assert.deepEqual(reply.checks, refusedChecks('platformRead'));
      }
      assert.ok(replies.filter(row => row.status !== 429).every(row => row.status === 200 && row.cacheControl === 'private, no-store'));
    });

    await t.test('3d: account B can read and buy a licence after A is throttled', async () => {
      const address = ip(), state = await request(b, 'GET', '/v1/fleet', undefined, address);
      assert.equal(state.status, 200);
      assert.equal(state.cacheControl, 'private, no-store');
      const head = await request(b, 'HEAD', '/v1/fleet', undefined, address);
      assert.equal(head.status, 200);
      assert.equal(head.text, '');
      assert.deepEqual(head.checks, [
        { name: 'platformIp', bucket: 'ip', rejected: false },
        { name: 'platformRead', bucket: 'account', rejected: false },
      ]);
      const result = await request(b, 'POST', '/v1/fleet', licence(), address);
      assert.equal(result.status, 200);
      assert.equal(result.body.ok, true);
    });

    await t.test('3e: missing, malformed and badly signed tokens never spend an account bucket', async () => {
      const parts = a.token.split('.');
      parts[2] = (parts[2][0] === 'A' ? 'B' : 'A') + parts[2].slice(1);
      const cases = [[null, 'missing'], ['malformed', 'malformed'], [parts.join('.'), 'bad_signature']];
      const replies = [];
      for (const method of ['GET', 'POST']) for (const [bearer, label] of cases) {
        const reply = await request(a, method, '/v1/fleet', method === 'POST' ? licence() : undefined, ip(), bearer);
        replies.push({ label, ...reply });
      }
      await evidence('unauthorized', replies);
      for (const reply of replies) {
        assert.equal(reply.status, 401, reply.label);
        assert.deepEqual(reply.body, { error: 'unauthorized' });
        assert.deepEqual(reply.checks, [{ name: 'platformIp', bucket: 'ip', rejected: false }]);
        assert.equal(reply.verifications, reply.label === 'missing' ? 0 : 1);
      }
    });
  } finally {
    try { await server?.app.stop(); }
    finally {
      if (previousFlag === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = previousFlag;
      if (previousVapid === undefined) delete process.env.HP_PLATFORM_VAPID_FILE; else process.env.HP_PLATFORM_VAPID_FILE = previousVapid;
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

test('NX226 route-selected limits precede identity work and preserve handler errors', async () => {
  const id = '12345678-1234-4234-8234-123456789abc';
  function fixture({ reject, claims = { sub: id }, row = { status: 'active', age_band: '18+' }, authority = { canPlay: true }, broken } = {}) {
    const events = [], routes = new Map(), services = new Map([
      ['auth', { async verifyAccess() { events.push('verify'); return claims; } }],
      ['ratelimit', { checkHttp(name, key, options) {
        events.push(name);
        assert.equal(key, name === 'platformIp' ? '198.51.100.1' : id);
        assert.deepEqual(options, name === 'platformIp' ? { ip: true } : undefined);
        return name === reject ? { retryAfterS: 3 } : null;
      } }],
      ['quest3Authority', { async context() { events.push('authority'); if (broken === 'authority') throw Error('offline'); return authority; } }],
      ['fleet', { async state() { events.push('state'); if (broken === 'fleet') throw Error('offline'); return { ok: true }; },
        async transact() { events.push('transact'); return { ok: true }; } }],
    ]);
    const app = { config: { v2: { enabled: true } }, has: name => services.has(name), get: name => services.get(name),
      db: { async one() { events.push('db'); if (broken === 'db') throw Error('offline'); return row; } },
      http: { get: (route, fn) => routes.set('GET', fn), post: (route, fn, options) => { assert.equal(options.bodyLimit, 1024); routes.set('POST', fn); } } };
    registerFleetApi(app);
    let response;
    const res = { json: (body, status, headers) => (response = { body, status, headers }) };
    const req = { ip: '198.51.100.1', headers: { authorization: 'Bearer synthetic' }, json: {} };
    return { events, services, req, async call(method) {
      response = undefined;
      const result = await routes.get(method)(req, res);
      return response ?? result;
    } };
  }
  for (const [method, name, operation] of [['GET', 'platformRead', 'state'], ['POST', 'platformWrite', 'transact']]) {
    const allowed = fixture();
    allowed.req.method = method === 'GET' ? 'POST' : 'GET';
    await allowed.call(method);
    assert.deepEqual(allowed.events, ['platformIp', 'verify', name, 'db', 'authority', operation], 'the route determines the bucket');
    for (const reject of ['platformIp', name]) {
      const limited = fixture({ reject }), result = await limited.call(method);
      assert.deepEqual(result, { status: 429, body: { error: 'rate_limited', retryAfterS: 3 }, headers: { 'retry-after': '3' } });
      assert.deepEqual(limited.events, reject === 'platformIp' ? ['platformIp'] : ['platformIp', 'verify', name]);
    }
  }
  for (const claims of [null, {}, { sub: 'unsigned-account' }]) {
    const invalid = fixture({ claims });
    await assert.rejects(invalid.call('GET'), { status: 401, message: 'unauthorized' });
    assert.deepEqual(invalid.events, ['platformIp', 'verify']);
  }
  const oversized = fixture(); oversized.req.headers.authorization = 'Bearer ' + 'x'.repeat(4097);
  await assert.rejects(oversized.call('GET'), { status: 401, message: 'unauthorized' });
  assert.deepEqual(oversized.events, ['platformIp']);
  const maximum = fixture(); maximum.req.headers.authorization = 'Bearer ' + 'x'.repeat(4096);
  await maximum.call('GET');
  assert.deepEqual(maximum.events, ['platformIp', 'verify', 'platformRead', 'db', 'authority', 'state']);
  for (const options of [{ row: null }, { row: { status: 'banned', age_band: '18+' } },
    { row: { status: 'active', age_band: '14-15' } }, { authority: null }, { authority: { canPlay: false } },
    { authority: { canPlay: true, dailyLimitReached: true } }]) {
    await assert.rejects(fixture(options).call('GET'), { status: 403, message: 'not_eligible' });
  }
  const missing = fixture(); missing.services.delete('quest3Authority');
  await assert.rejects(missing.call('GET'), { status: 503, message: 'service_unavailable' });
  for (const broken of ['db', 'authority', 'fleet']) await assert.rejects(fixture({ broken }).call('GET'), { status: 503, message: 'service_unavailable' });
});

test('NX226 census proves both fleet named policies using the read-only adapters override', { timeout: 450000 }, async t => {
  const source = await read('server/src/api/fleet.js');
  const namedLine = source.split('\n').findIndex(line => /checkHttp\([^,]+,\s*claims\.sub/.test(line)) + 1;
  const original = (await readJson('server/test/fixtures/nx102/adapters.json')).adapters;
  const adapters = original.map(adapter => adapter.template !== '/v1/fleet' ? adapter : { ...adapter,
    limiter: { kind: 'named', name: adapter.method === 'GET' ? 'platformRead' : 'platformWrite', bucket: 'account',
      source: `server/src/api/fleet.js:${namedLine || Number(adapter.source.match(/:(\d+)$/)[1])}` } });
  assert.equal(adapters.filter(row => row.template === '/v1/fleet').length, 2);
  const baseline = { schemaVersion: 1, gaps: (await readJson('server/test/fixtures/nx102/gaps.json')).gaps.filter(row => row.mode === 'on') };
  const fleetTimings = [], started = performance.now();
  const result = await runRouteCensus({ modes: ['on'], baseline, adapters, tmpRoot: process.env.OUT || os.tmpdir(),
    extraFeatures: [['nx226-census-timing', { register(app) {
      const starts = new WeakMap();
      app.http.use(req => { if (req.path === '/v1/fleet') starts.set(req, performance.now()); });
      app.http.observe((req, response) => {
        if (starts.has(req)) fleetTimings.push({ method: req.method, status: response.status, elapsedMs: performance.now() - starts.get(req) });
      });
    } }]] });
  await evidence('override-census', result);
  await evidence('census-timings', { elapsedS: (performance.now() - started) / 1000, fleetTimings });
  console.log('NX226_CENSUS ' + JSON.stringify({ ...result.totals, fleet: result.probes.filter(row => row.template === '/v1/fleet' && row.probe === 'burst') }));
  const expected = ['on GET /v1/fleet burst', 'on POST /v1/fleet burst'];
  for (const [method, name] of [['GET', 'platformRead'], ['POST', 'platformWrite']]) await t.test(method + ' fleet burst is protected', () => {
    const probe = result.probes.find(row => row.template === '/v1/fleet' && row.method === method && row.probe === 'burst');
    assert.ok(probe, 'named fleet policy must yield a protected burst: ' + JSON.stringify(result.coverageErrors.filter(row => row.template === '/v1/fleet')));
    assert.equal(probe.outcome, 'protected', JSON.stringify(probe));
    assert.equal(probe.reason, 'named_rate_rejection');
    assert.ok(probe.observed.limiterChecks.some(check => check.name === name && check.bucket === 'account' && check.rejected));
  });
  await t.test('only the two fleet burst gap keys are resolved for fleet', () => {
    const resolved = new Set(result.resolvedGaps.map(key));
    for (const value of expected) assert.ok(resolved.has(value));
    assert.deepEqual(result.resolvedGaps.filter(row => row.template === '/v1/fleet').map(key).sort(), expected);
    assert.deepEqual(result.currentGaps.filter(row => row.template === '/v1/fleet'), []);
    assert.deepEqual(result.newGaps, []);
    assert.deepEqual(result.coverageErrors, []);
  });
});

test('NX226 every Provides expression is present', async () => {
  const source = await read('server/src/api/fleet.js');
  for (const pattern of [/checkHttp\('platformIp'/, /'platformRead'/, /'platformWrite'/, /rate_limited/]) assert.match(source, pattern);
  assert.match(await read('server/test/nx226_fleet_limits.test.js'), /runRouteCensus/);
});
