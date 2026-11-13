# schools2011 QA

Run from the checkout root with Node 24. The feature defaults off. Browser measurements use `openGame` and its GPU lease, an ephemeral loopback server, and the native hardware renderer. Record `__hp.tier` and `__hp.gpu` beside every measurement; software renderers mean UNMEASURED. SC08R measures defects and assigns an owner file; it makes no product changes.

The canonical `tourStops` and `viewsFor` remain unchanged: one largest campus per eligible core level, a dense cluster, and thcsnq, with 18/80 m road-side cameras. Do not regenerate `schools_views.json` unless those functions' output changes. Runtime `poseCandidates` adds at most 48 alternatives, canonical first when in bounds. Near candidates use 12–30 m road-normal distance and road-tangent offsets; far candidates use 60–120 m, both tangents and the gate normal, heights 1.6/6/12 m. Every candidate stays within radius 1,588 m and records its delta from the canonical camera.

`pickPose` chooses the first clear candidate, retaining its probe prefix; if none is clear it retains the canonical candidate and all failures. No candidates means `clearView=false`, owner `radius`. Capture URLs use citygen's existing `fabfree=0` diagnostic switch to retain CPU triangles for Raycaster; missing geometry fails closed. Probes bypass picking-only no-op ray methods and copy interleaved instance matrices into temporary QA ray objects. They use visible meshes, camera collision/interior checks, and rays to the gate (+1.5 m) and sign. They retain the first named owner, class and distance. A frustum count or image variance alone cannot establish a clear view. `shotVerdict` requires `clearView===true`, hidden coach, luma standard deviation ≥4, matching tier, no console errors/context loss, correct decor counts and a loaded Be Vietnam Pro face covering U+1EA0–1EF9. Blocked views fail as `blocked:<owner>`.

## Roots and assets

Set `E` to the job's evidence directory and `BASE` to the dispatch's pinned SHA, never a stale branch ref. The bounded deadline helper must verify current process ancestry and cwd before signaling its own children.

```sh
export OUT="$E"
BASE=2d17603bd4b81b83f7f41777b71cb845db30990b
set -o pipefail
dl() { node "$OUT/deadline.mjs" "$@"; }
SELECTOR="$MAC_ATTACH_DIR/box-attach/primer/test_select.mjs"
```

Use a task-local `TMPDIR` under E. Check at least 10 GiB free, verify the pinned `ASSETS_SHA` with `git cat-file -e`, then extract locally without downloading:

```sh
mkdir -p "$E/tmp/sc08r_assets"
TMPDIR="$E/tmp"
# ASSETS_SHA is the 40-character value in js/assets.js.
dl 600 sh -c 'git archive "$1" assets assets_lite | tar -x -C "$2"' sh "$ASSETS_SHA" "$TMPDIR/sc08r_assets"
chmod -R a-w "$TMPDIR/sc08r_assets"
ROOT_A="$TMPDIR/sc08r_rootA"
ROOT_B="$TMPDIR/sc08r_rootB"
```

Create ROOT_A as a directory/symlink mirror: checkout files always win; extracted assets fill only absent paths. Recurse into directories present in both trees instead of replacing the checkout directory. Save every filled path and its count to `overlay.json`; verify all 27 SC08 missing paths now return HTTP 200 from `staticServer(ROOT_A)`. ROOT_B uses the identical overlay and source symlinks, except a copied `js/schools/flag.js` whose sole diff is `SCHOOLS_DEFAULT = false` → `true`; retain `rootB_flag.diff`. Never change the checkout flag. The task-local `assets.mjs` in SC08R evidence implements this mirror. If assets cannot be populated, prove A/B 404 parity, retain checkout roots, and mark G5/console checks UNMEASURED. Remove only this job's mirrors and extracted assets at the end.

## Node gates and selected regression

The policy test self-loads `../net/register.mjs` as its first statement; repo imports follow dynamically. It uses no browser, Git process or host input. New cases are additive. Failing-first requires the assertion `SC08R blocked view passed: no shotVerdict` on the pinned base, with zero skips, syntax errors or timeouts.

```sh
dl 300 node --test --test-concurrency=1 tests/schools/sc08_policy.test.mjs
# Run the following policy command twice.
dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc08_policy.test.mjs
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/*.test.mjs tests/nq/nq06_*.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs tests/i18n/nx131_js_scan.test.mjs > "$E/regress.tap"
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node tools/check_i18n_content.mjs --ci
dl 300 node tools/ci_brand_grep.mjs
# Optional numeric export from the unchanged CPU fixtures.
SC06_BUDGET_OUT="$E/cpu-walk-budget.json" SC06R_BUDGET_OUT="$E/cpu-runtime-budget.json" dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs tests/schools/sc06r_perf.test.mjs
dl 5400 node "$SELECTOR" --base "$BASE" --json --no-cache > "$E/selection.json"
dl 5400 node "$SELECTOR" --base "$BASE" --run --no-cache
```

