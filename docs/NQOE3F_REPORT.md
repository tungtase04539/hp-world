# NQOE3F — NQ outfit LOD, bounded T3 templates, and measuring verdict

Branch `mac/NQOE3F`; pinned base `a5ae80c2c46e0183054456b7cfeb8980614c297b`. Started 2026-11-14 19:07 UTC. Evidence E=`/Users/macstudio/hp-world-work/jobs-out/NQOE3F`. No push, deploy, release, installs, network fetches, or child agents.

NQO_PERF_T2M: PASS
NQO_PERF_T3: PASS

This F report carries the new narrow performance verdict. All three original `NQO_PERF_T*` lines in `docs/NQOE3_REPORT.md` remain FAIL as history. ANIM/DRAPE/WEAR are outside this GO: the owner approved all eight outfits for release 1 (“Duyệt hết”), with asset defects assigned to NQOCQ3.

## Input and Step 0

Read CLAUDE.md, relevant KNOWLEDGE §5.8 / storage / testing / ACT1 FPS policy, the NQOE3 report and native evidence, and the MAC_ATTACH release-1 receipt/manifest/owner approval. The supplied final_gate.log:19357 records the orchestrator’s NQOE3 decision. The two named phaseD/jobs spec files were absent from this checkout and supplied inputs; the binding F task and attached decision provided the work requirements.

`git merge --no-ff fix/NQOE3` returned “Already up to date”: that Mac ref still named the pre-NQOE3 candidate. E(NQOE3)/COMMIT.txt records the completed candidate `c0440a16068014d1143aae9a7949ed957f0f8b94`. Merged that recorded candidate into this job’s branch, without changing another branch/ref. The integration merge is `39b790ac3`; its inherited NQOE3 files are separate from the single F fix commit.

Preconditions were checked by file content after the merge and before editing: ASSETS_SHA exactly `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`, an exported NQ_FILES array, and `lite = TIER <= 1` in both preloadN1 and the actor factory. No ancestry/commit identity was used as a precondition substitute.

## Changes

NQ keys nq_hs/nq_hsw/nq_cn/nq_le use lite at TIER 1–2 in preloads, first actor requests, wardrobe/gender changes, and distance ticks. Other outfits retain their tier/distance rule. Remote construction passes the NQ override before the initial request.

T3 admits at most four distinct full NQ templates (key plus gender), shared across preloads, local actors, previews and remotes. Admission is synchronous and follows first request order; duplicates share a slot. Successful full templates keep their session cache slot, preventing crowd/LOD changes from accumulating eight cached full templates. Other NQ templates use lite; a failed full load releases its reservation. This is a stable cache cap, not a nearest-avatar policy.

The restored golden guard requires golden `0120be106238e95d8db230ce960061a1defa15ec` to be an ancestor of the live pin and every scoped asset diff row to be A under assets{,_lite}/n2/nq_*. Missing local objects are the sole allowed envSkip for that guard; no lazy fetch. Economy keeps the NQ exclusion from the legacy sixteen oversize N2 assets and additionally verifies eight unique NQ_FILES with the required prefix.

## Native measurement and results

All NQOE3F performance rendering commands use `node tools/qa/gpulock.mjs run -- ...`; Apple M5 Ultra / ANGLE Metal, no software renderer. Every raw row records __hp.tier and __hp.gpu, plus profile, viewport, pin, frame window, resource counters and request paths. `perf_rows.csv` collects every retained attempt. `runtime-hashes.json` proves the measured candidate runtime is byte-identical to this worktree; `asset-hash-proof.json` verifies all sixteen published full/lite assets against the MAC_ATTACH manifest.

Cold A uses the pinned-base source snapshot; cold B uses the merged/fixed source snapshot. Both read the same local release-1 asset bytes; legacy assets are unchanged between the golden pin and live pin. For the three ABBA pairs, the original certificate method uses one B-source browser and switches the eight fixture looks between none (A) and all eight (B), isolating the outfit cost. All eight gendered looks occupy eight live fixture avatars, spaced 1.2 m in the square. The existing local server-authoritative position/correction and NQ wire APIs are retained; there is no public-server write.

