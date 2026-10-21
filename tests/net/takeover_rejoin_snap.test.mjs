// node --import ./tests/net/register.mjs --test tests/net/takeover_rejoin_snap.test.mjs
// NET-REJOIN-TAKEOVER-NO-FIRST-SAMPLE (mức 2): một lần vào lại thành phiên MỚI (không RESUME) nhưng là TAKEOVER của
// avatar còn sống/limbo. js/net/net.js applySpawn cũ giữ vị trí local khi lệch ≤ REJOIN_SNAP_M (12 m) — đúng cho spawn
// mới (máy chủ tặng bonus first-sample 15 m) nhưng SAI cho takeover: gateway.js reset(..., !e.inWorld) cho takeover
// bonus=false, neo ĐÚNG chỗ avatar đang sống, nên STATE đầu lệch vài mét vượt allowance 1 bước → SPEED liên tiếp
// (1+2+3 > 5 điểm) → CORRECT oan. WELCOME không có cờ phân biệt (codec.js) → client phải snap mọi lệch > ~0,5 m.
//
// Kiểm bằng mã THẬT:
//  - js/net/net.js: import thật, DOM/Worker/fetch/localStorage giả tối thiểu (tests/net/loader.mjs + register.mjs).
//  - js/main.js: placePlayer + forceDismount cắt NGUYÊN VĂN, chạy với pState giả.
//  - STATE bắt ở worker giả → encodeState → decodeC2S (codec thật) → Validator THẬT của máy chủ
//    (server/src/game/validate.js) reset với bonus=false (đúng đường takeover của gateway.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register as registerModuleHooks } from 'node:module';
import { Validator } from '../../server/src/game/validate.js';
import { MCF } from '../../js/shared/move.js';
import { MODE, REJOIN_SNAP_M } from '../../js/shared/constants.js';
import { C2S } from '../../js/shared/protocol.js';
import { Writer, encodeState, decodeC2S } from '../../js/shared/codec.js';

try { registerModuleHooks('./loader.mjs', import.meta.url); } catch (e) { /* đã đăng ký qua --import */ }

// console.warn của net.js mà lọt ra = biến cố không được xử lý; test phải thấy.
let netWarns = [];
console.warn = (...a) => { netWarns.push(a.map(String).join(' ')); };

// ---------------------------------------------------------------------------------------------------------------------
// DOM giả tối thiểu (đủ cho net.js + ui/chat.js + nametags canvas)
const ctx2d = new Proxy({}, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'measureText') return (s) => ({ width: String(s).length * 7, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 });
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
    return () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});

class FakeClassList {
  constructor() { this.s = new Set(); }
  add(...c) { for (const x of c) this.s.add(x); }
  remove(...c) { for (const x of c) this.s.delete(x); }
  contains(c) { return this.s.has(c); }
  toggle(c, force) {
    const on = force === undefined ? !this.s.has(c) : !!force;
    if (on) this.s.add(c); else this.s.delete(c);
    return on;
  }
}

class FakeEl {
  constructor(tag = 'div', id = '') {
    this.tagName = String(tag).toUpperCase();
    this.id = id;
    this.children = [];
    this.parentNode = null;
    this.style = {};
    this.dataset = {};
    this.attrs = {};
    this.listeners = {};
    this.classList = new FakeClassList();
    this.className = '';
    this.textContent = '';
    this.value = '';
    this.placeholder = '';
    this.title = '';
    this.type = '';
    this.disabled = false;
    this.width = 0;
    this.height = 0;
    this.scrollTop = 0;
    this.scrollHeight = 0;
    this._html = '';
    this._qs = new Map();
  }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); this.children.length = 0; }
  get firstChild() { return this.children[0] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get childElementCount() { return this.children.length; }
  get nextSibling() { const p = this.parentNode; if (!p) return null; const i = p.children.indexOf(this); return i >= 0 ? (p.children[i + 1] || null) : null; }
  appendChild(c) { if (c && c.parentNode) c.parentNode.removeChild(c); if (c) { c.parentNode = this; this.children.push(c); } return c; }
  insertBefore(c, ref) {
    if (c && c.parentNode) c.parentNode.removeChild(c);
    const i = ref ? this.children.indexOf(ref) : -1;
    if (i < 0) this.children.push(c); else this.children.splice(i, 0, c);
    if (c) c.parentNode = this;
    return c;
  }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); if (c) c.parentNode = null; return c; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  addEventListener(type, fn) { (this.listeners[type] || (this.listeners[type] = [])).push(fn); }
  removeEventListener(type, fn) { const a = this.listeners[type] || []; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
  querySelector(sel) { if (!this._qs.has(sel)) this._qs.set(sel, new FakeEl('div')); return this._qs.get(sel); }
  querySelectorAll() { return []; }
  contains() { return false; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  getContext() { return ctx2d; }
  focus() {}
  blur() {}
  _fire(type, ev) { for (const fn of (this.listeners[type] || []).slice()) fn(ev); }
}

function makeDocument() {
  const byId = new Map();
  const body = new FakeEl('body', 'body');
  const doc = {
    body,
    documentElement: new FakeEl('html'),
    createElement: (tag) => new FakeEl(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text) }),
    getElementById(id) {
      if (!byId.has(id)) { const el = new FakeEl('div', id); body.appendChild(el); byId.set(id, el); }
      return byId.get(id);
    },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
  };
  return doc;
}

