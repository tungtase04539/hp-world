import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { remainingSpans } from "../tools/qa/e3c/e3c1_math.mjs";
const root = path.resolve(process.env.E3C1_ROOT || "."), A = await import(pathToFileURL(path.join(root, "js/anchorwalls.js")));
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
test("E3c1 exact strip empty/enclosure/corner/tangent/overlap/concave", () => {
  assert.equal(typeof A.cbStripSpans, "function");
  const cases = [[], [rect(-2, -2, 12, 2)], [rect(3, 0.2, 5, 2)], [rect(2, 0.32, 4, 1)], [rect(2, -1, 5, 1), rect(4, -1, 7, 1)], [[[2, -1], [4, -1], [4, 1], [6, 1], [6, -1], [8, -1], [8, 2], [2, 2]]]];
  for (const P of cases) {
    const expected = remainingSpans(0, 10, 0.3, P);
    assert.deepEqual(A.cbStripSpans(0, 10, 0.3, P), expected);
  }
  assert.deepEqual(A.cbStripSpans(0, 10, 0.3, []), [[0, 10]]);
  assert.deepEqual(A.cbStripSpans(0, 10, 0.3, [rect(-2, -2, 12, 2)]), []);
  assert.deepEqual(A.cbStripSpans(0, 10, 0.3, [rect(2, -1, 5, 1), rect(4, -1, 7, 1)]), [[0, 2], [7, 10]]);
  assert.deepEqual(A.cbStripSpans(0, 10, 0.3, cases.at(-1)), [[0, 2], [4, 6], [8, 10]]);
});
test("E3c1 slivers, reversed polygon and rotated runtime-local strips", () => {
  const P = [rect(0.2, -1, 9.8, 1)];
  assert.deepEqual(A.cbStripSpans(0, 10, 0.3, P), []);
  assert.deepEqual(A.cbStripSpans(0, 10, 0.3, [rect(2, -1, 4, 1).reverse()]), [[0, 2], [4, 10]]);
  const angle = 0.73, c = Math.cos(angle), s = Math.sin(angle), world = rect(2, -1, 4, 1).map(([x, z]) => [100 + x * c + z * s, 50 - x * s + z * c]), local = world.map(([x, z]) => [(x - 100) * c - (z - 50) * s, (x - 100) * s + (z - 50) * c]);
  const spans = A.cbStripSpans(0, 10, 0.3, [local]);
  assert.ok(Math.abs(spans[0][1] - 2) < 1e-12 && Math.abs(spans[1][0] - 4) < 1e-12);
});
test("E3c1 gate gap coverage remains passing", () => {
  const base = fs.readFileSync("/work/base-ro/js/anchorwalls.js", "utf8"), src = fs.readFileSync(path.join(root, "js/anchorwalls.js"), "utf8");
  assert.equal(src.slice(0, base.length), base);
});
test("E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical", () => {
  const src = fs.readFileSync(path.join(root, "js/world.js"), "utf8"), base = fs.readFileSync("/work/base-ro/js/world.js", "utf8"), r = src.slice(src.indexOf("const cbWallRun ="), src.indexOf("// === cb1:"));
  if (!src.includes("cbStripSpans")) {
    const f = "/work/evidence/e3c1/visual/decision.json";
    assert.ok(fs.existsSync(f), "Measured regression-only branch required");
    const r2 = JSON.parse(fs.readFileSync("/work/evidence/e3c1/visual/base/t1-off/runtime.json", "utf8"));
    assert.deepEqual(r2.strips.flatMap((s) => s.intersections || []), []);
    assert.equal(src, base);
    return;
  }
  assert.match(r, /scene\.add\(plinth\)/);
  assert.match(r, /scene\.add\(cap\)/);
  assert.match(r, /if \(FABRIC === 'real'\)/);
  assert.match(r, /mesh\.parent === null/);
  assert.match(r, /G\.near/);
  assert.match(r, /D\.dead/);
  assert.match(src, /world\.rbData = fabricData\(\); world\.rbGrid = _fab\.grid;\s*if \(world\._cbStrips\) \{ world\._cbStrips\.flush\(world\.rbData, world\.rbGrid\); delete world\._cbStrips; \}/);
  const loop = (s) => s.slice(s.indexOf("  // Gi\u1EEF nguy\xEAn va ch\u1EA1m/FEATURED_CLEAR"), s.indexOf("  if (pillarG.length)"));
  assert.equal(loop(src), loop(base));
  assert.doesNotMatch(r, /defineProperty|setInterval|requestAnimationFrame/);
});
