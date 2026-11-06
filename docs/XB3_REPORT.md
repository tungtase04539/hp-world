# XB3 — material library / PBR pipeline

Ngày 2026-11-06. Archive root/tag noibo: `bc14770baa32a5fa5f35ed087c26d0994de6638d`. Code kiểm chứng: `68f8645e1239a8b7d189192bb80cc344f93b0ad6`. Bằng chứng: `/work/evidence/xb3/`. Mọi bảng dưới do `/work/evidence/xb3/write_docs.mjs` lấy từ output thô; `/work/evidence/xb3/audit_final.mjs` ghi kiểm hash/import/suite/scope.

Thư viện, công cụ và đầu dò đã có; game không import XB3. Cổng residency toàn thành phố chưa đạt ở T3–T1 và thiết kế còn texture thiếu visual check. Không đổi ngân sách, không giảm tập upper bound, không tự sửa đầu vào thiết kế hay X0a/X0e. Hợp đồng consumer: [XB3_MATERIALS.md](gfx/XB3_MATERIALS.md).

## Đầu vào và preflight

SHA256 `XB3-in/MANIFEST.json` = `83e023f1310367f88110d172ee3756c89bac5f0c5404dadc4c68bb81fef748b3`. Kiểm 48 tệp đầu vào: PASS, mismatch 0; chi tiết `sha_check.json`. Three REVISION 186, required classes/renderer API và addLayerUpdate đều có. X0e required tools/modules có; X0d presence true.

Lệnh tái lập (đều offline):

```text
git tag noibo $(git rev-list --max-parents=0 HEAD)
node tools/gfx/ingest.mjs --run --catalog /work/evidence/xb3/sample_catalog.json --src-root /work/xb3-sources --jobs 2 --out /work/evidence/xb3/ktx2
node tools/gfx/build_materials.mjs --design /work/attach/X0e-in/design --xd6 /work/attach/XB3-in/design/XD6 --out content/gfx
node tools/gfx/material_budget.mjs
node --import ./tests/net/register.mjs --test tests/gfx_xb3_*.test.mjs
node tools/qa/gfx/xb3_probe.mjs --smoke
node tools/qa/gfx/xb3_probe.mjs
node tools/qa/gfx/xb3_probe.mjs --cost
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
```

X0a là split build: REVISION/classes ở three.core.js, renderer/chunks ở three.module.js. Đã đọc handoff X0a, báo cáo X0a/X0aF; dùng Standard r186 với vColor vec4 và lighting/colour chunks hiện hành. Không mang patch Lambert/Phong r160 vào shader mới. addLayerUpdate có sẵn. Các method/chunk được tìm bằng tên, không dựa vào số dòng của spec.

X0e dùng createTextureSystem/load/loadArray/stats; predictFormat/formatTarget/levelBytes/chainBytes/pickVariant từ tex_formats; readDesign từ ingest_adapters. Albedo sRGB RGB + A theo alphaMeaning; nrao tuyến tính = X/Y normal, roughness, AO; +Y normal hướng row ảnh 0. X0e đã bake normalStrength nên shader không nhân token strength lần nữa. Rules/hero/anisotropy/resolution lấy từ tex_rules và budget; manifest mẫu theo rows/maps/full/lite.

X0d có trong base nhưng không được import. Chỉ có callback registerWarm do hook owner cấp. Không import weather/daynight/citygen trong runtime XB3. Environment dùng scene.environment, không material.envMap.

Base suite chạy trong worktree riêng ở noibo và encode mẫu chạy nền trong preflight; base dùng dependency đã cấp, không install. Tập catalogue mẫu kết hợp hai thư mục sample qua tree ngoài repo; encode jobs theo yêu cầu. Không đọc rasters trong builder.

Encode exit 0: 17 mẫu, 64 KTX2 FULL/LITE, jobs 2; progress `{"jobs":2,"done":17,"total":17,"last":"XD5/roof_tole_rusty_a","status":"ok"}`. Raw timing X0e: tổng worker encode 1,789.069 s, median mỗi row 70.084 s, min/max 0.392/242.986 s; tổng worker stages 2,022.532 s. Đây không phải wall time do các worker chồng nhau. Log/cache/manifest/QC trong `ktx2/`; hash PNG processed đã xóa giữ trong `processed_removed.json` để giảm evidence. Không có lỗi encode; không cần vá encoder.

## Test đỏ trước triển khai

Commit test được tạo trước mọi module/build output XB3. Log `tests_red.txt` có các dòng:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/gfx/build_materials.mjs' imported from /work/repo/tests/gfx_xb3_catalog.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/materials/library.js' imported from /work/repo/tests/gfx_xb3_library.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/materials/tokens.js' imported from /work/repo/tests/gfx_xb3_math.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/materials/pool.js' imported from /work/repo/tests/gfx_xb3_pool.test.mjs
```

Smoke trước commit 4: `cb604a6` lúc 2026-11-06T08:42:42+00:00; log `smoke_run.txt`. Smoke cuối cũng PASS.

Các commit code/test đã chốt (các commit bổ sung mask/UV trong pha probe):

```text
4383741 XB3: test thư viện vật liệu (đỏ trên base)
422ad27 XB3: build_materials — lớp XD1/XD5, ướt XD6, bí danh lớp XD2 → materials.json + provenance.json
fe38a3e XB3: tokens/wet/trim thuần + bể mảng texture + bảng tham số lớp
cb604a6 XB3: vật liệu city_pbr (Standard + onBeforeCompile, khoá chương trình cố định, khe chunk) + decal
8f78b7c XB3: ngân sách thường trú theo góc nhìn → material_residency.json
1e743f4 XB3: nguồn tham số BatchedMesh
0fe379b XB3: đầu dò SwiftShader (công cụ QA)
eaffebd XB3: đầu dò SwiftShader kiểm thêm layer mask
0d7cd84 XB3: đầu dò dùng ô atlas thiết kế và UV theo mét
68f8645 XB3: khóa kích thước attribute để giữ bộ chương trình cố định
```

Sau đó mới commit builder, module thuần/pool, shader/decal và smoke; residency, batch feed, probe; cuối cùng tài liệu. Compile smoke log `smoke_run.txt` đạt trước commit shader; commit shader và thời điểm được ghi trong audit.

## Catalogue và provenance

Schema `hp.gfx.materials/1`: 51 token, 438 material, 121 decal/mask/poster, 559 provenance. XD5 giữ đủ material và decal theo thiết kế; mỗi uid có sourceKind ai, model, ledgerTag, promptRef, date, processing và visualTextCheck pass. Referenced unmapped class 0; brandHits 0; free-text key bị cấm 0. Header 46 nguồn, hash đều khớp. RulesHash `84f610271238bf570c9c6b1914073439f872d878b7f09fcbed1bfd1e1ca49a18`.

| Package | cut | glass | ground | metal | open | roof | trim | wall | materials | decal/mask/poster |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| XD2-F10-12 | 12 | 0 | 10 | 1 | 1 | 16 | 4 | 23 | 67 | 1 |
| XD2-f123 | 37 | 0 | 0 | 0 | 0 | 8 | 9 | 35 | 89 | 0 |
| XD2-f456 | 18 | 3 | 4 | 0 | 0 | 9 | 0 | 14 | 48 | 5 |
| xd2-f789 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| XD5 | 8 | 5 | 63 | 17 | 17 | 27 | 8 | 89 | 234 | 115 |

Exclusions tổng 177:

| Package/reason | Rows |
| --- | --- |
| `XD2-F10-12/look_reference_not_texture` | 5 |
| `XD2-F10-12/original_or_rejected` | 34 |
| `XD2-F10-12/BRAND_UID_CONFLICT` | 1 |
| `XD2-f123/original_or_rejected` | 22 |
| `XD2-f123/look_reference_not_texture` | 6 |
| `XD2-f456/look_reference_not_texture` | 7 |
| `xd2-f789/NO_VISUAL_CHECK` | 88 |
| `xd2-f789/look_reference_not_texture` | 14 |

Danh sách đầy đủ từng exclusion cùng reason nằm ở `content/gfx/materials.json#exclusions`; không biến row bị từ chối thành texture được phép. Nhóm thiếu visual check cần DESIGN bổ sung bằng chứng vào input rồi chạy lại X0e/XB3. Với uid botanical bị brandHits bắt, giữ hash tên file và lý do, không đổi uid X0e hay nới scanner trong XB3.

