# XB3 — thư viện vật liệu / PBR, attempt B (2026-11-06)

**PARTIAL.** Đã triển khai catalogue, pool/table, PBR/decal, residency, feed BatchedMesh và probe. Thư viện đứng riêng, chưa đổi game. Probe và test riêng đạt. Cổng whole-suite còn một assertion X0e cũ xung đột trực tiếp với yêu cầu XB3 import X0e; không sửa/lách test đó. Ngân sách upper bound T3–T1 vượt trần và vendor không thực hiện được upload mảng không giữ bản sao CPU; hai giới hạn này được đo và bàn giao, không che bằng đổi budget hoặc bỏ mẫu.

Base archive/root/tag `noibo`: `f2a86ee1038545212b6c8015b8ea3fc1b6352c28`. Mã đã kiểm: `ec3b46a838009fd5c2f44e68f92f661572dda68b`; commit tài liệu kế tiếp chứa báo cáo này. Bằng chứng: `/work/evidence/xb3/`; script sinh số liệu: `make_report.py`, `verify_final.mjs`. Whole-suite cuối đã hoàn tất.

## Preflight và reproduce-first

Input SHA-256: **48/48 khớp**, lỗi 0; hash MANIFEST `83e023f1310367f88110d172ee3756c89bac5f0c5404dadc4c68bb81fef748b3`. `attach_sha.json` giữ expected/actual từng tệp. Primer được đọc trước; input chỉ đọc. `noibo` là root archive, không phải lịch sử nhánh host.

Three `REVISION=186` trong split core/module. CompressedArrayTexture, DataArrayTexture, BatchedMesh, addLayerUpdate, compileAsync, copyTextureToTexture, initTexture và batching chunks đều hiện diện. X0e đầy đủ. X0d hiện diện nhưng không được import bởi XB3; hook `registerWarm` truyền từ consumer. Đã đọc handoff/report X0a/X0aF: `vColor` là vec4; Standard giữ IBL và color-space/output chunks r186, không mang lại Lambert sky-fill cũ.

API X0e dùng thực: `readDesign`/`PACKAGES`, `createTextureSystem`/`load`/`stats`/`info`, `pickVariant`, `predictFormat`, `chainBytes`, `levelBytes`, `formatTarget`, `decodeKtx2`. Map albedo sRGB RGB + alphaMeaning; nrao linear XY/roughness/AO, OpenGL +X phải/+Y về hàng ảnh 0. Texture normalStrength đã được áp ở X0e, XB3 không nhân lần hai. FULL/LITE, skip mip và anisotropy đều lấy policy X0e cùng budget runtime.

