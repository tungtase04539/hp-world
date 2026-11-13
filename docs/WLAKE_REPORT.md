# WLAKE — nước hồ cạnh SVĐ Lạch Tray và các hồ cùng nguyên nhân

Ngày 2026-11-13. Nhánh mac/WLAKE. BASE ghim: 11122f1d4be9bf832e9c150bca0ff5c97d86fc29. Commit mã: ba110eb9b45936d044656ad10da1e3c2007c75b3.
Bằng chứng: /Users/macstudio/hp-world-work/jobs-out/WLAKE. SHA commit báo cáo cuối được ghi riêng trong commit.txt để tránh tự tham chiếu SHA trong chính commit.
Không push, deploy, restart dịch vụ, cài đặt, tải mạng hoặc gọi API trả phí; không dùng agent con.

## Kết quả và điểm chặn

Đã bổ sung bốn hồ OSM, giữ đảo bằng outer/inner chẵn/lẻ, bỏ fade xuyên lòng ba hồ WATER cũ và đồng bộ mặt nước/bản đồ nhỏ.
WATER giữ nguyên SHA-256 JSON: 6466707384d666e035dc10bc7cdd921815b639b604a262719fc2a07e86713829.
Diff mapdata với BASE chỉ có hai dòng export WATER_MP và WATER_LAKE_IDX (mapdata_diff.txt). SHA-256 toàn file mapdata BASE = d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0; HEAD = 863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7. Hash toàn file đổi, hash WATER giữ nguyên.

Chưa thể GO:

- Probe bắt buộc (-119,1702) ngoài bờ Ông Báo của attachment: sd polygon đã simplify = 4.295337 m, h = 1.975699. Polygon gốc cũng ngoài 4,283859 m; điểm (-119,1690) nằm trong hồ, h = -3. Không dịch/nới hồ để làm xanh probe. Câu hỏi sửa probe đã được gửi; chưa có thay đổi được xác nhận.
- Các gate mới thất bại gồm source/provenance pin, dữ liệu sinh và snapshot địa hình. CITYX traffic thêm hai lỗi source hash, BASE chỉ có lỗi Float32; NX78 nhập lại hai lỗi đó. J12b còn lỗi clear disc của cong_vien_pho_lach_tray_1, J9 lệch datum và qa_sweep còn 308/316 điểm khô. Danh sách đầy đủ nằm dưới; không gọi tất cả là lỗi hash, không sửa pin hay artifact ngoài WRITE_SET.
- Ảnh Metal T1 shots/head-lite/h2_w744820218.png vẫn có bờ dạng bậc và chuyển nền góc cạnh ở hồ hẹp. Các tỷ lệ nước định lượng đạt ngưỡng nhưng yêu cầu hình ảnh “no stair banks” chưa đạt. Giữ NO-GO, không sửa tính năng sau mốc đóng mã.
- Census anchor vật lý là 0; tâm bounding box của mesh gộp còn 6 ở T3 và 4 ở T1 trong hồ. Đã lưu nguyên danh sách, không chứng nhận điều kiện “mọi tâm mesh = 0” theo nghĩa đen. Các tâm gộp không đại diện cho vị trí vật thể riêng lẻ nên không tự bỏ hồ dựa vào chúng.

## Dữ liệu và phạm vi

Supplement là byte copy ODbL qua MAC_ATTACH, Overpass 2026-11-13T10:15Z, 9 elements.
SHA-256: d16bcabfcc1e9df624e8f54f2ff8c8877c4cf68af4e7e96695dfb04f91ec1ed8.
Nguồn: /Users/macstudio/hp-world-work/macq/jobs/WLAKE/incoming/inputs/jobs-out/LTFIX/osm_water_supp.json.
15 input J4 được dùng nguyên vẹn để tái sinh, không fetch; danh sách tại input-files.json. Đã dọn bản copy: Có.

