import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as benches from '../../js/shared/benches.js';
import { ROADS_DT, BRIDGE_WAYS } from '../../js/mapdata.js';
import { buildRoadGraph } from '../../js/roadgraph.js';
import { PLAY_RADIUS } from '../../js/shared/constants.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as E } from '../../js/shared/v2/clock.js';
import { pathMeasure, pathPoint, projectPath } from '../../js/shared/v2/world/geo.js';
import { busPlan, busStateAt, busesFor } from '../../js/shared/v2/world/schedule.js';

// These checks use only repository data. The oracle was captured from the
// dispatch BASE before publication; no attachment directory or Git history is needed.
const read = file => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const table = name => read(`../../content/v2/${name}.json`);
const tables = () => Object.fromEntries(['transit', 'transit_geo', 'world_v2', 'objects', 'events'].map(name => [name, table(name)]));
const base = read('./fixtures/g15a_benches_base.json');
const kinds = { bench: 52, tea_stall: 30, vending: 20, public_tap: 10, ward_board: 8, fuel: 4, chess_table: 2, court: 1, bus_stop: 23, ferry: 1 };
const sortedIds = rows => rows.map(row => row.id).sort();
const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

let junctionCache;
function junctions() {
  if (!junctionCache) {
    const elevated = new Set(BRIDGE_WAYS.filter(way => ['span', 'ramp'].includes(way.kind)).flatMap(way => way.ri || []));
    const roads = ROADS_DT.filter((road, index) => !elevated.has(index));
    const graph = buildRoadGraph(roads, { radius: PLAY_RADIUS - 10, margin: 0 });
    junctionCache = graph.nodes.filter(node => node.out.length >= 3);
    assert.ok(junctionCache.length > 0);
  }
  return junctionCache;
}
function assertClear(point, label) {
  const distance = Math.min(...junctions().map(node => Math.hypot(point.x - node.x, point.z - node.z)));
  assert.ok(distance >= 22, `${label}: ${distance} m from a node with degree >= 3`);
}

test('G15aFU committed tables contain exactly 151 objects, 23 stops and 25 transit positions', () => {
  const objects = table('objects'), transit = table('transit');
  assert.equal(objects.positions.length, 151);
  assert.equal(new Set(objects.positions.map(row => row.id)).size, 151);
  assert.deepEqual(Object.fromEntries(Object.keys(kinds).map(kind => [kind, objects.positions.filter(row => row.kind === kind).length])), kinds);
  assert.equal(transit.positions.length, 25);
  assert.equal(new Set(transit.positions.map(row => row.id)).size, 25);
  const stops = transit.positions.filter(row => row.kind === 'bus_stop');
  assert.equal(stops.length, 23);
  assert.equal(transit.positions.filter(row => row.kind === 'ferry_pier').length, 2);
  assert.deepEqual(sortedIds(stops), sortedIds(objects.positions.filter(row => row.kind === 'bus_stop')));
  assert.deepEqual(transit.routes.map(route => route.stops.length), [9, 8, 7]);
  assert.deepEqual([...new Set(transit.routes.flatMap(route => route.stops))].sort(), sortedIds(stops));
  for (const row of [...objects.positions, ...transit.positions]) assert.ok([row.x, row.z, row.yaw].every(Number.isFinite), row.id);
  const repairedBench = objects.positions.find(row => row.id === 'obj.bench.k6.02');
  assert.deepEqual([repairedBench.x, repairedBench.z, repairedBench.yaw], [483.91, -852.11, .22]);
  const geo = table('transit_geo');
  assert.deepEqual(sortedIds(geo.stops), sortedIds(stops));
  const repairedHalt = geo.stops.find(row => row.id === 'stop.k3.ho_tam_bac').halt;
  assert.deepEqual([repairedHalt.x, repairedHalt.z], [-748.71, 220.59]);
});

test('G15aFU flag off keeps the sixteen BASE rows byte-identical and deep-equals 200 BASE samples', () => {
  const source = fs.readFileSync(new URL('../../js/shared/benches.js', import.meta.url), 'utf8');
  const legacy = source.match(/export const BENCHES = Object\.freeze\(\[[\s\S]*?\]\.map\(\(b\) => Object\.freeze\(b\)\)\);/)[0];
  assert.equal(createHash('sha256').update(legacy).digest('hex'), base.legacyBlockSha256);
  assert.deepEqual(benches.BENCHES, base.benches);
  assert.equal(base.samples.length, 200);
  for (const sample of base.samples) {
    assert.deepEqual(benches.nearestBench(...sample.point), sample.nearest);
    assert.deepEqual(benches.benchSeatWorld(sample.i, sample.seat), sample.seatWorld);
  }
});

