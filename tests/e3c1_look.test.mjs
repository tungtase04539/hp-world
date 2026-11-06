import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { locate, litWindows } from "../tools/qa/e3c/e3c1_math.mjs";
const root = path.resolve(process.env.E3C1_ROOT || "."), imp = (p) => import(pathToFileURL(path.join(root, p))), { decodeRB } = await imp("js/buildings_data.js"), { RB_B64 } = await imp("js/buildings_real.js"), D = decodeRB(RB_B64), src = fs.readFileSync(path.join(root, "js/citygen.js"), "utf8");
test("E3c1 existing aFac.w wall floor bit 7 is free across all RB", () => {
  assert.equal(Math.max(...D.floors), 25);
  assert.ok([...D.floors].every((f) => f < 128));
  assert.match(src, /hospitalFlag/);
  assert.match(src, /mod\(vFac\.w, 128\.0\)/);
  assert.doesNotMatch(src, /setAttribute\(['"](?:hospital|owner)/);
});
const awaitImport = fs.existsSync(path.join(root, "js/ownerpins.js")) ? await imp("js/ownerpins.js") : { matchOwnerPins: () => /* @__PURE__ */ new Map() };
test("E3c1 hospital look only 903/905; general CIVIC rule would hit unrelated rows", () => {
  const M = awaitImport.matchOwnerPins(D);
  assert.deepEqual([...M.values()].filter((p) => p.look === "hospital").map((p) => p.way), ["1019670903", "1019670905"]);
  assert.equal([...D.style].filter((s, b) => s === 6 && D.floors[b] >= 10).length, 3);
  assert.match(src, /pin\.look === 'hospital'/);
  assert.match(src, /litP = 0\.65/);
});
test("E3c1 actual seed8/hash/cell formula upper windows lit share .30-.40", () => {
  const walls = [];
  for (const p of locate(D).filter((p2) => p2.look === "hospital")) for (let i = 0; i < p.P.length; i++) {
    const a = p.P[i], z = p.P[(i + 1) % p.P.length], s = D.vStart[p.b] + i;
    if (D.edgeCover[s] >= D.floors[p.b]) continue;
    const kind = D.edge[s], L = Math.hypot(z[0] - a[0], z[1] - a[1]);
    walls.push({ edge: p.way + ":" + i, seed8: D.seed[p.b] & 255, floors: D.floors[p.b], bays: Math.max(1, Math.round(L / (kind === 1 ? 4.2 : 4))) });
  }
  const r = litWindows(walls);
  assert.ok(r.eligible > 200);
  assert.ok(r.fraction >= 0.3 && r.fraction <= 0.4, JSON.stringify(r));
  assert.match(src, /step\(litP, h21\(vec2\(seed \* 31\.7 \+ cellKey, 4\.1\)\)\)/);
});