Base suite và encode được khởi chạy nền từ preflight; giữ log/exit marker. Test mới được viết và chạy trong worktree `/work/base` trước commit implementation; các dòng lỗi thật:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/tools/gfx/material_budget.mjs' imported from /work/base/tests/gfx_xb3_budget.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/tools/gfx/build_materials.mjs' imported from /work/base/tests/gfx_xb3_catalog.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/materials/pool.js' imported from /work/base/tests/gfx_xb3_pool.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/materials/library.js' imported from /work/base/tests/gfx_xb3_programs.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/materials/tokens.js' imported from /work/base/tests/gfx_xb3_pure.test.mjs
```

Test đỏ: 5 file lỗi do thiếu module. Lệnh: `node --import ./tests/net/register.mjs --test tests/gfx_xb3_*.test.mjs`. Fixture text/JSON 5328 byte; không đọc attach trong test.

## Catalogue và provenance

**51 token, 437 vật liệu, 121 decal/mask/poster; 558 provenance**. XD5 đủ mọi row. Không có referenced class chưa map, không có visual check thiếu trong output; brandHits materials/provenance = 0/0. promptRef là khóa package/id của bản ghi nguồn, tra cùng ledgerTag; không tự viết lại prompt. Không xuất các trường desc/meaning/label/note. Headers ghi nguồn và SHA-256; hai build đầy đủ byte-equal, fixture build hai lần cũng đạt.

| File | Bytes | SHA-256 | Byte-equal |
| --- | --- | --- | --- |
| materials.json | 415335 | 5f07db8c24950d7e2f0e6964005dd6ebb6116614dd8bb25df6782cbab0047178 | True |
| provenance.json | 272052 | aa88ae6dc13d4b81c93e6b9405b1084c278a29ac1c47860e1796001ee780afb7 | True |

| Package | wall | trim | cut | roof | glass | metal | ground | open | decal | mask | Tổng |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| XD2-F10-12 | 21 | 4 | 13 | 15 | 0 | 2 | 12 | 0 | 1 | 0 | 68 |
| XD2-f123 | 32 | 9 | 37 | 8 | 0 | 3 | 0 | 0 | 0 | 0 | 89 |
| XD2-f456 | 13 | 0 | 17 | 9 | 3 | 1 | 4 | 0 | 5 | 0 | 52 |
| XD5 | 82 | 0 | 16 | 27 | 6 | 24 | 63 | 16 | 98 | 17 | 349 |
| xd2-f789 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Loại trừ là quyết định có truy vết, không bổ sung provenance tưởng tượng. Toàn bộ UID/file/reason nằm trong `materials.json.exclusions`; các lớp của kit vẫn được map dù texture bị từ chối.

| Reason | Số row | Lý do |
| --- | --- | --- |
| NO_VISUAL_CHECK | 88 | xd2-f789 thiếu visual-text check gốc; không được xuất |
| emit_owned_by_xb2_xb4c | 1 | emit/glow cards thuộc XB2/XB4c |
| generic_material_id_brand_gate | 1 | ID nguyên liệu trùng scanner; lưu sourceUidSha256, không đổi UID hoặc whitelist |
| look_reference_not_texture | 32 | concept/reference không phải texture runtime |
| original_or_rejected | 56 | bản gốc hoặc ảnh bị thay/thải |

XD5 prose và data khác nhau về phân loại decal. Output theo data: 82 rgba, 17 mask, 16 poster. Tổng không đổi; DESIGN cần thống nhất SPEC. Trims có alphaFromDark đi renderClass cut, giữ kind=trim và strip metadata, nên bảng không có trim XD5 riêng.

| Metal override row | Token | Giá trị |
| --- | --- | --- |
| door_steel_panel | open.wood_shutter_painted | 0.5 |
| roof_fibrocement_a | wall.concrete_bare | 0 |
| roof_fibrocement_b | wall.concrete_bare | 0 |

Decal roughOffset −0.3: `f4_decal_damp_base`, `f6_decal_oil`, `dec_damp_flood`, `dec_damp_green`, `dec_damp_grime`, `dec_damp_kick`, `dec_damp_mold`, `dec_damp_rising`, `dec_damp_salt`, `dec_damp_splash`, `dec_ground_oil1`, `dec_ground_oil2`, `dec_ground_oil3`, `dec_ground_oil4`, `dec_ground_oil5`, `dec_moss_algae_ground`, `dec_moss_corner`, `dec_moss_cracks`, `dec_moss_dots`, `dec_moss_fern`, `dec_moss_lichen`, `dec_moss_patch`, `dec_moss_roofline`, `dec_streak_algae`. Các row còn lại +0.1; poster alphaTest lấy thiết kế.

### For DESIGN: alias và refinements

Có 31 lớp XD5, 48 alias XD2 và 89 per-row refinements. `classMap.rows` là danh sách đầy đủ. Roof sheet phân biệt galvanized/painted/rust; fibrocement chuyển concrete nhưng giữ metalOverride; asphalt b/old/patch dùng asphalt_old; terracotta paver, granite/marble và embankment dùng token nền thích hợp. Cut/card luôn theo chương trình cut trên profile cao. Các lựa chọn chưa có mapping chính thức trong design:

| Alias | Render class | XD1 token | Lý do / nguồn |
| --- | --- | --- | --- |
| alpha_cut | cut | open.glass_window | cutout cửa lấy glass-window base; kit/f10_suburban |
| atlas | cut | open.glass_window | atlas mở cửa lấy glass-window base; alpha xử lý bằng cut; kit/f10_suburban |
| brick | wall | wall.brick_exposed | đồng nghĩa loại bề mặt; giữ XD1 wall.brick_exposed; kit/port_warehouse |
| ceramic | wall | wall.ceramic_tile | đồng nghĩa loại bề mặt; giữ XD1 wall.ceramic_tile; kit/civic |
| concrete | wall | wall.concrete_bare | đồng nghĩa loại bề mặt; giữ XD1 wall.concrete_bare; kit/collective_old |
| cutout | cut | open.glass_window | cutout cửa lấy glass-window base; kit/collective_old |
| fabric | wall | fabric.canvas_awning | đồng nghĩa loại bề mặt; giữ XD1 fabric.canvas_awning; kit/civic |
| facadeCard | wall | wall.plaster_paint | card façade dùng plaster token; không có nrao; kit/civic |
| flat | wall | wall.plaster_paint | fallback bề mặt tường không texture-specific; kit/collective_old |
| foliage | ground | veg.leaf_green | lá dùng token leaf_green; kit/f10_suburban |
| glass_facade | glass | wall.glass_curtain | đồng nghĩa loại bề mặt; giữ XD1 wall.glass_curtain; kit/highrise_new |
| ground | ground | ground.concrete_yard | ground không phân loại lấy concrete yard; kit/collective_old |
| lacquer | open | open.wood_shutter_painted | gỗ sơn dùng wood_shutter_painted; kit/civic |
| masonry | wall | wall.concrete_bare | không có loại masonry riêng: dùng concrete; kit/port_warehouse |
| matte | wall | wall.plaster_paint | fallback sơn tường mờ; kit/f10_suburban |
| metal_panel | metal | metal.steel_painted | panel sơn lấy painted steel; kit/highrise_new |
| metal_sheet | roof | roof.metal_galv | đồng nghĩa loại bề mặt; giữ XD1 roof.metal_galv; kit/collective_old |
| paint | metal | metal.steel_painted | paint không có chủ thể: painted steel theo alias package; kit/port_warehouse |
| paver | ground | ground.paver_concrete | đồng nghĩa loại bề mặt; giữ XD1 ground.paver_concrete; kit/civic |
| plaster | wall | wall.plaster_paint | đồng nghĩa loại bề mặt; giữ XD1 wall.plaster_paint; kit/f10_suburban |
| plastic | wall | prop.plastic_stool | vật liệu nhựa lấy token prop nhựa; kit/collective_old |
| roof_flat | roof | roof.flat_waterproof | đồng nghĩa loại bề mặt; giữ XD1 roof.flat_waterproof; kit/collective_old |
| roof_sheet | roof | roof.metal_galv | đồng nghĩa loại bề mặt; giữ XD1 roof.metal_galv; kit/port_warehouse |
| roof_tile | roof | roof.clay_tile | đồng nghĩa loại bề mặt; giữ XD1 roof.clay_tile; kit/f10_suburban |
| roofFlat | roof | roof.flat_waterproof | đồng nghĩa loại bề mặt; giữ XD1 roof.flat_waterproof; kit/civic |
| roofMetal | roof | roof.metal_galv | đồng nghĩa loại bề mặt; giữ XD1 roof.metal_galv; kit/civic |
| roofTile | roof | roof.clay_tile | đồng nghĩa loại bề mặt; giữ XD1 roof.clay_tile; kit/civic |
| sheet_metal | roof | roof.metal_galv | đồng nghĩa loại bề mặt; giữ XD1 roof.metal_galv; kit/f10_suburban |
| stone | wall | wall.terrazzo_washed | stone không phân loại: washed-stone là token tường gần nhất; kit/highrise_new |
| stucco | wall | wall.stucco_french | đồng nghĩa loại bề mặt; giữ XD1 wall.stucco_french; kit/civic |
| tile | wall | wall.ceramic_tile | đồng nghĩa loại bề mặt; giữ XD1 wall.ceramic_tile; kit/highrise_new |
| tile_wall | wall | wall.ceramic_tile | đồng nghĩa loại bề mặt; giữ XD1 wall.ceramic_tile; kit/f10_suburban |
| translucent | cut | open.glass_window | giữ opaque/cut fixed family; không thêm transparent glass; kit/civic |
| wall_acp | metal | metal.steel_painted | cladding panel dùng painted steel; XD2-f123/pbr |
| wall_paint | wall | wall.plaster_paint | đồng nghĩa loại bề mặt; giữ XD1 wall.plaster_paint; kit/collective_old |
| wall_stone | wall | wall.terrazzo_washed | slot đá tường không phân loại: washed-stone; XD2-f123/pbr |
| wall_tile_glazed | wall | wall.ceramic_tile | đồng nghĩa loại bề mặt; giữ XD1 wall.ceramic_tile; XD2-f123/pbr |
| wallFront | wall | wall.plaster_paint | đồng nghĩa loại bề mặt; giữ XD1 wall.plaster_paint; kit/f10_suburban |
| wood | wall | open.wood_raw | đồng nghĩa loại bề mặt; giữ XD1 open.wood_raw; kit/civic |

Palette trim → kit families theo familyNo (không đoán texture từ tên kit):

| Palette | Kit families |
| --- | --- |
| all_shopfront | tube_old, tube_90s, tube_new, fr_shop, fr_villa, collective_old, highrise_new, port_warehouse, civic, market, temple, f10_suburban, f11_estate, f12_roadside |
| civic | civic |
| collective_housing | collective_old |
| french_shophouse | fr_shop |
| french_villa | fr_villa |
| highrise | highrise_new |
| market | market |
| pagoda | temple |
| tube_house | tube_old, tube_90s, tube_new |
| warehouse | port_warehouse |

### For DESIGN: wet mapping

| XD6 | XD1 |
| --- | --- |
| asphalt_new | ground.asphalt_new |
| asphalt_old_patched | ground.asphalt_old |
| bark | veg.bark |
| brick_exposed | wall.brick_exposed |
| ceramic_tile_glazed | wall.ceramic_tile |
| concrete_bare | wall.concrete_bare |
| fabric_awning_umbrella | fabric.canvas_awning |
| foliage_tree | veg.leaf_green |
| glass_window | open.glass_window |
| grass | ground.grass |
| gravel | ground.gravel |
| metal_painted_shutter | open.shutter_rollup |
| paver_cement | ground.paver_concrete |
| paver_terracotta | ground.paver_terracotta |
| plaster_lime_stucco | wall.stucco_french |
| plaster_painted | wall.plaster_paint |
| plastic_stools_crates | prop.plastic_stool |
| roof_clay_tile | roof.clay_tile |
| roof_flat_waterproofed | roof.flat_waterproof |
| roof_metal_new | roof.metal_galv |
| roof_metal_rusty | roof.metal_rust |
| rubber_tyre | veh.rubber |
| soil_bare | ground.soil |
| stone_kerb_embankment | ground.kerb_granite |
| terrazzo_washed_stone | wall.terrazzo_washed |
| vehicle_paint | veh.paint |
| wood | open.wood_raw |

XD6 không có XD1 đích: `cloth_actor`, `road_paint`.

XD1 không có XD6 row, dùng wetSource=xd1: `fabric.laundry`, `fabric.tarp_plastic`, `ground.concrete_yard`, `ground.embankment_stone`, `ground.stone_paving`, `metal.chrome`, `metal.stainless`, `metal.steel_painted`, `metal.steel_rust`, `open.aluminium_frame`, `open.wood_shutter_painted`, `prop.concrete_pole`, `prop.container_paint`, `prop.sign_panel`, `prop.wire`, `roof.metal_painted`, `veg.flower_phuong`, `veg.leaf_bang_red`, `veh.glass`, `veh.plastic_black`, `wall.glass_curtain`, `wall.mould_trim`, `water.river_cam`, `water.tambac_lake`.

XD6 thắng wet; XD1 thắng token lớp; chỉ override kim loại riêng row XD5 được giữ. Shader và JS mirror dùng `wSurf=(1−shelter)×verticalFactor`, mặt đứng ×0.55, albedo linear/saturation/roughness theo XD6. XD1 fallback giữ porous-darkening. T0 chỉ darken albedo. XD2 HSV shift bị bỏ theo precedence XD5 linear multiply + luminance clamp. Tuổi chỉ chọn a/b hoặc quartile a–d, không vào shader.

Conflict dữ liệu: `prop.plastic_stool` có luminance {'dark': 0.0663, 'light': 0.1159, 'typ': 0.1375}; giữ nguyên vì các swatch đổi hue. Validator chỉ yêu cầu dark≤light; tint có thể bị clamp thấp hơn typ. DESIGN xác nhận, XB3 không sửa token.

## Pool, shader và compile

Pool key chia theo kind/kích thước sau pickVariant, dùng chung mọi render class. nrao twin giữ cùng slot; decal RGB/RGBA tách vì target ETC2 khác nhau. Capacity cố định, refcount + LRU, overflow nêu pool key; tick time-slice theo catalogue. Pool chưa publish fallback RGBA8 4×4, table vẫn cùng shader sampler2DArray. Mask allocate lười cho XB4d. `prepare()` bắt buộc và thêm gfxLayer/gfxTint/gfxAux/white normalized-Uint8 color. Mapping 0 world-box, 1 XZ, 2 UV metres, 3 unit UV, 4 trim. Shader clamp non-tiling về texel centre vì sampler dùng Repeat. Table RGBA32F 8 hàng có mô tả từng kênh trong API doc.

**No-copy thực tế không chạy được trên vendor này.** `lib/three.module.js` copyTextureToTexture bind CompressedArrayTexture nhưng isDst3D chỉ kiểm DataArrayTexture/Data3DTexture, nên nhánh CPU gọi compressedTexSubImage2D cho array; convert(dstTexture.format) cũng thiếu colorSpace. Probe đầu ghi GL warning trong `initial_ktx_probe.json`, `initial_ktx_console.json`. XB3 nhận diện hợp đồng vendor và dùng fallback được spec cho phép: CPU-backed array + addLayerUpdate. Không sửa vendor. `uploadPath=cpu_layer_updates`, cpuBytes được khai báo đầy đủ, **không tuyên bố cpuBytes=0**. Sau khi X0a sửa hai điểm phải chạy lại GPU upload probe, không chỉ đổi cờ.

Node fake-renderer chứng minh intended no-copy signature `(src,pool,null,Vector3(0,0,layer),0,mip)` và accounting: allocated toàn chain/capacity, trong khi X0b textureBytes thiếu lower mips khi không còn data. CPU-backed/fallback/table hiện khớp HUD; report gap từng pool ở dưới. X0b cần sửa fallback counter theo levels/format/depth; không dùng số mip0 làm tổng.

BatchedMesh đọc ID thật `getIndirectIndex(gl_DrawID)`. Feed nối thêm RGBA32F rows vào matrices texture hiện hữu, giữ vùng square/matrix không đổi; hai texel/instance, tránh stale custom sampler giữa nhiều batch dùng chung material. resize/copy batch cần dựng lại feed; byte thêm có trong stats. Không cần thêm program key.

Smoke trước commit 4: `smoke.json`, `commit4_smoke_sources.json`; hash khớp mã commit 4 = True. Smoke warm + frame mọi program trên mọi profile, không page/shader error. Chunks chỉ replace include có kiểm tồn tại; X0a audit 0 missing, 1 helper dynamic (đã kiểm riêng bằng ShaderLib test).

| Profile | Logical programs | Smoke delta | Probe delta gồm depth | Sau warm | programsOverBase | XB3 > nửa |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 7 | 10 | 8 | 0 | 12 | True |
| T2 | 7 | 7 | 7 | 0 | 12 | True |
| T2M | 7 | 7 | 7 | 0 | 8 | True |
| T1 | 4 | 4 | 4 | 0 | 6 | True |
| T0 | 3 | 3 | 3 | 0 | 4 | True |

Cache key: `gfx2:xb3:v1:<kind>:<profile>:<chunkHash>`; logical keys thêm geometry suffix Mesh/InstancedMesh/BatchedMesh; decal chỉ InstancedMesh. Smoke có thêm depth variants để thử shadow feed. Full probe reuse renderer: depth program đã giữ từ profile trước, nên delta T3 tính depth đầu tiên còn các profile sau tái dùng. PMREM warm trước snapshot. Đây là đếm chương trình để kiểm hợp đồng, không phải số đo hiệu năng.

Fixed state: opaque FrontSide, cut DoubleSide, decal FrontSide; vertexColors luôn bật opaque/cut để nhận canyon AO. Không instanceColor/batchingColor/morph/skin. Upper profiles đặt opaque alphaTest inert bằng cut để dùng chung solid depth state; T1/T0 alpha ignored. Cut A2C chỉ khi caller bật MSAA trên T3/T2. Scene environment, fog, đèn/shadow policy phải ổn định sau warm. Extension slot khóa sau warm; consumer truyền registerWarm X0d, WEATHER_WET_U và environment scene, không per-material envMap.

## Residency upper bound và budget

XB1 typing thực tế: **44056** core buildings (spec count cũ không còn đúng trên archive này); 39 standard/d13 + 8 golden = 47 positions. `typing/report.json` giữ hardFailures và hash; `residency_views.json.gz` giữ từng view/cell. Tool dùng LOD0 radius runtime, mọi texture của family hiện diện, mọi XD5 variant của class generic, trim palette, ground union và façade decals/posters theo profile; masks tính cả capacity dù allocate lười. T0 ground-only cho kit budget riêng.

Capacity là maximum từng pool trên mọi view, không chỉ pool set của view tổng lớn nhất; round-up multiple-of-four, không vượt guaranteed array layer ceiling. Headroom tối đa trong [1,1.25] được tìm theo các điểm capacity đổi bậc. Tổng allocated gồm chain bytes × capacity + layer table + reserve token fallback; used bytes không được dùng để thay budget check. Fallback reserve cộng thêm là bảo thủ, runtime fallback thay texture thực chứ không nhân đôi GPU allocation. `material_budget` viết output đầy đủ và exit 2 vì overshoot; không thay selection hoặc budget.

| Profile / caps | Worst view | Used bytes view | Allocated bytes | MiB / trần MiB | Over bytes | Headroom | Fits |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3/desktop | street_extra_3 | 1455147088 | 1519964352 | 1449.551 / 384.000 | 1117311168 | 1 | False |
| T3/phone | street_extra_3 | 1179518544 | 1232254912 | 1175.170 / 384.000 | 829601728 | 1 | False |
| T2/desktop | street_extra_3 | 977869072 | 997765312 | 951.543 / 256.000 | 729329856 | 1 | False |
| T2/phone | street_extra_3 | 805481840 | 823826688 | 785.662 / 256.000 | 555391232 | 1 | False |
| T2M/desktop | high_1 | 289004000 | 349324864 | 333.142 / 96.000 | 248661568 | 1 | False |
| T2M/phone | high_1 | 231540512 | 283684640 | 270.543 / 96.000 | 183021344 | 1 | False |
| T1/desktop | pano_014_h180 | 116226688 | 121146496 | 115.534 / 48.000 | 70814848 | 1 | False |
| T1/phone | pano_014_h180 | 91543408 | 96108032 | 91.656 / 48.000 | 45776384 | 1 | False |
| T0/desktop | cam_high_center | 2712960 | 3642560 | 3.474 / 16.000 | 0 | 1.25 | True |
| T0/phone | cam_high_center | 1356480 | 1825632 | 1.741 / 16.000 | 0 | 1.25 | True |

Từng pool: bytes là texture capacity + table + token fallback reserve. Mọi row capacityLimited là false trong lần này; không âm thầm cắt layer. Full metadata/target/levels/worstCountView nằm trong file residency.

| Profile / caps | Pool | Target | Worst layers | Capacity | Texture bytes | Table + fallback bytes | Allocated bytes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3/desktop | albedo:1024x1024 | BC7 | 202 | 204 | 285218112 | 39424 | 285257536 |
| T3/desktop | albedo:1024x576 | BC7 | 16 | 16 | 12585216 | 3328 | 12588544 |
| T3/desktop | albedo:2048x1152 | BC7 | 1 | 4 | 12583488 | 1024 | 12584512 |
| T3/desktop | albedo:2048x2048 | BC7 | 42 | 44 | 246067008 | 8704 | 246075712 |
| T3/desktop | albedoA:1024x1024 | BC7 | 80 | 80 | 111850240 | 15616 | 111865856 |
| T3/desktop | albedoA:2048x2048 | BC7 | 7 | 8 | 44739456 | 1792 | 44741248 |
| T3/desktop | decal:albedo:576x1024 | BC7 | 16 | 16 | 12585216 | 3072 | 12588288 |
| T3/desktop | decal:albedoA:1024x1024 | BC7 | 38 | 40 | 55925120 | 7680 | 55932800 |
| T3/desktop | decal:albedoA:1024x576 | BC7 | 10 | 12 | 9438912 | 2304 | 9441216 |
| T3/desktop | decal:albedoA:576x1024 | BC7 | 10 | 12 | 9438912 | 2304 | 9441216 |
| T3/desktop | mask:512x288 | BC7 | 2 | 4 | 787008 | 256 | 787264 |
| T3/desktop | mask:512x512 | BC7 | 15 | 16 | 5592832 | 1024 | 5593856 |
| T3/desktop | nrao:albedo:1024x1024 | BC7 | 202 | 204 | 285218112 | 13056 | 285231168 |
| T3/desktop | nrao:albedo:1024x576 | BC7 | 16 | 16 | 12585216 | 1024 | 12586240 |
| T3/desktop | nrao:albedo:2048x1152 | BC7 | 1 | 4 | 12583488 | 256 | 12583744 |
| T3/desktop | nrao:albedo:2048x2048 | BC7 | 42 | 44 | 246067008 | 2816 | 246069824 |
| T3/desktop | nrao:albedoA:1024x1024 | BC7 | 80 | 80 | 111850240 | 5120 | 111855360 |
| T3/desktop | nrao:albedoA:2048x2048 | BC7 | 7 | 8 | 44739456 | 512 | 44739968 |
| T3/phone | albedo:1024x1024 | ETC2_RGB | 202 | 204 | 142609056 | 39424 | 142648480 |
| T3/phone | albedo:1024x576 | ETC2_RGB | 16 | 16 | 6292608 | 3328 | 6295936 |
| T3/phone | albedo:2048x1152 | ETC2_RGB | 1 | 4 | 6291744 | 1024 | 6292768 |
| T3/phone | albedo:2048x2048 | ETC2_RGB | 42 | 44 | 123033504 | 8704 | 123042208 |
| T3/phone | albedoA:1024x1024 | ETC2_RGBA | 80 | 80 | 111850240 | 15616 | 111865856 |
| T3/phone | albedoA:2048x2048 | ETC2_RGBA | 7 | 8 | 44739456 | 1792 | 44741248 |
| T3/phone | decal:albedo:576x1024 | ETC2_RGB | 16 | 16 | 6292608 | 3072 | 6295680 |
| T3/phone | decal:albedoA:1024x1024 | ETC2_RGBA | 38 | 40 | 55925120 | 7680 | 55932800 |
| T3/phone | decal:albedoA:1024x576 | ETC2_RGBA | 10 | 12 | 9438912 | 2304 | 9441216 |
| T3/phone | decal:albedoA:576x1024 | ETC2_RGBA | 10 | 12 | 9438912 | 2304 | 9441216 |
| T3/phone | mask:512x288 | ETC2_RGB | 2 | 4 | 393504 | 256 | 393760 |
| T3/phone | mask:512x512 | ETC2_RGB | 15 | 16 | 2796416 | 1024 | 2797440 |
| T3/phone | nrao:albedo:1024x1024 | ASTC_4x4 | 202 | 204 | 285218112 | 13056 | 285231168 |
| T3/phone | nrao:albedo:1024x576 | ASTC_4x4 | 16 | 16 | 12585216 | 1024 | 12586240 |
| T3/phone | nrao:albedo:2048x1152 | ASTC_4x4 | 1 | 4 | 12583488 | 256 | 12583744 |
| T3/phone | nrao:albedo:2048x2048 | ASTC_4x4 | 42 | 44 | 246067008 | 2816 | 246069824 |
| T3/phone | nrao:albedoA:1024x1024 | ASTC_4x4 | 80 | 80 | 111850240 | 5120 | 111855360 |
| T3/phone | nrao:albedoA:2048x2048 | ASTC_4x4 | 7 | 8 | 44739456 | 512 | 44739968 |
| T2/desktop | albedo:1024x1024 | BC7 | 224 | 224 | 313180672 | 43264 | 313223936 |
| T2/desktop | albedo:1024x576 | BC7 | 17 | 20 | 15731520 | 4096 | 15735616 |
| T2/desktop | albedoA:1024x1024 | BC7 | 85 | 88 | 123035264 | 17152 | 123052416 |
| T2/desktop | decal:albedo:576x1024 | BC7 | 16 | 16 | 12585216 | 3072 | 12588288 |
| T2/desktop | decal:albedoA:1024x1024 | BC7 | 38 | 40 | 55925120 | 7680 | 55932800 |
| T2/desktop | decal:albedoA:1024x576 | BC7 | 10 | 12 | 9438912 | 2304 | 9441216 |
| T2/desktop | decal:albedoA:576x1024 | BC7 | 10 | 12 | 9438912 | 2304 | 9441216 |
| T2/desktop | mask:512x288 | BC7 | 2 | 4 | 787008 | 256 | 787264 |
| T2/desktop | mask:512x512 | BC7 | 15 | 16 | 5592832 | 1024 | 5593856 |
| T2/desktop | nrao:albedo:1024x1024 | BC7 | 224 | 224 | 313180672 | 14336 | 313195008 |
| T2/desktop | nrao:albedo:1024x576 | BC7 | 17 | 20 | 15731520 | 1280 | 15732800 |
| T2/desktop | nrao:albedoA:1024x1024 | BC7 | 85 | 88 | 123035264 | 5632 | 123040896 |
| T2/phone | albedo:1024x1024 | ETC2_RGB | 224 | 224 | 156590336 | 43264 | 156633600 |
| T2/phone | albedo:1024x576 | ETC2_RGB | 17 | 20 | 7865760 | 4096 | 7869856 |
| T2/phone | albedoA:1024x1024 | ETC2_RGBA | 85 | 88 | 123035264 | 17152 | 123052416 |
| T2/phone | decal:albedo:576x1024 | ETC2_RGB | 16 | 16 | 6292608 | 3072 | 6295680 |
| T2/phone | decal:albedoA:1024x1024 | ETC2_RGBA | 38 | 40 | 55925120 | 7680 | 55932800 |
| T2/phone | decal:albedoA:1024x576 | ETC2_RGBA | 10 | 12 | 9438912 | 2304 | 9441216 |
| T2/phone | decal:albedoA:576x1024 | ETC2_RGBA | 10 | 12 | 9438912 | 2304 | 9441216 |
| T2/phone | mask:512x288 | ETC2_RGB | 2 | 4 | 393504 | 256 | 393760 |
| T2/phone | mask:512x512 | ETC2_RGB | 15 | 16 | 2796416 | 1024 | 2797440 |
| T2/phone | nrao:albedo:1024x1024 | ASTC_4x4 | 224 | 224 | 313180672 | 14336 | 313195008 |
| T2/phone | nrao:albedo:1024x576 | ASTC_4x4 | 17 | 20 | 15731520 | 1280 | 15732800 |
| T2/phone | nrao:albedoA:1024x1024 | ASTC_4x4 | 85 | 88 | 123035264 | 5632 | 123040896 |
| T2M/desktop | albedo:1024x1024 | BC7 | 42 | 44 | 61517632 | 8704 | 61526336 |
| T2M/desktop | albedo:1024x576 | BC7 | 1 | 4 | 3146304 | 1024 | 3147328 |
| T2M/desktop | albedo:512x288 | BC7 | 16 | 16 | 3148032 | 3328 | 3151360 |
| T2M/desktop | albedo:512x512 | BC7 | 165 | 168 | 58724736 | 32512 | 58757248 |
| T2M/desktop | albedoA:1024x1024 | BC7 | 5 | 8 | 11185024 | 1792 | 11186816 |
| T2M/desktop | albedoA:512x512 | BC7 | 69 | 72 | 25167744 | 14080 | 25181824 |
| T2M/desktop | decal:albedo:288x512 | BC7 | 16 | 16 | 3148032 | 3072 | 3151104 |
| T2M/desktop | decal:albedoA:288x512 | BC7 | 10 | 12 | 2361024 | 2304 | 2363328 |
| T2M/desktop | decal:albedoA:512x288 | BC7 | 10 | 12 | 2361024 | 2304 | 2363328 |
| T2M/desktop | decal:albedoA:512x512 | BC7 | 38 | 40 | 13982080 | 7680 | 13989760 |
| T2M/desktop | mask:256x144 | BC7 | 2 | 4 | 197184 | 256 | 197440 |
| T2M/desktop | mask:256x256 | BC7 | 15 | 16 | 1398528 | 1024 | 1399552 |
| T2M/desktop | nrao:albedo:1024x1024 | BC7 | 42 | 44 | 61517632 | 2816 | 61520448 |
| T2M/desktop | nrao:albedo:1024x576 | BC7 | 1 | 4 | 3146304 | 256 | 3146560 |
| T2M/desktop | nrao:albedo:512x288 | BC7 | 16 | 16 | 3148032 | 1024 | 3149056 |
| T2M/desktop | nrao:albedo:512x512 | BC7 | 165 | 168 | 58724736 | 10752 | 58735488 |
| T2M/desktop | nrao:albedoA:1024x1024 | BC7 | 5 | 8 | 11185024 | 512 | 11185536 |
| T2M/desktop | nrao:albedoA:512x512 | BC7 | 69 | 72 | 25167744 | 4608 | 25172352 |
| T2M/phone | albedo:1024x1024 | ETC2_RGB | 42 | 44 | 30758816 | 8704 | 30767520 |
| T2M/phone | albedo:1024x576 | ETC2_RGB | 1 | 4 | 1573152 | 1024 | 1574176 |
| T2M/phone | albedo:512x288 | ETC2_RGB | 16 | 16 | 1574016 | 3328 | 1577344 |
| T2M/phone | albedo:512x512 | ETC2_RGB | 165 | 168 | 29362368 | 32512 | 29394880 |
| T2M/phone | albedoA:1024x1024 | ETC2_RGBA | 5 | 8 | 11185024 | 1792 | 11186816 |
| T2M/phone | albedoA:512x512 | ETC2_RGBA | 69 | 72 | 25167744 | 14080 | 25181824 |
| T2M/phone | decal:albedo:288x512 | ETC2_RGB | 16 | 16 | 1574016 | 3072 | 1577088 |
| T2M/phone | decal:albedoA:288x512 | ETC2_RGBA | 10 | 12 | 2361024 | 2304 | 2363328 |
| T2M/phone | decal:albedoA:512x288 | ETC2_RGBA | 10 | 12 | 2361024 | 2304 | 2363328 |
| T2M/phone | decal:albedoA:512x512 | ETC2_RGBA | 38 | 40 | 13982080 | 7680 | 13989760 |
| T2M/phone | mask:256x144 | ETC2_RGB | 2 | 4 | 98592 | 256 | 98848 |
| T2M/phone | mask:256x256 | ETC2_RGB | 15 | 16 | 699264 | 1024 | 700288 |
| T2M/phone | nrao:albedo:1024x1024 | ASTC_4x4 | 42 | 44 | 61517632 | 2816 | 61520448 |
| T2M/phone | nrao:albedo:1024x576 | ASTC_4x4 | 1 | 4 | 3146304 | 256 | 3146560 |
| T2M/phone | nrao:albedo:512x288 | ASTC_4x4 | 16 | 16 | 3148032 | 1024 | 3149056 |
| T2M/phone | nrao:albedo:512x512 | ASTC_4x4 | 165 | 168 | 58724736 | 10752 | 58735488 |
| T2M/phone | nrao:albedoA:1024x1024 | ASTC_4x4 | 5 | 8 | 11185024 | 512 | 11185536 |
| T2M/phone | nrao:albedoA:512x512 | ASTC_4x4 | 69 | 72 | 25167744 | 4608 | 25172352 |
| T1/desktop | albedo:256x144 | BC7 | 12 | 12 | 591552 | 2560 | 594112 |
| T1/desktop | albedo:256x256 | BC7 | 50 | 52 | 4545216 | 10240 | 4555456 |
| T1/desktop | albedo:512x512 | BC7 | 123 | 124 | 43344448 | 24064 | 43368512 |
| T1/desktop | albedoA:256x256 | BC7 | 54 | 56 | 4894848 | 11008 | 4905856 |
| T1/desktop | albedoA:512x512 | BC7 | 9 | 12 | 4194624 | 2560 | 4197184 |
| T1/desktop | decal:albedoA:144x256 | BC7 | 10 | 12 | 591552 | 2304 | 593856 |
| T1/desktop | decal:albedoA:256x144 | BC7 | 10 | 12 | 591552 | 2304 | 593856 |
| T1/desktop | decal:albedoA:256x256 | BC7 | 36 | 36 | 3146688 | 6912 | 3153600 |
| T1/desktop | mask:256x144 | BC7 | 2 | 4 | 197184 | 256 | 197440 |
| T1/desktop | mask:256x256 | BC7 | 15 | 16 | 1398528 | 1024 | 1399552 |
| T1/desktop | nrao:albedo:256x144 | BC7 | 12 | 12 | 591552 | 768 | 592320 |
| T1/desktop | nrao:albedo:256x256 | BC7 | 50 | 52 | 4545216 | 3328 | 4548544 |
| T1/desktop | nrao:albedo:512x512 | BC7 | 123 | 124 | 43344448 | 7936 | 43352384 |
| T1/desktop | nrao:albedoA:256x256 | BC7 | 54 | 56 | 4894848 | 3584 | 4898432 |
| T1/desktop | nrao:albedoA:512x512 | BC7 | 9 | 12 | 4194624 | 768 | 4195392 |
| T1/phone | albedo:256x144 | ETC2_RGB | 12 | 12 | 295776 | 2560 | 298336 |
| T1/phone | albedo:256x256 | ETC2_RGB | 50 | 52 | 2272608 | 10240 | 2282848 |
| T1/phone | albedo:512x512 | ETC2_RGB | 123 | 124 | 21672224 | 24064 | 21696288 |
| T1/phone | albedoA:256x256 | ETC2_RGBA | 54 | 56 | 4894848 | 11008 | 4905856 |
| T1/phone | albedoA:512x512 | ETC2_RGBA | 9 | 12 | 4194624 | 2560 | 4197184 |
| T1/phone | decal:albedoA:144x256 | ETC2_RGBA | 10 | 12 | 591552 | 2304 | 593856 |
| T1/phone | decal:albedoA:256x144 | ETC2_RGBA | 10 | 12 | 591552 | 2304 | 593856 |
| T1/phone | decal:albedoA:256x256 | ETC2_RGBA | 36 | 36 | 3146688 | 6912 | 3153600 |
| T1/phone | mask:256x144 | ETC2_RGB | 2 | 4 | 98592 | 256 | 98848 |
| T1/phone | mask:256x256 | ETC2_RGB | 15 | 16 | 699264 | 1024 | 700288 |
| T1/phone | nrao:albedo:256x144 | ASTC_4x4 | 12 | 12 | 591552 | 768 | 592320 |
| T1/phone | nrao:albedo:256x256 | ASTC_4x4 | 50 | 52 | 4545216 | 3328 | 4548544 |
| T1/phone | nrao:albedo:512x512 | ASTC_4x4 | 123 | 124 | 43344448 | 7936 | 43352384 |
| T1/phone | nrao:albedoA:256x256 | ASTC_4x4 | 54 | 56 | 4894848 | 3584 | 4898432 |
| T1/phone | nrao:albedoA:512x512 | ASTC_4x4 | 9 | 12 | 4194624 | 768 | 4195392 |
| T0/desktop | albedo:256x256 | BC7 | 27 | 36 | 3146688 | 7168 | 3153856 |
| T0/desktop | mask:128x128 | BC7 | 15 | 20 | 437440 | 1280 | 438720 |
| T0/desktop | mask:128x72 | BC7 | 2 | 4 | 49728 | 256 | 49984 |
| T0/phone | albedo:256x256 | ETC2_RGB | 27 | 36 | 1573344 | 7168 | 1580512 |
| T0/phone | mask:128x128 | ETC2_RGB | 15 | 20 | 218720 | 1280 | 220000 |
| T0/phone | mask:128x72 | ETC2_RGB | 2 | 4 | 24864 | 256 | 25120 |

Chẩn đoán **what would fit**, không áp vào catalogue/runtime: giữ toàn bộ row, giảm thêm mip đồng loạt rồi tìm headroom theo cùng budget. Đây là quyết định cần owner/XB10, không tự ý đổi look.

| Profile / caps | Extra mip skip | Allocated bytes | MiB | Headroom | Fits |
| --- | --- | --- | --- | --- | --- |
| T3/desktop | 1 | 402037888 | 383.413 | 1.04950495 | True |
| T3/phone | 1 | 391909920 | 373.754 | 1.25 | True |
| T2/desktop | 1 | 266064640 | 253.739 | 1.071428571 | True |
| T2/phone | 1 | 242949856 | 231.695 | 1.25 | True |
| T2M/desktop | 1 | 100005696 | 95.373 | 1.15942029 | True |
| T2M/phone | 1 | 86899872 | 82.874 | 1.25 | True |
| T1/desktop | 1 | 37575040 | 35.834 | 1.25 | True |
| T1/phone | 1 | 29714272 | 28.338 | 1.25 | True |

Material instances per 300 m cell là upper bound pool × program trong cell, không phải draw-call đo từ software renderer. Giới hạn kits lấy SHARES × budget runtime; callsMain chỉ tham chiếu.

| Profile | Worst cell | Material instances | Kits callsTotal share | Kits callsMain share | Programs / budget |
| --- | --- | --- | --- | --- | --- |
| T3 | -1,-2 | 12 | 227.49999999999997 | 133 | 7 / 12 |
| T2 | -1,-2 | 10 | 175 | 112 | 7 / 12 |
| T2M | -1,-2 | 12 | 91 | 62.99999999999999 | 7 / 8 |
| T1 | -1,-1 | 8 | 62.99999999999999 | 49 | 4 / 6 |
| T0 | -1,-1 | 1 | n/a | n/a | 3 / 4 |

## Probe SwiftShader

Encode 17/17 mẫu, 64 FULL/LITE KTX2, 37863646 byte (`encode.exit=0`). Không mẫu nào thiếu trong probe. Output PNG trung gian đã bỏ sau lưu inventory/hash để giảm bằng chứng; reference lấy decode KTX2 trực tiếp, không dựa PNG đã xoá. Chỉ một Chromium, serviceWorkers blocked, MSAA off; scene nhỏ riêng, không cần game assets.

Scene gồm đường/ba loại paver, năm wall boxes, roof slope/tôn metal mask, grille/door atlas và nội thất tối, trim civic strip, curtain glass, rust panel, sáu flat-slot bollards trong một InstancedMesh, streak decal, canopy với shelter. PMREM sky gradient vào scene.environment; DirectionalLight/HemisphereLight, shadows theo profile. Bốn ô contact theo thứ tự: high sun dry, high sun wet, low sun dry, low sun wet. Ảnh không vẽ chữ.

| Profile | Placed layers / max error | Tokens / max error | Tangents symmetry Δ | Batch max diff | Byte match | GL/page lỗi | Contact |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 17 / 1/255 | 51 / 0/255 | 0/255 | 0 | True | 0/0 | T3_contact.png |
| T2 | 17 / 1/255 | 51 / 0/255 | 0/255 | 0 | True | 0/0 | T2_contact.png |
| T2M | 17 / 1/255 | 51 / 0/255 | 0/255 | 0 | True | 0/0 | T2M_contact.png |
| T1 | 17 / 1/255 | 51 / 0/255 | 0/255 | 0 | True | 0/0 | T1_contact.png |
| T0 | 16 / 1/255 | 51 / 0/255 | 0/255 | 0 | True | 0/0 | T0_contact.png |

Các phép so chỉ kiểm composition và tính nhất quán cùng pipeline decode/SwiftShader; **không kết luận màu chuẩn, FPS, frame time, draw-call performance hoặc tốc độ GPU**. Layer check đọc raw centre và so reference trong ngưỡng; mask linear đọc riêng. Tangent test có cả dấu ±X/±Z/ground và đảo hướng slope, tránh trường hợp mọi mặt phẳng vô tình đều đúng. T0 không có normal nên response bằng 0 là đúng. Batch vs attribute feed pixel-equal; all token fallback colours kiểm từ catalogue.

Pool debug sheet T3/T1: `T3_pools.png`, `T1_pools.png`; UID/cột albedo/nrao nằm trong probe.json. `diagnosticPreserved` giữ các key gfx cũ; request failures 0, shader errors 0. `stats()` được Node tính lại từ actual format/capacity/mips; tất cả row khớp.

| Profile | Allocated GPU bytes | Retained pool CPU bytes | CPU table bytes | HUD gap | Upload pending |
| --- | --- | --- | --- | --- | --- |
| T3 | 143224224 | 143219744 | 4352 | 0 | 0 |
| T2 | 56540704 | 56537248 | 3328 | 0 | 0 |
| T2M | 35810720 | 35806240 | 4352 | 0 | 0 |
| T1 | 11251104 | 11246624 | 4352 | 0 | 0 |
| T0 | 1729440 | 1726368 | 2944 | 0 | 0 |

Chi tiết pool của scene mẫu (capacity override = mẫu của pool + khoảng trống; không dùng city capacities trên software). Retained CPU table được tách riêng để không che overhead.

| Profile | Pool | Format | Capacity / used | Allocated GPU | CPU texture | CPU table | HUD gap | Path |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | albedoA:1024x1024 | BC7 | 6 / 4 | 8389792 | 8388768 | 1024 | 0 | cpu_layer_updates |
| T3 | nrao:albedoA:1024x1024 | BC7 | 6 / 4 | 8388768 | 8388768 | 0 | 0 | cpu_layer_updates |
| T3 | albedo:1024x1024 | BC7 | 8 / 6 | 11186304 | 11185024 | 1280 | 0 | cpu_layer_updates |
| T3 | nrao:albedo:1024x1024 | BC7 | 8 / 6 | 11185024 | 11185024 | 0 | 0 | cpu_layer_updates |
| T3 | albedo:2048x2048 | BC7 | 6 / 4 | 33555616 | 33554592 | 1024 | 0 | cpu_layer_updates |
| T3 | nrao:albedo:2048x2048 | BC7 | 6 / 4 | 33554592 | 33554592 | 0 | 0 | cpu_layer_updates |
| T3 | albedoA:2048x2048 | BC7 | 3 / 1 | 16777936 | 16777296 | 640 | 0 | cpu_layer_updates |
| T3 | nrao:albedoA:2048x2048 | BC7 | 3 / 1 | 16777296 | 16777296 | 0 | 0 | cpu_layer_updates |
| T3 | decal:albedoA:576x1024 | BC7 | 3 / 1 | 2360112 | 2359728 | 384 | 0 | cpu_layer_updates |
| T3 | mask:512x512 | BC7 | 3 / 1 | 1048656 | 1048656 | 0 | 0 | cpu_layer_updates |
| T2 | albedoA:1024x1024 | BC7 | 7 / 5 | 9788048 | 9786896 | 1152 | 0 | cpu_layer_updates |
| T2 | nrao:albedoA:1024x1024 | BC7 | 7 / 5 | 9786896 | 9786896 | 0 | 0 | cpu_layer_updates |
| T2 | albedo:1024x1024 | BC7 | 12 / 10 | 16779328 | 16777536 | 1792 | 0 | cpu_layer_updates |
| T2 | nrao:albedo:1024x1024 | BC7 | 12 / 10 | 16777536 | 16777536 | 0 | 0 | cpu_layer_updates |
| T2 | decal:albedoA:576x1024 | BC7 | 3 / 1 | 2360112 | 2359728 | 384 | 0 | cpu_layer_updates |
| T2 | mask:512x512 | BC7 | 3 / 1 | 1048656 | 1048656 | 0 | 0 | cpu_layer_updates |
| T2M | albedoA:512x512 | BC7 | 6 / 4 | 2098336 | 2097312 | 1024 | 0 | cpu_layer_updates |
| T2M | nrao:albedoA:512x512 | BC7 | 6 / 4 | 2097312 | 2097312 | 0 | 0 | cpu_layer_updates |
| T2M | albedo:512x512 | BC7 | 8 / 6 | 2797696 | 2796416 | 1280 | 0 | cpu_layer_updates |
| T2M | nrao:albedo:512x512 | BC7 | 8 / 6 | 2796416 | 2796416 | 0 | 0 | cpu_layer_updates |
| T2M | albedo:1024x1024 | BC7 | 6 / 4 | 8389792 | 8388768 | 1024 | 0 | cpu_layer_updates |
| T2M | nrao:albedo:1024x1024 | BC7 | 6 / 4 | 8388768 | 8388768 | 0 | 0 | cpu_layer_updates |
| T2M | albedoA:1024x1024 | BC7 | 3 / 1 | 4195024 | 4194384 | 640 | 0 | cpu_layer_updates |
| T2M | nrao:albedoA:1024x1024 | BC7 | 3 / 1 | 4194384 | 4194384 | 0 | 0 | cpu_layer_updates |
| T2M | decal:albedoA:288x512 | BC7 | 3 / 1 | 590640 | 590256 | 384 | 0 | cpu_layer_updates |
| T2M | mask:256x256 | BC7 | 3 / 1 | 262224 | 262224 | 0 | 0 | cpu_layer_updates |
| T1 | albedoA:256x256 | BC7 | 6 / 4 | 525472 | 524448 | 1024 | 0 | cpu_layer_updates |
| T1 | nrao:albedoA:256x256 | BC7 | 6 / 4 | 524448 | 524448 | 0 | 0 | cpu_layer_updates |
| T1 | albedo:256x256 | BC7 | 4 / 2 | 350400 | 349632 | 768 | 0 | cpu_layer_updates |
| T1 | nrao:albedo:256x256 | BC7 | 4 / 2 | 349632 | 349632 | 0 | 0 | cpu_layer_updates |
| T1 | albedo:512x512 | BC7 | 10 / 8 | 3497056 | 3495520 | 1536 | 0 | cpu_layer_updates |
| T1 | nrao:albedo:512x512 | BC7 | 10 / 8 | 3495520 | 3495520 | 0 | 0 | cpu_layer_updates |
| T1 | albedoA:512x512 | BC7 | 3 / 1 | 1049296 | 1048656 | 640 | 0 | cpu_layer_updates |
| T1 | nrao:albedoA:512x512 | BC7 | 3 / 1 | 1048656 | 1048656 | 0 | 0 | cpu_layer_updates |
| T1 | decal:albedoA:144x256 | BC7 | 3 / 1 | 148272 | 147888 | 384 | 0 | cpu_layer_updates |
| T1 | mask:256x256 | BC7 | 3 / 1 | 262224 | 262224 | 0 | 0 | cpu_layer_updates |
| T0 | albedoA:256x256 | BC7 | 7 / 5 | 613008 | 611856 | 1152 | 0 | cpu_layer_updates |
| T0 | albedo:256x256 | BC7 | 12 / 10 | 1050688 | 1048896 | 1792 | 0 | cpu_layer_updates |
| T0 | mask:128x128 | BC7 | 3 / 1 | 65616 | 65616 | 0 | 0 | cpu_layer_updates |

`?cost=1` / CLI `--cost` chạy thành công: True, không page/shader/GL lỗi; software mode chủ động không xuất thời gian. Mode vẽ full-screen N passes/variant, timer query chỉ cho host phù hợp. `fabricMaterial()` là hàm module-local có game setup phụ thuộc; XH1 phải so reference trong game, không sao chép shader reference để giả lập.

## Tests, isolation và diff

Lệnh whole-suite cho cả worktree base/candidate: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`; so lỗi theo tên, không chỉ tổng số. Bản candidate interim được giữ riêng. Một lần chạy foreground sau đó bị SIGTERM (exit 143) trước tổng kết; log tests_interrupted.txt được giữ, không tính là pass. Final được chạy lại bằng supervisor nền độc lập; bảng dưới dùng final tree.

