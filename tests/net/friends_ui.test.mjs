// tests/net/friends_ui.test.mjs — D1-19: hàm THUẦN + dựng tab Bạn bè / tin riêng / thẻ trà đá trên DOM giả.
//   node --import ./tests/net/register.mjs --test tests/net/friends_ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDocument } from './dom_stub.mjs';
import { emit } from '../../js/gamehooks.js';
import { t, tf } from '../../js/i18n.js';
import { ACTION, FRIEND_KIND, TEA_KIND } from '../../js/shared/protocol.js';
import * as friendsUi from '../../js/ui/friends.js';
import { fmtLeft, withChannel, withoutChannel, errKey, trustLines } from '../../js/ui/friends.js';

// ---- hàm thuần ----
test('fmtLeft: mm:ss, làm tròn lên, không âm', () => {
  assert.equal(fmtLeft(600000), '10:00');
  assert.equal(fmtLeft(599999), '10:00');
  assert.equal(fmtLeft(59000), '0:59');
  assert.equal(fmtLeft(1000), '0:01');
  assert.equal(fmtLeft(0), '0:00');
  assert.equal(fmtLeft(-5000), '0:00');
  assert.equal(fmtLeft(NaN), '0:00');
  assert.equal(fmtLeft(3600000), '60:00');
});

test('withChannel / withoutChannel: giữ kênh khác, thay kênh cùng id, không sửa mảng gốc', () => {
  const list = [{ id: 'say' }, { id: 'bench', label: 'Ghế' }];
  const dm = { id: 'dm', label: () => 'Riêng' };
  const a = withChannel(list, dm, true);
  assert.deepEqual(a.map((x) => x.id), ['dm', 'say', 'bench']);
  assert.equal(a[0], dm);
  assert.deepEqual(list.map((x) => x.id), ['say', 'bench'], 'không sửa mảng gốc');
  const b = withChannel(list, dm, false);
  assert.deepEqual(b.map((x) => x.id), ['say', 'bench', 'dm']);
  const c = withChannel(a, { id: 'dm', label: 'Khác' }, true);
  assert.deepEqual(c.map((x) => x.id), ['dm', 'say', 'bench']);
  assert.equal(c[0].label, 'Khác');
  assert.deepEqual(withChannel(null, dm, true).map((x) => x.id), ['dm']);
  assert.deepEqual(withChannel(list, null, true).map((x) => x.id), ['say', 'bench']);
  assert.deepEqual(withoutChannel(a, 'dm').map((x) => x.id), ['say', 'bench']);
  assert.deepEqual(withoutChannel(list, 'bench').map((x) => x.id), ['say']);
  assert.deepEqual(withoutChannel(null, 'dm'), []);
});

test('errKey: mã lỗi xã hội → khoá i18n có thật; lạ → teaDenied', () => {
  assert.equal(errKey('friend_code_invalid'), 'mpErr_friend_code_invalid');
  assert.equal(errKey('friend_limit'), 'mpErr_friend_limit');
  assert.equal(errKey('friend_exists'), 'mpErr_friend_exists');
  assert.equal(errKey('friend_denied'), 'mpErr_friend_denied');
  assert.equal(errKey('rate_limited'), 'actRes_5');
  for (const e of ['friend_code_invalid', 'friend_limit', 'friend_exists', 'friend_denied']) {
    assert.notEqual(t(errKey(e)), errKey(e), 'khoá phải có trong từ điển');
  }
  assert.equal(errKey('something_else'), 'teaDenied');
  assert.equal(errKey(null), 'teaDenied');
});

test('trustLines: mức hiện tại + mức kế + trợ giúp, không tự tính mức', () => {
  const p = { level: 0, nextLevel: 1, waitS: 10, needPlayS: 1200, needAgeS: 7200, reason: 0, caps: { readFree: true } };
  const lines = trustLines(p);
  assert.deepEqual(lines.map((x) => x.key), ['trustNow', 'trustNext', 'trustHelp']);
  assert.equal(lines[0].params.LEVEL, t('trustLevel_0'));
  assert.equal(lines[1].params.LEVEL, t('trustLevel_1'));
  assert.equal(lines[1].params.MIN, 20);
  assert.equal(lines[1].params.HOURS, 2);
  const max = trustLines({ level: 2, nextLevel: null, caps: { readFree: true } });
  assert.ok(max.some((x) => x.key === 'trustMax'));
  assert.equal(max.some((x) => x.key === 'trustNext'), false);
  const minor = trustLines({ level: 0, nextLevel: [], caps: { readFree: false } });
  assert.ok(minor.some((x) => x.key === 'trustAgeNote'));
  const none = trustLines(null);
  assert.deepEqual(none.map((x) => x.key), ['trustNow', 'trustHelp']);
  assert.equal(trustLines({ level: 9, nextLevel: -1 }).length, 3, 'level kẹp 0..2 + trustMax');
});


