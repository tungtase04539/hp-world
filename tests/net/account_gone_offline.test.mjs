// tests/net/account_gone_offline.test.mjs — Đợt 0 fix C-6: tài khoản bị chủ dự án xoá trong lúc người chơi NGOẠI TUYẾN.
//   node --test --test-concurrency=1 tests/net/account_gone_offline.test.mjs
// Trước khi sửa: lần mở trang sau nhận 401 từ /v1/auth/refresh → "phiên hết hạn — hãy nhập mã khôi phục" + mở ô mã,
// nhưng mã khôi phục đã bị xoá theo tài khoản → người chơi (thường là trẻ) không bao giờ biết tài khoản đã xoá.
// Sau khi sửa: có mốc localStorage hp3d.delRequested {accountId, at} (ghi lúc gửi yêu cầu xoá) → hiện hộp #mpGone
// (delGone), KHÔNG mở #mpRecBox, rồi xoá mốc.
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
globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/', reload() { } };
register('./loader.mjs', import.meta.url);
const { createNet } = await import('../../js/net/net.js');

const ORIGIN = 'http://test.local';
const STORE = 'hp3d.mp.v1';
const DEL_KEY = 'hp3d.delRequested';
const account = () => ({ id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Bé Na', ageBand: '14-15' });
const respond = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
const tick = () => new Promise((r) => setTimeout(r, 0));
async function waitFor(fn, ms = 2000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await tick(); }
  return false;
}

function setup({ marker = { accountId: 'acc-1', at: Date.now() }, refresh = 401 } = {}) {
  globalThis.document = makeDocument();
  const mem = new Map();
  globalThis.localStorage = makeStorage(mem);
  mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account() } }));
  if (marker) mem.set(DEL_KEY, JSON.stringify(marker));
  globalThis.fetch = async (url) => {
    const path = String(url).replace(ORIGIN, '');
    if (path === '/v1/auth/refresh') {
      if (refresh === 401) return respond(401, { error: 'unauthorized' });
      return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account() });
    }
    return respond(404, { error: 'not_found' });
  };
  const ui = { toast() { }, banner() { }, registerModal() { }, isAnyModalOpen() { return false; } };
  const net = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui, tier: 0, i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return { net, mem };
}

test('C-6: refresh 401 + có mốc yêu cầu xoá → hộp #mpGone (delGone), không mở ô mã khôi phục, xoá mốc', async () => {
  const { mem } = setup();
  const doc = globalThis.document;
  assert.ok(await waitFor(() => doc.getElementById('mpGone')), 'phải hiện hộp "tài khoản đã được xoá"');
  assert.ok(doc.getElementById('mpGone').textContent.includes(t('delGone')));
  assert.equal(doc.getElementById('mpRecBox').classList.contains('hidden'), true, 'KHÔNG được mở ô nhập mã khôi phục (mã đã bị xoá)');
  assert.notEqual(doc.getElementById('mpErr').textContent, t('mpErr_unauthorized'));
  assert.equal(mem.has(DEL_KEY), false, 'mốc chỉ báo một lần rồi xoá');
  const stored = JSON.parse(mem.get(STORE) || '{}');
  assert.equal(stored[ORIGIN], undefined, 'kho tài khoản trên máy đã hết hiệu lực (refresh 401 / forget)');
});

test('C-6: KHÔNG có mốc yêu cầu xoá → vẫn là "phiên hết hạn" như cũ (mở ô mã khôi phục)', async () => {
  const { mem } = setup({ marker: null });
  const doc = globalThis.document;
  assert.ok(await waitFor(() => !doc.getElementById('mpRecBox').classList.contains('hidden')), 'không có mốc thì mở ô mã khôi phục');
  assert.equal(doc.getElementById('mpGone'), null);
  assert.ok(doc.getElementById('mpErr').textContent.length > 0);
  assert.equal(mem.has(DEL_KEY), false);
});

test('C-6: mốc hỏng (thiếu/at không hợp lệ) coi như không có → vẫn luồng "phiên hết hạn" cũ', async () => {
  setup({ marker: { accountId: 'acc-1', at: 'garbage' } });
  const doc = globalThis.document;
  assert.ok(await waitFor(() => !doc.getElementById('mpRecBox').classList.contains('hidden')));
  assert.equal(doc.getElementById('mpGone'), null);
});
