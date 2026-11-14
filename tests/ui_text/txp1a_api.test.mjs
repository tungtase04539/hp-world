import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const moduleUrl = new URL('../../js/shared/ui_text.js', import.meta.url);
let api;
try {
  api = await import(moduleUrl.href);
} catch (error) {
  if (error?.code === 'ERR_MODULE_NOT_FOUND' && error.url === moduleUrl.href) {
    assert.fail('TXP1a ui_text module missing');
  }
  throw error;
}

const {
  contentTable, loadContentTable, contentText, userText, uiFormat, uiUpper,
  uiSlice, uiJoin, uiWrap, isUiText, uiPlain, drawUiText, setUiText,
  UI_TEXT_MODERATORS,
} = api;
const tag = text => userText({ ok: true, text });
const throwsCode = (fn, code) => assert.throws(fn, {
  name: 'TypeError', message: 'ui_text_' + code,
});

test('(1) contentText resolves languages, paths, nested nodes and NFC', () => {
  const table = contentTable({
    title: { vi: 'Xin ch\u00e0o', en: 'Hello' },
    fallback: { vi: 'Ti\u1ebfng Vi\u1ec7t' },
    emptyEnglish: { vi: 'D\u1ef1 ph\u00f2ng', en: '' },
    blankEnglish: { vi: 'D\u1ef1 ph\u00f2ng', en: '  ' },
    groups: [{ domain: 'A\u0300', rows: [{ vi: 'M\u01b0a', en: 'Rain' }] }],
    'literal.key': 'Dotted',
  }, 'content/nq/txp1a.json');
  assert.equal(uiPlain(contentText(table, 'title')), 'Xin ch\u00e0o');
  assert.equal(uiPlain(contentText(table, 'title', 'en')), 'Hello');
  assert.equal(uiPlain(contentText(table, 'fallback', 'en')), 'Ti\u1ebfng Vi\u1ec7t');
  for (const key of ['emptyEnglish', 'blankEnglish']) {
    assert.equal(uiPlain(contentText(table, key, 'en')), 'D\u1ef1 ph\u00f2ng');
  }
  assert.equal(uiPlain(contentText(table, 'groups.0.rows.0', 'en')), 'Rain');
  assert.equal(uiPlain(contentText(table, ['groups', 0, 'domain'])), '\u00c0');
  assert.equal(uiPlain(contentText(table.groups[0], 'domain')), '\u00c0');
  assert.equal(uiPlain(contentText(table.groups, [0, 'domain'])), '\u00c0');
  assert.equal(uiPlain(contentText(table, ['literal.key'])), 'Dotted');
});

test('(1) contentText rejects unregistered, missing, non-text and blank leaves', () => {
  const table = contentTable({ number: 3, nil: null, object: {},
    badPair: { vi: 4, en: 'Text' }, empty: '', blank: ' \n\t' }, 'content/nq/errors.json');
  for (const value of [{}, [], null, undefined, 'x', tag('x')]) {
    throwsCode(() => contentText(value, 'x'), 'unregistered');
  }
  for (const key of ['missing', 'number', 'nil', 'object', 'badPair', 'toString',
    '__proto__', [], [null], [1.5], 4, null]) {
    throwsCode(() => contentText(table, key), 'key');
  }
  for (const key of ['empty', 'blank']) throwsCode(() => contentText(table, key), 'empty');
  throwsCode(() => contentText(table, 'empty', 'fr'), 'lang');
});

