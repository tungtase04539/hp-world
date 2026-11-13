# schools2011 QA

Run from the checkout root on Node 24. `schools2011` remains off by default. All browser commands use `openGame`, which holds `tools/qa/gpulock.mjs` until browser closure. Record the actual `__hp.tier` and `__hp.gpu` for every native measurement. Software renderers make the gate UNMEASURED. Serve each checkout with `perf_gate_lib.staticServer` on an ephemeral loopback port; preserve identical asset availability across roots.

The pure tour picks the largest non-synth-2 polygon for each core level with a gate within 1,500 m; equal areas use the school ID. The cluster maximizes the number of candidate gates in a 150 m circle by considering circle intersections as well as gates, with a deterministic centre tie break. Its road direction uses the nearest school. The anchor is `thcsnq`. Cameras stand 18/80 m toward the nearest road point, 1.6 m above ground, and look at the stop. Golden views use the cluster, THPT and vocational near cameras at 10:00.

For the commands below, set `E` to the job's evidence directory and use its bounded `deadline.mjs` (`dl seconds command ...`). The helper launches a detached child and verifies ancestry and cwd before any timeout signal. All thresholds remain those of DESIGN §1.4–1.5 and SC08's acceptance contract.

```sh
export OUT="$E"
set -o pipefail
dl() { node "$E/deadline.mjs" "$@"; }
SELECTOR="$MAC_ATTACH_DIR/box-attach/primer/test_select.mjs"
dl 30 node tools/qa/schools_tour.mjs --write-views
dl 300 node --test --test-concurrency=1 tests/schools/sc08_policy.test.mjs
dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc08_policy.test.mjs
```

The policy test is hermetic: no browser, Git subprocess or host paths. It registers the Node loader itself before dynamic repository imports. Its missing-tool guard only handles the tour module's own `ERR_MODULE_NOT_FOUND`. The first assertion must fail against the pinned base with every core level missing; the saved views must also fail equality. Final policy runs must have zero failures/skips, twice with the preload and once with plain Node.

Run CPU regression before native gates:

```sh
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/*.test.mjs tests/nq/nq06_*.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs tests/i18n/nx131_js_scan.test.mjs > "$E/regress.tap"
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node tools/check_i18n_content.mjs --ci
dl 300 node tools/ci_brand_grep.mjs
dl 180 node "$SELECTOR" --base b3742d12b7037feb8ec3239f7bb3fd344fed8c4d --json --no-cache > "$E/selection.json"
dl 2700 node "$SELECTOR" --base b3742d12b7037feb8ec3239f7bb3fd344fed8c4d --run --no-cache
```

`SELECTOR` is the supplied primer through MAC_ATTACH. Keep its literal `TEST_SELECT` line. Never run the full suite. If selection requests FULL, record `SELECTOR_FULL_SKIPPED`, select each changed file separately, and also run the named regression above. Existing selected browser tests run in their shipped headless mode. Reproduce failures on a detached pinned-base checkout with identical dependency links; identical Mac-only failures are `base/env`.

G1/G2 come from SC03/SC06 geometry, draw-call and dense-residency tests at tiers 0–3. G3 comes from SC05 and NQ06 ceremony-window tests, including game-time independence. G4 additionally scans every school JS file for UI literals, SVG text, image/model paths and brands, every school content JSON for bilingual findings and forbidden insignia keys, and both name languages for NFC and Latin letters. Real names stay; branded schools use generic level labels. The live font check inspects a loaded Be Vietnam Pro face covering U+1EA0–1EF9, rather than trusting `fonts.check`.

G5 cites SC07's diagnostic and gate-corridor evidence. SC08 never changes product code to correct a failed gate; assign each product finding to one SC0xR box and retain raw failures.

To repeat G5, start this bounded ephemeral server in one terminal and use its printed `PORT` in another terminal:

```sh
dl 3600 node --input-type=module - <<'JS'
import {staticServer} from './tools/qa/gfx/perf_gate_lib.mjs';
const server = await staticServer('.');
console.log('PORT=' + server.port);
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
JS
```

```sh
export HPW_QA_EXTRA='&schools2011=1&nq2011date=2026-11-20T09:00'
dl 900 node tools/diag.mjs --port "$PORT" --quality full > "$E/diag_on_full.log"
dl 900 node tools/diag.mjs --port "$PORT" --quality lite > "$E/diag_on_lite.log"
unset HPW_QA_EXTRA
dl 900 node tools/diag.mjs --port "$PORT" --quality full > "$E/diag_off_full.log"
dl 900 node tools/diag.mjs --port "$PORT" --quality lite > "$E/diag_off_lite.log"
HPW_DEBUG_DIR="$E" dl 120 node tools/waterbfs.mjs > "$E/waterbfs.log"
```

G5 requires zero diagnostic/JavaScript errors in both qualities and both flag states, clean water connectivity, and an open gate corridor for the player disc of radius 0.4 m. Preserve historical OFF-world exceptions when comparing the enabled integration; an incomplete lite diagnostic remains UNMEASURED. The explicit `HPW_DEBUG_DIR` writes `water_debug.png` directly into E. Stop only this terminal's own static server when the diagnostics finish.

