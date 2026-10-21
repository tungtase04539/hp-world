// tests/net/proto_mismatch_direction.test.mjs — NET-PROTO-MISMATCH-DIRECTION:
// Trang client (GitHub Pages) nhận bản mới NGAY, máy chủ Docker chỉ đổi khi chủ máy chủ khởi động lại. Khi client mới
// hơn máy chủ, mọi lần join đều lệch proto; nhắc "tải lại trang" là vô ích (tải lại chỉ quay lại đúng bản đó).
// Fix: đọc PROTO_VERSION của máy chủ (SYS.RELOAD arg, hoặc body.serverProto của 409 /v1/join) và so với PROTO_VERSION:
//   - máy chủ CŨ hơn → báo "máy chủ đang chạy bản cũ", KHÔNG nút tải lại, vào Khám phá, hẹn thử lại ~60 s;
//   - máy chủ mới hơn / không rõ → giữ banner tải lại như cũ.
//
//   node --import ./tests/net/register.mjs --test tests/net/proto_mismatch_direction.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { t, tf, onLangChange } from '../../js/i18n.js';
import { PROTO_VERSION, SYS, CLOSE } from '../../js/shared/protocol.js';

// ---- đồng hồ: ghi lại hẹn giờ dài, đồng thời rút ngắn để test không phải chờ 60 s -----------------------------------
const realSetTimeout = globalThis.setTimeout.bind(globalThis);
let timerDelays = [];
globalThis.setTimeout = (fn, ms, ...args) => {
  const d = Number(ms) || 0;
  if (d >= 60000) timerDelays.push(d);          // hẹn "thử lại sau 60 s" (retryJoin + Math.random()*1000)
  return realSetTimeout(fn, Math.min(d, 25), ...args);
};

// worker giả: test không mở WS thật; giữ instance để bơm tin máy chủ
const workers = [];
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; workers.push(this); }
  postMessage() { }
  terminate() { }
};

const ORIGIN = 'http://test.local';

// ---- DOM tối thiểu (đủ cho net.js + js/ui/chat.js) ----------------------------------------------------------------
const idMap = new Map();
const kids = (el) => {
  const out = [];
  const walk = (n) => { for (const c of n.children || []) { out.push(c); walk(c); } };
  walk(el);
  return out;
};
class ClassList {
  constructor() { this.s = new Set(); }
  add(...c) { for (const x of c) if (x) this.s.add(x); }
  remove(...c) { for (const x of c) this.s.delete(x); }
  contains(c) { return this.s.has(c); }
  toggle(c, on) { const v = on === undefined ? !this.s.has(c) : !!on; if (v) this.s.add(c); else this.s.delete(c); return v; }
}
class El {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.id = '';
    this.classList = new ClassList();
    this.style = {};
    this.dataset = {};
    this.children = [];
    this.parentNode = null;
    this._text = '';
    this._listeners = new Map();
  }
  get className() { return [...this.classList.s].join(' '); }
  set className(v) { this.classList.s = new Set(String(v ?? '').split(/\s+/).filter(Boolean)); }
  get textContent() { return this._text + this.children.map((c) => c.textContent ?? '').join(''); }
  set textContent(v) { this._text = String(v ?? ''); this.children = []; }
  get innerHTML() { return this._html || ''; }
  set innerHTML(v) {
    this._html = String(v ?? '');
    this.children = [];
    const re = /<(\w+)([^>]*)>/g;
    let m;
    while ((m = re.exec(this._html))) {
      const el = new El(m[1]);
      const attrs = m[2] || '';
      const idm = /\bid="([^"]*)"/.exec(attrs); if (idm) el.id = idm[1];
      const clm = /\bclass="([^"]*)"/.exec(attrs); if (clm) el.className = clm[1];
      this.appendChild(el);
    }
  }
  appendChild(el) { el.parentNode = this; this.children.push(el); if (el.id) idMap.set(el.id, el); return el; }
  insertBefore(el, ref) {
    el.parentNode = this;
    const i = ref ? this.children.indexOf(ref) : -1;
    if (i >= 0) this.children.splice(i, 0, el); else this.children.push(el);
    if (el.id) idMap.set(el.id, el);
    return el;
  }
  removeChild(el) { const i = this.children.indexOf(el); if (i >= 0) this.children.splice(i, 1); el.parentNode = null; return el; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  get firstChild() { return this.children[0] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get childElementCount() { return this.children.length; }
  matches(sel) {
    if (!sel) return false;
    if (sel[0] === '#') return this.id === sel.slice(1);
    if (sel[0] === '.') return this.classList.contains(sel.slice(1));
    return this.tagName === sel.toUpperCase();
  }
  querySelector(sel) { return kids(this).find((e) => e.matches && e.matches(sel)) || null; }
  querySelectorAll(sel) { return kids(this).filter((e) => e.matches && e.matches(sel)); }
  closest(sel) { let n = this; while (n) { if (n.matches && n.matches(sel)) return n; n = n.parentNode; } return null; }
  addEventListener(type, fn) { if (!this._listeners.has(type)) this._listeners.set(type, []); this._listeners.get(type).push(fn); }
  contains(node) { return node === this || kids(this).includes(node); }
  click() { for (const fn of this._listeners.get('click') || []) fn({ target: this, currentTarget: this, stopPropagation() { }, preventDefault() { } }); }
  setAttribute(k, v) { this[k === 'class' ? 'className' : k] = String(v); if (k === 'id') idMap.set(String(v), this); }
  getAttribute(k) { return this[k] ?? null; }
  focus() { }
  blur() { }
  getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0 }; }
}
function makeDocument() {
  idMap.clear();
  const body = new El('body');
  const doc = {
    body,
    documentElement: new El('html'),
    createElement: (tag) => new El(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text ?? '') }),
    getElementById: (id) => idMap.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() { }, removeEventListener() { },
  };
  const title = new El('div'); title.id = 'titleScreen'; body.appendChild(title);
  const start = new El('button'); start.id = 'startBtn'; title.appendChild(start);
  const topRight = new El('div'); topRight.id = 'topRight'; body.appendChild(topRight);
  const moto = new El('button'); moto.id = 'btnMoto'; topRight.appendChild(moto);
  const hud = new El('div'); hud.id = 'hud'; body.appendChild(hud);
  return doc;
}

