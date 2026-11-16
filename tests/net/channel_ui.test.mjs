// tests/net/channel_ui.test.mjs — D2-8: dữ liệu nhãn kênh (thuần), thẻ "đang vãn", nút "Theo bạn" trong danh sách
// bạn, và phân phối EVENT 16 / FRIEND 6 + follow/backToMain của js/net/net.js.
//   node --import ./tests/net/register.mjs --test tests/net/channel_ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { emit } from '../../js/gamehooks.js';
import { t, tf, onLangChange } from '../../js/i18n.js';
import {
  ACTION, ACTION_RESULT, CAPS, CHANNEL_REASON, CLOSE, EVENT, FRIEND_KIND, WEATHER,
} from '../../js/shared/protocol.js';
import { channelView, friendChannelView, init as initChannel } from '../../js/ui/channel.js';

try { register('./loader.mjs', import.meta.url); } catch (e) { /* đã đăng ký */ }
const tick = () => new Promise((r) => setTimeout(r, 0));

// ---- hàm THUẦN ----
test('channelView: Kênh 1 không hiện nhãn; Kênh 2 có nhãn + toast OVERFLOW; DRAINING có thẻ', () => {
  const one = channelView({ id: 1, open: 1, reason: CHANNEL_REASON.JOIN });
  assert.equal(one.visible, false);
  assert.equal(one.label, '');
  assert.equal(one.toast, '');

  const two = channelView({ id: 2, open: 2, reason: CHANNEL_REASON.OVERFLOW });
  assert.equal(two.visible, true);
  assert.equal(two.id, 2);
  assert.equal(two.label, tf('chanLabel', { N: 2 }));
  assert.equal(two.overflow, true);
  assert.equal(two.toast, tf('chanOverflow', { N: 2 }));

  const drain = channelView({ id: 2, open: 3, reason: CHANNEL_REASON.DRAINING });
  assert.equal(drain.draining, true);
  assert.equal(drain.drainText, tf('chanDraining', { N: 2 }));
  assert.equal(drain.backLabel, t('chanBackMain'));

  // dữ liệu rác: không ném, coi như Kênh 1 (đóng — không hiện gì)
  for (const bad of [null, undefined, {}, { id: 0 }, { id: 'x' }, { id: -3, reason: 'x' }]) {
    const v = channelView(bad);
    assert.equal(v.id, 1);
    assert.equal(v.visible, false);
  }
});

test('friendChannelView: > 0 → nhãn Kênh N + nút Theo bạn; 0/không rõ → không hiện', () => {
  const v = friendChannelView(3);
  assert.deepEqual([v.show, v.channel, v.text, v.label], [true, 3, tf('chanFriendAt', { N: 3 }), t('chanFollow')]);
  for (const zero of [0, null, undefined, -1, 'x', NaN]) {
    const z = friendChannelView(zero);
    assert.equal(z.show, false);
    assert.equal(z.text, '');
  }
});

// ---- giao diện kênh trên DOM giả ----
const doc = makeDocument();
globalThis.document = doc;
const toasts = [], sysLines = [], log = { back: 0, follow: [] };
const handlers = new Map();
function on(ev, fn) {
  if (!handlers.has(ev)) handlers.set(ev, new Set());
  handlers.get(ev).add(fn);
  return () => { handlers.get(ev).delete(fn); };
}
const fire = (ev, p) => { for (const fn of [...(handlers.get(ev) || [])]) fn(p); };
const chatObj = {
  isOpen: true, playersOpen: false,
  system: (text, kind) => sysLines.push({ text, kind }),
  channels: () => [{ id: 'say' }], setChannels() { }, channel: () => 'say',
  onSend() { }, addMenuItem() { }, open() { }, hidePlayers() { }, relabel() { }, setBlocked() { }, showMenuFor() { },
};
const soc = {
  enabled: () => true,
  on,
  trust: () => ({ level: 0, caps: {} }),
  nameOf: (id) => (id === 11 ? 'Minh' : ''),
  follow: async (fno) => { log.follow.push(fno); return soc.followCode | 0; },
  backToMain: async () => { log.back++; return ACTION_RESULT.OK; },
  http: {
    friends: async () => ({ ok: true, max: 200, prefs: { showArea: false, showOnline: true, teaInvites: false },
      friends: [{ fno: 11, displayName: 'Minh', via: 'tea', since: '', online: true, area: null, dm: 'free' }] }),
    setPrefs: async () => ({ ok: true }), remove: async () => ({ ok: true }), block: async () => ({ ok: true }),
    makeCode: async () => ({ ok: true, code: 'AB12-CD34', expiresAt: new Date(Date.now() + 60000).toISOString() }),
    redeem: async () => ({ ok: false, error: 'friend_code_invalid' }),
  },
};
const ui = { toast: (m) => toasts.push(String(m)), registerModal: () => () => { }, isAnyModalOpen: () => false };
const ctx = { ui, net: { social: soc, chat: () => chatObj, ra: () => null } };
initChannel(ctx);

