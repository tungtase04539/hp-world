# GBRg resource admission diagnostic — 2026-11-12

BASE: `d00553c031b2c0d19d21107dccf67de86ca6781e` (HEAD recorded before edits). Branch: `mac/GBRg`. Final runtime SHA: `aa9e4f299dfe84f7e85a7faf1842b02ddbb6142c`. Final delivery commit is a report-only child; its exact SHA is recorded in [git-state-final.json](/Users/macstudio/hp-world-work/jobs-out/GBRg/git-state-final.json). Evidence root: `/Users/macstudio/hp-world-work/jobs-out/GBRg`. Start: 15:39:06 UTC; no push/deploy/release or child agents.

## Decision (recorded by T+19, before any budget/residency implementation)

Take `OWNER_DECISION`; retain the diagnostic only. The first completed T1 activation snapshot has textureBytes=2059403264 (1964.000 MiB), cpuBackingBytes=2261702992 (2156.928 MiB), shared texture/CPU=834880 (0.796 MiB), L=50331648 (48 MiB). It is the failing permanent visual owner; the sibling can add resources, so this is already a sufficient lower bound on whole-street rejection.

Wires alone retain 48179040 bytes (45.947 MiB), above the 15%-headroom ceiling 42781900.8 bytes (40.8 MiB). Wires + kit + shared CPU retain 50324112 bytes (47.993 MiB), even with **all** lettering, dressing, bikes and decals removed; reaching 40.8 MiB would still require 7542211.2 bytes (7.193 MiB) cut from those other terms. Removing visible content is prohibited. Static wire arrays are still needed for their first GPU upload when activation admission runs; counting them as released at this point would be false. The initial camera is only supplied after visual readiness in the existing index lifecycle; changes there are restricted to diagnostic propagation. A view-aware wire/lettering residency lifecycle needs a separate owner decision.

The measured full T1 CPU inequality needs 2116.924 MiB cut for the margin, of which signs account for 2108.528 MiB. The texture inequality independently fails; changing the CPU budget row alone would not solve all-world lettering. No allowance, count, geometry, atlas, planner, material-library or visible-distance policy is changed.

T2M first stopped earlier at `Sign plan exceeds bounded atlas admission capacity`; a supplemental diagnostic captures resources before that child-construction failure and marks them incomplete. T3 ended at the unchanged 600 s first-settlement waiter while still planning, with 2,238,059 slices and no build. The supplemental T1 run timed out while atlas work was pending, but its final combined pending snapshot also exceeds both inequalities; it is not presented as a completed allocation. Every measurement closed its browser and loopback server. The missing T3 complete snapshot and T2M child failure keep this report PARTIAL.

## Before: measured activation resources

All values below are literal bytes. T1 is the complete **failing permanent owner** at the original budget throw, not a sum with its timed sibling. T2M is a **partial** snapshot before lettering construction succeeds; its fits=true describes only that incomplete resident set. T3 never reached a visual owner. Missing terms are not reported as zero.

| Profile / snapshot | L | textureBytes | sharedTextureBytes | cpuBackingBytes | sharedCpuBackingBytes | Texture margin bytes / % L | CPU margin bytes / % L | fits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| T3 / planning timeout | 402653184 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| T2M / partial child failure | 100663296 | 0 | 1007616 | 96058976 | 1007616 | 99655680 / 98.999023% | 3596704 / 3.573004% | true |
| T1 / complete failing owner | 50331648 | 2059403264 | 834880 | 2261702992 | 834880 | -2009906496 / -3993.325424% | -2212206224 / -4395.258872% | false |

| Profile | Kit geometry | Wire geometry | Dressing geometry | Sign geometry / source buffers / pages | Sign textures / CPU atlas | Bike GPU / CPU / geometry | Decal geometry |
| --- | ---: | ---: | ---: | --- | --- | --- | ---: |
| T3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| T2M | 1310192 | 82217616 | 12531168 | 0 / 0 / 0 | 0 / 0 | 0 / 0 / 0 | 0 |
| T1 | 1310192 | 48179040 | 1261728 | 6044544 / 5540832 / 1964 | 2059403264 / 2199366656 | 0 / 0 / 0 | 0 |

T2M sign/bike/decal zeros are the actual pre-child-failure resident set, not the eventual plan requirements. T1 zero bikes/decals belong to the permanent partition; descriptors still have nonzero whole-plan counts. Dressing material batches and wire cells are retained verbatim in each JSON owner.batches array, with attribute/index/instanceMatrix bytes.

| Profile | Whole-plan pass counts 1…8 | Failure |
| --- | --- | --- |
| T3 | `{"1":3068,"2":31956,"3":0,"4":0,"5":0,"6":0,"7":0,"8":0}` | `Street settlement timeout while planning` |
| T2M | `{"1":3068,"2":23570,"3":7155,"4":1971,"5":21,"6":17,"7":372,"8":4320}` | `Sign plan exceeds bounded atlas admission capacity` |
| T1 | `{"1":3068,"2":17181,"3":7155,"4":1781,"5":21,"6":17,"7":320,"8":3216}` | `Street dressing resident resources exceed whole-profile budget` |

T3 counts 3–8 are not published before the plan completes; zero here is not a claim that T3 contains no dressing.