function makeStorage(initial) {
  const m = new Map(Object.entries(initial || {}));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    clear: () => m.clear(),
  };
}

class FakeWorker {
  static instances = [];
  constructor(url, opts) { this.url = String(url); this.opts = opts; this.sent = []; this.onmessage = null; this.onerror = null; FakeWorker.instances.push(this); }
  postMessage(m) { this.sent.push(m); }
  terminate() {}
  deliver(data) { if (this.onmessage) this.onmessage({ data }); }
}

// ---------------------------------------------------------------------------------------------------------------------
const MAIN_SRC = fs.readFileSync(new URL('../../js/main.js', import.meta.url), 'utf8');
function extractFn(name) {
  const start = MAIN_SRC.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'không thấy function ' + name + ' trong js/main.js');
  let depth = 0, i = MAIN_SRC.indexOf('{', start);
  for (; i < MAIN_SRC.length; i++) {
    if (MAIN_SRC[i] === '{') depth++;
    else if (MAIN_SRC[i] === '}') { depth--; if (!depth) break; }
  }
  assert.equal(depth, 0, 'ngoặc không khớp trong ' + name);
  return MAIN_SRC.slice(start, i + 1);
}

function vec(x = 0, y = 0, z = 0) {
  return {
    x, y, z,
    set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; },
    copy(o) { this.x = o.x; this.y = o.y; this.z = o.z; return this; },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------------------------------
// net.js THẬT (createNet) + worker giả + main.js placePlayer/forceDismount THẬT
async function makeHarness() {
  netWarns = [];
  FakeWorker.instances.length = 0;

  globalThis.document = makeDocument();
  globalThis.localStorage = makeStorage({
    'hp3d.mp.v1': JSON.stringify({ 'http://test.local': { refreshToken: 'rt-1', account: { displayName: 'Tester', ageBand: '18+' } } }),
  });
  globalThis.fetch = async (url) => {
    const body = String(url).includes('/v1/auth/refresh')
      ? { accessToken: 'at-test', accessExpiresIn: 900, refreshToken: 'rt-2', account: { displayName: 'Tester', ageBand: '18+' } }
      : { ticket: 'ticket-test', spawnHint: null };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => body };
  };
  globalThis.Worker = FakeWorker;
  if (typeof globalThis.addEventListener !== 'function') globalThis.addEventListener = () => {};
  if (typeof globalThis.removeEventListener !== 'function') globalThis.removeEventListener = () => {};
  globalThis.window = globalThis;

  const toasts = [];
  const { createNet } = await import('../../js/net/net.js');
  const net = createNet({
    cfg: { ws: 'ws://127.0.0.1:1/ws', http: 'http://127.0.0.1:1', origin: 'http://test.local', label: 'localhost', untrusted: false },
    ui: { toast: (txt) => toasts.push(txt), banner() {}, isAnyModalOpen: () => false },
    i18n: { t: (k) => k, tf: (k) => k, onLangChange: () => {} },
    input: { input: { forward: 0, right: 0, run: false, isTouch: false }, releaseKeys() {}, onChatKey() {} },
    audioGesture() {},
    tier: 1,
  });
  assert.ok(net, 'createNet trả null (build ném lỗi) — xem console.warn');

  const doc = globalThis.document;
  const titleEl = doc.getElementById('titleScreen');
  const startBtn = doc.getElementById('startBtn');
  startBtn.closest = (sel) => (sel === '#startBtn' ? startBtn : null);
  titleEl._fire('click', { target: startBtn, preventDefault() {}, stopPropagation() {} });
  const worker = FakeWorker.instances[0];
  assert.ok(worker, 'chưa tạo worker');
  await waitFor(() => worker.sent.some((m) => m.t === 'connect'), 3000, 'worker nhận connect');

  const pState = { pos: vec(0, 0, 0), mounted: null, vy: 0, yaw: 0, onGround: true };
  const player = { group: { position: vec(), rotation: { set() {} } }, sit() {} };
  const mainFnsSrc = extractFn('forceDismount') + '\n' + extractFn('placePlayer') + '\nreturn { forceDismount, placePlayer };';
  const cam = { yaw: 0, snap: false };
  const main = new Function('pState', 'player', 'net', 'spawnY', 'cam', mainFnsSrc)(pState, player, net, () => 0, cam);

  // đếm số lần G.place được gọi (applySpawn) mà không đổi hành vi
  let placeN = 0;
  const place = (x, z, yaw) => { placeN++; main.placePlayer(x, z, yaw); };

  const vehicles = [];
  const scene = { add() {} };
  const camera = { position: vec(), lookAt() {}, updateMatrixWorld() {} };
  net.attach({ scene, world: null, camera, pState, player, vehicles, dayNight: null, surfaceY: () => 0, place, dismountNow: () => {} });
  net.onStart();
  assert.equal(net.conn, 'connecting', 'sau READY vẫn đang chờ WELCOME');

  const welcome = (spawn, resumed = false) => ({
    t: 'welcome', netId: 42, serverTime: performance.timeOrigin + performance.now(), tickHz: 20, snapHz: 10,
    dayEpoch: 0, dayLength: 1440, resumed, spawn: { x: spawn.x, z: spawn.z, yaw: spawn.yaw || 0 },
  });
  const statesSince = (mark) => worker.sent.slice(mark).filter((m) => m.t === 'state').map((m) => m.s);

  // Mỗi khung: main.js dời pState, rồi net.preFrame (gửi STATE 15 Hz khi đang đi). onState nhận STATE vừa gửi.
  async function step(frames, speed, onState) {
    for (let i = 0; i < frames; i++) {
      pState.pos.x += speed / 60;
      const mark = worker.sent.length;
      net.preFrame(1 / 60);
      for (const s of statesSince(mark)) if (onState) onState(s);
      await sleep(17);                      // thời gian THẬT để nextStateAt (15 Hz) tới hạn như trong game
    }
  }

  return { net, worker, doc, pState, player, main, welcome, statesSince, step, toasts, places: () => placeN };
}

