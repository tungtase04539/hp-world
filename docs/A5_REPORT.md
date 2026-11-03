**A5 — bồn hoa thủ tục, bồn cây tròn và tên/màu công trình — 01/11/2026.**

Kit và phần sửa trong phạm vi A5 đã được triển khai. Nghiệm thu toàn nhiệm vụ vẫn **NO-GO**: bộ quét nghiêm còn phát hiện tên/token trong mã ngoài phạm vi được phép sửa, gồm hai comment của atlas A6 được bảo vệ. Chỉ dòng `_BRAND` nguyên văn được miễn theo yêu cầu; không nới baseline để làm xanh CI.

Bản nền thực có trong hộp là `ece9f211b3fac656ad13b78f6146e40e70897776` (`base`). Không có ref `noibo` hoặc object `3df64070`; `a5/identity.json`, `a5/diff_noibo.log` và `.exit` lưu lỗi Git. Các phép trước/sau dưới đây dùng đúng snapshot có thật, không thay nó bằng tên nhánh/lịch sử được yêu cầu. Cần chạy lại phép so `3df64070` và `git diff --stat noibo` trên host.

Các tệp thay đổi: `js/flowerbeds.js`, `js/world.js`, `js/brands.js`, `tools/ci_brand_grep.mjs`, `tools/data/brand_denylist_extra.json`, `tools/data/brand_grep_baseline.json`, `tests/a5_flowerbeds.test.mjs`, `KNOWLEDGE.md`, `docs/A5_REPORT.md`. Các đĩa bát giác của sân nhà thờ thực nằm trong block `garden6` của `world.js`, nên không cần sửa `props.js`; ô dù bát giác được giữ nguyên. Atlas A6 và `world.makeTextSprite` được so byte nguyên vẹn; các hunk còn lại của `world.js` chỉ là import/khối bồn và tên/comment/màu của công trình. Bằng chứng: `a5/scope_review.json` và `a5/diff_base.log`.

Mọi hình học/texture mới đều tự dựng/tự vẽ bằng canvas, không tải ảnh hay mô hình ngoài. Giữ 268 footprint (245 bồn hoa, 23 bồn cây); tâm và đường kính theo dữ liệu cũ. Bồn giữa nâng chân từ mặt đất +0,02 lên +0,16 m để mặt sân cũ không xuyên qua đất. Bó vỉa hoa cao đúng 0,15 m; bồn cây có thành cao 0,38 m, đất và một bụi tròn xén thấp. Cụm hoa dùng hai thẻ đứng chéo + một thẻ tán, alpha test, ba màu đỏ/hồng/vàng có tâm sẫm và lá; texture 256×256, bù tỷ lệ thẻ để cánh tròn.

Mỗi loại phần dùng một `InstancedMesh`/một vật liệu chung cho toàn bộ bồn. Vật liệu Lambert có hạt đá, đất và lá, nhận ánh sáng/bóng của game; fill màu thấp giữ hoa và viền đá trong đêm. Có tối đa 6 mesh: bó vỉa, đất, viền bụi, hoa, bụi cây, impostor. Trong góc công viên không có bụi bồn cây gần nên 5 mesh được vẽ. Không thêm point light hay lượt vẽ riêng cho từng bồn.

| Phần / tam giác mỗi bồn hoa lớn | TIER 0–1 | TIER 2–3 |
| --- | ---: | ---: |
| Bó vỉa | 192 | 384 |
| Đất | 24 | 48 |
| Viền bụi | 192 | 384 |
| Hoa | 360 | 2,100 |
| Impostor (kể cả vùng chồng) | 24 | 24 |
| **Tổng tối đa / bồn lớn** | **792** | **2,940** |
| **Mật độ cực đại trên footprint thật (tam giác/m²)** | **59.00** | **146.71** |

Các tổng trên tính cả 24 tam giác impostor khi hai LOD chồng nhau, vẫn thấp hơn trần 800 / khoảng 3.000 và 400 tam giác/m². Từ 48 đến 60 m dùng smoothstep + dither bù nhau cố định theo pixel; sau 60 m chỉ còn đĩa top view tự vẽ. Không phụ thuộc clock nên chế độ giảm chuyển động không có hoạt ảnh riêng. Hook `scene.onBeforeRender` nén đồng thời ma trận/palette/tâm trước khi GPU upload. `a5/geometry_by_tier.json` chứa thống kê bốn tier; `quality/kit_lod.png` là fixture shader gần/chuyển/xa (đối chiếu riêng shader), không phải ảnh gameplay.

