import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as E } from '../../js/shared/v2/clock.js';
import { BENCHES, benchSeatWorld, nearestBench } from '../../js/shared/benches.js';
const read = name => JSON.parse(fs.readFileSync(new URL(`../../content/v2/${name}.json`, import.meta.url)));
const positions = [
  { id: 'stop.k1.test', kind: 'bus_stop', x: 0, z: 0, yaw: 0 },
  { id: 'ferry.ben_binh.south', kind: 'ferry', x: 0, z: 0, yaw: 0 },
  ...['tea_stall', 'vending', 'public_tap', 'fuel'].map((kind, i) => ({ id: `obj.${kind}.k1.01`, kind, x: 100 + i * 30, z: 10, yaw: 0 })),
];
const tables = {
  objects: { ...read('objects'), positions },
  transit: { ...read('transit'), routes: [{ id: '01', stops: ['stop.k1.test', 'stop.k1.other'], fare: 7000, headwayGameMinutes: 30 }],
    positions: [{ id: 'stop.k1.test', kind: 'bus_stop', routes: ['01'] }], ferry: { fare: 5000, route: [[0, 0], [0, -40], [-12, -113], [0, -186], [0, -226]] } },
  transit_geo: { playRadiusM: 1588, zones: [{ id: 'K1', seeds: [[0, 0]] }, { id: 'K2', seeds: [[20, 0]] }],
    routes: [{ id: '01', drivePath: [[0, 0], [1250, 0], [1250, 1250], [0, 1250], [0, 0]], halts: [{ stopId: 'stop.k1.test', haltArcM: 0 }, { stopId: 'stop.k1.other', haltArcM: 2500 }] }],
    stops: [{ id: 'stop.k1.test', stopZone: { c: [0, 0], u: [1, 0], hu: 3, hn: 1.25 } }],
    ferry: { south: { pontoon: { c: [0, 0], u: [1, 0], hu: 8, hn: 2.5 } }, north: { pontoon: { c: [0, -226], u: [1, 0], hu: 8, hn: 2.5 } } },
    objects: positions.filter(p => !['bus_stop', 'ferry'].includes(p.kind)).map(p => ({ ...p, interaction: { x: p.x, z: p.z + (p.kind === 'vending' ? 1.2 : 0), radiusM: { vending: 1.2, public_tap: 1, tea_stall: 1.5, fuel: 8 }[p.kind] } })) },
  world_v2: { busesPerRoute: { '01': 5 }, streetSeed: 'v2-street-events', bus: { dwellS: 20, rampS: 4, run24Hours: true },
    vending: [{ id: 'water', price: 8000 }, { id: 'tea', price: 10000 }, { id: 'juice', price: 12000 }],
    fuel: { classMap: { motorbike: 'motorbike', car: 'car', small_truck: 'small_truck', ba_gac: 'motorbike', container_tractor: null } },
    ferryService: { boats: 2, cruiseMs: 2.6, dockS: 45, crossingS: 87, openGameHour: 5, closeGameHour: 22 } },
};
const req = (kind, objectId, extra = {}) => ({ kind, objectId, reqId: 'request_123', ...extra });