// ---- giao diện trên DOM giả ----
const doc = makeDocument();
globalThis.document = doc;
const toasts = [];
const actions = [];
const reports = [];
const redeemCalls = [];
let raObj = null;
let handlers = new Map();
let en = true;
let trustP = { level: 1, nextLevel: 2, waitS: 0, needPlayS: 0, needAgeS: 0, reason: 0,
  caps: { freeSay: false, freeBench: false, readFree: true, teaInvite: true, dm: true, freeDm: true, exactShare: false, friendCode: true } };
const soc = {
  enabled: () => en,
  on(ev, fn) {
    if (!handlers.has(ev)) handlers.set(ev, new Set());
    handlers.get(ev).add(fn);
    return () => { handlers.get(ev).delete(fn); };
  },
  trust: () => trustP,
  nameOf: (id) => (id === 7 ? 'Lan' : id === 8 ? 'Minh' : ''),
  action: async (type, target, arg) => { actions.push({ type, target, arg }); return 0; },
  dmOpen: async () => 0,
  sendDm: () => true,
  report: (t0, r0, ref) => { reports.push({ target: t0, reason: r0, ref }); },
  http: {
    friends: async () => ({ ok: true, max: 200, prefs: { showArea: true, showOnline: true, teaInvites: true },
      friends: [
        { fno: 11, displayName: 'Minh', via: 'tea', since: '', online: true, area: 'opera', dm: 'free' },
        { fno: 12, displayName: 'Hoa', via: 'code', since: '', online: false, area: null, dm: 'preset' },
      ] }),
    setPrefs: async () => ({ ok: true, showArea: true, showOnline: true, teaInvites: true }),
    remove: async () => ({ ok: true }),
    block: async () => ({ ok: true }),
    makeCode: async () => ({ ok: true, code: 'AB12-CD34', expiresAt: new Date(Date.now() + 600000).toISOString() }),
    redeem: async (code, o) => {
      redeemCalls.push({ code, confirm: !!(o && o.confirm) });
      if (code === 'ADULT-CODE') return o && o.confirm ? { ok: true, friend: { displayName: 'Minh' } }
        : { ok: false, error: 'friend_confirm', adult: true };
      return code === 'AB12-CD34' ? { ok: true, friend: { displayName: 'Minh' } }
        : { ok: false, error: 'friend_code_invalid' };
    },
  },
};
let chan = 'say';
let chans = [{ id: 'say' }, { id: 'bench' }];
let sendFn = null, menuItem = null;
const chat = {
  isOpen: true, playersOpen: true,
  channels: () => chans.slice(),
  setChannels(list) { chans = list.slice(); if (list[0]) chan = list[0].id; return chans; },
  channel: () => chan,
  onSend(fn) { sendFn = fn; return () => { }; },
  addMenuItem(it) { menuItem = it; return () => { }; },
  open() { this.isOpen = true; }, hidePlayers() { this.playersOpen = false; },
  relabel() { }, setBlocked() { }, showMenuFor() { },
};
const ctx = {
  ui: { toast: (m) => toasts.push(String(m)), registerModal: () => () => { } },
  net: { chat: () => chat, social: soc, ra: () => raObj },
};

// Dựng #playersPanel + khung chat tối thiểu như chat.js tạo ra.
const pp = doc.createElement('div'); pp.id = 'playersPanel'; doc.body.appendChild(pp);
const h3 = doc.createElement('h3'); pp.appendChild(h3);
const ppList = doc.createElement('div'); ppList.id = 'ppList'; pp.appendChild(ppList);
const box = doc.createElement('div'); box.id = 'chatBox'; doc.body.appendChild(box);
const log = doc.createElement('div'); log.id = 'chatLog'; box.appendChild(log);
const form = doc.createElement('form'); form.id = 'chatForm'; box.appendChild(form);
const inp = doc.createElement('input'); inp.id = 'chatInput'; form.appendChild(inp);

