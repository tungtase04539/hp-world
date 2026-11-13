import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validId } from '../../js/shared/v2/ids.js';
import { checkPurity } from '../../tools/v2/purity_check.mjs';
import { brandHits } from '../../tools/ci_brand_grep.mjs';
import { loadTables } from './harness.mjs';

const root = new URL('../../', import.meta.url);
const moduleUrl = new URL('js/shared/v2/zones.js', root);
const load = async () => {
  try { return await import(moduleUrl.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === moduleUrl.href) return {};
    throw error;
  }
};
const table = {
  version: 1, owner: 'G0', schema: { zones: 'array' }, rowOwners: { zones: 'G0' },
  zones: [{
    id: 'DS', key: 'ds', name: { vi: 'Đồ Sơn', en: 'Đồ Sơn' }, flag: 'doson',
    sub: ['ds_corridor', 'ds_town', 'ds_coast', 'ds_hon_dau'], lotZone: null, pos: null,
  }],
};
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const frozen = value => {
  if (value && (typeof value === 'object' || typeof value === 'function')) {
    assert.equal(Object.isFrozen(value), true);
    for (const child of Object.values(value)) frozen(child);
  }
};
const walk = (value, visit) => {
  visit(value);
  if (value && typeof value === 'object') for (const child of Object.values(value)) walk(child, visit);
};

test('G0ds stop.ds.khu1 is valid only with the ds extension', async () => {
  const z = await load();
  const ext = z.extZones?.(table, { doson: true }) ?? [];
  assert.equal(z.validStopId?.('stop.ds.khu1', { ext }), true, 'G0ds stop.ds.khu1 rejected');
});

test('G0ds flag-off returns no extensions and never authorizes DS', async () => {
  const z = await load();
  assert.deepEqual(z.extZones?.(table), []);
  assert.deepEqual(z.extZones(table, { doson: false }), []);
  assert.deepEqual(z.extZones(table, { doson: 'true' }), []);
  assert.equal(z.validStopId('stop.ds.khu1'), false);
  assert.equal(z.validZoneId('DS'), false);
  assert.equal(z.validZoneKey('ds'), false);
  assert.equal(z.zoneKey('DS'), null);
  assert.equal(z.zoneIdForKey('ds'), null);
});

test('G0ds core rows match filtered places and transit geography in source order', async () => {
  const z = await load();
  const tables = loadTables(undefined, ['places', 'transit_geo']);
  const core = rows => rows.filter(row => /^K[1-8]$/.test(row.id));
  const expected = Array.from({ length: 8 }, (_, i) => ({ id: `K${i + 1}`, key: `k${i + 1}` }));
  assert.deepEqual(z.CORE_ZONES, expected);
  assert.deepEqual(z.CORE_ZONES, core(tables.places.zones).map(row => ({ id: row.id, key: row.id.toLowerCase() })));
  assert.deepEqual(z.CORE_ZONES, core(tables.transit_geo.zones).map(row => ({ id: row.id, key: row.lotZone })));
  assert.deepEqual(z.RING_KEYS, ['ring_a', 'ring_b']);
  frozen(z.CORE_ZONES);
  frozen(z.RING_KEYS);
});

test('G0ds every published core transit stop is valid without extensions', async () => {
  const z = await load();
  const { transit } = loadTables(undefined, ['transit']);
  const stops = new Set();
  walk(transit, value => {
    if (typeof value === 'string' && /^stop\.k[1-8]\./.test(value)) stops.add(value);
  });
  assert.ok(stops.size > 0);
  for (const stop of stops) assert.equal(z.validStopId(stop), true, stop);
});

test('G0ds stop grammar, casing and total length stay strict', async () => {
  const z = await load();
  const ext = z.extZones(table, { doson: true });
  assert.equal(z.validStopId('stop.ds.van_huong', { ext }), true);
  for (const id of ['stop.k9.x', 'stop.DS.x', 'stop.ds.', 'stop.ds.bad-slug', 'stop.ds.a.b',
    'stop.k1.x\n', 'stop.k1.x\r', '', null, undefined, 1, {}, ['stop.k1.x']]) {
    assert.equal(z.validStopId(id, { ext, ring: true }), false, String(id));
  }
  const longest = 'stop.ds.' + 'x'.repeat(72);
  assert.equal(longest.length, 80);
  assert.equal(z.validStopId(longest, { ext }), true);
  assert.equal(z.validStopId(longest + 'x', { ext }), false);
  assert.equal(z.validStopId('stop.k1.' + 'x'.repeat(73)), false);
});

test('G0ds ring keys require ring:true and never become display zones', async () => {
  const z = await load();
  const ext = z.extZones(table, { doson: true });
  for (const key of z.RING_KEYS) {
    assert.equal(z.validStopId(`stop.${key}.x`), false);
    assert.equal(z.validStopId(`stop.${key}.x`, { ext }), false);
    assert.equal(z.validStopId(`stop.${key}.x`, { ring: true }), true);
    assert.equal(z.validZoneKey(key), false);
    assert.equal(z.validZoneKey(key, { ring: true }), true);
    assert.equal(z.validZoneKey(key, { ring: 'true' }), false);
    assert.equal(z.zoneIdForKey(key, ext), null);
    assert.equal(z.validZoneId(key, { ext }), false);
    assert.equal(z.validPlaceZone({ zone: key }, { ext }), false);
    assert.equal(z.lotZoneFor(key, { ext }), null);
  }
  assert.equal(z.validStopId('stop.ring_c.x', { ring: true }), false);
});