| Profile | Top keyed shared pools: allocated / CPU retained bytes | Shared batch parameter bytes |
| --- | --- | ---: |
| T3 | UNMEASURED | UNMEASURED |
| T2M | albedo:256x256: 12544 / 12544; decal:albedoA:256x256: 11520 / 11520; albedo:512x512: 5632 / 5632; nrao:albedo:256x256: 4096 / 4096; albedoA:256x256: 4096 / 4096 | 954112 |
| T1 | albedo:256x256: 14080 / 14080; decal:albedoA:128x128: 11520 / 11520; albedo:128x128: 4864 / 4864; nrao:albedo:256x256: 4608 / 4608; albedoA:128x128: 4096 / 4096 | 785472 |

Every captured pool is owned by the shared material library; these totals include non-street pools and batch tables, not a street-only allocation. Observed T1/T2M pools are RGBA32 token fallbacks. Attribute/canvas/source bytes are CPU-side and renderer-independent for the same plan and allocation policy. Shared pool format/capability selection can differ between renderers, so no unmeasured native pool equivalence is claimed.

## Diagnostic

Both original resident-budget errors keep their exact text and carry detached resources before cleanup. Resources include every original counter, per-owner geometry (dressing by material batch), sign pages/canvas/source buffers, bike GPU/CPU/geometry, decals, complete shared-library stats and keyed pools, L, both margins and exact excesses. An earlier construction error also retains a snapshot with `complete:false`. Pending resource owners are visible through frameStats for diagnosis. Settlement rejections preserve the snapshot.

## Harness provenance

Original GBRe harness SHA-256: `7d07fbb6e79e3e9b5d1010621357b3936792fa97137801bf10e58f187a13ee06`, verified before copying. The native derivative changes only the two paths and adds missing resources to the three captured frameStats records. Exact diff:

```diff
--- GBRe/live_gbre.mjs
+++ GBRg/live_gbrg.mjs
@@ -8,2 +8,2 @@
-const root='/Users/macstudio/hp-world-work/macq/wt/GBRe';
-const out='/Users/macstudio/hp-world-work/jobs-out/GBRe';
+const root='/Users/macstudio/hp-world-work/macq/wt/GBRg';
+const out='/Users/macstudio/hp-world-work/jobs-out/GBRg';
@@ -26 +26 @@
-  lastPlanMs:s.lastPlanMs,firstPlanMs:s.firstPlanMs,firstPlanSlices:s.firstPlanSlices,planBusyMs:s.planBusyMs,firstReadyAtMs:s.firstReadyAtMs,planStartedAtMs:s.planStartedAtMs,lastPlanSlices:s.lastPlanSlices,lastPlanYields:s.lastPlanYields,yieldTasks:s.yieldTasks,maxTaskMs:s.maxTaskMs,idleTasks:s.idleTasks,activeTasks:s.activeTasks,inputPendingYields:s.inputPendingYields,refreshCauses:s.refreshCauses,bootFactChanges:s.bootFactChanges,replans:s.replans,builds:s.builds,cancelledPlans:s.cancelledPlans,coalescedRefreshes:s.coalescedRefreshes,failure:s.failure}:null;});
+  lastPlanMs:s.lastPlanMs,firstPlanMs:s.firstPlanMs,firstPlanSlices:s.firstPlanSlices,planBusyMs:s.planBusyMs,firstReadyAtMs:s.firstReadyAtMs,planStartedAtMs:s.planStartedAtMs,lastPlanSlices:s.lastPlanSlices,lastPlanYields:s.lastPlanYields,yieldTasks:s.yieldTasks,maxTaskMs:s.maxTaskMs,idleTasks:s.idleTasks,activeTasks:s.activeTasks,inputPendingYields:s.inputPendingYields,refreshCauses:s.refreshCauses,bootFactChanges:s.bootFactChanges,replans:s.replans,builds:s.builds,cancelledPlans:s.cancelledPlans,coalescedRefreshes:s.coalescedRefreshes,failure:s.failure,resources:s.resources}:null;});
@@ -112 +112 @@
-   needsInitialPlan:s.needsInitialPlan,failure:s.failure};
+   needsInitialPlan:s.needsInitialPlan,failure:s.failure,resources:s.resources};
@@ -143 +143 @@
-  replans:s.replans,builds:s.builds,failure:s.failure,firstReadyAtMs:s.firstReadyAtMs,passCounts:s.passCounts}:null;});}catch{}
+  replans:s.replans,builds:s.builds,failure:s.failure,resources:s.resources,firstReadyAtMs:s.firstReadyAtMs,passCounts:s.passCounts}:null;});}catch{}
```

Measurement derivative: software renderer, 320×180/DPR1, T3 qaTier=3/qaProfile=T3; T2M qaTier=1/qaProfile=T2M; T1 qaTier=1/qaProfile=T1, matching tools/qa/gfx/xb10_probe.mjs. A T3 startup timeout is retained; only the CPU measurement startup wait was extended from 120 s to 600 s. No native attempt has run. A capture edit briefly also touched the inherited checks expression in the first CPU scripts; it was corrected immediately, before any native run. Resource snapshots remain valid independently of those checks. Current harness hashes and all measurement differences will be retained under OUT.

## A1 — diagnostic failing-first regression

