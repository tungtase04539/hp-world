// HOTFIX-M (chủ dự án 18/11, iOS): màn cảm ứng không tự bật bàn phím ảo.
// 1) hành vi của js/ui/soft_focus.js; 2) các chỗ đã soát phải gọi qua helper; 3) bánh cóc: thêm `.focus()` mới
// lên ô nhập mà không qua helper ⇒ test đỏ (dùng focusText, hoặc ghi lí do vào KEPT bên dưới).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { focusText, blurText, isTextEntry, coarsePointer } from '../js/ui/soft_focus.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const count = (text, re) => (text.match(re) || []).length;

function withMatchMedia(value, run) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  Object.defineProperty(globalThis, 'matchMedia', { configurable: true, writable: true, value });
  try { return run(); } finally { if (had) Object.defineProperty(globalThis, 'matchMedia', had); else delete globalThis.matchMedia; }
}
const pointer = (coarse, run) => withMatchMedia(query => ({ media: query, matches: coarse && query === '(pointer: coarse)' }), run);
function node(tagName, extra = {}) {
  return { tagName, calls: [], focus(options) { this.calls.push(['focus', options]); }, blur() { this.calls.push(['blur']); }, scrollIntoView(options) { this.calls.push(['scroll', options]); }, ...extra };
}
const names = el => el.calls.map(c => c[0]);

test('HFM isTextEntry: only controls that summon the on-screen keyboard or picker', () => {
  for (const type of [undefined, '', 'text', 'search', 'number', 'tel', 'email', 'url', 'password', 'date', 'time', 'TEXT']) assert.equal(isTextEntry(node('INPUT', { type })), true, 'input ' + type);
  for (const type of ['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image', 'hidden']) assert.equal(isTextEntry(node('INPUT', { type })), false, 'input ' + type);
  assert.equal(isTextEntry(node('TEXTAREA')), true);
  assert.equal(isTextEntry(node('textarea')), true);
  assert.equal(isTextEntry(node('SELECT')), true);
  assert.equal(isTextEntry(node('DIV', { isContentEditable: true })), true);
  assert.equal(isTextEntry(node('INPUT', { type: 'text', readOnly: true })), false);
  assert.equal(isTextEntry(node('TEXTAREA', { readOnly: true })), false);
  for (const tag of ['BUTTON', 'DIALOG', 'DIV', 'H1', 'A', 'CANVAS', 'SUMMARY']) assert.equal(isTextEntry(node(tag)), false, tag);
  assert.equal(isTextEntry(null), false);
  assert.equal(isTextEntry(undefined), false);
});

test('HFM coarsePointer: reads (pointer: coarse) and never throws', () => {
  assert.equal(pointer(true, coarsePointer), true);
  assert.equal(pointer(false, coarsePointer), false);
  assert.equal(withMatchMedia(undefined, coarsePointer), false, 'no matchMedia (node, old WebView)');
  assert.equal(withMatchMedia(() => { throw new Error('blocked'); }, coarsePointer), false, 'throwing matchMedia');
  assert.equal(withMatchMedia(() => null, coarsePointer), false, 'null MediaQueryList');
  assert.equal(withMatchMedia(query => ({ matches: query === '(hover: none)' }), coarsePointer), false, 'asks only about the primary pointer');
});

test('HFM focusText on a touch screen: text fields are NOT focused, everything else is', () => {
  pointer(true, () => {
    for (const el of [node('INPUT', { type: 'search' }), node('INPUT', { type: 'number' }), node('INPUT'), node('TEXTAREA'), node('SELECT'), node('P', { isContentEditable: true })]) {
      assert.equal(focusText(el), false);
      assert.deepEqual(names(el), ['scroll'], 'the field is only scrolled into view');
      assert.deepEqual(el.calls[0][1], { block: 'nearest', inline: 'nearest' });
    }
    const quiet = node('INPUT');
    assert.equal(focusText(quiet, { preventScroll: true }), false);
    assert.deepEqual(quiet.calls, [], 'preventScroll also suppresses the scroll');
    for (const el of [node('BUTTON'), node('DIALOG'), node('H1'), node('INPUT', { type: 'checkbox' }), node('INPUT', { type: 'button' }), node('INPUT', { type: 'text', readOnly: true })]) {
      assert.equal(focusText(el, { preventScroll: true }), true);
      assert.deepEqual(el.calls, [['focus', { preventScroll: true }]]);
    }
  });
});

