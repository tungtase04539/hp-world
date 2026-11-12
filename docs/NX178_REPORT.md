# NX178 — PFT-3: TIER 1 class A

2026-11-12. Source SHA **`00bf35ed2dd6d09438aed96dae436b3d3f5ff14f`**; dispatch/base **`4c58e16e17da549110219462b060181ced63661f`**; branch `mac/NX178`. Every base comparison uses that pinned SHA, never the stale local `noibo` ref.

ASSETS_SHA **`0120be106238e95d8db230ce960061a1defa15ec`** exists locally and is an ancestor of `assets-storage` (also its current tip). `assets/` and `assets_lite/` were exported once into `$OUT/assets_root`, without fetching. No attachments, installations, downloads, child agents, push, deploy or release.

`OUT=/Users/macstudio/hp-world-work/jobs-out/NX178`. Evidence paths below are relative to OUT. The OUT report is identical to this file. `source_frozen.json` seals runtime/test hashes; both final censuses, the identity page and all final build boots match the final runtime bytes.

**Result:** A replaces **3 Lambert meshes with 1**, saves two calls where visible and adds **51,084 geometry bytes**, retaining source buffers. All **39 day + 8 night** in-page views are exact. Outer-clock diet CPU is **7.500 ms / 6.340%** of base freeze. Cross-boot median/p90 call ratios **1.00000 / 0.98810 miss 0.70 / 0.75**. Those misses are reported and non-gating under this task. The public flag remains OFF and A stays QA-only.

All deliverable gates pass. All 416 selected files are covered with `full=false`; 42 inherited failures in 16 unchanged files reproduce on the pinned base (`base/env`), with no final-only failure. The two original bounded selector commands expired; the remaining server group was recovered with the unchanged original runner, as detailed below. Final self-review is recorded in `$OUT/self_review.md`.

## Implementation

`blockerCensus(scene, ctx)` uses the builder's first exclusion and material type. It reports mesh counts and structural call estimates before camera/frustum culling; arrays count active material groups, empty instances/hidden objects contribute zero. Planning adds singleton/no-strict-saving reasons. Census data is exposed only for the explicit QA A build through detached `dietStats()` / `__hp.diet` snapshots.

Only T1 lifts the Lambert refusal. Every candidate still passes `exclusion()`, same-material INSTANCE, cast/receive/frustum/attribute signatures and cell/landmark keys. `legacyCandidate()` retains the contractual Lambert refusal for other tiers. Unknown mesh/ancestor metadata, scene owners, `lm_*` ancestors, activities, dynamic roots, far-hide handles/tags and no-merge owners remain excluded. Scene-wide data catalogues do not masquerade as owners of every mesh.

Existing `*_x,z` meshes, including `mrg*`, belong to `main.enableNearView`; their exact handles are retained. A new Lambert output ends in `_static`, preventing a later view-mode change from registering it as a near-cull tile. Unowned `mrg*` names can otherwise pass every filter; there is no name-only bypass. Non-Lambert output naming retains XB13 behavior.

The synchronous hook captures ownership and landmark keys before freeze flattens/prunes ancestry. Browser work waits for world start and the landmark owner's completion promise, then admits only new static unowned `lmp_*` cores. Fade/near/GFX metadata remains excluded. The actual eligible group is Chùa Hàng's `tileEnds`, `ridgeOrnaments` and `templeDetail`, sharing one Lambert material instance.

The builder plans triangle-index partitions and connected source/bucket components before copying attributes. Every transaction requires fewer outputs than sources and includes all source fragments. World-space positions, inverse-transpose normals, tangents/custom typed attributes and negative-determinant winding are preserved. Replacement transforms account for the scene transform; material identity and shadow/cull flags remain intact. Owners/visibility are rechecked at publication. Only new scratch/output geometry is disposed; shared source buffers are never disposed.

Browser work uses `requestIdleCallback` with a 100 ms timeout, a 3 ms budget and chunked partitions/transforms/copies/bounds; `setTimeout` is the fallback. Publication is atomic between yields. Deterministic private entropy is restored after every generator step, including failure. CPU fixtures retain synchronous compatibility unless they inject a scheduler.

`__hp.dietQA.swap(on)` hides outputs and reattaches/re-shows original sources, or reverses visibility. It is QA/flag/class gated when exposed AND called, rejects pending/failed builds and never disposes/clones source buffers. Flag-off/public/default-class builds expose no swap.