| Run | Tests | Pass | Fail | Skip | Todo | Thời gian test ms |
| --- | --- | --- | --- | --- | --- | --- |
| base | 2182 | 2067 | 9 | 105 | 1 | 805216.866231 |
| final | 2199 | 2083 | 10 | 105 | 1 | 795383.735577 |
| XB3 riêng | 17 | 17 | 0 | 0 | 0 | 1444.298493 |

Lỗi base giữ nguyên:

- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
- J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
- X0a all static shader targets exist
- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- all shipped VI/EN keys and text are complete and intact
- every J11 CSS rule excludes the desktop HUD
- two generator runs produce byte-identical checked-in outputs

Lỗi mới theo tên:

- vendor integrity, inert runtime imports, game isolation and WebGL2-only new code

Assertion `tests/gfx_ktx2.test.mjs:200` quét mọi file js và cấm import textures/tex_formats ngoài hai file chính. Đó là invariant isolation của X0e trước consumer, trái yêu cầu task XB3 “Import X0e modules”; XB3 không đổi game import. Giữ import ES module trực tiếp và assertion gốc, không dynamic-obfuscation, không sửa file ngoài allowlist. Cần owner X0e giới hạn test về existing game modules hoặc cho phép consumer GFX2. **Acceptance 7 “no new failures” chưa đạt; đây là lý do không ghi GO.**

