import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkPurity } from '../../tools/v2/purity_check.mjs';

const root = new URL('../../', import.meta.url);
const moduleUrl = new URL('js/shared/v2/world/stop_ext.js', root);
const load = async () => {
  try { return await import(moduleUrl.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === moduleUrl.href) return {};
    throw error;
  }
};
const read = path => JSON.parse(fs.readFileSync(new URL(path, root), 'utf8'));
const fixture = name => read(`tests/v2/fixtures/g15r/${name}.json`);
const good = fixture('stops_ring_a');
const ctx = { transit: read('content/v2/transit.json'), transitGeo: read('content/v2/transit_geo.json'),
  ...fixture('stop_geometry'), brandHits: text => text.includes('Restricted label') ? [{}] : [] };
const frozen = value => {
  if (value && ['object', 'function'].includes(typeof value)) {
    assert.equal(Object.isFrozen(value), true);
    for (const child of Object.values(value)) frozen(child);
  }
};

test('G15R graph-backed stop extension batch is accepted', async () => {
  const m = await load(), before = structuredClone(good);
  const result = m.validateStopExtBatch?.(good, ctx);
  assert.equal(result?.ok, true, 'G15R stop extension not accepted: ' + JSON.stringify(result));
  assert.deepEqual(result.rows, good.rows); frozen(result);
  assert.deepEqual(good, before); assert.equal(Object.isFrozen(good.rows[0].halt), false);
  assert.equal(Object.isFrozen(ctx.transit.routes[0].stops), false);
});

for (const { code, batch, context } of fixture('broken_stops')) {
  test(`G15R stop extension rejects ${code}`, async () => {
    const m = await load(), before = JSON.stringify(batch);
    const result = m.validateStopExtBatch?.(batch, { ...ctx, ...context });
    assert.equal(result?.ok, false, JSON.stringify(result));
    assert.ok(result.errors.some(error => error.code === code), JSON.stringify(result));
    assert.deepEqual(result, m.validateStopExtBatch(batch, { ...ctx, ...context }));
    for (const error of result.errors) assert.deepEqual(Object.keys(error), ['index', 'path', 'code']);
    assert.equal(JSON.stringify(batch), before); frozen(result);
  });
}

test('G15R stop.ds.khu1 is accepted only with the G0ds extension table', async () => {
  const m = await load(), batch = fixture('stops_ds');
  assert.equal(m.validateStopExtBatch(batch, ctx).ok, false);
  const zonesExt = read('content/v2/zones_ext.json');
  const result = m.validateStopExtBatch(batch, { ...ctx, zonesExt });
  assert.equal(result.ok, true, JSON.stringify(result));
  frozen(result); assert.equal(Object.isFrozen(zonesExt.zones[0]), false);
  assert.equal(m.validateStopExtBatch(batch, { ...ctx, zonesExt: { ...zonesExt, version: 0 } }).ok, false);
});

test('G15R stop geometry honors exact one-metre and 22-metre boundaries', async () => {
  const m = await load(), batch = structuredClone(good); batch.rows = [batch.rows[0]];
  batch.rows[0].halt.z = 1;
  assert.equal(m.validateStopExtBatch(batch, { ...ctx, junctions: [] }).ok, true);
  batch.rows[0].halt.z = 0;
  assert.equal(m.validateStopExtBatch(batch, { ...ctx, junctions: [{ x: 38, z: 0, degree: 3 }] }).ok, true);
  assert.equal(m.validateStopExtBatch(batch, { ...ctx, junctions: [{ x: 38.001, z: 0, degree: 3 }] }).ok, false);
  assert.equal(m.validateStopExtBatch(batch, { ...ctx, junctions: [{ x: 60, z: 0, degree: 2 }] }).ok, true);
  const transitGeo = { routes: [{ id: '01', drivePath: ctx.drivePath }], stops: [] };
  assert.equal(m.validateStopExtBatch(batch, { ...ctx, drivePath: undefined, transitGeo }).ok, true);
  batch.rows[0].halt.z = 1.2;
  assert.ok(m.validateStopExtBatch(batch, { ...ctx, drivePath: undefined, transitGeo }).errors.some(e => e.code === 'halt_off_path'));
});

