import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { once, EventEmitter } from 'node:events';
import { AsyncLocalStorage } from 'node:async_hooks';
import { decodeJwt } from 'jose';
import { createDb, runTx } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { register as registerAuth, hashToken, AUTH, purgeRefreshTokens } from '../src/api/auth.js';
import { register as registerLimits } from '../src/game/ratelimit.js';
import { createRouter } from '../src/http/router.js';
import { nullLogger } from '../src/log.js';

const deferred = () => {
  let resolve;
  const promise = new Promise(yes => { resolve = yes; });
  return { promise, resolve };
};

async function bounded(promise, label) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('NX302 barrier deadline: ' + label)), 15000);
    })]);
  } finally { clearTimeout(timer); }
}

function localConfig() {
  const { privateKey } = crypto.generateKeyPairSync('ed25519');
  return {
    env: 'test', inviteRequired: false,
    db: { driver: 'pglite', pgliteDir: 'memory', schema: 'public' },
    secrets: {
      jwtPrivateKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
      jwtKid: 'nx302-local', recoveryPepper: crypto.randomBytes(32).toString('base64'),
    },
  };
}

// Only auth and its real named limiters are mounted. All SQL, migrations and HTTP are real;
// no provider, operator service, files containing keys or shared fixture state is used.
async function fixture() {
  const config = localConfig(), db = await createDb(config.db);
  let server;
  try {
    await migrate(db);
    const services = new Map(), router = createRouter({ log: nullLogger });
    const app = {
      config, db, http: router, log: nullLogger,
      metrics: { counter: () => ({ inc() {} }) },
      bus: { on: () => () => {} }, timers: { every() {} },
      provide: (name, value) => services.set(name, value),
      get: name => services.get(name), has: name => services.has(name),
    };
    registerLimits(app);
    registerAuth(app);
    server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://localhost');
      void router.handle({
        method: req.method, path: url.pathname, query: url.search.slice(1),
        headers: req.headers, ip: req.socket.remoteAddress,
        body: async () => {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          return Buffer.concat(chunks);
        },
      }, {
        get sent() { return res.headersSent; },
        get aborted() { return res.destroyed; },
        send: (status, headers, body) => { res.writeHead(status, headers); res.end(body); },
      });
    });
    server.listen(0, '127.0.0.1');
    await bounded(once(server, 'listening'), 'local HTTP listen');
    const origin = 'http://127.0.0.1:' + server.address().port;
    const post = async (path, body) => {
      const res = await fetch(origin + path, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
      });
      return { status: res.status, body: await res.json() };
    };
    return {
      db, app, post,
      refresh: token => post('/v1/auth/refresh', { refreshToken: token }),
      async guest() {
        const res = await post('/v1/auth/guest', {
          nickname: 'NguoiThu', deviceId: 'nx302_' + crypto.randomBytes(8).toString('hex'), ageBand: '18+',
        });
        assert.equal(res.status, 200, 'real guest creation succeeds');
        return res.body;
      },
      async close() {
        try { await bounded(new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve())), 'local HTTP close'); }
        finally { await db.close(); }
      },
    };
  } catch (error) {
    try { if (server?.listening) await new Promise(resolve => server.close(resolve)); }
    finally { await db.close(); }
    throw error;
  }
}

// Pause BEFORE PGlite begins the rotation transaction. The competing commit uses
// that same real DB, finishes, and releases the barrier before q is ever entered.
async function atRotationBoundary(f, token, mutate) {
  const originalTx = f.db.tx.bind(f.db), entered = deferred(), release = deferred();
  let intercepted = 0;
  f.db.tx = async (...args) => {
    f.db.tx = originalTx;
    intercepted++;
    entered.resolve();
    await bounded(release.promise, 'release rotation entry');
    return originalTx(...args);
  };
  const response = f.refresh(token);
  try {
    await bounded(entered.promise, 'reach rotation entry');
    await originalTx(mutate);
  } finally {
    release.resolve();
    f.db.tx = originalTx;
    await response;
  }
  assert.equal(intercepted, 1, 'exactly the pending rotation was intercepted');
  return response;
}

