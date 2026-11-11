# NX139 — Thirty-minute streaming memory soak

NYDfcc ran at pinned dispatch base `6156f82476de218774a3a04bb98bed17aa4e4237` on branch `mac/NYDfcc`. The sole soak browser lifetime ended during the C4 warm dwell, before t=0: **0/61 samples, NO-GO**. It reported `Invalid warm route position or CITYX state at C4`. The 1800-second soak, memory trends and ownership measurements remain unmeasured. This is an owned capture failure, not a base/env exemption.

Evidence is external at `/Users/macstudio/hp-world-work/jobs-out/NYDfcc/evidence`. The process ran from 2026-11-11T14:06:59.698Z to 2026-11-11T14:10:39.857Z; wrapper exit 1. `capture/run.json` is a completed NO-GO result, not a stale RUNNING checkpoint. `capture-cleanup.json` confirms the owned Chromium PID exited. No replacement soak lifetime was launched.

The session was unlocked (CGSSessionScreenIsLocked absent) and display awake in both the initial and in-tool preflights. The headed command used `caffeinate -du --`. The asset pin `0120be106238e95d8db230ce960061a1defa15ec` exists locally and is an ancestor of both assets-storage refs; the matching complete full/lite cache was reused without export, fetch or substitution. Of 24 unique attachment source files, only KNOWLEDGE.md, js/gfx/index.js and mac-kit/mac_gpulock.mjs differ from the older attachment hashes; the relevant current source was reread. All measured game inputs remain at the dispatch SHA.

The capture used Chromium 157.0.8103.51, native darwin/arm64 27.2.0, Apple M5 Ultra, via gpuChromeArgs() and the inherited Apple GPU lease. Both CDP and actual __hp.gpu identify ANGLE Metal / Apple hardware. Actual tier 1, profile T1, scale 1, frame cap 60 were verified. Appearance/Start, hidden title, frame-hook game context, enabled-v2 readiness, non-null/error-free CITYX and real origin selection all passed before warming. Mac numbers are not phone measurements. Config ID: `b8f373248ae263c7f8352669ed3ebf5286a2340f1673b541a96e23d12a378bc4`; viewport 1280×720, DPR 1, fresh context, seed 313, fixed clear weather / 10:00, and exact flags/storage/onboarding/pipeline are in capture/run.json.

The exact URL was `http://127.0.0.1:<port>/index.html?qa=1&gfx2=core&qaTier=1&qaProfile=T1&v2=1&cityx=1&server=off&time=10:00&timefreeze=1&weather=clear`. One loopback, worktree-first static server fell back only for assets/ and assets_lite/, with containment, explicit MIME, no compression and no-store. Its authoritative access log records 1177 requests and 0 HTTP errors. There were 0 recorded JavaScript/console/cleanup errors; the separate warm validation failed. No reload, cache clear or forced GC occurred.

The route is C1/C2 → X1/X2/X3 → C3–C7 → C1, with 30-second dwells and planned 300-second measured loops. Warm checkpoints completed at C1, C2, X1, X2, X3, C3. C4 was teleported to, then failed its compound position/CITYX guard after the dwell. C5–C7 and the same-C1 warm return were not reached. The failed C4 observation and individual failing predicate were not retained by that executed version, so collision drift versus loader state cannot be assigned from this evidence. The tool now records every warm observation before validation; that diagnostic addition has pure-test/import coverage but no second headed verification. The exact executed tool source is reconstructed transparently in capture-tool.mjs / capture-tool-provenance.json.

| Route order | X / Z, metres | Source anchor |
| --- | --- | --- |
| C1 | 0.000000 / 57.000000 | resolveRoute().cameras.walk; opera |
| C2 | 313.000000 / 482.000000 | resolveRoute().cameras.walk; Phố Cầu Đất |
| X1 | 2029.949518 / 208.066300 | content/cityx/4_0.json.gz:nav[185] |
| X2 | 2472.662437 / 672.850729 | content/cityx/5_1.json.gz:nav[297] |
| X3 | 2931.750619 / 1153.336897 | content/cityx/6_2.json.gz:nav[265] |
| C3 | -1146.000000 / 270.000000 | resolveRoute().cameras.walk; market |
| C4 | -974.000000 / 284.000000 | resolveRoute().cameras.walk; lake |
| C5 | 492.250000 / -452.400000 | resolveRoute().cameras.walk; Phố Điện Biên Phủ |
| C6 | 1123.000000 / -1020.000000 | resolveRoute().cameras.walk; port |
| C7 | -234.000000 / 191.000000 | resolveRoute().cameras.walk; lechan |