test('G15R existing-stop collisions include route lists, positions and geography', async () => {
  const m = await load();
  for (const place of ['route', 'position', 'geography']) {
    const context = structuredClone({ transit: ctx.transit, transitGeo: ctx.transitGeo, drivePath: ctx.drivePath });
    const id = good.rows[0].id;
    if (place === 'route') context.transit.routes[0].stops.push(id);
    if (place === 'position') context.transit.positions.push({ id });
    if (place === 'geography') context.transitGeo.stops.push({ id });
    assert.ok(m.validateStopExtBatch(good, context).errors.some(e => e.code === 'duplicate_existing'));
  }
});

test('G15R insertAfter accepts only a base stop or an earlier extension on the same route', async () => {
  const m = await load();
  for (const [index, insertAfter] of [[0, good.rows[1].id], [0, good.rows[0].id], [2, good.rows[0].id]]) {
    const b = structuredClone(good); b.rows[index].insertAfter = insertAfter;
    assert.ok(m.validateStopExtBatch(b, ctx).errors.some(e => e.code === 'invalid_insert_after'));
  }
  const b = structuredClone(good); b.owner = 'R2';
  assert.ok(m.validateStopExtBatch(b, ctx).errors.some(e => e.code === 'owner_area'));
});

test('G15R extendedStops returns stable route order and keeps fare, headway and untouched routes identical', async () => {
  const m = await load(), before = structuredClone(ctx.transit), rows = structuredClone(good.rows);
  const routes = m.extendedStops?.(ctx.transit, rows);
  assert.ok(Array.isArray(routes)); frozen(routes);
  const expected = structuredClone(before.routes);
  expected[0].stops.splice(1, 0, rows[0].id, rows[1].id);
  expected[1].stops.splice(1, 0, rows[2].id);
  assert.deepEqual(routes, expected);
  assert.deepEqual(routes[2], before.routes[2]);
  assert.deepEqual(m.extendedStops(ctx.transit, []), before.routes);
  assert.deepEqual(m.extendedStops(ctx.transit, rows.slice(0, 2))[1], before.routes[1]);
  for (let i = 0; i < routes.length; i++) {
    const { stops, ...data } = routes[i], { stops: originalStops, ...originalData } = before.routes[i];
    assert.deepEqual(data, originalData);
  }
  assert.deepEqual(ctx.transit, before); assert.deepEqual(rows, good.rows);
  assert.equal(Object.isFrozen(ctx.transit.routes[0].stops), false);
  const siblings = structuredClone(rows); siblings[1].insertAfter = siblings[0].insertAfter;
  assert.deepEqual(m.extendedStops(ctx.transit, siblings)[0].stops.slice(0, 3), [before.routes[0].stops[0], rows[0].id, rows[1].id]);
});

test('G15R projection refuses closed routes and invalid chains instead of dropping rows', async () => {
  const m = await load(), rows = structuredClone(good.rows);
  rows[0].routeId = '03'; rows[0].insertAfter = ctx.transit.routes[2].stops[0];
  assert.equal(m.extendedStops(ctx.transit, rows).ok, false);
  rows[0] = { ...good.rows[0], insertAfter: 'stop.ring_a.missing' };
  assert.equal(m.extendedStops(ctx.transit, rows).ok, false);
});

test('G15R stop exact keys reject economics keys at every object boundary', async () => {
  const m = await load();
  for (const path of [[], ['source'], ['rows', 0], ['rows', 0, 'name'], ['rows', 0, 'halt'], ['rows', 0, 'provenance']]) {
    const b = structuredClone(good); let target = b;
    for (const key of path) target = target[key];
    target.fare = 1;
    assert.ok(m.validateStopExtBatch(b, ctx).errors.some(e => e.code === 'extra_key'));
  }
  for (const key of ['fare', 'headwayGameMinutes', 'busCount']) {
    const b = structuredClone(good); b.rows[0][key] = 1;
    assert.ok(m.validateStopExtBatch(b, ctx).errors.some(e => e.code === 'extra_key'));
  }
});

