import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDocument, makeStorage } from './net/dom_stub.mjs';
import { t, tf, onLangChange, setLang } from '../js/i18n.js';
import { createNet } from '../js/net/net.js';
import { SYS, KICK_REASON } from '../js/shared/protocol.js';

const ORIGIN = 'http://test.local';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const workers = [];
globalThis.Worker = class {
  constructor() { this.posts = []; workers.push(this); }
  postMessage(m) { this.posts.push(m); }
  terminate() { this.terminated = true; }
};
const response = (status, body, retry = null) => ({ ok: status === 200, status, json: async () => body, headers: { get: () => retry } });
function setup(reply) {
  globalThis.document = makeDocument();
  const listeners = new Map();
  globalThis.window = { addEventListener(t, fn) { listeners.set(t, fn); }, removeEventListener() {}, innerWidth: 1280, innerHeight: 720 };
  globalThis.location = { search: '', hostname: 'localhost', href: ORIGIN + '/' };
  globalThis.localStorage = makeStorage();
  globalThis.sessionStorage = makeStorage();
  const account = { id: 'a', displayName: 'Queue', ageBand: '18+' };
  localStorage.setItem('hp3d.mp.v1', JSON.stringify({ [ORIGIN]: { refreshToken: 'r', account } }));
  let joins = 0;
  globalThis.fetch = async (url, opts) => {
    if (String(url).endsWith('/v1/auth/refresh')) return response(200, { accessToken: 'a', accessExpiresIn: 900, refreshToken: 'r2', account });
    if (String(url).endsWith('/v1/join')) { joins++; return typeof reply === 'function' ? reply(opts) : reply; }
    return response(404, { error: 'not_found' });
  };
  const net = createNet({ cfg: { http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', label: 'test.local', untrusted: false }, tier: 0,
    ui: { toast() {}, banner() {}, registerModal() {}, isAnyModalOpen() { return false; } }, i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false }, releaseKeys() {}, onChatKey() {} } });
  const btn = document.getElementById('startBtn');
  for (const fn of document.getElementById('titleScreen')._listeners.get('click') || []) fn({ target: btn, currentTarget: btn, stopPropagation() {}, preventDefault() {} });
  return { net, doc: document, joins: () => joins, lifecycle: (t, persisted = true) => listeners.get(t)?.({ persisted }) };
}
async function settled(fn) { for (let i = 0; i < 100; i++) { if (fn()) return; await sleep(10); } assert.fail('not settled'); }

test('queue exposes estimate + retry + stop; stop clears pending retry and never connects', async () => {
  const e = setup(response(200, { queue: { position: 3, etaS: 35, retryAfterS: 2 } }));
  await settled(() => e.doc.getElementById('mpAdmission').textContent.includes('ETA'));
  assert.match(e.doc.getElementById('mpAdmission').textContent, /ước lượng/);
  assert.match(e.doc.getElementById('mpAdmission').textContent, /2 giây/);
  setLang('en');
  assert.match(e.doc.getElementById('mpAdmission').textContent, /ETA is an estimate/);
  assert.match(e.doc.getElementById('mpErr').textContent, /The server is full/);
  setLang('vi');
  const before = e.joins();
  // Clicking network status must not bypass the advertised poll/rate deadline.
  const pill = e.doc.getElementById('netStatus'); assert.ok(pill);
  for (let i = 0; i < 5; i++) for (const fn of pill._listeners.get('click') || []) fn({ currentTarget: pill });
  await sleep(10); assert.equal(e.joins(), before);
  e.doc.getElementById('mpLeaveQueue').click();
  assert.equal(e.doc.getElementById('mpAdmission').classList.contains('hidden'), true);
  await sleep(2350);
  assert.equal(e.joins(), before);
  assert.equal(workers.at(-1).posts.some(m => m.t === 'connect'), false);
});