| waterbfs | Reachable | Exit |
| --- | --- | --- |
| base | 5 | 0 |
| final | 5 | 0 |

Không chạy diag theo task (không đổi game module); host chạy diag/tour khi merge. Static: existing game importers 0, imports ngoài three/gfx 0, WebGL1 matches 0, forbidden diff paths 0. KNOWLEDGE prefix byte-identical = True. Tổng evidence regular files tại phép kiểm: 45554400 byte (43.444 MiB), dưới giới hạn task. Không commit raster/KTX2/sample, không push/deploy/install.

`git diff --stat noibo` (sau stage tài liệu):

```text
KNOWLEDGE.md                                       |    27 +
 content/gfx/material_residency.json                |  7570 ++++++++
 content/gfx/materials.json                         | 17855 +++++++++++++++++++
 content/gfx/provenance.json                        |  8003 +++++++++
 docs/XB3_REPORT.md                                 |   553 +
 docs/gfx/XB3_MATERIALS.md                          |   267 +
 js/gfx/materials/chunks.js                         |    14 +
 js/gfx/materials/city_pbr.js                       |   243 +
 js/gfx/materials/decal.js                          |    21 +
 js/gfx/materials/library.js                        |   150 +
 js/gfx/materials/pool.js                           |    62 +
 js/gfx/materials/tokens.js                         |    51 +
 js/gfx/materials/trim.js                           |     9 +
 js/gfx/materials/wet.js                            |    13 +
 .../gfx_xb3/design/XD1/data/materials_tk.json      |   161 +
 .../gfx_xb3/design/XD2-F10-12/data/materials.json  |     1 +
 .../gfx_xb3/design/XD2-F10-12/img/index.json       |     3 +
 .../gfx_xb3/design/XD2-F10-12/listing.json         |     3 +
 .../gfx_xb3/design/XD2-f123/data/materials.json    |     1 +
 .../gfx_xb3/design/XD2-f123/img/index.json         |     3 +
 .../fixtures/gfx_xb3/design/XD2-f123/listing.json  |     3 +
 .../design/XD2-f456/data/materials_f456.json       |     1 +
 tests/fixtures/gfx_xb3/design/XD2-f456/index.json  |     3 +
 .../fixtures/gfx_xb3/design/XD2-f456/listing.json  |     3 +
 tests/fixtures/gfx_xb3/design/XD5/data/decals.json |    14 +
 .../gfx_xb3/design/XD5/data/materials.json         |    16 +
 tests/fixtures/gfx_xb3/design/XD5/data/tk.json     |    10 +
 tests/fixtures/gfx_xb3/design/XD5/index.json       |    15 +
 tests/fixtures/gfx_xb3/design/XD5/listing.json     |    20 +
 .../gfx_xb3/design/xd2-f789/data/tk_extra.json     |     1 +
 tests/fixtures/gfx_xb3/design/xd2-f789/index.json  |     3 +
 .../fixtures/gfx_xb3/design/xd2-f789/listing.json  |     3 +
 tests/fixtures/gfx_xb3/kits/index.json             |     3 +
 tests/fixtures/gfx_xb3/xd6/data/xd6_look.json      |    36 +
 tests/gfx_xb3_budget.test.mjs                      |    19 +
 tests/gfx_xb3_catalog.test.mjs                     |    33 +
 tests/gfx_xb3_pool.test.mjs                        |    32 +
 tests/gfx_xb3_programs.test.mjs                    |    65 +
 tests/gfx_xb3_pure.test.mjs                        |    35 +
 tests/gfx_xb3_static.test.mjs                      |    20 +
 tools/gfx/build_materials.mjs                      |   128 +
 tools/gfx/material_budget.mjs                      |    89 +
 tools/qa/gfx/xb3_probe.html                        |   158 +
 tools/qa/gfx/xb3_probe.mjs                         |    65 +
 44 files changed, 35785 insertions(+)
```

