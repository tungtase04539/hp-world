// GFX-N3 — the load-time optimisation of the prop support test must not move, add, drop or reorder a single prop.
// Runs the REAL street-prop placement (js/props.js buildProps → every InstancedMesh) on the real map twice:
//   old  = pre-change code paths: roadnet surfaceAt.ref + verbatim old propFootprint / onCarriageDisc /
//          propFitsCarriageway + the old "rescan all colliders per rejected support" loop (tests/fixtures/gfxn3);
//   new  = the shipped code.
// and requires every instance matrix / colour / instanced attribute, the mesh order, the stats, the reject list,
// the parked cars, the stalls and the collider list to be identical bit for bit.
// Run: node --test tests/gfxn3_props_identity.test.mjs   (HP_TIER=1 for the LITE budgets; ~20 s)
import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import * as terrain from '../js/terrain.js';
import { ROADS_DT, MEDIANS } from '../js/mapdata.js';
import { buildRoadNet } from '../js/roadnet.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../js/roadmarks.js';
import { initClearance, releaseClearance } from '../js/clearance.js';
import { rbData, rbGrid } from '../js/rbdata.js';
import { compared, OLD_REJECT_BLOCK } from './fixtures/gfxn3/old_paths.mjs';

const oldProps = new URL('../js/props.js?gfxn3-old-paths', import.meta.url).href;
const oldPaths = new URL('./fixtures/gfxn3/old_paths.mjs', import.meta.url).href;
registerHooks({ load(url, ctx, next) {
  if (url !== oldProps) return next(url, ctx);
  let source = fs.readFileSync(new URL(url), 'utf8');
  const once = (from, to) => { assert.equal(source.split(from).length, 2, 'expected exactly once: ' + from.slice(0, 60)); source = source.replace(from, () => to); };
  // 1) footprint / disc / fit come from the verbatim old implementations
  once('import { onCarriage, onCarriageFast, onCarriageDisc, safeLightRuns, propFootprint, propFitsCarriageway, clearPt, clearDisc, nearPano } from \'./clearance.js\';',
    // HVT1: compare both optimisation paths under the same owner-required gate exclusion.
    'import { onCarriage, onCarriageFast, safeLightRuns, clearPt, clearDisc, nearPano } from \'./clearance.js\';import { onCarriageDisc, propFootprint, propFitsCarriageway as oldFit } from ' + JSON.stringify(oldPaths) + ';const propFitsCarriageway=(foot,item)=>oldFit(foot,item,(x,z,r)=>gateClearanceAt(x,z,r)||bridgeClearanceAt(x,z,r)||onCarriageDisc(x,z,r));');
  // 2) the support filter + collider detach of inst() goes back to the old per-reject scan
  const start = '      const solid = solidGround.test(name), fresh = [];\n', end = '    }\n    if (!list.length) return null;';
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a > 0 && b > a && source.indexOf(start, a + 1) < 0, 'support filter block of inst() not found');
  source = source.slice(0, a) + OLD_REJECT_BLOCK + source.slice(b);
  assert.ok(!source.includes('fresh.push(it)') && source.includes('for (const col of ctx.colliders || [])'));
  return { format: 'module', shortCircuit: true, source };
} });

const net = buildRoadNet(ROADS_DT, { groundHeightNoDeck: terrain.groundHeightNoDeck, groundHeight: terrain.groundHeight, isWater: terrain.isWater,
  LAND_H: 2, R: 1600, T: 450, MEDIANS, OWNER_SIGNALS: [], OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE });

const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const noTimes = (v) => Array.isArray(v) ? v.map(noTimes) : v && typeof v === 'object'
  ? Object.fromEntries(Object.entries(v).filter(([k]) => !/^ms/i.test(k)).map(([k, x]) => [k, noTimes(x)])) : v;
