// tests/net/social_client.test.mjs — D1-13: lớp HTTP xã hội + parseInvite/shareUrl + session.join({meet, place}) +
// bắt tay CAPS/phân phối EVENT 10–15/kênh 3/4/5 của js/net/net.js (§2.10).
//   node --import ./tests/net/register.mjs --test tests/net/social_client.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { parseInvite, shareUrl, createSocial, normalizeMeetCode } from '../../js/net/social.js';
import { createSession } from '../../js/net/session.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { t, tf, onLangChange } from '../../js/i18n.js';
import {
  ACTION, ACTION_RESULT, EVENT, CHANNEL, CAPS, WEATHER, TRUST_CAP_BIT, CLOSE,
} from '../../js/shared/protocol.js';

// Nạp js/net/net.js trong node: 'three' → lib/, js/world.js → bản giả (đăng ký sớm; --import của register.mjs
// cũng đăng ký cùng loader — đăng ký hai lần vô hại).
try { register('./loader.mjs', import.meta.url); } catch (e) { /* đã đăng ký */ }

const tick = () => new Promise((r) => setTimeout(r, 0));
async function waitFor(fn, ms = 2000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await tick(); }
  return false;
}

// ---------------------------------------------------------------------------------------------------------------
// parseInvite / shareUrl (hàm thuần)
test('parseInvite: #meet → mã Crockford 10 ký tự (bỏ gạch/khoảng, in hoa)', () => {
  assert.deepEqual(parseInvite('#meet=abcd-2345-xy'), { meet: 'ABCD2345XY' });
  assert.deepEqual(parseInvite('#meet=ABCD 2345 XY'), { meet: 'ABCD2345XY' });
  assert.equal(parseInvite('#meet=ABC'), null, 'thiếu ký tự → null');
  assert.equal(parseInvite('#meet=ABCD2345IY'), null, 'I không có trong Crockford');
  assert.equal(parseInvite('meet=ABCD2345XY'), null, 'chỉ nhận location.hash (bắt đầu bằng #)');
  assert.equal(parseInvite('#meet=ABCD2345XY&khu=opera'), null, 'thêm tham số → null');
});

test('parseInvite: #khu chỉ nhận id có trong SPAWNS; hash khác → null', () => {
  const id = SPAWNS[0].id;
  assert.deepEqual(parseInvite('#khu=' + id.toUpperCase()), { khu: id });
  assert.equal(parseInvite('#khu=nowhere'), null);
  assert.equal(parseInvite('#meet='), null);
  assert.equal(parseInvite('#foo=1'), null);
  assert.equal(parseInvite(''), null);
  assert.equal(parseInvite(null), null);
});

test('shareUrl: bỏ hash cũ, giữ query, gắn #meet=', () => {
  assert.equal(shareUrl('https://hp.test/play?x=1#old', 'ABCD2345XY'), 'https://hp.test/play?x=1#meet=ABCD2345XY');
  assert.equal(shareUrl('https://hp.test/', 'AB-CD'), 'https://hp.test/#meet=AB-CD');
  assert.equal(normalizeMeetCode('ab-cd 23 45 xy'), 'ABCD2345XY');
});

// ---------------------------------------------------------------------------------------------------------------
// createSocial với fetch giả
function fakeNet(handler) {
  const calls = [];
  const http = async (url, init) => {
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: (init && init.method) || 'GET', headers: (init && init.headers) || {}, body });
    const out = handler(url, init);
    return { ok: out.status >= 200 && out.status < 300, status: out.status, json: async () => out.body || {} };
  };
  return { calls, http };
}