Keep the literal `TEST_SELECT` line. The Mac-wide test-slot queue may take 20 minutes; every selector invocation has at least 90 minutes. Never run the full suite. A FULL selection means `SELECTOR_FULL_SKIPPED`: run per-file selections plus the named regression above. Existing browser tests selected by the selector run headless. Compare inherited failures on a detached pinned-base worktree with identical dependency links; identical failures are base/env. Do not loosen their assertions or change their snapshots.

G1/G2 use SC03/SC06 geometry, draw-call, atlas and dense-residency tests across tiers 0–3. G3 uses SC05/NQ06 ceremony and clock cases. G4 combines source/content/brand scans with native font facts and manual real-name/no-logo review. Content checks require bilingual NFC names, permitted Latin letters, no insignia/motto/logo keys, and no brand findings. Keep real school names; branded schools use generic level labels.

## Complete exterior sweep

```sh
dl 1800 node tools/qa/schools_tour.mjs --all --tier 3 --root "$ROOT_A" --out "$E/sweep_t3"
dl 1800 node tools/qa/schools_tour.mjs --all --tier 1 --root "$ROOT_A" --out "$E/sweep_t1"
```

`--all` covers all 40 core IDs and four anchors exactly once, at 10:00 with decor on (`2026-11-20T09:00`). A gate beyond radius 1,584 m receives no GPU try and every item fails `outside PLAY_RADIUS`. Other core stops wait at most 30 s for their ID in `resident()`, `debug().signSlots≥1`, and equal stats on two polls 500 ms apart. Timeout fails `not resident`. Anchors settle eight seconds; only the gate ray is automatic, all other items require image review.

Each school gets a resolved near/day shot; T3 also gets a 30 m, height 12 m view pitched toward the yard centre. `sweep.json` retains poses, deltas, every attempted probe and runtime facts. `index.html` shows images, 2× sign crops and checklists. `visual-review.json` starts PENDING with one manual row per school and review pages of at most six tiles. The agent must actually view every tile and record verdict/evidence per school; PENDING/manual items are never automatic PASS. Preserve raw automatic checks when adding manual results.

Checklist requirements: clear gate ray; clear sign ray and a fully framed plate ≥24 px tall plus 2× crop; real name matches `content/schools/names.json` vi and no logo; at least one planned fence point ray-clear; synth 0 has at least one OSM block and ray-clear centroid; planned yard; ray-clear flagpole top; zero non-school named owners within 15 m matching the SC07R audit or school/gate/sign names; and zero hits on a road-edge→gate−4 m corridor sampled every 0.1 m with player radius 0.4 m on centre and ±0.4 m tracks. Both `landmarkHit` and world circles count. NA requires an explicit planner/type reason (for example, gate-only synth 2 has no yard/fence/blocks). A defect gets an R row naming the owner file and one-line scope.

## Native G5–G8

Run GPU work in this order: T3 sweep, G5 ON, T1 sweep, G6 shots, G8 soak, G5 OFF if ON failed, then G7 if it cannot be cited. G7/G8 wait until A3 finishes. Missing time/admission stays UNMEASURED.

Serve ROOT_A with an evidence-local script calling `staticServer(ROOT_A)` and printing its ephemeral port P. It must support an owned shutdown; no server restart/deploy or port cleanup is involved.

```sh
HPW_QA_EXTRA='&schools2011=1' dl 2400 node tools/diag.mjs --port "$P" --quality lite > "$E/diag_on_lite.log"
HPW_QA_EXTRA='&schools2011=1' dl 2400 node tools/diag.mjs --port "$P" --quality full > "$E/diag_on_full.log"
HPW_DEBUG_DIR="$E" dl 900 node tools/waterbfs.mjs > "$E/waterbfs.log"
# Only if an ON diagnostic fails: repeat both qualities with schools2011=0.
HPW_QA_EXTRA='&schools2011=0' dl 2400 node tools/diag.mjs --port "$P" --quality lite > "$E/diag_off_lite.log"
HPW_QA_EXTRA='&schools2011=0' dl 2400 node tools/diag.mjs --port "$P" --quality full > "$E/diag_off_full.log"
```

G5 passes if both ON runs exit zero, or their exact problem sets are subsets of OFF (listed as INHERITED), and water exits zero. Exit 124 gets one retry, then UNMEASURED. Keep tier/GPU and all console/HTTP findings.

```sh
# Repeat shots for tier 3 and 1, decor on and off.
dl 900 node tools/qa/schools_tour.mjs --shots --tier 3 --decor on --root "$ROOT_A" --out "$E/shots_t3"
dl 900 node tools/qa/schools_tour.mjs --shots --tier 3 --decor off --root "$ROOT_A" --out "$E/shots_t3_off"
# G8: fresh OFF then ON.
dl 900 node tools/qa/schools_tour.mjs --soak --tier 3 --flag off --root "$ROOT_A" --out "$E/soak_off.json"
dl 900 node tools/qa/schools_tour.mjs --soak --tier 3 --flag on --root "$ROOT_A" --out "$E/soak_on.json"
```

