# XB10bK — round 1 registry, binding and live street admission

GATEB_ENTRY is NO-GO. The registry/compiler/runtime binding is committed and its new behavioral tests pass. The single live street attempt failed during resident-resource activation. The required stop rule therefore leaves plans, all 288 count rows and injected smokes unmeasured. Parity also timed out in its first base/OFF session.

| Item | Result | Evidence / limitation |
| --- | --- | --- |
| A1 | PASS | 16/16 final; 8 new assertion failures on pinned base; independent generation and original-byte identity |
| A2 | FAIL | base T1 gfx2=0 enterSolo timeout after 900000 ms; 0/48 comparisons |
| A3 | FAIL / INCOMPLETE | 0/288 non-null rows; MEASURE skipped by P3 stop rule |
| A4 / P3 | FAIL | resident-budget activation error; ready=false; drive and events ready window unmeasured |
| A5 | FAIL / PARTIAL | base/final LM match, but absolute task pins drift; diagnostic exits 1 on asset loads; selector and replays below |
| A6 | FAIL | 8 attachment images absent; immutable DESIGN CRLF lines conflict with raw pinned-base diff check; scope/brand/exports otherwise checked |

## Mode, identities and host

Mode: BUILD, decided at 2026-11-12 15:39:20 UTC (56 seconds after start). Dispatch HEAD and XB10_BASE: d00553c031b2c0d19d21107dccf67de86ca6781e. Branch: mac/XB10bK. Initial build commit: bddc32dfd7a87250dc433faaeed0413a9d2b4004, committed at 15:53:24 UTC (T+15 minutes), before any browser step. Final code commit: 661c13a2511149196abcb8de2b468c2758d25ba1; the selected run exposed a catalog-identity regression after P3, corrected with a red-first regression commit 738476aedf7df9d83df6b16fbc999318489eb68e. No use of the stale local noibo ref.

Evidence root E: /Users/macstudio/hp-world-work/jobs-out/XB10bK. Pinned archive base: /Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base. The archive initially had no Git metadata, so raw parity identity.commit is null; base-layout.json records its pinned archive origin. A private index/HEAD with read-only object alternates was added only for later base test replays; no base commit was created.

Native arm64 macOS; Chromium 157.0.8103.51. CHROME_PATH=/Users/macstudio/Applications/Google Chrome.app/Contents/MacOS/Google Chrome. PW_PATH=/Users/macstudio/hp-world-work/macq/wt/XB10bK/tools/qa/node_modules/playwright-core/index.mjs. Browser observations are SwiftShader/CPU. P3 and parity each used one browser, closed=true; sessions/servers were closed before standalone diagnostic and selected tests.

Capture input SHA256: 5affb94a16d28238c8cc1c80d839fd05319c1a480c250ca87db56d3b012ed156, matching the required GBRbF value. XB10_ON=gfx2=1: actual parser membership includes all 14 shipped keys, street=true, no warnings (flag-membership.json). The historical p3_checks preload was not used or edited.

Port handling deviation: the supplied P3 probe hard-coded 18270/18271; that attempt started and closed its own servers. No other process/port was stopped or freed. Later parity used an evidence-only load hook changing only server allocation to port 0 and resolving the actual addresses. Product/QA source stayed unchanged; ephemeral-loader-proof.json records the exact span and original/loaded SHA256. Diagnostic owned port 60547 was closed in finally (diag-server.json).

## Build and A1

Implemented hp.gfx.look/1 round 1 with nine sections, empty overrides/defects, fixed generator/argv/output/pointer registration, pristine hashes, shared physical-source overlays before generators, scratch-only execution, undeclared-output auditing and bounded cleanup. look.js is worker safe; look_data.js is generated/deep frozen. One two-line library binding merges complete changed top-level render branches, retaining caller catalog identity for empty overrides and using a local copy only for nonempty overrides. No other consumer imports the new look modules.

The actor generator changes exactly 10 lines for --source. It validates untouched pristine XB7 metadata, then reads the separate verified overlay. MANIFEST.json and README.txt are original byte copies; the five consumed XD1/XD6 DESIGN files are byte copies. No source manifest was rewritten. Canonical street and vegetation data stay in place. No defect hunk, camera change, budget change or flag/parity-pin change was made.

Final A1 command: node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10b_look.test.mjs tests/gfx_xb10b_probe.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs. Exit 0: 16 pass, 0 fail, 0 skip, 0 TODO (a1-postfix.log). This includes the six unchanged historical barrier cases. The final two new test files copied byte-identically into the pinned archive produce 2 pass / 8 assertion failures, exit 1, without import/setup errors (a1-base-postfix.log); they were removed afterward and the replay base is clean. Initial pre-browser A1 was 15/15 (a1-precommit.log).

The first selected run correctly found an OWN regression: unconditional catalog copying broke the existing actual injected XB3 decal test with Injected material/profile mismatch. Its pinned-base replay passes; it is not classified as inherited. A focused catalog-identity test was committed red before the constructor correction. Empty overrides now retain the original catalog; the existing decal case and all 16 A1 cases pass after the correction (catalog-identity-red.log, decal-base.log, decal-final.log, a1-postfix.log). The initial selected run contains the pre-fix failure and is not represented as a final all-green suite. The single P3 capture belongs to the initial build commit; no P3 rerun or final-live certificate is claimed after this correction.

Behavioral witnesses cover two independent equal generations; every upstream output unchanged; one numeric override per source section with exact expected semantic/provenance differences; shared XD6 closure and accumulated veg/surfaces overlays; old mismatch exit 2; actual CLI drift exit 1 without writes; source-hash, duplicate/prototype/pointer and undeclared-output rejection; and a nested runtime override observed through a real material gfxDetail uniform with siblings preserved. The combined fixture preserves frozen GBFXa probeChecks and its ready-journal result, then rejects absent/contradictory library, actor, exposure and solar evidence.

node tools/gfx/xb10_look.mjs --check exits 0. Raw owner actor --check exits 0 and prints XB7 generated data matches. Required gfx_xb4a_static.test.mjs passes 3/3. Source inventory and dependency hashes: source-inventory.json and docs/gfx/XB10_LOOK.md.

| Upstream generated output | Base = final SHA256 |
| --- | --- |
| js/gfx/lut_data.js | 91cec2c75c2aa08235fe1b5212951feff3ee5826db1d3f903ceff35735c601e7 |
| js/gfx/sky/sky_data.js | f1e87bc44fbe3aa477c42a8c8823cf12ce4e420ec7feea706700b6298b534d4a |
| js/gfx/light/light_data.js | 7716a9b54563c6251a10ca7615493f8cbde91250575bf902beecacebe1befe47 |
| js/gfx/weather/weather_data.js | be36ccd028cdf7760b30de9830d30409211e648a2cf0c50ae81179641e9cf019 |
| js/gfx/veg/veg_data.js | 5e424e585378b513d19247a1f814bfbf7c09ca06e6bf35aec119b5480ad5a499 |
| js/gfx/surfaces/surface_data.js | a2f82d56aa1b98a645647e49dd96e0dd1cc588bf0c7e28f7e0973a86c3d467d8 |
| js/gfx/street/street_data.js | 802cfb564b90b9576f1fb8957a7b824f8f45aad5df979ced6a9e5f43d692e693 |
| js/gfx/actors/look_data.js | d98069f56e479fc84789dc11cc5e3d228761a7784843e8cde576e9e43ee2be3a |

