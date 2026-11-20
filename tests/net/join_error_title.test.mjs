// tests/net/join_error_title.test.mjs — NET-JOIN-ERROR-HIDDEN-BEHIND-TITLE:
// lỗi vào game (banned/unauthorized/refresh_reused…, và thông báo hàng chờ) trước onStart chỉ hiện bằng toast —
// toast nằm DƯỚI màn tiêu đề (css/style.css: #titleScreen z-index 50 > #toast 30 / #banner 35) và chat chỉ được tạo
// trong onStart, nên người chơi bấm "Vào thành phố" lúc thế giới đang dựng không thấy lý do gì.
// Fix: khi !started, ghi lý do vào ô lỗi của màn tiêu đề (#mpErr) và mở ô mã khôi phục cho lỗi mất phiên.
//
//   node --import ./tests/net/register.mjs --test tests/net/join_error_title.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { t, tf, onLangChange } from '../../js/i18n.js';

// worker giả: test không mở WS thật (goOnline gọi new Worker trước khi join)
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage() { }
  terminate() { }
};

const ORIGIN = 'http://test.local';
const BANNED = tf('mpErr_banned', { FOR: '' });
const UNAUTHORIZED = t('mpErr_unauthorized');
const REFRESH_REUSED = t('mpErr_refresh_reused');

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
  // chỉ cần đọc/ghi id + class của thẻ mở (không cần cây lồng nhau thật)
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
  append(...nodes) { for (const node of nodes) this.appendChild(typeof node === 'string' ? Object.assign(new El('span'), { textContent: node }) : node); }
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
    createElementNS: (ns, tag) => Object.assign(new El(tag), { namespaceURI: ns }),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text ?? '') }),
    getElementById: (id) => idMap.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() { }, removeEventListener() { },
  };
  // các phần tử index.html cung cấp mà net.js/chat.js đọc
  const title = new El('div'); title.id = 'titleScreen'; body.appendChild(title);
  const start = new El('button'); start.id = 'startBtn'; title.appendChild(start);
  const topRight = new El('div'); topRight.id = 'topRight'; body.appendChild(topRight);
  const moto = new El('button'); moto.id = 'btnMoto'; topRight.appendChild(moto);
  const hud = new El('div'); hud.id = 'hud'; body.appendChild(hud);
  return doc;
}