test('createSocial: gắn Bearer, đường dẫn + thân JSON của bạn bè/chặn/prefs/xác nhận', async () => {
  const { calls, http } = fakeNet((url) => {
    if (url === '/v1/friends') return { status: 200, body: { friends: [{ fno: 3 }], max: 200 } };
    if (url === '/v1/friends/code') return { status: 403, body: { error: 'friend_denied' } };
    if (url === '/v1/friends/redeem') return { status: 409, body: { error: 'friend_confirm', adult: true } };
    return { status: 200, body: { ok: true } };
  });
  const s = createSocial({ http, getAccess: async () => 'at-1' });
  const f = await s.friends();
  assert.equal(f.ok, true);
  assert.equal(f.max, 200);
  assert.equal(calls[0].url, '/v1/friends');
  assert.equal(calls[0].headers.authorization, 'Bearer at-1');

  const c = await s.makeCode();
  assert.equal(c.ok, false);
  assert.equal(c.error, 'friend_denied');

  const r = await s.redeem(' abcd-2345 ', { confirm: true });
  assert.equal(r.error, 'friend_confirm');
  assert.equal(r.adult, true);
  assert.deepEqual(calls[2].body, { code: 'abcd-2345', confirm: true });

  await s.setPrefs({ showOnline: false, teaInvites: true });
  assert.deepEqual(calls[3].body, { showOnline: false, teaInvites: true }, 'chỉ gửi trường có mặt');
  await s.setShowArea(true);
  assert.deepEqual(calls[4].body, { showArea: true });
  await s.block(7);
  assert.deepEqual(calls[5].body, { fno: 7 });
});

test('createSocial: link hẹn — tạo/kê khai/huỷ, resolve KHÔNG gửi token', async () => {
  const { calls, http } = fakeNet((url) => {
    if (url === '/v1/meet') return { status: 200, body: { code: 'ABCD2345XY', kind: 'area', place: { id: 'tambac' } } };
    if (url === '/v1/meet/mine') return { status: 200, body: { links: [{ id: 'x' }] } };
    if (url === '/v1/meet/ABCD2345XY') return { status: 200, body: { kind: 'area' } };
    return { status: 200, body: { ok: true } };
  });
  const s = createSocial({ http, getAccess: async () => 'at-1' });
  const m = await s.meetCreate({ place: 'tambac' });
  assert.equal(m.ok, true);
  assert.deepEqual(calls[0].body, { place: 'tambac' });
  await s.meetCreate();
  assert.deepEqual(calls[1].body, {}, 'không chọn khu → không gửi trường place');
  await s.meetMine();
  assert.equal(calls[2].url, '/v1/meet/mine');
  await s.meetResolve('ABCD2345XY');
  assert.equal(calls[3].url, '/v1/meet/ABCD2345XY');
  assert.equal(calls[3].headers.authorization, undefined, 'resolve không được gửi token');
  await s.meetRevoke('id-1');
  assert.deepEqual(calls[4].body, { id: 'id-1' });
});

test('createSocial: lỗi mạng/không có token KHÔNG ném', async () => {
  const s = createSocial({ http: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); }, getAccess: async () => 'at' });
  const r = await s.friends();
  assert.equal(r.ok, false);
  assert.equal(r.error, 'timeout');
  const noTok = createSocial({ http: async () => { throw new Error('không được gọi'); }, getAccess: async () => null });
  const u = await noTok.friends();
  assert.equal(u.ok, false);
  assert.equal(u.error, 'unauthorized');
});

// ---------------------------------------------------------------------------------------------------------------
// session.join({meet, place}) + accessToken()
test('session.join gửi meet/place khi có; accessToken trả token còn hạn', async () => {
  const ORIGIN = 'https://hp.test';
  const mem = new Map();
  globalThis.localStorage = makeStorage(mem);
  mem.set('hp3d.mp.v1', JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: { id: 'a1', displayName: 'Bé Na' } } }));
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ path, body });
    if (path === '/v1/auth/refresh') return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: { id: 'a1' } }) };
    if (path === '/v1/join') return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ticket: 'tk', spawnHint: { id: 'meet' } }) };
    return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({ error: 'not_found' }) };
  };
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  assert.equal(await s.accessToken(), 'at1');
  const r = await s.join(0, { meet: 'ABCD2345XY', place: 'tambac' });
  assert.equal(r.ok, true);
  const j = calls.find((c) => c.path === '/v1/join');
  assert.equal(j.body.meet, 'ABCD2345XY');
  assert.equal(j.body.place, 'tambac');
  await s.join(0);
  const j2 = calls.filter((c) => c.path === '/v1/join')[1];
  assert.equal('meet' in j2.body, false);
  assert.equal('place' in j2.body, false);
});

