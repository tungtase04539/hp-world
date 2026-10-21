// tests/net/quickpanel.test.mjs — Đợt 0 D0-9: phần THUẦN của bảng câu soạn sẵn (không cần DOM, không cần loader).
//   node --test tests/net/quickpanel.test.mjs
// Kiểm: PHRASE_GROUPS phủ đúng 1..44 một lần theo thứ tự; displayText (vi/en/câu soạn sẵn/câu thường/NFD/khoảng
// trắng thừa); modeNoteKey cho mọi lý do; mọi khoá i18n mà bảng có thể dùng đều có trong CẢ từ điển vi lẫn en.
// chat.js chỉ được chạm DOM trong createChat() — file này nạp nó ở node trần (không document) là đủ chứng minh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t, tf } from '../../js/i18n.js';
import { QUICK_PHRASES, phraseText, presetId } from '../../js/shared/quickchat.js';
import { PHRASE_GROUPS, displayText, modeNoteKey } from '../../js/ui/chat.js';

test('PHRASE_GROUPS: 7 nhóm, phủ đúng 1..44 một lần, theo thứ tự', () => {
  assert.equal(PHRASE_GROUPS.length, 7, 'phải có đúng 7 nhóm');
  const seen = [];
  for (const g of PHRASE_GROUPS) {
    assert.equal(g.length, 2, 'mỗi nhóm là [id đầu, id cuối]');
    assert.ok(Number.isInteger(g[0]) && Number.isInteger(g[1]) && g[0] <= g[1], `nhóm không hợp lệ: ${g}`);
    for (let id = g[0]; id <= g[1]; id++) seen.push(id);
  }
  assert.deepEqual(seen, Array.from({ length: 44 }, (_, i) => i + 1), '1..44, không trùng, không thiếu, đúng thứ tự');
  // mọi id trong nhóm đều có câu thật; và mọi câu đều nằm trong một nhóm
  for (const id of seen) assert.notEqual(phraseText(id, 'vi'), '', `thiếu câu id ${id}`);
  assert.equal(seen.length, QUICK_PHRASES.length);
});

test('displayText: tiếng Việt giữ nguyên chữ nhận được', () => {
  assert.equal(displayText('Xin chào!', 'vi'), 'Xin chào!');
  assert.equal(displayText('Chào cả nhà!', 'vi'), 'Chào cả nhà!');
  assert.equal(displayText('một câu người chơi tự gõ', 'vi'), 'một câu người chơi tự gõ');
  assert.equal(displayText('Xin chào!'), 'Xin chào!', 'mặc định là tiếng Việt');
  assert.equal(displayText('  Xin   chào!  ', 'vi'), '  Xin   chào!  ', 'tiếng Việt không chuẩn hoá lại chữ');
});

test('displayText: giao diện tiếng Anh + câu soạn sẵn → bản en', () => {
  assert.equal(displayText('Xin chào!', 'en'), 'Hello!');
  assert.equal(displayText('Chào cả nhà!', 'en'), 'Hi everyone!');
  assert.equal(displayText('Đi chợ Sắt không?', 'en'), 'Go to Sắt Market?');
  assert.equal(displayText('💃 (nhún nhảy)', 'en'), '💃 (dances)');
  for (const p of QUICK_PHRASES) assert.equal(displayText(p.vi, 'en'), p.en, `id ${p.id}`);
});

test('displayText: câu KHÔNG phải soạn sẵn thì giữ nguyên cả khi giao diện tiếng Anh', () => {
  assert.equal(displayText('hello there', 'en'), 'hello there');
  assert.equal(displayText('Xin chào các bạn nhé', 'en'), 'Xin chào các bạn nhé');
  assert.equal(displayText('', 'en'), '');
  assert.equal(displayText('xin chào!', 'en'), 'xin chào!', 'so khớp đúng chữ (phân biệt hoa thường)');
  for (const p of QUICK_PHRASES) assert.equal(displayText(p.en, 'en'), p.en, `câu en id ${p.id} không bị đổi`);
});

test('displayText: NFD và khoảng trắng thừa vẫn nhận ra câu soạn sẵn', () => {
  const nfd = 'Xin chào!'.normalize('NFD');
  assert.notEqual(nfd, 'Xin chào!', 'chuỗi NFD phải khác NFC');
  assert.equal(presetId(nfd), 1);
  assert.equal(displayText(nfd, 'en'), 'Hello!');
  assert.equal(displayText('  Xin   chào!  ', 'en'), 'Hello!');
  assert.equal(displayText('Đi  dạo hồ Tam Bạc không?\t', 'en'), phraseText(32, 'en'));
});

test('modeNoteKey: chỉ PRESET với lý do 1–6 mới có lời giải thích', () => {
  for (let r = 1; r <= 6; r++) assert.equal(modeNoteKey('preset', r), 'chatMode_' + r);
  assert.equal(modeNoteKey('preset', 0), '', 'lý do 0 = không có lời');
  assert.equal(modeNoteKey('preset', 7), '', 'lý do lạ = không có lời');
  assert.equal(modeNoteKey('preset', undefined), '');
  assert.equal(modeNoteKey('preset', 'ba'), '', 'không phải số = không có lời');
  for (let r = 0; r <= 6; r++) assert.equal(modeNoteKey('free', r), '', 'FREE không bao giờ có lời giải thích');
  // số của giao thức: CHAT_MODE.PRESET = 0, CHAT_MODE.FREE = 1
  for (let r = 1; r <= 6; r++) assert.equal(modeNoteKey(0, r), 'chatMode_' + r);
  assert.equal(modeNoteKey(1, 1), '');
});

test('mọi khoá i18n bảng câu có thể dùng đều có trong CẢ từ điển vi và en', () => {
  const src = readFileSync(new URL('../../js/i18n.js', import.meta.url), 'utf8');
  const viAt = src.indexOf('\n  vi: {');
  const enAt = src.indexOf('\n  en: {');
  assert.ok(viAt >= 0, 'không thấy từ điển vi trong js/i18n.js');
  assert.ok(enAt > viAt, 'không thấy từ điển en trong js/i18n.js');
  const viSrc = src.slice(viAt, enAt);
  const enSrc = src.slice(enAt);
  const has = (part, key) => new RegExp('(^|[\\s{,])' + key + '\\s*:').test(part);

  const keys = new Set(['chatPresetTitle']);
  for (let n = 1; n <= 7; n++) keys.add('chatGroup_' + n);
  for (let r = 1; r <= 6; r++) keys.add(modeNoteKey('preset', r));
  for (const k of keys) {
    assert.ok(has(viSrc, k), `thiếu khoá ${k} trong từ điển vi`);
    assert.ok(has(enSrc, k), `thiếu khoá ${k} trong từ điển en`);
    assert.notEqual(t(k), k, `t('${k}') phải có bản tiếng Việt`);
  }
  // câu chatMode_3 có {M} = số phút còn lại
  assert.notEqual(tf('chatMode_3', { M: 12 }), 'chatMode_3');
  assert.ok(tf('chatMode_3', { M: 12 }).includes('12'), 'chatMode_3 phải điền {M}');
});