## P3 live attempt and A4

Exactly one live attempt, immediately after the code commit, without street-plans. Bound 1500 seconds, street-ready-ms=900000. Exit 1 after 683545 ms (T+26 minutes, within the P3 deadline); no rerun for a better number. Reproducer and raw evidence: p3.log, p3.exit.json, p3-verdict.json and xb10b/p3/summary.json.

| Field | Retained fact |
| --- | --- |
| Result | FAIL: Street dressing resident resources exceed whole-profile budget; phase activation |
| Profile / tier | T1 / 1 |
| Renderer | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) |
| planSource | live |
| ready / firstReadyAtMs | False / null |
| Time to street ready from navigation | UNMEASURED |
| Time to street ready from configureSession | UNMEASURED |
| Failed wait / failure time from navigation | 405227.40000000596 / 680895 ms |
| firstPlanMs / slices | 162241.69999998808 / 4680904 |
| planBusyMs | 87489.00000089407 |
| yieldTasks / lastPlanYields | 4434 / 4434 |
| idle / active / inputPending yields | 4434 / 0 / 0 |
| maxTaskMs | 56270 |
| cancelledPlans | 0 |
| coalescedRefreshes | 0 |
| replans / builds | 1 / 1 |
| bootFactChanges / refreshCauses | [] / [] |
| legacyPlacement.pending | False |
| streetActivationCreates | UNMEASURED |
| frameStats resources at settle | UNMEASURED |
| Drive duration / rendered frames | UNMEASURED / 0; drive never started |
| events ready and create program names | UNMEASURED |

First-ready timing is null: neither 405227 ms of failed waiting nor 680895 ms to rejection is a time-to-ready measurement. Settlement was never reached. The rejected candidate did not retain frameStats.resources, so no resident-byte total is invented. First plan duration exceeds 60 seconds; XH1 receives a GFX2 long-readiness finding and the unmeasured-first-ready limitation.

| Pass | At failed readiness sample | At settle | At drive end |
| --- | --- | --- | --- |
| 1 | 3068 | UNMEASURED | UNMEASURED |
| 2 | 17181 | UNMEASURED | UNMEASURED |
| 3 | 7155 | UNMEASURED | UNMEASURED |
| 4 | 1781 | UNMEASURED | UNMEASURED |
| 5 | 21 | UNMEASURED | UNMEASURED |
| 6 | 17 | UNMEASURED | UNMEASURED |
| 7 | 320 | UNMEASURED | UNMEASURED |
| 8 | 3216 | UNMEASURED | UNMEASURED |

All pass 3–8 counters are positive; the single plan has no cancellations, coalesced refresh or refresh causes and source=live. Those facts do not waive failure!=null and ready=false. STOP owner XB5b; resident-budget handoff to GBRg (render.js resident whole-profile guard). All MEASURE commands were skipped, including both bakes, counts and injected smoke runs.

| A4 check | Result |
| --- | --- |
| Page errors | 0 observed |
| Shader compile errors | None observed; no settled drive certificate |
| Console / HTTP / request failures | 38 / 42 / 6 retained |
| events ready zero creates | UNMEASURED: no ready mark/drive |
| One shared library | UNMEASURED: live combined fixture not reached |
| Actor patch once | UNMEASURED: live combined fixture not reached |
| Exposure bias once | UNMEASURED: live combined fixture not reached |
| C4 / C8 solar within 0.3 degrees | UNMEASURED: live combined fixture not reached |

Asset console exceptions are only exempted when the same failed path was observed in the actual gfx2=0 parity session. Six paths qualify; six remain unconfirmed/A4 FAIL. URLs had separate tree-specific local origins, so comparison uses the same URL pathname. Full console text, request failures, HTTP records and classification are retained in asset-errors.json.

| Failed asset pathname | OFF observed | Class |
| --- | --- | --- |
| /assets/lechan.glb | True | INHERITED |
| /assets_lite/N1_Nam.glb | True | INHERITED |
| /assets_lite/audio/ambience/ambience-bicycle-bell.ogg | False | UNCONFIRMED/A4 FAIL |
| /assets_lite/audio/ambience/ambience-street.ogg | False | UNCONFIRMED/A4 FAIL |
| /assets_lite/audio/voice/hp_voice_069.ogg | False | UNCONFIRMED/A4 FAIL |
| /assets_lite/audio/voice/hp_voice_070.ogg | False | UNCONFIRMED/A4 FAIL |
| /assets_lite/audio/voice/hp_voice_074.ogg | False | UNCONFIRMED/A4 FAIL |
| /assets_lite/horizon/land.png | True | INHERITED |
| /assets_lite/lechan.glb | True | INHERITED |
| /assets_lite/npc4_P1_l0_f0.glb | True | INHERITED |
| /assets_lite/npc4_P2_l0_f0.glb | True | INHERITED |
| /assets_lite/npc4_P2_l0_f1.glb | False | UNCONFIRMED/A4 FAIL |

## A2 parity

One parity invocation, gfx2=0 sessions at T3/T1, exact pixels and program-source SHA sets required. Exit 1 after 902733 ms: enterSolo timed out at 900000 ms in base|T1|gfx2=0 before its first capture. 0/48 comparisons, no self-control pixels or program SHA sets available. No rebaseline or pixel/source normalization. The base session recorded 0 page errors and 5 console asset errors; all browser/server cleanup completed. Owner XB10a/GBFXa for the start/readiness harness; supplied asset packaging also requires follow-up.

| Profile | Standard view | Pixels | Program SHA sets | Result |
| --- | --- | --- | --- | --- |
| T1 | pano_001_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_001_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_007_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_014_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_021_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_055_h000 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_062_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_085_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_089_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_092_h000 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_102_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_141_h000 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_150_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_190_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_457_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | pano_071_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | cam_spawn | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | cam_high_center | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | cam_high_lake | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | cam_street_low | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | game_1 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | game_3 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | game_6 | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | game_8 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_001_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_001_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_007_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_014_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_021_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_055_h000 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_062_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_085_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_089_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_092_h000 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_102_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_141_h000 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_150_h090 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_190_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_457_h270 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | pano_071_h180 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | cam_spawn | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | cam_high_center | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | cam_high_lake | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | cam_street_low | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | game_1 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | game_3 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | game_6 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | game_8 | UNMEASURED | UNMEASURED | UNMEASURED |

## A3 counts

The required matrix is 6 rows × 16 cells × 3 profiles = 288. Every measured value, same-cell/profile gfx2=0 control, correlated subsystem split and on/off p50/p95 is null because P3 stopped MEASURE. No INHERITED, GFX2 or GFX2-MARGINAL budget class can be assigned to an unmeasured row. No allocation catalog was invented without a texture census. The existing fixture total is 10561 bytes, below 64 KiB (fixture-size.json). The full expected matrix including null splits and p50/p95 is saved in counts-expected.json and counts-expected.csv. Limits below are the unchanged budget.js values.