Loader GLB hoa cũ đã bỏ hoàn toàn. Kiểm toàn cây `js/` không còn tham chiếu; bộ thu URL phát hành giảm 91 → 90, chỉ loại `assets/flowerbed_a.glb`, không thêm GLB (`a5/asset_url_diff.json`). GLB lite cũ có 63.590 tam giác; số này lấy trực tiếp từ accessor index trong asset được cấp (`a5/legacy_geometry.json`).

**Đo hình học khi bật/tắt bồn.** Đọc `__hp.renderer.info.render` ngay sau lượt vẽ world, trước lượt hậu kỳ toàn màn hình (TIER 3 đọc cuối frame chỉ thấy tam giác hậu kỳ). Mỗi trạng thái lấy trung vị ba frame; đây là đếm hình học/draw call, không đo FPS hay hiệu năng SwiftShader. Nguồn thô nằm trong `views/a5_t{1,3}_{day,night}/summary.json`, mục `views[].budget`.

| Góc `park_nvt_ha` | Δ calls | Δ tam giác | Tổng tam giác phần | Kết quả |
| --- | ---: | ---: | ---: | --- |
| TIER 1, day | 5 | 18894 | 18894 | Đạt |
| TIER 1, night | 5 | 18894 | 18894 | Đạt |
| TIER 3, day | 5 | 44694 | 44694 | Đạt |
| TIER 3, night | 5 | 44694 | 44694 | Đạt |


**Tên và màu công trình.** Danh mục ngoài repo `a5/renames_applied.json` ghi đủ 119 phép đổi tên (gồm hằng/biến và các nhóm), `a5/colours.json` ghi 248 hằng màu cùng vị trí nguồn. Tên mới dùng công năng + vị trí, không đổi hình học/footprint. Giữ phân loại của bộ gom ô/hero: các nhóm vốn không có mã hero tránh tên mới vô tình kích hoạt luật xóa nhà. Hai nhà điện máy vốn bị ép `house` nay dùng nhánh suy hình học và vẫn là `house` (cao 13,6 m / 8 m, thấp hơn ngưỡng 22 m). Pano codes giữ nguyên. `a5/rename_audit.json` đối chiếu token trong diff: hai ánh xạ dự phòng của bộ quy tắc không được áp dụng đã loại khỏi số đếm.

Các định danh đích: `bank_minhkhai`, `bank_dbp`, `bank_lake_tower`, `bank_quangtrung`, `bank_ndc`, `bank_hoangdieu`, `bank_pnl`, `jewel_tohieu`, `bank_tohieu_230`, `telecom_hvt`, `tyres_hvt`, `garage_hvt`, `electronics_lkt`, `BANK_TOWER`, `ks_cang`, `congty_taichinh_hd_villa`, `lkt_shop_florist`, `lkt_cooling`, `tb_kitchen`, `bankSign`, `thuongmai_venho`, `hotel_lake`, `electronics_pnl`, `electronics`, `grocery_tohieu`, `day_pharmacy_172`, `hbt_medical`, `hbt_language`, `hbt_beauty`, `hbt_hair`, `hbt_furniture`, `tyres`, `shipping`, `bank_dbp_civic`, `dbp_bank`, `dbp_shipping`, `dbp_grocery`, `tb_hospital`, `tb_hospital_thap`, `tb_congty_taichinh_ntp`, `tb_beauty`, `tb_bank`, `tb_fashion`, `tb_bank_5720`, `tb_bank_5760`, `electronics_bachdang`, `electronics_baove`, `pylon_electronics`, `bank_bachdang`, `fashion`, `dl_congty_taichinh_villa`, `dl_cafe`, `bs_drinks`, `cb_congty_taichinh_dbp`, `cb_bank`, `cb_commercial_securities`, `cb_bank_villa`, `cb_bank_10216`, `cn_ebikes`, `cn_telecom_tower`, `dm_motorbikes`, `dm_bedding`, `dm_bank`, `ln_jewel`, `ln_bedding`, `ln_goc_phap_bank`, `ln_convenience`, `ln_pawn`, `ln_bank`, `ln_bank_11661`, `ln_telecom`, `ln_fashion`, `ln_fashion_11715`, `ln_fashion_11721`, `ln_toys`, `ln_shop`, `ln_pawn_hosen`, `v5_bank`, `v5_fashion`, `v5_phone`, `v2_bank`, `v2_grocery`, `v6_tqk_bank`, `v6_hbt_phone`, `singing`, `fashion_13797`, `fashion_13806`, `bank_ngo125`, `bank_177`, `w2_goc_convenience_177`, `shoes`, `phone`, `convenience`, `beauty`, `bank`, `logistics`, `w4_bank`, `w4_food`, `w5_bank_dth`, `w5_construction_dirt`, `w5_construction_scaffold`, `w5_construction_tarp`, `sb_371_grocery`, `s2_catcut_grocery`, `s3_bedding_lkt`, `fashion_17304`, `s4_hvt35_fashion`, `s4_bedding_thd`, `s4_telecom_ldh`, `phone_17484`, `tb_fashion_dbp`, `fashion82`, `s4_phone_tp`, `hotel_hvd`, `language_hosen`, `bs_kiosk_finance`, `restaurant_hosen`, `grill_dbp`.

