await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [{ loadTables }, { createOwnershipState, validateRuleTable }, { checkPurity }, { brandHits }, { BRAND_WATCH }] = await Promise.all([
  import('./harness.mjs'), import('../../js/shared/v2/index.js'),
  import('../../tools/v2/purity_check.mjs'), import('../../tools/ci_brand_grep.mjs'),
  import('../../js/brands.js'),
]);
const root = new URL('../../', import.meta.url);
const target = new URL('js/shared/v2/ring_lots.js', root);
async function load() {
  try { return await import(target.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === target.href) return {};
    throw error;
  }
}
const read = file => readFileSync(new URL(file, root), 'utf8');
const fixture = name => JSON.parse(read('tests/v2/fixtures/g0r/' + name + '.json'));
const good = fixture('r1'), r2 = fixture('r2');
const sectors = JSON.parse(read('tools/data/ring/sectors.json')).sectors;
const poi = JSON.parse(read('tools/data/ring/poi_candidates.json'));
const tables = loadTables();
const ownedKeys = good.rows.filter(row => row.zone === 'ring_b').map(row => row.sector);
const ctx = { sectors, ownedKeys, poi, existingLots: tables.shops.lots, brandHits };
const coreFixtureLots = [
  { id: 'lot.k1.g0r_core_front', kind: 'front', zone: 'k1' },
  { id: 'lot.k3.g0r_core_stall', kind: 'stall', zone: 'cho_sat' },
];
const frozen = value => {
  if (value && typeof value === 'object') {
    assert.ok(Object.isFrozen(value));
    Object.values(value).forEach(frozen);
  }
};
const accepted = (m, batch = good, context = ctx) => {
  const result = m.validateRingLotBatch?.(batch, context);
  assert.equal(result?.ok, true, JSON.stringify(result));
  return result.rows;
};
const rejected = (m, batch, code, context = ctx) => {
  const result = m.validateRingLotBatch?.(batch, context);
  assert.equal(result?.ok, false, 'G0R broken batch not rejected: ' + JSON.stringify(result));
  assert.ok(result.errors.some(error => error.code === code), JSON.stringify(result));
  frozen(result);
  return result;
};

test('G0R valid ring batch projects into shops.lots', async () => {
  const m = await load();
  const r = m.validateRingLotBatch?.(good, ctx);
  assert.equal(r?.ok, true, 'G0R ring batch not accepted: ' + JSON.stringify(r));
  const lots = m.toShopLots(r.rows);
  assert.deepEqual(lots, good.rows.map(({ id, kind, zone }) => ({ id, kind, zone })).sort((a, b) => a.id < b.id ? -1 : 1));
});

for (const [name, code] of [
  ['zone_ring', 'zone_ring'], ['r2_ring_a', 'owner_zone'], ['unowned_border', 'owner_zone'],
  ['outside_tile', 'position_tile'], ['unknown_source', 'unknown_source'],
  ['missing_market', 'missing_key'], ['missing_door', 'missing_key'],
  ['duplicate_id', 'duplicate_id'], ['existing_collision', 'duplicate_existing'], ['extra_key', 'extra_key'],
]) test('G0R broken fixture: ' + name, async () => {
  const batch = fixture('broken/' + name);
  const context = name === 'existing_collision'
    ? { ...ctx, existingLots: [...ctx.existingLots, { id: batch.rows[0].id, kind: 'front', zone: 'ring_a' }] } : ctx;
  rejected(await load(), batch, code, context);
});

test('G0R projections fit ownership state and the exact shops schema', async () => {
  const m = await load();
  const rows = [...accepted(m), ...accepted(m, r2)];
  const lots = m.toShopLots(rows);
  assert.notEqual(createOwnershipState(tables, { lots: [...coreFixtureLots, ...lots] }).ok, false);
  assert.equal(validateRuleTable('shops', { ...tables.shops, lots }), true);
  assert.ok(lots.every(row => Object.keys(row).join(',') === 'id,kind,zone'));
});

