// tests/net/never_live_stuck.test.mjs — NET-NEVER-LIVE-STUCK:
// Có vé nhưng WELCOME không bao giờ tới (worker 404 / script lỗi, /play bị chặn, sai URL ws, vòng AUTH: vé bị từ chối
// liên tiếp) → trước đây conn kẹt 'joining'/'connecting' MÃI: HUD "Đang kết nối…", không toast, không Khám phá, trong khi
// người chơi thực ra đang ở một mình. Vì enterExplore() chỉ được gọi khi conn === 'live' (js/net/net.js needTicket /
// onStatus) nên TRƯỚC WELCOME đầu tiên không nhánh nào đổi conn. Worker cũng không tự cứu được: watchdog
// NET-NO-PONG-WATCHDOG chỉ chạy khi phase 'live' (chưa WELCOME thì chưa có vòng PING).
//
// Fix được test ở đây: đồng hồ CONNECT_TIMEOUT_MS (15 s, tính từ lần ĐẦU của chuỗi chưa-live, KHÔNG reset theo lần thử)
// → enterExplore() ('lost' + pill "Khám phá · Đang nối lại…"), toast MỘT lần, tiếp tục thử lại với joinBackoff;
// worker.onerror (script 404) đi cùng đường.
//
//   node --import ./tests/net/register.mjs --test tests/net/never_live_stuck.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { t, tf, onLangChange } from '../../js/i18n.js';

// ---- đồng hồ: rút ngắn hẹn giờ để test không chờ 15 s thật -----------------------------------------------------------
const realSetTimeout = globalThis.setTimeout.bind(globalThis);
const realClearTimeout = globalThis.clearTimeout.bind(globalThis);
globalThis.setTimeout = (fn, ms, ...args) => {
  const d = Number(ms) || 0;
  const x = d >= 15000 ? 60 : (d >= 500 ? 25 : d);   // CONNECT_TIMEOUT_MS 15 s → 60 ms; joinBackoff 2–15 s → 25 ms
  return realSetTimeout(fn, x, ...args);
};
globalThis.clearTimeout = (id) => realClearTimeout(id);

// ---- worker giả: test không mở WS thật; `onPost` quyết định máy chủ "trả lời" thế nào ---------------------------------
const workers = [];
const post = (w, data) => { try { if (w && w.onmessage) w.onmessage({ data }); } catch (e) { } };
let onPost = null;
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; this.posts = []; this._handler = onPost; workers.push(this); }
  postMessage(m) { this.posts.push(m); if (this._handler) this._handler(m, this); }
  terminate() { this.terminated = true; }
};

