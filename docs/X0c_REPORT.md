# X0c — Golden scenes, deterministic capture and review gallery

Run date: 2026-11-05. Supplied snapshot: `32b9893` (`base`); the container has no `noibo` ref or historical `1f397967` object. All anchors were located by name in the actual snapshot. No existing game file was edited. The only existing-file change is the append-only X0c section in `KNOWLEDGE.md`.

The renders are software-GL evidence of composition and reproducibility. They do not establish colour fidelity, frame rate, phone performance or owner visual approval. `gfx2` is passed through only; this package does not implement or enable the new look.

## Reproduction and implementation

The requested new-test command on the untouched snapshot failed before implementation:

```text
Could not find 'tests/gfx_golden_scenes.test.mjs, tests/gfx_golden_tools.test.mjs, tests/gfx_gallery.test.mjs, tests/gfx_random_views.test.mjs'
```

The complete command is:
```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_golden_scenes.test.mjs tests/gfx_golden_tools.test.mjs tests/gfx_gallery.test.mjs tests/gfx_random_views.test.mjs
```

All five requested items have implementations; their browser acceptance is partial. The final focused command passes 20/20 tests. Unit coverage includes exact owner conditions, shared spawn validation, a decoded named KTT style, the road target of each bike camera, inert/public hook behavior, the bench list shape, host/box CLI plans, all five RGB/RGBA PNG filters, pixel bounding boxes, frames-only clips, seeded 24-view stratification and gallery input/decision contracts. Tests generate tiny PNGs in memory; no binary fixture is committed.

## Captured scenes

| Scene | Place / anchor | Main | Variant |
|---|---|---|---|
| C1 | Quảng trường Nhà hát lớn / `opera` | 17:20 clear · 2026-10-04 | 21:00 clear · 2026-10-04 |
| C2 | Phố Cầu Đất / `opera` / Phố Cầu Đất | 12:00 clear · 2026-10-04 | 19:30 clear · 2026-10-04 |
| C3 | Phố quanh Chợ Sắt / `market` | 07:00 cloudy · 2026-10-04 | 07:00 drizzle · 2026-10-04 |
| C4 | Hồ và sông Tam Bạc / `lake` / Phố Tam Bạc | 05:45 fog · 2026-10-04 | 18:15 clear · 2026-10-04 |
| C5 | Phố Điện Biên Phủ / `museum` / Phố Điện Biên Phủ | 20:30 showers · 2026-10-04 | 10:00 cloudy · 2026-10-04 · wetness 0.6 |
| C6 | Cảng Hoàng Diệu / `port` / Phố Hoàng Diệu | 17:40 clear · 2026-10-04 | 22:00 clear · 2026-10-04 |
| C7 | Vườn hoa và tượng Lê Chân / `lechan` | 08:30 clear · 2026-06-10 | 08:30 clear · 2026-12-15 |
| C8 | Khu tập thể và toàn cảnh lõi đô thị / `quanhoa` | 15:30 cloudy · 2026-10-04 | 18:00 clear · 2026-10-04 |

C8 selects the broad seven-storey KTT footprint near Quan Hoa (decoded centroid approximately `[-109.2125, 211.325]`, about 230 m from Opera). The identity uses `STYLE.KTT` plus an LM-relative subject hint, not a generated index. Smaller nearer KTT-tagged footprints are individual narrow houses; this block has a clear street frontage.

Camera table: metres; all angles in the source are radians except vertical FOV 62 degrees. Captured rows use absolute world Y from `state.applied.camera`. These are the original run A poses, before the three repairs documented below. Bike setback is 10 horizontal metres at pitch 0.30, target 2.2 m above ground; no bike is spawned.