Catalogue header có mọi nguồn dữ liệu đã đọc cùng hash, cả budget/rules/builder/adapter. Hai lượt build có byte-equal cho cả catalogue lẫn provenance; fixture nhỏ cũng rebuild hai lần. Schema/provenance/brand/free-text được test từ file commit, không đọc attach trong test.

| Generated file | SHA256 | Rebuild byte-equal |
| --- | --- | --- |
| `materials.json` | `9274c225946292be52f933b3ccdb181efb52074fd0e8067674d9509b0bb1cfef` | PASS |
| `provenance.json` | `a5f38a6e1732a3228fc9dbb8460a360b4769f3a083338e75c488bf6aebd06a95` | PASS |

### Precedence và danh sách cho DESIGN

XD1 thắng XD5 với cùng khóa; chỉ per-row metal khác token class XD5 được phát metalOverride. Wet XD6 thắng; XD1 chỉ fallback khi không có hàng tương ứng. Tint nhân linear rồi clamp luminance theo XD1/XD5, bỏ ghi chú HSV của XD2-f123. Age chỉ chọn variant/decal bên CPU, không vào shader. Render class dùng từ vựng XD2 và phần mở rộng của task; emit được ghi deferred, không có chương trình phát sáng ở đây.

Per-row metalOverride:

| Id | Value |
| --- | --- |
| `door_steel_panel` | 0.5 |
| `roof_fibrocement_a` | 0 |
| `roof_fibrocement_b` | 0 |

Alias/default cần DESIGN review (53 rows):

| Class/alias | Render class | Token | Lý do |
| --- | --- | --- | --- |
| `alpha_cut` | cut | `open.glass_window` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `atlas` | cut | `open.glass_window` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `brick` | wall | `wall.brick_exposed` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `ceramic` | wall | `wall.ceramic_tile` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `concrete` | wall | `wall.concrete_bare` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `cut` | cut | `open.glass_window` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `cutout` | cut | `open.glass_window` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `decal` | decal | `wall.plaster_paint` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `emissive` | deferred | `prop.sign_panel` | Từ vựng được nhận diện, implementation phát sáng giao XB2/XB4c. |
| `emit` | deferred | `prop.sign_panel` | Từ vựng được nhận diện, implementation phát sáng giao XB2/XB4c. |
| `fabric` | wall | `fabric.canvas_awning` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `facadeCard` | cut | `open.glass_window` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `flat` | open | `prop.sign_panel` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `foliage` | open | `veg.leaf_green` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `glass` | glass | `open.glass_window` | Phân cửa kính và curtain wall theo generic slot. |
| `glass_facade` | glass | `wall.glass_curtain` | Phân cửa kính và curtain wall theo generic slot. |
| `ground` | ground | `ground.concrete_yard` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `ground.iron` | ground | `metal.steel_rust` | XD1 thiếu token gang; chọn thép rỉ cho nắp ga. |
| `lacquer` | wall | `open.wood_shutter_painted` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `masonry` | wall | `wall.brick_exposed` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `matte` | open | `prop.sign_panel` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `metal` | metal | `metal.steel_painted` | Generic metal chưa nêu alloy; dùng token XD1 đã tồn tại. |
| `metal_panel` | metal | `open.aluminium_frame` | Generic metal chưa nêu alloy; dùng token XD1 đã tồn tại. |
| `metal_sheet` | roof | `roof.metal_galv` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `metal.rust` | metal | `roof.metal_rust` | Default X0e là roof rust; material rows refine sang steel rust. |
| `paint` | wall | `wall.plaster_paint` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `paver` | ground | `ground.paver_concrete` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `plaster` | wall | `wall.plaster_paint` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `plastic` | open | `prop.plastic_stool` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `roof` | roof | `roof.clay_tile` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `roof_flat` | roof | `roof.flat_waterproof` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `roof_sheet` | roof | `roof.metal_galv` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `roof_tile` | roof | `roof.clay_tile` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `roof.glazed` | roof | `roof.clay_tile` | XD1 thiếu mái men; lấy clay tile làm token gần nhất. |
| `roofFlat` | roof | `roof.flat_waterproof` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `roofMetal` | roof | `roof.metal_galv` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `roofTile` | roof | `roof.clay_tile` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `sheet_metal` | roof | `roof.metal_galv` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `stone` | wall | `wall.terrazzo_washed` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `stucco` | wall | `wall.stucco_french` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `tile` | wall | `wall.ceramic_tile` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `tile_wall` | wall | `wall.ceramic_tile` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `translucent` | roof | `roof.metal_galv` | Không dựng transmission mới; sheet roof opaque theo family này. |
| `trim` | trim | `wall.mould_trim` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `wall` | wall | `wall.plaster_paint` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `wall_acp` | wall | `open.aluminium_frame` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `wall_paint` | wall | `wall.plaster_paint` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `wall_stone` | wall | `wall.terrazzo_washed` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `wall_tile_glazed` | wall | `wall.ceramic_tile` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `wall.cladding` | wall | `open.aluminium_frame` | Cladding kim loại dùng aluminium frame. |
| `wall.stone` | wall | `wall.terrazzo_washed` | Đá wall dùng terrazzo/washed stone gần nhất. |
| `window_atlas` | cut | `open.glass_window` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |
| `wood` | wall | `open.wood_raw` | Generic alias nhận token XD1 cùng loại; per-row X0e classification/refinement chi tiết hơn. |

Bảng trên là review list, không phải phê duyệt thẩm mỹ mới. Refinement theo id được ghi trực tiếp trong classMap.rows: roof.sheet phân galv/paint/rust, asphalt a/b phân new/old, paver đất nung, stone embankment và wood raw; metal.rust dùng token thép rỉ ở material row. Không có referenced class chưa map.

