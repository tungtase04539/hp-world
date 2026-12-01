# XB8a_REPORT — XB8aFUFU (2026-11-07)

STATUS: PARTIAL — capture đã dừng, các cổng chưa đạt: flagOffPixels (T1 17/24 PASS, 7/24 FAIL; T3 chưa chụp), journal sau Start (20 chương trình mới / 61 s trên on_T1), fog-C8 non-blank, độ phủ 223–233/449 (chưa đạt 449), thiếu on/off T3 + base_T3/base2_T3 + on_T0/on_T2M/on_T2.

This follow-up edits QA, tests and documentation only. Production, generated data and budgets remain byte-identical to dispatch. All SwiftShader images are **geometry/composition only**; real-GPU colour/timing review belongs to XB8H. Evidence: `/work/evidence/xb8a/`.

## Baseline and provenance

Dispatch is a single-root snapshot `a56b0f394575b366d8e9c16ed22b53ca3516aaf7`, already containing XB8a and XB8aFU. The earlier report used a clone containing XB8a as its pixel baseline and is not valid pre-XB8a parity evidence; its historical 345 captures/three sessions are not carried into this run. The previous report is preserved as `XB8a_REPORT.before.md` in evidence.

All four file-content preconditions passed before edits: `STATUS: PARTIAL`, `tools/qa/gfx/xb8a_shots.mjs`, `hlodFar` in `js/gfx/lod/horizon_look.js`, and `legacyExtra` in the shaderpin test. Primer, COMMON, OWNER_BINDINGS, CLAUDE and relevant KNOWLEDGE sections were read. Attachment verification: 34/34; requires: 5/5.

Per the base-tree override, `/work/attach/XB8aFUFU-basetar/base.tar` was extracted to `/work/base-pre`. That supplied tree has pre-XB8a `horizon_city.js` and worker, with no look wiring. `dispatch.json`, `pre-tree-diff.json`, `pre-xb8a-horizon.diff` and capture `summary.json.baseline/sourceHashes` record provenance. Assets are shared from `/work/repo`; only lite payloads exist. The attached tree includes only `content/horizon` and `content/cityx`, so the QA server explicitly shares omitted **non-render** content from dispatch, logging each path and SHA. It never replaces a missing render source or either baseline rendering dataset.

## T1 — capture coverage and resumability

PARTIAL at chunk 3: 223/449 captures saved, including all previously missing off_T0/off_T2M/off_T2 matrices (30 each); T3 and remaining on profiles are continuing. The new protocol records each expected identity in `summary.json.coverage` and exact omissions in `missingViews`. The full plan is 449 captures: five on profiles × (30 matrix + one phone), five off profiles × 30 matrix, two off identity profiles × 24 standard views, and four baseline/control boots × 24 standard views.

`--resume` retains individual captures from incomplete boots. Each chunk uses one Chromium/context/active page across tree/profile reloads, with a 35-minute default and a 37.5-minute hard bound; `--summarize` evaluates the entire 449-capture plan across chunks even when capture commands use subsets. Tool, source, seed, frame-count, baseline and viewport hashes must match. Each chunk records session count, elapsed duration and capture count.

Chunk records include two earlier SIGTERM interruptions between boots (31 and 78 saved shots; no OOM event), with recovered end times recorded as detection-time upper bounds. Chunk 3 completed in 2104.265 seconds, one Chromium, 114 new captures; its deadline stopped T3 boot before any journal/capture. Per-shot evidence was retained and resumed with unchanged tool/source hashes.

The only 60-second waits are separate post-Start program journals, once per on profile requiring that gate. Ordinary views poll asset/LOD, HLOD/CITYX publication/handoff, sign atlas and the tool's own fetch/worker/image pending diagnostics. Fire-and-forget worker initialization is not a pending reply. Seed, Date, time, weather and animation epoch are fixed; per-module world random streams are isolated from Three allocations. LOD selection uses controlled monotonic ticks while IO deadlines use native time. RAF is paused, camera/player/projection are restored, actors and floating world labels hidden, and N identical frozen frames are rendered. Decoded pixel SHA of every frame is retained; frame mismatch invalidates settling. Draw counts/timing on this CPU renderer are not performance evidence.

## T2 — flag-off pixel gate