// ---------------------------------------------------------------------------------------------------------------
// net.js: CAPS + phân phối sự kiện (Worker/fetch/DOM giả)
let workers = [];
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; this.sent = []; workers.push(this); }
  postMessage(m) { this.sent.push(m); }
  terminate() { }
};
globalThis.document = makeDocument();
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/', hash: '', reload() { } };

const { createNet } = await import('../../js/net/net.js');

const ORIGIN = 'http://test.local';
const STORE = 'hp3d.mp.v1';
const account = () => ({ id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Bé Na', ageBand: '18+' });
const respond = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });

function setupNet(hash = '') {
  globalThis.document = makeDocument();
  globalThis.localStorage = makeStorage(new Map());
  globalThis.localStorage.setItem(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account() } }));
  globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/', hash, reload() { } };
  workers = [];
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ path, body });
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account() });
    if (path === '/v1/join') return respond(200, { ticket: 'tk-1', serverTime: Date.now(), spawnHint: { id: 'meet' } });
    return respond(404, { error: 'not_found' });
  };
  const ui = { banners: [], toasts: [], notice(msg, ms) { this.banners.push({ msg, ms }); }, toast(msg, ms) { this.toasts.push({ msg, ms }); }, registerModal() { }, isAnyModalOpen() { return false; } };
  const net = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui, tier: 0, i18n: { t, tf, onLangChange },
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
const feed = (msg) => workers[workers.length - 1].onmessage({ data: msg });
// Chờ join xong + worker đã gửi 'connect' (WELCOME chỉ tới SAU đó ở đời thật; feed sớm sẽ đua với doJoin).
async function waitConnect() {
  assert.ok(await waitFor(() => workers.length > 0 && workers[workers.length - 1].sent.some((m) => m.t === 'connect')), 'worker phải gửi connect');
}
// Đóng mọi net của bài test: hết hạn WELCOME 15 s tự hẹn lại mãi → tiến trình test không thoát nếu không đóng.
function closeNets() {
  for (const w of workers) {
    try { w.onmessage({ data: { t: 'status', s: 'closed', code: CLOSE.KICKED } }); } catch (e) { }
    try { w.terminate(); } catch (e) { }
  }
}
const lastAction = (type) => {
  const w = workers[workers.length - 1];
  for (let i = w.sent.length - 1; i >= 0; i--) { const m = w.sent[i]; if (m.t === 'action' && (type === undefined || m.type === type)) return m; }
  return null;
};
const welcome = (resumed) => ({
  t: 'welcome', netId: 7, serverTime: Date.now(), dayEpoch: 0, dayLength: 1440,
  weather: { kind: WEATHER.RAIN }, spawn: { x: 0, z: 0, yaw: 0 }, resumed: !!resumed,
});

