# NQCOLLIDE3 — Hoàn tất chặn xuyên tường tầng 2 Ngô Quyền

Pinned base: `57cb59fe3c602c21d1eb1fe8c75a18487340520d` (hotfix line). Job branch: `mac/NQCOLLIDE3`. Date: 19/11/2026 (ICT; work started 18/11 UTC). Implementation commit: `58558176ac0d3b1f490a73b2ba9d1f9e27e58aa3`.

The final collision safety command exits **0**. Runtime changes are retained because the full final gate passes. All 12 upper-floor wall entries are blocked for three seconds, all six stair routes pass, all 60 required saves recover into the gate component in one production frame, and the complete stable-surface census has zero disconnected or one-way nodes. The same final runtime passed the real Chrome/Metal keyboard tours with zero page or HTTP errors.

## Starting point and implementation

Started by applying `/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/REJECTED_RUNTIME.patch`, SHA-256 `6a8d6729c89ad2af7fdcabc68d1f856eae224eede8d0c74bb333ed8ae2fb2988`, to the pinned base. The rejected prototype was also reconstructed separately and audited with ablations: [original-replayed.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/original-replayed.json).

Only four runtime files change. Marked NQCOLLIDE3 additions in `js/lm/thptnq_campus.js` describe player solids, their campus scope and a baked table of 597 safe world-space points. `js/footprints.js` provides a generic height-aware index and table-only rescue. Three movement lines in `js/main.js` check both foot heights, resolve player solids and run atomic rescue before the frame displacement cap. One marked interior-controller call rescues the restored outdoor exit pose before yielding.

`js/main.js` remains **1,798 lines**. Its entire camera section, `js/world.js`, `js/clearance.js`, `js/cam_volumes.js`, `js/lm/thptnq_geometry.js`, `js/lm/thptnq_detail.js` and `js/nq/site.js` remain byte-identical to base. No geometry buffer changes at tiers 1 or 3. No content, UI text, CSS, glue, server, camera or hash-pin edits. Scope and patch provenance: [scope-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/scope-proof.json). KNOWLEDGE.md was appended without rewriting its existing bytes: [knowledge-append-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/knowledge-append-proof.json).

## The three owner decisions

1. **J1 remains open and connected.** Ablation identifies the rejected `J1_low_roof` group as the cut: the old graph has zero reachable J1 deck nodes with all barriers, versus 2,395 with only that group removed. The final build omits that low-roof blocker, preserves all 55 J1/A3 step nodes, and retains 2,395 reachable J1 deck nodes. Radius-0.6 m graph paths prove a 1.2 m lane to J1 and D6, with reverse reachability. Real keyboard tours pass J1 → D6 and D6 → J1. The low J1/A3 headroom remains the cosmetic issue explicitly accepted by the owner; the deck is not closed.
2. **S8/S9 ground pockets are solid.** The exact seeds `(-222.95, 2.08, 245.30)` and `(-205.95, 2.08, 311.55)` cannot remain standable. The enclosed S9 extension behind the drum is also filled. The landing top and stair routes remain traversable. The drum approach and a 1.2 m lane remain reachable; all 68 baseline nodes in its 1.5 m front region are retained.
3. **Rescue uses certified targets only.** All 597 baked points are collision-free and in both forward and reverse gate components on base and branch. Rescue scans this finite table for the nearest same-floor point (within 0.1 m elevation), then falls back to the nearest point on any floor only if necessary. It never searches lattice nodes at runtime. It runs before the ordinary frame cap and immediately on interior exit. The new tests also cover late-loaded collision data, removal of old plans, non-campus no-op behaviour, the rejected J1-adjacent save, the two pocket seeds, and the old H1/D4 saved poses.

The exhaustive census also finds **4,346 pre-existing orphan nodes** on base: 2,400 in neighbouring closed shells (zone `g_yard`), 967 in D4's closed ground shell, 976 in its closed upper loggia, and three in D8 room shells. These inaccessible shell interiors are made consistently non-standable; the public D4 ground loggia keeps all 640 nodes. Door, interaction and exit checks remain intact. Evidence: [base-all-surface-census.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/base-all-surface-census.json).

## Audit domain and safety measurements

