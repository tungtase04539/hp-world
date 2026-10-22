// tests/net/ime.test.mjs — D1-15: gõ tiếng Việt (js/ui/ime.js THUẦN) + kênh/dòng tin của js/ui/chat.js.
//   node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/ime.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAT_MAX, submitAllowed, cleanOut, clampBytes, liftPx } from '../../js/ui/ime.js';
import { CHAT } from '../../js/shared/constants.js';
import { makeDocument } from './dom_stub.mjs';
import { t, tf } from '../../js/i18n.js';
import { createChat } from '../../js/ui/chat.js';

globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };

// ---- ime.js: chặn gửi theo Enter/soạn ----
test('submitAllowed: Enter (kể cả keyCode 229) mới gửi; đang soạn thì hoãn', () => {
  assert.equal(submitAllowed({ key: 'Enter' }), true);
  assert.equal(submitAllowed({ key: 'Enter', keyCode: 229 }), true, '229 + key Enter vẫn phải gửi');
  assert.equal(submitAllowed({ keyCode: 13 }), true);
  assert.equal(submitAllowed({ key: 'Enter' }, true), false, 'cờ soạn của chat.js');
  assert.equal(submitAllowed({ key: 'Enter', isComposing: true }), false, 'isComposing của bàn phím');
  assert.equal(submitAllowed({ key: 'a', keyCode: 229 }), false, 'chỉ Enter mới gửi; 229 tự nó không chặn');
  assert.equal(submitAllowed({ key: 'Process', keyCode: 229 }), false);
  assert.equal(submitAllowed(null), false);
});

// ---- ime.js: chuẩn hoá chuỗi gửi ----
test('cleanOut: NFD → NFC, trim, gộp khoảng trắng', () => {
  assert.equal(cleanOut('  chào   bạn  '), 'chào bạn');
  assert.equal(cleanOut('a\t\n b'), 'a b');
  assert.equal(cleanOut(null), '');
  assert.equal(cleanOut(undefined), '');
  assert.equal(cleanOut('   '), '');
});

test('cleanOut: cắt đúng 140 code point SAU NFC, không cắt đôi cặp surrogate', () => {
  const long = 'a'.repeat(200);
  assert.equal(Array.from(cleanOut(long)).length, CHAT_MAX);
  const emoji = '😀'.repeat(200);
  const cut = cleanOut(emoji);
  assert.equal(Array.from(cut).length, 105, 'emoji 4 byte: trần 420 byte → 105 điểm mã');
  assert.equal(cut, '😀'.repeat(105));
  assert.equal([...cut].every((c) => c.codePointAt(0) === 0x1F600), true, 'không còn nửa cặp surrogate');
  // NFC có thể đổi số code point (2 dấu tổ hợp → 1) trước khi đếm.
  assert.equal(cleanOut('é'.repeat(200)), 'é'.repeat(CHAT_MAX));
});

// ---- ime.js: trần 420 BYTE UTF-8, không chỉ 140 điểm mã (codec Writer.str cắt im lặng ở CHAT.MAX_BYTES) ----
const utf8 = (s) => new TextEncoder().encode(s).length;

test('cleanOut: 140 emoji → 105 emoji (≤ 420 byte); "a" + 139 emoji → nguyên code point, không surrogate lẻ', () => {
  assert.equal(cleanOut('😀'.repeat(140)), '😀'.repeat(105));
  assert.equal(utf8(cleanOut('😀'.repeat(140))), 420, 'vừa đúng trần byte');
  const mixed = cleanOut('a' + '😀'.repeat(139));
  assert.equal(mixed, 'a' + '😀'.repeat(104), '1 + 104×4 = 417; thêm emoji thứ 105 → 421 > 420');
  assert.equal(utf8(mixed) <= CHAT.MAX_BYTES, true);
  assert.equal([...mixed].some((c) => { const cp = c.codePointAt(0); return cp >= 0xD800 && cp <= 0xDFFF; }), false, 'không có surrogate lẻ');
  const viet = 'ữ'.repeat(140);
  assert.equal(cleanOut(viet), viet, 'tiếng Việt NFC 3 byte: 140 × 3 = 420 vừa đúng trần, không đổi');
  assert.equal(utf8(cleanOut(viet)), CHAT.MAX_BYTES);
});

test('clampBytes: hàm dùng chung (chat.js capInput, net.js cleanText); không bao giờ cắt đôi code point', () => {
  assert.equal(clampBytes('a'.repeat(500)), 'a'.repeat(420), 'ASCII 1 byte cắt theo 420');
  assert.equal(clampBytes('ữ'.repeat(200)), 'ữ'.repeat(140));
  assert.equal(clampBytes('😀', 3), '', 'một code point 4 byte không vừa 3 byte → bỏ nguyên code point');
  assert.equal(clampBytes('😀', 4), '😀');
  assert.equal(clampBytes('', 0), '');
  assert.equal(clampBytes(null), '');
});

