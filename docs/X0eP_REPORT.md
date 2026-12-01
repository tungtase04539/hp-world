# X0eP — thư viện KTX2 FULL + LITE trên host (07/11/2026)

Đã xử lý xong 628 row đủ điều kiện; 552 row / 1958 tệp KTX2 được ghi vào manifest. Đây là gói ứng viên trên đĩa, **chưa được phép publish**. Không commit/copy vào assets-storage, không tạo content/gfx/textures.json, không sửa ASSETS_SHA và không push.

Runbook: docs/gfx/X0e_PIPELINE.md. Worktree: C:/Users/Admin/hp-world-work/phaseD/jobs/wt/X0eP; branch fix/X0eP; base 629f781f1978e227352215c9f356adb30debaf7a; code sau đồng bộ d37acd758d9b6d18f9e9920c5031f1b6dac27610. X0eT: đã thấy NOIBO_MERGED X0eT, fast-forward noibo và chạy lại bước 2 (xem gfx/x0et-merge.json, merge-x0et.log và pipeline-stages.json).

## Đầu vào và lựa chọn

npm ci đã chạy trong server/ và tools/qa/ của chính worktree này; sharp 0.35.5, esbuild 0.28.2 và playwright-core 1.48.2. Node v24.15.0. Log: C:/Users/Admin/hp-world-work/gfx/npm-ci-server.log, npm-ci-qa.log.

Khôi phục 5 listing.json nguyên bản từ box-attach/X0e-in; toàn bộ 736/736 PNG (5,127,974,173 byte) khớp SHA-256, kích thước/PNG metadata và listing. Không resample hay sửa PNG nguồn. Bản ghi f789 đã có thực tại C:\Users\Admin\hp-world-work\gfx\design\xd2-f789\qc\textcheck.json; SHA-256 56187e1cb84cc07ad343218af6a8eb8c9363018de7b6f87e8ce715868b6b1e23; 83 pass / 5 fail. Chi tiết: C:/Users/Admin/hp-world-work/gfx/source-audit.json.

Plan nguồn: 643 accepted, 88 loại thường, 5 refused; lý do refused {"VISUAL_CHECK_FAIL":5}, loại thường {"look_reference_not_texture":32,"original_or_rejected":56}. Mỗi PNG được hạch toán, không collision UID/path. VISUAL_CHECK_FAIL ở năm row này là do **bản ghi review thật ghi fail**, không phải được phép suy ra pass từ status:ok.

Quyết định owner B được thực thi bằng C:/Users/Admin/hp-world-work/gfx/accepted-catalog.json: giữ đúng 68 f789 non-hero pass; hoãn 15 hero pass, giữ nguyên 5 fail bị từ chối. Canonical plan.json vẫn là đầu ra nguyên trạng của --plan; không xoá errors hay sửa provenance trong plan. --run nguyên lệnh runbook trả lỗi vì năm refusal (ingest-strict-*.log); lần mã hoá dùng thêm --catalog accepted-catalog.json được CLI hỗ trợ, chỉ chứa 628 row đủ điều kiện.

| Package | Listing PNG | Plan accepted | Loại thường | Refused | Hero hoãn B | Encode accepted |
|---|---:|---:|---:|---:|---:|---:|
| XD5 | 349 | 349 | 0 | 0 | 0 | 293 |
| XD2-f123 | 117 | 89 | 28 | 0 | 0 | 86 |
| XD2-f456 | 60 | 53 | 7 | 0 | 0 | 49 |
| xd2-f789 | 102 | 83 | 14 | 5 | 15 | 64 |
| XD2-F10-12 | 108 | 69 | 39 | 0 | 0 | 60 |

Kết quả ingest: {"ok":552,"quality_reject":76}. 76 row bị gate xử lý/encode từ chối được giữ QC và contact chẩn đoán, không vào manifest. Phép đo fail theo gate: {"albedo_luma":81,"coverage":8,"mask_luma":15}; số UID theo từng gate: {"albedo_luma":54,"coverage":8,"mask_luma":14} (một UID có thể có nhiều gate/mip fail). Chi tiết số đo trong final-evidence.json.

- XD2-F10-12/f10_ground_yard_cement: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f10_ground_yard_cement.json
- XD2-F10-12/f10_wall_breeze_block: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f10_wall_breeze_block.json
- XD2-F10-12/f10_wall_render_raw: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f10_wall_render_raw.json
- XD2-F10-12/f11_ground_granite_drive: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f11_ground_granite_drive.json
- XD2-F10-12/f11_ground_lawn: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f11_ground_lawn.json
- XD2-F10-12/f11_wall_granite_grey: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f11_wall_granite_grey.json
- XD2-F10-12/f11_wall_granite_red: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f11_wall_granite_red.json
- XD2-F10-12/f12_site_dust_net: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f12_site_dust_net.json
- XD2-F10-12/f12_temp_tarp_blue: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-F10-12/f12_temp_tarp_blue.json
- XD2-f123/xd2_fs_railing_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-f123/xd2_fs_railing_b.json
- XD2-f123/xd2_fv_wall_crepi_grey: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-f123/xd2_fv_wall_crepi_grey.json
- XD2-f123/xd2_tn_granite_grey: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-f123/xd2_tn_granite_grey.json
- XD2-f456/f4_breeze_block: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-f456/f4_breeze_block.json
- XD2-f456/f4_decal_streaks: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-f456/f4_decal_streaks.json
- XD2-f456/f4_trim_cage: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-f456/f4_trim_cage.json
- XD2-f456/f5_trim_fins_rails: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD2-f456/f5_trim_fins_rails.json
- xd2-f789/gfx_xd2_civ_granite_grey_cladding: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/xd2-f789/gfx_xd2_civ_granite_grey_cladding.json
- xd2-f789/gfx_xd2_civ_granite_red_polished: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/xd2-f789/gfx_xd2_civ_granite_red_polished.json
- xd2-f789/gfx_xd2_tmp_laterite_wall: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/xd2-f789/gfx_xd2_tmp_laterite_wall.json
- xd2-f789/gfx_xd2_tmp_stone_bluegrey_plinth: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/xd2-f789/gfx_xd2_tmp_stone_bluegrey_plinth.json
- XD5/dec_damp_kick: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/dec_damp_kick.json
- XD5/dec_poster_gym: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/dec_poster_gym.json
- XD5/fabric_canvas_blue_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/fabric_canvas_blue_a.json
- XD5/fabric_canvas_blue_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/fabric_canvas_blue_b.json
- XD5/grass_clover: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/grass_clover.json
- XD5/grass_lawn_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/grass_lawn_a.json
- XD5/grass_lawn_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/grass_lawn_b.json
- XD5/grass_leaflitter: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/grass_leaflitter.json
- XD5/grass_patchy: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/grass_patchy.json
- XD5/grass_wild: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/grass_wild.json
- XD5/gravel_ballast: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/gravel_ballast.json
- XD5/gravel_crushed_grey: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/gravel_crushed_grey.json
- XD5/gravel_fine_path: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/gravel_fine_path.json
- XD5/gravel_port_yard: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/gravel_port_yard.json
- XD5/ke_concrete_revetment_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/ke_concrete_revetment_b.json
- XD5/ke_cut_granite_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/ke_cut_granite_a.json
- XD5/ke_cut_granite_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/ke_cut_granite_b.json
- XD5/ke_riprap: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/ke_riprap.json
- XD5/ke_rubble_stone_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/ke_rubble_stone_a.json
- XD5/ke_rubble_stone_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/ke_rubble_stone_b.json
- XD5/kerb_concrete_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/kerb_concrete_b.json
- XD5/kerb_granite_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/kerb_granite_a.json
- XD5/kerb_granite_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/kerb_granite_b.json
- XD5/mask_dirt_edge: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_dirt_edge.json
- XD5/mask_drip_edge: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_drip_edge.json
- XD5/mask_grunge1: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_grunge1.json
- XD5/mask_grunge2: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_grunge2.json
- XD5/mask_puddle_big: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_big.json
- XD5/mask_puddle_cluster: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_cluster.json
- XD5/mask_puddle_crack: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_crack.json
- XD5/mask_puddle_long: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_long.json
- XD5/mask_puddle_market: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_market.json
- XD5/mask_puddle_pothole: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_pothole.json
- XD5/mask_puddle_ruts: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_ruts.json
- XD5/mask_puddle_sheet: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_sheet.json
- XD5/mask_puddle_splotch: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_puddle_splotch.json
- XD5/mask_wet_streak: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/mask_wet_streak.json
- XD5/metal_rust_heavy: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/metal_rust_heavy.json
- XD5/paver_granite_slab_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/paver_granite_slab_a.json
- XD5/paver_granite_slab_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/paver_granite_slab_b.json
- XD5/paver_terrazzo_tile_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/paver_terrazzo_tile_b.json
- XD5/road_concrete_slab_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/road_concrete_slab_b.json
- XD5/road_setts_granite_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/road_setts_granite_a.json
- XD5/road_setts_granite_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/road_setts_granite_b.json
- XD5/soil_garden: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/soil_garden.json
- XD5/trim_collective: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/trim_collective.json
- XD5/wall_granite_cladding_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_granite_cladding_a.json
- XD5/wall_granite_cladding_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_granite_cladding_b.json
- XD5/wall_plaster_rough_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_plaster_rough_a.json
- XD5/wall_plaster_rough_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_plaster_rough_b.json
- XD5/wall_render_grey_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_render_grey_a.json
- XD5/wall_render_grey_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_render_grey_b.json
- XD5/wall_tile_stonelook_grey: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_tile_stonelook_grey.json
- XD5/wall_washedstone_grey_a: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_washedstone_grey_a.json
- XD5/wall_washedstone_grey_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_washedstone_grey_b.json
- XD5/wall_washedstone_pink_b: quality_reject; QC C:/Users/Admin/hp-world-work/gfx/ktx2/qc/XD5/wall_washedstone_pink_b.json

Warnings của source plan: 12 NO_NOMINAL_STRIPS: 8 f789 trim đã hoãn theo B và 4 trim XD2-F10-12 thiếu strip count tác giả. Không bịa counts/bounds; cần XB2 cung cấp authored bounds trước khi dùng theo strip. UID trong plan.json.

Năm bản ghi visual fail:

- xd2-f789/gfx_xd2_mkt_concrete_floor_stained: result=fail; xem nguyên nhận xét trong qc/textcheck.json. Adapter giữ refusal VISUAL_CHECK_FAIL.
- xd2-f789/gfx_xd2_civ_washed_stone_beige: result=fail; xem nguyên nhận xét trong qc/textcheck.json. Adapter giữ refusal VISUAL_CHECK_FAIL.
- xd2-f789/gfx_xd2_civ_cement_tile_pattern: result=fail; xem nguyên nhận xét trong qc/textcheck.json. Adapter giữ refusal VISUAL_CHECK_FAIL.
- xd2-f789/gfx_xd2_civ_acp_panel_silver: result=fail; xem nguyên nhận xét trong qc/textcheck.json. Adapter giữ refusal VISUAL_CHECK_FAIL.
- xd2-f789/gfx_xd2_civ_brick_red_paver_yard: result=fail; xem nguyên nhận xét trong qc/textcheck.json. Adapter giữ refusal VISUAL_CHECK_FAIL.

Mười lăm hero hoãn theo B:

- xd2-f789/gfx_xd2_civ_stucco_ochre_fr
- xd2-f789/gfx_xd2_civ_stucco_ochre_fr_aged
- xd2-f789/gfx_xd2_civ_render_cream_paint
- xd2-f789/gfx_xd2_civ_render_paleblue_paint
- xd2-f789/gfx_xd2_civ_render_mint_paint
- xd2-f789/gfx_xd2_civ_trim_colonial
- xd2-f789/gfx_xd2_civ_trim_socialist
- xd2-f789/gfx_xd2_civ_trim_contemporary
- xd2-f789/gfx_xd2_mkt_trim_shed
- xd2-f789/gfx_xd2_mkt_trim_hall
- xd2-f789/gfx_xd2_tmp_limewash_yellow
- xd2-f789/gfx_xd2_tmp_limewash_white_aged
- xd2-f789/gfx_xd2_tmp_trim_roof
- xd2-f789/gfx_xd2_tmp_trim_wood
- xd2-f789/gfx_xd2_tmp_trim_gate

24 alpha row f789 bắt buộc theo runbook X0eT: 24/24 có FULL/LITE KTX2 sau source gate; 24/24 đủ albedo probes ở cả hai capability set và T3/T2/T2M/T1/T0. Trong đó 16 UID có 44 phép đo BC7 fail. Xem từng UID/profile/capability tại C:/Users/Admin/hp-world-work/gfx/final-evidence.json.

## File và ngân sách

FULL: **596,999,780 byte** (569.343 MiB). LITE: **155,434,729 byte** (148.234 MiB). Tổng: 752,434,509 byte. Đây là byte tải/lưu trữ, khác bộ nhớ sau transcode.

| TIER/profile | Biến thể | Byte tải toàn bộ catalogue encoded | Stress desktop MiB | Stress phone MiB | Budget MiB | Kết quả stress |
|---|---|---:|---:|---:|---:|---|
| T3 | FULL | 596,999,780 | 453.336 | 368.002 | 384 | FAIL |
| T2 | FULL | 596,999,780 | 133.336 | 133.336 | 256 | PASS |
| T2M | LITE | 155,434,729 | 113.336 | 92.002 | 96 | FAIL |
| T1 | LITE | 155,434,729 | 28.336 | 24.669 | 48 | PASS |
| T0 | LITE | 155,434,729 | 8.336 | 8.336 | 16 | PASS |

budget.json là đầu ra nguyên trạng của tex_budget.mjs --catalog plan.json. Nó chọn 40 material nặng nhất + 20 decal/poster, không phải tất cả texture resident cùng lúc. T3 desktop và T2M desktop vượt budget; exit 1 được giữ. Không tự giảm mip hoặc nới budget. Budget của catalogue B riêng tại budget-package.json: pass=false. js/gfx/budget.js không bị chỉnh trong X0eP. Số all-library residency chỉ để kiểm inventory có trong package-audit.json; XB3 vẫn phải đo tập resident cell thật.

X0eT báo reduced residency của catalogue B đạt 10/10; đó là phép chọn/đếm resident khác generic stress ở trên. Stress của riêng manifest encoded (budget-encoded.json): pass=false. Không thay budget hoặc tự áp dụng extra mip được tool gợi ý.

| Profile | Encoded desktop MiB | Encoded phone MiB | Budget MiB | Kết quả |
|---|---:|---:|---:|---|
| T3 | 453.336 | 365.335 | 384 | FAIL |
| T2 | 133.336 | 133.336 | 256 | PASS |
| T2M | 113.336 | 91.335 | 96 | FAIL |
| T1 | 28.336 | 24.169 | 48 | PASS |
| T0 | 8.336 | 8.336 | 16 | PASS |

