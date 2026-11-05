# X0cF — final repair round

Run date 2026-11-05. Supplied local base `b907479` is the flattened X0c snapshot (requested branch `rv/X0c`). Work started 09:30 UTC; stop-and-report deadline 11:45 UTC. The full A/B captures use commit `5815416` capture source (their recorded Git HEADs differ only by subsequent report commits). A later activity-clock correction is recorded below and must not be confused with a full recapture on that revision. All raw evidence is under `/work/evidence/x0c/`. No dependency installation, owner-code change, push, deployment or sub-agent was used.

SwiftShader captures establish composition and reproducibility only. They do not establish colour fidelity, device performance or owner approval. `gfx2` remains a URL passthrough.

## Repairs and evidence

Late F1 finding: the fresh C1/main/high pair retains 71 changed pixels, bbox (184,337,14,20), max delta 18. Public scene-graph inspection identifies the shuttle players at (-7,102)/(-11,102) in `life_shuttle-opera`; `js/life.js:26,89` reads Date.now independently of the traffic/NPC gates. The hook now scopes Date.now to canonical visual time while performance.now continues streaming. The owner module is unchanged. `C1_residual.png`, `actors_residual.json`, `ray_residual.json` preserve the diagnosis. Full A/B were already in flight on the earlier hook; their result remains historical for this final correction. Targeted proof is pending.

- F1: QA captures hide NPC/traffic roots, scene sprites, falling petals and the player/blob through the public scene graph; previous visibility is restored on release. Weather/tree visual time is canonical per shot; scheduling time advances for streaming. The final stable frame refreshes shadows. The idle sign allocator is reset per pose so previous camera visits cannot choose different atlas cells. No owner-file edit was needed for these controls.
- F2: `planApply` includes stream → signFade → renderStable. A new sign install must age at least 500 virtual ms, with no pending/required sign cells, before the shot. The public atlas update runs outside the fixed visual phase. Each image records `signFade.elapsedMs` and phase evidence. `js/shopsign_atlas.js:287` remains unchanged.
- F3: the manifest adds `hitGrid` (nine NDC-third rays) and `minHitDist`; existing centre fields and hook `list()` shape are retained. Walk/bike fails and is marked unsettled for centre <6 m or any grid ray <3 m. Hidden objects and the shader-positioned sky dome are excluded from CPU rays. Stub-pick tests cover centre/side obstructions, null sky and errors.
- F4: C2 walk moves to the opposite pavement at (0,202), yaw 0.9; C4 walk at (-1195,348) faces east over water; C5 at (133,-452.3) is curbside beyond the near trunk; C7 bike keeps the repaired road target. All pass footprint/land/road-hint validation. Random views rejected by the grid retry deterministic nearby sidewalk poses in the same spawn region; rejected poses/grids remain in the manifest.
- F5: hide-UI explicitly removes `#minimap`. Phone captures compare the top-right 96 CSS pixel square with a second shot that removes every other body root; any pixel difference fails. Optional per-camera `renders.phone.{fov,yaw}` overrides are recorded per image. C1 phone walk uses vertical FOV 90 and yaw 2.9823; default PC camera remains unchanged.
- F6: independent probes change wetness 0.6→0 at C5 variant and June→December at C7, plus C3 runtime random/clock/sim probes. Zero-difference probes and boot seed are not claimed necessary. Boot geometry cannot be unseeded after construction in the same session.
- F7: gallery metadata uses `Tier · short GPU name`, with `phần mềm (SwiftShader)` in this box and a short adapter name on host.
- F8: final suite is compared against the isolated supplied base by test name; Pages runs separately. Final gallery checks cover 390×844 and 1280×800.

The earlier run's 9/18 identical result (321 changed pixels) is historical. Its PNGs were not supplied in this container, so those nine bboxes could not be directly re-diffed. Fresh runs below are the acceptance evidence. Exploratory `poses/` retains the rejected C2 awning/bike view and C5 trunk view; neither is substituted into a final run. `ray_probe.json` records the nearby-pose search.

