# WLAKEF — sửa bờ hồ và kiểm tra lại WLAKE

Ngày 2026-11-13. Nhánh mac/WLAKEF. BASE ghim: 35f7005f8ab3305ea7126ab2e4c3a51d706ba183. Commit mã: 3527c63c6997019edf7fefe4d16e2518df321edf.
Evidence E: /Users/macstudio/hp-world-work/jobs-out/WLAKEF. SHA commit cuối ghi trong E/commit.txt, tránh tự tham chiếu SHA trong chính báo cáo.
Không push, deploy, restart dịch vụ, cài đặt, tải mạng hoặc gọi API; không dùng agent con.

## Kết quả và phần chưa đạt

Bờ hồ dùng taluy smoothstep 3 m nối đáy −3 m với cao độ đất thật. Quần Ngựa ở góc điện thoại T3 đã có dốc/vật liệu thay cho vách tối. Các patch bờ dùng lưới đều tối đa 5 m ở cả hai tier, không dùng bộ nắn kè sông vốn có thể dìm đỉnh xuống −60 m. Delta thực +12108 tam giác trên mỗi tier, trong giới hạn +16000 T3 / +14000 T1.

Chưa đủ điều kiện GO:

- F2: ảnh Metal T1 h2_w744820218 vẫn có các mảng nền kem góc cạnh. Hook mask HLOD cuối chỉ được exercise bằng material fixture trong Node; ảnh software debug vẫn còn artifact. Asset horizon/land.png thiếu nên các lượt game chưa exercise late HLOD ground thật; chưa phân định hết nguồn artifact. Chưa có ảnh Metal sau thay đổi cuối, không xác nhận “no stair banks”.
- F5/J9: ground CITYX đã nướng còn datum cũ; HEAD lỗi “-4,-2: relief rise 5 exceeds its bound”, pinned BASE đạt. CSV gốc không có trong input được phép; J4 thiếu dải đông/nam, không thể tái tạo bằng lọc. Không thay provenance hoặc dùng extract khác để rebuild.
- F5/qa_sweep: số điểm grid khô đổi 316→308 vì các hồ mới. sweep-grid-diff.json chứng minh cả tám điểm đều trong Quần Ngựa/An Biên. Assertion cố định nằm ngoài WRITE_SET, không có snapshot generator; không sửa assertion hoặc tạo đất giả để lấy lại 8 điểm. Đây không phải incidental chỉ do số file mới xuất hiện.
- F5/SENS1: preservation kiểm cả mapdata và jobs_transport đã tái sinh. sens1-audit.json xác nhận mọi world span được bảo vệ giữ nguyên, jobs_transport chỉ đổi provenance. Đây vẫn là pin hỗn hợp nguồn/dữ liệu, không thuộc ngoại lệ chỉ hash nguyên mapdata/terrain. Không có generator sở hữu fixture trong repo; chưa giải quyết, không sửa pin bằng tay.
- F5/LIFE2: tests/ds/life2.test.mjs đóng băng đúng 125 điểm câu bằng literal; generator sở hữu tái sinh thành 136 điểm khi ba hồ rìa đã có nước. HEAD lỗi “136 !== 125”, pinned BASE đạt. Đây là thay đổi catalog dữ liệu, không phải pin hash nguồn hay incidental do tệp mới. Test nằm ngoài WRITE_SET, không có generator sở hữu literal snapshot; chưa giải quyết, không sửa kỳ vọng bằng tay hoặc bỏ 11 điểm để che repro.
- A4: frame An Biên walk-eye Metal không hợp lệ vì camera rơi dưới mặt nước. Lượt software debug đã khóa camera đúng cao độ nhưng không thay thế nghiệm thu Metal. Đã dùng đủ bốn nhóm GPU được phép.

## Merge và hợp đồng BASE