test('EVENT CHANNEL: Kênh 1 không dựng nhãn; Kênh 2 hiện nhãn + báo OVERFLOW; máy chủ cũ = không gì', () => {
  assert.equal(doc.getElementById('chanLabel'), null, 'chưa có EVENT 16 → không dựng gì');
  fire('channel', { id: 1, open: 1, reason: CHANNEL_REASON.JOIN });
  assert.equal(doc.getElementById('chanLabel'), null, 'Kênh 1 không hiện nhãn');
  assert.equal(toasts.length, 0, 'JOIN không toast');

  fire('channel', { id: 2, open: 2, reason: CHANNEL_REASON.OVERFLOW });
  const label = doc.getElementById('chanLabel');
  assert.ok(label, 'Kênh 2 phải có nhãn');
  assert.equal(label.textContent, tf('chanLabel', { N: 2 }));
  assert.equal(label.classList.contains('hidden'), false);
  assert.ok(toasts.includes(tf('chanOverflow', { N: 2 })), 'vào bằng OVERFLOW → toast');
  assert.ok(sysLines.some((l) => l.text === tf('chanOverflow', { N: 2 }) && l.kind === 'system'), 'và dòng hệ thống chat');
});

test('DRAINING: thẻ có nút "Về Kênh 1" (≥ 48 px trên CSS), bấm gửi backToMain rồi thẻ ẩn', async () => {
  fire('channel', { id: 2, open: 2, reason: CHANNEL_REASON.DRAINING });
  const card = doc.getElementById('chanCard');
  assert.ok(card, 'có thẻ đang vãn');
  assert.equal(card.classList.contains('hidden'), false);
  assert.ok(card.textContent.includes(tf('chanDraining', { N: 2 })));
  const btn = doc.getElementById('chanBackMain');
  assert.ok(btn, 'có nút Về Kênh 1');
  assert.equal(btn.textContent, t('chanBackMain'));
  btn.click();
  await tick();
  assert.equal(log.back, 1, 'gửi đúng backToMain');
  assert.equal(card.classList.contains('hidden'), true, 'OK → thẻ ẩn');
});

test('FOLLOW/MOVE: đổi kênh → toast chanMoved; nhãn ẩn khi về Kênh 1', () => {
  toasts.length = 0;
  fire('channel', { id: 3, open: 3, reason: CHANNEL_REASON.FOLLOW });
  assert.ok(toasts.includes(tf('chanMoved', { N: 3 })), 'FOLLOW OK → đã sang Kênh 3');
  fire('channel', { id: 1, open: 2, reason: CHANNEL_REASON.MOVE });
  assert.ok(toasts.includes(tf('chanMoved', { N: 1 })));
  const label = doc.getElementById('chanLabel');
  assert.equal(label.classList.contains('hidden'), true, 'Kênh 1 → ẩn nhãn');
});

