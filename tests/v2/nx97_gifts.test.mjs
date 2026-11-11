import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {validateGifts} from '../../tools/v2/check_gifts.mjs';
import {SHOP_TYPE_META} from '../../js/shared/v2/shop_sim.js';

const root = new URL('../../', import.meta.url);
const readJson = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const profileFiles = readdirSync(new URL('content/v2/npc/', root))
  .filter(name => /^n\d{2}_.+\.json$/.test(name)).sort();
const index = readJson('content/v2/npc_index.json');
const profiles = profileFiles.map(name => readJson(`content/v2/npc/${name}`));
const shops = readJson('content/v2/shops.json');
const svg = readFileSync(new URL('assets/ui3/icons.svg', root), 'utf8');
const iconNames = [...svg.matchAll(/<symbol\s+[^>]*\bid="([^"]+)"/g)].map(match => match[1]);

function sourceTags() {
  const tags = new Set();
  for (const source of [...index.rows, ...profiles]) {
    for (const preference of [...source.likes, ...source.dislikes]) tags.add(preference.tag);
  }
  return tags;
}

test('catalog tags bijectively cover all authored index and profile preferences', () => {
  assert.ok(index.rows.length > 0);
  assert.ok(profiles.length > 0);
  const expected = sourceTags();
  const catalog = readJson('content/v2/gifts.json');
  const tags = catalog.items.map(item => item.tag);
  assert.equal(new Set(tags).size, tags.length, 'each tag has exactly one item');
  assert.deepEqual([...new Set(tags)].sort(), [...expected].sort());
});

test('real catalog satisfies the complete schema and source contracts', () => {
  const catalog = readJson('content/v2/gifts.json');
  const result = validateGifts({catalog, index, profiles, shops, iconNames});
  assert.deepEqual(result, {ok: true, errors: []});
  assert.deepEqual(catalog.items.map(item => item.tag), [...sourceTags()].sort());
  const schemaKinds = readJson('content/v2/gifts.schema.json').properties.items.items.properties.giftKinds.items.enum;
  const sourceSchema = readFileSync(new URL('content/v2/npc/_schema.json', root), 'utf8');
  const sourceKinds = JSON.parse(sourceSchema).$defs.pref.properties.giftKind.enum;
  assert.deepEqual([...schemaKinds].sort(), [...sourceKinds].sort());
  for (const item of catalog.items) {
    assert.ok(item.shopTypes.every(type => shops.types.some(row => row.id === type) && Object.hasOwn(SHOP_TYPE_META, type)));
    assert.ok(iconNames.includes(`u3-${item.glyph}`));
  }
});

function fixture() {
  return {
    catalog: {version: 1, schema: 'gift-catalog/1', items: [{
      id: 'gift.Tea', tag: 'Tea', giftKinds: ['food', 'tea'], name: {vi: 'Gói trà', en: 'Packet of tea'},
      price: 10000, shopTypes: ['tra_da'], glyph: 'gift'
    }]},
    index: {rows: [{likes: [{tag: 'Tea', giftKind: 'tea'}], dislikes: []}]},
    profiles: [{likes: [], dislikes: [{tag: 'Tea', giftKind: 'food'}]}],
    shops: {types: [{id: 'tra_da'}]},
    iconNames: ['u3-gift']
  };
}

function expectInvalid(data, expression) {
  const result = validateGifts(data);
  assert.equal(result.ok, false, 'malformed fixture must fail');
  assert.match(result.errors.join('\n'), expression);
}

test('separate source kinds are unioned, and tags retain case', () => {
  const data = fixture();
  const second = structuredClone(data.catalog.items[0]);
  Object.assign(second, {id: 'gift.tea', tag: 'tea', giftKinds: ['tea'], name: {vi: 'Trà lá', en: 'Leaf tea'}});
  data.catalog.items.push(second);
  data.profiles[0].likes.push({tag: 'tea', giftKind: 'tea'});
  assert.deepEqual(validateGifts(data), {ok: true, errors: []});
  data.catalog.items[0].giftKinds = ['tea'];
  expectInvalid(data, /Tea.*giftKinds.*food, tea/);
});