X1/X2/X3 are authored navigation-segment midpoints inside CITYX_BOUNDS, at 2035.563 / 2548.202 / 3130.035 m from C1, exceeding two 450 m tiles / 900 m. Their warm resident keys were respectively 4,0 / 4,-1 / 5,0; 5,0 / 5,1 / 6,1; and 6,1 / 6,2 / 6,3, with no pending load or CITYX error. Exact coordinates, segment indices and source hashes are in capture/route.json; checkpoint positions and loaded streaming state are in capture/events.jsonl. The inspected warm-cityx.png shows the street without an onboarding overlay.

analyzeSoak(samples) remains pure, import-safe and used by the CLI. It requires exactly 61 complete finite, nonnegative integer metric rows, increasing actual times 0,30,…,1800 within ±2 seconds and an end at or after 1800. When acquisition-end timestamps are supplied, every row must supply one. Browser acquisition completion and optional complete host start/core-receipt/end bounds must be ordered and timely; receipts cannot hide a late CDP heap read. The new regression exposes the base accepting a missing acquisition-end timestamp in an otherwise timed series, then passes after the fix. CLI setup also pins the current source, checks host state before browser work and checks CITYX waypoint residency at samples. No game/render/asset source was changed.

Slopes use actual elapsed minutes: geometries/textures/programs in objects/min; CDP Performance.getMetrics JSHeapUsedSize in bytes/min, without forced GC. All-series OLS preserves first-use costs. Detection separately considers t≥300 seconds: three increasing settled window minima and positive slopes in both settled halves, or repeated settled same-anchor increments. These are engineering trend rules, not a causal proof or an owner memory ceiling; no ceiling was supplied or invented. Flat, bounded plateau and stable cyclic controls pass. The empty invalid-series leak list does not certify memory stability.

| Metric | All slope | Settled slope | Settled same-C1 slope | Unit |
| --- | --- | --- | --- | --- |
| Geometries | UNMEASURED | UNMEASURED | UNMEASURED | objects/min |
| Textures | UNMEASURED | UNMEASURED | UNMEASURED | objects/min |
| Heap | UNMEASURED | UNMEASURED | UNMEASURED | bytes/min |
| Programs | UNMEASURED | UNMEASURED | UNMEASURED | objects/min |

| Ownership bucket | Geometries | Textures | Materials |
| --- | --- | --- | --- |
| gfxSys subsystems | UNMEASURED | UNMEASURED | UNMEASURED |
| Shared UUIDs, globally deduplicated | UNMEASURED | UNMEASURED | UNMEASURED |
| Unattributed | UNMEASURED | UNMEASURED | UNMEASURED |

The prepared scanner reuses tagRoots()/subsystemOf(), counts each shared UUID globally once, and includes shared/unattributed buckets. Scene-reachable ownership can differ from renderer aggregates because of uploads, caches, internal targets and detached resources; programs have no inferred scene owner. No scheduled ownership scan was reached. Existing __hp.gfx.stats started with `cap:()=>__hp.gfx.pipeline.describe().frameCap`; no second frame collector was created, and its scheduled cross-check is unmeasured. Sibling owner.json reads exclude the inherited own slot, retain observed PIDs/lease identifiers and treat missing/unreadable state as unknown; contended memory samples would be retained. No sample-time contention observation or milestone screenshot was reached. Real memory leak replays and runtime-owner TODOs are N/A because no series exists; no leak or owner is invented from this premeasurement failure. The unresolved handoff is to the owned QA warm guard at tools/qa/mac/soak_mem.mjs.

The attached regression passes 2/2 on the unchanged base because these files already exist. An additive absent-module red is therefore unavailable and is not claimed. The new staged regression fails on the unchanged analyzer (exit 1), including the exact detached base checkout (15 pass / 1 fail); the original base test was restored afterward. All 16 candidate owned tests pass, zero skips/TODOs, including +1 retained geometry/sample, flat/plateau/cycle, incomplete/nonfinite/drift and import-safety controls.

Commands below run from the job worktree unless identified as base. `IN=/Users/macstudio/hp-world-work/jobs-out/NYDfcc/input/NYDf-in`, `OUT=/Users/macstudio/hp-world-work/jobs-out/NYDfcc`, `BASE_SHA=6156f82476de218774a3a04bb98bed17aa4e4237`. Selectors/base selected tests use TMPDIR=$OUT/test-tmp, HPW_NO_DEPLOY=1 and the same preinstalled HPW_SERVER_DEPS. Dependencies were resolved locally, with no installation or download. Release tests use their existing stub. Both selector previews have full=false, 40/1356 files; no full suite ran. The separate headless origin fixture selected by the tests passed and is labelled as test evidence, not another soak.