Các hằng màu nhận diện trong mã dịch khỏi bảng màu gốc theo hướng xanh xám, xanh ngọc trầm, đỏ đất và vàng nâu; các vật liệu trung tính/đá/kem giữ vai trò nền. Bảng dưới ghi các cặp hex nguồn trước → sau, gộp cặp trùng trong cùng khối; một dòng nhiều tên nghĩa là các hằng nằm trong khối dựng chung. Các ảnh `quality/colours_*.png` thể hiện từng cặp; chúng là swatch nguồn, cần đối chiếu thêm ánh sáng thực trong ảnh phố.

| Nhóm / khối | Hex trước → sau |
| --- | --- |
| `congty_taichinh_hd_villa` | `#0f6a38 → #244e45` |
| `bank_minhkhai` | `#1c56a0 → #3d5c77` |
| `bank_dbp` | `#0b6e4f → #244e45` |
| `thuongmai_venho` | `#2f5266 → #364858`; `#d51f2e → #ab6141` |
| `bank_lake_tower` | `#d51f2e → #ab6141` |
| `hotel_lake` | `#1c3f6e → #2c4356` |
| `bank_quangtrung` | `#c95b35 → #aa694d`; `#0e8a45 → #2d6357`; `#b0402a → #93583f` |
| `bank_ndc` | `#12409e → #39566f` |
| `bank_hoangdieu` | `#12409e → #39566f` |
| `bank_pnl` | `#0e8a45 → #2d6357` |
| `electronics_pnl` | `#c1201a → #99573a` |
| `electronics` | `#2d5d8a → #3c5a74`; `#0c7a3c → #28574c`; `#e8a013 → #b7863d` |
| `grocery_tohieu` | `#c8102e → #975539`; `#f2b705 → #b4843c`; `#7a1420 → #613725` |
| `day_pharmacy_172` | `#1550a0 → #3b5972`; `#c01822 → #975539`; `#123c78 → #2c4356` |
| `jewel_tohieu` | `#c81a28 → #9e5a3c`; `#12203a → #17232d`; `#e8b34c → #cba162` |
| `bank_tohieu_230` | `#0f6a38 → #244e45`; `#0b7a41 → #27564c` |
| `hbt_beauty` | `#1c56a0 → #3d5c77`; `#e8b823 → #c08e43`; `#c62828 → #a55f41`; `#ffe066 → #d7b787`; `#d96b2b → #b76745` |
| `hbt_beauty`, `hbt_medical` | `#1c56a0 → #3d5c77`; `#e2711d → #ba883e` |
| `hbt_beauty`, `hbt_language` | `#1d5fa8 → #40617d`; `#1b4f9e → #3c5b75` |
| `hbt_hair` | `#1e63b0 → #436583`; `#123f8f → #344e65`; `#0d2f6b → #26394a` |
| `hbt_furniture` | `#1c56a0 → #3d5c77`; `#ffe066 → #d7b787`; `#c62828 → #a55f41` |
| `telecom_hvt` | `#2f6fb5 → #4b7191`; `#1f66b0 → #446684` |
| `tyres_hvt` | `#f2c21a → #c18f44`; `#2f6db5 → #4b7191` |
| `garage_hvt` | `#1f4e9e → #3e5d78`; `#f2c21a → #c18f44` |
| `shipping` | `#8e3b2e → #784e3c`; `#b01f1f → #915237`; `#ffd21a → #c4954e` |
| `bank_dbp_civic` | `#0b5ea8 → #3a5871` |
| `dbp_bank` | `#b5533c → #9b654f`; `#c62828 → #a55f41`; `#0f4c9e → #38546d` |
| `dbp_shipping`, `dbp_grocery` | `#0e5a9e → #38546c`; `#8a5a28 → #745b37`; `#d31c25 → #a85f40` |
| `lkt_cooling` | `#8e2222 → #764733`; `#c62828 → #a55f41`; `#10467e → #2e4559`; `#1769aa → #3f5f7a`; `#c0a070 → #af9a79` |
| `tb_kitchen` | `#c96a2a → #a86244` |
| `tb_bank_5760` | `#8e1f24 → #754530` |
| `dl_congty_taichinh_villa` | `#7a5a24 → #665031`; `#9a3f2c → #82513d`; `#1c4f9c → #3c5a74` |
| `dl_cafe` | `#6a1f1f → #58372a`; `#b3241c → #915237` |
| `bs_drinks` | `#e2b96a → #cbaa79`; `#1a6b35 → #27564c` |
| `cb_congty_taichinh_dbp` | `#d51f2e → #ab6141` |
| `cb_bank` | `#8a6a3a → #776345`; `#c17a6a → #af8674`; `#d8c48a → #c8b293`; `#b89a5a → #a58b66`; `#1c56a0 → #3d5c77` |
| `cb_commercial_securities` | `#2e6e56 → #365e55`; `#8a1414 → #6d3e29` |
| `cb_bank_villa` | `#9a5a44 → #866050`; `#1c3f8a → #365169`; `#ffd21a → #c4954e` |
| `cb_bank_10216` | `#d11a1a → #a55d3f`; `#0e6a38 → #234d44` |
| `cn_ebikes` | `#0e6a3a → #234d44` |
| `dm_motorbikes` | `#c42026 → #a05a3d`; `#0a7c3f → #28574c` |
| `dm_bedding` | `#2a5a86 → #39566f` |
| `dm_bank` | `#0e6fbf → #436582`; `#0056a4 → #355067` |
| `ln_jewel` | `#e8c85a → #cda76d`; `#6a5a33 → #5c4e3a`; `#a01c1c → #834a32`; `#b01c1c → #8e5136`; `#c23a2a → #a25f42`; `#c05a8a → #a96992`; `#c1201a → #99573a` |
| `ln_bedding`, `ln_jewel` | `#1c56a0 → #3d5c77` |
| `ln_goc_phap_bank` | `#e6cf88 → #d3ba93`; `#8a5a3a → #775445`; `#0b6e4f → #244e45` |
| `ln_convenience` | `#c1201a → #99573a` |
| `ln_pawn` | `#e6c84a → #c99f60` |
| `ln_bank` | `#c1201a → #99573a`; `#2f7a9a → #426380`; `#1c6ea8 → #40607c` |
| `ln_bank`, `ln_bank_11661` | `#2f6a8a → #3c5b75`; `#f0a000 → #ae803a`; `#1c4a8a → #365169` |
| `ln_bank`, `ln_telecom` | `#d6382c → #b46746` |
| `ln_fashion` | `#e07a2a → #be8d44` |
| `ln_fashion_11721` | `#c1201a → #99573a` |
| `ln_toys` | `#c1201a → #99573a`; `#ffe000 → #ba883e` |
| `ln_pawn_hosen` | `#e6c84a → #c99f60` |
| `v5_bank` | `#e8821e → #bf8c40` |
| `v5_fashion`, `v5_phone` | `#e0489a → #ae7298`; `#e07a2a → #be8d44`; `#5a4a2a → #4d412f`; `#3a2a1a → #30281d`; `#3f6a8a → #496278`; `#1c56a0 → #3d5c77`; `#1550c8 → #496d8d`; `#0a3a8a → #30485d` |
| `v2_bank` | `#e8541c → #b76745` |
| `v2_grocery` | `#2e7d32 → #396a60`; `#e2571c → #b36544` |
| `v6_tqk_bank` | `#1c56a0 → #3d5c77` |
| `v6_hbt_phone` | `#0a7a44 → #27554b` |
| `singing` | `#1f8a4c → #336f62` |
| `fashion_13797` | `#e57ba3 → #c396b2` |
| `bank_ngo125` | `#14808a → #334d63`; `#ff8a2a → #c89c5a` |
| `w2_goc_convenience_177` | `#d8b24a → #bd975d`; `#d21f26 → #a96040` |
| `shoes` | `#1550a0 → #3b5972`; `#d21f26 → #a96040` |
| `convenience` | `#c53a2a → #a46043`; `#c1201a → #99573a` |
| `beauty` | `#b0357a → #8d5177` |
| `bank` | `#0e3d78 → #2b4153`; `#e8791f → #bf8c40` |
| `w4_bank` | `#0a8f4e → #2e6458` |
| `w4_food` | `#e26a12 → #b1823b` |
| `w5_bank_dth` | `#0aa0a0 → #37536b`; `#1a8f8f → #37526a` |
| `w5_construction_dirt`, `w5_construction_scaffold`, `w5_construction_tarp` | `#d2502a → #af6545`; `#2f7d4f → #3a6a60`; `#9a5a44 → #866050` |
| `sb_371_grocery` | `#0f6a38 → #244e45` |
| `s2_catcut_grocery` | `#c8102e → #975539`; `#f2c200 → #b0813b`; `#cf5a2a → #ad6445`; `#1c56a0 → #3d5c77` |
| `s3_bedding_lkt` | `#2f7d3f → #3a6a60`; `#1f6a30 → #2a584e`; `#e8c96a → #d0ae7a` |
| `s4_hvt35_fashion` | `#7a1533 → #563149`; `#8e1f24 → #754530`; `#ffd21a → #c4954e` |
| `s4_bedding_thd` | `#cbb890 → #beae96`; `#123f7a → #2d4457` |
| `s4_telecom_ldh` | `#2e5a8a → #3c5a74`; `#2e8b57 → #3c7669`; `#e60012 → #a15b3d` |
| `electronics_lkt` | `#1c1d20 → #374b50`; `#111214 → #30464b` |
| `tb_bank` | `#6b5ca8 → #687d76`; `#6b3fa0 → #476c62` |
| `tb_beauty` | `#23262a → #4c424b`; `#101214 → #3d343c` |
| `cn_telecom_tower` | `#1c56a0 → #446776` |
| `bank_bachdang` | `#2a5fa8 → #476c66`; `#1257a5 → #385c59` |
| `bank_177` | `#0b6e4f → #466d71` |
| `ks_cang` | `#3a5a4a → #62533f` |
| `lkt_shop_florist` | `#232428 → #39474c`; `#17181b → #35454b` |
| `tb_hospital` | `#17181a → #37474b`; `#d43b3b → #a65d45`; `#7a1f1f → #78543e` |
| `tb_hospital_thap` | `#9fb6bf → #aab7aa` |
| `tb_congty_taichinh_ntp` | `#e2492f → #a95f46` |
| `tb_fashion` | `#111111 → #464051`; `#9a2c2c → #825744` |
| `tb_bank_5720` | `#1a4f9c → #406875` |
| `electronics_bachdang` | `#d6231f → #af6045` |
| `fashion` | `#5a4fa0 → #657b6f` |
| `ln_fashion_11715` | `#2a2d32 → #45524f` |
| `ln_shop` | `#22252a → #4f4148` |
| `fashion_13806` | `#22252a → #414e58` |
| `phone` | `#1a1d20 → #3c5057` |
| `tb_fashion_dbp` | `#1e2124 → #46534f`; `#111214 → #3a4d48` |
| `fashion82` | `#151515 → #4d4650`; `#2f6f3a → #436b65` |
| `s4_phone_tp` | `#f4c430 → #bd9250`; `#0e3a8a → #314c58` |
| `hotel_hvd` | `#b91c1c → #99573a` |
| `language_hosen` | `#274a72 → #3c5366`; `#1550a0 → #3a5e77` |
| `bs_kiosk_finance` | `#0f6a38 → #244e45` |
| `grill_dbp` | `#8e1f24 → #754530`; `#c2410c → #905137`; `#ffd21a → #c4954e`; `#0e5a8a → #314a5f` |
| `restaurant_hosen` | `#7a5c33 → #69573d`; `#c01822 → #975539` |