// ---- ime.js: bàn phím ảo che bao nhiêu px ----
test('liftPx: null → 0; hiệu chiều cao đã làm tròn; không âm', () => {
  assert.equal(liftPx(null, 800), 0);
  assert.equal(liftPx({ height: 500, offsetTop: 0 }, 800), 300);
  assert.equal(liftPx({ height: 500, offsetTop: 100 }, 800), 200);
  assert.equal(liftPx({ height: 900, offsetTop: 0 }, 800), 0, 'không bao giờ âm');
  assert.equal(liftPx({ height: 499.6, offsetTop: 0 }, 800), 300, 'làm tròn');
  assert.equal(liftPx({ height: 'x' }, 800), 0, 'dữ liệu hỏng → 0');
});

// ---- chat.js: kênh + đường gửi mới + dòng DM/ghế đá ----
function fire(el, type, props = {}) {
  const ev = { target: el, currentTarget: el, preventDefault() { }, stopPropagation() { }, ...props };
  for (const fn of el._listeners.get(type) || []) fn(ev);
}

function build(over = {}) {
  globalThis.document = makeDocument();
  const calls = { send: [] };
  const chat = createChat({
    ui: { registerModal() { }, isAnyModalOpen() { return false; } },
    t, tf, releaseKeys() { }, isTouch: () => false,
    onSend(text) { calls.send.push(text); return true; },
    onReport() { }, onBlock() { return true; },
    nameOf: (id) => (id === 3 ? 'Minh' : id === 12 ? 'Lan' : ''),
    listPlayers: () => [], onDeleteRequest() { }, onChangeAge() { }, ageBandOf: () => '18+',
    ...over,
  });
  return { chat, doc: globalThis.document, calls };
}

test('D1-15: setChannels chọn kênh đầu; kênh ≠ SAY đi chat.onSend, SAY đi đường onSend cũ', () => {
  const { chat, doc, calls } = build();
  assert.equal(chat.channel(), 'say');
  chat.setChannels([{ id: 'bench', label: 'Ghế đá' }, { id: 'say', label: 'Quanh đây' }]);
  assert.equal(chat.channel(), 'bench');
  chat.open();
  const bar = doc.getElementById('chatChannels');
  assert.deepEqual(bar.children.map((b) => b.textContent), ['Ghế đá', 'Quanh đây'], 'thanh chọn kênh hiện nhãn');
  assert.equal(bar.classList.contains('hidden'), false);
  chat.close();
  const sent = [];
  chat.onSend((ch, txt) => { sent.push([ch, txt]); return true; });
  const form = doc.getElementById('chatForm');
  doc.getElementById('chatInput').value = '  chào   bạn  ';
  fire(form, 'submit');
  assert.deepEqual(sent, [['bench', 'chào bạn']], 'cleanOut tại lúc gửi + kênh ghế');
  assert.equal(calls.send.length, 0, 'kênh khác SAY không đi đường SAY cũ');
  assert.equal(doc.getElementById('chatInput').value, '');
  chat.setChannel('say');
  doc.getElementById('chatInput').value = 'xin chào';
  fire(form, 'submit');
  assert.deepEqual(sent, [['bench', 'chào bạn']], 'kênh SAY không gọi listener mới');
  assert.deepEqual(calls.send, ['xin chào']);
});

test('D1-15: Enter trong lúc soạn bị hoãn, gửi ngay sau compositionend (NFC)', () => {
  const { chat, doc, calls } = build();
  const inp = doc.getElementById('chatInput');
  inp.value = 'chào bạn';
  fire(inp, 'compositionstart');
  fire(inp, 'keydown', { key: 'Enter', keyCode: 229, isComposing: true });
  assert.equal(calls.send.length, 0, 'chưa được gửi khi đang soạn');
  fire(inp, 'compositionend');
  assert.deepEqual(calls.send, ['chào bạn']);
  assert.equal(chat.isOpen, false, 'máy tính: gửi xong đóng ô');
});

test('D1-15: keyCode 229 + key Enter khi KHÔNG soạn vẫn gửi', () => {
  const { doc, calls } = build();
  const inp = doc.getElementById('chatInput');
  inp.value = 'chào';
  fire(inp, 'keydown', { key: 'Enter', keyCode: 229, isComposing: false });
  assert.deepEqual(calls.send, ['chào']);
});

test('D1-15: sự kiện input cắt 140 code point + 420 byte khi KHÔNG soạn, không đụng giá trị khi đang soạn', () => {
  const { doc } = build();
  const inp = doc.getElementById('chatInput');
  fire(inp, 'compositionstart');
  inp.value = '😀'.repeat(160);
  fire(inp, 'input');
  assert.equal(Array.from(inp.value).length, 160, 'đang soạn: không sửa giá trị');
  fire(inp, 'compositionend');
  fire(inp, 'input');
  assert.equal(Array.from(inp.value).length, 105, 'cắt theo trần byte: 105 emoji × 4 = 420 (ô nhập = thứ được gửi)');
  assert.equal(inp.value, '😀'.repeat(105));
  assert.equal(utf8(inp.value), 420);
  inp.value = 'ữ'.repeat(140);
  fire(inp, 'input');
  assert.equal(inp.value, 'ữ'.repeat(140), '140 × 3 byte vừa đúng trần, không đụng giá trị');
  inp.value = 'a' + '😀'.repeat(139);
  fire(inp, 'input');
  assert.equal(inp.value, 'a' + '😀'.repeat(104), '557 byte → bỏ nguyên code point cuối, không để lại nửa cặp surrogate');
});

