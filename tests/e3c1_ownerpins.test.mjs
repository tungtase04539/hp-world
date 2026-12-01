import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { PIN_VALUES, locate } from "../tools/qa/e3c/e3c1_math.mjs";
const root = path.resolve(process.env.E3C1_ROOT || "."), imp = (p) => import(pathToFileURL(path.join(root, p)));
const { decodeRB } = await imp("js/buildings_data.js"), { RB_B64 } = await imp("js/buildings_real.js"), D = decodeRB(RB_B64);
const api = existsSync(path.join(root, "js/ownerpins.js")) ? await imp("js/ownerpins.js") : { OWNER_PINS: [], matchOwnerPins: () => /* @__PURE__ */ new Map() };
test("E3c1 authored owner order, unique RB values to 1e-3, 904 unpinned", () => {
  assert.deepEqual(api.OWNER_PINS, PIN_VALUES);
  const M = api.matchOwnerPins(D);
  assert.ok(M instanceof Map);
  assert.deepEqual([...M.values()].map((p) => p.way), PIN_VALUES.map((p) => p.way));
  for (const p of locate(D).slice(0, 3)) {
    assert.ok(Math.abs(p.cx - M.get(p.b).cx) < 1e-3);
    assert.ok(Math.abs(p.cz - M.get(p.b).cz) < 1e-3);
    assert.ok(Math.abs(p.area - M.get(p.b).area) < 1e-3);
  }
  assert.equal(M.has(locate(D)[3].b), false);
  assert.deepEqual([...M.values()].map((p) => p.floors), [16, 7, 10]);
});
test("E3c1 deep freeze and no three/DOM/import side effects", () => {
  assert.ok(Object.isFrozen(api.OWNER_PINS));
  for (const p of api.OWNER_PINS) assert.ok(Object.isFrozen(p));
  assert.throws(() => {
    api.OWNER_PINS[0].floors = 99;
  }, TypeError);
  const src = readFileSync(path.join(root, "js/ownerpins.js"), "utf8");
  assert.doesNotMatch(src, /\bimport\s|\b(document|window)\b|from\s+['"]three/);
  assert.match(src, /mirror of FLOORS_OWNER in tools\/process_buildings\.mjs; a regeneration that moves these rows must update both/);
});
function subset(rows) {
  let n = 0;
  const x = [], z = [], floors = [], vStart = [0];
  for (const row of rows) {
    for (const p of row.P) {
      x.push(p[0]);
      z.push(p[1]);
    }
    n++;
    vStart.push(x.length);
    floors.push(row.floors);
  }
  return { nB: n, x, z, vStart, floors };
}
test("E3c1 missing OR ambiguous disables all pins, frozen failure, one session warning", async () => {
  const points = locate(D).slice(0, 3), warn = console.warn, seen = [];
  console.warn = (...args) => seen.push(args);
  try {
    const a = api.matchOwnerPins(subset(points.slice(0, 2))), b = api.matchOwnerPins(subset([...points, points[2]]));
    assert.deepEqual(a, { missing: ["1019670905"] });
    assert.deepEqual(b, { missing: ["1019670905"] });
    assert.ok(Object.isFrozen(a) && Object.isFrozen(a.missing) && Object.isFrozen(b) && Object.isFrozen(b.missing));
    assert.equal(seen.length, 1);
    assert.equal(seen[0][0], "[ownerpins] mismatch");
    assert.deepEqual(seen[0][1], ["1019670905"]);
  } finally {
    console.warn = warn;
  }
});