The graph uses a 0.25 m grid, 0.44 m body radius and eight-neighbour movement without diagonal corner cutting. It separately enumerates every stable walking surface, including surfaces absent from the base gate graph, then checks reverse reachability. A 1 m perimeter apron includes the existing open west walking lane: clipping the graph at the survey polygon invented disconnected boundary slivers. The default camera-audit domain is unchanged. Both base and branch complete a real keyboard walk from the gate to approximately `(-286.53, 2.00, 256.51)` in that lane; their hash-matched `boundary/capture.json` receipts are required by the final gate. This enlarges the comparison domain from the earlier 169,649-node base graph to 171,860; both sides use the same domain.

An additional check at the runtime's exact **0.45 m radius** reports 119,112 gate nodes and one coarse-grid orphan at `(-198.95, 2.08, 278.80)`, with zero one-way nodes. This is a grid corner-cut restriction, not a trapped player: using the actual production movement functions, the player walks from that exact point to the gate node `(-198.70, 2.08, 278.55)`, returns exactly, and walks out again. All three legs take eight frames, with one initial placement, no intermediate relocation and at most 0.05 m per frame. No new player solid overlaps this point. The raw 0.45 m census is retained as a failed graph diagnostic, alongside the passing continuous movement proof; it is not relabelled as a passing census. Evidence: [actual-radius-census.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/actual-radius-census.json), [actual-radius-local-walk.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/actual-radius-local-walk.json), [actual-radius-continuous-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/actual-radius-continuous-proof.json).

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

All authored gate, yard, door and usable interaction approach points remain in the main component. The flagpole's exact centre is occupied by its existing pole collider on both versions, as already recorded in NQCOLLIDE1/2; its 47 surrounding approach nodes are preserved. All enumerated interaction fronts lose zero nodes. L1 exits retain 2.08 m and L2 exits retain 6.13 m. The actual controller exit code checks 688 d1 poses, 1,606 L1 poses and 1,111 L2 poses; respectively 132, 676 and 781 invalid poses are rescued on exit. The default exit fallback also passes.

Final gate and zone data: [final-audit.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/final-audit.log), [final-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/final-audit.json), [final-audit.md](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/final-audit.md). Tier 3 repeats the Node collision, geometry, rescue and graph checks with the same zero unexplained losses: [tier3-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/tier3-audit.json). Its sole gate omission is the tier-3 native tour, which is not claimed; the complete native proof and final `--require-safe` run use tier 1.

## Accounting for the rejected 5,833 public-by-zone losses

All 5,833 original coordinates are matched against the final graph. **2,534 are restored**; all **3,299 remaining losses** have witnesses from the unchanged BASE geometry:

| Resolution | Nodes |
|---|---:|
| Restored | 2,534 |
| Player body contacts an existing shell wall | 2,312 |
| Player body contacts an empty shell interior | 452 |
| Actual stair/ramp underside clearance below 1.9 m | 535 |
| Unclassified | 0 |

The classifier never exempts a coordinate merely because of its zone name or a new collider label. It uses base wall polygons, base room-floor polygons with the surveyed stair wells removed, and measured underside clearance. Negative clearance cannot excuse a stair-top point. New negative tests protect open yard space, sufficient headroom, stair tops and open stair wells. There are no newly lost public points outside the original set. Every coordinate and witness polygon is retained in [original-5833-analysis.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/original-5833-analysis.json); zone bounds and examples follow.

