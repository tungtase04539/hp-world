# NX286 — Nearby river-fog bank queries with exact placement parity

Worktree: `/Users/macstudio/hp-world-work/macq/wt/NX286`; branch `mac/NX286`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX286/` (`OUT` below).
Native `darwin/arm64`, Node v24.22.2; preinstalled dependencies only.

## Baseline and admission (A0)

- Captured HEAD before edits: `1a577891ce34d4a40343cc5f864b4ae3137e0533`. Every base comparison uses this pinned SHA.
- Base `js/gfx/weather/fog2.js` SHA-256: `9995bad7498b1d0308a9125d905fd7e56716244248ab2c517d83f87619a624fb`, matching dispatch.
- Final runtime SHA-256: `27fb28e62d8061d753e77ecd07657abc83b87881cd17745aeb9c6919b4c3c02e`.
- New test SHA-256: `ccb404d8aa8ec51254dddc042628e3cbe683b4f8cf580228ab956f08951a862f`.
- Read `CLAUDE.md` and relevant `KNOWLEDGE.md` sections (coordinate system, testing, brand scans, XB4d). No `APPROACH_NX286.md` or applicable nested guidance was present.
- All six source REQUIRES pass JavaScript `RegExp(..., 'm')` against `git show BASE:path`. The `banks.map(p=>` admission anchor identifies the old selection being replaced.
- All six Provides patterns and behaviours pass. The full public export set and imports remain unchanged.
- The dependency merge-log gate belongs to trusted admission. The owner supplied planning evidence at log line 2923 for XB4d, SHA `1ab7ba3e`, time `01:36`. No `final_gate.log` is present in this checkout; this job neither checks a stale ref nor creates merge markers.
- Evidence: `OUT/BASE`, `a0.json`, `base-red-production.sha256`, `final-audit.json`.

## Cause and change (TASK 1–2)

Every rebuild previously spread all bank records, evaluated their distances, filtered, and sorted them. The fixed fixture creates 16,129 banks. Enumerable x/z accessors observe 64,516 coordinate reads per rebuild: two reads from the spread and two from its distance expression for each record.

`createWisps` now builds one private 64 m grid of bank indices. A rebuild bounds its cell loops to the 200 m search extent and occupied grid bounds, then rejects cells whose rectangles do not intersect that circle. Distances still use `Math.hypot(p.x-lastX,p.z-lastZ)` with strict `>8` and `<200` tests. Sorting by distance and original bank index restores the original stable tie order before the unchanged greedy `200/cap` spacing and matrix publication.

The index holds indices rather than copied x/z coordinates. Queries and greedy selection read the original records. `dispose()` clears the grid and bank array. There is no shared index, persistent cache, new export, caller argument, import, or runtime module.

Byte comparisons of protected source spans confirm unchanged shore extension/encoding (including B), G preservation, bank stride/gradient/angle, shaders, wisp dimensions/height, profile caps, uniforms, wind/drift, palette, amount calculations, greedy spacing, and matrix publication. T2M/T1 still create no wisps; T1 keeps its vertex patch and T0 returns null.

## Independent parity and operation evidence (TASK 3–4, A2)

The test was written and run before production edits. Its oracle independently reconstructs banks from the published extended shore and applies the BASE brute-force stable sort and greedy algorithm. It compares the entire Float32 matrix buffer, including inactive slots, counts, order, and publication version.

It temporarily intercepts `Array.prototype.push` only during real fog construction, recognizes `{x,z,angle}` records, and installs enumerable counting accessors. The original prototype descriptor is restored immediately after construction; all record descriptors are restored in `finally`, including an intentional exception control. Counters reset after index construction. No engine or other production module is instrumented.

| Fixture/profile | Bank records | BASE reads at origin / 32 m | Final reads at origin / 32 m | Cap |
| --- | ---: | ---: | ---: | ---: |
| 256 × 256, R128, T3 | 16,129 | 64,516 / 64,516 | 640 / 640 | 12 |
| 256 × 256, R128, T2 | 16,129 | 64,516 / 64,516 | 440 / 440 | 6 |
| Additional dense 512 × 512, T3 | 65,025 | 260,100 / 260,100 | 1,784 / 1,784 | 12 |
| Additional sparse 512 × 512, T3 | 1,024 | 4,096 / 4,096 | 184 / 148 | 12 |

Both required fixed-fixture rebuilds are below 2,000 reads and the base exceeds 32,258. The indexed fixed query touches 176 banks; dense queries touch 704 and sparse queries 10–11. No query reads a bank at least 300 m away. The distant empty query reads zero coordinates on both extra fixtures. Timings are recorded only as advisory samples.

For each of T3/T2, parity includes origin/32 m, 20 moving/negative/cell-edge/tie/empty poses, rotated banks, and a parented real camera. Separate checks exercise strict 8 m/200 m boundaries, unchanged source RGBA, full matrix stale-slot publication, exact 16 m rebuilds, zero bank reads below 16 m, and continuous fog uniforms/drift. The first origin matrix preserves the BASE rotation bytes at `(-8,3,-8)`.

- `base-red.tap`: exit 1, 6 pass / 4 fail / 0 cancelled / 0 skipped / 0 TODO. Only coordinate operation/locality assertions fail; matrix/count/ordering checks pass. Production hash at this run equals the pinned base.
- `final.tap`: identical test command, exit 0, 10 pass / 0 fail / 0 cancelled / 0 skipped / 0 TODO.
- Evidence: `operation-evidence.json`, `base-red.tap`, `base-red.exit`, `final.tap`, `final.exit`.

## Caller, regression and scope checks (A1, A3, A6)

A1 saved all 18 base census/caller hits in `callers-base.txt`. The four read-only regression files pass 39 tests, zero failures/skips. Their hashes, the installer/callers, weather data, brand scanner, i18n baseline, browser probe, and guidance remain unchanged. The additional symbol search has 22 hits across 20 read-only files, all classified individually as unrelated local names/fixture text in `additional-symbols-classified.json`.

`final-audit.json` checks all source contracts, public exports/imports, protected source spans, read-only fingerprints, changed/untracked paths, and `git diff --check BASE`.

- Runtime brand CLI: exit 0, 0 hits / 77 allowed / 0 stale. Changed files are also checked using `scanBrandText`, `brandHits`, and the validated existing allowlist; no new brands or allowlist edits.
- i18n CLI: exit 1 on both candidate and detached pinned base. The complete logs are byte-identical: 9,600 strict findings across 918 owner files. No localized literal or baseline changed (`i18n-comparison.json`).
- Hermetic census: exit 0, 3 pass / 0 fail / 0 skipped.
- WRITE_SET only: `js/gfx/weather/fog2.js`, `tests/gfx_nx286_fog_wisp_index.test.mjs`, `docs/NX286_REPORT.md`. No incidental edits, runtime wiring, census changes, assets, packages, generated data, or guidance edits.

## Selected validation (A4)

Both selector JSON inspections have `full=false`, 359/1,508 files. The second inspection includes all three final WRITE_SET paths. The exact required 1,800-second invocation ran and reached its deadline (exit 124); it completed root, v2, and page/build groups. An additional 1,800-second invocation with `--test-timeout 120000` also reached its deadline (exit 124), after completing the other group and starting server tests. No assertion or test file was changed.

The completed groups cover 48 root/net, 53 v2, 7 page/build, and 25 other files. Their results are recorded in `selector-bounded.log`; the long NX83 case that reached its per-test deadline there also has complete assertion failures from the original run and a matching dedicated base run.

The remaining 226 selected server files completed through the same primer's exported `runTests` function, using `loadSerial` and unchanged group concurrency, with a 3,600-second outer deadline and job-owned TMPDIR. `run-selected-server.mjs` verifies the original pinned base, `full=false`, and the exact server subset; `server-selection.json` retains the inputs and plan. This resumes the inspected selection without repeating the completed groups or running the full suite.

Server batch: exit 1, 1,838 tests / 1,829 pass / 5 fail / 0 cancelled / 4 skipped / 0 TODO. Every server failure matches its pinned-base comparison. The literal selector line is:

```text
TEST_SELECT pass=1829 fail=5 files=226 ms=3237761 skip=4
```

`selection-coverage.json` verifies that the four completed groups (133 files) plus the resumed server group (226 files) cover exactly the inspected 359-file selection, with no additional files. Across those groups: 3,313 test results, 3,270 pass, 25 fail, 1 cancelled, 17 existing skips. The cancelled NX83 case has complete failures from the original invocation and dedicated base comparison. `selector-inherited-skips.txt` retains the earlier environment skip rows. The owned test and focused regressions have zero failures/cancellations/skips/TODO.

## Advisory checks (A5)

The preinstalled browser and automation module exist. `OUT/diag-runner.mjs` serves only this checkout on the OS-assigned loopback port 55578 and executes the existing `tools/diag.mjs` with `--software --quality lite --port 55578`. The helper imports the same diagnostic in-process so its `finally` can close the browser and server even when the diagnostic exits with failure.

A5 diag: ADVISORY-FAIL, exit 1. The CPU software browser reaches the game (tier 1, software renderer), reports zero traffic invariant violations, and reports 7 resource 404 console errors. `diag-cleanup.json` confirms `serverClosed=true` and `browsersClosed=true`. No GPU, visual/look, device, frame-rate, or Gate B approval is claimed.

`env HPW_DEBUG_DIR="$OUT" node tools/waterbfs.mjs`: exit 0; all destinations reachable; debug PNG retained under OUT. No base rerun is needed for this passing check.

## Exact commands and evidence

Every long command uses `node "$OUT/deadline.mjs" SECONDS ...` (`dl`); `OUT/deadline.mjs` is the supplied process-group timeout helper. No full suite was run.

| Step | Command after `dl SECONDS` | Exit/evidence |
| --- | --- | --- |
| A0 | `60 node "$OUT/a0.mjs"` | 0; `a0.json` |
| A1 | `60 git grep -n -E 'weather/fog2\.js\|createFog2Pass\|extendShoreDistance\|riverFogAmount\|fogIntegral\|createWisps' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'` | 0; `callers-base.txt` |
| A2 red/green | `600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx286_fog_wisp_index.test.mjs` | 1 → 0; `base-red.tap`, `final.tap` |
| A3 | `1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_xb4d_contract.test.mjs tests/gfx_xb4d_fog.test.mjs tests/gfx_xb4h_patches.test.mjs tests/v2/nx55_outdoor_composition.test.mjs` | 0; `regressions.log` |
| A4 JSON | `180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache` | 0; `selection.json` |
| A4 run | `1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache` | 124; `selector-run.log` |
| A4 bounded repeat | `1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache --test-timeout 120000` | 124; `selector-bounded.log` |
| A4 remaining group | `3600 env TMPDIR="$OUT/server-tmp" node "$OUT/run-selected-server.mjs"` | 1, five base/env failures; `selector-server.log`, `server-selection.json`, `selection-coverage.json` |
| A5 diag | `900 node "$OUT/diag-runner.mjs"` | 1, advisory; `diag.log`, `diag-cleanup.json` |
| A5 water | `180 env HPW_DEBUG_DIR="$OUT" node tools/waterbfs.mjs` | 0; `waterbfs.log`, `water_debug.png` |
| A6 brand | `180 node tools/ci_brand_grep.mjs --json` | 0; `brand-grep.json` |
| A6 i18n | `300 node tools/check_i18n_js.mjs --ci` | 1 on both; identical `i18n.log`, `base-i18n.log` |
| A6 census | `300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` | 0; `census.log` |
| A6 audit | `180 node "$OUT/final-audit.mjs"` | 0; `final-audit.json` |

## Inherited failures and limits

All 26 distinct assertion failures across the original, bounded, and resumed runs are resolved in `failure-comparison.json`: 25 have matching pinned-base failures; one temporary-directory assertion passes on BASE and passes again on the candidate using a job-owned TMPDIR. Page/build and server assertions also compare reported `actual` values and fixture `issues` lists; only task-owned temporary evidence paths and per-process task IDs are normalized. The matching cases are classified `base/env` under the Mac rule; generated-fixture and pre-existing source-text disagreements are inherited, without a claim that they occur only on this platform.

| Read-only file | Matching failures | Base evidence / cause |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `base-nx86.log`; missing native `prctl` symbol |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | `base-v2-registered.log`; `content/v2/so16/art.json` generator/committed bytes disagree |
| `tests/v2/i1e_activation.test.mjs` | 1 | `base-i1e-registered.log`; `ENOENT` scanning `/proc`; the initial full-file comparison also reproduces the open-handle hang (exit 124) |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | `base-v2-registered.log`; Linux `/proc`/subreaper supervisor required; mutation checks pass |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | `base-v2-registered.log`; same committed `content/v2/so16/art.json` mismatch |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | `base-v2-registered.log`; startup cannot be held on the Linux-only supervisor path |
| `tests/pages/build_pages.test.mjs` | 2 | `base-pages.log`; complete source-context refusal lists match exactly |
| `tests/pages/glb_parts.test.mjs` | 1 | `base-pages.log`; identical source-context refusal list |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | `base-pages.log`, `base-nx83-complete.log`; identical fixture observation/cleanup errors; the long case was rerun without the shorter default timeout |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | `base-nx131.log`; the same inherited i18n baseline disagreement |
| `server/test/i1a_economy.test.js` | 1 | `base-server-lifecycle.log`; unavailable `/work/i1a-restart-*` fixture directory |
| `server/test/i1e_internal.test.js` | 1 | `base-server-lifecycle.log`; unavailable `/proc/self/task/<tid>/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | `base-nx140.log`; same handler-observer assertions and child RSS ceiling outcome |

Root NX86 uses `--import ./tests/net/register.mjs --test --test-concurrency=1`. Final v2 comparisons use that same registration hook, matching the actual selector: G16a/NX07/NX46/NX75 are recorded together in `base-v2-registered.log` (600-second outer deadline, 120-second default test timeout), and the I1e case in `base-i1e-registered.log` (300 seconds, exact test-name filter and owned-fixture cleanup). Earlier individual v2 runs are retained as supporting evidence; the final case comparison uses the registered runs. The page files use a 1,200-second outer deadline, with the long NX83 case repeated alone under 600 seconds; i18n uses 300 seconds. The detached checkout reuses existing `server/node_modules` and `tools/qa/node_modules` via symlinks; nothing was installed. An initial NX07 base run lacked those links; `base-nx07-initial.log` is not used for the comparison.

The additional NX106 catalog assertion compared a shared temporary-directory listing while other catalog fixtures were active. It passes on BASE (`base-pages.log`) and on the candidate with `env TMPDIR="$OUT/nx106-current-tmp" node --test --test-name-pattern '^NX106 catalog batches' tests/pages/build_pages.test.mjs`: 1 pass / 0 fail / 0 skipped (`current-nx106-isolated.log`). No production or test assertion changed for this rerun.

The already-failed I1e fixture's idle process trees were verified by their exact self-made script, parentage, and job checkout directories, then stopped so both selectors could continue. `i1e-fixture-cleanup.jsonl` records those owned PIDs/groups; no test assertion was bypassed and no unrelated process was signalled. No read-only test or unrelated implementation is changed to address these failures.

The server failure files were compared from the detached base's `server/` directory using the same default 1-file concurrency, 120-second default test deadline, and preinstalled dependencies; outer deadlines were 600 seconds. All selected groups and required comparisons are complete. Final cleanup and commit evidence are retained under OUT.

No push, deploy, release, dependency installation, real GPU operation, credentials access, or child agents. Commit is restricted to the current `mac/NX286` branch and the three WRITE_SET files, with the requested Vietnamese subject and author trailer. Final completion review is saved separately as `OUT/self_review.md`.

## NX286 (2026-11-12)

Measure real property access, including enumerable spread reads, rather than counting a specific loop or `map` spelling. A spatial grid may change encounter order: retain original bank indices and use them for distance ties before greedy spacing. Exact parity includes signed-zero matrix bytes, inactive matrix slots, counts, and publication timing. A parented camera's computed world position should feed the independent oracle so round-trip coordinate arithmetic is shared with the actual camera, while selection remains independent.

STATUS: GO
