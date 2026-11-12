import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import { scanContentPairs } from '../../tools/check_i18n_content.mjs';
import { brandHits, scanBrandText, validateAllowlist } from '../../tools/ci_brand_grep.mjs';
import { BRAND_WATCH } from '../../js/brands.js';
import { createTestDocument } from '../../tools/qa/i1d_test_support.mjs';
import { loadSoContent } from '../../js/v2/so_http.js';
import { entryPresentation, mountJournal } from '../../js/v2/so_view.js';

const root = new URL('../../', import.meta.url);
const fixture = new URL('./fixtures/nx129/', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
const json = path => JSON.parse(read(path));
const fixtureText = path => fs.readFileSync(new URL(path, fixture), 'utf8');
const fixtureJson = path => JSON.parse(fixtureText(path));
const files = ['cong_trinh', 'chuyen_cu'];
const pathFor = name => `content/v2/so/${name}.json`;
const source = name => json(pathFor(name));
const base = name => fixtureJson(`base-${name}.json`);
const missing = fixtureJson('missing-facts.json');
const sha = text => createHash('sha256').update(text).digest('hex');
const pointerValue = (value, pointer) => pointer.slice(1).split('/').reduce((v, k) => v[k], value);

// The supplied exact-name policy includes short forms. These additional names
// occur in these facts but are absent as complete strings from that policy.
const extraNames = [
  'Tượng đài Lê Chân', 'Trường Ngô Quyền', 'Trường Trần Phú',
  'Sông Tam Bạc', 'sông Tam Bạc', 'Cầu Tam Bạc', 'Bến Bính', 'bến Bính',
  'Phố Lương Khánh Thiện', 'Cảng Hoàng Diệu', 'Bệnh viện Việt Tiệp',
  'bệnh viện Việt Tiệp', 'Việt Tiệp', 'Phố Nhà Thương', 'Hà Nội', 'Việt Nam', 'UBND',
];
const names = [...new Set([...fixtureJson('proper-names.json').rows.map(row => row.vi), ...extraNames])]
  .sort((a, b) => b.length - a.length || a.localeCompare(b));
const word = c => !!c && /[\p{L}\p{M}\p{N}]/u.test(c);
function properNames(text) {
  const result = [];
  for (let i = 0; i < text.length;) {
    const name = names.find(n => text.startsWith(n, i) && !word(text[i - 1]) && !word(text[i + n.length]));
    if (name) { result.push(name); i += name.length; } else i++;
  }
  return result;
}

// Each dispatch fact is a single sentence with no abbreviation, ellipsis or
// decimal. Still parse punctuation runs as one boundary, decimals as one
// token, and the common abbreviations below as non-boundaries; fixtures below
// exercise these cases rather than claiming they occur in the source facts.
function sentences(text) {
  const out = []; let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (!'.?!…'.includes(text[i])) continue;
    if (text[i] === '.' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '')) continue;
    if (text[i] === '.' && /(?:^|[^\p{L}])(?:TP|Mr|Mrs|Ms|Dr|Prof)\.$/u.test(text.slice(start, i + 1))) continue;
    while (i + 1 < text.length && '.?!…'.includes(text[i + 1])) i++;
    const part = text.slice(start, i + 1).trim();
    if (part) out.push(part);
    start = i + 1;
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}
const numbers = text => text.match(/\d+(?:[.,]\d+)*/g) ?? [];
const placeholders = text => text.match(/\{\w+\}/g) ?? [];
function factProblems(fact) {
  if (typeof fact.en !== 'string' || !fact.en.trim()) return ['missing en'];
  const vi = sentences(fact.vi), en = sentences(fact.en), errors = [];
  if (vi.length !== en.length) errors.push('sentence count');
  if (JSON.stringify(numbers(fact.vi)) !== JSON.stringify(numbers(fact.en))) errors.push('ordered numbers');
  if (JSON.stringify(placeholders(fact.vi)) !== JSON.stringify(placeholders(fact.en))) errors.push('ordered placeholders');
  if (JSON.stringify(properNames(fact.vi)) !== JSON.stringify(properNames(fact.en))) errors.push('ordered names');
  if (vi.length === en.length) for (let i = 0; i < vi.length; i++) {
    for (const [label, extract] of [['numbers', numbers], ['placeholders', placeholders], ['names', properNames]]) {
      if (JSON.stringify(extract(vi[i])) !== JSON.stringify(extract(en[i]))) errors.push(`sentence ${i + 1} ${label}`);
    }
  }
  return errors;
}
function stripNewEnglish(candidate, name) {
  const copy = structuredClone(candidate), original = base(name);
  for (const row of missing[name]) {
    assert.equal(Object.hasOwn(pointerValue(original, row.pointer), 'en'), false, row.pointer);
    delete pointerValue(copy, row.pointer).en;
  }
  return copy;
}