Giữ phép chiếu repo: LON0=106.68182, LAT0=20.85750, UX=111320·cos(LAT0), UZ=110574; không dùng các khoảng tọa độ ước lượng trong chẩn đoán để thay hình học OSM.
FULL LAKE: loại river/canal/stream/ditch/drain và tên Sông/Kênh/Mương; outer ≥200 m²; có đỉnh r<1950; mọi đỉnh nằm trong hộp ±1960 m. Cùng joiner cho hai role; vòng hở cảnh báo và bỏ toàn hồ. Simplify 1,5 m, làm tròn 0,1 m; hole <20 m² bị bỏ. Không có LAKE_DROP vì census anchor vật lý đạt 0. Ngoại lệ cách hiểu tâm mesh gộp được công khai ở A3; không coi máy tổng hợp số liệu là chấp thuận nghiệm thu.

| ID | Tên | Diện tích nước m² (trừ đảo) | Lỗ | r min–max m |
|---|---|---:|---:|---:|
| r18133682 | Hồ An Biên | 192393.5 | 1 | 938.2–2025.4 |
| r2334040 | Hồ Quần Ngựa | 28526.4 | 1 | 1113.2–1398.9 |
| w203720484 | hồ Lâm Tường | 15033.8 | 0 | 1555.3–1682.2 |
| w240821920 | Hồ Ông Báo | 3723.4 | 0 | 1536.4–1781.1 |

WATER_LAKE_IDX: 20 = w681124218; 21 = w744820218; 22 = w798646580.
Không đưa vào: r13444432 và w240399221 vượt hộp lưới; w240389233 không có đỉnh r<1950; w240515168 Mương Tây Nam và w243191326 Kênh đào là đường nước. Cảnh báo chi tiết có trong generate.log.
Hồ Phương Lưu và hồ hoàn toàn ngoài vùng tiếp nhận/ngoài hộp lưới là follow-up; không cắt nửa hồ để đưa vào.

## Thực hiện TASK 1–6

1. Theo dõi supplement, thêm query bbox 20.835,106.657,20.881,106.707 và bộ lọc type+id/đỉnh r<2350 trong fetch_osm.sh; không chạy fetch.
2. WATER không đổi; WATER_MP có đủ bốn ID và hai đảo; chỉ số hồ cũ sắp tăng. Repro dùng thêm dữ liệu supplement đã theo dõi.
3. WATER_ALL dùng polygon Tam Bạc hiệu chỉnh và các vòng bổ sung. Mọi cạnh của một hồ dùng cùng polygon index; cờ tâm ô và ray parity XOR cả outer/inner. Trọng số max(polyWeight, 1−smoothstep(0,40,sdL)) chỉ mở rộng L. Ground grid ngoài L+40 m giữ BASE trong 1e-9.
4. Texture nước giữ lỗ không lake tint, kể cả ba hồ rìa; bản đồ fill evenodd, công viên được vẽ dưới nước.
5. Bờ 5 m cho Quần Ngựa/Ông Báo và ba hồ rìa. Gom ô đất phẳng sai số ≤2 mm, bỏ tam giác đáy bị nước che. Hai tấm nền dưới chỉ nhường fragment trong đúng hộp patch; bound bảo thủ giữ patch qua bước cắt mesh ngoài BUILD_RADIUS. Màu dùng vertexHC chung. Delta tam giác T3/T1: +13440/+13440, giới hạn +16000/+14000. Không sửa riverbank.js; snap chỉ mở ra điểm thuộc L, ngoài phạm vi cũ các điểm khác không bị nắn.
6. Test hermetic chỉ nhập terrain/mapdata và dữ liệu shared thuần Node, oracle hình học riêng. Base fixture 160801 điểm, 796878 byte (<2 MB); không skip/timeout trong test mới.

## A0–A6

