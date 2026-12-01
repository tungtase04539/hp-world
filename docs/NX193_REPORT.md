# NX193 — Tri kỷ keepsakes

Source SHA: `28411bc9bc8d6b14d0f7099afba574d743a927f6`; branch: `mac/NX193`. This is a data-only package of existing catalog IDs and authored bilingual text; no runtime, voice, asset or profile file was changed.

## Validation and evidence

- A1: `timeout 120 node --test tests/v2/nx193_keepsakes.test.mjs`: base exit **1**, eight ENOENT failures for the missing keepsake files (`base-red.tap`); final exit **0**, 8/8 pass (`final.tap`). The initial failing-first log is retained as `base-red-initial.tap`.
- A2: coverage is derived from `relLines.tri_ky` in the profile files. 80 rows: furniture **63**, food **17**. The most-used item IDs are ke_sat_4, tau_mo_hinh, tra_da, tranh_phong_canh, **3** recipients each. `timeout 30 node /Users/macstudio/hp-world-work/jobs-out/NX193/coverage-check.mjs` checks all report cells against the source and data.
- A3: `timeout 30 node /Users/macstudio/hp-world-work/jobs-out/NX193/brand-check.mjs` exit **0**; `scanBrandText(..., [])` and `brandHits` each return zero hits for both JSON files, with no allowlist entries (`brand-scan.log`).
- A4: `timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --json --no-cache` exit **0**; 45/1415 files selected, `full=false` (`selector.json`, `selector-json.stderr`).
- A4: `timeout 1200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --run --no-cache` exit **1**; literal result: `TEST_SELECT pass=501 fail=18 files=45 ms=884957 skip=10` (`selector-run.log`). The first run before the final editorial refinements is retained separately as `selector-run-initial.log`.
- A5: `timeout 30 node /Users/macstudio/hp-world-work/jobs-out/NX193/contract-check.mjs` exit **0**: eight source REQUIRES and all three Provides regexes match (`contracts.log`). The base keepsakes file is absent (`base-absence.log`); both new files parse as JSON (`json-validation.log`). The regression also checks Provides behavior, not just the patterns.
- The 16 negative controls in `timeout 140 node /Users/macstudio/hp-world-work/jobs-out/NX193/mutation-check.mjs` all failed their intended assertion and restored the original files (exit **0**, `mutation-check.log`). They cover unknown, missing and duplicate NPCs, wrong and overused items, excluded furniture, closed schema, language, punctuation, length, emoji, basis and brand hits.
- Scope: `git diff --stat` against the source SHA contains only the four requested paths (`scope.log`); `git diff --check` is clean. The data, schema and test hashes remain as recorded for the final run (`final-inputs.sha256`, `hash-check.log`). No allowlist, `KNOWLEDGE.md`, NPC profile, runtime, SVG, audio or asset was modified. The append-ready lesson is below.

## Selected-test failures: base/env

Every failing selected case was replayed on this Mac on both the candidate and the clean pinned base using `timeout 1100 node /Users/macstudio/hp-world-work/jobs-out/NX193/replay-failures.mjs candidate` and the same command with `base`; report logs are `replay-{candidate,base}-{root,v2,pages}.log` and `failure-comparison.log`. All 18 named failures have matching per-case diagnostic text after omitting timing and stack-frame details (`diagnostic-case-comparison.log`); the Pages replay runs only the two failed cases from that selected file.

- `tests/e10_hermetic_census.test.mjs`: 1 case(s), base/env.
- `tests/nx86_mackit_negative_fixture.test.mjs`: 4 case(s), base/env.
- `tests/nx87_overlap_fixture_contract.test.mjs`: 5 case(s), base/env.
- `tests/pages/build_pages.test.mjs`: 2 case(s), base/env.
- `tests/v2/nx07_migration_scope.test.mjs`: 2 case(s), base/env.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: 4 case(s), base/env.

The census reports the same ungated host-path input on both sides; NX86/NX87 depend on Linux `prctl`, unavailable on macOS; NX07/NX75 require Linux `/proc` and process supervision; Pages reports the same source-text and missing release-reference inventory on both sides (4224 diagnostic lines, SHA-256 `c6da81bf64b3a024d828ac1fb525e5b9015722759223b649b55f7489d0557d6b`). These failures are not counted as regressions under the job’s Mac base/env rule.

