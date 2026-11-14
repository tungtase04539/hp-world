# LTSTADbFUF — fix round for LTSTADbFU

Date: 2026-11-14. Branch: mac/LTSTADbFUF. Pinned BASE: 6171f639625080b385f8bda98ab802dc93c88a83.
First attempt: code c68d6ab7e7dde7d8a1f2abfb6b0d3f1c6aa0c164, report f5a43ceca5169f0d374a875f6afce033db2ae4be. Merge on this branch: 5e9df6d3cb00b7cc3bd58935a6374186a1bb1355. Fix code commit: c13d1e174b9907d4d9da7cffd4a9543e9501c871. The final documentation commit is recorded in E/commits.json.
E = /Users/macstudio/hp-world-work/jobs-out/LTSTADbFUF. This report is byte-identical to E/LTSTADbFUF_REPORT.md and E/LTSTADbFU_REPORT.md.

The avatar and near-plane defects are fixed and the camera tests are green. Native A4 view thresholds remain unmet; the authorised outcome is NO-GO for an owner decision on roof fade. No fade or roof geometry/material change was made. A newly exposed off-graph source pin also remains outside WRITE_SET and is explicitly recorded below.

The requested `git merge --no-ff fix/LTSTADbFU` returned “Already up to date”: that local ref points at 15df11cd63ca135e9ad62ee2d762f714ae8429dd and contains no implementation. The completed first attempt was present in local history at f5a43ceca; it was merged with `--no-ff`, rather than reimplemented. No local noibo ref was used as a diff/base target.

## Per-finding result

| Finding | Result | Evidence / practical result |
|---|---|---|
| 1. Collapsed seated camera | PASS; PC T3/T1 verified; native phone verification complete | Slab distance has an 8 m floor (bounded by requested dist); fp.boom still wins for columns. Native W-top cam.cur = 7.984082–8.000000 m instead of about .839 m. Camera y = 15.79, below underside 16.14 − .35. Avatar is visible. |
| 2. Four near-plane corners / wedge | PASS | 379,392 W slot/pose/pitch/yaw probes; 902,756 covered corners; 0 segment failures, 0 corner failures. Actual T3/T1 PC frames have no near-plane truss wedge. |
| 3. Native roof/pitch A4 | FAIL ⇒ NO-GO | All four pitchFrac values remain below .20. T3 column roof ratio is .512476, above .50. Table and search below; no red camera test was retained. |
| 4. Shader activation pin | PASS | tests/gfx_patch_audit.test.mjs pins actual main.js:947; all 27 cases pass. |
| 5. Index fingerprint | PASS | Recomputed raw UTF-8 SHA-256 = 79e8955acd215a2272abc56ea7d8d4e248a2b235c7065f8ef58dca9fd2605896. All six M2L5 cases pass plain and with preload. |
| 6. Moto parity | PASS | Controlled live production camera steps use seeded yaw .7, 60 steps at dt=1/60; final values in unchanged.json. Node BASE/HEAD updateCamera remains bitwise equal, including a steep mounted camera under the roof. |
| 7. Soffit | Inspected; separate material job advised | T3 close soffit still has stretched/streaky texture. It is less dominant at the longer boom; it was not edited. |

## Camera rule and scope

The inherited JSON W_roof descriptor is retained: build() roofZ = back − .36·depth, half depth = .73·depth/2, box centre top − .45 and height .22, underside quad at top − .56. Thus the ring uses u = ±length/2 and d = [back − .725·depth, back + .005·depth], y0 = 16.14, y1 = 16.36. Drift checks against actual builder faces still pass at both tiers.

slabBoom clips the centre ray and, when given the real camera near/FOV/aspect, all four target-to-near-corner rays. The seven-argument analytic distance contract remains intact. The camera preserves a useful boom by flooring only the slab distance to min(8, cam.dist), then taking min with the original fp.boom result. Mounted vehicles bypass the two slab paths; drone dist>40 and occlusion-off retain the existing gate.

slabCap includes lower rows below the roof, rather than only y0−4 < yRef. A conservative near-corner radius expands coverage at ring edges: r² = near² + (near·tan(FOV/2))²·(1+aspect²). It also checks the target-to-camera segment when endpoints are outside. The cap remains y0−.35; the original ground clamp stays last. Calculations use scalar temporaries; no per-call arrays/objects are allocated. Empty slab arrays return immediately and the live world array supports late builds.