`flag.js`, `world.js`, `shadow.js`, QA tools, Gate B and generated files keep their bytes. Default class selection stays empty. Only T1 changes Lambert admission/late-core discovery; other tiers retain Lambert refusal. No new T2/T3/T2M activation or shadow rule is introduced; existing T2M tests pass.

## T1 first-blocker census

Population: freeze-time mesh handles plus completed static late landmark cores, at planning time. These estimates are not per-view renderer calls. Evidence: final `diet.blockerCensus` in `final_A_t1.json`.

| First blocker | Material type | Meshes | Estimated calls |
|---|---|---:|---:|
| array material | ArrayMaterial | 4 | 24 |
| cell visibility owner | MeshLambertMaterial | 440 | 440 |
| cell visibility owner | MeshPhongMaterial | 101 | 101 |
| dyn ancestor | MeshBasicMaterial | 1 | 1 |
| dyn ancestor | MeshLambertMaterial | 33 | 33 |
| dyn ancestor | MeshStandardMaterial | 4 | 4 |
| eligible | MeshLambertMaterial | 3 | 3 |
| farHide | MeshBasicMaterial | 2 | 1 |
| farHide | MeshLambertMaterial | 104 | 11 |
| hidden | MeshLambertMaterial | 2 | 1 |
| landmark lookup prefix | MeshLambertMaterial | 23 | 15 |
| lookup name | MeshLambertMaterial | 4 | 3 |
| no strict saving | MeshPhongMaterial | 3 | 3 |
| noMerge | MeshLambertMaterial | 56 | 56 |
| object type | MeshBasicMaterial | 11 | 1 |
| object type | MeshLambertMaterial | 67 | 37 |
| onBeforeCompile | MeshLambertMaterial | 13 | 13 |
| renderOrder | MeshLambertMaterial | 1 | 1 |
| single-in-bucket | MeshBasicMaterial | 1 | 1 |
| single-in-bucket | MeshLambertMaterial | 130 | 130 |
| single-in-bucket | MeshPhongMaterial | 2 | 2 |
| transparent | MeshLambertMaterial | 23 | 23 |
| userData owner | ArrayMaterial | 12 | 72 |
| userData owner | MeshLambertMaterial | 58 | 58 |

139 candidates; 85 components rejected without strict savings; 3 cores → 1 output. The 440 Lambert cell-owner meshes explain why lifting the type check alone cannot produce a broad safe reduction. Material identity and ownership are not weakened to reach targets.

## A2 — counts and identity