| Class | Row token | Uids refined |
| --- | --- | --- |
| `door.wood` | `open.wood_raw` | `XD5/door_wood_planks_old` |
| `ground.asphalt` | `ground.asphalt_old` | `XD5/road_asphalt_b`, `XD5/road_asphalt_patched_b` |
| `ground.paver` | `ground.paver_terracotta` | `XD2-F10-12/f10_ground_yard_terracotta`, `XD5/paver_brick_herringbone_a`, `XD5/paver_brick_herringbone_b`, `XD5/paver_terrazzo_tile_a`, `XD5/paver_terrazzo_tile_b` |
| `ground.stone` | `ground.embankment_stone` | `XD5/ke_concrete_revetment_a`, `XD5/ke_concrete_revetment_b`, `XD5/ke_cut_granite_a`, `XD5/ke_cut_granite_b`, `XD5/ke_riprap`, `XD5/ke_rubble_stone_a`, `XD5/ke_rubble_stone_b` |
| `metal.rust` | `metal.steel_rust` | `XD5/metal_corten`, `XD5/metal_rust_heavy`, `XD5/metal_rust_light` |
| `roof.sheet` | `roof.metal_painted` | `XD2-F10-12/f10_roof_ton_painted_blue`, `XD2-F10-12/f10_roof_ton_painted_red`, `XD2-F10-12/f12_kiosk_container_blue`, `XD2-f123/xd2_roof_ton_blue`, `XD2-f123/xd2_roof_ton_red`, `XD5/roof_tole_blue_a`, `XD5/roof_tole_blue_b`, `XD5/roof_tole_red_a`, `XD5/roof_tole_red_b` |
| `roof.sheet` | `roof.metal_rust` | `XD2-F10-12/f10_roof_ton_rusty`, `XD2-F10-12/f12_temp_ton_patchwork`, `XD2-f123/xd2_roof_ton_rust`, `XD2-f456/f4_extension_patchwork`, `XD2-f456/f6_container_rusty`, `XD2-f456/f6_roof_rusty`, `XD2-f456/f6_tole_corrugated_rusty`, `XD5/roof_tole_patchwork`, `XD5/roof_tole_rusty_a`, `XD5/roof_tole_rusty_b` |

Wet mapping XD6→XD1:

| XD6 id | XD1 id |
| --- | --- |
| `asphalt_new` | `ground.asphalt_new` |
| `asphalt_old_patched` | `ground.asphalt_old` |
| `bark` | `veg.bark` |
| `brick_exposed` | `wall.brick_exposed` |
| `ceramic_tile_glazed` | `wall.ceramic_tile` |
| `cloth_actor` | `fabric.laundry` |
| `concrete_bare` | `wall.concrete_bare` |
| `fabric_awning_umbrella` | `fabric.canvas_awning` |
| `foliage_tree` | `veg.leaf_green` |
| `glass_window` | `open.glass_window` |
| `grass` | `ground.grass` |
| `gravel` | `ground.gravel` |
| `metal_painted_shutter` | `open.shutter_rollup` |
| `paver_cement` | `ground.paver_concrete` |
| `paver_terracotta` | `ground.paver_terracotta` |
| `plaster_lime_stucco` | `wall.stucco_french` |
| `plaster_painted` | `wall.plaster_paint` |
| `plastic_stools_crates` | `prop.plastic_stool` |
| `roof_clay_tile` | `roof.clay_tile` |
| `roof_flat_waterproofed` | `roof.flat_waterproof` |
| `roof_metal_new` | `roof.metal_galv` |
| `roof_metal_rusty` | `roof.metal_rust` |
| `rubber_tyre` | `veh.rubber` |
| `soil_bare` | `ground.soil` |
| `stone_kerb_embankment` | `ground.embankment_stone` |
| `terrazzo_washed_stone` | `wall.terrazzo_washed` |
| `vehicle_paint` | `veh.paint` |
| `wood` | `open.wood_raw` |

XD6 chưa map: `road_paint`. XD1 không có XD6 row (23), giữ wetSource xd1: `fabric.tarp_plastic`, `ground.concrete_yard`, `ground.kerb_granite`, `ground.stone_paving`, `metal.chrome`, `metal.stainless`, `metal.steel_painted`, `metal.steel_rust`, `open.aluminium_frame`, `open.wood_shutter_painted`, `prop.concrete_pole`, `prop.container_paint`, `prop.sign_panel`, `prop.wire`, `roof.metal_painted`, `veg.flower_phuong`, `veg.leaf_bang_red`, `veh.glass`, `veh.plastic_black`, `wall.glass_curtain`, `wall.mould_trim`, `water.river_cam`, `water.tambac_lake`.

XD6 porosity/dryTimeMul/puddle giữ làm metadata. Wet shader/JS dùng exposure = w×(1−shelter), mặt đứng ×0.55; albedo nhân mix wet, saturation mix, rough lerp. XD1 fallback dùng porosity trong darkening. T0 chỉ darken albedo. Windward/leeward và tốc độ khô thực tế để XB4. Thiếu hàng XD6 không được lấp bằng hàng gần nghĩa tự đoán.

Các id roughOffset âm: `f4_decal_damp_base`, `f6_decal_oil`, `dec_damp_flood`, `dec_damp_green`, `dec_damp_grime`, `dec_damp_kick`, `dec_damp_mold`, `dec_damp_rising`, `dec_damp_salt`, `dec_damp_splash`, `dec_ground_oil1`, `dec_ground_oil2`, `dec_ground_oil3`, `dec_ground_oil4`, `dec_ground_oil5`, `dec_moss_algae_ground`, `dec_moss_corner`, `dec_moss_cracks`, `dec_moss_dots`, `dec_moss_fern`, `dec_moss_lichen`, `dec_moss_patch`, `dec_moss_roofline`, `dec_streak_algae`. Giá trị -0.3; các decal còn lại 0.1.

XD5 trim palette→kit family theo familyNo:

| Palette | Families |
| --- | --- |
| `all_shopfront` | `civic`, `collective_old`, `f10_suburban`, `f11_estate`, `f12_roadside`, `fr_shop`, `fr_villa`, `highrise_new`, `market`, `tube_90s`, `tube_new`, `tube_old` |
| `civic` | `civic` |
| `collective_housing` | `collective_old` |
| `french_shophouse` | `fr_shop` |
| `french_villa` | `fr_villa` |
| `highrise` | `highrise_new` |
| `market` | `market` |
| `pagoda` | `temple` |
| `tube_house` | `tube_90s`, `tube_new`, `tube_old` |
| `warehouse` | `port_warehouse` |

## Pools, layer table và chương trình

Pool key chỉ mapKind + kích thước sau variant pick; chia sẻ tất cả render classes. nrao cùng kích thước dùng miền slot union RGB/alpha; cả hai colour pools reserve miền đó để cùng layer index. Đây là lựa chọn đơn giản giữ đúng key bắt buộc, nhưng làm allocated bytes cao. Có LRU/refcount, queue/tick, overflow ném lỗi, explicit defaults qua prepare. Bảng RGBA32F có flat slots và các trường wet/tint/mapping; layout chính xác ở API doc.

Opaque/cut dùng vertexColors cố định để XB2 bake canyon AO. Opaque FrontSide; cut DoubleSide; decal FrontSide. Cut có alpha test và alphaToCoverage khi caller xác nhận MSAA T3/T2. T1/T0 dùng opaque cho cut; T0 không tạo nrao/decal. Không có instanceColor, batchingColor, morph, skin. Flat glass/metal lấy PBR từ XD1 token. Không thêm envMap từng material.

Empty chunkHash `25aed105`. Node/GL bộ chương trình:

