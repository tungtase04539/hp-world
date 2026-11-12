import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { brandHits, scanBrandText } from '../../tools/ci_brand_grep.mjs';

const root = new URL('../../', import.meta.url);
const keepsakesPath = 'content/v2/npc80/keepsakes.json';
const schemaPath = 'content/v2/npc80/keepsakes.schema.json';
const read = path => readFileSync(new URL(path, root), 'utf8');
const json = path => JSON.parse(read(path));
const data = () => json(keepsakesPath);
const schema = () => json(schemaPath);
const npcFiles = () => readdirSync(fileURLToPath(new URL('content/v2/npc/', root)))
  .filter(name => /^n\d{2}_[a-z0-9_]+\.json$/.test(name)).sort();
const profiles = () => npcFiles().map(name => json(`content/v2/npc/${name}`));
const keys = (value, expected, label) => {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object`);
  assert.deepEqual(Object.keys(value).sort(), [...expected].sort(), `${label} keys`);
};
const string = (value, max, label) => {
  assert.equal(typeof value, 'string', `${label} must be a string`);
  assert.ok(value.trim().length > 0, `${label} must not be blank`);
  assert.ok([...value].length <= max, `${label} exceeds ${max} characters`);
};
const vietnamese = /[\u0300-\u0303\u0306\u0309\u031b\u0323]|đ/i;
const sentence = /^[^.!?\r\n]+[.!?]$/u;
const emoji = /\p{Extended_Pictographic}/u;

test('keepsake file has the required header and row shape', () => {
  const doc = data();
  keys(doc, ['format', 'owner', 'source', 'rows'], 'document');
  assert.equal(doc.format, 'hp.v2.npc80.keepsakes/1');
  assert.equal(doc.owner, 'NX193');
  assert.equal(doc.source, 'content/v2/npc');
  assert.ok(Array.isArray(doc.rows) && doc.rows.length > 0, 'rows must be a nonempty array');
  for (const [index, row] of doc.rows.entries()) {
    const label = `rows[${index}]`;
    keys(row, ['npcId', 'kind', 'itemId', 'caption', 'basis'], label);
    assert.match(row.npcId, /^n[0-9]{2}_[a-z0-9_]+$/, `${label}.npcId`);
    assert.ok(['furniture', 'food'].includes(row.kind), `${label}.kind`);
    assert.match(row.itemId, /^[a-z0-9_]+$/, `${label}.itemId`);
    for (const field of ['caption', 'basis']) {
      keys(row[field], ['vi', 'en'], `${label}.${field}`);
      for (const [language, max] of [['vi', 120], ['en', 140]]) {
        const value = row[field][language];
        string(value, max, `${label}.${field}.${language}`);
        assert.doesNotMatch(value, emoji, `${label}.${field}.${language} contains emoji`);
        if (field === 'caption') assert.match(value, sentence, `${label}.${field}.${language} must be one sentence`);
      }
      assert.notEqual(row[field].vi, row[field].en, `${label}.${field} languages must differ`);
      assert.match(row[field].vi.normalize('NFD'), vietnamese, `${label}.${field}.vi needs Vietnamese diacritics`);
    }
  }
});

test('schema documents the same closed objects, required keys and constraints', () => {
  const s = schema();
  assert.equal(s.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(s.type, 'object');
  assert.equal(s.additionalProperties, false);
  assert.deepEqual([...s.required].sort(), ['format', 'owner', 'rows', 'source'].sort());
  assert.deepEqual(Object.keys(s.properties).sort(), [...s.required].sort());
  assert.equal(s.properties.format.const, 'hp.v2.npc80.keepsakes/1');
  assert.equal(s.properties.owner.const, 'NX193');
  assert.equal(s.properties.source.const, 'content/v2/npc');
  assert.equal(s.properties.rows.type, 'array');
  assert.equal(s.properties.rows.minItems, 1);
  assert.equal(s.properties.rows.items.$ref, '#/$defs/row');
  const row = s.$defs.row;
  assert.equal(row.type, 'object');
  assert.equal(row.additionalProperties, false);
  assert.deepEqual([...row.required].sort(), ['npcId', 'kind', 'itemId', 'caption', 'basis'].sort());
  assert.deepEqual(Object.keys(row.properties).sort(), [...row.required].sort());
  assert.deepEqual(row.properties.kind.enum, ['furniture', 'food']);
  assert.equal(row.properties.npcId.type, 'string');
  assert.equal(row.properties.npcId.pattern, '^n[0-9]{2}_[a-z0-9_]+$');
  assert.equal(row.properties.itemId.type, 'string');
  assert.equal(row.properties.itemId.pattern, '^[a-z0-9_]+$');
  for (const field of ['caption', 'basis']) {
    assert.equal(row.properties[field].$ref, `#/$defs/${field}`);
    const def = s.$defs[field];
    assert.equal(def.type, 'object');
    assert.equal(def.additionalProperties, false);
    assert.deepEqual([...def.required].sort(), ['en', 'vi']);
    assert.deepEqual(Object.keys(def.properties).sort(), ['en', 'vi']);
    for (const [language, max] of [['vi', 120], ['en', 140]]) {
      const prop = def.properties[language];
      assert.equal(prop.type, 'string');
      assert.equal(prop.minLength, 1);
      assert.equal(prop.maxLength, max);
      if (field === 'caption') assert.equal(prop.pattern, '^[^.!?\\r\\n]+[.!?]$');
    }
  }
});