Every final render records TIER **1** and `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Native browsers run serially under `tools/qa/gpulock.mjs`, with `gpuChromeArgs()` and Metal.

Unchanged `openBox` hardcodes SwiftShader. OUT-only `metal_pw.mjs` imports the runner's preinstalled Playwright and replaces launch flags with Metal plus `gpuChromeArgs()`. `browser_launches.jsonl` records flags; helpers assert the actual renderer. The tool's hardcoded SwiftShader note is not used as a GPU assertion. The initial unchanged count-only run took about 147 s (`initial_off_t1_swiftshader.json`); it is not a GPU result. Native runs fit without `--limit`: all 39 D13 views are retained.

| Cross-boot T1 D13 | Flag off | Forced A | Ratio | Target | Result |
|---|---:|---:|---:|---:|---|
| Main median calls | 354 | 354 | 1.00000 | 0.70 | MISS, non-gating |
| Main p90 calls | 756 | 747 | 0.98810 | 0.75 | MISS, non-gating |

`final_off_t1.json` / `final_A_t1.json` complete 39/39 views, with no page errors or missing assets. All A rows have completed 3→1 replacement; off rows have no diet state. `ratios.json` also retains worst main ratio **1.08725** (`street_extra_1`), maximum cross-boot program difference **+98**, and maximum geometry inventory difference **27,562,101 B**. These exceed the isolated two-call / 51,084-byte change and cannot be assigned to A. Only same-page A2b isolates it. The ratio comparison has `images=0`; its default image booleans are not identity evidence. No cross-boot pixel or noise-floor claim is made.

Strict identity uses one frozen page and unchanged `deltaE2000` / `imageMetrics` from `diet_compare.mjs`, including its 2.0425 reference check. Day: 10:00, all D13; night: 21:00, first eight D13. Existing census setup pauses RAF, freezes gameplay/time, disables traffic/wind, hides the player and pins quality; HUD/coach/CSS motion are hidden. Exactly two source renders settle render-owned state per view. Off/on/off captures then execute synchronously in ONE JS task with fixed `performance.now` and `Date.now`, without a simulation step/event-loop turn/publication between states. Rendered-canvas PNGs, main counters and complete program-key sets are recorded. T1 naturally has shadows disabled (`main.js`: `WEAK_GPU = TIER <= 1` and `shadowMap.enabled = !WEAK_GPU && GRAPHICS.shadows`); capture preserves that T1 configuration.

| T1 / native Metal | Views | Off/on exact | Off/off exact | Max ΔE00 | >4-pixel clusters | Triangles/programs |
|---|---:|---:|---:|---:|---:|---|
| Day | 39 | 39/39 | 39/39 | 0 | 0 | identical in every view |
| Night | 8 | 8/8 | 8/8 | 0 | 0 | identical in every view |

**Every >4-pixel cluster: `[]`. Changed pixels: zero.** No view increases main calls; 15/47 save two calls, summed savings 30. `swap_identity.json`, `swap_identity.log`, and 141 PNGs in `identity/` retain every pair/count. One rendered image was inspected to confirm a populated scene.

The cold diagnostic already had 47/47 exact pixels but showed a four-triangle first-render settling effect also present in the source/source repeat (`swap_identity_cold.json`). The final protocol adds two FIXED source warmups, without changing thresholds or retrying individual failed views. Earlier probes/censuses remain under `pre_final/`, `pre_name_fix/` and named calibration files.

## A3 — cold-inclusive native build cost

One OUT-only `build_cost.mjs` runs three base and three final boots under the GPU lease. Throw-away source copies retain the literal hook and add outer clocks around the hook, whole freeze and idle callbacks. Production worktree files stay unchanged. Cold-call/callback compilation is included; external idle counts equal diet slice counts. Raw values/source hashes: `build_cost.json`.

Every row is **TIER 1 / Metal / Apple M5 Ultra**. Times are main-thread CPU milliseconds, not GPU execution time or FPS.

| Tree / boot | Whole freeze | Outer diet hook | Outer idle callbacks | Diet CPU total |
|---|---:|---:|---:|---:|
| Base 1 | 118.300 | 0 | 0 | 0 |
| Base 2 | 122.400 | 0 | 0 | 0 |
| Base 3 | 114.600 | 0 | 0 | 0 |
| Final 1 | 118.900 | 1.600 | 3.000 + 2.900 | 7.500 |
| Final 2 | 114.800 | 1.400 | 2.600 + 2.800 | 6.800 |
| Final 3 | 126.100 | 2.500 | 3.200 + 0.600 + 2.500 | 8.800 |

| Median-based gate | Measured | Budget | Result |
|---|---:|---:|---|
| Base exact freeze | 118.300 ms | denominator | recorded |
| Final exact freeze | 118.900 ms | recorded | +0.600 ms |
| Synchronous hook / base freeze | 1.600 ms / 1.352% | ≤8% | PASS |
| ALL diet CPU / base freeze | 7.500 ms / 6.340% | ≤8% = 9.464 ms | PASS |
| Whole final freeze + idle | 124.800 ms / +5.495% over base | ≤8% overhead | PASS |
| Largest outer idle callback | 3.200 ms | bounded work | PASS |

All three final boots replace three meshes. Internal `diet.buildMs` median is 7.100 ms; the stricter 7.500 ms outer measurement gates acceptance. Base boot-profile freeze median is 126 ms; the smaller exact 118.300 ms span is the denominator. Earlier internal-clock calibrations and two failed timer-routing setup attempts remain in OUT; missing timers are not passing samples. All final medians use all three boots, including their variation.

## A1, A4 — regression and flag-off safety

The fixture was written FIRST and replayed against pristine pinned source with the repo Three.js loader. `base-red.tap` reaches **`expected T1 replacements > 0, got 0`**, not a setup error/timeout/skip: 9 tests, 2 pass / 7 fail, 0 skips/cancellations, expected exit 1. Final A1: **57/57 pass**, no skips/cancellations, exit 0: all 48 existing diet tests plus 9 new cases.

Coverage includes independent built-in world-space position/normal references, mirrored winding, shared-buffer lifetime, negative-scale dynamic owners, scene catalogues/owners, tile owners and future name safety, idle atomicity, completion promises, pre-flatten ancestry, late cores, fallback scheduling, asynchronous failure, deterministic UUIDs/geometry across budgets/interleaved caller entropy, default/public/flag-off behavior, call-time swap gating, and every Provides regex/behavior.

The guarded world hook and `flag.js` are byte-identical. Modules add no import-time randomness, DOM work, scheduling, traversal or rendering. Default/public calls select no class and queue no work; the off census has no diet state. Diagnostics use temporary local servers, T1 and `gfx2=0`.

| Flag-off check | Pinned base | Final | Comparison |
|---|---|---|---|
| `tools/diag.mjs`, local server | exit 0, `OK` | exit 0, `OK` | exact problem blocks; timing lines excluded |
| `tools/waterbfs.mjs` | exit 0, 5 reachable | exit 0, 5 reachable | byte-identical logs |

Evidence: `base-red.tap`, `final-A1.tap`, `final-exact-A1.log`, `diag_pair.json`, `base-diag.log`, `final-diag.log`, `base-waterbfs.log`, `final-waterbfs.log`. Retained debug artifacts are under OUT.

Selector: **416 / 1,413 selected, `full=false`**, pinned to dispatch (`selection.json`). No full suite is run. CPU controls reproduce **25 identical inherited failures across seven unchanged files**, with no final-only failure (`cpu_parity.json`). Comparison normalizes repository roots, ephemeral ports/PIDs and the NX08 temp-directory nonce, preserving assertion names, error types and causes. Raw TAP remains available.

| CPU `base/env` file | Matching failures | Cause on both trees |
|---|---:|---|
| `tests/e10_hermetic_census.test.mjs` | 1 | unchanged `tests/npc5/nk1b.test.mjs` host path lacks an environment declaration |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | macOS `prctl` symbol unavailable |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | macOS `prctl` symbol unavailable |
| `tests/v2/i1e_activation.test.mjs` | 1 | `ENOENT: scandir '/proc'` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | supervisor explicitly requires Linux `/proc` / `prctl` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | same Linux-only supervisor requirement |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | shared NX08 fixture startup exits 1 on both trees |

An initial base-only PGlite import setup error was corrected by linking the same existing preinstalled dependencies into the detached base worktree and rerunning the full NX07 file (`base_dependency_links.json`, `nx07_parity.json`); no package was installed/downloaded. That setup failure is not counted as a matching failure.

The first 2,400 s selector run expired as the pages group began, without a closing summary (`selector_initial_timeout.log`, exit 124). Its already-failed I1e fixture retained two interval descendants because `/proc` collection throws on Darwin. Only those command/ancestry-verified fixture processes were reaped; the failed assertion stayed recorded (`selector_hang_cleanup.json`). The second exact-argument run also reached its 2,400 s bound, during the server group (`selector.log`, `selector_run.json`, exit 124). The retry reserved five seconds for owned-process cleanup. An OUT-only reaper cleaned only the known I1e interval fixture after its declared 20 s timeout (25 s discovery grace). Assertions, test files and test timeouts were unchanged.

The retry fully completed root, v2, pages and other: **210 files**. The remaining **206 server files** were then run with the primer's unmodified exported `runTests`, preserving its original selection, preload, grouping, concurrency and serial rules. No tests were skipped to fit the bound. This is recovery of a bounded command, not a claim that the original full CLI completed. `coverage_audit.json` proves the disjoint union covers **416/416 selected files**, with no extra or missing file and `full=false`. `selected_audit.json` joins every observed failing file to its base/final control. No all-416 `TEST_SELECT` summary or admission marker is synthesized.

| Completed group | Files | Pass | Fail (base/env) | Skip |
|---|---:|---:|---:|---:|
| root+net (register) | 45 | 430 | 11 | 3 |
| v2 | 136 | 2155 | 19 | 2 |
| pages+wave7+mapdata | 6 | 89 | 6 | 0 |
| other | 23 | 327 | 0 | 8 |
| server recovery (original runner) | 206 | 1619 | 6 | 4 |

The 17 skips above belong to unchanged selected tests; A1 has zero skips. Additional controls reproduce the remaining inherited failures:

| `base/env` file | Matching failures | Cause on both trees |
|---|---:|---|
| `tests/gfx_xb2c_health.test.mjs` | 1 | stock SwiftShader T3 kits-ready wait expires at 900000 ms, tool line 136; optional model 404s; both T1 loads pass |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 4 | three flag-off icon-bound DOM parity assertions after cups CSS, plus their parent; complete HTML/DOM failure blocks match |
| `tests/pages/build_pages.test.mjs` | 2 | existing source-context refusals, including the guarded deploy fixture's expected exit mismatch |
| `tests/pages/glb_parts.test.mjs` | 1 | same inherited source-context refusal array |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | Linux `/proc` process/liveness inspection unavailable; append barrier/helper/interruption assertions |
| `server/test/i1a_economy.test.js` | 1 | missing Linux fixture parent `/work` |
| `server/test/i1e_internal.test.js` | 1 | missing `/proc/self/task/<pid>/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | `child-rss-ceiling` at `resource-baseline`; negative-control replay verification also false |
| `server/test/nx91_lifecycle.test.js` | 1 | stale provider expectation: actual also includes photo, repair and tour |