test('HFM focusText with mouse/keyboard: unchanged focus behaviour', () => {
  pointer(false, () => {
    for (const el of [node('INPUT', { type: 'search' }), node('TEXTAREA'), node('SELECT'), node('BUTTON')]) {
      assert.equal(focusText(el), true);
      assert.deepEqual(el.calls, [['focus', undefined]]);
    }
  });
  const el = node('INPUT');
  assert.equal(withMatchMedia(undefined, () => focusText(el)), true, 'no matchMedia means desktop behaviour');
  assert.deepEqual(names(el), ['focus']);
});

test('HFM focusText/blurText tolerate missing or broken elements', () => {
  for (const coarse of [true, false]) pointer(coarse, () => {
    for (const el of [null, undefined, {}, { tagName: 'INPUT' }]) { assert.equal(focusText(el), false); assert.equal(blurText(el), false); }
    assert.equal(focusText(node('BUTTON', { focus() { throw new Error('detached'); } })), false);
    assert.equal(focusText({ tagName: 'INPUT', focus() {} }), !coarse, 'an element without scrollIntoView is fine');
  });
  pointer(true, () => assert.equal(blurText(node('INPUT', { blur() { throw new Error('detached'); } })), false));
});

test('HFM blurText: only drops the keyboard on a touch screen, only for text fields', () => {
  pointer(true, () => {
    const field = node('INPUT', { type: 'search' }), area = node('TEXTAREA'), button = node('BUTTON');
    assert.equal(blurText(field), true); assert.deepEqual(names(field), ['blur']);
    assert.equal(blurText(area), true); assert.deepEqual(names(area), ['blur']);
    assert.equal(blurText(button), false); assert.deepEqual(button.calls, []);
  });
  pointer(false, () => {
    const field = node('INPUT');
    assert.equal(blurText(field), false);
    assert.deepEqual(field.calls, [], 'desktop keeps focus for keyboard users');
  });
});