test('exactly one sorted row exists for every profile with tri_ky lines', () => {
  const eligible = profiles().filter(npc => Object.hasOwn(npc.relLines ?? {}, 'tri_ky'));
  for (const npc of eligible) assert.ok(Array.isArray(npc.relLines.tri_ky), `${npc.id}: tri_ky must be an array`);
  const expected = eligible.map(npc => npc.id).sort();
  assert.ok(expected.length > 0, 'no tri_ky profiles found');
  assert.equal(new Set(expected).size, expected.length, 'profile ids must be unique');
  assert.deepEqual(data().rows.map(row => row.npcId), expected);
});

test('each bilingual basis identifies a real field or like on that profile', () => {
  const byId = new Map(profiles().map(profile => [profile.id, profile]));
  for (const row of data().rows) {
    const vi = /^(bio|role|personality|likes\.[a-z0-9_]+):\s+\S/u.exec(row.basis.vi);
    const en = /^(bio|role|personality|likes\.[a-z0-9_]+):\s+\S/u.exec(row.basis.en);
    assert.ok(vi && en, `${row.npcId}: basis must name a profile field`);
    assert.equal(vi[1], en[1], `${row.npcId}: basis languages identify different fields`);
    const profile = byId.get(row.npcId);
    assert.ok(profile, `${row.npcId}: unknown profile`);
    if (vi[1].startsWith('likes.')) {
      assert.ok(profile.likes.some(like => like.tag === vi[1].slice('likes.'.length)), `${row.npcId}: unknown like`);
    } else assert.ok(Object.hasOwn(profile, vi[1]), `${row.npcId}: unknown profile field`);
  }
});

test('provided file patterns are present in the JSON and correspond to actual data', () => {
  const rawData = read(keepsakesPath);
  assert.match(rawData, /"format":\s*"hp\.v2\.npc80\.keepsakes\/1"/);
  assert.match(rawData, /"npcId":\s*"n01_linh"/);
  assert.match(read(schemaPath), /"itemId"/);
  assert.ok(data().rows.some(row => row.npcId === 'n01_linh'));
  assert.ok(Object.hasOwn(schema().$defs.row.properties, 'itemId'));
});

test('items exist in the proper table, avoid surfaces and have at most four recipients', () => {
  const furniture = new Map(json('content/v2/furniture.json').rows.map(row => [row.id, row]));
  const food = new Map(json('content/v2/foods.json').rows.map(row => [row.id, row]));
  const counts = new Map();
  for (const row of data().rows) {
    const table = row.kind === 'furniture' ? furniture : food;
    assert.ok(table.has(row.itemId), `${row.npcId}: unknown ${row.kind} ${row.itemId}`);
    if (row.kind === 'furniture') {
      assert.ok(!['tuong', 'san', 'cua_so'].includes(table.get(row.itemId).category),
        `${row.npcId}: ${row.itemId} is a surface`);
    }
    counts.set(row.itemId, (counts.get(row.itemId) || 0) + 1);
  }
  for (const [id, count] of counts) assert.ok(count <= 4, `${id} assigned ${count} times`);
});

test('captions do not repeat sentences from NPC source files', () => {
  const originals = new Set();
  const collect = value => {
    if (typeof value === 'string') {
      for (const part of value.match(/[^.!?\r\n]+[.!?]/gu) || []) originals.add(part.trim().normalize('NFC'));
    } else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  profiles().forEach(collect);
  for (const row of data().rows) for (const language of ['vi', 'en']) {
    assert.ok(!originals.has(row.caption[language].trim().normalize('NFC')),
      `${row.npcId} ${language} repeats an NPC sentence`);
  }
});

test('both JSON files have no brand hits without an allowlist', () => {
  for (const path of [keepsakesPath, schemaPath]) {
    const text = read(path);
    assert.deepEqual(scanBrandText(path, text, []).hits, [], `${path}: contextual scan`);
    assert.deepEqual(brandHits(text), [], `${path}: raw scan`);
  }
});
