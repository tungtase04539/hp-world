import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
await import('../js/gfx/street/index.js');
const replacements=[
 ["  // cờ treo cột đèn đại lộ\n  if (flagI.length)", "  emitAFrames(aframeI);\n  if (GS) {\n    const lists = [stoolI, paraI, cartI, aframeI, LIFE.overI, LIFE.groundI];\n    const emitted = lists.map(list => list.length);\n    GS.onLegacyFlush(() => {\n      const [stools, parasols, carts, aframes, overI, groundI] = lists.map((list, i) => {\n        const rows = list.slice(emitted[i]); emitted[i] = list.length; return rows;\n      });\n      groundAll([stools, parasols, carts, aframes, overI, groundI]);\n      for (const it of stools) it.col = pick(STOOL_COLS, hash3(it.x, it.z, 141));\n      for (const it of parasols) if (it.col === undefined) it.col = pick(PARA_COLS, hash3(it.x, it.z, 142));\n      for (const it of carts) it.col = pick(CART_COLS, hash3(it.x, it.z, 143));\n      const rows = [tag(stools, 0), tag(parasols.filter(it => !it.dead), 1), tag(carts, 2)].flat();\n      if (rows.length) inst('props_clutter', variants([modelStoolSet(), modelParasol(), modelCart(), modelBin(), modelHydrant(), modelCabinet()]), matClut, rows, { rMax: NEAR_CL, color: it => it.col });\n      emitAFrames(aframes);\n      if (overI.length || groundI.length) buildStreetLifeMeshes({ G, inst, LITE }, { ...LIFE, overI, groundI, spillI: [], greenI: [], flagsHouse: [], banners: [], gates: [], posts: [], vines: [], stats: {} });\n      GS.bindLegacyColliders({ seating: stools, umbrellas: [...parasols, ...overI], carts, standees: aframes, stalls: groundI, people: [...sitI, ...standI] }, ctx.colliders || [], streetColliderStart);\n    });\n  }\n  // cờ treo cột đèn đại lộ\n  if (flagI.length)"],
 ["inst('props_aframes', modelAFrame(), aMat, aframeI,", "inst('props_aframes', modelAFrame(), aMat, rows,"],
 ["  if (aframeI.length) {\n    const aTex = aframeTexture();", "  function emitAFrames(rows) {\n    if (!rows.length) return;\n    const aTex = aframeTexture();"],
 ["{ aframeI.push({ x: ax2, z: az2, heading: Math.atan2(-S.nx, -S.nz) + (h2 - 0.5) * 0.5, cell: (hash3(ax2, az2, 64) * 8) | 0 }); S.occ[k] |= OCC_SHOP; }", "placeLegacy('standees', S, k, () => { if (GS && obst.hit(ax2, az2, 0.4)) return; aframeI.push({ x: ax2, z: az2, heading: Math.atan2(-S.nx, -S.nz) + (h2 - 0.5) * 0.5, cell: (hash3(ax2, az2, 64) * 8) | 0 }); S.occ[k] |= OCC_SHOP; });"],
 ["{ cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) + (h3 < 0.5 ? 0 : Math.PI) }); S.occ[k] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); if (h3 < 0.7) standI.push({ x: x + S.ux * 0.9, z: z + S.uz * 0.9, heading: Math.atan2(-S.nx, -S.nz) }); continue; }", "{ placeLegacy('carts', S, k, () => { if (GS && obst.hit(x, z, 0.7)) return; cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) + (h3 < 0.5 ? 0 : Math.PI) }); S.occ[k] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); }); if (h3 < 0.7) standI.push({ x: x + S.ux * 0.9, z: z + S.uz * 0.9, heading: Math.atan2(-S.nx, -S.nz) }); continue; }"],
 ["if (!inBuilding(x, z) && !obst.hit(x, z, 0.7) && clearPt(x, z, 1.2)) { cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) }); S.occ[kk] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); }", "if (!inBuilding(x, z) && !obst.hit(x, z, 0.7) && clearPt(x, z, 1.2)) placeLegacy('carts', S, kk, () => { if (GS && obst.hit(x, z, 0.7)) return; cartI.push({ x, z, heading: Math.atan2(S.ux, S.uz) }); S.occ[kk] |= OCC_SHOP; obst.add(x, z, 0.8); ctx.addCollider(x, z, 0.6); });"],
 ["if ((j === 0 || hash3(x, z, 55) < (cafe ? 0.7 : 0.35)) && clearPt(x + S.ux * 0.4, z + S.uz * 0.4, 1.8)) paraI.push({ x: x + S.ux * 0.4, z: z + S.uz * 0.4, heading: rot, cafe });", "if ((j === 0 || hash3(x, z, 55) < (cafe ? 0.7 : 0.35)) && clearPt(x + S.ux * 0.4, z + S.uz * 0.4, 1.8)) placeLegacy('umbrellas', S, kk, () => paraI.push({ x: x + S.ux * 0.4, z: z + S.uz * 0.4, heading: rot, cafe }));"],
 ["      stoolI.push({ x, z, heading: rot });\n      S.occ[kk] |= OCC_SHOP;", "      placeLegacy('seating', S, kk, () => {\n        if (GS && obst.hit(x, z, 0.55)) return;\n        stoolI.push({ x, z, heading: rot });\n        S.occ[kk] |= OCC_SHOP;\n      });"],
 ["  const streetColliderStart = GS ? ctx.colliders?.length ?? 0 : 0;", "  const streetColliderStart = GS ? ctx.colliders?.length ?? 0 : 0;\n  if (GS) {\n    for (const c of GS.plan.colliders) obst.add(c.x, c.z, c.r);\n    SL.streetCoverage = GS;\n  }\n  const placeLegacy = (category, S, k, place) => {\n    if (GS && GS.deferLegacy(category, S, k, place)) return;\n    place();\n  };"],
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
// GFX N5 (18/11/2026, chủ dự án: "ngoài đường có đèn cột điện"): ba sửa ĐÈN ĐƯỜNG có chủ đích ngoài hook GS — tỉ lệ cột điện có
// đèn (phố r 0,5 → 0,92; t → 0,65) và núm vũng đèn dùng chung với daynight. Đảo lại trước khi băm ⇒ pin byte legacy GIỮ NGUYÊN.
const n5Lamps=[
 ["const POLE_LAMP_ARM = { y: 7.7, reach: 1.7 };\n", "const POLE_LAMP_ARM = { y: 7.7, reach: 1.7 };\n// GFX N5 (18/11/2026): tỉ lệ cột điện CÓ đèn. Phố r (dân cư) không có đèn thép riêng — đo trước: 41 % chiều dài phố r cách đèn\n// gần nhất > 25 m (phố t 8 %, s 14 %, p 3 %) ⇒ gần như mọi cột phố r mang đèn (cùng cột/dây, chỉ đổi biến thể instanced).\nexport const POLE_LAMP_SHARE = Object.freeze({ t: 0.65, r: 0.92 });\n"],
 ["hash3(x, z, 16) < 0.5) kind = 1;   // đèn trên cột điện\n", "hash3(x, z, 16) < (r.c === 'r' ? POLE_LAMP_SHARE.r : POLE_LAMP_SHARE.t)) kind = 1;   // đèn trên cột điện (N5: phố r 0,5 → 0,92 — phố dân cư chỉ có đèn này)\n"],
 ["pools.userData.poolMat.opacity = Math.min(1, gI) * 0.2;\n", "pools.userData.poolMat.opacity = Math.min(1, gI) * (glow.userData.poolOpacity ?? 0.2);   // N5: cùng núm LIGHT.poolOpacity của daynight\n"],
];
export {n5Lamps};
test('only the pinned GS-guarded hook changes legacy props',()=>{
 const source=fs.readFileSync(new URL('../js/props.js',import.meta.url),'utf8');
 // Pin legacy bytes independently of git tags (archive checkouts contain no noibo ref).
 let reconstructed=source;
 // HVT1 owner gate-clearance rule: undo only its reviewed additions before the legacy pin.
 // The complete hotfix-base SHA and negative controls are checked by hvt1_props_provenance.test.mjs.
 for(const [after,before] of [
  ["    // HVT1: authored parking lots share the rule; detach their two prebuilt body colliders.\n    if (gateClearanceAt(c.x, c.z, Math.hypot(CAR_LEN[mi] / 2, .95))) {\n      for (const d of [-1.3, 1.3]) {\n        const x = c.x + Math.sin(c.heading) * d, z = c.z + Math.cos(c.heading) * d;\n        const hit = ctx.colliders?.find(q => q.r === .85 && Math.hypot(q.x - x, q.z - z) < .01);\n        if (hit) hit.x = hit.z = 1e7;\n      }\n      continue;\n    }\n", ''],
  ["import { gateClearanceAt } from './gate_clearance.js'; // HVT1\n",''],
  ['  const avoid = (x, z) => !!gateClearanceAt(x, z, .35) || !!ctx.avoid?.(x, z); // HVT1\n','  const avoid = ctx.avoid || (() => false);\n'],
  ['    if (gateClearanceAt(x, z, Math.hypot(len / 2, mi === 6 ? 1.26 : .95))) continue; // HVT1: whole parked body\n',''],
 ]){assert.equal(reconstructed.split(after).length,2);reconstructed=reconstructed.replace(after,before);}
 for(const [before,after]of n5Lamps){assert.equal(source.split(after).length-1,1,after);reconstructed=reconstructed.replace(after,before);}
 for(const [before,after]of replacements){assert.equal(source.split(after).length-1,1,after);reconstructed=reconstructed.replace(after,before);}
 assert.equal(createHash('sha256').update(reconstructed).digest('hex'),'7a8323ce6f7a71b8a8ddbf2177c4eab394934cf14783281a1164ce32421bae76');
 assert.equal((source.match(/buildStreetDressing\(/g)||[]).length,1);
 assert.match(source,/const GS = STREET_ON \? buildStreetDressing\([\s\S]+?\) : null;/);
 // Eight logical hook lines changed/added; replacement removals add five in git numstat.
 assert.equal(replacements.length,23);
 assert.equal(n5Lamps.length,3);
});
