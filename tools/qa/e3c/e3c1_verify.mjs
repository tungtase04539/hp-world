import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { pointIn, distanceEdge, locate, litWindows } from "./e3c1_math.mjs";
const A = process.argv.slice(2), arg = (k, d) => A.includes("--" + k) ? A[A.indexOf("--" + k) + 1] : d, phase = arg("phase", "final"), out = path.resolve(arg("evidence", "/work/evidence/e3c1/visual")), base = arg("base", "/work/base-ro");
const read = (f) => JSON.parse(fs.existsSync(f) ? fs.readFileSync(f, "utf8") : gunzipSync(fs.readFileSync(f + ".gz")).toString()), gz = (f) => JSON.parse(gunzipSync(fs.readFileSync(f))), checks = [];
function check(name, fn) {
  try {
    const detail = fn();
    checks.push({ name, pass: true, detail: detail ?? null });
  } catch (e) {
    checks.push({ name, pass: false, assertion: e.stack });
  }
}
const dirs = (label) => fs.readdirSync(path.join(out, label), { withFileTypes: true }).filter((d) => d.isDirectory() && /^t[013]-/.test(d.name)).map((d) => d.name);
const data = (label, dir, file = "runtime.json") => read(path.join(out, label, dir, file));
if (phase === "red") {
  let red = function(name, fn) {
    try {
      fn();
      defects.push({ name, failed: false });
    } catch (e) {
      defects.push({ name, failed: true, actual: e.actual, expected: e.expected, assertion: e.stack });
    }
  };
  const dir = "t1-off", r = data("base", dir), rows = gz(path.join(out, "base", dir, "rows.json.gz"));
  check("decision measured BEFORE code", () => {
    assert.equal(r.decision.chosen, "remove");
    assert.ok(r.decision.E1 >= 0.1 && r.decision.E2);
    assert.equal(r.decision.preVerdict, r.decision.registeredVerdict);
    return r.decision;
  });
  const defects = [];
  red("905 must be alive (actual runtime dead on dispatch)", () => assert.equal(r.hospitals.find((h) => h.way === "1019670905").dead, 0));
  red("owner hospital wall treatment flag absent on dispatch", () => {
    const s = fs.readFileSync(path.join(base, "js/citygen.js"), "utf8");
    assert.match(s, /hospitalFlag/);
  });
  const crossings = r.strips.filter((s) => s.intersections?.length);
  if (crossings.length) red("zero plinth/cap live footprint intersections", () => assert.equal(crossings.reduce((n, s) => n + s.intersections.length, 0), 0));
  else checks.push({ name: "strips regression-only branch: no measured crossing", pass: true });
  check("real red assertions, no missing imports/fixtures counted", () => {
    assert.ok(defects.length >= 2 && defects.every((d) => d.failed));
    return defects;
  });
  check("gate-gap regression unchanged on BASE", () => {
    const s = fs.readFileSync(path.join(base, "js/anchorwalls.js"), "utf8");
    assert.match(s, /export function cbWallPieces/);
    assert.match(s, /gate\[3\]\/2-1\.02/);
  });
  check("deadPre resolves to W3-B for every base deadPre row", () => {
    const unresolved = rows.filter((r2) => r2.causes.deadPre && !r2.causes.w3b.length);
    assert.deepEqual(unresolved, []);
    return { deadPre: rows.filter((r2) => r2.causes.deadPre).length };
  });
  fs.writeFileSync(path.join(out, "red-assertions.json"), JSON.stringify({ phase, defects, checks }, null, 2));
} else {
  check("same supervised browser completed both phases", () => {
    const session = read(path.join(out, "..", "session.json"));
    assert.ok(session.baseComplete && session.finalComplete);
    assert.equal(session.chromium, "156.0.8078.73");
    assert.ok(session.overlays.length > 0);
    return { pid: session.pid, started: session.started, chromium: session.chromium };
  });
  const required = [];
  for (const label of ["base", "final"]) for (const dir of ["t0-off", "t1-off", "t3-off", "t1-street-veg", "t3-street-veg"]) for (const file of ["runtime.json", "record.json", "rows.json.gz", "rowBytes.json.gz"]) {
    const f = path.join(out, label, dir, file);
    if (!fs.existsSync(f) && !fs.existsSync(f + ".gz")) required.push(f);
  }
  for (const file of ["diag/base.json", "diag/final.json", "art-base/art.json", "art-final/art.json", "base/complete.json", "final/complete.json"]) if (!fs.existsSync(path.join(out, file))) required.push(path.join(out, file));
  check("complete required runtime/visual/census/diag/art evidence", () => {
    assert.deepEqual(required, []);
  });
  if (required.length) {
    const gates = ["905 revival and all four hospitals", "causal census: no unexplained changes or 0->1", "kept cell and collider/FC removal", "strip footprint and gate invariance", "emitted hospital bit and shader render", "isolated appearance row/index/mesh byte invariance", "CPU podium/upper surface luminance >=1.25", "actual eligible night windows .30-.40", "same-pose T0/T1/T3 main AND full pipeline budgets", "no new JS/GLSL identities", "unchanged diag assertions base/final"];
    for (const name of gates) checks.push({ name, pass: false, assertion: "NOT VERIFIED: required final same-session evidence unavailable; no gate relaxed." });
    const result2 = { phase, pass: false, checks, missing: required };
    fs.writeFileSync(path.join(out, "verify-final.json"), JSON.stringify(result2, null, 2));
    console.log(JSON.stringify(result2, null, 2));
    process.exit(1);
  }
  const changes = [];
  for (const dir of dirs("base")) {
    const B = data("base", dir), F = data("final", dir), BR = data("base", dir, "record.json"), FR = data("final", dir, "record.json");
    check(dir + " actual tier/profile, two hours, camera/weather parity", () => {
      assert.equal(FR.actual.tier, BR.actual.tier);
      assert.equal(FR.actual.profile.id, BR.actual.profile.id);
      for (const hour of [12, 21]) {
        const b = BR.shots.find((s) => s.spot === "hospital" && s.hour === hour), f = FR.shots.find((s) => s.spot === "hospital" && s.hour === hour);
        assert.ok(b && f);
        assert.equal(f.hour, b.hour);
        assert.deepEqual(f.camera, b.camera);
        assert.deepEqual(f.projection, b.projection);
        for (const key of ["state", "cloud", "precipitation", "wetness", "fog", "wind"]) assert.equal(f.weather[key], b.weather[key]);
      }
      return FR.actual;
    });
    check(dir + " no new JS/GLSL error signatures", () => {
      const signature = (s) => {
        const text = s.replace(/http:\/\/127\.0\.0\.1:\d+/g, "ORIGIN");
        if (!text.includes("Shader Error")) return text;
        const material = text.match(/Material Type: ([^\n]+)/)?.[1];
        const errors = [...text.matchAll(/ERROR: \d+:\d+: ([^\n]+)/g)].map((m) => m[1]);
        return JSON.stringify({ material, errors });
      };
      const baseSet = new Set([...BR.errors, ...BR.consoleErrors].map(signature));
      const added = [...FR.errors, ...FR.consoleErrors].map(signature).filter((s) => !baseSet.has(s));
      assert.deepEqual(added, []);
      return { base: [...baseSet], final: [...new Set([...FR.errors, ...FR.consoleErrors].map(signature))] };
    });
    check(dir + " requests: no new JS/GLB same-origin failure", () => {
      const b = new Set(BR.requests.map(JSON.stringify));
      assert.deepEqual(FR.requests.filter((r) => /\.(m?js|glb)$/i.test(r[0]) && !b.has(JSON.stringify(r))), []);
    });
    check(dir + " all four hospitals alive/hit/floors at both hours", () => {
      for (const shot of FR.shots.filter((s) => s.spot === "hospital")) for (const h of shot.hospitals) {
        assert.equal(h.dead, 0, h.way);
        assert.equal(h.floors, { "1019670903": 16, "1019670902": 7, "1019670905": 10, "1019670904": 4 }[h.way]);
        assert.equal(h.interiorAt, h.b, h.way);
        assert.ok(h.edgeDistance >= 2);
      }
      assert.ok(F.overlap905 < 0.2);
      return F.hospitals;
    });
    check(dir + " emitted wall bit reaches ONLY matched 903/905", () => {
      const rows = gz(path.join(out, "final", dir, "rows.json.gz")), bytes = gz(path.join(out, "final", dir, "rowBytes.json.gz"));
      const flagged = bytes.map((r, b) => r?.some((a) => a?.wallHighBit > 0) ? b : -1).filter((b) => b >= 0);
      const expected = F.hospitals.filter((h) => ["1019670903", "1019670905"].includes(h.way)).map((h) => h.b).sort((a, b) => a - b);
      assert.deepEqual(flagged, expected);
      for (const b of expected) assert.ok(bytes[b].some((a) => a?.wallHighBit > 0));
      return flagged.map((b) => ({ b, key: rows[b].key, bytes: bytes[b] }));
    });
    check(dir + " cell changes only stand-in kept -> pinned", () => {
      const BM = new Map(B.cells.map((c) => [c.i, c])), delta = F.cells.filter((c) => c.removed !== BM.get(c.i)?.removed);
      assert.deepEqual(delta.map((c) => [c.name, BM.get(c.i).removed, c.removed, c.pinnedBy]), [["toa_yte_ndc", null, "pinned", "1019670905"]]);
      return delta.map((c) => ({ i: c.i, name: c.name, removed: c.removed }));
    });
    check(dir + " collider bytes unchanged by synchronous strip flush; lazy key deleted", () => {
      assert.deepEqual(F.stripProof.collidersBefore, F.stripProof.collidersAfter);
      assert.deepEqual(F.stripProof.fcBefore, F.stripProof.fcAfter);
      assert.equal(F.stripProof.queueDeleted, true);
    });
    check(dir + " zero strips in live footprints; retained span per wall", () => {
      assert.deepEqual(F.strips.flatMap((s) => s.intersections || []), []);
      assert.deepEqual(F.strips.flatMap((s) => s.gateIntersections || []), []);
      for (const wall of ["cb_wall_ltt", "cb_wall_dbp", "cb_wall_thd"]) assert.ok(F.strips.some((s) => s.name === wall && !s.removed && s.spans.length));
      return { strips: F.strips.length, removed: F.strips.filter((s) => s.removed).length, pillars: F.pillars };
    });
    check(dir + " EVERY RB causal census", () => {
      const b = gz(path.join(out, "base", dir, "rows.json.gz")), f = gz(path.join(out, "final", dir, "rows.json.gz"));
      assert.equal(b.length, 44056);
      assert.equal(f.length, b.length);
      const removed = new Set(B.claims905.filter((c) => c.name === "toa_yte_ndc").map((c) => c.id)), stand = B.cells.find((c) => c.name === "toa_yte_ndc");
      const delta = [];
      for (let i = 0; i < b.length; i++) {
        assert.equal(f[i].key, b[i].key);
        assert.deepEqual(f[i].polygonBytes, b[i].polygonBytes);
        assert.equal(f[i].flags, b[i].flags);
        assert.equal(f[i].floors, b[i].floors);
        if (f[i].dead === b[i].dead) continue;
        const r = b[i];
        assert.equal(r.dead, 1);
        assert.equal(f[i].dead, 0);
        assert.equal(r.causes.far, false);
        assert.equal(r.causes.zone, false);
        assert.equal(r.causes.pano, false);
        assert.equal(r.causes.water, false);
        assert.ok(r.causes.claimAt.every((id) => r.claims.some((c) => c.id === id && c.name === "toa_yte_ndc")));
        assert.ok(r.causes.w3b.every((c) => c[0] === "toa_yte_ndc"));
        const other = r.claims.filter((c) => c.name !== "toa_yte_ndc");
        assert.ok(!r.causes.overlap || other.every((c) => !c.at) && other.reduce((sum, c) => sum + c.fraction, 0) <= 0.2);
        assert.ok(pointIn(stand.H, r.cx, r.cz) || distanceEdge(stand.H, r.cx, r.cz) <= 6);
        delta.push({ key: r.key, cx: r.cx, cz: r.cz, area: r.area, floors: r.floors, flags: r.flags, baseCauses: r.causes, baseClaims: r.claims, finalCauses: f[i].causes, finalClaims: f[i].claims });
      }
      assert.ok(delta.some((r) => Math.hypot(r.cx + 982.82, r.cz - 402.905) < 0.5));
      changes.push({ dir, delta });
      return delta;
    });
    check(dir + " main AND full pipeline calls/tris/programs budget", () => {
      const pairs = [];
      for (const b of BR.shots) {
        const f = FR.shots.find((s) => s.spot === b.spot && s.hour === b.hour);
        assert.ok(f);
        const bc = b.counters.at(-1), fc = f.counters.at(-1);
        for (const p of ["main", "full"]) {
          const delta = { calls: fc[p].calls - bc[p].calls, triangles: fc[p].triangles - bc[p].triangles, programs: fc.programs - bc.programs };
          assert.ok(delta.calls <= 0, JSON.stringify({ dir, spot: b.spot, hour: b.hour, p, ...delta }));
          assert.ok(delta.triangles <= (BR.actual.tier <= 1 ? 3e3 : 5e3));
          assert.equal(delta.programs, 0);
          pairs.push({ spot: b.spot, hour: b.hour, p, ...delta });
        }
      }
      return pairs;
    });
  }
  check("unchanged tools/diag assertions completed; no new problem identity", () => {
    const b = read(path.join(out, "diag/base.json")), f = read(path.join(out, "diag/final.json"));
    assert.ok(b.completed && f.completed);
    assert.deepEqual(f.problems.filter((p) => !b.problems.includes(p)), []);
    return { base: b.exit, final: f.exit, problems: f.problems };
  });
  check("look isolated with identical restored final/culling state: only 903/905 bytes", () => {
    const normal = gz(path.join(out, "final/t1-off/rowBytes.json.gz")), off = gz(path.join(out, "final/lookoff-t1/rowBytes.json.gz")), rows = gz(path.join(out, "final/t1-off/rows.json.gz")), offRows = gz(path.join(out, "final/lookoff-t1/rows.json.gz"));
    assert.deepEqual(rows, offRows);
    const targets = new Set(locate({ nB: rows.length, vStart: rows.reduce((a, r) => {
      a.push(a.at(-1) + r.P.length);
      return a;
    }, [0]), x: rows.flatMap((r) => r.P.map((p) => p[0])), z: rows.flatMap((r) => r.P.map((p) => p[1])), floors: rows.map((r) => r.floors) }).filter((p) => p.look === "hospital").map((p) => p.b));
    const changed = [];
    for (let b = 0; b < normal.length; b++) if (JSON.stringify(normal[b]) !== JSON.stringify(off[b])) {
      assert.ok(targets.has(b), "art drift row " + b);
      changed.push({ b, key: rows[b].key, normal: normal[b], off: off[b] });
    }
    assert.equal(changed.length, 2);
    for (const c of changed) {
      const a = c.normal.reduce((s, v) => s + (v?.triangles || 0), 0), b = c.off.reduce((s, v) => s + (v?.triangles || 0), 0);
      assert.ok(a - b <= 600);
    }
    return changed;
  });
  check("art surface masks/crops and exact clean camera pairs", () => {
    const B = read(path.join(out, "art-base/art.json")), F = read(path.join(out, "art-final/art.json"));
    for (const tier of [1, 3]) {
      const b = B.records.find((r) => r.tier === tier), f = F.records.find((r) => r.tier === tier);
      assert.ok(b && f);
      for (const way of ["1019670903", "1019670905"]) {
        const crop = f.shots.find((s) => s.way === way);
        assert.ok(crop);
        assert.ok(crop.crops.every((c) => c.count >= 50));
        assert.ok(crop.ratio >= 1.25);
        assert.ok(fs.existsSync(path.join(out, "art-final", crop.maskFile)));
      }
      assert.ok(f.windowCounts.fraction >= 0.3 && f.windowCounts.fraction <= 0.4);
      for (const shot of b.shots.filter((s) => s.spot)) {
        const after = f.shots.find((s) => s.spot === shot.spot && s.hour === shot.hour);
        assert.ok(after);
        assert.deepEqual(after.camera, shot.camera);
        assert.deepEqual(after.projection, shot.projection);
        for (const key of ["state", "cloud", "precipitation", "wetness", "fog", "wind"]) assert.equal(after.weather[key], shot.weather[key]);
      }
    }
  });
  fs.writeFileSync(path.join(out, "census-deltas.json"), JSON.stringify(changes, null, 2));
}
const result = { phase, pass: checks.every((c) => c.pass), checks };
fs.writeFileSync(path.join(out, "verify-" + phase + ".json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ phase, pass: result.pass, checks: checks.map((c) => ({ name: c.name, pass: c.pass, error: c.assertion?.split("\n").slice(0, 4).join("\n") })) }, null, 2));
process.exitCode = result.pass ? 0 : 1;