Đã chạy FIRST git merge --no-ff fix/WLAKE; ref này ở 11122f1d4 và trả “Already up to date”, không chứa báo cáo/code WLAKE. Bản hoàn tất nằm ở mac/WLAKE, commit 8f1d6b27f6dd20576b8d94ac106bb24a871fcc4f. Đã merge --no-ff nhánh đó, tạo 78b092a28; không đổi ref dùng chung.
REQUIRES/REQUIRES_NOT được kiểm trên git show BASE trước merge, 16/16 đạt (requires.json). Các REQUIRES_NOT không áp lại sau merge. Báo cáo WLAKE gốc được giữ tại E/WLAKE_original_report.md. Mọi so sánh BASE trong WLAKEF dùng SHA ghim, không dùng ref noibo cũ.

## Dữ liệu, provenance và phạm vi

Supplement byte-identical ODbL từ MAC_ATTACH: /Users/macstudio/hp-world-work/macq/jobs/WLAKEF/incoming/inputs/jobs-out/LTFIX/osm_water_supp.json.
SHA-256: d16bcabfcc1e9df624e8f54f2ff8c8877c4cf68af4e7e96695dfb04f91ec1ed8, Overpass 2026-11-13T10:15Z, 9 elements.
15 input J4: /Users/macstudio/hp-world-work/macq/jobs/WLAKEF/incoming/inputs/box-attach/J4/osm; danh sách/hash tại input-files.json.
WATER giữ nguyên SHA-256 JSON 6466707384d666e035dc10bc7cdd921815b639b604a262719fc2a07e86713829. js/mapdata.js chỉ khác BASE hai dòng export WATER_MP và WATER_LAKE_IDX (mapdata_diff.txt), toàn file HEAD 863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7.

| ID | Tên | Diện tích nước m² trừ đảo | Holes | r min–max m |
|---|---|---:|---:|---:|
| r18133682 | Hồ An Biên | 192393.5 | 1 | 938.2–2025.4 |
| r2334040 | Hồ Quần Ngựa | 28526.4 | 1 | 1113.2–1398.9 |
| w203720484 | hồ Lâm Tường | 15033.8 | 0 | 1555.3–1682.2 |
| w240821920 | Hồ Ông Báo | 3723.4 | 0 | 1536.4–1781.1 |

WATER_LAKE_IDX: 20=w681124218; 21=w744820218; 22=w798646580.
FULL LAKE: loại river/canal/stream/ditch/drain và tên Sông/Kênh/Mương; outer ≥200 m²; có đỉnh r<1950; mọi đỉnh trong ±1960 m; stitch outer/inner cùng joiner, bỏ vòng hở; simplify 1.5 m, round 0.1 m; hole <20 m² bỏ. WATER_ALL giữ parity even-odd để đảo khô. Không LAKE_DROP.
Không đưa vào: r13444432/w240399221 vượt hộp lưới; w240389233 không có đỉnh r<1950; w240515168 và w243191326 là kênh/mương. Hồ Phương Lưu và hồ ngoài vùng tiếp nhận là follow-up; không nhận nửa hồ.

F5 cho phép thêm đúng các output tái sinh sau vào WRITE_SET:

| Output bổ sung | Generator sở hữu | Thay đổi |
|---|---|---|
| js/shared/fish_spots.js | tools/gen_fish_spots.mjs | thêm 11 vị trí câu hợp lệ tại hồ rìa đã có nước; literal catalog LIFE2 chưa đồng bộ, FAIL |
| js/shared/kite_spots.js; js/hobby/kite_obst.js | tools/gen_kite_spots.mjs | chuyển 4 bãi Lạch Tray ra khỏi nước, tính lại obstacle |
| js/schools/data.js | tools/gen_schools.mjs | fingerprint mapdata, hình học trường giữ nguyên |
| content/v2/jobs_transport.json | tools/v2/gen_g5_data.mjs | provenance map SHA/blob, payload nhiệm vụ giữ nguyên |
| content/v2/so16/art.json | tools/v2/gen_so16.mjs | provenance repo anchor mapdata, payload giữ nguyên |

Không sửa generator, test/helper, pin hoặc tools/qa để ép xanh. Input G5/Sổ được giải từ fixture đã theo dõi trong repo, không tải mạng. E/regen-g5.mjs, regen-so.mjs ghi lệnh/nguồn; các log gen-*.log giữ kết quả.