| Cell | Profile | Row | Value | Limit | OFF control | Class |
| --- | --- | --- | --- | --- | --- | --- |
| C1_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C1_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C1_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C1_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C1_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C1_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C1_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C1_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C1_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C1_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C1_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C1_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C2_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C2_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C2_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C2_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C2_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C2_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C2_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C2_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C2_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C2_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C2_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C2_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C3_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C3_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C3_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C3_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C3_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C3_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C3_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C3_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C3_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C3_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C3_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C3_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C4_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C4_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C4_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C4_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C4_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C4_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C4_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C4_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C4_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C4_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C4_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C4_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C5_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C5_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C5_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C5_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C5_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C5_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C5_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C5_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C5_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C5_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C5_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C5_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C6_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C6_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C6_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C6_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C6_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C6_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C6_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C6_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C6_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C6_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C6_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C6_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C7_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C7_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C7_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C7_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C7_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C7_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C7_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C7_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C7_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C7_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C7_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C7_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C8_main_walk | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C8_main_walk | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C8_main_walk | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C8_main_walk | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C8_main_walk | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C8_main_walk | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C8_main_high | T3 | callsTotal | UNMEASURED | 650 | UNMEASURED | UNMEASURED |
| C8_main_high | T3 | callsMain | UNMEASURED | 380 | UNMEASURED | UNMEASURED |
| C8_main_high | T3 | trisTotal | UNMEASURED | 6000000 | UNMEASURED | UNMEASURED |
| C8_main_high | T3 | programsOverBase | UNMEASURED | 12 | UNMEASURED | UNMEASURED |
| C8_main_high | T3 | gfx2TexMiB | UNMEASURED | 384 | UNMEASURED | UNMEASURED |
| C8_main_high | T3 | gpuMemMiB | UNMEASURED | 1536 | UNMEASURED | UNMEASURED |
| C1_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C1_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C1_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C1_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C1_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C1_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C1_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C1_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C1_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C1_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C1_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C1_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C2_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C2_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C2_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C2_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C2_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C2_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C2_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C2_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C2_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C2_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C2_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C2_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C3_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C3_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C3_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C3_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C3_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C3_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C3_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C3_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C3_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C3_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C3_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C3_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C4_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C4_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C4_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C4_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C4_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C4_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C4_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C4_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C4_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C4_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C4_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C4_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C5_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C5_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C5_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C5_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C5_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C5_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C5_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C5_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C5_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C5_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C5_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C5_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C6_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C6_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C6_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C6_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C6_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C6_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C6_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C6_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C6_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C6_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C6_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C6_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C7_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C7_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C7_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C7_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C7_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C7_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C7_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C7_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C7_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C7_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C7_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C7_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C8_main_walk | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C8_main_walk | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C8_main_walk | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C8_main_walk | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C8_main_walk | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C8_main_walk | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C8_main_high | T2M | callsTotal | UNMEASURED | 260 | UNMEASURED | UNMEASURED |
| C8_main_high | T2M | callsMain | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C8_main_high | T2M | trisTotal | UNMEASURED | 1800000 | UNMEASURED | UNMEASURED |
| C8_main_high | T2M | programsOverBase | UNMEASURED | 8 | UNMEASURED | UNMEASURED |
| C8_main_high | T2M | gfx2TexMiB | UNMEASURED | 96 | UNMEASURED | UNMEASURED |
| C8_main_high | T2M | gpuMemMiB | UNMEASURED | 450 | UNMEASURED | UNMEASURED |
| C1_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C1_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C1_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C1_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C1_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C1_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C1_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C1_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C1_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C1_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C1_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C1_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C2_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C2_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C2_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C2_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C2_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C2_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C2_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C2_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C2_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C2_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C2_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C2_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C3_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C3_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C3_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C3_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C3_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C3_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C3_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C3_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C3_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C3_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C3_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C3_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C4_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C4_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C4_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C4_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C4_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C4_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C4_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C4_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C4_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C4_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C4_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C4_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C5_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C5_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C5_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C5_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C5_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C5_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C5_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C5_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C5_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C5_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C5_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C5_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C6_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C6_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C6_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C6_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C6_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C6_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C6_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C6_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C6_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C6_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C6_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C6_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C7_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C7_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C7_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C7_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C7_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C7_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C7_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C7_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C7_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C7_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C7_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C7_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C8_main_walk | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C8_main_walk | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C8_main_walk | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C8_main_walk | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C8_main_walk | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C8_main_walk | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |
| C8_main_high | T1 | callsTotal | UNMEASURED | 180 | UNMEASURED | UNMEASURED |
| C8_main_high | T1 | callsMain | UNMEASURED | 140 | UNMEASURED | UNMEASURED |
| C8_main_high | T1 | trisTotal | UNMEASURED | 1000000 | UNMEASURED | UNMEASURED |
| C8_main_high | T1 | programsOverBase | UNMEASURED | 6 | UNMEASURED | UNMEASURED |
| C8_main_high | T1 | gfx2TexMiB | UNMEASURED | 48 | UNMEASURED | UNMEASURED |
| C8_main_high | T1 | gpuMemMiB | UNMEASURED | 300 | UNMEASURED | UNMEASURED |

## A5 landmark, water, diagnostic and selected tests

| Profile | Base triangles | Final triangles | Required pin | Drift | Calls per module |
| --- | --- | --- | --- | --- | --- |
| T3 | 281874 | 281874 | 273296 | 8578 | unchanged |
| T1 | 125141 | 125141 | 118327 | 6814 | unchanged |

All base, initial-final and corrected-final lm_check exits are 0 and their logs are byte-identical (lm-postfix.log). The task absolute pins are not met; upstream drift is reported to the LM/NX123 owner without editing target or landmark code. Water base/final exits 0, reachability 5/5 and byte-identical logs (a5-pure.json, lm-base/final.log, water-base/final.log).

Diagnostic command uses CHROME_PATH above, --software --quality lite and owned ephemeral --port 60547. Exit 1 solely for seven asset-load 404 console messages; T1 SwiftShader, hpReady=38453 ms, Start=39569 ms, no entity-invariant problem. Raw log and finally closure: diag.log, diag.exit.json, diag-server.json. No full-assets-host pass is inferred.

Required selector planning command ran after P3 with --base d00553c031b2c0d19d21107dccf67de86ca6781e --json --no-cache, exit 0. Native selection escalated to FULL 1516 because the mandatory XB7 fixture manifest is referenced by 46 tests (>40). The explicit NEVER full-suite instruction took precedence: selected_only.mjs changes only that escalation span, retains the complete 580-file pre-escalation impacted set (352 tests, 228 server tests), and refuses any other full reason. No test assertion or default serial execution changed. Both new tests are included. Native/scoped plans and exact loaded-source proof are retained.

Selector command: node --import /Users/macstudio/hp-world-work/jobs-out/XB10bK/selected_only.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --run, bound 2700 seconds.

