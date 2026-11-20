# NQPASS1 - WC Nam passage and campus opening audit

Pinned live-hotfix base: `64498e7c743af6537978c7196cd4a4b5567064bb`. Branch: `mac/NQPASS1`. Date: 2026-11-20.

## Result

The WC Nam / Y5 rear doorway now passes in both directions with production movement, PC keyboard and native CDP touch joystick at qaTier=1. The final inventory has 253 rows at each of T1 and T3: 144 public routes pass both directions without rescue; 109 intentionally closed openings have an emitted visible obstacle. No audited opening remains apparently open but blocked.

## Cause and owner fix

The photo matches `detail_Y5_WC`, beside the rear D7/S2 passage. H1-H4 in the plan are neighbouring houses. The rendered white-framed doorway is open, but the `D7_shell_ground` subtraction stopped at the S2 stair footprint. A roughly two-metre strip of the room-shell collider remained between that footprint and the actual rear wall. On the pinned base, production movement stops on this same id from both directions. Neither the four NQFENCE1 pots nor lot clearance causes this blockage.

`js/lm/thptnq_campus.js:1418` adds a ground-only cut from the existing stair cut to D7's actual rear wall. Clear width is 1.980415 m for a 0.45 m radius capsule; both jambs and the upper shell remain solid. The upper-shell and stair-band records are emitted before this cut. No floor record changes: the existing two 0.15 m steps take the player between Y5 at y=2.38 and the lane at y=2.08. The final CPU routes have maximum horizontal frame displacement 0.050055 m and maximum vertical frame step 0.15 m. Natural settling while descending stays within the existing 0.30 m platform rise; both route endpoints finish exactly at their production floor.

`js/lm/thptnq_campus.js:1379` adds `NQPASS1_Y5_S2`, a local geometry-constrained camera envelope under the low Y5 canopy and rear doorway. Existing S2 stair-camera priority is preserved. Production-camera tests and every captured real-input frame retain the visible avatar. Neither `js/cam_stairs.js` nor `js/main.js` changes.

## Commits

- SHIPPABLE `6ac70edbb169f4c33ce49065f764d4b5b57be96a`: owner passage and camera only; zero triangle/draw-call delta. Its own packaged keyboard/touch proofs passed. SHIPPABLE was appended to both shared notes at 14:16 ICT, about eleven minutes after work began, within the requested thirty minutes.
- SHIPPABLE `ef74207d3bc7cc3393fbcbd8c0ea7d5cff8e7f3d`: second commit, full audit and three small visible closures.
- `efdc2cc7cd1eeb2eab257ef02f54831c0ca755fa`: strengthens local lane/height audit assertions and the plan legend. Its sole runtime-source difference from the second commit corrects the atlas comment to blind-panel; emitted geometry and behavior are identical. This exact commit was packaged and captured again.
- The final report commit contains this report and the incidental blind-panel ray census correction; it has no runtime change.

## Audit rule and scope

Inventory construction is in `tools/qa/nqpass/audit.mjs`: every emitted inward arcade bay on ground and upper levels; longitudinal veranda links; junction arches; S2/S8/S9 mouths and both flights; stage/building steps; main/side/pedestrian gates; room/lodge door screens; both WC doors and the Y5 approach; surveyed lanes between blocks; stage sides; all eight N1 bike-shed bays, both end mouths and its aisle; D4 upper-loggia ends; D7/D8 east openings; and the public D6 frontage/corridor connections. Roof windows without an accessible walking floor are outside the pedestrian-opening inventory.

Every row is attempted forward and reverse through the production `updatePlayerOnFoot`, `tryMove`, grounding and collision code via the existing collision harness, at radius 0.45 m and 1/60 s. Public routes additionally sample capsule clearance every 0.08 m; rescue never counts as a successful public crossing. Closed rows require rays against actual emitted triangles, including the capsule width for a narrow wall slot. Raw JSON preserves both attempted directions even when one start is inside a private shell or above a drop. Those attempts are not advertised as public routes.

Lane plans must stay inside the campus polygon and cross their named local gap without a long detour. West J1 is a visibly narrow masonry slot below the capsule diameter, not a public lane; its body-width rays hit the visible side wall. West J2 is tested along the actual inside-boundary lane. D6 public connections are observed only; D6 walls, rooms, stairs and `content/nq/entries.json` are untouched, as required for D6CORE1.

Initial pre-edit table/plan: `PASS_SHARED/before-T3.md` and `.svg` (14:07 ICT). Expanded pre-closure survey: `PASS_SHARED/expanded-before-T3.md` (14:16 ICT). The final 253-row before plans are reproducible replays of the immutable pinned base. Red marks identify the four defects; after plans have zero red marks.