async function tokens(db, accountId) {
  return (await db.query(`SELECT id, device_id, expires_at, revoked_at, rotated_from
    FROM refresh_tokens WHERE account_id = $1 ORDER BY id`, [accountId])).rows;
}

test('NX302 ban committed at rotation entry rejects without consuming the real guest token', { timeout: 90000 }, async () => {
  const f = await fixture();
  try {
    assert.equal(f.db.driver, 'pglite');
    const guest = await f.guest(), before = await tokens(f.db, guest.account.id);
    assert.equal(before.length, 1);
    assert.equal(before[0].revoked_at, null);
    assert.equal((await f.db.one('SELECT status FROM accounts WHERE id = $1', [guest.account.id])).status, 'active');
    const response = await atRotationBoundary(f, guest.refreshToken, q =>
      q.query("UPDATE accounts SET status = 'banned' WHERE id = $1", [guest.account.id]));
    assert.equal(response.status, 403, 'a ban committed before rotation must prevent session issuance');
    assert.deepEqual(response.body, { error: 'banned' });
    assert.deepEqual(await tokens(f.db, guest.account.id), before, 'no successor and old token remains unconsumed');
  } finally { await f.close(); }
});

test('NX302 expiry committed at rotation entry uses the DB clock and leaves the token unconsumed', { timeout: 90000 }, async () => {
  const f = await fixture();
  try {
    const guest = await f.guest();
    let committed;
    const response = await atRotationBoundary(f, guest.refreshToken, async q => {
      await q.query("UPDATE refresh_tokens SET expires_at = clock_timestamp() - interval '1 minute' WHERE account_id = $1", [guest.account.id]);
      committed = await tokens(q, guest.account.id);
      assert.equal((await q.one('SELECT expires_at <= clock_timestamp() AS expired FROM refresh_tokens WHERE account_id = $1', [guest.account.id])).expired, true);
    });
    assert.equal(response.status, 401);
    assert.deepEqual(response.body, { error: 'unauthorized' });
    assert.deepEqual(await tokens(f.db, guest.account.id), committed, 'expiry neither consumes nor mints');
  } finally { await f.close(); }
});

test('NX302 success returns checked account fields and retains the checked device and rotated_from edge', { timeout: 90000 }, async () => {
  const f = await fixture();
  try {
    const guest = await f.guest(), [old] = await tokens(f.db, guest.account.id);
    const response = await atRotationBoundary(f, guest.refreshToken, async q => {
      await q.query("UPDATE accounts SET age_band = '16-17' WHERE id = $1", [guest.account.id]);
      await q.query("UPDATE characters SET nickname = 'TenMoi', discriminator = 4321, display_name = 'TenMoi#4321' WHERE account_id = $1", [guest.account.id]);
      await q.query("UPDATE refresh_tokens SET device_id = 'nx302_checked_device' WHERE id = $1", [old.id]);
    });
    assert.equal(response.status, 200);
    assert.deepEqual(Object.keys(response.body).sort(), ['accessExpiresIn', 'accessToken', 'account', 'refreshExpiresAt', 'refreshToken']);
    assert.deepEqual(response.body.account, {
      id: guest.account.id, kind: 'guest', ageBand: '16-17',
      nickname: 'TenMoi', discriminator: 4321, displayName: 'TenMoi#4321',
    });
    const claims = decodeJwt(response.body.accessToken);
    assert.equal(claims.sub, guest.account.id);
    assert.equal(claims.dn, 'TenMoi#4321');
    assert.equal(claims.k, 'guest');
    assert.deepEqual(Object.keys(claims).sort(), ['aud', 'dn', 'exp', 'iat', 'iss', 'k', 'sub']);
    const rows = await tokens(f.db, guest.account.id);
    assert.equal(rows.length, 2);
    assert.ok(rows[0].revoked_at instanceof Date);
    assert.equal(rows[1].revoked_at, null);
    assert.equal(rows[1].rotated_from, old.id);
    assert.equal(rows[1].device_id, 'nx302_checked_device');
    assert.equal((await f.db.one('SELECT id FROM refresh_tokens WHERE token_hash = $1', [hashToken(response.body.refreshToken)])).id, rows[1].id);
  } finally { await f.close(); }
});

