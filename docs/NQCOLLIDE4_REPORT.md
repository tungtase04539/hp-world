# NQCOLLIDE4 - Final merged collision safety gate

Job branch: `mac/NQCOLLIDE4`. Pinned hotfix base: `ac6fc009b89b4ad9a371efa51f91876e56f655da`. Collision comparison base: `57cb59fe3c602c21d1eb1fe8c75a18487340520d`, exactly as NQCOLLIDE3. Date: 19/11/2026 ICT.

**The complete NQCOLLIDE3 gate and the extended merged-tree gate both exit 0.** The branch retains the NQCOLLIDE3 player solids. All runtime, CSS and content bytes remain identical to the pinned hotfix base; no runtime fix or fallback disable was needed. `js/main.js` still has exactly **1,798 lines**. [Runtime hashes and scope proof](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/scope-proof.json).

## Gate table

| Measurement | Final result |
|---|---:|
| Base gate nodes | 171,860 |
| Branch gate nodes / all standable nodes | 119,470 / 119,470 |
| Removed nodes, including closed shell interiors | 52,390 |
| Raw removed public-by-zone nodes | 3,299 |
| Public removals without allowed geometric witnesses | 0 |
| Standable disconnected nodes | 0 |
| One-way nodes | 0 |
| Baked safe points passing on base and branch | 597/597 |
| Upper wall probes, 180 production frames each | 12/12 blocked |
| Additional wall pressure samples across 12 block/floor groups | 75/75 pass |
| S2/S8/S9 up and down, production movement | 6/6 pass |
| Atomic rescue, 20 ground + 20 D7 upper + 20 D8 upper | 60/60 pass |
| Original room-entry/exit eligible lattice poses | 3,405/3,405 pass |
| Non-campus control traces | 3/3 byte-identical, 960 total frames |

The same 0.25 m grid, 0.44 m graph radius, eight-neighbour rules, reverse reachability and 1 m boundary apron are used on both sides. All interaction fronts retain their baseline nodes. J1 and D6 retain their 1.2 m lanes; the drum approach also passes. The existing S8/S9 pocket regressions pass. Geometry buffers are unchanged. The occupied flagpole centre retains the original documented exception with all 47 approach nodes preserved.

The room-exit census covers d1: 688 poses, L1: 1,606, L2: 1,111. Old invalid poses are recovered in 132/676/781 cases respectively; the default exit also passes. These recovery cases are separate from the new legal-exit checks, which require zero rescues.

Original gate: [final-original-gate.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/final-original-gate.log), [final-original-gate.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/final-original-gate.json). Extended gate: [final-audit.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/final-audit.log), [final-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/final-audit.json). Raw outside-campus trace pairs: [control-traces/comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/control-traces/comparison.json).

```text
NQCOLLIDE3_AUDIT {"base":171860,"branch":119470,"removed":52390,"protectedRemoved":0,"disconnected":0,"geometryUnchanged":true,"safe":true,"failures":[]}
```

## Native Chrome / Metal receipts

Every capture used `node tools/qa/gpulock.mjs run -- ...`, headless Chrome, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, TIER 1, 1280 x 720. Capture servers use ephemeral loopback ports and `server=off`. The historical comparison uses the eight runtime overlays from 57cb59 as prescribed by the existing NQCOLLIDE3 capture tool; the branch serves the merged runtime. The original gate verifies the eight collision seams and all four original receipts. The additional merge receipt binds 17 current runtime files, including camera volumes, place signs, door plaques, yard acts, the character rig, attention state and NQ glue.

| Receipt | Tier | Page / HTTP errors |
|---|---:|---:|
| [native-base/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-base/capture.json) | 1 | 0 / 0 |
| [native-branch/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-branch/capture.json) | 1 | 0 / 0 |
| [native-base/boundary/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-base/boundary/capture.json) | 1 | 0 / 0 |
| [native-branch/boundary/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-branch/boundary/capture.json) | 1 | 0 / 0 |
| [native-merge/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-merge/capture.json) | 1 | 0 / 0 |