| Zone | Restored | Wall contact | Shell interior | Under stair <1.9 m | Low landing pocket | Remaining coordinate bounds (x; y; z) | Example remaining point and witness |
|---|---:|---:|---:|---:|---:|---|---|
| D6_upper_floor | 64 | 859 | 0 | 0 | 0 | -282.200…-260.950; 7.080…7.080; 268.550…309.800 | (-269.700, 7.080, 268.550) → shell_wall_contact / base.solids[59] |
| D7_veranda_0 | 13 | 0 | 14 | 0 | 0 | -253.200…-228.950; 2.080…2.080; 251.800…257.050 | (-228.950, 2.080, 252.050) → shell_interior_contact / D7 |
| D7_veranda_1 | 0 | 322 | 21 | 0 | 0 | -270.700…-219.700; 6.130…6.130; 250.050…262.550 | (-219.700, 6.130, 250.050) → shell_wall_contact / base.solids[25] |
| D8_veranda_0 | 4 | 0 | 18 | 0 | 0 | -249.450…-211.950; 2.080…2.080; 307.050…313.800 | (-211.950, 2.080, 307.050) → shell_interior_contact / D8 |
| D8_veranda_1 | 0 | 355 | 18 | 0 | 0 | -258.950…-206.200; 6.130…6.130; 304.550…315.550 | (-209.700, 6.130, 307.050) → shell_wall_contact / base.solids[44] |
| D9 | 0 | 9 | 81 | 0 | 0 | -252.200…-237.700; 3.224…5.200; 240.050…243.300 | (-237.700, 3.224, 240.300) → shell_interior_contact / D1 |
| J1_A3_steps | 28 | 0 | 0 | 0 | 0 | none | all restored |
| J1_deck | 2395 | 385 | 0 | 0 | 0 | -285.950…-269.450; 6.130…6.130; 252.800…269.800 | (-270.700, 6.130, 262.050) → shell_wall_contact / base.solids[4] |
| J2_deck | 0 | 373 | 47 | 0 | 0 | -273.450…-257.450; 6.130…6.130; 307.800…326.050 | (-257.450, 6.130, 323.050) → shell_wall_contact / base.solids[26] |
| S2 | 0 | 4 | 45 | 66 | 0 | -263.950…-259.200; 2.080…6.130; 252.300…258.050 | (-261.950, 3.215, 256.300) → under_stair_low_clearance / S2_upper / clearance 1.884 m |
| S8 | 6 | 2 | 45 | 62 | 0 | -224.450…-219.700; 2.080…6.130; 244.050…249.800 | (-223.450, 2.411, 249.800) → shell_interior_contact / D7 |
| S9 | 2 | 3 | 32 | 58 | 0 | -209.950…-205.200; 2.080…6.130; 307.300…312.800 | (-207.450, 3.238, 309.050) → under_stair_low_clearance / S9_upper / clearance 1.680 m |
| g_D9 | 0 | 0 | 40 | 257 | 0 | -252.200…-237.950; 2.080…2.080; 240.300…243.800 | (-237.950, 2.080, 242.550) → under_stair_low_clearance / D9 / clearance 1.055 m |
| g_yard | 0 | 0 | 91 | 92 | 0 | -262.200…-203.700; 2.080…2.080; 229.800…314.550 | (-218.950, 2.080, 249.800) → shell_interior_contact / D7 |
| street | 22 | 0 | 0 | 0 | 0 | none | all restored |

All remaining low-clearance witnesses in this final set lie below a flight or ramp. The filled S8/S9 pocket seeds are separately tested through one production frame. No zone name alone grants an exemption.

## Base versus branch zone table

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

## Real GPU evidence

All final captures run through `node tools/qa/gpulock.mjs run -- ...`, using Chrome's `ANGLE Metal Renderer: Apple M5 Ultra`, tier 1. Both complete 12 wall probes, all ten required movement tours, and real E/Escape entry and exit through L1 and L2. The player is placed only at the start of each route; subsequent travel uses held keyboard input and production pointer steering. The final audit verifies the hashes of all eight served runtime seams, renderer, tier, errors, route results, endpoints and screenshot files. No D3D11 or software renderer is used.

Receipts: [native-base/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base/capture.json), [native-branch/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch/capture.json), [native-base/boundary/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base/boundary/capture.json), [native-branch/boundary/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch/boundary/capture.json). All four are complete with **0 page errors and 0 HTTP errors**.

| Floor-2 spot | Base before | Base after wall pressure | Branch before | Branch after wall pressure |
|---|---|---|---|---|
| D7_7 | [native-base/D7_7-before.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base/D7_7-before.png) | [native-base/D7_7-after.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base/D7_7-after.png) | [native-branch/D7_7-before.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch/D7_7-before.png) | [native-branch/D7_7-after.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch/D7_7-after.png) |
| D8_7 | [native-base/D8_7-before.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base/D8_7-before.png) | [native-base/D8_7-after.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base/D8_7-after.png) | [native-branch/D8_7-before.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch/D8_7-before.png) | [native-branch/D8_7-after.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch/D8_7-after.png) |

