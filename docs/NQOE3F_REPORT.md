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

# NQOE3FFU — follow-up addendum (15 November 2026)

This addendum supersedes NQOE3F's first-come session-slot policy and its uncapped T3 p95 claim. The preceding NQOE3F report is retained as history. The new claim concerns the production capped scheduler on Apple M5 Ultra only.

Branch `mac/NQOE3FFU`; pinned base `d2a77cf7b889a4b4c4c485865febdddc0ee1e876`; evidence E=`/Users/macstudio/hp-world-work/jobs-out/NQOE3FFU`. File-content preconditions passed: `NQ_FULL_TEMPLATE_LIMIT`, `templateLite(` and the existing lite regression are present. Read CLAUDE.md, KNOWLEDGE §5.8 and the supplied MAC_ATTACH owner/release/reference inputs. No push, deploy, release, install, network fetch, or child agent was used.

## Slot policy and regression

T3 retains four full NQ templates, including pending allocations and both genders. A local tick omits distance, as in `js/main.js`; remote ticks supply their measured distance. The first local owner keeps priority over previews. The NQOE3FFUFU polish below replaces this automatic role inference with an explicit game-player mark. A fifth distinct local look reserves a full slot and demotes the remote slot with the greatest minimum user distance. Every user of a shared victim is demoted. The victim finishes its lite transition and disposes its full resources before the replacement full load starts.

Reference leases survive distance LOD changes. Appearance changes and final disposal release them; the last user frees the template's geometry/materials/textures/skeleton. An NQ wardrobe change keeps the old actor visible until a lite bridge is ready, then frees the old full allocation and loads the new full look. Returning to an ordinary outfit keeps the old actor until the ordinary replacement is ready. The cap remains four.

The two new isolated Node probes cover five distinct looks with the fifth local, the farthest shared victim, loaded and deferred full requests, maximum four live full allocations, the visible actor during a deferred wardrobe bridge, shared-last-user disposal, gender/look changes and slot reuse. They fail on the pinned base with local `lite` versus required `full`, in both invocation modes; `fails-on-base-shipped-{plain,preload}.tap`. These are Node-only gates.

## Lite rebake and near-distance review

Rebaked only cn/hsw male/female from the exact full release-1 donor blobs at `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`, verified against the attached manifest. No network donor was fetched. Full hand triangles (hand weight > .15), front midface triangles, and the female robe's vulnerable outer-back/front-skirt panels are retained with their original position, UV, normal, joints and weights. Remaining geometry uses locked-border endpoint simplification, restores source attributes, and is losslessly meshopt packed. Original clips, bind matrices and skin contracts are retained. All maps are source chart/region filtered PNGs at 1024×1024.

| Lite asset | Triangles | Bytes | Protected hand / face triangles | Output SHA256 prefix |
|---|---:|---:|---:|---|
| nq_cn_female | 14,873 | 5,547,204 | 1825 / 2092 | c5ec24de11ae88ab |
| nq_cn_male | 14,564 | 4,876,400 | 3004 / 1337 | 35e5b09142857ccb |
| nq_hsw_female | 14,503 | 5,217,896 | 2306 / 2960 | 974a5df947191cff |
| nq_hsw_male | 14,214 | 5,165,452 | 2669 / 1091 | 999ea408c7296c6c |

`REBAKE_MANIFEST.json`, `rebake-final.mjs`, `geom.mjs` and `pack.mjs` retain source/output hashes, masks, attempts, texture reports and a reproducible offline protocol. Topology diagnostics are retained, including existing non-manifold source edges and the increased non-manifold counts after reduction; this is not a watertight-mesh or animation/drape certificate.

Reviewed at 3 m in the actual world with current N1 rigs, product lighting/materials and native Metal. Columns are full / original published lite / rebaked lite; rows are front / back. The 390×844 render target is a phone-sized comparison on the Mac, not a physical phone measurement. Protected hands retain their contours, face/shoe maps are cleaner, and the visible female back and front-skirt tears are removed. Lite silhouettes and fabric folds remain coarser than full.

