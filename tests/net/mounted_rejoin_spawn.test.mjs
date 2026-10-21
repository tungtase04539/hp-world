// node --import ./tests/net/register.mjs --test tests/net/mounted_rejoin_spawn.test.mjs
// NET-REJOIN-MOUNTED-FALSE-TELEPORT (mức 3, cờ cứng): một phiên MỚI (máy chủ khởi động lại) tới đúng lúc người chơi
// ĐANG CƯỠI xe. js/net/net.js applySpawn → G.place = js/main.js placePlayer. Bản cũ: placePlayer gọi forceDismount()
// TRƯỚC khi dời pState.pos; forceDismount → net.onDismount → stateNowAfterMount() thấy conn='live' (đặt trước
// applySpawn) và lastSentAt cũ → gửi STATE NGAY tại pState.pos = chỗ người lái CŨ, trong khi phiên máy chủ mới neo ở
// spawn → STATE đó là TELEPORT (cờ cứng → CORRECT ngay) hoặc SPEED, phá bất biến "người chơi ngay thật 0 CORRECT".
//
// Kiểm bằng mã THẬT:
//  - js/net/net.js: import thật, dựng DOM/Worker/fetch/localStorage giả tối thiểu (tests/net/loader.mjs + register.mjs).
//  - js/main.js: placePlayer + forceDismount được CẮT NGUYÊN VĂN từ js/main.js và chạy với pState giả (đúng nguồn thật).
//  - STATE bắt được ở worker giả → encodeState → decodeC2S (khứ hồi codec thật) → Validator THẬT của máy chủ
//    (server/src/game/validate.js) chấm. Validator reset ở spawn với bonus (đúng đường attach phiên mới của gateway.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register as registerModuleHooks } from 'node:module';
import { Validator } from '../../server/src/game/validate.js';
import { MCF } from '../../js/shared/move.js';
import { MODE } from '../../js/shared/constants.js';
import { C2S } from '../../js/shared/protocol.js';
import { Writer, encodeState, decodeC2S } from '../../js/shared/codec.js';

// 'three' → lib/three.module.js, js/world.js → bản giả (tests/net/loader.mjs). Chạy được CẢ khi có
// `--import ./tests/net/register.mjs` (đăng ký trước) LẪN khi chỉ `node --test` (tự đăng ký ở đây).
// Đăng ký hai lần vô hại: hook xếp chồng, cùng một loader.
try { registerModuleHooks('./loader.mjs', import.meta.url); } catch (e) { /* đã đăng ký qua --import */ }

// ---------------------------------------------------------------------------------------------------------------------
// console.warn của net.js ("[net] lỗi xử lý tin:") mà lọt ra = một biến cố không được xử lý; test phải thấy.
let netWarns = [];
let realWarn = console.warn;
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
// js/main.js: cắt NGUYÊN VĂN hai hàm cần kiểm (không nạp cả main.js: nó dựng cả thành phố + three)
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

// ---------------------------------------------------------------------------------------------------------------------
// Bộ dựng: net.js THẬT (createNet) + worker giả + main.js placePlayer/forceDismount THẬT
async function makeHarness() {
  netWarns = [];
  FakeWorker.instances.length = 0;

  globalThis.document = makeDocument();
  globalThis.localStorage = makeStorage({
    'hp3d.mp.v1': JSON.stringify({ 'http://test.local': { refreshToken: 'rt-1', account: { displayName: 'Tester', ageBand: '18+' } } }),
  });
  // fetch giả: refresh + join đều thành công → doJoin đưa conn tới 'connecting' rồi nhận WELCOME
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

  const { createNet } = await import('../../js/net/net.js');
  const net = createNet({
    cfg: { ws: 'ws://127.0.0.1:1/ws', http: 'http://127.0.0.1:1', origin: 'http://test.local', label: 'localhost', untrusted: false },
    ui: { toast() {}, banner() {}, isAnyModalOpen: () => false },
    i18n: { t: (k) => k, tf: (k) => k, onLangChange: () => {} },
    input: { input: { forward: 0, right: 0, run: false, isTouch: false }, releaseKeys() {}, onChatKey() {} },
    audioGesture() {},
    tier: 1,
  });
  assert.ok(net, 'createNet trả null (build ném lỗi) — xem console.warn');

  // bấm "Vào thành phố": goOnline() → ensureWorker() → doJoin() (fetch giả)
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
  // main.js placePlayer/forceDismount chạy nguyên văn với pState giả, net = API thật của net.js
  const mainFnsSrc = extractFn('forceDismount') + '\n' + extractFn('placePlayer') + '\nreturn { forceDismount, placePlayer };';
  const cam = { yaw: 0, snap: false };
  const main = new Function('pState', 'player', 'net', 'spawnY', 'cam', mainFnsSrc)(pState, player, net, () => 0, cam);

  const vehicles = [];
  // scene/camera giả: remote_avatars chỉ cần scene.add() lúc dựng; frame() (dùng camera) không chạy trong test này
  const scene = { add() {} };
  const camera = { position: vec(), lookAt() {}, updateMatrixWorld() {} };
  net.attach({ scene, world: null, camera, pState, player, vehicles, dayNight: null, surfaceY: () => 0, place: main.placePlayer, dismountNow: () => {} });
  net.onStart();
  assert.equal(net.conn, 'connecting', 'sau READY vẫn đang chờ WELCOME');

  const welcome = (spawn, resumed = false) => ({
    t: 'welcome', netId: 42, serverTime: performance.timeOrigin + performance.now(), tickHz: 20, snapHz: 10,
    dayEpoch: 0, dayLength: 1440, resumed, spawn: { x: spawn.x, z: spawn.z, yaw: spawn.yaw || 0 },
  });
  const statesSince = (mark) => worker.sent.slice(mark).filter((m) => m.t === 'state').map((m) => m.s);

  return { net, worker, doc, pState, player, main, welcome, statesSince };
}

