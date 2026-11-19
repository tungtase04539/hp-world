# NQWIN2 — windows and doors, second pass

Runtime certification: **SHIPPABLE 94ced948ded20babf57f2a2d452a0078ba605728** on `mac/NQWIN2`. The A/B triangle, call, colour and GPU targets pass on PC tier 3 and phone qaTier=1. Automatic night leaf closure is NOT DONE; task C explicitly permits this to be nonblocking. Regression results and inherited failures are recorded below.

Pinned source base: `c8ee87910c29e568f0b08f71c7cce88c7c2d187e` (NQWIN1). Cost/visual reference: `d5c6fe75638e6e0ab05b855c149c676a40874c8c` (NQFINAL). No noibo comparison, push, deployment, release, server restart or production access occurred. All commits are local Vietnamese commits on the job branch.

## Representation and colour

All 315 surveyed opening records remain. There are 140 shutter screens, 100 rectangular glazed screens, 25 arched door screens, 21 wide arched windows, 11 tall arched windows and 18 rectangular doors. The executable survey retains every bay/row count. Task B corrects twelve D4 north/west openings from part 1's glazing to green louvred shutters, directly supported by N039's left block and N083; D8 rear shutters follow N085. The original private NQWIN1 survey remains unchanged.

Each opening emits one opaque, double-sided, alpha-tested atlas quad, with at most one additional hinged group quad. The glass, frame, backing and numeric-plate feature ranges intentionally alias that single quad. There are 122 hinged groups: 43 open doors at 90 degrees and 79 windows at 40 degrees (about 29% of non-door openings). The 36 D1 lot-edge shutters remain closed. Leaves extend outward into the veranda so the opaque room term cannot hide them; their top edges stop below the same transom used by the artwork. Clear-width records and collision authority remain unchanged.

T0/1 keep the real surveyed arch silhouette and 0.225 m masonry reveals, six segments per arch. Rectangular secondary screens bake the recess into their artwork on the wall surface; the 36 lot-edge D1 shutters use actual cutouts and a plane 1 mm inside the wall. Their wall uses aligned horizontal strips, avoiding excess triangulation and boundary clamping. There is no geometry for individual green frame members or per-room backing box. The white clock-building architectural crown/keystone remains part of the opening surround.

T2/3 retain the real cutouts/reveals, twelve-segment arches, 5 cm structural jamb returns on arched screens and shallow sill returns. Fine muntins, fanlights, transoms, panels, louvres and numbers are atlas artwork. No per-room backing geometry remains at any tier. Existing actual furniture is retained byte-for-byte; the glass suggests a dim room with an authored gradient, faint blackboard and desk silhouettes. This is a two-dimensional interior term, not a claim of true transparency, parallax or a newly furnished room. The inside-looking-out captures show the sealed reverse face too.

One campus-wide merged `MeshStandardMaterial` batch replaces part 1's separate frame and transparent-glass batches. Its ordinary map, emissiveMap, roughnessMap and UV attributes survive the existing worker material codec. Atlas dimensions are 1024 × 1024 for T0/1 and 2048 × 2048 for T2/3; artwork is canvas-drawn and uses no photo pixels or external images. Alpha test is 0.45, depthWrite is true, transparent is false. Glass is dielectric (metalness 0), with roughness 56/255; timber roughness is 148/255. Existing scene.environment supplies view-angle Fresnel reflections at envMapIntensity 0.7, with a subdued sky/yellow-wall tint in the diffuse artwork. No new reflection render pass or material callback is used.

Chosen sRGB paint values: frame `#245b43` (36,91,67), shade `#153d2d` (21,61,45), edge `#39765a` (57,118,90), turquoise beading `#36b9ad` (54,185,173). Glass artwork ranges from sky-grey green to warm wall tint, with `#829b93` as the palette reference. Direct-sun frames read green in the packaged N124/N047 views; N039/D4 and N146 show louvres instead of black glazing.