- [Supplied owner reference](jobs-out/NQOE3FFU/owner/reference_cn_female_full_vs_lite_phone.png) (owner-supplied reference; copied from MAC_ATTACH by NQOE3FFU).
- [Female cn full/original-lite/rebaked-lite, near front/back](jobs-out/NQOE3FFU/owner/nq_cn_female_AB_near.png) (captured by NQOE3FFU).
- [Male cn near front/back](jobs-out/NQOE3FFU/owner/nq_cn_male_AB_near.png) (captured by NQOE3FFU).
- [Female hsw near front/back](jobs-out/NQOE3FFU/owner/nq_hsw_female_AB_near.png) (captured by NQOE3FFU).
- [Male hsw near front/back](jobs-out/NQOE3FFU/owner/nq_hsw_male_AB_near.png) (captured by NQOE3FFU).
- [Requested female full-vs-lite phone sheet](jobs-out/NQOE3FFU/owner/art_cn_female_full_vs_lite_phone.png) (captured by NQOE3FFU).
- [Female cn lite vs hs full](jobs-out/NQOE3FFU/owner/art_lite_cn_female_vs_hs_full_pc.png): captured by NQOE3FFU; the original second reference named by the spec was absent from MAC_ATTACH. It is not presented as the missing owner original.

These four rebaked lite GLBs are committed in the game source tree, but are **NOT on the rel1 asset branch** at `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. They reach players only after an **assets-branch commit + `ASSETS_SHA` bump**, the RGBUILD2 integration step. `ASSETS_SHA` is unchanged here: QA served the committed replacements locally, with request hashes in `served-nq-bytes.jsonl`. This job performs no publication. The full SHA-256 values are pinned in the NQOE3FFUFU table below.

## Capped T3 p95 and cold memory

Only Apple M5 Ultra was available: native arm64 macOS, ANGLE Metal, `__hp.tier=3`; each row also records `__hp.gpu`, renderer, profile, viewport, frame window and bytes. Every real GPU command runs through the repo gpulock and the host's shared Apple GPU lease. No D3D11, SwiftShader or CPU-throttle phone claim is made.

Protocol: `capped-cert.mjs` adapts the existing NQ certificate harness outside Git. It serves the worktree and exact pinned donors on ephemeral loopback ports, blocks external HTTP, and uses only `--use-angle=metal` as a Chrome GPU option. The product `js/frame_cap.js` is byte-identical to base; there is no QA `frameDue` override and no uncapped/vsync-disable flag. Eight simultaneously live, server-authoritative fixture avatars occupy the 1.2 m square grid. A=all eight looks none; B=all eight gendered NQ looks. Source, seed, camera, tier and viewport are held constant at 1280×720 DPR1.

After each switch, wait for model-load count to stay flat for 3 s, at least 16 completed procedural landmarks with zero pending jobs, then 5 s settle. Each observation waits for at least 360 rendered hooks and 6 s, then reads `gfx.stats.window` and fully drained `gfx.stats.bytes`. Five ABBA pairs run as two sequential browser batches (pairs 0–1 and 2–4) to stay inside the host browser lifetime. Two fresh A/B boots separately measure cold memory. Earlier partial/older-byte attempts are retained but excluded from the final verdict.

T3 capped p95: PASS. Median pair ratio 1.000000; worst pair 1.002985 ≤ 1.05. Across individual windows, median A=16.75 ms, B=16.70 ms (ratio 0.997015). This refresh-interval quantization/jitter is not a speedup claim. Each recorded window contains 360–361 rendered frames; all 22 observations are valid with zero JS/HTTP errors.

| ABBA pair | A p95 ms | B p95 ms | B/A |
|---|---:|---:|---:|
| 1 | 16.75 | 16.75 | 1.000000 |
| 2 | 16.75 | 16.70 | 0.997015 |
| 3 | 16.75 | 16.75 | 1.000000 |
| 4 | 16.75 | 16.80 | 1.002985 |
| 5 | 16.75 | 16.70 | 0.997015 |

Cold A=1292.97 MiB; cold B=1525.57 MiB ≤ 1536 MiB (10.43 MiB headroom). Memory is the certificate's GPU resource estimate: texture + geometry + render-target bytes. B pair counters stay ≤650 calls and ≤6M triangles. The final result is CAPPED_T3_VERDICT.json, combining perf-T3-shipped-01/perf.json and perf-T3-shipped-234/perf.json with the unchanged repo perfVerdict on the 20 ABBA rows. The two cold A/B rows are checked separately; individual split-harness files correctly remain incomplete certificates. The combined narrow gate passes. shipped-runtime-hashes.json and the summary bind runtime/assets/harness bytes; older final/deliverable/partial attempts are excluded.

This is the requested narrow square follow-up gate. It does not replace the original three-view/device certificate. A capped p95 near the refresh interval supports the capped regression ratio; it does not establish uncapped GPU throughput. KNOWLEDGE documents this protocol and withdraws the earlier uncapped claim.

## T2M zero-full-request evidence

Native Mac T2M probe: __hp.tier=2, __hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version), 390×844 DPR1/touch emulation, eight dressed remotes and a lite local actor. Exactly eight distinct assets_lite/n2/nq_ URLs and zero assets/n2/nq_ requests; zero JS/HTTP errors. T2M_ZERO_FULL.json and T2M-counts-shipped/{perf,probe}.json retain the counters and identities.

The zero-full-NQ-request claim is proven by the mocked loader probe at tiers 1 and 2 plus the Mac request counts. It is not inferred from screenshots or presented as a physical-phone result.

## Verification and regression selector

Acceptance commands, both with exit 0, 38 pass / 0 fail / 0 skip:

```sh
node --test tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs
node --import ./tests/net/register.mjs --test tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs
```

Logs: `acceptance-{plain,preload}-shipped.tap`. The new test self-loads register first and dynamically loads Three/js modules. `node tools/check_assets.mjs` exits 0 (`check-assets-final.log`): all 108 full/lite pairs exist at the pinned SHA. The checker verifies pinned availability; the new Node integration test separately verifies the replacement binaries, protected source regions, meshopt, 14.9k triangle budget, 1024 PNGs and unchanged clips/skins.

Required selector invocation: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2a77cf7b889a4b4c4c485865febdddc0ee1e876 --run`. No full suite was run. Selected existing browser-driven tests run headless as selected. The original run starts `selected=563/1888 full=no`; the Darwin watchdog quarantine is base/env. Waiting for the Mac test slot was honored.