| Command | Exit | Evidence |
| --- | --- | --- |
| node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs", unchanged base | 0 | regression-base.log; 2 pass |
| node "$IN/timeout.mjs" 60 node --test --test-name-pattern='acquisition-end timestamps' tests/qa/nx139_soak.test.mjs, staged against unchanged analyzer | 1 | new-regression-base.log |
| node "$IN/timeout.mjs" 60 node --test tests/qa/nx139_soak.test.mjs, staged test at exact detached base | 1 | new-regression-base-full.log; 15 pass / 1 fail |
| node "$IN/timeout.mjs" 60 node --test tests/qa/nx139_soak.test.mjs, candidate | 0 | owned-tests-final.log; 16 pass |
| node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs", final candidate | 0 | regression-candidate-final.log; 2 pass |
| node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base "$BASE_SHA" --json | 0 | selector-preview.json; full=false |
| node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base "$BASE_SHA" --run --test-timeout 120000 | 1 | selector-run.log |
| node "$IN/timeout.mjs" 120 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --json | 0 | host-selector-preview.json; full=false |
| node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --run --test-timeout 120000 | 1 | host-selector-run.log |
| caffeinate -du -- node "$IN/timeout.mjs" 5400 node tools/qa/mac/soak_mem.mjs --out "$OUT/evidence/capture" | 1 | capture-command.log; capture-command-exit.json |
| node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" "$BASE_SHA" "$OUT/evidence/self-audit.json" | 0 | self-audit.json; all 17 REQUIRES / 2 Provides, allowlist and brand scan |

Literal attached-selector result:

```text
TEST_SELECT pass=400 fail=19 files=40 ms=636383 skip=10
```

Literal mandatory host-path result:

```text
TEST_SELECT pass=400 fail=19 files=40 ms=563713 skip=10
```

All 19 selected failing names reproduce on the exact pinned base, with no new selected failing names; base-comparison.json records names and matching diagnostics. They are classified **base/env** under the Mac test rule and do not cause this capture NO-GO.

| base/env file | Cases | Base reason / evidence |
| --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 1 | Existing ungated npc5/nk1b and v2/nx117 host inputs; base-root-failures.log |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Darwin libc lacks Linux prctl; base-root-failures.log |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Same prctl supervisor requirement; base-root-failures.log |
| tests/v2/i1e_activation.test.mjs | 1 | /proc census unavailable; base-i1e.log |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux supervisor required; base-migration-failures.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same supervisor/startup cancellation requirement; base-migration-failures.log |
| tests/pages/build_pages.test.mjs | 2 | Existing source-context guards, including stubbed release assertion; base-pages.log |

Base reproductions used the same 180-second wrapper for the three root failure files, the 60-second wrapper for the I1e timeout case, and a 600-second wrapper for the six migration failure cases, all exiting 1. The first whole-file Pages base attempt hit its 180-second deadline (base-pages-incomplete.log, exit 124) before yielding usable assertions and is not used as proof. The focused two-case Pages rerun uses a 600-second wrapper and its completed failures are compared in base-comparison.json. Exact reproduction commands are recorded in self_review.md.

I1e left fixture descendants on its Linux census failure. Cleanup receipts identify only roots naming the exact job test-tmp/i1e-smoke-child-test prefix and their descendants, verify process start identities and finish with empty remaining lists. No other job or lease was stopped or modified. Temporary base/dependency links and test scratch are removed after verification; all retained evidence is external and bounded.

Final acceptance: **A1 PASS** for the staged red-to-green regression and ordinary green analyzer controls; **A2 FAIL** for the missing 1800-second/61-row measurement; **A3 FAIL** for missing measured slopes, ownership and sample-time contention/cross-check evidence. self_review.md records each acceptance item, exact command/exit and evidence. The changed set is exactly the three owned files, committed on mac/NYDfcc; commit/status receipts are external. No push, deployment, asset-pin change or gameplay/render fix occurred.

Lessons remain here because KNOWLEDGE.md is read-only: optional timing metadata must be complete once supplied; host readiness and successful CITYX warm visits do not establish a completed soak; retain failed warm observations before a compound guard so a future authorized run can identify its cause.

STATUS: NO-GO: the sole soak lifetime failed at warm C4 before t=0; 1800 seconds/61 samples, memory slopes and ownership measurements remain unmeasured.