## Gates và tính toàn vẹn

node --import ./tests/net/register.mjs --test tests/gfx_ktx2*.test.mjs: 18 tests, 17 pass, 1 fail, **0 skip**; sáu ca image/ingest có chạy, không MODULE_NOT_FOUND sharp. Fail kế thừa tại tests/gfx_ktx2.test.mjs:221: isolation assertion gặp js/gfx/xb4_install.js đã import tex_formats.js trong tree tích hợp. Không sửa test hoặc production code để làm xanh. Log cuối C:/Users/Admin/hp-world-work/gfx/tests-gfx-ktx2-final.tap; log trước merge C:/Users/Admin/hp-world-work/gfx/tests-gfx-ktx2.tap (17/18, 0 skip).

Calibration 11/11 pass, 40 file / 29,644,712 byte. samples_table.json được tái sinh bằng ingest --only cho đúng 11 UID của X0e-in/samples/MANIFEST.json, jobs=2, contacts; rồi sao bản đo thật sang C:/Users/Admin/hp-world-work/gfx/x0e-evidence/samples_table.json. Plan dùng bản đo đó. Không nhận deterministic toàn thư viện: lệnh host không bật --check-determinism.

Kiểm package: pass=true; 1958 file được kiểm SHA-256/bytes/magic, FULL/LITE twins, path/map refs, encoding/transfer, size/mip/1 layer, cache key và provenance. 3916 source-quality measurements ở L0/L2; 0 measurement fail trong rows được manifest nhận. NRAO 1708 measurement: max mean 1.631826° (gate ≤3°), max p99 6.116225° (≤12°), min roughness 45.712256 dB và AO 37.001828 dB (cả hai ≥36 dB). QC của rows bị từ chối được báo riêng phía trên, không bị che bởi các thống kê accepted.

Seam của rows accepted: max ratio 0.308287, gate ≤1.5. Bảng source dưới đây gồm FULL/LITE, mip 0/2; coverage áp dụng cho cutout/decal theo verifier. Alpha metal/AO là dữ liệu, không phải opacity.

| Source map/kind | Checks | Min luma PSNR dB | Gate luma dB | Max coverage mismatch (gate ≤1%) |
|---|---:|---:|---|---:|
| albedo | 1592 | 32.029872 | 32 | — |
| nrao | 1708 | 40.390085 | normal/roughness/AO như trên | — |
| decal | 380 | 31.869037 | 30 | 0.866699% |
| cutout | 224 | 33.446765 | 32 | 0.927830% |
| mask | 12 | 34.137515 | 34 | — |

RGBA ≥45 dB trên đủ bốn kênh, coverage mismatch ≤1%: 9790 phép đo row/map/profile, 9554 pass / **236 fail**; 138 batch, mỗi batch ≤8 row, một Chromium/SwiftShader tại một thời điểm. Hai capability set: phone ETC2/ASTC rồi desktop BC7. Target thực: {"ETC2_RGBA":1075,"ASTC_4x4":2135,"ETC2_RGB":1685,"BC7":4895}. Raw GPU RGBA8 / direct runtime RGBA32 / BC7 khi áp dụng được nén gzip kèm hashes; ktx2_probe_review.mjs chạy lại từng batch, giữ verdict gốc.

Windows SwiftShader công bố đủ ASTC/ETC/BPTC nên probe mặc định chọn phone targets. Pass desktop dùng QA-only playwright-desktop-caps.mjs để ẩn ASTC/ETC/ETC1 và chọn BPTC thực sự đã hỗ trợ. Không thêm capability giả; không sửa runtime, pixel, encoder, rules hoặc gate. Các case BC7 mới có cả RGB dưới 45 dB; không quy toàn bộ fail thành alpha. Không dùng RGB riêng, tolerance hay kết quả UASTC research để miễn gate. Đây là kiểm chức năng CPU software, không phải nghiệm thu GPU vật lý/FPS.

| Capability test (CPU) | Rows | Measurements | Pass | Fail | UID có fail |
|---|---:|---:|---:|---:|---:|
| phone | 552 | 4895 | 4895 | 0 | 0 |
| desktop | 552 | 4895 | 4659 | 236 | 89 |

Coverage/replay toàn ma trận: true. Format/size/mip/byte đúng 138/138 batch; array layer/byte/RGBA 276/276 pass; off-main-thread 138/138; không page/request error 138/138; sentinel/dispose/refuse incompatible array 138/138.

Chi tiết raw/replay: C:/Users/Admin/hp-world-work/gfx/x0eP-evidence/probes/summary.json; dữ liệu trong hai root probes/batch-*/evidence/ và probes-desktop/batch-*/evidence/ (probe.json, review.json, readbacks/). Summary cũng có tại C:/Users/Admin/hp-world-work/gfx/ktx2/qc/rgba45-summary.json. Page/request errors và replay exit code từng batch được giữ, kể cả batch không đạt. PW_PATH của pass desktop trỏ C:/Users/Admin/hp-world-work/gfx/playwright-desktop-caps.mjs; CHROME_PATH trỏ Chrome đã cài. Commands và timeout từng batch ở *-capture.log.result.json / *-review.log.result.json.