| Profile | Main keys | Before | After warm | After conditions | New after warm | Delta | programsOverBase |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 7 | 0 | 11 | 11 | 0 | 11 | 12 |
| T2 | 7 | 4 | 11 | 11 | 0 | 7 | 12 |
| T2M | 7 | 4 | 11 | 11 | 0 | 7 | 8 |
| T1 | 4 | 4 | 8 | 8 | 0 | 4 | 6 |
| T0 | 3 | 4 | 7 | 7 | 0 | 3 | 4 |

| Profile | Program keys |
| --- | --- |
| T3 | `gfx2:xb3:v1:opaque:T3:25aed105:plain`, `gfx2:xb3:v1:opaque:T3:25aed105:instanced`, `gfx2:xb3:v1:opaque:T3:25aed105:batched`, `gfx2:xb3:v1:cut:T3:25aed105:plain`, `gfx2:xb3:v1:cut:T3:25aed105:instanced`, `gfx2:xb3:v1:cut:T3:25aed105:batched`, `gfx2:xb3:v1:decal:T3:25aed105:instanced` |
| T2 | `gfx2:xb3:v1:opaque:T2:25aed105:plain`, `gfx2:xb3:v1:opaque:T2:25aed105:instanced`, `gfx2:xb3:v1:opaque:T2:25aed105:batched`, `gfx2:xb3:v1:cut:T2:25aed105:plain`, `gfx2:xb3:v1:cut:T2:25aed105:instanced`, `gfx2:xb3:v1:cut:T2:25aed105:batched`, `gfx2:xb3:v1:decal:T2:25aed105:instanced` |
| T2M | `gfx2:xb3:v1:opaque:T2M:25aed105:plain`, `gfx2:xb3:v1:opaque:T2M:25aed105:instanced`, `gfx2:xb3:v1:opaque:T2M:25aed105:batched`, `gfx2:xb3:v1:cut:T2M:25aed105:plain`, `gfx2:xb3:v1:cut:T2M:25aed105:instanced`, `gfx2:xb3:v1:cut:T2M:25aed105:batched`, `gfx2:xb3:v1:decal:T2M:25aed105:instanced` |
| T1 | `gfx2:xb3:v1:opaque:T1:25aed105:plain`, `gfx2:xb3:v1:opaque:T1:25aed105:instanced`, `gfx2:xb3:v1:opaque:T1:25aed105:batched`, `gfx2:xb3:v1:decal:T1:25aed105:instanced` |
| T0 | `gfx2:xb3:v1:opaque:T0:25aed105:plain`, `gfx2:xb3:v1:opaque:T0:25aed105:instanced`, `gfx2:xb3:v1:opaque:T0:25aed105:batched` |

Checked Standard replace targets: 12, missing 0. `patch_audit_xb3.json` có missing=0; parser không suy được targets xây qua helper, nên node assert trực tiếp trên ShaderLib.standard mới là bằng chứng target coverage.

Cache key thật kết thúc ở chunkHash; hậu tố geometry ở programKeys là chẩn đoán. Ba variant do defines của three. Hash mặc định và chương trình từng profile được kiểm bằng node; replace target là include line và được kiểm trong ShaderLib.standard. Extension freeze tại warm; light_end có reflectedLight, fog thay chunk cùng tên. Warm dùng chính scene/output target, compileAsync rồi một render scissor để khởi tạo uniforms/texture.

Depth cache renderer còn sống sau dispose library: các profile sau dùng lại depth programs từ T3. Delta trong bảng là before→warm của cùng context đúng lượt probe; không suy ra cold-start của renderer mới. Đặc biệt T2M chưa có bằng chứng cold-start nằm trong phần chương trình còn lại của budget. XB3 main keys đã chiếm hơn nửa programsOverBase ở mọi profile; XB4/XH1 phải đo baseline game thật và phân phần còn lại.

Render policy đã commit; constants provisional để XB10 chốt:

| Field | Value | Source |
| --- | --- | --- |
| `cutAlphaTest` | `0.5` | `XD2-f123/data/materials.json#classes.cut` |
| `detail` | `{"classes":["wall.plaster","wall.stucco","wall.concrete","ground.concrete","ground.asphalt","ground.soil"],"fadeM":[2,10],"frequency":4,"strength":0.35}` | `XB3 provisional` |
| `flatMetal` | `{"metal":0.7,"rough":0.35}` | `XD2-f123/data/materials.json#classes.metal` |
| `glassEnv` | `0.6` | `XD2-f123/data/materials.json#classes.glass` |
| `sides` | `{"cut":"DoubleSide","decal":"FrontSide","opaque":"FrontSide"}` | `XB3 provisional` |
| `t1NearM` | `25` | `XD5/SPEC.md#8` |
| `uploadSlice` | `{"T0":1,"T1":1,"T2":2,"T2M":1,"T3":2}` | `XB3 provisional` |

Fixed residency pool capacities và allocated bytes (layer table đã cộng; actual transcoded format theo hai caps):