`REQUIRES_LOG` markers were delegated to the trusted admission gate described in the task; its `final_gate.log` was not supplied for independent inspection and no marker was created. Runtime consumption of this table is intentionally left to the later package.

## Coverage

| npcId | name.vi | roleTag | kind | itemId | caption.vi |
| --- | --- | --- | --- | --- | --- |
| n01_linh | Linh | huong_dan_vien | furniture | home_chair | Linh gửi bạn chiếc ghế bên cửa sổ cho góc đón những người mới đến. |
| n02_chi_thao | Chị Thảo | ban_hoa | furniture | binh_hoa | Chị tặng em bình hoa phượng, nhớ những buổi mẹ con chị cùng sửa soạn quầy hoa. |
| n03_bac_truc | Bác Trực | ban_sach_cu | furniture | home_shelf | Bác gửi cháu chiếc kệ này để những tập truyện có chỗ nằm ngay ngắn. |
| n04_chi_mai | Chị Mai | nghe_si_duong_pho | furniture | dan_ghi_ta | Chị gửi em cây ghi-ta cho những lúc muốn thử một giai điệu mới. |
| n05_co_ba | Cô Ba | bun_ca_cay | food | bun_ca_cay | Cô để phần bún cá cay này cho cháu, nhớ nêm theo vị mình thích nhé. |
| n06_anh_phuc | Anh Phúc | tho_anh | furniture | khung_ban_go | Anh tặng em khung gỗ để đặt một tấm ảnh phố mà em yêu thích. |
| n07_bac_toan | Bác Toàn | trong_xe | furniture | tranh_hoa_phuong | Bức phượng này gợi bác nhớ những chiều ngồi trông xe gần Nhà hát. |
| n08_minh | Minh | sinh_vien_dan_tour | furniture | ban_hoc | Tớ gửi cậu chiếc bàn học cho những trang ghi chép về thành phố. |
| n09_co_nu | Cô Nụ | banh_da_cua | food | banh_da_cua | Cô mời cháu bát bánh đa cua, cô vừa xếp rau thơm lên trên đấy. |
| n10_bac_tu | Bác Tư | xich_lo | furniture | chuong_gio | Bác tặng cháu chuông gió tre, nghe leng keng lại nhớ tiếng chuông xe trên phố. |
| n11_bac_nghiem | Bác Nghiêm | nhan_vien_buu_dien | furniture | ke_go_mo | Bác gửi cháu chiếc kệ nhiều ngăn để những lá thư luôn có chỗ riêng. |
| n12_chi_hong | Chị Hồng | chu_quan_ca_phe | food | ca_phe | Chị pha cho em một ly cà phê phin để nhâm nhi lúc ngồi nghỉ. |
| n13_anh_quang | Anh Quang | nhan_vien_van_phong | furniture | home_table | Anh tặng bạn bàn trà này, để lúc rảnh mình có chỗ ngồi chuyện trò. |
| n14_co_dieu | Cô Diệu | huong_dan_bao_tang | furniture | tranh_phong_canh | Cô gửi em bức tranh sông Cấm để ngắm từng chi tiết của một góc thành phố. |
| n15_ong_son | Ông Sơn | sua_dong_ho | furniture | dong_ho_treo | Ông tặng cháu chiếc đồng hồ treo tường, nghe tiếng tích tắc mà nhớ chuyện nghề. |
| n16_hieu | Hiếu | nguoi_giao_hang | furniture | may_loc_nuoc | Tớ gửi cậu bình lọc nước để dành một góc nghỉ sau những chuyến giao hàng. |
| n17_chi_lan | Chị Lan | tho_may | furniture | cay_treo_ao | Chị tặng em cây treo áo để những bộ đồ được giữ phẳng phiu sau khi may. |
| n18_chu_tam | Chú Tâm | xe_om | food | tra_da | Chú mời cháu ly trà đá, ngồi nghe chú kể thêm chuyện những ngả đường nhé. |
| n19_vy | Vy | tho_anh_cuoi | furniture | khung_ban_den | Vy tặng bạn khung ảnh đen cho khoảnh khắc tự nhiên mà bạn muốn giữ. |
| n20_ba_quynh | Bà Quỳnh | can_ho | furniture | home_plant | Bà tặng cháu chậu cây nhỏ, bà nhớ ô cửa nhìn ra sông ở căn hộ cũ. |
| n21_chi_yen | Chị Yến | chu_quan_tra | furniture | ghe_go_tua_sang | Chị tặng em chiếc ghế gỗ để dành một chỗ ngồi thong thả như bên hồ. |
| n22_chu_loc | Chú Lộc | ngu_dan_song | furniture | be_ca | Chú gửi cháu bể cá nhỏ, ngắm mặt nước lại nhớ những buổi chuyện trò bên bến. |
| n23_co_thoa | Cô Thoa | ban_hang_xe_day | furniture | hoa_giay | Cô thích gieo hạt giống hoa nên gửi cháu giàn hoa giấy cho góc nhà thêm màu. |
| n24_co_ngan | Cô Ngân | sap_hang_kho | furniture | ke_sat_4 | Cô gửi cháu kệ sắt để xếp từng món gọn như lúc cô dọn sạp hàng khô. |
| n25_bao | Bảo | phu_sap_ca | food | chao_ca | Bảo mời bạn bát cháo cá sau buổi phụ sạp, vừa ăn vừa kể chuyện câu nhé. |
| n26_di_hanh | Dì Hạnh | quan_ly_sap_cho | furniture | tu_ngan_keo | Dì gửi cháu tủ ngăn kéo để giấy tờ có chỗ cất ngăn nắp. |
| n27_chu_dung | Chú Dũng | tho_sua_xe | furniture | ban_lam_viec | Chú tặng cháu bàn làm việc, chừa một góc gọn cho những dụng cụ nhỏ nhé. |
| n28_chi_nga | Chị Nga | banh_mi_que | food | banh_mi_que | Chị để dành cho em chiếc bánh mì que vừa xếp xong trên xe đẩy. |
| n29_ong_mui | Ông Mùi | choi_co_tuong | furniture | ban_tron_go | Ông gửi cháu bàn gỗ tròn, chừa chỗ cho một ván cờ thong thả. |
| n30_thu | Thu | hoc_ve_bien | furniture | bang_ghim_anh | Thu tặng bạn bảng ghim ảnh để giữ những bản phác màu chưa muốn cất đi. |
| n31_bac_hai | Bác Hải | lai_do | furniture | tranh_phong_canh | Bác gửi cháu bức tranh sông Cấm, nơi bác vẫn nghe bao chuyện đi đò. |
| n32_anh_cuong | Anh Cường | thuyen_truong_tau_keo | furniture | tau_mo_hinh | Anh tặng bạn mô hình tàu hàng, nhìn nó anh nhớ những chuyến tàu kéo cùng phối hợp. |
| n33_co_hoa | Cô Hoà | va_luoi | furniture | gia_phoi_gap | Cô gửi cháu giá phơi gấp, nhớ những sợi dây cả nhà vẫn giúp cô phơi. |
| n34_tien | Tiến | danh_luoi_dem | furniture | den_ban | Tớ tặng cậu chiếc đèn bàn, ánh sáng nhỏ làm tớ nhớ những ca lưới đêm. |
| n35_ba_lieu | Bà Liễu | ban_com_ben | food | com_ben | Bà để phần cơm bến sông này cho cháu, cứ ngồi ăn thong thả nhé. |
| n36_chu_phong | Chú Phong | tho_dong_thuyen | furniture | hop_kinh_don | Chú tặng cháu hộp kính để cất một món đồ nghề gợi nhớ ngày đầu học việc. |
| n37_ong_khai | Ông Khải | thuyen_truong_huu | furniture | tau_mo_hinh | Ông gửi cháu mô hình tàu hàng, trông nó ông lại nhớ con tàu cũ của mình. |
| n38_ngoc | Ngọc | nhiep_anh_tu_do | furniture | khung_treo_m | Ngọc tặng bạn khung ảnh treo để giữ một khoảng ánh chiều bên sông. |
| n39_chu_tho | Chú Thọ | chu_kho_hang | furniture | ke_sat_4 | Chú gửi cháu kệ sắt, xếp đồ có khoảng trống thì ai đi qua cũng dễ hơn. |
| n40_ba_nam | Bà Năm | trong_cay_canh | furniture | sen_da | Bà tặng cháu chậu sen đá nhỏ, thử đặt ở góc cháu vẫn thích ngắm nhé. |
| n41_co_man | Cô Mận | quay_ga | furniture | ghe_dau_xanh | Cô gửi cháu ghế đẩu xanh, như chỗ ngồi cho khách nghỉ chân gần quầy ga. |
| n42_anh_hien | Anh Hiền | day_lai | furniture | bang_ghim_anh | Anh tặng em bảng ghim ảnh để giữ hình những góc sân tập đáng nhớ. |
| n43_chi_binh | Chị Bình | dieu_phoi_giao_hang | furniture | den_ban_tre | Chị gửi em đèn bàn chao tre cho góc xem lại những lộ trình đã ghi. |
| n44_chu_lam | Chú Lâm | xe_om | food | tra_da | Chú mời cháu ly trà đá, rồi mình kể nhau nghe những ngõ quen quanh ga. |
| n45_anh_dat | Anh Đạt | tai_xe_taxi | furniture | den_ngu | Anh tặng bạn đèn ngủ nhỏ cho góc nghỉ sau một chuyến đi đêm. |
| n46_chi_hue | Chị Huệ | nha_tro | furniture | luoi_ho | Chị gửi em chậu lưỡi hổ, mong nó làm góc phòng trọ thêm gần gũi. |
| n47_kien | Kiên | nhac_cong | furniture | dai_cat_xet | Kiên tặng bạn chiếc đài cát-xét cũ để cùng nhớ những buổi ngồi nghe nhạc. |
| n48_co_oanh | Cô Oanh | ca_phe_phin | food | ca_phe | Cô mời cháu ly cà phê phin, cứ chọn chỗ ngồi chờ tàu cho thoải mái. |
| n49_ong_luan | Ông Luận | tho_khoa_xe_dap | furniture | hop_kinh_don | Ông tặng cháu hộp kính nhỏ cho một chiếc chìa khóa có chuyện để kể. |
| n50_xuan | Xuân | khach_di_tau | furniture | khung_tre | Xuân gửi bạn khung tre để giữ tấm vé gợi nhớ một chuyến về nhà. |
| n51_chu_thang | Chú Thắng | to_truong_boc_xep | food | com_ca | Chú để phần cơm ca này cho cháu, ăn cùng mọi người sau buổi ở cảng nhé. |
| n52_bac_bay | Bác Bảy | bao_ve_cong_cang | furniture | cau_cang_mo_hinh | Bác gửi cháu mô hình cần cẩu, nhìn hàng cẩu bên sông bác vẫn nhớ chuyện xưa. |
| n53_anh_manh | Anh Mạnh | lai_cau_container | furniture | cau_cang_mo_hinh | Anh tặng bạn mô hình cần cẩu cảng, món nhỏ gợi nhớ những ca cả tổ phối hợp. |
| n54_chi_trang | Chị Trang | hoa_tieu | furniture | tranh_phong_canh | Chị gửi em bức tranh sông Cấm, một góc nước để nhớ những lúc ngắm sông ngoài ca. |
| n55_anh_vinh | Anh Vinh | tho_han_tau | furniture | tau_mo_hinh | Anh tặng bạn mô hình tàu hàng để nhớ những ngày học sửa tàu thật cẩn thận. |
| n56_chi_duyen | Chị Duyên | bep_an_ca | food | com_ca | Chị để dành phần cơm ca này, mời em ngồi ăn cùng mọi người trong bếp. |
| n57_tung | Tùng | tai_xe_container | food | xoi | Tùng mời bạn gói xôi trước chuyến nhận hàng, mình ngồi ăn đã nhé. |
| n58_co_bich | Cô Bích | dieu_do_cang | furniture | lich_treo | Cô gửi cháu tờ lịch treo để đánh dấu những ca và cuộc hẹn cho rõ ràng. |
| n59_ong_long | Ông Long | tho_cang_ve_huu | furniture | ghe_xep_ngoai | Ông tặng cháu ghế xếp ngoài trời, nhớ những buổi ngồi chờ cá gần cầu cảng. |
| n60_sang | Sang | cong_nhan_dem | furniture | vong_xep | Sang gửi bạn chiếc võng xếp cho một góc nghỉ sau ca làm đêm. |
| n61_co_kim | Cô Kim | nem_cua_be | food | nem_cua_be | Cô mời cháu phần nem cua bể, cô vừa gói và rán một mẻ mới. |
| n62_ong_nam_dinh | Ông Năm Đình | trong_coi_dinh | furniture | den_long_do | Ông tặng cháu đèn lồng đỏ, nhìn ánh đèn ông lại nhớ những ngày lễ ở đình. |
| n63_ha | Hà | lam_dieu | furniture | gia_treo_dieu | Hà gửi bạn giá treo diều để chiếc diều có chỗ nghỉ sau khi bay. |
| n64_bac_bang | Bác Bằng | tap_hoa | furniture | ke_go_mo | Bác tặng cháu kệ gỗ nhiều ngăn, xếp món nào ra món ấy như ở quầy tạp hóa. |
| n65_my | Mỹ | da_cau | food | tra_da | Mỹ mời bạn ly trà đá, nghỉ một lát rồi kể tớ nghe buổi đá cầu của bạn nhé. |
| n66_anh_quoc | Anh Quốc | sua_o_to | furniture | ke_sat_4 | Anh gửi em kệ sắt để xếp những món còn chờ kiểm tra cho gọn. |
| n67_chi_tra | Chị Trà | co_giao | furniture | ban_hoc | Chị tặng em chiếc bàn học cho những trang ghi chép em muốn đọc lại. |
| n68_hung | Hùng | cau_lac_bo_co | furniture | ban_tron_go | Hùng gửi bạn bàn gỗ tròn để mọi người có chỗ ngồi quanh một ván cờ. |
| n69_ba_sen | Bà Sen | ban_xoi | food | xoi | Bà để phần xôi sáng này cho cháu, mùi nếp làm bà nhớ phiên chợ sớm. |
| n70_cu_thinh | Cụ Thịnh | tap_the_duc | furniture | ghe_bang_da | Cụ gửi cháu chiếc ghế đá để sau buổi tập mình ngồi kể nhau nghe chuyện cũ. |
| n71_chi_phuong | Chị Phương | com_binh_dan | food | com_phuong | Chị mời em một phần cơm bình dân, cứ chọn món em thích ăn nhé. |
| n72_hoang | Hoàng | dieu_duong | food | chao_suon | Mình gửi bạn bát cháo sườn, nhớ lời người nhà vẫn nhắc mình ăn trước ca đêm. |
| n73_ong_trung | Ông Trung | to_truong | furniture | lich_treo | Ông tặng cháu lịch treo để ghi những ngày khu mình cùng gặp mặt. |
| n74_hau | Hậu | tho_dien | furniture | den_soi_dot | Hậu tặng bạn bóng đèn dây tóc, nhớ lần hàng xóm cùng hỏi han nhau khi mất điện. |
| n75_co_dao | Cô Đào | ganh_rau | furniture | chau_ot | Cô gửi cháu chậu ớt và rau thơm, nhìn mầm lá lại nhớ những gánh rau sớm. |
| n76_khang | Khang | chay_bo | furniture | ghe_bang_da | Khang gửi bạn chiếc ghế đá để mình ngồi nghỉ sau vòng chạy quanh hồ. |
| n77_chi_loan | Chị Loan | cua_hang_quan_ao | furniture | guong_dung | Chị tặng em chiếc gương đứng để ngắm lại bộ đồ mình thấy vừa ý. |
| n78_tri | Trí | hoc_lai_xe | furniture | khung_treo_s | Tớ tặng bạn chiếc khung nhỏ để giữ một tấm bản đồ phố thân thuộc. |
| n79_ong_bon | Ông Bổn | nuoi_chim | furniture | home_plant | Ông gửi cháu chậu cây nhỏ, đặt ở nơi yên tĩnh như góc chăm chim của ông nhé. |
| n80_khoa | Khoa | sinh_vien | furniture | home_shelf | Khoa gửi bạn chiếc kệ sách cho góc học tập ở dãy trọ của mình. |

## NX193 (2026-11-12)

- Tri kỷ keepsakes are authored in `content/v2/npc80/keepsakes.json`, keyed to profiles with `relLines.tri_ky`; the table references existing food or furniture IDs and does not wire a runtime reward. Filter furniture by its `category`, excluding `tuong`, `san` and `cua_so` while allowing `san_thuong`.
- A pure-file regression checks profile coverage, bilingual notes and captions, item tables, variety and both repository brand scan APIs. Its base failure is the missing data files.

STATUS: GO