T2M=390×844, DPR1, touch, tier2, CPU×1; T3=1280×720, DPR1, tier3, CPU×1. Final capture waits for all sixteen landmark builders (pending=0), then measures ≥180 actual rendered frames over ≥3 seconds per row. One independent fresh boot each A/B measures cold memory; T3 also has three complete ABBA pairs for steady frame p95. No whole three-view 400-second certificate matrix was rerun.

Final FPS follows the existing KNOWLEDGE/ACT1 protocol: Chrome vsync/frame limits disabled and the identical QA-only `frameDue(){return true}` response on A and B. Product scheduler files are untouched. The initial capped capture is retained at perf/T3: its median row p95 ratio was 1.0721 (FAIL), despite better B CPU time; capped scheduling quantized rendered intervals. The intermediate uncapped/60-frame capture is retained at perf/T3-uncapped; final measurements additionally wait for landmark readiness and use the longer sample window. These method changes are explicit, not product fixes.

| Profile | Cold A MiB | Cold B MiB | B−A MiB | Per added template | Full NQ requests | Verdict |
|---|---:|---:|---:|---:|---:|---|
| T2M | 1124.986 | 1236.352 | 111.366 | 13.921 ≤70 MiB | 0 | PASS |
| T3 | 1244.323 | 1476.739 ≤1536 | 232.416 | — | 4 | PASS |

T2M’s absolute memory remains above 450 MiB because A is inherited-over; the binding F gate is the measured per-template delta. Resource MiB is the production stats.bytes texture+geometry+render-target estimate. The inherited unknownTextures counter is retained, not treated as zero.

| T3 ABBA pair | A frame p95 ms (median) | B frame p95 ms (median) | B/A | ≤1.05 |
|---|---:|---:|---:|---|
| 1 | 16.550 | 14.950 | 0.90332 | PASS |
| 2 | 16.500 | 12.450 | 0.75455 | PASS |
| 3 | 16.750 | 12.350 | 0.73731 | PASS |

Fresh-boot frame p95 is also retained: 16.800→17.900 ms (ratio 1.06548). The frame comparison above uses the three steady ABBA pairs; fresh boots supply the cold-memory observation.

## T1 programs and release-1 display

T1 fresh capture reproduced +2 programs (98→100). `t1-programs.json` identifies exactly `lm_museum_zinc` / MeshPhongMaterial on lmp_baotang_zinc and `lm_sign` / MeshLambertMaterial on lmp_baotang_sign. Neither is a skinned/morph NQ program. A had not yet compiled these deferred museum surfaces; B had. This is the landmark readiness/compile timing difference; no unrelated runtime fix was made. Original 101→103 history remains unchanged.

Far avatars on T1/T2M render as markers, accepted for release 1; near avatars show the outfit. No far-body or visual defect gate was reopened. The full-body T1 cử nhân female sheet from E(NQOE3)/anim/nq_cn_female_T1.png now occupies the requested E(NQOE3)/owner/art_cn_female_T1_sheet.png path (that owner path was absent on this Mac), with a copy at E/owner/art_cn_female_T1_sheet.png. Viewed the native sheet and verified head-to-feet framing; source/destination SHA-256 is in owner-sheet.json.

## Tests and selected regressions

The new Node-only regression fails by assertions on the pinned base in both invocation modes (4 fail, zero skip), and passes after the fix. It checks the tier decision for all four NQ and non-NQ keys, real preload/actor requests at all three tiers, duplicate sharing, both genders, repeated near/far changes, and clearing/reapplying NQ. The first statement self-loads the register; repository modules are dynamic imports after it.

Changed/merged NQ test files: plain node --test runs total 37 pass / 0 fail / 0 skip; with --import ./tests/net/register.mjs the same tests pass (28 plus the nine ride tests). Final NQ14 plain/preload each 12/0/0. Focused N1 preload/rig/remote and economy checks pass. Task4 storage objects are present, so its envSkip was not used.

Required acceptance command with register and concurrency=1: 692 pass / 1 fail / 0 skip. The one failure is tests/nq/nq13_integration.test.mjs:217: offGraph reports the exact same two reachable expressions in unchanged js/lm/idle_build.js at offsets 26202 and 26373 on base and candidate. `nq13_base.tap` proves the identical base failure; classified base/env under the MAC TEST RULE. No new acceptance failure.