Both regular captures complete all twelve wall pushes; the historical base crosses the old upper walls and the merged branch blocks them. Both complete S2/S8/S9 up and down, J1 to D6 and back, the bike shed and drum approach (10/10 routes), plus real E/Escape L1 and L2 entry/exit. Both boundary receipts complete the gate-to-west-boundary keyboard walk. Only the start of each route is placed; movement thereafter uses held keyboard input and production pointer steering. No intermediate route teleport is used. Screenshot files and source hashes are checked by the final gate.

## Two floor-2 wall spots

All eight images were opened and inspected. The merged before/after pairs show the player remaining outside the wall on the veranda after three seconds of keyboard pressure; the historical after images show the old wall crossing.

| Spot | Historical before | Historical after | Merged before | Merged after |
|---|---|---|---|---|
| D7_7 | [native-base before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-base/D7_7-before.png) | [native-base after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-base/D7_7-after.png) | [native-branch before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-branch/D7_7-before.png) | [native-branch after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-branch/D7_7-after.png) |
| D8_7 | [native-base before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-base/D8_7-before.png) | [native-base after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-base/D8_7-after.png) | [native-branch before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-branch/D8_7-before.png) | [native-branch after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-branch/D8_7-after.png) |

## Merge-specific checks

| Check | Result |
|---|---|
| School landmark sign | Actual live `thptnq` placement (-194.1003378694, 2.25, 272.1220362791); 19,344 surface samples at <=0.1 m spacing, zero samples inside player solids |
| NQ L1/L2 door plaques | 1,404 live mesh samples at <=0.1 m spacing, zero samples inside player solids |
| Safe points versus sign posts | 597/597 unchanged by the actual `pushFromSignPosts` function at player radius 0.45 m, across all installed landmark signs |
| Camera-only metadata | 94 authored camera wall/roof volumes; removing them and injecting camera-only canopy/wall volumes over all test points produces byte-identical player traces |
| Legal verandas, Node | D7/D8 x floors 1/2 x 20 distinct points, each 0.5 m from a wall, 200 production frames each: 16,000 frames, 0 rescues, 0 displacement |
| Legal verandas, native | Same 80 points x 200 live animation frames: 16,000 frames, 0 rescues, 0 displacement |
| FBSALUTE / NQSYNC1 near a solid wall | Real N key at a legal yard point 0.5 m from a wall: flag phase holds rig clip -1 and the salute bit; show phase triggers clap clip 3; 200 frames each, 0 rescues |
| Legal interior exits | Real E/Escape at L1 and L2: legal landing and endpoint at 2.08/6.13 m, 200 frames after each exit, 0 rescues; production-controller Node check also passes |

Extra-check data: [merge-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/merge-checks.json); native action screenshots: [salute](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-merge/wall-flag.png) and [applause](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-merge/wall-show.png). Both screenshots were inspected and show the actual character action next to the wall. The QA calendar selects the 20/11 ceremony and advances only between flag/show phases; physics, key listeners, animation and actor collisions run normally.

The pinned NQCAM3 report explicitly marks its experimental yard-tree canopy camera work NOT DONE and removed. This exact base contains 15 authored plants with their existing player colliders, and no new yard-tree canopy camera implementation to enable. The check exercises all 94 camera metadata volumes actually present and a deliberately overlapping camera-only injection, rebuilding the deck index for each variant. Existing tree collision remains included in the production movement fixture.

The first supplemental capture imposed an unnecessarily strict XZ-equals-placement condition on L1 and rejected a legal endpoint shifted by about 0.209 m in the live-actor scene, despite zero rescues. The final capture records the landing separately and requires legal landing/end, preserved floor and zero rescues, as requested. L1's final landing and endpoint are both (-264.9143881363, 2.08, 259.7260915662); L2 remains (-218.6903864762, 6.13, 306.8064297742). The original failed supplemental receipt remains at [native-merge-initial/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/native-merge-initial/capture.json); it is not used as passing evidence. No game code was changed for this harness correction.

## Delivered changes

Runtime fixes: **none**. The only code changes are QA tools and the new regression in WRITE_SET. `collision_capture.mjs --merge-only` records the extra native checks. `collision_merge_checks.mjs` validates Node/native results and current source hashes. `collision_manifest.mjs` shares the eight-file collision and 17-file merge manifests without a CLI import cycle. `collision_audit.mjs --merge-proof <json>` adds schema 4 acceptance while preserving the original schema 3 gate. The first schema-4 CLI integration attempt exposed an import-cycle top-level-await issue in the new tooling; that was corrected and the complete final command then exited 0. Its diagnostic log is retained at [final-audit-cli-initial.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/final-audit-cli-initial.log).