test('init: dựng tab Bạn bè trong bảng 👥 khi máy chủ đã bật xã hội', async () => {
  friendsUi.init(ctx);
  friendsUi.init(ctx);                    // gọi lại vô hại
  emit('frame', 0.016);
  assert.ok(doc.getElementById('frTabNear'), 'có tab Quanh đây');
  assert.ok(doc.getElementById('frTabFr'), 'có tab Bạn bè');
  assert.ok(doc.getElementById('frPane'), 'có khung Bạn bè');
  assert.equal(typeof friendsUi.init, 'function');
  assert.equal(chat.playersOpen, true);
});

test('tab Bạn bè: danh sách bạn + trạng thái + gần khu; mở DM và khoá ô nhập khi chưa free', async () => {
  doc.getElementById('frTabFr').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(pp.classList.contains('fr'));
  const list = doc.getElementById('frList');
  const rows = list.querySelectorAll('.frRow');
  assert.equal(rows.length, 2);
  const text = list.textContent;
  assert.ok(text.includes('Minh') && text.includes('Hoa'));
  assert.ok(text.includes(t('frOnline')) && text.includes(t('frOffline')));
  assert.ok(text.includes(tf('frNear', { PLACE: 'Quảng trường Nhà hát lớn' })));
  assert.ok(rows[0].textContent.includes('Minh'), 'online xếp trước');
  // Nhắn cho Minh (dm free) → kênh dm đứng đầu, đang chọn, ô nhập mở.
  rows[0].children[2].children[0].click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(chans[0].id, 'dm');
  assert.equal(chan, 'dm');
  assert.equal(inp.disabled, false);
  const bar = doc.getElementById('frDmBar');
  assert.ok(bar, 'có thanh tin riêng trong #chatBox');
  assert.ok(doc.getElementById('frDmName') === null);
  assert.ok(bar.textContent.includes('Minh'));
  // Nhắn cho Hoa (dm preset) → ô nhập bị khoá, có lời "câu nói nhanh".
  rows[1].children[2].children[0].click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(chans[0].id, 'dm');
  assert.equal(inp.disabled, true);
  assert.equal(inp.placeholder, t('dmPresetOnly'));
  assert.ok(bar.textContent.includes('Hoa'));
});

test('mã kết bạn: tạo mã hiện to + đồng hồ; nhập mã báo lỗi qua i18n', async () => {
  doc.getElementById('frCodeMake').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(doc.getElementById('frCodeVal').textContent, 'AB12-CD34');
  assert.match(doc.getElementById('frCodeLeft').textContent, /^\d+:\d\d$/);
  const input = doc.getElementById('frCodeIn');
  input.value = 'sai-ma';
  doc.getElementById('frCodeGo').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(doc.getElementById('frCodeMsg').textContent, t('mpErr_friend_code_invalid'));
});

test('lời mời trà đá: thẻ có tên, Nhận lời gửi TEA_ANSWER, thẻ tự đóng', async () => {
  actions.length = 0;
  handlers.get('tea').forEach((fn) => fn({ kind: TEA_KIND.INVITE, netId: 7, inviteId: 5 }));
  const card = doc.getElementById('frTea');
  assert.ok(card);
  assert.ok(card.textContent.includes('Lan'));
  assert.ok(card.textContent.includes(t('teaAccept')) && card.textContent.includes(t('teaLater')));
  const acts = card.children[1];
  acts.children[0].click();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(actions[0], { type: ACTION.TEA_ANSWER, target: 5, arg: 1 });
  assert.equal(doc.getElementById('frTea'), null);
});

test('FRIEND ONLINE: cập nhật trạng thái + toast "vừa vào thành phố"; DECLINED có toast', async () => {
  toasts.length = 0;
  handlers.get('friend').forEach((fn) => fn({ kind: FRIEND_KIND.ONLINE, fno: 12, arg: 4 }));
  assert.ok(toasts.some((s) => s.includes('Hoa') && s.includes(t('frCameOnline').replace('{NAME}', 'Hoa').slice(0, 20))));
  assert.ok(doc.getElementById('frList').textContent.includes(tf('frNear', { PLACE: 'Chợ Sắt' })));
  toasts.length = 0;
  handlers.get('tea').forEach((fn) => fn({ kind: TEA_KIND.DECLINED, netId: 7, inviteId: 1 }));
  assert.ok(toasts.some((s) => s.includes('Lan')));
});