test('NX302 real concurrent refreshes read the live token before either transaction and mint one successor', { timeout: 90000 }, async () => {
  const f = await fixture(), ready = deferred(), release = deferred();
  const originalTx = f.db.tx.bind(f.db);
  let pending, entries = 0;
  try {
    const guest = await f.guest();
    f.db.tx = async (...args) => {
      if (++entries === 2) ready.resolve();
      await bounded(release.promise, 'release both real rotations');
      return originalTx(...args);
    };
    pending = Promise.all([f.refresh(guest.refreshToken), f.refresh(guest.refreshToken)]);
    await bounded(ready.promise, 'both real rotations reached transaction entry');
    release.resolve();
    const responses = await pending;
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
    assert.deepEqual(responses.find(r => r.status === 409).body, { error: 'refresh_race' });
    assert.equal(entries, 2);
    const rows = await tokens(f.db, guest.account.id);
    assert.equal(rows.length, 2);
    assert.equal(rows.filter(r => r.revoked_at === null).length, 1);
    assert.equal(rows[1].rotated_from, rows[0].id);
    assert.equal(rows[1].device_id, rows[0].device_id);
  } finally {
    release.resolve(); f.db.tx = originalTx;
    try { await pending; } finally { await f.close(); }
  }
});

for (const change of ['deleted account', 'missing account', 'missing token', 'revoked token']) {
  test('NX302 transaction recheck rejects ' + change + ' without minting', { timeout: 90000 }, async () => {
    const f = await fixture();
    try {
      const guest = await f.guest();
      let committed;
      const response = await atRotationBoundary(f, guest.refreshToken, async q => {
        if (change === 'deleted account') await q.query("UPDATE accounts SET status = 'deleted' WHERE id = $1", [guest.account.id]);
        if (change === 'missing account') await q.query('DELETE FROM accounts WHERE id = $1', [guest.account.id]);
        if (change === 'missing token') await q.query('DELETE FROM refresh_tokens WHERE account_id = $1', [guest.account.id]);
        if (change === 'revoked token') await q.query('UPDATE refresh_tokens SET revoked_at = now() WHERE account_id = $1', [guest.account.id]);
        committed = await tokens(q, guest.account.id);
      });
      assert.equal(response.status, 401);
      assert.deepEqual(response.body, { error: 'unauthorized' });
      assert.deepEqual(await tokens(f.db, guest.account.id), committed, 'rejection preserves the competing commit exactly');
    } finally { await f.close(); }
  });
}

for (const name of ['refreshAccount', 'refreshToken']) {
  test('NX302 ' + name + ' 429 leaves the token usable after refill', { timeout: 90000 }, async () => {
    const f = await fixture();
    try {
      const guest = await f.guest(), before = await tokens(f.db, guest.account.id);
      const limiter = f.app.get('ratelimit').http[name];
      const key = name === 'refreshAccount' ? guest.account.id : hashToken(guest.refreshToken).toString('hex');
      const now = Date.now();
      assert.equal(limiter.take(key, now, limiter.burst), true);
      const rejected = await f.refresh(guest.refreshToken);
      assert.equal(rejected.status, 429);
      assert.equal(rejected.body.error, 'rate_limited');
      assert.ok(rejected.body.retryAfterS >= 1);
      assert.deepEqual(await tokens(f.db, guest.account.id), before);
      // Advance this bucket's clock explicitly; no sleep or global wall-clock timing.
      limiter.retryAfterS(key, now + 31000); // valid keyed refill (take with cost 0 is rejected by the NX315b guard)
      assert.equal((await f.refresh(guest.refreshToken)).status, 200);
      assert.equal((await tokens(f.db, guest.account.id)).length, 2);
    } finally { await f.close(); }
  });
}

