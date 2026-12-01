import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as E } from '../../js/shared/v2/clock.js';

// Deliberately small geometry; no host attachments or simulation clock.
const route = id => ({ id, stops: [`stop.k1.${id}a`, `stop.k1.${id}b`], fare: 7000, headwayGameMinutes: 30 });
const routes = ['01', '02', '03'].map(route);
const tables = {
  transit: { routes, positions: routes.flatMap(r => r.stops.map(id => ({ id, kind: 'bus_stop' }))),
    ferry: { route: [[0, 0], [0, -40], [-12, -113], [0, -186], [0, -226]] } },
  transit_geo: { routes: routes.map(r => ({ id: r.id,
    drivePath: [[0, 0], [1250, 0], [1250, 1250], [0, 1250], [0, 0]],
    halts: r.stops.map((stopId, i) => ({ stopId, haltArcM: i * 2500 })) })) },
  world_v2: { busesPerRoute: { '01': 5, '02': 6, '03': 6 },
    bus: { dwellS: 20, rampS: 4, run24Hours: true },
    ferryService: { boats: 2, cruiseMs: 2.6, dockS: 45, crossingS: 87, openGameHour: 5, closeGameHour: 22 } },
};
const H = 30 * (GAME_DAY_S / 24) / 60;
const at = seconds => Math.ceil(E + seconds * 1000);
const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);

test('G15a bus departures, preceding dwell, negative wrap and exact 5/6/6 cycles', async () => {
  const { busStateAt, busPlan, busesFor, nextArrivals } = await import('../../js/shared/v2/world/schedule.js');
  assert.equal(busesFor(tables, 3).length, 17);
  for (const tier of [0, 1]) {
    assert.equal(busesFor(tables, tier).length, 9);
    for (const r of routes) assert.deepEqual(busesFor(tables, tier).filter(b => b.routeId === r.id).map(b => b.busIndex), [0, 2, 4]);
  }
  for (const r of routes) {
    const p = busPlan(tables, r.id), n = tables.world_v2.busesPerRoute[r.id];
    assert.equal(p.ok, true); near(p.cycleS, n * H); near(p.cruiseMs, 5000 / (n * H - 40));
    assert.ok(p.cruiseMs >= 5 && p.cruiseMs <= 9.5);
    for (const segment of p.segments) { assert.ok(segment.peakMs > p.cruiseMs); near(segment.peakMs * (segment.durationS - 4), segment.distanceM); }
    for (let k = 0; k < n; k++) for (const cycle of [-2, -1, 0, 1, 10]) {
      const departure = at(k * H + cycle * p.cycleS);
      const before = busStateAt(tables, r.id, k, departure - 1);
      assert.equal(before.phase, 'dwell'); assert.equal(before.stopId, r.stops[0]);
      const after = busStateAt(tables, r.id, k, departure);
      assert.equal(after.phase, 'drive'); assert.equal(after.stopId, null); assert.ok(after.arcM < 1e-6);
    }
    for (let t = 0; t <= GAME_DAY_S; t += 17) for (let k = 0; k < n; k++) {
      const s = busStateAt(tables, r.id, k, at(t));
      assert.deepEqual(s, busStateAt(tables, r.id, k, at(t)));
      assert.ok(Object.isFrozen(s)); assert.ok([s.x, s.z, s.yaw, s.arcM, s.speedMs].every(Number.isFinite));
      assert.ok(s.arcM >= 0 && s.arcM < 5000); assert.ok(s.speedMs >= 0);
    }
  }
  const arrivals = nextArrivals(tables, routes[0].stops[0], E - 20001, 1);
  const departures = arrivals.map(a => a.departureMs).sort((a, b) => a - b);
  const gaps = departures.slice(1).map((d, i) => (d - departures[i]) / (H * 1000));
  near(gaps[0], 2, .00001); near(gaps[1], 2, .00001);
  near((departures[0] + 5 * H * 1000 - departures[2]) / (H * 1000), 1, .00001);
  assert.ok(arrivals.every(a => a.arrivalMs >= E - 20001 && a.departureMs > a.arrivalMs));
  assert.ok(Object.isFrozen(arrivals) && arrivals.every(Object.isFrozen));
  assert.deepEqual(busesFor(tables, 1).map(b => busStateAt(tables, b.routeId, b.busIndex, E + 123456)),
    busesFor(tables, 3).filter(b => [0, 2, 4].includes(b.busIndex)).map(b => busStateAt(tables, b.routeId, b.busIndex, E + 123456)));
});