```text
TEST_SELECT pass=5498 fail=21 files=562 ms=3538211 skip=123
```

Supplemental selector after the three additional tests selected by KNOWLEDGE/report changes:

```text
TEST_SELECT pass=1013 fail=12 files=75 ms=444465 skip=18
```

Final stable selection: 566/1888, full=no; the original seven-path selection reconstructs to 563/1888. The supplement covers all three newly selected files (e9_xq_labels, gfx_gbrhffu_handoff, solo_public) plus its related selected regressions. One unchanged Darwin watchdog file is quarantined as base/env by the host. selector-final-delta.json and selector-coverage.json reconcile the final file set. No selector FULL was requested or run.

All remaining selected failures are reproduced on the exact pinned base, with matching assertion locations, expected/actual values and failure reasons. base-env-comparison.json verifies the findings and equal unchanged test-source hashes. PID, wall-clock and RSS magnitudes are excluded only where naturally variable; the failed NX188 owned-count predicate is compared explicitly. No unrelated oracle or release checker was changed.

| Selected file | Base/env finding | Pinned-base log |
|---|---|---|
| server/test/nx140_gateway_seq_fuzz.test.js:9,24 | Two minimized fault replays report verified=false versus required true. The selected clean resource sequence passes on the candidate. | selector-base-nx140.tap |
| tests/net/nx77_traffic_fixture_isolation.test.mjs:99 | Mac process census sees one owned row versus required ≥3; positive RSS/clean exit remain true in both controls. | selector-base-env-initial.tap |
| tests/nx86_mackit_negative_fixture.test.mjs:8,34,34,34 | Four original-consumer/supervisor cases require Linux prctl. | selector-base-env-initial.tap |
| tests/v2/i1e_activation.test.mjs:153 | Linux /proc census raises ENOENT on Darwin. | selector-base-i1e.tap |
| tests/v2/nx07_migration_scope.test.mjs:12,17 | Both migration targets reject unsupported Darwin supervisor host. | selector-base-v2-env.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207 | Four startup/cancellation/ownership cases require the Linux supervisor. | selector-base-v2-env.tap |
| tests/pages/build_pages.test.mjs:175 | Unchanged D_portrait_man_ga.webp byte oracle: actual 10650 versus expected 42648. | selector-base-pages.tap |
| tests/pages/cifix102_school_metadata.test.mjs:21 | Unchanged raw-label negative: actual 0 diagnostics versus expected 1. | selector-base-pages.tap |
| server/test/i1a_economy.test.js:50 | Missing /work/i1a-restart-XXXXXX. | selector-base-server-env-linked.tap |
| server/test/i1e_internal.test.js:24 | Missing /proc/self/task/<PID>/children. | selector-base-server-env-linked.tap |

The first server-base diagnostic lacked the ignored dependency link and is excluded; the retained linked control reuses the existing worktree server dependencies without installing anything. The NX140 base control also has an extra resource-ceiling failure under concurrent host load; only the two identical selected replay failures are classified here. The candidate's selected clean resource case passes.

