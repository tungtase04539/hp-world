import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
await import('../js/gfx/street/index.js');
const replacements=[
 ["  const stoolI = [], paraI = [], cartI = [], aframeI = [], binI = [], hydI = [], sitI = [], standI = [], walkI = [];", "  // Query GS coverage before legacy placement. The draft keeps actor/car\n  // decisions intact; covered rows never reserve the live occupancy/colliders.\n  const legacyPlacement = GS ? GS.beginLegacyPlacement({ SL, ctx, makeGrid: makeCircleGrid }) : null;\n  const { stoolI, paraI, cartI, aframeI, binI, hydI, sitI, standI, walkI, LIFE, tShops, bikeRows, keepRow, bikeI, nBikes, bikeCov, tBikes, carI, coachI, coveredI, carRej, carRejPts, QA_PTS, carCand, keepCar, nCars, nLotCars, tCars } = (() => {\n  try {\n  const stoolI = [], paraI = [], cartI = [], aframeI = [], binI = [], hydI = [], sitI = [], standI = [], walkI = [];"],
 ["  const tPeds = performance.now();", "  return { stoolI, paraI, cartI, aframeI, binI, hydI, sitI, standI, walkI, LIFE, tShops, bikeRows, keepRow, bikeI, nBikes, bikeCov, tBikes, carI, coachI, coveredI, carRej, carRejPts, QA_PTS, carCand, keepCar, nCars, nLotCars, tCars };\n  } catch (error) { legacyPlacement?.abort(); throw error; }\n  })();\n  if (legacyPlacement) {\n    legacyPlacement.commit({ categories: [\n      ['seating', stoolI], ['umbrellas', paraI], ['carts', cartI], ['standees', aframeI], ['bins', binI],\n      ...bikeI.map(list => ['bikes', list]), ['bikes', bikeCov], ['stalls', LIFE.groundI], ['umbrellas', LIFE.overI],\n    ], keep: [...hydI, ...cabI, ...walkI, ...standI, ...sitI, ...carI.flat(), ...coachI, ...coveredI,\n      ...LIFE.spillI, ...LIFE.greenI, ...LIFE.posts, ...stoolI.filter(row => row.cl)] });\n    // Retained proposals supply reversible instance buffers, not live claims.\n    GS.stageLegacyBuffers();\n  }\n  const tPeds = performance.now();"],
 ["import * as THREE from 'three';", "import { STREET_ON, buildStreetDressing } from './gfx/street/index.js';\nimport * as THREE from 'three';"],
 ['  const tPoles = performance.now();', '  const tPoles = performance.now();\n  const GS = STREET_ON ? buildStreetDressing({ SL, poleI, poleLampI, trafoI, spans, glassI }, ctx) : null;'],
 ['      const dx = px[i] - cx, dz = pz[i] - cz, d2 = dx * dx + dz * dz;', '      if (mesh.userData.streetCoverage?.[i]) continue;\n      const dx = px[i] - cx, dz = pz[i] - cz, d2 = dx * dx + dz * dz;'],
 ['    cullRegister(m, rMin, rMax, keepBehind);', '    if (GS) GS.bindLegacy(m, list);\n    cullRegister(m, rMin, rMax, keepBehind);'],
 ['  const tInst = performance.now();', `  const tInst = performance.now();
  if (GS) GS.registerLegacy([
    ['seating', stoolI], ['umbrellas', paraI], ['carts', cartI], ['standees', aframeI], ['bins', binI],
    ...bikeI.map(list => ['bikes', list]), ['bikes', bikeCov], ['stalls', LIFE.groundI], ['umbrellas', LIFE.overI],
  ]);`],
 ['  const update = (camera) => {','  const update = (camera) => {\n    if (GS) GS.update(camera);'],
 ['    cullUpdate(camera);', `    if (GS) {
      cullUpdate(camera, GS.coverageChanged());
      for (const mesh of cableMeshes) mesh.visible = !GS.legacyCoverage;
    } else cullUpdate(camera);`],
 ['  return { stats, update, meshes, cableMeshes, parkedCars: allCars, stalls: LIFE.stallsRoad, cullStats: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]) };','  return { stats, update, meshes, cableMeshes, gfxStreet: GS, parkedCars: allCars, stalls: LIFE.stallsRoad, cullStats: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]) };'],
];
export {replacements};
test('only the pinned GS-guarded hook changes legacy props',()=>{
 const source=fs.readFileSync(new URL('../js/props.js',import.meta.url),'utf8');
 // Pin legacy bytes independently of git tags (archive checkouts contain no noibo ref).
 let reconstructed=source;
 for(const [before,after]of replacements){assert.equal(source.split(after).length-1,1,after);reconstructed=reconstructed.replace(after,before);}
 assert.equal(createHash('sha256').update(reconstructed).digest('hex'),'22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a');
 assert.equal((source.match(/buildStreetDressing\(/g)||[]).length,1);
 assert.match(source,/const GS = STREET_ON \? buildStreetDressing\([\s\S]+?\) : null;/);
 // Exact reversible GS substitutions; no change to the original legacy pin.
 assert.ok(replacements.length<=12);
});