| Scene | Anchor | Camera | Eye | Target | Composition note |
|---|---|---|---|---|---|
| C1 | opera | walk | -10.700, 3.600, 75.600 | -10.700, 3.600, -24.400 | Sidewalk view north toward the opera facade. |
| C1 | opera | bike | -10.700, 7.293, 75.600 | -10.700, 4.200, 65.600 | Road follow pose across the opera square. |
| C1 | opera | high | 30.000, 67.000, 135.000 | 6.384, 12.370, 37.828 | Opera roof and square in one oblique view. |
| C2 | opera | walk | 22.000, 3.600, 213.000 | 79.287, 3.600, 294.965 | Sidewalk view along the tube-house street. |
| C2 | opera | bike | 20.271, 7.293, 213.804 | 26.000, 4.200, 222.000 | Follow the southeast road tangent past shop fronts. |
| C2 | opera | high | 0.000, 57.000, 200.000 | 57.287, 4.939, 281.965 | Look southeast along the narrow street corridor. |
| C3 | market | walk | -1179.800, 3.600, 150.600 | -1107.262, 3.600, 81.766 | Look along the market-side road toward the southeast. |
| C3 | market | bike | -1175.858, 7.293, 154.458 | -1168.604, 4.200, 147.574 | Follow the road edge beside the market. |
| C3 | market | high | -1250.000, 62.000, 100.000 | -1175.536, 7.370, 166.746 | Include the market roof and its surrounding streets. |
| C4 | lake | walk | -1197.000, 3.600, 330.000 | -1197.000, 3.600, 430.000 | Look south along the waterside street. |
| C4 | lake | bike | -1202.000, 7.293, 330.000 | -1202.000, 4.200, 340.000 | Follow the riverside road toward the lake edge. |
| C4 | lake | high | -1240.000, 72.000, 420.000 | -1149.921, 19.939, 376.575 | Look east across the riverbank toward the lake. |
| C5 | museum | walk | 130.000, 3.600, -450.000 | 229.994, 3.600, -448.920 | Look east along the old shophouse facades. |
| C5 | museum | bike | 130.001, 7.293, -457.108 | 140.000, 4.200, -457.000 | Follow the straight road to show rain and paving. |
| C5 | museum | high | 60.000, 62.000, -520.000 | 146.742, 7.370, -470.243 | Look obliquely along the street beside the museum. |
| C6 | port | walk | 680.000, 3.600, -888.000 | 778.735, 3.600, -903.853 | Follow the port approach eastward. |
| C6 | port | bike | 680.126, 7.293, -883.415 | 690.000, 4.200, -885.000 | Follow the road toward the port anchor. |
| C6 | port | high | 950.000, 77.000, -850.000 | 1022.538, 32.343, -918.834 | Look northeast toward the approved port location. |
| C7 | lechan | walk | -235.000, 3.600, 130.000 | -235.000, 3.600, 230.000 | Face the statue across the garden from its north edge. |
| C7 | lechan | bike | -234.998, 7.293, 120.792 | -225.000, 4.200, 121.000 | Follow the garden street with the statue on the right. |
| C7 | lechan | high | -275.000, 57.000, 65.000 | -236.058, 2.370, 157.106 | Include the statue and the surrounding central garden. |
| C8 | quanhoa | walk | -112.000, 3.600, 190.000 | -97.056, 3.600, 288.877 | Face the nearest visible multi-storey KTT block to Quan Hoa. |
| C8 | quanhoa | bike | -119.735, 7.293, 180.712 | -110.000, 4.200, 183.000 | Follow the street in front of the collective block. |
| C8 | quanhoa | high | -110.000, 302.000, 183.000 | -13.644, 287.908, 209.750 | Look east from 300 m to include core, CITYX ring and horizon. |

## Browser runs and settle gate

The sole reference-harness smoke passed: entered the game, 0 page errors, 0 console errors, 0 same-origin JS/GLB failures. HP ready 125.075 s; world ready 125.323 s; entry 228.741 s; complete smoke 352.3 s. Evidence: `shots/x0c-base-smoke/summary.json` and its two game PNGs.

| Run | Images | Enter / ready (s) | Total (s) | Mean / median s per shot | Settle pass | Settle frames min–max | Settle wall ms min–max |
|---|---:|---|---:|---|---|---|---|
| A | 48 | 324.517 / 413.123 | 3193.755 | 57.926 / 57.368 | 48/48 | 6–7 | 9639–81560 |
| B | 21 | 164.086 / 202.815 | 1320.954 | 40.215 / 39.516 | 21/21 | 6–6 | 15321–33588 |
| C | 16 | 91.199 / 122.353 | 1302.873 | 37.092 / 28.230 | 14/16 | 6–29 | 6807–90014 |

Seconds per shot are a scheduling measurement in this CPU box, not a rendering-performance claim. A is 48 PC images; B is 18 shared PC images plus the first three sampled views. C uses the authorised maximum reduction: C1–C4, walk/high, 16 phone images, plus the 12-frame 320×180 C4/main/high clip. The first three A shots averaged 85.888 s/shot: the recorded A+B+C projection was 188.138 minutes. Reducing C to 24 images still projected about 153.783 minutes, so C was further reduced to 16. A and B were not shortened.