The old boom body is byte-identical to pinned BASE. Both committed baseline fixtures equal pinned BASE after the documented import-path normalization. Stripping only the camSlabs addition/default-export field yields the entire pinned stadium module byte-for-byte, including build() and all materials. main.js is +2/−1 lines, all inside updateCamera; index.js adds one registration line beside seats through production installPlan. No landmark unload path exists. Worker/cache/fallback/off/absent checks pass at both tiers. Census and exact source proofs: census.txt, census-classified.md, scope.json, diff-U0.txt, source-frozen.json.

Activities labels “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1, fishing/kite separation, protocol, shared/server code and other boom callers were not changed.

## Native A4: same shots and ray-grid protocol

Own loopback static and game servers use ephemeral ports; the game server comes from this checkout. All live sessions use gpulock and ANGLE Metal / Apple M5 Ultra, never software rendering for GPU claims. T3/T1, traffic off, time/weather held, dist13/pitch.34 untouched. Gate teleport only (626.5,739.7), then real input/physics climbing and seat interaction; yaw comes from synthetic pointer drag toward the pitch. Both client tiers and GPU strings are in live.json.

The inherited 64×36 NDC THREE.Raycaster protocol uses actual stadium meshes plus local avatar. Roof first hits use the physical ring and y band ±.05. Pitch hits require no earlier mesh hit before plane y=2 and lie in surveyed pitch way242712123. No metric was redefined to make it pass.

| Tier / shot | BASE roofFrac | HEAD roofFrac | BASE pitchFrac | HEAD pitchFrac | BASE cam.cur | HEAD cam.cur |
|---|---:|---:|---:|---:|---:|---:|
| T3 W-top-centre | 0.188368 | 0.052083 | 0.000000 | 0.050347 | 12.968220 | 7.984082 |
| T3 W-top-column | 0.226128 | 0.115885 | 0.000000 | 0.055122 | 13.000000 | 8.000000 |
| T3 W-mid-standing | 0.038628 | 0.038194 | 0.142361 | 0.143663 | 12.999999 | 12.999915 |
| T3 E-top | 0.000000 | 0.000000 | 0.152344 | 0.152344 | 13.000000 | 13.000000 |
| T1 W-top-centre | 0.193576 | 0.052083 | 0.000000 | 0.091580 | 12.968188 | 7.984102 |
| T1 W-top-column | 0.235243 | 0.115885 | 0.000000 | 0.063368 | 13.000000 | 8.000000 |
| T1 W-mid-standing | 0.038194 | 0.038628 | 0.142795 | 0.142795 | 12.999999 | 12.999911 |
| T1 E-top | 0.000000 | 0.000000 | 0.152344 | 0.152344 | 13.000000 | 13.000000 |

W-top roof ratios (HEAD/BASE): T3 centre .276498, column .512476; T1 centre .269058, column .492620. All roofFrac≤.25; T3 column misses the ≤50% BASE condition. PitchFrac is .050347/.055122 at T3 and .091580/.063368 at T1, all below .20. E-top has roofFrac0, ΔpitchFrac0 and camera position difference at numerical epsilon.

To check alternatives, rule-search.json explores 517 boom/height candidates per tier/slot (2,068 total), boom5…13 in .25 m steps and lowered heights including the cap. It rejects roof-band intersections, near-corner violations and out-of-frame seated-body anchors, then refines the best 16 per view with 64×36 rays on actual built meshes/material sides. Best refined pitchFrac: T3 centre .134983, T1 centre .138455, columns .077257. No tested candidate meets all three A4 view conditions. This is a finite geometry study, not a claim that roof fade alone guarantees a solution; native acceptance numbers above remain authoritative. No further roof/material work is authorised here.

Raw paired PC frames are in E/shots/BASE and E/shots/HEAD (1920×1080). On this case-insensitive Mac, the original BASE capture path aliases the detached base checkout; the16 known capture files were byte-verified into shots/ before cleanup, and only the eight session-created BASE capture originals were removed from that checkout. png-relocation.json records hashes and the inode collision. Owner PC and native touch phone frames are in E/owner/{BASE,HEAD}; phone-complete records viewport390×844, DPR1, touch and __hp.tier/GPU for both tiers and both W-top slots. owner-phone-complete.json state: PASS. Visual notes: visual-review.md. The T3 avatar can be partly occluded by normal railing; it is inside the frame, and the former ~40% truss wedge is absent.