test('G15a trapezoid ramps integrate distance without extending a short segment', async () => {
  const { busPlan, busStateAt } = await import('../../js/shared/v2/world/schedule.js');
  const p = busPlan(tables, '01'), s = p.segments[0];
  const first = busStateAt(tables, '01', 0, E + 2000);
  near(first.speedMs, s.peakMs / 2); near(first.arcM, s.peakMs / 2);
  const t = at(s.durationS - 2), last = busStateAt(tables, '01', 0, t);
  near(last.speedMs, s.peakMs / 2, .01); near(last.arcM, 2500 - s.peakMs / 2, .02);
  const bad = structuredClone(tables); bad.transit_geo.routes[0].halts[1].haltArcM = 1;
  assert.equal(busPlan(bad, '01').code, 'impossible_bus_segment');
  const tooSlow = structuredClone(tables); tooSlow.world_v2.busesPerRoute['01'] = 100;
  assert.equal(busPlan(tooSlow, '01').code, 'invalid_bus_cruise');
  for (const now of [NaN, Infinity, E + .5, -1, 8e15, '0', null]) assert.equal(busStateAt(tables, '01', 0, now).ok, false);
  for (const index of [-1, 5, 1.5, NaN, '0']) assert.equal(busStateAt(tables, '01', index, E).ok, false);
  assert.equal(busStateAt(tables, '99', 0, E).ok, false);
  assert.equal(busStateAt({}, '01', 0, E).ok, false);
});

test('G15a ferry uses all five points, 87/45 seconds, last admissible departure and continuous mooring', async () => {
  const { ferryStateAt, ferryDockedAt, ferryPlan } = await import('../../js/shared/v2/world/schedule.js');
  const p = ferryPlan(tables), open = GAME_DAY_S * 5 / 24, close = GAME_DAY_S * 22 / 24;
  assert.equal(p.departureEveryS, 132); assert.equal(p.crossingS, 87); assert.equal(p.departureCount, 38);
  assert.ok(p.lengthM > 226); near(p.actualCruiseMs, p.lengthM / 87);
  for (const boat of [0, 1]) {
    assert.equal(ferryStateAt(tables, boat, at(open) - 1).phase, 'moored');
    assert.equal(ferryStateAt(tables, boat, at(open)).phase, 'crossing');
    const mid = ferryStateAt(tables, boat, at(open + 43.5));
    near(mid.x, -12, .01); near(mid.z, -113, .01);
    const dock = ferryStateAt(tables, boat, at(open + 87));
    assert.equal(dock.phase, 'docked'); assert.equal(dock.pier, boat ? 'south' : 'north');
    assert.equal(ferryDockedAt(tables, dock.pier, at(open + 87)).boatIndex, boat);
    assert.equal(ferryStateAt(tables, boat, at(open + 132)).phase, 'crossing');
    const lastDeparture = open + (p.departureCount - 1) * 132;
    assert.ok(lastDeparture + 87 <= close); assert.ok(lastDeparture + 132 + 87 > close);
    assert.equal(ferryStateAt(tables, boat, at(lastDeparture) - 1).phase, 'docked');
    assert.equal(ferryStateAt(tables, boat, at(lastDeparture)).phase, 'crossing');
    const reached = ferryStateAt(tables, boat, at(lastDeparture + 87));
    assert.equal(reached.phase, 'moored');
    for (const t of [lastDeparture + 132, close, GAME_DAY_S - .001, GAME_DAY_S, GAME_DAY_S + open - .001]) {
      const s = ferryStateAt(tables, boat, at(t)); assert.equal(s.phase, 'moored');
      near(s.x, reached.x); near(s.z, reached.z); assert.ok(Object.isFrozen(s));
    }
  }
  for (const t of [open - 1, open, close, 0, GAME_DAY_S]) for (const pier of ['south', 'north']) assert.equal(ferryDockedAt(tables, pier, at(t)), null);
  assert.equal(ferryStateAt(tables, 2, E).ok, false);
  assert.equal(ferryDockedAt(tables, 'east', E).ok, false);
});