`tests/gfx_gbrg_resources.test.mjs` imports the existing XB5b6 renderer/library fixture, XB5b7 recording fixture and XB5b8 input fixture. No existing fixture or test changes. The inline plan has real kit, wire, dressing, signs, bikes and decals. Six cases cover texture-only, CPU-only and combined activation rejection; update rejection after successful readiness; pending/later settlement rejection; and pending resources while font readiness is held.

| Lane | Tests | Pass | Fail | Skip | Evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| Pinned detached base, only new test copied | 6 | 0 | 6 | 0 | a1-base-red.log |
| Final diagnostic | 6 | 6 | 0 | 0 | a1-final.log |

The activation, update and settlement cases confirm the exact original error before asserting the missing snapshot on base. The held-font case fails on the missing pending resource observation. All failures are assertions after successful import/setup. Final checks preserve L and stub numbers, verify category sums, both margins/excesses, immutable captured data and cleanup. The ordinary fixture first activates with resources.fits=true and failure=null before forcing an update failure. **The owner-decision branch does not claim that the original over-budget activation now resolves.** These are diagnostic regressions, not the fit-fix A1 gate.

The detached base is d00553c031b2c0d19d21107dccf67de86ca6781e. Before final cross-subsystem comparisons, its ignored server/node_modules and tools/qa/node_modules links were aligned to the same preinstalled packages as the dispatched worktree; no package files were installed or copied (base-dependency-links.json). Early bare-base results are retained, but affected dependency-using cases are classified only from the aligned replays. It is also used for bounded A2/A4/A5 comparisons and is removed after those comparisons. Final commands are in the command table. Intermediate logs are retained except the early a1-base-red label, whose log was replaced by the authoritative final six-case invocation; do not use that path as an intermediate five-case transcript.

## A2 — existing cases and immutable planner

| Run | Tests | Pass | Fail | Evidence |
| --- | ---: | ---: | ---: | --- |
| Pinned base, exact requested street suite file set | 249 | 248 | 1 | a2-base-street.log |
| Final initial full street subset | 249 | 238 | 11 | a2-final-street.log |
| Base CLI bounded comparison | 23 | 23 | 0 | base-env-street-cli.log |
| Final CLI bounded comparison | 23 | 23 | 0 | a2-final-cli-replay.log |

The initial final run had nine CLI cases fail during fixed-port 18270 contention, including downstream missing rows. Both bounded CLI replays pass all 23 cases; no port was freed or foreign process signaled. Casewise comparison after that replay leaves one inherited failure and **one new immutable-renderer pin failure**. Exact names and initial/resolved error details are retained in a2-comparison.json.

- Base/env: `immutable authored provenance, pass1/2 bytes, source words and no caller mutation` retains the same unchanged wires.js hash mismatch on both trees.
- New, unresolved: `dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile` at tests/gfx_xb5b8_contract.test.mjs pins the whole render.js content. Base passes; the required diagnostic changes its SHA. Expected normalized hash is 03d2435095b12562687c717418a29df8cdb7352eaf32c7ba964ae5352ba90a44; the final diagnostic gets 2d8c3a229490ac130ca20851b2cdc1566f243c67406b2576c892f9f92e5fba47. Existing tests/fixtures are read-only, so no pin/scanner exception is inserted. A2 zero-new-failures is not met.

Both required sync T1 oracle commands exit 0 and emit **86,799,029 bytes**, SHA-256 **67b3b8968af3db0ca02ae72a7685452bea90900524f7ed2b35d8fd6cd0fa1213**. Evidence: oracle-base-T1.json and oracle-final-T1.json, a2-comparison.json. This is the specified topology oracle, not a claim that its reduced world inputs equal a browser cold plan. place.js blob remains 999995dda7bf51ed88203227cf298920986b0de3 and every planner module is unchanged.

## A3 — after / native lane

No budget or residency implementation was made. The additional CPU runs diagnose the same allocation path, with no increased allowance:

| Profile | Diagnostic repeat | Texture / CPU headroom | Final fit gate |
| --- | --- | --- | --- |
| T3 | Startup-wait extension reaches planning; first-settlement waiter times out before any build | UNMEASURED | Not established |
| T2M | Complete plan, then bounded-atlas child construction fails; partial snapshot in before table | 98.999% / 3.573% only for the incomplete resident set | Not established; below 15% even before lettering |
| T1 | Original full failing-owner snapshot in before table; supplemental run times out with pending atlas resources also over budget | Original full owner: -3993.325% / -4395.259% | Fail |

The native Metal A3 run was **not attempted**, as specified by the diagnostic-only owner-decision branch. No GPU lease was held for the CPU measurements or software diag. No native attempt/retry, performance claim, GPU budget certificate or first-ready certificate is made.

| Required live item | Result |
| --- | --- |
| Native renderer / tier / GPU | UNMEASURED; no native launch |
| firstReadyAtMs from navigation ≤300000 | UNMEASURED |
| strict settlement from navigation ≤330000 | UNMEASURED |
| Plan wall / busy | UNMEASURED |
| Replans / coalesced / cancelled / builds | UNMEASURED |
| Pass counts 3–8 | UNMEASURED |
| failure=null; resources.fits and ≥15% both margins | Not established |
| Native page errors / console / HTTP errors | UNMEASURED |
| Planning idle frame p95 / ACTIVE p95 | UNMEASURED |
| 30 s after strict settlement p95 | UNMEASURED |
| maxTaskMs | UNMEASURED |

