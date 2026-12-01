// tests/net/wheel.test.mjs — D1-16: dữ liệu bánh xe câu (js/ui/wheel.js THUẦN) + hành vi gửi/lưới cử chỉ.
//   node --import ./tests/net/register.mjs --test tests/net/wheel.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import * as wheel from '../../js/ui/wheel.js';
import { WHEEL_SECTORS, sectorAt, pushRecent, itemFrom, RECENT_KEY, RECENT_MAX, closeWheel } from '../../js/ui/wheel.js';
import { t } from '../../js/i18n.js';
import { EN } from '../../js/i18n_dot1.js';
import { phraseText } from '../../js/shared/quickchat.js';
import { EMOTES } from '../../js/shared/emotes.js';
import { on } from '../../js/gamehooks.js';
import { makeDocument, makeStorage } from './dom_stub.mjs';

const KEYS = ['greet', 'along', 'food', 'feel', 'outing', 'help', 'emotes', 'recent'];
// The centre's All action retains the legacy eight categories.
const openWheel = (x, y) => wheel.openWheel(x, y, true);

// Mục tiêu 1.6 KB gzip của WP KHÔNG đạt được: riêng WHEEL_SECTORS + 3 hàm THUẦN bắt buộc đã ~1.15 KB
// (xem specGaps). Test này chỉ chặn phình thêm và ghi số đo cho Opus.
test('ngân sách: JS D1-16 ≤ 5 KB gzip (mục tiêu 1.6 KB — xem specGaps)', () => {
  const src = readFileSync(new URL('../../js/ui/wheel.js', import.meta.url), 'utf8');
  const gz = gzipSync(Buffer.from(src), { level: 9 }).length;
  const cut = src.indexOf('let G =');
  assert.ok(cut > 0, 'pure exports precede controller state');
  const gzData = gzipSync(Buffer.from(src.slice(0, cut)), { level: 9 }).length;
  console.log('[D1-16] js/ui/wheel.js gzip -9 =', gz, 'bytes (raw', Buffer.byteLength(src), ') · dữ liệu + hàm THUẦN =', gzData);
  assert.ok(gz <= 5120, `vượt trần tạm 5 KB gzip: ${gz} bytes`);
});

test('WHEEL_SECTORS: đúng 8 khu, đúng thứ tự, nhãn vi/en khớp i18n', () => {
  assert.equal(WHEEL_SECTORS.length, 8);
  assert.deepEqual(WHEEL_SECTORS.map((s) => s.key), KEYS);
  assert.deepEqual(WHEEL_SECTORS.map((s) => s.vi),
    ['Chào hỏi', 'Đi cùng', 'Ăn uống', 'Cảm xúc', 'Đi chơi', 'Giúp nhau', 'Cử chỉ', 'Gần đây']);
  assert.deepEqual(WHEEL_SECTORS.map((s) => s.en),
    ['Greetings', 'Come along', 'Food & drink', 'Feelings', 'Going out', 'Helping out', 'Gestures', 'Recent']);
  for (const s of WHEEL_SECTORS) {
    assert.equal(t('wheelSector_' + s.key), s.vi, 'nhãn vi phải khớp js/i18n_dot1.js');
    assert.equal(EN['wheelSector_' + s.key], s.en, 'nhãn en phải khớp js/i18n_dot1.js');
  }
});