## Quantized seated-height reference

All 20 two-client samples pass: max |yRec−yq| = 0.000, max raw error = 0.110≤.135, max drawn-feet error = 0.000≤.2 m. yq uses production dqY(qY(ySent)). All 14,244 slots across W/E/NW/SE pass Node codec and real footSurfaceY checks. Eight main clients have zero console errors; all four A sessions have zero CORRECT and zero violations.

| Situation | ySent | yq = yRec | Drawn feet / tread or walking y | Raw error |
|---|---:|---:|---:|---:|
| W top walking |13.60|13.50|13.60 /13.60|.10|
| W top seated, both slots |13.16|13.25|13.60 /13.60|.09|
| E top seated |10.36|10.25|10.80 /10.80|.11|
| Walking pitch |2.00|2.00|2.00 /2.00|0|

Evidence: a4-two-client.json, a4-quantized.json, native-acceptance.json and node-results.json. live.json.ok describes completed scenarios; native-acceptance.json.geometryPass is false and is not represented as an A4 view pass.

## Live unchanged situations and deterministic moto

| Tier / view | HEAD–BASE camera delta, m | ≤.01 m |
|---|---:|---|
| T3 street-RB-cut | 0.001626634 | PASS |
| T3 W-mid-standing | 0.000870761 | PASS |
| T3 moto-W-base | 0.000000000 | PASS |
| T3 drone | 0.000000000 | PASS |
| T3 lmproc-off-W-walk | 0.000275352 | PASS |
| T1 street-RB-cut | 0.000421091 | PASS |
| T1 W-mid-standing | 0.001008322 | PASS |
| T1 moto-W-base | 0.000000000 | PASS |
| T1 drone | 0.000000000 | PASS |
| T1 lmproc-off-W-walk | 0.000059854 | PASS |

T3: yaw equal=True, dt equal=True, vehicle position equal=True, steps=60, dt=0.016666666666667 s; T1: yaw equal=True, dt equal=True, vehicle position equal=True, steps=60, dt=0.016666666666667 s

The moto uses the live production frame loop and approved spawn/mount after walking to W stand base. Only this comparison seeds vehicle pose/heading and camera yaw, and temporarily fixes THREE.Timer.getDelta to 1/60; 60 camera events are recorded and the method is restored. It does not use wall-clock driving to compare yaw. A second live moving run seeds speed3 m/s and throttle.15, records60 production camera steps while velocity remains>1.5 m/s, then freezes only the screenshot after capture. moto-moving.json confirms T3/T1 camera delta0.000000000 m and bitwise-identical entire60-step position/velocity/yaw/camera trajectories; all four contexts have0 console errors. The preserved Node test separately executes the complete pinned BASE and current updateCamera bodies over identical state for 60 updates and compares position/quaternion/cur bitwise.

The broad live-shot W-mid arrival had small input/settling differences, so unchanged.json also repeats W-mid using the tighter .009 m walking arrival protocol. Main live ray-grid values are retained unchanged above. No seat or W-mid teleport is used. Street has an actual RB boom cut; drone uses (727,628,0,1.2,140); lmproc=off has no slabs.

## Node verification

| Gate | Pass / tests | Fail | Skip | Evidence |
|---|---:|---:|---:|---|
| Camera suite | 9/9 | 0 | 0 | final-nine.tap |
| Plain camera + new regressions + M2L5 | 17/17 | 0 | 0 | final.tap |
| Explicit preload camera + regressions + M2L5 | 17/17 | 0 | 0 | final-preload.tap |
| Shader audit | 27/27 | 0 | 0 | gfx-audit-final.tap |
| Bến Nghiêng | 6/6 | 0 | 0 | m2l5-final.tap |
| Named + footprint/transport + worker/brand | 108/108 | 0 | 0 | regression.tap |
| Additional camera census | 93/93 | 0 | 0 | camera-regression.tap |
| Pinned BASE regression control | 201/201 | 0 | 0 | base-regression.tap |