Prepared native harness: live_gbrg.mjs. CPU launch renderer strings, tier/profile pins, all pass counts, planning counters and cleanup flags remain in each live_gbre.json. CPU runs retain local HTTP/console 404s in local-asset-errors.json. Those are diagnostic records, not a replacement for the native gate. Failed runs did not extract the rAF buffer, so no post-settlement or native p95 is inferred.

## A4 — selector

Original required CLI: **exit 124 at its 2700 s limit; no TEST_SELECT footer**. Its first four groups finished: 262 files, 3788 pass / 36 fail / 13 skip. Paired failures across the completed groups and server completion: 40 base/env, 1 new, 0 unconfirmed.

Exact original 228-file server group completion, through the unchanged selector runTests export and unchanged default concurrency:

`TEST_SELECT pass=1861 fail=5 files=228 ms=2314786 skip=4`

Casewise completed selected set (derived, **not a fabricated TEST_SELECT footer**): 490 unique files, pass=5649, fail=41, skip=17. The original partial server prefix is excluded from these counts; its full completion replaces that group.

This completion uses saved selection.json, asserts the pinned base and 228 server files, preserves loadSerial/default concurrency=1, and changes no test, fixture or tool. selected-server-files.json records the exact file list; no additional test was selected and no full suite was run. The complementary run is not presented as a successful original bounded CLI invocation.

| Classification | Exact test name | File | Base evidence |
| --- | --- | --- | --- |
| base/env | FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | tests/fix2fu_watchdog.test.mjs | base-env-watchdog-compare.log |
| base/env | FIX2FU idle watchdog also kills owned descendants with separate process groups | tests/fix2fu_watchdog.test.mjs | base-env-watchdog-compare.log |
| base/env | FIX2FU watchdog preserves the probe exit and summary on normal completion | tests/fix2fu_watchdog.test.mjs | base-env-watchdog-compare.log |
| base/env | immutable authored provenance, pass1/2 bytes, source words and no caller mutation | tests/gfx_xb5b5_contract.test.mjs | a2-base-street.log |
| new | dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile | tests/gfx_xb5b8_contract.test.mjs | a2-base-street.log: exact case passes; a2-final-street.log: render.js hash mismatch |
| base/env | XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | tests/gfx_xb5bsl_slices.test.mjs | base-root-events.jsonl |
| base/env | NX86 actual original consumer passes inside a three-slot outer environment | tests/nx86_mackit_negative_fixture.test.mjs | base-root-events.jsonl |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | tests/nx86_mackit_negative_fixture.test.mjs | base-root-events.jsonl |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | tests/nx86_mackit_negative_fixture.test.mjs | base-root-events.jsonl |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | tests/nx86_mackit_negative_fixture.test.mjs | base-root-events.jsonl |
| base/env | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | tests/v2/g16a_ingestion.test.mjs | base-v2-aligned-events.jsonl |
| base/env | 390 px day | tests/v2/g17b_cups_tab_dom.test.mjs | base-v2-aligned-events.jsonl |
| base/env | I1e smoke timeout cleans a real detached grandchild before returning | tests/v2/i1e_activation.test.mjs | base-i1e-events.jsonl |
| base/env | NX07 migration scope: migration 220 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX07 migration scope: G9r migration 240 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | tests/v2/nx46_so_release_metadata.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 runChild timeout reaps a TERM-resistant detached descendant | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 real authority setup fault is asserted and all owned disposers run | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 real authority dispose fault is asserted and all owned disposers run | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 runChild cancellation awaits the resistant detached descendant without timing out | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | NX76 runChild spawn error is bounded and leaves the borrowed owner available | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-v2-aligned-events.jsonl |
| base/env | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | tests/pages/build_pages.test.mjs | base-pages-aligned-events.jsonl |
| base/env | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | tests/pages/build_pages.test.mjs | base-pages-aligned-events.jsonl |
| base/env | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | tests/pages/glb_parts.test.mjs | base-pages-aligned-events.jsonl |
| base/env | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | tests/pages/nx83_release_fixture_lifetime.test.mjs | base-pages-aligned-events.jsonl |
| base/env | NX83 independent real build outputs clean success, refusal and error siblings | tests/pages/nx83_release_fixture_lifetime.test.mjs | base-pages-aligned-events.jsonl |
| base/env | NX83 interruption fails the owned child and reaps descendants before scratch deletion | tests/pages/nx83_release_fixture_lifetime.test.mjs | base-pages-aligned-events.jsonl |
| base/env | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | tests/i18n/nx131_js_scan.test.mjs | base-i18n-events.jsonl |
| base/env | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | server/test/i1a_economy.test.js | base-server-aligned-events.jsonl |
| base/env | I1e rejected options and startup timeout leave no generated fixture or child | server/test/i1e_internal.test.js | base-server-aligned-events.jsonl |
| base/env | NX140 observes a swallowed synchronous handler throw | server/test/nx140_gateway_seq_fuzz.test.js | base-server-aligned-events.jsonl |
| base/env | NX140 observes an asynchronous handler rejection | server/test/nx140_gateway_seq_fuzz.test.js | base-server-aligned-events.jsonl |
| base/env | NX140 seeded valid sequences preserve policies, canary and cleaned memory | server/test/nx140_gateway_seq_fuzz.test.js | base-server-aligned-events.jsonl |
| base/env | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | tests/v2/g17b_cups_tab_dom.test.mjs | base-v2-selector-mode-events.jsonl |