The initial selector's own E10 declaration and non-NQ distance-LOD failures were corrected and pass targeted reruns. Its asset witness ran before the final female mask/binary were aligned; the final acceptance reruns pass. These are corrected own failures, not base/env exclusions. The I1e fixture stalled after reading Linux `/proc`; only exact fixture PIDs 52018/52013 were signalled after revalidating start identity, ancestry to this job's own launch and cwd inside this worktree (`selector-owned-cleanup.json`). The pinned-base control reproduces the same ENOENT and reaches its 180 s bound. No other job's process was signalled.

## Test oracles updated

Authority: NQOE3FFU Task 1 explicitly requires releasing the last user's slot and permits updating NQOD1 expectations; binding “TEST ORACLES OUTSIDE WRITE_SET” permits the minimal old-behavior assertion change.

- `tests/net/nqod1_costume.test.mjs:96`: `selectedLite=lite||gender==='female'` → `selectedLite=lite`, because this sole actor's previous look releases its slot. Near female looks now receive full as required.
- `tests/net/nqod1_costume.test.mjs:102`: four cumulative full fetches → eight distinct full URLs over sequential looks. The new probes independently enforce at most four live full allocations, including pending/retiring loads. Existing active-override and no-split assertions remain.
- `tests/net/nqod1_costume.test.mjs:1`: add the register bootstrap and dynamically import the four repo/Three dependencies to satisfy the task's required plain-Node acceptance invocation; previously plain Node could not resolve Three.

## Scope and Incidental

Changes: `js/n1_character.js`, `tests/nq/nqoe3f_lite.test.mjs`, four `assets_lite/n2` rebakes, this report addendum, KNOWLEDGE (3 added / 1 removed lines), and the authorized NQOD1 oracle/bootstrap exception. Incidental: none. Chess Board host API v1, Activities names and fishing/kite hold behavior are untouched. Final report copies at `docs/NQOE3F_REPORT.md`, E/docs/NQOE3F_REPORT.md and E/NQOE3FFU_REPORT.md have identical content. Commit receipt is E/COMMIT.txt.

Completed 2026-11-15T08:15:43.875Z.

STATUS: GO

# NQOE3FFUFU — review polish addendum (15 November 2026)

Pinned base: `8870591ecdaf0713b3014f2e1ea01595e4980a78`; branch: `mac/NQOE3FFUFU`; evidence E: `jobs-out/NQOE3FFUFU`. Preconditions passed: the runtime contains `retireNqTemplate(` and `nqLocalUser`, and the base lite test contains `required offline full donor`. Read CLAUDE.md, relevant KNOWLEDGE §5.8, and the supplied read-only owner/release/reference inputs.

## Donor-independent checks and local priority

The lite test checks each in-tree replacement's SHA-256, ≤14,900 triangles, required meshopt compression, PNG 1024×1024 maps, skin attributes/joints and all eight named clips without consulting a donor. Four separate donor comparisons retain all protected hands/midface/robe triangles and exact original clip/bind/skin assertions. They use the same `envSkip` policy as the golden→live guard, only for missing local pinned objects. `GIT_NO_LAZY_FETCH=1` prevents lazy fetching; `HP_TEST_STRICT=1` retains the helper's strict behavior.

The game calls `player.markLocalN1()` immediately after creating its rig in `js/main.js`; this one-line integration follows task 3's explicitly named caller/method and preserves downstream source coordinates. The runtime exposes `rig.markLocalN1()` for explicit game-player priority. Ticks no longer infer the role from omitted distance; the fitting room passes distance `0`, as the interior actor already does. The new Node regression runs the fitting room's real frame callback with only WebGL/RAF stubbed and executes the actual game-player creation/role statements from `main.js`, then checks local fifth-look priority, farthest-remote demotion, local disposal/replacement, and explicit local priority even on a distance-bearing tick. No new visual/performance capture is claimed by this job.

## Local evidence and provenance

All seven image links in the preceding NQOE3FFU addendum now use relative `jobs-out/NQOE3FFU/owner/...` paths, interpreted from the `hp-world-work` evidence root. Those exact source files are present on this host. The requested five comparison sheets (four `*_AB_near.png` plus the requested female phone sheet) and both accompanying references are also copied unchanged to this job's `E/owner`; `owner/FRAME_MANIFEST.json` records source, destination, PNG dimensions, bytes, SHA-256 and provenance.