New frustum regression on pinned BASE: 0/2 pass, 2 intended assertion failures, 0 skip, no syntax/import error. Witnesses: default W-top camera y19.695332 above the roof; lower-row near corner y18.957489 over the ring. Inherited first attempt was reproduced at 8/9 with exactly5,906 corner failures. Final camera suite is9/9 with 379,392 probes, 902,756 covered corners and zero segment/corner failures. Min snapped boom is8 m. New PC/phone framing and lower-row witness tests pass plain and preload.

M2L5 all six cases PASS: 6×40 m ramp; real buffer elevations/jetty/plinth/stele/sea datum at every tier; safe OSM site and reproducible transforms; budgets/normals/determinism/collision/worker packets; flags-off source/registry invariance; release content and paired strings. Only the index hash literal changed in that test. The shader test changes only946→947 and its final27 cases pass.

Far-away median slabBoom = 0.049142 µs, original boom = 1.314592 µs (Node timing, not GPU performance). Syntax checks on ten changed JS/MJS files pass. Staged hermetic admission also passes19/19 (e10-staged.tap). requires.json rechecks13/13 source contracts on pinned BASE; dispatcher-owned REQUIRES_LOG was not read/synthesized locally.

CLAUDE gates: diag HEAD0, diag BASE0, tour0 (27 raw frames, NO JS ERRORS), waterbfs reaches all five destinations. Worker/brand13/13 is part of the named108 regression set. All named/camera controls pass201/201 on pinned BASE. No installs/network fetches were performed; QA static fallback reads already-present Git blobs with GIT_NO_LAZY_FETCH=1 into this job's asset cache.

## Selected regression run

SELECTOR_FULL_SKIPPED: the original selector requests FULL because tests/fixtures/ltstadbfu/camera_base.json is read by56 tests (>40). The task explicitly forbids full suite. select-bounded.mjs uses the original primer exports to compute each changed file's dependency/name selection against pinned BASE plus the named regressions. It passes730 test paths to the original CLI; dependency closure selects757/1755 with full=no. The CLI shows base=files because explicit file input is its documented override; the input list and per-file reasons were generated from the pinned-base diff, not local noibo.

Command: `node E/deadline.mjs 8100 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6171f639625080b385f8bda98ab802dc93c88a83 --run --no-cache --files-from E/selected-files.txt`. Timeouts exceed90 min, and slot waits are not treated as NO-GO. Existing selected browser tests ran headless. The32 skip entries belong to existing tests; new/changed camera tests have0 skips. No TEST_SELECT_DARWIN_SKIP file quarantine row was emitted in this run.

Raw footer (no totals synthesized from partial runs):

```text
TEST_SELECT pass=8494 fail=87 files=757 ms=5294425 skip=32
```

Per-file failure comparison currently recorded in failure-comparison.json:

| File | Case classification |
|---|---|
| server/test/i1a_economy.test.js | base/env-identical: 1 |
| server/test/i1e_internal.test.js | base/env-identical: 1 |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env-identical: 2 |
| tests/a10_lm_night.test.mjs | base/env-identical: 1 |
| tests/doson_rg2ffufu_boot.test.mjs | base-shared-different-detail: 1 |
| tests/gfx_xb2c_health_world_t1.test.mjs | base-shared-different-detail: 1 |
| tests/gfx_xb2c_health_world_t3.test.mjs | base-shared-different-detail: 1 |
| tests/gfx_xb5bsl_slices.test.mjs | base/env-identical: 1 |
| tests/ltstadafu_artifacts.test.mjs | head-only-case: 1 |
| tests/nq/nq13_integration.test.mjs | head-only-case: 1 |
| tests/nx20_hermetic_inputs.test.mjs | base/env-identical: 1 |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env-identical: 4 |
| tests/pages/build_pages.test.mjs | base/env-identical: 2 |
| tests/pages/glb_parts.test.mjs | base/env-identical: 1 |
| tests/pages/rg4e_ui_text.test.mjs | base/env-identical: 1 |
| tests/v2/g3a_isolation.test.mjs | head-only-case: 1 |
| tests/v2/g3c_isolation.test.mjs | head-only-case: 1 |
| tests/v2/g4a_isolation.test.mjs | head-only-case: 1 |
| tests/v2/g4b_isolation.test.mjs | head-only-case: 1 |
| tests/v2/g4c_isolation.test.mjs | head-only-case: 1 |
| tests/v2/g4d_isolation.test.mjs | head-only-case: 1 |
| tests/v2/g4e_isolation.test.mjs | head-only-case: 1 |
| tests/v2/g5b_integration.test.mjs | base/env-identical: 1 |
| tests/v2/i1c_qa.test.mjs | head-only-case: 1 |
| tests/v2/i1e_activation.test.mjs | base/env-identical: 1 |
| tests/v2/i1e_proof.test.mjs | head-only-case: 1 |
| tests/v2/nx07_migration_scope.test.mjs | base/env-identical: 2 |
| tests/v2/nx08_phone_contract.test.mjs | base-shared-different-detail: 4 |
| tests/v2/nx21_port_isolation.test.mjs | head-only-case: 33 |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env-identical: 4 |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base-shared-different-detail: 8 |
| tests/world1_ridge_dragons.test.mjs | base/env-identical: 1 |