Plans: `/Users/macstudio/hp-world-work/jobs-out/PASS_SHARED/audit-before-T1.jpg`, `audit-before-T3.jpg`, `audit-after-T1.jpg`, `audit-after-T3.jpg`; corresponding JSON/MD/SVG files contain the complete routes and attempts.

## Changes found by the audit

| Opening | Before | Cause | Fix | After |
| --- | --- | --- | --- | --- |
| Y5_WC_S2 | Blocked both ways | Invisible `D7_shell_ground` strip | Ground-only rear-wall subtraction; local camera envelope | Pass both ways |
| D8_east_service_arch | Looks open, blocked | Existing non-public `D8_shell_ground` | Opaque service barrier `NQPASS1_D8_service_gate` | Visibly closed |
| D4_upper_end_0 | Looks open, closed shell/drop | `D4_closed_upper_loggia`, no public stair | 1.20 m panelled end railing `NQPASS1_D4_end_0` | Visibly closed |
| D4_upper_end_2 | Looks open, closed shell/drop | Same private upper loggia | 1.20 m panelled end railing `NQPASS1_D4_end_2` | Visibly closed |

The three closures reuse the existing opaque blind-panel atlas cell and green rails. They add no material, draw call, ordinary collider or user-facing text. The original private collision stays in place.

## Exact integration deltas

| Tier | Base triangles | Final triangles | Delta | Draw calls |
| --- | ---: | ---: | ---: | ---: |
| T0 | 15088 | 15202 | +114 | 8 (+0) |
| T1 | 15142 | 15256 | +114 | 8 (+0) |
| T2 | 31345 | 31471 | +126 | 8 (+0) |
| T3 | 34833 | 34959 | +126 | 8 (+0) |

Heights, ordinary 2D solids and circle colliders are byte-identical. Player volumes change 231 -> 237: six `D7_shell_ground` polygons are replaced by twelve trimmed polygons with that same id (retriangulation, not six new obstacles). No other player-volume id changes. Camera volume count changes 8 -> 9 by adding `NQPASS1_Y5_S2`. Its extracted geometry has 684 faces at T0/1 and 1272 at T2/3. Existing S9 and NQEND1_D8 camera bounds stay unchanged; their extracted faces include the new visible barrier: S9 +50/+50/+56/+56 and NQEND1_D8 +54/+54/+68/+68 at T0/T1/T2/T3.

Exact old/new polygon coordinates, camera rings/bounds and per-tier counts: `/Users/macstudio/hp-world-work/jobs-out/NQPASS1/final-delta.json`. Owner-only delta: `owner-delta.json`. Both shared `PASS_NOTE.txt` files contain the SHIPPABLE commits and the integration numbers. Shared campus totals and collision hashes are deliberately not repinned.

## Packaged real-GPU proof