Literal selector footer: UNAVAILABLE — selector reached its required 2700-second bound, exit 124, before emitting an aggregate footer

The actual information line is `TEST_SELECT_INFO base=d00553c031b2c0d19d21107dccf67de86ca6781e changed=19 selected=580/1516 full=no graph_ms=1994 parsed=4607 reparsed=4607`. This is an information line, not an aggregate result.

Selector exit: 124. Full assertions and failures remain in selector.log. The root, serial, v2, pages and other groups completed; the server group was interrupted by the bound. No aggregate pass count is fabricated after the incomplete run.

The Linux-only watchdog starts a busy-loop child before failing its /proc scan. Only explicit PIDs proven to descend from this run were cleaned, with process birth and worktree/evidence cwd checked immediately before each signal. The stuck watchdog test process required SIGKILL because its SIGTERM handler repeats the same /proc failure. Raw assertion failures remain; cleanup is not a test pass (owned-cleanup.jsonl, selector-processes.json, base-core-processes.json).

Failures are exempted as base/env only after exact-name bounded replay on the clean pinned archive with the same environment. Different outcomes, timeouts without identical diagnostics and unperformed replays remain unresolved.

Exact-name replay classes: {"base/env": 38, "OWN-FIXED": 1, "UNRESOLVED": 1}. Full raw diagnostics and the limited comparison normalization are retained in base-comparison.json.

The G17bF 1280 px night DOM case passes on the pinned-base parent replay but repeats on corrected final with zero-size SVG icon bounds after cups CSS loads. It is UNRESOLVED, never base/env. Phone/UI/CSS and that fixture are unchanged; handoff G17bF owner with base-g17b.log and final-g17b.log. Both NX83 barrier cases reproduce identical issue lists, child exit/status, complete test inventories, barrier and empty cleanup/leak lists on the base. They are base/env after structured comparison; per-run PID/timing/scratch/RSS/TAP byte digests remain retained (nx83-barrier-consumers.json, nx83-barrier-outputs.json).