## F1–F5 và hình học

- F1: fullLakeSD<0 dùng lerp(-3, baseHeight(x,z,1), smoothstep(-3,0,sdL)); công thức sông giữ nguyên. Bank tint đất ẩm/rêu/sỏi theo signed distance. Identity 160801 mẫu BASE, điểm ngoài L+40 m đúng trong 1e-9.
- F2: patch Quần Ngựa+An Biên, Ông Báo, Lâm Tường và cả ba WATER_LAKE_IDX trên T1/T3. Dùng chung mask khoảng cách 4 m để nền coarse/local nhường dải hồ; hook cùng mask cho horizon_ground được thêm muộn. Các tam giác hoàn toàn chìm và đất xa bị bỏ để giữ budget. Kỹ thuật lưới đạt; hình ảnh T1 còn FAIL như trên.
- F3: cặp PC cùng camera (1000,520,1000) cho thấy đường sáng răng cưa phía nam công viên đã có trên BASE. HEAD có bờ hồ mới và dải chuyển màu; không chứng nhận đã loại mọi halo. Không sửa map2 thêm trong vòng WLAKEF; giữ fill evenodd từ WLAKE.
- F4: giữ vật liệu đêm hiện tại để tránh đổi identity Hồ Sen/nước khác; frame night_lake lưu trong nhóm T3. Đây là phần được spec cho phép để lại và báo cáo.
- F5a: polygon attachment gốc đặt (-119,1702) ngoài bờ khoảng 4.284 m; (-119,1690) nằm trong hơn 7 m. Chỉ sửa probe, không dịch/nới hồ. ongbao-projection.json và test độc lập chứng minh phép chiếu.

| Patch | Tam giác |
|---|---:|
| Quần Ngựa + An Biên | 5940 |
| Ông Báo | 1088 |
| w681124218 | 1185 |
| w744820218 | 800 |
| w798646580 | 2448 |
| Lâm Tường | 647 |
| Tổng thêm, T3 và T1 | 12108 |

triangles.json / mesh-probe-final.log kiểm cả patch và late horizon shader. Không tuyên bố FPS hay thời gian GPU.
snap-identity.json dùng snapBankGrid thật và call args trích từ hai world.js: BASE/HEAD cùng 1276 lượt nắn ở T1, 2270 ở T3; đỉnh sông thực đổi tọa độ cùng 1155/2056, indices và tọa độ giống hệt. Sau local restore, chênh mesh Float32 ngoài L+40 lớn nhất 0 m T1 /0.000134826 m T3; đây là số đo mesh, tách khỏi gate cao độ analytic 1e-9 đã đạt.

## Kiểm tra A0–A6

dl = node E/deadline.mjs; mỗi lệnh dài có deadline và TMPDIR riêng. Không chạy full suite.

| Gate | Kết quả | Bằng chứng |
|---|---|---|
| A0 hợp đồng/hash | PASS | requires.json, 16/16 trên pinned BASE |
| A0 BASE repro | PASS, 1/0/0 | base_mapdata_repro.tap, đủ 15 input, không skip |
| A1 consumer census | PASS | census.txt, census_notes.md |
| A2 BASE đỏ | PASS theo kỳ vọng | base_red.tap: Quần Ngựa (1062,847) dry: h=2.00 |
| A2 regression mới đỏ trên WLAKE cũ | PASS theo kỳ vọng | merged_red.tap: bước bờ ~0.3000035 m |
| A2 final plain và preload | PASS, 11/0/0 mỗi lượt | final.tap, final-preload.tap; sau tái sinh final-post-regen.tap cũng 11/0/0 |
| A2 mapdata repro HEAD | PASS, không skip | affected-final.tap |
| A3 waterbfs | PASS BASE/HEAD, cùng 5 đích tới được | base-waterbfs.log, waterbfs.log |
| A3 diag | base/env asset 404 | diag BASE/HEAD exit 1 cùng URL thiếu; __hp.diag()=[]; console-comparison.json |
| A3 census/deck | PASS anchor vật lý; không chứng nhận mọi tâm mesh=0 | inwater.json, deck.json |
| A4 Metal | FAIL/thiếu bằng chứng | bốn nhóm, T1 h2 còn artifact; An Biên eye không hợp lệ; chưa chụp sau hook cuối |
| A5 affected + derived | 109 pass /31 fail /0 skip | affected-final.tap; cả 31 assertion lỗi có trên pinned BASE (base-named.tap: 62/31/0) |
| A5 brand/i18n/paving | PASS | brand.log, i18n.log, paving.log; CI ratchet đạt, không đổi baseline findings |
| A5 selector | Đã hoàn tất, còn lỗi phân loại dưới | test-select.log, selection-per-file.json, selected/{head,base}, failure-comparison.json |
| A6 | Đã dọn input/worktree BASE; xem scope.json và cleanup.json | source-sha256.json; git diff --check đạt tại lúc viết báo cáo |

