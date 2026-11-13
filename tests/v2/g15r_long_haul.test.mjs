import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkPurity } from '../../tools/v2/purity_check.mjs';

const root = new URL('../../', import.meta.url);
const moduleUrl = new URL('js/shared/v2/world/long_haul.js', root);
const load = async () => {
  try { return await import(moduleUrl.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === moduleUrl.href) return {};
    throw error;
  }
};
const read = path => JSON.parse(fs.readFileSync(new URL(path, root), 'utf8'));
const fixture = name => read(`tests/v2/fixtures/g15r/${name}.json`);
const good = fixture('destinations_ring_a');
const poi = read('tools/data/ring/poi_candidates.json');
const ctx = { poi, jobs: read('content/v2/jobs.json'), origin: poi.network.origin,
  brandHits: text => text.includes('Restricted label') ? [{ index: 0 }] : [] };
const frozen = value => {
  if (value && ['object', 'function'].includes(typeof value)) {
    assert.equal(Object.isFrozen(value), true);
    for (const child of Object.values(value)) frozen(child);
  }
};

test('G15R ring destinations accepted for long trips', async () => {
  const m = await load();
  const r = m.validateDestinationBatch?.(good, ctx);
  assert.equal(r?.ok, true, 'G15R destination batch not accepted: ' + JSON.stringify(r));
  assert.deepEqual(r.rows, good.rows);
  frozen(r);
  assert.equal(Object.isFrozen(good), false);
  assert.equal(Object.isFrozen(good.rows[0].label), false);
  assert.equal(Object.isFrozen(poi.destinations[0]), false);
  assert.notEqual(r.rows[0].access, good.rows[0].access);
});

for (const { code, batch, context } of fixture('broken_destinations')) {
  test(`G15R destination rejects ${code}`, async () => {
    const m = await load(), before = JSON.stringify(batch);
    const result = m.validateDestinationBatch?.(batch, { ...ctx, ...context });
    assert.equal(result?.ok, false, JSON.stringify(result));
    assert.ok(result.errors.some(error => error.code === code), JSON.stringify(result));
    assert.deepEqual(result, m.validateDestinationBatch(batch, { ...ctx, ...context }));
    assert.equal(JSON.stringify(batch), before);
    for (const error of result.errors) assert.deepEqual(Object.keys(error), ['index', 'path', 'code']);
    frozen(result);
  });
}

test('G15R destination schemas, kinds and exports are frozen', async () => {
  const m = await load();
  assert.equal(m.DESTINATIONS_SCHEMA, 'hp.v2.destinations/1');
  assert.deepEqual(m.DEST_KINDS, ['airport', 'bus_station', 'hospital', 'industrial', 'market', 'pier', 'port', 'university', 'beach', 'lighthouse']);
  for (const value of Object.values(m)) frozen(value);
});

test('G15R R2 port and M2 design destinations obey ownership and transport membership', async () => {
  const m = await load();
  assert.equal(m.validateDestinationBatch(fixture('destinations_ring_b'), ctx).ok, true);
  const ds = fixture('destinations_ds');
  assert.equal(m.validateDestinationBatch(ds, ctx).ok, true);
  for (const owner of ['R1', 'R2']) {
    const b = structuredClone(ds); b.owner = owner;
    assert.equal(m.validateDestinationBatch(b, ctx).ok, false);
  }
  const border = fixture('destinations_ring_b'); border.owner = 'R1';
  assert.equal(m.validateDestinationBatch(border, { ...ctx, ownedKeys: new Set(border.rows.map(r => r.id)) }).ok, true);
  assert.equal(m.validateDestinationBatch(border, { ...ctx, ownedKeys: ['dest.ring_b.unrelated'] }).ok, false);
  const b = structuredClone(good); b.rows[0].jobs = ['xe_om', 'giao_hang', 'taxi', 'xe_tai'];
  assert.equal(m.validateDestinationBatch(b, ctx).ok, true);
  const jobs = structuredClone(ctx.jobs); jobs.rows.find(r => r.id === 'taxi').group = 'other';
  assert.equal(m.validateDestinationBatch(b, { ...ctx, jobs }).ok, false);
});