Full paired names, raw errors, cause markers/hashes, exact source locations and normalization rules: [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-comparison.json). The DOM fixture passed its first base batch, failed at another viewport on the second, then reproduced the exact 390 px day failure on the third bounded base run. The matching selector-preload v2 replay is also retained. No failed child name is waived solely because its parent failed.


The JSON selection is 490/1515 files, full=false, pinned to the required base; no full suite is run. Evidence: selection.json and a4-select-json.log. The run uses the unchanged external selector and an owned TMPDIR. A bounded base replay is required for every exempted failure name. The renderer pin is new and remains a handoff even though the functional diagnostic tests pass.

The Linux watchdog and I1e smoke cleanup helpers fail on missing /proc on this Mac. Their completed test failures were retained. Cleanup only targeted PIDs proven to descend through this job's recorded timeout/runner/shell PIDs with cwd inside this worktree or this job's base checkout. The watchdog's own SIGTERM cleanup also calls /proc, so its already-failed file process needed one separately reverified SIGKILL; its busy child was closed first. I1e's two idle descendants were closed without touching its esbuild service. Identical hygiene was used on bounded base replays. Evidence: watchdog-process-audit.json, watchdog-owned-cleanup.json, base-env-watchdog-compare-cleanup.json, i1e-process-audit.json, i1e-owned-cleanup.json, base-i1e-process-audit.json and base-i1e-owned-cleanup.json. No process was selected by port, process name, base SHA or another job's command line.

## A5 — software diagnostic and scope

The exact requested diag child command uses a 600 s timeout, quality lite/software and an ephemeral owned port. The wrapper closes its own HTTP server in finally. Final port 54449, base port 60315; both servers closed, both diag exits 1. Both report the same 7 console asset-404 lines, zero page exceptions and zero traffic invariant violations. These 7 matching base/env messages are not a deliverable-only regression. Evidence: a5-diag.log, base-env-diag.log, diag-comparison.json, diag-server.json and diag-server-base.json. This standard diag boots the normal flag-off path; it does not certify street activation.

The supplied software diag only retains generic console-404 messages, not their request URLs. The measurement harness additionally retains exact local-asset paths in local-asset-errors.json; the full list is preserved rather than inventing missing diag URLs.

Scope: five allowed files, no fixture changes. index.js has exactly **15** added/deleted lines, used only to preserve/observe resource diagnostics. budget.js, library/material sources, stats.js, place.js, every planner, assets, existing tests and census/baseline files are unchanged. KNOWLEDGE.md retains its exact base prefix and appends only the GBRg section. The staged E10/NX225 check passes **8/8, zero skips**; no census row was requested or changed.

Changed-file scan uses tools/ci_brand_grep.mjs scanBrandText for code and brandHits for added documentation, with its validated original allowlist: zero new hits. tools/check_i18n_js.mjs scanJsLiterals/compareBaseline reports zero new Vietnamese runtime literals against the unchanged reviewed baseline. No SVG changes or new SVG text. scope-after-stage.log records all checks; a final report-only scan is retained after the final text is written. Diff stat includes the staged new test/report as well as tracked files.

## KNOWLEDGE append

```markdown
## GBRg (2026-11-12)

- Resident admission failures preserve detached per-owner/shared-pool resources before cleanup and through frameStats/whenSettled, with both inequalities, byte excesses and margins; earlier child-construction snapshots are marked incomplete. Pending owners remain observable. No budget or residency policy changes.
- Native-arm64 CPU measurements (street CPU / shared CPU / L MiB): T3 UNMEASURED (settlement timeout before any visual build); T2M ≥91.609 / 0.961 / 96 (partial, bounded-atlas admission failed); T1 2156.928 / 0.796 / 48 (complete failing permanent owner, 1964 MiB sign textures). Wire arrays alone retain 45.947 MiB at T1, above the 40.8 MiB ceiling needed for 15% headroom. Exact byte tables and limits are in docs/GBRg_REPORT.md.
- gfx2TexMiB currently caps street textures and retained CPU geometry separately, including shared non-street library allocations. OWNER_DECISION remains open on CPU row ownership and view-aware wire/lettering residency; the diagnostic does not certify activation. Changed street sources invalidate baked plans, so XB10bK must re-bake even though planner bytes are preserved. The read-only XB5b8 complete-renderer hash pin needs an owner update for the diagnostic.
```

## Handoffs and limits

- XB10bK must re-bake after this merge: render.js and index.js are in STREET_PLAN_SOURCE_PATHS, so all previous baked source identities are invalid even though the specified planner bytes are identical.
- XB5b owner: choose the CPU budget row and initial view/residency lifecycle; separately close all-world lettering texture/CPU residency and T2M's bounded-atlas admission. Changing only the CPU row would not make 1964 MiB of sign textures fit 48 MiB.
- Test owner: review/update the read-only XB5b8 full-renderer provenance pin for the new diagnostic. It is a new failure, not base/env.
- T3 complete allocation and T2M successful activation remain unmeasured. No A3 headroom/native certification, counts matrix or Gate B is delivered. This diagnostic does not unblock live T1.
- Base/environment failures do not alone determine this NO-GO. The unresolved resident budget, incomplete required profile evidence and new renderer pin do.