test('D1-13: CAPS sau READY + sau RESUMED; OK mở xã hội; join mang meet; sự kiện 10–15 và kênh 3/4/5', async () => {
  const { net, calls } = setupNet('#meet=abcd-2345-xy');
  assert.equal(net.social.invite().meet, 'ABCD2345XY');
  const got = { enabled: 0, joined: null, trust: null, emotes: [], look: null, dm: [], bench: [], tea: null, friend: null, benchEv: null };
  net.social.on('enabled', () => got.enabled++);
  net.social.on('joined', (p) => { got.joined = p; });
  net.social.on('trust', (p) => { got.trust = p; });
  net.social.on('emote', (p) => got.emotes.push(p));
  net.social.on('look', (p) => { got.look = p; });
  net.social.on('dm', (p) => got.dm.push(p));
  net.social.on('benchChat', (p) => got.bench.push(p));
  net.social.on('tea', (p) => { got.tea = p; });
  net.social.on('friend', (p) => { got.friend = p; });

  clickStart(globalThis.document);
  assert.ok(await waitFor(() => calls.some((c) => c.path === '/v1/join')), 'phải xin vé');
  await waitConnect();
  assert.equal(calls.find((c) => c.path === '/v1/join').body.meet, 'ABCD2345XY');
  assert.deepEqual(got.joined, { spawnHint: { id: 'meet' } });

  net.onStart();                                  // READY; chưa live nên CAPS chờ WELCOME
  assert.equal(lastAction(ACTION.CAPS), null);
  feed(welcome(false));
  const caps = lastAction(ACTION.CAPS);
  assert.ok(caps, 'sau READY + WELCOME phải gửi CAPS');
  // Đợt 2 §2.2: client mới nói đủ 3 bit (SOCIAL1|SNAP2|CHANNELS = 7); máy chủ Đợt 1 vẫn trả OK và bỏ qua bit lạ.
  // XE V2 (24/10/2026, chủ dự án): đổi hợp đồng CÓ CHỦ Ý — CAPS thêm bit RIDE
  assert.equal(caps.arg, CAPS.SOCIAL1 | CAPS.SNAP2 | CAPS.CHANNELS | CAPS.RIDE | CAPS.SHUTTLE2);
  const sentNow = workers[workers.length - 1].sent;
  const rIdx = sentNow.findIndex((m) => m.t === 'ready');
  const cIdx = sentNow.findIndex((m) => m.t === 'action' && m.type === ACTION.CAPS);
  assert.ok(rIdx >= 0 && cIdx > rIdx, 'CAPS phải gửi SAU READY');
  assert.equal(net.social.enabled(), false);
  feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [caps.reqId, ACTION_RESULT.OK] });
  assert.equal(net.social.enabled(), true);
  assert.equal(got.enabled, 1);
  assert.equal(net.social.myNetId(), 7);
  assert.equal(net.social.wetness(), 1, 'RAIN = ướt 1');

  // EVENT 10–15
  feed({ t: 'event', type: EVENT.EMOTE, args: [9, 3] });
  assert.deepEqual(got.emotes[0], { netId: 9, id: 3 });
  feed({ t: 'event', type: EVENT.LOOK, args: [9, 0x04030201, 0x08070605] });
  assert.deepEqual([...got.look.bytes], [1, 2, 3, 4, 5, 6, 7, 8]);
  feed({ t: 'event', type: EVENT.TRUST, args: [1, -1, 0, 30, 60, 3, TRUST_CAP_BIT.FREE_SAY | TRUST_CAP_BIT.FREE_BENCH | TRUST_CAP_BIT.READ_FREE] });
  assert.equal(got.trust.level, 1);
  assert.equal(got.trust.nextLevel, null);
  assert.equal(got.trust.caps.freeSay, true);
  assert.equal(got.trust.caps.freeBench, true);
  assert.equal(got.trust.caps.readFree, true);
  assert.equal(got.trust.caps.dm, false);
  assert.equal(net.social.trust().level, 1);
  feed({ t: 'event', type: EVENT.TEA, args: [1, 9, 42] });
  assert.deepEqual(got.tea, { kind: 1, netId: 9, inviteId: 42 });
  feed({ t: 'event', type: EVENT.FRIEND, args: [1, 3, 0] });
  assert.deepEqual(got.friend, { kind: 1, fno: 3, arg: 0 });
  net.social.on('bench', (p) => { got.benchEv = p; });
  feed({ t: 'event', type: EVENT.BENCH, args: [1, 3, 1, 1, 0] });
  assert.deepEqual(got.benchEv, { kind: 1, benchIdx: 2, seat: 1, freeHere: true, netId: 0 });

  // S2C CHAT kênh 3/4/5
  feed({ t: 'chat', from: 3, channel: CHANNEL.DM, msgRef: 11, text: 'chào' });
  feed({ t: 'chat', from: 3, channel: CHANNEL.DM_SELF, msgRef: 12, text: 'chào' });
  feed({ t: 'chat', from: 9, channel: CHANNEL.BENCH, msgRef: 13, text: 'ê' });
  assert.deepEqual(got.dm[0], { fno: 3, text: 'chào', msgRef: 11, mine: false });
  assert.deepEqual(got.dm[1], { fno: 3, text: 'chào', msgRef: 12, mine: true });
  assert.deepEqual(got.bench[0], { netId: 9, text: 'ê', msgRef: 13 });

  // Câu soạn sẵn 39 = cử chỉ 1
  feed({ t: 'chat', from: 9, channel: CHANNEL.SAY, msgRef: 14, text: '👋 (vẫy tay)' });
  assert.deepEqual(got.emotes[got.emotes.length - 1], { netId: 9, id: 1 });

  // RESUMED → gửi CAPS MỚI (máy chủ đặt caps = 0)
  feed(welcome(true));
  assert.equal(net.social.enabled(), false);
  const caps2 = lastAction(ACTION.CAPS);
  assert.notEqual(caps2.reqId, caps.reqId);
  feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [caps2.reqId, ACTION_RESULT.OK] });
  assert.equal(net.social.enabled(), true);
  closeNets();
});

