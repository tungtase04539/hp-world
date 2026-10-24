// node --import ./tests/net/register.mjs --test tests/net/durtext.test.mjs — NET-PERMAMUTE-SHOWN-AS-DAYS:
// EVENT SANCTION gửi thời hạn trong arg i32; máy chủ kẹp "vĩnh viễn" 0xFFFFFFFF còn 0x7FFFFFFF
// (server/src/game/gateway.js:509 → shared/protocol.js:81,94), nên client phải coi 0x7FFFFFFF là vĩnh viễn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { durText, createNet } from '../../js/net/net.js';
import { t, tf, onLangChange } from '../../js/i18n.js';
import { EVENT, CHAT_CODE } from '../../js/shared/protocol.js';

test('durText: 0x7FFFFFFF (giá trị máy chủ kẹp cho "vĩnh viễn") → vĩnh viễn', () => {
  assert.equal(durText(0x7fffffff, t, tf), t('mpForever'));
});

test('durText: sentinel u32 0xFFFFFFFF và -1 (i32) vẫn là vĩnh viễn', () => {
  assert.equal(durText(0xffffffff, t, tf), t('mpForever'));
  assert.equal(durText(-1, t, tf), t('mpForever'));
});

test('EVENT SANCTION MUTE với 0x7FFFFFFF hiện "vĩnh viễn", không phải "24855 ngày"', () => {
  const txt = tf('chatMuted', { FOR: durText(0x7fffffff, t, tf) });
  assert.equal(txt, '🔇 Bạn bị khoá chat vĩnh viễn.');
  assert.ok(!/ngày/.test(txt), `phải không còn hiện số ngày: ${txt}`);
});

test('durText: thời hạn hữu hạn giữ nguyên cách hiển thị cũ', () => {
  assert.equal(durText(30, t, tf), tf('mpSec', { N: 30 }));
  assert.equal(durText(60, t, tf), tf('mpSec', { N: 60 }));
  assert.equal(durText(120, t, tf), tf('mpMin', { N: 2 }));
  assert.equal(durText(3600, t, tf), tf('mpMin', { N: 60 }));
  assert.equal(durText(7200, t, tf), tf('mpHour', { N: 2 }));
  assert.equal(durText(3 * 86400, t, tf), tf('mpDay', { N: 3 }));
});

test('durText: ngay dưới ngưỡng vĩnh viễn vẫn là thời hạn hữu hạn', () => {
  assert.notEqual(durText(0x7ffffffe, t, tf), t('mpForever'));
});

// ---- CHAT_REJECTED path: OWN-PERMAMUTE-CHATREJ ----------------------------------------------------------------------
// Nơi người chơi bị mute nhìn thấy thời hạn thường xuyên nhất là tin CHAT_REJECTED khi họ gửi chat. Máy chủ gửi
// retryAfterMs = Math.min(muteLeft, 0x7FFFFFFF) ms (server/src/chat/index.js, gateway.js); client cũ chia 1000 rồi so
// với ngưỡng vĩnh viễn nên 0x7FFFFFFF ms hiện "25 ngày". Dựng net + chat thật (DOM/worker tối thiểu) để test đúng đường
// xử lý EVENT, không chỉ hàm durText.
const ORIGIN = 'http://test.local';
// register.mjs đặt window = globalThis (Node không có addEventListener); chat.js cần window.addEventListener.
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
const workers = [];
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; this.posts = []; workers.push(this); }
  postMessage(m) { this.posts.push(m); }
  terminate() { this.terminated = true; }
};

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
  const title = new El('div'); title.id = 'titleScreen'; body.appendChild(title);
  const start = new El('button'); start.id = 'startBtn'; title.appendChild(start);
  const topRight = new El('div'); topRight.id = 'topRight'; body.appendChild(topRight);
  const moto = new El('button'); moto.id = 'btnMoto'; topRight.appendChild(moto);
  const hud = new El('div'); hud.id = 'hud'; body.appendChild(hud);
  return doc;
}
const respond = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  headers: { get: () => null },
});
function setupNet() {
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
  globalThis.fetch = async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: { displayName: 'An', ageBand: '18+' } });
    if (path === '/v1/join') return respond(200, { ticket: 'tk', spawnHint: { x: 0, z: 0, yaw: 0 }, serverTime: 0 });
    return respond(404, { error: 'not_found' });
  };
  const ui = { toasts: [], banners: [], toast() { }, banner() { }, registerModal() { }, isAnyModalOpen() { return false; } };
  const cfg = { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false };
  const net = createNet({
    cfg, ui, tier: 0,
    i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return { doc, net };
}
function clickStart(doc) {
  const title = doc.getElementById('titleScreen');
  const btn = doc.getElementById('startBtn');
  const ev = { target: btn, currentTarget: btn, stopPropagation() { }, preventDefault() { } };
  for (const fn of title._listeners.get('click') || []) fn(ev);
}
function clickSolo(doc) {
  const solo = doc.getElementById('mpSolo');
  if (solo) for (const fn of solo._listeners.get('click') || []) fn({ target: solo, stopPropagation() { }, preventDefault() { } });
}
const chatText = (doc) => {
  const log = doc.getElementById('chatLog');
  return log ? log.children.map((c) => c.textContent).join('\n') : '';
};
function withChat(fn) {
  const { doc, net } = setupNet();
  assert.ok(net, 'createNet phải dựng được trong môi trường giả');
  clickStart(doc);                 // mode online + worker
  net.onStart();                   // tạo khung chat (chưa cần thế giới)
  try { return fn(doc, net); } finally { clickSolo(doc); }
}

test('CHAT_REJECTED MUTED: retryAfterMs 0x7FFFFFFF hiện "vĩnh viễn", không phải "25 ngày"', () => {
  withChat((doc) => {
    const w = workers[0];
    assert.ok(w, 'phải có worker để nhận tin');
    w.onmessage({ data: { t: 'event', type: EVENT.CHAT_REJECTED, args: [CHAT_CODE.MUTED, 0x7fffffff] } });
    const txt = chatText(doc);
    assert.equal(txt, tf('chatRej_6', { FOR: ` (${t('mpForever')})` }));
    assert.ok(!/ngày/.test(txt), `không được hiện số ngày: ${txt}`);
  });
});

test('CHAT_REJECTED MUTED: sentinel i32 -1 (u32 0xFFFFFFFF) cũng là "vĩnh viễn"', () => {
  withChat((doc) => {
    workers[0].onmessage({ data: { t: 'event', type: EVENT.CHAT_REJECTED, args: [CHAT_CODE.MUTED, -1] } });
    assert.equal(chatText(doc), tf('chatRej_6', { FOR: ` (${t('mpForever')})` }));
  });
});

test('CHAT_REJECTED MUTED: thời hạn hữu hạn vẫn hiện số giây như cũ', () => {
  withChat((doc) => {
    workers[0].onmessage({ data: { t: 'event', type: EVENT.CHAT_REJECTED, args: [CHAT_CODE.MUTED, 45000] } });
    assert.equal(chatText(doc), tf('chatRej_6', { FOR: ` (${durText(45, t, tf)})` }));
  });
});
