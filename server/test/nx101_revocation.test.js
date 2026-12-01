import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { SignJWT, decodeJwt } from 'jose';
import { bootTestServer, getJson, testConfig } from './helpers/client.mjs';
import { guest, connectPlayer, post } from './core_util.mjs';
import { createAuth, register as registerAuth, AUTH } from '../src/api/auth.js';
import { FEATURES } from '../src/main.js';
import { eraseAccount } from '../src/admin/erase.js';
import { reconcileSupabaseAccounts } from '../src/api/supabase_user.js';

async function withServer(fn, { now, features = FEATURES, over = {} } = {}) {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hp-nx101-'));
  const previousV2 = process.env.V2_ENABLED;
  let s;
  try {
    process.env.V2_ENABLED = 'true';
    s = await bootTestServer({ ...over, DATA_DIR: dataDir, INVITE_REQUIRED: 'false' }, {
      features: features.map(([name, mod]) => name === 'api/auth'
        ? [name, { register: app => registerAuth(app, { now }) }] : [name, mod]),
    });
    return await fn(s, dataDir);
  } finally {
    try { await s?.app.stop(); }
    finally {
      if (previousV2 === undefined) delete process.env.V2_ENABLED;
      else process.env.V2_ENABLED = previousV2;
      await fs.rm(dataDir, { recursive: true, force: true });
    }
  }
}

async function filesBelow(dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...(await filesBelow(path.join(dir, e.name))).map(p => e.name + '/' + p));
    else out.push(e.name);
  }
  return out.sort();
}

const upload = (s, token, image) => getJson(s.game + '/v1/feedback/image', {
  method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'image/png' }, body: image,
});
const read = (s, token, route) => getJson(s.game + route, { headers: { authorization: 'Bearer ' + token } });

