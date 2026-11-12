# XB5bPLN / GBRb — QA street plans

BASE_SHA: f05e4f2b5a6ea8e84d20f937bb1975d86b921d6a
CODE_COMMIT: 8849359dacfa1415c1877f2a2e2bc09373a8bea2
BRANCH: mac/GBRb
RUN_DATE: 2026-11-12
STREET_PLANS_DIR: /Users/macstudio/hp-world-work/jobs-out/GBRb/plans
STREET_PLANS_MANIFEST_SHA256: 6d11c00a7b42982b5548e03bbcd7592f42f84f69df01408827f308d852ab33cf

The QA loader, key, oracle and regression work is committed. The bake is complete at 116/116 with valid source and byte hashes. The required real-browser equivalence gate fails all three cells, so these plans are not approved for GBRc consumption. The baker does not yet reproduce the live world's clearance lifecycle or its exact numeric plan bytes. No gate, hash comparison or numeric tolerance was relaxed.

All evidence filenames below are relative to /Users/macstudio/hp-world-work/jobs-out/GBRb unless a path is stated. The paired report is GBRb_REPORT.md; the mandatory final audit is self_review.md. This report records functional software-renderer evidence and makes no real-GPU, live-readiness, performance or Gate B claim.

## Scope and admission

The pinned base was recorded before edits in BASE. No comparison uses the local noibo ref. CLAUDE.md and the relevant KNOWLEDGE.md guidance were read. P3_STREET.md and APPROACH_GBR are absent from this checkout and no attachments were supplied; the job's supplied task and acceptance commands were used. All required source regexes and all provided source/report regexes pass the new contract test. The required orchestrator log markers are not local source files or supplied inputs; they were not synthesized or claimed as independently verified. The obsolete live-readiness admission is not used.

The only changed files are the eight WRITE_SET paths: index.js, the new street_qa/plans.js, street_oracle.mjs, street_bake.mjs, the two gfx_xb5bpln test files, this report and an append-only GBRb heading at the end of KNOWLEDGE.md. The exact place.js import line is unchanged. place.js remains Git blob 999995dda7bf51ed88203227cf298920986b0de3. Existing tests, golden consumers, generated world/map/asset inputs, packages and locks are unchanged. Plans, manifests, harnesses and raw plan captures stay outside Git under the output directory, below the 450-file limit. No push, deploy, release, external server restart, installation, Docker run or child agent was used.

## Key and echo proof

The shared canonical JSON sorts object keys and preserves array order. streetPlanKey hashes {schema:'hp-street-plans/1',profile,facts:K(F),origin:K(F0)|null}; F0 is the actual in-process initial-plan start. K contains hour rounded to six decimal places (or null), weather state, boolean wet using wet/rain fallback, events and lunar. Date and weather clocks are excluded. Profile, origin, wet, state, events and lunar changes are covered by key regressions.

The required proof found a real exception to the original K: 17.9999999 and 18.0000001 both round to 18, but the unchanged planner changes pass 7 from one item to three. echo-boundary-before.json retains that counterexample and its 316 non-echo changes. Under TASK 1's explicit rule to add a component after a non-echo difference, K now includes hourFloor only when rounding crosses the actual integer hour boundary. The origin gets the same guard. Ordinary captured keys retain the prescribed shape. The boundary regression fails without this guard. No wall-clock component was added.

The cold and static-origin-chain fixture proofs change date, non-key weather fields (including transitionStart, holdUntil, wind, wetness and rain when wet is present), and small hour noise. After resetting only these enumerated echoes, the plan JSON is equal:

- /input/hour
- /input/date/**
- /input/weather/**
- /choices/<bay id>/hour

These are the only paths reset for browser plan equivalence. No geometry, count, schedule, item coordinate, facade row, sign or float is normalized. The positive proof is fixture-scoped; it does not substitute for the separate full-world browser gate.

## Runtime injection

Only qaAllowed() plus a streetplans query imports ../street_qa/plans.js. Non-QA queries cause zero plan requests, and gfx2=0 retains the existing owner gate. Injection loads the profile/current-facts/static-origin key instead of placeStreetAsync, then uses the same GBRa completion branch: initial-plan state, staticPlan retention, acceptPlan, coalescing, cancellation, activation and planning errors remain shared. planFacts observes facts() now even while planning is in flight; planOriginFacts preserves the actual initial start. planSource reports live or injected, planKey records the injected key, and whenSettled includes source.

The loader rejects traversal/remote directories, bad manifest semantics and source bytes, wrong profiles/facts/origins, missing entries, gzip/hash/size errors, corrupt decoded JSON and decoded hash mismatch. Errors enter {phase:'planning',message:'QA plan missing ...'} without a live async fallback. Source validation has four concurrent fetches at most; refresh owns one plan load. Abort propagates to outstanding requests, and dispose/context loss epochs discard stale completions. Tests exercise cancellation, coalescing, successful activation, whenSettled source, unchanged live planning and inert non-QA behavior.

## Capture and bake

Capture completed at 2026-11-12T05:51:32.343Z, using one Chromium process and sequential probe, perf and golden T1 contexts. ActualProfile is explicitly recorded as T1; the observed tool facts are replayed across the required bake profiles. Probe and perf each record boot plus 48 applyGoldenCell views (49 observations each). Golden records boot, the C1 warm-up, all 48 makePlan shots, three clip applies and 36 clip fact/visual-time steps (89 observations): 187 total. The facts-only harness takes prepareStreams' existing no-advance return and does not wait for a completed plan or claim image readiness. capture.json is complete/closed, and capture.log records each step count.

The measured probe/golden origin is 17:20; perf is 10:00. All initial-start weather values are null. Probe/perf dates are the actual 2026-11-12 day; golden is 2026-10-04. These values were recorded from frameStats and were not replaced by guessed clear-weather origins. A supplementary T3 graphics boot was stopped before initial facts, and capture-profiles-partial.json is excluded from the bake. The required origin/profile/fact union deduplicates to 116 keys, with the T1 equivalence keys prioritized.

| Profile | Initial plans | Origin 17:20 refresh keys | Origin 10:00 refresh keys | Total |
| --- | ---: | ---: | ---: | ---: |
| T3 | 2 | 15 | 16 | 33 |
| T2 | 1 | 0 | 16 | 17 |
| T2M | 2 | 15 | 16 | 33 |
| T1 | 2 | 15 | 16 | 33 |
| Total | 7 | 45 | 64 | 116 |

The baker constructs the actual world through its pre-street props snapshot and uses adaptInput plus the same legacy-only seed. A fresh worker repeats the cold initial plan before each cell so place.js's private static-plan WeakMap survives. A JSON-round-tripped initial plan cannot reproduce that state. The reduced street_budget topology world has a different seed and is not used for injection. However, the current snapshot stops before the live world's releaseClearance call, so the required exact refresh reproduction is FAIL; the browser evidence below demonstrates it.

Eight Node workers were used, with maxOldGenerationSizeMb=4096 per worker; no old-space increase or OOM retry was made. GBRa's same-Mac oracle recorded T3 busy 52,577.470975 ms and T1 busy 70,296.386804 ms. The combined old-space cap is 32 GiB; native/typed-array RSS is additional (raw per-task RSS is retained in bake.log). The final memory snapshot is host-memory-final.txt; an initial free-RAM snapshot was not retained, so it is not reconstructed as evidence. Nested decoder workers are disabled; each worker audits actual local reads and refuses remote inputs.

The final manifest is complete:true, 116/116. Compressed plans total 1,828,636,737 bytes; files range from 10,632,280 to 20,837,802 bytes. Every entry records facts, origin, K, profile/key/path, uncompressed plan SHA-256, gzip SHA-256 and compressed bytes. --resume verified all 116 entries, queued zero workers and preserved the manifest byte-for-byte. bake.log/bake.exit and resume.log/resume.exit are authoritative. Earlier stopped attempts, including the misleadingly named bake-final.log (15/116), are retained separately and are not the final coverage evidence.

The identity declares 290 paths, including all eight treeIdentity source fields, planner passes, profiles, actual world/map inputs, source code and local data. Worker world audits contain 260 actual-read paths per world. content/gfx/look.json is absent and represented by the same explicit null as treeIdentity. source-final-issues.json records issues:[] against the final source bytes; source-identity.json and manifest.json retain the complete source map.

| Critical source | SHA-256 |
| --- | --- |
| js/main.js | `f180a0393e0f140d96f6adab9f76d70cb56e2ccd3650b385f152b5247a8b2bd8` |
| js/world.js | `1a81bb4f0d192907bd4b42dc3ed4e050682534f2e8abc58d91447191f36f9f9a` |
| js/props.js | `7af88882bd1250e1f57d2ac2dd9954e3c3025416a1feb367c6263c755d3903e7` |
| js/mapdata.js | `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0` |
| js/gfx/street/index.js | `9e2c63a7e18b8cb41e4e37383452e0091c82235ccbbac613a4535d880eb4d076` |
| js/gfx/street/place.js | `c8af865e64969e2502e869a7a7cb16198d5fad1cf3fbf2fc0e7b686cfe6318a5` |
| js/gfx/street/input.js | `5b4cc8903d7b931bcc7109e6314e37320e70866a2065f2b9f5f4ecfb3b5ba3e1` |
| js/gfx/street/street_data.js | `802cfb564b90b9576f1fb8957a7b824f8f45aad5df979ced6a9e5f43d692e693` |
| js/gfx/street/profile.js | `6a6c6e04c4fc62cb4ea26b7c95ce96ecb0fb31807aa40985544f3cb32370559b` |
| js/gfx/street_qa/plans.js | `7585fc3796cd3b60decc04da0f34c22d109b1d805e33fb1b6bbde789c92a59e2` |
| tools/gfx/street_bake.mjs | `148597aee04e6a29ee55bc534b9925c75d38643a3889a02c54680cf788d72d92` |
| tools/gfx/street_oracle.mjs | `0b1c24e04f5475b17b8f0346d049c5a141cf676c1a8c4872944342100513887d` |

The facts oracle emits gzip for every profile, including T0. The all-profile --facts async run exited 0, and oracle-verified.json verifies gzip decoded bytes/SHA for T3,T2,T2M,T1,T0. The unchanged 300 ms slice admission was retained; recorded maximum slices were respectively 3.462125, 3.437792, 5.066916, 3.310125 and 3.185583 ms. This is an oracle functional check, not browser equivalence or a timing certificate.

## Real-browser equivalence: FAIL

The exact 3,000-second-bounded harness ran in one Chromium 157.0.8103.51 process, live then injected, sequentially. Renderer: ANGLE / SwiftShader CPU, as recorded verbatim in equivalence.json. It booted the golden URL in T1, applied C1/main clear, C3/variant drizzle and C4/main fog through __hp.golden.apply, and waited until accepted-plan/current-fact keys agreed with no initial or active planning. This barrier deliberately does not depend on the separate live activation-readiness defect. An earlier whenSettled/readiness attempt's resource-budget activation failure is retained in equivalence-readiness-attempt.json; it was not waived into a readiness pass. No ready=true claim is made.

All injected rows report source='injected'. In every row, geometryKey/visualKey, passCounts, collection counts and planSha256 after only the enumerated echo reset differ. The counts below are items/facades/signs; pass columns are passes 1 through 8 in order.

| Cell | Captured facts | Live counts | Injected counts | Live passes | Injected passes | Result |
| --- | --- | --- | --- | --- | --- | --- |
| C1/main | 17.333333333333336; clear; wet=false | 5169/7155/5247 | 5108/7154/5246 | 3068/17181/7155/1781/21/17/320/3216 | 3068/17181/7154/1720/21/17/320/3216 | FAIL |
| C3/variant | 7; drizzle; wet=true | 4991/7155/5247 | 4933/7154/5246 | 3068/17181/7155/1652/30/80/271/2977 | 3068/17181/7154/1594/30/72/271/2977 | FAIL |
| C4/main | 5.75; fog; wet=false | 4899/7155/5247 | 4846/7154/5246 | 3068/17181/7155/1625/81/0/206/2393 | 3068/17181/7154/1572/81/0/206/2393 | FAIL |

| Cell/source | Raw plan SHA-256 | Echo-normalized plan SHA-256 |
| --- | --- | --- |
| C1/main live | `63dd2d2f13e5fc7367a826764e68900b851bc5d2949a4ea94be42354738477c9` | `63dd2d2f13e5fc7367a826764e68900b851bc5d2949a4ea94be42354738477c9` |
| C1/main injected | `8f5ae7b88bea0f7a32648cf868130a1b6e28eab8018724cb33cb798b9a440176` | `8f5ae7b88bea0f7a32648cf868130a1b6e28eab8018724cb33cb798b9a440176` |
| C3/variant live | `85e1bda8019b0435688cc7e0908aaad952473b075e7d20386efc9de63f3f71be` | `85e1bda8019b0435688cc7e0908aaad952473b075e7d20386efc9de63f3f71be` |
| C3/variant injected | `20b2d01e07f4faa98013a315c2e63670f24f8e596e3c989b7e654c2399a284f6` | `05b6895a91f902ae46798f61452dd95a1b49ec0ff15e6ce625abfe154ebca0da` |
| C4/main live | `c9b69b698204a2ef12d8e517bc29e46823433dc98fc6eeee44c3d6c279e3b967` | `c9b69b698204a2ef12d8e517bc29e46823433dc98fc6eeee44c3d6c279e3b967` |
| C4/main injected | `0e5ecb0b8277344c0513339fb02080d2632584249293b6e8381824724d3c1caa` | `5e624d10981d19730120353bef1c09fcf7cad33a2273a2a0044ff52bedefe2fc` |

geometryKey equals visualKey in the retained implementation. Their full serialized values are compared through SHA-256 below (the plan arrays and raw differences are also retained).

| Cell | Injected plan key | Live geometry/visual SHA-256 | Injected geometry/visual SHA-256 |
| --- | --- | --- | --- |
| C1/main | `9e05fe8330ef707bfb9ec7cbcfad7bb13a343feb452fc026fa22f77497574b8f` | `779ab33d082056f3aa2d48f784845316e55e0942daf8768fa703d789873aff03` | `9fec242208c1b8ba6fbf7456b8f5643c89e42184844f4977c993f42ae1fe0b8c` |
| C3/variant | `eb34e490f3227118f39ca7ec39bddfe7807bcba3429b068a7f3bf66553170f93` | `d2944fc2cfa69516465295a0be0bef3bdd212d7fd323b367585c4cc608b05aee` | `804ef603d0e36d99e4d44b5882e6fdf5e05824ccad4801a462734239d9fb0639` |
| C4/main | `697a772dd940c6919aa8e14041cbaf94ab95b611c5d1f668b9862e23baeb5223` | `f489d03aa1d689e40edc539942e6ae3de3fb313541b7052b77828f06d811c797` | `18dcfda978f6284aa142c6e4cf69193108c6564a210277bcb07f3ad6c83a5104` |

Both pages use the 17:20 origin with weather null and date 2026-10-04; full facts and origin records are in equivalence.json. Raw gzipped plans for all six snapshots, mismatch-C1-main.json, mismatch-C3-variant.json and mismatch-C4-main.json preserve the differences. For C1, compare-saved-C1.json finds 398,547 scalar/missing differences after echo reset. Input collection lengths agree (sides 2,558; frontages 8,290; bays 10,722; doors 2,051; poles 968; lamps 446; trafos 132; spans 1,210). input-gap-C1.json records numeric input differences up to 4.440892098500626e-16 and no nonnumeric base-input difference.

rejection-gap-C1.json identifies 276 baked carriageway rejections versus zero live. The baker's snapshot leaves clearance active while live deferred planning occurs after releaseClearance. An evidence-only seed → releaseClearance → cold origin → C1 probe restores all eight pass counts and every rejection counter. It still has 9,923 numeric differences, maximum 5.684341886080802e-14, and normalized SHA 9c6c0b02b3692897aca7afbb703972a5fd5ac92a1fa84129881ecc6909411ac8 versus the live SHA above. release-probe-C1.json and release-probe-diff-C1.json preserve that narrower result. The probe is outside the handoff bake; its first normalization attempt encountered a frozen plan after saving the raw gz, and a separate read-only comparison produced these JSON results. It is not an accepted fix or an equivalence pass.

The diagnostic command on an owned server exited 1 for 7 console resource-404 messages. Gameplay invariants were all zero, with 74 vehicles and 36 walkers. Its bounded pinned-base replay exited 1 with the same 7 messages and zero gameplay invariant violations (base-diag.json confirms the base overlay was active throughout). These errors are base/env. diag.log and base-diag.log retain renderer and timings; both servers and browsers closed. Diagnostic timing is not a performance claim.

## Commands and tests

Every long command was bounded with timeout --signal=TERM --kill-after=5s. Paths in the exact acceptance commands use OUT=/Users/macstudio/hp-world-work/jobs-out/GBRb. No full suite was run.

| Bound | Command | Exit / evidence |
| ---: | --- | --- |
| 600 s | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5bpln_injection.test.mjs on pinned production index | 1; base-red.tap and base-red-exact.log; 3 pass / 26 behavioral fail; no setup/import failure |
| 600 s | Same A1 command and same file on final candidate | 0; final.tap/final.exit; 29 pass / 0 fail / 0 skip / 0 TODO |
| 600 s | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_bench.test.mjs | 0; final-focused.tap/final-focused.exit; 41 pass / 0 fail / 0 skip / 0 TODO |
| 900 s | node $OUT/capture_facts.mjs | 0; capture.log; complete/closed capture.json with 187 observations |
| 5400 s | node tools/gfx/street_bake.mjs --out $OUT/plans --profiles T3,T2,T2M,T1 --capture $OUT/capture.json --workers 8 | 0; bake.log/bake.exit; 116/116 |
| 600 s | Same bake command with --resume | 0; resume.log/resume.exit; verified=116 pending=0 |
| 1800 s | node tools/gfx/street_oracle.mjs --mode async --profile T3,T2,T2M,T1,T0 --facts '<golden-origin JSON>' --out $OUT/oracle-final --gz | 0; oracle-final.log/oracle-final.exit and oracle-verified.json |
| 3000 s | node $OUT/equivalence.mjs --plans $OUT/plans | 1; equivalence.json/equivalence.log; three required mismatches |
| 600 s | node tools/diag.mjs --port <owned-port> --quality lite --software | 1; diag.log/diag.exit; identical resource errors on base |
| 180 s | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f05e4f2b5a6ea8e84d20f937bb1975d86b921d6a --json --no-cache | 0; selector.json; full=false, 451/1451 files |
| 5400 s | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f05e4f2b5a6ea8e84d20f937bb1975d86b921d6a --run --no-cache | 1; selector.log/selector.exit; literal line below |
| 300 s/file, 2278 s overall | Pinned-base replay of all 21 failed files, same preloads/cwd, test-concurrency=1 | All 21 completed; base-summary.json, base-results/*.tap; candidate bytes restored exactly |

TEST_SELECT pass=5178 fail=108 files=451 ms=3905408 skip=17

The A1 file SHA-256 is 1bfa7a73e95f92dae046e68ad5ae83bed0a317b8df5e4426bdc9ef815951b6bd in both red and green; A1-test.sha256 records it. On base, the positive query calls the live async planner and the mismatched fixture does not fail in planning. Red is behavioral, not a missing-import proxy. No new/changed street test fails; the final focused total is 70 passing cases.

The selector contains 107 named leaf failures and one failed G17bF DOM parent (108 counted failures). Full TAP-error comparison, with presentation whitespace only, confirms 92 named base/env failures. Fourteen also fail on base but their complete diagnostics differ; one case (390 px night) passes base. Those fifteen are retained as unresolved distinctions and are not waived as identical base/env. The same failed UI file has other failing viewports on both revisions. Full classifications, commands, raw messages and evidence paths are in base-comparison.json and base-summary.json. The earlier short-message comparison reported 94 matches; the final full-error comparison is stricter and supersedes it.

The Linux /proc I1e failure left owned interval fixtures alive after all cases completed in both selector and base replay. Only the verified descendant interval fixtures were terminated (35214/35215 in selector, 50011/50012 in base); failures remain counted. selector-fixture-cleanup.json and base-fixture-cleanup.json record ownership and cleanup. No failure was turned into a pass.

## Exact-name selector audit

base/env means the full base TAP error occurs identically in the candidate diagnostic after presentation-whitespace normalization. base-fails-details-differ and base-pass remain unresolved; this table does not assert that every existing failure is environment-only.

| File | Exact test name | Classification |
| --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | E10 every pinned Git, host or box input declares its environment contract | base/env |
| tests/gfx_xb5b5_contract.test.mjs | immutable authored provenance, pass1/2 bytes, source words and no caller mutation | base/env |
| tests/gfx_xb5bsl_slices.test.mjs | XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 actual original consumer passes inside a three-slot outer environment | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env |
| tests/v2/g17b_cups_tab_dom.test.mjs | 390 px day | base-fails-details-differ |
| tests/v2/g17b_cups_tab_dom.test.mjs | 390 px night | base-pass |
| tests/v2/g17b_cups_tab_dom.test.mjs | 1280 px night | base-fails-details-differ |
| tests/v2/i1e_activation.test.mjs | I1e smoke timeout cleans a real detached grandchild before returning | base/env |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: migration 220 target accepts current catch-up | base/env |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base-fails-details-differ |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild timeout reaps a TERM-resistant detached descendant | base-fails-details-differ |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base-fails-details-differ |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base-fails-details-differ |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real authority setup fault is asserted and all owned disposers run | base-fails-details-differ |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real authority dispose fault is asserted and all owned disposers run | base-fails-details-differ |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild cancellation awaits the resistant detached descendant without timing out | base-fails-details-differ |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild spawn error is bounded and leaves the borrowed owner available | base-fails-details-differ |
| tests/pages/build_pages.test.mjs | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env |
| tests/pages/build_pages.test.mjs | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env |
| tests/pages/glb_parts.test.mjs | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | base-fails-details-differ |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 independent real build outputs clean success, refusal and error siblings | base-fails-details-differ |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 interruption fails the owned child and reaps descendants before scratch deletion | base/env |
| tests/i18n/nx131_js_scan.test.mjs | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | base/env |
| server/test/anticheat_review.test.js | real TOUR stamp router records verified stamp IDs and rejected payloads | base/env |
| server/test/i1a_economy.test.js | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | base/env |
| server/test/i1e_internal.test.js | I1e rejected options and startup timeout leave no generated fixture or child | base-fails-details-differ |
| server/test/nx140_gateway_seq_fuzz.test.js | NX140 observes an asynchronous handler rejection | base/env |
| server/test/nx140_gateway_seq_fuzz.test.js | NX140 seeded valid sequences preserve policies, canary and cleaned memory | base-fails-details-differ |
| server/test/nx143_event_relationship.test.js | NX143 simultaneous drains, new request replay and durable restart keep one completion and gain | base/env |
| server/test/nx143_event_relationship.test.js | NX143 incomplete and uncommitted producer work rolls back without a relationship receipt | base/env |
| server/test/nx143_event_relationship.test.js | NX143 list, reader, relationship write and receipt faults remain retryable and atomic | base/env |
| server/test/nx143_event_relationship.test.js | NX143 ownership and canonical historical attribution reject unknown leads with one terminal refusal | base/env |
| server/test/nx143_event_relationship.test.js | NX143 spoofed client facts, elapsed occurrences and valid bus notices cannot grant points | base/env |
| server/test/nx143_event_relationship.test.js | NX143 both receipt identities are excluded before LIMIT and foreign receipts cannot hide help | base/env |
| server/test/nx143_event_relationship.test.js | NX143 two bounded passes survive 200 permanent refusals and restart before real valid help | base/env |
| server/test/nx144_gift.test.js | NX144 A1 authenticated existing-shape route consumes a committed owned unit and adds +6 | base/env |
| server/test/nx144_gift.test.js | NX144 end to end: purchase mode then unchanged give shape debits the catalog price exactly once | base/env |
| server/test/nx144_gift.test.js | NX144 liked gift applies the shared reducer: +6, consumes one unit and gives no refund | base/env |
| server/test/nx144_gift.test.js | NX144 neutral gift applies the shared reducer: +1, consumes one unit and gives no refund | base/env |
| server/test/nx144_gift.test.js | NX144 disliked gift applies the shared reducer: +0, consumes one unit and gives no refund | base/env |
| server/test/nx144_gift.test.js | NX144 original VN slot refuses a second gift without consuming or rewriting relationship; another NPC has its own slot | base/env |
| server/test/nx144_gift.test.js | NX144 game-day and UTC midnight keep the slot; VN midnight resets it | base/env |
| server/test/nx144_gift.test.js | NX144 optional purchaseId selects a unit; missing, foreign and consumed units never grant or debit | base/env |
| server/test/nx144_gift.test.js | NX144 buy fingerprint separates modes/shops/items and preserves historical give and immutable refusal receipts | base/env |
| server/test/nx144_gift.test.js | NX144 strict authenticated route rejects spoofed fields, modes and malformed IDs without any write | base/env |
| server/test/nx144_gift.test.js | NX144 unavailable catalog item refusal is immutable and binds its request identity | base/env |
| server/test/nx144_gift.test.js | NX144 gift preserves existing talk/trusted hashes, day counters, completions, flags and receipt results | base/env |
| server/test/nx144_gift.test.js | NX144 closed shop refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 wrong sale type refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 outside fixed shop refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 unrelated room refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 expired interior refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 distant cart refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 cart missing geometry refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 cart from interior refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 cart with active interior lacking location refuses with an exact code and zero debit | base/env |
| server/test/nx144_gift.test.js | NX144 accepted world position buys a cart gift at the six metre boundary without interior presence | base/env |
| server/test/nx144_gift.test.js | NX144 fractional server clocks use integer milliseconds for the shared counter rule and preserve give behavior | base/env |
| server/test/nx144_gift.test.js | NX144 locked shop facts are reloaded after authority and active home presence cannot use stale world coordinates | base/env |
| server/test/nx144_gift.test.js | NX144 insufficient funds returns the exact ledger refusal with no debit, aggregate or ownership | base/env |
| server/test/nx144_gift.test.js | NX144 eligible active session and durable age/playtime are rechecked after authority, outside its transaction | base/env |
| server/test/nx144_gift.test.js | NX144 far, sleeping and unrelated-interior NPCs retain owned units | base/env |
| server/test/nx144_gift.test.js | NX144 real NPC80 schedule accepts current/2s latency positions and rejects dry-only shelter spoofing | base/env |
| server/test/nx144_gift.test.js | NX144 durable purchase proof rejects tag tampering | base/env |
| server/test/nx144_gift.test.js | NX144 durable purchase proof rejects price tampering | base/env |
| server/test/nx144_gift.test.js | NX144 durable purchase proof rejects source tampering | base/env |
| server/test/nx144_gift.test.js | NX144 durable purchase proof rejects account tampering | base/env |
| server/test/nx144_gift.test.js | NX144 durable purchase proof rejects amount tampering | base/env |
| server/test/nx144_gift.test.js | NX144 durable purchase proof rejects fingerprint tampering | base/env |
| server/test/nx144_gift.test.js | NX144 durable purchase proof rejects missing_debit tampering | base/env |
| server/test/nx144_gift.test.js | NX144 concurrent same-request buys and competing gives across service instances have one debit/consumption | base/env |
| server/test/nx144_gift.test.js | NX144 rollback at purchase receipt leaves no partial debit, consumption, relationship or event | base/env |
| server/test/nx144_gift.test.js | NX144 rollback at purchase aggregate SQL leaves no partial debit, consumption, relationship or event | base/env |
| server/test/nx144_gift.test.js | NX144 rollback at purchase before commit leaves no partial debit, consumption, relationship or event | base/env |
| server/test/nx144_gift.test.js | NX144 rollback at give state leaves no partial debit, consumption, relationship or event | base/env |
| server/test/nx144_gift.test.js | NX144 rollback at give receipt leaves no partial debit, consumption, relationship or event | base/env |
| server/test/nx144_gift.test.js | NX144 rollback at give before commit leaves no partial debit, consumption, relationship or event | base/env |
| server/test/nx144_gift.test.js | NX144 does not swallow unknown or SQL RangeError (range-prototype) | base/env |
| server/test/nx144_gift.test.js | NX144 does not swallow unknown or SQL RangeError (range-sqlstate) | base/env |
| server/test/nx144_gift.test.js | NX144 durable restart replays purchase/give receipts and cannot consume the unit again | base/env |
| server/test/nx144_gift.test.js | NX144 concurrent new buys obey funds and concurrent buy/give plus per-NPC slot never lose a unit | base/env |
| server/test/nx144_gift.test.js | NX144 flag-off has no IO/routes and stop prevents new work; catalog availability is lazy and fail closed | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 real world-buy + authenticated NPC GET: four debits, +1 each until the +3 cap | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 real 59/60-point purchases: full and discounted receipts each earn one, including the threshold crossing | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 original purchase time selects the operator in both shift directions; SQL milliseconds are floored | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 delayed reconciliation uses the reducer application day and consumes the capped fourth receipt forever | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 same/new request replay and concurrent drains keep one durable gain per purchase | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 pending real purchases drain concurrently, survive a database restart, and cannot reuse a capped receipt tomorrow | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 200 terminal refusals cannot starve an eligible receipt across bounded drains and a disk restart | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 source validates account, kind, exact immutable full/discount item identity and excludes non-purchases | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 query/content faults and relationship rollback leave no receipt or notification and retry cleanly | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 real route rollback, uncommitted source, account/client spoofing never create a gain | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 lazy production map/tables and untouched loader discover all five authored roles | base/env |
| server/test/nx145_world_buy_relationship.test.js | NX145 missing/corrupt map, prices, schedule or paths throw transiently; no terminal null for broken content | base/env |
| server/test/nx90_claim_relationship.test.js | NX90 real converted street favour claim and authenticated GET award the giver +10 | base/env |
| server/test/nx90_claim_relationship.test.js | NX90 foreign, unclaimed and HTTP-spoofed facts cannot grant relationship points | base/env |
| server/test/nx90_claim_relationship.test.js | NX90 relationship rollback leaves no receipt/event and a committed quest retries on state | base/env |
| server/test/nx90_claim_relationship.test.js | NX90 transient source query faults create no refusal receipt and succeed on retry | base/env |

The additional failed parent is G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity; it also fails on base with three subtests, while viewport membership varies. It is not an additional independent product assertion.

## Final scope, handoff and remaining work

final-checks.json verifies the eight-file WRITE_SET including untracked files, append-only KNOWLEDGE, exact place.js blob/import, final source identity, artifact count, unchanged A1 SHA, equal report copies and zero changed-text brand hits. Changed JavaScript uses scanBrandText with the existing validated allowlist; report and appended knowledge use brandHits. No allowlist entry was added. diff-stat.txt records git diff --stat against the pinned BASE. self_review.md records each TASK/A1–A5 item as PASS or FAIL, with the unresolved requirements retained.

GBRc handoff directory: /Users/macstudio/hp-world-work/jobs-out/GBRb/plans. The Mac runner's laptop return location is jobs-out/GBRb/mac/plans. No transfer, push or remote publication is claimed. Only that directory's final manifest is authoritative; earlier attempts and lifecycle-probe plans are excluded. Consumer use remains blocked. A continuation must reproduce releaseClearance's live timing and exact world numeric inputs, rebake under a changed source identity, and rerun all three browser comparisons without expanding echo paths or float tolerances. Existing consumer/golden tools remain read-only for this job.

STATUS: NO-GO: browser equivalence failed C1/main, C3/variant and C4/main