// ---- danh sách bạn: nhãn "Kênh N" + nút "Theo bạn" ----
const pp = doc.createElement('div'); pp.id = 'playersPanel'; doc.body.appendChild(pp);
const ppList = doc.createElement('div'); ppList.id = 'ppList'; pp.appendChild(ppList);
const chatBox = doc.createElement('div'); chatBox.id = 'chatBox'; doc.body.appendChild(chatBox);
const chatForm = doc.createElement('form'); chatForm.id = 'chatForm'; chatBox.appendChild(chatForm);
const chatIn = doc.createElement('input'); chatIn.id = 'chatInput'; chatForm.appendChild(chatIn);

test('bạn ở kênh khác: dòng có "Kênh 2" + nút Theo bạn; DENIED → chanFollowDenied', async () => {
  const friendsUi = await import('../../js/ui/friends.js');
  friendsUi.init(ctx);
  emit('frame', 0.016);
  doc.getElementById('frTabFr').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(doc.getElementById('frList'));

  fire('friendChannel', { fno: 11, channel: 2 });
  const list = doc.getElementById('frList');
  assert.ok(list.textContent.includes(tf('chanFriendAt', { N: 2 })), 'nhãn Kênh 2 trên dòng bạn');
  const btn = doc.getElementById('frFollow11');
  assert.ok(btn, 'có nút "Theo bạn"');
  assert.equal(btn.textContent, t('chanFollow'));
  assert.ok(btn.className.includes('frBtn'), 'dùng .frBtn → CSS min-height 48 px');

  toasts.length = 0;
  soc.followCode = ACTION_RESULT.DENIED;
  btn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(log.follow, [11], 'gửi đúng fno');
  assert.ok(toasts.includes(t('chanFollowDenied')), 'DENIED → lời báo');

  // bạn về cùng kênh (0) → bỏ nhãn + nút
  fire('friendChannel', { fno: 11, channel: 0 });
  // dom_stub giữ idMap cả đời nên hỏi CÂY hiện tại, không hỏi idMap của phần tử đã bị innerHTML='' gỡ.
  assert.equal(list.querySelectorAll('.frChanBtn').length, 0);
  assert.equal(list.textContent.includes(tf('chanFriendAt', { N: 2 })), false);
});

// ---- js/net/net.js: CAPS 7, EVENT 16, FRIEND 6, follow/backToMain ----
let workers = [];
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; this.sent = []; workers.push(this); }
  postMessage(m) { this.sent.push(m); }
  terminate() { }
};
const { createNet } = await import('../../js/net/net.js');
const ORIGIN = 'http://test.local';
const STORE = 'hp3d.mp.v1';
const account = () => ({ id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Bé Na', ageBand: '18+' });
const respond = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
function setupNet() {
  globalThis.document = makeDocument();
  globalThis.localStorage = makeStorage(new Map());
  globalThis.localStorage.setItem(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account() } }));
  globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/', hash: '', reload() { } };
  globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
  workers = [];
  globalThis.fetch = async (url) => {
    const path = String(url).replace(ORIGIN, '');
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account() });
    if (path === '/v1/join') return respond(200, { ticket: 'tk-1', serverTime: Date.now(), spawnHint: { id: 'meet' } });
    return respond(404, { error: 'not_found' });
  };
  const ui2 = { toast() { }, notice() { }, registerModal() { }, isAnyModalOpen() { return false; } };
  const net = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui: ui2, tier: 0, i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return {
    net,
    click() {
      const title = globalThis.document.getElementById('titleScreen');
      const ev = { target: globalThis.document.getElementById('startBtn'), currentTarget: null, stopPropagation() { }, preventDefault() { } };
      for (const fn of title._listeners.get('click') || []) fn(ev);
    },
    sentBy: (pred) => workers[workers.length - 1].sent.filter(pred),
    feed: (m) => workers[workers.length - 1].onmessage({ data: m }),
  };
}
async function waitConnect() {
  for (let i = 0; i < 400 && !(workers.length && workers[workers.length - 1].sent.some((m) => m.t === 'connect')); i++) await tick();
  assert.ok(workers.length && workers[workers.length - 1].sent.some((m) => m.t === 'connect'), 'worker phải gửi connect');
}
function closeNets() {
  for (const w of workers) {
    try { w.onmessage({ data: { t: 'status', s: 'closed', code: CLOSE.KICKED } }); } catch (e) { }
    try { w.terminate(); } catch (e) { }
  }
}
const lastAction = (type) => {
  const w = workers[workers.length - 1];
  for (let i = w.sent.length - 1; i >= 0; i--) { const m = w.sent[i]; if (m.t === 'action' && m.type === type) return m; }
  return null;
};

