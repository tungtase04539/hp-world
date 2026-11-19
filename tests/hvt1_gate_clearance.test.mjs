await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { fullWorld } = await import('../tools/qa/centralstrip/world_fixture.mjs');
const { production } = await import('../tools/qa/centralstrip/fixture.mjs');
const { THCSNQ_FRONTAGE: F, thcsnqPoint } = await production('js/schools/thcsnq_frontage.js');
const { NQ_PLAN } = await production('js/lm/thptnq_plan.js');
const clearance = await production('js/clearance.js');

// Independent dimensions from the owner rule and the actual two school plans.
const gates = [
  { id: 'THCS A', p: F.A, n: F.normal, w: 4.76, board: 11.4 },
  { id: 'THCS B', p: F.B, n: F.normal, w: 8.6, board: 10.15 },
  ...['G1', 'G2'].map(id => { const g = NQ_PLAN.elements[id]; return {
    id: 'THPT ' + id, p: g.point, n: g.basis.n.map(v => -v),
    w: g.pedestrianWidth ? 2 * g.pedestrianOffset + g.pedestrianWidth : g.passage,
    board: g.pedestrianWidth ? 2 * g.pedestrianOffset + g.pedestrianWidth : g.passage,
  }; }),
];
const point = (g, across, outward) => [g.p[0] + across * g.n[1] + outward * g.n[0], g.p[1] - across * g.n[0] + outward * g.n[1]];
function prohibited(g, x, z, tree = false) {
  const dx = x - g.p[0], dz = z - g.p[1], u = dx * g.n[1] - dz * g.n[0], v = dx * g.n[0] + dz * g.n[1];
  return Math.abs(u) <= g.w / 2 + 1.5 && v >= -4 && v <= 8 ||
    tree && Math.hypot(Math.max(0, Math.abs(u) - g.board / 2), v) <= 6;
}

test('HVT1: every school opening reserves its complete inside/street rectangle for props', () => {
  clearance.initClearance({ ROADS_DT: [], surfaceAt: () => 0 });
  for (const g of gates) for (const u of [-g.w / 2 - 1.49, 0, g.w / 2 + 1.49]) for (const v of [-3.99, 0, 7.99]) {
    const [x, z] = point(g, u, v);
    assert.equal(clearance.clearPt(x, z), false, g.id + ' point ' + [u, v]);
    assert.equal(clearance.clearDisc(x, z, .3), false, g.id + ' support');
    assert.equal(clearance.propFitsCarriageway([[0, 0]], { x, z }), false, g.id + ' emitted footprint');
  }
  assert.equal(clearance.clearDisc(20000, 20000, .3), true, 'distant placement stays available');
  clearance.releaseClearance();
});

const log = console.log; let fixture;
try { console.log = () => {}; fixture = await fullWorld(); } finally { console.log = log; }
const { world } = fixture;
test('HVT1: the installed world has no tree or parked support across either school frontage', () => {
  for (const g of gates) {
    assert.deepEqual(world.trees.recs.filter(r => prohibited(g, r.x, r.z, true)).map(r => [r.x, r.z]), [], g.id + ' trunks / board setback');
    for (const name of ['stoolI', 'cartI', 'aframeI', 'cars', 'bikes', 'cobraI', 'ornI', 'poleI', 'poleLampI', 'trafoI', 'binI']) {
      assert.deepEqual((globalThis.__hpProps?.lists[name] || []).filter(r => prohibited(g, r.x, r.z)).map(r => [r.x, r.z]), [], g.id + ' ' + name);
    }
  }
});
test('HVT1: removing the frontage trees removes their colliders and both THCS approaches remain walkable', () => {
  const removedTrunk = [-347.3342289833688, 240.34056068815596];
  assert.equal(world.colliders.some(c => Math.hypot(c.x - removedTrunk[0], c.z - removedTrunk[1]) < .01), false, 'original invisible trunk collider');
  for (const across of [0, -17.15]) for (let depth = -3; depth <= 8; depth += .2) {
    const [x, z] = thcsnqPoint(across, depth), p = { x, z, y: 2.25 };
    world.resolveCollisions(p, .35);
    assert.ok(Math.hypot(p.x - x, p.z - z) < .001, 'production collision step ' + [across, depth, x, z]);
  }
});
