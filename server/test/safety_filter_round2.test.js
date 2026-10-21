// Vòng sửa 2 của Đợt 0 — F-A2: chữ Latin giả (Latin Extended-C/D/E, Phonetic Extensions, các khối Latin bổ sung …)
// lách bộ dò handle trong chat. Hợp đồng (DECISIONS của Opus, D0-1 vòng 2):
//   1. MỌI chữ cái thuộc Script=Latin và \p{L} trên U+007F mà KHÔNG phải chữ Việt đều được fold() đánh conf = true,
//      nên câu chat chứa nó luôn có lý do 'mixed_script' (không còn kẽ hở của bảng liệt kê tay).
//   2. Một chữ giả như vậy có thể đứng thay BẤT KỲ chữ nào của tên nền tảng: "<ch>alo không" bị chặn 'handle', kể cả
//      khi bảng CONFUSE không biết chữ đó.
//   3. Chữ Việt (kể cả đủ dấu) và câu chat thường không bị ảnh hưởng: không thêm lý do nào.
// "Chữ Việt" = đ/Đ, hoặc một chữ có NFD là gốc ASCII a–z + CHỈ các dấu Việt. Định nghĩa được viết lại ở đây (không
// nhập helper riêng của module) để test kiểm đúng hợp đồng chứ không kiểm chính mã.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, checkNickname, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';

setLists(readFilterDir().lists);

const VIET_MARK = new Set(['̀', '́', '̃', '̉', '̣', '̂', '̆', '̛']);
const LATIN = /\p{Script=Latin}/u;
const LETTER = /\p{L}/u;

function isViet(ch) {
  const low = ch.toLowerCase();
  if (low === 'đ') return true;
  const d = [...low.normalize('NFD')];
  if (!d.length || d[0] < 'a' || d[0] > 'z') return false;
  for (let i = 1; i < d.length; i++) if (!VIET_MARK.has(d[i])) return false;
  return true;
}

// every code point U+0080–U+1FFFF that is a letter of the Latin script and not a Vietnamese letter
let cache = null;
function lookAlikes() {
  if (cache) return cache;
  const out = [];
  for (let cp = 0x80; cp <= 0x1ffff; cp++) {
    if (cp >= 0xd800 && cp <= 0xdfff) continue;   // surrogates are not characters
    const ch = String.fromCodePoint(cp);
    if (!LATIN.test(ch) || !LETTER.test(ch)) continue;
    if (isViet(ch)) continue;
    out.push(ch);
  }
  return (cache = out);
}

const cpName = (ch) => `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;

test('F-A2 property 1: every non-Vietnamese Latin letter is mixed-script in chat', () => {
  const all = lookAlikes();
  const fails = [];
  for (const ch of all) {
    const r = analyzeChat('a' + ch + 'b');
    if (!r.reasons.includes('mixed_script')) fails.push(`${cpName(ch)} ${JSON.stringify(ch)} → ${r.action} [${r.reasons.join(',')}]`);
  }
  assert.equal(fails.length, 0,
    `${fails.length}/${all.length} Latin look-alike letter(s) not mixed-script; first 20:\n${fails.slice(0, 20).join('\n')}`);
});

test('F-A2 property 2: a look-alike letter stands for any letter of a platform name', () => {
  const all = lookAlikes();
  const fails = [];
  for (const ch of all) {
    const s = ch + 'alo không';
    const r = analyzeChat(s);
    if (r.action !== 'block' || !r.reasons.includes('handle')) {
      fails.push(`${cpName(ch)} ${JSON.stringify(s)} → ${r.action} [${r.reasons.join(',')}]`);
    }
  }
  assert.equal(fails.length, 0,
    `${fails.length}/${all.length} Latin look-alike letter(s) did not block a disguised platform name; first 20:\n${fails.slice(0, 20).join('\n')}`);
});

test('F-A2: the reported messages are blocked as handle + mixed_script', () => {
  const lines = ['ⱬalo không', 'ᶎalo không', 'ᵶalo không', 'zaᶅo không', 'łalo không',
    // round 1 must stay fixed
    'ᴢalo không', 'Ƶalo không', 'zaɭo không', 'cho xin ᴢalo', 'ib ᴢalo 0912'];
  for (const s of lines) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'block', `${JSON.stringify(s)} → ${r.action} [${r.reasons.join(',')}]`);
    assert.ok(r.reasons.includes('handle'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
    assert.ok(r.reasons.includes('mixed_script'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
  }
  // letters outside the hand-written table are covered by the general rule too
  for (const s of ['ꞔalo không', 'ⱶalo không']) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'block', `${JSON.stringify(s)} → ${r.action} [${r.reasons.join(',')}]`);
    assert.ok(r.reasons.includes('handle'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
  }
});

test('F-A2: a look-alike stands for any letter, at any position, also when spaced or punctuated', () => {
  for (const s of ['zⱬlo không', 'zaⱬo không', 'ⱬalo không', 'ⱬ a l o không', 'ⱬ.alo không', 'ⱬ-alo không']) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'block', `${JSON.stringify(s)} → ${r.action} [${r.reasons.join(',')}]`);
    assert.ok(r.reasons.includes('handle'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
  }
});

test('F-A2: the English word "line" still needs contact context after a look-alike', () => {
  // a plain "line" is an ordinary English word …
  assert.equal(analyzeChat('line').action, 'pass');
  // … and so is a look-alike spelling of it (mixed-script, but not a contact share by itself)
  const lone = analyzeChat('ⱡine');   // ⱡ → l via CONFUSE
  assert.equal(lone.action, 'pass');
  // with a contact verb it is a handle, exactly like plain "line"
  assert.equal(analyzeChat('add ⱡine').reasons.includes('handle'), true);
});

test('F-A2: ordinary Vietnamese still passes with no mixed_script', () => {
  const lines = [
    'xin chào bạn', 'đường Lạch Tray đông quá', 'Nguyễn Văn Đức', 'café sữa đá ngon', 'đi Đồ Sơn không',
    'phải', 'mình phải qua nhà bạn', 'trường mình hôm nay nghỉ', 'quảng trường đông vui',
    'anh Trường đá bóng giỏi', 'học bài xong rồi', 'nghỉ học hôm nay', 'môi trường sạch đẹp',
    'chiến trường xưa giờ yên bình', 'trường hợp này hiếm', 'ra trường năm sau',
    'ban oi di choi khong', 'toi thich an banh da cua', 'chuc moi nguoi buoi toi vui ve',
    'quang truong dong nguoi', 'truong minh hom nay nghi', 'cai nay hay qua',
  ];
  for (const s of lines) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'pass', `${JSON.stringify(s)} → ${r.action} [${r.reasons.join(',')}]`);
    assert.ok(!r.reasons.includes('mixed_script'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
  }
});

test('F-A2: nicknames keep refusing look-alike letters as chars', () => {
  for (const n of ['Ⱬalo Lan', 'ᶎalo Lan', 'ᵶalo Lan', 'Zaᶅo Lan', 'łalo Lan']) {
    assert.equal(checkNickname(n).reason, 'chars', n);
  }
});
