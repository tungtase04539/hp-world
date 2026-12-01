await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { spawnSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');

if (!process.argv.includes('--probe')) {
  for (const tier of [1, 3]) test(`THCSNQ1 installed world T${tier}: street access and unchanged surroundings`, () => {
    const env = { ...process.env, HP_TIER: String(tier) }; delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--probe'], {
      env, encoding: 'utf8', timeout: 90000, maxBuffer: 32 << 20,
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    for (const line of result.stdout.split('\n')) if (line.startsWith('THCSNQ1_WORLD ')) console.log(line);
  });
} else {
  const { fullWorld, census } = await import('../tools/qa/centralstrip/world_fixture.mjs');
  const { outsideTreeHash } = await import('../tools/qa/centralstrip/tree_hash.mjs');
  const { beforeNqfence1Trees } = await import('./nqfence1_oracles.mjs');
  const {beforeRoadclear3Traffic}=await import('../tools/qa/roadclear/roadclear3_provenance.mjs'); // ROADCLEAR3 A exact seam provenance.
  const fixture = await fullWorld(), world = fixture.world, actual = census(fixture);
  test('actual default world publishes both street gates and a walkable yard', () => {
    assert.ok(world.thcsnqStreet, 'default live campus installed without an opt-in flag');
    assert.equal(world.rbGrid.at(-342.5, 245.2), -1, 'old false building is absent from real collision grid');
    const base = [-347.81119213896585, 244.55921737774227], yaw = -2.9422795505484602;
    const routes = [[[0,4],[0,-43],[12,-50],[12,-65]], [[-17.5,4],[-17.5,-38],[0,-43],[12,-50],[12,-65]]];
    let samples = 0;
    for (const route of routes) for (let j = 1; j < route.length; j++) {
      const a = route[j - 1], b = route[j], steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .2);
      for (let i = 0; i <= steps; i++) {
        const x = a[0] + (b[0] - a[0]) * i / steps, z = a[1] + (b[1] - a[1]) * i / steps;
        const p = { x: base[0] + x * Math.cos(yaw) + z * Math.sin(yaw), z: base[1] - x * Math.sin(yaw) + z * Math.cos(yaw), y: 2.25 };
        const before = { ...p }; world.resolveCollisions(p, .35);
        assert.ok(Math.hypot(p.x - before.x, p.z - before.z) < .001, 'real world collider passage'); samples++;
      }
    }
    assert.equal(samples, 834);
  });
  test('all 8497 trees and every road/signalling buffer retain the pinned live base', () => {
    // Captured from actual full worlds at 57cb59fe, not from the new producer.
    // HVT1 owner rule removes only gate/crown conflicts; all retained records and order are unchanged.
    // INT-NIGHT: PARK1 (owner-approved) replants only its parcel. Full-list pins at 57cb59fe were 8497 trees,
    // T1 648ad9de…02ea / T3 2d408b38…b7f6, and the pre-PARK1 int/night tree reproduces them exactly; the 8490 records
    // outside the PARK1 ring are byte-identical before and after PARK1, so pin that subset.
    const parkRing = [[-368,162],[-314,151],[-301,207],[-355,218]];
    const inPark = (x, z) => { let y = false; for (let i = 0, j = parkRing.length - 1; i < parkRing.length; j = i++) { const p = parkRing[j], q = parkRing[i]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) y = !y; } return y; };
    // int/ship7 (20/11): NQFENCE1 refits the canopy of six trees along the THPT Ngô Quyền boundary after the intruding
    // generic building supports were removed (16 fit fields at most; trunk, species, height, order and count unchanged).
    // Restore exactly those recorded fields (tests/nqfence1_oracles.mjs, pinned by tests/nqfence1_tree_preservation.test.mjs);
    // the HVT1 pins below stay unchanged.
    const kept = beforeNqfence1Trees(world.trees.recs, process.env.HP_TIER).filter(r => !inPark(r.x, r.z));
    // HVT1: 14 gate conflicts and 2 bridge conflicts removed from the 8490-record PARK1-excluded baseline.
    // Provenance: tests/hvt1_tree_provenance.test.mjs restores those exact records and the old hashes.
    const treePins = { 1: 'f9c88c0c671654405bae02e9dcad1d12dccecae632eeeba49c9a96fa43ec15f3',
      3: '5ef7a9c0d7d2981b6d39178cd87d9f58e1b7eaa2e8cdbdd4f4cd23e26543028d' };
    assert.equal(kept.length, 8474);
    assert.equal(outsideTreeHash(kept), treePins[process.env.HP_TIER]);
    const expectedTraffic = { count:83, duplicateIds:0,
      signalsHash:'563b6d79567d0c6e2ae5a9783d3d478bb45d8ea0dc58e0d989a98bcc76b52308', markingMeshes:61,
      markingBuffersHash:'dcb1d9ac78bce6b99b97b71ef46b0b6523d741c971b97438bb488c673cadee7b',
      crossingsHash:'012337d254ca4e3db4739c2948bf01d26f0f2e19421ee9eec7ef9c6796d4211c', zebraArms:237 };
    assert.deepEqual(beforeRoadclear3Traffic(fixture.scene,actual.traffic,expectedTraffic),expectedTraffic);
  });
  test.after(() => console.log('THCSNQ1_WORLD ' + JSON.stringify({ tier:+process.env.HP_TIER,
    trees:world.trees.recs.length, treeHash:outsideTreeHash(world.trees.recs), traffic:actual.traffic })));
}