test('G15R stop errors accumulate deterministically and never freeze caller input', async () => {
  const m = await load(), b = structuredClone(good); b.rows = [b.rows[0]];
  b.rows[0].halt.z = 1.2;
  const context = { ...ctx, junctions: [{ x: 45, z: 1.2, degree: 3 }] };
  const expected = { ok: false, errors: [
    { index: 0, path: 'rows[0].halt', code: 'halt_off_path' },
    { index: 0, path: 'rows[0].halt', code: 'near_junction' },
  ] };
  assert.deepEqual(m.validateStopExtBatch(b, context), expected);
  assert.equal(Object.isFrozen(b.rows[0].halt), false);
});

test('G15R invalid halt yaw still reports independently measurable geometry errors', async () => {
  const m = await load(), b = structuredClone(good); b.rows = [b.rows[0]];
  b.rows[0].halt.yaw = NaN; b.rows[0].halt.z = 1.2;
  const result = m.validateStopExtBatch(b, { ...ctx, junctions: [{ x: 45, z: 1.2, degree: 3 }] });
  assert.deepEqual(result.errors.map(e => e.code), ['invalid_pose', 'halt_off_path', 'near_junction']);
});

test('G15R stop malformed geometry, tables, poses and policy ports fail closed', async () => {
  const m = await load();
  for (const context of [null, { ...ctx, transit: { routes: Array(1) } },
    { ...ctx, drivePath: [[0, 0], [0, 0]] }, { ...ctx, drivePath: 'bad' },
    { ...ctx, junctions: [{ x: 0, z: 0, degree: NaN }] }, { ...ctx, junctions: null },
    { ...ctx, transitGeo: { routes: {} } }, { ...ctx, ownedKeys: {} },
    { ...ctx, brandHits: 'invalid' }, { ...ctx, brandHits: () => true },
    { ...ctx, brandHits: () => { throw Error('policy failure'); } }]) {
    assert.equal(m.validateStopExtBatch(good, context).ok, false);
  }
  for (const key of ['x', 'z', 'yaw']) {
    const b = structuredClone(good); b.rows[0][key] = Infinity; b.rows[0].halt[key] = NaN;
    assert.equal(m.validateStopExtBatch(b, ctx).ok, false);
  }
  assert.equal(m.extendedStops(null, []).ok, false);
  assert.equal(m.extendedStops(ctx.transit, null).ok, false);
  assert.equal(m.extendedStops(ctx.transit, [good.rows[0], good.rows[0]]).ok, false);
});

test('G15R R1 B-border stops require delegated receiving keys and M2 requires ds', async () => {
  const m = await load(), batch = structuredClone(good); batch.rows = [batch.rows[0]];
  batch.area = 'ring_b'; batch.rows[0].zone = 'ring_b'; batch.rows[0].id = 'stop.ring_b.fixture_1';
  assert.equal(m.validateStopExtBatch(batch, ctx).ok, false);
  assert.equal(m.validateStopExtBatch(batch, { ...ctx, ownedKeys: [batch.rows[0].id] }).ok, true);
  batch.owner = 'R2'; assert.equal(m.validateStopExtBatch(batch, ctx).ok, true);
  batch.owner = 'M2'; assert.ok(m.validateStopExtBatch(batch, ctx).errors.some(e => e.code === 'owner_area'));
});

test('G15R stop extension schema and exports are frozen and source passes purity', async () => {
  const m = await load();
  assert.equal(m.STOP_EXT_SCHEMA, 'hp.v2.stop-ext/1');
  for (const value of Object.values(m)) frozen(value);
  const source = fs.readFileSync(moduleUrl, 'utf8'); assert.doesNotMatch(source, /[À-ỹ]/u);
  for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) assert.ok(['../econ.js', '../zones.js', './geo.js'].includes(match[1]));
  assert.deepEqual(checkPurity({ entries: ['js/shared/v2/world/stop_ext.js'], readSource: p => fs.readFileSync(new URL(p, root), 'utf8') }), { ok: true, violations: [] });
});