Lệnh lake gate: dl 600 node --test --test-concurrency=1 tests/wlake_lakes.test.mjs; thêm lượt --import ./tests/net/register.mjs. Các lệnh A5 giữ danh sách named regression của appendix, gồm a15_water_edges, rel1_worker_imports, a11_lm_budget, e10_hermetic_census, asset1_brand_grep, mapdata_repro, traffic_cd12c_mapdata_scope và nx37_road_scope. E10/NX37/E3 có lỗi lịch sử trên BASE, không sửa helpers.

TEST_SELECT pass=12329 fail=147 files=1099 ms=3938178 skip=57

1102/1102 command jobs đã thoát, selector exit 1. 58 file/lượt có lỗi ban đầu: 42 tái hiện cùng assertion đã chuẩn hóa trên pinned BASE; 16 khác chi tiết, pin hoặc lỗi mới, được ghi riêng bên dưới. Hai retry thành công không bị trừ khỏi dòng TEST_SELECT gốc.

SELECTOR_FULL_SKIPPED: selector trả FULL do fixture được hơn 40 test đọc. Theo MAC HOST RULES, không chạy full suite: hợp dependency/name selection cho từng file thay đổi với tám regression được chỉ định; full=false, 1099 file duy nhất /1102 command jobs. Tool đích là /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 35f7005f8ab3305ea7126ab2e4c3a51d706ba183 --run --no-cache; adapter E/selector-loader.mjs chặn FULL trong bộ nhớ, không sửa tool attachment/repo. Mỗi file lỗi chạy lại trên detached pinned BASE. Các test browser sẵn có được chạy headless theo lựa chọn; chúng không phải bằng chứng GPU WLAKEF.

Kiểm lại graph sau commit mã với toàn bộ 21 đường dẫn cuối, gồm sáu output tái sinh: selection-final-audit.json có 1098 file cần chạy trong tổng 1713 test, 0 file thiếu so với lượt đang chạy. Lượt 1099 file bao phủ toàn bộ tập cuối; không dùng kết quả chọn trước khi tái sinh để bỏ sót test.