| Gate | Kết quả | Bằng chứng/lệnh chính |
|---|---|---|
| A0 | PASS | requires.json; BASE đúng SHA; supplement đúng SHA; base_repro.tap exit 0, 1/0/0 |
| A1 | PASS | git grep exit 0; census.txt, census_notes.md (48 consumer; kè sông giữ WATER cũ) |
| A2 failing first | PASS | base_red.tap exit 1 đúng kỳ vọng: WLAKE Hồ Quần Ngựa (1062,847) dry: h=2.00 |
| A2 final | FAIL | plain và preload exit 1; final.tap 8 đạt/1 lỗi/0 skip; preload 8/1/0; lỗi probe ngoài polygon ở trên |
| A2 repro | PASS | final_repro.tap exit 0, 1/0/0; mapdata_diff.txt đúng hai export |
| A3 | PASS anchor vật lý; FAIL nếu đếm tâm bbox mesh gộp | diag exit 1 giống BASE do asset 404; BFS exit 0 cả BASE/HEAD; deck.json; connectivity.json; inwater.json (0 anchor thật, 6/4 tâm gộp) |
| A4 | FAIL hình ảnh bờ T1; số liệu hình học PASS | shoot exit 0 cả hai tier; tour exit 1 do asset 404 giống BASE; shots.json, visual-review.json, shots/, tour/; không chứng nhận console tuyệt đối 0 |
| A5 named regression | PASS | regression-final.tap exit 0: 94 đạt/0 lỗi/0 skip |
| A5 tools | PASS/BASE-ENV | brand/i18n exit 0; brand.log, i18n-final.json, i18n-regression.tap. Paving plain exit 1 thiếu bare three giống BASE; paving-preload.log exit 0 |
| A5 selector | FAIL (provenance, dữ liệu và snapshot mới) | tổng hợp exit 1; 906/906 file đã có kết quả; failure-comparison.json phân biệt BASE/env và lỗi mới |
| A6 | PASS | scope.json không có path ngoài phép; incidental đúng 4 dòng; Provides 7/7; input copy và BASE worktree đã dọn; git diff --check exit 0 |

TEST_SELECT pass=10266 fail=69 files=906 ms=6122760 skip=52

SELECTOR_FULL_SKIPPED: tests/fixtures/wlake/base_coverage.json được 49 test dùng (> 40). Không chạy full suite. Dùng dependency reach và quy tắc tên của selector cho từng file đã đổi, hợp với danh sách hồi quy bắt buộc; chạy serial trong từng lane. Các test browser sẵn có được chạy headless theo lựa chọn, không loại vì giới hạn Node-only của test mới.
Tool selector là bản attachment, không sửa: /Users/macstudio/hp-world-work/macq/jobs/WLAKE/incoming/inputs/box-attach/primer/test_select.mjs.
Watchdog /proc không hỗ trợ Mac làm fixture treo; chỉ dừng PID do job tạo sau kiểm ancestry và cwd, rồi chạy từng file có giới hạn. Bound 180 s ban đầu quá ngắn cho NX110/NX111; lượt đầy đủ dùng 900 s/file, NX110 đạt cả BASE và HEAD. Xem cancel-owned-*.json/stop-owned-*.json; không signal job khác, không giải phóng cổng hay GPU lease khác.