test('NX302 upfront unknown, expired and banned rejections do not enter rotation', { timeout: 90000 }, async () => {
  const f = await fixture();
  const originalTx = f.db.tx;
  try {
    const guest = await f.guest(), before = await tokens(f.db, guest.account.id);
    f.db.tx = () => assert.fail('upfront rejection must precede rotation');
    assert.equal((await f.refresh('u'.repeat(43))).status, 401);
    await f.db.query("UPDATE refresh_tokens SET expires_at = now() - interval '1 minute' WHERE account_id = $1", [guest.account.id]);
    assert.equal((await f.refresh(guest.refreshToken)).status, 401);
    await f.db.query("UPDATE refresh_tokens SET expires_at = now() + interval '1 day' WHERE account_id = $1", [guest.account.id]);
    await f.db.query("UPDATE accounts SET status = 'banned' WHERE id = $1", [guest.account.id]);
    const banned = await f.refresh(guest.refreshToken);
    assert.equal(banned.status, 403);
    assert.deepEqual(banned.body, { error: 'banned' });
    const after = await tokens(f.db, guest.account.id);
    assert.equal(after.length, before.length);
    assert.equal(after[0].revoked_at, null);
  } finally { f.db.tx = originalTx; await f.close(); }
});

test('NX302 revoked-token race, theft and fourteen-day retention policies remain intact', { timeout: 90000 }, async () => {
  const f = await fixture();
  try {
    assert.equal(AUTH.REFRESH_RACE_S, 30);
    assert.equal(AUTH.REUSE_RETENTION_DAYS, 14);
    const guest = await f.guest();
    const first = await f.refresh(guest.refreshToken);
    assert.equal(first.status, 200);
    const race = await f.refresh(guest.refreshToken);
    assert.equal(race.status, 409);
    assert.deepEqual(race.body, { error: 'refresh_race' });
    const second = await f.refresh(first.body.refreshToken);
    assert.equal(second.status, 200);
    const rows = await tokens(f.db, guest.account.id);
    await f.db.query("UPDATE refresh_tokens SET revoked_at = now() - interval '15 days' WHERE id = $1", [rows[0].id]);
    await f.db.query("UPDATE refresh_tokens SET revoked_at = now() - interval '13 days' WHERE id = $1", [rows[1].id]);
    assert.equal(await purgeRefreshTokens(f.db), 1);
    const retained = await tokens(f.db, guest.account.id);
    assert.deepEqual(retained.map(r => r.id), [rows[1].id, rows[2].id]);
    assert.equal(retained[0].rotated_from, null, 'purge preserves the successor through ON DELETE SET NULL');
    assert.equal(retained[1].rotated_from, retained[0].id);
    const limiter = f.app.get('ratelimit').http.refreshAccount;
    limiter.take(guest.account.id, Date.now(), 3); // Empty after two successful rotations.
    const reuse = await f.refresh(first.body.refreshToken);
    assert.equal(reuse.status, 401, 'theft detection precedes the empty account bucket');
    assert.deepEqual(reuse.body, { error: 'refresh_reused' });
    assert.ok((await tokens(f.db, guest.account.id)).every(r => r.revoked_at !== null));
    const revoked = await f.refresh(second.body.refreshToken);
    assert.equal(revoked.status, 401);
    assert.deepEqual(revoked.body, { error: 'unauthorized' }, 'revocation without a successor is not theft');
    assert.equal((await f.refresh(guest.refreshToken)).status, 401, 'purged token is unknown');
  } finally { await f.close(); }
});