FAIL on T1: 17/24 pass (13 exact; four within annotated control noise), seven exceed measured bounds. Nine baseline controls are nonzero. T3 controls remain in progress. No tolerance is enlarged to absorb failures. Candidate-off is compared against the **supplied pre-XB8a tree**, with an independent base-vs-base control for every T1/T3 standard view. Camera and projection must match exactly; all three captures must settle and all frozen frames must agree. Zero-control views require decoded RGBA equality. Nonzero controls carry an explicit per-view noise floor (changed-pixel count, max channel delta and mean absolute delta); candidate differences must meet all three measured bounds. A missing pre-XB8a baseline is labelled `harness noise` / PARTIAL and cannot pass parity.

Pilot attempts remain separate from final evidence. Pilot1 exposed the omitted shared catalog; pilot2 exposed an observer error counting sign-worker init; pilot3 measured 31 differing pixels at the lake despite identical camera/projection, including remaining actor geometry. The first full attempt additionally exposed floating label visibility; it is retained in `attempt-labels/`. Final protocol sets `labels=0` and hides `labelEntry` sprites immediately before render. These attempts are not merged into final verdicts.

T1: 17/24 PASS (13 exact, four within annotated control noise); seven FAIL. Nine controls have nonzero noise; all poses/projections and frozen frame checks match.

| view | control pixels / max delta / MAE | candidate pixels / max delta / MAE | verdict |
| --- | --- | --- | --- |
| pano_001_h270 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_001_h090 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_007_h090 | 3 / 1 / 0.000005787037 | 0 / 0 / 0.000000 | PASS tolerance |
| pano_014_h180 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_021_h270 | 10 / 1 / 0.00001929012 | 0 / 0 / 0.000000 | PASS tolerance |
| pano_055_h000 | 26 / 40 / 0.001327160 | 29 / 40 / 0.001344522 | FAIL |
| pano_062_h090 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_085_h180 | 2 / 1 / 0.000003858025 | 6 / 1 / 0.00001157407 | FAIL |
| pano_089_h270 | 5 / 1 / 0.000009645062 | 3 / 19 / 0.0001446759 | FAIL |
| pano_092_h000 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_102_h090 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_141_h000 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_150_h090 | 0 / 0 / 0.000000 | 4 / 1 / 0.000007716049 | FAIL |
| pano_190_h180 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| pano_457_h270 | 7 / 1 / 0.00001350309 | 4 / 28 / 0.0002893519 | FAIL |
| pano_071_h180 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| cam_spawn | 1 / 1 / 0.000001929012 | 0 / 0 / 0.000000 | PASS tolerance |
| cam_high_center | 2 / 3 / 0.00001543210 | 68 / 167 / 0.02123457 | FAIL |
| cam_high_lake | 3 / 1 / 0.000005787037 | 0 / 0 / 0.000000 | PASS tolerance |
| cam_street_low | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| game_1 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| game_3 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |
| game_6 | 0 / 0 / 0.000000 | 125 / 144 / 0.02006173 | FAIL |
| game_8 | 0 / 0 / 0.000000 | 0 / 0 / 0.000000 | PASS exact |

## T3 — program key ownership (diagnosis only)

PASS for HLOD allocation diagnosis: T1 on 171 / off 106 (net +65), 93 on-only renderer keys; only three are HLOD-owned, within the unchanged limit 6 at all 30 matrix states. Full state-by-state diff: `program-views.json`. `summary.json.programAllocation` retains every extra renderer key, SHA, material keys, names and warm registration IDs. HLOD look is identified by `horizon-buildings-gfx2-v1` / `horizon-buildings-gfx2-v1-cityx`; legacy HLOD, CITYX, water, sky, gfx2 warm/core and other owners remain explicit.

The combined environment reproduces **18 on / 14 off, 14 on-only keys** when live water/sky/HLOD/CITYX owners and named HLOD warm/terrain keys are included. Those 14 split into HLOD look 2, HLOD legacy terrain 1, CITYX 7, water 2, sky 1, and one shared default Lambert key also used by bridge/port silhouettes. Exact subset: `program-T1-environment.json`; each is also in the complete table below. The two look keys are the expected building variants, not 14 look allocations.

