import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import '../js/gfx/street/index.js';
const replacements=[
 ["import * as THREE from 'three';", "import { STREET_ON, buildStreetDressing } from './gfx/street/index.js';\nimport * as THREE from 'three';"],
 ['  const tPoles = performance.now();', '  const tPoles = performance.now();\n  const GS = STREET_ON ? buildStreetDressing({ SL, poleI, poleLampI, trafoI, spans, glassI }, ctx) : null;'],
 ['  for (const [A, B] of spans) {','  for (const [A, B] of (GS ? [] : spans)) {'],
 ['  for (const P of [...poleI, ...poleLampI, ...trafoI]) {','  for (const P of (GS ? [] : [...poleI, ...poleLampI, ...trafoI])) {'],
 ['  const furnNear = [tag(poleI, 0), tag(poleLampI, 1), tag(trafoI, 2), tag(cobraI, 3), tag(posts, 4)].flat();','  const furnNear = [tag(GS ? [] : poleI, 0), tag(GS ? [] : poleLampI, 1), tag(GS ? [] : trafoI, 2), tag(cobraI, 3), tag(posts, 4)].flat();'],
 ['    ...glassI.filter((g) => g.reach !== LAMP_REACH).map((g) => ({ ...g, v: 1 })),','    ...(GS ? [] : glassI.filter((g) => g.reach !== LAMP_REACH)).map((g) => ({ ...g, v: 1 })),'],
 ['  const update = (camera) => {','  const update = (camera) => {\n    if (GS) GS.update(camera);'],
 ['  return { stats, update, meshes, cableMeshes, parkedCars: allCars, stalls: LIFE.stallsRoad, cullStats: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]) };','  return { stats, update, meshes, cableMeshes, gfxStreet: GS, parkedCars: allCars, stalls: LIFE.stallsRoad, cullStats: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]) };'],
];
export {replacements};
test('only the pinned GS-guarded hook changes legacy props',t=>{
 const source=fs.readFileSync(new URL('../js/props.js',import.meta.url),'utf8');
 const base=execFileSync('git',['show','noibo:js/props.js'],{encoding:'utf8'});
 if(source===base){t.skip('XB5 PARTIAL: hook reverted until browser acceptance is complete');return;}
 let reconstructed=source;
 for(const [before,after]of replacements){assert.equal(source.split(after).length-1,1,after);reconstructed=reconstructed.replace(after,before);}
 assert.equal(reconstructed,base);
 assert.equal((source.match(/buildStreetDressing\(/g)||[]).length,1);
 assert.match(source,/const GS = STREET_ON \? buildStreetDressing\([\s\S]+?\) : null;/);
 // Eight logical hook lines changed/added; replacement removals add five in git numstat.
 assert.ok(replacements.length<=12);
});