async function waitFor(fn, ms, what) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return; await new Promise((r) => setTimeout(r, 5)); }
  assert.fail('hết thời gian chờ: ' + what);
}

// STATE bắt ở worker → khứ hồi codec THẬT → Validator THẬT của máy chủ chấm từ mốc spawn (bonus như phiên mới).
function assertServerAccepts(states, anchorX, anchorZ) {
  const v = new Validator();
  v.extraFlags = MCF.SKIP_SURFACE;
  v.reset(anchorX, anchorZ, MODE.WALK, performance.now(), true);
  for (let i = 0; i < states.length; i++) {
    const m = decodeC2S(encodeState(new Writer(2048), states[i]));
    assert.ok(m && !m.err, 'codec STATE lỗi: ' + JSON.stringify(m && m.err));
    assert.equal(m.op, C2S.STATE);
    const r = v.onState(m.clientMs, m.x, m.z, m.mode, performance.now(), true);
    assert.ok(r.accepted,
      `Validator từ chối STATE #${i} tại (${m.x.toFixed(2)}, ${m.z.toFixed(2)}) mode ${m.mode}: vi phạm ${r.violation}` +
      `${r.hard ? ' (cờ CỨNG)' : ''}, điểm ${v.points.toFixed(1)}`);
  }
}

const noNetErrors = () => assert.deepEqual(netWarns.filter((w) => w.includes('[lỗi') || w.includes('lỗi xử lý tin')), [], 'net.js bắt lỗi khi xử lý WELCOME: ' + netWarns.join(' | '));

// =====================================================================================================================
test('cưỡi xe (150,0) → máy chủ khởi động lại, WELCOME mới spawn (0,0): không STATE ở chỗ cũ, STATE đầu ở spawn, Validator nhận hết', async () => {
  const h = await makeHarness();
  const { net, worker, pState } = h;

  // phiên cũ: WELCOME đầu đặt ở (150,0)
  worker.deliver(h.welcome({ x: 150, z: 0, yaw: 0 }, false));
  assert.equal(net.conn, 'live');
  assert.deepEqual([pState.pos.x, pState.pos.z], [150, 0]);

  // người chơi đang cưỡi moto tại (150,0) khi máy chủ khởi động lại
  const moto = { type: 'motorbike', pos: vec(150, 0, 0), heading: 0, mounted: true, vel: 16 };
  pState.pos.set(150, 0, 0);
  pState.mounted = moto;
  const mark = worker.sent.length;

  // phiên MỚI (không resume) neo ở spawn (0,0): applySpawn → G.place → forceDismount
  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, false));
  assert.equal(net.conn, 'live');
  noNetErrors();
  assert.equal(pState.mounted, null, 'máy chủ đặt lại vị trí → phải xuống xe');
  assert.ok(Math.hypot(pState.pos.x, pState.pos.z) <= 1.5, `pState.pos phải ở spawn, đang (${pState.pos.x}, ${pState.pos.z})`);

  // KHÔNG được có STATE nào mang vị trí chỗ lái cũ trong lúc đặt người chơi
  const during = h.statesSince(mark);
  for (const s of during) assert.ok(Math.hypot(s.x - 150, s.z - 0) > 60, `STATE nhiễu tại chỗ cũ (${s.x}, ${s.z})`);

  // STATE thường của khung kế tiếp đi từ đúng spawn
  net.preFrame(1 / 60);
  const after = h.statesSince(mark);
  assert.ok(after.length >= 1, 'không có STATE nào sau WELCOME');
  assert.ok(Math.hypot(after[0].x - 0, after[0].z - 0) <= 1.5, `STATE đầu sau WELCOME ở (${after[0].x}, ${after[0].z})`);
  assertServerAccepts(after, 0, 0);
});

