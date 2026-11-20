import test from 'node:test';
import assert from 'node:assert/strict';
import * as sessions from '../../js/net/session.js';
const { createSession, persistBeforeSessionReload } = sessions;

const cfg = { http: 'https://sess1.test', origin: 'https://sess1.test' };
const account = { id: 'sess1-resident', displayName: 'Resident' };
const STORE = 'hp3d.mp.v1';
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const issued = refreshToken => ({ accessToken: 'fabricated-access', accessExpiresIn: 900, refreshToken, account });

function fixture(t, { browser = false, rejectLock = false } = {}) {
  const originals = new Map(['window', 'document', 'navigator', 'localStorage', 'fetch', 'BroadcastChannel'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const mem = new Map(), sessions = [], calls = [], channels = new Set();
  let tail = Promise.resolve(), serial = 0, blocked = false;
  const read = () => JSON.parse(mem.get(STORE) || '{}')[cfg.origin];
  const put = value => mem.set(STORE, JSON.stringify({ [cfg.origin]: value }));
  put({ refreshToken: 'fabricated-initial', account });
  let handler = async () => Response.json(issued('fabricated-next-' + ++serial));
  const set = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const win = { addEventListener() {}, removeEventListener() {} };
  if (browser) win.document = { defaultView: win };
  set('window', win);
  const navigator = { onLine: true, locks: { request(_name, _options, fn) {
    if (rejectLock) return Promise.reject(Error('lock unavailable'));
    const job = tail.then(fn); tail = job.catch(() => {}); return job;
  } } };
  set('navigator', navigator);
  set('BroadcastChannel', class {
    constructor() { channels.add(this); }
    postMessage(data) { for (const peer of channels) if (peer !== this) queueMicrotask(() => peer.onmessage?.({ data: structuredClone(data) })); }
    close() { channels.delete(this); }
  });
  set('localStorage', { getItem: key => mem.get(key) ?? null,
    setItem(key, value) { if (blocked) throw Error('storage blocked'); mem.set(key, String(value)); }, removeItem: key => mem.delete(key) });
  set('fetch', async (url, init) => { calls.push({ path: new URL(url).pathname, body: JSON.parse(init.body || '{}') }); return handler(url, init); });
  t.after(() => { for (const session of sessions) session.dispose(); for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
  } });
  return { calls, read, put, navigator, block(value) { blocked = value; }, fetch(value) { handler = value; },
    session(create = createSession) { const session = create(cfg); sessions.push(session); return session; } };
}

test('SESS1 simultaneous sessions share one rotation and both obtain access', async t => {
  const f = fixture(t), a = f.session(), b = f.session(), gate = deferred();
  f.fetch(async () => { await gate.promise; return Response.json(issued('fabricated-next')); });
  const one = a.refresh(), two = b.refresh(); await tick(); gate.resolve();
  assert.equal((await one).ok, true); assert.equal((await two).ok, true);
  assert.equal(f.calls.length, 1, 'one HTTP rotation for concurrent sessions');
  assert.equal(a.hasAccess, true); assert.equal(b.hasAccess, true);
});

test('SESS1 separate tab modules share the rotation through Web Locks and BroadcastChannel', async t => {
  const f = fixture(t, { browser: true });
  const tabA = await import('../../js/net/session.js?SESS1-tab-a');
  const tabB = await import('../../js/net/session.js?SESS1-tab-b');
  const a = f.session(tabA.createSession), b = f.session(tabB.createSession);
  const results = await Promise.all([a.refresh(), b.refresh()]);
  assert.ok(results.every(result => result.ok));
  assert.equal(f.calls.length, 1, 'two independent module realms must share one result');
});

test('SESS1 failed Web Lock never starts an unlocked HTTP rotation', async t => {
  const f = fixture(t, { rejectLock: true });
  assert.equal((await f.session().refresh()).ok, false);
  assert.equal(f.calls.length, 0);
});

test('SESS1 a page without a session can reload even without Web Locks', async t => {
  const f = fixture(t, { browser: true }); delete f.navigator.locks; let reloads = 0;
  assert.equal(await persistBeforeSessionReload(() => reloads++), true);
  assert.equal(reloads, 1);
});

test('SESS1 write-ahead marker prevents replay after a lost response and page reload', async t => {
  const f = fixture(t), first = f.session();
  f.fetch(async () => { assert.equal(f.read().refreshPending, true); throw TypeError('lost response'); });
  assert.equal((await first.refresh()).ok, false); first.dispose();
  const reloaded = f.session();
  await reloaded.refresh(); await reloaded.refresh();
  assert.equal(f.calls.length, 1, 'the possibly consumed token must never be sent again');
  assert.equal(reloaded.account.id, account.id, 'keep the same character for identity/manual recovery');
});

test('SESS1 a refresh_race without a newer token is never retried', async t => {
  const f = fixture(t); f.fetch(async () => Response.json({ error: 'refresh_race' }, { status: 409 }));
  const session = f.session();
  assert.equal((await session.refresh()).ok, false);
  await session.refresh();
  assert.equal(f.calls.length, 1);
});

test('SESS1 storage unavailable before send leaves the token unconsumed', async t => {
  const f = fixture(t), session = f.session(); f.block(true);
  assert.equal((await session.refresh()).ok, false); assert.equal(f.calls.length, 0);
  f.block(false); assert.equal((await session.refresh()).ok, true);
});

test('SESS1 update reload waits for rotation and persists before navigation', async t => {
  const f = fixture(t), session = f.session(), gate = deferred(); let reloads = 0;
  f.fetch(async () => { await gate.promise; return Response.json(issued('fabricated-persisted')); });
  const pending = session.refresh(); await tick();
  const reload = persistBeforeSessionReload(() => {
    assert.equal(f.read().refreshToken, 'fabricated-persisted');
    assert.equal(f.read().refreshPending, undefined); reloads++;
  });
  await tick(); assert.equal(reloads, 0); gate.resolve();
  assert.equal((await pending).ok, true); await reload; assert.equal(reloads, 1);
});

test('SESS1 failed rotated-token write blocks reload, then persists once storage returns', async t => {
  const f = fixture(t), session = f.session(); let reloads = 0;
  f.fetch(async () => { f.block(true); return Response.json(issued('fabricated-persist-later')); });
  assert.equal((await session.refresh()).ok, true);
  assert.equal(f.read().refreshPending, true);
  await persistBeforeSessionReload(() => reloads++); assert.equal(reloads, 0);
  f.block(false); await persistBeforeSessionReload(() => reloads++);
  assert.equal(reloads, 1); assert.equal(f.read().refreshToken, 'fabricated-persist-later');
});

test('SESS1 offline and explicit rate limits do not consume a refresh token', async t => {
  const f = fixture(t), session = f.session(); f.navigator.onLine = false;
  await session.refresh(); assert.equal(f.calls.length, 0); assert.equal(f.read().refreshPending, undefined);
  f.navigator.onLine = true;
  f.fetch(async () => Response.json({ error: 'rate_limited' }, { status: 429 }));
  await session.refresh(); assert.equal(f.read().refreshPending, undefined);
  f.fetch(async () => Response.json(issued('fabricated-after-online')));
  assert.equal((await session.refresh()).ok, true);
});

test('SESS1 reload after a failed forget preserves another tab\'s new account', async t => {
  const f = fixture(t), session = f.session(); let reloads = 0;
  f.block(true); session.forget();
  f.put({ refreshToken: 'fabricated-new-account', account: { id: 'new-resident' } });
  f.block(false); await persistBeforeSessionReload(() => reloads++);
  assert.equal(reloads, 1); assert.equal(f.read().account.id, 'new-resident');
});

test('SESS1 a newer durable session supersedes a failed write without blocking update reload', async t => {
  const f = fixture(t), session = f.session(); let reloads = 0;
  f.fetch(async () => { f.block(true); return Response.json(issued('fabricated-ram-only')); });
  assert.equal((await session.refresh()).ok, true);
  f.block(false); f.put({ refreshToken: 'fabricated-newer-durable', account });
  await persistBeforeSessionReload(() => reloads++);
  assert.equal(reloads, 1); assert.equal(f.read().refreshToken, 'fabricated-newer-durable');
});

test('SESS1 pending rotation after navigation recovers only through the same verified identity', async t => {
  const f = fixture(t); f.put({ refreshToken: 'fabricated-consumed', refreshPending: true, account });
  localStorage.setItem('phocang.identity.v1', 'fixture-present');
  let identityId = 'other-resident', malformed = true;
  window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: identityId }, access_token: 'fabricated-identity' } } }) } }) };
  Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: {
    createElement: () => ({ remove() {} }), head: { append: script => queueMicrotask(() => script.onload()) },
  } });
  f.fetch(async url => {
    if (url.endsWith('/options')) return Response.json({ enabled: true, url: 'https://jenbqabgxlnefxaoxeoc.supabase.co', anonKey: 'fixture' });
    assert.ok(url.endsWith('/supabase/session'), 'consumed game refresh must never reach the server');
    return Response.json(malformed ? { account } : issued('fabricated-recovered'));
  });
  const session = f.session();
  assert.equal((await session.refresh()).error, 'supabase_auth_required');
  assert.equal(f.calls.length, 1, 'another identity cannot exchange the saved character');
  identityId = account.id;
  assert.equal((await session.refresh()).error, 'bad_response'); assert.equal(f.read().refreshPending, true);
  malformed = false; assert.equal((await session.refresh()).ok, true);
  assert.deepEqual(f.calls.map(call => call.path), ['/v1/auth/supabase/options', '/v1/auth/supabase/options', '/v1/auth/supabase/session', '/v1/auth/supabase/options', '/v1/auth/supabase/session']);
  assert.equal(f.read().account.id, account.id); assert.equal(f.read().refreshPending, undefined);
});