if (process.env.NX101_BENCH !== '1') {
test('NX101 real HTTP: inactive/missing image uploads reject before writing; live adult controls', async t => {
  const image = await sharp({ create: { width: 12, height: 12, channels: 3, background: 'blue' } }).png().toBuffer();
  const results = {};
  // Each case owns a different DATA_DIR, including the successful active control.
  for (const status of ['deleted', 'banned', 'missing', 'active']) {
    results[status] = await withServer(async (s, dataDir) => {
      const auth = s.app.get('auth');
      let token;
      if (status === 'missing') token = await auth.issueAccess({ id: crypto.randomUUID() });
      else {
        const a = await guest(s, 'NguoiThu');
        await connectPlayer(s, 'NguoiThu', { auth: a });
        token = a.accessToken;
        assert.equal((await read(s, token, '/v1/economy')).status, 200, 'live adult economy control');
        assert.equal((await read(s, token, '/v1/services')).status, 200, 'live adult services control');
        if (status !== 'active') {
          await s.app.db.query('UPDATE accounts SET status=$2 WHERE id=$1', [a.account.id, status]);
          auth.revoke?.(a.account.id); // The regression also runs on the signature-only base.
        }
      }
      const economy = await read(s, token, '/v1/economy');
      const services = await read(s, token, '/v1/services');
      const response = await upload(s, token, image);
      const files = await filesBelow(dataDir);
      if (response.status === 200) {
        assert.match(response.body.id, /^[a-f0-9]{32}\.png$/);
        assert.deepEqual(files, ['feedback-images/' + response.body.id]);
        assert.equal((await sharp(await fs.readFile(path.join(dataDir, files[0]))).metadata()).format, 'png');
      } else assert.deepEqual(await fs.readdir(dataDir), [], 'rejection leaves the entire owned DATA_DIR empty');
      return { upload: response.status, economy: economy.status, services: services.status, fileCount: files.length };
    });
  }
  t.diagnostic('NX101_HTTP ' + JSON.stringify(results)); // No keys, tokens or account identifiers.
  assert.deepEqual(results, {
    deleted: { upload: 401, economy: 401, services: 401, fileCount: 0 },
    banned: { upload: 403, economy: 403, services: 403, fileCount: 0 },
    missing: { upload: 401, economy: 401, services: 401, fileCount: 0 },
    active: { upload: 200, economy: 200, services: 200, fileCount: 1 },
  });
});

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const turn = () => new Promise(resolve => setImmediate(resolve));
const isHttp = (status, code) => e => e.status === status && e.code === code;

function authFixture({ one, config = testConfig() } = {}) {
  let time = 0, reads = 0;
  const rows = new Map();
  const db = { one: async (sql, args) => {
    assert.match(sql, /^SELECT status FROM accounts WHERE id\s*=\s*\$1$/);
    assert.equal(args.length, 1);
    reads++;
    return one ? one(args[0], reads) : rows.has(args[0]) ? { status: rows.get(args[0]) } : null;
  }, tx: () => assert.fail('status lookup must use the pool, never a caller transaction') };
  const auth = createAuth({ config, db, now: () => time });
  return { auth, rows, config, reads: () => reads, setTime: t => { assert.ok(t >= time); time = t; },
    async subject(status = 'active', extra = {}) {
      const id = crypto.randomUUID();
      if (status !== null) rows.set(id, status);
      const token = await auth.issueAccess({ id, displayName: 'TenThu#1234', kind: 'guest', ...extra });
      return { id, token };
    } };
}

test('NX101 fixed TTL: cold/warm, exact expiry, read-completion clock, fresh JWT claims', async () => {
  const gate = deferred(), entered = deferred();
  const f = authFixture({ one: async () => { entered.resolve(); await gate.promise; return { status: 'active' }; } });
  const a = await f.subject();
  const cold = f.auth.verifyAccess(a.token);
  await entered.promise;
  f.setTime(500);
  gate.resolve();
  assert.deepEqual(await cold, decodeJwt(a.token));
  assert.equal(f.reads(), 1);
  f.setTime(1499);
  assert.deepEqual(await f.auth.verifyActive(a.token), decodeJwt(a.token));
  assert.equal(f.reads(), 1, 'TTL starts at lookup completion, warm access does not extend it');
  f.setTime(1500);
  assert.equal((await f.auth.verifyAccess(a.token)).sub, a.id);
  assert.equal(f.reads(), 2, 'expires at exactly completion + 1000 ms');
  const other = await f.auth.issueAccess({ id: a.id, displayName: 'TenKhac#9876', kind: 'full' });
  assert.deepEqual(await f.auth.verifyAccess(other), decodeJwt(other), 'no token or claims cache');
  assert.equal(f.reads(), 2);
});

test('NX101 inactive and unknown rows are never cached; unban/recreate is immediately visible', async () => {
  const f = authFixture();
  for (const status of ['banned', 'deleted', null]) {
    const a = await f.subject(status), before = f.reads();
    for (let i = 0; i < 2; i++) {
      assert.deepEqual(await f.auth.verifyAccess(a.token), status === 'banned' ? decodeJwt(a.token) : null);
      await assert.rejects(f.auth.verifyActive(a.token), isHttp(status === 'banned' ? 403 : 401, status === 'banned' ? 'banned' : 'unauthorized'));
    }
    assert.equal(f.reads() - before, 4);
    f.rows.set(a.id, 'active');
    assert.equal((await f.auth.verifyActive(a.token)).sub, a.id, 'no revoke or clock advance required');
  }
});

test('NX101 synchronous revoke and TTL bound external status updates without sliding expiry', async () => {
  const f = authFixture(), a = await f.subject();
  await f.auth.verifyAccess(a.token);
  f.rows.set(a.id, 'banned');
  f.setTime(999);
  assert.ok(await f.auth.verifyActive(a.token), 'unhooked changes have the stated TTL window');
  f.setTime(1000);
  await assert.rejects(f.auth.verifyActive(a.token), isHttp(403, 'banned'));
  assert.deepEqual(await f.auth.verifyAccess(a.token), decodeJwt(a.token));
  f.rows.set(a.id, 'active');
  await f.auth.verifyActive(a.token);
  f.rows.set(a.id, 'deleted');
  assert.equal(f.auth.revoke(a.id), undefined, 'invalidation is synchronous');
  assert.equal(await f.auth.verifyAccess(a.token), null);
  await assert.rejects(f.auth.verifyActive(a.token), isHttp(401, 'unauthorized'));
  for (let i = 0; i < 10000; i++) f.auth.revoke('unused-' + i);
  assert.equal(await f.auth.verifyAccess(a.token), null, 'no retained revoke tombstones needed');
});

test('NX101 revoke during read rejects stale active results for all coalesced waiters', async () => {
  const entered = deferred(), gate = deferred();
  let status = 'active';
  const f = authFixture({ one: async (_, n) => {
    const snapshot = status;
    if (n === 1) { entered.resolve(); await gate.promise; }
    return { status: snapshot };
  } });
  const a = await f.subject();
  const checks = Array.from({ length: 24 }, (_, i) => i % 2 ? f.auth.verifyAccess(a.token) : f.auth.verifyActive(a.token));
  const settled = Promise.allSettled(checks);
  await entered.promise;
  status = 'deleted';
  f.auth.revoke(a.id);
  gate.resolve();
  const results = await settled;
  for (const [i, r] of results.entries()) {
    if (i % 2) assert.deepEqual(r, { status: 'fulfilled', value: null });
    else { assert.equal(r.status, 'rejected'); assert.ok(isHttp(401, 'unauthorized')(r.reason)); }
  }
  assert.equal(await f.auth.verifyAccess(a.token), null, 'stale read never publishes into active cache');
});

test('NX101 revoke between active publication and waiter return still rejects the old read', async () => {
  let auth, id;
  const f = authFixture({ one: async (_, n) => n === 1 ? {
    get status() {
      // The DB result publishes active in this microtask; invalidate before the
      // read's finally/await continuation can hand that result back to its caller.
      queueMicrotask(() => auth.revoke(id));
      return 'active';
    },
  } : { status: 'deleted' } });
  auth = f.auth;
  const a = await f.subject(); id = a.id;
  assert.equal(await auth.verifyAccess(a.token), null);
  assert.equal(f.reads(), 2, 'generation remains available until the waiter finishes');
  assert.equal(await auth.verifyAccess(a.token), null, 'revoke removed the published active entry too');
});

test('NX101 DB errors rethrow to every waiter, do not poison retries, and never revive expired active', async () => {
  const entered = deferred(), gate = deferred(), failure = new Error('injected db outage');
  let fail = true, status = 'active';
  const f = authFixture({ one: async () => {
    entered.resolve(); await gate.promise;
    if (fail) throw failure;
    return { status };
  } });
  const a = await f.subject();
  const waiting = [f.auth.verifyAccess(a.token), f.auth.verifyActive(a.token)];
  const results = Promise.allSettled(waiting);
  await entered.promise; gate.resolve();
  for (const r of await results) { assert.equal(r.status, 'rejected'); assert.equal(r.reason, failure); }
  fail = false;
  assert.equal((await f.auth.verifyActive(a.token)).sub, a.id);
  fail = true; f.setTime(1000);
  await assert.rejects(f.auth.verifyAccess(a.token), e => e === failure);
  await assert.rejects(f.auth.verifyActive(a.token), e => e === failure);
  fail = false; status = 'deleted';
  assert.equal(await f.auth.verifyAccess(a.token), null);
});

test('NX101 active cache holds at most 4096 subjects and lazy eviction preserves recent entries', async () => {
  const f = authFixture(), subjects = [];
  for (let i = 0; i < 4097; i++) {
    const a = await f.subject(); subjects.push(a);
    assert.ok(await f.auth.verifyAccess(a.token));
  }
  assert.equal(f.reads(), 4097);
  for (const a of subjects.slice(1)) assert.ok(await f.auth.verifyAccess(a.token));
  assert.equal(f.reads(), 4097, 'last 4096 remain warm');
  assert.ok(await f.auth.verifyAccess(subjects[0].token));
  assert.equal(f.reads(), 4098, 'oldest entry was evicted');
  f.setTime(1000);
  assert.ok(await f.auth.verifyAccess(subjects.at(-1).token));
  assert.equal(f.reads(), 4099);
});

test('NX101 bounded distinct pending reads fail closed, then release capacity after completion', async () => {
  const full = deferred(), gate = deferred();
  const f = authFixture({ one: async (_, n) => { if (n === 4096) full.resolve(); await gate.promise; return { status: 'active' }; } });
  const tokens = [];
  for (let i = 0; i < 4096; i++) tokens.push((await f.subject()).token);
  const waiting = Promise.all(tokens.map(token => f.auth.verifyAccess(token)));
  await full.promise;
  assert.equal(f.reads(), 4096);
  const overflow = await f.subject();
  await assert.rejects(f.auth.verifyAccess(overflow.token), isHttp(503, 'service_unavailable'));
  assert.equal(f.reads(), 4096, 'saturation must not start an extra uncached query');
  f.auth.revoke('unrelated-subject'); // An unrelated key cannot grow or clear pending state.
  gate.resolve();
  assert.equal((await waiting).length, 4096);
  assert.ok(await f.auth.verifyActive(overflow.token));
  assert.equal(f.reads(), 4097);
});

test('NX101 concurrent calls coalesce one cold read, including different tokens for the same subject', async () => {
  const gate = deferred(), entered = deferred();
  const f = authFixture({ one: async () => { entered.resolve(); await gate.promise; return { status: 'active' }; } });
  const a = await f.subject(), b = await f.auth.issueAccess({ id: a.id, kind: 'full', displayName: 'TenHai#1234' });
  const requests = Array.from({ length: 64 }, (_, i) => f.auth.verifyActive(i % 2 ? a.token : b));
  await entered.promise; await turn(); gate.resolve();
  const result = await Promise.all(requests);
  result.forEach((claims, i) => assert.deepEqual(claims, decodeJwt(i % 2 ? a.token : b)));
  assert.equal(f.reads(), 1);
});

test('NX101 JWT validation precedes DB lookup; warm cache cannot bypass signature/claims checks', async () => {
  const f = authFixture(), a = await f.subject();
  const key = crypto.createPrivateKey({ key: Buffer.from(f.config.secrets.jwtPrivateKey, 'base64'), format: 'der', type: 'pkcs8' });
  const sign = (payload = {}, header = {}, signingKey = key, options = {}) => new SignJWT({ sub: a.id, iss: AUTH.ISS, aud: AUTH.AUD,
    exp: Math.floor(Date.now() / 1000) + 600, ...payload }).setProtectedHeader({ alg: 'EdDSA', kid: f.config.secrets.jwtKid, ...header }).sign(signingKey, options);
  await f.auth.verifyAccess(a.token);
  const before = f.reads(), mid = a.token.lastIndexOf('.') + 20;
  const invalid = [undefined, null, 12, '', 'invalid', 'x'.repeat(2049), a.token + '.extra',
    a.token.slice(0, mid) + (a.token[mid] === 'A' ? 'B' : 'A') + a.token.slice(mid + 1),
    await sign({}, { kid: 'other-kid' }), await sign({ exp: 0 }), await sign({ iss: 'other-issuer' }),
    await sign({ aud: 'other-audience' }), await sign({ sub: 42 }), await sign({ sub: undefined }),
    await sign({}, {}, crypto.generateKeyPairSync('ed25519').privateKey),
    await new SignJWT({ sub: a.id, iss: AUTH.ISS, aud: AUTH.AUD }).setProtectedHeader({ alg: 'HS256', kid: f.config.secrets.jwtKid }).sign(crypto.randomBytes(32)),
  ];
  for (const token of invalid) {
    assert.equal(await f.auth.verifyAccess(token), null);
    await assert.rejects(f.auth.verifyActive(token), isHttp(401, 'unauthorized'));
  }
  assert.equal(f.reads(), before, 'all malformed/invalid/oversized tokens spend zero DB reads');
  assert.deepEqual(await f.auth.verifyActive(a.token), decodeJwt(a.token));
  f.auth.revoke(a.id);
  for (const token of invalid) assert.equal(await f.auth.verifyAccess(token), null);
  assert.equal(f.reads(), before, 'cold invalid tokens also avoid DB');
});

test('NX101 separate auth instances with the same signing config never share cache or invalidation', async () => {
  const first = authFixture(), second = authFixture({ config: first.config });
  const a = await first.subject(); second.rows.set(a.id, 'deleted');
  assert.ok(await first.auth.verifyActive(a.token));
  assert.equal(await second.auth.verifyAccess(a.token), null);
  second.rows.set(a.id, 'active'); assert.ok(await second.auth.verifyAccess(a.token));
  first.rows.set(a.id, 'deleted'); first.auth.revoke(a.id);
  assert.equal(await first.auth.verifyAccess(a.token), null);
  assert.ok(await second.auth.verifyActive(a.token));
});

test('NX101 two HTTP apps isolate account status and revoke even with identical keys and subject', async () => {
  const features = [['api/auth', { register: registerAuth }]];
  let firstApp, secondApp;
  await withServer(async first => {
    firstApp = first.app;
    assert.equal(firstApp.bus.listenerCount('account:deleted'), 1);
    const a = await first.app.db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
    const auth = first.app.get('auth'), token = await auth.issueAccess(a);
    assert.ok(await auth.verifyActive(token));
    await withServer(async second => {
      secondApp = second.app;
      const other = second.app.get('auth');
      await second.app.db.query("INSERT INTO accounts(id,status) VALUES($1,'deleted')", [a.id]);
      assert.equal(await other.verifyAccess(token), null);
      await second.app.db.query("UPDATE accounts SET status='active' WHERE id=$1", [a.id]);
      assert.ok(await other.verifyActive(token));
      await first.app.db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [a.id]);
      auth.revoke(a.id);
      assert.equal(await auth.verifyAccess(token), null);
      assert.ok(await other.verifyActive(token));
    }, { features, over: { JWT_PRIVATE_KEY: first.config.secrets.jwtPrivateKey, JWT_KID: first.config.secrets.jwtKid } });
  }, { features });
  assert.equal(firstApp.bus.listenerCount('account:deleted'), 0);
  assert.equal(secondApp.bus.listenerCount('account:deleted'), 0);
});