test('(2) tables are cloned, recursively frozen and cached by source and path', () => {
  const source = { rows: [{ title: { vi: 'G\u1ed1c', en: 'Original' } }] };
  const table = contentTable(source, 'content/nq/frozen.json');
  assert.notEqual(table, source);
  for (const node of [table, table.rows, table.rows[0], table.rows[0].title]) {
    assert.ok(Object.isFrozen(node));
  }
  source.rows[0].title.vi = 'Changed';
  source.rows.push({ title: 'Added' });
  assert.equal(uiPlain(contentText(table, 'rows.0.title')), 'G\u1ed1c');
  assert.equal(table.rows.length, 1);
  assert.equal(contentTable(source, 'content/nq/frozen.json'), table);
  throwsCode(() => contentTable(source, 'content/nq/other.json'), 'path');
  assert.throws(() => { table.rows[0].title.vi = 'Changed'; }, TypeError);
  assert.throws(() => table.rows.push({}), TypeError);
  const array = contentTable(['First', { domain: 'Second' }], 'content/array.json');
  assert.equal(uiPlain(contentText(array[1], 'domain')), 'Second');
  const cycle = {}; cycle.self = cycle; cycle.title = 'Cycle';
  const clonedCycle = contentTable(cycle, 'content/cycle.json');
  assert.equal(clonedCycle.self, clonedCycle);
  assert.ok(Object.isFrozen(clonedCycle));
});

test('(2) invalid paths and table roots have exact errors', () => {
  for (const path of ['content/../x.json', 'js/a.json', 'content/A.json',
    '/content/x.json', 'content/x.json?x', null, {}]) {
    throwsCode(() => contentTable({}, path), 'path');
  }
  for (const value of [null, undefined, 1, 'x', true, new Map(), new (class {})()]) {
    throwsCode(() => contentTable(value, 'content/root.json'), 'table');
  }
  const source = Object.create(null); source.title = 'Null prototype';
  assert.equal(uiPlain(contentText(contentTable(source, 'content/null.json'), 'title')), 'Null prototype');
});