test('NX129 fixtures pin the dispatch data and enumerate all 76 real missing fact pointers', () => {
  for (const [file, expected] of Object.entries({
    'base-cong_trinh.json': '507b7005155e2552a320be5f0c6caaa58c7a3cda5183415a194a65c9bc300e76',
    'base-chuyen_cu.json': '4de1af7c4f2714c13b96a196623930864118b0a686f7c8c3903e5998ab6445ce',
    'missing-facts.json': '1d5e8494012034ee48baa7d8549ef01c81002f5e51b59905428ae05471d99002',
    'proper-names.json': '2b3dccdd707f3c59d37e50356107b08b792efd1bf564654a41ea4858afd9fd8c',
  })) assert.equal(sha(fixtureText(file)), expected, file);
  assert.deepEqual(files.map(n => base(n).entries.length), [40, 60]);
  assert.deepEqual(files.map(n => missing[n].length), [40, 36]);
  for (const name of files) {
    const original = base(name), actual = [];
    original.entries.forEach((entry, i) => entry.facts.forEach((fact, j) => {
      if (!Object.hasOwn(fact, 'en')) actual.push({pointer: `/entries/${i}/facts/${j}`, vi: fact.vi});
    }));
    assert.deepEqual(actual, missing[name], `${name} missing inventory`);
    assert.equal(original.entries.flatMap(e => e.facts).length, missing[name].length);
  }
});

test('NX129 every real fact has English and preserves sentence boundaries, numbers, names and placeholders', () => {
  const errors = [];
  for (const name of files) {
    const doc = source(name);
    for (const {pointer} of missing[name]) {
      const problems = factProblems(pointerValue(doc, pointer));
      if (problems.length) errors.push(`${pathFor(name)}${pointer}: ${problems.join(', ')}`);
    }
  }
  assert.deepEqual(errors, [], `${errors.length} fact(s) failed:\n${errors.join('\n')}`);
});

test('NX129 removing only new fact en fields recovers the whole dispatch object', () => {
  for (const name of files) assert.deepEqual(stripNewEnglish(source(name), name), base(name), pathFor(name));
  const altered = source('cong_trinh');
  altered.entries[0].facts[0].certainty = 'changed';
  assert.throws(() => assert.deepEqual(stripNewEnglish(altered, 'cong_trinh'), base('cong_trinh')),
    assert.AssertionError, 'a changed certainty must be caught');
  const extra = source('cong_trinh');
  extra.entries[0].title.en = 'Changed title';
  assert.throws(() => assert.deepEqual(stripNewEnglish(extra, 'cong_trinh'), base('cong_trinh')),
    assert.AssertionError, 'an existing translation must remain unchanged');
});