globalThis.document = makeDocument();
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
globalThis.location = globalThis.location || { search: '', hostname: 'localhost' };
register('./loader.mjs', import.meta.url);
const { createNet } = await import('../../js/net/net.js');

// ---- môi trường mạng giả -------------------------------------------------------------------------------------------
const tick = () => new Promise((r) => setTimeout(r, 0));
async function waitFor(fn, ms = 3000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await tick(); }
  return false;
}
const respond = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  headers: { get: () => null },
});
function setup(joinReply) {
  const doc = makeDocument();
  globalThis.document = doc;
  workers.length = 0;

  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  // đã có tài khoản trên máy này → bấm "Vào thành phố" đi thẳng vào goOnline()/doJoin()
  mem.set('hp3d.mp.v1', JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: { displayName: 'An', ageBand: '18+' } } }));

  let reply = joinReply, joinCalls = 0;
  globalThis.fetch = async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: { displayName: 'An', ageBand: '18+' } });
    if (path === '/v1/join') {
      joinCalls++;
      if (reply === 'throw') throw new TypeError('offline');
      return respond(reply.status, reply.body);
    }
    return respond(404, { error: 'not_found' });
  };

  const ui = {
    toasts: [], banners: [],
    toast(msg) { this.toasts.push(msg); },
    banner(msg) { this.banners.push(msg); },
    registerModal() { }, isAnyModalOpen() { return false; },
  };
  const cfg = { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false };
  const net = createNet({
    cfg, ui, tier: 0,
    i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return { doc, net, ui, workers, get joinCalls() { return joinCalls; }, setReply: (r) => { reply = r; } };
}
function clickStart(doc) {
  const title = doc.getElementById('titleScreen');
  const btn = doc.getElementById('startBtn');
  const ev = { target: btn, currentTarget: btn, stopPropagation() { }, preventDefault() { } };
  for (const fn of title._listeners.get('click') || []) fn(ev);
}
function clickSolo(doc) {
  const solo = doc.getElementById('mpSolo');
  for (const fn of solo._listeners.get('click') || []) fn({ target: solo, stopPropagation() { }, preventDefault() { } });
}
const errTextOf = (doc) => (doc.getElementById('mpErr') || { textContent: '' }).textContent;

// ---- tests ---------------------------------------------------------------------------------------------------------
test('409 serverProto = PROTO_VERSION - 1 (máy chủ CŨ): báo máy chủ bản cũ, KHÔNG nút tải lại, hẹn thử lại ~60 s', async () => {
  timerDelays = [];
  const env = setup({ status: 409, body: { error: 'proto_mismatch', serverProto: PROTO_VERSION - 1 } });
  assert.ok(env.net, 'createNet phải dựng được trong môi trường giả');
  clickStart(env.doc);
  await waitFor(() => env.doc.getElementById('mpServerOld') || env.doc.getElementById('mpReload'), 2000);

  const want = t('mpServerOld');
  const banner = env.doc.getElementById('mpServerOld');
  assert.ok(banner, 'phải có banner báo máy chủ cũ');
  assert.ok(banner.textContent.includes(want), `banner phải là "${want}", đang là "${banner.textContent}"`);
  assert.equal(errTextOf(env.doc), want, 'ô lỗi màn tiêu đề cũng phải nói rõ máy chủ cũ');
  assert.equal(env.doc.getElementById('mpReload'), null, 'KHÔNG được hiện banner tải lại khi máy chủ cũ hơn');
  assert.equal(banner.querySelector('button'), null, 'KHÔNG được có nút tải lại');

  const long = timerDelays.filter((ms) => ms >= 60000 && ms < 62000);
  assert.ok(long.length > 0, `phải hẹn thử lại ~60 s; các hẹn: [${timerDelays.join(', ')}]`);
  const before = env.joinCalls;                   // đồng hồ giả đã rút 60 s → vòng sau chạy ngay
  assert.ok(await waitFor(() => env.joinCalls > before, 2000), 'phải tự thử vào lại theo hẹn');
  clickSolo(env.doc);                             // dừng vòng thử lại cho tiến trình test
});

for (const [name, body] of [
  ['serverProto = PROTO_VERSION + 1 (máy chủ MỚI hơn)', { error: 'proto_mismatch', serverProto: PROTO_VERSION + 1 }],
  ['409 không có serverProto (không rõ)', { error: 'proto_mismatch' }],
]) {
  test(`${name}: giữ nguyên banner tải lại như cũ`, async () => {
    timerDelays = [];
    const env = setup({ status: 409, body });
    assert.ok(env.net);
    clickStart(env.doc);
    assert.ok(await waitFor(() => env.doc.getElementById('mpReload'), 2000), 'phải hiện banner tải lại');
    const b = env.doc.getElementById('mpReload');
    assert.ok(b.textContent.includes(t('mpNewVersion')), 'banner phải là lời nhắc phiên bản mới');
    assert.ok(b.querySelector('button'), 'phải có nút tải lại');
    assert.equal(env.doc.getElementById('mpServerOld'), null, 'KHÔNG được báo máy chủ cũ');
    assert.equal(timerDelays.filter((ms) => ms >= 60000).length, 0, 'không hẹn thử lại thưa');
  });
}

test('SYS.RELOAD arg = PROTO_VERSION - 1 + close 4004: báo máy chủ cũ, không banner tải lại, hẹn ~60 s', async () => {
  timerDelays = [];
  const env = setup({ status: 200, body: { ticket: 'tk', spawnHint: { x: 0, z: 0, yaw: 0 }, serverTime: 0 } });
  assert.ok(env.net);
  clickStart(env.doc);
  assert.ok(await waitFor(() => env.workers.length === 1), 'phải tạo worker sau khi có vé');
  const w = env.workers[0];

  w.onmessage({ data: { t: 'system', code: SYS.RELOAD, arg: PROTO_VERSION - 1 } });
  w.onmessage({ data: { t: 'status', s: 'closed', code: CLOSE.PROTO } });

  const want = t('mpServerOld');
  const banner = env.doc.getElementById('mpServerOld');
  assert.ok(banner && banner.textContent.includes(want), `phải báo máy chủ cũ ("${want}")`);
  assert.equal(env.doc.getElementById('mpReload'), null, 'close 4004 của máy chủ cũ KHÔNG được hiện banner tải lại');
  assert.equal(banner.querySelector('button'), null, 'KHÔNG được có nút tải lại');
  const long = timerDelays.filter((ms) => ms >= 60000 && ms < 62000);
  assert.ok(long.length > 0, `phải hẹn thử lại ~60 s; các hẹn: [${timerDelays.join(', ')}]`);
  clickSolo(env.doc);
});

test('SYS.RELOAD arg = PROTO_VERSION + 1 (máy chủ MỚI hơn): giữ banner tải lại', async () => {
  timerDelays = [];
  const env = setup({ status: 200, body: { ticket: 'tk', spawnHint: { x: 0, z: 0, yaw: 0 }, serverTime: 0 } });
  assert.ok(env.net);
  clickStart(env.doc);
  assert.ok(await waitFor(() => env.workers.length === 1));
  env.workers[0].onmessage({ data: { t: 'system', code: SYS.RELOAD, arg: PROTO_VERSION + 1 } });

  const b = env.doc.getElementById('mpReload');
  assert.ok(b, 'phải hiện banner tải lại');
  assert.ok(b.textContent.includes(t('mpNewVersion')));
  assert.ok(b.querySelector('button'), 'phải có nút tải lại');
  assert.equal(env.doc.getElementById('mpServerOld'), null, 'KHÔNG được báo máy chủ cũ');
  assert.equal(timerDelays.filter((ms) => ms >= 60000).length, 0, 'không hẹn thử lại thưa');
  clickSolo(env.doc);
});
