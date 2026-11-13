await import('../net/register.mjs');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const { contentTable, contentText, uiFormat, uiWrap, uiPlain } = await import('../../js/shared/ui_text.js');
const { checkContent, releaseText, compileRules } = await import('../../tools/build_pages.mjs');
const badgeURL = new URL('../../js/nq/visit/badge.js', import.meta.url);
const { drawBadge } = fs.existsSync(badgeURL) ? await import(badgeURL) : { drawBadge() {} };

function recording() {
  const fills = [], arcs = [];
  const ctx = new Proxy({}, {
    get(target, key) {
      if (Object.hasOwn(target, key)) return target[key];
      if (key === 'measureText') return plain => {
        assert.equal(typeof plain, 'string', 'uiWrap measure receives plain strings');
        return { width: Array.from(plain).length * Number(/([0-9.]+)px/.exec(target.font)[1]) * 0.55 };
      };
      if (key === 'fillText') return (text, x, y, width) => fills.push({
        text, x, y, width, pixels: Number(/([0-9.]+)px/.exec(target.font)[1]), color: target.fillStyle,
      });
      if (key === 'arc') return (x, y, radius) => arcs.push({ x, y, radius, lineWidth: target.lineWidth });
      return () => {};
    },
  });
  return { ctx, fills, arcs };
}

test('NQ09 badge: uiWrap can split U+00A0 at the grapheme fallback', () => {
  const table = contentTable({ sample: 'A\u00a0B' }, 'content/nq/visit.json');
  const lines = uiWrap(contentText(table, 'sample'), 2, plain => Array.from(plain).length);
  assert.deepEqual(lines.map(uiPlain), ['A\u00a0', 'B']);
});

test('NQ09 badge: release text passes checkContent', () => {
  const file = 'js/nq/visit/badge.js';
  const source = fs.existsSync(badgeURL) ? fs.readFileSync(badgeURL, 'utf8') : '';
  assert.ok(source, 'NQ09 badge implementation must exist for the release check');
  const manifest = JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json', import.meta.url), 'utf8'));
  assert.deepEqual(checkContent(file, releaseText(file, source).check, compileRules(manifest), source).errors, []);
});

