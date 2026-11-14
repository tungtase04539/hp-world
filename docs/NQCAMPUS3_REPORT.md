# NQCAMPUS3FU — follow-up review, 15 November 2026

The follow-up improves the corridor/yard palette, compact clock gable, rear shed, stair enclosure, warm night windows, roof fascia and oblique wall rendering. Functional and budget gates pass. **Acceptance remains NO-GO:** none of the 26 frozen photo/tier rows reaches 16/20, only two rows have four passing structural ties, and the upper arcade/stair images still have visible defects. This report supersedes the earlier NQCAMPUS3 report for the current branch; it does not waive the photo gate.

Pinned base: `a993c2e505a6f53b08ee9c1ca46e1e50d894486b`. Branch: `mac/NQCAMPUS3FU`. Evidence directory, abbreviated **E** below: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3FU`. Commit provenance is in E/commit.txt. Only the authorized write set is changed. No push, deployment, release, shared-server restart, installation or child agents. Private photographs remain outside the repository; runtime artwork is procedural. No new brands, sign strings or content/player text were added.

## Follow-up disposition

| Item | Change and evidence | Disposition |
|---|---|---|
| 1. Merged cap pins | Verified the pinned-base ledger test contains 298930 and 129970, recorded in E/task1-base-pin-verification.txt. Follow-up geometry requires the exact measured pins below. Caps remain unchanged. | Verified; stale ledger discrepancy disclosed below |
| 2. Cream and ground palette | Corridor tiles use the unoccluded original N116 patches; cleaned N043 supplies layout only. Retuned both tiers identically, then ran palette.mjs over final captures. | PASS, all seven classes at both tiers |
| 3. Frozen-camera photo match | Rotated N083 shed across the rear view; moved its tree while retaining eight installed plants; moved drum into landing alcove; reduced gable width 6.6→4.6 m and rise 3.2→2.65 m. Re-captured and manually re-scored all 13 views at T1/T3. | FAIL, scores 10–14/20, 0/26 accepted |
| 4. Survey amendments | Tracked prospective re-freeze in tools/qa/nqcampus/survey.json, copied to E/survey.json, with original contract retained in E/survey-inherited.json. | Re-freeze documented honestly; cameras unchanged |
| 5. Street material/atlas | Added regression for inherited FrontSide shutters, original drawing commands, guarded campus clip, three-page texture and black street emission mask; native canvas and limited screenshot checks below. | PASS within stated proof limits |
| 6. Quest3 server group | Re-ran all seven selected quest3_* files on this Mac, including quest3_review. | 42/42 PASS, E/quest3-mac.log |
| 7. Upper arcade | Added shaded cream back walls and downward soffits within the same bays; kept deck/collision layout. Existing white balustrade strips remain. | Partial: N124 still reads as dark half-moons; further art correction required |
| 8. 21:00 night fill | Replaced the dark green emissive window island with a larger warm #ffe1a4 island and divisions. Ground/first-floor windows glow in the final N124 night view. | Implemented; street page remains black |
| 9. Oblique wall moire | Campus stucco faces sample constant atlas swatches, leaving shared street-kit noise unchanged. BackSide shadow casting on the shared school sign bucket reduces N041 self-shadow acne. | Improved in frozen N041; material change disclosed |
| 10. Thin wing roof | Added tile-red courtyard fascia while preserving opposite eaves/hip ends in the protected street envelope. | Implemented; protected roof drift 0 m |
| 11. Floating stair slabs/void | Added flight soffits, return stringer, landing rear/side enclosure, fascia and balcony underside; kept route/deck geometry. Re-scored N081/N086/N087 and ran real W-input climbs. | Partial: raycast/support tests pass; night stair image still exposes corridor edge planes/void framing |

## Functional gates and measured budgets

The seven existing A1 parent tests and the new follow-up regression pass. The focused command also includes NX142, NQFLAGFIX and nhaken2g cap tests: **20/20 pass, zero skips**, both plain and preloaded:

```sh
timeout 240 node --test tests/nqcampus_geometry.test.mjs tests/nqcampus_access.test.mjs tests/nqcampus_followup.test.mjs tests/nx142_lm_budget.test.mjs tests/nq/nqflagfix.test.mjs tests/lm/nhaken2g_caps.test.mjs
timeout 240 node --import ./tests/net/register.mjs --test tests/nqcampus_geometry.test.mjs tests/nqcampus_access.test.mjs tests/nqcampus_followup.test.mjs tests/nx142_lm_budget.test.mjs tests/nq/nqflagfix.test.mjs tests/lm/nhaken2g_caps.test.mjs
```

Evidence: E/focused-plain-final.log and E/focused-preload-final.log. The new test self-loads tests/net/register.mjs as its first statement and dynamically imports repository modules afterward. It tests emitted shed orientation/clearance, actual triangle raycasts through stair/landing enclosure, drum bounds, upper soffits, compact gable, unchanged street authoring, atlas clipping/night mask and material serialization. Running this same test against the actual archived pinned production sources fails both T1/T3 parents in plain and preloaded modes on the mandated old geometry/material behaviour, rather than import/setup errors: E/followup-base-plain-final.log and E/followup-base-preload-final.log.

| Measurement | T1 | T3 |
|---|---:|---:|
| School geometry | 7,828 | 13,914 |
| Installed eight-tree geometry | 1,152 | 7,132 |
| Installed school total / cap | **8,980 / 9,000** | **21,046 / 25,000** |
| School module calls / cap | **6 / 6** | **6 / 6** |
| All-module geometry | 127,720 | 294,892 |
| Queued flame triangles | 1,124 | 2,112 |
| Geometry + flame ledger / global cap | **128,844 / 142,000** | **297,004 / 340,000** |
| Invalid vertices/indices/normals | 0 | 0 |

lm_check passes all builders: E/lm-all.log and E/lm-all.json. The six calls are school module buffers; trees retain the pinned base's shared vegetation batches, with their installed triangles included above. Whole-world frame inventories are in E/native.json. Final installer audits retain all eight plants. An intermediate rear-tree candidate crossed the unchanged real-building footprint filter and dropped a plant; that candidate was rejected. The final tree at u=74,v=41,h=9,r=1.7 preserves the same tier/species/count. E/rear-tree-candidates.json records the footprint limit. T1 has only 20 triangles spare; no caps were raised to accommodate the change.

Access/support audits pass at .25 m sampling and .45 m required clearance. Minimum measured clearance is .50 m; maximum support rise is 1/6 m; 27 support surfaces and all ten recorded routes remain. Night W-input reaches the landing in both tiers, moving 5.30 m and rising 2.00 m, ending within .30 m. These support measurements do not certify the stair's visual enclosure.

## Palette and photographs

Palette uses frozen 5×5 original-photo RGB patches and one scalar white-trim exposure per original/tier; no per-class AI oracle or per-class exposure fit. Original N116 supplies corridor colour; AI-cleaned N043/N081 and other cleaned references supply layout only. The final camera file is byte-identical to the inherited file, SHA256 `a3b055d4944b7b6205d55193316328a8f93b33f8de48c8827b823ef80cf1d476`.

| Median ΔE76, limit ≤15 | T1 | T3 |
|---|---:|---:|
| Ochre | 6.337 | 6.323 |
| Trim | 4.686 | 4.331 |
| Curb | 6.569 | 6.831 |
| Green | 6.522 | 6.596 |
| Roof | 5.521 | 5.551 |
| Ground | 14.283 | 14.409 |
| Cream tiles | 6.692 | 4.340 |

All pass in E/palette-final.json and E/palette-final.log. E/palette-original.json preserves the original sampled pixels. Ground passes with limited margin.

The 13 reference/BASE/final contact sheets are in E/A4/sheets, with final annotation arithmetic in E/scores.json and the manually reviewed correspondences in E/scores.annotations.json. Scores are conservative ordinal judgments, not automatic similarity estimates. Each row records four attempted structural correspondences; a hidden/unreliable counterpart is null and fails. No arbitrary repeated bay is substituted, and no camera/reference coordinate/threshold was moved to improve the gate.

| Reference | T1 score / passing ties | T3 score / passing ties |
|---|---:|---:|
| N037 | 13 / 4 | 14 / 4 |
| N041 | 12 / 0 | 13 / 0 |
| N042 | 11 / 0 | 12 / 0 |
| N065 | 13 / 0 | 14 / 0 |
| N083 | 11 / 0 | 12 / 0 |
| N124 | 11 / 0 | 12 / 0 |
| N043 cleaned | 13 / 0 | 13 / 0 |
| N049 cleaned | 11 / 1 | 12 / 1 |
| N050 cleaned | 11 / 0 | 12 / 0 |
| N081 cleaned | 10 / 0 | 11 / 0 |
| N086 cleaned | 11 / 0 | 12 / 0 |
| N087 cleaned | 11 / 1 | 12 / 1 |
| N135 cleaned | 12 / 0 | 12 / 0 |

Required acceptance is ≥16/20, every category ≥3/5, and ≥4 structural ties within .05 frame diagonal (100 px at 1600×1200). **Zero rows pass the score gate; two rows pass the tie gate; zero pass both.**

Residuals: N124 uses the inherited wide courtyard camera against a close arcade reference and retains dark soffit half-moons. N081's frozen eye intersects the first-flight envelope, so the added soffit hides the upper drum; N086/N087 still hide the drum. N042 tree/bed/corner registration, N041 gable/steps/planters, rear composition and classroom proportions/details remain below the required match. The night-stair image still exposes thin corridor edges and open framing despite the added physical undersides. These are deliverable limitations, not Mac-environment excuses.

## Prospective survey re-freeze

Task 4 expressly permits a re-freeze with owner-fact justification. The tracked survey sets `frozen_before_build=false`, `frozen=true`, preserves the inherited pre-build metadata, and explains that dimensions are procedural estimates rather than measured site facts. It does not retroactively assert compliance with the old ±5% survey.

- Roof depth 6.5→12.5 m covers the full protected north-bar depth already present in thptnq.js without an exposed gap.
- Hip pitch .37→.35 is a documented modelling estimate consistent with the lowered eave and requirement for the clock gable above the ridge.
- Gable rise originally 2.4 m, merged 3.2 m, now 2.65 m with 4.6 m width, responds to the oversized frozen N041 gable while retaining the clock gable above the hip ridge.
- Inward eastN 3→2 storeys follows the original N124 and owner two-storey courtyard fact. The independent three-storey street bar is protected.

Authority: attached NQCAMPUSF-REJECT owner facts require the two-storey courtyard block and red-tile hipped roof/clock gable; NQCAMPUS3FU review accepts that mass and explicitly requests this survey correction. E/survey-inherited.json preserves the old document. E/survey.json matches the tracked file. Frozen cameras are unchanged. The final prospective freeze at 2026-11-14T22:44:10Z records the three captured production source hashes and explicitly documents the shed, drum and rear-tree follow-up estimates. It does not present those estimates as measured site facts.

## Street preservation and native evidence

The geometry audit now correctly unmaps three-page street UVs on both the merged pinned base and final branch. It retains **1,627/1,627 T1** and **2,795/2,795 T3** protected triangle attributes at 1 mm position quantization, with no missing triangles, exact old/new duplicates or positive-area coplanar overlaps. All 41 protected roof triangles are retained, maximum drift 0 m. E/geometry-audit-T1.json and E/geometry-audit-T3.json contain signatures, full definitions, installer counts and access measurements.

The merged base already uses FrontSide shutters. The new regression asserts their outward-facing side rather than claiming unchanged historical material data. Campus colour/lighting stays in the existing sign material; the sign canvas now uses CPU backing on the main-thread fallback, matching worker authoring. A one-row guard keeps antialiased campus strokes off the last original street row. The legacy drawing-command prefix is SHA-pinned after normalizing only the new context option/comment: `88bef887a6f75781653e6cef6b7383657932066aab99106ff5736962941c2ba2`.

E/atlas-pixels.json compares every original street RGBA byte after native canvas authoring: **zero changed bytes/pixels**, T1/T3, worker document shim and main-thread document. The street emissive page is entirely black. E/street-sign-appearance.json additionally compares a fixed 320×55 px rectangle on the protected outward sign: zero changed bytes out of 52,800 at both tiers. This limited sign rectangle does not prove whole-scene pixel identity. Geometry signatures do not compare every Three.js material property: the three-page/emissive atlas was merged earlier, and this follow-up adds BackSide shadow casting to the shared sign bucket while leaving diffuse side DoubleSide.

Final captures use headless real **ANGLE Metal, Apple M5 Ultra**, through gpulock. E/native.json records matching source hashes before/after the run and `sourceFrozen=true`; `ok=true` means capture harness completion, not A4 acceptance. E/capture-manifest.json indexes 76 capture PNGs with dimensions/SHA and source/camera hashes: 52 BASE/final T1/T3 A4 frames at 1600×1200, DPR1, FOV55, day10; owner day10/night21 desktop T3 and phone T1 390×844 DPR3; night stair and protected street views. The warm long-wing window result is visible in E/owner/N124-T3-desktop1600x1200-DPR1-night21.png.

No page/shader exceptions occurred. There are inherited asset HTTP/console errors: 24 distinct 404 paths are absent from both the current filesystem and pinned Git source, recorded in E/boot404-base-files.json. The 60-frame deterministic yard/street inventories and W-input climbs are useful checks; this captures-only run is not a full diagnostics, long-soak or performance certification. It does not claim zero console errors or software-renderer GPU evidence.

## Selected regression run

The required command was launched before the final two QA helper files were added. Modelling continued during this long regression run; it is not a single-source-hash snapshot of all selected tests. The final plain/preloaded focused gates and frozen-source native captures above validate the delivered production files, and the final selection plan is reconciled with the launch plan below:

```sh
timeout 6600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a993c2e505a6f53b08ee9c1ca46e1e50d894486b --run --test-timeout 180000
```

`TEST_SELECT_INFO base=a993c2e505a6f53b08ee9c1ca46e1e50d894486b changed=11 selected=694/1827 full=no graph_ms=761 parsed=5264 reparsed=6`

Main result: `TEST_SELECT pass=7823 fail=33 files=693 ms=4861206 skip=27`, exit 1 (E/test-select-run.log and E/test-select-exit.json). Its 33 failed assertions span the 16 files listed below; every failed file has pinned-base evidence, and none is unclassified. The final plan includes 13 changed files and selects 700/1827, full=no. The six additional selections ran through the official exported selector runner, quarantine and Mac semaphore APIs with a 6000-second command timeout. Final supplement: `TEST_SELECT pass=66 fail=0 files=6 ms=33928` (E/test-select-supplement-final.log), exit 0 after an eight-minute slot wait. The first supplement also passed 66 tests but its evidence wrapper threw during null-lease cleanup after the semaphore's allowed fail-open; the wrapper was corrected to optional release and the complete six-file run passed again. Full suite was never run. Slot waiting is not treated as a failure. Existing selected browser tests ran headlessly, as required. Combined coverage is 699 files of 700 selected (one Darwin-quarantined file), 7,889 passed assertions, 33 failed assertions and 27 existing subtest skips. E/test-select-final-summary.json verifies that the 694-file launch selection plus the disjoint six-file supplement exactly covers the final 700-file selection.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env, Linux /proc watchdog fixture, per the selector's supplied Darwin quarantine. Other selected failures are classified against the actual pinned sources below. Environment-only failures are not the reason for the deliverable NO-GO.

| Selected failures | Classification and evidence |
|---|---|
| a10_lm_night, gfx_xb5bsl_slices, world1_ridge_dragons | Same pinned hash assertions fail on base: E/base-a10.log, E/base-selected-node.log, E/base-ridge.log. Base/pre-existing. |
| e10_hermetic_census | Same two existing host/pinned-input findings on base: tests/gfx_gfx2fixa_draw.test.mjs and tests/nqo/nqocq3_quality.test.mjs. E/base-e10.log uses pinned Git test inputs; E/e10-tracked-final.log confirms the same two findings after the new test was staged. Base/pre-existing. |
| gfx_xb2c_health_world_t1 and t3 | Same six absent horizon land.png assets fail the existing browser cache checks on base; workerTimeouts=0. E/base-browser.log. Base/env. |
| nx86_mackit_negative_fixture | Linux prctl-only fixture failures reproduce on base. E/base-selected-node.log. Base/env. |
| v2/i1e_activation | Identical /proc ENOENT on actual pinned source; E/base-i1e.log, E/base-i1-controller.log. Base/env. |
| v2/nx07_migration_scope and nx75_migration_fixture_lifetime | Linux /proc/prctl assumptions and same 35-second acquisition failure reproduce on base. E/base-mac-fixtures.log. Base/env. |
| v2/nx76_phone_fixture_ownership | All eight fail from missing /opt/box/game-shot.mjs on both branch and fully prepared pinned source. E/base-nx76-final.log. Earlier incomplete snapshot attempts are superseded. Base/env. |
| pages/build_pages and pages/glb_parts | Their Git-HEAD build inputs are the pinned base (HEAD remained a993c2e5 during the selector run); failures list the same 37 source-context findings in unrelated unchanged files. E/base-pages-proof.json records all 37 findings and unchanged sources. They are not timeouts. Deployment preflight uses --dry-run and stub_wrangler, with no real Cloudflare account. Base/pre-existing. |
| server i1a_economy and i1e_internal | Same /work mkdtemp and /proc/self/task/.../children ENOENT on pinned sources. E/base-server-env.log. Base/env. |
| server nx140_gateway_seq_fuzz | All three failures reproduce on the pinned base; the seeded run fails the child RSS ceiling at resource-baseline. E/base-nx140.log. Base/env; exact selector diagnostics are retained in the main log. |

One Linux-only I1e test left owned fixture timers running during the selector. Cleanup signalled only this session's descendants after fresh ancestry and cwd verification; E/owned-process-cleanup.json records the proof. The separate pinned-base reproduction used the same verification for its own fixture descendants, E/base-i1-cleanup.json. No foreign PID was signalled.

## Test oracles updated

Authority: NQCAMPUS3FU mandates additional shed/stair/soffit/fascia geometry while retaining school/global caps; attached NQCAMPUSF-REJECT supplies the owner 340000/142000 aggregate-budget decision. The user explicitly permits minimal old-behaviour assertion updates outside the general write set, and this job names these three pin files. No ceiling was loosened and no test was removed.

| File:line | Before | After | Reason |
|---|---|---|---|
| tests/nx142_lm_budget.test.mjs:90 | T3 294866 / T1 127710 | T3 294892 / T1 127720 | Actual all-module geometry increases by 26 / 10 triangles. |
| tests/nq/nqflagfix.test.mjs:56 | T1 7818 / T3 13888 | T1 7828 / T3 13914 | Exact school buffers after mandated emitted geometry changes. |
| tests/lm/nhaken2g_caps.test.mjs:25 | T3 298930 / T1 129970 | T3 297004 / T1 128844 | Exact measured geometry + queued flame ledger, with caps unchanged. |

The old nhaken2g literals were verified as requested but were already stale on the pinned base: measured base modules 294866/127710 plus flame ledger 2112/1124 =296978/128834, which is 1952/1136 below its 298930/129970 literals. The new total is that actual pinned baseline plus 26/10. This discrepancy is disclosed rather than attributed wholly to this follow-up. E/lm-base.json, E/lm-all.json and focused tests substantiate the counts.

Within the authorized QA write set, probe.mjs's generic shed size check now sorts its two footprint dimensions (short≥2 m, long≥4 m), since the task expressly requires turning its long edge across the view. The new follow-up test separately requires that cross-view orientation and ≥2 m arcade clearance. This retains the size condition while testing the mandated new orientation.

## Incidental

None. The 13 modified/new files are the three school modules, three explicit pin tests, tests/nqcampus_followup.test.mjs, tools/qa/nqcampus/{audit,native,probe,atlas}.mjs, tools/qa/nqcampus/survey.json, and docs/NQCAMPUS3_REPORT.md. No census fixture, registry budget, package, shared lighting, server, content, asset, camera or source-text checker file was edited.

## Acceptance decision

A1, focused plain/preloaded regression, installed school/global caps, six calls, street preservation and all seven palette classes pass. ci_brand_grep is clean: `brand-grep: 0 hits, 77 allowed, 0 stale`; content: `0 hits in 41 files` (E/brand-final.log). Quest3 rerun passes 42/42. The outstanding blocker is the deliverable's A4 photo fidelity and visible upper-arcade/stair defects. Passing structural tests and inherited Mac failures do not replace that acceptance gate.

STATUS: NO-GO: A4 remains 10–14/20 with only 2/26 rows meeting four ties; upper arcade and stair enclosure still need visual correction.