## Diff stat

```text
 KNOWLEDGE.md                      |   6 +
 docs/GBRg_REPORT.md               | 310 ++++++++++++++++++++++++++++++++++++++
 js/gfx/street/index.js            |  15 +-
 js/gfx/street/render.js           |  28 +++-
 tests/gfx_gbrg_resources.test.mjs | 109 ++++++++++++++
 5 files changed, 456 insertions(+), 12 deletions(-)
```

## Command ledger

The table is captured at report generation. Final package/commit receipts are appended to [commands.jsonl](/Users/macstudio/hp-world-work/jobs-out/GBRg/commands.jsonl), which remains the complete machine-readable ledger.

| Label | Bounded command | Cwd | Exit | Seconds | Evidence |
| --- | --- | --- | ---: | ---: | --- |
| a1-final-initial | `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` | WORKTREE | 0 | 1.665 | [a1-final-initial.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a1-final-initial.log) |
| basewt-add | `timeout --signal=TERM --kill-after=5s 120s git worktree add --detach /Users/macstudio/hp-world-work/jobs-out/GBRg/basewt d00553c031b2c0d19d21107dccf67de86ca6781e` | WORKTREE | 0 | 3.602 | [basewt-add.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/basewt-add.log) |
| a1-final-diagnostic | `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` | WORKTREE | 0 | 1.570 | [a1-final-diagnostic.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a1-final-diagnostic.log) |
| a1-base-red | `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` | OUT/basewt | 1 | 1.558 | [a1-base-red.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a1-base-red.log) |
| measure-before-T3 | `timeout --signal=TERM --kill-after=5s 1500s node /Users/macstudio/hp-world-work/jobs-out/GBRg/measure.mjs --profile T3` | WORKTREE | 1 | 330.869 | [measure-before-T3.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/measure-before-T3.log) |
| oracle-base | `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T1 --out /Users/macstudio/hp-world-work/jobs-out/GBRg/oracle-base` | OUT/basewt | 0 | 141.981 | [oracle-base.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/oracle-base.log) |
| scope-initial | `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/jobs-out/GBRg/scope_checks.mjs` | WORKTREE | 1 | 0.913 | [scope-initial.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/scope-initial.log) |
| measure-before-T2M | `timeout --signal=TERM --kill-after=5s 1500s node /Users/macstudio/hp-world-work/jobs-out/GBRg/measure.mjs --profile T2M` | WORKTREE | 1 | 620.609 | [measure-before-T2M.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/measure-before-T2M.log) |
| scope-diagnostic | `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/jobs-out/GBRg/scope_checks.mjs` | WORKTREE | 0 | 1.370 | [scope-diagnostic.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/scope-diagnostic.log) |
| a2-base-street | `timeout --signal=TERM --kill-after=5s 1200s node /Users/macstudio/hp-world-work/jobs-out/GBRg/street_suites.mjs` | OUT/basewt | 1 | 502.802 | [a2-base-street.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a2-base-street.log) |
| a1-final-owners | `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` | WORKTREE | 0 | 2.784 | [a1-final-owners.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a1-final-owners.log) |
| a1-base-red-owners | `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` | OUT/basewt | 1 | 2.745 | [a1-base-red-owners.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a1-base-red-owners.log) |
| measure-before-T1 | `timeout --signal=TERM --kill-after=5s 1500s node /Users/macstudio/hp-world-work/jobs-out/GBRg/measure.mjs --profile T1` | WORKTREE | 1 | 830.977 | [measure-before-T1.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/measure-before-T1.log) |
| oracle-final | `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T1 --out /Users/macstudio/hp-world-work/jobs-out/GBRg/oracle-final` | WORKTREE | 0 | 134.861 | [oracle-final.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/oracle-final.log) |
| a4-select-json | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --json --no-cache` | WORKTREE | 0 | 3.211 | [a4-select-json.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a4-select-json.log) |
| a1-final | `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` | WORKTREE | 0 | 2.838 | [a1-final.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a1-final.log) |
| a1-base-red | `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` | OUT/basewt | 1 | 2.910 | [a1-base-red.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a1-base-red.log) |
| scope-with-report | `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/jobs-out/GBRg/scope_checks.mjs` | WORKTREE | 0 | 2.101 | [scope-with-report.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/scope-with-report.log) |
| measure-before-diagnostic-T2M | `timeout --signal=TERM --kill-after=5s 1500s node /Users/macstudio/hp-world-work/jobs-out/GBRg/measure.mjs --profile T2M --phase before-diagnostic` | WORKTREE | 1 | 600.911 | [measure-before-diagnostic-T2M.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/measure-before-diagnostic-T2M.log) |
| base-env-watchdog | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/fix2fu_watchdog.test.mjs` | OUT/basewt | 124 | 180.123 | [base-env-watchdog.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-watchdog.log) |
| a2-final-street | `timeout --signal=TERM --kill-after=5s 1200s node /Users/macstudio/hp-world-work/jobs-out/GBRg/street_suites.mjs` | WORKTREE | 1 | 537.898 | [a2-final-street.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a2-final-street.log) |
| base-env-street-cli | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb10ardy_street.test.mjs` | OUT/basewt | 0 | 17.730 | [base-env-street-cli.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-street-cli.log) |
| a2-final-cli-replay | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb10ardy_street.test.mjs` | WORKTREE | 0 | 22.477 | [a2-final-cli-replay.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a2-final-cli-replay.log) |
| base-env-watchdog-compare | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/fix2fu_watchdog.test.mjs` | OUT/basewt | 1 | 2.168 | [base-env-watchdog-compare.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-watchdog-compare.log) |
| measure-before-extended-T3 | `timeout --signal=TERM --kill-after=5s 1500s node /Users/macstudio/hp-world-work/jobs-out/GBRg/measure.mjs --profile T3 --phase before-extended` | WORKTREE | 1 | 1249.696 | [measure-before-extended-T3.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/measure-before-extended-T3.log) |
| measure-before-diagnostic-T1 | `timeout --signal=TERM --kill-after=5s 1500s node /Users/macstudio/hp-world-work/jobs-out/GBRg/measure.mjs --profile T1 --phase before-diagnostic` | WORKTREE | 1 | 855.086 | [measure-before-diagnostic-T1.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/measure-before-diagnostic-T1.log) |
| a5-diag | `timeout --signal=TERM --kill-after=5s 660s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node /Users/macstudio/hp-world-work/jobs-out/GBRg/diag_owned.mjs` | WORKTREE | 1 | 192.072 | [a5-diag.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a5-diag.log) |
| base-env-diag | `timeout --signal=TERM --kill-after=5s 660s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node /Users/macstudio/hp-world-work/jobs-out/GBRg/diag_owned_base.mjs` | OUT/basewt | 1 | 102.092 | [base-env-diag.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-diag.log) |
| hermetic-census | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` | WORKTREE | 0 | 1.334 | [hermetic-census.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/hermetic-census.log) |
| scope-after-stage | `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/jobs-out/GBRg/scope_checks.mjs` | WORKTREE | 0 | 0.665 | [scope-after-stage.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/scope-after-stage.log) |
| base-env-v2-first | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-v2-first-events.jsonl tests/v2/g16a_ingestion.test.mjs tests/v2/g17b_cups_tab_dom.test.mjs` | OUT/basewt | 1 | 7.044 | [base-env-v2-first.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-v2-first.log) |
| base-env-root | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-root-events.jsonl tests/gfx_xb5bsl_slices.test.mjs tests/nx86_mackit_negative_fixture.test.mjs` | OUT/basewt | 1 | 9.406 | [base-env-root.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-root.log) |
| base-env-cups-second | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-name-pattern 'G17bF DOM:' --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-cups-second-events.jsonl tests/v2/g17b_cups_tab_dom.test.mjs` | OUT/basewt | 1 | 2.576 | [base-env-cups-second.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-cups-second.log) |
| base-env-i1e | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-name-pattern 'I1e smoke timeout cleans a real detached grandchild before returning' --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-i1e-events.jsonl tests/v2/i1e_activation.test.mjs` | OUT/basewt | 1 | 121.804 | [base-env-i1e.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-i1e.log) |
| base-env-v2-metadata | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-v2-metadata-events.jsonl tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs` | OUT/basewt | 1 | 1.803 | [base-env-v2-metadata.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-v2-metadata.log) |
| base-env-cups-third | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-cups-third-events.jsonl tests/v2/g17b_cups_tab_dom.test.mjs` | OUT/basewt | 1 | 3.845 | [base-env-cups-third.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-cups-third.log) |
| base-env-v2-ownership | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-v2-ownership-events.jsonl tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` | OUT/basewt | 1 | 36.476 | [base-env-v2-ownership.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-v2-ownership.log) |
| base-env-i18n | `timeout --signal=TERM --kill-after=5s 180s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-i18n-events.jsonl tests/i18n/nx131_js_scan.test.mjs` | OUT/basewt | 1 | 25.381 | [base-env-i18n.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-i18n.log) |
| a4-selector | `timeout --signal=TERM --kill-after=5s 2700s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --run` | WORKTREE | 124 | 2700.100 | [a4-selector.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a4-selector.log) |
| base-env-pages | `timeout --signal=TERM --kill-after=5s 900s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-pages-events.jsonl tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs` | OUT/basewt | 1 | 477.582 | [base-env-pages.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-pages.log) |
| scope-precommit | `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/jobs-out/GBRg/scope_checks.mjs` | WORKTREE | 0 | 0.522 | [scope-precommit.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/scope-precommit.log) |
| commit-code | `timeout --signal=TERM --kill-after=5s 600s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/commit_code.py` | WORKTREE | 1 | 0.153 | [commit-code.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/commit-code.log) |
| commit-code-final | `timeout --signal=TERM --kill-after=5s 600s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/commit_code.py` | WORKTREE | 0 | 0.349 | [commit-code-final.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/commit-code-final.log) |
| compare-failures | `timeout --signal=TERM --kill-after=5s 60s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/compare_failures.py` | WORKTREE | 0 | 0.102 | [compare-failures.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/compare-failures.log) |
| compare-failures-reviewed | `timeout --signal=TERM --kill-after=5s 60s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/compare_failures.py` | WORKTREE | 0 | 0.086 | [compare-failures-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/compare-failures-reviewed.log) |
| base-env-v2-selector-mode | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-v2-selector-mode-events.jsonl tests/v2/g16a_ingestion.test.mjs tests/v2/g17b_cups_tab_dom.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` | OUT/basewt | 1 | 43.292 | [base-env-v2-selector-mode.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-v2-selector-mode.log) |
| report-preview | `timeout --signal=TERM --kill-after=5s 60s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/render_report.py` | WORKTREE | 1 | 0.026 | [report-preview.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/report-preview.log) |
| report-draft | `timeout --signal=TERM --kill-after=5s 60s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/render_report.py` | WORKTREE | 0 | 0.120 | [report-draft.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/report-draft.log) |
| scope-report-draft | `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/jobs-out/GBRg/scope_checks.mjs` | WORKTREE | 1 | 0.503 | [scope-report-draft.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/scope-report-draft.log) |
| report-draft-clean | `timeout --signal=TERM --kill-after=5s 60s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/render_report.py` | WORKTREE | 0 | 0.094 | [report-draft-clean.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/report-draft-clean.log) |
| scope-report-clean | `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/jobs-out/GBRg/scope_checks.mjs` | WORKTREE | 0 | 0.588 | [scope-report-clean.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/scope-report-clean.log) |
| base-env-server | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-server-events.jsonl test/i1a_economy.test.js test/i1e_internal.test.js test/nx140_gateway_seq_fuzz.test.js` | OUT/basewt/server | 1 | 1.305 | [base-env-server.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-server.log) |
| a4-server-completion | `timeout --signal=TERM --kill-after=5s 2700s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node /Users/macstudio/hp-world-work/jobs-out/GBRg/selector_server.mjs` | WORKTREE | 1 | 2314.868 | [a4-server-completion.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/a4-server-completion.log) |
| base-env-v2-aligned | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-v2-aligned-events.jsonl tests/v2/g16a_ingestion.test.mjs tests/v2/g17b_cups_tab_dom.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` | OUT/basewt | 1 | 60.561 | [base-env-v2-aligned.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-v2-aligned.log) |
| base-env-server-aligned | `timeout --signal=TERM --kill-after=5s 600s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-server-aligned-events.jsonl test/i1a_economy.test.js test/i1e_internal.test.js test/nx140_gateway_seq_fuzz.test.js` | OUT/basewt/server | 1 | 72.311 | [base-env-server-aligned.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-server-aligned.log) |
| compare-aligned | `timeout --signal=TERM --kill-after=5s 60s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/compare_failures.py` | WORKTREE | 0 | 0.117 | [compare-aligned.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/compare-aligned.log) |
| base-env-pages-aligned | `timeout --signal=TERM --kill-after=5s 900s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRg/tmp node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRg/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRg/base-pages-aligned-events.jsonl tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs` | OUT/basewt | 1 | 479.396 | [base-env-pages-aligned.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/base-env-pages-aligned.log) |
| compare-aligned-final | `timeout --signal=TERM --kill-after=5s 60s python3 /Users/macstudio/hp-world-work/jobs-out/GBRg/compare_failures.py` | WORKTREE | 0 | 0.091 | [compare-aligned-final.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/compare-aligned-final.log) |
| basewt-remove | `timeout --signal=TERM --kill-after=5s 120s git worktree remove --force /Users/macstudio/hp-world-work/jobs-out/GBRg/basewt` | WORKTREE | 0 | 0.772 | [basewt-remove.log](/Users/macstudio/hp-world-work/jobs-out/GBRg/basewt-remove.log) |