test('NX101 real HTTP revoke/expiry reject before image decode and economy writes; recovery rights stay separate', async t => {
  let time = 0;
  await withServer(async (s, dataDir) => {
    const db = s.app.db, auth = s.app.get('auth'), results = [];
    for (const invalidation of ['revoke', 'expiry']) {
      const actors = [];
      for (const status of ['deleted', 'banned']) {
        const a = await guest(s, 'NguoiKiem');
        await connectPlayer(s, 'NguoiKiem', { auth: a });
        assert.equal((await read(s, a.accessToken, '/v1/economy')).status, 200);
        assert.equal((await read(s, a.accessToken, '/v1/services')).status, 200);
        await db.query('UPDATE accounts SET status=$2 WHERE id=$1', [a.account.id, status]);
        actors.push({ a, status });
        if (invalidation === 'revoke') auth.revoke(a.account.id);
      }
      if (invalidation === 'expiry') time += 1000; // Exact boundary, no wall-clock wait.
      for (const { a, status } of actors) {
        const expected = status === 'deleted' ? 401 : 403;
        // A malformed image must not reach the decoder (which would answer 400).
        const image = await upload(s, a.accessToken, Buffer.from('invalid image'));
        assert.equal(image.status, expected);
        assert.equal(image.body.error, status === 'banned' ? 'banned' : 'unauthorized');
        assert.equal((await read(s, a.accessToken, '/v1/economy')).status, expected);
        assert.equal((await read(s, a.accessToken, '/v1/services')).status, expected);
        assert.equal((await post(s, '/v1/economy', { action: 'spin', item: 'phuong', requestId: 'nx101-' + invalidation + '-' + status },
          { authorization: 'Bearer ' + a.accessToken })).status, expected);
        const deletion = await post(s, '/v1/account/delete-request', { accessToken: a.accessToken });
        const rotate = await post(s, '/v1/auth/recovery/rotate', { accessToken: a.accessToken });
        assert.equal(deletion.status, status === 'banned' ? 200 : 401);
        assert.equal(rotate.status, status === 'banned' ? 200 : 401);
        assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [a.account.id])).n, 0);
        assert.equal((await db.one('SELECT count(*)::int AS n FROM economy_daily_free WHERE account_id=$1', [a.account.id])).n, 0);
        assert.equal((await db.one('SELECT count(*)::int AS n FROM economy_spins WHERE account_id=$1', [a.account.id])).n, 0);
        assert.equal((await db.one('SELECT count(*)::int AS n FROM economy_receipts WHERE account_id=$1', [a.account.id])).n, 0);
        results.push({ invalidation, status, image: image.status, deleteRequest: deletion.status, rotate: rotate.status });
      }
      assert.deepEqual(await fs.readdir(dataDir), [], 'no directory or file side effect from rejected requests');
    }
    // Age and playtime do not become part of the shared identity/status check.
    const young = await guest(s, 'NguoiTre', { ageBand: '12-13' });
    await db.query("UPDATE accounts SET age_band='u12' WHERE id=$1", [young.account.id]); auth.revoke(young.account.id);
    assert.ok(await auth.verifyAccess(young.accessToken)); assert.ok(await auth.verifyActive(young.accessToken));
    assert.equal((await read(s, young.accessToken, '/v1/economy')).status, 403);
    assert.equal((await post(s, '/v1/account/delete-request', { accessToken: young.accessToken })).status, 200);
    t.diagnostic('NX101_RIGHTS ' + JSON.stringify(results));
  }, { now: () => time });
});