test('G15a quote data, exact IDs, editable vending, delegated fuel and sole Voronoi lookup', async () => {
  const { worldObjects, quote, zoneOf } = await import('../../js/shared/v2/world/objects.js');
  const before = JSON.stringify(tables), rows = worldObjects(tables);
  assert.deepEqual(rows, positions); assert.ok(Object.isFrozen(rows) && rows.every(Object.isFrozen));
  for (const [kind, objectId, itemId, expected] of [
    ['bus', 'stop.k1.test', undefined, 7000], ['ferry', 'ferry.ben_binh.south', undefined, 5000],
    ['tea', 'obj.tea_stall.k1.01', 'tea', 3000], ['tap', 'obj.public_tap.k1.01', undefined, 0],
    ['vending', 'obj.vending.k1.01', 'water', 8000], ['vending', 'obj.vending.k1.01', 'tea', 10000], ['vending', 'obj.vending.k1.01', 'juice', 12000],
  ]) assert.equal(quote(tables, kind, { objectId, itemId }).price, expected);
  const edit = structuredClone(tables); edit.world_v2.vending[0].price = 9000;
  assert.equal(quote(edit, 'vending', { objectId: 'obj.vending.k1.01', itemId: 'water' }).price, 9000);
  assert.equal(quote(tables, 'fuel', { objectId: 'obj.fuel.k1.01' }).code, 'fuel_delegated');
  assert.equal(quote(tables, 'tea', { objectId: 'obj.vending.k1.01' }).ok, false);
  assert.equal(quote(tables, 'vending', { objectId: 'obj.vending.k1.01', itemId: 'unknown' }).ok, false);
  assert.equal(quote(tables, 'bus', { objectId: 'prefix_stop.k1.test' }).ok, false);
  assert.equal(zoneOf(tables, 10, 0), 'K1'); assert.equal(zoneOf(tables, 10.000001, 0), 'K2');
  for (const [x, z] of [[NaN, 0], [Infinity, 0]]) assert.equal(zoneOf(tables, x, z).ok, false);
  assert.equal(zoneOf(tables, 2000, 0), null);
  for (const kind of [new String('bus'), ['bus'], {}, null]) assert.equal(quote(tables, kind, { objectId: 'stop.k1.test' }).ok, false);
  assert.equal(JSON.stringify(tables), before);
});

test('G15a b/c shared eligibility vectors: exact keys, distance, stop/dock windows and trusted vehicle', async () => {
  const { purchaseEligibility: eligible } = await import('../../js/shared/v2/world/objects.js');
  const open = E + GAME_DAY_S * 5 / 24 * 1000;
  const vectors = [
    ['bus dwell boundary', req('bus', 'stop.k1.test', { routeId: '01', busIndex: 0 }), { x: 3, z: 1.25 }, E - 1, true],
    ['bus outside stop', req('bus', 'stop.k1.test', { routeId: '01', busIndex: 0 }), { x: 3.000001, z: 0 }, E - 1, false],
    ['bus just departed', req('bus', 'stop.k1.test', { routeId: '01', busIndex: 0 }), { x: 0, z: 0 }, E, false],
    ['bus index range', req('bus', 'stop.k1.test', { routeId: '01', busIndex: 5 }), { x: 0, z: 0 }, E - 1, false],
    ['bus wrong route', req('bus', 'stop.k1.test', { routeId: '02', busIndex: 0 }), { x: 0, z: 0 }, E - 1, false],
    ['north deck allowed', req('ferry', 'ferry.ben_binh.south', { pier: 'north' }), { x: 8, z: -223.5 }, Math.ceil(open + 87000), true],
    ['deck outside', req('ferry', 'ferry.ben_binh.south', { pier: 'north' }), { x: 8.000001, z: -226 }, Math.ceil(open + 87000), false],
    ['crossing', req('ferry', 'ferry.ben_binh.south', { pier: 'north' }), { x: 0, z: -226 }, Math.ceil(open + 86000), false],
    ['ferry closed', req('ferry', 'ferry.ben_binh.south', { pier: 'south' }), { x: 0, z: 0 }, E, false],
    ['tea', req('tea', 'obj.tea_stall.k1.01', { itemId: 'tea' }), { x: 101.5, z: 10 }, E, true],
    ['tea too far', req('tea', 'obj.tea_stall.k1.01'), { x: 101.500001, z: 10 }, E, false],
    ['vending front', req('vending', 'obj.vending.k1.01', { itemId: 'water' }), { x: 130, z: 11.2 }, E, true],
    ['tap boundary', req('tap', 'obj.public_tap.k1.01'), { x: 161, z: 10 }, E, true],
    ['tap too far', req('tap', 'obj.public_tap.k1.01'), { x: 161.000001, z: 10 }, E, false],
    ['fuel boundary', req('fuel', 'obj.fuel.k1.01', { vehicleClass: 'ba_gac', km: 1.25 }), { x: 198, z: 10, vehicleClass: 'ba_gac' }, E, true],
    ['fuel mismatch', req('fuel', 'obj.fuel.k1.01', { vehicleClass: 'car', km: 1 }), { x: 190, z: 10, vehicleClass: 'ba_gac' }, E, false],
    ['fuel exempt', req('fuel', 'obj.fuel.k1.01', { vehicleClass: 'container_tractor', km: 1 }), { x: 190, z: 10, vehicleClass: 'container_tractor' }, E, false],
  ];
  for (const [label, request, actor, now, ok] of vectors) { const result = eligible(tables, request, actor, now); assert.equal(result.ok, ok, `${label}: ${JSON.stringify(result)}`); assert.ok(Object.isFrozen(result)); }
  const valid = req('tap', 'obj.public_tap.k1.01'), actor = { x: 160, z: 10 };
  for (const bad of [null, [], {}, { ...valid, reqId: 'short' }, { ...valid, reqId: 'A'.repeat(80) }, { ...valid, reqId: 'a'.repeat(81) }, { ...valid, amount: 0 }, { ...valid, routeId: '01' }, { ...valid, objectId: 'not_an_id' }, { ...valid, kind: 'tea' }, { ...valid, kind: new String('tap') }, { ...valid, kind: ['tap'] }, { ...valid, itemId: 'tea' }]) assert.equal(eligible(tables, bad, actor, E).ok, false, JSON.stringify(bad));
  for (const km of [0, -1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '1']) assert.equal(eligible(tables, req('fuel', 'obj.fuel.k1.01', { vehicleClass: 'car', km }), { x: 190, z: 10, vehicleClass: 'car' }, E).ok, false);
  const enlarged = structuredClone(tables); enlarged.transit_geo.objects.find(o => o.kind === 'fuel').interaction.radiusM = 99;
  assert.equal(eligible(enlarged, req('fuel', 'obj.fuel.k1.01', { vehicleClass: 'car', km: 1 }), { x: 199, z: 10, vehicleClass: 'car' }, E).ok, false);
  const tractorMap = structuredClone(tables); tractorMap.world_v2.fuel.classMap.container_tractor = 'small_truck';
  assert.equal(eligible(tractorMap, req('fuel', 'obj.fuel.k1.01', { vehicleClass: 'container_tractor', km: 1 }), { x: 190, z: 10, vehicleClass: 'container_tractor' }, E).code, 'fuel_exempt', 'G15a objects.purchaseEligibility must refuse the tractor even with an edited map');
  assert.equal(eligible(tables, valid, { x: NaN, z: 10 }, E).ok, false);
  assert.equal(eligible(tables, { ...valid, reqId: 'a'.repeat(80) }, actor, E).ok, true);
});

