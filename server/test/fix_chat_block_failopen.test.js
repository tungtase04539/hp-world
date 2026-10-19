// CHAT-BLOCK-FAIL-OPEN (G2) — chat.blocks(acc) must fail CLOSED while the persisted block list of a (UUID, db-backed)
// account is unknown (not loaded yet, or the load failed), retry the load, and return the real Set once loaded.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { makeAccount, fakeClock, recordingBus } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let s, db;
before(async () => { s = await bootTestServer({ TRANSPORT: 'ws', ...(process.env.TEST_DB_URL ? { DB_URL: process.env.TEST_DB_URL } : {}) }); db = s.app.db; });
after(async () => { await s.app.stop('test'); });

// a db whose social_blocks reads fail `fail.n` times, then succeed
function flaky(real) {
  const fail = { n: 0, calls: 0 };
  const proxy = new Proxy(real, {
    get(t, k) {
      if (k === 'query') {
        return async (sql, p) => {
          if (/social_blocks/.test(String(sql)) && /SELECT/i.test(String(sql))) { fail.calls++; if (fail.n > 0) { fail.n--; throw new Error('db down (test)'); } }
          return t.query(sql, p);
        };
      }
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
  return { proxy, fail };
}
async function waitFor(fn, ms = 3000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (fn()) return true; await sleep(20); }
  return fn();
}
async function trio() {
  const v = await makeAccount(db), x = await makeAccount(db), o = await makeAccount(db);
  await db.query(`INSERT INTO social_blocks (account_id, target_id, kind) VALUES ($1, $2, 'block')`, [v, x]);
  return { v, x, o };
}

test('before the first load: blocks(victim) is not null and treats the blocked sender as blocked', async () => {
  const { proxy, fail } = flaky(db);
  const now = fakeClock(Date.now());
  const chat = createChat({ db: proxy, now, bus: recordingBus() });
  await chat.init();
  const { v, x, o } = await trio();
  fail.n = 0;
  const b0 = chat.blocks(v);
  assert.ok(b0, 'blocks() must not be null for an unloaded account');
  assert.equal(b0.has(x), true, 'unknown list → fail closed');
  // the call kicks off the load; once loaded the real Set comes back
  assert.ok(await waitFor(() => chat.blocks(v)?.has(o) === false), 'list loaded after blocks() kicked it off');
  const b = chat.blocks(v);
  assert.ok(b instanceof Set); assert.equal(b.has(x), true); assert.equal(b.has(o), false);
});

test('a failed load stays closed and is retried (fake clock ≤ 5 s); then the real list', async () => {
  const { proxy, fail } = flaky(db);
  const now = fakeClock(Date.now());
  const chat = createChat({ db: proxy, now, bus: recordingBus() });
  await chat.init();
  const { v, x, o } = await trio();
  fail.n = 1;
  try { await chat.loadAccount(v); } catch { /* a failed load may throw */ }
  await sleep(20);
  const b1 = chat.blocks(v);
  assert.ok(b1, 'after a failed load blocks() is not null');
  assert.equal(b1.has(x), true, 'blocked sender stays blocked after a failed load');
  for (let i = 0; i < 6 && !(chat.blocks(v) instanceof Set); i++) { now.advance(1000); chat.blocks(v); await sleep(30); }
  assert.ok(await waitFor(() => chat.blocks(v) instanceof Set && chat.blocks(v).has(o) === false), 'retried and loaded within 5 s of fake time');
  assert.equal(chat.blocks(v).has(x), true);
  assert.ok(fail.calls >= 2, 'the load was retried');
  // the blocked side of a two-way block also sees the victim as blocked once loaded
  await chat.loadAccount(x);
  assert.equal(chat.blocks(x).has(v), true);
});

test('repeated failures: still closed; recovers when the db comes back', async () => {
  const { proxy, fail } = flaky(db);
  const now = fakeClock(Date.now());
  const chat = createChat({ db: proxy, now, bus: recordingBus() });
  await chat.init();
  const { v, x, o } = await trio();
  fail.n = 4;
  try { await chat.loadAccount(v); } catch { /* ignore */ }
  for (let i = 0; i < 4; i++) { now.advance(6000); const b = chat.blocks(v); assert.ok(b && b.has(x), `closed while failing (${i})`); await sleep(30); }
  for (let i = 0; i < 40 && !(chat.blocks(v) instanceof Set); i++) { now.advance(5000); chat.blocks(v); await sleep(25); }
  assert.ok(chat.blocks(v) instanceof Set, 'eventually loaded');
  assert.equal(chat.blocks(v).has(x), true); assert.equal(chat.blocks(v).has(o), false);
});

test('healthy db: loadAccount returns the stored set; no-db and non-UUID accounts → null', async () => {
  const now = fakeClock(Date.now());
  const chat = createChat({ db, now, bus: recordingBus() });
  await chat.init();
  const { v, x } = await trio();
  const b = await chat.loadAccount(v);
  assert.ok(b instanceof Set); assert.deepEqual([...b], [x]);
  assert.deepEqual([...chat.blocks(v)], [x]);
  assert.equal(chat.blocks('bot-7'), null);
  const nodb = createChat({ now, bus: recordingBus() });
  await nodb.init();
  assert.equal(nodb.blocks(v), null);
});