test('NQ09 badge: sinks refuse untagged text', async () => {
  // Expose the actual private layout helper in memory, keeping its API imports.
  // This reaches the same text path without adding a production injection seam.
  assert.ok(fs.existsSync(badgeURL), 'NQ09 badge implementation must refuse untagged text');
  const source = fs.readFileSync(badgeURL, 'utf8').replace(/(\bfrom\s+)(['"])(\.[^'"]+)\2/g,
    (match, prefix, quote, specifier) => prefix + JSON.stringify(new URL(specifier, badgeURL).href));
  const { label } = await import('data:text/javascript;base64,' + Buffer.from(source + '\nexport { label };\n').toString('base64'));
  const painted = [];
  const ctx = { measureText: plain => ({ width: plain.length * 7 }), fillText: (...args) => painted.push(args) };
  assert.throws(() => label(ctx, 'untagged', { y: 60, width: 144, pixels: 13, maxLines: 3 }),
    error => error instanceof TypeError && error.message === 'ui_text_untagged');
  assert.deepEqual(painted, []);
});

test('NQ09 badge: shipped JSON owns the text and legacy L only chooses language', () => {
  const expected = recording();
  drawBadge(expected.ctx, { lang: 'en', year: 2026 });
  assert.ok(expected.fills.length, 'the shipped badge must draw');
  const direct = recording();
  const options = { lang: 'en', year: 2026 };
  Object.defineProperty(options, 'content', { get() { throw Error('badge must not read injected content'); } });
  drawBadge(direct.ctx, options);
  assert.deepEqual(direct.fills, expected.fills);
  const legacy = recording();
  const calls = [];
  drawBadge(legacy.ctx, { year: 2026, L(pair) { calls.push(pair); return pair.en; } });
  assert.deepEqual(calls, [{ vi: 'vi', en: 'en' }]);
  assert.deepEqual(legacy.fills, expected.fills);
  const defaults = recording(), vietnamese = recording();
  drawBadge(defaults.ctx, { year: 2026 });
  drawBadge(vietnamese.ctx, { lang: 'vi', year: 2026 });
  assert.deepEqual(defaults.fills, vietnamese.fills);
});

test('NQ09 badge: year must be a safe integer before any text is painted', () => {
  for (const year of [undefined, null, '2026', 2026.5, NaN, Infinity, -Infinity, 2026n, Number.MAX_SAFE_INTEGER + 1]) {
    const { ctx, fills } = recording();
    assert.throws(() => drawBadge(ctx, { year }), TypeError);
    assert.deepEqual(fills, []);
  }
  for (const year of [0, -1, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]) {
    const { ctx, fills } = recording();
    drawBadge(ctx, { year });
    assert.ok(fills.length);
  }
  for (const options of [{ lang: 'fr', year: 2026 }, { L: () => 'fr', year: 2026 }]) {
    assert.throws(() => drawBadge(recording().ctx, options), { name: 'TypeError', message: 'ui_text_lang' });
  }
});

test('NQ09 badge: EN and VI keep readable, separated text and intact phrases', t => {
  const table = contentTable(JSON.parse(fs.readFileSync(new URL('../../content/nq/visit.json', import.meta.url), 'utf8')),
    'content/nq/visit.json');
  for (const lang of ['vi', 'en']) {
    const { ctx, fills, arcs } = recording();
    drawBadge(ctx, { lang, year: 2026 });
    let offset = 0;
    const blocks = [];
    for (const field of ['name', 'school', 'line']) {
      const text = contentText(table, 'badge.' + field, lang);
      const expected = uiPlain(field === 'line' ? uiFormat(text, { year: 2026 }) : text);
      const block = [];
      let collected = '';
      while (collected.length < expected.length && offset < fills.length) {
        const row = fills[offset++];
        block.push(row);
        collected += row.text;
      }
      assert.equal(collected, expected, lang + ' ' + field + ' preserves every character');
      assert.ok(block.length);
      blocks.push(block);
    }
    assert.equal(offset, fills.length);
    const [name, school, line] = blocks;
    assert.ok(name.length <= (lang === 'en' ? 2 : 3));
    assert.ok(school.length <= 2);
    assert.equal(line.length, 1, 'the return line and year fit together');
    assert.ok(line[0].text.includes('\u00a02026'));
    assert.ok(fills.every(row => row.pixels >= 13 && row.color === '#59421f'));
    assert.ok(Math.min(...school.map(row => row.pixels)) > Math.max(...name.concat(line).map(row => row.pixels)));
    assert.ok(fills.every(row => row.text === row.text.normalize('NFC')));
    assert.ok(fills.every(row => row.x === 128 && Array.from(row.text.trimEnd()).length * row.pixels * 0.55 <= row.width));
    const gap = Math.min(...school.map(row => row.y - row.pixels / 2)) - Math.max(...name.map(row => row.y + row.pixels / 2));
    assert.ok(gap >= 10, lang + ' name-to-school gap: ' + gap);
    if (lang === 'vi') assert.ok(name.some(row => row.text.includes('Về\u00a0thăm\u00a0trường')));
    assert.deepEqual(arcs.map(row => row.radius), [96, 90, 93, 87]);
    assert.ok(arcs.slice(2).every(row => row.lineWidth === 1));
    t.diagnostic(JSON.stringify({ lang, gap, fills }));
  }
});

test('NQ09 badge: VI name never leaves a separator at a line end', () => {
  const { ctx, fills } = recording();
  drawBadge(ctx, { size: 256, lang: 'vi', year: 2026 });
  const schoolIndex = fills.findIndex(row => row.text === 'THPT Ngô Quyền');
  assert.ok(schoolIndex > 0, 'the name is drawn before the school');
  const name = fills.slice(0, schoolIndex);
  assert.ok(name.every(row => !row.text.trimEnd().endsWith('·')),
    'VI name must not strand a separator at a line end: ' + JSON.stringify(name.map(row => row.text)));
  assert.ok(name.some(row => row.text.includes('"Về\u00a0thăm\u00a0trường')));
  assert.ok(name.map(row => row.text).join('').includes('20/11"'));
});