The new regression rejects approving a schema-4 merged tree using only a valid old collision certificate. It fails on ac6fc009 in both plain and preload modes with `true !== false` at the missing-merge-proof assertion; the other two cases pass there. All three cases pass on this branch in both modes. Negative controls also reject stale camera/sign/rig hashes, missing error arrays, duplicate idle points, 199-frame samples, rescue events, missing ceremony phases and missing exits. Logs: [new-base-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/new-base-plain.log), [new-base-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/new-base-preload.log), [new-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/new-plain.log), [new-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/new-preload.log).

KNOWLEDGE.md is appended only, preserving every pre-existing byte: [knowledge-append-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/knowledge-append-proof.json). All six changed/new ESM files pass stdin syntax checks: [syntax-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/syntax-checks.json). No hash-pinned runtime file, camera code, content table, CSS or existing test oracle was edited.

## Regression results

All test files directly referencing changed collision tools ran individually, plain and with `--import ./tests/net/register.mjs`. The targeted camera, sign, interior and ceremony regressions also ran in both modes. Five documentation-related tests were also run in both modes; E9's existing plain-loader failure is classified below. The final report additionally selected NX48, which passes in both modes.

| File | Plain | Explicit preload |
|---|---|---|
| `tests/nqcollide1_audit.test.mjs` | PASS | PASS |
| `tests/nqcollide2_proof.test.mjs` | PASS | PASS |
| `tests/nqcollide3_certificate.test.mjs` | PASS | PASS |
| `tests/nqcollide3_runtime.test.mjs` | PASS | PASS |
| `tests/nqcam3_camera.test.mjs` | PASS | PASS |
| `tests/nqcam3_views.test.mjs` | PASS | PASS |
| `tests/nq/hfh_door_entry.test.mjs` | PASS | PASS |
| `tests/nq/nqa34_world.test.mjs` | PASS | PASS |
| `tests/nq/nqa5_yard_acts.test.mjs` | PASS | PASS |
| `tests/nq/nqsync1_yard.test.mjs` | PASS | PASS |
| `tests/nq/fbsalute_yard.test.mjs` | PASS | PASS |
| `tests/net/nqsync1_gestures.test.mjs` | PASS | PASS |
| `tests/net/fbsalute_remote.test.mjs` | PASS | PASS |
| `tests/net/fbsalute_send.test.mjs` | PASS | PASS |
| `tests/net/fbsalute_repin.test.mjs` | PASS | PASS |
| `tests/lmsign1_placement.test.mjs` | PASS | PASS |
| `tests/lmsign1_anchors.test.mjs` | PASS | PASS |
| `tests/lmsign2_runtime.test.mjs` | PASS | PASS |
| `tests/repo_hygiene_evidence.test.mjs` | PASS | PASS |
| `tests/nqcollide4_merge.test.mjs` | PASS (3/3) | PASS (3/3) |
| `tests/e9_xq_labels.test.mjs` | base/env (three loader) | PASS |
| `tests/gfx_gbrhffu_handoff.test.mjs` | PASS | PASS |
| `tests/qa/nx132_l10n_overflow.test.mjs` | PASS | PASS |
| `tests/qa/nx137_pacing.test.mjs` | PASS | PASS |
| `tests/solo_public.test.mjs` | PASS | PASS |
| `tests/v2/nx48_asset_manifest.test.mjs` | PASS | PASS |

Detailed matrices: [regressions.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/regressions.json), [knowledge-regressions.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/knowledge-regressions.json), [report-regressions.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/report-regressions.json). The manifest refactor was followed by another NQCOLLIDE2 run in both modes. No full suite was run.

The required selector ran with the pinned base and a 90-minute timeout, concurrency 1. Its exact result is:

```text
TEST_SELECT pass=1106 fail=15 files=91 ms=1289189 skip=18
```