| Test file | Exact failing test name | Selected-run diagnostic | Pinned-base diagnostic | Class / evidence |
| --- | --- | --- | --- | --- |
| tests/a10_lm_night.test.mjs | all existing geometry helpers retain base counts AND vertex data with night options off | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; SHA values a1934bed849b070ccb37ac3d09fea054b184e2b6a619e22291cef295a50cf5e1, c07c84c7eafb5014365cfea7ce5a45713772791f3a38bcf588cf49c611fc881a, 94c858a3555999977dd08b54ec1b8ee5b8347e56f6769dfb64dd6a609943a0d1, 8b10990fb2ccda6e407dc10a415508cd4c0f1e56c5aeb28b63a41b1b9cf74e6b (full signature retained); actual: { primitives: { counts: [Array], hash: 'e99aef1946ac690a86ff103b66183289e6819758f579c81af665f03e00446d48' }, transforms: { counts: [Array], hash: '8e6c65c9562c1f6f7ed847028c7311fe1fd894c7a1f4224c6c1518083b14f201' }, surfaces: { counts: [Array], hash: '7434454200d4e8cfed612ed502da02342953b8d960b7aa97b10adcdff5afbc17' }, column: { counts: [Array], hash: 'ed884e220449fc0d668a63a61a82347c4811072db303c081f472a89264413d83' }, pier: { counts: [Array], hash: '1fbb2ad3d89832926633798a5c0afffefd485b9ec4ecdeda5c906b78eab2d02b' }, balustrade: { counts: [Array], hash: '7f6681713196d5c203e95cb50a54fd2987c4ef2962c0bf6bf0facd9e9e4d141f' }, ironFence: { counts: [Array], hash: '3120d4d36e1c2b92a8d96b8a00a760b1f177684ae1ee70917d013ad4934ae3a5' }, windowUnit: { counts: [Array], hash: 'eff7b8e1c16f579f6e31a2eb2277ac5c63a7e557360e6fb494d4fbd8d7f1855a' }, steps: { counts: [Array], hash: '92ed5f0945aa4802f25df8fd60b2b99ea74b4 | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; SHA values a1934bed849b070ccb37ac3d09fea054b184e2b6a619e22291cef295a50cf5e1, c07c84c7eafb5014365cfea7ce5a45713772791f3a38bcf588cf49c611fc881a, 94c858a3555999977dd08b54ec1b8ee5b8347e56f6769dfb64dd6a609943a0d1, 8b10990fb2ccda6e407dc10a415508cd4c0f1e56c5aeb28b63a41b1b9cf74e6b (full signature retained); actual: { primitives: { counts: [Array], hash: 'e99aef1946ac690a86ff103b66183289e6819758f579c81af665f03e00446d48' }, transforms: { counts: [Array], hash: '8e6c65c9562c1f6f7ed847028c7311fe1fd894c7a1f4224c6c1518083b14f201' }, surfaces: { counts: [Array], hash: '7434454200d4e8cfed612ed502da02342953b8d960b7aa97b10adcdff5afbc17' }, column: { counts: [Array], hash: 'ed884e220449fc0d668a63a61a82347c4811072db303c081f472a89264413d83' }, pier: { counts: [Array], hash: '1fbb2ad3d89832926633798a5c0afffefd485b9ec4ecdeda5c906b78eab2d02b' }, balustrade: { counts: [Array], hash: '7f6681713196d5c203e95cb50a54fd2987c4ef2962c0bf6bf0facd9e9e4d141f' }, ironFence: { counts: [Array], hash: '3120d4d36e1c2b92a8d96b8a00a760b1f177684ae1ee70917d013ad4934ae3a5' }, windowUnit: { counts: [Array], hash: 'eff7b8e1c16f579f6e31a2eb2277ac5c63a7e557360e6fb494d4fbd8d7f1855a' }, steps: { counts: [Array], hash: '92ed5f0945aa4802f25df8fd60b2b99ea74b4 | base/env; selector.log; base-fast-root.log |
| tests/fix2fu_watchdog.test.mjs | FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | Error: ENOENT: no such file or directory, scandir '/proc'; path: '/proc' | Error: ENOENT: no such file or directory, scandir '/proc' | base/env; selector.log; base-core.log |
| tests/fix2fu_watchdog.test.mjs | FIX2FU idle watchdog also kills owned descendants with separate process groups | Error: ENOENT: no such file or directory, scandir '/proc'; path: '/proc' | Error: ENOENT: no such file or directory, scandir '/proc' | base/env; selector.log; base-core.log |
| tests/fix2fu_watchdog.test.mjs | FIX2FU watchdog preserves the probe exit and summary on normal completion | Error: ENOENT: no such file or directory, scandir '/proc'; path: '/proc' | Error: ENOENT: no such file or directory, scandir '/proc' | base/env; selector.log; base-core.log |
| tests/gfx_xb2c_health_world_t1.test.mjs | browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | Asset404 diagnostic; all page/phase/worker/cache checks otherwise pass; see health-comparison-t1.json | AssertionError [ERR_ASSERTION]: {"schema":"hp-xb2chfu-worker-cache/1","scope":"full game, native clocks, SwiftShader/lite","originPolicy":"one origin; separate context per profile with a real same-context reload","profiles":[{"profile":"T1","first":{"profile":"T1","renderer":{"tier":1,"gpu":"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)"},"titleHidden":true,"cells":{"lod0":2,"lod1":1,"lod2":6},"loaded":[{"id":"lod0:0,0","lod":0,"indices":[3835,21739,21749,3830,3831,3832,3833,3836,4206,4207,4208,4209,4210,4211,4212,4213,4214,4215,4216,4217,4218,4219,4220,4221,4222,4223,4549,4550,4551,4552,4554,4555,4556,4557,4558,4559,4560,4561,4562,4563,4564,4565,4566,4567,4568,4569,4570,4571,4572,4832,4833,4834,4835,4836,4837,4838,4839,4840,4841,4842,4843,4845,4846,4847,4848,4849,4850,4851,4852,4853,4854,4855,4856,4857,4858,4859,4860,4861,4862,4863,4864,4865,4866,4867,4868,4869,4870,4871,4872,4873,4874,4875,4876,4877,4878,4879,4880,4881,4882,4883,4884,4885,4886,4887,4888,4889,4890,4891,4892,4893,4894,5165,5166,5167,5168,5169,5171,5178,5179,5180,5181,5182,5184,5185,5186,5187,5188,5189,5190,5191,5193,5194,5195,5196,5197,5198,5199,5200,5201,5202,5203,5204,5205,5206,5207,5208,5210,5211,5212,5213,5215,5216,5217,21737,21738,21740,21741,21742,21743,217 | base/env; selector.log; base-world-t1.log |
| tests/gfx_xb2c_health_world_t3.test.mjs | browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | Asset404 diagnostic; all page/phase/worker/cache checks otherwise pass; see health-comparison-t3.json | AssertionError [ERR_ASSERTION]: {"schema":"hp-xb2chfu-worker-cache/1","scope":"full game, native clocks, SwiftShader/lite","originPolicy":"one origin; separate context per profile with a real same-context reload","profiles":[{"profile":"T3","first":{"profile":"T3","renderer":{"tier":3,"gpu":"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)"},"titleHidden":true,"cells":{"lod0":2,"lod1":0,"lod2":5},"loaded":[{"id":"lod0:0,0","lod":0,"indices":[3835,21739,21749,3830,3831,3832,3833,3836,4206,4207,4208,4209,4210,4211,4212,4213,4214,4215,4216,4217,4218,4219,4220,4221,4222,4223,4549,4550,4551,4552,4554,4555,4556,4557,4558,4559,4560,4561,4562,4563,4564,4565,4566,4567,4568,4569,4570,4571,4572,4832,4833,4834,4835,4836,4837,4838,4839,4840,4841,4842,4843,4845,4846,4847,4848,4849,4850,4851,4852,4853,4854,4855,4856,4857,4858,4859,4860,4861,4862,4863,4864,4865,4866,4867,4868,4869,4870,4871,4872,4873,4874,4875,4876,4877,4878,4879,4880,4881,4882,4883,4884,4885,4886,4887,4888,4889,4890,4891,4892,4893,4894,5165,5166,5167,5168,5169,5171,5178,5179,5180,5181,5182,5184,5185,5186,5187,5188,5189,5190,5191,5193,5194,5195,5196,5197,5198,5199,5200,5201,5202,5203,5204,5205,5206,5207,5208,5210,5211,5212,5213,5215,5216,5217,21737,21738,21740,21741,21742,21743,217 | base/env; selector.log; base-world-t3.log |
| tests/gfx_xb5b5_contract.test.mjs | immutable authored provenance, pass1/2 bytes, source words and no caller mutation | AssertionError [ERR_ASSERTION]: js/gfx/street/wires.js; SHA values e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453, 95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c; actual: 'e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453',; expected: '95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c',; operator: 'strictEqual', | AssertionError [ERR_ASSERTION]: js/gfx/street/wires.js; SHA values e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453, 95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c; actual: 'e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453',; expected: '95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c',; operator: 'strictEqual', | base/env; selector.log; base-fast-root.log |
| tests/gfx_xb5b5_contract.test.mjs | actual injected XB3 uses its public batch and layer feed, with explicit synthetic texture data | Error: Injected material/profile mismatch | PASS on pinned base; PASS after fix | OWN-FIXED; selector.log; catalog-identity-red.log; decal-base.log; decal-final.log; a1-postfix.log |
| tests/gfx_xb5bsl_slices.test.mjs | XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; SHA values c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf, 8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d; actual: { bytes: 206449, sha256: 'c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf' },; expected: { bytes: 206449, sha256: '8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d' },; operator: 'deepStrictEqual', | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; SHA values c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf, 8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d; actual: { bytes: 206449, sha256: 'c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf' },; expected: { bytes: 206449, sha256: '8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d' },; operator: 'deepStrictEqual', | base/env; selector.log; base-fast-root.log |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 actual original consumer passes inside a three-slot outer environment | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base/env; selector.log; base-fast-root.log |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base/env; selector.log; base-fast-root.log |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base/env; selector.log; base-fast-root.log |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | Error: Supervisor exit 1: Traceback (most recent call last):; if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:; AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base/env; selector.log; base-fast-root.log |
| tests/world1_ridge_dragons.test.mjs | solid ridge stays visible along its axis, inside the ridge, and within both tier budgets | AssertionError [ERR_ASSERTION]: all Chua Du Hang builder buffers remain identical; SHA values 170ccab5bf3db0affe9bf5811d623ec19233bfa2bb6930a05a93375b17dac400, c96449526bf51c8c609b9d23408097c23549d01d86c3665efaaacf1125ca2442; actual: '170ccab5bf3db0affe9bf5811d623ec19233bfa2bb6930a05a93375b17dac400',; expected: 'c96449526bf51c8c609b9d23408097c23549d01d86c3665efaaacf1125ca2442',; operator: 'strictEqual', | AssertionError [ERR_ASSERTION]: all Chua Du Hang builder buffers remain identical; SHA values 170ccab5bf3db0affe9bf5811d623ec19233bfa2bb6930a05a93375b17dac400, c96449526bf51c8c609b9d23408097c23549d01d86c3665efaaacf1125ca2442; actual: '170ccab5bf3db0affe9bf5811d623ec19233bfa2bb6930a05a93375b17dac400',; expected: 'c96449526bf51c8c609b9d23408097c23549d01d86c3665efaaacf1125ca2442',; operator: 'strictEqual', | base/env; selector.log; base-fast-root.log |
| tests/j12b_spots.test.mjs | two generator runs produce byte-identical checked-in outputs | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; SHA values bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389, e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb, cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e; actual: [ 'bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389', 'e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb' ],; expected: [ 'bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389', 'cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e' ],; operator: 'deepStrictEqual', | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; SHA values bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389, e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb, cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e; actual: [ 'bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389', 'e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb' ],; expected: [ 'bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389', 'cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e' ],; operator: 'deepStrictEqual', | base/env; selector.log; base-fast-root.log |
| tests/v2/g16a_ingestion.test.mjs | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | AssertionError [ERR_ASSERTION]: content/v2/so16/art.json; actual: false,; expected: true,; operator: '==', | AssertionError [ERR_ASSERTION]: content/v2/so16/art.json; actual: false,; expected: true,; operator: '==', | base/env; selector.log; base-fast-v2.log |
| tests/v2/g17b_cups_tab_dom.test.mjs | 1280 px night | AssertionError [ERR_ASSERTION]: flag off stays identical after cups CSS has loaded; at runNextTicks (node:internal/process/task_queues:65:5); actual: {; expected: {; operator: 'deepStrictEqual', | PASS in base-g17b.log; corrected final repeats zero-size SVG bounds in final-g17b.log | UNRESOLVED; selector.log; base-g17b.log; final-g17b.log |
| tests/v2/i1e_activation.test.mjs | I1e smoke timeout cleans a real detached grandchild before returning | Error: ENOENT: no such file or directory, scandir '/proc'; path: '/proc' | Error: ENOENT: no such file or directory, scandir '/proc'; path: '/proc' | base/env; selector.log; base-i1e.log |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: migration 220 target accepts current catch-up | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:41:9) | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:41:9) | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: G9r migration 240 target accepts current catch-up | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:41:9) | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:41:9) | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx46_so_release_metadata.test.mjs | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | AssertionError [ERR_ASSERTION]: current output: content/v2/so16/art.json; actual: false,; expected: true,; operator: '==', | AssertionError [ERR_ASSERTION]: current output: content/v2/so16/art.json; actual: false,; expected: true,; operator: '==', | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | AssertionError [ERR_ASSERTION]: real migration 220 startup must be held; actual: undefined,; expected: undefined,; operator: 'fail', | AssertionError [ERR_ASSERTION]: real migration 220 startup must be held; actual: undefined,; expected: undefined,; operator: 'fail', | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:41:9) | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:41:9) | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:41:9) | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:41:9) | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/macq/wt/XB10bK/tests/v2/fixtures/nx75/process.mjs:41:9) | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; at assertSupervisorHost (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:14:35); at runProcess (file:///Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base/tests/v2/fixtures/nx75/process.mjs:41:9) | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild timeout reaps a TERM-resistant detached descendant | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real authority setup fault is asserted and all owned disposers run | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real authority dispose fault is asserted and all owned disposers run | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild cancellation awaits the resistant detached descendant without timing out | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild spawn error is bounded and leaves the borrowed owner available | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-xrDZFz | Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/jobs-out/XB10bK/tmp/nx08-contract-MUSuOA | base/env; selector.log; base-fast-v2.log |
| tests/pages/build_pages.test.mjs | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; actual: [; expected: [],; operator: 'deepStrictEqual', | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; actual: [; expected: [],; operator: 'deepStrictEqual', | base/env; selector.log; base-fast-pages.log |
| tests/pages/build_pages.test.mjs | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | AssertionError [ERR_ASSERTION]:; actual: 1,; expected: 2,; operator: 'strictEqual', | AssertionError [ERR_ASSERTION]:; actual: 1,; expected: 2,; operator: 'strictEqual', | base/env; selector.log; base-fast-pages.log |
| tests/pages/glb_parts.test.mjs | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; actual: [; expected: [],; operator: 'deepStrictEqual', | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; actual: [; expected: [],; operator: 'deepStrictEqual', | base/env; selector.log; base-fast-pages.log |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | AssertionError [ERR_ASSERTION]: {; SHA values b5acc6bea99e8ba0a9efef0017aa18362fa918cee827a4075dcd7943017a5aec; actual: false,; expected: true,; operator: 'strictEqual', | AssertionError [ERR_ASSERTION]: {; SHA values 9d3ceee34e41ed96129cb6549687b9d8f850fdec4e9a61985b6e910f992c8edd; actual: false,; expected: true,; operator: 'strictEqual', | base/env; selector.log; base-fast-pages.log |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 independent real build outputs clean success, refusal and error siblings | AssertionError [ERR_ASSERTION]: {; SHA values 07f7f4e265517a944db45c1c11bdc0d65c144113e79ee5a54b7a87385fb611fb; actual: false,; expected: true,; operator: 'strictEqual', | AssertionError [ERR_ASSERTION]: {; SHA values e4751ff9180bb57ee8d4c0d4406cd7b86c4be6da2d0837ee49387ea8f3c2a647; actual: false,; expected: true,; operator: 'strictEqual', | base/env; selector.log; base-fast-pages.log |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 interruption fails the owned child and reaps descendants before scratch deletion | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:; at process.processTicksAndRejections (node:internal/process/task_queues:104:5); actual: false,; expected: true,; operator: 'strictEqual', | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:; at process.processTicksAndRejections (node:internal/process/task_queues:104:5); actual: false,; expected: true,; operator: 'strictEqual', | base/env; selector.log; base-fast-pages.log |
| tests/i18n/nx131_js_scan.test.mjs | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:; actual: false,; expected: true,; operator: 'strictEqual', | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:; actual: false,; expected: true,; operator: 'strictEqual', | base/env; selector.log; base-fast-other.log |

## A6 contracts, inputs, scope and brands

Attached checker REQUIRES 43/43 PASS; PROVIDES 5/5 PASS. Additional current-task file/negative contracts 33/33 PASS (additional-contracts.json). Log contracts were dispatcher/depsd checks and no queue/dependency/log marker was written. Required docs/gfx/XB10_LOOK.md Sections, hash/pointer/generator/output inventory and host handoff are present.

Input manifest checker exits 1: 24/32 declared files match hashes; all eight XD1 Gate A C1–C8 images are absent from the read-only Mac attachment. They are not compiler inputs. No image, attachment, SHA or manifest was fabricated or repaired (inputs.log, input-manifest-inventory.json).

| Missing read-only attachment path |
| --- |
| XD1/img/gate_a/C1_nhahat_1720.png |
| XD1/img/gate_a/C2_caudat_1200.png |
| XD1/img/gate_a/C3_chosat_0700.png |
| XD1/img/gate_a/C4_tambac_0545.png |
| XD1/img/gate_a/C5_dienbienphu_2030.png |
| XD1/img/gate_a/C6_hoangdieu_1740.png |
| XD1/img/gate_a/C7_lechan_0830_jun.png |
| XD1/img/gate_a/C8_tapthe_1530.png |

The final native checker runs with check_buffer.mjs only to raise child_process.execFileSync maxBuffer to 32 MiB for the existing oversized KNOWLEDGE Git output. This changes no assertion, source, scope or denylist. Scope/design-copy/line bounds/append/changed-file brand checks are evaluated and scope_brand.json retained. Final checker exit: 1. Evidence: a6-final.log and a6-final.exit.json (preliminary); the final replay after this report is written and before K is added is recorded in a6-final-before-k.log / .exit.json and self_review.md.

Raw pinned-base git diff --check flags the 318 CRLF lines of content/gfx/design_src/XD6/SPEC.md. SOURCE_MAP requires this exact byte copy; changing line endings would violate its hash. Keep the source and report the input/checker conflict. Plain git diff --check for the uncommitted documentation passes. Budget, flags, parity pins, source owners and all eight generated outputs remain byte-identical to base. The K report is the only explicit scope.json exception, added last after native final verification.

| Full runtime brand scan | Files | Hits | Stale allow entries | Exit |
| --- | --- | --- | --- | --- |
| base | 919 | 0 | 0 | 0 |
| final | 921 | 0 | 0 | 0 |

No aesthetic adjustment, library duplication, defect hunk, occlusion move or camera change was made. C2/C5 walk and C4 phone stay with X0cF-FOLLOWUP/XH0a; C8 seams stay with XB8. The only existing runtime edit is the two-line library binding; the only owner generator edit is its 10-line source option. Per-file final scope/line/invariant evidence is scope-audit.json; all changed files are authorized, including the explicitly authorized final K report. KNOWLEDGE preserves its original prefix and appends exactly one XB10b (2026-11-12) K heading.

## Commands, timing and resources

Each listed long command is wrapped with timeout --signal=TERM --kill-after=5s. Full exact argv, cwd, elapsed time and exits, including red-first development attempts, are in commands.jsonl. Labels below identify their matching log and exit.json files under E.

| Label | Bound seconds | Exit | Elapsed ms | Command |
| --- | --- | --- | --- | --- |
| a1-red-initial | 90 | 1 | 178 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10b_look.test.mjs |
| probe-red-initial | 90 | 1 | 162 | node --import ./tests/net/register.mjs --test tests/gfx_xb10b_probe.test.mjs |
| a1-precommit | 240 | 0 | 21135 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10b_look.test.mjs tests/gfx_xb10b_probe.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs |
| a1-base-final-red | 90 | 1 | 502 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10b_look.test.mjs tests/gfx_xb10b_probe.test.mjs |
| catalog-identity-red | 60 | 1 | 210 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern '^XB10b empty runtime overrides preserve the injected catalog identity$' tests/gfx_xb10b_look.test.mjs |
| a1-postfix | 240 | 0 | 11781 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10b_look.test.mjs tests/gfx_xb10b_probe.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs |
| a1-base-postfix | 90 | 1 | 317 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10b_look.test.mjs tests/gfx_xb10b_probe.test.mjs |
| decal-base | 60 | 0 | 365 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern '^actual injected XB3 uses its public batch and layer feed, with explicit synthetic texture data$' tests/gfx_xb5b5_contract.test.mjs |
| decal-final | 60 | 0 | 361 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern '^actual injected XB3 uses its public batch and layer feed, with explicit synthetic texture data$' tests/gfx_xb5b5_contract.test.mjs |
| generated-check | 90 | 0 | 1260 | node tools/gfx/xb10_look.mjs --check |
| generated-check-postfix | 90 | 0 | 534 | node tools/gfx/xb10_look.mjs --check |
| xb7-check-final | 90 | 0 | 98 | node tools/gfx/build_actor_look.mjs --in /Users/macstudio/hp-world-work/box-attach/XB7-in --check |
| p3 | 1500 | 1 | 683545 | node tools/qa/gfx/xb10_probe.mjs --mode combined --final . --profiles T1 --flags gfx2=1 --checks tests/fixtures/gfx_xb10b/probe_checks.mjs --street-ready-ms 900000 --out /Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10b/p3 |
| parity | 2400 | 1 | 902733 | node --import /Users/macstudio/hp-world-work/jobs-out/XB10bK/ephemeral_ports.mjs tools/qa/gfx/xb10_probe.mjs --mode parity --base /Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10-base --final . --profiles T3,T1 --flags gfx2=1 --out /Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10b/parity |
| lm-base | 170 | 0 | 3527 | node tools/lm_check.mjs |
| lm-final | 170 | 0 | 3499 | node tools/lm_check.mjs |
| lm-postfix | 90 | 0 | 1447 | node tools/lm_check.mjs |
| water-base | 170 | 0 | 601 | node tools/waterbfs.mjs |
| water-final | 170 | 0 | 635 | node tools/waterbfs.mjs |
| water-postfix | 90 | 0 | 343 | node tools/waterbfs.mjs |
| diag | 600 | 1 | 63522 | node /Users/macstudio/hp-world-work/jobs-out/XB10bK/diag_runner.mjs |
| selector-plan | 180 | 0 | 2425 | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --json --no-cache |
| selector-scoped-plan | 180 | 0 | 2922 | node --import /Users/macstudio/hp-world-work/jobs-out/XB10bK/selected_only.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --json --no-cache |
| selector | 2700 | 124 | 2700053 | node --import /Users/macstudio/hp-world-work/jobs-out/XB10bK/selected_only.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --run |
| base-core | 120 | 1 | 18707 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern '^(all existing geometry helpers retain base counts AND vertex data with night options off&#124;FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run&#124;FIX2FU idle watchdog also kills owned descendants with separate process groups&#124;FIX2FU watchdog preserves the probe exit and summary on normal completion)$' tests/a10_lm_night.test.mjs tests/fix2fu_watchdog.test.mjs |
| brands-base | 180 | 0 | 13524 | node tools/ci_brand_grep.mjs --json |
| brands-final | 180 | 0 | 12906 | node tools/ci_brand_grep.mjs --json |
| provides | 110 | 0 | 163 | node /Users/macstudio/hp-world-work/box-attach/XB10b-in/check.mjs provides --repo . --evidence /Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10b |
| a6-final | 90 | 1 | 757 | node --import /Users/macstudio/hp-world-work/jobs-out/XB10bK/check_buffer.mjs /Users/macstudio/hp-world-work/box-attach/XB10b-in/check.mjs final --base d00553c031b2c0d19d21107dccf67de86ca6781e --repo . --evidence /Users/macstudio/hp-world-work/jobs-out/XB10bK/xb10b |
| base-fast-root | 420 | 1 | 12842 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^(?:NX86\ actual\ original\ consumer\ passes\ inside\ a\ three\-slot\ outer\ environment&#124;NX86\ supervisor\ reaps\ detached\ descendants\ and\ removes\ owned\ fixtures\ on\ abort&#124;NX86\ supervisor\ reaps\ detached\ descendants\ and\ removes\ owned\ fixtures\ on\ deadline&#124;NX86\ supervisor\ reaps\ detached\ descendants\ and\ removes\ owned\ fixtures\ on\ failure&#124;XB5bSLFU\ pass1\ and\ pass2\ yield\ inside\ gradual\ callbacks\ with\ exact\ dispatch\ tapes&#124;all\ existing\ geometry\ helpers\ retain\ base\ counts\ AND\ vertex\ data\ with\ night\ options\ off&#124;immutable\ authored\ provenance,\ pass1/2\ bytes,\ source\ words\ and\ no\ caller\ mutation&#124;solid\ ridge\ stays\ visible\ along\ its\ axis,\ inside\ the\ ridge,\ and\ within\ both\ tier\ budgets&#124;two\ generator\ runs\ produce\ byte\-identical\ checked\-in\ outputs)$' tests/a10_lm_night.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5bsl_slices.test.mjs tests/j12b_spots.test.mjs tests/nx86_mackit_negative_fixture.test.mjs tests/world1_ridge_dragons.test.mjs |
| base-fast-v2 | 420 | 1 | 37132 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^(?:1280\ px\ night&#124;G16a\ generator:\ all182\ exact\ outputs\ reproducible\ with\ ICN1,196\ symbols,198\ IDs\ and0\ gaps&#124;NX07\ migration\ scope:\ G9r\ migration\ 240\ target\ accepts\ current\ catch\-up&#124;NX07\ migration\ scope:\ migration\ 220\ target\ accepts\ current\ catch\-up&#124;NX46\ portable\ ICN1\-complete\ generation\ is\ deterministic\ and\ matches\ all\ 182\ current\ outputs&#124;NX75\ lifetime:\ acquisition,\ assertion\ and\ cleanup\ faults\ retain\ ownership\ and\ rejection&#124;NX75\ lifetime:\ actual\ G7\ startup\ cancellation\ closes\ the\ acquired\ DB\ before\ game\ mode\ starts&#124;NX75\ lifetime:\ actual\ NX07\ target\ cancellation\ drains\ startup\ before\ the\ next\ target&#124;NX75\ lifetime:\ parent\ exit\ and\ deadline\ both\ reap\ detached\ owners\ before\ scratch\ removal&#124;NX76\ real\ G8\ QueueCard\ requires\ the\ captured\ readiness\ account\ and\ keeps\ leave\ receipt\ identity&#124;NX76\ real\ authority\ dispose\ fault\ is\ asserted\ and\ all\ owned\ disposers\ run&#124;NX76\ real\ authority\ setup\ fault\ is\ asserted\ and\ all\ owned\ disposers\ run&#124;NX76\ resource\ cleanup\ is\ awaited,\ idempotent\ and\ exposes\ every\ body/disposal\ failure&#124;NX76\ runChild\ cancellation\ awaits\ the\ resistant\ detached\ descendant\ without\ timing\ out&#124;NX76\ runChild\ close\ waits\ for\ delayed\ descendant\ checks\ before\ releasing\ the\ borrowed\ owner&#124;NX76\ runChild\ spawn\ error\ is\ bounded\ and\ leaves\ the\ borrowed\ owner\ available&#124;NX76\ runChild\ timeout\ reaps\ a\ TERM\-resistant\ detached\ descendant)$' tests/v2/g16a_ingestion.test.mjs tests/v2/g17b_cups_tab_dom.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs |
| base-i1e | 45 | 1 | 17668 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^I1e smoke timeout cleans a real detached grandchild before returning$' tests/v2/i1e_activation.test.mjs |
| base-world-t1 | 360 | 1 | 89929 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts$' tests/gfx_xb2c_health_world_t1.test.mjs |
| base-world-t3 | 360 | 1 | 120327 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts$' tests/gfx_xb2c_health_world_t3.test.mjs |
| base-fast-other | 50 | 1 | 21556 | node --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^(?:actual\ js\ inventory\ is\ byte\ deterministic,\ complete\ per\-owner,\ and\ covered\ by\ version:1\ baseline)$' tests/i18n/nx131_js_scan.test.mjs |
| base-g17b | 180 | 0 | 2575 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity$' tests/v2/g17b_cups_tab_dom.test.mjs |
| base-fast-pages | 420 | 1 | 335141 | node --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^(?:NX83\ complete\ original\ consumers\ retain\ scratch\ until\ delayed\ Git\ completion\ and\ isolate\ fixture\ settings&#124;NX83\ independent\ real\ build\ outputs\ clean\ success,\ refusal\ and\ error\ siblings&#124;NX83\ interruption\ fails\ the\ owned\ child\ and\ reaps\ descendants\ before\ scratch\ deletion&#124;deploy_pages:\ giữ\ cổng\ cấm\ phát\ hành;\ khi\ được\ phép\ kiểm\ đăng\ nhập\ thì\ thoát\ 2,\ không\ lộ\ tài\ khoản&#124;kế\ hoạch\ dựng\ từ\ HEAD:\ bản\ gốc\ OVERSIZE\ được\ phát\ hành\ =\ các\ phần\ \(không\ còn\ tệp\ nguyên\),\ lite\ nguyên\ tệp,\ mọi\ tệp\ ≤\ 25\ MiB&#124;kế\ hoạch\ dựng\ từ\ HEAD:\ không\ lỗi,\ không\ tệp\ cấm,\ không\ GLB\ IP_REMOVED,\ đủ\ cặp\ gốc/lite,\ version\.json\ =\ HEAD)$' tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs |
| final-g17b | 180 | 1 | 2504 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-name-pattern '^G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity$' tests/v2/g17b_cups_tab_dom.test.mjs |

Evidence/work footprint (excluding symlink targets): 2303931649 bytes across 22610 files, including the archive. Largest individually reaped descendant RSS: 3811639296 bytes; this is not aggregate browser/job memory. Peak aggregate memory is UNMEASURED (resources.json). No installations, downloads, push, deploy, releases, restarts, credential reads or child agents.

Two interval processes were already reparented before lineage capture: PIDs 59032 (worktree) and 34894 (base archive), with the watchdog fixture birth times. Their original ancestry cannot now be proved, so they were left unsignalled; no cleanup-complete claim is made for them. Exact cwd/start/PID facts are in unverified-orphans.json and unverified-orphans-final.json for host follow-up. Later I1e children were captured and verified before individual cleanup signals; no process was selected for killing by executable name, command line, port or base SHA.

## Handoffs and gate

- XB5b / GBRg: resident whole-profile activation rejection, exact retained plan/yield/pass facts and missing rejected-candidate resource totals; keep budget unchanged.
- XH1: one 162242 ms first plan, null first-ready and no post-ready drive; obtain admission/resource evidence before host/Gate B work.
- XB10a / GBFXa: base OFF enterSolo timeout and absent after-ready A4 window; no warmup/program-create pass is claimed.
- Input packaging owner: restore the eight missing Gate A image attachments and resolve immutable CRLF source versus raw whitespace gate.
- LM / NX123 owner: base/final identity with absolute triangle pin drift +8578 T3 / +6814 T1.

XB10H1_INJECT_SMOKE: FAIL P3 resident-budget failure; MEASURE skipped

STREET_PLANS_DIR: UNMEASURED

STREET_PLANS_MANIFEST_SHA256: UNMEASURED

XB10B_BUILD: PARTIAL 661c13a2511149196abcb8de2b468c2758d25ba1 — A1 passes; A2, A5 and A6 are not complete passes. This is not a MEASURE-mode resume certificate.

no GPU timing, colour or Gate B claim

GATEB_ENTRY: NO-GO: P3 resident-budget activation failure; A2 timeout; A3 0/288 measured; A5 pin/diagnostic failures; A6 attachment/whitespace failures
STATUS: NO-GO: PARTIAL: P3 resident-budget activation failure; parity/counts/A4 incomplete; A5/A6 failures