| UID/map | Profile | Variant/mip | Target | RGBA dB | RGB dB | Alpha dB | Coverage mismatch |
|---|---|---|---|---:|---:|---:|---:|
| XD5/door_grille_folding_a/albedo | T3 | full/0 | BC7 | 44.184508 | 51.905149 | 38.752593 | 0.317001% |
| XD5/door_grille_folding_a/albedo | T2 | full/0 | BC7 | 44.184508 | 51.905149 | 38.752593 | 0.317001% |
| XD5/door_grille_folding_a/albedo | T2M | lite/0 | BC7 | 44.646120 | 50.827668 | 39.490976 | 0.130463% |
| XD5/door_grille_folding_a/albedo | T1 | lite/1 | BC7 | 44.301644 | 49.084067 | 39.526702 | 0.057983% |
| XD5/door_grille_folding_a/albedo | T0 | lite/1 | BC7 | 44.301644 | 49.084067 | 39.526702 | 0.057983% |
| XD2-F10-12/f10_decal_wall_grime/albedo | T2M | lite/0 | BC7 | 44.846939 | 43.597551 | Infinity | 0.000000% |
| XD5/trim_civic/albedo | T1 | lite/1 | BC7 | 43.796438 | 51.680730 | 38.341271 | 0.168991% |
| XD2-F10-12/f10_decal_wall_grime/albedo | T1 | lite/1 | BC7 | 44.694935 | 43.445547 | Infinity | 0.000000% |
| XD5/trim_civic/albedo | T0 | lite/2 | BC7 | 42.151761 | 50.387147 | 36.649947 | 0.119019% |
| XD2-F10-12/f10_decal_wall_grime/albedo | T0 | lite/1 | BC7 | 44.694935 | 43.445547 | Infinity | 0.000000% |
| XD2-F10-12/f10_roof_ton_painted_red/albedo | T3 | full/0 | BC7 | 42.703826 | 48.456929 | 37.649134 | 0.314999% |
| XD2-F10-12/f10_roof_ton_rusty/albedo | T3 | full/0 | BC7 | 43.740591 | 51.177187 | 38.351499 | 0.975800% |
| XD2-F10-12/f10_roof_ton_painted_red/albedo | T2 | full/0 | BC7 | 42.703826 | 48.456929 | 37.649134 | 0.314999% |
| XD2-F10-12/f10_roof_ton_rusty/albedo | T2 | full/0 | BC7 | 43.740591 | 51.177187 | 38.351499 | 0.975800% |
| XD2-F10-12/f10_roof_ton_painted_red/albedo | T2M | lite/0 | BC7 | 43.044601 | 48.510455 | 38.064514 | 0.185776% |
| XD2-F10-12/f10_roof_ton_rusty/albedo | T2M | lite/0 | BC7 | 44.458445 | 50.754044 | 39.278548 | 0.556564% |
| XD2-F10-12/f10_roof_ton_painted_red/albedo | T1 | lite/1 | BC7 | 43.895118 | 50.417184 | 38.668345 | 0.187683% |
| XD2-F10-12/f10_roof_ton_rusty/albedo | T1 | lite/1 | BC7 | 44.118981 | 50.603464 | 38.899785 | 0.607300% |
| XD2-F10-12/f10_roof_ton_painted_red/albedo | T0 | lite/1 | BC7 | 43.895118 | 50.417184 | 38.668345 | 0.187683% |
| XD2-F10-12/f10_roof_ton_rusty/albedo | T0 | lite/1 | BC7 | 44.118981 | 50.603464 | 38.899785 | 0.607300% |
| XD2-F10-12/f11_atlas_railings/albedo | T2M | lite/0 | BC7 | 44.020212 | 42.770825 | Infinity | 0.000000% |
| XD2-F10-12/f11_atlas_railings/albedo | T1 | lite/1 | BC7 | 42.119048 | 40.869661 | Infinity | 0.000000% |
| XD2-F10-12/f11_atlas_railings/albedo | T0 | lite/1 | BC7 | 42.119048 | 40.869661 | Infinity | 0.000000% |
| XD2-F10-12/f12_site_atlas_frames/albedo | T3 | full/0 | BC7 | 43.939999 | 42.690611 | Infinity | 0.000000% |
| XD2-F10-12/f12_site_atlas_frames/albedo | T2 | full/0 | BC7 | 43.939999 | 42.690611 | Infinity | 0.000000% |
| XD2-F10-12/f12_site_atlas_frames/albedo | T2M | lite/0 | BC7 | 42.724769 | 41.475381 | Infinity | 0.000000% |
| XD2-F10-12/f12_petrol_fascia_bands/albedo | T1 | lite/2 | BC7 | 40.233624 | 38.984237 | Infinity | 0.000000% |
| XD2-F10-12/f12_site_atlas_frames/albedo | T1 | lite/1 | BC7 | 40.005215 | 38.755827 | Infinity | 0.000000% |
| XD2-F10-12/f12_petrol_fascia_bands/albedo | T0 | lite/2 | BC7 | 40.233624 | 38.984237 | Infinity | 0.000000% |
| XD2-F10-12/f12_site_atlas_frames/albedo | T0 | lite/1 | BC7 | 40.005215 | 38.755827 | Infinity | 0.000000% |
| XD2-f123/xd2_fs_details/albedo | T1 | lite/1 | BC7 | 43.481423 | 49.244153 | 38.424336 | 0.056458% |
| XD2-f123/xd2_fs_details/albedo | T0 | lite/1 | BC7 | 43.481423 | 49.244153 | 38.424336 | 0.056458% |
| XD2-f123/xd2_fs_railing_a/albedo | T3 | full/0 | BC7 | 44.677244 | 55.219073 | 38.954120 | 0.076866% |
| XD2-f123/xd2_fs_railing_a/albedo | T2 | full/0 | BC7 | 44.677244 | 55.219073 | 38.954120 | 0.076866% |
| XD2-f123/xd2_fs_railing_a/albedo | T2M | lite/0 | BC7 | 41.268038 | 53.133924 | 35.464747 | 0.159836% |
| XD2-f123/xd2_fs_railing_a/albedo | T1 | lite/1 | BC7 | 38.405540 | 52.114911 | 32.525848 | 0.331116% |
| XD2-f123/xd2_fs_trim_a/albedo | T1 | lite/2 | BC7 | 44.844836 | 43.595449 | Infinity | 0.000000% |
| XD2-f123/xd2_fs_railing_a/albedo | T0 | lite/1 | BC7 | 38.405540 | 52.114911 | 32.525848 | 0.331116% |
| XD2-f123/xd2_fs_trim_a/albedo | T0 | lite/2 | BC7 | 44.844836 | 43.595449 | Infinity | 0.000000% |
| XD2-f123/xd2_fs_windows_bluegrey/albedo | T1 | lite/1 | BC7 | 43.974508 | 50.272579 | 38.794084 | 0.033569% |
| XD2-f123/xd2_fs_windows_brown/albedo | T1 | lite/1 | BC7 | 42.144124 | 50.094624 | 36.679831 | 0.079346% |
| XD2-f123/xd2_fs_windows_bluegrey/albedo | T0 | lite/1 | BC7 | 43.974508 | 50.272579 | 38.794084 | 0.033569% |
| XD2-f123/xd2_fs_windows_brown/albedo | T0 | lite/1 | BC7 | 42.144124 | 50.094624 | 36.679831 | 0.079346% |
| XD2-f123/xd2_fv_doors_gates/albedo | T2M | lite/0 | BC7 | 44.052060 | 51.921374 | 38.598980 | 0.177383% |
| XD2-f123/xd2_fv_fence_balustrade/albedo | T2M | lite/0 | BC7 | 42.643849 | 52.169906 | 37.002626 | 0.054932% |
| XD2-f123/xd2_fs_windows_green/albedo | T1 | lite/1 | BC7 | 43.388241 | 49.475717 | 38.254120 | 0.073242% |
| XD2-f123/xd2_fs_windows_mint/albedo | T1 | lite/1 | BC7 | 42.407143 | 50.159827 | 36.970596 | 0.054932% |
| XD2-f123/xd2_fv_doors_gates/albedo | T1 | lite/1 | BC7 | 42.310053 | 50.941143 | 36.760514 | 0.138855% |
| XD2-f123/xd2_fv_fence_balustrade/albedo | T1 | lite/1 | BC7 | 40.999243 | 50.984051 | 35.318460 | 0.125122% |
| XD2-f123/xd2_fv_ridge_atlas/albedo | T1 | lite/1 | BC7 | 44.928009 | 52.117566 | 39.578886 | 0.027466% |
| XD2-f123/xd2_fs_windows_green/albedo | T0 | lite/1 | BC7 | 43.388241 | 49.475717 | 38.254120 | 0.073242% |
| XD2-f123/xd2_fs_windows_mint/albedo | T0 | lite/1 | BC7 | 42.407143 | 50.159827 | 36.970596 | 0.054932% |
| XD2-f123/xd2_fv_doors_gates/albedo | T0 | lite/1 | BC7 | 42.310053 | 50.941143 | 36.760514 | 0.138855% |
| XD2-f123/xd2_fv_fence_balustrade/albedo | T0 | lite/1 | BC7 | 40.999243 | 50.984051 | 35.318460 | 0.125122% |
| XD2-f123/xd2_fv_ridge_atlas/albedo | T0 | lite/1 | BC7 | 44.928009 | 52.117566 | 39.578886 | 0.027466% |
| XD2-f123/xd2_roof_clutter/albedo | T2M | lite/0 | BC7 | 44.253117 | 50.699060 | 39.041774 | 0.051498% |
| XD2-f123/xd2_fv_windows_a/albedo | T1 | lite/1 | BC7 | 43.777494 | 49.333641 | 38.773282 | 0.048828% |
| XD2-f123/xd2_fv_windows_b/albedo | T1 | lite/1 | BC7 | 43.620759 | 50.068525 | 38.409041 | 0.048828% |
| XD2-f123/xd2_roof_clutter/albedo | T1 | lite/1 | BC7 | 42.244215 | 50.823314 | 36.700672 | 0.100708% |
| XD2-f123/xd2_fv_windows_a/albedo | T0 | lite/1 | BC7 | 43.777494 | 49.333641 | 38.773282 | 0.048828% |
| XD2-f123/xd2_fv_windows_b/albedo | T0 | lite/1 | BC7 | 43.620759 | 50.068525 | 38.409041 | 0.048828% |
| XD2-f123/xd2_roof_clutter/albedo | T0 | lite/1 | BC7 | 42.244215 | 50.823314 | 36.700672 | 0.100708% |
| XD2-f123/xd2_roof_ton_rust/albedo | T2M | lite/0 | BC7 | 44.827554 | 50.879010 | 39.701630 | 0.347900% |
| XD2-f123/xd2_roof_ton_rust/albedo | T1 | lite/1 | BC7 | 44.317603 | 50.814085 | 39.095979 | 0.529480% |
| XD2-f123/xd2_t9_doors/albedo | T1 | lite/1 | BC7 | 44.985306 | 51.668878 | 39.726853 | 0.000000% |
| XD2-f123/xd2_roof_ton_rust/albedo | T0 | lite/1 | BC7 | 44.317603 | 50.814085 | 39.095979 | 0.529480% |
| XD2-f123/xd2_t9_doors/albedo | T0 | lite/1 | BC7 | 44.985306 | 51.668878 | 39.726853 | 0.000000% |
| XD2-f123/xd2_t9_railings/albedo | T2M | lite/0 | BC7 | 42.027499 | 53.851821 | 36.226352 | 0.064468% |
| XD2-f123/xd2_t9_railings/albedo | T1 | lite/1 | BC7 | 40.114165 | 52.687650 | 34.277498 | 0.186157% |
| XD2-f123/xd2_t9_railings/albedo | T0 | lite/1 | BC7 | 40.114165 | 52.687650 | 34.277498 | 0.186157% |
| XD2-f123/xd2_t9_tile_1030_brick/albedo | T0 | lite/1 | BC7 | 44.622208 | 43.372821 | Infinity | 0.000000% |
| XD2-f123/xd2_t9_windows_a/albedo | T2M | lite/0 | BC7 | 44.213168 | 49.643875 | 39.242646 | 0.002289% |
| XD2-f123/xd2_t9_windows_a/albedo | T1 | lite/1 | BC7 | 43.391155 | 49.170144 | 38.330040 | 0.094604% |
| XD2-f123/xd2_t9_windows_a/albedo | T0 | lite/1 | BC7 | 43.391155 | 49.170144 | 38.330040 | 0.094604% |
| XD2-f123/xd2_tn_glazing/albedo | T2M | lite/0 | BC7 | 44.914045 | 51.668030 | 39.642214 | 0.057983% |
| XD2-f123/xd2_tn_railings/albedo | T2M | lite/0 | BC7 | 42.972987 | 54.577315 | 37.183551 | 0.051117% |
| XD2-f123/xd2_tn_railings/albedo | T1 | lite/1 | BC7 | 41.278090 | 53.343158 | 35.464821 | 0.088501% |
| XD2-f123/xd2_tn_railings/albedo | T0 | lite/1 | BC7 | 41.278090 | 53.343158 | 35.464821 | 0.088501% |
| XD2-f123/xd2_to_doors/albedo | T1 | lite/1 | BC7 | 44.133495 | 52.379313 | 38.630359 | 0.003052% |
| XD2-f123/xd2_to_doors/albedo | T0 | lite/1 | BC7 | 44.133495 | 52.379313 | 38.630359 | 0.003052% |
| XD2-f123/xd2_to_railings/albedo | T2M | lite/0 | BC7 | 43.209676 | 53.821026 | 37.481665 | 0.049591% |
| XD2-f123/xd2_to_railings/albedo | T1 | lite/1 | BC7 | 38.829214 | 52.768698 | 32.942137 | 0.509644% |
| XD2-f123/xd2_to_railings/albedo | T0 | lite/1 | BC7 | 38.829214 | 52.768698 | 32.942137 | 0.509644% |
| XD2-f123/xd2_to_windows_a/albedo | T1 | lite/1 | BC7 | 43.910989 | 50.365180 | 38.697958 | 0.038147% |
| XD2-f123/xd2_to_windows_b/albedo | T1 | lite/1 | BC7 | 43.233750 | 49.673283 | 38.023720 | 0.126648% |
| XD2-f456/f4_decal_rust_runs/albedo | T1 | lite/1 | BC7 | 44.493441 | 44.038324 | 46.242082 | 0.022888% |
| XD2-f123/xd2_to_windows_a/albedo | T0 | lite/1 | BC7 | 43.910989 | 50.365180 | 38.697958 | 0.038147% |
| XD2-f123/xd2_to_windows_b/albedo | T0 | lite/1 | BC7 | 43.233750 | 49.673283 | 38.023720 | 0.126648% |
| XD2-f456/f4_decal_rust_runs/albedo | T0 | lite/1 | BC7 | 44.493441 | 44.038324 | 46.242082 | 0.022888% |
| XD2-f456/f4_trim_roof_clutter/albedo | T2M | lite/0 | BC7 | 44.300653 | 50.111565 | 39.231681 | 0.092697% |
| XD2-f456/f4_trim_roof_clutter/albedo | T1 | lite/1 | BC7 | 41.877497 | 50.773952 | 36.298566 | 0.132751% |
| XD2-f456/f4_trim_roof_clutter/albedo | T0 | lite/1 | BC7 | 41.877497 | 50.773952 | 36.298566 | 0.132751% |
| XD2-f456/f5_wall_brick_tile/albedo | T2M | lite/0 | BC7 | 44.725607 | 43.476220 | Infinity | 0.000000% |
| XD2-f456/f5_wall_brick_tile/albedo | T1 | lite/0 | BC7 | 44.725607 | 43.476220 | Infinity | 0.000000% |
| XD2-f456/f6_container_rusty/albedo | T3 | full/0 | BC7 | 44.198496 | 51.082884 | 38.902559 | 1.024246% |
| XD2-f456/f6_container_rusty/albedo | T2 | full/0 | BC7 | 44.198496 | 51.082884 | 38.902559 | 1.024246% |
| XD2-f456/f6_container_rusty/albedo | T2M | lite/0 | BC7 | 44.678066 | 50.879519 | 39.518546 | 0.529861% |
| XD2-f456/f6_roof_rusty/albedo | T2M | lite/0 | BC7 | 44.956192 | 50.427986 | 39.974499 | 0.309372% |
| XD2-f456/f6_container_rusty/albedo | T1 | lite/1 | BC7 | 43.926390 | 50.786108 | 38.634949 | 0.683594% |
| XD2-f456/f6_decal_oil/albedo | T1 | lite/1 | BC7 | 43.075111 | 45.513343 | 39.479012 | 0.167847% |
| XD2-f456/f6_decal_rust_streaks/albedo | T1 | lite/1 | BC7 | 42.482638 | 42.020882 | 44.264512 | 0.070190% |
| XD2-f456/f6_roof_rusty/albedo | T1 | lite/1 | BC7 | 44.698781 | 50.797889 | 39.562030 | 0.314331% |
| XD2-f456/f6_tole_corrugated_rusty/albedo | T1 | lite/1 | BC7 | 44.684829 | 50.699329 | 39.567404 | 0.357056% |
| XD2-f456/f6_container_rusty/albedo | T0 | lite/1 | BC7 | 43.926390 | 50.786108 | 38.634949 | 0.683594% |
| XD2-f456/f6_decal_oil/albedo | T0 | lite/1 | BC7 | 43.075111 | 45.513343 | 39.479012 | 0.167847% |
| XD2-f456/f6_decal_rust_streaks/albedo | T0 | lite/1 | BC7 | 42.482638 | 42.020882 | 44.264512 | 0.070190% |
| XD2-f456/f6_roof_rusty/albedo | T0 | lite/1 | BC7 | 44.698781 | 50.797889 | 39.562030 | 0.314331% |
| XD2-f456/f6_tole_corrugated_rusty/albedo | T0 | lite/1 | BC7 | 44.684829 | 50.699329 | 39.567404 | 0.357056% |
| XD2-f456/f6_trim_parts/albedo | T2M | lite/0 | BC7 | 44.396549 | 51.647926 | 39.037174 | 0.051117% |
| xd2-f789/gfx_xd2_civ_atlas_doors/albedo | T2M | lite/0 | BC7 | 43.382411 | 52.694689 | 37.761237 | 0.084686% |
| XD2-f456/f6_trim_parts/albedo | T1 | lite/1 | BC7 | 41.965425 | 50.792218 | 36.394018 | 0.102234% |
| xd2-f789/gfx_xd2_civ_atlas_doors/albedo | T1 | lite/1 | BC7 | 41.528754 | 51.957905 | 35.813730 | 0.158691% |
| xd2-f789/gfx_xd2_civ_atlas_windows_colonial/albedo | T1 | lite/1 | BC7 | 43.767145 | 49.392077 | 38.744976 | 0.047302% |
| XD2-f456/f6_trim_parts/albedo | T0 | lite/1 | BC7 | 41.965425 | 50.792218 | 36.394018 | 0.102234% |
| xd2-f789/gfx_xd2_civ_atlas_doors/albedo | T0 | lite/1 | BC7 | 41.528754 | 51.957905 | 35.813730 | 0.158691% |
| xd2-f789/gfx_xd2_civ_atlas_windows_colonial/albedo | T0 | lite/1 | BC7 | 43.767145 | 49.392077 | 38.744976 | 0.047302% |
| xd2-f789/gfx_xd2_civ_breeze_block_geo/albedo | T2M | lite/0 | BC7 | 44.995481 | 52.571224 | 39.585009 | 0.106812% |
| xd2-f789/gfx_xd2_civ_ceramic_tile_terracotta_split/albedo | T2M | lite/0 | BC7 | 44.972380 | 43.722992 | Infinity | 0.000000% |
| xd2-f789/gfx_xd2_civ_breeze_block_geo/albedo | T1 | lite/0 | BC7 | 44.995481 | 52.571224 | 39.585009 | 0.106812% |
| xd2-f789/gfx_xd2_civ_ceramic_tile_terracotta_split/albedo | T1 | lite/0 | BC7 | 44.972380 | 43.722992 | Infinity | 0.000000% |
| xd2-f789/gfx_xd2_civ_breeze_block_geo/albedo | T0 | lite/1 | BC7 | 43.001019 | 50.662493 | 37.577761 | 0.126648% |
| xd2-f789/gfx_xd2_civ_decal_rust_runs/albedo | T1 | lite/1 | BC7 | 43.337448 | 42.787536 | 45.592010 | 0.044250% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_containers/albedo | T1 | lite/1 | BC7 | 43.060560 | 50.419541 | 37.683743 | 0.064087% |
| xd2-f789/gfx_xd2_civ_decal_rust_runs/albedo | T0 | lite/1 | BC7 | 43.337448 | 42.787536 | 45.592010 | 0.044250% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_containers/albedo | T0 | lite/1 | BC7 | 43.060560 | 50.419541 | 37.683743 | 0.064087% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_produce/albedo | T3 | full/0 | BC7 | 44.836682 | 44.202856 | 47.605362 | 0.007534% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_produce/albedo | T2 | full/0 | BC7 | 44.836682 | 44.202856 | 47.605362 | 0.007534% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_dry/albedo | T2M | lite/0 | BC7 | 44.180785 | 46.274792 | 40.861128 | 0.039673% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_produce/albedo | T2M | lite/0 | BC7 | 42.589524 | 42.871068 | 41.840211 | 0.014114% |
| xd2-f789/gfx_xd2_mkt_decal_rust_runs_roof/albedo | T2M | lite/0 | BC7 | 44.113316 | 43.654762 | 45.879130 | 0.034714% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_dry/albedo | T1 | lite/1 | BC7 | 41.903125 | 45.796707 | 37.468849 | 0.091553% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_produce/albedo | T1 | lite/1 | BC7 | 41.226394 | 42.802400 | 38.409225 | 0.019836% |
| xd2-f789/gfx_xd2_mkt_atlas_kiosk_fronts/albedo | T1 | lite/1 | BC7 | 43.010991 | 46.278468 | 38.884292 | 0.114441% |
| xd2-f789/gfx_xd2_mkt_decal_floor_stains/albedo | T1 | lite/1 | BC7 | 41.175169 | 44.601514 | 36.964021 | 0.083923% |
| xd2-f789/gfx_xd2_mkt_decal_rust_runs_roof/albedo | T1 | lite/1 | BC7 | 40.860808 | 40.490371 | 42.210473 | 0.083923% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_dry/albedo | T0 | lite/1 | BC7 | 41.903125 | 45.796707 | 37.468849 | 0.091553% |
| xd2-f789/gfx_xd2_mkt_atlas_goods_produce/albedo | T0 | lite/1 | BC7 | 41.226394 | 42.802400 | 38.409225 | 0.019836% |
| xd2-f789/gfx_xd2_mkt_atlas_kiosk_fronts/albedo | T0 | lite/1 | BC7 | 43.010991 | 46.278468 | 38.884292 | 0.114441% |
| xd2-f789/gfx_xd2_mkt_decal_floor_stains/albedo | T0 | lite/1 | BC7 | 41.175169 | 44.601514 | 36.964021 | 0.083923% |
| xd2-f789/gfx_xd2_mkt_decal_rust_runs_roof/albedo | T0 | lite/1 | BC7 | 40.860808 | 40.490371 | 42.210473 | 0.083923% |
| xd2-f789/gfx_xd2_mkt_tole_red_trapezoid/albedo | T3 | full/0 | BC7 | 43.512811 | 48.377285 | 38.710951 | 0.677681% |
| xd2-f789/gfx_xd2_mkt_tole_red_trapezoid/albedo | T2 | full/0 | BC7 | 43.512811 | 48.377285 | 38.710951 | 0.677681% |
| xd2-f789/gfx_xd2_mkt_tole_rust_patched/albedo | T1 | lite/1 | BC7 | 44.976274 | 51.617155 | 39.726058 | 0.502014% |
| xd2-f789/gfx_xd2_mkt_tole_rust_patched/albedo | T0 | lite/1 | BC7 | 44.976274 | 51.617155 | 39.726058 | 0.502014% |
| xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent/albedo | T3 | full/0 | BC7 | 43.944138 | 52.583431 | 38.393659 | 0.201607% |
| xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent/albedo | T2 | full/0 | BC7 | 43.944138 | 52.583431 | 38.393659 | 0.201607% |
| xd2-f789/gfx_xd2_tmp_atlas_doors_windows/albedo | T2M | lite/0 | BC7 | 42.784614 | 51.391090 | 37.237903 | 0.037384% |
| xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent/albedo | T2M | lite/0 | BC7 | 40.724662 | 51.152162 | 35.009759 | 0.124359% |
| xd2-f789/gfx_xd2_tmp_atlas_doors_windows/albedo | T1 | lite/1 | BC7 | 41.611454 | 51.867984 | 35.909286 | 0.009155% |
| xd2-f789/gfx_xd2_tmp_atlas_ornaments/albedo | T1 | lite/1 | BC7 | 42.840312 | 51.188813 | 37.324354 | 0.070190% |
| xd2-f789/gfx_xd2_tmp_atlas_props/albedo | T1 | lite/1 | BC7 | 42.467506 | 49.665602 | 37.116957 | 0.099182% |
| xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent/albedo | T1 | lite/0 | BC7 | 40.724662 | 51.152162 | 35.009759 | 0.124359% |
| xd2-f789/gfx_xd2_tmp_atlas_doors_windows/albedo | T0 | lite/1 | BC7 | 41.611454 | 51.867984 | 35.909286 | 0.009155% |
| xd2-f789/gfx_xd2_tmp_atlas_ornaments/albedo | T0 | lite/1 | BC7 | 42.840312 | 51.188813 | 37.324354 | 0.070190% |
| xd2-f789/gfx_xd2_tmp_atlas_props/albedo | T0 | lite/1 | BC7 | 42.467506 | 49.665602 | 37.116957 | 0.099182% |
| xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent/albedo | T0 | lite/1 | BC7 | 38.668206 | 49.969849 | 32.895942 | 0.161743% |
| xd2-f789/gfx_xd2_tmp_decal_lichen_spots/albedo | T2M | lite/0 | BC7 | 44.374295 | 44.608797 | 43.738362 | 0.083160% |
| xd2-f789/gfx_xd2_tmp_decal_lichen_spots/albedo | T1 | lite/1 | BC7 | 39.253821 | 39.599586 | 38.356233 | 0.141907% |
| xd2-f789/gfx_xd2_tmp_decal_moss_edges/albedo | T1 | lite/1 | BC7 | 44.391712 | 44.504645 | 44.069531 | 0.051880% |
| xd2-f789/gfx_xd2_tmp_decal_lichen_spots/albedo | T0 | lite/1 | BC7 | 39.253821 | 39.599586 | 38.356233 | 0.141907% |
| xd2-f789/gfx_xd2_tmp_decal_moss_edges/albedo | T0 | lite/1 | BC7 | 44.391712 | 44.504645 | 44.069531 | 0.051880% |
| XD5/dec_ground_paint_drip/albedo | T1 | lite/1 | BC7 | 43.504908 | 45.999912 | 39.866844 | 0.068665% |
| XD5/dec_ground_paint_drip/albedo | T0 | lite/1 | BC7 | 43.504908 | 45.999912 | 39.866844 | 0.068665% |
| XD5/dec_leaf_bang/albedo | T2M | lite/0 | BC7 | 44.379331 | 45.235426 | 42.513351 | 0.020599% |
| XD5/dec_leaf_banglang/albedo | T2M | lite/0 | BC7 | 44.581855 | 46.429244 | 41.486767 | 0.038147% |
| XD5/dec_leaf_mixed/albedo | T2M | lite/0 | BC7 | 43.838046 | 44.452035 | 42.390712 | 0.040054% |
| XD5/dec_leaf_phuong/albedo | T2M | lite/0 | BC7 | 41.525794 | 41.026938 | 43.499213 | 0.026321% |
| XD5/dec_leaf_sau/albedo | T2M | lite/0 | BC7 | 43.262901 | 43.430602 | 42.795469 | 0.028229% |
| XD5/dec_leaf_twigs/albedo | T2M | lite/0 | BC7 | 44.645242 | 45.761348 | 42.392462 | 0.041962% |
| XD5/dec_leaf_bang/albedo | T1 | lite/1 | BC7 | 41.522057 | 42.508021 | 39.455682 | 0.028992% |
| XD5/dec_leaf_banglang/albedo | T1 | lite/1 | BC7 | 41.289167 | 43.079681 | 38.249466 | 0.080872% |
| XD5/dec_leaf_mixed/albedo | T1 | lite/1 | BC7 | 39.506508 | 40.443218 | 37.514351 | 0.115967% |
| XD5/dec_leaf_phuong/albedo | T1 | lite/1 | BC7 | 37.135683 | 36.783076 | 38.406739 | 0.065613% |
| XD5/dec_leaf_sau/albedo | T1 | lite/1 | BC7 | 39.611951 | 40.000739 | 38.618962 | 0.061035% |
| XD5/dec_leaf_twigs/albedo | T1 | lite/1 | BC7 | 39.764868 | 40.967601 | 37.395218 | 0.080872% |
| XD5/dec_misc_bird/albedo | T1 | lite/1 | BC7 | 43.071477 | 44.188637 | 40.817241 | 0.021362% |
| XD5/dec_leaf_bang/albedo | T0 | lite/1 | BC7 | 41.522057 | 42.508021 | 39.455682 | 0.028992% |
| XD5/dec_leaf_banglang/albedo | T0 | lite/1 | BC7 | 41.289167 | 43.079681 | 38.249466 | 0.080872% |
| XD5/dec_leaf_mixed/albedo | T0 | lite/1 | BC7 | 39.506508 | 40.443218 | 37.514351 | 0.115967% |
| XD5/dec_leaf_phuong/albedo | T0 | lite/1 | BC7 | 37.135683 | 36.783076 | 38.406739 | 0.065613% |
| XD5/dec_leaf_sau/albedo | T0 | lite/1 | BC7 | 39.611951 | 40.000739 | 38.618962 | 0.061035% |
| XD5/dec_leaf_twigs/albedo | T0 | lite/1 | BC7 | 39.764868 | 40.967601 | 37.395218 | 0.080872% |
| XD5/dec_misc_bird/albedo | T0 | lite/1 | BC7 | 43.071477 | 44.188637 | 40.817241 | 0.021362% |
| XD5/dec_misc_tape/albedo | T1 | lite/1 | BC7 | 44.403824 | 46.608704 | 40.990763 | 0.080872% |
| XD5/dec_moss_algae_ground/albedo | T1 | lite/1 | BC7 | 43.244939 | 42.899260 | 44.485919 | 0.062561% |
| XD5/dec_misc_tape/albedo | T0 | lite/1 | BC7 | 44.403824 | 46.608704 | 40.990763 | 0.080872% |
| XD5/dec_moss_algae_ground/albedo | T0 | lite/1 | BC7 | 43.244939 | 42.899260 | 44.485919 | 0.062561% |
| XD5/dec_moss_dots/albedo | T1 | lite/1 | BC7 | 42.583391 | 43.050247 | 41.424743 | 0.128174% |
| XD5/dec_moss_dots/albedo | T0 | lite/1 | BC7 | 42.583391 | 43.050247 | 41.424743 | 0.128174% |
| XD5/dec_patch_peel/albedo | T1 | lite/1 | BC7 | 43.837072 | 45.410580 | 41.022630 | 0.035095% |
| XD5/dec_patch_peel2/albedo | T1 | lite/1 | BC7 | 44.992024 | 45.839414 | 43.140035 | 0.041199% |
| XD5/dec_patch_peel/albedo | T0 | lite/1 | BC7 | 43.837072 | 45.410580 | 41.022630 | 0.035095% |
| XD5/dec_patch_peel2/albedo | T0 | lite/1 | BC7 | 44.992024 | 45.839414 | 43.140035 | 0.041199% |
| XD5/dec_poster_flowers/albedo | T1 | lite/1 | BC7 | 44.209374 | 42.959987 | Infinity | 0.000000% |
| XD5/dec_poster_flowers/albedo | T0 | lite/1 | BC7 | 44.209374 | 42.959987 | Infinity | 0.000000% |
| XD5/dec_poster_sale/albedo | T3 | full/0 | BC7 | 44.219418 | 42.970030 | Infinity | 0.000000% |
| XD5/dec_poster_sale/albedo | T2 | full/0 | BC7 | 44.219418 | 42.970030 | Infinity | 0.000000% |
| XD5/dec_poster_sale/albedo | T2M | lite/0 | BC7 | 42.084826 | 40.835438 | Infinity | 0.000000% |
| XD5/dec_poster_phone/albedo | T1 | lite/1 | BC7 | 44.451995 | 43.202608 | Infinity | 0.000000% |
| XD5/dec_poster_propaganda/albedo | T1 | lite/1 | BC7 | 44.786825 | 43.537437 | Infinity | 0.000000% |
| XD5/dec_poster_sale/albedo | T1 | lite/1 | BC7 | 39.924830 | 38.675443 | Infinity | 0.000000% |
| XD5/dec_poster_stickers/albedo | T1 | lite/1 | BC7 | 42.392855 | 42.890884 | 41.170587 | 0.068665% |
| XD5/dec_poster_phone/albedo | T0 | lite/1 | BC7 | 44.451995 | 43.202608 | Infinity | 0.000000% |
| XD5/dec_poster_propaganda/albedo | T0 | lite/1 | BC7 | 44.786825 | 43.537437 | Infinity | 0.000000% |
| XD5/dec_poster_sale/albedo | T0 | lite/1 | BC7 | 39.924830 | 38.675443 | Infinity | 0.000000% |
| XD5/dec_poster_stickers/albedo | T0 | lite/1 | BC7 | 42.392855 | 42.890884 | 41.170587 | 0.068665% |
| XD5/dec_poster_torn2/albedo | T1 | lite/1 | BC7 | 43.737615 | 44.744349 | 41.640570 | 0.053406% |
| XD5/dec_poster_torn2/albedo | T0 | lite/1 | BC7 | 43.737615 | 44.744349 | 41.640570 | 0.053406% |
| XD5/dec_streak_rust2/albedo | T1 | lite/1 | BC7 | 42.682161 | 42.740739 | 42.511026 | 0.035265% |
| XD5/dec_streak_rust2/albedo | T0 | lite/1 | BC7 | 42.682161 | 42.740739 | 42.511026 | 0.035265% |
| XD5/door_window_grille_a/albedo | T2M | lite/0 | BC7 | 44.392676 | 53.843726 | 38.758365 | 0.064850% |
| XD5/door_window_grille_a/albedo | T1 | lite/1 | BC7 | 42.977647 | 50.784642 | 37.533338 | 0.125122% |
| XD5/door_window_grille_a/albedo | T0 | lite/1 | BC7 | 42.977647 | 50.784642 | 37.533338 | 0.125122% |
| XD5/mask_puddle_edge/mask | T2M | lite/0 | BC7 | 44.170850 | 42.921463 | Infinity | 0.000000% |
| XD5/mask_puddle_edge/mask | T1 | lite/0 | BC7 | 44.170850 | 42.921463 | Infinity | 0.000000% |
| XD5/mask_puddle_edge/mask | T0 | lite/1 | BC7 | 41.438237 | 40.188850 | Infinity | 0.000000% |
| XD5/metal_diamond_plate_b/albedo | T3 | full/0 | BC7 | 40.932261 | 50.877858 | 35.254684 | 0.265026% |
| XD5/metal_diamond_plate_b/albedo | T2 | full/0 | BC7 | 40.932261 | 50.877858 | 35.254684 | 0.265026% |
| XD5/metal_diamond_plate_b/albedo | T2M | lite/0 | BC7 | 41.941418 | 50.643325 | 36.383839 | 0.227356% |
| XD5/metal_diamond_plate_b/albedo | T1 | lite/1 | BC7 | 42.624920 | 50.484416 | 37.173212 | 0.207520% |
| XD5/metal_diamond_plate_b/albedo | T0 | lite/1 | BC7 | 42.624920 | 50.484416 | 37.173212 | 0.207520% |
| XD5/roof_tole_rusty_a/albedo | T2M | lite/0 | BC7 | 44.887354 | 49.080451 | 40.327313 | 0.310135% |
| XD5/roof_tole_rusty_b/albedo | T2M | lite/0 | BC7 | 44.384138 | 49.068619 | 39.642225 | 0.211334% |
| XD5/roof_tole_rusty_a/albedo | T1 | lite/1 | BC7 | 44.427226 | 50.109509 | 39.390355 | 0.271606% |
| XD5/roof_tole_rusty_b/albedo | T1 | lite/1 | BC7 | 44.744422 | 49.754094 | 39.896547 | 0.196838% |
| XD5/roof_tole_rusty_a/albedo | T0 | lite/1 | BC7 | 44.427226 | 50.109509 | 39.390355 | 0.271606% |
| XD5/roof_tole_rusty_b/albedo | T0 | lite/1 | BC7 | 44.744422 | 49.754094 | 39.896547 | 0.196838% |
| XD5/trim_temple/albedo | T2M | lite/0 | BC7 | 44.505084 | 49.532762 | 39.651641 | 0.214958% |
| XD5/trim_warehouse/albedo | T2M | lite/0 | BC7 | 44.916334 | 48.816452 | 40.479179 | 0.228310% |
| XD5/trim_temple/albedo | T1 | lite/1 | BC7 | 44.014310 | 49.125128 | 39.135551 | 0.105286% |
| XD5/trim_tube_house/albedo | T1 | lite/1 | BC7 | 44.120550 | 53.002031 | 38.543224 | 0.214767% |
| XD5/trim_warehouse/albedo | T1 | lite/1 | BC7 | 43.968433 | 49.557870 | 38.955486 | 0.178909% |
| XD5/trim_temple/albedo | T0 | lite/2 | BC7 | 43.199158 | 48.458520 | 38.276704 | 0.091553% |
| XD5/trim_tube_house/albedo | T0 | lite/2 | BC7 | 43.985523 | 52.060468 | 38.504496 | 0.131226% |
| XD5/trim_warehouse/albedo | T0 | lite/2 | BC7 | 43.010981 | 49.433800 | 37.804389 | 0.193787% |
| XD5/wall_ventblock_circle/albedo | T0 | lite/1 | BC7 | 43.681541 | 50.667006 | 38.367499 | 0.086975% |

