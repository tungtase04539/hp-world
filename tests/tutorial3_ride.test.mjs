import test from 'node:test';
import assert from 'node:assert/strict';
import { rideDefinition, rideRoute, ridePoint } from '../js/shared/tutorial3_ride.js';
import { quest3PublicPoints, createQuest3World } from '../server/src/game/quest3_world.js';
import { loadQuest3Content } from '../server/src/game/quest3_engine.js';

test('scripted routes follow directed public road edges and right-hand lanes deterministically', async () => {
  const world = createQuest3World({ points: quest3PublicPoints(), content: await loadQuest3Content() });
  const points = { station: world.resolveTarget({ landmarkId: 'station' }), postoffice: world.resolveTarget({ landmarkId: 'postoffice' }), tea: world.resolveTarget({ npcId: 'yen_tra' }) };
  assert.equal(rideDefinition('T10', points), null);
  for (const step of ['T11', 'T13']) {
    const def = rideDefinition(step, points), route = rideRoute(def.from, def.to);
    assert.equal(def.durationMs, 75000);
    assert.ok(route.length > 1500 && route.length < 2200);
    assert.deepEqual(route.legs.map(l => l.code), rideRoute(def.from, def.to).legs.map(l => l.code));
    for (const leg of route.legs) {
      const reverse = leg.code & 1;
      assert.ok(!leg.edge.oneway || leg.edge.oneway === (reverse ? 2 : 1));
      const p = ridePoint(route, (leg.start + leg.edge.L / 2) / route.length);
      assert.ok([p.x, p.z, p.tx, p.tz].every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(p.tx, p.tz) - 1) < 1e-5);
    }
    assert.deepEqual(ridePoint(route, -1), ridePoint(route, 0));
    assert.deepEqual(ridePoint(route, 2), ridePoint(route, 1));
  }
});