test('G15aFU strict bench opt-in exposes all 82 committed sites and both seat readers', t => {
  assert.equal(typeof benches.setBenchesV2, 'function');
  t.after(() => benches.setBenchesV2(false));
  assert.equal(benches.activeBenches(), benches.BENCHES);
  for (const value of [false, undefined, null, 1, 'true', {}]) {
    benches.setBenchesV2(value);
    assert.equal(benches.activeBenches(), benches.BENCHES);
    assert.equal(benches.benchSeatWorld(16, 0), null);
  }
  const added = table('objects').positions.filter(row => !row.existing && ['bench', 'tea_stall'].includes(row.kind));
  assert.equal(added.length, 66);
  const active = benches.setBenchesV2(true);
  assert.equal(active, benches.BENCHES_V2);
  assert.equal(active.length, 82);
  assert.equal(new Set(active.map(row => row.id)).size, 82);
  assert.deepEqual(sortedIds(active.slice(16)), sortedIds(added));
  assert.ok(Object.isFrozen(active));
  for (let i = 0; i < active.length; i++) {
    const row = active[i];
    assert.ok(Object.isFrozen(row) && Object.isFrozen(row.seats) && row.seats.every(Object.isFrozen));
    if (i < 16) assert.equal(row, benches.BENCHES[i]);
    else {
      const published = added.find(item => item.id === row.id);
      assert.deepEqual([row.x, row.z, row.yaw], [published.x, published.z, published.yaw]);
      assert.equal(row.kind, published.kind === 'bench' ? 'stone' : 'tea');
      assert.equal(row.seats, benches.BENCHES[row.kind === 'tea' ? 1 : 0].seats);
      const point = benches.benchSeatWorld(i, 0);
      assert.ok([point.x, point.z, point.yaw].every(Number.isFinite));
      assert.deepEqual(benches.nearestBench(point.x, point.z, .001), { i, seat: 0, d: 0 });
    }
  }
  benches.setBenchesV2(false);
  for (const sample of base.samples) assert.deepEqual(benches.nearestBench(...sample.point), sample.nearest);
});

test('G15aFU every committed halt is within 1 m of its drivePath and at least 22 m from junctions', () => {
  const data = tables();
  for (const stop of data.transit_geo.stops) assertClear(stop.halt, stop.id);
  for (const route of data.transit.routes) {
    const geo = data.transit_geo.routes.find(row => row.id === route.id);
    assert.deepEqual(geo.drivePath[0], geo.drivePath.at(-1));
    assert.deepEqual(geo.halts.map(halt => halt.stopId), route.stops);
    const measure = pathMeasure(geo.drivePath);
    close(measure.lengthM, geo.driveLengthM);
    for (const halt of geo.halts) {
      const stop = data.transit_geo.stops.find(row => row.id === halt.stopId);
      const projected = projectPath(measure, stop.halt.x, stop.halt.z);
      assert.ok(projected.distanceM <= 1, `${route.id}/${stop.id}: ${projected.distanceM} m`);
      close(projected.distanceM, halt.haltDistanceM);
      const dwell = pathPoint(measure, halt.haltArcM);
      assert.ok(Math.hypot(dwell.x - stop.halt.x, dwell.z - stop.halt.z) <= 1, stop.id);
      assertClear(dwell, `${route.id}/${stop.id} dwell`);
    }
  }
});

test('G15aFU committed bus cruise stays in [5,9.5] and all buses dwell clear of junctions across day wrap', () => {
  const data = tables();
  assert.equal(busesFor(data, 3).length, 17);
  assert.equal(busesFor(data, 0).length, 9);
  for (const route of data.transit.routes) {
    const plan = busPlan(data, route.id);
    assert.equal(plan.ok, true, `${route.id}: ${plan.code}`);
    const expected = plan.lengthM / (data.world_v2.busesPerRoute[route.id] * route.headwayGameMinutes * GAME_DAY_S / 24 / 60 - route.stops.length * data.world_v2.bus.dwellS);
    close(plan.cruiseMs, expected);
    assert.ok(plan.cruiseMs >= 5 && plan.cruiseMs <= 9.5);
    for (let bus = 0; bus < plan.count; bus++) for (const cycle of [-1, 0, 1, 10]) for (const segment of plan.segments) {
      const now = Math.ceil(E + (bus * plan.headwayS + cycle * plan.cycleS + segment.arrivalOffsetS + plan.dwellS / 2) * 1000);
      const state = busStateAt(data, route.id, bus, now);
      assert.equal(state.phase, 'dwell');
      assert.equal(state.stopId, segment.toStopId);
      assert.equal(state.speedMs, 0);
      assertClear(state, `${route.id}/${bus}/${state.stopId}`);
    }
  }
});