Build command (local dry-run only):

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist-final
```

The owner-only package also used `--out E/dist`. Final package: 4665 files, 1374.6 MB, version efdc2cc7cd1eeb2eab257ef02f54831c0ca755fa. No authentication or deployment was performed; `/usr/bin/false` makes the wrapper print its unauthenticated guidance before the allowed dry-run build.

All browser work ran through `node tools/qa/gpulock.mjs run --timeout-sec 550 -- ...`, on ANGLE Metal / Apple M5 Ultra, with an ephemeral loopback port and external requests blocked. T3 uses real Playwright KeyW plus the production pointer listener; T1 uses native CDP touch events into the joystick with qaTier=1 and a mobile touch viewport. Only the starting pose is placed; travel thereafter uses production input. This is mobile input emulation on the Mac GPU, not a physical handset claim.

All artifacts below are in `/Users/macstudio/hp-world-work/jobs-out/PASS_SHARED/`. Each traversal strip contains 12 actual rendered frames; all JPGs are under 2 MB. `NQPASS1_EVIDENCE_INDEX.md` links each canonical before/after image and receipt.

| Package / phase | Tier / input | Forward | Reverse | Hidden avatar frames | Page / console / HTTP errors |
| --- | --- | --- | --- | ---: | --- |
| before / 64498e7c7 | T1 / touch joystick | BLOCKED | BLOCKED | 0 | 0 / 0 / 0 |
| before / 64498e7c7 | T3 / keyboard | BLOCKED | BLOCKED | 0 | 0 / 0 / 0 |
| after-owner / 6ac70edbb | T1 / touch joystick | PASS | PASS | 0 | 0 / 0 / 0 |
| after-owner / 6ac70edbb | T3 / keyboard | PASS | PASS | 0 | 0 / 0 / 0 |
| final-owner / ef74207d3 | T1 / touch joystick | PASS | PASS | 0 | 0 / 0 / 0 |
| final-owner / ef74207d3 | T3 / keyboard | PASS | PASS | 0 | 0 / 0 / 0 |
| reviewed-owner / efdc2cc7c | T1 / touch joystick | PASS | PASS | 0 | 0 / 0 / 0 |
| reviewed-owner / efdc2cc7c | T3 / keyboard | PASS | PASS | 0 | 0 / 0 / 0 |

- Owner viewpoint: `before-T[13]-owner.jpg`, `reviewed-owner-T[13]-owner.jpg`.
- Owner movement: `before-T[13]-Y5_WC_S2_{forward,reverse}-strip.jpg`, `after-owner-T[13]-Y5_WC_S2_{forward,reverse}-strip.jpg`, `reviewed-owner-T[13]-Y5_WC_S2_{forward,reverse}-strip.jpg`.
- Each closure: `before-closures-T[13]-{D8_east_service_arch,D4_upper_end_0,D4_upper_end_2}-inspection.jpg` and `reviewed-closures-T[13]-{same ids}-inspection.jpg`. These are twelve rendered inspection views, six from each side, not traversal claims into a closed area. All four closure-capture runs have zero page, console and HTTP errors.
- `*-capture.json` receipts record exact packaged SHA, served campus SHA256, GPU/tier, per-frame position/visibility, input result and strip-frame indices.

## Tests and base comparison

All new test files self-load `tests/net/register.mjs` as their first statement and dynamically import repo modules after it. They pass plain `node --test <file>` and `node --import ./tests/net/register.mjs --test <file>`. Each new file finishes in under four minutes (observed under four seconds). Owner/opening tests run at both HP_TIER=1 and 3, and fail on the pinned base in both modes. Source provenance also fails on that base. The baseline is a separate detached checkout of the pinned commit with only the new test/tool files copied into it. Existing-test comparisons use its unchanged production and existing tests.

New regression responsibilities: owner crossing both ways, jamb/upper-shell integrity, natural step heights, production-camera visibility; the data-driven 253-row expected-state table; every emitted arcade bay and required lane/stair/gate/shed inventory member; capsule clearance; actual visible closure coverage; and exact source provenance with a removal negative control.

Named mandatory files `tests/nqcollide*`, `hff_nq_camera`, `staircam1_camera`, `nqlink1_walk_graph`, `nqenter1_*` and `nqend1_*` pass in both modes. The direct-reference list and per-file results are in `regression-files.json` / `regressions.json`; `final-matrix.json` supersedes early runs for the final owner/opening assertions and the optimized gate budget. An early unoptimized T1 closure candidate exceeded a budget; final T1=15256 is below the unchanged cap 15292 and both gate modes pass. That transient failure is not the final result.

### Mandatory selector

```text
TEST_SELECT_INFO base=64498e7c743af6537978c7196cd4a4b5567064bb changed=5 selected=767/2262 full=no graph_ms=666 parsed=6238 reparsed=0
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT_RESUME base=64498e7c743af6537978c7196cd4a4b5567064bb original_exit=124 first=server/test/playtime.test.js remaining=54 full=no
TEST_SELECT pass=371 fail=1 files=54 ms=261614
```

Command: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 64498e7c743af6537978c7196cd4a4b5567064bb --run`. This is the selected subset, never the full suite. It started with the owner change; final `--json` selection found 16 additional files after audit/provenance/knowledge additions. Already-covered extras were verified by the targeted runs, and every remaining extra was run separately in both modes. The final source difference after the runtime audit was a comment and QA-only changes. Existing browser-driven selections were allowed to run headless as required by the host rules. No full-suite command was run.

The original command reached its 90-minute timeout (exit 124) during server/test/playtime.test.js. Its first four groups and the first 198 server files had completed: 712 runnable files in total. The remaining 54 files, starting with the interrupted playtime file, were resumed through the same exported test_select runTests, acquireSlot and testSlotConf functions, with a new 5400-second timeout and the unchanged original selection. E/nqpass/resume-selector.mjs asserts that every resumed file belongs to that pinned-base selection. The TEST_SELECT pass/fail line above describes this 54-file continuation only; there is no fabricated aggregate line for the interrupted command. Together the runs cover all 766 runnable files plus the one declared Darwin quarantine. test-select.log and test-select-resume.log preserve the separate transcripts. A read-only files-from preview selected extra dependencies; that expanded 146-file preview was not executed.

The existing i1e_activation smoke-cleanup test failed on missing /proc and kept its interval/fixture alive. Its exact failing case reproduces the same ENOENT on the pinned base in plain/preload. The selector resumed after stopping only its own verified descendant PIDs with cwd inside this worktree; ownership receipts are owned-i1e-cleanup.json and owned-i1e-recheck-cleanup.json. No other job process was signalled. The selector includes expected shared-pin failures and pre-existing failures. Their exact base comparisons and classifications follow; an exit code of one is not represented as an all-green suite.

A separate supplemental comparison batch reached its 30-minute timeout while rerunning NX83. Remaining comparisons continued in a new bounded batch. Rows marked (case) reproduce the named existing failing cases, rather than claiming a complete-file rerun; original selector failures and complete plain-file results remain in the archived logs.