for (const tag of ['giay_thom', 'khan_bong', 'khan_tay', 'khan_vai']) {
  test(`${tag} retains every authored kind`, () => {
    const item = readJson('content/v2/gifts.json').items.find(row => row.tag === tag);
    const rows = [...index.rows, ...profiles];
    const kinds = [...new Set(rows.flatMap(row => [...row.likes, ...row.dislikes])
      .filter(preference => preference.tag === tag).map(preference => preference.giftKind))].sort();
    assert.equal(kinds.length, 2);
    assert.deepEqual(item.giftKinds, kinds);
    const data = fixture();
    data.catalog.items = [structuredClone(item)];
    data.index.rows = [{likes: [{tag, giftKind: kinds[0]}], dislikes: []}];
    data.profiles = [{likes: [], dislikes: [{tag, giftKind: kinds[1]}]}];
    data.shops = shops;
    data.iconNames = iconNames;
    assert.deepEqual(validateGifts(data), {ok: true, errors: []});
    for (const kind of kinds) {
      data.catalog.items[0].giftKinds = kinds.filter(entry => entry !== kind);
      expectInvalid(data, new RegExp(`${tag}.*giftKinds`));
    }
  });
}

test('missing, extra, duplicate and unordered tags are rejected', () => {
  let data = fixture();
  data.catalog.items = [];
  expectInvalid(data, /missing tag Tea/);
  data = fixture();
  data.catalog.items[0].tag = 'Other';
  data.catalog.items[0].id = 'gift.Other';
  expectInvalid(data, /extra tag Other/);
  data = fixture();
  data.catalog.items.push(structuredClone(data.catalog.items[0]));
  expectInvalid(data, /duplicate tag Tea/);
  data = fixture();
  const second = structuredClone(data.catalog.items[0]);
  Object.assign(second, {id: 'gift.A', tag: 'A'});
  data.catalog.items.push(second);
  expectInvalid(data, /tags must be sorted/);
});

test('display names must be unique per language', () => {
  let data = fixture();
  const other = structuredClone(data.catalog.items[0]);
  other.name.en = 'Other tea';
  Object.assign(other, {id: 'gift.Zzz', tag: 'Zzz'});
  data.catalog.items.push(other);
  data.index.rows[0].likes.push({tag: 'Zzz', giftKind: data.catalog.items[0].giftKinds[0]});
  expectInvalid(data, /duplicate name.vi/);
  data = structuredClone(data);
  data.catalog.items[1].name.vi = 'Trà khác';
  data.catalog.items[1].name.en = data.catalog.items[0].name.en;
  expectInvalid(data, /duplicate name.en/);
});

test('duplicate IDs and mismatched or invalid IDs are rejected', () => {
  let data = fixture();
  const second = structuredClone(data.catalog.items[0]);
  second.tag = 'tea';
  second.name = {vi: 'Trà lá', en: 'Leaf tea'};
  data.catalog.items.push(second);
  expectInvalid(data, /duplicate id gift\.Tea/);
  data = fixture();
  data.catalog.items[0].id = 'gift.tea';
  expectInvalid(data, /id must equal/);
  data.catalog.items[0].id = `gift.${'a'.repeat(96)}`;
  expectInvalid(data, /id: string too long/);
  data.catalog.items[0].id = 'gift.quà';
  expectInvalid(data, /id: invalid string format/);
});

test('sale types must exist in both the shops table and the simulator', () => {
  let data = fixture();
  data.catalog.items[0].shopTypes = ['unknown_type'];
  expectInvalid(data, /unusable shop type unknown_type/);
  data.shops.types.push({id: 'unknown_type'});
  expectInvalid(data, /unusable shop type unknown_type/);
  data = fixture();
  data.catalog.items[0].shopTypes = ['tap_hoa'];
  expectInvalid(data, /unusable shop type tap_hoa/);
  data.catalog.items[0].shopTypes = ['tra_da', 'tra_da'];
  expectInvalid(data, /shopTypes: duplicate array value/);
  data.catalog.items[0].shopTypes = [];
  expectInvalid(data, /shopTypes: array is empty/);
});