test('NX129 sentence parser and negative mutations detect semantic anchors', () => {
  const all = files.flatMap(name => base(name).entries.flatMap(e => e.facts.map(f => f.vi)));
  assert.ok(all.every(s => sentences(s).length === 1 && !/\d|\{|…|\.\.|\b(?:TP|Mr|Mrs|Ms|Dr|Prof)\./u.test(s)));
  assert.deepEqual(sentences('TP. Hải Phòng có 1.5 km... Rồi đi tiếp!'), ['TP. Hải Phòng có 1.5 km...', 'Rồi đi tiếp!']);
  assert.deepEqual(sentences('Dr. An saw 1.5 km… Then left.'), ['Dr. An saw 1.5 km…', 'Then left.']);
  assert.ok(factProblems({vi: 'Năm 1945 ở Hải Phòng.', en: 'In Hải Phòng.'}).includes('ordered numbers'));
  assert.ok(factProblems({vi: 'Ở Hải Phòng.', en: 'In Hai Phong.'}).includes('ordered names'));
  assert.ok(factProblems({vi: 'Đi 1,5 km.', en: 'Walk 1.5 km.'}).includes('ordered numbers'));
  assert.ok(factProblems({vi: 'Chào {name}, {place}.', en: 'Hello {place}, {name}.'}).includes('ordered placeholders'));
  assert.ok(factProblems({vi: 'Một. Hai.', en: 'One and two.'}).includes('sentence count'));
});

test('NX129 production pair and exact-name brand scanners cover both real source files', () => {
  const allow = validateAllowlist([]);
  assert.throws(() => validateAllowlist([{}]), /requires/i);
  const probe = BRAND_WATCH.find(name => brandHits(name).length);
  assert.ok(probe && scanBrandText('content/v2/so/probe.json', JSON.stringify(probe), allow).hits.length);
  for (const name of files) {
    const doc = source(name);
    assert.deepEqual(scanContentPairs(doc, {file: pathFor(name)}), [], pathFor(name));
    for (const {pointer} of missing[name]) {
      const fact = pointerValue(doc, pointer);
      if (typeof fact.en !== 'string') continue; // completeness is checked above
      assert.deepEqual(brandHits(fact.en), [], `${name}${pointer} raw brand scan`);
      assert.deepEqual(scanBrandText(pathFor(name), JSON.stringify(fact.en), allow).hits, [], `${name}${pointer} contextual scan`);
    }
  }
});

test('NX129 real authored journal detail chooses VI and EN through the production view', async () => {
  const loadedPaths = [];
  const content = await loadSoContent({fetchJson: async path => { loadedPaths.push(path); return json(path); }});
  const id = 'so.cong_trinh.ct01', row = content.catalog.byId[id];
  assert.deepEqual(row.contentRef, {file: pathFor('cong_trinh'), entryId: 'ct01'});
  assert.equal(loadedPaths.includes(pathFor('cong_trinh')), false, 'authored text is loaded lazily');
  const authored = await content.authored(row), fact = authored.facts[0];
  assert.equal(fact.vi, source('cong_trinh').entries[0].facts[0].vi);
  assert.ok(fact.en, `${pathFor('cong_trinh')}/entries/0/facts/0: missing en`);
  assert.ok(loadedPaths.includes(pathFor('cong_trinh')));
  const state = {entries: {[id]: {state: 'confirmed'}}, rewards: {prints: []}};
  assert.equal(entryPresentation(row, state, content.catalog, 'vi', content.labels).state, 'open');
  const previous = globalThis.document, doc = createTestDocument(); globalThis.document = doc;
  try {
    for (const lang of ['vi', 'en']) {
      const host = doc.createElement('main'); doc.body.append(host);
      const service = {enabled: true, online: false, current: () => true, status: 'ready', content, state,
        ready: Promise.resolve(), subscribe: () => () => {}};
      const dispose = mountJournal(host, {lang}, {page: 'cong_trinh', entryId: id}, service);
      await new Promise(resolve => setImmediate(resolve));
      const prose = host.querySelector('.so16-detail .so16-prose');
      assert.ok(prose, `authored ${lang} detail exists`);
      assert.equal(prose.textContent, authored.body[lang]);
      assert.ok(prose.textContent.includes(fact[lang]), `the real ${lang} fact appears in the authored body`);
      dispose(); host.remove();
    }
  } finally {
    if (previous === undefined) delete globalThis.document; else globalThis.document = previous;
  }
});

test('NX129 dispatch report and real data expose the required contracts', () => {
  assert.match(read('docs/NX127_REPORT.md'), /^STATUS:\s*GO\s*$/m);
  assert.match(read(pathFor('cong_trinh')), /"facts"\s*:\s*\[/);
  assert.match(read(pathFor('chuyen_cu')), /"guideFact"\s*:/);
  assert.match(read('tests/fixtures/SENS1_preservation.json'), /"content\/v2\/so\/cong_trinh\.json"\s*:/);
  assert.equal(typeof scanContentPairs, 'function');
  assert.equal(typeof entryPresentation, 'function');
  assert.equal(typeof scanBrandText, 'function');
  assert.equal(typeof validateAllowlist, 'function');
  assert.equal(typeof brandHits, 'function');
});