### Final per-file results

| File | Plain | Preload | Base comparison / classification |
| --- | --- | --- | --- |
| `server/test/i1a_economy.test.js` | RED (case) | RED (case) | base/env: identical ENOENT mkdtemp /work/i1a-restart-XXXXXX in the existing durable-reopen case, both trees and modes; Linux-only scratch root. |
| `server/test/i1e_internal.test.js` | RED (case) | RED (case) | base/env: identical ENOENT reading /proc/self/task/<PID>/children in the existing startup-cleanup case, both trees and modes; Linux-only process inspection. |
| `server/test/m4_settle.test.js` | RED (case) | RED (case) | base/env: identical existing reward assertion, actual 12000 vs expected 10000, both trees and modes. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | RED (case) | RED (case) | base/env: every observed failing case reproduces on base: async minimization, intermittent sync minimization and child-rss-ceiling. Normalized failure blocks match. An additional base sync receipt shows its minimization control exceeds the existing 1 GiB peak-RSS cap (1100480512 bytes), with closed DB and zero remaining connections/timers. Plain/preload comparisons retain all varying outcomes; no cap or server code changed. |
| `server/test/nx185_pool_metrics.test.js` | PASS | PASS | GREEN; no outstanding failure. |
| `server/test/nx311_metrics_snapshot.test.js` | PASS | PASS | GREEN; no outstanding failure. |
| `server/test/srvimg_image.test.js` | RED (case) | RED (case) | base/env: identical three missing image COPY dependencies (content/traffic/hvt_turnaround.json, js/hvt_turnaround.js, js/lm/cau_hoang_van_thu_turnaround.js), both trees and modes. This check reads the image manifest; no Docker command was run. |
| `tests/centralstrip_integration.test.mjs` | RED | RED | base/env: same existing 19-versus-18 updater census and traffic_signals.js source pin on both trees. |
| `tests/cvhflag1_runtime.test.mjs` | RED | RED | base/env: same pre-existing source/world pin failures on both trees. |
| `tests/e9_xq_labels.test.mjs` | RED | PASS | base/env in plain mode: identical ERR_MODULE_NOT_FOUND for three in the existing test on both trees; preload mode GREEN (13/13). |
| `tests/gatesign1_name_board.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/gfx_gbrhffu_handoff.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/gfx_xb5bsl_slices.test.mjs` | RED | RED | base/env: identical existing dispatch-tape SHA mismatch on both trees. |
| `tests/gfx_xb9_mapping.test.mjs` | RED | RED | base/env: identical missing thptnq:thptnq:stucco mapping on both trees. |
| `tests/hff_nq_camera.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/i18n/nx131_js_scan.test.mjs` | RED | RED | base/env: identical existing i18n ratchet failure in both modes; full scanner comparison has the same 9093 findings, 108 ratchet-new findings and identical ratchet result on both trees. NQPASS1 adds no finding. |
| `tests/lm/cifix108_nhaken2g_ledger.test.mjs` | RED | RED | Expected shared pin: child whole-LM triangle ledger is 325514 vs 325388 at T3 and 140427 vs 140313 at T1; deltas exactly +126/+114; base GREEN; deliberately not repinned. |
| `tests/lm/cifix109_thcsnq_compat.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/lm/m2l2_baodai.test.mjs` | RED | RED | base/env: identical missing content in the existing disposable LM overlay, starting with content/lm/thptnq_signs.json; all four failure signatures match after normalizing only checkout and temporary paths/timings. |
| `tests/lm/nhaken2g_caps.test.mjs` | RED | RED | Expected shared pin: whole-LM triangles 325388 -> 325514 at T3 and 140313 -> 140427 at T1; base GREEN; deliberately not repinned. |
| `tests/net/traffic_jam_metrics.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nhaken2_integration.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nq/flaggame.test.mjs` | RED | RED | Expected shared pin: campus totals 15142 -> 15256 at T1 and 34833 -> 34959 at T3; base GREEN; deliberately not repinned. |
| `tests/nq/integ2_shell.test.mjs` | RED | RED | Expected shared pin: campus total 34833 -> 34959 at T3; base GREEN; deliberately not repinned. |
| `tests/nq/nqend1_corridor.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nq/nqend1_d4_access.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nq/nqend1_doors.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nq/nqend1_provenance.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nq/nqenter1_lazy.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nq/nqenter1_rooms.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nq/nqflagfix.test.mjs` | RED | RED | Expected shared pin: campus totals 15142 -> 15256 at T1 and 34833 -> 34959 at T3; base GREEN; deliberately not repinned. |
| `tests/nq/nqgate1.test.mjs` | PASS | PASS | Final GREEN in both modes; final T1=15256 is below unchanged cap 15292. |
| `tests/nq/nqgate1fufu.test.mjs` | RED | RED | Expected shared pin: shared campus triangle total / collision digest; base GREEN; deliberately not repinned. |
| `tests/nq/nqoe_cert.test.mjs` | RED | RED | base/env: identical existing assets/n2/nq_hs_female.glb SHA pin mismatch in both modes on both trees; asset unchanged. |
| `tests/nqcam2_camera.test.mjs` | RED | RED | base/env: identical existing veranda camera assertion on both trees; dedicated NQPASS1 and required hff/staircam tests pass. |
| `tests/nqcampus4_layout.test.mjs` | PASS | PASS | Final GREEN in both modes and on base; early selector saw the superseded T1 closure-budget candidate. |
| `tests/nqcampus4c_detail.test.mjs` | RED | RED | Expected shared pin: shared campus triangle total / collision digest; base GREEN; deliberately not repinned. |
| `tests/nqcampus_followup.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcampus_fufu.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcampus_geometry.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide1_audit.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide2_proof.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide3_certificate.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide3_runtime.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide4_merge.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide6_stairs.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide7_natural_stairs.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide7_package.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide8_edge_slide.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqcollide8_paired_proof.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqfence1_boundary.test.mjs` | RED | RED | Expected shared pin: shared preservation digest; boundary ray, finite/degenerate/outside checks pass; base GREEN; deliberately not repinned. |
| `tests/nqfinal_junctions.test.mjs` | RED | RED | Expected shared pin: shared collision digest; 2151 junction probes pass per tier; base GREEN; deliberately not repinned. |
| `tests/nqfinal_window_backs.test.mjs` | PASS | PASS | Final GREEN in both modes after permitted ray census 228 -> 240; no ray assertion removed. |
| `tests/nqlink1_walk_graph.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqo/nqoc_build.test.mjs` | RED | RED | base/env: identical ReferenceError remoteSoleMatrices is not defined in the existing CPU-skinning extraction, both modes and trees; four unrelated bundle cases skip the missing Linux gltfpack attachment. |
| `tests/nqpass1_openings.test.mjs` | PASS | PASS | New regression: RED on base, GREEN on branch (T1/T3 for movement/openings). |
| `tests/nqpass1_owner.test.mjs` | PASS | PASS | New regression: RED on base, GREEN on branch (T1/T3 for movement/openings). |
| `tests/nqpass1_provenance.test.mjs` | PASS | PASS | New regression: RED on base, GREEN on branch (T1/T3 for movement/openings). |
| `tests/nqrooms2_interiors.test.mjs` | RED | RED | Expected shared pin: shared collision/camera digest; geometry budget passes; base GREEN; deliberately not repinned. |
| `tests/nqrooms2_night.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqrooms2_paint.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqrooms2_provenance.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqtribute1_mounts.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/nqwall1_stairwell_closed.test.mjs` | RED | RED | Expected shared pin: shared collision/camera digest and whole-campus delta against old wall-job allowance; wall rays pass; base GREEN; deliberately not repinned. |
| `tests/nqwin1_clock.test.mjs` | RED | RED | Expected shared pin: shared collision digest; D6 geometry was not changed; base GREEN; deliberately not repinned. |
| `tests/nqwin1_openings.test.mjs` | RED | RED | Expected shared pin: shared complete collision/camera digest; base GREEN; deliberately not repinned. |
| `tests/nqwin2_budget.test.mjs` | RED | RED | Expected shared pin: shared whole-campus triangle delta and collision digest; base GREEN; deliberately not repinned. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | RED | RED | base/env: Linux prctl symbol unavailable on macOS, identical in both trees. |
| `tests/opsq_square_ground.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/pages/build_pages.test.mjs` | RED | RED | base/env: identical existing D_portrait_man_ga.webp size assertion (10650 vs 42648), both trees and modes; all other 33 cases pass. Full failure signatures match after checkout-path/timing normalization. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | RED | RED | base/env: identical existing tools/build_pages.mjs protected-source SHA mismatch in the child oracle, both trees and modes; full failure signatures match after checkout-path/timing normalization. |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | RED | RED | base/env: identical existing tools/build_pages.mjs protected-source SHA mismatch, both trees and modes; full failure signatures match after checkout-path/timing normalization. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | PASS (case) | PASS (case) | Final focused interruption case GREEN on both trees in plain/preload (57-59 seconds). Earlier complete branch plain run had a transient kill EPERM; complete base plain run passed all four cases. The fixture, cleanup helper and original consumer sources are byte-identical to base. This is recorded as a transient teardown failure, not falsely labelled an identical base failure or a complete preload-file pass. |
| `tests/pages/rg2_release_policy.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/pages/rgclean3b_slice.test.mjs` | RED | RED | base/env: identical existing tools/build_pages.mjs protected-source SHA mismatch, both trees and modes; full failure signatures match after checkout-path/timing normalization. |
| `tests/pages/rgclean3d_slice.test.mjs` | RED | RED | base/env: identical existing tools/build_pages.mjs protected-source SHA mismatch, both trees and modes; full failure signatures match after checkout-path/timing normalization. |
| `tests/perf1_stall_metrics.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/qa/nx265_d13_evidence.test.mjs` | PASS | PASS | Final GREEN in both modes (about 3.4 seconds). The selector hit the unchanged internal 20-second spawnSync timeout; the base preload rerun also hit that timeout. No source change or timeout relaxation. |
| `tests/ring_a_ne.test.mjs` | RED | RED | base/env: identical pre-existing js/bridges.js inventory SHA mismatch. |
| `tests/ring_a_sw.test.mjs` | RED | RED | base/env: identical pre-existing js/bridges.js inventory SHA mismatch. |
| `tests/solo_public.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/staircam1_camera.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/staircam1_provenance.test.mjs` | PASS | PASS | GREEN; no outstanding failure. |
| `tests/trong1_drum.test.mjs` | RED | RED | Expected shared pin: shared whole-campus triangle count; base GREEN; deliberately not repinned. |
| `tests/v2/i1e_activation.test.mjs` | RED (case) | RED (case) | base/env: identical ENOENT scandir /proc in both modes on both trees; the failed fixture hangs on macOS. Only verified descendants of this job, with cwd inside this worktree, were stopped so the selector could continue. |
| `tests/v2/nx07_migration_scope.test.mjs` | RED | RED | base/env: same two NX75 supervisor refusals on Darwin (/proc and prctl required); remaining mutation controls pass on both trees after sharing unchanged server dependencies. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | RED | RED | base/env: identical held-startup assertion and Linux /proc/prctl supervisor refusals on both trees, both modes. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | RED | RED | base/env: identical /opt/box/game-shot.mjs fixture startup failure on this Mac, both trees and both modes (timestamps and unique scratch names excluded). |

