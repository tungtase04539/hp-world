await import('./net/register.mjs');

const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {roadDeps, cityxInputsHash} = await import('../tools/gen_cityx.mjs');
const {buildRoadNet} = await import('../js/roadnet.js');
const {OSM_SIGNALS, OWNER_SIGNALS} = await import('../js/roadmarks.js');
const manifest = JSON.parse(readFileSync(new URL('../content/cityx/manifest.json', import.meta.url)));
const triangles = net => [...net.tiles.values()].reduce((sum, tile) => sum +
  (tile.roads?.index.length ?? 0) / 3 + (tile.sidewalk?.index.length ?? 0) / 3, 0);
const opera = net => OWNER_SIGNALS.map(([x, z]) => net.junctions.find(j => Math.hypot(j.x - x, j.z - z) < 3));

test('CIFIX72 frozen CITYX evidence is explicit and survives the traffic generator clone', () => {
  const {roads, deps} = roadDeps();
  const clone = Object.fromEntries(Object.entries(deps).map(([k, v]) => [k, Array.isArray(v) ? structuredClone(v) : v]));
  const direct = buildRoadNet(roads, deps), cloned = buildRoadNet(roads, clone);
  assert.equal(direct.stats.signals, 26);
  assert.equal(cloned.stats.signals, 26);
  assert.equal(direct.stats.sigOwner, 0);
  assert.equal(triangles(direct), manifest.roadAudit.coreTrianglesRetained + 226); // ROADCLEAR3 A: continuous seam ends; exact undo/count proof in roadclear3_provenance.
  assert.equal(triangles(cloned), triangles(direct));
  assert.deepEqual(opera(direct).map(j => j.signal), [false, false, false]);
  assert.deepEqual(deps.OWNER_SIGNALS, [], 'frozen cells and sidecar share the documented owner-evidence gap');
  assert.equal(deps.OSM_SIGNALS, OSM_SIGNALS, 'do not mutate or strip evidence from the shared runtime array');
  assert.deepEqual(roadDeps(true).deps.OWNER_SIGNALS, []);
  assert.equal(cityxInputsHash(), manifest.sources.inputsSha256);
});

test('CIFIX72 live roadnet still inherits all three approved Opera signals', () => {
  const {roads, deps} = roadDeps();
  delete deps.OWNER_SIGNALS;
  const live = buildRoadNet(roads, deps);
  assert.equal(live.stats.signals, 29);
  assert.equal(live.stats.sigOwner, 3);
  assert.deepEqual(opera(live).map(j => [j.signal, j.sigSrc]), [[true, 'owner'], [true, 'owner'], [true, 'owner']]);
  assert.equal(Object.getOwnPropertyDescriptor(OSM_SIGNALS, 'owner').enumerable, false);
  assert.equal(OSM_SIGNALS.owner, OWNER_SIGNALS);
  assert.equal(triangles(live), manifest.roadAudit.coreTrianglesRetained + 14 + 226); // ROADCLEAR3 A; Opera signal delta remains 14.
});