The XB8a allocation gate counts **HLOD-owned extra renderer keys** against unchanged `BUDGET[profile].programsOverBase`; the full on/off totals and all unrelated keys remain diagnostic evidence. It does not charge XB8a for core/post/water/sky warm programs enabled by `gfx2=lod` implying `core`. The separate **zero new programs after Start** gate remains strict and is not weakened or reassigned to HLOD. Exact failures are reported without production edits.

Every on-only T1 key is listed below. A 12-hex SHA256 prefix uniquely identifies the **full renderer cache key**, including all renderer/light/environment defines. Exact strings, full SHAs and unabridged material hooks are in `program-T1.json` and the saved gzip program snapshots; prefixes are checked unique. Shared material names can occur under several renderer variants and are not collapsed. The owner categories total: HLOD look 2, HLOD legacy 1, CITYX 7, water 2, sky 1, gfx2 warm/core 3, other 77. `other` includes core scene/landmark/vegetation/actors and retained programs with no current live material; these are not claimed as HLOD.

| key | owner | in off | in on |
| --- | --- | --- | --- |
| `0c3c785f811d` — default hook\|lechan-warm-rim-v1-1; mesh_0 | other | no | yes |
| `df1f3ed5129c` — fabric_v7b_1024_nightfix2_tranphu_fade2_r13_-3.5_99_100_1_0.7-cityx-safe-sides-v3-cityx-0-0-0-0 | CITYX | no | yes |
| `3a538d517023` — renderer depth; no live material owner | other | no | yes |
| `1791a5637047` — renderer lambert; no live material owner | other | no | yes |
| `0fc43b6a99e5` — cityx-surfaces-v2-cityx-1-0-0-0 | CITYX | no | yes |
| `95c91f329017` — roadnet-v4-lanes-wet-lite-cityx-0-1849-0-0 | CITYX | no | yes |
| `38023ebd0a7d` — roadnet-v4-lanes-wet-lite-cityx-0-0-1849-0 | CITYX | no | yes |
| `d53dc13be076` — cityx-props-v2-cityx-0-0-0-1 | CITYX | no | yes |
| `2279b87daec8` — renderer depth; no live material owner | other | no | yes |
| `be6885bed417` — default hook-cityx-0-0-0-1; cityx_props_1 | CITYX | no | yes |
| `78276350ddde` — renderer depth; no live material owner | other | no | yes |
| `d53cd4f2bc0f` — default hook-cityx-0-0-0-1; cityx_props_4 | CITYX | no | yes |
| `505502bc6985` — default hook; ground, riverbank_beach, lm_bvviettiep_far | other | no | yes |
| `ba95cfbf889a` — landuse-v6-a15-lite-horizon-edge-v1; landuse-v6-a15-lite | other | no | yes |
| `a7fd54293502` — renderer physical; material water | water | no | yes |
| `4b93ffa3f062` — roadnet-v4-lanes-wet-lite | other | no | yes |
| `c45d796be731` — default hook; X0d.dynres.copy; warm x0d.1.dynres.copy | gfx2 warm/core | no | yes |
| `fb0a7e476a87` — default hook; X0d.final.fxaa.lut1; warm x0d.1.X0d.final.fxaa.lut1, x0d.1.lut.upload | gfx2 warm/core | no | yes |
| `cbc78d4a52ef` — default hook; X0d.final.none.lut1; warm x0d.1.X0d.final.none.lut1 | gfx2 warm/core | no | yes |
| `e3fcfac20f34` — horizon-buildings-gfx2-v1; warm horizon-buildings-gfx2-v1 | HLOD look | no | yes |
| `03827da63b4b` — horizon-buildings-gfx2-v1-cityx; warm horizon-buildings-gfx2-v1-cityx | HLOD look | no | yes |
| `6042ff0047e2` — default hook; lqd_median_curb, cb_garden_night_bulbs, mrgm0_-1,-5 | other | no | yes |
| `e853473a032b` — cellglass_w4c | other | no | yes |
| `f910a0a3123f` — default hook; mrgm0_-2,-2, mrgm0_-2,-3 | other | no | yes |
| `78f08086219f` — default hook; riverbank_railpanel, riverbank_ringpanel, bridge_group_balpanel | other | no | yes |
| `98137d0ecdf9` — default hook; opera_sq_stone, lm_viettiep, lm_bvviettiep | other | no | yes |
| `6a9017a048d0` — default hook; cyclos, hd_rubble | other | no | yes |
| `ccc562551e9d` — default hook; unnamed material | other | no | yes |
| `dcf855a3e603` — default hook; lm_bvviettiep, lm_thcsnq, lm_thcstp | other | no | yes |
| `c0d8a15e23b3` — default hook; hedge_leaf, lqd_median_hedge, bs_park_dbp_hedge | other | no | yes |
| `a7d69b823c38` — default hook; unnamed material | other | no | yes |
| `9452b17a687f` — default hook; lm_market, mrgm1_-3,0, mrgm0_-4,-1 | other | no | yes |
| `54ddbbc71a3f` — default hook; unnamed material | other | no | yes |
| `c6ec050706d9` — fabric_v7b_1024_nightfix2_tranphu_fade2_r13_-3.5_99_100_1_0.7 | other | no | yes |
| `a9adc984c378` — default hook; parcel_rail, parcel_rails, lmp_nhahat_cutout | other | no | yes |
| `ada92d36be26` — default hook; char1 | other | no | yes |
| `40a116ae8712` — default hook; lm_glass, lmp_nhahat_glass, lmp_thptnq_glass | other | no | yes |
| `3e2cd28bddc7` — default hook; lm_nhahat_portrait, lmp_nhahat_nh_portrait | other | no | yes |
| `cd8fe660aab9` — default hook; traffic_signal_poles | other | no | yes |
| `5834da7feffe` — default hook; traffic_signal_lamps, night_parks_dots_0, night_parks_edges_0 | other | no | yes |
| `21aab2df5c99` — default hook-e8-edges-path; mrgm0_-1,0, mrgm0_0,0, mrgm0_1,-1 | other | no | yes |
| `082a6bdf2a6d` — default hook-a15f-edges-grass; garden_lawn, mrgm0_3,-3, mrgm0_3,-4 | other | no | yes |
| `afdcdccef504` — hpveg1 | other | no | yes |
| `62e549bc228e` — hpvegimp21 | other | no | yes |
| `6d7ae3609662` — hpvegpit | other | no | yes |
| `37fc762ad8e4` — hp_kit_v3\|none\|true\|false\|veh | other | no | yes |
| `d84f7b71ecc5` — hp_props_v2 | other | no | yes |
| `a81661378b06` — hp_props_v2 | other | no | yes |
| `b094d02e03d7` — default hook; props_flags_house | other | no | yes |
| `9b5fcf7e7a69` — flowerbeds-v3-0-0-1-0-0 | other | no | yes |
| `fa2171b2b25f` — flowerbeds-ground-atlas-v1 | other | no | yes |
| `cdd6fa82625c` — flowerbeds-v3-0-0-1-1-0 | other | no | yes |
| `bf00d99869eb` — flowerbeds-v3-0-1-0-0-0 | other | no | yes |
| `fdb734740340` — flowerbeds-v3-1-0-0-0-0 | other | no | yes |
| `e3261877437d` — default hook; lmp_quanhoa_qh_flat, lmp_quanhoa_qh_flat_near, mrg02_-3,-1 | other | no | yes |
| `f511bd1fdb71` — default hook; hp_humanoid, humanoid | other | no | yes |
| `d08dd752d1de` — default hook; unnamed material | other | no | yes |
| `7903bda744b3` — hp_kit_v3\|none\|false\|false\|veh | other | no | yes |
| `40d30bd35ee0` — npc4_directional_atlas_v2 | other | no | yes |
| `05bf13d04daf` — npc4_rider_atlas_v1 | other | no | yes |
| `a3bc003076fa` — hp_kit_v3\|cpu\|true\|false\|traffic_walk | other | no | yes |
| `3b80bd6eefad` — default hook; unnamed material | other | no | yes |
| `a9faee46e92a` — default hook; lechan_flood_housing, lechan_flood_rim | other | no | yes |
| `67564810eb26` — life-stone-discs | other | no | yes |
| `da7eebe86952` — default hook\|lm-night-v1; opera_displays_night, opera_displays | other | no | yes |
| `418cf304b794` — default hook; HPSky, sky_dome | sky | no | yes |
| `e24f707d753f` — default hook; lechan_flood_lens | other | no | yes |
| `2dca542be075` — hp-world-label-atlas-v1 | other | no | yes |
| `c5d8a73a74b5` — default hook; fountain_water | water | no | yes |
| `2c2c19e26fc2` — default hook; phuong_falling_petals | other | no | yes |
| `9f4c70d14a18` — default hook; phuong_falling_petals | other | no | yes |
| `3e53550f1c0a` — hp-kit-shadow | other | no | yes |
| `a1162020b5f9` — shop-sign-stream-v2 | other | no | yes |
| `188d5f08c1ae` — default hook; props_cables | other | no | yes |
| `2cc5212a3291` — default hook; unnamed material | other | no | yes |
| `9bbf34b1a332` — default hook; lechan_pools, props_lamp_pools, night_lamp_pools | other | no | yes |
| `d82032c4c195` — landuse-v6-a15-lite-horizon-edge-v1 | other | no | yes |
| `dcb399c89983` — horizon-terrain-v1-cityx | HLOD legacy | no | yes |
| `434f30b2c1e8` — default hook; dirt_lot_haly_115 | other | no | yes |
| `98b13233f718` — default hook; night_parks_posts_0 | other | no | yes |
| `bf9d0f83a60a` — default hook; night_parks_wash_0, night_parks_wash_1, night_parks_water | other | no | yes |
| `bff60e089d89` — default hook\|lm-night-v1; lm_stucco_night, lmp_dennghe_brick, lmp_dennghe_stucco | other | no | yes |
| `34d4d0883c94` — default hook\|lm-night-v1; lm_glass_night, lmp_baotang_glass | other | no | yes |
| `d98f07e57a0f` — default hook\|lm-night-v1; lm_cutout_night, lmp_dennghe_atlas, lmp_baotang_cutout | other | no | yes |
| `83e21c97877c` — default hook\|lm-night-v1; lm_museum_zinc_night, lmp_baotang_zinc | other | no | yes |
| `cfba88e22215` — default hook\|lm-night-v1; lm_sign_night, lmp_baotang_sign | other | no | yes |
| `1fe046d84773` — default hook; qh_wood, lmp_quanhoa_qh_wood, lmp_thptnq_nq_louvres | other | no | yes |
| `3fe52bbf8f8b` — default hook; lm_ga_sign, lmp_ga_ga_sign | other | no | yes |
| `4080839d6b67` — default hook; lm_bronze, lmp_lechan_bronze | other | no | yes |
| `b63945f55a5e` — default hook; unnamed material | other | no | yes |
| `e0c3226214fd` — default hook; unnamed material | other | no | yes |
| `ea1a38560bbd` — hp_green_v2128 | other | no | yes |
| `1dbaf2e4bc11` — hp_props_aframe_v1 | other | no | yes |