// Deterministic pg-shaped clients use the real runTx adapter, but model row locks
// locally. This checks independent transaction scheduling, not live PostgreSQL.
function lockingControl({ readers = 2 } = {}) {
  const context = new AsyncLocalStorage(), preflight = deferred(), firstLock = deferred();
  const contended = deferred(), release = deferred(), owners = new Map(), queues = new Map();
  const events = [], checks = [], clients = [];
  const account = { id: crypto.randomUUID(), status: 'active', kind: 'guest', age_band: '18+', nickname: 'NguoiThu', discriminator: 1234, display_name: 'NguoiThu#1234' };
  const token = crypto.randomBytes(32).toString('base64url');
  let dbTime = Date.now(), reads = 0, writes = 0;
  const rows = [{ id: 1, account_id: account.id, device_id: 'nx302_pg_device', token_hash: hashToken(token), expires_at: new Date(dbTime + 60000), revoked_at: null, rotated_from: null }];
  const result = rows => ({ rows, rowCount: rows.length });
  async function lock(client, kind) {
    if (kind === 'token') assert.equal(owners.get('account'), client, 'account lock must precede token lock');
    if (owners.has(kind)) {
      events.push(client.id + ':wait:' + kind);
      contended.resolve();
      await bounded(new Promise(resolve => {
        const queue = queues.get(kind) || [];
        queue.push({ client, resolve }); queues.set(kind, queue);
      }), 'pg-shaped lock wait');
    } else owners.set(kind, client);
    events.push(client.id + ':lock:' + kind);
  }
  function unlock(client) {
    for (const [kind, owner] of owners) {
      if (owner !== client) continue;
      const next = queues.get(kind)?.shift();
      if (next) { owners.set(kind, next.client); next.resolve(); }
      else owners.delete(kind);
    }
  }
  const pool = { async connect() {
    const client = new EventEmitter();
    client.id = clients.length + 1;
    clients.push(client);
    client.release = () => { assert.ok(![...owners.values()].includes(client)); client.released = true; };
    client.query = async (sql, args = []) => {
      const text = sql.replace(/\s+/g, ' ').trim();
      if (text === 'BEGIN') { client.startedAt = dbTime; return result([]); }
      if (text === 'COMMIT' || text === 'ROLLBACK') { unlock(client); return result([]); }
      if (/^SELECT\b/.test(text) && /FROM accounts a\b/.test(text)) {
        assert.match(text, /FOR UPDATE(?: OF a)?$/);
        assert.equal(args[0], account.id);
        await lock(client, 'account');
        if (client.id === 1) { firstLock.resolve(); await bounded(release.promise, 'release pg-shaped account holder'); }
        return result([{ ...account }]);
      }
      if (/^SELECT\b/.test(text) && /FROM refresh_tokens rt\b/.test(text)) {
        assert.match(text, /FOR UPDATE(?: OF rt)?$/);
        await lock(client, 'token');
        const row = rows.find(r => r.id === args[0]);
        assert.equal(args[1], account.id);
        assert.ok(Buffer.from(args[2]).equals(row.token_hash));
        return result([{ ...row, rotated: rows.some(r => r.rotated_from === row.id) }]);
      }
      if (/^UPDATE refresh_tokens SET revoked_at/.test(text)) {
        assert.equal(owners.get('account'), client);
        assert.equal(owners.get('token'), client);
        assert.match(text, /expires_at\s*>\s*(?:clock_timestamp|now)\(\)/, 'expiry must guard consumption in SQL');
        const row = rows.find(r => r.id === args[0]);
        const checkedTime = /expires_at\s*>\s*clock_timestamp\(\)/.test(text) ? dbTime : client.startedAt;
        if (row.revoked_at || row.expires_at.getTime() <= checkedTime) return result([]);
        writes++; row.revoked_at = new Date(dbTime);
        return result([{ id: row.id }]);
      }
      if (/^INSERT INTO refresh_tokens/.test(text)) {
        assert.equal(owners.get('account'), client);
        assert.equal(owners.get('token'), client);
        const [account_id, token_hash, device_id, expires_at, rotated_from] = args;
        rows.push({ id: rows.length + 1, account_id, token_hash, device_id, expires_at, rotated_from, revoked_at: null });
        return result([]);
      }
      if (/^UPDATE accounts SET last_seen/.test(text)) {
        assert.equal(owners.get('account'), client);
        return result([]);
      }
      assert.fail('unexpected pg-shaped SQL: ' + text);
    };
    return client;
  } };
  const db = {
    driver: 'pg',
    async one(sql) {
      assert.equal(context.getStore(), undefined, 'pool db.one must never run inside q');
      assert.match(sql, /FROM refresh_tokens rt JOIN accounts a/);
      const snapshot = { ...rows[0], ...account, id: rows[0].id, rotated: false };
      if (++reads === readers) preflight.resolve();
      await bounded(preflight.promise, 'pg-shaped upfront readers');
      return snapshot;
    },
    query() { assert.fail('rotation must use q for writes'); },
    tx: fn => runTx(pool, q => context.run(true, () => fn(q))),
  };
  const services = new Map(), routes = new Map();
  const app = {
    config: localConfig(), db, log: nullLogger,
    metrics: { counter: () => ({ inc() {} }) },
    bus: { on: () => () => {} }, timers: { every() {} },
    http: { use() {}, post: (path, handler, options) => routes.set(path, { handler, options }) },
    provide: (name, value) => services.set(name, value),
    get: name => services.get(name), has: name => services.has(name),
  };
  registerLimits(app); registerAuth(app);
  const limiter = app.get('ratelimit'), check = limiter.checkHttp;
  limiter.checkHttp = (...args) => { checks.push(args[0]); return check(...args); };
  return {
    rows, events, checks, clients, firstLock: firstLock.promise, contended: contended.promise,
    release: release.resolve, advanceDb: milliseconds => { dbTime += milliseconds; }, writes: () => writes,
    async refresh() {
      const route = routes.get('/v1/auth/refresh');
      const req = { ip: '198.51.100.32', json: { refreshToken: token } };
      try {
        assert.equal(route.options.rateLimit(req), null);
        return { status: 200, body: await route.handler(req) };
      } catch (e) {
        if (!e.status) throw e;
        return { status: e.status, body: { error: e.code } };
      }
    },
  };
}