Preflight read-only commands verified cwd/branch/HEAD, read CLAUDE.md and relevant KNOWLEDGE sections, inspected only repository sources and the named GBRe harness, checked its supplied SHA-256, and checked node syntax. All long reads, edits and validation commands used timeouts. An early scope helper hit execFileSync's default stdout maxBuffer while reading KNOWLEDGE; raising only the OUT helper buffer fixed that diagnostic tooling error. An initial report-only scan flagged a number written as a word; numeric 7 preserves the count without changing an allowlist. The early CPU capture edit also touched an inherited gate expression; it was immediately corrected before any native attempt. These intermediate issues do not replace the definitive final tests/scans. The direct PID hygiene commands and their exit-0 audits are documented above and in their evidence JSONs; no foreign ports, processes or temporary directories were cleaned.

## Final self-review

See [self_review.md](/Users/macstudio/hp-world-work/jobs-out/GBRg/self_review.md). It maps every Step 1–3 requirement and host/scope constraint to PASS/FAIL/owner-branch exemption, commands and evidence. Required fit/headroom and full native evidence are unresolved, so GO is forbidden. Runtime commit completed at 16:53:16 UTC (T+74m10s), within the 85 min code deadline. The report-only delivery commit follows validation; no push/deploy/release.

STATUS: NO-GO: PARTIAL OWNER_DECISION — T1 CPU row: gfx2TexMiB 48 MiB (needs 2116.924 MiB cut for 15% headroom) or gpuMemMiB 300 MiB / a street share; measured T3/T2M/T1 cpuBacking UNMEASURED/≥91.609/2156.928 MiB vs L 384/96/48; lettering residency and the read-only renderer hash pin remain open.