test('leo xe trước WELCOME ĐẦU TIÊN, chạy tới (0,140), WELCOME spawn (2,3): cùng bất biến', async () => {
  const h = await makeHarness();
  const { net, worker, pState } = h;

  // chưa có WELCOME nào; người chơi đã vào game (onStart) và cưỡi xe chạy tới (0,140)
  const moto = { type: 'motorbike', pos: vec(0, 0, 140), heading: Math.PI, mounted: true, vel: 16 };
  pState.pos.set(0, 0, 140);
  pState.mounted = moto;
  const mark = worker.sent.length;

  worker.deliver(h.welcome({ x: 2, z: 3, yaw: 0.5 }, false));
  noNetErrors();
  assert.equal(pState.mounted, null);
  assert.ok(Math.hypot(pState.pos.x - 2, pState.pos.z - 3) <= 1.5, `pState.pos đang (${pState.pos.x}, ${pState.pos.z})`);

  const during = h.statesSince(mark);
  for (const s of during) assert.ok(Math.hypot(s.x - 0, s.z - 140) > 60, `STATE nhiễu tại chỗ cũ (${s.x}, ${s.z})`);

  net.preFrame(1 / 60);
  const after = h.statesSince(mark);
  assert.ok(after.length >= 1);
  assert.ok(Math.hypot(after[0].x - 2, after[0].z - 3) <= 1.5, `STATE đầu ở (${after[0].x}, ${after[0].z})`);
  assertServerAccepts(after, 2, 3);
});

test('xuống xe BÌNH THƯỜNG (không do máy chủ đặt lại) vẫn gửi đúng 1 STATE ngay tại chỗ xuống', async () => {
  const h = await makeHarness();
  const { net, worker, pState } = h;

  worker.deliver(h.welcome({ x: 10, z: 0, yaw: 0 }, false));   // conn live, người chơi ở (10,0)
  const moto = { type: 'motorbike', pos: vec(10, 0, 0), heading: 0, mounted: true, vel: 0 };
  pState.pos.set(10, 0, 0);
  pState.mounted = moto;

  net.preFrame(1 / 60);                                        // STATE cuối (rider) tại (10,0)
  const baseline = h.statesSince(0).length;
  assert.ok(baseline >= 1);

  await new Promise((r) => setTimeout(r, 45));                 // ≥ MOUNT_STATE_GAP_MS (30 ms) kể từ STATE cuối
  pState.mounted = null;                                       // main.js dismount() đặt null trước, rồi báo net
  pState.pos.set(11.2, 0, 0.5);                                // chỗ xuống xe
  const mark = worker.sent.length;
  net.onDismount(moto);

  const st = h.statesSince(mark);
  assert.equal(st.length, 1, `xuống xe bình thường phải gửi ĐÚNG 1 STATE ngay, được ${st.length}`);
  assert.ok(Math.hypot(st[0].x - 11.2, st[0].z - 0.5) <= 0.05, `STATE ở (${st[0].x}, ${st[0].z})`);
});

test('WELCOME resumed khi đang cưỡi: KHÔNG dời vị trí, KHÔNG xuống xe', async () => {
  const h = await makeHarness();
  const { net, worker, pState } = h;

  worker.deliver(h.welcome({ x: 10, z: 0, yaw: 0 }, false));
  const moto = { type: 'motorbike', pos: vec(30, 0, 40), heading: 1, mounted: true, vel: 9 };
  pState.pos.set(30, 0, 40);
  pState.mounted = moto;
  const mark = worker.sent.length;

  worker.deliver(h.welcome({ x: 0, z: 0, yaw: 0 }, true));     // RESUME: không applySpawn
  noNetErrors();
  assert.equal(net.conn, 'live');
  assert.equal(pState.mounted, moto, 'RESUME không được xuống xe');
  assert.deepEqual([pState.pos.x, pState.pos.z], [30, 40], 'RESUME không được dời người chơi');
  assert.equal(h.statesSince(mark).length, 0, 'RESUME không được tự gửi STATE');
});