- [Owner-supplied female phone reference](jobs-out/NQOE3FFUFU/owner/reference_cn_female_full_vs_lite_phone.png): owner-supplied; retained by NQOE3FFU.
- [Female cn near A/B](jobs-out/NQOE3FFUFU/owner/nq_cn_female_AB_near.png), [male cn near A/B](jobs-out/NQOE3FFUFU/owner/nq_cn_male_AB_near.png), [female hsw near A/B](jobs-out/NQOE3FFUFU/owner/nq_hsw_female_AB_near.png), [male hsw near A/B](jobs-out/NQOE3FFUFU/owner/nq_hsw_male_AB_near.png), [female phone comparison](jobs-out/NQOE3FFUFU/owner/art_cn_female_full_vs_lite_phone.png): captured by NQOE3FFU on native Metal; copied by NQOE3FFUFU.
- [Female cn lite vs hs full](jobs-out/NQOE3FFUFU/owner/art_lite_cn_female_vs_hs_full_pc.png): captured by NQOE3FFU because the second requested owner original was absent; this remains a generated comparison, not that missing owner reference.

## Asset publication boundary

The four rebaked lite GLBs below are **NOT on the rel1 asset branch**. Players continue to receive the rel1 versions through the unchanged pin. RGBUILD2 must commit these replacements to the asset branch and bump `ASSETS_SHA` before players receive them. This polish changes no asset binary or asset pin and does not publish anything.

| In-tree lite GLB | SHA-256 |
|---|---|
| `assets_lite/n2/nq_cn_female.glb` | `c5ec24de11ae88ab73f0a9c81793626d4b70fe70ea2def44e098cf3ef7440db6` |
| `assets_lite/n2/nq_cn_male.glb` | `35e5b09142857ccb6d80f20e712a2051bf33d51b97d643e51030b332926c3cf8` |
| `assets_lite/n2/nq_hsw_female.glb` | `974a5df947191cff034e2a093d2b33290ea9dfc8e13d351e979d2a03ecec227e` |
| `assets_lite/n2/nq_hsw_male.glb` | `999ea408c7296c6c5badf52956b3c34984ec34fa55f5b2063d410436f723d6ec` |

## Verification

The following final acceptance commands both exit 0: 46 pass, 0 fail, 0 skip (`acceptance-final-{plain,preload}.tap`). The test self-loads register as its first statement and imports Three/js modules dynamically afterward.

```sh
node --test tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs
node --import ./tests/net/register.mjs --test tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs
```

An archive copy without `.git` passes both plain/preload modes: 11 pass, 0 fail, 4 donor-only envSkips (`archive-final-{plain,preload}.tap`). All four in-tree asset checks run. The old base test's donor assertion fails in the same archive in both modes; the new test also rejects a one-byte lite mutation without history (`archive-base-donor-{plain,preload}.tap`, `archive-pin-negative.tap`). This demonstrates that missing history neither hard-fails the donor comparison nor hides asset drift.

The exact final test bytes run against a complete local snapshot of pinned base `8870591ecdaf0713b3014f2e1ea01595e4980a78` in both modes. The new preview-first case fails in each with local `lite` versus required `full`; it passes against the candidate. `fails-on-base-final-{plain,preload}.tap` and `final-acceptance-summary.json` bind these results and the test's SHA-256.

`GIT_NO_LAZY_FETCH=1 node tools/check_assets.mjs` exits 0 (`check-assets.log`); all registered full/lite pairs exist at the unchanged pinned revision. `asset-publication-boundary.json` confirms that each in-tree rebake differs from its rel1 blob while remaining byte-identical to this task's base. This check does not publish the rebakes.

The required selector completed with a four-hour bound, including the Mac-wide slot wait:

```sh
GIT_NO_LAZY_FETCH=1 timeout 14400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8870591ecdaf0713b3014f2e1ea01595e4980a78 --run
```

```text
TEST_SELECT pass=5043 fail=18 files=514 ms=2975537 skip=59
```

Adding the explicit game-player integration selected 238 additional files. `selector-delta-run.mjs` runs exactly that final-plan delta through the unchanged primer's `runTests`, Mac slot, quarantine and serialization helpers, also under `timeout 14400s`:

```text
TEST_SELECT pass=3664 fail=13 files=238 ms=963129 skip=4
```