test('G0ds id and key lookup round trips require the supplied extension list', async () => {
  const z = await load();
  const ext = z.extZones(table, { doson: true });
  for (const row of [...z.CORE_ZONES, ...ext]) {
    assert.equal(z.zoneKey(row.id, ext), row.key);
    assert.equal(z.zoneIdForKey(row.key, ext), row.id);
    assert.equal(z.validZoneId(row.id, { ext }), true);
    assert.equal(z.validZoneKey(row.key, { ext }), true);
    assert.equal(z.validZoneId(row.key, { ext }), false);
    assert.equal(z.validZoneKey(row.id, { ext }), false);
  }
  for (const bad of ['K0', 'K9', 'DS\n', 'ds\n', '', null, 7, {}, []]) {
    assert.equal(z.validZoneId(bad, { ext }), false);
    assert.equal(z.validZoneKey(bad, { ext }), false);
    assert.equal(z.zoneKey(bad, ext), null);
    assert.equal(z.zoneIdForKey(bad, ext), null);
  }
});

test('G0ds place subzones must belong to their own extension zone', async () => {
  const z = await load();
  const ext = z.extZones(table, { doson: true });
  assert.equal(z.validPlaceZone({ zone: 'K1' }), true);
  assert.equal(z.validPlaceZone({ zone: 'DS' }, { ext }), true);
  for (const sub of table.zones[0].sub) assert.equal(z.validPlaceZone({ zone: 'DS', sub }, { ext }), true);
  for (const place of [{ zone: 'DS' }, { zone: 'DS', sub: 'ds_town' }]) {
    assert.equal(z.validPlaceZone(place), false);
  }
  for (const place of [null, undefined, [], {}, { zone: 'ds' }, { zone: 'K9' },
    { zone: 'K1', sub: 'ds_town' }, { zone: 'DS', sub: 'ds_missing' },
    { zone: 'DS', sub: 'k1_town' }, { zone: 'DS', sub: null }, { zone: 'DS', sub: '' }]) {
    assert.equal(z.validPlaceZone(place, { ext }), false);
  }
});

test('G0ds OQ5 keeps DS lots closed while existing lot keys stay legal', async () => {
  const z = await load();
  const ext = z.extZones(table, { doson: true });
  assert.equal(validId('lot', 'lot.ds.x'), false);
  for (const key of ['k1', 'k8', 'hq', 'ring_a', 'ring_b']) assert.equal(validId('lot', `lot.${key}.x`), true);
  assert.equal(z.lotZoneFor('DS', { ext }), null);
  for (const row of z.CORE_ZONES) assert.equal(z.lotZoneFor(row.id), row.key);
  for (const id of ['ds', 'K9', 'HQ', 'ring_a', null]) assert.equal(z.lotZoneFor(id, { ext }), null);
});

test('G0ds a supplied second extension owns its own subzones and lot mapping', async () => {
  const z = await load();
  const other = structuredClone(table);
  other.zones.push({ id: 'HT', key: 'ht', name: { vi: 'Harbor', en: 'Harbor' }, flag: 'doson',
    sub: ['ht_harbor'], lotZone: 'ht', pos: null });
  const ext = z.extZones(other, { doson: true });
  assert.equal(z.validStopId('stop.ht.x', { ext }), true);
  assert.equal(z.zoneKey('HT', ext), 'ht');
  assert.equal(z.zoneIdForKey('ht', ext), 'HT');
  assert.equal(z.validPlaceZone({ zone: 'HT', sub: 'ht_harbor' }, { ext }), true);
  assert.equal(z.validPlaceZone({ zone: 'DS', sub: 'ht_harbor' }, { ext }), false);
  assert.equal(z.lotZoneFor('HT', { ext }), 'ht');
  assert.equal(validId('lot', 'lot.ht.x'), false);
});

test('G0ds rejects all eight required broken tables even with the flag off', async () => {
  const z = await load();
  const cases = [
    ['duplicate id', t => t.zones.push(structuredClone(t.zones[0]))],
    ['key differs from lower(id)', t => { t.zones[0].key = 'other'; }],
    ['core key clash', t => { Object.assign(t.zones[0], { id: 'K1', key: 'k1', sub: ['k1_town'] }); }],
    ['ring key clash', t => { Object.assign(t.zones[0], { id: 'RING', key: 'ring_a', sub: ['ring_a_town'] }); }],
    ['bad sub prefix', t => { t.zones[0].sub[0] = 'other_town'; }],
    ['missing en', t => { delete t.zones[0].name.en; }],
    ['extra envelope key', t => { t.extra = true; }],
    ['wrong owner', t => { t.owner = 'M2c'; }],
  ];
  for (const [label, breakTable] of cases) {
    const broken = structuredClone(table);
    breakTable(broken);
    for (const options of [undefined, { doson: true }]) {
      const result = z.extZones(broken, options);
      assert.deepEqual(result, { ok: false, code: 'invalid_zones_ext' }, label);
      frozen(result);
    }
  }
});