function place(buildProps, surfaceAt) {
  initClearance({ ROADS_DT, surfaceAt, nearJunction: net.nearJunction, groundHeight: terrain.groundHeight, isWater: terrain.isWater, LAND_H: 2 });
  const colliders = [], log = console.log; let out;
  console.log = () => {};
  const t0 = performance.now();
  try {
    out = buildProps({ ...terrain, ROADS_DT, LAND_H: 2, scene: { add() {}, userData: {} }, sharedMats: {}, updaters: [],
      footprints: { D: rbData(), grid: rbGrid() }, colliders, addCollider(x, z, r) { colliders.push({ x, z, r }); },
      surfaceY: (x, z) => { const s = surfaceAt(x, z), g = terrain.groundHeightNoDeck(x, z); return (s > 0 ? Math.max(g, 2) : g) + Math.max(.012, s); },
      roadSurfaceAt: surfaceAt });
  } finally { console.log = log; releaseClearance(); }
  const ms = performance.now() - t0;
  const meshes = [...out.meshes, ...out.cableMeshes].map((m) => {
    const h = createHash('sha256');
    if (m.instanceMatrix) h.update(bytes(m.instanceMatrix.array));
    if (m.instanceColor) h.update(bytes(m.instanceColor.array));
    for (const k of Object.keys(m.geometry.attributes).sort()) {
      const at = m.geometry.attributes[k];
      if (at.isInstancedBufferAttribute || !m.isInstancedMesh) { h.update(k + ':' + at.itemSize + ':'); h.update(bytes(at.array)); }
    }
    return [m.name, m.count ?? -1, h.digest('hex')];
  });
  return { ms, inst: out.stats.msBreak.inst, meshes, instances: meshes.reduce((n, m) => n + Math.max(0, m[1]), 0),
    rejects: out.stats.placementRejects, stats: JSON.stringify(noTimes(out.stats)), cars: JSON.stringify(out.parkedCars),
    stalls: JSON.stringify(out.stalls), colliders: JSON.stringify(colliders), nColliders: colliders.length };
}

test('prop placement is identical through the old and the optimised support-test paths', async () => {
  const [{ buildProps: oldBuild }, { buildProps: newBuild }] = await Promise.all([import(oldProps), import('../js/props.js')]);
  const was = place(oldBuild, net.surfaceAt.ref), now = place(newBuild, net.surfaceAt);
  // the run is big enough to mean something
  assert.ok(now.meshes.length >= 30 && now.instances > 50000 && now.rejects.length > 1000 && now.nColliders > 5000,
    JSON.stringify([now.meshes.length, now.instances, now.rejects.length, now.nColliders]));
  assert.ok(now.meshes.some(([name]) => /^props_green/.test(name)) && now.meshes.some(([name]) => /^props_market_ground/.test(name)));
  // same meshes, same order, same instance counts, same bits
  assert.deepEqual(now.meshes.map(([name, count]) => [name, count]), was.meshes.map(([name, count]) => [name, count]));
  for (let i = 0; i < was.meshes.length; i++) assert.equal(now.meshes[i][2], was.meshes[i][2], 'instance data of ' + was.meshes[i][0]);
  assert.deepEqual(now.rejects, was.rejects);          // same supports rejected, same order
  assert.equal(now.colliders, was.colliders);          // same colliders detached (x = 1e7), same order
  assert.equal(now.stats, was.stats);
  assert.equal(now.cars, was.cars);
  assert.equal(now.stalls, was.stalls);
  // the old run compared every distinct footprint against the shipped propFootprint, point by point
  assert.deepEqual(compared.mismatches, []);
  assert.ok(compared.footprints > 3000 && compared.points > 200000, JSON.stringify(compared));
  // the shipped path is deterministic when repeated (cell cache trimmed in between by releaseClearance)
  const again = place(newBuild, net.surfaceAt);
  assert.deepEqual(again.meshes, now.meshes); assert.equal(again.colliders, now.colliders); assert.equal(again.stats, now.stats);
  console.log(`[gfxn3] buildProps old ${Math.round(was.ms)} ms (inst ${Math.round(was.inst)}) → new ${Math.round(now.ms)} ms (inst ${Math.round(now.inst)}); `
    + `${now.meshes.length} meshes, ${now.instances} instances, ${now.rejects.length} rejects, ${compared.footprints} footprints compared`);
});