## Cards and night state

`js/nq/world/door_signs.js` owns the cream P11/L1 and L2 leaf pictures and over-door plaques. Both are dropped only for L1 and L2 because the new opening atlas supplies their number plates. Floor chevrons and all unrelated wayfinding signs remain; that mesh stays one draw call and falls from 100 to 92 triangles. Door interaction/content strings are unchanged.

A stable room/bay parity flag selects an emissive UV island (157 lit opening records). The existing facade-light intensity controls the same material at night. Lit glass glows warm; unlit glass keeps faint environment/reflection colour; timber and louvres do not glow. This state survives serialization without custom callbacks. **NOT DONE:** closing leaves at night and the event-room exception. Static daytime opening angles remain at night. A worker-safe hinge update was not completed and verified within this pass; the hard geometry/material acceptance work took priority. No partial or unreliable callback-based closure is shipped.

## Triangle and draw-call targets

| Tier | NQFINAL | NQWIN1 | NQWIN2 | Delta vs NQFINAL | Delta vs NQWIN1 | Calls NQFINAL → NQWIN1 → NQWIN2 |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | 8,940 | 41,280 | 11,804 | +2,864 | -29,476 | 6 → 8 → 7 |
| 1 | 8,994 | 41,334 | 11,858 | +2,864 | -29,476 | 6 → 8 → 7 |
| 2 | 20,508 | 62,068 | 27,767 | +7,259 | -34,301 | 6 → 8 → 7 |
| 3 | 23,996 | 65,556 | 31,255 | +7,259 | -34,301 | 6 → 8 → 7 |

The hard +3,000 low-tier and +12,000 high-tier limits pass. Campus calls rise by one versus NQFINAL, below the +2 limit, and fall by one versus part 1. Full-frame measured medians are 316→317 (T3 day), 338→339 (T3 night), 338–339→339 (T1 day), and 347→348–349 (T1 night). All run medians stay within +2 calls. The exact deltas and `SHIPPABLE` line are appended to `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/WIN_NOTE.txt`. The named shared campus total pins are not changed.

## Packaged real-GPU proof

The required command was used with HPW_NO_DEPLOY=1 and HPW_WRANGLER=/usr/bin/false:

```sh
node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist-next
```

It built 4,641 files / 1,374.2 MB for runtime commit `94ced948ded20babf57f2a2d452a0078ba605728`. Exit 2 is the deliberate unauthenticated dry-run return after the build; the printed deploy command was not executed. Final tested package: `E/dist-next`; base package: `E/dist-base`. Later commits contain QA/report work only. Build receipt: `build-shippable.log`.

All captures run through `node tools/qa/gpulock.mjs run -- ...` on ANGLE Metal / Apple M5 Ultra. T3 uses 1280 × 960; qaTier=1 uses 390 × 844. Time is frozen at 10:30 or 21:00, traffic is explicitly disabled, service workers and external requests are blocked, and the server binds an ephemeral loopback port. This proves the phone rendering tier on the Mac GPU, not physical phone hardware. Camera poses are identical between packages and approximate the photos; no exact photogrammetric alignment is claimed.

Three baseline runs were fixed in `win2_accept_protocol.json` before final candidate runs: `win2_final_base_r1`, `win2_final_base_r2`, `win2_release_base_r1`. Three final candidate runs use `win2_accept_candidate_r1/r2/r3`. Each run comprises four fresh browser boots, one for each tier/time combination. They all use the same timer-query method and camera. These are three predeclared baseline runs followed by three final runs, not three interleaved pairs. Earlier exploratory run receipts are kept separately; three superseded benchmark drivers ended at their outer timeout (124) and are not acceptance evidence.

Each measurement sums EXT_disjoint_timer_query_webgl2 results across every renderer.render pass in a frame, after 30 warmup frames, with 150 measured frames. The table reports the median of three run medians and the min–max spread of those medians.