**Bộ quét thương hiệu.** Nguồn hiện có 117 regex `BRAND_MAP`, 221 phần tử `BRAND_WATCH`, 8 alias bổ sung; chỉ thêm vào denylist, không bỏ luật. Quét đệ quy mọi `js/**/*.js`, trừ chính `brands.js` và `shopsigns.js` sinh tự động. Không phân biệt hoa/thường, chuẩn hóa NFC, kiểm ranh giới chữ/dấu/số Unicode kể cả ngoài BMP; `_` tách và nối tên nhiều từ. Các từ loại chung do runtime sinh được phép. Baseline khóa đúng file + nguyên văn + SHA-256 một dòng `_BRAND`; chỉ được thu nhỏ, dòng mất thì phải xóa mục, bản sao/biến thể không được miễn.

Kết quả cuối: **153 dòng lỗi / 51 tệp**, và **1 dòng ‘chờ A6’** không tính lỗi. Cùng công cụ/quy tắc trên snapshot base: **696 dòng lỗi**, cùng một baseline. Trong `world.js` còn hai comment của atlas A6 và năm dòng biến kỹ thuật trùng token denylist; 146 dòng còn lại nằm ngoài file cho phép. Ví dụ nhóm tệp bị chặn phạm vi: `cellfacade.js`, `cellsink.js`, `herokit.js`, `shared/textfilter.js`, `device.js`, `lm/*`, `ui/*`. Không sửa các file ấy và không biến chúng thành ngoại lệ. Log CLI có đầy đủ `file:line`; JSON gốc lưu nguyên dòng trong `a5/brand_final.json.gz` và `a5/brand_base_final_rules.json.gz`.