Test evidence is archived in `test-logs.tar.gz` alongside the JSON run ledgers in the job results directory. `test-select.log` and `test-select-resume.log` preserve the original and continuation transcripts, including the reported TEST_SELECT line. Known Darwin quarantine output is base/env and is left for Linux CI.

All 12 changed ESM files pass `node --input-type=module --check < file`; `git diff --check` passes. Protected-file byte checks confirm unchanged main.js (1798 lines), cam_stairs.js, entries.json, plan and lot-clearance files; KNOWLEDGE.md is append-only. Receipts: syntax-validation.json and protected-files-validation.json. The final report adds no test selections: 783 selected files, exactly the earlier final selection; selection-coverage-validation.json records the 712 + 54 runnable split and the 16 targeted additions.

## Test oracles updated

Owner decision: task item 1 mandates correcting the WC passage and camera; item 2 mandates visibly closing non-public openings. Exact additive-source provenance is required by the task and the existing INTEG2/NQEND1 convention. No shared hash value is replaced.

- `tests/nqend1_oracles.mjs:5` and `tests/nqend1_oracles.mjs:7`: before, only `beforeNQROOMS2` ran ahead of the existing NQEND1 undo. After, `beforeNQPASS1(source,file)` removes exactly the three documented additions first, then the unchanged older undo/assertions run.
- `tests/nqrooms2_provenance.test.mjs:9` and `tests/nqrooms2_provenance.test.mjs:15`: before, the raw campus source was hashed against the prior NQROOMS2 final source. After, it is wrapped in `beforeNQPASS1(readFileSync(...),row.file)` before those same hashes and negative control. `nqpass1_provenance` proves that undo recovers the immutable live base exactly and rejects a missing addition.
- `tests/nqfinal_window_backs.test.mjs:20`: audited blind-panel ray count 228 -> 240; exactly three new closure quads, two triangles per quad, two directions per triangle. All visibility failures, the 322 glazed-opening / 3864-ray census, material hydration and backface-culling negative control remain unchanged. This is the permitted incidental census adjustment, not a campus triangle-total or collision-hash repin.