## Decisions taken

- T0 theo T1: cutout opaque; poster T1 không tạo, decal T0 không tạo. Poster output alpha=1 sau cutoff, vẫn dùng fixed decal blend/depth state để không tăng program.
- Opaque/cut vertexColors luôn bật; side/shadowSide cố định; solid cut shadows không custom depth. Trong probe group shadow của bollards tắt, các wall/plain casters bật theo profile; scene khác cần warm shadow variants thực.
- Layer table dùng 8 hàng và hai flat slots mỗi material pair; noNrao flag riêng cho card X0e, giữ slot pairing.
- Batched feed piggyback matrices texture có kiểm layout/capacity, không thêm sampler đổi theo draw; nếu resize/copy thì dựng lại feed.
- Non-tiling clamp tới tâm texel; shader world-box chọn dominant signed axis và derivative frame cho authored UV. Near-detail chỉ các token render/plaster/stucco/concrete/asphalt/soil, không áp gạch/paver/roof clay/trim/cut.
- Pool không có capacity trong residency reserve zero và acquire báo overflow; optional ground-decal shapes/T0 non-ground cần consumer lập capacity budget riêng. Mask pool allocate khi XB4d gọi.
- Không tự sửa design/token/provenance, không giảm tập upper bound để “vừa”; không né assertion X0e để whole-suite xanh giả.