test('ô nhập chữ tự do mở lại khi rời kênh Riêng', async () => {
  chan = 'say'; chat.isOpen = true;
  await new Promise((r) => setTimeout(r, 300));   // nhịp poll chat.channel() ≤ 250 ms
  emit('frame', 0.016);
  assert.equal(inp.disabled, false);
  assert.notEqual(inp.placeholder, t('dmPresetOnly'));
});

test('mã người lớn: thẻ cảnh báo, KHÔNG tự xác nhận; Huỷ không gửi lại; đồng ý mới confirm', async () => {
  redeemCalls.length = 0;
  toasts.length = 0;
  const input = doc.getElementById('frCodeIn');
  input.value = 'ADULT-CODE';
  doc.getElementById('frCodeGo').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(redeemCalls.length, 1);
  assert.equal(redeemCalls[0].confirm, false);
  const card = doc.getElementById('frChoice');
  assert.ok(card && !card.classList.contains('hidden'));
  assert.ok(card.textContent.includes(t('frAdultTitle')) && card.textContent.includes(t('frAdultBody')));
  card.children[0].children[1].children[1].click();       // Huỷ
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(redeemCalls.length, 1, 'Huỷ KHÔNG gửi confirm');
  assert.ok(card.classList.contains('hidden'));
  input.value = 'ADULT-CODE';
  doc.getElementById('frCodeGo').click();
  await new Promise((r) => setTimeout(r, 20));
  card.children[0].children[1].children[0].click();       // Tôi biết người này ngoài đời
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(redeemCalls.length, 3);
  assert.equal(redeemCalls[2].confirm, true);
  assert.ok(toasts.some((s) => s.includes('Minh')));
});

test('báo cáo từng dòng tin riêng: nút Báo cáo + chọn lý do → social.report(0, lý do, msgRef)', async () => {
  reports.length = 0;
  const row = doc.createElement('div');
  row.className = 'chatLine dm';
  row.dataset.msgRef = '77';
  log.appendChild(row);
  handlers.get('dm').forEach((fn) => fn({ fno: 11, text: 'xin chào', msgRef: 77, mine: false }));
  await new Promise((r) => setTimeout(r, 20));
  const btns = row.querySelectorAll('.frRepBtn');
  assert.equal(btns.length, 1);
  btns[0].click();
  const card = doc.getElementById('frChoice');
  assert.ok(card && !card.classList.contains('hidden'));
  const acts = card.children[0].children[1];
  assert.equal(acts.children.length, 7, '6 lý do + Huỷ');
  acts.children[0].click();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(reports[0], { target: 0, reason: 1, ref: 77 });
});

test('ẩn cử chỉ người lạ: bộ lọc chỉ cho tên trong danh sách bạn; tắt → bỏ bộ lọc', async () => {
  let filter = null;
  raObj = { setEmoteFilter(fn) { filter = fn; } };
  const box = doc.getElementById('frChkHide');
  box.checked = true;
  box._listeners.get('change').forEach((fn) => fn({}));
  assert.equal(typeof filter, 'function');
  assert.equal(filter(8), true, 'Minh là bạn');
  assert.equal(filter(9), false, 'người lạ');
  box.checked = false;
  box._listeners.get('change').forEach((fn) => fn({}));
  assert.equal(filter, null, 'tắt → setEmoteFilter(null)');
});

test('kênh không phải của mình: bộ gửi trả undefined (chat không coi là gửi hỏng)', () => {
  assert.equal(typeof sendFn, 'function');
  assert.equal(sendFn('say', 'xin chào'), undefined);
  assert.equal(sendFn('bench', 'xin chào'), undefined);
  assert.equal(sendFn('dm', 'xin chào'), true);
  assert.ok(menuItem);
  assert.equal(menuItem.key, 'tea');
  assert.equal(menuItem.label(), t('teaInvite'));
  assert.equal(menuItem.visible(), true);
});
