await import('./register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFile } = await import('node:fs/promises');
const { Scene, PerspectiveCamera } = await import('three');
const { ROADS_DT } = await import('../../js/mapdata.js');
const { buildRoadNet } = await import('../../js/roadnet.js');
const { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } = await import('../../js/roadmarks.js');
const { setTrafficClock, vehicleHalfLength } = await import('../../js/traffic_rules.js');
const initialModule = await import('../../js/traffic.js');

test('natural t0 junction cohort stays alive, clears its rear, and the counted bubble stays below 900 seconds', { timeout: 180_000 }, async () => {
  let now = 0; setTrafficClock(() => now * 1000);
  const net = buildRoadNet(ROADS_DT, { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE });
  const world = { groundHeight: () => 2, footSurfaceY: () => 2, roadNet: net };
  // Preserve the frozen observer's enumeration fleet and fresh per-bubble RNG.
  initialModule.createTraffic(new Scene(), world);
  const { createTraffic } = await import('../../js/traffic.js?cd6bubble=22');
  const traffic = createTraffic(new Scene(), world), g = traffic.graph;
  const { plan } = JSON.parse(await readFile(new URL('./fixtures/trjamfix2/plan.json', import.meta.url)));
  const [x, z] = plan[22].center, player = { x, z, y: 100 };
  const camera = new PerspectiveCamera(70, 16 / 9, .1, 2000);
  camera.position.set(player.x, 170, player.z + 20); camera.lookAt(player.x, 2, player.z);
  const tracking = new Map(), cohort = new Map(); let maximum = 0;
  for (let tick = 0; tick < 36000; tick++) {
    now = tick * .05; traffic.update(.05, now, player, camera.position, camera);
    if (tick === 0) for (const a of traffic.agents) {
      const e = g.edges[a.e], end = g.nodes[a.dir ? e.a : e.b];
      if (a.type !== 'walk' && e.osmId === 962007423 && Math.hypot(end.x - player.x, end.z - player.z) < 4)
        cohort.set(a, { id: a.audioId, reached: null, rearClear: null });
    }
    const live = new Set(traffic.agents);
    for (const [a, record] of cohort) if (record.rearClear == null) {
      assert.ok(live.has(a) && !a.kill, `natural source ${record.id} cannot earn removal credit`);
      if (g.edges[a.e].osmId === 174626770) {
        record.reached ??= now;
        if (Math.hypot(a.x - player.x, a.z - player.z) > 25 + vehicleHalfLength(a)) record.rearClear = now;
      }
    }
    for (const [a] of tracking) if (!live.has(a)) tracking.delete(a);
    for (const a of traffic.agents) if (a.type !== 'walk') {
      let s = tracking.get(a);
      if (!s || a.e !== s.edge || a.dir !== s.dir || Math.abs(a.s - s.s) >= 1) {
        s = { edge: a.e, dir: a.dir, s: a.s, at: now }; tracking.set(a, s);
      }
      maximum = Math.max(maximum, now - s.at);
    }
  }
  assert.ok(cohort.size, 'natural t0 repair cohort exists on both tiers');
  console.log('TRJAMFIX2_PROGRESS ' + JSON.stringify({ tier: Number(process.env.HP_TIER || 3), maximum, cohort: [...cohort.values()] }));
  for (const record of cohort.values()) assert.ok(record.rearClear != null && record.rearClear < 900, `source ${record.id} rear must clear the repaired junction alive`);
  assert.ok(maximum < 900, `counted b22 whole-bubble maximum ${maximum} must be strictly below 900`);
});