Final stable selection: 753/1893, `full=no`, six changed paths. The initial 515-file set plus the 238-file supplement covers every final selection: 752 executed, one unchanged Darwin quarantine (`tests/fix2fu_watchdog.test.mjs`, Linux `/proc` process census). `selector-coverage.json` records no missing selected file; `test-select-final-stable-plan.json` confirms that the final one-line integration preserves the selected set. No full suite was requested or run. Waiting for a slot and `TEST_SELECT_DARWIN_SKIP` are base/env, as directed by the Mac lane.

The two own failures observed during selection were corrected: the donor spec is now shared by its `gitHas`/`envSkip` guard and `git show`, and the role call stays on the existing player-creation line so the shader activation coordinate remains unchanged. Final targeted reruns pass E10 census 3/3 and X0a shader audit 1/1 (`e10-final.tap`, `x0a-corrected.tap`); final acceptance/archive reruns include the completed integration. No checker or unrelated oracle was edited.

All 29 remaining failures reproduce on the exact pinned base: 17 in the initial run and 12 in the supplement. `base-env-comparison.json` and `supplement-base-env-comparison.json` match test identities, assertion values/diffs or exact failure cores, and unchanged source hashes. The health comparisons remove only ephemeral loopback ports and verify every existing worker/cache/reload predicate; all phase deadlines pass. No unresolved own failure remains.

| Selected file(s) | Base/env failure | Pinned-base evidence |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | Four cases require Linux `prctl`. | `base-env-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs` | Linux `/proc` census raises ENOENT. | `base-env-i1e.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | Two unsupported Darwin supervisor cases. | `base-env-migration.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Four Linux supervisor/startup ownership cases. | `base-env-migration.tap` |
| `tests/pages/build_pages.test.mjs` | Existing portrait byte oracle: 10650 versus 42648. | `base-env-build-pages.tap` |
| `server/test/i1a_economy.test.js` | Missing `/work/i1a-restart-XXXXXX`. | `base-env-server.tap` |
| `server/test/i1e_internal.test.js` | Missing `/proc/self/task/<PID>/children`. | `base-env-server.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Two minimized replay assertions (`false` versus `true`), plus the clean resource baseline's `child-rss-ceiling` failure. | `base-env-nx140.tap`, `base-env-nx140-clean.tap` |
| `tests/gfx_xb2c_health_world_t1.test.mjs`, `tests/gfx_xb2c_health_world_t3.test.mjs` | Each has six identical horizon `land.png` HTTP 404s, lite/full respectively; all phase, worker/cache/GL and streamed-reload checks pass on both trees. | `base-world-health.tap`, `base-world-health/world/{T1,T3}/health.json` |
| `tests/gfx_xb5bsl_slices.test.mjs:113` | Same 206449-byte dispatch digest: `c665cb47…` versus pinned `8344fb6b…`. | `base-xb5bsl.tap` |
| `tests/v2/g5b_integration.test.mjs:166` | Identical native floating-point differences against the legacy vehicle fixture. | `base-g5b-integration.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Eight cases share the missing `/opt/box/game-shot.mjs` bootstrap. | `base-nx76.tap` |

Existing selected browser tests ran headless. The unchanged world-health fixtures explicitly use SwiftShader and are recorded only as functional base comparisons, with no hardware GPU or performance claim; the base controls ran through `tools/qa/gpulock.mjs`. This job's new regression and archive gates are Node-only. The I1e Linux fixture left detached children; only exact owned candidate PIDs 27408/27407 and base PIDs 30006/30005 were signalled after verifying launch identity, ancestry and cwd inside this worktree/E (`selector-process-audit.json`, `selector-owned-cleanup.json`, `base-i1e-owned-cleanup.json`). No unrelated process was signalled.

## Test oracles updated

None outside the listed test scope. No existing assertion was weakened to accommodate unrelated behavior.

## Scope and Incidental

Changed the listed lite test, N1 role detection, fitting-room tick, this report addendum, and exactly three added KNOWLEDGE lines. Task 3 integration scope interpretation: task 3 explicitly names `main.js`/`rig.markLocalN1()` as an example; the necessary additional change is exactly `player.markLocalN1();` after player creation on the same line, with no other `main.js` change. The interior actor already passes distance `0` and needs no edit. Incidental: none. Asset binaries, `ASSETS_SHA`, chess Board host API v1, Activities tab names and fishing/kite hold split are unchanged. No push, deploy, release, install, network fetch or child agent is used.

Report copies in E (`NQOE3FFUFU_REPORT.md`, `NQOE3F_REPORT.md`, `docs/NQOE3F_REPORT.md`) are identical to this file. The final branch commit receipt is E/COMMIT.txt.

STATUS: GO