| Profile | Pool | Demand | Cap | Mips | Desktop format | Phone format | Desktop bytes | Phone bytes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | `albedo:1024x1024` | 252 | 252 | 11 | BC7 | ETC2_RGB | 352,367,040 | 176,202,912 |
| T3 | `albedo:1024x576` | 7 | 8 | 11 | BC7 | ETC2_RGB | 6,300,160 | 3,153,856 |
| T3 | `albedo:2048x1152` | 1 | 4 | 12 | BC7 | ETC2_RGB | 12,590,528 | 6,298,784 |
| T3 | `albedo:2048x2048` | 53 | 56 | 12 | BC7 | ETC2_RGB | 313,189,888 | 156,601,792 |
| T3 | `albedoA:1024x1024` | 252 | 252 | 11 | BC7 | ETC2_RGBA | 352,367,040 | 352,367,040 |
| T3 | `albedoA:2048x2048` | 53 | 56 | 12 | BC7 | ETC2_RGBA | 313,189,888 | 313,189,888 |
| T3 | `decal:1024x1024` | 38 | 40 | 11 | BC7 | ETC2_RGBA | 55,936,768 | 55,936,768 |
| T3 | `decal:1024x576` | 10 | 12 | 11 | BC7 | ETC2_RGBA | 9,446,976 | 9,446,976 |
| T3 | `decal:576x1024` | 26 | 28 | 11 | BC7 | ETC2_RGBA | 22,034,240 | 22,034,240 |
| T3 | `mask:512x288` | 2 | 4 | 10 | BC7 | ETC2_RGB | 787,008 | 393,504 |
| T3 | `mask:512x512` | 15 | 16 | 10 | BC7 | ETC2_RGB | 5,592,832 | 2,796,416 |
| T3 | `nrao:1024x1024` | 252 | 252 | 11 | BC7 | ASTC_4x4 | 352,328,256 | 352,328,256 |
| T3 | `nrao:1024x576` | 7 | 8 | 11 | BC7 | ASTC_4x4 | 6,292,608 | 6,292,608 |
| T3 | `nrao:2048x1152` | 1 | 4 | 12 | BC7 | ASTC_4x4 | 12,583,488 | 12,583,488 |
| T3 | `nrao:2048x2048` | 53 | 56 | 12 | BC7 | ASTC_4x4 | 313,176,192 | 313,176,192 |
| T2 | `albedo:1024x1024` | 284 | 256 | 11 | BC7 | ETC2_RGB | 357,960,064 | 178,999,680 |
| T2 | `albedo:1024x576` | 8 | 8 | 11 | BC7 | ETC2_RGB | 6,300,160 | 3,153,856 |
| T2 | `albedoA:1024x1024` | 284 | 256 | 11 | BC7 | ETC2_RGBA | 357,960,064 | 357,960,064 |
| T2 | `decal:1024x1024` | 38 | 40 | 11 | BC7 | ETC2_RGBA | 55,936,768 | 55,936,768 |
| T2 | `decal:1024x576` | 10 | 12 | 11 | BC7 | ETC2_RGBA | 9,446,976 | 9,446,976 |
| T2 | `decal:576x1024` | 26 | 28 | 11 | BC7 | ETC2_RGBA | 22,034,240 | 22,034,240 |
| T2 | `mask:512x288` | 2 | 4 | 10 | BC7 | ETC2_RGB | 787,008 | 393,504 |
| T2 | `mask:512x512` | 15 | 16 | 10 | BC7 | ETC2_RGB | 5,592,832 | 2,796,416 |
| T2 | `nrao:1024x1024` | 284 | 256 | 11 | BC7 | ASTC_4x4 | 357,920,768 | 357,920,768 |
| T2 | `nrao:1024x576` | 8 | 8 | 11 | BC7 | ASTC_4x4 | 6,292,608 | 6,292,608 |
| T2M | `albedo:1024x1024` | 53 | 56 | 11 | BC7 | ETC2_RGB | 78,308,864 | 39,161,280 |
| T2M | `albedo:1024x576` | 1 | 4 | 11 | BC7 | ETC2_RGB | 3,153,344 | 1,580,192 |
| T2M | `albedo:512x288` | 7 | 8 | 10 | BC7 | ETC2_RGB | 1,581,568 | 794,560 |
| T2M | `albedo:512x512` | 230 | 232 | 10 | BC7 | ETC2_RGB | 81,132,288 | 40,584,256 |
| T2M | `albedoA:1024x1024` | 53 | 56 | 11 | BC7 | ETC2_RGBA | 78,308,864 | 78,308,864 |
| T2M | `albedoA:512x512` | 230 | 232 | 10 | BC7 | ETC2_RGBA | 81,132,288 | 81,132,288 |
| T2M | `decal:288x512` | 26 | 28 | 10 | BC7 | ETC2_RGBA | 5,519,168 | 5,519,168 |
| T2M | `decal:512x288` | 10 | 12 | 10 | BC7 | ETC2_RGBA | 2,369,088 | 2,369,088 |
| T2M | `decal:512x512` | 38 | 40 | 10 | BC7 | ETC2_RGBA | 13,993,728 | 13,993,728 |
| T2M | `mask:256x144` | 2 | 4 | 9 | BC7 | ETC2_RGB | 197,184 | 98,592 |
| T2M | `mask:256x256` | 15 | 16 | 9 | BC7 | ETC2_RGB | 1,398,528 | 699,264 |
| T2M | `nrao:1024x1024` | 53 | 56 | 11 | BC7 | ASTC_4x4 | 78,295,168 | 78,295,168 |
| T2M | `nrao:1024x576` | 1 | 4 | 11 | BC7 | ASTC_4x4 | 3,146,304 | 3,146,304 |
| T2M | `nrao:512x288` | 7 | 8 | 10 | BC7 | ASTC_4x4 | 1,574,016 | 1,574,016 |
| T2M | `nrao:512x512` | 230 | 232 | 10 | BC7 | ASTC_4x4 | 81,096,064 | 81,096,064 |
| T1 | `albedo:256x144` | 8 | 8 | 9 | BC7 | ETC2_RGB | 401,920 | 204,736 |
| T1 | `albedo:256x256` | 98 | 100 | 9 | BC7 | ETC2_RGB | 8,760,128 | 4,389,728 |
| T1 | `albedo:512x512` | 162 | 164 | 10 | BC7 | ETC2_RGB | 57,354,048 | 28,690,784 |
| T1 | `albedoA:256x256` | 98 | 100 | 9 | BC7 | ETC2_RGBA | 8,760,128 | 8,760,128 |
| T1 | `albedoA:512x512` | 162 | 164 | 10 | BC7 | ETC2_RGBA | 57,354,048 | 57,354,048 |
| T1 | `decal:144x256` | 10 | 12 | 9 | BC7 | ETC2_RGBA | 599,616 | 599,616 |
| T1 | `decal:256x144` | 10 | 12 | 9 | BC7 | ETC2_RGBA | 599,616 | 599,616 |
| T1 | `decal:256x256` | 31 | 32 | 9 | BC7 | ETC2_RGBA | 2,807,680 | 2,807,680 |
| T1 | `mask:256x144` | 2 | 4 | 9 | BC7 | ETC2_RGB | 197,184 | 98,592 |
| T1 | `mask:256x256` | 15 | 16 | 9 | BC7 | ETC2_RGB | 1,398,528 | 699,264 |
| T1 | `nrao:256x144` | 8 | 8 | 9 | BC7 | ASTC_4x4 | 394,368 | 394,368 |
| T1 | `nrao:256x256` | 98 | 100 | 9 | BC7 | ASTC_4x4 | 8,740,800 | 8,740,800 |
| T1 | `nrao:512x512` | 162 | 164 | 10 | BC7 | ASTC_4x4 | 57,326,528 | 57,326,528 |
| T0 | `albedo:256x256` | 45 | 60 | 9 | BC7 | ETC2_RGB | 5,258,688 | 2,636,448 |

QA dùng capacity override nhỏ, không cấp các pool full-city quá lớn trong software renderer. Sau drain:

| Profile | GPU allocated bytes | CPU backing | CPU layer table | X0b HUD gap | Byte check |
| --- | --- | --- | --- | --- | --- |
| T3 | 171,220,080 | 114,208,848 | 37,888 | 14,243,744 | PASS |
| T2 | 74,737,360 | 49,896,080 | 24,320 | 6,204,608 | PASS |
| T2M | 42,835,056 | 28,553,296 | 37,888 | 3,561,376 | PASS |
| T1 | 14,081,136 | 9,236,560 | 37,888 | 1,202,080 | PASS |
| T0 | 1,676,368 | 1,660,752 | 15,488 | 0 | PASS |

Chi tiết từng pool QA:

| Profile | Pool QA | Target | Cap | Used | Allocated bytes | CPU backing | CPU table | HUD gap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | `albedoA:1024x1024` | BC7 | 12 | 4 | 16,785,600 | 16,777,536 | 8,064 | 0 |
| T3 | `nrao:1024x1024` | BC7 | 12 | 10 | 16,777,536 | 0 | 0 | 4,194,624 |
| T3 | `albedo:1024x1024` | BC7 | 12 | 6 | 16,785,600 | 16,777,536 | 8,064 | 0 |
| T3 | `albedo:2048x2048` | BC7 | 7 | 4 | 39,154,448 | 39,147,024 | 7,424 | 0 |
| T3 | `nrao:2048x2048` | BC7 | 7 | 5 | 39,147,024 | 0 | 0 | 9,786,896 |
| T3 | `albedoA:2048x2048` | BC7 | 7 | 1 | 39,154,448 | 39,147,024 | 7,424 | 0 |
| T3 | `decal:576x1024` | BC7 | 3 | 1 | 2,366,640 | 2,359,728 | 6,912 | 0 |
| T3 | `mask:512x512` | BC7 | 3 | 1 | 1,048,656 | 0 | 0 | 262,224 |
| T2 | `albedoA:1024x1024` | BC7 | 17 | 5 | 23,776,880 | 23,768,176 | 8,704 | 0 |
| T2 | `nrao:1024x1024` | BC7 | 17 | 15 | 23,768,176 | 0 | 0 | 5,942,384 |
| T2 | `albedo:1024x1024` | BC7 | 17 | 10 | 23,776,880 | 23,768,176 | 8,704 | 0 |
| T2 | `decal:576x1024` | BC7 | 3 | 1 | 2,366,640 | 2,359,728 | 6,912 | 0 |
| T2 | `mask:512x512` | BC7 | 3 | 1 | 1,048,656 | 0 | 0 | 262,224 |
| T2M | `albedoA:512x512` | BC7 | 12 | 4 | 4,202,688 | 4,194,624 | 8,064 | 0 |
| T2M | `nrao:512x512` | BC7 | 12 | 10 | 4,194,624 | 0 | 0 | 1,048,896 |
| T2M | `albedo:512x512` | BC7 | 12 | 6 | 4,202,688 | 4,194,624 | 8,064 | 0 |
| T2M | `albedo:1024x1024` | BC7 | 7 | 4 | 9,794,320 | 9,786,896 | 7,424 | 0 |
| T2M | `nrao:1024x1024` | BC7 | 7 | 5 | 9,786,896 | 0 | 0 | 2,446,864 |
| T2M | `albedoA:1024x1024` | BC7 | 7 | 1 | 9,794,320 | 9,786,896 | 7,424 | 0 |
| T2M | `decal:288x512` | BC7 | 3 | 1 | 597,168 | 590,256 | 6,912 | 0 |
| T2M | `mask:256x256` | BC7 | 3 | 1 | 262,224 | 0 | 0 | 65,616 |
| T1 | `albedoA:256x256` | BC7 | 8 | 4 | 706,816 | 699,264 | 7,552 | 0 |
| T1 | `nrao:256x256` | BC7 | 8 | 6 | 699,264 | 0 | 0 | 174,976 |
| T1 | `albedo:256x256` | BC7 | 8 | 2 | 706,816 | 699,264 | 7,552 | 0 |
| T1 | `albedo:512x512` | BC7 | 11 | 8 | 3,853,008 | 3,845,072 | 7,936 | 0 |
| T1 | `nrao:512x512` | BC7 | 11 | 9 | 3,845,072 | 0 | 0 | 961,488 |
| T1 | `albedoA:512x512` | BC7 | 11 | 1 | 3,853,008 | 3,845,072 | 7,936 | 0 |
| T1 | `decal:144x256` | BC7 | 3 | 1 | 154,800 | 147,888 | 6,912 | 0 |
| T1 | `mask:256x256` | BC7 | 3 | 1 | 262,224 | 0 | 0 | 65,616 |
| T0 | `albedoA:256x256` | BC7 | 7 | 5 | 619,280 | 611,856 | 7,424 | 0 |
| T0 | `albedo:256x256` | BC7 | 12 | 10 | 1,056,960 | 1,048,896 | 8,064 | 0 |

Không sửa X0b/stats.js. textureBytes đúng với fallback/bảng/CPU-backed compressed; với no-copy compressed nó chỉ đếm mip0×depth. X0b cần tính mip chain từ kích thước/format/capacity khi không có pixels CPU, hoặc nhận metadata allocation của texture. cpuBytes ở bảng là backing giữ lại sau drain; tableCpuBytes riêng và source queue tạm không tính vào backing.

### Traps và workaround đã kiểm

- r186 copyTextureToTexture không đưa CompressedArrayTexture vào isDst3D; XB3 thêm cờ isDataArrayTexture trên texture của mình, nhánh upload vẫn xét compressed trước.
- r186 copy convert dst.format thiếu colorSpace, làm compressed sRGB subimage bị GL từ chối. Các attempt lỗi được giữ. Colour/decal dùng CPU-backed addLayerUpdate fallback được task cho phép; nrao/mask dùng no-copy. Nếu copy lỗi sau khi đã bỏ source layer cũ, ném lỗi thay vì reset pool làm mất dữ liệu đang sống.
- Dùng render target offscreen khác để warm đổi output-colour-space, nhân đôi chương trình. Warm hiện dùng target của caller và scene thật; không đổi per-material envMap.
- Hai BatchedMesh chia sẻ Standard material cần refresh custom uniforms khi feed texture đổi. onBeforeRender reset active program binding chỉ ở lần đổi texture, giữ cùng material/cache key.
- X0e test isolation cũ cấm literal relative import của textures/tex_formats trong mọi module mới. Test cũ được giữ nguyên; XB3 dùng URL module, lazy-load textures khi có manifest, và ghi rõ workaround. Lỗi mới ở lượt suite đầu đã được loại; không đổi test để cho qua.
- Colour RGBA bật USE_COLOR_ALPHA của three; prepare từ chối nó và mọi custom attribute sai itemSize trước khi consumer render. Test âm tính giữ RGB canyon AO hiện có.
- Renderer depth-cache sống lâu hơn library; không dùng các delta sau T3 làm cold-start/performance claim.

## Worst-case residency

XB1 typing đọc 44056 core buildings; 39 standard views và 8 golden anchors thực từ base hiện tại. Catalogue hash trong residency `9274c225946292be52f933b3ccdb181efb52074fd0e8067674d9509b0bb1cfef`. Tool exit 2. Chọn buildings theo kitLodRadiusM[0] của budget; không dùng radius nhỏ hơn. Các familyClass sets đều có dữ liệu: `civic`=8, `collective_old`=8, `f10_suburban`=10, `f11_estate`=15, `f12_roadside`=15, `fr_shop`=4, `fr_villa`=6, `highrise_new`=9, `market`=7, `port_warehouse`=9, `temple`=10, `tube_90s`=6, `tube_new`=6, `tube_old`=6.

Tập ground gồm mọi biến thể asphalt/paver/kerb/manhole và street ground classes; T0 chỉ tập này. Tầng cao dùng mọi texture XD2 của family hiện diện, XD5 trims liên quan palette/familyNo, mọi variant của class mà generic slot map tới, facade decals và masks. T1 bỏ poster; T0 bỏ decal/mask. Kit dialect generic part.m và explicit materials đều được đọc; F7–9 thiếu visual proof vẫn được tính các lớp XD5 của kit nhưng chưa thể tính raster XD2 bị từ chối. Bound này áp trên catalogue đã được phép, sẽ cần đo lại khi DESIGN bổ sung các raster đó.

Capacity lấy maximum layer demand từng pool qua mọi view/anchor, rồi thử headroom trong range của task, làm tròn bội số và cap theo guaranteed array limit. Đây là một fixed set an toàn qua các view, có thể cao hơn một view đơn lẻ. Không cộng bytes các layer đang dùng rồi bỏ qua phần array trống. Toàn bộ byte gồm mip/capacity, nrao twins, decal/mask, fallback floor và bảng. Command ghi file ngay cả khi trả exit không đạt. Overflow là lỗi riêng, không gọi capacity đã cap là đủ demand.