The base crosses both shell walls; the branch remains on the veranda. Supplemental before/after saved-position images cover J1, both pockets, H1's closed shell and D4's closed upper loggia: [native-base-rescues/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base-rescues/capture.json), [native-branch-rescues/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch-rescues/capture.json). All five final endpoints are independently verified as gate-reachable and returnable in [supplemental-rescues-verified.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/supplemental-rescues-verified.json). These supplemental images observe two animation callbacks; the exact one-frame claim comes from the production-frame tests and audit. D4's old 6.58 m orphan pose falls back to a certified 2.08 m point because there is no eligible same-floor target.

An initial capture harness attempt used a nonexistent camera handle, produced a page error and was excluded. The harness was corrected to use the production pointer listener. Only the session's own browser was terminated after checking its process ancestry and worktree cwd. The final complete captures listed above have zero errors; `native-base-attempt1` is retained only as diagnostic history.

## Validation and instruction precedence

The later task-specific instruction says “Do NOT run the 53-minute test selector or the full suite” and instead requires the named tests plus every test referencing changed files, one file at a time, in both Node modes. This conflicts with the earlier generic `test_select --run` request. Following the later, specific instruction, the selector and full suite were not run. The following line records that decision; it is not fabricated tool output:

`TEST_SELECT NOT_RUN reason=ORCHESTRATOR_2026-11-18_named_and_referencing_tests_only`

The reference selection is recorded in [reference-tests/selection.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/reference-tests/selection.json). Tests run sequentially with a 600 s per-file timeout, in plain mode and with `--import ./tests/net/register.mjs`. Existing browser tests run headless; GPU work uses their repository GPU-lock helper. Test scratch directories are under the job's own `hp-world-work/tmp/NQCOLLIDE3` directory. Failures are replayed on a complete detached worktree of the pinned base, without using the stale local noibo ref.

## Test results

- **New regressions:** 13 cases (eight runtime, five certificate), all green on branch and all red on the pinned base, in both plain and preload modes. This is 26 passing branch cases and 26 expected failing base cases. Every new test file self-loads the register in its first statement. Per-case counts and logs: [new-regression-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/new-regression-proof.json), [followup-results.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/followup-results.json).
- **Named and referencing tests:** 132 existing files × two modes = 264 file/mode runs: 241 pass, 23 fail identically on base. Full run ledger: [reference-tests/results.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/reference-tests/results.json). None of the 23 baseline failures is attributed to this deliverable.
- **Final audit/knowledge checks:** ten additional file/mode runs pass after the last audit and KNOWLEDGE edits: [final-reference-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/final-reference-checks.json).
- **Committed-source checks:** the six files that build the actual repository HEAD were rerun in both modes against `58558176a`. Ten runs pass; the two build_pages runs retain only the same base asset-size assertion. Ledgers: [head-reference-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/head-reference-checks.json), [head-final-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/head-final-proof.json). Local artifact/planner checks do not publish or deploy anything.
- **Syntax and scope:** all 12 changed/new ESM files pass `node --input-type=module --check < file`; `git diff --check` passes. The main line count and camera byte equality are checked independently. [syntax-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/syntax-checks.json), [scope-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/scope-proof.json).
- **Evidence hygiene:** `tests/repo_hygiene_evidence.test.mjs` passes in both modes after the report copies are written; E/ stays ignored and untracked. [final-evidence-hygiene.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/final-evidence-hygiene.json).

All 14 explicitly required regression files pass in both modes:

| File | Plain | With register preload |
|---|---|---|
| `tests/nqcollide1_audit.test.mjs` | PASS | PASS |
| `tests/nqcollide2_proof.test.mjs` | PASS | PASS |
| `tests/nqcam2_camera.test.mjs` | PASS | PASS |
| `tests/nqcam2_exit.test.mjs` | PASS | PASS |
| `tests/hff_nq_camera.test.mjs` | PASS | PASS |
| `tests/gfx_patch_audit.test.mjs` | PASS | PASS |
| `tests/nq/hfh_door_entry.test.mjs` | PASS | PASS |
| `tests/nq/nq01_controller.test.mjs` | PASS | PASS |
| `tests/nq/nq12_world.test.mjs` | PASS | PASS |
| `tests/nq/nq13_integration.test.mjs` | PASS | PASS |
| `tests/nq/nqa34_world.test.mjs` | PASS | PASS |
| `tests/nq/nqa5_yard_acts.test.mjs` | PASS | PASS |
| `tests/nq/nq06_ceremony.test.mjs` | PASS | PASS |
| `tests/nq/nqfix3_escape.test.mjs` | PASS | PASS |

The NQCOLLIDE1/NQCOLLIDE2 audit tests were also rerun after finalizing the schema-3 gate. Legacy fixtures retain their original schema-2 semantics; no old assertion was changed. The complete movement/collision fixture selection is in the reference manifest linked above.

## Base/env failures

Each row below was rerun on the pinned base with the same Node mode. The error cause, failed-case count and failed test names match; the vehicle case also matches its numerical difference lines. Detailed normalized comparisons and both raw log paths: [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/base-env-comparison.json).

| File | Mode | Same failure on branch and base |
|---|---|---|
| `tests/entry1_name_layout.test.mjs` | plain | existing captcha placeholder timeout |
| `tests/entry1_name_layout.test.mjs` | preload | existing captcha placeholder timeout |
| `tests/gfx_gbfxa_late.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/gfx_x0dfu_off.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/gfx_xb10ardy_street.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/gfx_xb2c_runtime.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/gfx_xb5b8_contract.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/net/emote_anim.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/net/gamehooks.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/net/story3_schedule.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/net/vehicles_feel.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/pages/build_pages.test.mjs` | plain | existing asset-size oracle: `assets/art/cde/D_portrait_man_ga.webp`, 10650 versus 42648 bytes |
| `tests/pages/build_pages.test.mjs` | preload | existing asset-size oracle: `assets/art/cde/D_portrait_man_ga.webp`, 10650 versus 42648 bytes |
| `tests/v2/g15c_runtime.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/v2/g4b_isolation.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/v2/g4c_isolation.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/v2/g5b_integration.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/v2/g5b_integration.test.mjs` | preload | existing vehicle snapshot floating-point delta |
| `tests/v2/g5d_acceptance.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/v2/g5f_isolation.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |
| `tests/v2/i1e_activation.test.mjs` | plain | Linux /proc unavailable on macOS (`ENOENT`) |
| `tests/v2/i1e_activation.test.mjs` | preload | Linux /proc unavailable on macOS (`ENOENT`) |
| `tests/v2/nx25_transport_ports.test.mjs` | plain | plain Node cannot resolve three (`ERR_MODULE_NOT_FOUND`) |

These are baseline observations, not changed test oracles. The preload resolves those module-loader errors; `g5b_integration` still has the separately listed baseline floating-point assertion. The Linux-only I1e helper reads `/proc` and leaves its own interval fixture alive after failing on macOS. For each branch/base mode, only the two literal fixture PIDs were stopped, after recording the complete ancestry to this session's runner and verifying cwd inside this worktree or this job's output directory. No process was selected by name or port. The original failure remained red; cleanup did not turn the test green. Ownership records are `own-i1e-*-tree*.json` / `own-i1e-*cleanup*.json` in the output directory.

## Test oracles updated

None. No existing test file, pin or unrelated assertion was changed.

## Incidental

None. The report is explicitly requested, and KNOWLEDGE.md is an append within WRITE_SET.

## Supplemental saved-position screenshots

| Saved pose | Base | Branch |
|---|---|---|
| J1_saved | [native-base-rescues/J1_saved.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base-rescues/J1_saved.png) | [native-branch-rescues/J1_saved.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch-rescues/J1_saved.png) |
| S8_pocket | [native-base-rescues/S8_pocket.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base-rescues/S8_pocket.png) | [native-branch-rescues/S8_pocket.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch-rescues/S8_pocket.png) |
| S9_pocket | [native-base-rescues/S9_pocket.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base-rescues/S9_pocket.png) | [native-branch-rescues/S9_pocket.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch-rescues/S9_pocket.png) |
| D4_closed_loggia | [native-base-rescues/D4_closed_loggia.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base-rescues/D4_closed_loggia.png) | [native-branch-rescues/D4_closed_loggia.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch-rescues/D4_closed_loggia.png) |
| H1_closed_shell | [native-base-rescues/H1_closed_shell.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-base-rescues/H1_closed_shell.png) | [native-branch-rescues/H1_closed_shell.png](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/native-branch-rescues/H1_closed_shell.png) |

Raw non-campus control trace pairs are retained in [control-traces/comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/control-traces/comparison.json); every base/branch JSON pair is byte-identical.

## Reproduction

Use an isolated checkout of the pinned base for `NQCOLLIDE3_BASE`, keep all test TMPDIR paths under the job tmp directory, and run test files sequentially. The production ban remains in force.

```sh
NQCOLLIDE3_BASE=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE3/base
NQCOLLIDE3_OUT=/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3
# Prepare the base checkout if it is not already present:
timeout 180 git worktree add --detach "$NQCOLLIDE3_BASE" 57cb59fe3c602c21d1eb1fe8c75a18487340520d

