import assert from 'node:assert/strict';
import {beforeHvt1World} from './hvt1_oracles.mjs'; // HVT1 item 2: pinned base reconstruction before the older provenance.

// THCSNQ1 owner tasks 1–2: the live default hook is explicitly permitted.
// Remove only these six additions and one reviewed tree-fit argument before historical source pins. The new
// provenance test proves this recovers 57cb59fe's full world SHA, with mutations.
export const THCSNQ1_WORLD_ADDITIONS=Object.freeze([
  "import { THCSNQ_SITE, THCSNQ_STREET_ON, thcsnqTreeFitGrid } from './schools/thcsnq_frontage.js'; // THCSNQ1\n",
  "    if (THCSNQ_STREET_ON) claimPoly(THCSNQ_SITE, 'landmark', 'thcsnq_frontage'); // THCSNQ1: before fabric\n",
  "  // THCSNQ1: publish the street gates on the default live path, once, at every tier.\n"+
  "  if (THCSNQ_STREET_ON && !lmActiveList().some(([name]) => name === 'thcsnq')) {\n"+
  "    await (await import('./schools/thcsnq_install.js')).installStreetCampus(scene, { world, LAND_H, groundHeightNoDeck, colliders, addCollider, lmSolid, lmSolids: _lmSolids, lmOBB, lmOffStreet, veg });\n"+
  "  }\n",
]);

export function beforeThcsnq1World(source) {
  if (source.includes("from './bridge_clearance.js'")) source = beforeHvt1World(source);
  for (const added of THCSNQ1_WORLD_ADDITIONS) {
    assert.equal(source.split(added).length, 2, 'one exact reviewed THCSNQ1 addition');
    source = source.replace(added, '');
  }
  const treeLine = '  const trees = veg.buildTrees(scene, { groundHeight, R: BUILD_RADIUS, lakeSD, hdTreeBelt, colliders, fpGrid: THCSNQ_STREET_ON ? thcsnqTreeFitGrid(world.rbGrid, world.rbData) : world.rbGrid, fpData: world.rbData, // THCSNQ1';
  assert.equal(source.split(treeLine).length, 2, 'one exact reviewed THCSNQ1 tree-fit argument');
  return source.replace(treeLine, '  const trees = veg.buildTrees(scene, { groundHeight, R: BUILD_RADIUS, lakeSD, hdTreeBelt, colliders, fpGrid: world.rbGrid, fpData: world.rbData,');
}
