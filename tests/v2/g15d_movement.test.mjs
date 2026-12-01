import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Validator, vehicleAllowed, createVehicles } from '../../server/src/game/validate.js';
import { MODE } from '../../js/shared/constants.js';
import { MV, landOk, waterOk } from '../../js/shared/move.js';
import { TRANSIT_RIDING } from '../../js/v2/transit.js';
import { ferryStateAt } from '../../js/shared/v2/world/schedule.js';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';

test('G15d real server/shared validator regression: no authoritative scheduled driver means PILLION must fail closed', () => {
  const session = { entity: { x: -179.49, z: -943.19, mode: MODE.WALK, channel: 1 } };
  const vehicles = createVehicles(), v = new Validator(), start = 1000000;
  v.reset(session.entity.x, session.entity.z, MODE.WALK, start, false);
  const allowed = vehicleAllowed(vehicles, null, session, MODE.PILLION, 0, start + 67);
  assert.equal(allowed, false);
  const result = v.onState(67, session.entity.x, session.entity.z, MODE.PILLION, start + 67, allowed);
  assert.equal(result.accepted, false); assert.equal(result.violation, MV.MODE);
  assert.equal(vehicles.size, 0); assert.equal(TRANSIT_RIDING.ok, false);
});

test('G15d ferry water rules remain enabled: an unclaimed boat is refused, and an on-foot passenger is not a water mode', () => {
  const tables = Object.fromEntries(['transit', 'transit_geo', 'world_v2'].map(k =>
    [k, JSON.parse(readFileSync(new URL('../../content/v2/' + k + '.json', import.meta.url)))]));
  const now = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 * 5 / 24) + 43000;
  const p = ferryStateAt(tables, 0, now), vehicles = createVehicles(), session = { entity: { ...p, mode: MODE.WALK } };
  assert.equal(waterOk(p.x, p.z), true); assert.equal(landOk(p.x, p.z), false);
  assert.equal(vehicleAllowed(vehicles, null, session, MODE.BOAT, 0, now), false);
  const v = new Validator(); v.reset(p.x, p.z, MODE.WALK, now, false);
  assert.equal(v.onState(67, p.x, p.z, MODE.RUN, now + 67, true).violation, MV.WATER);
  assert.equal(v.extraFlags, 0, 'never SKIP_SURFACE');
});
