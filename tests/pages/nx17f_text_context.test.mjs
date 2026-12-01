import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileRules, checkContent, releaseText} from '../../tools/build_pages.mjs';
import {classifySourceText} from '../../tools/source_text_context.mjs';
import {scanBrandText} from '../../tools/ci_brand_grep.mjs';
import {BRAND_WATCH} from '../../js/brands.js';

const rules = compileRules({include: [{glob: '**/*'}]});
const greeting = 'CHÀO MỪNG TỚI HẢI PHÒNG';
const errors = (source, file = 'fixture.html') => checkContent(file, releaseText(file, source).check, rules, source).errors;
const refused = (source, file = 'fixture.html') => assert.ok(checkContent(file, source, rules).errors.length, source);

test('NX17F guide prose has native document span/sink evidence independent of path and names', () => {
  const actual = fs.readFileSync(new URL('../../cam-nang/index.html', import.meta.url), 'utf8');
  for (const source of [actual, `<main><div><p>${greeting}</p></div></main>`, `<article><header><h2><em>${greeting}</em></h2></header></article>`]) {
    for (const file of ['fixture.html', 'unrelated/renamed.html']) {
      assert.deepEqual(errors(source, file), []);
      const result = classifySourceText({path: file, source});
      assert.deepEqual(result.errors, []);
      const record = result.records.find(r => r.text === greeting);
      assert.equal(record.context, 'html-document');
      assert.equal(record.nonSign, true);
      assert.equal(record.nonCommercial, false);
      assert.equal(source.slice(record.start, record.end), greeting);
      assert.equal(record.sinks.length, 2);
      for (const sink of record.sinks) {
        assert.ok(sink.start < record.start && sink.end <= record.start);
        assert.equal(source.slice(sink.start, sink.end), sink.expression);
        assert.ok(sink.line > 0 && sink.column > 0);
      }
      assert.match(record.sinks[0].expression, /^<(main|article)\b/);
      assert.match(record.sinks[1].expression, /^<(p|h[1-6])\b/);
    }
  }
});

test('NX17F guide text sent to real sign sinks still fails, including DOM reuse', () => {
  const prose = `<main><p>${greeting}</p></main>`;
  for (const callee of ['drawSign', 'Sign', 'Board', 'Band', 'Banner']) {
    const js = `${callee}(${JSON.stringify(greeting)});`;
    refused(js, 'js/renamed.js');
    refused(prose + `<script>${js}</script>`);
    const result = classifySourceText({path: 'fixture.html', source: prose + `<script>${js}</script>`});
    assert.ok(result.signs.some(r => r.text === greeting && !r.unknown));
  }
  refused(prose + '<script>drawSign(document.querySelector("p").textContent);</script>');
  refused(`function Banner(text){drawSign(text);}Banner(${JSON.stringify(greeting)});`, 'js/renamed.js');
  refused(`export function mount(ui){ui.banner(${JSON.stringify(greeting)});}`, 'js/renamed.js');
  refused('export function mount(ui,session,text){ui.banner(text);session.setAgeBand(text);}', 'js/renamed.js');
});

test('NX17F attributes, fake regions, embedded content and malformed HTML earn no prose relief', () => {
  for (const source of [
    `<p>${greeting}</p>`, `<div id="main"><p>${greeting}</p></div>`,
    `<main><div>${greeting}</div></main>`, `<main title="${greeting}"><p>Welcome</p></main>`,
    `<main><canvas><p>${greeting}</p></canvas></main>`, `<main><template><p>${greeting}</p></template></main>`,
    `<main><custom-sign><p>${greeting}</p></custom-sign></main>`,
    `<main><p is="custom-sign">${greeting}</p></main>`, `<main is="custom-guide"><p>${greeting}</p></main>`,
    `<svg><foreignObject><main><p>${greeting}</p></main></foreignObject></svg>`,
    `<main><p><div>${greeting}</div></p></main>`, `<main><p><p>${greeting}</p></p></main>`,
    `<main><p>${greeting}</main>`, `<main><p>${greeting}</p></main><script>const broken=;</script>`,
  ]) refused(source);
  const broken = classifySourceText({path: 'fixture.html', source: `<main><p>${greeting}</p></main><div>`});
  assert.ok(broken.errors.length);
  assert.ok(broken.records.every(r => !r.nonSign && !r.nonCommercial));
});

test('NX17F document text keeps commercial scanning, including decoded entities', () => {
  const token = BRAND_WATCH.find(t => /^[A-Z]{4,}$/.test(t));
  assert.ok(token);
  for (const text of [token, [...token].map(c => `&#${c.codePointAt(0)};`).join('')]) {
    const source = `<main><p>${text}</p></main>`;
    assert.ok(scanBrandText('fixture.html', source).hits.length);
    const record = classifySourceText({path: 'fixture.html', source}).records.find(r => r.text === token);
    assert.equal(record.nonSign, true);
    assert.equal(record.nonCommercial, false);
  }
});