[Full selector log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/test-select.log); [initial selection](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/selection.json); [final delivered-file selection](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/selection-final.json). `full=no`; no SELECTOR_FULL_SKIPPED exemption was needed. The initial run selected 92/2,146 files (91 runnable after one Darwin quarantine). The final selection contains 96 files; all four additions (E9, GBRhFFU, solo_public and NX48) were checked individually in both modes: [selection-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/selection-coverage.json). The two selected NXJ browser tests initially timed out acquiring the occupied GPU child lease. Their serial headless rerun through gpulock passed **2/2**, including 15 real UI viewport rows: [selector-native-retry.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/selector-native-retry.log), [selector-native-retry/summary.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/selector-native-retry/summary.json). E9's selected real-font browser check also passes with preload. These browser checks are regression observations, not additional collision/GPU-performance claims.

## Base/env results

Every remaining red listed here reproduces on pinned ac6fc009 with the same failed case names and substantive errors. Nothing in these tests was changed. Comparison records: [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/base-env-comparison.json).

| File | Mode | Same failure on base |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | preload | 4 cases: Darwin has no `prctl` symbol |
| `tests/v2/i1e_activation.test.mjs` | preload | 1 case: Linux `/proc` unavailable |
| `tests/v2/nx07_migration_scope.test.mjs` | preload | 2 cases: NX75 supervisor explicitly requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | preload | 4 cases: identical missing startup checkpoint / Linux-only supervisor errors |
| `tests/pages/build_pages.test.mjs` | plain | 1 existing image-size pin: `assets/art/cde/D_portrait_man_ga.webp`, 10650 versus 42648 bytes |
| `tests/nqo/nqoc_build.test.mjs` | plain | 1 pre-existing CPU-skinning extraction error: `remoteSoleMatrices is not defined` |
| `tests/e9_xq_labels.test.mjs` | plain | `ERR_MODULE_NOT_FOUND` for `three`; preload passes |

The selector also emitted `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` for its existing Linux `/proc` fixture. Linux CI owns the platform-dependent reruns. The image-size pin and CPU-skinning extraction error are existing base failures, not claims about platform compatibility; they remain outside this job's WRITE_SET.

The I1e fixture leaks its two interval processes after its `/proc` exception. Only this session's literal fixture PIDs were stopped: 3151/3150 (selector) and 5035/5034 (base). Immediately before signaling, each PID's complete ancestry was verified back to this job's runner and its cwd was verified inside this worktree or this job's output checkout. Ownership/cleanup records: [i1e-selector-ownership-before-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/i1e-selector-ownership-before-cleanup.json), [i1e-selector-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/i1e-selector-cleanup.json), [i1e-base-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/i1e-base-cleanup.json). Cleanup preserves the original test failures. No unrelated process was signaled.

## Reproduction

```sh
NQCOLLIDE4_OUT=/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4
NQCOLLIDE4_BASE=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE4/base
NQCOLLIDE4_TMP=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE4/browser
timeout 180 git worktree add --detach "$NQCOLLIDE4_BASE" 57cb59fe3c602c21d1eb1fe8c75a18487340520d

HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --base 57cb59fe3c602c21d1eb1fe8c75a18487340520d --tour --tier 1 --out "$NQCOLLIDE4_OUT/native-base" --tmp-root "$NQCOLLIDE4_TMP"
HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --base 57cb59fe3c602c21d1eb1fe8c75a18487340520d --boundary-only --tier 1 --out "$NQCOLLIDE4_OUT/native-base/boundary" --tmp-root "$NQCOLLIDE4_TMP"
HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --tour --tier 1 --out "$NQCOLLIDE4_OUT/native-branch" --tmp-root "$NQCOLLIDE4_TMP"
HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --boundary-only --tier 1 --out "$NQCOLLIDE4_OUT/native-branch/boundary" --tmp-root "$NQCOLLIDE4_TMP"
HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --merge-only --tier 1 --out "$NQCOLLIDE4_OUT/native-merge" --tmp-root "$NQCOLLIDE4_TMP"

HPW_NO_DEPLOY=1 timeout 120 node tools/qa/nqcampus/collision_merge_checks.mjs --out "$NQCOLLIDE4_OUT/merge-checks.json" --capture "$NQCOLLIDE4_OUT/native-merge/capture.json"
HPW_NO_DEPLOY=1 HP_TIER=1 timeout 600 node tools/qa/nqcampus/collision_audit.mjs --base-root "$NQCOLLIDE4_BASE" --out "$NQCOLLIDE4_OUT/final-audit.json" --frames --capture-base "$NQCOLLIDE4_OUT/native-base" --capture-branch "$NQCOLLIDE4_OUT/native-branch" --merge-proof "$NQCOLLIDE4_OUT/merge-checks.json" --require-safe
# Omitting --merge-proof reproduces the original NQCOLLIDE3 final gate.
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE4 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ac6fc009b89b4ad9a371efa51f91876e56f655da --run --concurrency 1
```