test('SESS1 an account switch during rotation is never overwritten by a late response', async t => {
  const f = fixture(t), session = f.session(), gate = deferred();
  f.fetch(async () => { await gate.promise; return Response.json(issued('fabricated-obsolete')); });
  const pending = session.refresh(); await tick();
  f.put({ refreshToken: 'fabricated-other', account: { id: 'other-resident' } }); gate.resolve();
  assert.equal((await pending).error, 'account_changed');
  assert.equal(f.read().account.id, 'other-resident');
});

test('SESS1 malformed success stays consumed and profile writes cannot revive a stale stored token', async t => {
  const f = fixture(t), session = f.session();
  f.fetch(async () => Response.json({ accessToken: 'fabricated-access', refreshToken: 'fabricated-initial', account }));
  assert.equal((await session.refresh()).ok, false); await session.refresh();
  assert.equal(f.calls.length, 1, 'same-token success cannot authorize a replay');
  session.dispose(); f.put({ refreshToken: 'fabricated-fresh', account });
  const next = f.session();
  f.fetch(async () => { f.block(true); return Response.json(issued('fabricated-ram')); });
  assert.equal((await next.refresh()).ok, true); f.block(false);
  f.fetch(async () => Response.json({ account: { ...account, ageBand: '16-17' } }));
  assert.equal((await next.setAgeBand('16-17')).ok, true);
  assert.equal(f.read().refreshToken, 'fabricated-ram'); assert.equal(f.read().refreshPending, undefined);
});