async function waitFor(fn, ms, what) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return; await new Promise((r) => setTimeout(r, 5)); }
  assert.fail('hết thời gian chờ: ' + what);
}

// STATE → codec thật → Validator thật. anchorBonus=false = takeover (gateway.js reset(..., !e.inWorld)).
function makeValidator(anchorX, anchorZ, t0, bonus) {
  const v = new Validator();
  v.extraFlags = MCF.SKIP_SURFACE;
  v.reset(anchorX, anchorZ, MODE.WALK, t0, bonus);
  return v;
}

let fed = 0;
function feedState(v, s, label) {
  const m = decodeC2S(encodeState(new Writer(2048), s));
  assert.ok(m && !m.err, 'codec STATE lỗi: ' + JSON.stringify(m && m.err));
  assert.equal(m.op, C2S.STATE);
  // serverMs = lúc máy chủ nhận (ở đây: ngay sau khi client gửi, cùng đồng hồ performance.now)
  const r = v.onState(m.clientMs, m.x, m.z, m.mode, performance.now(), true);
  fed++;
  assert.ok(r.accepted,
    `${label} STATE #${fed - 1} bị từ chối tại (${m.x.toFixed(2)}, ${m.z.toFixed(2)}): vi phạm ${r.violation}` +
    `${r.hard ? ' (cờ CỨNG)' : ''}, điểm ${v.points.toFixed(1)}`);
  assert.equal(r.correct, 0, `${label} STATE #${fed - 1} sinh CORRECT (lý do ${r.correct})`);
  return r;
}

const noNetErrors = () => assert.deepEqual(netWarns.filter((w) => w.includes('[lỗi') || w.includes('lỗi xử lý tin')), [], 'net.js bắt lỗi khi xử lý WELCOME: ' + netWarns.join(' | '));