G6 requires every `shotVerdict` pass: near/far at day 10:00 and night 21:00 with decor on, plus near/day with decor off (`2026-11-25T09:00`), including per-shot delta/hitOwner. The QA init script sets `hp3d.coach.enabled=off` in try/catch and hides all three coach selectors; verify their actual visibility before every shot. G8 visits the ten nearest core gates for six seconds each, returns to start, and compares 20 s start/10 s end settled memory: resident/sign slots ≤8, school textures ≤12 MiB, zero context loss, `(ΔON−ΔOFF)` ≤1 texture and ≤2 geometries.

G7 may cite SC06R only if the dispatch base has no changes since its first-parent merge in `js css content lib index.html tools/qa/gfx tools/qa/schools_views.json` and its report includes all tier/GPU results. Otherwise run unchanged five-pair ABBA gates, T3, T1/T2M, T2:

```sh
dl 2400 node tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 3 --views tools/qa/schools_views.json --a-root "$ROOT_A" --b-root "$ROOT_B" --out "$E/perf_t3"
dl 2400 node tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 1 --profile T2M --views tools/qa/schools_views.json --a-root "$ROOT_A" --b-root "$ROOT_B" --out "$E/perf_t1"
dl 2400 node tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 2 --views tools/qa/schools_views.json --a-root "$ROOT_A" --b-root "$ROOT_B" --out "$E/perf_t2"
# Repeat budget for tier 3/1/2, both flags.
dl 900 node tools/qa/schools_tour.mjs --budget --tier 3 --flag on --root "$ROOT_A" --out "$E/budget_t3_on.json"
dl 900 node tools/qa/schools_tour.mjs --budget --tier 3 --flag off --root "$ROOT_A" --out "$E/budget_t3_off.json"
```

Parse CSV numeric cells explicitly and retain every paired median B−A/view, five complete pairs and zero invalid rows. Caps T3/T2/T1: frame p95 +0.3/+0.3/+0.6 ms; calls +10/+10/+8; triangles +69,040/+44,400/+20,760; texture+geometry+RT +8/+8/+2 MiB. Shares require actual rendered subsystem samples, both landmarks callsTotal/trisTotal true ON; already false OFF is listed INHERITED. Unavailable samples cannot pass.

## SC08R run table

The complete gate table, 44-school checklist, R rows, raw evidence paths and limitations are in [SC08R_REPORT](../SC08R_REPORT.md). The dispatch base is `2d17603bd4b81b83f7f41777b71cb845db30990b`. The evidence report is byte-identical to the committed report. See that report for the final measured result rather than SC08's historical gates.

| Run | Required evidence | Acceptance |
|---|---|---|
| Policy (plain + preload twice) | policy-plain.tap, policy-final1.tap, policy-final2.tap | 0 fail/skip |
| G1–G3 / scans / selector | regress.tap, scans, selector.log, base controls | no new failure; keep TEST_SELECT |
| T3/T1 complete sweep | sweep_t*/sweep.json, index.html, visual-review.json | 44/44, all items PASS or justified NA |
| G4/G6 shots | shots_t*/result.json | clearView, hidden coach, font, decor, console, tier, luma |
| G5 ON/OFF | diag_*.log, waterbfs.log | zero or proved inherited ON problems; water zero |
| G7 ABBA + shares | perf_t*/perf.csv, budget_t*.json | every tier/view within unchanged caps |
| G8 paired soak | soak_off.json, soak_on.json | residency, memory and context caps above |


Measured SC08R results (GPU_NATIVE_1 = Apple M5 Ultra, ANGLE Metal; complete details in the linked report):

| Run | Result | Evidence |
|---|---|---|
| Policy | 21/21, plain + preload twice; BASE assertion red | policy-*.tap |
| Required regression / scans | 288 pass, 5 identical base/env fail, 0 skip; scans exit 0 | regress-final.tap; regression-classification.json |
| Selector | TEST_SELECT pass=776 fail=55 files=56 ms=1041651 skip=10; full=false | selector-release.log; selector-release-classification.json |
| Complete sweep | T3 0/44 full rows (11 near), T1 15/44; 0 coach/console/HTTP | sweep-analysis.json; reviewed HTML/JSON |
| G5 | ON lite/full exit 0; water exit 0 | diag-final-run.json; waterbfs.log |
| G6 | FAIL: blocked views retained | shots-analysis.json |
| G7 | FAIL | perf-analysis.json |
| G8 | PASS: paired textures -4, geometries -6 | soak-final-analysis.json |

Recorded passing checklists remain uncertified: R001 covers incomplete T3 overviews; R002 is the confirmed elevated-road overhead-probe failure. The report records the feature-stop and final regression/GPU sequencing deviations. Acceptance remains NO-GO.