test('(3) loading uses the root URL, coalesces fetches, and validates before fetch', async () => {
  const original = globalThis.fetch;
  const calls = [];
  try {
    globalThis.fetch = async (...args) => {
      calls.push(args);
      assert.ok(args[0] instanceof URL);
      return { ok: true, json: async () => ({ title: 'A\u0300' }) };
    };
    assert.equal(loadContentTable.length, 1);
    const [one, two] = await Promise.all([
      loadContentTable('content/nq/x.json'), loadContentTable('content/nq/x.json'),
    ]);
    assert.equal(one, two);
    assert.equal(await loadContentTable('content/nq/x.json'), one);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].length, 1);
    assert.equal(calls[0][0].href, new URL('../../content/nq/x.json', moduleUrl).href);
    assert.equal(uiPlain(contentText(one, 'title')), '\u00c0');
    for (const path of ['content/../x.json', 'js/a.json', 'content/A.json']) {
      await assert.rejects(loadContentTable(path), { name: 'TypeError', message: 'ui_text_path' });
    }
    assert.equal(calls.length, 1);
    globalThis.fetch = async () => { calls.push([]); return { ok: false }; };
    await assert.rejects(loadContentTable('content/nq/unavailable.json'), {
      name: 'TypeError', message: 'ui_text_fetch',
    });
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test('(4) sinks forward only minted NFC strings and finite widths', () => {
  const calls = [];
  const ctx = {
    fillText(...args) { calls.push(['fill', ...args]); },
    strokeText(...args) { calls.push(['stroke', ...args]); },
  };
  const t = tag('A\u0300');
  assert.ok(Object.isFrozen(t));
  assert.deepEqual(Object.keys(t), []);
  assert.equal(drawUiText(ctx, t, 2, 3, 40), undefined);
  assert.equal(drawUiText(ctx, t, 2, 3, 0, { stroke: true }), undefined);
  for (const width of [undefined, NaN, Infinity, -Infinity, '40', null]) {
    assert.equal(drawUiText(ctx, t, 2, 3, width), undefined);
    assert.equal(drawUiText(ctx, t, 2, 3, width, { stroke: true }), undefined);
  }
  assert.deepEqual(calls, [
    ['fill', '\u00c0', 2, 3, 40], ['stroke', '\u00c0', 2, 3, 0],
    ...Array.from({ length: 6 }, () => [['fill', '\u00c0', 2, 3], ['stroke', '\u00c0', 2, 3]]).flat(),
  ]);
  const writes = [];
  const el = { set textContent(value) { writes.push(value); } };
  assert.equal(setUiText(el, t), undefined);
  assert.deepEqual(writes, ['\u00c0']);
});

test('(4) untagged, forged, proxy and externally constructed values cannot reach sinks', () => {
  const t = tag('Text');
  let touched = 0;
  const ctx = {
    get fillText() { touched++; return () => { touched++; }; },
    get strokeText() { touched++; return () => { touched++; }; },
  };
  const el = { set textContent(value) { touched++; } };
  const revoked = Proxy.revocable({}, {}); revoked.revoke();
  for (const value of ['x', { s: 'x' }, Object.create(Object.getPrototypeOf(t)),
    new Proxy(t, {}), revoked.proxy, null, undefined, 3, Symbol()]) {
    assert.equal(isUiText(value), false);
    throwsCode(() => uiPlain(value), 'untagged');
    throwsCode(() => drawUiText(ctx, value, 0, 0), 'untagged');
    throwsCode(() => drawUiText(ctx, value, 0, 0, 10, { stroke: true }), 'untagged');
    throwsCode(() => setUiText(el, value), 'untagged');
  }
  throwsCode(() => new t.constructor('x'), 'mint');
  throwsCode(() => new t.constructor('x', Symbol()), 'mint');
  assert.equal(touched, 0);
  assert.equal(isUiText(t), true);
  for (const coerce of [() => `${t}`, () => '' + t, () => String(t),
    () => t.toString(), () => t.valueOf(), () => t[Symbol.toPrimitive]('number')]) {
    throwsCode(coerce, 'coerce');
  }
});

test('(5) userText accepts only exact, nonblank moderator verdicts within 500 code points', () => {
  const t = userText({ ok: true, text: 'xin ch\u00e0o' });
  assert.ok(isUiText(t));
  assert.equal(uiPlain(t), 'xin ch\u00e0o');
  assert.equal(uiPlain(tag('A\u0300')), '\u00c0');
  assert.ok(isUiText(tag('\ud83d\ude00'.repeat(500))));
  for (const verdict of [{ ok: false, text: 'x' }, { ok: 'true', text: 'x' },
    { ok: true, text: 5 }, { ok: true, text: '' }, { ok: true, text: ' \n\t' },
    { ok: true, text: '\ud83d\ude00'.repeat(501) }, null, undefined,
    { get ok() { throw Error('getter'); } },
    { ok: true, get text() { throw Error('getter'); } }]) {
    assert.equal(userText(verdict), null);
  }
  const revoked = Proxy.revocable({}, {}); revoked.revoke();
  assert.equal(userText(revoked.proxy), null);
});

test('(6) format accepts minted text, finite numbers and short letterless strings', () => {
  const t = tag('N\u0103m {year}: {label} {year}');
  assert.equal(uiPlain(uiFormat(t, { year: 2026, label: tag('M\u1edbi') })), 'N\u0103m 2026: M\u1edbi 2026');
  assert.equal(uiPlain(uiFormat(tag('{year}'), { year: '2025\u20132026' })), '2025\u20132026');
  assert.equal(uiPlain(uiFormat(tag('{n}'), { n: -1.25 })), '-1.25');
  assert.equal(uiPlain(uiFormat(tag('{n}'), { n: '\ud83d\ude00'.repeat(32) })), '\ud83d\ude00'.repeat(32));
  assert.equal(uiPlain(uiFormat(tag('A{mark}'), { mark: '\u0300' })), '\u00c0');
  assert.equal(uiPlain(uiFormat(tag('Text'), {})), 'Text');
  for (const vars of [{ year: 'word' }, { year: '\u0111' }, { year: '\u6c34' },
    { year: '1'.repeat(33) }, { year: '\ud83d\ude00'.repeat(33) },
    { year: NaN }, { year: Infinity }, { year: {} }, {}, { unknown: 2026 },
    { year: 2026, extra: 1 }, null, undefined]) {
    throwsCode(() => uiFormat(tag('{year}'), vars), 'format');
  }
  const inherited = Object.create({ year: 2026 });
  throwsCode(() => uiFormat(tag('{year}'), inherited), 'format');
});

test('(6) upper, slice and join preserve branding and enforce their bounds', () => {
  assert.equal(uiPlain(uiUpper(tag('\u0111\u01b0\u1eddng'))), '\u0110\u01af\u1edcNG');
  const t = tag('a\ud83d\ude00b');
  assert.equal(uiPlain(uiSlice(t, 1, 3)), '\ud83d\ude00');
  assert.equal(uiPlain(uiSlice(t, 0, 4)), 'a\ud83d\ude00b');
  for (const [a, b] of [[0, 2], [2, 3], [-1, 2], [0, 5], [3, 1], [0.5, 3], [0, NaN]]) {
    throwsCode(() => uiSlice(t, a, b), 'slice');
  }
  throwsCode(() => uiSlice(t, 1, 1), 'empty');
  assert.equal(uiPlain(uiJoin([tag('M\u01b0a'), tag('N\u1eafng')], ' \u00b7 ')), 'M\u01b0a \u00b7 N\u1eafng');
  assert.equal(uiPlain(uiJoin([tag('A'), tag('\u0300')])) , '\u00c0');
  for (const sep of ['v\u00e0', '1'.repeat(9), null]) {
    throwsCode(() => uiJoin([t], sep), 'join');
  }
  for (const parts of [[], 'x', [t, 'x'], new Array(1)]) {
    assert.throws(() => uiJoin(parts), TypeError);
  }
  throwsCode(() => uiUpper('x'), 'untagged');
  throwsCode(() => uiSlice('x', 0, 1), 'untagged');
  throwsCode(() => uiFormat('x', {}), 'untagged');
});

const segmenter = new Intl.Segmenter('vi', { granularity: 'grapheme' });
const graphemes = value => Array.from(segmenter.segment(value), item => item.segment);
const measure = value => graphemes(value).length;

test('(7) wrapping preserves spaces, word opportunities, clusters and overwide graphemes', () => {
  assert.deepEqual(uiWrap(tag('ab cd'), 3, measure).map(uiPlain), ['ab ', 'cd']);
  assert.deepEqual(uiWrap(tag('abcdefgh'), 3, measure).map(uiPlain), ['abc', 'def', 'gh']);
  assert.deepEqual(uiWrap(tag('ab   cd'), 2, measure).map(uiPlain), ['ab   ', 'cd']);
  assert.deepEqual(uiWrap(tag('ab cd'), Infinity, measure).map(uiPlain), ['ab cd']);
  const wide = line => graphemes(line).reduce((n, g) => n + (g === '\ud83d\ude00' ? 9 : 1), 0);
  assert.deepEqual(uiWrap(tag('a\ud83d\ude00b'), 3, wide).map(uiPlain), ['a', '\ud83d\ude00', 'b']);
  assert.deepEqual(uiWrap(tag('abc'), 2, measure, { maxLines: 0 }), []);
  throwsCode(() => uiWrap(tag('a\n\u0300b'), 1, measure), 'wrap');
  for (const [maxW, fn, options] of [[-1, measure, {}], [NaN, measure, {}],
    [3, null, {}], [3, measure, { maxLines: 1.5 }], [3, () => NaN, {}]]) {
    throwsCode(() => uiWrap(tag('abc'), maxW, fn, options), 'wrap');
  }
});

test('(7) 200 fixed-seed Unicode cases preserve every grapheme and bounded prefix', () => {
  let seed = 0x71a31;
  const next = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
  const atoms = ['A\u0300', '\u0111u\u031bo\u031b\u0300ng', 'mo\u031b\u0301i',
    '\ud83d\udc69\u200d\ud83d\udcbb', '\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67',
    '\ud83c\uddfb\ud83c\uddf3', 'abcdefghijklmnopqrstuv', ' ', '  ', 'x'];
  for (let i = 0; i < 200; i++) {
    let input = 'A\u0300';
    const count = 5 + next(35);
    for (let j = 0; j < count; j++) input += atoms[next(atoms.length)];
    const t = contentText(contentTable({ text: input }, 'content/nq/property.json'), 'text');
    const maxW = 1 + next(12);
    const lines = uiWrap(t, maxW, measure);
    assert.ok(Object.isFrozen(lines), 'frozen result ' + i);
    assert.equal(lines.map(uiPlain).join(''), input.normalize('NFC'), 'join ' + i);
    for (const line of lines) {
      assert.ok(isUiText(line), 'minted line ' + i);
      assert.ok(Object.isFrozen(line));
      const plain = uiPlain(line);
      assert.ok(measure(plain.trimEnd()) <= maxW || graphemes(plain).length === 1, 'width ' + i);
      assert.doesNotMatch(plain, /^[\u0300-\u036f]/, 'combining start ' + i);
    }
    const maxLines = 1 + next(4);
    const limited = uiWrap(t, maxW, measure, { maxLines });
    assert.ok(Object.isFrozen(limited));
    assert.ok(limited.length <= maxLines);
    assert.ok(uiPlain(t).startsWith(limited.map(uiPlain).join('')), 'prefix ' + i);
    assert.deepEqual(limited.map(uiPlain), lines.slice(0, maxLines).map(uiPlain));
  }
});

test('(8) module import defers fetch, cloning and segmentation', async () => {
  const fetch = globalThis.fetch, clone = globalThis.structuredClone, Segmenter = Intl.Segmenter;
  const unexpected = () => assert.fail('import-time operation');
  try {
    globalThis.fetch = unexpected;
    globalThis.structuredClone = unexpected;
    Intl.Segmenter = unexpected;
    const inert = await import(moduleUrl.href + '?inert');
    assert.equal(inert.loadContentTable.length, 1);
  } finally {
    globalThis.fetch = fetch;
    globalThis.structuredClone = clone;
    Intl.Segmenter = Segmenter;
  }
});

test('(8) exact exports, moderator pin, ASCII and classifier sink shapes', () => {
  assert.deepEqual(Object.keys(api).sort(), [
    'contentTable', 'loadContentTable', 'contentText', 'userText', 'uiFormat',
    'uiUpper', 'uiSlice', 'uiJoin', 'uiWrap', 'isUiText', 'uiPlain',
    'drawUiText', 'setUiText', 'UI_TEXT_MODERATORS',
  ].sort());
  assert.deepEqual(UI_TEXT_MODERATORS, ['js/nq/board/rules.js#checkBoardText', 'js/shared/board_text.js#checkBoardText']);
  assert.ok(Object.isFrozen(UI_TEXT_MODERATORS));
  const source = readFileSync(moduleUrl, 'utf8');
  assert.ok(source.split('\n').includes("export const UI_TEXT_MODERATORS = Object.freeze(['js/nq/board/rules.js#checkBoardText', 'js/shared/board_text.js#checkBoardText']);"));
  assert.doesNotMatch(source, /[^\x00-\x7f]/);
  assert.doesNotMatch(source, /^\s*import\s|\bimport\s*\(|\bexport\s*[*{]/m);
  assert.doesNotMatch(source, /\b[A-Za-z_$][\w$]*(?:Sign|Board|Band|Banner|Plate|Plaque)\b/);
  assert.doesNotMatch(source, /innerHTML/);
  assert.equal([...source.matchAll(/\bfunction textOf\(/g)].length, 1);
  assert.match(source, /^function textOf\(t\)/m);
  assert.doesNotMatch(source, /\btextOf\s*=/);
  const sinks = [...source.matchAll(/ctx\.(?:fillText|strokeText)\(textOf\(t\), x, y(?:, maxW)?\)/g)].map(m => m[0]);
  assert.deepEqual(sinks.sort(), [
    'ctx.strokeText(textOf(t), x, y, maxW)', 'ctx.strokeText(textOf(t), x, y)',
    'ctx.fillText(textOf(t), x, y, maxW)', 'ctx.fillText(textOf(t), x, y)',
  ].sort());
  assert.equal([...source.matchAll(/\bfillText\b/g)].length, 2);
  assert.equal([...source.matchAll(/\bstrokeText\b/g)].length, 2);
  assert.equal([...source.matchAll(/\btextContent\b/g)].length, 1);
  assert.equal([...source.matchAll(/el\.textContent = textOf\(t\);/g)].length, 1);
  for (const call of source.matchAll(/\btextOf\(([^)]*)\)/g)) assert.match(call[1], /^[A-Za-z_$][\w$]*$/);
});