## Zone table

| Zone | Base | Branch | Removed | Disconnected |
|---|---:|---:|---:|---:|
| D3_south_steps | 49 | 49 | 0 | 0 |
| D4_loggia_0.08 | 640 | 640 | 0 | 0 |
| D6_upper_floor | 8524 | 7665 | 859 | 0 |
| D7_rooms2 | 5937 | 0 | 5937 | 0 |
| D7_veranda_0 | 1082 | 1068 | 14 | 0 |
| D7_veranda_1 | 1823 | 1480 | 343 | 0 |
| D8_rooms2 | 7139 | 0 | 7139 | 0 |
| D8_veranda_0 | 1096 | 1078 | 18 | 0 |
| D8_veranda_1 | 1868 | 1495 | 373 | 0 |
| D9 | 818 | 728 | 90 | 0 |
| detail_Y5_platform | 145 | 145 | 0 | 0 |
| detail_Y5_step | 17 | 17 | 0 | 0 |
| g_D1 | 8953 | 0 | 8953 | 0 |
| g_D3 | 3238 | 74 | 3164 | 0 |
| g_D6 | 7725 | 0 | 7725 | 0 |
| g_D7 | 5440 | 286 | 5154 | 0 |
| g_D8 | 6322 | 10 | 6312 | 0 |
| g_D9 | 652 | 355 | 297 | 0 |
| g_G1a | 88 | 88 | 0 | 0 |
| g_G1b | 88 | 88 | 0 | 0 |
| g_J1 | 2504 | 251 | 2253 | 0 |
| g_J2 | 2729 | 275 | 2454 | 0 |
| g_N1 | 1401 | 1401 | 0 | 0 |
| g_yard | 67246 | 67063 | 183 | 0 |
| J1_A3_steps | 55 | 55 | 0 | 0 |
| J1_deck | 2780 | 2395 | 385 | 0 |
| J2_A3_steps | 54 | 54 | 0 | 0 |
| J2_deck | 3194 | 2774 | 420 | 0 |
| P1 | 1584 | 1584 | 0 | 0 |
| S1 | 164 | 164 | 0 | 0 |
| S2 | 420 | 305 | 115 | 0 |
| S6 | 262 | 262 | 0 | 0 |
| S7 | 222 | 222 | 0 | 0 |
| S8 | 399 | 290 | 109 | 0 |
| S9 | 379 | 286 | 93 | 0 |
| street | 26823 | 26823 | 0 | 0 |

## Test oracles updated

None. No existing assertion or hash pin was changed.

## Incidental

None. The report is explicitly requested; KNOWLEDGE.md is an allowed append. Temporary fixtures created by selected tests are cleaned up, not committed.

## Handoff and limits

The graph is a static campus audit; moving actors are covered by the native observations, not by a proof over every possible arrangement. The accepted J1/A3 cosmetic headroom issue is unchanged. Native evidence is TIER 1, as required by the original final gate; no new TIER 3 or performance claim is made.

Only the current job branch is committed. No push, deploy, release, production access, Docker operation, sudo, auth-home/credential access, child agent, stash or noibo rebase was used. GPU work used gpulock; no D3D11/software renderer is claimed as native proof. Owned baseline checkouts and test scratch are removed after validation: [cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE4/cleanup.json). Evidence remains in the requested jobs-out directory. The report copies in docs/, ignored E/, and jobs-out are byte-identical; no E/ evidence is tracked.

Report finalized 2026-11-18T20:16:49.560252+00:00; elapsed approximately 33.9 minutes from task start.

STATUS: GO