test('G15a unchanged legacy bench geometry over 200 deterministic points and malformed inputs', () => {
  assert.equal(BENCHES.length, 16); assert.ok(Object.isFrozen(BENCHES) && BENCHES.every(Object.isFrozen));
  const seat = (i, s) => { const b = BENCHES[i]; if (!b || !Number.isInteger(i)) return null; const p = Number.isInteger(s) ? b.seats[s] : s; if (!Array.isArray(p) || p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null; return { x: b.x + p[0] * Math.cos(b.yaw) + p[1] * Math.sin(b.yaw), z: b.z - p[0] * Math.sin(b.yaw) + p[1] * Math.cos(b.yaw), yaw: b.yaw }; };
  for (const i of [-1, 0, 15, 16, .5, NaN, '0']) for (const s of [-1, 0, 3, 4, NaN, [0, 0], [Infinity, 0], null]) assert.deepEqual(benchSeatWorld(i, s), seat(i, s));
  let seed = 123456789;
  const rng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let q = 0; q < 200; q++) {
    const b = BENCHES[q % 16], x = b.x + (rng() - .5) * 12, z = b.z + (rng() - .5) * 12, r = rng() * 7;
    let best = null, bestD = r;
    for (let i = 0; i < 16; i++) for (let s = 0; s < BENCHES[i].seats.length; s++) { const p = seat(i, s), d = Math.hypot(p.x - x, p.z - z); if (d <= bestD) { bestD = d; best = { i, seat: s, d }; } }
    assert.deepEqual(nearestBench(x, z, r), best);
  }
  for (const args of [[NaN, 0, 1], [0, Infinity, 1], [0, 0, -1], [0, 0, NaN]]) assert.equal(nearestBench(...args), null);
});
