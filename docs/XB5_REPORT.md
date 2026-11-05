# XB5 progress — 2026-11-05

Base is the local archive root `bd5dddf` (tag `noibo`). All four attachment SHA-256 values matched the task pins. Source normalization and geometry are committed; placement and rendering are in progress. At the 150-minute checkpoint, items 1–3 passed their focused tests; item 4 was not yet complete.

Evidence is in `/work/evidence/xb5/`. Initial base boots completed, but C2 camera placement was occluded and T3 encountered missing full-only asset paths. Those captures do not establish visual acceptance. No performance or colour conclusion is drawn from CPU Chromium.

Decisions recorded so far: retain authored material-class order; map missing card/glass palette symbols to existing neutral XD3 tokens; treat canopy clearance as applying to fabric/roof surfaces, not ground-supported posts; raise low canopies and extend their supports; use literal primitive topology rather than pad triangle counts; active Three.js +90° yaw maps kit +Z to legacy +X (the requested −90° has the opposite sign); rotate the mis-authored X-oriented single-pole crossarms into the declared kit frame. Twelve LOD0 estimates disagree with their literal part lists. Irreducible two-triangle cards cannot satisfy a 40% reduction.


## Geometry triangle table

Exceptions retain the literal topology instead of padding invisible triangles. LOD2 `0` means an attachment intentionally disappears. Canopy minimum checks apply only to roof/fabric vertices, not supporting posts.

| Item | XD3 LOD0 | Built LOD0 | LOD1 | LOD2 |
|---|---:|---:|---:|---:|
| pole_round_85 | 224 | 224 | 48 | 24 |
| pole_round_10 | 224 | 224 | 48 | 24 |
| pole_round_12 | 224 | 224 | 48 | 24 |
| pole_square_85 | 108 | 108 | 36 | 24 |
| pole_h_75 | 96 | 96 | 12 | 24 |
| pole_twin_trafo | 320 | 320 | 36 | 24 |
| pole_round_10_lamp | 382 | 382 | 72 | 24 |
| meter_cluster_3x2 | 108 | 108 | 2 | 0 |
| meter_cluster_4x3 | 192 | 192 | 2 | 0 |
| meter_cluster_2x1 | 52 | 52 | 2 | 0 |
| telecom_box | 24 | 24 | 2 | 0 |
| lamp_arm_led | 26 | 26 | 6 | 0 |
| lamp_arm_sodium | 26 | 26 | 6 | 0 |
| sign_band | 14 | 14 | 2 | — |
| sign_blade | 36 | 26 | 2 | — |
| sign_lightbox | 26 | 26 | 2 | — |
| sign_banner | 34 | 34 | 2 | — |
| sign_standee | 24 | 4 | 2 | — |
| sign_cube | 24 | 14 | 2 | — |
| awn_canvas_fixed | 40 | 40 | 4 | — |
| awn_canvas_retract | 50 | 50 | 2 | — |
| awn_ton | 48 | 48 | 2 | — |
| awn_polycarb | 48 | 48 | 2 | — |
| awn_tarp_tied | 50 | 50 | 2 | — |
| awn_dome_french | 34 | 18 | 2 | — |
| umb_round_24 | 128 | 80 | 32 | — |
| umb_round_30 | 128 | 80 | 32 | — |
| umb_round_20_tilt | 128 | 80 | 32 | — |
| umb_square_25 | 88 | 60 | 6 | — |
| stool_low_red | 60 | 60 | 12 | — |
| stool_low_blue | 60 | 60 | 12 | — |
| stool_mid_red | 60 | 60 | 12 | — |
| chair_lowback_blue | 72 | 72 | 24 | — |
| table_low_blue | 60 | 60 | 12 | — |
| table_mid_inox | 60 | 60 | 12 | — |
| bench_wood | 36 | 36 | 12 | — |
| tea_kit | 180 | 180 | 12 | — |
| ice_box | 24 | 24 | 2 | — |
| stools_stack | 2 | 2 | 2 | — |
| cart_glass | 168 | 158 | 12 | — |
| cart_fruit | 64 | 64 | 4 | — |
| ganh | 94 | 94 | 4 | — |
| stall_table_umb | 152 | 104 | 32 | — |
| stall_table | 64 | 64 | 12 | — |
| seafood_basins | 100 | 100 | 4 | — |
| cart_sugarcane | 164 | 164 | 12 | — |
| kiosk_steel | 48 | 38 | 12 | — |
| bin_240 | 88 | 88 | 12 | — |
| bin_120 | 88 | 88 | 12 | — |
| bin_pedal | 40 | 40 | 2 | — |
| trash_bags | 128 | 80 | 20 | — |
| plant_styro | 14 | 14 | 2 | — |
| water_jugs | 128 | 128 | 12 | — |
| tyre_stack | 192 | 192 | 8 | — |
| compressor | 84 | 84 | 12 | — |
| carton_stack | 24 | 24 | 2 | — |
| burn_bin | 40 | 40 | 2 | — |
| bollard | 32 | 32 | 2 | — |
| helmet_rack | 112 | 136 | 24 | — |
| goods_shelf | 14 | 14 | 2 | — |
| flower_buckets | 2 | 2 | 2 | — |
| ac_unit | 36 | 36 | 2 | — |
| laundry_line | 18 | 18 | 2 | — |
| bird_cage | 18 | 18 | 2 | — |
| balcony_plants | 2 | 2 | 2 | — |
| flag_holder | 18 | 18 | 2 | — |
| inox_tank | 60 | 60 | 24 | — |