| Profile | Caps | Worst view | View bytes | Fixed allocated bytes | Budget bytes | Over bytes | Headroom | Gate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | desktop | street_extra_3 | 2,128,182,912 | 2,128,182,912 | 402,653,184 | 1,725,529,728 | 1 | FAIL |
| T3 | phone | street_extra_3 | 1,782,802,720 | 1,782,802,720 | 402,653,184 | 1,380,149,536 | 1 | FAIL |
| T2 | desktop | street_extra_3 | 1,180,231,488 | 1,180,231,488 | 268,435,456 | 911,796,032 | 1 | FAIL |
| T2 | phone | street_extra_3 | 994,934,880 | 994,934,880 | 268,435,456 | 726,499,424 | 1 | FAIL |
| T2M | desktop | pano_014_h180 | 476,250,624 | 511,206,464 | 100,663,296 | 410,543,168 | 1 | FAIL |
| T2M | phone | pano_014_h180 | 398,989,504 | 428,352,832 | 100,663,296 | 327,689,536 | 1 | FAIL |
| T1 | desktop | pano_014_h180 | 204,344,448 | 204,694,592 | 50,331,648 | 154,362,944 | 1 | FAIL |
| T1 | phone | pano_014_h180 | 170,315,744 | 170,665,888 | 50,331,648 | 120,334,240 | 1 | FAIL |
| T0 | desktop | C1 | 5,258,688 | 5,258,688 | 16,777,216 | 0 | 1.25 | PASS |
| T0 | phone | C1 | 2,636,448 | 2,636,448 | 16,777,216 | 0 | 1.25 | PASS |

Layer overflow riêng:

| Profile | Caps | Pool | Demand | Capped capacity |
| --- | --- | --- | --- | --- |
| T2 | desktop | `albedo:1024x1024` | 284 | 256 |
| T2 | desktop | `albedoA:1024x1024` | 284 | 256 |
| T2 | desktop | `nrao:1024x1024` | 284 | 256 |
| T2 | phone | `albedo:1024x1024` | 284 | 256 |
| T2 | phone | `albedoA:1024x1024` | 284 | 256 |
| T2 | phone | `nrao:1024x1024` | 284 | 256 |

| Profile | Caps | Extra mip levels đề xuất | Bytes sau giảm mip | Layer gate |
| --- | --- | --- | --- | --- |
| T3 | desktop | 2 | 133,185,152 | Không overflow layer |
| T3 | phone | 2 | 111,593,760 | Không overflow layer |
| T2 | desktop | 2 | 73,901,888 | Còn overflow: albedo:1024x1024=284, albedoA:1024x1024=284, nrao:1024x1024=284 |
| T2 | phone | 1 | 248,840,288 | Còn overflow: albedo:1024x1024=284, albedoA:1024x1024=284, nrao:1024x1024=284 |
| T2M | desktop | 2 | 32,117,824 | Không overflow layer |
| T2M | phone | 2 | 26,934,592 | Không overflow layer |
| T1 | desktop | 2 | 12,940,352 | Không overflow layer |
| T1 | phone | 1 | 42,780,576 | Không overflow layer |

Các mip reduction ở bảng trên chỉ là phép tính “what would fit”; chưa áp vào rules, profile hay runtime và chưa được chấp nhận về look. Với T2, giảm mip vẫn không giải quyết layer overflow, nên đó chỉ là fit byte có điều kiện, không phải cấu hình khả dụng. Claude/DESIGN/XB10 phải chốt chiến lược; XB3 không tăng budget hoặc lén giảm family/texture trong view.

| Profile | Material instances/cell upper bound | Kits callsTotal share | Kits callsMain reference | XB3 main keys | programsOverBase | Hơn nửa program budget |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 13 | 227.5 | 133 | 7 | 12 | FLAG |
| T2 | 9 | 175 | 112 | 7 | 12 | FLAG |
| T2M | 13 | 91 | 63 | 7 | 8 | FLAG |
| T1 | 8 | 63 | 49 | 4 | 6 | FLAG |
| T0 | 1 | — | — | 3 | 4 | FLAG |

Con số instance/cell là số pool/kind có thể dùng trong cell `300 m`, không phải tổng draw calls của view hay kết quả đo performance. T0 không có kits share trong budget; không tự tạo một share.

## SwiftShader probe

Một Chromium, service worker block, camera/street nhỏ với toàn bộ sample texture, PMREM gradient sky, lighting/shadow theo profile. Có tint, hai UV offset, mái dốc có UV mét, metal masks, opaque cut fallback, trim strip có U mét, flat bollards InstancedMesh, streak decal, canopy/shelter và batch walls. Ô xd2_fs_doors dùng grid 2×2 đúng index XD2; không suy lưới từ hình. Bốn ô theo thứ tự: high sun dry, high sun wet, low sun dry, low sun wet. Không vẽ chữ trong PNG.

Kết quả PASS: page errors 0, shader/GL errors 0, program mới sau warm 0. Samples encoded 17; uid ngoài sample chưa kiểm 542 (đầy đủ trong probe.json). Readback layer max error 1.105/255; token typ max error 0/255. Abort quan sát 36, tất cả có server delivery true.

| Profile | Layers checked | Token classes | Tangent max delta | Batch max delta | Stats |
| --- | --- | --- | --- | --- | --- |
| T3 | 17 | 31 | 0 | 0 | PASS |
| T2 | 17 | 31 | 0 | 0 | PASS |
| T2M | 17 | 31 | 0 | 0 | PASS |
| T1 | 17 | 31 | 0 | 0 | PASS |
| T0 | 15 | 31 | 0 | 0 | PASS |

Raw requestfailed vẫn được giữ: đây là ERR_ABORTED của request mà server đã giao và texture đã decode/readback được; không đổi chúng thành “không có request lỗi”. Mọi HTTP lỗi khác đều fail runner. Artifact POST được nhận và ghi xong trước response. Transport gate yêu cầu các abort có delivery; layer gate riêng so GPU readback với decode của cùng KTX2.

| Profile | Contact | Pool sheet |
| --- | --- | --- |
| T3 | `/work/evidence/xb3/contact-t3.png` | `/work/evidence/xb3/pools-t3.png` |
| T2 | `/work/evidence/xb3/contact-t2.png` | — |
| T2M | `/work/evidence/xb3/contact-t2m.png` | — |
| T1 | `/work/evidence/xb3/contact-t1.png` | `/work/evidence/xb3/pools-t1.png` |
| T0 | `/work/evidence/xb3/contact-t0.png` | — |

Raw `probe.json`, `probe_console.txt`; failed attempts `probe_attempt1.json`/`probe_attempt2.json` giữ nguyên. Các ảnh T3/T1/T0 và pool sheet đã được xem trực tiếp.

Token fallback được kiểm theo từng class có raster; layer check bao gồm mask tuyến tính ở profile có mask. Normal symmetry kiểm các tường ±X/±Z và ground với slope constant, T0 ghi rõ không áp normal. BatchedMesh so với ba Mesh riêng, cùng tints/layers/UV; đọc đúng getIndirectIndex(gl_DrawID), kể cả fallback uniform của three. Đầu dò byte dùng target thực tế, capacity, mip và bảng; không dùng công thức bpp trung bình. __hp.gfx object/sentinel được giữ.

