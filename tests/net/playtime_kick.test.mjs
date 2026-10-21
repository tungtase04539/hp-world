// tests/net/playtime_kick.test.mjs — Đợt 0 fix C-2: KICK vì HẾT GIỜ CHƠI (reason 8) + đóng 4009.
//   node --test --test-concurrency=1 tests/net/playtime_kick.test.mjs
// Trước khi sửa: SYS KICK(8) hiện banner chung mpSys_kick ("… Chuyển sang chơi một mình") trái với ptOver và
// KHÔNG mở hộp phủ nếu OVER chưa tới; "Đã hiểu" chỉ gỡ hộp nên trẻ chơi tiếp trong thế giới 3D.
// Sau khi sửa (DECISIONS C-2): KICK 8 và đóng 4009 sau OVER chỉ hiện/giữ hộp #mpOver; "Đã hiểu" gọi location.reload().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { t, tf, onLangChange } from '../../js/i18n.js';
import { SYS, CLOSE, KICK_REASON } from '../../js/shared/protocol.js';

let workers = [];
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; workers.push(this); }
  postMessage() { }
  terminate() { }
};
globalThis.document = makeDocument();
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
let reloads = 0;
globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/', reload() { reloads++; } };
register('./loader.mjs', import.meta.url);
const { createNet } = await import('../../js/net/net.js');

const ORIGIN = 'http://test.local';
const STORE = 'hp3d.mp.v1';
const account = () => ({ id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Bé Na', ageBand: '18+' });
const respond = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
const tick = () => new Promise((r) => setTimeout(r, 0));
async function waitFor(fn, ms = 2000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await tick(); }
  return false;
}

function setup() {
  globalThis.document = makeDocument();
  globalThis.localStorage = makeStorage(new Map());
  globalThis.localStorage.setItem(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account() } }));
  workers = [];
  globalThis.fetch = async (url) => {
    const path = String(url).replace(ORIGIN, '');
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account() });
    if (path === '/v1/join') return respond(200, { ticket: 'tk-1', serverTime: Date.now(), spawnHint: null });
    return respond(404, { error: 'not_found' });
  };
  const ui = { banners: [], toasts: [], banner(msg, ms) { this.banners.push({ msg, ms }); }, toast(msg, ms) { this.toasts.push({ msg, ms }); }, registerModal() { }, isAnyModalOpen() { return false; } };
  const net = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui, tier: 0, i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return { net, ui };
}
function clickStart(doc) {
  const title = doc.getElementById('titleScreen');
  const btn = doc.getElementById('startBtn');
  const ev = { target: btn, currentTarget: btn, stopPropagation() { }, preventDefault() { } };
  for (const fn of title._listeners.get('click') || []) fn(ev);
}
const feed = async (msg) => {
  assert.ok(await waitFor(() => workers.length > 0), 'worker phải được dựng sau khi xin được vé');
  workers[workers.length - 1].onmessage({ data: msg });
};

test('C-2: SYS KICK(8) KHÔNG hiện banner "bị mời ra khỏi máy chủ", mở hộp #mpOver; đóng 4009 giữ hộp', async () => {
  const { net, ui } = setup();
  const doc = globalThis.document;
  clickStart(doc);
  await feed({ t: 'system', code: SYS.KICK, arg: KICK_REASON.PLAYTIME });
  assert.equal(ui.banners.length, 0, 'không được hiện banner mpSys_kick khi hết giờ chơi');
  const ov = doc.getElementById('mpOver');
  assert.ok(ov, 'phải mở hộp phủ hết giờ chơi');
  assert.ok(ov.textContent.includes(t('ptOver')));
  // Đóng 4009 theo sau KICK 8: hộp vẫn phủ màn hình, không có banner chung nào.
  workers[workers.length - 1].onmessage({ data: { t: 'status', s: 'closed', code: CLOSE.KICKED } });
  assert.equal(net.conn, 'closed');
  assert.ok(doc.getElementById('mpOver'), 'đóng 4009 sau OVER không được gỡ hộp');
  assert.equal(ui.banners.length, 0);
});

test('C-2: "Đã hiểu" gọi location.reload() (màn đầu trở lại, "Chơi một mình" bị khoá bởi hp3d.playtimeOver)', async () => {
  const { net } = setup();
  const doc = globalThis.document;
  net.qa.playtimeEvent(3, 60, 60, 120);   // OVER như máy chủ gửi
  const ok = doc.getElementById('mpOver').querySelector('.mpOk');
  const before = reloads;
  ok.click();
  assert.equal(reloads, before + 1, '"Đã hiểu" phải tải lại trang');
  assert.ok(doc.getElementById('mpOver'), 'hộp còn tới khi trang nạp lại');
});

test('C-2: đóng 4009 ngay sau OVER (SYS KICK 8 không tới) vẫn phải có hộp phủ #mpOver', async () => {
  const { net } = setup();
  clickStart(globalThis.document);
  await feed({ t: 'stats' });   // chỉ để chắc worker đã được dựng
  net.qa.playtimeEvent(3, 60, 60, 120);
  workers[workers.length - 1].onmessage({ data: { t: 'status', s: 'closed', code: CLOSE.KICKED } });
  assert.ok(globalThis.document.getElementById('mpOver'), 'đóng 4009 sau OVER phải giữ hộp phủ hết giờ');
});

test('C-2: KICK vì lý do KHÁC vẫn giữ banner chung như cũ', async () => {
  const { ui } = setup();
  clickStart(globalThis.document);
  await feed({ t: 'system', code: SYS.KICK, arg: KICK_REASON.ADMIN });
  assert.equal(ui.banners.length, 1, 'KICK thường vẫn phải báo');
  assert.ok(ui.banners[0].msg.includes(t('mpKick_1')));
  assert.equal(globalThis.document.getElementById('mpOver'), null);
});