// =====================================================================================================================
test('TAKEOVER (bonus=false) sau khi client đi lệch 6 m: snap về anchor, STATE đầu được Validator nhận, không CORRECT', async () => {
  fed = 0;
  const h = await makeHarness();
  const { net, worker, pState } = h;

  // phiên cũ: WELCOME thường (spawn mới → bonus) đặt người chơi ở (0,0)
  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, false));
  assert.equal(net.conn, 'live');
  assert.deepEqual([pState.pos.x, pState.pos.z], [0, 0]);

  // RESUME bị từ chối/hết hạn → người chơi đi bộ 2 s trong "Khám phá" = lệch 6 m so với avatar còn limbo ở (0,0)
  await h.step(120, 3.0);
  assert.ok(Math.abs(pState.pos.x - 6) < 0.15, `phải đi được ~6 m, đang ${pState.pos.x.toFixed(2)}`);
  const driftX = pState.pos.x;
  assert.ok(driftX <= REJOIN_SNAP_M, 'kịch bản phải nằm trong cửa sổ giữ-chỗ-cũ cũ (≤ REJOIN_SNAP_M)');

  // TAKEOVER: WELCOME mới (không resume) neo đúng avatar đang sống (0,0); máy chủ reset bonus=false
  const t0 = performance.now();
  const mark = worker.sent.length;
  const placesBefore = h.places();
  const toastsBefore = h.toasts.length;      // 'mpJoined' của WELCOME đầu đã có sẵn
  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, false));
  noNetErrors();

  // LỖI CŨ: 6 m ≤ 12 m → giữ nguyên (6,0). ĐÚNG: snap vì lệch > REJOIN_KEEP_M (0,5 m).
  assert.ok(Math.hypot(pState.pos.x - 0, pState.pos.z - 0) <= 0.5,
    `takeover phải snap về anchor (0,0), đang (${pState.pos.x.toFixed(2)}, ${pState.pos.z.toFixed(2)})`);
  assert.equal(h.places() - placesBefore, 1, 'applySpawn phải gọi G.place đúng 1 lần');
  assert.deepEqual(h.toasts.slice(toastsBefore), [], 'lệch < REJOIN_SNAP_M: KHÔNG báo mpMoved (giữ như cũ)');

  // STATE đầu tiên sau takeover chấm bằng Validator THẬT với bonus=false (đúng takeover), rồi đi tiếp 10 khung
  const v = makeValidator(0, 0, t0, false);
  await h.step(10, 3.0, (s) => feedState(v, s, 'takeover'));
  assert.ok(fed >= 1, 'không có STATE nào sau WELCOME');
  assert.equal(v.points, 0, `takeover trung thực không được có điểm vi phạm (đang ${v.points})`);
});

test('takeover lệch 0,3 m (≤ 0,5 m): giữ nguyên chỗ cũ, không G.place, STATE đầu vẫn được nhận', async () => {
  fed = 0;
  const h = await makeHarness();
  const { net, worker, pState } = h;

  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, false));
  assert.equal(net.conn, 'live');

  pState.pos.set(0.3, 0, 0);                 // lệch không đáng kể
  const t0 = performance.now();
  const mark = worker.sent.length;
  const placesBefore = h.places();
  const toastsBefore = h.toasts.length;
  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, false));   // takeover cùng anchor
  noNetErrors();

  assert.deepEqual([pState.pos.x, pState.pos.z], [0.3, 0], 'lệch ≤ 0,5 m: không được giật người chơi');
  assert.equal(h.places(), placesBefore, 'lệch ≤ 0,5 m: không gọi G.place');
  assert.deepEqual(h.toasts.slice(toastsBefore), [], 'không toast');

  const v = makeValidator(0, 0, t0, false);
  net.preFrame(1 / 60);
  const after = h.statesSince(mark);
  assert.equal(after.length, 1, 'phải gửi đúng STATE đầu ngay');
  feedState(v, after[0], 'takeover-nhỏ');
});

test('takeover lệch > REJOIN_SNAP_M vẫn snap + báo mpMoved như cũ', async () => {
  const h = await makeHarness();
  const { net, worker, pState } = h;

  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, false));
  assert.equal(net.conn, 'live');

  pState.pos.set(20, 0, 0);
  const placesBefore = h.places();
  const toastsBefore = h.toasts.length;
  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, false));
  noNetErrors();

  assert.ok(Math.hypot(pState.pos.x, pState.pos.z) <= 0.5, `phải về anchor, đang (${pState.pos.x}, ${pState.pos.z})`);
  assert.equal(h.places() - placesBefore, 1);
  assert.deepEqual(h.toasts.slice(toastsBefore), ['mpMoved'], 'lệch > REJOIN_SNAP_M: vẫn báo "máy chủ đưa bạn về"');
});

test('WELCOME đầu tiên (chưa từng live) vẫn luôn đặt theo spawn máy chủ, không toast', async () => {
  const h = await makeHarness();
  const { net, worker, pState } = h;
  pState.pos.set(50, 0, 0);                  // nhân vật đã đi trước khi WELCOME đầu tới (loading)
  const placesBefore = h.places();

  worker.deliver(h.welcome({ x: 2, z: 3, yaw: 0.5 }, false));
  noNetErrors();
  assert.equal(net.conn, 'live');
  assert.ok(Math.hypot(pState.pos.x - 2, pState.pos.z - 3) <= 0.5, `phải ở spawn (2,3), đang (${pState.pos.x}, ${pState.pos.z})`);
  assert.equal(h.places() - placesBefore, 1, 'spawn đầu tiên vẫn luôn G.place');
  assert.ok(!h.toasts.includes('mpMoved'), 'spawn đầu tiên không toast mpMoved');
});
