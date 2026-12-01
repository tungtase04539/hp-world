# NX283 lamp source reset

Base captured before edits: `1a577891ce34d4a40343cc5f864b4ae3137e0533`. Branch: `mac/NX283`.
Runner: darwin arm64, Node v24.22.2. Start: 2026-11-12 14:20:48 UTC.
Evidence root (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NX283/`.

## Cause and change

`setSources` previously rebuilt the nearest-lamp index only when array identity changed. Splicing the borrowed array updated the static source hash but retained obsolete index buckets and object references. A one-lamp reset from x=10 to x=3 therefore left the T3 nearest specular position at x=10.

The sole production change removes that identity condition and sets `dirty=true` whenever the existing lamps-array guard accepts an explicit lamp reset. Empty arrays reset and clear the index. Static rows refresh through the existing one-second cadence; the setter does not force extra renders. Spill-only/empty setters retain the lamp index. `update`, `createLampIndex`, `collectLamps`, the installer and its activity loop are unchanged.

Borrowed arrays/objects, authored source shares, four-lamp cap, stable id ties, signatures, imports, shader text, uniform storage/ABI, keys and target formats remain unchanged. There is no new runtime module, caller argument, content, route, event, wire, catalog row or entitlement.

## A0: guidance and contracts

PASS. Read `CLAUDE.md` and the relevant light-grid/testing/brand entries in `KNOWLEDGE.md`; neither is modified. No `APPROACH_NX283.md` or `AGENTS.md` exists in this checkout. Every long command uses `OUT/deadline.mjs`; no full suite, install, child agent, push, deployment or release was performed.

Five REQUIRES regexes and both Provides regexes pass on the pinned base and candidate using `RegExp(..., 'm')`. CPU grid construction and `irradianceFor` behavior are exercised by A2/A3. The trusted dispatch supplies dependency admission at planning log line 2726 for XB4c; no local `final_gate.log` was supplied or marker created. No comparison uses the local base branch ref.

| File | SHA-256 |
| --- | --- |
| Base `js/gfx/light/lightgrid.js` | `c8d613f100276a002e3270cc340d5d2de2d6fd4527c375b486780c15b6fd2cba` |
| Candidate `js/gfx/light/lightgrid.js` | `2f2711be9a7ebca3f1ef2b44ba78f78935b433db87de8cbfd46b52af3153653c` |
| New test, identical for red and green | `fbe62ca524104fc8bc48918cf5f739f220e980749c6983c3250234b0d4f03767` |

Evidence: `start-sha.txt`, `a0-contracts.json`, `source-audit.json`, `red-test.sha256`.

## A1: caller and scope census

PASS. Saved the exact requested pinned-base grep: 23 fixture/test/tool hits. The runtime caller grep adds 17 hits. The additional `createLampIndex|lampIndex|sourceHash|staticRows|dirty` search adds 437 hits. Every hit is classified; all 188 read-only files among the 189 distinct paths retain their base SHA-256. All 16 separately fingerprinted protected files also remain unchanged, including historical evidence manifests and source scanners.

Source audit proves the entire production file equals base after replacing only the setter line. Every string, template, regex and comment span is identical. No new runtime symbol or literal was introduced. The 11 new private tests use inline source fixtures and existing repository imports, with no host paths or Git-history inputs.

Evidence: `census-callers.txt`, `census-runtime-callers.txt`, `census-setter-symbols.txt`, `census-classification.json`, `census-fingerprints.json`, `source-audit.json`.

## TASK coverage and A2/A3

PASS. A2 was written and run before editing production. On unchanged production it reports 5 pass / 6 behavioral failures / 0 skipped / 0 TODO, exit 1. Both replacement variants fail at the required `10 !== 3` assertion. The append, shrink, cross-cell coordinate/type/id mutation and hash-independent static invalidation assertions also fail. No import, syntax, environment or timeout failure substitutes for the red result.

The identical command and test bytes after implementation pass 11/11, exit 0, with zero failures, cancellations, skips or TODO. Coverage includes:

- Same-array splice and direct element replacement; exact T3 positions/colors/shapes plus static row counts and samples.
- Append to six rows; nearest cap remains four and equal-distance ties retain id order.
- Shrink, same-array clear and new empty-array reset; unused/all four specular slots have disabled positions and zero colors.
- Coordinate mutation across index cells combined with changed type/id; both static samples and nearest uniforms use the current rows.
- Explicit reset invalidates static rows independently of hashing, including an identical repeated reset and an alternate color flag absent from the hash.
- New-array reset and subsequent borrowed object/color mutation; removed sources do not affect output.
- Spill-only reset/clear and empty setters; coordinate access remains unchanged at the setter and lamp uniforms remain valid.
- 76 real `lampActivity` warm-up steps without a setter, off/on and color/intensity mutation, and 20 stable frames. A distant accessor records exactly one read per coordinate for hashing plus one per static row refresh, with no additional index construction. The explicit setter records exactly one construction read per coordinate. Uniform/value/vector identities remain stable.
- Provides behavior: CPU T3 construction, T0 null, exact irradiance and degenerate/back-facing receivers.

A3 passes 11/11, exit 0, zero skipped/TODO. Existing XD6 samples, activity refresh limits, shader composition, shared uniforms, cache keys, installer lifecycle, saturation/hue caps and T1/T3 indoor/outdoor composition assertions remain intact.

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx283_lamp_source_reset.test.mjs
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_xb4c_grid.test.mjs tests/v2/nx55_outdoor_composition.test.mjs
```

Evidence: `base-red.tap`/`.exit`, `final.tap`/`.exit`, `focused.tap`/`.exit`.

## A4: selected tests and base comparison

PASS after bounded recovery. All 363 selected files are covered: 3,294 pass / 26 reproduced base/env failures / 17 existing skips. All 26 failures match the pinned base; zero unconfirmed failures. The new lamp regression has zero failures/skips/TODO.

Selection JSON was inspected before running: `full=false`, 363 selected / 1,508 total, exactly the three permitted changed paths. The new test, both focused regressions, hermetic census and read-only source guard are selected. No full suite was run.

```sh
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache
```

The exact required 1,800-second run exits 124 during the server group. Its four completed groups cover 137 selected files: 1,465 pass / 21 reproduced base/env failures / 13 existing skips. The interrupted partial server group is excluded from aggregate counts. `OUT/run-selected-server.mjs` imports the unchanged selector's `runTests` and `loadSerial` exports. The first 113-file server batch completes with 708 pass / 2 base/env failures / 1 existing skip. The second 113-file attempt reaches its 1,800-second bound in `trust_ladder.test.js` and exits 124.

Recovery retains that attempt's first 13 fully completed files: 83 passes, no failures/skips. Owned Node worker progression past file 13 and the first test of file 14 prove this boundary; the unchanged spec pass counter is checked against the complete first server batch (708). The exact retained log is saved. The other 100 files run in two sequential batches of 50 through the original runner. All continuations keep the original `concurrency=1`, imports, assertions and test timeout settings. Manifests verify exactly the original selection: 137 + 113 + 13 + 50 + 50 = 363 files, with no omissions or expanded suite.

```sh
dl 1800 node "$OUT/run-selected-server.mjs" 0
dl 1800 node "$OUT/run-selected-server.mjs" 1
dl "$first_cap" node "$OUT/run-selected-tail.mjs" 0
dl "$second_cap" node "$OUT/run-selected-tail.mjs" 1
```

Tail deadlines are capped at 1,800 seconds and by the remaining time before 16:35:48 UTC, reserving the final 15 minutes for cleanup/reporting.

Literal TEST_SELECT results from the unchanged runner:

```text
TEST_SELECT pass=708 fail=2 files=113 ms=974893 skip=1
TEST_SELECT pass=712 fail=3 files=50 ms=1091204 skip=3
TEST_SELECT pass=326 fail=0 files=50 ms=452400
```

| Completed portion | Files | Pass | Base/env fail | Existing skip | Exit |
| --- | ---: | ---: | ---: | ---: | --- |
| Initial completed groups | 137 | 1465 | 21 | 13 | Parent later timed out, 124 |
| First server batch | 113 | 708 | 2 | 1 | 1 |
| Witnessed completed prefix | 13 | 83 | 0 | 0 | Parent later timed out, 124 |
| First tail batch | 50 | 712 | 3 | 3 | 1 |
| Final tail batch | 50 | 326 | 0 | 0 | 0 |
| Total, without double counting | 363 | 3294 | 26 | 17 | Completed coverage |

All failing selected tests are compared on `git worktree add --detach OUT/base-worktree 1a577891ce34d4a40343cc5f864b4ae3137e0533`. The detached base shares preinstalled dependency directories through ignored symlinks; no packages are installed. The initial NX07 replay before linking had an additional missing dependency and is not used to classify that extra failure.

The 21 failures from the completed non-server groups all reproduce on the detached base with the same test names and error headlines. They are retained as base/env; exact cases and base evidence are mapped in `selected-failure-comparison.json`.

| Read-only test file | Failures | Reproduced base/env reason |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Native `prctl` unavailable |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | Existing generated `content/v2/so16/art.json` comparison |
| `tests/v2/i1e_activation.test.mjs` | 1 | Missing `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Supervisor explicitly requires Linux |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | Existing generated-output comparison |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Linux supervisor/startup checkpoint unavailable |
| `tests/pages/build_pages.test.mjs` | 3 | Existing source-context refusals, publication-guard and shared scratch cleanup assertions |
| `tests/pages/glb_parts.test.mjs` | 1 | Same source-context refusal list |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | Existing release-consumer/lifetime assertions |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | Existing version:1 source inventory baseline |

The I1e failure left its own two idle fixture processes open during selection. Both were identified through this job's deadline/selector descendant chain and stopped; the failing assertion remains in the run. The separate base replay's reparented idle fixture was identified by its exact detached-base working directory and stopped too. No unrelated process was signaled.

The server failures also reproduce on the pinned base:

| Read-only test file | Failures | Reproduced base/env reason |
| --- | ---: | --- |
| `server/test/i1a_economy.test.js` | 1 | `/work/i1a-restart-XXXXXX` fixture refusal |
| `server/test/i1e_internal.test.js` | 1 | Unavailable `/proc/self/task/<pid>/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Same false/true replay assertions and `child-rss-ceiling` at `resource-baseline` |

Comparison checks test names, assertion locations, error reasons and reported actual/expected values; only checkout paths, process/scratch/evidence IDs and the variable serialized trace-byte counter are normalized. Runtime arguments, exit/signal/timeout status, fault counts, failure codes and raw logs remain available. All 26 comparisons pass, zero unconfirmed. The final selection JSON still has `full=false` and the exact same 363 files. The detached base and its owned dependency links were removed after comparison.

Evidence: `selection.json`/`.exit`, `selection-required.json`, `selected.log`/`.exit`, `selection-recovery-plan.json`, `selected-server-0.log`/`.exit`, `selected-server-1.log`/`.exit`, `selection-tail-plan.json`, `selected-server-1-prefix.log`, `server-progress.jsonl`, `selected-tail-0.log`/`.exit`, `selected-tail-1.log`/`.exit`, `selection-coverage.json`, `base-selected-*.tap`/`.exit`, `selected-failure-comparison.json`, `base-dependencies.json`, `selected-processes.json`, `selected-fixture-cleanup.json`, `base-fixture-cleanup.json`.

## A5: advisory diagnostics

SKIP-advisory for `diag.mjs`: both candidate and detached base exit 1 only for the same 7 resource-404 console errors. Both otherwise boot at T1 and report 74 vehicles / 36 walkers, with zero wrong-side, off-road, wrong-way, overlap, outside, building/road pedestrian, park-hit or underwater violations. This is an inherited advisory failure, not a deliverable failure.

Each run uses one CPU SwiftShader browser, the unchanged diagnostic tool and a job-owned Node static server bound to `127.0.0.1` on an OS-assigned port (candidate 53617; base 54825). A cleanup wrapper closes the browser on exit/signals and the server in `finally`. Both browser traces record one launch/one close; both loopback ports were verified closed. No GPU lease, hardware performance, authored look, mobile visual or Gate B approval claim is made.

`HPW_DEBUG_DIR=OUT dl 180 node tools/waterbfs.mjs` exits 0: all five water destinations reachable; debug output is confined to OUT.

Evidence: `final-diag.log`/`.exit`, `base-diag.log`/`.exit`, `*-diag-browser.jsonl`, `*-diag-server.json`, `diag-comparison.json`, `waterbfs.log`/`.exit`, `water_debug.png`. Diagnostic child commands: `node tools/diag.mjs --software --quality lite --port PORT`, bounded by `dl 900` through `serve-diag.mjs`.

## A6: audit gates

PASS for the changed deliverable; the identical inherited i18n findings remain base/env.

- Contracts: REQUIRES 5/5 and Provides 2/2; export behavior passes A2/A3.
- Scope: only `js/gfx/light/lightgrid.js`, `tests/gfx_nx283_lamp_source_reset.test.mjs`, `docs/NX283_REPORT.md`. `git diff --check BASE` exits 0; no off-allowlist changes or untracked repository files.
- Brands: `dl 180 node tools/ci_brand_grep.mjs --json` exits 0: 918 runtime files, zero hits, zero stale allowlist entries, 77 allowed. Direct `scanBrandText`/`brandHits` with `validateAllowlist` find zero candidates in all three changed files. Markdown prose is quoted per line for the lexical scanner and also scanned raw. No allowlist changes or new brand candidates.
- Localized literals: `dl 300 node tools/check_i18n_js.mjs --ci` exits 1 on candidate and detached base, each with 9,600 strict findings / 918 files. Their complete output compares byte-identically (`cmp` exit 0). No new localized literal or baseline change; inherited findings are retained as base/env.
- Hermetic census: `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` exits 0, 3/3 pass, zero skips/TODO, with the new test staged and included.
- Source/ABI: only the setter line changes; every production literal, shader, target format, source share, cap and cache key remains identical. Read-only installer, `lamps.js`, scanners, registries, fixtures, parser anchors and historical pins remain unchanged.

Evidence: `brand-all.json`/`.exit`, `changed-brands.json`/`.exit`, `i18n.log`/`.exit`, `base-i18n.log`/`.exit`, `i18n-compare.exit`, `hermetic.tap`/`.exit`, `source-audit.json`, `census-fingerprints.json`, `final-audit.json`/`.exit`, `diff-check.log`/`.exit`, `diff-stat.txt`, `selection-final-compare.json`, `base-worktree-remove.log`/`.exit`. The mandatory final `self_review.md` maps every TASK/A0–A6 item to commands, exits and evidence after the own-branch commit; commit metadata is retained in `commit.txt`/`commit.log`.

## NX283 (2026-11-12)

Borrowed array identity does not identify its contents. An explicit source setter is the reset boundary for the spatial index; per-frame activity only changes the existing objects. Static rows and nearest specular uniforms require separate assertions. An offscreen coordinate getter can count index construction without a wall-time test. Keep source-reset invalidation separate from the existing rate-limited static refresh so warm-up does not build a whole-city index every frame. This lesson remains here; `KNOWLEDGE.md` is unchanged.

STATUS: GO