test('G0R sorted projections are detached, deeply frozen and deterministic', async () => {
  const m = await load(), input = structuredClone(good), before = JSON.stringify(input);
  const rows = accepted(m, input);
  frozen(rows);
  assert.notEqual(rows, input.rows);
  assert.notEqual(rows[0].pos, input.rows[0].pos);
  for (const project of [m.toShopLots, m.toLotsGeo]) {
    const a = project(rows), b = project(rows), c = project([...rows].reverse());
    assert.deepEqual(a, b); assert.deepEqual(a, c); frozen(a);
    const projected = Array.isArray(a) ? a : a.rows;
    assert.deepEqual(projected.map(row => row.id), rows.map(row => row.id).sort());
  }
  const geo = m.toLotsGeo(rows);
  assert.equal(m.RING_LOTS_SCHEMA, 'hp.v2.ring-lots/1');
  assert.equal(m.RING_LOTS_GEO_SCHEMA, 'hp.v2.ring-lots-geo/1');
  assert.equal(geo.schema, m.RING_LOTS_GEO_SCHEMA);
  for (const row of geo.rows) {
    const original = rows.find(candidate => candidate.id === row.id);
    assert.deepEqual(Object.keys(row).sort(), ['id', 'sector', 'pos', 'queueZone', 'provenance', ...(original.door ? ['door'] : [])].sort());
    assert.deepEqual(row.pos, original.pos); assert.deepEqual(row.provenance, original.provenance);
    assert.equal(row.queueZone, original.queueZone);
    assert.notEqual(row.pos, original.pos); assert.notEqual(row.provenance.sourceIds, original.provenance.sourceIds);
    if (original.door) { assert.deepEqual(row.door, original.door); assert.notEqual(row.door, original.door); }
  }
  assert.equal(JSON.stringify(input), before);
  assert.equal(Object.isFrozen(input.rows[0].pos), false);
});

test('G0R merge validates both owners and rejects cross-batch ids and sources', async () => {
  const m = await load(); accepted(m);
  const merged = m.mergeRingLotBatches([good, r2], ctx);
  assert.equal(merged.ok, true, JSON.stringify(merged)); frozen(merged);
  assert.deepEqual(merged, m.mergeRingLotBatches([r2, good], ctx));
  assert.deepEqual(merged.rows.map(row => row.id), [...good.rows, ...r2.rows].map(row => row.id).sort());
  const duplicate = m.mergeRingLotBatches([good, good], ctx);
  assert.equal(duplicate.ok, false); frozen(duplicate);
  assert.ok(duplicate.errors.some(error => error.code === 'duplicate_id'));
  assert.ok(duplicate.errors.some(error => error.code === 'duplicate_source'));
  const other = structuredClone(good);
  other.rows = [other.rows[0]]; other.rows[0].id += '_second';
  const sourceDuplicate = m.mergeRingLotBatches([good, other], ctx);
  assert.equal(sourceDuplicate.ok, false);
  assert.ok(sourceDuplicate.errors.some(error => error.code === 'duplicate_source'));
  assert.equal(sourceDuplicate.errors.some(error => error.code === 'duplicate_id'), false);
  const ownerConflict = structuredClone(good);
  ownerConflict.owner = 'R2'; ownerConflict.rows = [ownerConflict.rows.find(row => row.zone === 'ring_b')];
  ownerConflict.rows[0].id += '_other_owner';
  const conflict = m.mergeRingLotBatches([good, ownerConflict], ctx);
  assert.equal(conflict.ok, false);
  assert.ok(conflict.errors.some(error => error.code === 'owner_conflict'));
  const invalid = m.mergeRingLotBatches([fixture('broken/extra_key'), fixture('broken/outside_tile')], ctx);
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.some(error => error.path.startsWith('batches[0].') && error.code === 'extra_key'));
  assert.ok(invalid.errors.some(error => error.path.startsWith('batches[1].') && error.code === 'position_tile'));
});

test('G0R counts include both kinds by queueZone without applying estimates or caps', async () => {
  const m = await load(), rows = [...accepted(m), ...accepted(m, r2)];
  const expected = {
    'ring_a.fronts': { front: 1, stall: 0 },
    'ring_a.market_1731f49ff95b': { front: 0, stall: 1 },
    'ring_b.fronts': { front: 2, stall: 0 },
    'ring_b.market_0c22795e02c6': { front: 0, stall: 1 },
  };
  const result = m.ringLotCounts(rows);
  assert.deepEqual(result, expected); frozen(result);
  assert.deepEqual(result, m.ringLotCounts([...rows].reverse()));
  const expanded = Array.from({ length: 180 }, (_, i) => ({ ...rows[0], id: rows[0].id + '_' + i }));
  assert.equal(m.ringLotCounts(expanded)[rows[0].queueZone].front, 180);
});

test('G0R fixtures use real POI coordinates, source ids and LF-normalised hash', async () => {
  const m = await load(); accepted(m);
  const digest = createHash('sha256').update(read('tools/data/ring/poi_candidates.json').replace(/\r\n?/g, '\n')).digest('hex');
  for (const batch of [good, r2]) {
    assert.equal(batch.source.poiSha256, digest);
    for (const row of batch.rows) {
      const source = poi[row.kind === 'front' ? 'fronts' : 'markets'].find(candidate => candidate.id === row.provenance.sourceId);
      assert.ok(source); assert.equal(row.pos.x, source.x); assert.equal(row.pos.z, source.z);
      assert.equal(row.sector, source.sector); assert.equal(row.provenance.sourceRing, source.ring);
      assert.deepEqual(row.provenance.sourceIds, row.kind === 'front' ? [source.buildingId] : [...source.src.osm, ...source.src.buildings]);
      if (row.door) assert.deepEqual(row.door, { x: source.x, z: source.z, yaw: 0 });
      if (row.label) assert.equal(row.label.vi, source.name);
    }
  }
  const broken = readdirSync(new URL('tests/v2/fixtures/g0r/broken/', root)).filter(name => name.endsWith('.json'));
  assert.equal(broken.length, 10);
  assert.ok(good.rows.length + r2.rows.length + broken.reduce((n, name) => n + fixture('broken/' + name.slice(0, -5)).rows.length, 0) <= 30);
});