SHA-256 chính xác của C:/Users/Admin/hp-world-work/gfx/ktx2/textures_manifest.json:

`56524c5b668f6c56212b67ab3857534dc44eb93ffc423883daf40994182fb93e`

Pass encode cũ đã dừng khi X0eT đến (interrupt-old-ingest.log), rồi fast-forward và chạy lại toàn bộ bước 2. Adapter đổi fingerprint nên cache cũ phải tái encode dưới hash mới; không sửa key để ép skip. Code/budget/rules/pin delta so với baseline trước đồng bộ: [{"file":"tools/gfx/ingest_adapters.mjs","before":"330f6b01154136c9e19c92135c768425cacd21ba0d3f39ee0bcf002f357d004f","after":"60593092911f9a3157279e9572dadfcda8fdd4a3b5f5a81adfdc92eccc58738d"},{"file":"content/gfx/materials.json","before":"5f07db8c24950d7e2f0e6964005dd6ebb6116614dd8bb25df6782cbab0047178","after":"04d948cc013991556c54f96394a07c1e074a00982d2ee08d7e3c09027400e607"}]. Thay đổi đồng bộ thuộc noibo/X0eT; X0eP chỉ commit báo cáo và KNOWLEDGE lesson. Mọi command dài có timeout; encode jobs ≤2, probe một browser CPU mỗi lúc. Không dừng Docker/container hoặc mở browser dùng GPU vật lý.