test('NX101 deletion events synchronously invalidate warm cache for real erase and reconciliation', async () => {
  await withServer(async (s, dataDir) => {
    const db = s.app.db, auth = s.app.get('auth');
    const baseline = s.app.bus.listenerCount('account:deleted');
    assert.ok(baseline > 0);
    const first = await guest(s, 'NguoiXoa'), second = await guest(s, 'NguoiDoi');
    await auth.verifyActive(first.accessToken); await auth.verifyActive(second.accessToken);
    let events = 0;
    const off = s.app.bus.on('account:deleted', () => { events++; });
    try {
      await eraseAccount(s.app, first.account.id);
      assert.equal(events, 1, 'real admin erasure emitted the invalidation');
      assert.equal(await auth.verifyAccess(first.accessToken), null);
      assert.equal((await upload(s, first.accessToken, Buffer.from('invalid'))).status, 401);
      await connectPlayer(s, 'NguoiDoi', { auth: second });
      await db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [second.account.id]);
      assert.equal(await reconcileSupabaseAccounts(s.app), 1);
      assert.equal(events, 2, 'real reconciliation emitted the same invalidation');
      assert.equal(await auth.verifyAccess(second.accessToken), null);
      assert.equal((await upload(s, second.accessToken, Buffer.from('invalid'))).status, 401);
      assert.deepEqual(await fs.readdir(dataDir), []);
    } finally { off(); }
  }, { now: () => 0 });
});

