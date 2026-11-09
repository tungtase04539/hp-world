import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
await import('../js/gfx/street/index.js');
const replacements=[
 ['function makeCircleGrid(cell = 8) {\n  const map = new Map(), key', 'function makeCircleGrid(cell = 8, source = null) {\n  const map = source ? new Map([...source].map(([key, rows]) => [key, rows.slice()])) : new Map(), key'],
 ['  return {\n    add(x, z, r) {', '  return {\n    snapshot() { return makeCircleGrid(cell, map); },\n    add(x, z, r) {'],
 ["import * as THREE from 'three';", "import { STREET_ON, buildStreetDressing } from './gfx/street/index.js';\nimport * as THREE from 'three';"],
 ['  const tPoles = performance.now();', '  const tPoles = performance.now();\n  const GS = STREET_ON ? buildStreetDressing({ SL: { ...SL, obst: SL.obst.snapshot() }, poleI, poleLampI, trafoI, spans, glassI }, ctx) : null;\n  const streetColliderStart = GS ? ctx.colliders?.length ?? 0 : 0;'],
 ['  for (const [A, B] of spans) {','  for (const [A, B] of (GS ? [] : spans)) {'],
 ['  for (const P of [...poleI, ...poleLampI, ...trafoI]) {','  for (const P of (GS ? [] : [...poleI, ...poleLampI, ...trafoI])) {'],
 ['  const furnNear = [tag(poleI, 0), tag(poleLampI, 1), tag(trafoI, 2), tag(cobraI, 3), tag(posts, 4)].flat();','  const furnNear = [tag(GS ? [] : poleI, 0), tag(GS ? [] : poleLampI, 1), tag(GS ? [] : trafoI, 2), tag(cobraI, 3), tag(posts, 4)].flat();'],
 ['    ...glassI.filter((g) => g.reach !== LAMP_REACH).map((g) => ({ ...g, v: 1 })),','    ...(GS ? [] : glassI.filter((g) => g.reach !== LAMP_REACH)).map((g) => ({ ...g, v: 1 })),'],
 ['  const update = (camera) => {','  const update = (camera) => {\n    if (GS) GS.update(camera);'],
 ['  return { stats, update, meshes, cableMeshes, parkedCars: allCars, stalls: LIFE.stallsRoad, cullStats: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]) };','  return { stats, update, meshes, cableMeshes, gfxStreet: GS, parkedCars: allCars, stalls: LIFE.stallsRoad, cullStats: () => CULL.map((t) => [t.mesh.name, t.mesh.count, t.n]) };'],
 ["      if (d2 > r1 || d2 < r0) continue;", "      if (d2 > r1 || d2 < r0) continue;\n      if (t.streetMask?.[i]) continue;"],
 ["    cullRegister(m, rMin, rMax, keepBehind);", "    cullRegister(m, rMin, rMax, keepBehind);\n    if (GS) GS.bindLegacyBatch(CULL[CULL.length - 1], list);"],
 ["    cullUpdate(camera);", "    cullUpdate(camera, GS ? GS.takeLegacyChange() : false);"],
 ["  const tShops = performance.now();", "  const tShops = performance.now();\n  if (GS) GS.bindLegacyColliders({ seating: stoolI, umbrellas: [...paraI, ...LIFE.overI.filter(p => [0, 1, 4].includes(p.v))],\n    carts: cartI, standees: aframeI, bins: binI, stalls: LIFE.groundI.filter(p => p.v === 0), people: [...sitI, ...standI] }, ctx.colliders || [], streetColliderStart);"],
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
 // Eight logical hook lines changed/added; replacement removals add five in git numstat.
 assert.equal(replacements.length,14);
});