Every invocation boots once. Development attempts are retained separately as `runA_attempt1` through `runA_attempt4`; none is mixed into the accepted A run. They exposed (1) the hidden player in the base ray helper, (2) MSAA still enabled on the PC scene target, (3) a frozen scheduling clock blocking CITYX retirement, and (4) cold rider textures changing memory counts. C3 bike was moved onto the road centre after adding a stricter target check. The retained QA fixes do not edit their product owners.

Preparation warms assets, NPC/rider models, the rain roof mask, CITYX and horizon without drawing the whole world on every loader tick. Settle then requires at least six actual `rendered` events, three unchanged renderer-info samples and empty streaming/transition queues, with a 90 s wall deadline. No timeout is converted to a pass. The sample arrays are retained. PC draw/triangle counts describe the final composer pass, not total scene draw work.

| Run | Failures | Page errors | Asset fallback count | Remaining 404s |
|---|---|---:|---:|---|
| A | [{"file": "C4_main_walk.png", "warnings": ["center blocked"]}, {"file": "C4_variant_walk.png", "warnings": ["center blocked"]}, {"file": "C7_main_bike.png", "warnings": ["center blocked"]}, {"file": "C7_variant_bike.png", "warnings": ["center blocked"]}] | 0 | 158 | assets/n2s/N1_body_male.glb |
| B | [{"file": "R02_main_walk.png", "warnings": ["center blocked"]}] | 0 | 161 | assets/n2s/N1_body_male.glb |
| C | [{"file": "C2_main_walk.png", "warnings": ["not settled"]}, {"file": "C3_main_walk.png", "warnings": ["not settled"]}] | 0 | 0 | none |

Box-only fallback serves a lite asset only when the full path is absent and the identical lite-relative path exists. Counts/examples and every other 404 are recorded in each manifest. Host capture never substitutes assets. Each manifest also records tier, renderer identity, viewport/DPR, flags, tree HEAD and source hashes. A was captured while later gallery/tests and nonvisual API/report refinements were being completed; use its recorded source hashes instead of assuming that every run was made at the final documentation HEAD.

## Determinism and controls

| Shared image | Different pixels | Maximum channel delta | Bounding box |
|---|---:|---:|---|
| C1_main_walk.png | 0 | 0 | null |
| C1_main_bike.png | 0 | 0 | null |
| C1_main_high.png | 142 | 61 | {"x": 170, "y": 334, "width": 20, "height": 21} |
| C1_variant_walk.png | 0 | 0 | null |
| C1_variant_bike.png | 0 | 0 | null |
| C1_variant_high.png | 12 | 105 | {"x": 171, "y": 244, "width": 440, "height": 105} |
| C3_main_walk.png | 154 | 227 | {"x": 536, "y": 180, "width": 16, "height": 16} |
| C3_main_bike.png | 3 | 34 | {"x": 493, "y": 93, "width": 1, "height": 3} |
| C3_main_high.png | 1 | 6 | {"x": 145, "y": 135, "width": 1, "height": 1} |
| C3_variant_walk.png | 0 | 0 | null |
| C3_variant_bike.png | 3 | 15 | {"x": 493, "y": 93, "width": 1, "height": 3} |
| C3_variant_high.png | 1 | 2 | {"x": 145, "y": 135, "width": 1, "height": 1} |
| C5_main_walk.png | 0 | 0 | null |
| C5_main_bike.png | 0 | 0 | null |
| C5_main_high.png | 0 | 0 | null |
| C5_variant_walk.png | 4 | 7 | {"x": 337, "y": 167, "width": 1, "height": 4} |
| C5_variant_bike.png | 0 | 0 | null |
| C5_variant_high.png | 1 | 3 | {"x": 279, "y": 114, "width": 1, "height": 1} |

Shared-image comparison: **9/18 identical; 9 differ; 321 changed pixels in total**. Compare decoded RGBA, without masks, crops or tolerances. Raw result: `runs_det/before-pc/compare.json`.