Các dòng còn lại trong `world.js`: 903, 906, 18183, 18184, 20589, 20590, 20591. Hai comment A6 cần chủ khối xử lý cùng việc thay safety-net; các va chạm tên biến/tên nền tảng cần chủ tệp hoặc chính sách quét được chủ dự án quyết định. Gate hiện trả lỗi trung thực.

**Kiểm thử bắt buộc.** Không cài package; hộp thiếu dependency server và một số object Git lịch sử. `a5/test_comparison.json` so danh tính lỗi, kèm log raw base và candidate. Bộ A5 chạy Node độc lập qua loader local đã có của repo; kiểm mesh thực, kích thước, texture, LOD, hook/dispose, URL cũ và Unicode/baseline của CLI.

| Lệnh | Candidate | Base / bằng chứng |
| --- | --- | --- |
| `node --test tests/a5_flowerbeds.test.mjs` | 10/10 đạt | `a5/final_kit.log` |
| `node tools/ci_brand_grep.mjs` | Exit 1, 153 dòng | Cùng rules, base exit 1, 696 dòng |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 831 đạt / 7 lỗi / 6 skip | 821 đạt / 7 lỗi / 6 skip; cùng 7 lỗi |
| `node tools/waterbfs.mjs` | Exit 0 | `a5/waterbfs.log` |