Total: **42 matching inherited failures in 16 files; zero final-only failures**. `pages_parity.json` compares COMPLETE TAP failure blocks and the complete source-context arrays. `server_parity.json` compares complete stack/actual/expected and NX140 child JSON. Normalization removes only repository roots, elapsed durations, fixture PIDs/nonces and the timing-bearing NX83 child-TAP hash. `browser_parity.json` compares complete DOM TAP blocks and the health report's causal fields (timeout/site, T1 pass/readiness/renderer, worker/cache/upload errors and page-error categories), retaining the full raw timing/population-rich TAP. No assertion or threshold is changed. Software health controls make no GPU-performance claim.

The first DOM pair failed at different viewports (base: 3 leaf failures; final: 1), so the initial strict comparison did not pass (`browser_parity_initial.json`). A predeclared fixed **eight additional base/final pairs**, with the complete unchanged test and original assertions/timeouts, retained every run. Across nine boots per tree, both trees produced **15 leaf failures**; every final COMPLETE HTML/measurement failure block has an identical base counterpart, and all four viewport cases occur on base. Every changed-field diff from the original selected three leaf failures also matches base exactly. Parent `subtestsFailed` counts derive from the varying failed children. This is baseline variability, not a passing rerun selected after a failure. `g17_repeat.json`, `g17_variants.json` and every raw run remain available.

