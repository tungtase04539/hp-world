const { readFile } = await import('node:fs/promises');
const { createHash } = await import('node:crypto');
const { Scene, PerspectiveCamera } = await import('three');
const { default: assert } = await import('node:assert/strict');
const scalar = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v === null || ['number', 'boolean', 'string'].includes(typeof v)));
const next = n => n && ({ ...scalar(n), chain: n.chain, follow: next(n.follow) });
const move = m => m && ({ ...scalar(m), chain: m.chain, profile: m.profile, junction: m.junction && [m.junction.x, m.junction.z] });
function state(t) {
  const jc = t.junctionControl;
  return { agents: t.agents.map(a => ({ values: scalar(a), next: next(a.next), prev: a.prev, renderPose: a.renderPose,
    movement: move(a.movement), controlMovement: move(a.controlMovement),
    blockers: ['leader', 'slotBlocker', 'rollbackBlocker', 'kinematicBlocker', 'conflictBlocker', 'yieldBlocker', 'pathBlocker', 'mergeBlocker'].map(k => a[k]?.audioId ?? null) })),
    states: [...jc.state].map(([j, s]) => ({ box: [j.x, j.z], values: scalar(s), owners: [...s.owners].map(a => a.audioId),
      movements: [...s.movements].map(([a, m]) => [a.audioId, move(m)]), pedestrians: [...s.pedestrians].map(([a, arm]) => [a.audioId, arm?.ph]) })),
    pending: [...jc.pending].map(([a, m]) => [a.audioId, move(m)]), reserved: [...jc.reserved],
    waits: [...jc.waitGraph].map(([a, s]) => [a.audioId, [...s].map(a => a.audioId)]), queues: [...jc.queues].map(([k, s]) => [k, Array.isArray(s) ? s.map(a => a.audioId) : scalar(s)]) };
}
export async function dormantPair(root = new URL('../../../../js/', import.meta.url)) {
  const { buildRoadNet } = await import(new URL('roadnet.js', root));
  const { setTrafficClock } = await import(new URL('traffic_rules.js', root));
  const source = await readFile(new URL('traffic.js', root), 'utf8');
  let now = 0; setTrafficClock(() => now * 1000);
  const fleets = [];
  for (let side = 0; side < 2; side++) {
    const absolute = source.replace(/from\s+(['"])\.\/([^'"]+)\1/g, (_m, _q, f) => 'from ' + JSON.stringify(new URL(f, root).href));
    assert.equal(absolute.split('const rnd = () => {').length, 2);
    const code = absolute.replace('const rnd = () => {', 'let calls=0; const rnd = () => { calls++;') + '\nexport const rng=()=>[_seed,calls];\n// independent ' + side;
    const module = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
    const roads = [{ c: 'r', pts: [[-800, 1000], [-600, 1000], [-600, 1200], [-800, 1200], [-800, 1000]], traffic: { oneway: 0 } }];
    const net = buildRoadNet(roads, { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OWNER_SIGNALS: [], OSM_SIGNALS: [], OSM_CROSSINGS: [] });
    net.trafficContext = null;
    const scene = new Scene(), traffic = module.createTraffic(scene, { groundHeight: () => 2, footSurfaceY: () => 2, roadNet: net, trafficRoads: () => roads });
    fleets.push({ module, scene, traffic });
  }
  assert.notEqual(fleets[0].traffic.graph, fleets[1].traffic.graph);
  assert.notEqual(fleets[0].traffic.junctionControl, fleets[1].traffic.junctionControl);
  const player = { x: -700, z: 1100, y: 100 }, camera = new PerspectiveCamera(70, 16 / 9, .1, 2000);
  camera.position.set(-700, 170, 1120); camera.lookAt(-700, 2, 1100);
  const digest = createHash('sha256'); let movingTicks = 0, agents = 0;
  for (let tick = 0; tick < 18000; tick++) {
    now = tick * .05; const hashes = [];
    for (const f of fleets) {
      f.traffic.update(.05, now, player, camera.position, camera);
      const h = createHash('sha256').update(JSON.stringify(state(f.traffic)));
      for (const mesh of f.scene.children.filter(o => o.name.startsWith('traffic_'))) {
        h.update(JSON.stringify([mesh.name, mesh.count]));
        const a = mesh.instanceMatrix.data?.array ?? mesh.instanceMatrix.array;
        h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
      }
      hashes.push(h.digest('hex'));
    }
    assert.equal(hashes[0], hashes[1], 'independent graph/controller/agent/buffer state at tick ' + tick);
    assert.deepEqual(fleets[0].module.rng(), fleets[1].module.rng(), 'seed and RNG calls at tick ' + tick);
    assert.ok(fleets.every(f => f.traffic.graph.edges.every(e => !e.sources)), 'repair remains inactive');
    if (fleets[0].traffic.agents.some(a => a.v > .1)) movingTicks++;
    agents = Math.max(agents, fleets[0].traffic.agents.length);
    digest.update(JSON.stringify([tick, hashes[0], fleets[0].module.rng()]) + '\n');
  }
  assert.ok(movingTicks > 1000 && agents > 0, 'moving negative cannot be an empty or disabled fleet');
  return { ticks: 18000, seconds: 900, movingTicks, agents, digest: digest.digest('hex'), rng: fleets[0].module.rng() };
}