test('G0R tile boundaries are half-open, with finite doors within half a tile diagonal', async () => {
  const m = await load(); accepted(m);
  const batch = structuredClone(good); batch.rows = [batch.rows[0]];
  const row = batch.rows[0], sector = sectors.find(candidate => candidate.key === row.sector);
  row.pos = { x: sector.x * 450, z: sector.z * 450 }; row.door = { ...row.pos, yaw: 0 };
  accepted(m, batch);
  for (const axis of ['x', 'z']) {
    const copy = structuredClone(batch); copy.rows[0].pos[axis] += 450;
    rejected(m, copy, 'position_tile');
  }
  row.door.x += 225; row.door.z += 225; accepted(m, batch);
  row.door.x += 0.001; rejected(m, batch, 'door_distance');
  row.door.x = Infinity; rejected(m, batch, 'finite_number');
  row.pos.z = NaN; rejected(m, batch, 'finite_number');
});

test('G0R labels are optional real market names and use the injected brand checker', async () => {
  const m = await load(); accepted(m);
  const batch = structuredClone(good), market = batch.rows.find(row => row.kind === 'stall');
  batch.rows = [market];
  delete market.label; accepted(m, batch);
  const source = poi.markets.find(candidate => candidate.id === market.marketId);
  market.label = { vi: source.name, en: source.name }; accepted(m, batch);
  const watched = BRAND_WATCH.find(name => brandHits(name).length > 0);
  assert.equal(typeof watched, 'string'); market.label.en = watched;
  rejected(m, batch, 'brand_label');
  market.label.en = source.name; market.label.vi = 'Invented market';
  rejected(m, batch, 'market_label');
  const front = structuredClone(good); front.rows = [front.rows[0]];
  front.rows[0].label = { vi: source.name, en: source.name };
  rejected(m, front, 'market_label');
});