test('G0ds validates envelope types, row text and identifier boundaries', async () => {
  const z = await load();
  const changes = [
    t => { t.version = 2; }, t => { t.schema.zones = 'object'; },
    t => { t.schema.extra = 'array'; }, t => { t.rowOwners.zones = 'M2c'; },
    t => { t.zones = {}; }, t => { t.zones = [null]; },
    t => { t.zones[0].name.en = ' '; }, t => { t.zones[0].name.vi = 1; },
    t => { t.zones[0].id = 'D'; }, t => { t.zones[0].id = 'DOSON'; },
    t => { t.zones[0].sub = ['ds_town', 'ds_town']; },
    t => { t.zones[0].sub = ['ds_bad-name']; }, t => { t.zones[0].sub = ['ds_town\n']; },
    t => { t.zones[0].lotZone = 'bad-key'; }, t => { t.zones[0].lotZone = 1; },
    t => { delete t.zones[0].flag; }, t => { t.zones[0].flag = true; },
  ];
  for (const change of changes) {
    const broken = structuredClone(table);
    change(broken);
    assert.deepEqual(z.extZones(broken, { doson: true }), { ok: false, code: 'invalid_zones_ext' });
  }
  for (const broken of [null, undefined, [], 1, 'zones']) {
    assert.deepEqual(z.extZones(broken), { ok: false, code: 'invalid_zones_ext' });
  }
  const empty = { ...table, zones: [] };
  assert.deepEqual(z.extZones(empty, { doson: true }), []);
  const unknownFlag = structuredClone(table);
  unknownFlag.zones[0].flag = 'future';
  assert.deepEqual(z.extZones(unknownFlag, { doson: true }), []);
});

test('G0ds data has the exact G0 envelope, localized names and clean content', () => {
  const text = read('content/v2/zones_ext.json');
  const data = JSON.parse(text);
  assert.deepEqual(data, table);
  assert.equal(text, JSON.stringify(data, null, 2) + '\n');
  assert.equal(data.version, 1);
  assert.equal(data.owner, 'G0');
  assert.ok(Object.keys(data.rowOwners).length);
  for (const [key, type] of Object.entries(data.schema)) {
    assert.ok(Object.hasOwn(data, key));
    assert.equal(type, 'array');
    assert.equal(Array.isArray(data[key]), true);
  }
  for (const key of Object.keys(data)) {
    if (!['version', 'owner', 'schema', 'rowOwners'].includes(key)) assert.ok(data.schema[key]);
  }
  assert.deepEqual(brandHits(text), []);
  assert.equal(/\p{Extended_Pictographic}/u.test(text), false);
  walk(data, value => {
    if (value && typeof value === 'object' && ('vi' in value || 'en' in value)) {
      assert.equal(typeof value.vi, 'string'); assert.ok(value.vi.trim());
      assert.equal(typeof value.en, 'string'); assert.ok(value.en.trim());
    }
    if (typeof value === 'number') assert.ok(Number.isFinite(value));
  });
});

test('G0ds registry is pure, imports only econ and contains no Vietnamese literal', async () => {
  const z = await load();
  const source = read('js/shared/v2/zones.js');
  const result = checkPurity({ entries: ['js/shared/v2/zones.js'], readSource: read });
  assert.equal(result.ok, true, JSON.stringify(result.violations, null, 2));
  assert.deepEqual([...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map(match => match[1]), ['./econ.js']);
  assert.equal(/[À-ỹ]/u.test(source), false);
  assert.equal(Object.keys(z).length, 10);
  for (const value of Object.values(z)) frozen(value);
});

test('G0ds repeated outputs are deeply frozen detached copies without input mutation', async () => {
  const z = await load();
  const input = structuredClone(table);
  const a = z.extZones(input, { doson: true });
  const b = z.extZones(input, { doson: true });
  assert.deepEqual(a, b);
  assert.deepEqual(a, table.zones);
  frozen(a); frozen(b); frozen(z.extZones(input));
  assert.equal(Object.isFrozen(input), false);
  assert.equal(Object.isFrozen(input.zones[0].sub), false);
  input.zones[0].name.en = 'Changed';
  input.zones[0].sub.push('ds_new');
  assert.deepEqual(a, table.zones);
  assert.throws(() => a.push({}), TypeError);
  assert.throws(() => a[0].sub.push('ds_new'), TypeError);
  for (const call of [() => z.zoneKey('DS', a), () => z.zoneIdForKey('ds', a),
    () => z.validZoneId('DS', { ext: a }), () => z.validZoneKey('ds', { ext: a }),
    () => z.validStopId('stop.ds.khu1', { ext: a }),
    () => z.validPlaceZone({ zone: 'DS', sub: 'ds_town' }, { ext: a }),
    () => z.lotZoneFor('DS', { ext: a })]) assert.deepEqual(call(), call());
});