## Test reproduction

The original report recorded the original no-module failure as:

```text
Could not find 'tests/gfx_golden_scenes.test.mjs, tests/gfx_golden_tools.test.mjs, tests/gfx_gallery.test.mjs, tests/gfx_random_views.test.mjs'
```

That historical command cannot fail that way on this fix-round base: the four files already exist. The fresh baseline focused command passes 20/20 (`focused_base.txt`). Final focused command passes 29/29 (`focused_final.txt`), including the new fade, nine-ray, override, atlas-reset, compact-GPU and retry regressions:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_golden_scenes.test.mjs tests/gfx_golden_tools.test.mjs tests/gfx_gallery.test.mjs tests/gfx_random_views.test.mjs
```

Baseline isolation incident: an initial copied-tree test inherited explicit Git environment and its A1 fixture created a `storage` commit in the working repository. The process was stopped; Git worktree configuration and incidental executable bits were restored without rewriting history. Baseline was rerun in an independently initialized snapshot. The final diff against `b907479` contains only allowlisted files; owner files have no net change.

## Scenes and final cameras

| Scene | Place | Anchor / road | Main | Variant |
| --- | --- | --- | --- | --- |
| C1 | Quảng trường Nhà hát lớn | opera | 17:20 clear · 2026-10-04 | 21:00 clear · 2026-10-04 |
| C2 | Phố Cầu Đất | opera / Phố Cầu Đất | 12:00 clear · 2026-10-04 | 19:30 clear · 2026-10-04 |
| C3 | Phố quanh Chợ Sắt | market | 07:00 cloudy · 2026-10-04 | 07:00 drizzle · 2026-10-04 |
| C4 | Hồ và sông Tam Bạc | lake / Phố Tam Bạc | 05:45 fog · 2026-10-04 | 18:15 clear · 2026-10-04 |
| C5 | Phố Điện Biên Phủ | museum / Phố Điện Biên Phủ | 20:30 showers · 2026-10-04 | 10:00 cloudy · 2026-10-04 · wet=0.6 |
| C6 | Cảng Hoàng Diệu | port / Phố Hoàng Diệu | 17:40 clear · 2026-10-04 | 22:00 clear · 2026-10-04 |
| C7 | Vườn hoa và tượng Lê Chân | lechan | 08:30 clear · 2026-06-10 | 08:30 clear · 2026-12-15 |
| C8 | Khu tập thể và toàn cảnh lõi đô thị | quanhoa | 15:30 cloudy · 2026-10-04 | 18:00 clear · 2026-10-04 |

World-coordinate camera poses (metres, absolute Y); yaw/pitch are radians in the JSON, FOV is degrees. Bike targets are 2.2 m above ground with 10 m setback. C8 anchors the decoded `STYLE.KTT` centroid near Quan Hoa, approximately (-109.2125,211.325), inside the 1,200 m core rule.

| Scene | Anchor | Camera | Eye | Target | Intent |
| --- | --- | --- | --- | --- | --- |
| C1 | opera | walk | -10.700, 3.600, 75.600 | -10.700, 3.600, -24.400 | Sidewalk view north toward the opera facade. |
| C1 | opera | bike | -10.700, 7.293, 75.600 | -10.700, 4.200, 65.600 | Road follow pose across the opera square. |
| C1 | opera | high | 30.000, 67.000, 135.000 | 6.384, 12.370, 37.828 | Opera roof and square in one oblique view. |
| C2 | opera | walk | 0.000, 3.600, 202.000 | 78.333, 3.600, 264.161 | Opposite sidewalk looking southeast across the street, clear of the parked-bike and market awning pocket. |
| C2 | opera | bike | 20.271, 7.293, 213.804 | 26.000, 4.200, 222.000 | Follow the southeast road tangent past shop fronts. |
| C2 | opera | high | 0.000, 57.000, 200.000 | 57.287, 4.939, 281.965 | Look southeast along the narrow street corridor. |
| C3 | market | walk | -1179.800, 3.600, 150.600 | -1107.262, 3.600, 81.766 | Look along the market-side road toward the southeast. |
| C3 | market | bike | -1175.858, 7.293, 154.458 | -1168.604, 4.200, 147.574 | Follow the road edge beside the market. |
| C3 | market | high | -1250.000, 62.000, 100.000 | -1175.536, 7.370, 166.746 | Include the market roof and its surrounding streets. |
| C4 | lake | walk | -1195.000, 3.600, 348.000 | -1095.251, 3.600, 355.074 | Face east across the water from open lakeside pavement, away from trunks and canopy. |
| C4 | lake | bike | -1202.000, 7.293, 330.000 | -1202.000, 4.200, 340.000 | Follow the riverside road toward the lake edge. |
| C4 | lake | high | -1240.000, 72.000, 420.000 | -1149.921, 19.939, 376.575 | Look east across the riverbank toward the lake. |
| C5 | museum | walk | 133.000, 3.600, -452.300 | 232.957, 3.600, -455.220 | Curbside pavement beyond the near trunk, three metres from the glass frontage, looking east. |
| C5 | museum | bike | 130.001, 7.293, -457.108 | 140.000, 4.200, -457.000 | Follow the straight road to show rain and paving. |
| C5 | museum | high | 60.000, 62.000, -520.000 | 146.742, 7.370, -470.243 | Look obliquely along the street beside the museum. |
| C6 | port | walk | 680.000, 3.600, -892.000 | 778.735, 3.600, -907.853 | Northern sidewalk looking east along the port approach. |
| C6 | port | bike | 680.126, 7.293, -883.415 | 690.000, 4.200, -885.000 | Follow the road toward the port anchor. |
| C6 | port | high | 950.000, 77.000, -850.000 | 1022.538, 32.343, -918.834 | Look northeast toward the approved port location. |
| C7 | lechan | walk | -235.000, 3.600, 130.000 | -235.000, 3.600, 230.000 | Face the statue across the garden from its north edge. |
| C7 | lechan | bike | -237.998, 7.293, 120.792 | -228.000, 4.200, 121.000 | Road follow pose west of the near tree canopy. |
| C7 | lechan | high | -275.000, 57.000, 65.000 | -236.058, 2.370, 157.106 | Include the statue and the surrounding central garden. |
| C8 | quanhoa | walk | -112.000, 3.600, 190.000 | -97.056, 3.600, 288.877 | Face the nearest visible multi-storey KTT block to Quan Hoa. |
| C8 | quanhoa | bike | -119.735, 7.293, 180.712 | -110.000, 4.200, 183.000 | Follow the street in front of the collective block. |
| C8 | quanhoa | high | -110.000, 302.000, 183.000 | -13.644, 287.908, 209.750 | Look east from 300 m to include core, CITYX ring and horizon. |

## Browser runs

Reference harness smoke: pass=True; ready=197.832 s, entry=281.706 s, total=459.8 s; page/console errors=0/0. Evidence: `shots/x0cf-base-smoke/summary.json`. This was the only reference-harness invocation.

| Run | Images | Phase | Entry s | Ready s | Total s | Mean / median s/shot | Settled | Frames | Settle ms | Lite fallback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | 48/48 | complete | 409.198 | 513.173 | 3115.654 | 54.211 / 54.156 | 48/48 | 6.0–8.0 | 7440.0–77662.0 | 160 |
| B | 21/21 | complete | 185.893 | 243.412 | 1883.997 | 63.174 / 55.368 | 21/21 | 6.0–8.0 | 18440.0–50809.0 | 178 |
| C | 16/16 | complete | 104.332 | 134.532 | 631.571 | 28.229 / 27.500 | 14/16 | 6.0–7.0 | 7671.0–20783.0 | 0 |

Run A first-three mean: 93.44733333333333 s/shot; recorded full-set projection: 207.88095 min. These are box scheduling times, not graphics-performance measurements. A stays 48 images, B stays 18 paired images plus three random views. C uses the fix-round requested reduced set C1–C4 walk/high (16 images) plus a 12-frame 320×180 clip. One browser boot per invocation; one Chromium at a time.

A failures: `[]`. Page errors: 0; remaining 404s: `["assets/n2s/N1_body_male.glb"]`.

B failures: `[]`. Page errors: 0; remaining 404s: `["assets/n2s/N1_body_male.glb"]`.

C failures: `[{"file": "C4_main_walk.png", "warnings": ["view blocked", "not settled"]}, {"file": "C4_variant_walk.png", "warnings": ["view blocked", "not settled"]}]`. Page errors: 0; remaining 404s: `[]`.

Asset fallback applies only in box mode, only when the full relative path is absent and the same lite path exists. Raw adapter/tier/profile, tree HEAD, source hashes, dirty files, applied state, queues, samples and warnings are retained in manifests.

## Determinism comparison

| Image | Different pixels | Maximum delta | BBox |
| --- | --- | --- | --- |
| C1_main_walk.png | 0 | 0 | null |
| C1_main_bike.png | 0 | 0 | null |
| C1_main_high.png | 71 | 18 | {"x": 184, "y": 337, "width": 14, "height": 20} |
| C1_variant_walk.png | 0 | 0 | null |
| C1_variant_bike.png | 0 | 0 | null |
| C1_variant_high.png | 0 | 0 | null |
| C3_main_walk.png | 0 | 0 | null |
| C3_main_bike.png | 0 | 0 | null |
| C3_main_high.png | 0 | 0 | null |
| C3_variant_walk.png | 0 | 0 | null |
| C3_variant_bike.png | 0 | 0 | null |
| C3_variant_high.png | 0 | 0 | null |
| C5_main_walk.png | 0 | 0 | null |
| C5_main_bike.png | 0 | 0 | null |
| C5_main_high.png | 0 | 0 | null |
| C5_variant_walk.png | 0 | 0 | null |
| C5_variant_bike.png | 0 | 0 | null |
| C5_variant_high.png | 0 | 0 | null |

Fresh comparison: **17/18 identical**. No masks, tolerances or pixel exclusions are used. `golden.mjs --compare runs/before-pc runs_det/before-pc` writes `runs_det/before-pc/compare.json`. Acceptance requires exactly 18/18, all with `diffPixels: 0`.

Historical sources inspected read-only: `js/npc4.js:66,409,850` (actor roots/poses), `js/traffic.js:205,256` (traffic batches/shadows), `js/main.js:426,1226,1239` (player blob and frame updates), `js/trees.js:2813` (sway), `js/weatherfx.js:135,142` (wet-surface/rain time), `js/daynight.js:598` (cloud phase), `js/shopsign_atlas.js:287` (sign birth/fade) and its allocator. Automation/timefreeze already stop cloud drift; no GPU timer is used as a visual acceptance metric.

Late F1 correction: the fresh C1 main high pair differs by 71 pixels, maximum delta 18, bbox x=184,y=337,w=14,h=20. Read-only scene inspection identifies `life_shuttle-opera` at (-7,102) and (-11,102); `js/life.js:26` reads Date.now and line 89 animates the players. The hook now binds that clock to the canonical visual phase with reversible restoration. Its regression test passes. The full A/B captures were already in progress with the prior hook; targeted verification is recorded separately and does not replace a full final-tree recapture. Evidence: `actors_residual.json`, `ray_residual.json`, `C1_residual.png`.

Targeted post-correction C1/main/high pair: {"source": "3728ca6", "shots": 2, "error": null, "compare": {"identical": true, "diffPixels": 0, "maxDelta": 0, "bbox": null}}. The two shots share the same canonical visual phase while scheduling time advances by different amounts; they are separate diagnostic evidence, not replacements in A/B.

## Lever ablations

| Lever | Scene/condition | Result | Different pixels | BBox |
| --- | --- | --- | --- | --- |
| seeded random | C3/main | removed/not proven | 0 | null |
| virtual clock | C3/main | needed (12731 px differ without it) | 12731 | {"x": 0, "y": 113, "width": 640, "height": 106} |
| sim pause | C3/main | removed/not proven | 0 | null |
| wetness pin | C5/variant | needed (92042 px differ without it) | 92042 | {"x": 0, "y": 181, "width": 640, "height": 179} |
| date | C7/main | removed/not proven | 0 | null |
| boot seed | C3/main | removed/not proven | None | null |

Date is retained only to select the required scene condition; no necessity claim remains. The C7 probe changes getDate() from June 10 (bloom shares 0.80/0.78) to December 15 (0.02/0.02), but this camera produces zero changed pixels. Runtime random and sim-pause also remain unproven in isolation; the boot seed is a specified construction input with no causal claim.

## Camera, night-sign and phone gates

| Render | Image | Centre m | Grid min m | Sign age ms | Corner diff px | Pass |
| --- | --- | --- | --- | --- | --- | --- |
| pc | C1_main_walk.png | 51 | 8 | 1866.666666666395 | - | True |
| pc | C1_main_bike.png | 17 | 11 | 1833.3333333330665 | - | True |
| pc | C1_variant_walk.png | 51 | 8 | 1833.3333333330665 | - | True |
| pc | C1_variant_bike.png | 17 | 11 | 1833.3333333330665 | - | True |
| pc | C2_main_walk.png | 123 | 7 | 1833.3333333330665 | - | True |
| pc | C2_main_bike.png | 17 | 11 | 1833.333333333867 | - | True |
| pc | C2_variant_walk.png | 123 | 7 | 1833.333333333867 | - | True |
| pc | C2_variant_bike.png | 17 | 11 | 1833.333333333867 | - | True |
| pc | C4_main_walk.png | 124 | 7 | 2266.6666666673264 | - | True |
| pc | C4_main_bike.png | 6 | 5 | 1900.000000000553 | - | True |
| pc | C4_variant_walk.png | 124 | 7 | 1966.666666665522 | - | True |
| pc | C4_variant_bike.png | 6 | 5 | 2033.3333333321498 | - | True |
| pc | C5_main_walk.png | 1393 | 7 | 1899.999999998894 | - | True |
| pc | C5_main_bike.png | 17 | 11 | 1833.3333333322662 | - | True |
| pc | C5_variant_walk.png | 1393 | 7 | 1833.3333333322662 | - | True |
| pc | C5_variant_bike.png | 17 | 11 | 1833.3333333322662 | - | True |
| pc | C7_main_walk.png | 34 | 8 | 1833.3333333322662 | - | True |
| pc | C7_main_bike.png | 17 | 7 | 1833.3333333322662 | - | True |
| pc | C7_variant_walk.png | 34 | 8 | 1833.3333333322662 | - | True |
| pc | C7_variant_bike.png | 17 | 7 | 1833.3333333322662 | - | True |
| phone | C1_main_walk.png | 52 | 5 | 1866.666666666395 | 0 | True |
| phone | C1_variant_walk.png | 52 | 5 | 1833.3333333330665 | 0 | True |
| phone | C2_main_walk.png | 123 | 7 | 1833.3333333330665 | 0 | True |
| phone | C2_variant_walk.png | 123 | 7 | 1833.333333333867 | 0 | True |
| phone | C4_main_walk.png | 224 | 2 | 1833.333333333867 | 0 | False |
| phone | C4_variant_walk.png | 224 | 2 | 1833.3333333322662 | 0 | False |

C2 19:30 in-session B sign proof: `{"elapsedMs": 1833.3333333354676, "ready": true, "drawn": 2791}`; image at `runs_det/before-pc/night-proof/C2_variant_walk.png`. C5 night proof is the main-condition B image.

Phone clip: [{"directory": "clips/C4_main_high", "frames": 12, "mp4": null}].

Late phone-only C4 repair: the first reduced 16-image run has two correctly rejected walk images: trees_catcut9 at 2 m in the upper-left grid ray. A candidate phone yaw of 1.1 radians was tested but reverted because both separate repair shots still hit a tree at 1 m. Separate repair session: {"phase": "complete", "images": [{"file": "C4_main_walk.png", "pass": false, "centre": 60, "min": 1, "corner": {"diffPixels": 0, "pass": true, "width": 96, "height": 96}}, {"file": "C4_variant_walk.png", "pass": false, "centre": 60, "min": 1, "corner": {"diffPixels": 0, "pass": true, "width": 96, "height": 96}}], "failures": [{"file": "C4_main_walk.png", "warnings": ["view blocked", "not settled"]}, {"file": "C4_variant_walk.png", "warnings": ["view blocked", "not settled"]}]}. The original failures remain intact; this is not a new complete 16-image acceptance run. The four focused test files pass 29/29 after the override.

## Gate C sampler

| View | Zone | Condition | LM + offset x,z | Yaw |
| --- | --- | --- | --- | --- |
| R01 | opera | day | opera + (-170.647, -107.823) | -1.834056 |
| R02 | opera | night | thcsnq + (0.189, 216.004) | -1.615794 |
| R03 | opera | rain | opera + (110.846, 109.430) | 1.748286 |
| R04 | buudien | day | nhnn + (51.587, -77.587) | 0.327631 |
| R05 | buudien | night | museum + (252.975, 29.044) | -3.544747 |
| R06 | buudien | rain | ubnd + (12.748, 85.765) | 0.167367 |
| R07 | tambac | day | thcsnq + (-172.524, -110.300) | -1.514875 |
| R08 | tambac | night | thcstp + (155.693, 140.149) | -0.078419 |
| R09 | tambac | rain | thcstp + (-32.917, 241.498) | -1.266108 |
| R10 | chosat | day | dentamky + (-209.460, -129.178) | 1.783035 |
| R11 | chosat | night | market + (124.319, -135.699) | -1.691534 |
| R12 | chosat | rain | market + (79.147, -679.586) | -1.788356 |
| R13 | ga | day | station + (468.310, 58.221) | -2.212611 |
| R14 | ga | night | station + (737.219, 121.976) | 2.221403 |
| R15 | ga | rain | port + (264.093, 520.649) | 0.449096 |
| R16 | lachtray | day | viettiep + (-72.281, 173.066) | 0.764046 |
| R17 | lachtray | night | dinhhk + (51.601, -423.615) | 1.507430 |
| R18 | lachtray | rain | viettiep + (272.141, -213.547) | 0.066634 |
| R19 | chuahang | day | chuahang + (-82.370, -293.053) | -2.981320 |
| R20 | chuahang | night | dinhhk + (-403.629, 11.985) | 2.401133 |
| R21 | chuahang | rain | dinhhk + (-341.629, -234.407) | 0.176407 |
| R22 | nhatho | day | cathedral + (-126.373, 68.845) | 0.148779 |
| R23 | nhatho | night | nhnn + (-345.317, 280.026) | -2.087835 |
| R24 | nhatho | rain | cathedral + (-43.080, -130.629) | -2.612834 |

R01: retries rejected=0, centre=45, min=3, pass=True; final pose and every rejected grid are in the B manifest.

R02: retries rejected=4, centre=1967, min=3, pass=True; final pose and every rejected grid are in the B manifest.

R03: retries rejected=0, centre=98, min=6, pass=True; final pose and every rejected grid are in the B manifest.

## Gallery

Build: 23259576 bytes / 84 files; JPEG=False; warnings=[]. Source columns: A before, B partial PC, C reduced phone; missing slots remain placeholders. The builder rechecks every PNG SHA-256. Limits remain 60 MB / 250 files.

| Viewport | Initial width | Expanded width | Broken images | Errors | Foreign requests | Screenshot bytes | Pass |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 390×844 | 390 | 390 | 0 | 0 | 0 | 2452989 | True |
| 1280×800 | 1280 | 1280 | 0 | 0 | 0 | 2225347 | True |

Screenshots: `gallery_390.png`, `gallery_1280.png` (full page, ≤8 MB each). `gallery_browser.json` contains viewport/image checks and synthetic verdict-copy checks; these are not owner decisions.

## Final regression comparison

Whole-suite totals (latest logs): {"base": {"tests": 1516, "pass": 1485, "fail": 19, "skipped": 12}, "final": {"tests": 1525, "pass": 1494, "fail": 19, "skipped": 12}}.

Final whole suite complete: True. Named new failures: `[]`. Pages named new failures: `[]`. Logs: `tests_base.txt`, `tests_final.txt`, `pages_base.txt`, `pages_final.txt`.

Inherited final failures (by test name):

- 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms
- first page code transfer delta stays under 10 KiB and art references have provenance
- full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- rendered guest reminder waits for its trigger and respects snooze
- resize uses premultiplied alpha and dilation does not grow cutout coverage
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock
- tests/a12_n2_split.test.mjs
- tests/a13_2d.test.mjs
- tests/a16a_facade.test.mjs
- tests/a4_cde_art.test.mjs
- tests/act1_chess_look.test.mjs
- tests/j5_fidelity.test.mjs
- tests/ld_queue_frontage.test.mjs
- tests/ld_queue_server.test.mjs
- tests/ui3_brand.test.mjs

The candidate C4 phone yaw was reverted at the deadline because both separate repair shots failed the grid (minimum 1 m). The final capture source therefore matches the completed whole-suite verification.

Pages inherited failure: `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`. No dependency packages are installed; missing asset/history/package failures are recorded, not bypassed.

`node tools/waterbfs.mjs` output byte-identical to base: True. `tools/diag.mjs` was not run in the box.

## Host handoff (XH0a)

Plan mode has been exercised for host PC/phone; the host path is lazy and never imports the host launcher in box tests. Run with complete assets and the intended graphics flag implementation:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18270 --render pc --label before --flags gfx2=0 --out golden-round1
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18271 --render pc --label new --flags gfx2=1 --clips C4:main:high --out golden-round1
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18272 --render phone --label new --flags gfx2=1 --out golden-round1
node tools/qa/gfx/gallery.mjs --before golden-round1/before-pc/manifest.json --pc golden-round1/new-pc/manifest.json --phone golden-round1/new-phone/manifest.json --round 1 --out golden-gallery --jpeg 85
```

Host clips use 10 s ×30 fps; ffmpeg produces H.264/yuv420p when present, otherwise frames remain with `mp4:null`. Sharp is optional and only used when resolvable. Real GPU, optional encoding and phone LAN checks remain host work.

## Self-critique and still open

C1's PC walk gives a broad square/facade view; its portrait variant intentionally has a wider FOV and keeps the full facade, with substantial empty road foreground. C2's phone view still shows parked bikes at the right edge, but the near black obstruction has been reduced and the grid passes. C3 gives market context along the street rather than a tight building portrait. C4's fog frame still has a side trunk/lamp but the water is central and canopy no longer fills the upper 40%. C5 now has a clear street centre and no near trunk, but its bright glass frontage still occupies a substantial right edge; that composition remains less balanced than the open street views. C6's approved port-road anchor is a distant approach, so port detail is weak. C8's 300 m aerial emphasizes the urban extent rather than facade detail. QA actor/label removal makes these composition references intentionally quieter than gameplay.

The current open gates are listed in the status below; host colour/performance and owner approval are not claimed by this box task.

STATUS: PARTIAL: full 48/18 recapture after late activity-clock correction pending; B exact comparison 17/18; C 2 capture failures