test('D1-13: máy chủ cũ trả UNSUPPORTED → xã hội tắt + dòng hệ thống socialOff', async () => {
  const { net } = setupNet('');
  assert.equal(net.social.invite(), null);
  clickStart(globalThis.document);
  await waitConnect();
  net.onStart();
  feed(welcome(false));
  const caps = lastAction(ACTION.CAPS);
  assert.ok(caps);
  feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [caps.reqId, ACTION_RESULT.UNSUPPORTED] });
  assert.equal(net.social.enabled(), false);
  const lines = net.qa.chatLines();
  assert.ok(lines.some((l) => l.text === t('socialOff')), 'phải có dòng xã hội tắt');
  closeNets();
});

test('D1-13: sendDm/sendBench gửi đúng kênh, NFC + cắt 140 điểm mã; action/emote trả mã', async () => {
  const { net } = setupNet('');
  clickStart(globalThis.document);
  await waitConnect();
  net.onStart();
  feed(welcome(false));
  const caps = lastAction(ACTION.CAPS);
  feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [caps.reqId, ACTION_RESULT.OK] });

  const w = workers[workers.length - 1];
  const chats = () => w.sent.filter((m) => m.t === 'chat');
  net.social.sendDm('  Xin chào  ');
  net.social.sendBench('hế lô');
  assert.deepEqual(chats()[0], { t: 'chat', channel: CHANNEL.DM, text: 'Xin chào' });
  assert.deepEqual(chats()[1], { t: 'chat', channel: CHANNEL.BENCH, text: 'hế lô' });
  net.social.sendDm('😀'.repeat(150));
  // vòng sửa 1: trần là 140 điểm mã VÀ 420 byte UTF-8 (CHAT.MAX_BYTES — codec từng cắt im lặng ở đó)
  assert.equal(chats()[2].text, '😀'.repeat(105));
  net.social.sendDm('ữ'.repeat(150));
  assert.equal(chats()[3].text, 'ữ'.repeat(140));

  const p = net.social.emote(3);                  // ACTION EMOTE, chờ ACTION_RESULT
  const m = lastAction(ACTION.EMOTE);
  assert.equal(m.arg, 3);
  feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [m.reqId, ACTION_RESULT.OK] });
  assert.equal(await p, ACTION_RESULT.OK);

  const sit = net.social.action(ACTION.SIT, 3, 1);
  const sm = lastAction(ACTION.SIT);
  assert.deepEqual([sm.target, sm.arg], [3, 1]);
  feed({ t: 'event', type: EVENT.ACTION_RESULT, args: [sm.reqId, ACTION_RESULT.BUSY] });
  assert.equal(await sit, ACTION_RESULT.BUSY);
  closeNets();
});