| File lỗi cuối (snapshot) | HEAD lỗi | BASE lỗi | Phân loại |
|---|---:|---:|---|
| server/test/i1a_economy.test.js | 1 | 1 | base/env |
| server/test/i1e_internal.test.js | 1 | 1 | base/env |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | 3 | base/env |
| tests/a10_lm_night.test.mjs | 1 | 1 | base/env |
| tests/cityx_traffic_data.test.mjs | 3 | 1 | NEW_OR_DIFFERENT |
| tests/e3b_buildings.test.mjs | 1 | 1 | base/env |
| tests/fix2fu_watchdog.test.mjs | 1 | 1 | base/env |
| tests/gfx_xb2c_health_world_t1.test.mjs | 1 | 1 | NEW_OR_DIFFERENT |
| tests/gfx_xb2c_health_world_t3.test.mjs | 1 | 1 | NEW_OR_DIFFERENT |
| tests/gfx_xb3r_selection.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/gfx_xb5bsl_slices.test.mjs | 1 | 1 | base/env |
| tests/j12a_spots.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/j12b_spots.test.mjs | 2 | 0 | NEW_OR_DIFFERENT |
| tests/j9_cityx_content.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/net/traffic_cd12r_c_ref42.test.mjs | 1 | 1 | base/env |
| tests/nx20_hermetic_inputs.test.mjs | 3 | 2 | NEW_OR_DIFFERENT |
| tests/nx78_cityx_fixture_isolation.test.mjs | 4 | 2 | NEW_OR_DIFFERENT |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | 4 | base/env |
| tests/pages/build_pages.test.mjs | 2 | 2 | base/env |
| tests/pages/glb_parts.test.mjs | 1 | 1 | base/env |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | 3 | NEW_OR_DIFFERENT |
| tests/qa_sweep.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/ring_a_ne.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/ring_a_sw.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/schools/sc01_data.test.mjs | 2 | 0 | NEW_OR_DIFFERENT |
| tests/schools/sc07_integration.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/sensitive_sites.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/v2/cifix55_so_provenance.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/v2/g16a_ingestion.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/v2/g17b_cups_tab_dom.test.mjs | 2 | 2 | NEW_OR_DIFFERENT |
| tests/v2/g5a_data.test.mjs | 2 | 0 | NEW_OR_DIFFERENT |
| tests/v2/g5b_integration.test.mjs | 1 | 1 | base/env |
| tests/v2/i1e_activation.test.mjs | 1 | 1 | base/env |
| tests/v2/nx07_migration_scope.test.mjs | 2 | 2 | base/env |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | 0 | NEW_OR_DIFFERENT |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | 4 | base/env |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 | 8 | NEW_OR_DIFFERENT |
| tests/wlake_lakes.test.mjs | 1 | test mới; base_red.tap xác nhận đỏ | new/spec-probe |
| tests/world1_ridge_dragons.test.mjs | 1 | 1 | base/env |

Các lỗi BASE/env không là lý do riêng để NO-GO. NEW_OR_DIFFERENT là nhãn so sánh máy, không đồng nghĩa mọi lỗi trong nhóm do WLAKE: các harness browser/fixture có cùng tên lỗi nhưng phần chi tiết khác vẫn để là chưa phân định. Không dùng chúng để che các lỗi mới xác định được bên dưới. NX131 và report_escalation đã chạy lại đạt; kết quả cuối dùng lượt chạy lại, vẫn giữ log thất bại ban đầu.

Tên gate mới xác định so với BASE (không tính WLAKE probe đã nêu):

| File | Gate mới thất bại |
|---|---|
| tests/cityx_traffic_data.test.mjs | E5a ships the import-safe generator and the real gzip sidecar; provenance hashes actual LF sources and original raw cells; release selection excludes the sidecar |
| tests/gfx_xb3r_selection.test.mjs | XB3R residency pins every local source even when CITYX is absent |
| tests/j12a_spots.test.mjs | recompute from committed inputs is deterministic, including exclusions |
| tests/j12b_spots.test.mjs | generated sites recompute dry clear discs, downwind sky, spacing and coverage from committed inputs; two generator runs produce byte-identical checked-in outputs |
| tests/j9_cityx_content.test.mjs | J9 empty land has gentle relief and occupied land retains its surface datum |
| tests/nx20_hermetic_inputs.test.mjs | g5a |
| tests/nx78_cityx_fixture_isolation.test.mjs | E5a ships the import-safe generator and the real gzip sidecar; provenance hashes actual LF sources and original raw cells; release selection excludes the sidecar |
| tests/qa_sweep.test.mjs | sweep preserves every dry 150m grid location and important feature classes |
| tests/ring_a_ne.test.mjs | R1b index pins committed inventories and every payload descriptor |
| tests/ring_a_sw.test.mjs | R1c committed index and inventory hashes agree |
| tests/schools/sc01_data.test.mjs | SC01 schema, seeds and source fingerprints; SC01 generator repeats byte-for-byte and check rejects changed outputs |
| tests/schools/sc07_integration.test.mjs | SC07 flag-off source identity and zero new text or brand findings |
| tests/sensitive_sites.test.mjs | SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base |
| tests/v2/cifix55_so_provenance.test.mjs | CIFIX55 committed Sổ provenance covers all current repository inputs |
| tests/v2/g16a_ingestion.test.mjs | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps |
| tests/v2/g5a_data.test.mjs | G5a regression: generator --check verifies the actual generated owner G5 table without writing; G5a provenance verifies every attachment hash, map blob, four layout parses, defaults and D5 extraction |
| tests/v2/nx46_so_release_metadata.test.mjs | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs |

Chưa phân định (cả BASE/HEAD đều lỗi, chi tiết khác; không ghi là base/env giống hệt): tests/gfx_xb2c_health_world_t1.test.mjs, tests/gfx_xb2c_health_world_t3.test.mjs, tests/pages/nx83_release_fixture_lifetime.test.mjs, tests/v2/g17b_cups_tab_dom.test.mjs, tests/v2/nx76_phone_fixture_ownership.test.mjs.

Các gate source hash đọc nguyên file mapdata/terrain sẽ đổi dù WATER byte-identical. Chúng cần job sở hữu pin/artifact xử lý; không đổi pin trong job WLAKE. J12/J9/qa_sweep là thay đổi hành vi hoặc dữ liệu cần giải quyết riêng, không chỉ là pin. Các lỗi mới đã có BASE đối chiếu (41 file, xem selected-base/state.json); BASE worktree đã được xóa sau khi chạy xong.

Lệnh selector --json --no-cache trả FULL (1694 file), vì một fixture được 49 test dùng. Theo ngoại lệ SELECTOR FULL của task, không chạy 1694 file: hợp các lựa chọn theo từng file và 8 regression được yêu cầu, còn 906 file, full=false. Lượt --run được bảo vệ bằng adapter jobs-out để chặn nhánh FULL; phần thực thi theo từng file giữ tool attachment nguyên vẹn. TEST_SELECT bên trên tổng hợp kết quả cuối, wallMs từ đầu lane server đến cuối lane nonserver (không phải tổng CPU); executionMs cộng từng file nằm trong selection-run-summary.json. 52 skip là test sẵn có; test WLAKE không skip hay timeout.

Browser tests do selector chọn đã chạy headless bằng harness hiện hữu; một số harness dùng SwiftShader theo chính test. Không dùng chúng cho kết luận GPU/ảnh của WLAKE; mọi ảnh nghiệm thu riêng dùng Metal qua gpulock.

## Ảnh và census

Mọi ảnh dùng Chrome headless/ANGLE Metal Apple M5 Ultra qua gpulock, server loopback cổng 0 do job sở hữu. Adapter trong jobs-out đổi hai ràng buộc Windows của shoot.mjs trong bộ nhớ; không sửa tools/qa. Không dùng SwiftShader để kết luận hình ảnh hay GPU.
Mỗi lượt ghi __hp.tier, __hp.gpu và SHA nguồn trước/sau; chỉ dùng lượt nguồn ổn định. _wlake.json đo tam giác nền thực, mask shader đã link, texture đảo, và census cùng phiên chụp. Tâm bounding box của spatial batch không phải anchor; sáu tâm batch được giữ riêng, còn census đi qua từng building/road vertex và instance thật.

| View | T3 | T1 | Cặp |
|---|---|---|---|
| a_quanngua | Có | Có | BASE/HEAD |
| b_anbien | Có | Có | BASE/HEAD |
| h1_w681124218 | Có | Có | BASE/HEAD |
| h2_w744820218 | Có | Có | BASE/HEAD |
| h3_w798646580 | Có | Có | BASE/HEAD |
| i_hosen_control | Có | Có | BASE/HEAD |
| c_quanngua_eye | Có | Có | HEAD |
| d_anbien_north | Có | Có | HEAD |
| e_anbien_tail | Có | Có | HEAD |
| f_lamtuong | Có | Có | HEAD |
| g_ongbao | Có | Có | HEAD |
| g2_ongbao_aerial | Có | Có | HEAD |
| f2_lamtuong_aerial | Có | Có | HEAD |