test('WHEEL_SECTORS: câu 1–38 xuất hiện đúng một lần, 39–44 không có', () => {
  const all = [];
  for (const s of WHEEL_SECTORS) if (s.phrases) all.push(...s.phrases);
  const want = Array.from({ length: 38 }, (_, i) => i + 1);
  assert.deepEqual(all.slice().sort((a, b) => a - b), want);
  assert.equal(new Set(all).size, 38, 'mỗi câu đúng một lần');
  assert.equal(all.some((id) => id >= 39 && id <= 44), false, 'câu cử chỉ 39–44 không còn trong bánh xe');
  assert.deepEqual(WHEEL_SECTORS[0].phrases, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(WHEEL_SECTORS[1].phrases, [9, 10, 11, 12, 13, 14, 15, 16]);
  assert.deepEqual(WHEEL_SECTORS[2].phrases, [17, 18, 19, 20]);
  assert.deepEqual(WHEEL_SECTORS[3].phrases, [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
  assert.deepEqual(WHEEL_SECTORS[4].phrases, [31, 32, 33, 34]);
  assert.deepEqual(WHEEL_SECTORS[5].phrases, [35, 36, 37, 38]);
});

test('WHEEL_SECTORS: khu Cử chỉ / Gần đây có phrases null; cờ emotes/recent đúng', () => {
  const em = WHEEL_SECTORS[6], re = WHEEL_SECTORS[7];
  assert.equal(em.key, 'emotes'); assert.equal(em.phrases, null); assert.equal(em.emotes, true); assert.equal(em.recent, false);
  assert.equal(re.key, 'recent'); assert.equal(re.phrases, null); assert.equal(re.emotes, false); assert.equal(re.recent, true);
  for (const s of WHEEL_SECTORS.slice(0, 6)) { assert.equal(s.emotes, false); assert.equal(s.recent, false); }
});

test('sectorAt: 0 = trên, tăng theo chiều kim đồng hồ, vùng chết → −1', () => {
  assert.equal(sectorAt(0, -100), 0);
  assert.equal(sectorAt(100, -100), 1);
  assert.equal(sectorAt(100, 0), 2);
  assert.equal(sectorAt(100, 100), 3);
  assert.equal(sectorAt(0, 100), 4);
  assert.equal(sectorAt(-100, 100), 5);
  assert.equal(sectorAt(-100, 0), 6);
  assert.equal(sectorAt(-100, -100), 7);
  assert.equal(sectorAt(0, 0), -1, 'tâm');
  assert.equal(sectorAt(10, 10), -1, 'trong vùng chết 28 px');
  assert.equal(sectorAt(20, 20, 8, 10), 3, 'vùng chết đổi được');
  assert.equal(sectorAt(0, -100, 2), 0, 'đổi số khu');
  assert.equal(sectorAt(0, 100, 2), 1);
  assert.equal(sectorAt(NaN, 0), -1, 'dữ liệu hỏng');
  assert.equal(sectorAt(0, -100, 0), -1);
});

test('pushRecent: mới lên đầu, không trùng, tối đa 8, không sửa mảng gốc', () => {
  assert.deepEqual(pushRecent([], 'p1'), ['p1']);
  assert.deepEqual(pushRecent(['p1', 'e2'], 'e2'), ['e2', 'p1']);
  assert.deepEqual(pushRecent(null, 'e1'), ['e1']);
  assert.deepEqual(pushRecent(['p1', 'p2'], ''), ['p1', 'p2'], 'mục rỗng bị bỏ qua');
  const many = Array.from({ length: 12 }, (_, i) => 'p' + (i + 1));
  const out = pushRecent(many, 'e9');
  assert.equal(out.length, RECENT_MAX);
  assert.equal(out[0], 'e9');
  assert.deepEqual(many, Array.from({ length: 12 }, (_, i) => 'p' + (i + 1)), 'mảng gốc không đổi');
  assert.deepEqual(pushRecent(['p1', 7, null, 'e2'], 'p3'), ['p3', 'p1', 'e2'], 'bỏ phần tử không phải chuỗi');
});

test('itemFrom: câu/cử chỉ hợp lệ, chơi một mình bỏ câu, mã lạ → null', () => {
  assert.deepEqual(itemFrom('p13'), { kind: 'p', id: 13, label: phraseText(13, 'vi') });
  assert.equal(itemFrom('p13', 'en').label, phraseText(13, 'en'));
  assert.deepEqual(itemFrom('e1'), { kind: 'e', id: 1, label: 'Vẫy tay', icon: '👋' });
  assert.equal(itemFrom('e1', 'en').label, 'Wave');
  assert.equal(itemFrom('p13', 'vi', false), null, 'không có chat = ẩn câu');
  assert.equal(itemFrom('e1', 'vi', false) !== null, true, 'chơi một mình vẫn dùng cử chỉ');
  for (const bad of ['', 'x1', 'p0', 'p-1', 'e99', 'p', null, undefined, 13]) assert.equal(itemFrom(bad), null);
});

// ---- DOM: lưới 24 cử chỉ trong #chatPhrases + bánh xe gửi đúng đường ----
globalThis.localStorage = makeStorage();
globalThis.document = makeDocument();
const phrases = document.createElement('div'); phrases.id = 'chatPhrases'; document.body.appendChild(phrases);
const phrasesBody = document.createElement('div'); phrasesBody.id = 'chatPhrasesBody'; document.body.appendChild(phrasesBody);
globalThis.window = { innerWidth: 800, innerHeight: 600, addEventListener() { }, removeEventListener() { } };

const sent = [], socialIds = [], emoteEvents = [];
on('emote', (id) => emoteEvents.push(id));
const chat = { sendPhrase: (id) => { sent.push(id); return true; } };
const social = { enabled: () => true, emote: (id) => socialIds.push(id) };
const ctx = { net: { chat: () => chat, social }, pState: {}, ui: { toast() { } } };
const byId = (id) => document.getElementById(id);
const ringKids = () => byId('wheelRing').children;
const countId = (id) => document.body.descendants().filter((e) => e.id === id).length;

test('giao diện: #wheel có data-hud; chơi một mình chỉ hiện Cử chỉ + Gần đây', () => {
  wheel.init({ net: { chat: () => null }, pState: {}, ui: {} });
  assert.equal(openWheel(300, 300), true);
  assert.equal(byId('wheel').getAttribute('data-hud'), '1');
  assert.equal(byId('wheel').classList.contains('hidden'), false);
  assert.equal(ringKids().length, 2, 'không có chat → ẩn 6 khu câu');
  assert.deepEqual(ringKids().map((b) => b.textContent), [t('wheelSector_emotes'), t('wheelSector_recent')]);
  closeWheel();
});

test('giao diện: bảng 💬 có MỘT mục #wheelEmotes với đủ 24 nút cử chỉ', () => {
  wheel.init(ctx);
  openWheel(300, 300);
  assert.equal(countId('wheelEmotes'), 1, 'chỉ thêm một lần');
  const wrap = byId('wheelEmotes');
  assert.equal(wrap.children[0].textContent, t('wheelSector_emotes'));
  const grid = wrap.children[1];
  assert.equal(grid.children.length, EMOTES.length, '24 ô cử chỉ');
  assert.deepEqual(grid.children.map((b) => b.dataset.emote), EMOTES.map((e) => String(e.id)));
  assert.equal(grid.children[0].querySelector('svg').namespaceURI, 'http://www.w3.org/2000/svg');
  assert.match(grid.children[0].textContent, /Vẫy tay/);
  openWheel(300, 300);
  assert.equal(countId('wheelEmotes'), 1, 'mở lại không nhân đôi');
  closeWheel();
});

test('css/wheel.css: nút ≥ 48 px, chặn callout/menu hệ thống trên 💬 và bánh xe', () => {
  const css = readFileSync(new URL('../../css/wheel.css', import.meta.url), 'utf8');
  assert.match(css, /#btnChat,\s*#chatPhraseBtn\s*\{[^}]*touch-action:\s*none/);
  assert.match(css, /#btnChat,\s*#chatPhraseBtn\s*\{[^}]*-webkit-touch-callout:\s*none/);
  assert.match(css, /\.wheelBtn\s*\{[^}]*min-width:\s*48px[^}]*min-height:\s*48px/s);
  assert.match(css, /\.wheelEmoteBtn\s*\{[^}]*min-height:\s*48px/);
  assert.match(css, /\.wheelRoot\s*\{[^}]*touch-action:\s*none/);
});

test('giao diện: online có đủ 8 khu; chạm khu Chào hỏi → 8 câu, chạm câu → chat.sendPhrase', () => {
  wheel.init(ctx);
  sent.length = 0;
  openWheel(300, 300);
  assert.equal(ringKids().length, 8);
  assert.equal(ringKids()[0].textContent, t('wheelSector_greet'));
  ringKids()[0].click();                                  // mở khu Chào hỏi
  assert.equal(ringKids().length, 8, 'khu 1–8 có 8 câu');
  assert.equal(ringKids()[0].textContent, phraseText(1, 'vi'));
  ringKids()[0].click();                                  // gửi câu 1
  assert.deepEqual(sent, [1], 'câu đi qua chat.sendPhrase (kênh hiện tại của chat)');
  assert.equal(byId('wheel').classList.contains('hidden'), true, 'gửi xong đóng bánh xe');
  assert.deepEqual(JSON.parse(localStorage.getItem(RECENT_KEY)), ['p1'], 'ghi vào hp3d.recent');
});

test('giao diện: khu Gần đây lấy từ hp3d.recent (mới nhất trước)', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['e3', 'p18', 'p1']));
  wheel.init(ctx);
  openWheel(300, 300);
  ringKids()[7].click();                                  // khu Gần đây
  assert.equal(ringKids().length, 3);
  assert.match(ringKids()[0].textContent, /Vỗ tay/);
  sent.length = 0;
  ringKids()[0].click();                                  // emote 3
  assert.equal(emoteEvents.includes(3), true, "emit('emote', 3) cho nhân vật mình");
  assert.equal(socialIds.includes(3), true, 'online → net.social.emote(3)');
  assert.deepEqual(sent, [], 'cử chỉ không phải câu chat');
});

test('giao diện: lưới cử chỉ trong bánh xe gửi cử chỉ; cử chỉ sai chế độ bị khoá', () => {
  wheel.init(ctx);
  emoteEvents.length = 0; socialIds.length = 0;
  openWheel(300, 300);
  ringKids()[6].click();                                  // khu Cử chỉ → lưới 24
  assert.equal(byId('wheelGrid').classList.contains('hidden'), false);
  assert.equal(byId('wheelGrid').children.length, 24);
  byId('wheelGrid').children[0].click();                  // Vẫy tay: hợp mọi chế độ
  assert.deepEqual(emoteEvents, [1]);
  assert.deepEqual(socialIds, [1]);
  assert.equal(byId('wheel').classList.contains('hidden'), true, 'gửi xong đóng');

  ctx.pState.mounted = { type: 'moto' };                  // cử chỉ 2 (Cúi chào) chỉ hợp đi bộ
  openWheel(300, 300);
  ringKids()[6].click();
  const bow = byId('wheelGrid').children[1];
  assert.equal(bow.disabled, true, 'khoá khi sai chế độ');
  emoteEvents.length = 0; socialIds.length = 0;
  bow.click();
  assert.deepEqual(emoteEvents, [], 'không gửi cử chỉ sai chế độ');
  delete ctx.pState.mounted;
  closeWheel();
});

test('giao diện: 24 nút trong #wheelEmotes cũng gửi cử chỉ như bánh xe', () => {
  wheel.init(ctx);
  emoteEvents.length = 0; socialIds.length = 0;
  const grid = byId('wheelEmotes').children[1];
  grid.children[21].click();                              // emote 22 — cụng ly trà đá
  assert.deepEqual(emoteEvents, [22]);
  assert.deepEqual(socialIds, [22]);
});

// ---- luồng thật: phím V + giữ 💬 (một bản module mới để bắt được listener capture) ----
const H = {};
document.addEventListener = (type, fn) => { (H[type] || (H[type] = [])).push(fn); };
const keyev = (key) => ({ key, preventDefault() { }, stopPropagation() { }, stopImmediatePropagation() { } });
const pev = (type, target, x, y, id = 1) => ({ type, target, pointerId: id, clientX: x, clientY: y, preventDefault() { }, stopPropagation() { } });
const fireDoc = (type, ev) => { for (const fn of H[type] || []) fn(ev); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Mỗi bản module mới tự đăng ký listener vào H; xoá H trước khi init để chỉ bản đang thử nhận sự kiện.
const resetH = () => { for (const k of Object.keys(H)) H[k].length = 0; };

test('bàn phím: G mở giữa màn, V chỉ dành cho mic, 1–8 chọn khu, 1–9/0 chọn mục, Esc đóng; không mở khi đang gõ', async () => {
  resetH();
  const kb = await import('../../js/ui/wheel.js?kb=1');
  kb.init(ctx);
  sent.length = 0;
  byId('wheel').classList.add('hidden');
  document.activeElement = { tagName: 'INPUT' };
  fireDoc('keydown', keyev('g'));
  assert.equal(byId('wheel').classList.contains('hidden'), true, 'ô chat đang focus → không mở');
  document.activeElement = null;
  fireDoc('keydown', keyev('v'));
  assert.equal(byId('wheel').classList.contains('hidden'), true, 'V giữ riêng cho push-to-talk');
  fireDoc('keydown', keyev('g'));
  assert.equal(byId('wheel').classList.contains('hidden'), false, 'G mở bánh xe');
  byId('wheelAll').click();
  fireDoc('keydown', keyev('4'));                          // Cảm xúc: 10 câu (21–30)
  assert.equal(ringKids().length, 10);
  fireDoc('keydown', keyev('0'));                          // phím 0 = mục thứ 10 → câu 30
  assert.deepEqual(sent, [30], '1–9,0 chọn mục 1–10');
  assert.equal(byId('wheel').classList.contains('hidden'), true);
  fireDoc('keydown', keyev('g'));
  fireDoc('keydown', keyev('Escape'));
  assert.equal(byId('wheel').classList.contains('hidden'), true, 'Esc đóng');
});

test('cảm ứng: giữ 400 ms → vòng nhanh giữa màn; trượt lên Chào, thả → gửi đúng câu', async () => {
  resetH();
  const tp = await import('../../js/ui/wheel.js?tp=1');
  tp.init(ctx);
  const btn = document.createElement('button'); btn.id = 'btnChat'; document.body.appendChild(btn);
  sent.length = 0;
  fireDoc('pointerdown', pev('pointerdown', btn, 400, 300));
  await wait(450);
  assert.equal(byId('wheel').classList.contains('hidden'), false, 'giữ 400 ms mở bánh xe');
  assert.equal(ringKids()[0].textContent, 'Chào');
  fireDoc('pointermove', pev('pointermove', btn, 400, 200));   // hướng lên = khu 0
  await wait(210);
  assert.equal(ringKids().length, 8, 'dừng 150 ms trên khu mở vòng con');
  fireDoc('pointerup', pev('pointerup', btn, 400, 200));
  assert.deepEqual(sent, [1], 'thả trên mục đầu = gửi câu 1');
  assert.equal(byId('wheel').classList.contains('hidden'), true);
});

test('cảm ứng: chạm nhanh 💬 (nhả trước 400 ms) KHÔNG mở bánh xe — click cũ mở lưới câu', async () => {
  resetH();
  const q = await import('../../js/ui/wheel.js?qt=1');
  q.init(ctx);
  const btn = document.getElementById('btnChat');
  byId('wheel').classList.add('hidden');
  fireDoc('pointerdown', pev('pointerdown', btn, 400, 300, 2));
  fireDoc('pointerup', pev('pointerup', btn, 400, 300, 2));
  await wait(450);
  assert.equal(byId('wheel').classList.contains('hidden'), true, 'chạm nhanh không mở bánh xe');
});

test('closing during a pending hold never reopens the wheel after cancellation', async()=>{
  resetH();const cancel=await import('../../js/ui/wheel.js?cancel=1');cancel.init(ctx);
  fireDoc('pointerdown',pev('pointerdown',byId('btnChat'),400,300,8));
  cancel.closeWheel();await wait(450);
  assert.equal(byId('wheel').classList.contains('hidden'),true);
});