test('net.js: CAPS = 7, EVENT 16 → channel, FRIEND 6 → friendChannel, follow/backToMain đúng mã', async () => {
  const N = setupNet();
  const got = { channel: null, friend: null, friendChannel: null, caps: null };
  N.net.social.on('channel', (p) => { got.channel = p; });
  N.net.social.on('friend', (p) => { got.friend = p; });
  N.net.social.on('friendChannel', (p) => { got.friendChannel = p; });
  N.net.social.on('enabled', (p) => { got.caps = p.caps; });
  N.click();
  await waitConnect();
  N.net.onStart();
  N.feed({ t: 'welcome', netId: 7, serverTime: Date.now(), dayEpoch: 0, dayLength: 1440,
    weather: { kind: WEATHER.RAIN }, spawn: { x: 0, z: 0, yaw: 0 }, resumed: false });
  const caps = lastAction(ACTION.CAPS);
  assert.ok(caps);
  // XE V2: + CAPS.RIDE (đổi hợp đồng có chủ ý)
  assert.equal(caps.arg, CAPS.SOCIAL1 | CAPS.SNAP2 | CAPS.CHANNELS | CAPS.RIDE | CAPS.SHUTTLE2, '§2.2 + XE V2: SOCIAL1|SNAP2|CHANNELS|RIDE|SHUTTLE2 = 87');
  N.feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [caps.reqId, ACTION_RESULT.OK] });
  // XE V2 (24/10/2026, chủ dự án): đổi hợp đồng CÓ CHỦ Ý — CAPS thêm bit RIDE (8)
  assert.equal(got.caps, CAPS.SOCIAL1 | CAPS.SNAP2 | CAPS.CHANNELS | CAPS.RIDE | CAPS.SHUTTLE2);

  N.feed({ t: 'event', type: EVENT.CHANNEL, args: [2, 3, CHANNEL_REASON.OVERFLOW] });
  assert.deepEqual(got.channel, { id: 2, open: 3, reason: CHANNEL_REASON.OVERFLOW });
  N.feed({ t: 'event', type: EVENT.FRIEND, args: [FRIEND_KIND.CHANNEL, 11, 2] });
  assert.deepEqual(got.friend, { kind: FRIEND_KIND.CHANNEL, fno: 11, arg: 2 }, 'vẫn giữ sự kiện friend chung');
  assert.deepEqual(got.friendChannel, { fno: 11, channel: 2 });

  const fp = N.net.social.follow(11);
  const fa = lastAction(ACTION.FOLLOW);
  assert.deepEqual([fa.target, fa.arg], [11, 0]);
  N.feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [fa.reqId, ACTION_RESULT.ALREADY] });
  assert.equal(await fp, ACTION_RESULT.ALREADY);

  const bp = N.net.social.backToMain();
  const ba = lastAction(ACTION.CHANNEL_MOVE);
  assert.equal(ba.arg, 1, 'chỉ về Kênh 1');
  N.feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [ba.reqId, ACTION_RESULT.OK] });
  assert.equal(await bp, ACTION_RESULT.OK);

  closeNets();
  // offline/đóng: trả mã khác OK NGAY, không treo
  assert.equal(await N.net.social.follow(11), ACTION_RESULT.DENIED);
  assert.equal(await N.net.social.backToMain(), ACTION_RESULT.DENIED);
});