test('D1-15: ô nhập không có maxlength; nút Gửi là submit và presetButton trả nút 💬', () => {
  const src = readFileSync(new URL('../../js/ui/chat.js', import.meta.url), 'utf8');
  const tag = /<input id="chatInput"[^>]*>/.exec(src);
  assert.ok(tag, 'phải có ô nhập #chatInput');
  assert.doesNotMatch(tag[0], /maxlength/, 'maxlength đếm UTF-16 trước NFC → phải bỏ');
  assert.match(tag[0], /enterkeyhint="send"/);
  const { chat, doc } = build();
  assert.equal(doc.getElementById('chatSendBtn').tagName, 'BUTTON');
  assert.equal(chat.presetButton(), doc.getElementById('chatPhraseBtn'));
});

test('D1-15: chat.line — DM tím nhạt có tiền tố dmFrom/dmTo, ghế đá xanh lá nhạt; bỏ người đã chặn', () => {
  const { chat, doc } = build();
  chat.line({ channel: 'dm', name: 'Lan', text: 'chào bạn', mine: false, msgRef: 7, from: 12 });
  chat.line({ channel: 'dm', name: 'Lan', text: 'ừ nhé', mine: true, msgRef: 8, from: 12 });
  chat.line({ channel: 'bench', name: 'Minh', text: 'ê', msgRef: 9, from: 3 });
  const lines = chat.lines();
  const dm = lines.filter((l) => l.kind === 'dm');
  assert.equal(dm.length, 2, 'hai dòng DM có class .dm');
  assert.match(dm[0].text, /Lan → bạn/, 'tiền tố dmFrom');
  assert.match(dm[0].text, /chào bạn/);
  assert.match(dm[1].text, /Bạn → Lan/, 'tiền tố dmTo');
  const bench = lines.filter((l) => l.kind === 'bench');
  assert.equal(bench.length, 1, 'dòng ghế đá có class .bench');
  assert.match(bench[0].text, /Ghế đá/);
  assert.match(bench[0].text, /Minh/);
  const rows = doc.getElementById('chatLog').children;
  assert.equal(rows[0].dataset.msgRef, '7', 'msgRef giữ để báo cáo');
  chat.setBlocked(3, true, 'Minh');
  const before = chat.lines().length;
  chat.line({ channel: 'bench', name: 'Minh', text: 'ẩn', from: 3 });
  assert.equal(chat.lines().length, before, 'người đã chặn không hiện ở ghế đá');
});

test('D1-15: addMenuItem thêm mục vào menu Báo cáo/Chặn, visible + run đúng người', () => {
  const { chat, doc } = build();
  let ran = -1;
  chat.addMenuItem({ key: 'tea', label: () => t('teaInvite'), visible: (id) => id === 5, run: (id) => { ran = id; } });
  chat.showMenuFor(5, 'Lan', 0);
  const main = doc.getElementById('chatMenuMain');
  const tea = main.children.find((b) => b.textContent === t('teaInvite'));
  assert.ok(tea, 'phải có mục Mời trà đá trong menu');
  tea.click();
  assert.equal(ran, 5);
  chat.showMenuFor(6, 'Minh', 0);
  assert.equal(main.children.some((b) => b.textContent === t('teaInvite')), false, 'visible=false thì ẩn');
});

test('D1-15: focus ô nhập trên cảm ứng đẩy #chatBox lên trên bàn phím ảo (visualViewport)', () => {
  globalThis.window.visualViewport = { height: 400, offsetTop: 0, addEventListener() { } };
  globalThis.window.innerHeight = 800;
  try {
    const { chat, doc } = build({ isTouch: () => true });
    chat.open();
    const inp = doc.getElementById('chatInput');
    fire(inp, 'focus');
    assert.equal(doc.getElementById('chatBox').style.transform, 'translateY(-400px)');
    fire(inp, 'blur');
    assert.equal(doc.getElementById('chatBox').style.transform, '');
  } finally {
    delete globalThis.window.visualViewport;
    globalThis.window.innerHeight = 720;
  }
});

test('D1-15: nghe net.social dm/benchChat để in dòng (khi được truyền net.social)', () => {
  const subs = new Map();
  const net = { social: { on: (evt, fn) => { if (!subs.has(evt)) subs.set(evt, []); subs.get(evt).push(fn); } } };
  const { chat } = build({ net });
  assert.deepEqual([...subs.keys()].sort(), ['benchChat', 'dm']);
  for (const fn of subs.get('dm')) fn({ fno: 12, text: 'chào riêng', msgRef: 4, mine: false });
  for (const fn of subs.get('benchChat')) fn({ netId: 3, text: 'chào ghế', msgRef: 5 });
  const lines = chat.lines();
  assert.equal(lines.some((l) => l.kind === 'dm' && l.text.includes('chào riêng')), true);
  assert.equal(lines.some((l) => l.kind === 'bench' && l.text.includes('chào ghế')), true);
});