// Nạp net.js SAU khi đăng ký loader (three → lib/, world/device → stubs). Tự đăng ký để chạy được cả
// `node --test tests/net/join_error_title.test.mjs` lẫn `node --import ./tests/net/register.mjs --test …`.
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
function setup(joinReply, refreshPending = false) {
  const doc = makeDocument();
  globalThis.document = doc;

  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  // đã có tài khoản trên máy này → bấm "Vào thành phố" đi thẳng vào goOnline()/doJoin()
  mem.set('hp3d.mp.v1', JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', refreshPending, account: { displayName: 'An', ageBand: '18+' } } }));

  let reply = joinReply;
  const respond = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    headers: { get: () => null },
  });
  let rotation = 0; // SESS1: each successful refresh consumes its input token.
  globalThis.fetch = async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt'+ ++rotation, account: { displayName: 'An', ageBand: '18+' } });
    if (path === '/v1/join') {
      if (reply === 'throw') throw new TypeError('offline');
      return respond(reply.status, reply.body);
    }
    return respond(404, { error: 'not_found' });
  };

  const ui = {
    toasts: [], banners: [],
    toast(msg) { this.toasts.push(msg); },
    notice(msg) { this.banners.push(msg); },
    registerModal() { }, isAnyModalOpen() { return false; },
  };
  const cfg = { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false };
  const net = createNet({
    cfg, ui, tier: 0,
    i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return { doc, net, ui, setReply: (r) => { reply = r; } };
}
function clickStart(doc) {
  const title = doc.getElementById('titleScreen');
  const btn = doc.getElementById('startBtn');
  const ev = { target: btn, currentTarget: btn, stopPropagation() { }, preventDefault() { } };
  for (const fn of title._listeners.get('click') || []) fn(ev);
}
const errTextOf = (doc) => doc.getElementById('mpErr').textContent;

// ---- tests ---------------------------------------------------------------------------------------------------------
test('SESS1 uncertain legacy rotation opens recovery before Start', async () => {
  const env = setup({ status: 200, body: {} }, true);
  assert.ok(await waitFor(() => errTextOf(env.doc) === UNAUTHORIZED));
  assert.equal(env.doc.getElementById('mpRecBox').classList.contains('hidden'), false);
});

test('banned trước onStart: lý do hiện trên ô lỗi màn tiêu đề, vẫn toast', async () => {
  const env = setup({ status: 403, body: { error: 'banned' } });
  assert.ok(env.net, 'createNet phải dựng được trong môi trường giả');
  clickStart(env.doc);
  assert.ok(await waitFor(() => errTextOf(env.doc) === BANNED), `ô lỗi tiêu đề phải là "${BANNED}", đang là "${errTextOf(env.doc)}"`);
  assert.ok(env.ui.toasts.includes(BANNED), 'toast cũ vẫn phải hiện (người chơi đã vào game vẫn thấy)');
  assert.equal(env.net.conn, 'closed');
});

for (const [code, expected] of [['unauthorized', UNAUTHORIZED], ['refresh_reused', REFRESH_REUSED]]) {
  test(`${code} trước onStart: ô lỗi tiêu đề + mở sẵn ô mã khôi phục`, async () => {
    const env = setup({ status: 401, body: { error: code } });
    assert.ok(env.net);
    clickStart(env.doc);
    assert.ok(await waitFor(() => errTextOf(env.doc) === expected), `ô lỗi tiêu đề phải là "${expected}", đang là "${errTextOf(env.doc)}"`);
    assert.equal(env.doc.getElementById('mpRecBox').classList.contains('hidden'), false, 'ô nhập mã khôi phục phải mở sẵn');
  });
}

test('sau onStart: vẫn toast + dòng chat, không ghi đè ô lỗi tiêu đề nữa', async () => {
  const env = setup({ status: 403, body: { error: 'banned' } });
  assert.ok(env.net);
  clickStart(env.doc);
  assert.ok(await waitFor(() => errTextOf(env.doc) === BANNED));

  env.net.onStart();                                  // tạo chat, started = true
  const errEl = env.doc.getElementById('mpErr');
  errEl.textContent = 'SENTINEL';                     // đánh dấu: từ đây không được ghi vào ô tiêu đề
  const before = env.ui.toasts.length;
  env.setReply({ status: 403, body: { error: 'banned' } });
  env.net.qa.rejoin();                                // QA_ON = true (localhost)

  assert.ok(await waitFor(() => (env.doc.getElementById('chatBox') ? true : false) && env.net.qa.chatLines().some((l) => l.kind === 'error' && l.text === BANNED)),
    `chat phải có dòng lỗi "${BANNED}"`);
  assert.ok(env.ui.toasts.length > before && env.ui.toasts.includes(BANNED), 'toast vẫn hiện khi đã vào game');
  assert.equal(errTextOf(env.doc), 'SENTINEL', 'đã onStart thì không ghi vào ô lỗi màn tiêu đề');
});

test('lỗi mạng thường trước onStart giữ nguyên hành vi cũ (ô lỗi tiêu đề)', async () => {
  const env = setup('throw');
  assert.ok(env.net);
  clickStart(env.doc);
  const expected = t('mpErr_network');
  assert.ok(await waitFor(() => errTextOf(env.doc) === expected), `ô lỗi tiêu đề phải là "${expected}", đang là "${errTextOf(env.doc)}"`);
  // ngừng vòng thử lại 2 s của nhánh lỗi mạng để tiến trình test không chạy tiếp doJoin()
  const solo = env.doc.getElementById('mpSolo');
  for (const fn of solo._listeners.get('click') || []) fn({ target: solo, stopPropagation() { }, preventDefault() { } });
});

test('hàng chờ trước onStart: thông báo vị trí hiện trên ô lỗi tiêu đề (không chỉ toast)', async () => {
  const env = setup({ status: 200, body: { queue: { position: 3, etaS: 40, retryAfterS: 2 } } });
  assert.ok(env.net);
  clickStart(env.doc);
  const qtxt = tf('mpQueue', { POS: 3, ETA: tf('mpSec', { N: 40 }) });
  assert.ok(await waitFor(() => errTextOf(env.doc) === qtxt), `ô lỗi tiêu đề phải là "${qtxt}", đang là "${errTextOf(env.doc)}"`);
  assert.ok(env.ui.toasts.includes(qtxt), 'toast hàng chờ vẫn hiện');
  // chọn "Chơi một mình" → vòng retry 2 s sau đó gọi doJoin() thấy mode !== 'online' và dừng
  const solo = env.doc.getElementById('mpSolo');
  for (const fn of solo._listeners.get('click') || []) fn({ target: solo, stopPropagation() { }, preventDefault() { } });
});