## T4 — phone tower composition

PASS for the captured T1 composition: crop `on_T1/phone-night-tower-2x.png`, source ROI `[355,397,29,27]` (783 pixels), 522 covered pixels (66.67%), 223 distinct RGB colours. The roof projects at Y130.70 m, world `(2814.10,1331.94)` XZ, 1670.85 m from the eye. The other four profiles remain to be checked. Requested eye `(1500,60,300)`, yaw `-1.5708`, pitch `.05`, vertical FOV 125° (wide portrait composition, yaw unchanged), viewport `390×844`, night 21h. The crop is a 2× nearest-neighbour PNG. A tall HLOD roof vertex must project inside the frame, its projected region is cropped, and an HLOD-hidden ablation must show nonzero covered pixels with non-flat RGB. Coverage establishes visible geometry only; it does not approve colour or window brightness.

## T5 — shader pin provenance

PASS. Building pins originate from the **pre-XB8a base** (`noibo 0325efb1`, fixture provenance). Terrain/core pins are identical to pre-XB8a `0325efb1`: `fadeMaterial` is unchanged; the `horizon_city.js` diff touches look/dispose wiring. Those terrain/core pins were originally measured at dispatch root `4fa5a1fc`, which **already contains XB8a**. This run adds a test-side shader harness against the actual extracted pre-XB8a file and asserts equal vertex/fragment SHAs and cache keys for buildings, terrain and core, each with CITYX off/on. No pin was changed. Core is a dormant branch tested through an in-memory closure; this does not claim runtime rendering.

