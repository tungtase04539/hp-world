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
const followupReplacements=[
 ["    snapshot() { return makeCircleGrid(cell, map); },\n", "    snapshot() { return makeCircleGrid(cell, map); },\n    streetSnapshot() { return { cell, buckets: [...map].map(([k, rows]) => [k, rows.slice()]) }; },\n"],
 ["  const GS = STREET_ON ? buildStreetDressing({ SL: { ...SL, obst: SL.obst.snapshot() }, poleI, poleLampI, trafoI, spans, glassI }, ctx) : null;", "  const GS = STREET_ON ? buildStreetDressing({ SL: { ...SL, obst: SL.obst.snapshot() }, poleI, poleLampI, trafoI, spans, glassI,\n    workerBuildings: fp?.D === rbData() && fp.grid === rbGrid() ? Array.from(fp.D.dead) : null }, ctx) : null;"],
 [
  "function makeCircleGrid(cell = 8, source = null) {\n  const map = source ? new Map([...source].map(([key, rows]) => [key, rows.slice()])) : new Map(), key = (i, j) => (i + 8192) * 16384 + (j + 8192);\n",
  "function makeCircleGrid(cell = 8, source = null) {\n  let streetReservations = null;\n  const map = source ? new Map([...source].map(([key, rows]) => [key, rows.slice()])) : new Map(), key = (i, j) => (i + 8192) * 16384 + (j + 8192);\n"
 ],
 [
  "    snapshot() { return makeCircleGrid(cell, map); },\n    add(x, z, r) {\n",
  "    snapshot() { return makeCircleGrid(cell, map); },\n    setStreetReservations(rows) { streetReservations = rows?.length ? makeCircleGrid(cell) : null; for (const r of rows || []) streetReservations.add(r.x, r.z, r.r); },\n    add(x, z, r) {\n"
 ],
 [
  "    hit(x, z, pad = 0) {\n      const a = map.get(key(Math.floor(x / cell), Math.floor(z / cell))); if (!a) return false;\n",
  "    hit(x, z, pad = 0) {\n      if (streetReservations?.hit(x, z, pad)) return true;\n      const a = map.get(key(Math.floor(x / cell), Math.floor(z / cell))); if (!a) return false;\n"
 ],
 [
  "    rectHit(cx, cz, ux, uz, ha, hb) {\n      const R = Math.hypot(ha, hb);\n",
  "    rectHit(cx, cz, ux, uz, ha, hb) {\n      if (streetReservations?.rectHit(cx, cz, ux, uz, ha, hb)) return true;\n      const R = Math.hypot(ha, hb);\n"
 ],
 [
  "  const streetColliderStart = GS ? ctx.colliders?.length ?? 0 : 0;\n\n",
  "  const streetColliderStart = GS ? ctx.colliders?.length ?? 0 : 0;\n  if (GS) { GS.mergeReservations(obst); SL.placeLegacy = GS.placeLegacy; }\n\n"
 ],
 [
  "  const stoolI = [], paraI = [], cartI = [], aframeI = [], binI = [], hydI = [], sitI = [], standI = [], walkI = [];\n  const FOOD = [[95.9, 40.2], [185, 94.5], [33.7, -229.6], [40.5, -340.6], [355.9, -243], [-429.1, 73.9], [461.4, 20.8], [-459.1, 255.3], [591.5, 50.1], [-325.2, 513.1], [-143.5, 601.5], [347.3, 513.3], [-49, -627.1], [650.3, -5.6], [-405, 528.9], [-357.2, -619.9], [-298.5, -704.8], [-400.7, -688.1], [-245.3, -766], [-783.2, 185.2], [724.5, -395.6], [-47.8, 842.8], [-825, -274.3], [-935, -96.6], [656.4, 779.3], [929.7, -442.6], [-50.2, -1080.8], [-427, 943], [-450, 940]];\n",
  "  const stoolI = [], paraI = [], cartI = [], aframeI = [], binI = [], hydI = [], sitI = [], standI = [], walkI = [];\n  const legacyPeopleObst = GS ? obst.snapshot() : null;\n  const FOOD = [[95.9, 40.2], [185, 94.5], [33.7, -229.6], [40.5, -340.6], [355.9, -243], [-429.1, 73.9], [461.4, 20.8], [-459.1, 255.3], [591.5, 50.1], [-325.2, 513.1], [-143.5, 601.5], [347.3, 513.3], [-49, -627.1], [650.3, -5.6], [-405, 528.9], [-357.2, -619.9], [-298.5, -704.8], [-400.7, -688.1], [-245.3, -766], [-783.2, 185.2], [724.5, -395.6], [-47.8, 842.8], [-825, -274.3], [-935, -96.6], [656.4, 779.3], [929.7, -442.6], [-50.2, -1080.8], [-427, 943], [-450, 940]];\n"
 ],
 [
  "      const [x, z] = cellPos(S, kk, lat, (u - 0.5) * 1.4);\n      if (inBuilding(x, z) || obst.hit(x, z, 0.55) || !clearPt(x, z, 1.6)) continue;   // W2-A: bộ bàn ghế + khách ~1,1 m (+ lề)\n      const rot = hash3(x, z, 53) * 6.28;\n      stoolI.push({ x, z, heading: rot });\n      S.occ[kk] |= OCC_SHOP;\n      // khách ngồi 1-3 người quanh bàn\n",
  "      const [x, z] = cellPos(S, kk, lat, (u - 0.5) * 1.4);\n      if (inBuilding(x, z) || (GS ? legacyPeopleObst : obst).hit(x, z, 0.55) || !clearPt(x, z, 1.6)) continue;   // W2-A: bộ bàn ghế + khách ~1,1 m (+ lề)\n      const rot = hash3(x, z, 53) * 6.28;\n      const seat = () => { if (obst.hit(x, z, 0.55)) return; stoolI.push({ x, z, heading: rot }); S.occ[kk] |= OCC_SHOP; };\n      if (GS) GS.placeLegacy('seating', S, kk, seat); else seat();\n      // khách ngồi 1-3 người quanh bàn\n"
 ],
 [
  "      }\n      if ((j === 0 || hash3(x, z, 55) < (cafe ? 0.7 : 0.35)) && clearPt(x + S.ux * 0.4, z + S.uz * 0.4, 1.8)) paraI.push({ x: x + S.ux * 0.4, z: z + S.uz * 0.4, heading: rot, cafe });\n    }\n",
  "      }\n      if ((j === 0 || hash3(x, z, 55) < (cafe ? 0.7 : 0.35)) && clearPt(x + S.ux * 0.4, z + S.uz * 0.4, 1.8)) {\n        const umbrella = () => paraI.push({ x: x + S.ux * 0.4, z: z + S.uz * 0.4, heading: rot, cafe });\n        if (GS) GS.placeLegacy('umbrellas', S, kk, umbrella); else umbrella();\n      }\n    }\n"
 ],
 [
  "        const [x, z] = cellPos(S, kk, parkingLine(S));\n        if (!inBuilding(x, z) && !obst.hit(x, z, 0.7) && clearPt(x, z, 1.2)) { cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) }); S.occ[kk] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); }\n      }\n",
  "        const [x, z] = cellPos(S, kk, parkingLine(S));\n        const cart = () => {\n          if (!inBuilding(x, z) && !obst.hit(x, z, 0.7) && clearPt(x, z, 1.2)) { cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) }); S.occ[kk] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); }\n        };\n        if (GS) GS.placeLegacy('carts', S, kk, cart); else cart();\n      }\n"
 ],
 [
  "      const pCart = (cl & 2) ? 0.03 : 0.004;\n      if (!open && h2 < pCart && !obst.hit(x, z, 0.7) && clearPt(x, z, 1.2)) { cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) + (h3 < 0.5 ? 0 : Math.PI) }); S.occ[k] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); if (h3 < 0.7) standI.push({ x: x + S.ux * 0.9, z: z + S.uz * 0.9, heading: Math.atan2(-S.nx, -S.nz) }); continue; }\n      // biển đứng chữ A trước cửa hàng\n",
  "      const pCart = (cl & 2) ? 0.03 : 0.004;\n      if (!open && h2 < pCart) {\n        const cart = () => {\n          if (obst.hit(x, z, 0.7) || !clearPt(x, z, 1.2)) return false;\n          cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) + (h3 < 0.5 ? 0 : Math.PI) }); S.occ[k] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); return true;\n        };\n        const placed = GS ? GS.placeLegacy('carts', S, k, cart) : cart();\n        if (placed) { if (h3 < 0.7) standI.push({ x: x + S.ux * 0.9, z: z + S.uz * 0.9, heading: Math.atan2(-S.nx, -S.nz) }); continue; }\n      }\n      // biển đứng chữ A trước cửa hàng\n"
 ],
 [
  "        const [ax2, az2] = cellPos(S, k, lat, (h1 - 0.5) * 2);\n        if (!inBuilding(ax2, az2) && !obst.hit(ax2, az2, 0.4) && clearPt(ax2, az2, 0.4)) { aframeI.push({ x: ax2, z: az2, heading: Math.atan2(-S.nx, -S.nz) + (h2 - 0.5) * 0.5, cell: (hash3(ax2, az2, 64) * 8) | 0 }); S.occ[k] |= OCC_SHOP; }\n        continue;\n",
  "        const [ax2, az2] = cellPos(S, k, lat, (h1 - 0.5) * 2);\n        const standee = () => {\n          if (!inBuilding(ax2, az2) && !obst.hit(ax2, az2, 0.4) && clearPt(ax2, az2, 0.4)) { aframeI.push({ x: ax2, z: az2, heading: Math.atan2(-S.nx, -S.nz) + (h2 - 0.5) * 0.5, cell: (hash3(ax2, az2, 64) * 8) | 0 }); S.occ[k] |= OCC_SHOP; }\n        };\n        if (GS) GS.placeLegacy('standees', S, k, standee); else standee();\n        continue;\n"
 ],
 [
  "      if (hb < ((cl & 4) ? 0.06 : 0.03)) {\n        if (obst.hit(x, z, 0.45) || !clearPt(x, z, 0.4)) continue;   // W2-A: không trên nhựa, ≥ 3,4 m camera pano\n        binI.push({ x, z, heading: Math.atan2(-S.nx, -S.nz), col: pick([0x2f7d3e, 0x2f7d3e, 0xe07a1f, 0xe8c12c, 0x2b6cb3], hash3(x, z, 72)) });\n        ctx.addCollider(x, z, 0.35); obst.add(x, z, 0.45); S.occ[k] |= OCC_SHOP;\n      } else if (hb > 1 - ((cl & 32) ? 0.03 : 0.006)) {\n",
  "      if (hb < ((cl & 4) ? 0.06 : 0.03)) {\n        const bin = () => {\n        if (obst.hit(x, z, 0.45) || !clearPt(x, z, 0.4)) return;   // W2-A: không trên nhựa, ≥ 3,4 m camera pano\n        binI.push({ x, z, heading: Math.atan2(-S.nx, -S.nz), col: pick([0x2f7d3e, 0x2f7d3e, 0xe07a1f, 0xe8c12c, 0x2b6cb3], hash3(x, z, 72)) });\n        ctx.addCollider(x, z, 0.35); obst.add(x, z, 0.45); S.occ[k] |= OCC_SHOP;\n        };\n        if (GS) GS.placeLegacy('bins', S, k, bin); else bin();\n      } else if (hb > 1 - ((cl & 32) ? 0.03 : 0.006)) {\n"
 ],
 [
  "  for (const m of buildStreetLifeMeshes({ G, inst, LITE }, LIFE)) if (m) m.userData.streetLife = true;\n  if (aframeI.length) {\n    const aTex = aframeTexture();\n",
  "  for (const m of buildStreetLifeMeshes({ G, inst, LITE }, LIFE)) if (m) m.userData.streetLife = true;\n  function emitAframes(list) {\n    if (!list.length) return;\n    const aTex = aframeTexture();\n"
 ],
 [
  "    aMat.customProgramCacheKey = () => 'hp_props_aframe_v1';\n    inst('props_aframes', modelAFrame(), aMat, aframeI, { rMax: NEAR_CL * 0.7, extra: (m, list) => {\n      const a = new Float32Array(list.length); list.forEach((it, i) => { a[i] = it.cell; });\n",
  "    aMat.customProgramCacheKey = () => 'hp_props_aframe_v1';\n    inst('props_aframes', modelAFrame(), aMat, list, { rMax: NEAR_CL * 0.7, extra: (m, list) => {\n      const a = new Float32Array(list.length); list.forEach((it, i) => { a[i] = it.cell; });\n"
 ],
 [
  "  }\n  // cờ treo cột đèn đại lộ\n",
  "  }\n  emitAframes(aframeI);\n  // cờ treo cột đèn đại lộ\n"
 ],
 [
  "  }\n  const tInst = performance.now();\n",
  "  }\n  if (GS) GS.setLegacyReplaySink((run) => {\n    const lists = { stoolI, paraI, cartI, aframeI, binI, overI: LIFE.overI, groundI: LIFE.groundI };\n    const starts = Object.fromEntries(Object.entries(lists).map(([k, rows]) => [k, rows.length]));\n    const colliderStart = ctx.colliders?.length ?? 0;\n    run();\n    const delta = Object.fromEntries(Object.entries(lists).map(([k, rows]) => [k, rows.slice(starts[k])]));\n    groundAll(Object.values(delta));\n    for (const it of delta.stoolI) it.col = pick([0xd8322a, 0xd8322a, 0x2a62c4, 0x2a62c4, 0x2f9a4c, 0xe8e2d4], hash3(it.x, it.z, 141));\n    for (const it of delta.paraI) if (it.col === undefined) it.col = pick([0xd8322a, 0x2a62c4, 0xe8a42c, 0x2f9a4c, 0xe8e2d4, 0xc0392b], hash3(it.x, it.z, 142));\n    for (const it of delta.cartI) it.col = pick([0x2a62c4, 0xd8322a, 0xe8e2d4, 0x2f9a4c, 0xe8a42c], hash3(it.x, it.z, 143));\n    inst('props_clutter', variants([modelStoolSet(), modelParasol(), modelCart(), modelBin(), modelHydrant(), modelCabinet()]), matClut,\n      [tag(delta.stoolI, 0), tag(delta.paraI, 1), tag(delta.cartI, 2), tag(delta.binI, 3)].flat(), { rMax: NEAR_CL, color: (it) => it.col });\n    if (delta.overI.length || delta.groundI.length) buildStreetLifeMeshes({ G, inst, LITE }, { ...LIFE, overI: delta.overI, groundI: delta.groundI,\n      spillI: [], greenI: [], flagsHouse: [], banners: [], gates: [], posts: [], vines: [], stats: {} });\n    emitAframes(delta.aframeI);\n    GS.bindLegacyColliders({ seating: delta.stoolI, umbrellas: delta.paraI, carts: delta.cartI, standees: delta.aframeI, bins: delta.binI,\n      stalls: delta.groundI, people: [...sitI, ...standI] }, ctx.colliders || [], colliderStart);\n  });\n  const tInst = performance.now();\n"
 ]
];
export {replacements};
test('only the pinned GS-guarded hook changes legacy props',()=>{
 const source=fs.readFileSync(new URL('../js/props.js',import.meta.url),'utf8');
 // Pin legacy bytes independently of git tags (archive checkouts contain no noibo ref).
 let reconstructed=source;
 for(const [before,after]of followupReplacements){assert.equal(reconstructed.split(after).length-1,1,after);reconstructed=reconstructed.replace(after,before);}
 for(const [before,after]of replacements){assert.equal(reconstructed.split(after).length-1,1,after);reconstructed=reconstructed.replace(after,before);}
 assert.equal(createHash('sha256').update(reconstructed).digest('hex'),'22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a');
 assert.equal((source.match(/buildStreetDressing\(/g)||[]).length,1);
 assert.match(source,/const GS = STREET_ON \? buildStreetDressing\([\s\S]+?\) : null;/);
 // Eight logical hook lines changed/added; replacement removals add five in git numstat.
 assert.equal(replacements.length,14);
});
