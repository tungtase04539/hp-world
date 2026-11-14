await import('./register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { buildRoadGraph } = await import('../../js/roadgraph.js');
const { directionAllowed } = await import('../../js/traffic_rules.js');
const { road, topology, duplicateRoads, quantizationRoads, signature } = await import('./fixtures/trjamfix2/roads.mjs');

for (const variant of [{}, { reverse: true }, { x: 31.5, z: -42 }, { x: .11, z: -.1 }]) {
  test(`source corridor has one physical path and keeps its branch ${JSON.stringify(variant)}`, () => {
    const input = duplicateRoads(variant), before = JSON.stringify(input), g = buildRoadGraph(input);
    assert.ok(g.edges.some(e => e.sources?.length === 2), 'source-proven duplicate corridor must coalesce');
    assert.equal(g.edges.filter(e => e.ri === 1).length, 0, 'no second drivable copy remains');
    const branch = g.edges.find(e => e.ri === 2);
    assert.ok(branch, 'real branch retained');
    assert.ok([branch.a, branch.b].some(n => g.nodes[n].out.length === 3), 'branch joins the single corridor');
    assert.equal(JSON.stringify(input), before, 'input roads and traffic tags stay immutable');
    assert.equal(signature(buildRoadGraph(input)), signature(g), 'repeat is deterministic');
  });
  test(`source junction splits across a quantization boundary ${JSON.stringify(variant)}`, () => {
    const roads = quantizationRoads(variant), g = buildRoadGraph(roads);
    const a = g.edges.filter(e => e.ri === 0), b = g.edges.filter(e => e.ri === 1);
    const common = a.flatMap(e => [e.a, e.b]).filter(n => b.some(e => e.a === n || e.b === n));
    assert.ok(common.length, 'endpoint must share the through-road junction');
    assert.equal(g.nodes[common[0]].out.length, 3, 'two through branches and the spur remain reachable');
    for (const ref of g.nodes[common[0]].out) assert.ok(directionAllowed(g.edges[ref >> 1], ref & 1));
  });
}

test('partial overlap retains the feeder and each source lane declaration', () => {
  const a = road(600, [[0, 0], [100, 0]], { w: 16, traffic: { oneway: 0, lanes: 1 } });
  const b = road(700, [[50, -10], [100, 0]], { w: 16, traffic: { oneway: 0, lanes: 2 } });
  const g = buildRoadGraph([a, b]), shared = g.edges.filter(e => e.sources);
  assert.equal(shared.length, 1, 'one coalesced tail');
  assert.ok(g.edges.some(e => e.ri === 1), 'non-overlapping feeder stays');
  assert.deepEqual(shared[0].sources.map(s => s.traffic.lanes), [1, 2]);
  assert.equal(shared[0].traffic.lanes, 2, 'both existing lanes survive on the common tail');
});

test('mixed source direction preserves the union of existing legal directions', () => {
  const roads = duplicateRoads().slice(0, 2);
  roads[1].pts.reverse(); roads[1].traffic = { oneway: 1, explicit: true, roundabout: false };
  const g = buildRoadGraph(roads);
  assert.ok(g.edges.some(e => e.sources), 'duplicate coalesced');
  for (const e of g.edges) assert.equal(e.traffic.oneway, 0, 'the original two-way source remains legal');
  assert.ok(g.edges.every(e => e.sources?.some(s => s.direction === -1)), 'reverse provenance retained');
});

for (const [name, change] of [
  ['no shared source topology', roads => { roads[1].topology = topology([20, 21]); }],
  ['different street tags', roads => { roads[1].name = 'another fixture street'; }],
  ['different road class', roads => { roads[1].c = 't'; }],
  ['turn restriction', roads => { roads[1].traffic.turns = 'left'; }],
  ['bridge level', roads => { roads[1].pts = roads[1].pts.map(p => [...p, 5]); }],
  ['source layer', roads => { roads[1].topology.layer = 1; }],
  ['bridge trim', roads => { roads[1].cut = [true, false]; }],
  ['opposite divided roads', roads => { roads[0].traffic.oneway = 1; roads[1].pts.reverse(); roads[1].traffic.oneway = 1; }],
]) test(`negative: ${name}`, () => {
  const roads = duplicateRoads().slice(0, 2); change(roads);
  const g = buildRoadGraph(roads);
  assert.equal(g.edges.filter(e => e.sources).length, 0, 'distinct sources stay distinct');
  assert.ok(g.edges.some(e => e.ri === 0) && g.edges.some(e => e.ri === 1));
});

test('nearby parallel roads and a third source never merge transitively', () => {
  const parallel = [road(800, [[0, 0], [100, 0]]), road(900, [[0, 20], [100, 20]])];
  assert.equal(buildRoadGraph(parallel).edges.filter(e => e.sources).length, 0);
  const roads = duplicateRoads().slice(0, 2);
  roads.push(road(1000, [[0, 0], [50, 4], [100, 0]]));
  const g = buildRoadGraph(roads);
  assert.ok(g.edges.some(e => e.ri === 2), 'third source remains independent');
  assert.ok(g.edges.every(e => !e.sources || e.sources.length === 2));
});

test('production repairs coalesce all three source pairs and connect the real T junction', async () => {
  const { ROADS_DT } = await import('../../js/mapdata.js');
  const { buildRoadNet } = await import('../../js/roadnet.js');
  const { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } = await import('../../js/roadmarks.js');
  const net = buildRoadNet(ROADS_DT, { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE });
  const g = net.trafficContext.graph;
  for (const [a, b] of [[242304099, 1181458608], [1529540425, 1529540428], [174631090, 242500383]])
    assert.ok(g.edges.some(e => e.sources?.some(s => s.osmId === a) && e.sources.some(s => s.osmId === b)), `source pair ${a}/${b}`);
  const through = g.edges.filter(e => e.osmId === 174626770), spur = g.edges.filter(e => e.osmId === 962007423);
  assert.ok(through.some(a => spur.some(b => [a.a, a.b].some(n => n === b.a || n === b.b))), 'node378/through-road connectivity');
  for (const id of [1529540426, 1529540427]) assert.ok(g.nodes.some(n => n.sourceJoins?.some(s => s.osmId === id)), `contracted duplicate cross-link provenance ${id}`);
});

for (const [name, seconds] of [['red', 30], ['amber', 20.5]]) test(`negative: ${name} keeps a pre-line vehicle uncommitted`, async () => {
  const { setup } = await import('./traffic_fixture.mjs');
  const { jc, west, east, vehicle } = setup(), a = vehicle(west ^ 1, east), c = jc.controls.get(west ^ 1);
  c.j.signal = true; c.phase = 0; c.plan = { C: 60, off: 0, amber: 3, phases: [{ g0: 0, g: 20 }], walk: [] };
  a.s = c.stop - 20; a.v = 0;
  jc.prepare([a], seconds); assert.ok(Number.isFinite(jc.limit(a, seconds)));
  assert.equal(a.holdReason, name); assert.equal(jc.pending.has(a), false);
  assert.equal(jc.state.get(c.j).owners.has(a), false);
});

test('negative: an occupied exit cannot acquire a pending reservation', async () => {
  const { setup } = await import('./traffic_fixture.mjs');
  const { jc, west, east, vehicle } = setup(), a = vehicle(west ^ 1, east);
  const tail = { type: 'car', e: east >> 1, dir: east & 1, s: 2, v: 0, lane: 0 };
  jc.prepare([a, tail], 0); assert.equal(jc.exitRoom(a).ok, false);
  assert.ok(Number.isFinite(jc.limit(a, 0))); assert.equal(a.holdReason, 'exitFull');
  assert.equal(jc.pending.has(a), false);
});