| Lỗi có sẵn (cùng trên base) | Nguyên nhân đã thấy trong log |
| --- | --- |
| `act_compact`: state counts / coach keys | Thiếu object Git `74050a34` |
| `ld_invite`: first page transfer/provenance | Thiếu object Git `4c29d…` |
| `ld_queue_frontage` | Thiếu package `ws` |
| `ld_queue_server` | Thiếu package `ws` |
| `preship_fixset`: rollback SQL | Thiếu PGlite |
| `tour_overlay_policy`: save reminder | Harness đòi đường Chrome Windows không tồn tại trong Linux |
| `ui3_brand` | Thiếu package `sharp` |

Kiểm thêm theo CLAUDE: `node tools/check_assets.mjs` trượt do thiếu blob nhạc `assets/audio/music/music-dawn.ogg` tại SHA ghim `2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e`. Cùng lỗi với mã checker gốc của base và các đầu vào không đổi; `a5/check_assets.log`, `a5/check_assets_base.log`, `a5/check_assets_sources.json`, cùng script baseline lưu cách kiểm. Phép thu URL GLB riêng vẫn xác nhận chỉ loại asset hoa cũ.

**Ảnh và giới hạn QA.** Đã dùng `/opt/box/game-shot.mjs` trước, rồi dùng bản mở rộng bên ngoài repo `a5/capture_final.mjs` để đặt đúng camera của `ref/world_shots.mjs`, đo phần vẽ world và ghép ảnh. Chạy một Chromium CPU mỗi lúc, viewport 640×360, service worker bị chặn, `quality=lite`, `qaTier=1|3`, giờ 10/21 đóng băng, seed 314159, `perfstatic=1`, không server. TIER 3 buộc đường asset full theo `device.js`, nên máy chủ QA trả byte lite có sẵn cho những URL full thiếu; từng URL fallback được ghi ở `served.liteFallback`. Không phải chứng nhận chất lượng asset full.