## Self-critique và Claude decides

Các con số có thể che chất lượng kém hơn trong game: luminance clamp làm paint bão hòa bị lệch/giảm sắc độ; world-box có seam ở bevel và đổi dominant axis; ETC1S có thể banding trong gradient/texture lớn; T1 mất biến thiên roughness; albedo-only cards giữ baked lighting; global vertical wetness chưa có windward/leeward và dry-time simulation. CPU fallback giữ thêm texture bytes trên heap là rủi ro điện thoại, dù probe scene nhỏ đạt. World residency upper bound rất bảo thủ nhưng vượt trần thật theo hợp đồng đã chọn. Shader cố định chỉ trong cùng session state; đổi fog/light/environment types sau warm có thể tạo engine variants.

Claude quyết định: (1) mapping alias/refinement, các wet mismatch và plastic typ/light; (2) bổ sung visual check cho package bị từ chối, xử lý UID trùng scanner tại nguồn, thống nhất XD5 decal counts và XD2 tint note; (3) chọn phương án residency được phép — ví dụ mip diagnostic — trước tích hợp phố; (4) phối hợp X0a sửa copy-array/sRGB, X0b sửa mip HUD và X0e sửa isolation test. Các quyết định đó chưa được tự áp hoặc coi là đã kiểm trên GPU thật.