Đánh giá thủ công cuối: A4 FAIL ở h2 T1 vì bờ bậc/chuyển nền góc cạnh; xem visual-review.json và ảnh gốc. Không dùng a4Pass định lượng trong final-qa.json để ghi GO hình ảnh. Góc f đúng tọa độ bị tường có sẵn che một phần; thêm f2_lamtuong_aerial để xem đủ hồ. g2_ongbao_aerial bổ sung bờ hẹp. Quần Ngựa giữ đảo/cây và ba cầu đi bộ; An Biên không còn wet-deck strip (1610→0 m²). Quần Ngựa còn khoảng 1889 m² deck thuộc các đoạn cầu thực; các hồ khác 0. deck.json ghi lưới 1 m.
Không chứng nhận FPS/GPU ms. Console 404 thiếu asset local được giữ nguyên trong chứng cứ BASE/HEAD; không tải asset ngoài mạng để che thiếu sót.

## Incidental

tools/i18n_js_baseline.json: đúng 4 dòng registry tên riêng địa lý mới từ file supplement, có ID, path/line và SHA nguồn; không đổi logic kiểm, không đổi pin/findings/count cũ. Đây là incidental registry ≤10 dòng theo MAC HOST RULES 13/11. Không sửa tools/source_text_context.mjs, tools/pre_c2c_content.mjs hay tools/build_pages.mjs.

## Gaps và follow-up

- CITYX tiles không rebuild; An Biên vượt r1849 (spec chẩn đoán ≈2029 m), nên dữ liệu nướng ngoài vòng đó phải được xử lý trong job có quyền sở hữu artifact. Các gate provenance/dữ liệu/snapshot hiện chặn merge.
- Server phải ship cùng terrain/mapdata: shared move.js dùng isWater; job này không deploy hay thay server.
- Fishing/kè hồ mới là follow-up; không sửa shared fishing/spawns/benches hoặc tự thêm kè.
- Probe Ông Báo phải được đối chiếu lại với phép chiếu/attachment trước khi chấp nhận cổng final 0 fail. probes.json kiểm độc lập toàn bộ probe sau lượt TAP lỗi sớm: chỉ (-119,1702) lỗi; đảo, islet và sân vận động đều h=2, isWater=false.
- Bờ hồ rìa w744820218 ở T1 cần được làm mượt, chụp và duyệt lại; chưa đạt yêu cầu ảnh toàn bộ.
- Mã tính năng đóng tại 2026-11-13T13:28:58.463Z, trước feature stop; sau đó chỉ chạy kiểm tra, dọn input, ghi bằng chứng/báo cáo và commit.
- cleanup.json ghi 15 input đã dọn. Phát hiện PID 19755 có cwd ở BASE worktree nhưng PPID=1; không signal vì không xác minh được ancestry hiện tại dưới shell job. BASE worktree do job tạo đã xóa; không giải phóng cổng hoặc signal PID đó.

## WLAKE (2026-11-13)

natural=water relation cần giữ outer và inner cùng parity; chỉ lấy outer sẽ ngập đảo. WATER được hash pin nên bổ sung export độc lập. Độ cao đúng chưa đủ: fade bán kính, ô nền rộng hơn lòng hồ, tấm chân trời sát mép local và bước cắt mesh theo bán kính đều có thể che nước. Kiểm cả groundHeightNoDeck, tam giác thật sau freezeStatic và ảnh Metal; dùng oracle độc lập và snapshot BASE để giữ phần ngoài hồ nguyên vẹn.

STATUS: NO-GO: probe Ông Báo ngoài polygon; regression mới ở provenance/dữ liệu/snapshot; bờ hồ rìa T1 còn bậc.