| Tier / time | Base median ms | Candidate median ms | Delta ms | Base spread ms | Candidate spread ms |
|---|---:|---:|---:|---|---|
| 3 / day | 7.687704 | 7.770956 | +0.083252 | 7.650290–7.721080 | 7.737665–7.813414 |
| 3 / night | 19.676573 | 19.826117 | +0.149544 | 19.621573–19.697200 | 19.751451–19.892367 |
| 1 / day | 0.847749 | 0.868375 | +0.020626 | 0.844749–0.852208 | 0.865666–0.921999 |
| 1 / night | 0.852500 | 0.872375 | +0.019875 | 0.847916–0.854000 | 0.866708–0.937500 |

All four <= +0.5 ms targets pass. All 12 final candidate boots have **0 page errors, 0 captured console errors and 0 failed HTTP responses**. The first run saves 60 views; the two repeat runs save four timing-camera views each. Runtime telemetry confirms the reflected Standard material, correct map size, depth-writing opaque state, sky environment and day/night emissive intensity after worker hydration. Timing and capture receipts are in `/Users/macstudio/hp-world-work/jobs-out/WIN_SHARED/win2_accept_*`.

## Sheets and geometry/access audits

The first tier-1 and tier-3 N124 sheets with within-target counts were delivered as `win2_first_sheet_N124_T1_day.jpg` / `win2_first_sheet_N124_T3_day.jpg` within 35 minutes of the 18:02:37 UTC start; WIN_NOTE records the time and counts. Final photo | NQFINAL | candidate sheets are:

- `WIN_SHARED/win2_accept_candidate_r1_sheet_{N124,N039,N037,N047}_T{1,3}_{day,night}.jpg` (16 sheets).
- `WIN_SHARED/win2_accept_candidate_r1_pair_T{1,3}_{day,night}_{yard_north,yard_east,yard_south,yard_west,D7_veranda_0,D8_veranda_1,D7_inside,D8_inside,N085,N146}.jpg` (40 paired sheets).
- N083 has four standalone final captures; there is no matching packaged baseline camera for that extra view, so no before/after pair is claimed. Its source photo and N039 establish the D4 shutter correction.

Private photo pixels stay in jobs-out; no evidence directory or source image is committed. Sheets are under 2 MB each. Final sheets visibly retain arches on tier 1, green frame/louvre paint, panes/reflections, clock arches, and unobscured numbered door screens.

Each tier has 315 openings and 3,780 actual emitted-plane probes with zero failures: eight exterior backing rays and four interior glass rays per opening. The opaque room term is the backing. Removing its backing classification fails all 2,520 outside rays; removing glass fails all 1,260 inside rays; making the material transparent fails all 3,780. An additional 72 direct street rays verify that no D1 wall hides the lot-edge shutters. Geometry audits find zero invalid values, bad normals, degenerate or duplicate triangles, out-of-lot triangles or coplanar overlaps.

Original collision solids/colliders/terraces keep SHA-256 `55f68fe2f0f8a78fcf90de0dbab674ce7c7dd234578bdafe6f60dcb089fd4787`. All original clear widths remain. The same 40 implemented NQENTER1 anchors match within 2 mm; the seven inherited pending anchors are gym, P27, P26, P25, P24, A2-1 and A2-2. Their catalogue positions/IDs are untouched.

The campus source suffix from `function windows` onward (roofs, ceilings, boundary walls, stairwells, corridor junctions, furniture and collision builders) is byte-identical to c8ee87910. Plan coordinates, entry anchor data and named shared/hash-pinned runtime files are byte-identical too. `js/main.js` is still 1,798 lines. Proof: `scope-hashes.json`. No CSS, content JSON, protocol/server or hash-pinned shared runtime file is edited.

## Tests and selector