The scheduling clock advances 1/30 s per animation frame; tree and weather rendering use a canonical scene/condition/camera phase. Holding the whole clock early was rejected because CITYX `pump()` waits for retiring cells (`js/cityx_loader.js:137`), whose fade needs positive dt (`js/cityx_handoff.js:61`). Tree sway reads `performance.now()` at `js/trees.js:2813`; rain/wet-surface time is assigned in `js/weatherfx.js:135`. Cloud drift is already frozen by automation/timefreeze. The existing QA `perfstatic` path keeps accumulated world time static (`js/main.js:83`, `js/main.js:1149`). The required traffic/NPC gate is restored by release.

Wetness/date are condition controls: C5 after-rain must report uniform 0.6 after the original weather update; C7 must select June/December explicitly. C3 uses the boot date and has no wetness pin, so removing those at C3 is a no-op control, not evidence that they are unnecessary for C5/C7. Seeded boot construction cannot be unseeded inside the same session.

| In-session C3/main/walk probe | Different pixels | Bounding box |
|---|---:|---|
| sim-pause | 0 | null |
| wetness | 0 | null |
| date | 0 | null |
| clock | 8899 | {"x": 43, "y": 112, "width": 522, "height": 107} |

## Gate C sample

Seed `20261105`; 24 deterministic samples, eight nearest-spawn regions × day/night/rain. Every eye passes the shared checker, with yaw along the nearest road ±30 degrees. Full data: `random_views.json`; B uses only `random_first3.json`.

| View | Zone | Condition | Anchor + offset (x,z) | Yaw |
|---|---|---|---|---|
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

## Review gallery

Output: `gallery/index.html`, relative render files and `verdict.template.json`. The three columns are “Trước | Mới · PC | Mới · Điện thoại”. B supplies the deliberately partial PC column; C supplies the reduced phone column. Missing slots remain explicit placeholders. The eight cards retain per-scene decisions/notes, guarded storage access and selectable/copyable JSON. The page makes no external request and does not publish or send a decision.

Gallery size: **23,316,402 bytes / 84 files**; JPEG conversion used: False. Warnings: [].

- 390×844: initial scrollWidth 390, expanded scrollWidth 390; broken images 0/0; console/page errors 0; outside requests 0; screenshot 3,081,297 bytes. Decision/copy/storage-disabled checks retained in `gallery_browser.json`.

- 1280×800: initial scrollWidth 1280, expanded scrollWidth 1280; broken images 0/0; console/page errors 0; outside requests 0; screenshot 2,326,061 bytes. Decision/copy/storage-disabled checks retained in `gallery_browser.json`.

Screenshots: `gallery_390.png`, `gallery_1280.png` (full page, each capped at 8 MB). Cards expand independently; all expanded cards are checked for overflow as well. The host JPEG export keeps one file per slot, max 1280 px long edge; full source PNGs stay in the capture runs. Publishing warnings are 60 MB / 250 files.

## Regression gates

Base whole suite: 1,496 tests; 1,464 pass, 20 fail, 12 skip. Base Pages: 31 tests; 27 pass, 1 fail, 3 skip. Logs were started on the untouched supplied snapshot. All named failures below are compared by name, not only counts.

New final whole-suite failures: []

Inherited whole-suite failures:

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

Pages new failures: []
Pages inherited failure: ["deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản"]. The new shipped hook imports only shipped `js/` modules; the Pages test was also run separately because it is outside the root glob.

Water result: byte-identical to base. `tools/diag.mjs` was not run in the box, as instructed. No package was installed, no binary or dependency was committed, no forbidden owner file was edited, and nothing was pushed or deployed.

## Host handoff (XH0a)