test('G0R all errors have stable paths/order and validation leaves caller data untouched', async () => {
  const m = await load(); accepted(m);
  const batch = structuredClone(good);
  batch.extra = true; batch.source.generator = '../outside.mjs';
  batch.rows[0].frontage = 0; batch.rows[0].queueZone = 'ring_ab';
  batch.rows[0].door.yaw = null; batch.rows[1].provenance.sourceIds = [];
  const before = JSON.stringify(batch), result = m.validateRingLotBatch(batch, ctx);
  assert.equal(result.ok, false); assert.ok(result.errors.length >= 5);
  assert.deepEqual(result.errors, [
    { index: -1, path: 'extra', code: 'extra_key' },
    { index: -1, path: 'source.generator', code: 'generator_path' },
    { index: 0, path: 'rows[0].door.yaw', code: 'finite_number' },
    { index: 0, path: 'rows[0].frontage', code: 'frontage' },
    { index: 0, path: 'rows[0].queueZone', code: 'queue_zone' },
    { index: 1, path: 'rows[1].provenance.sourceIds', code: 'source_ids' },
  ]);
  assert.deepEqual(result, m.validateRingLotBatch(batch, ctx)); frozen(result);
  assert.ok(result.errors.every(error => Object.keys(error).join(',') === 'index,path,code' && Number.isInteger(error.index) && /^[a-z][a-z0-9_]*$/.test(error.code)));
  assert.equal(JSON.stringify(batch), before); assert.equal(Object.isFrozen(batch), false);
  const sorted = [...result.errors].sort((a, b) => a.index - b.index || (a.path < b.path ? -1 : a.path > b.path ? 1 : a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  assert.deepEqual(result.errors, sorted);
});

test('G0R nested exact keys, source metadata and POI ring/sector associations are checked', async () => {
  const m = await load(); accepted(m);
  for (const mutate of [
    batch => { batch.source.extra = 1; }, batch => { batch.rows[0].pos.extra = 1; },
    batch => { batch.rows[0].door.extra = 1; }, batch => { batch.rows[0].provenance.extra = 1; },
    batch => { batch.rows.find(row => row.kind === 'stall').label.extra = 1; },
  ]) { const batch = structuredClone(good); mutate(batch); rejected(m, batch, 'extra_key'); }
  for (const [mutate, code] of [
    [batch => { batch.schema = 'other'; }, 'schema'],
    [batch => { batch.owner = 'R3'; }, 'owner'],
    [batch => { batch.source.poiSchema = 'other'; }, 'source_schema'],
    [batch => { batch.source.poiSha256 = 'bad'; }, 'sha256'],
    [batch => { batch.source.placementSha256 = 'bad'; }, 'sha256'],
    [batch => { batch.rows[0].id = 'lot.ring_a.Bad'; }, 'lot_id'],
    [batch => { batch.rows[0].kind = 'cart'; }, 'kind'],
    [batch => { batch.rows[0].queueZone = 'ring_a.other.more'; }, 'queue_zone'],
    [batch => { batch.rows[0].sector = '999,999'; }, 'unknown_sector'],
    [batch => { batch.rows[0].provenance.sourceIds = ['']; }, 'source_ids'],
    [batch => { batch.rows[0].provenance.sourceRing = 'C'; }, 'source_ring'],
    [batch => { batch.rows[0].provenance.sourceId = 'bad'; }, 'source_id'],
    [batch => { batch.rows.find(row => row.kind === 'stall').marketId = poi.markets.find(row => row.ring === 'B').id; }, 'market_source'],
  ]) { const batch = structuredClone(good); mutate(batch); rejected(m, batch, code); }
  const otherPoi = structuredClone(poi);
  const source = otherPoi.fronts.find(row => row.id === good.rows[0].provenance.sourceId);
  source.sector = '0,0'; source.ring = 'B';
  const mismatch = m.validateRingLotBatch(good, { ...ctx, poi: otherPoi });
  assert.equal(mismatch.ok, false);
  assert.ok(mismatch.errors.some(error => error.code === 'source_sector'));
  assert.ok(mismatch.errors.some(error => error.code === 'source_ring_mismatch'));
});

test('G0R multiple stalls from one market may share a batch and optional contexts stay optional', async () => {
  const m = await load(); accepted(m);
  const batch = structuredClone(good), stall = batch.rows.find(row => row.kind === 'stall');
  batch.rows = [stall, { ...structuredClone(stall), id: stall.id + '_second' }];
  accepted(m, batch);
  accepted(m, good, { sectors, ownedKeys: new Set(ownedKeys) });
  const context = { ...ctx, brandHits: () => [{ text: 'denied' }] };
  rejected(m, batch, 'brand_label', context);
});

test('G0R malformed containers are rejected, empty batches/projections/counts are frozen', async () => {
  const m = await load(); accepted(m);
  for (const batch of [null, [], 1, {}, { ...structuredClone(good), rows: null }, { ...structuredClone(good), source: null }, { ...structuredClone(good), rows: [null] }]) {
    const result = m.validateRingLotBatch(batch, ctx);
    assert.equal(result.ok, false); assert.ok(result.errors.length > 0); frozen(result);
  }
  const empty = { ...structuredClone(good), rows: [] };
  assert.deepEqual(m.validateRingLotBatch(empty, ctx), { ok: true, rows: [] });
  for (const value of [m.validateRingLotBatch(empty, ctx), m.toShopLots([]), m.toLotsGeo([]), m.ringLotCounts([]), m.mergeRingLotBatches([], ctx)]) frozen(value);
  const invalid = m.mergeRingLotBatches(null, ctx); assert.equal(invalid.ok, false); frozen(invalid);
  for (const context of [{ ...ctx, sectors: {} }, { ...ctx, ownedKeys: {} }, { ...ctx, existingLots: {} },
    { ...ctx, poi: { fronts: [null], markets: [] } }, { ...ctx, poi: { fronts: Array(1), markets: [] } }, { ...ctx, brandHits: true }]) {
    rejected(m, good, 'invalid_context', context);
  }
  const sparse = structuredClone(good); sparse.rows[0].provenance.sourceIds = Array(1);
  rejected(m, sparse, 'source_ids');
});

test('G0R module is pure, imports only econ/ids and contains no Vietnamese literal', async () => {
  const m = await load(); accepted(m);
  const source = read('js/shared/v2/ring_lots.js');
  assert.equal(/[À-ỹ]/u.test(source), false);
  assert.deepEqual([...source.matchAll(/\bimport\s+[^;]+?from\s+['"]([^'"]+)['"]/g)].map(match => match[1]).sort(), ['./econ.js', './ids.js']);
  const result = checkPurity({ entries: ['js/shared/v2/ring_lots.js'], readSource: read });
  assert.equal(result.ok, true, JSON.stringify(result.violations));
  for (const value of Object.values(m)) if (typeof value === 'function') assert.ok(Object.isFrozen(value));
});