test('429 and 503 respect server retry deadline; network failure is visible; each can stop', async () => {
  for (const reply of [response(429, { error: 'rate_limited', retryAfterS: 60 }), response(503, { error: 'maintenance' }, '60'), () => { throw Error('offline'); }]) {
    const nativeTimer = globalThis.setTimeout, scheduled = [];
    globalThis.setTimeout = (fn, ms, ...args) => { scheduled.push(ms); return nativeTimer(fn, ms, ...args); };
    let e;
    try {
      e = setup(reply);
      await settled(() => !e.doc.getElementById('mpAdmission').classList.contains('hidden'));
      assert.match(e.doc.getElementById('mpAdmission').textContent, /chưa trực tuyến/);
      assert.equal(e.joins(), 1);
      if (typeof reply !== 'function') assert.ok(scheduled.some(ms => ms >= 60000 && ms <= 60250), 'honour 60s instead of truncating or ignoring it');
    } finally { e?.doc.getElementById('mpLeaveQueue').click(); globalThis.setTimeout = nativeTimer; }
  }
});

test('leaving while join is in flight aborts it; late success cannot open WS', async () => {
  let finish, signal;
  const e = setup(opts => { signal = opts.signal; return new Promise(r => { finish = r; }); });
  await settled(() => finish);
  e.doc.getElementById('mpSolo').click();
  assert.equal(signal.aborted, true);
  finish(response(200, { ticket: 'late-ticket' }));
  await sleep(20);
  assert.equal(workers.at(-1).posts.some(m => m.t === 'connect'), false);
  workers.at(-1).onmessage({ data: { t: 'welcome', netId: 123 } });
  assert.equal(e.net.conn, 'off', 'late worker WELCOME cannot undo local mode');
  workers.at(-1).onmessage({ data: { t: 'system', code: SYS.KICK, arg: KICK_REASON.PLAYTIME } });
  assert.ok(e.doc.getElementById('mpOver'), 'late policy notices still enforce the existing solo lock');
});

for (const state of ['queue', 'live']) test(`BFCache restores ${state} with a fresh join and ignores retired worker`, async () => {
  const e = setup(response(200, { queue: { position: 2, etaS: 5, retryAfterS: 60 } }));
  await settled(() => e.net.conn === 'queue');
  const old = workers.at(-1);
  if (state === 'live') old.onmessage({ data: { t: 'welcome', netId: 7, resumed: true } });
  assert.equal(e.net.conn, state);
  e.lifecycle('pagehide');
  assert.equal(old.terminated, true);
  assert.equal(e.net.conn, 'off');
  e.lifecycle('pageshow');
  await settled(() => e.joins() === 2 && e.net.conn === 'queue');
  old.onmessage({ data: { t: 'status', s: 'off' } });
  assert.equal(e.net.conn, 'queue');
  e.lifecycle('pageshow');
  assert.equal(e.joins(), 2);
  // Workers without a first message must not exhaust the script-load retry budget.
  for (let count = 3; count <= 7; count++) {
    e.lifecycle('pagehide');
    e.lifecycle('pageshow');
    await settled(() => e.joins() === count && e.net.conn === 'queue');
  }
  e.doc.getElementById('mpLeaveQueue').click();
});

test('BFCache preserves explicit solo and normal navigation does not resume', async () => {
  for (const persisted of [true, false]) {
    const e = setup(response(200, { queue: { position: 2, retryAfterS: 60 } }));
    await settled(() => e.net.conn === 'queue');
    if (persisted) e.doc.getElementById('mpLeaveQueue').click();
    e.lifecycle('pagehide', persisted);
    e.lifecycle('pageshow', true);
    await sleep(20);
    assert.equal(e.joins(), 1);
    assert.equal(e.net.conn, 'off');
  }
});

test('BFCache aborts pending join; its late reply cannot clear a restored pending join', async () => {
  const pending = [];
  const e = setup(opts => new Promise(resolve => pending.push({ resolve, signal: opts.signal })));
  await settled(() => pending.length === 1);
  e.lifecycle('pagehide');
  assert.equal(pending[0].signal.aborted, true);
  e.lifecycle('pageshow');
  await settled(() => pending.length === 2);
  pending[0].resolve(response(200, { ticket: 'stale' }));
  await sleep(20);
  e.doc.getElementById('netStatus').click();
  await sleep(20);
  assert.equal(pending.length, 2);
  pending[1].resolve(response(200, { queue: { position: 1, retryAfterS: 60 } }));
  await settled(() => e.net.conn === 'queue');
  assert.equal(workers.at(-1).posts.some(m => m.t === 'connect'), false);
  e.doc.getElementById('mpLeaveQueue').click();
});