## Verification in progress

Focused tests: 20 passed. New tests were copied (only the test files) into the pristine base worktree to exercise missing imports; exit 1, including:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/street/street_data.js' imported from /work/base/tests/gfx_street_data.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_street_data.test.mjs (255.93896ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/street/flag.js' imported from /work/base/tests/gfx_street_flag.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_street_flag.test.mjs (327.723859ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/street/street_data.js' imported from /work/base/tests/gfx_street_parts.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_street_parts.test.mjs (441.89175ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/street/place.js' imported from /work/base/tests/gfx_street_place.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_street_place.test.mjs (437.826916ms)
✖ tests/gfx_street_data.test.mjs (255.93896ms)
✖ tests/gfx_street_flag.test.mjs (327.723859ms)
✖ tests/gfx_street_parts.test.mjs (441.89175ms)
✖ tests/gfx_street_place.test.mjs (437.826916ms)
```

The no-match wildcard on this Node 24 build exits 0 with zero tests; copying the tests was necessary to demonstrate the intended missing-module failure. The copied files were removed immediately after this run.

`waterbfs`: base and final exit 0, same reachable destinations. `diag`: both exit 1 at the pre-existing external browser/server launcher. Brand scanner: one inherited hit in `js/gfx/bench.js`, zero new hits.

Initial base T3 repeat noise: maximum channel delta [163,142,181,0], 10,678 different pixels. These are raw screenshot differences, not evidence of a renderer regression. Revised baseline shots use a corrected C2 sidewalk camera; C3 remains at the recorded construction-site camera and must be assessed critically.

## XB5F checkpoint — browser matrix still running

Commits: `cb94f80` restores the pinned hook; `b7b90cc` strengthens wire mass and pole fittings; `39101a3` provides reproducible QA. Focused tests are 24/24 with zero skips; the new hook regression fails on the unhooked base. The legacy props reconstruction is pinned by SHA-256 because this flattened checkout has no noibo tag. Both final-off T3/T1 boots completed with zero errors; T3 reports no street API/meshes and 29,047 legacy cables.

T3 alias ratios (new/legacy): C2 1.226, tangle_1 0.408, tangle_2 1.370, tangle_3 1.123. Only tangle_1 meets ≤0.5. T1 C2 is 0.897; the other T1 samples and T2/T2M/T0 frameStats are still running. T3 independent base/base/off captures use identical camera position, quaternion and FOV; C2/C3 pixel differences exceed the measured noise pair. This does not establish pixel-identical acceptance.

C2 now looks from the road toward a readable crossarm/insulator pole. C3's crane-facing camera is superseded by the road at (-1062,238), looking along Nguyễn Thái Học. Final T3 is queued for the same C3 pose. Native evidence, progress, commands and pending tables are in `/work/evidence/xb5f/`. The new KNOWLEDGE section records pipeline, kit/placement, flag, renderer, tests and limits.

The supplied XB5.md is absent from the repo and attachments. Available prior report/handoff/street docs and XD3_SPEC.md were read. CPU Chromium gives no colour or device-performance conclusion. Final tables will replace this checkpoint; no second fix round is being opened.

STATUS: OPEN — pixel identity and wire alias gates are not met; C2/cross-street wire mass remains below legacy; final profile/camera tables are still being collected; full GPU acceptance and complete coverage of the unavailable XB5.md are unverified.
