await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const {releaseText, checkContent, compileRules, PROVENANCE} = await import('../../tools/build_pages.mjs');
const {buildFacadeAtlas} = await import('../../js/facade_atlas.js');
const {cupsViewModel} = await import('../../js/v2/cups_tab.js');
const read = file => fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
const inspect = (file, policy = rules) => {
  const source = read(file), check = releaseText(file, source).check;
  return {source, check, errors: checkContent(file, check, policy, source).errors};
};
const AUTH_TOKENS = [
  {text: 'Thi xếp hạng cần liên kết Google.', maxHits: 1},
  {text: 'Ranked cups require a Google link.', maxHits: 1},
  {text: 'me.googleLinked', maxHits: 1},
];
const provenanceErrors = errors => errors.filter(error => error.includes('SAU khi gỡ chú thích'));

test('RG1 facade atlas ships no phone numbers on signs', () => {
  const {check, errors: errs} = inspect('js/facade_atlas.js');
  assert.deepEqual(errs.filter(e => /^js\/facade_atlas\.js/.test(e) && /0000\./.test(e)), [], 'RG1 phone refusals: ' + JSON.stringify(errs.slice(0,6)));
  assert.doesNotMatch(check, /\b0000\.\d{3}\.\d{3}\b|(?<![\p{L}\p{N}])(?:LH|ĐT|SĐT)\s*:/u);
  assert.deepEqual(errs.filter(e => /chữ MỚI giống chữ biển hiệu|sign-word|0000/.test(e)), []);
});

test('RG1 atlas draws every retained sign line without missing or phone text', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'OffscreenCanvas');
  const calls = [];
  class RecordingCanvas {
    constructor(width, height) { this.width = width; this.height = height; }
    getContext() {
      return {
        fillRect() {},
        fillText(text) { calls.push({sink: 'fillText', text}); },
        strokeText(text) { calls.push({sink: 'strokeText', text}); },
        getImageData: (_x, _y, width, height) => ({data: new Uint8ClampedArray(width * height * 4), width, height}),
      };
    }
  }
  Object.defineProperty(globalThis, 'OffscreenCanvas', {configurable: true, writable: true, value: RecordingCanvas});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'OffscreenCanvas', previous);
    else delete globalThis.OffscreenCanvas;
  });
  buildFacadeAtlas(512);
  assert.ok(calls.length > 0, 'exercise the real textMask canvas path');
  for (const {sink, text} of calls) {
    assert.equal(typeof text, 'string', `${sink} requires an actual line`);
    assert.notEqual(text, 'undefined');
    assert.doesNotMatch(text, /\d{4}\.\d{3}\.\d{3}/);
  }
  for (const sink of ['fillText', 'strokeText']) {
    const drawn = calls.filter(call => call.sink === sink).map(call => call.text);
    for (const line of ['CHO THUÊ QUẢNG CÁO', 'KHOAN CẮT BÊ TÔNG', 'HÚT BỂ PHỐT', 'NHA KHOA', 'NIỀNG RĂNG - TRỒNG RĂNG', 'BỀN ĐẸP MỌI THỜI TIẾT', 'TRẢ GÓP 0%', 'NHẬN NHÀ NGAY']) {
      assert.ok(drawn.includes(line), `${sink} retains ${line}`);
    }
  }
});

test('RG1 street readiness error has no internal imagery provenance', () => {
  const {source, check, errors} = inspect('js/gfx/street/index.js');
  assert.equal(PROVENANCE.test(check), false);
  assert.deepEqual(errors, []);
  assert.ok(source.includes("Error(failure?.message??'Street scene is not ready'),{resources:"));
});

test('RG1 cups provenance is covered only by three exact authentication tokens', () => {
  const file = 'js/v2/cups_tab.js', {source, check} = inspect(file);
  const hits = [...check.matchAll(new RegExp(PROVENANCE.source, 'gi'))];
  assert.equal(hits.length, 3);
  const spans = AUTH_TOKENS.map(token => {
    const start = check.indexOf(token.text);
    assert.ok(start >= 0, `release text retains ${token.text}`);
    assert.equal(check.indexOf(token.text, start + 1), -1, 'each token is unique');
    assert.equal([...token.text.matchAll(new RegExp(PROVENANCE.source, 'gi'))].length, token.maxHits);
    return [start, start + token.text.length];
  });
  for (const hit of hits) {
    assert.equal(spans.filter(([start, end]) => hit.index >= start && hit.index + hit[0].length <= end).length, 1);
  }
  const authenticationAllowed = new Map(rules.authenticationAllowed);
  authenticationAllowed.delete(file);
  const without = {...rules, authenticationAllowed};
  assert.equal(provenanceErrors(checkContent(file, check, without, source).errors).length, 1, 'unapproved tokens still refuse release');
  authenticationAllowed.set(file, AUTH_TOKENS);
  const approved = checkContent(file, check, {...rules, authenticationAllowed}, source).errors;
  assert.deepEqual(provenanceErrors(approved), []);
  assert.deepEqual(approved, []);
  for (const token of AUTH_TOKENS) {
    const repeated = checkContent(file, check + '\n' + JSON.stringify(token.text), {...rules, authenticationAllowed}).errors;
    assert.ok(repeated.some(error => error.includes('> maxHits 1')), 'an extra occurrence exceeds its exact allowance');
  }
});

test('RG1 cups maps the server account link to a presentation field', () => {
  for (const value of [true, false, undefined, null, 1, 'true']) {
    const vm = cupsViewModel({me: {googleLinked: value}});
    assert.equal(vm.accountLinked, value === true);
    assert.equal('googleLinked' in vm, false);
  }
  assert.equal(cupsViewModel().accountLinked, false);
});