test('G15R distances use access and the supplied origin, with exact tolerance boundaries', async () => {
  const m = await load(), b = fixture('destinations_ds');
  b.rows = [b.rows[0]];
  const origin = { x: 10, z: 0 };
  b.rows[0].routeM = 289.5;
  assert.equal(m.validateDestinationBatch(b, { ...ctx, origin }).ok, true);
  b.rows[0].routeM = 289.499;
  assert.ok(m.validateDestinationBatch(b, { ...ctx, origin }).errors.some(e => e.code === 'route_too_short'));
  assert.equal(m.validateDestinationBatch(b, { jobs: ctx.jobs }).ok, true);
  const p = structuredClone(good); p.rows = [p.rows[0]];
  p.rows[0].pos.x += 1;
  assert.equal(m.validateDestinationBatch(p, ctx).ok, true);
  p.rows[0].pos.x += 0.001;
  assert.ok(m.validateDestinationBatch(p, ctx).errors.some(e => e.code === 'source_position'));
});

test('G15R transport membership comes from the injected jobs table', async () => {
  const m = await load(), b = structuredClone(good), jobs = structuredClone(ctx.jobs);
  b.rows[0].jobs = ['transport_fixture'];
  assert.equal(m.validateDestinationBatch(b, ctx).ok, false);
  jobs.rows.push({ id: 'transport_fixture', group: 'transport' });
  assert.equal(m.validateDestinationBatch(b, { ...ctx, jobs }).ok, true);
  jobs.rows.at(-1).group = 'service';
  assert.equal(m.validateDestinationBatch(b, { ...ctx, jobs }).ok, false);
});

test('G15R destination queries filter inclusively then sort crowM and id without mutating', async () => {
  const m = await load();
  const rows = [
    { ...structuredClone(good.rows[0]), id: 'dest.ring_a.z', crowM: 200 },
    { ...structuredClone(good.rows[1]), id: 'dest.ring_a.a', crowM: 200 },
    { ...structuredClone(good.rows[2]), id: 'dest.ring_a.b', crowM: 100, jobs: ['xe_om'] },
    { ...structuredClone(good.rows[3]), id: 'dest.ring_b.c', crowM: 150 },
  ];
  const before = structuredClone(rows);
  const selected = m.destinationsFor?.(rows, { jobId: 'taxi', area: 'ring_a', minCrowM: 200 });
  assert.deepEqual(selected?.map(r => r.id), ['dest.ring_a.a', 'dest.ring_a.z']);
  assert.deepEqual(m.destinationsFor(rows).map(r => r.id), ['dest.ring_a.b', 'dest.ring_b.c', 'dest.ring_a.a', 'dest.ring_a.z']);
  assert.deepEqual(m.destinationsFor(rows, { jobId: 'unknown' }), []);
  assert.deepEqual(m.destinationsFor(rows, { minCrowM: 201 }), []);
  frozen(selected); assert.deepEqual(rows, before);
  assert.equal(Object.isFrozen(rows[0].jobs), false);
  assert.notEqual(selected[0].label, rows[1].label);
});

test('G15R destination merge rejects cross-batch IDs and source IDs and reports every batch', async () => {
  const m = await load(), a = structuredClone(good), b = fixture('destinations_ring_b');
  const before = structuredClone([a, b]);
  const merged = m.mergeDestinationBatches?.([a, b], ctx);
  assert.equal(merged?.ok, true);
  assert.deepEqual(merged.rows, [...a.rows, ...b.rows]); frozen(merged);
  assert.deepEqual([a, b], before); assert.equal(Object.isFrozen(a.rows[0]), false);
  const repeat = m.mergeDestinationBatches([a, a], ctx);
  assert.equal(repeat.ok, false);
  assert.ok(repeat.errors.some(e => e.index === a.rows.length && e.code === 'duplicate_id'));
  const sameSource = structuredClone(a); sameSource.rows = [sameSource.rows[0]]; sameSource.rows[0].id += '_other';
  assert.ok(m.mergeDestinationBatches([a, sameSource], ctx).errors.some(e => e.code === 'duplicate_source'));
  const invalid = structuredClone(b); invalid.rows[0].jobs = [];
  assert.equal(m.mergeDestinationBatches([a, invalid], ctx).ok, false);
  assert.deepEqual(m.mergeDestinationBatches([], ctx), { ok: true, rows: [] });
});

test('G15R destination errors accumulate in field order, independently of object key order', async () => {
  const m = await load(), b = fixture('destinations_ds'); b.rows = [b.rows[0]];
  b.rows[0].id = 'dest.ring_a.beach_fixture'; b.rows[0].routeM = 0; b.rows[0].jobs = [];
  const expected = { ok: false, errors: [
    { index: 0, path: 'rows[0].id', code: 'area_mismatch' },
    { index: 0, path: 'rows[0].routeM', code: 'invalid_distance' },
    { index: 0, path: 'rows[0].jobs', code: 'invalid_jobs' },
  ] };
  assert.deepEqual(m.validateDestinationBatch(b, ctx), expected);
  const reversed = Object.fromEntries(Object.entries(b).reverse());
  reversed.rows = [Object.fromEntries(Object.entries(b.rows[0]).reverse())];
  assert.deepEqual(m.validateDestinationBatch(reversed, ctx), expected);
});