Camera audit đất liền bị mesh `water` che nửa dưới cả trên base lẫn A5 trong hộp. Bộ ảnh so sánh ẩn riêng mesh ấy bằng QA, cùng cách cho hai phía; không sửa engine/terrain. Giữ ảnh thường và phép loại trừ ở `a5/views/camera_hide/` cùng ảnh base lỗi để xem giới hạn này. Ảnh park dùng chính xác (132,70), (−127,142), mắt 1,7 m, heading 0 / 2,2, FOV 62. Ảnh cận ở (136,156;61,224), mắt 1,7 m, hướng vào tâm bồn (136,156;70,224). Camera nhà thờ dùng bộ chọn góc của audit; tọa độ thực ghi trong mỗi summary.

411 tệp JavaScript có sẵn được đối chiếu hash với snapshot base; máy chủ ảnh nền chỉ thay `world.js` và `brands.js` bằng đúng byte gốc. `a5/base_served_integrity.json` ghi 0 sai khác. Module hoa mới chỉ được import trong fixture riêng sau khi chụp nền, không thay cảnh gameplay nền.

Mỗi tổ hợp có sáu ảnh: `park_nvt_ha`, `park_nvt_hb`, `park_anbien_ha`, `park_anbien_hb`, `bed_close`, `proc_lm_cathedral`. Ảnh gốc: `a5/views/{a5,base}_t{1,3}_{day,night}/`. Ảnh ghép: `quality/t{1,3}_{day,night}__<view>__audit_a5.png` (5 góc có reference), và `__before_after.png` (6 góc). Gốc trước/sau dùng cùng viewport/camera; ảnh ghép rộng 960 px, mỗi bên thu về 480×270; ảnh gốc 640×360 vẫn giữ đầy đủ.

| Bộ chụp | Ảnh | Vào game / pageerror / JS–GLB lỗi | Request asset hoa cũ |
| --- | ---: | --- | ---: |
| `a5_t1_day` | 6/6 | Đạt / 0 / 0–0 | 0 |
| `a5_t1_night` | 6/6 | Đạt / 0 / 0–0 | 0 |
| `a5_t3_day` | 6/6 | Đạt / 0 / 0–0 | 0 |
| `a5_t3_night` | 6/6 | Đạt / 0 / 0–0 | 0 |
| `base_t1_day` | 6/6 | Đạt / 0 / 0–0 | 1 |
| `base_t1_night` | 6/6 | Đạt / 0 / 0–0 | 1 |
| `base_t3_day` | 6/6 | Đạt / 0 / 0–0 | 1 |
| `base_t3_night` | 6/6 | Đạt / 0 / 0–0 | 1 |


Lượt TIER 3 ngày đầu đã có ảnh nhưng không chốt được metadata khi SwiftShader tiếp tục render; log/summary lỗi giữ tại `a5/t3_first_incomplete*`. Harness dừng RAF sau ảnh cuối trước khi xuất/ghép PNG; bảng trên chỉ dùng lượt chụp lại của mã cuối.

Ảnh phố trước/sau TIER 1 ngày: `a5/views/{a5,base}_streets_t1_day/`, bảy góc `street_bank_minhkhai`, `street_bank_dbp`, `street_bank_ndc`, `street_jewel_tohieu`, `street_telecom_hvt`, `street_tyres_hvt`, `street_electronics_lkt`; camera nằm trong `a5/street_views.json`. Ảnh ghép cùng tên ở `quality/t1_day__street_*__before_after.png`. Không có reference phố tương ứng trong gói đính kèm; swatch bao phủ mọi hằng màu đã đổi, còn điểm mỹ thuật cuối cần ảnh pano host.

| Ảnh phố | Số ảnh / đạt | Lỗi JS / GLB |
| --- | --- | --- |
| `a5_streets_clear_t1_day` | 1 / Đạt | 0 / 0 |
| `a5_streets_t1_day` | 7 / Đạt | 0 / 0 |
| `a5_streets_t1_night` | 2 / Đạt | 0 / 0 |
| `base_streets_clear_t1_day` | 1 / Đạt | 0 / 0 |
| `base_streets_t1_day` | 7 / Đạt | 0 / 0 |
| `base_streets_t1_night` | 2 / Đạt | 0 / 0 |


Bổ sung đối chiếu đêm cho `street_jewel_tohieu` và `street_telecom_hvt`: `quality/t1_night__street_*__before_after.png`; cùng góc, giờ 21 và bảng màu cuối. Các tuyến còn lại cần A22 chấm đêm trên host.