A HEAD-only off-graph failure is independently reproduced by tests/ltstadafu_artifacts.test.mjs:35: BASE passes, HEAD fails because tools/qa/i1_offgraph.mjs:33 still pins index SHA58ad95… . The registration line changes it to79e895… . The same pin is a dependency of the idle-build finite edge, so two edges become unknown. Import expressions/targets themselves are unchanged. E/offgraph-index-pin.patch is one data-row proposal, not applied: this tool is outside WRITE_SET. E/offgraph-handoff.json proves an isolated copy with only that pin refreshed has0 unknown,0 missing, all guards valid and the expected off isolation; the repository tool remains unchanged. This is an unresolved HEAD regression, not base/env and not an incidental count edit. The hash changes because an existing runtime file was edited; the allowance for counts/snapshots caused only by new files does not apply.

Final comparison parses83 failing case blocks:44 HEAD-only blocks in12 files all trace to the read-only off-graph pin;24 match BASE error header/site/detail after explicit PID/temporary-path normalization;15 share a failing BASE case but have differing detail and are not labelled identical base/env. All failed selected files were replayed on pinned BASE. The focused NX140 rerun reproduced all three failures on BASE, including the synchronous minimizer case. Raw footer fail87 also includes parent failure events. Other BASE/env classifications require the same test/line and error in replay logs from E/base. Raw differences and reruns stay in failure-comparison.json and test-select.log. No new camera/A4-height test is red or skipped. The final report retains all unresolved required failures; no shared-case detail difference is silently classified as an identical base/env failure.

## A0–A6 self-review and scope

A0 source prerequisites/guidance: PASS. A1 census/registration/callers: PASS. A2 failing-first and final camera tests: PASS. A3 named and camera controls: PASS. A4 native frame/height/function checks are recorded, but view thresholds FAIL. A5 named gates PASS; selected regression details retain the unresolved source pin. A6 source boundaries, Provides, pinned fixture equality and frozen source hashes: PASS. Full command/evidence rows are in E/self_review.md. Unresolved required FAILs forbid GO.

No incidental repository edits outside WRITE_SET. The two reference tests are explicitly added to WRITE_SET by this fix-round task. The off-graph proposal is evidence only. No protocol/server/shared, activity UI, geometry/material, deployment, push, install, paid API, credential/auth-home access or child-agent work was performed. Own servers/browser contexts close normally; only an idle comparison runner created in this session was replaced after PID-parent/cwd/start-time verification (owned-waiter-stop.json). Detached BASE and session-owned process cleanup are recorded in base-remove.log and owned-process-final.json at completion. The I1e Linux /proc interval fixtures were stopped only after fresh ancestry/cwd/start-time proof in owned-i1e-cleanup.jsonl; the failures themselves are retained.

## Retained gaps

Jumping on the W top row can still bring the avatar head against/through the roof underside; this task changes camera placement and does not add head collision or alter roof material. Seat occupancy remains local, so remote players can use the same slot. These inherited gaps are not claimed fixed.

## LTSTADbFU (2026-11-14)

A roof hit distance is not a framing solution: keep a useful boom and lower the effective camera pitch. Check the actual near plane at edges and for lower covered rows, not only the centre ray or a narrow target-height band. Keep the legacy column boom intact. Validate the whole seated avatar in real PC/phone frames, and retain raw roof/pitch gate failures when the authorised rule cannot meet them. Source fingerprints can introduce separate downstream gates even when the import graph is unchanged; do not relabel a newly invalid pin as base/env. KNOWLEDGE.md remains read-only as required.

STATUS: NO-GO: owner decision roof fade