## Bàn giao publish sau khi đóng mọi gate

**Chưa chạy các lệnh sau.** Cần khép các gate FAIL, xử lý source bị từ chối/hoãn theo owner, Claude duyệt toàn bộ contacts và xác nhận package/manifest mới tương ứng. Không publish package đang NO-GO. Trong assets-storage checkout đã chuẩn bị, làm đúng runbook, chỉ commit các KTX2 được manifest tham chiếu:

```powershell
$gfxOutput = "C:/Users/Admin/hp-world-work/gfx/ktx2"
$textureManifest = Get-Content "$gfxOutput/textures_manifest.json" -Raw | ConvertFrom-Json
foreach ($file in $textureManifest.files) {
  $targetFile = Join-Path (Get-Location).Path $file.path
  New-Item -ItemType Directory -Force (Split-Path $targetFile) | Out-Null
  Copy-Item -Force (Join-Path $gfxOutput $file.path) -Destination $targetFile
  git add -- $file.path
}
git commit -m "X0e: xuất texture KTX2 bản đủ và lite"
git rev-parse HEAD
```

Trong hàng đợi repin tuần tự **sau A20/A22**, dùng storage commit vừa được duyệt, cập nhật ASSETS_SHA trong js/assets.js theo thủ tục repin hiện có; manifest và pin phải cùng một commit code. Khi storage blobs đã có local:

```powershell
Copy-Item C:/Users/Admin/hp-world-work/gfx/ktx2/textures_manifest.json -Destination content/gfx/textures.json
# Cập nhật ASSETS_SHA trong js/assets.js thành đúng storage commit đã duyệt ở bước trước.
node tools/check_assets.mjs
git add -- content/gfx/textures.json js/assets.js
git commit -m "X0e: ghim manifest texture KTX2 đã kiểm"
```