# Run once per new test file; repeat with the explicit register preload.
HPW_NO_DEPLOY=1 timeout 600 node --test tests/nqcollide3_runtime.test.mjs
HPW_NO_DEPLOY=1 timeout 600 node --import ./tests/net/register.mjs --test tests/nqcollide3_runtime.test.mjs
HPW_NO_DEPLOY=1 TEST_TARGET_ROOT="$NQCOLLIDE3_BASE" timeout 600 node --test tests/nqcollide3_runtime.test.mjs
HPW_NO_DEPLOY=1 TEST_TARGET_ROOT="$NQCOLLIDE3_BASE" timeout 600 node --import ./tests/net/register.mjs --test tests/nqcollide3_runtime.test.mjs
# Run the same four commands for tests/nqcollide3_certificate.test.mjs.

# GPU captures: repeat for branch by omitting --base and using native-branch.
HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --base 57cb59fe3c602c21d1eb1fe8c75a18487340520d --tour --tier 1 --out "$NQCOLLIDE3_OUT/native-base" --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE3/browser
HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --base 57cb59fe3c602c21d1eb1fe8c75a18487340520d --boundary-only --tier 1 --out "$NQCOLLIDE3_OUT/native-base/boundary" --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE3/browser

HPW_NO_DEPLOY=1 HP_TIER=1 timeout 600 node tools/qa/nqcampus/collision_audit.mjs --base-root "$NQCOLLIDE3_BASE" --out "$NQCOLLIDE3_OUT/final-audit.json" --frames --capture-base "$NQCOLLIDE3_OUT/native-base" --capture-branch "$NQCOLLIDE3_OUT/native-branch" --require-safe
```

The final command exits 0 and emits:

```text
NQCOLLIDE3_AUDIT {"base":171860,"branch":119470,"removed":52390,"protectedRemoved":0,"disconnected":0,"geometryUnchanged":true,"safe":true,"failures":[]}
```

## Limits and handoff

The graph is a static 0.25 m audit, not a proof over all continuous positions or every arrangement of moving actors. Moving NPCs/traffic and seasonal props are excluded from graph obstructions; the native tours run the actual game. The accepted low J1/A3 roof clearance remains cosmetic. The flagpole centre remains occupied by its original prop, with access preserved. Tier-3 native capture is not claimed. Every required collision item is complete; there is no partial runtime workaround awaiting a later fix.

Only the job branch was committed. No push, deploy, release, production access, Docker operation, sudo, credential/auth-home access, child agent or noibo rebase was used. Runtime patch and exact source manifest: [NQCOLLIDE3_RUNTIME.patch](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/NQCOLLIDE3_RUNTIME.patch), [implementation-manifest.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE3/implementation-manifest.json). Local capture servers use ephemeral loopback ports. The owned baseline checkout and test scratch directories are removed after validation; retained evidence stays in the job output directory. The report copies in docs/, ignored E/, and jobs-out are byte-identical. No E/ evidence is tracked or committed.

Report finalized 2026-11-18T17:02:14+00:00; elapsed approximately 95.3 minutes from task start.

STATUS: GO