test('NX302 pg-shaped account contention serializes rotations with q only and one winner', { timeout: 30000 }, async () => {
  const f = lockingControl(), pending = Promise.all([f.refresh(), f.refresh()]);
  try {
    await bounded(f.contended, 'second pg-shaped rotation waits on account');
    assert.equal(f.writes(), 0, 'both upfront reads finished, but the account holder has not consumed');
    assert.deepEqual(f.events, ['1:lock:account', '2:wait:account']);
    f.release();
    const responses = await pending;
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
    assert.deepEqual(responses.find(r => r.status === 409).body, { error: 'refresh_race' });
    assert.deepEqual(f.events, ['1:lock:account', '2:wait:account', '1:lock:token', '2:lock:account', '2:lock:token']);
    assert.equal(f.writes(), 1);
    assert.equal(f.rows.length, 2);
    assert.equal(f.rows[1].rotated_from, f.rows[0].id);
    assert.equal(f.rows[1].device_id, f.rows[0].device_id);
    assert.equal(f.rows[1].revoked_at, null);
    assert.deepEqual(f.checks, ['refreshIp', 'refreshToken', 'refreshIp', 'refreshToken', 'refreshAccount', 'refreshAccount']);
    assert.ok(f.clients.every(c => c.released && c.listenerCount('error') === 0));
  } finally { f.release(); await pending; }
});

test('NX302 pg-shaped expiry advances after transaction start while the account lock is held', { timeout: 30000 }, async () => {
  const f = lockingControl({ readers: 1 }), pending = f.refresh();
  try {
    await bounded(f.firstLock, 'pg-shaped account lock');
    f.advanceDb(120000);
    f.release();
    const response = await pending;
    assert.equal(response.status, 401);
    assert.deepEqual(response.body, { error: 'unauthorized' });
    assert.equal(f.writes(), 0);
    assert.equal(f.rows.length, 1);
    assert.equal(f.rows[0].revoked_at, null);
    assert.ok(f.clients.every(c => c.released));
  } finally { f.release(); await pending; }
});
