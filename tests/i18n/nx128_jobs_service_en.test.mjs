import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scanContentPairs } from '../../tools/check_i18n_content.mjs';
import { renderJobOffers } from '../../js/jobs4/board.js';
import { SERVICE_DESIGN, RIVER_FISH, TOUR_ENTRIES } from '../../js/shared/v2/jobs/service/design.js';
import { createHash } from 'node:crypto';

const read = file => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const service = read('../../content/v2/jobs_service.json');
const fish = read('../../content/v2/fish_river.json');
// RGCLEAN3b task 2/3 approves this output projection; historical inputs stay intact.
const pairs = read('./fixtures/nx128_service/pairs.json').rows.map(row => row.pointer === '/props/river_boat_ghe'
  ? { ...row, pointer: '/props/wooden_river_boat', vi: 'thuyền gỗ', en: 'wooden river boat' } : row);
const dispatchService = read('./fixtures/nx128_service/dispatch_service.json');
const dispatchFish = read('./fixtures/nx128_service/dispatch_fish.json');
const dispatchRuntime = read('./fixtures/nx128_service/dispatch_runtime.json');
const properNames = [...new Set(read('./fixtures/nx128_service/proper_names.json').rows.map(row => row.vi))].sort((a, b) => b.length - a.length);
const get = (object, pointer) => pointer.slice(1).split('/').reduce((row, key) => row?.[key.replaceAll('~1', '/').replaceAll('~0', '~')], object);
const placeholders = text => [...text.matchAll(/\{[^{}]+\}/g)].map(match => match[0]).sort();
const numbers = text => text.match(/\d+(?:[.,]\d+)?/g) ?? [];
const vietnamese = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
const withoutNames = text => properNames.reduce((result, name) => result.replaceAll(name, ''), text);
function maskSourceHashes(object) {
  for (const source of Object.values(object.sources)) {
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
    source.sha256 = '<source-hash>';
  }
  return object;
}

function approvedPropProjection(object) {
  const boat = object.props.river_boat_ghe;
  object.props = Object.fromEntries(Object.entries(object.props).map(([id, prop]) => [id === 'river_boat_ghe' ? 'wooden_river_boat' : id, prop]));
  boat.ref = 'port.wooden_river_boat';
  if (Object.hasOwn(boat, 'vi')) boat.vi = 'thuyền gỗ';
  if (boat.parts) boat.parts.find(p => p[0] === 'canopy')[2] = '#C9A86A';
  if (Object.hasOwn(object.props.fish_basket, 'colour')) object.props.fish_basket.colour = '#C9A86A';
  for (const row of object.rows) row.props = row.props.map(id => id === 'river_boat_ghe' ? 'wooden_river_boat' : id);
  return object;
}

test('NX128 service inventory has 57 distinct pointers including musician labels', () => {
  assert.equal(pairs.length, 57);
  assert.equal(new Set(pairs.map(row => row.pointer)).size, 57);
  assert.deepEqual(pairs.filter(row => row.pointer.startsWith('/rows/5/loop/')).map(row => row.pointer), ['/rows/5/loop/0', '/rows/5/loop/1']);
});
for (const pair of pairs) test(`NX128 service English pair ${pair.pointer}`, () => {
  const row = get(service, pair.pointer);
  assert.ok(row, `missing object at ${pair.pointer}`);
  assert.equal(row.vi, pair.vi, `VI source at ${pair.pointer}`);
  assert.equal(row.en, pair.en, `missing or incorrect EN at ${pair.pointer}`);
  const keys = Object.keys(row);
  assert.equal(keys[keys.indexOf('vi') + 1], 'en', `EN follows VI at ${pair.pointer}`);
  assert.deepEqual(placeholders(row.en), placeholders(row.vi), `placeholders at ${pair.pointer}`);
  assert.deepEqual(numbers(row.en), numbers(row.vi), `numbers at ${pair.pointer}`);
  for (const name of properNames) if (row.vi.includes(name)) assert.ok(row.en.includes(name), `exact proper name ${name} at ${pair.pointer}`);
  assert.doesNotMatch(withoutNames(row.en), vietnamese, `ordinary Vietnamese in EN at ${pair.pointer}`);
});

test('NX128 content scanner finds no missing target pairs', () => {
  const targets = new Set(pairs.map(row => row.pointer));
  const findings = scanContentPairs(service, { file: 'content/v2/jobs_service.json' });
  assert.deepEqual(findings.filter(f => targets.has(f.pointer)), [], 'target pointer findings');
});