## Incidental

The blind-panel ray census above changes one numeric assertion and adds one provenance comment (two lines). It changes solely because the three required visible closures exist. No other incidental edit.

## Not done / integration boundary

No requested fix is left half-implemented in this worktree. The parallel D6CORE1 interior rebuild is outside this job and was not modified. The integrator must apply the recorded shared totals/hashes after combining sibling branches, as explicitly required; this job leaves those aggregate pins unchanged. Production, deployment, push and release are outside this job and were not performed.

## Complete before/after opening table

T1 and T3 classifications match for all 253 rows. P = passable in both directions without rescue; V = intentionally closed with a visible obstacle; B = invisible collider; I = private opening without a visible closure. Full attempted-direction results, blockers, heights and coordinates are in the JSON receipts.

| Opening | Kind | Before | After | Cause / action |
| --- | --- | --- | --- | --- |
| Y5_WC_S2 | wall passage | B | P | D7_shell_ground rear cut + local camera envelope |
| D7_arcade_ground_0 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_0 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_0 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_0 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_1 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_1 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_1 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_1 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_2 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_2 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_2 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_2 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_3 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_3 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_3 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_3 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_4 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_4 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_4 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_4 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_5 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_5 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_5 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_5 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_6 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_6 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_6 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_6 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_7 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_7 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_7 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_7 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_8 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_8 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_8 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_8 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_9 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_9 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_9 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_9 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_10 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_10 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_10 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_10 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_11 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_11 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D7_arcade_corridor_0_11 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_corridor_1_11 | veranda lane | P | P | Both directions pass; unchanged |
| D7_arcade_ground_12 | veranda arch | P | P | Both directions pass; unchanged |
| D7_arcade_upper_12 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_ground_0 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_0 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_0 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_0 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_1 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_1 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_1 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_1 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_2 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_2 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_2 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_2 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_3 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_3 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_3 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_3 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_4 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_4 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_4 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_4 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_5 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_5 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_5 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_5 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_6 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_6 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_6 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_6 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_7 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_7 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_7 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_7 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_8 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_8 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_8 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_8 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_9 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_9 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_9 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_9 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_10 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_10 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_10 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_10 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_11 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_11 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D8_arcade_corridor_0_11 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_corridor_1_11 | veranda lane | P | P | Both directions pass; unchanged |
| D8_arcade_ground_12 | veranda arch | P | P | Both directions pass; unchanged |
| D8_arcade_upper_12 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| J1_arcade_ground_0 | veranda arch | P | P | Both directions pass; unchanged |
| J1_arcade_upper_0 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| J1_arcade_corridor_0_0 | veranda lane | P | P | Both directions pass; unchanged |
| J1_arcade_corridor_1_0 | veranda lane | P | P | Both directions pass; unchanged |
| J1_arcade_ground_1 | veranda arch | P | P | Both directions pass; unchanged |
| J1_arcade_upper_1 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| J2_arcade_ground_0 | veranda arch | P | P | Both directions pass; unchanged |
| J2_arcade_upper_0 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| J2_arcade_corridor_0_0 | veranda lane | P | P | Both directions pass; unchanged |
| J2_arcade_corridor_1_0 | veranda lane | P | P | Both directions pass; unchanged |
| J2_arcade_ground_1 | veranda arch | P | P | Both directions pass; unchanged |
| J2_arcade_upper_1 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_ground_0 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_0 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_corridor_0_0 | veranda lane | P | P | Both directions pass; unchanged |
| D4_east_arcade_ground_1 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_1 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_corridor_0_1 | veranda lane | P | P | Both directions pass; unchanged |
| D4_east_arcade_ground_2 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_2 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_corridor_0_2 | veranda lane | P | P | Both directions pass; unchanged |
| D4_east_arcade_ground_3 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_3 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_corridor_0_3 | veranda lane | P | P | Both directions pass; unchanged |
| D4_east_arcade_ground_4 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_4 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_corridor_0_4 | veranda lane | P | P | Both directions pass; unchanged |
| D4_east_arcade_ground_5 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_5 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_corridor_0_5 | veranda lane | P | P | Both directions pass; unchanged |
| D4_east_arcade_ground_6 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_6 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_east_arcade_corridor_0_6 | veranda lane | P | P | Both directions pass; unchanged |
| D4_east_arcade_ground_7 | veranda arch | V | V | visible W2 perimeter wall beyond the 0.65 m strip |
| D4_east_arcade_upper_7 | upper arch with parapet | V | V | rendered veranda parapet / drop |
| D4_upper_end_0 | private upper loggia | I | V | NQPASS1_D4_end_0; existing private collision retained |
| D4_upper_end_2 | private upper loggia | I | V | NQPASS1_D4_end_2; existing private collision retained |
| D7_east_1.2 | east loggia / stair shell | P | P | Both directions pass; unchanged |
| D7_east_1.6 | east loggia / stair shell | P | P | Both directions pass; unchanged |
| D7_east_3 | east loggia / stair shell | V | V | visible S8 stair enclosure / stowed side panel |
| D7_east_5 | east loggia / stair shell | V | V | visible S8 stair enclosure / stowed side panel |
| D7_east_7 | east loggia / stair shell | V | V | visible S8 stair enclosure / stowed side panel |
| D7_east_8.5 | east loggia / stair shell | V | V | visible S8 stair enclosure / stowed side panel |
| D8_east_service_arch | service arch | I | V | NQPASS1_D8_service_gate; existing private collision retained |
| D7_J1_D6_L1 | junction arch | P | P | Both directions pass; unchanged |
| D8_J2_D6_L1 | junction arch | P | P | Both directions pass; unchanged |
| D7_J1_D6_L2 | junction arch | P | P | Both directions pass; unchanged |
| D8_J2_D6_L2 | junction arch | P | P | Both directions pass; unchanged |
| S2_up | stair mouths and flights | P | P | Both directions pass; unchanged |
| S8_up | stair mouths and flights | P | P | Both directions pass; unchanged |
| S9_up | stair mouths and flights | P | P | Both directions pass; unchanged |
| D3_south_steps | stage / building steps | P | P | Both directions pass; unchanged |
| S1 | stage / building steps | P | P | Both directions pass; unchanged |
| S6 | stage / building steps | P | P | Both directions pass; unchanged |
| S7 | stage / building steps | P | P | Both directions pass; unchanged |
| gate_n | pedestrian gate | P | P | Both directions pass; unchanged |
| gate_s | pedestrian gate | P | P | Both directions pass; unchanged |
| G1 | main gate | P | P | Both directions pass; unchanged |
| G2 | main gate | P | P | Both directions pass; unchanged |
| Y5_platform_steps | toilet approach | P | P | Both directions pass; unchanged |
| WC_0 | toilet door | V | V | rendered dark panelled door |
| WC_1 | toilet door | V | V | rendered dark panelled door |
| D7_opening_0_0 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_0_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_0_4 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_0_6 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_0_7 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_0_9 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_0_10 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_0_11 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_1_0 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_1_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_1_4 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_1_6 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_1_7 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_1_9 | room / lodge door | V | V | opaque room backing / interactive entry |
| D7_opening_1_10 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_0_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_0_4 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_0_7 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_0_10 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_0_11 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_1_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_1_4 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_1_7 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_1_10 | room / lodge door | V | V | opaque room backing / interactive entry |
| D8_opening_1_11 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_opening_0_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_opening_0_2 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_opening_0_6 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_opening_0_7 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_corridor_entry_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_corridor_entry_2 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_corridor_entry_6 | room / lodge door | V | V | opaque room backing / interactive entry |
| D6_corridor_entry_7 | room / lodge door | V | V | opaque room backing / interactive entry |
| J2_hall_entry_0 | room / lodge door | V | V | opaque room backing / interactive entry |
| J2_hall_entry_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D1_entry_0 | room / lodge door | V | V | opaque room backing / interactive entry |
| D1_entry_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D1_entry_2 | room / lodge door | V | V | opaque room backing / interactive entry |
| D1_entry_3 | room / lodge door | V | V | opaque room backing / interactive entry |
| D1_entry_4 | room / lodge door | V | V | opaque room backing / interactive entry |
| D2_gym_entry | room / lodge door | V | V | opaque room backing / interactive entry |
| D3_south_2 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_0_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_0_2 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_0_3 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_0_4 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_0_6 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_0_7 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_1_1 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_1_3 | room / lodge door | V | V | opaque room backing / interactive entry |
| D4_edge2_1_6 | room / lodge door | V | V | opaque room backing / interactive entry |
| G1a_door | room / lodge door | V | V | opaque room backing / interactive entry |
| G1b_door | room / lodge door | V | V | opaque room backing / interactive entry |
| N1_bay_0 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_bay_1 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_bay_2 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_bay_3 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_bay_4 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_bay_5 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_bay_6 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_bay_7 | bike shed bay | P | P | Both directions pass; unchanged |
| N1_end_east | bike shed end | P | P | Both directions pass; unchanged |
| N1_end_west | bike shed end | P | P | Both directions pass; unchanged |
| N1_aisle | bike shed aisle | P | P | Both directions pass; unchanged |
| D7_D3_lane | lane between blocks | P | P | Both directions pass; unchanged |
| D1_D7_Y5_lane | lane between blocks | P | P | Both directions pass; unchanged |
| D1_D2_Y5_return | lane between blocks | P | P | Both directions pass; unchanged |
| D8_D4_lane | lane between blocks | P | P | Both directions pass; unchanged |
| D8_N1_lane | lane between blocks | P | P | Both directions pass; unchanged |
| west_boundary_J1 | narrow boundary slot | V | V | visible boundary masonry pinches the slot below the 0.90 m capsule diameter |
| west_boundary_J2 | lane between blocks | P | P | Both directions pass; unchanged |
| stage_side_S1 | lane between blocks | P | P | Both directions pass; unchanged |
| stage_side_S6 | lane between blocks | P | P | Both directions pass; unchanged |
| stage_side_S7 | lane between blocks | P | P | Both directions pass; unchanged |
| D6_public_0_0 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_0_1 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_0_2 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_0_3 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_0_4 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_0_5 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_0_6 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_0_7 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_0 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_1 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_2 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_3 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_4 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_5 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_6 | clock public frontage / corridor | P | P | Both directions pass; unchanged |
| D6_public_1_7 | clock public frontage / corridor | P | P | Both directions pass; unchanged |

STATUS: GO