// [tệp, đường import tương đối, [mẫu cũ phải biến mất…], [[mẫu mới, số lần]…]]
const SITES = [
  ['js/brand.js', './ui/soft_focus.js', [/\$\('brandYear'\)\.focus\(/], [[/focusText\(\$\('brandYear'\)\)/g, 2]]],
  ['js/entry_v2.js', './ui/soft_focus.js', [/\bname\.focus\(/, /: alert\)\.focus\(/], [[/focusText\(name\)/g, 2], [/focusText\(form\.hidden \? alert : /g, 1]]],
  ['js/match4v4/view.js', '../ui/soft_focus.js', [/\bfield\.focus\(/], [[/focusText\(field\)/g, 1]]],
  ['js/net/net.js', '../ui/soft_focus.js', [/\$\('mpNick'\)\.focus\(/], [[/focusText\(\$\('mpNick'\)\)/g, 1]]],
  ['js/net/registration.js', '../ui/soft_focus.js', [/\binput\.focus\(/], [[/focusText\(input\)/g, 1], [/input\.inputMode = 'numeric'/g, 1]]],
  ['js/nq/role/picker.js', '../../ui/soft_focus.js', [/\b(name|field)\.focus\(/], [[/focusText\(name\)/g, 1], [/focusText\(field\)/g, 1]]],
  ['js/map2/index.js', '../ui/soft_focus.js', [/\$\('map2Search'\)\.focus\(/, /pointer: coarse/], [[/focusText\(\$\('map2Search'\)\)/g, 1], [/blurText\(\$\('map2Search'\)\)/g, 1]]],
  ['js/home.js', './ui/soft_focus.js', [/querySelector\('select'\)\?\.focus\(/], [[/focusText\(editor\.querySelector\('select'\)\)/g, 1]]],
  ['js/phone/messages.js', '../ui/soft_focus.js', [/\bselect\.focus\(/], [[/focusText\(select\)/g, 1]]],
  ['js/ui/friends.js', './soft_focus.js', [], [[/blurText\(E\.codeIn\)/g, 1]]],
  ['js/phone/friends.js', '../ui/soft_focus.js', [], [[/blurText\(input\)/g, 1]]],
];

for (const [file, specifier, gone, present] of SITES) {
  test('HFM audited call site uses the shared helper: ' + file, () => {
    const source = read(file);
    const imports = source.match(/import\s*\{[^}]*\}\s*from\s*'([^']*soft_focus\.js)'/);
    assert.ok(imports, file + ' imports soft_focus.js');
    assert.equal(imports[1], specifier);
    assert.equal(path.join(root, path.dirname(file), specifier), path.join(root, 'js/ui/soft_focus.js'), 'the specifier resolves to the helper');
    for (const re of gone) assert.doesNotMatch(source, re, file + ' still focuses a text field directly');
    for (const [re, n] of present) assert.equal(count(source, re), n, file + ' ' + re);
  });
}

// Chỗ cố ý GIỮ `.focus()` trực tiếp lên ô nhập (đã soát 18/11) — tệp → [số lần, lí do].
const KEPT = new Map([
  ['js/entry.js', [2, 'YEAR1 Task 1: focus the year only after submitting an age; PUBFIX1 M05 and the coarse-pointer name guard remain']],
  ['js/entry_v2.js', [1, 'YEAR1 Task 1: focus the year only after submitting an age, including touch']],
  ['js/ui/chat.js', [2, 'người chơi tự bấm nút chat / phím T để gõ; luồng bàn phím điện thoại đã thiết kế ở D1-15']],
  ['js/gfx/bench.js', [1, 'trang đo dev: textarea readOnly, đường lùi sao chép khi clipboard bị chặn']],
  ['js/nq/timeline/ui.js', [1, 'input type=button (thẻ kéo thả), không phải ô chữ']],
]);
// Tên biến thường dùng cho ô nhập. Nút/khung/tiêu đề không khớp nên không bị bắt nhầm.
const DIRECT = /(?:\b(?:inp|input|textarea|area|field|codeIn|nameInput|yearInput|nickInput|search|searchInput|composer|year|nick|code|query|name)|\$\('[A-Za-z0-9]*(?:Search|Nick|Year|Input|Code|Name)'\))\??\.focus\(/g;

function jsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir + '/' + entry.name;
    if (entry.isDirectory()) jsFiles(rel, out); else if (entry.name.endsWith('.js')) out.push(rel);
  }
  return out;
}

test('HFM ratchet: no new direct .focus() on a text field anywhere in js/', () => {
  const found = [];
  for (const file of jsFiles('js')) {
    if (file === 'js/ui/soft_focus.js') continue;
    const n = count(read(file), DIRECT);
    if (n) found.push([file, n]);
  }
  const expected = [...KEPT].map(([file, [n]]) => [file, n]);
  assert.deepEqual(found.sort(), expected.sort(), 'dùng focusText() của js/ui/soft_focus.js, hoặc thêm vào KEPT kèm lí do');
});

test('HFM no autofocus attribute in shipped markup or generated DOM', () => {
  assert.doesNotMatch(read('index.html'), /\bautofocus\b/i);
  for (const file of jsFiles('js')) assert.doesNotMatch(read(file), /\bautofocus\s*=|\.autofocus\b|setAttribute\('autofocus'/i, file);
});

test('HFM helper is dependency-free and passes the dist word filter', () => {
  const source = read('js/ui/soft_focus.js');
  assert.doesNotMatch(source, /^\s*import\s/m, 'no imports: cheap to load from the landing page');
  assert.doesNotMatch(source, /iPhone|iPad/);
});