| File selector lỗi | HEAD fail | BASE fail | Phân loại / đối chiếu |
|---|---:|---:|---|
| tests/a10_lm_night.test.mjs | 1 | 1 | base/env |
| tests/cityx_data.test.mjs | 1 | 1 | base/env |
| tests/cityx_traffic_data.test.mjs | 3 | 3 | base/env |
| tests/doson_flagoff.test.mjs | 1 | 1 | Pin mapdata được phép follow-up; pin world không thuộc ngoại lệ |
| tests/e10_hermetic_census.test.mjs | 1 | 1 | base/env |
| tests/e3b_buildings.test.mjs | 1 | 1 | base/env |
| tests/v2/g17b_cups_tab_dom.test.mjs | 2 | 2 | Khác chi tiết; xem đối chiếu |
| tests/v2/g3a_isolation.test.mjs | 1 | 1 | base/env |
| tests/v2/g3c_isolation.test.mjs | 1 | 1 | base/env |
| server/test/core_auth.test.js | 1 | 0 | V8 abort ban đầu; retry 5/0/0 |
| tests/v2/g4a_isolation.test.mjs | 1 | 1 | base/env |
| tests/v2/g4b_isolation.test.mjs | 1 | 1 | base/env |
| tests/v2/g4c_isolation.test.mjs | 1 | 1 | base/env |
| tests/v2/g4d_isolation.test.mjs | 1 | 1 | base/env |
| tests/v2/g4e_isolation.test.mjs | 1 | 1 | base/env |
| tests/v2/g5b_integration.test.mjs | 1 | 1 | base/env |
| tests/v2/i1c_qa.test.mjs | 1 | 1 | base/env |
| tests/fix2fu_watchdog.test.mjs | 1 | 1 | base/env |
| tests/gfx_ao1a_bake.test.mjs | 1 | 1 | base/env |
| server/test/i1a_economy.test.js | 1 | 1 | base/env |
| server/test/i1e_internal.test.js | 1 | 1 | base/env |
| tests/v2/i1e_activation.test.mjs | 1 | 1 | base/env |
| tests/v2/i1e_proof.test.mjs | 1 | 1 | base/env |
| tests/gfx_xb2c_health_world_t1.test.mjs | 1 | 1 | Khác chi tiết; xem đối chiếu |
| tests/v2/nx07_migration_scope.test.mjs | 2 | 2 | base/env |
| tests/v2/nx21_port_isolation.test.mjs | 36 | 36 | base/env |
| tests/gfx_xb2c_health_world_t3.test.mjs | 1 | 1 | Khác chi tiết; xem đối chiếu |
| tests/gfx_xb3r_selection.test.mjs | 1 | 0 | Pin nguyên mapdata: pin-owner follow-up |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | 4 | base/env |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 | 8 | base/env |
| tests/gfx_xb5bsl_slices.test.mjs | 1 | 1 | base/env |
| server/test/nx112_u18_cohort.test.js | 2 | 0 | Guard trước commit; retry 6/0/0 |
| tests/j9_cityx_content.test.mjs | 1 | 0 | Mới: ground CITYX cũ, FAIL bắt buộc |
| server/test/nx140_gateway_seq_fuzz.test.js | 2 | 3 | Hai assertion HEAD trùng BASE; BASE thêm một lỗi RSS |
| tests/net/nx37_road_scope.test.mjs | 28 | 28 | base/env |
| tests/net/nx79_road_scope_lifetime.test.mjs | 1 | 1 | base/env |
| tests/net/traffic_cd12c_mapdata_scope.test.mjs | 2 | 2 | base/env |
| tests/net/traffic_cd12c_ref42_stop.test.mjs | 1 | 1 | base/env |
| tests/net/traffic_cd12r_c_ref42.test.mjs | 1 | 1 | base/env |
| tests/net/traffic_cd5.test.mjs | 1 | 1 | base/env |
| tests/net/traffic_cd9_ring.test.mjs | 1 | 1 | base/env |
| tests/nx20_hermetic_inputs.test.mjs | 3 | 3 | base/env |
| tests/nx78_cityx_fixture_isolation.test.mjs | 4 | 4 | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | 4 | base/env |
| tests/pages/build_pages.test.mjs | 1 | 1 | base/env |
| tests/qa_sweep.test.mjs | 1 | 0 | Mới: 308 thay vì 316; FAIL bắt buộc |
| tests/ring_a_ne.test.mjs | 1 | 1 | base/env |
| tests/ring_a_sw.test.mjs | 1 | 1 | base/env |
| tests/ring_surface.test.mjs | 1 | 1 | base/env |
| tests/sensitive_sites.test.mjs | 1 | 0 | Mới: preservation nguồn/dữ liệu, FAIL bắt buộc |
| tests/world1_ridge_dragons.test.mjs | 1 | 1 | base/env |
| tests/pages/glb_parts.test.mjs | 1 | 1 | Cùng producer finding; vị trí world dịch dòng, giữ raw diff |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | 3 | Khác chi tiết; xem đối chiếu |
| tests/ds/life2.test.mjs | 1 | 0 | Mới: catalog câu cá 136 thay vì 125; FAIL bắt buộc |
| tests/lm/m2l2_baodai.test.mjs | 1 | 1 | base/env |
| tests/nq/nq13_integration.test.mjs | 1 | 1 | base/env |
| tests/schools/sc07_integration.test.mjs | 1 | 1 | Pin world đã sanitize; actual khác BASE, không thuộc ngoại lệ |
| tests/schools/sc07r_legacy.test.mjs | 1 | 1 | Cùng kiểu hash world đã sanitize; actual khác BASE, không thuộc ngoại lệ |