check_assets phải đọc được pinned blobs, không được chỉ dựa vào trường hợp manifest absent/files:0. REL2/XB11 còn phải ship transcoder WASM + licence, content/gfx/textures.json và handling cặp assets/gfx/** / assets_lite/gfx/** như runbook. Không đưa tools/vendor, source, processed PNG, qc, contacts hoặc .cache lên storage. Không cần bump SW cho .ktx2.

## Danh sách contact sheets cho Claude

648 sheet; index có UID/status/SHA-256 ở C:/Users/Admin/hp-world-work/gfx/contacts-index.json và contacts-index.txt. Layout encoded: source / processed colour / reconstructed normal; roughness / AO / decoded colour; phía dưới 2×2 repeat nếu tiling. Sheet rejected/deferred/refused mang banner NO VERIFIED KTX2; sheet deferred/refused là raw preview, không phải approval. **Claude chưa duyệt toàn bộ sheets; không tự tạo record pass.** Spot-check grille, rough plaster bị reject và floor bị visual refuse: banner rõ, chữ B vẫn hiện trên floor như hồ sơ fail. Không dùng spot-check thay review toàn bộ.

- encoded — XD2-F10-12/f10_atlas_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_atlas_doors.png`
- encoded — XD2-F10-12/f10_atlas_gates_fences — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_atlas_gates_fences.png`
- encoded — XD2-F10-12/f10_atlas_windows — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_atlas_windows.png`
- encoded — XD2-F10-12/f10_decal_wall_grime — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_decal_wall_grime.png`
- encoded — XD2-F10-12/f10_ground_garden_soil — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_ground_garden_soil.png`
- quality_reject — XD2-F10-12/f10_ground_yard_cement — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_ground_yard_cement.png`
- encoded — XD2-F10-12/f10_ground_yard_terracotta — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_ground_yard_terracotta.png`
- encoded — XD2-F10-12/f10_roof_fibrocement — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_roof_fibrocement.png`
- encoded — XD2-F10-12/f10_roof_tile_fishscale — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_roof_tile_fishscale.png`
- encoded — XD2-F10-12/f10_roof_tile_interlocking_old — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_roof_tile_interlocking_old.png`
- encoded — XD2-F10-12/f10_roof_ton_neutral — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_roof_ton_neutral.png`
- encoded — XD2-F10-12/f10_roof_ton_painted_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_roof_ton_painted_blue.png`
- encoded — XD2-F10-12/f10_roof_ton_painted_red — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_roof_ton_painted_red.png`
- encoded — XD2-F10-12/f10_roof_ton_rusty — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_roof_ton_rusty.png`
- encoded — XD2-F10-12/f10_trim_roof_edges — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_trim_roof_edges.png`
- quality_reject — XD2-F10-12/f10_wall_breeze_block — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_wall_breeze_block.png`
- encoded — XD2-F10-12/f10_wall_brick_exposed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_wall_brick_exposed.png`
- encoded — XD2-F10-12/f10_wall_ceramic_front — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_wall_ceramic_front.png`
- encoded — XD2-F10-12/f10_wall_limewash_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_wall_limewash_blue.png`
- encoded — XD2-F10-12/f10_wall_limewash_pale — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_wall_limewash_pale.png`
- encoded — XD2-F10-12/f10_wall_limewash_yellow — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_wall_limewash_yellow.png`
- quality_reject — XD2-F10-12/f10_wall_render_raw — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f10_wall_render_raw.png`
- encoded — XD2-F10-12/f11_atlas_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_atlas_doors.png`
- encoded — XD2-F10-12/f11_atlas_gates — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_atlas_gates.png`
- encoded — XD2-F10-12/f11_atlas_railings — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_atlas_railings.png`
- encoded — XD2-F10-12/f11_atlas_windows — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_atlas_windows.png`
- quality_reject — XD2-F10-12/f11_ground_granite_drive — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_ground_granite_drive.png`
- quality_reject — XD2-F10-12/f11_ground_lawn — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_ground_lawn.png`
- encoded — XD2-F10-12/f11_ground_paver_estate — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_ground_paver_estate.png`
- encoded — XD2-F10-12/f11_hedge_clipped — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_hedge_clipped.png`
- encoded — XD2-F10-12/f11_roof_flat_membrane — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_roof_flat_membrane.png`
- encoded — XD2-F10-12/f11_roof_terrace_tiles — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_roof_terrace_tiles.png`
- encoded — XD2-F10-12/f11_roof_tile_green_glazed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_roof_tile_green_glazed.png`
- encoded — XD2-F10-12/f11_roof_tile_slate_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_roof_tile_slate_grey.png`
- encoded — XD2-F10-12/f11_roof_tile_terracotta_new — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_roof_tile_terracotta_new.png`
- encoded — XD2-F10-12/f11_trim_modern — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_trim_modern.png`
- encoded — XD2-F10-12/f11_trim_neoclassic — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_trim_neoclassic.png`
- encoded — XD2-F10-12/f11_wall_alu_panel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_alu_panel.png`
- encoded — XD2-F10-12/f11_wall_brick_slip — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_brick_slip.png`
- quality_reject — XD2-F10-12/f11_wall_granite_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_granite_grey.png`
- quality_reject — XD2-F10-12/f11_wall_granite_red — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_granite_red.png`
- encoded — XD2-F10-12/f11_wall_paint_aged_estate — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_paint_aged_estate.png`
- encoded — XD2-F10-12/f11_wall_paint_smooth — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_paint_smooth.png`
- encoded — XD2-F10-12/f11_wall_paint_texture_stipple — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_paint_texture_stipple.png`
- encoded — XD2-F10-12/f11_wall_splitface_stone — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_splitface_stone.png`
- encoded — XD2-F10-12/f11_wall_travertine — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_travertine.png`
- encoded — XD2-F10-12/f11_wall_wood_slat — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f11_wall_wood_slat.png`
- encoded — XD2-F10-12/f12_kiosk_atlas — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_kiosk_atlas.png`
- encoded — XD2-F10-12/f12_kiosk_container_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_kiosk_container_blue.png`
- encoded — XD2-F10-12/f12_kiosk_container_neutral — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_kiosk_container_neutral.png`
- encoded — XD2-F10-12/f12_kiosk_roller_shutter — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_kiosk_roller_shutter.png`
- encoded — XD2-F10-12/f12_petrol_atlas_equipment — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_petrol_atlas_equipment.png`
- encoded — XD2-F10-12/f12_petrol_canopy_soffit — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_petrol_canopy_soffit.png`
- encoded — XD2-F10-12/f12_petrol_fascia_bands — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_petrol_fascia_bands.png`
- encoded — XD2-F10-12/f12_petrol_forecourt — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_petrol_forecourt.png`
- encoded — XD2-F10-12/f12_site_atlas_frames — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_atlas_frames.png`
- encoded — XD2-F10-12/f12_site_atlas_props — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_atlas_props.png`
- encoded — XD2-F10-12/f12_site_brick_raw — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_brick_raw.png`
- encoded — XD2-F10-12/f12_site_concrete_formwork — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_concrete_formwork.png`
- quality_reject — XD2-F10-12/f12_site_dust_net — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_dust_net.png`
- encoded — XD2-F10-12/f12_site_ground_mud — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_ground_mud.png`
- encoded — XD2-F10-12/f12_site_hoarding — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_hoarding.png`
- encoded — XD2-F10-12/f12_site_sand_gravel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_site_sand_gravel.png`
- encoded — XD2-F10-12/f12_temp_bamboo_mat — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_temp_bamboo_mat.png`
- encoded — XD2-F10-12/f12_temp_old_planks — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_temp_old_planks.png`
- encoded — XD2-F10-12/f12_temp_plywood — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_temp_plywood.png`
- quality_reject — XD2-F10-12/f12_temp_tarp_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_temp_tarp_blue.png`
- encoded — XD2-F10-12/f12_temp_tarp_striped — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_temp_tarp_striped.png`
- encoded — XD2-F10-12/f12_temp_ton_patchwork — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f10-12_f12_temp_ton_patchwork.png`
- encoded — XD2-f123/xd2_fs_details — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_details.png`
- encoded — XD2-f123/xd2_fs_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_doors.png`
- encoded — XD2-f123/xd2_fs_front_arch_shutter — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_front_arch_shutter.png`
- encoded — XD2-f123/xd2_fs_front_open — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_front_open.png`
- encoded — XD2-f123/xd2_fs_front_wood_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_front_wood_green.png`
- encoded — XD2-f123/xd2_fs_railing_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_railing_a.png`
- quality_reject — XD2-f123/xd2_fs_railing_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_railing_b.png`
- encoded — XD2-f123/xd2_fs_rustic_base — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_rustic_base.png`
- encoded — XD2-f123/xd2_fs_trim_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_trim_a.png`
- encoded — XD2-f123/xd2_fs_trim_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_trim_b.png`
- encoded — XD2-f123/xd2_fs_trim_c — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_trim_c.png`
- encoded — XD2-f123/xd2_fs_wall_cream — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_wall_cream.png`
- encoded — XD2-f123/xd2_fs_wall_greyblue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_wall_greyblue.png`
- encoded — XD2-f123/xd2_fs_wall_ochre_deep — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_wall_ochre_deep.png`
- encoded — XD2-f123/xd2_fs_wall_yellow — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_wall_yellow.png`
- encoded — XD2-f123/xd2_fs_wall_yellow_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_wall_yellow_aged.png`
- encoded — XD2-f123/xd2_fs_wall_yellow_peel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_wall_yellow_peel.png`
- encoded — XD2-f123/xd2_fs_windows_bluegrey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_windows_bluegrey.png`
- encoded — XD2-f123/xd2_fs_windows_brown — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_windows_brown.png`
- encoded — XD2-f123/xd2_fs_windows_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_windows_green.png`
- encoded — XD2-f123/xd2_fs_windows_mint — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fs_windows_mint.png`
- encoded — XD2-f123/xd2_fv_doors_gates — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_doors_gates.png`
- encoded — XD2-f123/xd2_fv_fence_balustrade — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_fence_balustrade.png`
- encoded — XD2-f123/xd2_fv_ridge_atlas — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_ridge_atlas.png`
- encoded — XD2-f123/xd2_fv_stone_plinth — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_stone_plinth.png`
- encoded — XD2-f123/xd2_fv_trim_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_trim_a.png`
- encoded — XD2-f123/xd2_fv_trim_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_trim_b.png`
- encoded — XD2-f123/xd2_fv_wall_cream — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_wall_cream.png`
- encoded — XD2-f123/xd2_fv_wall_crepi — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_wall_crepi.png`
- quality_reject — XD2-f123/xd2_fv_wall_crepi_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_wall_crepi_grey.png`
- encoded — XD2-f123/xd2_fv_wall_pink — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_wall_pink.png`
- encoded — XD2-f123/xd2_fv_wall_yellow — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_wall_yellow.png`
- encoded — XD2-f123/xd2_fv_windows_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_windows_a.png`
- encoded — XD2-f123/xd2_fv_windows_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_fv_windows_b.png`
- encoded — XD2-f123/xd2_roof_clutter — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_clutter.png`
- encoded — XD2-f123/xd2_roof_fibrecement — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_fibrecement.png`
- encoded — XD2-f123/xd2_roof_flat_concrete — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_flat_concrete.png`
- encoded — XD2-f123/xd2_roof_marseille_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_marseille_aged.png`
- encoded — XD2-f123/xd2_roof_marseille_new — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_marseille_new.png`
- encoded — XD2-f123/xd2_roof_nem_tiles — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_nem_tiles.png`
- encoded — XD2-f123/xd2_roof_ton_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_ton_blue.png`
- encoded — XD2-f123/xd2_roof_ton_red — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_ton_red.png`
- encoded — XD2-f123/xd2_roof_ton_rust — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_roof_ton_rust.png`
- encoded — XD2-f123/xd2_t9_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_doors.png`
- encoded — XD2-f123/xd2_t9_front_open — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_front_open.png`
- encoded — XD2-f123/xd2_t9_front_shutter_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_front_shutter_grey.png`
- encoded — XD2-f123/xd2_t9_front_shutter_white — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_front_shutter_white.png`
- encoded — XD2-f123/xd2_t9_granito — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_granito.png`
- encoded — XD2-f123/xd2_t9_mosaic — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_mosaic.png`
- encoded — XD2-f123/xd2_t9_paint_salmon — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_paint_salmon.png`
- encoded — XD2-f123/xd2_t9_railings — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_railings.png`
- encoded — XD2-f123/xd2_t9_tile_1030_brick — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_tile_1030_brick.png`
- encoded — XD2-f123/xd2_t9_tile_1030_white — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_tile_1030_white.png`
- encoded — XD2-f123/xd2_t9_tile_2020_cream — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_tile_2020_cream.png`
- encoded — XD2-f123/xd2_t9_tile_2020_pink — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_tile_2020_pink.png`
- encoded — XD2-f123/xd2_t9_trim — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_trim.png`
- encoded — XD2-f123/xd2_t9_washed_stone — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_washed_stone.png`
- encoded — XD2-f123/xd2_t9_windows_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_windows_a.png`
- encoded — XD2-f123/xd2_t9_windows_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_t9_windows_b.png`
- encoded — XD2-f123/xd2_tn_acp_champagne — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_acp_champagne.png`
- encoded — XD2-f123/xd2_tn_acp_graphite — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_acp_graphite.png`
- encoded — XD2-f123/xd2_tn_acp_white — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_acp_white.png`
- encoded — XD2-f123/xd2_tn_front_glass — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_front_glass.png`
- encoded — XD2-f123/xd2_tn_front_shutter — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_front_shutter.png`
- encoded — XD2-f123/xd2_tn_glazing — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_glazing.png`
- quality_reject — XD2-f123/xd2_tn_granite_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_granite_grey.png`
- encoded — XD2-f123/xd2_tn_paint_smooth — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_paint_smooth.png`
- encoded — XD2-f123/xd2_tn_railings — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_railings.png`
- encoded — XD2-f123/xd2_tn_sandstone_beige — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_sandstone_beige.png`
- encoded — XD2-f123/xd2_tn_trim — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_trim.png`
- encoded — XD2-f123/xd2_tn_wood_slats — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_tn_wood_slats.png`
- encoded — XD2-f123/xd2_to_breeze — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_breeze.png`
- encoded — XD2-f123/xd2_to_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_doors.png`
- encoded — XD2-f123/xd2_to_front_gate_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_front_gate_blue.png`
- encoded — XD2-f123/xd2_to_front_gate_rust — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_front_gate_rust.png`
- encoded — XD2-f123/xd2_to_front_open — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_front_open.png`
- encoded — XD2-f123/xd2_to_front_wood — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_front_wood.png`
- encoded — XD2-f123/xd2_to_railings — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_railings.png`
- encoded — XD2-f123/xd2_to_trim_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_trim_a.png`
- encoded — XD2-f123/xd2_to_trim_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_trim_b.png`
- encoded — XD2-f123/xd2_to_wall_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_wall_blue.png`
- encoded — XD2-f123/xd2_to_wall_cream — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_wall_cream.png`
- encoded — XD2-f123/xd2_to_wall_mint — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_wall_mint.png`
- encoded — XD2-f123/xd2_to_wall_ochre — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_wall_ochre.png`
- encoded — XD2-f123/xd2_to_wall_peel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_wall_peel.png`
- encoded — XD2-f123/xd2_to_wall_pink — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_wall_pink.png`
- encoded — XD2-f123/xd2_to_wall_raw — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_wall_raw.png`
- encoded — XD2-f123/xd2_to_windows_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_windows_a.png`
- encoded — XD2-f123/xd2_to_windows_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f123_xd2_to_windows_b.png`
- quality_reject — XD2-f456/f4_breeze_block — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_breeze_block.png`
- encoded — XD2-f456/f4_day_windows — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_day_windows.png`
- encoded — XD2-f456/f4_decal_damp_base — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_decal_damp_base.png`
- encoded — XD2-f456/f4_decal_rust_runs — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_decal_rust_runs.png`
- quality_reject — XD2-f456/f4_decal_streaks — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_decal_streaks.png`
- encoded — XD2-f456/f4_extension_patchwork — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_extension_patchwork.png`
- encoded — XD2-f456/f4_ground_courtyard — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_ground_courtyard.png`
- encoded — XD2-f456/f4_night_windows — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_night_windows.png`
- encoded — XD2-f456/f4_roof_flat — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_roof_flat.png`
- quality_reject — XD2-f456/f4_trim_cage — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_trim_cage.png`
- encoded — XD2-f456/f4_trim_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_trim_doors.png`
- encoded — XD2-f456/f4_trim_roof_clutter — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_trim_roof_clutter.png`
- encoded — XD2-f456/f4_trim_windows — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_trim_windows.png`
- encoded — XD2-f456/f4_wall_paint_mint — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_wall_paint_mint.png`
- encoded — XD2-f456/f4_wall_paint_ochre — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_wall_paint_ochre.png`
- encoded — XD2-f456/f4_wall_paint_pink — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_wall_paint_pink.png`
- encoded — XD2-f456/f4_wall_precast_panel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_wall_precast_panel.png`
- encoded — XD2-f456/f4_wall_render_neutral — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_wall_render_neutral.png`
- encoded — XD2-f456/f4_wall_render_spalled_brick — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f4_wall_render_spalled_brick.png`
- encoded — XD2-f456/f5_curtain_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_curtain_blue.png`
- encoded — XD2-f456/f5_curtain_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_curtain_green.png`
- encoded — XD2-f456/f5_curtain_neutral — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_curtain_neutral.png`
- encoded — XD2-f456/f5_day_glass_interiors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_day_glass_interiors.png`
- encoded — XD2-f456/f5_night_hotel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_night_hotel.png`
- encoded — XD2-f456/f5_night_office — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_night_office.png`
- encoded — XD2-f456/f5_night_res — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_night_res.png`
- encoded — XD2-f456/f5_roof_membrane — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_roof_membrane.png`
- encoded — XD2-f456/f5_trim_apartment — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_trim_apartment.png`
- quality_reject — XD2-f456/f5_trim_fins_rails — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_trim_fins_rails.png`
- encoded — XD2-f456/f5_trim_podium — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_trim_podium.png`
- encoded — XD2-f456/f5_wall_acp — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_wall_acp.png`
- encoded — XD2-f456/f5_wall_brick_tile — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_wall_brick_tile.png`
- encoded — XD2-f456/f5_wall_ceramic_mosaic — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_wall_ceramic_mosaic.png`
- encoded — XD2-f456/f5_wall_granite — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_wall_granite.png`
- encoded — XD2-f456/f5_wall_render_joints — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f5_wall_render_joints.png`
- encoded — XD2-f456/f6_block_painted — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_block_painted.png`
- encoded — XD2-f456/f6_brick_warehouse — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_brick_warehouse.png`
- encoded — XD2-f456/f6_concrete_precast — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_concrete_precast.png`
- encoded — XD2-f456/f6_container_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_container_doors.png`
- encoded — XD2-f456/f6_container_ribs — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_container_ribs.png`
- encoded — XD2-f456/f6_container_rusty — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_container_rusty.png`
- encoded — XD2-f456/f6_decal_oil — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_decal_oil.png`
- encoded — XD2-f456/f6_decal_rust_streaks — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_decal_rust_streaks.png`
- encoded — XD2-f456/f6_night_interior — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_night_interior.png`
- encoded — XD2-f456/f6_roof_galv — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_roof_galv.png`
- encoded — XD2-f456/f6_roof_rusty — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_roof_rusty.png`
- encoded — XD2-f456/f6_tole_corrugated_rusty — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_tole_corrugated_rusty.png`
- encoded — XD2-f456/f6_tole_trapezoid — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_tole_trapezoid.png`
- encoded — XD2-f456/f6_trim_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_trim_doors.png`
- encoded — XD2-f456/f6_trim_parts — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_trim_parts.png`
- encoded — XD2-f456/f6_yard_asphalt — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_yard_asphalt.png`
- encoded — XD2-f456/f6_yard_concrete — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_yard_concrete.png`
- encoded — XD2-f456/f6_yard_pavers — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f456_f6_yard_pavers.png`
- REFUSED_FAILED_VISUAL_RECORD — xd2-f789/gfx_xd2_civ_acp_panel_silver — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_acp_panel_silver.png`
- encoded — xd2-f789/gfx_xd2_civ_atlas_doors — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_atlas_doors.png`
- encoded — xd2-f789/gfx_xd2_civ_atlas_windows_colonial — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_atlas_windows_colonial.png`
- encoded — xd2-f789/gfx_xd2_civ_atlas_windows_contemporary — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_atlas_windows_contemporary.png`
- encoded — xd2-f789/gfx_xd2_civ_atlas_windows_socialist — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_atlas_windows_socialist.png`
- encoded — xd2-f789/gfx_xd2_civ_breeze_block_circle — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_breeze_block_circle.png`
- encoded — xd2-f789/gfx_xd2_civ_breeze_block_geo — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_breeze_block_geo.png`
- REFUSED_FAILED_VISUAL_RECORD — xd2-f789/gfx_xd2_civ_brick_red_paver_yard — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_brick_red_paver_yard.png`
- REFUSED_FAILED_VISUAL_RECORD — xd2-f789/gfx_xd2_civ_cement_tile_pattern — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_cement_tile_pattern.png`
- encoded — xd2-f789/gfx_xd2_civ_ceramic_tile_terracotta_split — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_ceramic_tile_terracotta_split.png`
- encoded — xd2-f789/gfx_xd2_civ_ceramic_tile_white_rect — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_ceramic_tile_white_rect.png`
- encoded — xd2-f789/gfx_xd2_civ_concrete_boardformed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_concrete_boardformed.png`
- encoded — xd2-f789/gfx_xd2_civ_concrete_precast_weathered — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_concrete_precast_weathered.png`
- encoded — xd2-f789/gfx_xd2_civ_decal_damp_base — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_decal_damp_base.png`
- encoded — xd2-f789/gfx_xd2_civ_decal_rust_runs — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_decal_rust_runs.png`
- encoded — xd2-f789/gfx_xd2_civ_decal_sill_streaks — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_decal_sill_streaks.png`
- quality_reject — xd2-f789/gfx_xd2_civ_granite_grey_cladding — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_granite_grey_cladding.png`
- quality_reject — xd2-f789/gfx_xd2_civ_granite_red_polished — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_granite_red_polished.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_render_cream_paint — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_render_cream_paint.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_render_mint_paint — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_render_mint_paint.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_render_paleblue_paint — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_render_paleblue_paint.png`
- encoded — xd2-f789/gfx_xd2_civ_roof_flat_waterproof — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_roof_flat_waterproof.png`
- encoded — xd2-f789/gfx_xd2_civ_roof_tile_french_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_roof_tile_french_aged.png`
- encoded — xd2-f789/gfx_xd2_civ_roof_tile_red_new — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_roof_tile_red_new.png`
- encoded — xd2-f789/gfx_xd2_civ_steel_green_peeling — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_steel_green_peeling.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_stucco_ochre_fr — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_stucco_ochre_fr.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_stucco_ochre_fr_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_stucco_ochre_fr_aged.png`
- encoded — xd2-f789/gfx_xd2_civ_terrazzo_corridor — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_terrazzo_corridor.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_trim_colonial — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_trim_colonial.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_trim_contemporary — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_trim_contemporary.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_civ_trim_socialist — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_trim_socialist.png`
- REFUSED_FAILED_VISUAL_RECORD — xd2-f789/gfx_xd2_civ_washed_stone_beige — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_civ_washed_stone_beige.png`
- encoded — xd2-f789/gfx_xd2_mkt_atlas_goods_containers — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_atlas_goods_containers.png`
- encoded — xd2-f789/gfx_xd2_mkt_atlas_goods_dry — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_atlas_goods_dry.png`
- encoded — xd2-f789/gfx_xd2_mkt_atlas_goods_produce — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_atlas_goods_produce.png`
- encoded — xd2-f789/gfx_xd2_mkt_atlas_kiosk_fronts — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_atlas_kiosk_fronts.png`
- encoded — xd2-f789/gfx_xd2_mkt_brick_red_exposed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_brick_red_exposed.png`
- encoded — xd2-f789/gfx_xd2_mkt_column_paint_peeling — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_column_paint_peeling.png`
- REFUSED_FAILED_VISUAL_RECORD — xd2-f789/gfx_xd2_mkt_concrete_floor_stained — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_concrete_floor_stained.png`
- encoded — xd2-f789/gfx_xd2_mkt_decal_floor_stains — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_decal_floor_stains.png`
- encoded — xd2-f789/gfx_xd2_mkt_decal_rust_runs_roof — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_decal_rust_runs_roof.png`
- encoded — xd2-f789/gfx_xd2_mkt_decal_shutter_grime — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_decal_shutter_grime.png`
- encoded — xd2-f789/gfx_xd2_mkt_floor_tile_red — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_floor_tile_red.png`
- encoded — xd2-f789/gfx_xd2_mkt_plaster_cream_grimy — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_plaster_cream_grimy.png`
- encoded — xd2-f789/gfx_xd2_mkt_polycarb_sheet — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_polycarb_sheet.png`
- encoded — xd2-f789/gfx_xd2_mkt_shutter_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_shutter_blue.png`
- encoded — xd2-f789/gfx_xd2_mkt_shutter_galv — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_shutter_galv.png`
- encoded — xd2-f789/gfx_xd2_mkt_shutter_green_grime — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_shutter_green_grime.png`
- encoded — xd2-f789/gfx_xd2_mkt_stall_tile_white — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_stall_tile_white.png`
- encoded — xd2-f789/gfx_xd2_mkt_stall_wood_worn — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_stall_wood_worn.png`
- encoded — xd2-f789/gfx_xd2_mkt_steel_grey_paint_rust — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_steel_grey_paint_rust.png`
- encoded — xd2-f789/gfx_xd2_mkt_tarp_blue_faded — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_tarp_blue_faded.png`
- encoded — xd2-f789/gfx_xd2_mkt_tarp_orange — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_tarp_orange.png`
- encoded — xd2-f789/gfx_xd2_mkt_tarp_stripe_red — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_tarp_stripe_red.png`
- encoded — xd2-f789/gfx_xd2_mkt_tole_blue_faded — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_tole_blue_faded.png`
- encoded — xd2-f789/gfx_xd2_mkt_tole_galv_new — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_tole_galv_new.png`
- encoded — xd2-f789/gfx_xd2_mkt_tole_red_trapezoid — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_tole_red_trapezoid.png`
- encoded — xd2-f789/gfx_xd2_mkt_tole_rust_patched — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_tole_rust_patched.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_mkt_trim_hall — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_trim_hall.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_mkt_trim_shed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_trim_shed.png`
- encoded — xd2-f789/gfx_xd2_mkt_vent_block_market — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_mkt_vent_block_market.png`
- encoded — xd2-f789/gfx_xd2_tmp_atlas_doors_windows — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_atlas_doors_windows.png`
- encoded — xd2-f789/gfx_xd2_tmp_atlas_ornaments — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_atlas_ornaments.png`
- encoded — xd2-f789/gfx_xd2_tmp_atlas_props — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_atlas_props.png`
- encoded — xd2-f789/gfx_xd2_tmp_brick_paver_red_old — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_brick_paver_red_old.png`
- encoded — xd2-f789/gfx_xd2_tmp_brick_wall_lime_moss — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_brick_wall_lime_moss.png`
- encoded — xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_ceramic_lattice_vent.png`
- encoded — xd2-f789/gfx_xd2_tmp_concrete_red_column — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_concrete_red_column.png`
- encoded — xd2-f789/gfx_xd2_tmp_decal_incense_soot — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_decal_incense_soot.png`
- encoded — xd2-f789/gfx_xd2_tmp_decal_lichen_spots — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_decal_lichen_spots.png`
- encoded — xd2-f789/gfx_xd2_tmp_decal_moss_edges — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_decal_moss_edges.png`
- quality_reject — xd2-f789/gfx_xd2_tmp_laterite_wall — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_laterite_wall.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_tmp_limewash_white_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_limewash_white_aged.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_tmp_limewash_yellow — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_limewash_yellow.png`
- encoded — xd2-f789/gfx_xd2_tmp_mosaic_shards — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_mosaic_shards.png`
- encoded — xd2-f789/gfx_xd2_tmp_plaster_relief_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_plaster_relief_aged.png`
- encoded — xd2-f789/gfx_xd2_tmp_roof_tile_glazed_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_roof_tile_glazed_green.png`
- encoded — xd2-f789/gfx_xd2_tmp_roof_tile_glazed_yellow — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_roof_tile_glazed_yellow.png`
- encoded — xd2-f789/gfx_xd2_tmp_roof_tile_muihai_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_roof_tile_muihai_aged.png`
- encoded — xd2-f789/gfx_xd2_tmp_roof_tile_scale_new — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_roof_tile_scale_new.png`
- quality_reject — xd2-f789/gfx_xd2_tmp_stone_bluegrey_plinth — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_stone_bluegrey_plinth.png`
- encoded — xd2-f789/gfx_xd2_tmp_stone_slab_courtyard — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_stone_slab_courtyard.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_tmp_trim_gate — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_trim_gate.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_tmp_trim_roof — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_trim_roof.png`
- DEFERRED_OWNER_B_HERO — xd2-f789/gfx_xd2_tmp_trim_wood — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_trim_wood.png`
- encoded — xd2-f789/gfx_xd2_tmp_wood_door_panels — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_wood_door_panels.png`
- encoded — xd2-f789/gfx_xd2_tmp_wood_ironwood_aged — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_wood_ironwood_aged.png`
- encoded — xd2-f789/gfx_xd2_tmp_wood_red_lacquer_gold — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd2-f789_gfx_xd2_tmp_wood_red_lacquer_gold.png`
- encoded — XD5/bark_bang — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_bang.png`
- encoded — XD5/bark_banglang — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_banglang.png`
- encoded — XD5/bark_palm — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_palm.png`
- encoded — XD5/bark_phuong — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_phuong.png`
- encoded — XD5/bark_sau — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_sau.png`
- encoded — XD5/bark_si — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_si.png`
- encoded — XD5/bark_whitewash — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_whitewash.png`
- encoded — XD5/bark_xacu — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_bark_xacu.png`
- encoded — XD5/dec_crack_asphalt_croc — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_asphalt_croc.png`
- encoded — XD5/dec_crack_asphalt_line — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_asphalt_line.png`
- encoded — XD5/dec_crack_craze — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_craze.png`
- encoded — XD5/dec_crack_diag — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_diag.png`
- encoded — XD5/dec_crack_ground — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_ground.png`
- encoded — XD5/dec_crack_hair — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_hair.png`
- encoded — XD5/dec_crack_long — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_long.png`
- encoded — XD5/dec_crack_sealed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_sealed.png`
- encoded — XD5/dec_crack_spider — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_spider.png`
- encoded — XD5/dec_crack_step — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_crack_step.png`
- encoded — XD5/dec_damp_flood — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_flood.png`
- encoded — XD5/dec_damp_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_green.png`
- encoded — XD5/dec_damp_grime — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_grime.png`
- quality_reject — XD5/dec_damp_kick — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_kick.png`
- encoded — XD5/dec_damp_mold — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_mold.png`
- encoded — XD5/dec_damp_rising — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_rising.png`
- encoded — XD5/dec_damp_salt — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_salt.png`
- encoded — XD5/dec_damp_splash — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_damp_splash.png`
- encoded — XD5/dec_ground_cig — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_cig.png`
- encoded — XD5/dec_ground_coolant — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_coolant.png`
- encoded — XD5/dec_ground_dirt — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_dirt.png`
- encoded — XD5/dec_ground_gum — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_gum.png`
- encoded — XD5/dec_ground_manhole_ring — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_manhole_ring.png`
- encoded — XD5/dec_ground_mud — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_mud.png`
- encoded — XD5/dec_ground_oil1 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_oil1.png`
- encoded — XD5/dec_ground_oil2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_oil2.png`
- encoded — XD5/dec_ground_oil3 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_oil3.png`
- encoded — XD5/dec_ground_oil4 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_oil4.png`
- encoded — XD5/dec_ground_oil5 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_oil5.png`
- encoded — XD5/dec_ground_paint_drip — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_paint_drip.png`
- encoded — XD5/dec_ground_patch_asph — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_patch_asph.png`
- encoded — XD5/dec_ground_patch_trench — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_patch_trench.png`
- encoded — XD5/dec_ground_rust_ground — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_rust_ground.png`
- encoded — XD5/dec_ground_stain_market — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_stain_market.png`
- encoded — XD5/dec_ground_tyre — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_tyre.png`
- encoded — XD5/dec_ground_tyre2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_tyre2.png`
- encoded — XD5/dec_ground_wear_lane — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_ground_wear_lane.png`
- encoded — XD5/dec_leaf_bang — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_leaf_bang.png`
- encoded — XD5/dec_leaf_banglang — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_leaf_banglang.png`
- encoded — XD5/dec_leaf_mixed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_leaf_mixed.png`
- encoded — XD5/dec_leaf_phuong — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_leaf_phuong.png`
- encoded — XD5/dec_leaf_sau — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_leaf_sau.png`
- encoded — XD5/dec_leaf_twigs — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_leaf_twigs.png`
- encoded — XD5/dec_misc_bird — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_misc_bird.png`
- encoded — XD5/dec_misc_handprints — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_misc_handprints.png`
- encoded — XD5/dec_misc_shadow_ao — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_misc_shadow_ao.png`
- encoded — XD5/dec_misc_soot_kitchen — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_misc_soot_kitchen.png`
- encoded — XD5/dec_misc_spray_scrub — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_misc_spray_scrub.png`
- encoded — XD5/dec_misc_tape — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_misc_tape.png`
- encoded — XD5/dec_moss_algae_ground — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_algae_ground.png`
- encoded — XD5/dec_moss_corner — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_corner.png`
- encoded — XD5/dec_moss_cracks — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_cracks.png`
- encoded — XD5/dec_moss_dots — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_dots.png`
- encoded — XD5/dec_moss_fern — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_fern.png`
- encoded — XD5/dec_moss_lichen — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_lichen.png`
- encoded — XD5/dec_moss_patch — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_patch.png`
- encoded — XD5/dec_moss_roofline — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_moss_roofline.png`
- encoded — XD5/dec_patch_brick_reveal — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_brick_reveal.png`
- encoded — XD5/dec_patch_brick_reveal2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_brick_reveal2.png`
- encoded — XD5/dec_patch_holes — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_holes.png`
- encoded — XD5/dec_patch_peel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_peel.png`
- encoded — XD5/dec_patch_peel2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_peel2.png`
- encoded — XD5/dec_patch_repair_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_repair_grey.png`
- encoded — XD5/dec_patch_repair_paint — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_repair_paint.png`
- encoded — XD5/dec_patch_sign_ghost — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_sign_ghost.png`
- encoded — XD5/dec_patch_spall — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_spall.png`
- encoded — XD5/dec_patch_wire_marks — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_patch_wire_marks.png`
- encoded — XD5/dec_poster_boat — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_boat.png`
- encoded — XD5/dec_poster_cinema — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_cinema.png`
- encoded — XD5/dec_poster_class — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_class.png`
- encoded — XD5/dec_poster_coffee — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_coffee.png`
- encoded — XD5/dec_poster_concert — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_concert.png`
- encoded — XD5/dec_poster_festival — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_festival.png`
- encoded — XD5/dec_poster_flowers — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_flowers.png`
- encoded — XD5/dec_poster_food — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_food.png`
- quality_reject — XD5/dec_poster_gym — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_gym.png`
- encoded — XD5/dec_poster_health — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_health.png`
- encoded — XD5/dec_poster_moto — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_moto.png`
- encoded — XD5/dec_poster_notice_blank — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_notice_blank.png`
- encoded — XD5/dec_poster_phone — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_phone.png`
- encoded — XD5/dec_poster_propaganda — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_propaganda.png`
- encoded — XD5/dec_poster_rent — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_rent.png`
- encoded — XD5/dec_poster_sale — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_sale.png`
- encoded — XD5/dec_poster_sport — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_sport.png`
- encoded — XD5/dec_poster_stickers — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_stickers.png`
- encoded — XD5/dec_poster_torn1 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_torn1.png`
- encoded — XD5/dec_poster_torn2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_torn2.png`
- encoded — XD5/dec_poster_torn3 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_poster_torn3.png`
- encoded — XD5/dec_streak_ac — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_ac.png`
- encoded — XD5/dec_streak_algae — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_algae.png`
- encoded — XD5/dec_streak_dark — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_dark.png`
- encoded — XD5/dec_streak_dark2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_dark2.png`
- encoded — XD5/dec_streak_efflor — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_efflor.png`
- encoded — XD5/dec_streak_moldcorner — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_moldcorner.png`
- encoded — XD5/dec_streak_rust — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_rust.png`
- encoded — XD5/dec_streak_rust2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_rust2.png`
- encoded — XD5/dec_streak_sill — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_sill.png`
- encoded — XD5/dec_streak_soot — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_dec_streak_soot.png`
- encoded — XD5/door_glass_alu — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_glass_alu.png`
- encoded — XD5/door_grille_folding_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_grille_folding_a.png`
- encoded — XD5/door_grille_folding_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_grille_folding_b.png`
- encoded — XD5/door_louvre_blue_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_louvre_blue_a.png`
- encoded — XD5/door_louvre_blue_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_louvre_blue_b.png`
- encoded — XD5/door_louvre_brown_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_louvre_brown_a.png`
- encoded — XD5/door_louvre_brown_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_louvre_brown_b.png`
- encoded — XD5/door_louvre_green_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_louvre_green_a.png`
- encoded — XD5/door_louvre_green_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_louvre_green_b.png`
- encoded — XD5/door_shutter_roll_alu_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_shutter_roll_alu_a.png`
- encoded — XD5/door_shutter_roll_alu_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_shutter_roll_alu_b.png`
- encoded — XD5/door_shutter_roll_blue_rust — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_shutter_roll_blue_rust.png`
- encoded — XD5/door_shutter_roll_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_shutter_roll_green.png`
- encoded — XD5/door_shutter_roll_steel_grey_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_shutter_roll_steel_grey_a.png`
- encoded — XD5/door_shutter_roll_steel_grey_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_shutter_roll_steel_grey_b.png`
- encoded — XD5/door_steel_panel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_steel_panel.png`
- encoded — XD5/door_window_grille_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_window_grille_a.png`
- encoded — XD5/door_window_grille_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_window_grille_b.png`
- encoded — XD5/door_wood_panel_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_wood_panel_a.png`
- encoded — XD5/door_wood_panel_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_wood_panel_b.png`
- encoded — XD5/door_wood_planks_old — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_door_wood_planks_old.png`
- quality_reject — XD5/fabric_canvas_blue_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_fabric_canvas_blue_a.png`
- quality_reject — XD5/fabric_canvas_blue_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_fabric_canvas_blue_b.png`
- encoded — XD5/fabric_canvas_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_fabric_canvas_green.png`
- encoded — XD5/fabric_canvas_stripe — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_fabric_canvas_stripe.png`
- encoded — XD5/fabric_tarp_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_fabric_tarp_blue.png`
- encoded — XD5/fabric_tarp_orange — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_fabric_tarp_orange.png`
- encoded — XD5/glass_block — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_glass_block.png`
- encoded — XD5/glass_curtain_blue — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_glass_curtain_blue.png`
- encoded — XD5/glass_curtain_dark — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_glass_curtain_dark.png`
- encoded — XD5/glass_curtain_silver — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_glass_curtain_silver.png`
- encoded — XD5/glass_window_alu_strip — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_glass_window_alu_strip.png`
- quality_reject — XD5/grass_clover — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_grass_clover.png`
- quality_reject — XD5/grass_lawn_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_grass_lawn_a.png`
- quality_reject — XD5/grass_lawn_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_grass_lawn_b.png`
- quality_reject — XD5/grass_leaflitter — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_grass_leaflitter.png`
- quality_reject — XD5/grass_patchy — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_grass_patchy.png`
- quality_reject — XD5/grass_wild — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_grass_wild.png`
- quality_reject — XD5/gravel_ballast — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_gravel_ballast.png`
- quality_reject — XD5/gravel_crushed_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_gravel_crushed_grey.png`
- quality_reject — XD5/gravel_fine_path — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_gravel_fine_path.png`
- encoded — XD5/gravel_pebbles — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_gravel_pebbles.png`
- quality_reject — XD5/gravel_port_yard — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_gravel_port_yard.png`
- encoded — XD5/insert_concrete_cover — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_insert_concrete_cover.png`
- encoded — XD5/insert_drain_channel — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_insert_drain_channel.png`
- encoded — XD5/insert_gully_grate — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_insert_gully_grate.png`
- encoded — XD5/insert_manhole_round_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_insert_manhole_round_a.png`
- encoded — XD5/insert_manhole_round_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_insert_manhole_round_b.png`
- encoded — XD5/insert_manhole_square — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_insert_manhole_square.png`
- encoded — XD5/ke_concrete_revetment_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_concrete_revetment_a.png`
- quality_reject — XD5/ke_concrete_revetment_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_concrete_revetment_b.png`
- quality_reject — XD5/ke_cut_granite_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_cut_granite_a.png`
- quality_reject — XD5/ke_cut_granite_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_cut_granite_b.png`
- encoded — XD5/ke_mud_bank — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_mud_bank.png`
- quality_reject — XD5/ke_riprap — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_riprap.png`
- quality_reject — XD5/ke_rubble_stone_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_rubble_stone_a.png`
- quality_reject — XD5/ke_rubble_stone_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_ke_rubble_stone_b.png`
- encoded — XD5/kerb_concrete_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_kerb_concrete_a.png`
- quality_reject — XD5/kerb_concrete_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_kerb_concrete_b.png`
- quality_reject — XD5/kerb_granite_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_kerb_granite_a.png`
- quality_reject — XD5/kerb_granite_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_kerb_granite_b.png`
- encoded — XD5/kerb_gutter — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_kerb_gutter.png`
- quality_reject — XD5/mask_dirt_edge — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_dirt_edge.png`
- quality_reject — XD5/mask_drip_edge — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_drip_edge.png`
- quality_reject — XD5/mask_grunge1 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_grunge1.png`
- quality_reject — XD5/mask_grunge2 — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_grunge2.png`
- quality_reject — XD5/mask_puddle_big — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_big.png`
- quality_reject — XD5/mask_puddle_cluster — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_cluster.png`
- quality_reject — XD5/mask_puddle_crack — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_crack.png`
- encoded — XD5/mask_puddle_drain — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_drain.png`
- encoded — XD5/mask_puddle_edge — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_edge.png`
- quality_reject — XD5/mask_puddle_long — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_long.png`
- quality_reject — XD5/mask_puddle_market — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_market.png`
- quality_reject — XD5/mask_puddle_pothole — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_pothole.png`
- encoded — XD5/mask_puddle_round — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_round.png`
- quality_reject — XD5/mask_puddle_ruts — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_ruts.png`
- quality_reject — XD5/mask_puddle_sheet — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_sheet.png`
- quality_reject — XD5/mask_puddle_splotch — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_puddle_splotch.png`
- quality_reject — XD5/mask_wet_streak — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_mask_wet_streak.png`
- encoded — XD5/metal_container_blue_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_container_blue_a.png`
- encoded — XD5/metal_container_blue_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_container_blue_b.png`
- encoded — XD5/metal_container_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_container_green.png`
- encoded — XD5/metal_container_red_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_container_red_a.png`
- encoded — XD5/metal_container_red_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_container_red_b.png`
- encoded — XD5/metal_corten — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_corten.png`
- encoded — XD5/metal_diamond_plate_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_diamond_plate_a.png`
- encoded — XD5/metal_diamond_plate_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_diamond_plate_b.png`
- encoded — XD5/metal_galvanised_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_galvanised_a.png`
- encoded — XD5/metal_galvanised_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_galvanised_b.png`
- encoded — XD5/metal_mesh_fence — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_mesh_fence.png`
- encoded — XD5/metal_painted_green_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_painted_green_a.png`
- encoded — XD5/metal_painted_green_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_painted_green_b.png`
- encoded — XD5/metal_painted_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_painted_grey.png`
- quality_reject — XD5/metal_rust_heavy — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_rust_heavy.png`
- encoded — XD5/metal_rust_light — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_rust_light.png`
- encoded — XD5/metal_ship_hull — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_ship_hull.png`
- encoded — XD5/metal_stainless_brushed — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_metal_stainless_brushed.png`
- encoded — XD5/paver_brick_herringbone_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_brick_herringbone_a.png`
- encoded — XD5/paver_brick_herringbone_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_brick_herringbone_b.png`
- encoded — XD5/paver_cement_tile_old — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_cement_tile_old.png`
- quality_reject — XD5/paver_granite_slab_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_granite_slab_a.png`
- quality_reject — XD5/paver_granite_slab_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_granite_slab_b.png`
- encoded — XD5/paver_grass_block — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_grass_block.png`
- encoded — XD5/paver_hex_grey_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_hex_grey_a.png`
- encoded — XD5/paver_hex_grey_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_hex_grey_b.png`
- encoded — XD5/paver_interlock_zigzag_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_interlock_zigzag_a.png`
- encoded — XD5/paver_interlock_zigzag_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_interlock_zigzag_b.png`
- encoded — XD5/paver_square_40_pattern_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_square_40_pattern_a.png`
- encoded — XD5/paver_square_40_pattern_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_square_40_pattern_b.png`
- encoded — XD5/paver_tactile_yellow — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_tactile_yellow.png`
- encoded — XD5/paver_terrazzo_tile_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_terrazzo_tile_a.png`
- quality_reject — XD5/paver_terrazzo_tile_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_paver_terrazzo_tile_b.png`
- encoded — XD5/road_asphalt_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_asphalt_a.png`
- encoded — XD5/road_asphalt_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_asphalt_b.png`
- encoded — XD5/road_asphalt_cracked — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_asphalt_cracked.png`
- encoded — XD5/road_asphalt_dusty — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_asphalt_dusty.png`
- encoded — XD5/road_asphalt_patched_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_asphalt_patched_a.png`
- encoded — XD5/road_asphalt_patched_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_asphalt_patched_b.png`
- encoded — XD5/road_concrete_alley_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_concrete_alley_a.png`
- encoded — XD5/road_concrete_alley_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_concrete_alley_b.png`
- encoded — XD5/road_concrete_slab_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_concrete_slab_a.png`
- quality_reject — XD5/road_concrete_slab_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_concrete_slab_b.png`
- quality_reject — XD5/road_setts_granite_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_setts_granite_a.png`
- quality_reject — XD5/road_setts_granite_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_road_setts_granite_b.png`
- encoded — XD5/roof_clay_flat_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_clay_flat_a.png`
- encoded — XD5/roof_clay_flat_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_clay_flat_b.png`
- encoded — XD5/roof_clay_interlock_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_clay_interlock_a.png`
- encoded — XD5/roof_clay_interlock_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_clay_interlock_b.png`
- encoded — XD5/roof_clay_ridge_mossy — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_clay_ridge_mossy.png`
- encoded — XD5/roof_concrete_tile_grey_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_concrete_tile_grey_a.png`
- encoded — XD5/roof_concrete_tile_grey_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_concrete_tile_grey_b.png`
- encoded — XD5/roof_fibrocement_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_fibrocement_a.png`
- encoded — XD5/roof_fibrocement_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_fibrocement_b.png`
- encoded — XD5/roof_flat_bitumen — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_flat_bitumen.png`
- encoded — XD5/roof_flat_coating_green — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_flat_coating_green.png`
- encoded — XD5/roof_flat_concrete_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_flat_concrete_a.png`
- encoded — XD5/roof_flat_concrete_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_flat_concrete_b.png`
- encoded — XD5/roof_flat_tiled_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_flat_tiled_a.png`
- encoded — XD5/roof_flat_tiled_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_flat_tiled_b.png`
- encoded — XD5/roof_glazed_green_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_glazed_green_a.png`
- encoded — XD5/roof_glazed_green_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_glazed_green_b.png`
- encoded — XD5/roof_glazed_yellow — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_glazed_yellow.png`
- encoded — XD5/roof_tole_blue_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_blue_a.png`
- encoded — XD5/roof_tole_blue_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_blue_b.png`
- encoded — XD5/roof_tole_galv_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_galv_a.png`
- encoded — XD5/roof_tole_galv_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_galv_b.png`
- encoded — XD5/roof_tole_patchwork — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_patchwork.png`
- encoded — XD5/roof_tole_red_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_red_a.png`
- encoded — XD5/roof_tole_red_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_red_b.png`
- encoded — XD5/roof_tole_rusty_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_rusty_a.png`
- encoded — XD5/roof_tole_rusty_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_roof_tole_rusty_b.png`
- encoded — XD5/soil_beach_sand — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_soil_beach_sand.png`
- encoded — XD5/soil_dry — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_soil_dry.png`
- quality_reject — XD5/soil_garden — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_soil_garden.png`
- encoded — XD5/soil_path — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_soil_path.png`
- encoded — XD5/soil_sand — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_soil_sand.png`
- encoded — XD5/soil_wet — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_soil_wet.png`
- encoded — XD5/trim_civic — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_civic.png`
- quality_reject — XD5/trim_collective — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_collective.png`
- encoded — XD5/trim_french_cornice — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_french_cornice.png`
- encoded — XD5/trim_highrise — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_highrise.png`
- encoded — XD5/trim_shopfront — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_shopfront.png`
- encoded — XD5/trim_temple — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_temple.png`
- encoded — XD5/trim_tube_house — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_tube_house.png`
- encoded — XD5/trim_warehouse — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_trim_warehouse.png`
- encoded — XD5/wall_acp_silver — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_acp_silver.png`
- encoded — XD5/wall_acp_white — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_acp_white.png`
- encoded — XD5/wall_brick_french_old — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_brick_french_old.png`
- encoded — XD5/wall_brick_hollow_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_brick_hollow_a.png`
- encoded — XD5/wall_brick_hollow_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_brick_hollow_b.png`
- encoded — XD5/wall_brick_painted — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_brick_painted.png`
- encoded — XD5/wall_brick_red_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_brick_red_a.png`
- encoded — XD5/wall_brick_red_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_brick_red_b.png`
- encoded — XD5/wall_brick_render_loss — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_brick_render_loss.png`
- encoded — XD5/wall_concrete_board_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_concrete_board_a.png`
- encoded — XD5/wall_concrete_board_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_concrete_board_b.png`
- encoded — XD5/wall_concrete_panel_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_concrete_panel_a.png`
- encoded — XD5/wall_concrete_panel_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_concrete_panel_b.png`
- encoded — XD5/wall_concrete_smooth_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_concrete_smooth_a.png`
- encoded — XD5/wall_concrete_smooth_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_concrete_smooth_b.png`
- quality_reject — XD5/wall_granite_cladding_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_granite_cladding_a.png`
- quality_reject — XD5/wall_granite_cladding_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_granite_cladding_b.png`
- encoded — XD5/wall_plaster_cream_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_cream_a.png`
- encoded — XD5/wall_plaster_cream_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_cream_b.png`
- encoded — XD5/wall_plaster_grey_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_grey_a.png`
- encoded — XD5/wall_plaster_grey_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_grey_b.png`
- encoded — XD5/wall_plaster_lavender_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_lavender_a.png`
- encoded — XD5/wall_plaster_lavender_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_lavender_b.png`
- encoded — XD5/wall_plaster_mint_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_mint_a.png`
- encoded — XD5/wall_plaster_mint_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_mint_b.png`
- encoded — XD5/wall_plaster_pink_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_pink_a.png`
- encoded — XD5/wall_plaster_pink_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_pink_b.png`
- quality_reject — XD5/wall_plaster_rough_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_rough_a.png`
- quality_reject — XD5/wall_plaster_rough_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_rough_b.png`
- encoded — XD5/wall_plaster_skyblue_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_skyblue_a.png`
- encoded — XD5/wall_plaster_skyblue_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_skyblue_b.png`
- encoded — XD5/wall_plaster_terracotta_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_terracotta_a.png`
- encoded — XD5/wall_plaster_terracotta_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_terracotta_b.png`
- encoded — XD5/wall_plaster_twotone — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_twotone.png`
- encoded — XD5/wall_plaster_white_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_white_a.png`
- encoded — XD5/wall_plaster_white_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_white_b.png`
- encoded — XD5/wall_plaster_white_c — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_white_c.png`
- encoded — XD5/wall_plaster_white_d — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_white_d.png`
- encoded — XD5/wall_plaster_yellow_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_yellow_a.png`
- encoded — XD5/wall_plaster_yellow_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_plaster_yellow_b.png`
- encoded — XD5/wall_polycarb — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_polycarb.png`
- quality_reject — XD5/wall_render_grey_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_render_grey_a.png`
- quality_reject — XD5/wall_render_grey_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_render_grey_b.png`
- encoded — XD5/wall_stucco_cream_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_cream_a.png`
- encoded — XD5/wall_stucco_cream_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_cream_b.png`
- encoded — XD5/wall_stucco_ochre_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_ochre_a.png`
- encoded — XD5/wall_stucco_ochre_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_ochre_b.png`
- encoded — XD5/wall_stucco_ochre_rustic_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_ochre_rustic_a.png`
- encoded — XD5/wall_stucco_ochre_rustic_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_ochre_rustic_b.png`
- encoded — XD5/wall_stucco_peeling — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_peeling.png`
- encoded — XD5/wall_stucco_salmon_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_salmon_a.png`
- encoded — XD5/wall_stucco_salmon_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_stucco_salmon_b.png`
- encoded — XD5/wall_terrazzo_wall — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_terrazzo_wall.png`
- encoded — XD5/wall_tile_beige_large_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_beige_large_a.png`
- encoded — XD5/wall_tile_beige_large_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_beige_large_b.png`
- encoded — XD5/wall_tile_brickslip_red_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_brickslip_red_a.png`
- encoded — XD5/wall_tile_brickslip_red_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_brickslip_red_b.png`
- encoded — XD5/wall_tile_mosaic_blue_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_mosaic_blue_a.png`
- encoded — XD5/wall_tile_mosaic_blue_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_mosaic_blue_b.png`
- encoded — XD5/wall_tile_mosaic_white_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_mosaic_white_a.png`
- encoded — XD5/wall_tile_mosaic_white_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_mosaic_white_b.png`
- encoded — XD5/wall_tile_pink_square_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_pink_square_a.png`
- encoded — XD5/wall_tile_pink_square_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_pink_square_b.png`
- quality_reject — XD5/wall_tile_stonelook_grey — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tile_stonelook_grey.png`
- encoded — XD5/wall_tonclad_blue_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tonclad_blue_a.png`
- encoded — XD5/wall_tonclad_blue_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tonclad_blue_b.png`
- encoded — XD5/wall_tonclad_grey_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tonclad_grey_a.png`
- encoded — XD5/wall_tonclad_grey_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_tonclad_grey_b.png`
- encoded — XD5/wall_ventblock_circle — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_ventblock_circle.png`
- encoded — XD5/wall_ventblock_flower_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_ventblock_flower_a.png`
- encoded — XD5/wall_ventblock_flower_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_ventblock_flower_b.png`
- quality_reject — XD5/wall_washedstone_grey_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_washedstone_grey_a.png`
- quality_reject — XD5/wall_washedstone_grey_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_washedstone_grey_b.png`
- encoded — XD5/wall_washedstone_pink_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_washedstone_pink_a.png`
- quality_reject — XD5/wall_washedstone_pink_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_washedstone_pink_b.png`
- encoded — XD5/wall_wood_planks_a — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_wood_planks_a.png`
- encoded — XD5/wall_wood_planks_b — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wall_wood_planks_b.png`
- encoded — XD5/wood_deck_pier — `C:/Users/Admin/hp-world-work/gfx/ktx2/contacts/xd5_wood_deck_pier.png`

Bằng chứng công việc: C:/Users/Admin/hp-world-work/gfx/pipeline-stages.json, encode-pipeline.log, ingest-*.log, package-audit.json và x0eP-evidence/probes/. Toàn bộ binary/evidence ngoài checkout; report là artifact duy nhất bắt buộc trong Git.

STATUS: NO-GO: RGBA45 còn 236 phép đo FAIL; stress T3/T2M desktop vượt budget; 76 row bị gate xử lý/encode từ chối; 5 visual fail vẫn refused; 1 lỗi isolation kế thừa; Claude chưa duyệt toàn bộ contacts
