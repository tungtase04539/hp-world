// tests/net/client_first_old_server.test.mjs — Đợt 0 fix C-1 (spec §0.4: triển khai CLIENT trước MÁY CHỦ).
//   node --test --test-concurrency=1 tests/net/client_first_old_server.test.mjs
// Máy chủ CŨ không gửi ageBand trong account JSON và không có POST /v1/account/age (404 {error:'not_found'}).
// Client mới KHÔNG được chặn tài khoản cũ ngoài thành phố:
//   1) tài khoản lưu trên máy KHÔNG có trường ageBand → bấm "Vào thành phố" vào thẳng (không hỏi, không gọi route tuổi);
//   2) refresh trả account ageBand:null (máy chủ mới) → hỏi một lần; setAgeBand trả 404 → coi là máy chủ cũ, VẪN vào.
// Trước khi sửa: `acc.ageBand == null` đúng cả khi thiếu trường → hỏi tuổi; 404 → setErr() rồi return → không join.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { t, tf, onLangChange } from '../../js/i18n.js';

globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage() { }
  terminate() { }
};
globalThis.document = makeDocument();
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/' };
register('./loader.mjs', import.meta.url);
const { createNet } = await import('../../js/net/net.js');

const ORIGIN = 'http://test.local';
const STORE = 'hp3d.mp.v1';
const AGE_GATE = 'hp3d.ageGate';
const tick = () => new Promise((r) => setTimeout(r, 0));
async function waitFor(fn, ms = 2000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await tick(); }
  return false;
}
const respond = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
// Tài khoản do client CŨ / máy chủ CŨ trả về: KHÔNG có trường ageBand.
const legacyAccount = () => ({ id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Bé Na' });
const nullBandAccount = () => ({ ...legacyAccount(), ageBand: null });

let mem;
function setup(opts = {}) {
  globalThis.document = makeDocument();
  mem = new Map();
  globalThis.localStorage = makeStorage(mem);
  const acc = opts.account;
  if (acc) mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: acc } }));
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ path, body });
    return opts.handle(path, body);
  };
  const ui = { toasts: [], banners: [], toast(msg, ms) { this.toasts.push({ msg, ms }); }, banner(msg, ms) { this.banners.push({ msg, ms }); }, registerModal() { }, isAnyModalOpen() { return false; } };
  const cfg = { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false };
  const net = createNet({
    cfg, ui, tier: 0, i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return { net, ui, calls };
}
function clickStart(doc) {
  const title = doc.getElementById('titleScreen');
  const btn = doc.getElementById('startBtn');
  const ev = { target: btn, currentTarget: btn, stopPropagation() { }, preventDefault() { } };
  for (const fn of title._listeners.get('click') || []) fn(ev);
}

test('C-1: tài khoản cũ KHÔNG có trường ageBand (máy chủ cũ) → vào thành phố ngay, không hỏi tuổi, không gọi route tuổi', async () => {
  const { net, calls } = setup({
    account: legacyAccount(),
    handle: (path) => {
      if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: legacyAccount() });
      if (path === '/v1/join') return respond(403, { error: 'banned' });   // chặn ngay để không hẹn nối lại
      return respond(404, { error: 'not_found' });
    },
  });
  assert.ok(net, 'createNet phải dựng được');
  clickStart(globalThis.document);
  assert.ok(await waitFor(() => calls.some((c) => c.path === '/v1/join')), 'phải xin vé /v1/join — KHÔNG được kẹt ở hộp khai tuổi');
  assert.equal(calls.filter((c) => c.path === '/v1/account/age').length, 0, 'không được gọi route tuổi khi máy chủ không gửi ageBand');
  assert.equal(globalThis.document.getElementById('mpAge'), null, 'không được hiện hộp khai tuổi');
  assert.equal(mem.get(AGE_GATE), undefined);
});

test('C-1: refresh trả ageBand:null (máy chủ mới) nhưng /v1/account/age trả 404 → coi là máy chủ cũ, vẫn vào thành phố', async () => {
  const { calls } = setup({
    account: nullBandAccount(),
    handle: (path) => {
      if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: nullBandAccount() });
      if (path === '/v1/account/age') return respond(404, { error: 'not_found' });   // máy chủ CŨ chưa có route
      if (path === '/v1/join') return respond(403, { error: 'banned' });
      return respond(404, { error: 'not_found' });
    },
  });
  const doc = globalThis.document;
  clickStart(doc);
  assert.ok(await waitFor(() => doc.getElementById('mpAge')), 'tài khoản có ageBand:null thì phải hỏi một lần');
  const b = doc.getElementById('mpAge').querySelectorAll('.mpAgeBtn').find((x) => x.dataset.band === '18+');
  assert.ok(b);
  b.click();
  assert.ok(await waitFor(() => calls.some((c) => c.path === '/v1/join')), 'setAgeBand 404 (máy chủ cũ) → phải vào thành phố');
  assert.equal(calls.filter((c) => c.path === '/v1/account/age').length, 1);
  assert.equal(doc.getElementById('mpAge'), null);
});