test('the placeholder glyph must exist in the supplied sprite', () => {
  let data = fixture();
  data.iconNames = new Set(['gift']);
  assert.equal(validateGifts(data).ok, true);
  data = fixture();
  data.catalog.items[0].glyph = 'absent';
  expectInvalid(data, /unknown glyph absent/);
  data = fixture();
  data.iconNames = ['u3-something-else'];
  expectInvalid(data, /unknown glyph gift/);
});

test('both localized names must be nonblank strings', () => {
  for (const language of ['vi', 'en']) for (const value of ['', '  ', null]) {
    const data = fixture();
    data.catalog.items[0].name[language] = value;
    expectInvalid(data, new RegExp(`name\\.${language}`));
  }
});

test('prices are finite integral dong in the inclusive plan band', () => {
  for (const value of [NaN, Infinity, 10000.5, 9999, 200001, '10000']) {
    const data = fixture();
    data.catalog.items[0].price = value;
    expectInvalid(data, /price:/);
  }
  for (const value of [10000, 200000]) {
    const data = fixture();
    data.catalog.items[0].price = value;
    assert.equal(validateGifts(data).ok, true);
  }
});

test('extra keys are rejected at every object level', () => {
  for (const target of ['catalog', 'item', 'name']) {
    const data = fixture();
    const object = target === 'catalog' ? data.catalog : target === 'item' ? data.catalog.items[0] : data.catalog.items[0].name;
    object.extra = 'invalid';
    expectInvalid(data, /extra: unexpected property/);
  }
});

test('required fields, arrays, version and kind ordering are enforced', () => {
  let data = fixture();
  delete data.catalog.items[0].name.en;
  expectInvalid(data, /name\.en: required/);
  data = fixture();
  data.catalog.schema = 'other';
  expectInvalid(data, /catalog\.schema: expected/);
  data = fixture();
  data.catalog.items[0].giftKinds = [];
  expectInvalid(data, /giftKinds: array is empty/);
  data.catalog.items[0].giftKinds = ['tea', 'tea'];
  expectInvalid(data, /giftKinds: duplicate array value/);
  data.catalog.items[0].giftKinds = ['tea', 'food'];
  expectInvalid(data, /giftKinds must equal sorted source union/);
  data.catalog.items[0].giftKinds = ['food', 'unknown'];
  expectInvalid(data, /invalid value "unknown"/);
});

test('the real brand scanner rejects a known forbidden token in catalog content', () => {
  const data = fixture();
  data.catalog.items[0].name.en = String.fromCharCode(80, 69, 80, 83, 73);
  expectInvalid(data, /forbidden brand/);
});

test('malformed source data does not silently reduce coverage', () => {
  let data = fixture();
  delete data.index.rows[0].likes;
  expectInvalid(data, /index\.rows\[0\]\.likes: expected array/);
  data = fixture();
  data.profiles[0].dislikes[0].giftKind = 'unknown';
  expectInvalid(data, /profiles\[0\]\.dislikes\[0\]: invalid tag or giftKind/);
  data = fixture();
  data.profiles = [];
  expectInvalid(data, /profiles: expected nonempty array/);
});

test('CLI returns nonzero and identifies an invalid item', () => {
  const catalog = fixture().catalog;
  catalog.items[0].id = 'gift.wrong';
  const script = `import fs from 'node:fs'; import {syncBuiltinESMExports} from 'node:module';
    const read = fs.readFileSync;
    fs.readFileSync = function(file, ...args) {
      if (String(file).endsWith('/content/v2/gifts.json')) return ${JSON.stringify(JSON.stringify(catalog))};
      return read.call(this, file, ...args);
    };
    syncBuiltinESMExports();`;
  const result = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(script)}`,
    fileURLToPath(new URL('tools/v2/check_gifts.mjs', root))], {encoding: 'utf8', timeout: 60000});
  assert.equal(result.error, undefined);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /items\[0\] \(Tea\): id must equal gift\.<tag>/);
});