Cost mode PASS, mọi kind×variant chạy; `software-not-measured`, không có GPU timing numbers. Reference `js/citygen.js#fabricMaterial` để `XH1-in-game`: factory starts game facade atlas worker and depends on game attributes. Log `cost.json`.

SwiftShader chứng minh composition/compile/feed/readback trong harness này; không chứng minh màu vật lý, look trong game, FPS, draw-call cost hay thời gian GPU thật. Contact có thể nhìn ít chênh hơn số pixel khác; condition_diffs.json giữ phép so raw để xác nhận wet và góc mặt trời đã đổi kết quả.

## Bộ test, water và phạm vi diff

Test XB3: 16 tests, 16 pass, 0 fail, 1,189.576 ms (dưới trần suite mới). So sánh root suite cùng loader, test-concurrency=1, theo tên:

| Suite | Tests | Pass | Fail | Skip | TODO | Exit |
| --- | --- | --- | --- | --- | --- | --- |
| base | 2182 | 2067 | 9 | 105 | 1 | 1 |
| final | 2198 | 2083 | 9 | 105 | 1 | 1 |

New failure names 0. `suite_comparison.json` giữ cả tên fail và counts, không chỉ so exit code. waterbfs base 5 reachable, exit 0; final 5 reachable, exit 0.

| Tên fail có sẵn | Base | Final |
| --- | --- | --- |
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | FAIL | FAIL |
| all shipped VI/EN keys and text are complete and intact | FAIL | FAIL |
| E10 every pinned Git, host or box input declares its environment contract | FAIL | FAIL |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | FAIL | FAIL |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | FAIL | FAIL |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | FAIL | FAIL |
| X0a all static shader targets exist | FAIL | FAIL |
| every J11 CSS rule excludes the desktop HUD | FAIL | FAIL |
| two generator runs produce byte-identical checked-in outputs | FAIL | FAIL |

Import check: existing js imports XB3 0; forbidden runtime imports 0; runtime modules 8. No WebGL1 code trong runtime mới. Fixture 694 bytes. Knowledge base prefix giữ nguyên true. Diff allowlist violations 0. Evidence tại thời điểm audit 50,782,644 bytes (48.43 MiB), dưới giới hạn của lượt.

```text
KNOWLEDGE.md                        |    13 +
 content/gfx/material_residency.json | 12564 ++++++++++++++++++++++++
 content/gfx/materials.json          | 17786 ++++++++++++++++++++++++++++++++++
 content/gfx/provenance.json         |  8020 +++++++++++++++
 docs/XB3_REPORT.md                  |   558 ++
 docs/gfx/XB3_MATERIALS.md           |   210 +
 js/gfx/materials/chunks.js          |    11 +
 js/gfx/materials/city_pbr.js        |   244 +
 js/gfx/materials/decal.js           |    28 +
 js/gfx/materials/library.js         |   151 +
 js/gfx/materials/pool.js            |    80 +
 js/gfx/materials/tokens.js          |    35 +
 js/gfx/materials/trim.js            |    10 +
 js/gfx/materials/wet.js             |    12 +
 tests/fixtures/gfx_xb3/design.json  |     5 +
 tests/gfx_xb3_batch.test.mjs        |    10 +
 tests/gfx_xb3_catalog.test.mjs      |    44 +
 tests/gfx_xb3_library.test.mjs      |    65 +
 tests/gfx_xb3_math.test.mjs         |    29 +
 tests/gfx_xb3_pool.test.mjs         |    30 +
 tools/gfx/build_materials.mjs       |   126 +
 tools/gfx/material_budget.mjs       |    72 +
 tools/qa/gfx/xb3_probe.html         |    91 +
 tools/qa/gfx/xb3_probe.mjs          |    39 +
 24 files changed, 40233 insertions(+)
```

Không chạy diag/tour game vì không sửa module game và không có game assets. Host chạy diag/tour lúc merge. Không push/deploy, không thay Pages manifest, không commit ảnh/KTX2/sample hoặc mã phụ thuộc. Evidence thô, script tổng hợp và các attempt lỗi nằm ngoài repo.

## Decisions taken

- T0 theo T1: cut opaque. State material bất biến theo kind; poster output alpha 1 qua cùng decal blend/depth state để không tách thêm chương trình.
- Miền slot union RGB/alpha cho nrao cùng key; flat token slots có trong từng layer table. Capacity thiếu thì pool không được khởi tạo đến khi consumer cung cấp explicit override; T0 boot dùng ground pool thật.
- Mode mặc định và explicit attributes theo hợp đồng task; không dựa generic attribute GL. Với geometry đơn, setInstance ghi mọi vertex; merged consumer tự ghi ranges hoặc thiết lập trước khi merge.
- Detail normal chỉ các class render.detail, không cho tiles/pavers/brick/clay/trim/cut. Những constants chưa có thiết kế ghi source XB3 provisional trong render cho XB10.
- Fallback dùng token typ/nrao phẳng, không tạo look/raster mới. Tô màu chỉ linear; bỏ ghi chú HSV/age gradient shader của XD2 theo precedence.
- Từ chối visual-check thiếu và uid vướng scanner; không đổi UID X0e. Alias nearest/generic và mọi wet mismatch chuyển DESIGN qua các bảng trên.

## Tự phê bình

Tint clamp có thể làm paint bão hòa nhạt hơn mong muốn; world-box có thể hiện seam trên bevel; ETC1S có thể banding trên mảng plaster phẳng; T1 roughness về roughTyp làm bề mặt bớt phân biệt khi ướt. Flat glass thiếu transmission có thể nặng/đục, decal lặp dễ bị nhận ra. Những ảnh nhỏ này không thay host review với kit/nhân vật/ánh sáng game thật.

## Claude decides / still open

- Commit 2: DESIGN bổ sung visual check XD2-f789, xử lý uid botanical bị scanner bắt; duyệt aliases/refinements, wet road_paint và XD1 fallback, conflict HSV. Không invent approval trong box.
- Commit 5: chốt residency T3–T1 và union-slot overhead; T2 cần xử lý demand vượt layer limit. Các bảng whatFits chỉ tư liệu quyết định, không patch giảm chất lượng.
- Commit 4/6: XB4b xử lý cut solid shadows; XB2/XB4c làm emit/light-grid; XB4d làm puddle mask, drying và windward/leeward. Hook owner truyền WEATHER_WET_U, registerWarm, scene.environment ổn định và gọi prepare/tick/acquire/release đúng cell lifecycle.
- Commit 7: X0a có thể sửa copy sRGB/3D-array để gỡ CPU backing; X0b sửa no-copy mip accounting. XH1 đo GPU/cost thật và so fabricMaterial trong game, bao gồm cold depth programs, không dùng số thời gian trong box.
- Commit 8: REL2/XB11 thêm content/gfx/materials.json + material_residency.json vào Pages; host publish KTX2/textures manifest, rồi chạy game diag/tour dưới GFX2. XB3 không nối game trong lượt này.

STATUS: PARTIAL: đã commit và kiểm phần 1–8; còn (2) visual check XD2-f789/uid conflict và DESIGN review; (5) residency T3–T1 cùng overflow T2; (7) XH1 GPU/cold-program/reference game và handoff X0a/X0b.