const ORIGIN = 'http://test.local';
const MP_LOST = t('mpLost');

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
const tick = () => new Promise((r) => realSetTimeout(r, 0));
async function waitFor(fn, ms = 3000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await tick(); }
  return false;
}
const sleep = (ms) => new Promise((r) => realSetTimeout(r, ms));
const respond = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  headers: { get: () => null },
});
function setup(handler) {
  const doc = makeDocument();
  globalThis.document = doc;
  workers.length = 0;
  onPost = handler || null;

  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  // đã có tài khoản trên máy này → bấm "Vào thành phố" đi thẳng vào goOnline()/doJoin()
  mem.set('hp3d.mp.v1', JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: { displayName: 'An', ageBand: '18+' } } }));

  let joinCalls = 0;
  globalThis.fetch = async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: { displayName: 'An', ageBand: '18+' } });
    if (path === '/v1/join') {
      joinCalls++;
      return respond(200, { ticket: 'tk' + joinCalls, spawnHint: { x: 0, z: 0, yaw: 0 }, serverTime: 0 });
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
  return { doc, net, ui, workers, get joinCalls() { return joinCalls; } };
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
function welcomeMsg(netId = 7) {
  return {
    t: 'welcome', netId, serverTime: 0, tickHz: 20, snapHz: 10, dayEpoch: 0, dayLength: 1440,
    weather: {}, spawn: { x: 10, z: 20, yaw: 0 }, resumed: false,
  };
}
const lostToasts = (ui) => ui.toasts.filter((m) => m === MP_LOST).length;

// Mỗi test dọn bằng "Chơi một mình" trong finally: test ĐỎ (chưa sửa) không được để vòng thử lại chạy mãi.
async function withNet(handler, fn) {
  const env = setup(handler);
  assert.ok(env.net, 'createNet phải dựng được trong môi trường giả');
  clickStart(env.doc);
  try { return await fn(env); } finally { clickSolo(env.doc); }
}

// ---- tests ---------------------------------------------------------------------------------------------------------
test('vòng AUTH: vé có nhưng WELCOME không bao giờ tới → hết 15 s: conn lost, pill Khám phá, toast MỘT lần, vẫn thử lại', async () => {
  // worker nhận connect nhưng máy chủ từ chối liên tiếp: status wait + needTicket 'auth' (không bao giờ welcome)
  await withNet((m, w) => {
    if (m.t !== 'connect') return;
    setTimeout(() => {
      post(w, { t: 'status', s: 'wait', code: 4001 });
      post(w, { t: 'needTicket', reason: 'auth', backoffMs: 0 });
    }, 5);
  }, async (env) => {
    // Trước khi sửa: conn kẹt 'connecting'/'joining' mãi, không toast, pill vẫn "Đang kết nối…".
    assert.ok(await waitFor(() => env.net.conn === 'lost'), `đồng hồ WELCOME phải đưa conn sang 'lost'; đang là '${env.net.conn}'`);
    assert.ok(env.workers.length === 1, 'phải dùng worker');
    assert.ok(env.workers[0].posts.some((m) => m.t === 'connect'), 'đã gửi vé xuống worker (đang chờ WELCOME)');

    const pill = env.doc.getElementById('netStatus');
    assert.ok(pill, 'phải có pill trạng thái');
    assert.equal(pill.dataset.state, 'lost', 'pill phải ở trạng thái Khám phá/offline');
    assert.ok(pill.textContent.includes(t('mpStExplore')), `pill phải có "${t('mpStExplore')}", đang là "${pill.textContent}"`);
    assert.ok(pill.textContent.includes(t('mpStReconnect')), 'pill phải nói đang nối lại');

    assert.equal(lostToasts(env.ui), 1, 'toast mất kết nối phải hiện ĐÚNG MỘT lần');
    const before = env.joinCalls;
    await sleep(300);                                  // vài vòng đồng hồ/thử lại nữa
    assert.ok(env.joinCalls > before, 'phải tiếp tục thử lại (joinBackoff) sau khi báo Khám phá');
    assert.equal(lostToasts(env.ui), 1, 'các vòng sau không được toast lại');
  });
});

test('worker câm (socket treo, không close/không needTicket) → vẫn hết 15 s là Khám phá + thử lại', async () => {
  await withNet((m) => { /* connect rồi im lặng mãi: không status, không welcome */ }, async (env) => {
    assert.ok(await waitFor(() => env.net.conn === 'lost'), `phải tự thoát 'connecting'; đang là '${env.net.conn}'`);
    assert.equal(lostToasts(env.ui), 1, 'toast mất kết nối một lần');
    const before = env.joinCalls;
    assert.ok(await waitFor(() => env.joinCalls > before, 1500), 'phải xin vé mới để thử lại (joinBackoff)');
    const pill = env.doc.getElementById('netStatus');
    assert.equal(pill.dataset.state, 'lost');
  });
});

test('WELCOME bình thường trong 2 s: KHÔNG đổi gì (live, không toast mất kết nối)', async () => {
  await withNet((m, w) => {
    if (m.t !== 'connect') return;
    setTimeout(() => post(w, welcomeMsg()), 5);
  }, async (env) => {
    assert.ok(await waitFor(() => env.net.conn === 'live'), `WELCOME phải đưa conn sang 'live'; đang là '${env.net.conn}'`);
    const pill = env.doc.getElementById('netStatus');
    assert.equal(pill.dataset.state, 'on', 'pill phải "Trực tuyến"');
    assert.equal(lostToasts(env.ui), 0, 'không được báo mất kết nối khi vào được bình thường');
    assert.equal(env.joinCalls, 1, 'không được thử lại lần nữa');
    await sleep(200);                                  // qua mốc 15 s (đã rút ngắn) — đồng hồ phải đã bị huỷ
    assert.equal(env.net.conn, 'live', 'WELCOME rồi thì đồng hồ không được cắt kết nối');
    assert.equal(lostToasts(env.ui), 0);
  });
});

test('worker.onerror (script 404) trước WELCOME: Khám phá + toast MỘT lần dù lỗi lặp lại', async () => {
  await withNet((m) => { /* connect im lặng; lỗi worker do test bơm */ }, async (env) => {
    assert.ok(await waitFor(() => env.workers.length === 1 && env.workers[0].posts.some((m) => m.t === 'connect')), 'phải gửi vé xuống worker trước');
    const w = env.workers[0];

    w.onerror({ message: 'worker 404' });
    w.onerror({ message: 'worker 404 (lặp)' });
    assert.ok(await waitFor(() => env.net.conn === 'lost', 1500), `worker lỗi phải đưa conn sang 'lost'; đang là '${env.net.conn}'`);
    await sleep(300);                                  // thêm vài vòng đồng hồ/thử lại
    assert.equal(lostToasts(env.ui), 1, 'toast mất kết nối đúng một lần (kể cả onerror lặp + đồng hồ sau đó)');
    assert.equal(env.doc.getElementById('netStatus').dataset.state, 'lost');
  });
});

// WORKER-ONERROR-DEAD-FOREVER: worker chết lúc NẠP (chưa từng gửi tin nào) không được giữ lại — giữ thì mọi wpost đều
// câm và "vẫn thử lại" không bao giờ thành công. Lần thử kế phải dựng worker MỚI và gửi vé vào đó.
test('worker lỗi NẠP trước khi gửi tin nào → bị terminate/bỏ; lần thử kế dựng worker MỚI và nhận connect', async () => {
  await withNet((m) => { /* mọi worker đều im lặng; lỗi nạp do test bơm */ }, async (env) => {
    assert.ok(await waitFor(() => env.workers.length === 1 && env.workers[0].posts.some((m) => m.t === 'connect')), 'worker đầu phải nhận vé');
    const w1 = env.workers[0];

    w1.onerror({ message: 'worker 404' });             // script không nạp được → worker câm
    assert.equal(w1.terminated, true, 'worker chưa từng gửi tin phải bị terminate');
    assert.ok(await waitFor(() => env.workers.length === 2, 2000), 'lần thử kế phải dựng worker MỚI (thay vì dùng lại worker chết)');
    const w2 = env.workers[1];
    assert.notEqual(w2, w1);
    assert.ok(await waitFor(() => w2.posts.some((m) => m.t === 'connect'), 2000), 'worker mới phải nhận connect — retry mới có tác dụng');
  });
});

test('worker ĐÃ gửi tin rồi mới lỗi: KHÔNG bị terminate (giữ hành vi cũ cho worker đang sống)', async () => {
  await withNet((m, w) => {
    if (m.t !== 'connect') return;
    setTimeout(() => post(w, welcomeMsg()), 5);
  }, async (env) => {
    assert.ok(await waitFor(() => env.net.conn === 'live'), `phải live trước; đang là '${env.net.conn}'`);
    const w = env.workers[0];
    w.onerror({ message: 'worker lỗi sau khi đã sống' });
    await sleep(100);
    assert.notEqual(w.terminated, true, 'worker đã gửi tin (đang sống) không được terminate');
    assert.equal(env.workers.length, 1, 'không được dựng thêm worker khi worker cũ đã sống');
  });
});

test('worker lỗi nạp lặp lại: số worker dựng lại có trần (không sinh Worker mãi mãi)', async () => {
  let n = 0;
  await withNet((m, w) => {
    if (m.t !== 'connect') return;
    n++;
    if (n <= 20) setTimeout(() => w.onerror({ message: 'worker 404 lặp' }), 0);
  }, async (env) => {
    assert.ok(await waitFor(() => env.net.conn === 'lost', 1500), `phải chuyển Khám phá; đang là '${env.net.conn}'`);
    await sleep(500);                                  // đủ cho nhiều vòng thử lại (joinBackoff đã rút ngắn)
    assert.ok(env.workers.length <= 5, `chỉ được dựng lại có trần, đang có ${env.workers.length} worker`);
    assert.ok(env.workers.length >= 2, 'phải thử dựng lại ít nhất một lần');
  });
});