Evidence: `commands/shader-pre.{json,log}` and `commands/acceptance1.{json,log}`. Standalone shaderpin: 4/4 PASS. Acceptance-1: 46/46 PASS, no fail/skip/TODO.

## T6 — commands and final scope

Acceptance-1 command (nine assigned files + shaderpin):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb8a_flagoff.test.mjs tests/gfx_xb8a_remap.test.mjs tests/gfx_xb8a_look.test.mjs tests/a16b_hlod.test.mjs tests/j10_hlod.test.mjs tests/horizon_policy.test.mjs tests/horizon_city.test.mjs tests/cityx_handoff.test.mjs tests/gfx_warmup.test.mjs tests/gfx_xb8a_shaderpin.test.mjs
node /work/attach/XB8a-in/check_contracts.mjs --root /work/repo --phase requires
node /work/attach/XB8a-in/check_contracts.mjs --root /work/repo --phase provides
node tools/ci_brand_grep.mjs --json
```

`waterbfs`: 5/5 PASS. Root-suite dispatch control: 2761 tests, 2633 PASS, 16 FAIL, 111 SKIP, one TODO, exit 1; named failures preserved in `suite-dispatch-failures.json`. Final sweep and named comparison pending. No generators are changed or rerun for this QA-only follow-up.

## Final status (bổ sung khi nghiệm thu, rev/XB8aFUFU)

Lượt codex dừng (exit 0) trước hạn; số ảnh đã lưu ghi 223/449 trong báo cáo này và 233/449 trong tin nhắn cuối của codex (chênh lệch chưa đối soát; tool `--summarize` là nguồn đúng).

- **Boot đầy đủ**: on_T1, off_T1, off_T0, off_T2M, off_T2, base_T1, base2_T1.
- **missingViews (chưa chụp)**: toàn bộ T3 on/off (night + fog), control base_T3/base2_T3, và ma trận on cho T0, T2M, T2. Hoàn tất bằng `xb8a_shots.mjs --resume` rồi `--summarize` ở lượt QA/host sau; dán danh sách `missingViews` cuối cùng hoặc 449/449 vào báo cáo này.
- **Cổng flag-off T1**: 7 view vượt ngưỡng nhiễu base-vs-base — pano_055, pano_085, pano_089, pano_150, pano_457, cam_high_center, game_6 (game_6: base vs base2 = 0 px, base vs off = 125 px trong khối 8×19; cây tán lá thay vật xám trên đường). Nguyên nhân CHƯA chẩn đoán (xe/prop/LOD race hay khác thật). Không nới dung sai; giữ FAIL cho tới khi giải thích. Shader pin (SHA trùng) chỉ chứng minh parity mức shader.
- **Journal sau Start (on_T1)**: FAIL — 20 chương trình mới trong 61 207 ms.
- **fog-C8 on/off**: heuristic non-blank FAIL (7 màu / std thấp), không đổi giữa các lượt.
- **T3**: cổng đã re-scope sang khoá do HLOD sở hữu (3 khoá, giới hạn 6) theo spec; bảng 93 khoá có owner, 77 khoá nhãn `other` còn thô. Số re-measure 171 on / 106 off (spec: 170 / 107).
- **T4**: toạ độ `(1500,300)` trong spec là vị trí mắt camera, không phải vị trí tháp; tháp được chọn nằm ở XZ (2814,1332), cách mắt ~1670 m. Ảnh crop 2x chỉ ~58×54 px (ROI nguồn 29×27) — chỉ đủ kiểm phủ, không đủ để đánh giá màu; góc nhìn dọc 125° của tư thế điện thoại chưa đối chiếu FOV thật của game, nên là ảnh bố cục rộng.
- **T6**: pha `requires` đã chạy; pha `provides` và brand grep chưa chạy lại cuối cùng; so sánh suite gốc (16 fail kế thừa) do noibo CI đảm nhiệm.

## Handed off

XB8H owns the far night tower tone/brightness (the flat cream appearance reported at `(1500,300)`) with the real-GPU art lens. The stale-response guard after `horizon_city.dispose()` belongs to a later production-owning job; this follow-up does not implement it.

HOST commands (not run in this CPU box):

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality lite
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality full
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/tour.mjs
```

Record physical GPU/driver, profile/tier, asset pin and OLED Care state for XB8H. Discard-raster equivalence alone does not prove independent world surface ownership coverage.