test('G15R destination exact keys apply to the envelope and every nested object', async () => {
  const m = await load();
  for (const path of [[], ['source'], ['rows', 0], ['rows', 0, 'label'], ['rows', 0, 'pos'], ['rows', 0, 'access'], ['rows', 0, 'provenance']]) {
    const b = structuredClone(good); let target = b;
    for (const key of path) target = target[key];
    target.unexpected = true;
    assert.ok(m.validateDestinationBatch(b, ctx).errors.some(e => e.code === 'extra_key'), JSON.stringify(path));
  }
  for (const id of ['dest.ring_a.x\n', 'dest.ring_a.' + 'x'.repeat(69), 'dest.RING_A.x']) {
    const b = structuredClone(good); b.rows[0].id = id;
    assert.ok(m.validateDestinationBatch(b, ctx).errors.some(e => e.code === 'invalid_id'));
  }
});

test('G15R destination numeric, provenance and context boundaries reject malformed inputs', async () => {
  const m = await load();
  for (const value of [NaN, Infinity, -1, 0, '100']) {
    const b = structuredClone(good); b.rows[0].routeM = value; b.rows[0].crowM = value;
    assert.equal(m.validateDestinationBatch(b, ctx).ok, false);
  }
  for (const context of [null, { ...ctx, poi: null }, { ...ctx, origin: { x: NaN, z: 0 } },
    { ...ctx, ownedKeys: {} }, { ...ctx, existing: [null] }, { ...ctx, brandHits: 'invalid' },
    { ...ctx, brandHits: () => true }, { ...ctx, brandHits: () => { throw Error('policy failure'); } }]) {
    assert.equal(m.validateDestinationBatch(good, context).ok, false);
  }
  const b = structuredClone(good);
  b.rows[0].provenance.sourceIds.push(b.rows[0].provenance.sourceIds[0]);
  b.rows[0].jobs.push('taxi');
  const codes = m.validateDestinationBatch(b, ctx).errors.map(e => e.code);
  assert.ok(codes.includes('invalid_jobs')); assert.ok(codes.includes('invalid_provenance'));
  assert.equal(m.validateDestinationBatch(good, { ...ctx, existing: new Set([good.rows[0].id]) }).ok, false);
});

test('G15R reports independent source metadata failures together', async () => {
  const m = await load(), b = structuredClone(good);
  b.source.sha256 = 'bad'; b.source.generator = '/outside';
  assert.deepEqual(m.validateDestinationBatch(b, ctx).errors, [
    { index: -1, path: 'source.sha256', code: 'invalid_source' },
    { index: -1, path: 'source.generator', code: 'invalid_source' },
  ]);
});

test('G15R query and merge reject invalid arguments without accepting partial data', async () => {
  const m = await load();
  for (const options of [null, { minCrowM: NaN }, { minCrowM: -1 }, { area: 'ring_c' }, { jobId: 1 }]) {
    assert.deepEqual(m.destinationsFor(good.rows, options), { ok: false, code: 'invalid_query' });
  }
  assert.deepEqual(m.destinationsFor(null), { ok: false, code: 'invalid_query' });
  assert.equal(m.mergeDestinationBatches(null, ctx).ok, false);
  const b = structuredClone(good); b.rows = [b.rows[0]]; b.rows[0].jobs = [];
  const result = m.mergeDestinationBatches([good, b, b], ctx);
  assert.equal(result.ok, false); assert.equal('rows' in result, false);
  assert.ok(result.errors.some(e => e.code === 'duplicate_id'));
  assert.ok(result.errors.some(e => e.path === 'batches[2].rows[0].jobs' && e.index === good.rows.length + 1));
});

test('G15R long-haul module has only allowed imports, passes purity and contains no Vietnamese literal', () => {
  const source = fs.readFileSync(moduleUrl, 'utf8');
  assert.doesNotMatch(source, /[À-ỹ]/u);
  for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) assert.ok(['../econ.js', '../zones.js', './geo.js'].includes(match[1]));
  const result = checkPurity({ entries: ['js/shared/v2/world/long_haul.js'], readSource: p => fs.readFileSync(new URL(p, root), 'utf8') });
  assert.deepEqual(result, { ok: true, violations: [] });
});