New tests self-load the register as their first statement and use dynamic repo imports. `nqwin2_budget` and `nqwin2_cards` are green on branch and red on c8ee87910 in both plain and preload modes. Receipts: `checks/d4-shutters.json`, `checks/street-final.json`, `checks/accept-on-base.json`. The budget test covers all four tiers, the 315-row representation, transom/leaf geometry, D1 visibility, D4 photo-proven shutters, green/turquoise atlas operations, Fresnel material state, ray negative controls and geometry/collision invariants.

The final named-file results below combine individually run plain/preload receipts; later narrow reruns replace earlier results. Files not rerun after a later visual edit have unchanged relevant geometry/collision oracles. All nqcollide* files, NQFINAL roof/ceiling/gable/junction/window-back files, and nqcampus_geometry pass both modes. hff_nq_camera's 14 hidden-player failures match the base exactly; the walking check passes.

| File | Plain / preload | Classification |
|---|---|---|
| `tests/gatesign1_name_board.test.mjs` | PASS / PASS | green |
| `tests/hff_nq_camera.test.mjs` | FAIL / FAIL | base/env: identical 14 hidden-player probes; walking check passes |
| `tests/lm/nhaken2g_caps.test.mjs` | FAIL / FAIL | shared legacy total/call pins; also red on c8ee87910, left unchanged |
| `tests/nq/flaggame.test.mjs` | FAIL / FAIL | shared legacy total/call pins; also red on c8ee87910, left unchanged |
| `tests/nq/hfh_door_entry.test.mjs` | PASS / PASS | green |
| `tests/nq/nqa34_world.test.mjs` | PASS / PASS | green |
| `tests/nq/nqflagfix.test.mjs` | FAIL / FAIL | shared legacy total/call pins; also red on c8ee87910, left unchanged |
| `tests/nq/nqgate1.test.mjs` | FAIL / FAIL | shared legacy total/call pins; also red on c8ee87910, left unchanged |
| `tests/nq/nqgate1fufu.test.mjs` | FAIL / FAIL | shared legacy total/call pins; also red on c8ee87910, left unchanged |
| `tests/nq/nqmisc2_behaviour.test.mjs` | PASS / PASS | green |
| `tests/nqcampus4c_detail.test.mjs` | FAIL / FAIL | inherited bay/plate 5 versus 4, plus unchanged shared totals/calls |
| `tests/nqcampus_followup.test.mjs` | PASS / PASS | green |
| `tests/nqcampus_fufu.test.mjs` | FAIL / FAIL | inherited shaded-ochre D7 arcade oracle plus old counts; identical non-budget base failure |
| `tests/nqcampus_geometry.test.mjs` | PASS / PASS | green |
| `tests/nqcollide1_audit.test.mjs` | PASS / PASS | green |
| `tests/nqcollide2_proof.test.mjs` | PASS / PASS | green |
| `tests/nqcollide3_certificate.test.mjs` | PASS / PASS | green |
| `tests/nqcollide3_runtime.test.mjs` | PASS / PASS | green |
| `tests/nqcollide4_merge.test.mjs` | PASS / PASS | green |
| `tests/nqcollide6_stairs.test.mjs` | PASS / PASS | green |
| `tests/nqcollide7_natural_stairs.test.mjs` | PASS / PASS | green |
| `tests/nqcollide7_package.test.mjs` | PASS / PASS | green |
| `tests/nqcollide8_edge_slide.test.mjs` | PASS / PASS | green |
| `tests/nqcollide8_paired_proof.test.mjs` | PASS / PASS | green |
| `tests/nqfinal_ceilings.test.mjs` | PASS / PASS | green |
| `tests/nqfinal_gables.test.mjs` | PASS / PASS | green |
| `tests/nqfinal_junctions.test.mjs` | PASS / PASS | green |
| `tests/nqfinal_roofs.test.mjs` | PASS / PASS | green |
| `tests/nqfinal_window_backs.test.mjs` | PASS / PASS | green |
| `tests/nqtribute1_mounts.test.mjs` | PASS / PASS | green |
| `tests/nqwin1_clock.test.mjs` | PASS / PASS | green |
| `tests/nqwin1_facades.test.mjs` | PASS / PASS | green |
| `tests/nqwin1_openings.test.mjs` | PASS / PASS | green |
| `tests/nqwin2_budget.test.mjs` | PASS / PASS | green |
| `tests/nqwin2_cards.test.mjs` | PASS / PASS | green |
| `tests/nx142_lm_budget.test.mjs` | FAIL / FAIL | shared legacy total/call pins; also red on c8ee87910, left unchanged |
| `tests/trong1_drum.test.mjs` | FAIL / FAIL | inherited atlas hash mismatch plus unchanged shared totals/calls |
| `tests/nqcampus_clock_opposite.test.mjs` | PASS / PASS | green |
| `tests/nqcampus_access.test.mjs` | PASS / PASS | green |
| `tests/nq/nq00_contract.test.mjs` | PASS / PASS | green |
| `tests/nq/nqdanhnhan1.test.mjs` | PASS / PASS | green |