So sánh máy giữ nguyên tên lỗi, nội dung assertion và SHA; chỉ chuẩn hóa đường dẫn/cổng/PID /proc, suffix thư mục tạm, timestamp log và thời gian TAP (kể cả summary lồng), sắp lỗi theo tên/message. Các trường hợp khác chi tiết không tự được gọi là base/env. Hai file gfx_xb2c_health_world_t1/t3 có chẩn đoán browser khác chi tiết giữa BASE/HEAD, chưa kết luận là lỗi môi trường giống hệt. server/test/core_auth.test.js ban đầu V8 abort trong WASM JIT; retry HEAD đạt 5/0/0 (core-auth-retry.tap), không có thay đổi server.
server/test/nx112_u18_cohort.test.js chạy trước commit đã dừng ở guard yêu cầu content/js/shared trùng Git blobs. Sau commit mã, retry đạt 6/0/0, log nx112-post-commit.tap. Không sửa test để bỏ guard.

J9/qa_sweep/SENS1/LIFE2 là các lỗi mới bắt buộc chưa giải quyết, không được che bằng lỗi BASE/env. SC07 và các test pin world có thể đã đỏ trên BASE nhưng actual hash đổi; không coi là assertion giống hệt hoặc tự áp ngoại lệ chỉ mapdata/terrain.

Kiểm thêm CITYX traffic bằng chính tools/gen_cityx_traffic.mjs trên BASE/HEAD: semantic payload sinh ra giống hệt; chỉ hai provenance.source SHA nguyên file js/mapdata.js và js/terrain.js đổi (traffic-base-head-generated-diff.json). Không chép draft có thay đổi Float32/historical bridge từ môi trường Mac vào artifact phát hành. Những pin nguyên mapdata/terrain được ghi riêng là pin-owner follow-up sau kiểm tra từng test; không sửa pin bằng tay.

| Test sở hữu pin cần follow-up | Chỉ entry SHA nguyên file được hưởng ngoại lệ |
|---|---|
| tests/doson_flagoff.test.mjs | js/mapdata.js |
| tests/gfx_xb3r_selection.test.mjs | js/mapdata.js |
| tests/ring_a_ne.test.mjs | js/mapdata.js, js/terrain.js |
| tests/ring_a_sw.test.mjs | js/mapdata.js, js/terrain.js |
| tests/cityx_traffic_data.test.mjs | js/mapdata.js, js/terrain.js |
| tests/nx78_cityx_fixture_isolation.test.mjs | js/mapdata.js, js/terrain.js |

pin-owner-followups.json giữ expected/BASE/HEAD cho từng entry. Ngoại lệ không áp cho assertion khác trong cùng test. tests/doson_flagoff.test.mjs còn pin js/world.js (BASE đã lệch, HEAD lệch khác); tests/schools/sc07_integration.test.mjs và tests/schools/sc07r_legacy.test.mjs cùng hash world sau khi bỏ các khối SCHOOLS2011; tests/sensitive_sites.test.mjs kiểm preservation hỗn hợp. Các pin này được ghi riêng ngoài ngoại lệ; không sửa hoặc bỏ pin.

CSV CITYX yêu cầu SHA 83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92, 80994 rows, bbox [106.659,20.828,106.722,20.867]. J4 có SHA 5c4fafaad2205f04d438066d49e4a0cc3aa78669a314451b7ff265d0b30e93a1, 98628 rows, x max 106.7199934 và lat min 20.8300026. Xem cityx-input-audit.json. Không thể sinh đúng CITYX gốc bằng input hiện có.

## Ảnh, deck và census