Run in the checkout with the intended GFX flag implementation and complete assets. The host launcher lazily acquires the existing GPU lock. All four environment/profile plan combinations were exercised without launching a browser. The actual GPU, optional sharp conversion and ffmpeg encoding remain host execution checks.

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18270 --render pc --label before --flags gfx2=0 --out golden-round1
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18271 --render pc --label new --flags gfx2=1 --clips C4:main:high --out golden-round1
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18272 --render phone --label new --flags gfx2=1 --out golden-round1
node tools/qa/gfx/gallery.mjs --before golden-round1/before-pc/manifest.json --pc golden-round1/new-pc/manifest.json --phone golden-round1/new-phone/manifest.json --round 1 --out golden-gallery --jpeg 85
```

The PC clip uses 10 s × 30 fps and encodes H.264/yuv420p when ffmpeg is on PATH; otherwise its frames-only manifest has `mp4: null`. For all scene/condition orbits, extend `--clips` with each `C1`–`C8` main/variant selection. Host ports 18240–18259 are never used.

## Self-critique and still open

- C1 provides a broad square/facade composition; foreground paving occupies much of the walk image. It is a useful consistent overview, not a facade-detail shot.

- C3 walks along the market-side river street; the market is contextual rather than centred. The bike target is now on the actual road centre.

- C6 respects the approved LM.port/Hoang Dieu location. The base procedural port anchor is elsewhere, so port-specific silhouettes may be weak; this package cannot repair the owner world file.

- C8 walk deliberately shows the near collective frontage; upper floors may be cropped at eye height. Its 300 m view is for core/ring/horizon composition, not facade detail.

- Software-GL colour, phone frame rate, real-device LAN behavior and actual GPU host captures remain outside this foundation proof. No owner verdict is invented.

- C2 walk includes foreground parked vehicles; C5 rain walks have narrow visibility with nearby facade edges. C7 bike clears the immediate canopy after its repair but the statue itself is weakly framed. C8 aerial shows the horizon and distant city; no colour judgement is made.

## Final diagnostics and limits

The frozen raw A/B/C manifests and PNG hashes have not been rewritten or replaced. All 85 stills are nonblank; the failures are centre-ray clearance (four A, one random B) and settling (two C). B's 18 golden images all pass their individual capture gates, but fail the paired pixel-identity gate. `gfx2=1` is still a passthrough with no new look implemented.

### Camera repairs after A

The final JSON repairs C4 walk, C6 walk and C7 bike. The table below uses absolute Y from separate diagnostic captures. The C-session diagnostics used tier 1 at **640×360**, not the portrait phone acceptance viewport. Full A was not recaptured. The gallery marks a changed camera pose rather than implying an exact comparison.

| Pose | Final eye | Final target | Main / variant settle | Main / variant centre hit |
|---|---|---|---|---|
| C4 walk | -1209.000, 3.600, 333.000 | -1209.000, 3.600, 433.000 | True / True | 10 m / 10 m |
| C6 walk | 680.000, 3.600, -892.000 | 778.735, 3.600, -907.853 | True / True | 10 m / 10 m |
| C7 bike | -237.998, 7.293, 120.792 | -228.000, 4.200, 121.000 | False / False | 10 m / 10 m |

C4 moved to the west sidewalk at (-1209,333), clear of the near tree. An earlier B-session candidate at (-1200,333) cleared the ray but lay inside the road, so it was rejected. C6 moved north to (680,-892), about 1.287 m beyond the carriageway edge; its original pose was inside the road despite passing the general spawn checker. C7 bike moved its target 3 m west; a B-session PC probe passed settling and the centre ray, while the two later tier-1 checks passed the ray but timed out. These partial checks do not count as complete camera acceptance.

### Residual pixel sources and actual control evidence

- C1 main high: the diagnostic projects NPC `truc_so` at approximately (185.21,342.87), inside the 142-pixel residual region. The candidate is the far atlas / LOD transition at `js/npc4.js:722`, `js/npc4.js:815`, `js/npc4.js:831`; meshWeight was zero. This locates a plausible actor source, not a completed one-lever causal proof.

- C3 main walk: the 154-pixel circular region overlaps the leaked HUD location; the scene ray saw sky and then the market mesh. `css/lean-hud.css:25`, `:37`, `:44`, `:186` explicitly restore descendant visibility. The reference launcher hides the HUD roots before its body-child rule; the initial runner omitted that step. Commit `4805820` fixes it. The fresh phone probe records `visibleHUD: []` on every checked pose. Original A/B/C stills retain the leak; they are not canvas-only acceptance evidence.

- The other residuals are small (1–12 pixels, see the full table). Their exact sources are not proven. No owner file was edited, no tolerance or mask was added to comparison.

- In-session C3 controls: visual clock removal changes 8,899 pixels; sim gate removal changes 0 while perfstatic/clock remain active. C3 wetness/date removal changes 0 because this condition has neither a wetness pin nor a nondefault date. They are no-op controls. The mandatory sim gate and condition controls are retained; their isolated visual necessity across other scenes is not proved. Boot RNG and perfstatic did not receive independent boot ablations.

### Numeric-clock probe and shop-sign queue

`freeze_probe/results.json` holds a separate phone session after the HUD fix. Freezing numeric time after streaming does not solve every settle: C2 repeats settle in 17/6 frames (56.213/14.820 s), C3 first repeat times out after 90.057 s/30 frames, and the second settles in 6 frames/8.153 s. Each pair is pixel-identical within that session. These are not A/B comparisons. No broad numeric-clock freeze from this experiment was retained.

The recorded instanced mesh changes identify `real_shop_signs_streamed`: `js/shopsign_atlas.js:289` adds instances, `:321` reports pending/resident/required, `:332` pumps on update, and `:364` exposes the API through `world.shopSignAtlas` (`js/world.js:18271`). The final QA hook warms that API without rendering the whole world, and adds pending plus missing required signs to its queue gate. A unit test verifies that stable render counters cannot bypass either kind of pending work; its injected asset controller keeps the test independent of browser workers or asset loading.

Targeted final hook probe: phase `complete`, boot 201.906 s, ready 235.669 s, total 461.009 s; 2 images, failures `[]`.

- C2_main_walk.png: settle True, 7 frames, 46724 ms, centre 14 m, shop queue 0, blank-check std 65.4.

- C3_main_walk.png: settle True, 6 frames, 19454 ms, centre 10 m, shop queue 0, blank-check std 70.6.

- Corrected clip: 12 frames, orbit height 45 m, mp4 `None`; frames under `shop_probe/new-phone/clips/C4_main_high`.

Original C clip: 12 PNGs at 320×180, mp4 null. Inspection exposed a units collision: the old box request used `height:180` for viewport pixels and overrode the 45 m orbit height. `fea16cc` separates `viewport` from orbit parameters; the regression checks both dimensions and orbit height. Raw original frames at 180 m are retained, not relabelled as corrected.

### Regression provenance

The final root sweep was started before the last shop-sign queue test was added; it contains 19 X0c tests. The final focused sweep contains 20 passing tests and covers the final queue/clip changes. Pages was separately rerun on the final shipped hook. A further complete root sweep on that exact last code revision is still open; the name comparison below is for the completed recorded sweep, not an assertion that this extra sweep happened.

- `tests_base.txt`: tests=1496, pass=1464, fail=20, skipped=12, duration_ms=652917.804721.

- `tests_final.txt`: tests=1515, pass=1485, fail=18, skipped=12, duration_ms=479465.344291.

- `pages_base.txt`: tests=31, pass=27, fail=1, skipped=3, duration_ms=32563.986971.

- `pages_final.txt`: tests=31, pass=27, fail=1, skipped=3, duration_ms=31685.616714.

- `tests_focused_final.txt`: tests=20, pass=20, fail=0, skipped=0, duration_ms=7062.837498.

Gallery test verdicts in `gallery_browser.json` are synthetic UI checks, not owner approvals; the published template remains null for all scenes. Full-page screenshots are [390 px](/work/evidence/x0c/gallery_390.png) and [1280 px](/work/evidence/x0c/gallery_1280.png). The static page is [gallery/index.html](/work/evidence/x0c/gallery/index.html). It has not been published.

### Still open before GO

1. Re-run full A and all 18 paired B golden images with the same final code, corrected HUD/cameras and shop-sign warmup. Require 18/18 pixel-identical; remaining actor/overlay/single-pixel sources need controlled proof.

2. Re-run repaired camera conditions and the reduced phone acceptance images, all settled/nonblank with a clear centre. R02 needs a new deterministic sample or a sampler extension that rejects non-building props after rendering; its footprint-valid result is preserved.

3. Complete independent seed/perfstatic and meaningful C5 wetness/C7 date controls; separate sim-gate necessity from overlapping controls. No unsupported lever-necessity claim is made.

4. Verify shop-sign fade visibility under the canonical scene callback phase: `js/shopsign_atlas.js:287` stores the installation time and its shader needs 0.35 seconds to fade in. Queue completion alone does not prove that newly required signs are fully visible. A scoped prewarm phase adjustment or a narrower tree-time wrapper needs separate pixel verification.

5. Complete an exact-final-revision whole-suite sweep. Host GPU captures, actual optional JPEG/MP4 execution and later device/LAN checks remain XH0a work.

The 120-minute checkpoint existed as committed tool work and an uncommitted report draft. This report preserves all failed run evidence; partial fixes are not retroactively applied to earlier captures. Evidence remains below the 220 MB cap; no JSON exceeds 1 MB. Only the allowlisted source/tests/docs and the appended knowledge section are included in Git.

STATUS: PARTIAL: tools, scenes, sampler and gallery implemented; paired determinism and complete final camera/settle acceptance remain open