## Still open / handoff

- X0a: compressed-array destination + sRGB target conversion; chạy lại no-copy path và CPU retention trên GPU thật. X0b: HUD full-chain khi mip.data vắng.
- X0e: assertion isolation cho consumer XB3; full texture publication/quality gates và provenance thiếu.
- XB2/XB4-H: GFX2 wiring, chọn profile, lease theo cell, drain tick trước hiển thị, prepare bắt buộc; truyền WEATHER_WET_U và registerWarm; giữ scene.environment identity. XB2 canyon AO qua color trắng mặc định; emit/window glow thuộc XB2/XB4c.
- XB4a/c/d: chunk registration trước warm; cloud/direct light và grid/reflectedLight; masks/puddles, dry time, windward/leeward. XB4b: cut shadows hiện solid.
- REL2/XB11: Pages content/gfx/materials.json + material_residency.json (và provenance theo policy), X0e textures manifest/WASM/KTX2 publication.
- XB10/XH1: review constants provisional/detail, actual scene/GPU budgets và shader cost với facade reference trong game.
- DESIGN: toàn bộ alias/wet mismatch lists ở trên và nguồn exclusions trong catalogue.

Commit order đã thực hiện: test đỏ → catalogue → pure/pool/table → PBR/decal + compile smoke → residency → Batched feed → probe/hardening → report/API/KNOWLEDGE. Không cắt item 8.

STATUS: PARTIAL: đã xong các hạng mục commit 1–8; còn cổng whole-suite X0e, quyết định residency vượt trần và bàn giao vendor upload/host GPU trước tích hợp game