Góc Minh Khai bổ sung nâng mắt lên 4,5 m tại cùng vị trí để vượt ô dù đang che camera thấp: `quality/t1_day__street_bank_minhkhai_clear__before_after.png`, cấu hình `a5/street_clear.json`. Cây/dây điện hiện có vẫn che một phần mặt đứng; giữ cả góc thấp ban đầu để người duyệt thấy điều kiện quan sát.

Giới hạn màu phố: vài mặt đứng ở góc hộp nhìn gần như không đổi (đặc biệt cụm viễn thông); hệ gom ô/hero đã dựng lại mặt tiền theo vật liệu chung. 248 cặp hex xác nhận thay đổi nguồn, chưa chứng nhận được bước đổi màu nhìn thấy trên mọi nhà. Cần A22 kiểm các pano dưới đây trên host; ảnh hiện tại không đủ để đánh dấu đạt yêu cầu mỹ thuật này cho toàn bộ danh mục.

**Các góc Claude/A22 cần chấm trên host.** Chụp cùng pano và heading có trong comment nguồn, so geometry/màu ngày lẫn đêm; ưu tiên các tuyến dưới đây. Không suy tọa độ bằng index `PANO_CAM[id−1]` vì thứ tự mảng không bảo đảm là mã pano.

| Tuyến / khối | Pano ưu tiên |
| --- | --- |
| Hoàng Diệu – Trần Phú – Minh Khai: khách sạn, biệt thự và tháp ngân hàng | 018, 020, 021 (h135/h180), 041/042 |
| Điện Biên Phủ: ngân hàng góc, quán nướng, ngân hàng/biệt thự/cửa hàng dọc phố | 046 (h0/h270), 047, 396, 417/418, 526/525/524 |
| Nguyễn Đức Cảnh – Quang Trung – Phan Bội Châu/Phạm Ngũ Lão | 012, 026/027, 034, 024 |
| Tô Hiệu: trang sức, ngân hàng, siêu thị và nhà thuốc | 463 (h45/h90), 481 và pano ghi ở khối ngân hàng 230 |
| Hoàng Văn Thụ: viễn thông/lốp/garage | 218 (h90/h270), 219 (h90) |
| Lương Khánh Thiện: điện thoại, điện lạnh, nhà bếp | 089 (h90), 354 |
| Bạch Đằng – Đinh Tiên Hoàng: điện máy, ngân hàng, công trường | 100/101, 177, 366/367 |
| Hồ Sen và các dãy thương mại trung tâm | 321, 325/326, 234, 266, 435, 529, 251 |
| Nguyễn Tri Phương: bệnh viện và công sở đã đổi tên/màu | 537–540 |

**Tự phê bình mỹ thuật.** So với khối đỏ góc cạnh trong audit, hoa mới có mật độ, phân màu và viền chăm sóc rõ hơn; đường kính/chiều cao đọc được ở tầm đi bộ. TIER 1 vẫn lộ tính thẻ phẳng và lá hơi to khi dí sát; TIER 3 đều hơn nhưng chưa có độ biến thiên của luống hoa thật. Impostor mất độ nổi ở xa; fixture phóng to cũng cho thấy top view đỏ/sáng hơn luống gần. Chuyển dither 12 m tránh đổi đột ngột, nhưng mức khớp màu/độ nổi giữa hai LOD còn yếu hơn mô hình gần và cần chấm khi đi bộ trên host. Fill đêm giữ màu vừa phải; nét hoa đọc được ở gần nhưng luống xa vẫn chìm vào cỏ tối. Cần art director chấm phối sáng trên GPU thật. Cây nền rời mảng, mặt nước che camera và các kiến trúc yếu trong ảnh là giới hạn có sẵn, chưa thuộc phần sửa này. Không coi ảnh đã điều chỉnh QA là bằng chứng khắc phục các lỗi đó.

`tools/release_ban.json` chưa có trong snapshot. Khi tích hợp A1: chuyển `pending.flowerbed_a` sang `ids` trong `tools/release_ban.json`, giữ nguyên các mục khác.

Bằng chứng nằm dưới `/work/evidence/a5/` và `/work/evidence/quality/`, không thêm asset/package vào patch; không push hoặc deploy. Mục lục ảnh ở `quality/INDEX.md`; kết quả máy đọc ở `a5/results.json`; kiểm kê/hash cuối ở `a5/evidence_manifest.json`.

STATUS: NO-GO: brand-grep còn lỗi ngoài phạm vi/A6; chưa chứng minh đổi màu thấy rõ ở mọi mặt đứng; thiếu ref noibo và object 3df64070 để hoàn tất phép nghiệm thu lịch sử.