Literal `TEST_SELECT` line from the ORIGINAL exported runner's **206-file server recovery**, not an all-416 CLI summary:

```text
TEST_SELECT pass=1619 fail=6 files=206 ms=1478334 skip=4
```

## Commands and exits

All long commands use requested `dl` from `env.sh`, with `set -o pipefail`. Native commands use `PW_PATH=$OUT/metal_pw.mjs` and the GPU lease. Selector uses the runner's original Playwright.

| Command | Exit / evidence |
|---|---|
| `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_nx178_diet_t1_*.test.mjs tests/gfx_diet_flag.test.mjs tests/gfx_diet_hooks.test.mjs tests/gfx_diet_instances.test.mjs tests/gfx_diet_merge.test.mjs` | 0; `final-exact-A1.log`; TAP replay `final-A1.tap` |
| New-test file on pinned base, same loader + `--test-reporter=tap` | 1 expected; `base-red.tap` |
| `dl 3000 node tools/qa/gpulock.mjs run -- node tools/qa/gfx/diet_census.mjs --root "$PWD" --tier 1 --views d13 --out "$OUT/final_off_t1.json"` | 0 |
| Same census, `--extra "&gfx2=diet&dietOnly=A" --out "$OUT/final_A_t1.json"` | 0 |
| `dl 300 node tools/qa/gfx/diet_compare.mjs --a "$OUT/final_off_t1.json" --b "$OUT/final_A_t1.json" --out "$OUT/ratios.json"` | 0; counts only |
| `dl 3000 node tools/qa/gpulock.mjs run -- node "$OUT/swap_identity.mjs"` | 0; 47 exact views |
| `dl 1800 node tools/qa/gpulock.mjs run -- node "$OUT/build_cost.mjs"` | 0; 3 base + 3 final boots |
| `dl 2400 node tools/qa/gpulock.mjs run -- node "$OUT/diag_pair.mjs"` | 0; each `node tools/diag.mjs --port <local-port> --quality lite` has a 900 s timeout; child exits 0 / 0 |
| `dl 900 node tools/waterbfs.mjs`, base/final | 0 / 0; retained debug output directed to OUT |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache` | 0; `full=false` |
| `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache` | 124 twice; `selector_initial_timeout.log`, `selector.log`; recovered coverage below |
| `dl 2200 node "$OUT/recover_server.mjs"` (original primer `runTests`) | 1; inherited server failures; `server_recovery.log` / `.json` |
| `NX178_REPLAY_FILES="$OUT/browser_failures.json" NX178_REPLAY_PREFIX=browser_replay dl 2600 node "$OUT/replay_selected_failures.mjs"` | helper exit 1; T3 cause identical, DOM viewports vary; fixed controls below; `browser_parity.json` |
| Same replay helper, pages list / `dl 1500`, I1a / `dl 180`, other server / `dl 600`, NX91 / `dl 300` | complete base/final, child exits 1/1; simple pages/other-server comparators exit 1 on volatile fields, full TAP audits exit 0; `pages_parity.json`, `server_parity.json` |
| `dl 60 node "$OUT/coverage_audit.mjs"`; `dl 60 node "$OUT/selected_audit.mjs"` | 0 / 0; 416 selected files, all failures controlled |
| `dl 60 node "$OUT/measurement_audit.mjs"` | 0; final hashes, native GPU, pixels, CPU budget, flag-off diagnostics |
| `dl 60 node "$OUT/static_gates.mjs"` | 0; scope, read-only hashes, Requires/Provides |
| `dl 300 node tools/ci_brand_grep.mjs --json > "$OUT/brand.json"` | 0; no changed-file hit; `brand.json` |

The fixed DOM control command is `dl 600 node "$OUT/g17_repeat.mjs"` (exit 0, all eight pairs completed); `dl 60 node "$OUT/g17_variants.mjs"` and `dl 60 node "$OUT/browser_parity.mjs"` both exit 0. Raw initial comparator exit 1 is retained.

## Scope and contracts

Delivered files: `index.js`, `classes.js`, `merge.js` in `js/gfx/diet/`, new `tests/gfx_nx178_diet_t1_merge.test.mjs`, and this report. `flag.js` stays byte-identical. `scope_stat.txt` records `git diff --stat "$BASE"` plus untracked write-set files; `static_gates.json` records source/read-only hashes. `world.js`, `shadow.js`, QA tools, Gate B and generated files have no diff. Brands have no hit in a changed file.

| Provides | Regex | Behavior |
|---|---|---|
| `classes.js :: export function blockerCensus\b` | PASS | first-blocker/material counts, no mutation, QA stats |
| `merge.js :: export function mergeClassA\b` | PASS | Lambert replacement, transforms/owners/savings/buffers |
| `index.js :: export function applyDiet\b` | PASS | synchronous signature, idle atomicity, flags/swap/entropy |
| `flag.js :: export function dietOn\b` | PASS | default OFF and exact parser cases |

All 11 source Requires match, including active non-T1 Lambert refusal and unchanged hook literal. `REQUIRES_LOG` is owned by trusted pre-admission checking; `final_gate.log` was not supplied in authorized inputs. No admission/merge marker is synthesized.

Local source commits use Vietnamese messages and `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`, only on `mac/NX178`. The documentation commit completes this local branch; `$OUT/self_review.md` records final HEAD and the mandatory requirement-by-requirement review. Runtime source was sealed at 01:04:52 UTC (T+37 min), before the 03:07:39 UTC feature stop; the job hard stop is 03:47:39 UTC. No push/deploy/release.

## NX178 (2026-11-12)

Append-ready lesson for read-only KNOWLEDGE: tile-looking names are visibility ownership contracts, including `mrg*`; retain those handles and prevent new Lambert outputs from acquiring that owner later. Capture exclusions before flattening; wait for the owner's completion promise before admitting late cores. Plan connected components before buffer copies, require strict savings per atomic publication and retain shared source buffers. Include cold calls/callbacks in CPU timing: here 7.5 ms is 6.34% of a 118.3 ms base freeze. Compare source/published/source in one frozen page: 39 day + 8 night views are exact, while cross-boot call ratios 1.000 / 0.988 miss larger draw-call targets. Keep A QA-only and the public flag default OFF.

STATUS: GO