The required selector ran with the pinned base, a 7,200-second timeout, and concurrency 1. It selected a subset, never the full suite. Exact receipts:

```text
TEST_SELECT_INFO base=c8ee87910c29e568f0b08f71c7cce88c7c2d187e changed=10 selected=744/2216 full=no graph_ms=1601 parsed=6052 reparsed=6052
TEST_SELECT pass=8033 fail=91 files=743 ms=5838078 skip=24
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's documented /proc cleanup exclusion, classified base/env. The selector logged `TEST_SELECT_WAIT 2 slot=1/6`, acquired its slot, and continued. The selector began during implementation. After runtime freeze, all changed-feature gates and the 15 failing root files were rerun individually in both modes. A fresh final graph selected 754/2,216 files with `full=no`; its ten additional files plus the already-selected card regression were run individually in both modes (11 files / 22 runs). Twenty-one runs passed; j13aG_captured's plain missing-three import also fails on base, while preload passes. No supplemental full suite was run.

The 41-file named/direct table above has 31 files green in both modes and ten explicitly inherited/shared-pin failures. All 32 directly referencing tests have individual plain/preload receipts (`direct-reference-coverage.json`). All 17 changed ESM files pass the required stdin module syntax check; both changed Python sheet builders parse. The three modified runtime files have zero JS text-scanner findings on both base and candidate (`owned-i18n-findings.json`). Evidence hygiene and `git diff --check` pass.

The raw selector is red because it includes existing failures and the shared total pins this task explicitly forbids repinning. Every failed file has a baseline receipt below; no NQWIN2 regression failed. Legacy shared totals have different actual triangle values after the required optimization, but remain deliberately unmodified. Root comparison receipts show no new failure titles; CENTRALSTRIP has one fewer failure on the final branch because its whole-scene cost now passes.

Baseline source-only gates used an archive of c8ee87910. Git/HEAD-aware tests used a separate detached checkout of that exact commit, not the enclosing job branch. The package-size oracle has the identical unchanged portrait bytes and 10,650 versus 42,648 mismatch; manifest gates have the identical missing reviewed include; i18n inventory is already uncovered on base; character certificate/runtime tests fail on the same historical asset pin or missing remoteSoleMatrices. The unchanged server reward oracle has the same 12,000 versus 10,000 assertion on base. The NX140 handler probe has the same false-versus-true assertion; SRVIMG is missing the same three HVT turnaround files on base. Linux /work paths and /proc/prctl cleanup fixtures and camera/legacy facade failures are classified base/env or inherited as detailed in the receipts, not silently counted green.

The existing I1e process test left its timer fixtures alive on Darwin. Only its two exact descendants were terminated after fresh PID ancestry and worktree-cwd checks; ownership and cleanup receipts are retained. The same failure was reproduced in both modes on base, with the same bounded cleanup. No process belonging to another job was signalled. Selected checks ran as configured; the real-browser visual/timing proof was headless through gpulock.

Failed selected files and their base evidence (44 files):

- `server/test/i1a_economy.test.js` — `checks/server-base.json` (plain + preload base red).
- `server/test/i1e_internal.test.js` — `checks/server-base.json` (plain + preload base red).
- `server/test/m4_settle.test.js` — `checks/server-base.json` (plain + preload base red).
- `server/test/nx140_gateway_seq_fuzz.test.js` — `checks/server-base.json` (plain + preload base red).
- `server/test/srvimg_image.test.js` — `checks/server-base.json` (plain + preload base red).
- `tests/a11_lm_budget.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/centralstrip_integration.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/cvhflag1_runtime.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/gfx_xb5bsl_slices.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/gfx_xb9_mapping.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/hff_nq_camera.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/i18n/nx131_js_scan.test.mjs` — `checks/inventory-base.json` (plain + preload base red).
- `tests/lm/cifix108_nhaken2g_ledger.test.mjs` — `checks/other-caps-base.json` (plain + preload base red).
- `tests/lm/m2l2_baodai.test.mjs` — `checks/other-caps-base.json` (plain + preload base red).
- `tests/lm/nhaken2g_caps.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/nq/flaggame.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/nq/nqflagfix.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/nq/nqgate1.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/nq/nqgate1fufu.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/nq/nqoe_cert.test.mjs` — `checks/nqoe-base.json` (plain + preload base red).
- `tests/nqcam2_camera.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/nqcam3_camera.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/nqcampus4_layout.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/nqcampus4af_review.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/nqcampus4b_depth.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/nqcampus4c_detail.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/nqcampus4m_integration.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/nqcampus_fufu.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/nqo/nqoc_build.test.mjs` — `checks/nqoc-base.json` (plain + preload base red).
- `tests/nqwall1_stairwell_closed.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/nx86_mackit_negative_fixture.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/pages/build_pages.test.mjs` — `checks/build-pages-base.json` (plain + preload base red).
- `tests/pages/cifix112_registered_school_oracles.test.mjs` — `checks/pages-base-early.json` (plain + preload base red).
- `tests/pages/cifix116_cultural_sign_manifest.test.mjs` — `checks/pages-base-early.json` (plain + preload base red).
- `tests/pages/nx83_release_fixture_lifetime.test.mjs` — `checks/nx83-base.json` (plain + preload base red).
- `tests/pages/rgclean3b_slice.test.mjs` — `checks/pages-pins-base.json` (plain + preload base red).
- `tests/pages/rgclean3d_slice.test.mjs` — `checks/pages-pins-base.json` (plain + preload base red).
- `tests/ring_a_ne.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/ring_a_sw.test.mjs` — `checks/selector-base-1.json` (plain + preload base red).
- `tests/trong1_drum.test.mjs` — `checks/base-regressions.json` (plain + preload base red).
- `tests/v2/i1e_activation.test.mjs` — `i1e-base-receipts.json` (plain + preload base red).
- `tests/v2/nx07_migration_scope.test.mjs` — `checks/selector-base-2.json` (plain + preload base red).
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — `checks/selector-base-2.json` (plain + preload base red).
- `tests/v2/nx76_phone_fixture_ownership.test.mjs` — `checks/selector-base-2.json` (plain + preload base red).

Full classification: `selector-classification.json`; root comparisons: `selector-base-comparison.json`; page comparisons: `pages-base-comparison.json`; raw log: `test-select.log`. `SELECTOR_FULL_SKIPPED` does not apply because both selections were `full=no`.


## Test oracles updated

The user's 14/11 exception permits minimal old-behaviour assertions outside WRITE_SET when the task mandates that change. No test is deleted and unrelated assertions remain.

- `tests/nqfinal_roofs.test.mjs:19`: campus calls 8 → 7. Decision: NQWIN2 A requires one merged atlas material and no separate transparent pass. All roof topology assertions remain.
- `tests/nqcampus_geometry.test.mjs:47`: old 9,000 / 30,000 cap → per-tier [11,940, 11,994, 32,508, 35,996]. Decision: NQWIN2 A explicitly permits +3,000 T0/1 and +12,000 T2/3 versus d5c6fe756. This is the required geometric gate, not a repin of the excluded shared totals.
- `tools/qa/nqcampus/probe.mjs:226` and `:248`: the same two geometric/inventory helper assertions adopt those task-A caps; every invalid/overlap/tree/mutation assertion remains. These are test-oracle helpers, not runtime registry caps.
- `tests/nq/hfh_door_entry.test.mjs:89`: sign triangles 100 → 92, door indices 36 → 12; `:93` and `:96`: the removed vertical plaque expectation becomes the retained floor chevron's +0.05 m height and upward normal. Decision: NQWIN2 C explicitly removes/repositions the P11/L2 overlays; interaction and bilingual text assertions remain.
- `tests/nq/nqa34_world.test.mjs:94` and `:97`: triangles 100 → 92 and ranges based on 36 → 12 door indices; `:123` and `:124`: floor-mat lookup follows one retained quad per door instead of plaque + leaf + mat. Decision: the same task-C overlay replacement. Wayfinding, atlas size, lifecycle and prompt assertions remain.

Within WRITE_SET, nqwin1 opening/facade expectations now check the single sealed atlas plane and at most one hinged group. Their surveyed counts, 3,780 probes, anchor and collision assertions remain. No shared total pins in nqcampus4c_detail, nx142_lm_budget, lm/nhaken2g_caps, nq/flaggame, nq/nqflagfix, nq/nqgate1fufu or trong1_drum were changed.

## Incidental

None. No census/registry/snapshot fixture line was edited.

Cleanup removed this job’s detached baseline checkout, baseline source archive, superseded dist packages, and `/Users/macstudio/hp-world-work/tmp/NQWIN2`. Final packages `E/dist-next` and `E/dist-base`, reports, logs and WIN_SHARED proof remain. Receipt: `cleanup.json`.

## Commits and remaining limits

```
774511964 NQWIN2: giảm hình học cửa bằng atlas xanh và kính phản chiếu trời
3efeb1c4c NQWIN2: làm rõ cánh mở, giữ cửa chớp trong lô đất và kiểm chứng ảnh dist
a4e88a9b5 NQWIN2: đối chiếu cổng hình học với trần tam giác mới được duyệt
8556adb69 NQWIN2: khớp cánh cửa với đố ngang và giảm vật liệu trên điện thoại
cddd018f4 NQWIN2: giữ cửa chớp mặt phố hiển thị và đạt trần tam giác điện thoại
94ced948d NQWIN2: sửa cửa chớp xanh khối D4 theo ảnh N039 và N083
437467c2b NQWIN2: cố định ba lượt nền cho chứng nhận GPU bản cuối
6f2e11b1a NQWIN2: ghi mốc có thể phát hành và giới hạn chờ kiểm chứng cảnh
```

The first certified shippable runtime step is **94ced948d**, recorded in WIN_NOTE immediately after its final 12 GPU boots and three-run table completed. Earlier commits are reviewable increments; they are not claimed as independently certified packages. QA/report-only commits follow it.

NOT DONE: automatic night leaf closure/event exceptions; the seven inherited unimplemented entry anchors and separately surveyed openings that part 1 left outside this job's scope (D1 end door, stairwell/D8 service openings, A2/upper entry partitions); separate physical inner glazing behind shutters. The room term is deliberately a cheap painted approximation, with existing furniture retained, and does not claim new furnished-cell integration. Low tiers bake rectangular recess depth except at the lot edge; real veranda/clock arches remain. No claim is made that inherited shared-total, legacy facade or unrelated base/environment tests are green.

STATUS: GO