To eliminate the ten inherited missing-Meshy-fixture skips, acceptance sets NQOD5_MESHY to E/nqod5-fixture. All eight bodies derive from the manifest-verified published GLBs. The legacy QA adapter receives losslessly decoded meshopt buffers and its expected original clip aliases; geometry, skin and animation samples are unchanged. Runtime GLBs are untouched. This fixture adapter deliberately uses the same source body at both URL tiers, as the existing helper already does; it is a contact/regalia test input, not GPU lite evidence. No extra Node preload is required. Fixture provenance is in nqod5-fixture-proof.json.

`node tools/check_assets.mjs`: exit 0, 108 full/lite pairs present. The old origin/assets-storage ref is informational; no ref was moved/fetched.

Selector command (timeout 5400s): `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a5ae80c2c46e0183054456b7cfeb8980614c297b --run`. Full=no; existing selected browser tests run headless as selected (the XB2C functional health fixtures use their existing SwiftShader mode; no GPU performance claim comes from them). Slot waiting is recorded and is not a NO-GO reason. The initial read-only --json probe used a 300s timeout and completed immediately; the required --run and subsequent probes use 5400s. The Darwin quarantine line is base/env; Linux CI reruns it.

```text
TEST_SELECT_INFO base=a5ae80c2c46e0183054456b7cfeb8980614c297b changed=14 selected=761/1819 full=no graph_ms=622 parsed=5242 reparsed=0
TEST_SELECT pass=1878 fail=6 files=211 ms=942999 skip=4
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Selected failures and final dispositions:

- `server/test/i1a_economy.test.js`: base/env — identical base failure; server_i1a_base.tap: same ENOENT mkdtemp /work/i1a-restart-XXXXXX at line51; candidate control server_base_env_candidate.tap; Linux-only fixture path on Darwin

- `server/test/i1e_internal.test.js`: base/env — identical base failure; server_i1e_base.tap: same ENOENT open /proc/self/task/<PID>/children at line31; candidate control server_base_env_candidate.tap; Linux-only fixture path on Darwin

- `server/test/nx140_gateway_seq_fuzz.test.js`: base/env — identical base failure; server_nx140_base_evidence.tap and server_nx140_candidate.tap; same three assertions, replay verification false and child-rss-ceiling at resource-baseline; nx140-base-comparison.json (matched preinstalled dependencies)

- `server/test/nx197_social_gate.test.js`: resolved — native Node/V8 crash in four-worker run; original serial-mode rerun passes all 18 tests; server_nx197_candidate_rerun.tap 18/0/0; server_nx197_base.tap 18/0/0; original native failure Check failed: end > addr in V8 ThreadIsolation (no assertion failure)

- `tests/a10_lm_night.test.mjs`: base/env — identical base failure; a10_base.tap; same spire 94c858a3… and roseWindow a1934bed… vertex hashes against the same expected goldens

- `tests/e10_hermetic_census.test.mjs`: base/env — identical base failure; e10_base_git.tap and e10.tap; same two host/pinned-Git input findings

- `tests/gfx_xb2c_health_world_t1.test.mjs`: base/env — identical base failure; health_world_base_matched.tap; same missing /assets_lite/horizon/land.png 404 with identical local inputs; normalized proof health-base-comparison.json. Supplied shared assets make both base profiles pass (health_world_base.tap).

- `tests/gfx_xb2c_health_world_t3.test.mjs`: base/env — identical base failure; health_world_base_matched.tap; same missing /assets/horizon/land.png 404 with identical local inputs; normalized proof health-base-comparison.json. Supplied shared assets make both base profiles pass (health_world_base.tap).

- `tests/gfx_xb5bsl_slices.test.mjs`: base/env — identical base failure; selected_node_base.tap:113; same 206449 bytes, actual c665cb47… vs expected 8344fb6b…

- `tests/ltstadafu_artifacts.test.mjs`: base/env — identical base failure; selected_node_base.tap:44; same two idle_build.js offGraph expressions/offsets

- `tests/ltstadext_integration.test.mjs`: base/env — identical base failure; selected_node_base.tap; both default tiers fail hook_probe.mjs:84 with 7 !== 4

- `tests/net/nqod1_costume.test.mjs`: resolved — mandated Task2 oracle updated, targeted rerun passes; nqod1_after.tap; twelve pass, zero fail/skip, minimal old full-LOD oracle updated under NQOE3F Task2 and the explicit outside-WRITE_SET oracle exception

- `tests/nq/nq13_integration.test.mjs`: base/env — identical base failure; nq13_base.tap; same idle_build.js expressions at offsets 26202/26373

- `tests/nx142_lm_budget.test.mjs`: base/env — identical base failure; selected_node_base_more.tap; both tiers fail unchanged total+flames<=LM_TOTAL_BUDGETS at line91

- `tests/nx86_mackit_negative_fixture.test.mjs`: base/env — identical base failure; selected_node_base_more.tap; same four failures because Darwin libc has no prctl

- `tests/pages/build_pages.test.mjs`: base/env — identical base failure; pages_build_base.tap, pages_deploy_guard_base.tap, pages_oversize_base.tap: identical 37 source-context findings and dry-run exit 1 != 2; pages-base-comparison.json

- `tests/pages/glb_parts.test.mjs`: base/env — identical base failure; pages_build_base.tap, pages_deploy_guard_base.tap, pages_oversize_base.tap: identical 37 source-context findings and dry-run exit 1 != 2; pages-base-comparison.json

- `tests/pages/txp2b_rewrites.test.mjs`: base/env — identical base failure; txp2b_base.tap and txp2b_rerun.tap: same ten failed cases, shared local clone hits 30-second timeout then leaves nonempty destination; txp2b-base-comparison.json

- `tests/v2/g3a_isolation.test.mjs`: base/env — identical base failure; selected_v2_base.tap; same named integration/offGraph assertion fails on the pinned base, no source/test changes in that area

- `tests/v2/g3c_isolation.test.mjs`: base/env — identical base failure; selected_v2_base.tap; same named integration/offGraph assertion fails on the pinned base, no source/test changes in that area

- `tests/v2/g4a_isolation.test.mjs`: base/env — identical base failure; selected_v2_base.tap; same named integration/offGraph assertion fails on the pinned base, no source/test changes in that area

- `tests/v2/g4b_isolation.test.mjs`: base/env — identical base failure; selected_v2_base.tap; same named integration/offGraph assertion fails on the pinned base, no source/test changes in that area

- `tests/v2/g4c_isolation.test.mjs`: base/env — identical base failure; selected_v2_base.tap; same named integration/offGraph assertion fails on the pinned base, no source/test changes in that area

- `tests/v2/g4d_isolation.test.mjs`: base/env — identical base failure; selected_v2_base.tap; same named integration/offGraph assertion fails on the pinned base, no source/test changes in that area

- `tests/v2/g4e_isolation.test.mjs`: base/env — identical base failure; selected_v2_base.tap; same named integration/offGraph assertion fails on the pinned base, no source/test changes in that area

- `tests/v2/i1c_qa.test.mjs`: base/env — identical base failure; selected_v2_base_more.tap; same actual offGraph assertion fails on pinned source

- `tests/v2/i1e_activation.test.mjs`: base/env — identical base failure; selected_v2_base_more.tap; same Linux /proc process census failure and leaked fixture hang on base. Four exact session-owned fixture PIDs were verified and stopped; fixture-cleanup-ownership.json records cwd, start identity and ancestry. i1e-helper-base-env.json directly confirms identical ENOENT/scandir /proc errors on both sources using a child that exits normally.

- `tests/v2/i1e_proof.test.mjs`: base/env — identical base failure; i1e_proof_base_graph.tap; same actual offGraph unknown expressions on the pinned base; only the failed graph case is selected in this control

- `tests/v2/nx07_migration_scope.test.mjs`: base/env — identical base failure; nx07_base.tap; both failed targets reject darwin in NX75 assertSupervisorHost: readable /proc + prctl required. Control selects only the two failed cases.

- `tests/v2/nx21_port_isolation.test.mjs`: base/env — identical base failure; nx21_base.tap; identical 33 failed NX21 assertion names (plus the same nested G3a/G3c failures), verified in nx21-base-comparison.json

- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: base/env — identical base failure; nx75_nx76_base.tap; identical failed assertion set, Linux /proc/prctl supervisor requirements and their readiness fallout; failed-case names verified in nx75-nx76-base-comparison.json

- `tests/v2/nx76_phone_fixture_ownership.test.mjs`: base/env — identical base failure; nx75_nx76_base.tap; identical failed assertion set, Linux /proc/prctl supervisor requirements and their readiness fallout; failed-case names verified in nx75-nx76-base-comparison.json

- `tests/world1_ridge_dragons.test.mjs`: base/env — identical base failure; selected_node_base_more.tap; same actual 170ccab5… vs expected c9644952… builder hash

The selected I1e cleanup fixture reads Linux /proc and left its two-process fixture alive on both candidate and base. The base control hit its explicit 300s timeout. Stopped exactly the four fixture PIDs 5449/5438 and 25605/25586 with SIGTERM after verifying session ancestry, cwd inside this worktree/E, and start identity. For the already-orphaned base worker, saved pre-timeout ancestry was bound to the same start time/cwd before signalling. The selector then continued. fixture-cleanup-ownership.json records the checks; no process belonging to another job was signalled.

The original exact-command run completed root/net, v2, Pages and other groups, then entered 241 serial server files. To finish within the active job window, it was deliberately interrupted with exit 143 after 30 server files, and its remaining 211 selected server files continue through the same test_select.runTests implementation with concurrency=4 (timeout 5400s). The continuation reuses this job’s already-waited test batch, honours the selector’s serial/exclusive configuration, and repeats one boundary file. No test assertion or product result was suppressed. The terminal TEST_SELECT line above belongs to that continuation, not the interrupted original invocation.

Completed original group totals (raw, before base/env dispositions and the NQOD1 targeted fix): root/net 1955 pass / 16 fail / 31 skip / 1 TODO; v2 2710 / 60 / 2; Pages 517 / 13 / 0; other 1540 / 1 / 25. The original server prefix has no failed cases. All 29 failed files from completed groups have an explicit final disposition above; 28 reproduce on base, and NQOD1 passes after its mandated oracle update. Selector skips belong to existing environment/fixture gates; the required acceptance and changed tests have zero skip.

Before interrupting, selector-continuation-ownership.json records every process-group member’s exact start identity, ancestry to this session shell, and cwd inside this worktree/E; those identities were revalidated immediately before SIGTERM to this own group. No other job was signalled. selector-coverage.json partitions the final selection: 549 completed files before continuation, 211 resumed files, one Darwin base/env quarantine, and one supplementary CIFIX89 test; uncovered=[] once continuation completes.

Final stable selection: 762/1819, full=no, 17 changed paths including inherited Step0 files. It adds only tests/nq/cifix89_ride_ci.test.mjs to the original selection; both its plain Node and preloaded reruns pass (cifix89_extra.tap). The NQOD1 oracle file was already selected; nqod1_after.tap supplies the passing final rerun after its minimal Task2 update. No full suite was run.

The browser-health base control uses exact pinned source and the same missing local model/image inputs as the checkout. Only ephemeral ports and asset-pin query strings are normalized when comparing the identical missing horizon image 404s; base-health-source-proof.json and health-base-comparison.json retain the proof. With the supplied shared asset inputs, both base profiles pass, confirming the missing-input cause. No product asset or browser assertion was edited.

Additional E10 census check has the same two ungated-input findings on base and candidate (gfx_gfx2fixa_draw host path; nqocq3_quality pinned Git input). `e10_base_git.tap` / `e10.tap` preserve them; no unrelated gate was relaxed.

The two selected Pages build/GLB-part checks and stub dry-run guard reproduce the same 37 inherited source-context findings on the pinned base, including the identical dry-run exit 1 versus expected 2. pages-base-comparison.json compares each assertion result; the guard uses stub_wrangler and performs no deployment or account login.

The Pages TXP2b fixture fails identically on base and candidate: its shared local Git clone reaches the unchanged 30-second timeout, and the remaining nine dependent cases find the resulting nonempty destination. txp2b-base-comparison.json verifies all ten identical failed cases; no source-text check was changed.

Server continuation controls: I1a durable reopen requires /work and I1e cleanup reads /proc/self/task/<PID>/children. Both fail with the same ENOENT on the pinned base and candidate, including identical assertion locations; only the process ID is normalized. server-base-env-comparison.json, server_i1a_base.tap, server_i1e_base.tap and server_base_env_candidate.tap retain the proof. No server source or assertion was edited.

The completed server continuation reports TEST_SELECT pass=1878 fail=6 files=211 ms=942999 skip=4. Five failed assertions (I1a, I1e and three NX140 cases) match the pinned base. NX140 uses the same preinstalled server dependencies on both sides; replay verification is false at the same assertions, and the resource case fails child-rss-ceiling/resource-baseline. nx140-base-comparison.json retains matching sanitized outcomes. An initial base diagnostic lacked the ignored node_modules link; it was excluded after linking the existing worktree dependency directory, with no install/fetch or source edit.

The sixth continuation failure is NX197’s native Node/V8 ThreadIsolation abort, “Check failed: end > addr”, during the four-worker run. It is not classified as an identical base failure: the original serial mode passes 18/0/0 on both base and candidate (server_nx197_base.tap / server_nx197_candidate_rerun.tap). No assertion or runtime code was changed for this rerun. All selected files have complete coverage and a passing final result or the binding base/env disposition.

## Test oracles updated

Authority: binding NQOE3F Tasks 1/2/4 and MAC HOST RULES “TEST ORACLES OUTSIDE WRITE_SET”. The NQ14/economy/ride edits are within the F write set. The one NQOD1 oracle outside that set is covered by the explicit test-oracle exception; no unrelated assertions were changed.

- tests/nq/nq14_tour.test.mjs:26 retains the exact frozen golden pin. :32 previously accepted either zero or 48 live-pin mismatch errors; now requires a clean normalized live manifest, paired with the mandatory ancestry/only-A-NQ diff guard at :40–48. :34 retains the two bad-boot/bad-pin negatives against that clean baseline. Task4 mandates this restriction.

- tests/net/economy_review.test.mjs:86 retains the NQ prefix exclusion and sixteen legacy assets. :87–89 add a required declaration, eight unique entries, and the NQ prefix check. Task4 mandates these additional assertions.

- tests/nq/nqod5_ride.test.mjs:33 replaces the old `lite ? lite : full` expectation with lite for distant/tier≤2/cap-excess templates and full for the first four eligible T3 templates. :21 indexes those fixture requests and renames the description accordingly; :7 imports the tier helper. Task2 explicitly requires lite beyond the full cap. All palm/hip/foot/knee/helmet/regalia assertions remain unchanged; all eight real fixture cases pass.

- tests/net/nqod1_costume.test.mjs:96–97: old near expectation `full` and full URL for every key/gender → lite and lite URL for the female templates after the four male templates fill the cap. :101 adds the exact four-full-request bound; the active-override and no-split assertions remain. Authority: NQOE3F Task2 explicitly mandates lite beyond four full templates; MAC HOST RULES permits the minimal old-behaviour oracle update outside WRITE_SET. `nqod1_after.tap`: all twelve tests pass.

## Scope, evidence, and final audit

The F fix changes only js/n1_character.js, js/net/remote_avatars.js, tests/nq/nq14_tour.test.mjs, tests/nq/nqod5_ride.test.mjs, tests/nq/nqoe3f_lite.test.mjs, tests/net/economy_review.test.mjs, the authorized tests/net/nqod1_costume.test.mjs oracle exception, docs/NQOE3F_REPORT.md and three added lines in KNOWLEDGE §5.8. Step-0 inherited NQOE3 pin/registry/tool/report changes are retained by the integration merge. No asset binary or GPU harness/evidence file is committed.

## Incidental

None. No census assertion, source-text checker, build_pages tool, unrelated test or runtime module was edited. Report copies at repo docs/NQOE3F_REPORT.md, E/docs/NQOE3F_REPORT.md, and E/NQOE3F_REPORT.md are byte-identical. Final fix commit receipt is E/COMMIT.txt; the commit uses the required gpt-6.1-sol co-author trailer.

Completed 2026-11-14 20:59:04 UTC; elapsed 112.1 minutes including the recorded 20.0-minute Mac-wide slot wait (92.1 minutes excluding that wait).

STATUS: GO