shots.json ghi bốn nhóm thật qua gpulock, __hp.tier 3/1 và __hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). Dùng server loopback cổng 0 do job tạo, traffic off và weather clear cho nhóm 3/4. Hai nhóm đầu có mưa; không dùng để tuyên bố nghiệm thu cuối. Chỉ software-debug-t1 dùng SwiftShader cho debug shader/camera; không dùng cho kết luận GPU/art.

| Góc | Evidence | Đánh giá |
|---|---|---|
| (980,668), 390×844 T3 | owner/head-clear-final-t3-c_quanngua_phone.png | thấy dốc/vật liệu và đảo khô; trước hook HLOD cuối |
| (1000,520,1000), PC 1280×720 | owner/base-clear-final-t3-a_park_aerial.png và owner/head-clear-final-t3-a_park_aerial.png | BASE bãi bùn → HEAD hồ có nước, đảo/cầu giữ; đường răng cưa cũ thấy ở BASE |
| T1 h1/h2/h3 và hồ hẹp | shots/head-clear-final-t1/; owner/head-clear-final-t1-h2_w744820218.png | h2 còn nền góc cạnh, FAIL |
| An Biên (900,420) | shots/head-clear-final-t3/d_anbien_phone.png | không hợp lệ; chỉ software debug có camera cố định |
| Hồ Sen / đêm | shots/{base,head}-clear-final-t3/{i_hosen_control,night_lake}.png | control/đêm có frame; F4 không chỉnh reflectivity |

2–4 frame chủ sở hữu: đã lưu đúng 4 PNG dưới E/owner cùng frames.json, không đổi nhãn ảnh lỗi thành ảnh đạt.
Deck 1 m grid, inset 3 m: An Biên 0; Quần Ngựa 1693 m² (ba cầu đi bộ); Lâm Tường/Ông Báo 0. Không có land finger ở An Biên. Census T3 kiểm 22959 colliders +21 vehicles, T1 22286+21, anchor vật lý trong WATER_MP inset 2 m =0. Tâm bbox batch gộp còn 6/4; raw list giữ trong inwater.json, không coi các tâm tổng hợp là vật thể đặt trong hồ và không chứng nhận điều kiện mọi mesh-centre bằng 0 theo nghĩa đen.

## Incidental

tools/i18n_js_baseline.json: đúng bốn dòng registry tên riêng địa lý từ WLAKE merge. Đây là incidental registry ≤10 dòng được MAC HOST RULES cho phép; không đổi assertion hoặc logic/baseline findings để ép pass. Không sửa tools/source_text_context.mjs, tools/pre_c2c_content.mjs hay tools/build_pages.mjs.

## Gaps và follow-up

- CITYX tiles An Biên (r≈2025 m, ngoài r1849) chưa rebuild; cần đúng CSV có SHA đã nêu và job được phép cập nhật preservation/sweep/catalog LIFE2 bằng quy trình sở hữu.
- Cần nghiệm thu lại T1 hồ hẹp và An Biên eye trên Metal sau bản sửa HLOD; giới hạn bốn nhóm chụp đã dùng hết trong job này.
- Server phải ship cùng terrain/mapdata vì move.js dùng isWater; job này không deploy. Fishing/kè mới vẫn là follow-up; chỉ tái sinh vị trí hiện hữu theo generator để tránh regression.
- Chưa được owner chấp thuận nghiệm thu; báo cáo NO-GO là kết luận kỹ thuật của job.

## WLAKE (2026-11-13)

Polygon nước đúng chưa đủ: bộ snap kè sông có thể dìm đỉnh hồ xuống −60 m; nền local/coarse và HLOD nạp muộn có thể che patch mịn. Cần kiểm cả hàm độ cao, tam giác thật và ảnh Metal sau thay đổi cuối. Fixture BASE phải dùng đúng SHA dispatch. Dữ liệu dẫn xuất phải tái sinh bằng generator sở hữu; không dùng pin đã đỏ trên BASE để che lỗi hành vi mới hoặc thay provenance khi thiếu input gốc.

STATUS: NO-GO: J9/CITYX, qa_sweep, SENS1 và LIFE2 chưa xử lý; hình ảnh T1/An Biên chưa đạt nghiệm thu.