```sh
# G6: repeat for tier 3 and 1.
dl 900 node tools/qa/schools_tour.mjs --shots --tier 3 --decor on --out "$E/shots_t3"
dl 900 node tools/qa/schools_tour.mjs --shots --tier 3 --decor off --out "$E/shots_t3_off"
# G8: fresh OFF boot first, then ON.
dl 900 node tools/qa/schools_tour.mjs --soak --tier 3 --flag off --out "$E/soak_off.json"
dl 900 node tools/qa/schools_tour.mjs --soak --tier 3 --flag on --out "$E/soak_on.json"
```

Shots include every stop near/far at day 10:00 and night 21:00 with decoration on (`nq2011date=2026-11-20T09:00`), plus near/day with it off (`2026-11-25T09:00`). Each PNG requires luma standard deviation ≥4, a visible `lmp_school_` object in the frustum (anchor with decoration off exempt), correct tier, no console errors or context loss, and on/off decoration instance counts >0/0. Each directory has `result.json` and an `index.html` contact sheet; inspect the actual images as well.

Soak visits the ten core gates nearest the origin for six seconds each, then returns to the original player position. `renderer.info.memory` is captured after 20 seconds at start and ten seconds at end, with school stats at every stop. Resident schools and sign slots must stay ≤8, school textures ≤12 MiB, context losses zero. Compare fresh runs: `(end−start)ON − (end−start)OFF` must be ≤1 texture and ≤2 geometries. Individual runs do not certify the paired memory gate.

For G7, A is this default-off checkout. B is an evidence-local symlink mirror with only `js/schools/flag.js` copied; its sole source change must be `SCHOOLS_DEFAULT = true`, recorded in `rootB_flag.diff`. Never change the checkout's flag. Keep both roots and identical assets throughout each paired run. Run tiers in order 3, 1 (profile T2M), 2:

Create a fresh mirror without following the checkout's dependency links:

```sh
node --input-type=module - "$E/rootB" <<'JS'
import fs from 'node:fs';
import path from 'node:path';
const a = process.cwd(), b = path.resolve(process.argv[2]);
if (fs.existsSync(b)) throw new Error('Use a fresh rootB');
fs.mkdirSync(b);
function mirror(source, target) {
  for (const name of fs.readdirSync(source)) {
    const src = path.join(source, name), dst = path.join(target, name);
    const relative = path.relative(a, src);
    if (relative === '.git') continue;
    if (relative === 'js' || relative === 'js/schools') {
      fs.mkdirSync(dst); mirror(src, dst);
    } else if (relative === 'js/schools/flag.js') {
      const before = fs.readFileSync(src, 'utf8');
      if (before.split('SCHOOLS_DEFAULT = false').length !== 2) throw new Error('Flag anchor');
      fs.writeFileSync(dst, before.replace('SCHOOLS_DEFAULT = false', 'SCHOOLS_DEFAULT = true'));
    } else fs.symlinkSync(src, dst);
  }
}
mirror(a, b);
JS
# The expected one-line diff returns exit 1.
git diff --no-index -- js/schools/flag.js "$E/rootB/js/schools/flag.js" > "$E/rootB_flag.diff"
```

```sh
dl 2400 node tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 3 --views tools/qa/schools_views.json --a-root . --b-root "$E/rootB" --out "$E/perf_t3"
dl 2400 node tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 1 --profile T2M --views tools/qa/schools_views.json --a-root . --b-root "$E/rootB" --out "$E/perf_t1"
dl 2400 node tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 2 --views tools/qa/schools_views.json --a-root . --b-root "$E/rootB" --out "$E/perf_t2"
# Repeat budget for tier 3, 1, 2, both flags.
dl 900 node tools/qa/schools_tour.mjs --budget --tier 3 --flag off --out "$E/budget_t3_off.json"
dl 900 node tools/qa/schools_tour.mjs --budget --tier 3 --flag on --out "$E/budget_t3_on.json"
```

Parse `perf.csv` with `perf_gate_lib.parseCSV`, convert numeric cells explicitly, and compute paired medians B−A for every view. Require five complete ABBA pairs and zero invalid rows. Frame p95 delta ≤0.3 ms (T1 ≤0.6); total calls delta ≤10/10/8 for T3/T2/T1; total triangles delta ≤69,040/44,400/20,760; combined texture+geometry+render-target delta ≤8 MiB (T1 ≤2). These triangle caps include massing, K×(detail+200), and (K+4)×120 decoration. Budget probes tag scene roots, enable split statistics, capture an actual rendered sample with `subsystems`, and retain `evaluate(profile,sample).shares`. Both landmarks `callsTotal` and `trisTotal` rows must be true ON; a row already false OFF is INHERITED, with both values recorded. Remove only this job's B mirror after the measurements. Incomplete native gates stay UNMEASURED.

Run results and repair boxes are recorded in [SC08_REPORT](../SC08_REPORT.md), with raw evidence in the job's `gates.json` and `self_review.md`.

| Gate | This run | Evidence |
|---|---|---|
| G1 | PASS | regress.tap, regress-final.tap |
| G2 | PASS | regress.tap, regress-final.tap |
| G3 | PASS | regress.tap, regress-final.tap |
| G4 | PASS | policy-plain-final.tap, policy-preload-final1.tap |
| G5 | UNMEASURED | docs/SC07_REPORT.md, waterbfs.log |
| G6 | FAIL | tour result.json / contact sheets / visual-review.json |
| G7 | FAIL | native-analysis.json / perf CSV / budget rows |
| G8 | PASS | soak_off_retry.json, soak_on_retry.json |