test('NX128 service differs from dispatch only at mapped EN and source hashes', () => {
  const actual = structuredClone(service);
  for (const { pointer } of pairs) delete get(actual, pointer).en;
  assert.deepEqual(maskSourceHashes(actual), maskSourceHashes(approvedPropProjection(structuredClone(dispatchService))));
});

test('NX128 fish and imported service exports retain all non-source data', () => {
  const expected = structuredClone(dispatchFish);
  assert.deepEqual(expected.rows, dispatchRuntime.RIVER_FISH);
  const slots = read('../../content/v2/fish.json').rows;
  const hash = file => createHash('sha256').update(fs.readFileSync(new URL('../../content/v2/' + file, import.meta.url))).digest('hex');
  const identityHash = hash('fish.json'), rulesHash = hash('so/ca.json');
  for (const row of expected.rows) {
    row.scientificName = slots.find(slot => slot.id === row.id).scientificName;
    row.identitySource.sha256 = identityHash;
    row.rulesSource.sha256 = rulesHash;
  }
  assert.deepEqual(maskSourceHashes(structuredClone(fish)), maskSourceHashes(expected));
  assert.deepEqual(maskSourceHashes(structuredClone(SERVICE_DESIGN)), maskSourceHashes(approvedPropProjection(structuredClone(dispatchRuntime.SERVICE_DESIGN))));
  assert.deepEqual(RIVER_FISH, expected.rows);
  assert.deepEqual(TOUR_ENTRIES, dispatchRuntime.TOUR_ENTRIES);
});

test('NX128 service authoring loops, prop labels and group tasks are outside the runtime projection', () => {
  assert.ok(service.rows.every(row => Array.isArray(row.loop)));
  assert.ok(SERVICE_DESIGN.rows.every(row => !Object.hasOwn(row, 'loop')));
  assert.ok(service.groupTasks && !Object.hasOwn(SERVICE_DESIGN, 'groupTasks'));
  assert.ok(Object.values(service.props).some(row => typeof row.vi === 'string'));
  assert.ok(Object.values(SERVICE_DESIGN.props).every(row => !Object.hasOwn(row, 'vi') && !Object.hasOwn(row, 'en')));
});

test('NX128 real board retains service names in unset, VI and EN modes', () => {
  class Element {
    constructor(tag, ownerDocument) { this.tag = tag; this.ownerDocument = ownerDocument; this.children = []; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute() {}
  }
  const previous = globalThis.document;
  try {
    for (const lang of [undefined, 'vi', 'en']) {
      const doc = { documentElement: { lang }, createElement(tag) { return new Element(tag, this); } };
      globalThis.document = doc;
      const root = new Element('root', doc);
      const model = service.rows.map(row => ({ name: row.name, rank: 'tho', level: 1, xp: 0, available: true }));
      renderJobOffers(root, model, lang === undefined ? {} : { lang });
      assert.equal(root.children.length, service.rows.length);
      for (let i = 0; i < model.length; i++) {
        const expected = dispatchService.rows[i].name[lang === 'en' ? 'en' : 'vi'];
        assert.equal(root.children[i].children[0].textContent, expected, `${lang ?? 'unset'} ${service.rows[i].id}`);
        assert.equal(root.children[i].children[0].textContent, model[i].name[lang === 'en' ? 'en' : 'vi']);
      }
    }
  } finally {
    if (previous === undefined) delete globalThis.document; else globalThis.document = previous;
  }
});

test('NX128 generator rejects duplicate, unused, changed or already translated sources', async () => {
  // On dispatch, the 57 pair assertions above are the red witness.
  if (!service.rows[5].loop[0].en) return;
  const { applyServiceTranslations } = await import('../../tools/v2/gen_g6_design.mjs');
  assert.equal(typeof applyServiceTranslations, 'function');
  const source = { rows: [{ vi: 'Mẫu', keep: 9 }] };
  const pair = ['/rows/0', { expectedVi: 'Mẫu', en: 'Sample' }];
  assert.deepEqual(applyServiceTranslations(source, [pair]), { rows: [{ vi: 'Mẫu', en: 'Sample', keep: 9 }] });
  assert.deepEqual(source, { rows: [{ vi: 'Mẫu', keep: 9 }] }, 'source is not mutated');
  assert.throws(() => applyServiceTranslations(source, [pair, pair]), /duplicate/i);
  assert.throws(() => applyServiceTranslations(source, [['/rows/1', { expectedVi: 'Mẫu', en: 'Sample' }]]), /unused/i);
  assert.throws(() => applyServiceTranslations(source, [['/rows/0', { expectedVi: 'Khác', en: 'Sample' }]]), /source drift/i);
  assert.throws(() => applyServiceTranslations({ rows: [{ vi: 'Mẫu', en: 'Old' }] }, [pair]), /source drift/i);
});