test('NX101 real HTTP injected DB failure: identity answers 401, upload/join/auth handlers propagate 500, recovery works', async t => {
  await withServer(async (s, dataDir) => {
    const db = s.app.db, auth = s.app.get('auth'), a = await guest(s, 'NguoiLoi');
    await connectPlayer(s, 'NguoiLoi', { auth: a });
    const original = db.one, failure = new Error('injected status-read failure');
    let failures = 0;
    auth.revoke(a.account.id);
    db.one = (sql, args) => {
      if (/^SELECT status FROM accounts WHERE id\s*=\s*\$1$/.test(sql)) { failures++; return Promise.reject(failure); }
      return original(sql, args);
    };
    const codes = {};
    try {
      for (const route of ['/v1/economy', '/v1/services', '/v1/resident']) {
        codes[route] = (await read(s, a.accessToken, route)).status;
        assert.equal(codes[route], 401);
      }
      codes.image = (await upload(s, a.accessToken, Buffer.from('invalid'))).status;
      assert.equal(codes.image, 500);
      for (const [route, extra] of [['/v1/join', { proto: 1, tier: 2 }], ['/v1/auth/recovery/rotate', {}],
        ['/v1/account/age', { ageBand: '18+' }], ['/v1/account/delete-request', {}]]) {
        codes[route] = (await post(s, route, { accessToken: a.accessToken, ...extra })).status;
        assert.equal(codes[route], 500);
      }
      codes.demo = (await post(s, '/v1/demo/errors', { message: 'injected failure' }, { authorization: 'Bearer ' + a.accessToken })).status;
      assert.equal(codes.demo, 500);
      assert.ok(failures >= 9);
      assert.deepEqual(await fs.readdir(dataDir), []);
      assert.equal((await original('SELECT count(*)::int AS n FROM deletion_requests WHERE account_id=$1', [a.account.id])).n, 0);
    } finally { db.one = original; }
    assert.equal((await read(s, a.accessToken, '/v1/economy')).status, 200);
    assert.ok(await auth.verifyActive(a.accessToken));
    t.diagnostic('NX101_INJECTED_DB ' + JSON.stringify(codes));
  }, { now: () => 0 });
});
} else {
  test('NX101 bounded engineering benchmark: exact base vs final, 1000 subjects, fixed waves, ABBA', async t => {
    const { execFileSync } = await import('node:child_process');
    const base = execFileSync('git', ['rev-list', '--max-parents=0', 'HEAD'], { encoding: 'utf8', timeout: 10000 }).trim();
    const authURL = new URL('../src/api/auth.js', import.meta.url);
    const baseText = execFileSync('git', ['show', base + ':server/src/api/auth.js'], { encoding: 'utf8', timeout: 10000 });
    // Load the exact repository base in memory; preserve imports using their real locations.
    // No dependency contents, key or token is copied to a file.
    const source = baseText.replace(/(from\s+)(['"])([^'"]+)\2/g, (_, prefix, quote, spec) => {
      const resolved = spec.startsWith('.') ? new URL(spec, authURL).href : spec.startsWith('node:') ? spec : import.meta.resolve(spec);
      return prefix + quote + resolved + quote;
    });
    const baseAuth = (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).createAuth;
    const count = 1000, concurrency = 16, warmupRequests = 64;
    const ids = Array.from({ length: count }, (_, i) => '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0'));
    let currentAuth, time = 0;
    const metrics = { schema: 'nx101-bench/1', base, subjects: count, concurrency, warmupRequests,
      order: ['base', 'final', 'final', 'base'], gcExposed: typeof global.gc === 'function',
      authHashes: { base: crypto.createHash('sha256').update(baseText).digest('hex'),
        final: crypto.createHash('sha256').update(await fs.readFile(authURL)).digest('hex') },
      machine: { node: process.version, platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model,
        visibleCpus: os.cpus().length, availableParallelism: os.availableParallelism(), hostMemory: os.totalmem(),
        cpuQuota: await fs.readFile('/sys/fs/cgroup/cpu.max', 'utf8').catch(() => 'unavailable'),
        memoryLimit: await fs.readFile('/sys/fs/cgroup/memory.max', 'utf8').catch(() => 'unavailable') }, runs: [] };
    const features = [['nx101-bench', { register(app) {
      app.http.get('/nx101/bench', async req => {
        const claims = await currentAuth.verifyAccess(req.headers.authorization?.slice(7));
        assert.ok(claims);
        return { ok: true };
      });
    } }]];
    await withServer(async s => {
      const db = s.app.db, original = db.one;
      let dbReads = 0;
      db.one = (sql, args) => { if (/^SELECT status FROM accounts WHERE id\s*=\s*\$1$/.test(sql)) dbReads++; return original(sql, args); };
      await db.query("INSERT INTO accounts(id,status,age_band) SELECT id,'active','18+' FROM unnest($1::uuid[]) AS id", [ids]);
      const issuer = createAuth({ config: s.config, db, now: () => time });
      const tokens = [];
      for (const id of ids) tokens.push(await issuer.issueAccess({ id }));
      const request = async token => {
        const r = await read(s, token, '/nx101/bench');
        assert.equal(r.status, 200); assert.deepEqual(r.body, { ok: true });
      };
      const batch = async (n, fn) => {
        let next = 0;
        await Promise.all(Array.from({ length: concurrency }, async () => {
          for (;;) { const i = next++; if (i >= n) break; await fn(i); }
        }));
      };
      for (const mode of metrics.order) {
        const factory = mode === 'base' ? baseAuth : createAuth;
        time = 0;
        currentAuth = factory({ config: s.config, db, now: () => time });
        await batch(warmupRequests, i => request(tokens[i % count]));
        currentAuth = factory({ config: s.config, db, now: () => time }); // Every measured cold wave starts empty.
        const run = { mode, waves: [] };
        for (const [name, at] of [['cold', 0], ['warm', 999], ['expiry', 1000]]) {
          time = at;
          global.gc?.();
          const memoryBefore = process.memoryUsage(), cpuBefore = process.cpuUsage(), before = dbReads;
          let peakRss = memoryBefore.rss, peakHeapUsed = memoryBefore.heapUsed;
          const samples = Array(count), started = performance.now();
          await batch(count, async i => {
            const start = performance.now(); await request(tokens[i]); samples[i] = performance.now() - start;
            const memory = process.memoryUsage(); peakRss = Math.max(peakRss, memory.rss); peakHeapUsed = Math.max(peakHeapUsed, memory.heapUsed);
          });
          const elapsedMs = performance.now() - started, cpu = process.cpuUsage(cpuBefore), reads = dbReads - before;
          const sorted = [...samples].sort((a, b) => a - b), percentile = p => sorted[Math.ceil(sorted.length * p) - 1];
          const wave = { name, clockMs: at, requests: count, jwtVerifications: count, dbReads: reads,
            hits: mode === 'final' ? count - reads : 0, misses: mode === 'final' ? reads : 0,
            signatureOnly: mode === 'base' ? count : 0, elapsedMs, p50Ms: percentile(0.5), p95Ms: percentile(0.95),
            cpuUs: cpu, memoryBefore, memoryAfter: process.memoryUsage(), peakRss, peakHeapUsed, samplesMs: samples };
          assert.equal(reads, mode === 'base' || name === 'warm' ? 0 : count);
          run.waves.push(wave);
          t.diagnostic('NX101_BENCH_WAVE ' + JSON.stringify({ mode, ...wave, samplesMs: undefined }));
        }
        metrics.runs.push(run);
      }
      db.one = original;
    }, { features });
    metrics.maxRssKiB = process.resourceUsage().maxRSS;
    if (process.env.NX101_BENCH_OUT) await fs.writeFile(process.env.NX101_BENCH_OUT, JSON.stringify(metrics) + '\n', { mode: 0o600 });
    t.diagnostic('NX101_BENCH_CONFIG ' + JSON.stringify({ ...metrics, runs: undefined }));
  });
}
