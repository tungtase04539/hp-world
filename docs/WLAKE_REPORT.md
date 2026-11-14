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

## WLAKER (2026-11-14)

Kết luận kỹ thuật: **NO-GO**. Răng kem cũ tại h2 đã hết, quyền phủ dải bờ đạt trên cả 7 hồ và CITYX/J9 đã xanh. T1 h1/h3 còn viền vuông ở mép ngoài patch; các pin nguồn world.js/OPSQ và chẩn đoán server nêu dưới đây chưa thỏa GO rule. Không sửa test, fixture hay pin của chủ sở hữu để che các lỗi này.

### Mốc và nguồn

- BASE ghim: `35c0edd765e5313087daf6f034ef4842c9af71d1`; không dùng local noibo.
- Tip WLAKEF bắt buộc: `c1f0817f8d3cc1f31c3cdeb560db83351c63598f`; M: `d3381c5423c94cf25403373770c072cc1a19f120`. `fix/WLAKEF` có sẵn nhưng chỉ trỏ tới tổ tiên `35f7005f8ab3305ea7126ab2e4c3a51d706ba183`, merge đầu là no-op; sau đó merge đúng tip `mac/WLAKEF` bằng `--no-ff`. `E/merge.json` kiểm parent đúng.
- Commit sửa chính: `8e6ae420123bb2117c1a25f082a3b53f0c6f05f5`; commit mã cuối: `4ea28228afc2f08d522cc76756979d1c6a07888b` (đổi tên factory để tránh bị nhận nhầm là signage). Commit báo cáo cuối được ghi ở `E/commit.txt`.
- E = `/Users/macstudio/hp-world-work/jobs-out/WLAKER`. Mã đã khóa trước T+120; BASE/M shots, diag/waterbfs, hai CITYX gens và toàn bộ 1112 job BASE đã hoàn thành trước mốc đó. `feature-stop.json`, `base-cache-coverage.json`, `base-purity.json` lưu kiểm chứng. Không thêm child agent, cài dependency, push hay deploy.

### A0 / input và contract

`requires.json`: 9/9 RegExp trên `git show BASE:<path>` đạt, gồm REQUIRES_NOT trước merge. `inputs.json`: horizon tar SHA `e9465cd81ca284f11ffa5cc59be36fa28c5c32675ca22ce8d87508d056d8c9dc`; toàn bộ 1684 file manifest đúng bytes/SHA. Có land.png thật ở cả hai tier, không dùng ảnh thiếu HLOD để nghiệm thu. CSV SHA `83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92`; supplement SHA `d16bcabfcc1e9df624e8f54f2ff8c8877c4cf68af4e7e96695dfb04f91ec1ed8` bằng M. J4 được kiểm SHA từng file; mapdata HEAD byte-identical M. `node --test tests/mapdata_repro.test.mjs` trên M và HEAD đều exit 0, 1 pass/0 fail/0 skip (`M-mapdata-repro.tap`, `head-mapdata-repro.tap`).

### R1: chẩn đoán, quyền phủ và phần hình ảnh còn hỏng

Chụp ablation trên M trước sửa, T1 h2 `(920,-1800,170)`, Metal, horizon_ground thực sự vẽ và không có horizon 404: `t1_layers/*.png`, `t1_layers.json`. Ẩn `ground_wlake_rim21` làm mất răng kem; ẩn horizon chỉ bỏ mép land-mask thô, không bỏ răng của patch. Local gần như không ảnh hưởng ở bán kính HLOD này. CITYX không được vẽ tại URL T1 cityx-off, được kiểm riêng bằng material test và T3 cityx=1. Nguyên nhân răng cũ là lưới tam giác 5 m cùng đường cắt cover 4 m nội suy qua các đỉnh khô/ngập.

`js/world.js` giữ hai FINE_BOXES contract, bỏ các box mở rộng WLAKEF và nhường snap kè trong vùng hồ. `js/water.js` tạo band theo contour khoảng cách 1 m, gộp các hồ có band chạm nhau, dùng 5 patch và lượng tử hóa đỉnh contour về Float32 trước triangulation để hai phía cùng đường biên. Không cull tam giác chìm bên trong band. `js/terrain.js` đặt bank width 3 m; công thức độ cao số học giữ nguyên M.

Mọi ground sớm/muộn (coarse, local, ground_lake, ground_hosen, horizon_ground và cityx_ground) dùng cùng DataTexture 2048² trên 4096 m, **2 m/texel**, cùng world UV. Non-patch discard khi giá trị `<167/255`, patch discard khi `>=167/255`. Hook scene/group bắt cả ground HLOD nạp muộn. Texture RGBA 16 MiB; SHA `1aa66eca59c88372021a9e288c535df115db159447e8283862083fe02c58a3c3` khớp texture GPU của cả hai tier HEAD (`cover-cpu.json`, `owner_cover.json`).

`owner_cover.json`: mỗi tier lấy mẫu 0.5 m trên L∪B của đủ 7 hồ, 1,598,989 điểm, trong đó 830,209 điểm B. Số điểm B có 0 hoặc ≥2 owner đều **0**; số điểm deep-L có non-patch owner **0**. Test chạy mã world/water thật, material discard thật, nội suy texture thật và tam giác patch thật. Không thay bằng một mô hình ownership độc lập. `base_grid_identity.json`: 153907/160801 điểm ngoài L+40 m có delta 0 so BASE; `height_M_identity.json`: toàn bộ 160801 điểm bằng M.

`triangles.json`: BASE 0 / W 12108 / HEAD 8864 tam giác WLAKE ở cả T1/T3; delta BASE **+8864**, dưới +14000 T1 và +16000 T3. Đây là census patch thực tế; phần đất khác không được thêm tam giác bởi R1.

A1: test mới **WLAKER every lake band has exactly one ground owner** đỏ trên M (`red.tap`, 11 pass/1 fail) và BASE (`base-red.tap`). HEAD `final.tap` cùng `final-preload.tap`: **12 pass/0 fail/0 skip** ở cả plain Node và register preload. Test tự nạp register bằng statement đầu và chỉ dynamic import repo modules sau đó.

**A3 FAIL**: ảnh h2 cả T1/T3 không còn răng kem 5 m; T1 h1 và h3 vẫn có viền nhạt/xanh dạng ô vuông ở mép ngoài patch. Chưa có HEAD ablation chứng minh lớp nào tạo viền còn lại; giả thuyết là handoff vật liệu/land-use, không coi là kết luận đã chứng minh. Không tuyên bố R1 hình ảnh hoàn tất chỉ vì owner count xanh. Sáu nhóm A3 đã dùng đủ, không đổi mã sau ảnh cuối.

### R2: CITYX, spots và outputs dẫn xuất

Hai `gen_cityx.mjs` chạy song song, HEAD và detached BASE, đúng CSV gốc; exit 0/0 (`cityx-head.log`, `cityx-base.log`). Có 10 payload generated khác nhau; chỉ 9 ô có square 450 m +60 m chạm L được thay: `-4,-2`, `-2,3`, `-1,3`, `1,2`, `2,1`, `2,2`, `3,1`, `3,2`, `3,3`. Ô `2,3` không giao L được loại khỏi C. **95 ô non-C byte-identical BASE**. Manifest chỉ nhận 9 tile entry dH; các trường khác không có delta dB→dH cần cộng. `cityx_cells.json` ghi intended/dB→dH, drift của committed so dB và từng item bị bỏ do wet; `cityx_merge.json` ghi từng entry merge. `j9_cityx_content` HEAD 11 pass/0 fail, bằng BASE; không dùng fallback. `ring_a/**` và `traffic.json.gz` giữ nguyên byte BASE.

Traffic giữ đúng phạm vi read-only. `traffic_pin_audit.json`: generator probe cho semantic traffic bằng BASE sau bỏ provenance; source mismatch hiện tại chỉ là whole-file mapdata/terrain (được ghi `pin_followups.json`). Kiểm tra sâu hơn trong bộ nhớ cho thấy **10 rawInputs cũ** (manifest +9 C cells); sau chỉ cập nhật source pin trong bộ nhớ, validator dừng ở `manifest/cell/license bytes changed`. Đây là follow-up tích hợp còn mở, không sửa traffic artifact hay pin trong branch.

Đã chạy lại generator sở hữu: fish_spots, kite_spots và kite_obst bằng output M. `fish_diff.json`: giữ nguyên cả 125 BASE rows theo id/stand/cast; thêm 11 row thuộc L, validateSpot null, stand khô, cast ướt. `spots_split.json`: 136 fish/65 kite/162 spawn-bench-seat anchors; 0 fish stand/cast trong circle kite, 0 kite vi phạm sdL≥r+5, 0 anchor trong L.

`kite_diff.json` ghi đúng sự thật khác giả định đề bài: không tâm cũ nào nằm trong L. Tâm cũ `(1338,1170)` ở sdL **+3.587757 m**, nhưng circle r39.5 m cắt hồ; ba id kế tiếp dịch do generator xếp lại hạng, các tâm vật lý cũ vẫn nằm ở id đứng trước. Bốn tâm mới có sdL 112.41–199.22 m. Không gán lý do giả “old centre in L”; điều kiện nguyên văn này không được chứng nhận.

`derived.json`: mapdata, schools, jobs_transport, so16 art, i18n baseline và ba output spots giữ nguyên byte M; không đổi input tương ứng nên không tái sinh các output khác.

### Pin patches ngoài commit

`pin_patches/life2.diff`: count 125→136 và đúng 11 generator rows mới, giữ nguyên 125 row cũ. `qa_sweep.diff`: 316→308; `sweep_diff.json` có đúng 8 grid point bị bỏ, tất cả sdL<−2 (gần mép nhất −2.309290 m), không thêm/di chuyển điểm khác. `sens1.diff`: chỉ hai digest entry mapdata/jobs_transport; jobs_transport vs BASE chỉ đổi `provenance.map.sha256` và `map.blob` (`sens1-proof.json`).

Đã áp ba patch vào throw-away worktree của đúng `4ea28228afc2f08d522cc76756979d1c6a07888b`, chạy LIFE2 17/0, qa_sweep 3/0, SENS1 9/0, tất cả 0 skip và exit 0; sau đó remove worktree (`pin_patches/verify.tap`, `verify.json`). Các patch không vào commit; pin owner áp lúc merge.

### A2–A3: QA thật và ảnh Metal

`waterbfs` BASE/HEAD exit 0/0, cùng 5/5 đích tới được. `diag` BASE/HEAD exit 1/1 do cùng missing-asset 404; hp.diag rỗng, các invariant wrongSide/offRoad/wrongWay/walkInBuilding/walkOnRoad/overlap/outside/parkHit/underwater đều 0. Kiểm Node đồ thị core r1580 m, bước 2 m có deck: 0 điểm khô chung mới mất kết nối, 0 anchor mới unreachable; đây không phải chứng minh navigation toàn thế giới (`qa_comparison.json`, `land_reach_core.json`).

`tools/tour.mjs` qua gpulock tạo 27 PNG, đã mở xem đủ 27 (`tour_review.json`). Exit 1 cũng vì missing-asset 404. Tour không tự in __hp.gpu; pipeline dùng cùng browser config và Apple GPU lease của native shots/diag đã đo Metal, không chỉ định software backend. Không dùng tour để thay A3. Quán Hoa còn toast near-miss trong tour, không gắn nhãn frame trình bày sạch cho chủ sở hữu.

Sáu nhóm **BASE/W/HEAD × T1/T3**, mỗi nhóm 5 góc, đủ **30 frame hợp lệ**. Tất cả đo `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, đúng __hp.tier. Server loopback riêng, cổng ephemeral, traffic off, clear weather. Horizon_ground có onBeforeRender thật và **0 horizon 404**. HEAD T1 ghi revision 8e6 trong lúc commit đổi tên, nhưng cả 4 source hash đã đúng byte commit cuối; HEAD T3 ghi đúng SHA cuối. Chứng cứ `sourceHashesMatchFinal` xác nhận cả hai (`shots.json`, `shots_table.md`). Không có console/404 mới so BASE sau chuẩn hóa cổng: mỗi tier 6 lỗi BASE và 6 HEAD, cùng các asset thiếu.

T1: h1/h2/h3, Quần Ngựa aerial, An Biên aerial. T3: h2, phone Quần Ngựa, phone An Biên từ `(924,416)` khô sdL∈[3,6], eye y3.65≥ground+1.6; PC `(1000,520,1000)` nhìn `(1000,0,640)`; cityx=1 aerial. Nước/đảo cây/cầu còn đúng ở các frame HEAD đã xem; h1/h3 vẫn FAIL viền như đã nêu. `owner/` giữ đúng 4 PNG, gồm cả frame h1 FAIL, không che lỗi. F3 halo/F4 night ngoài phạm vi.

### A4: selector và hồi quy có so BASE

Selector ghim BASE quyết định FULL vì fixture `base_coverage.json` được 52 test đọc (>40). **SELECTOR_FULL_SKIPPED**: đề bài cấm full suite; adapter loader/hook chỉ sửa plan trong bộ nhớ, lấy union dependency/name theo từng file đổi + regression list bắt buộc, đặt full=false. Không sửa primer hay tool trong repo. Không chạy full suite 1727 file.

Lệnh chính: `node E/deadline.mjs 6600 node --import E/selector-loader.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 35c0edd765e5313087daf6f034ef4842c9af71d1 --run --no-cache`. Có một lượt ban đầu còn xen thời điểm đổi tên factory; chỉ lượt **final** trên source `4ea28228afc2f08d522cc76756979d1c6a07888b` được dùng để nghiệm thu. Các log cũ được giữ để truy vết.

`TEST_SELECT pass=12562 fail=142 files=1110 ms=3025877 skip=49`

Lượt M dùng attached selector, timeout 6600 s, lấy Mac-wide test slot sau 2 ms (`TEST_SELECT_WAIT 2 slot=6/6 crit`); sau đó chờ cache final hoàn tất. Source không đổi nên tái dùng kết quả per-file cùng SHA và cùng preload của lượt final, có log reuse:

`TEST_SELECT pass=8704 fail=103 files=818 ms=2714067 skip=37`

Final: 1113 job/1110 file; M: 819 job/818 file. BASE có 1112 job cache, mọi job cũ cần so sánh đều có kết quả trước feature stop. Browser tests có sẵn được chạy headless như selector yêu cầu. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env; không dùng làm lý do NO-GO. Không thay assertion hoặc fixture ngoài test WLAKE được phép.

Caveat adapter: primer gốc dùng runner đồng bộ; adapter per-file async ban đầu khiến `finally` của primer nhả outer test-slot lease ngay lúc return Promise. Per-file fixed-port lease vẫn hoạt động và test commands/results được lưu đầy đủ; không coi resource-sensitive diagnostic khác nhau là BASE-identical. Đã sửa hook evidence để `return await runTests` cho các lượt sau, không sửa primer/repo tool. Lượt M đã nạp adapter cũ chỉ tái dùng cache source SHA cuối. `selector-adapter-audit.json` ghi rõ giới hạn scheduling này. `selection-audit.json` tính lại graph sau edit báo cáo và kiểm exact file/group/preload keys đều có kết quả final.

`regress.json` có đủ 33/33 file regression bắt buộc và so từng assertion, giữ nguyên giá trị assertion/source hash; chuẩn hóa root/tmp path, loopback port, PID /proc, timestamp, suffix tạm, source line/column và TAP timings. Riêng hai transcript capture hash NX83 chỉ được chuẩn hóa sau khi TAP con lưu của BASE/HEAD được chứng minh byte-identical khi bỏ duration_ms (`nx83-normalization-proof.json`); không áp ngoại lệ này cho source pins. Phân loại assertion lỗi: UNRESOLVED: 5; allowed whole-file mapdata/terrain pin: 9; base/env (identical normalized assertion): 125; verified LIFE2 patch: 1; verified SENS1 patch: 1; verified qa_sweep patch: 1.

Các lỗi không thuộc ngoại lệ, không được gắn nhãn BASE-identical:

- `tests/opsq_square_ground.test.mjs`: OPSQ actual T3/T1 captures pass C1–C8 and preserve the same open paving tops
- `server/test/nx140_gateway_seq_fuzz.test.js`: NX140 observes an asynchronous handler rejection
- `server/test/nx140_gateway_seq_fuzz.test.js`: NX140 seeded valid sequences preserve policies, canary and cleaned memory
- `tests/schools/sc07_integration.test.mjs`: SC07 flag-off source identity and zero new text or brand findings
- `tests/schools/sc07r_legacy.test.mjs`: SC07R filters lightboxes by world centre and keeps text scans empty

SC07/SC07R hash world sau bỏ SCHOOLS2011 blocks: BASE cũng đỏ nhưng digest HEAD đổi; 5 school blocks vẫn byte-identical M (`sc07-pin-proof.json`). OPSQ hash gộp world/foot_surface/quanhoa cũng đổi; không phải whole-file mapdata/terrain pin. NX140 server không đổi mã nhưng chẩn đoán HEAD khác BASE; một retry cả hai phía vẫn không xanh (`nx140-head-retry.*`, `nx140-base-retry.*`). Giữ là unresolved, không quy thành lỗi hành vi WLAKER đã chứng minh, cũng không lờ đi theo GO rule. Các whole-file mapdata/terrain pin hợp lệ có expected/BASE/HEAD trong `pin_followups.json`; latent world pin của DOSON được ghi riêng ngoài ngoại lệ.

Chạy NX112 riêng sau commit mã và báo cáo đầu: 6 pass/0 fail/0 skip, exit 0, 86.5 s (`nx112-after-commit.json`). Lượt này không thay số liệu selector ở trên; các commit báo cáo tiếp theo chỉ sửa văn bản metadata, không sửa mã đã kiểm.

| File bắt buộc | BASE pass/fail | HEAD pass/fail | Phân loại |
|---|---:|---:|---|
| `server/test/core_auth.test.js` | 0/1 | 5/0 | HEAD PASS |
| `server/test/nx112_u18_cohort.test.js` | 2/4 | 6/0 | HEAD PASS |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3 | 1/2 | UNRESOLVED; UNRESOLVED |
| `tests/a15_water_edges.test.mjs` | 16/0 | 16/0 | HEAD PASS |
| `tests/cityx_data.test.mjs` | 3/1 | 3/1 | base/env (identical normalized assertion) |
| `tests/cityx_traffic_data.test.mjs` | 11/0 | 9/2 | allowed whole-file mapdata/terrain pin; allowed whole-file mapdata/terrain pin |
| `tests/doson_flagoff.test.mjs` | 1/1 | 1/1 | allowed whole-file mapdata/terrain pin |
| `tests/ds/life2.test.mjs` | 17/0 | 16/1 | verified LIFE2 patch |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 1/0 | 1/0 | HEAD PASS |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 1/0 | 1/0 | HEAD PASS |
| `tests/gfx_xb3r_selection.test.mjs` | 8/0 | 7/1 | allowed whole-file mapdata/terrain pin |
| `tests/j12aFF_spots.test.mjs` | 3/0 | 3/0 | HEAD PASS |
| `tests/j12aF_alloc.test.mjs` | 1/0 | 1/0 | HEAD PASS |
| `tests/j12aF_integration.test.mjs` | 6/0 | 6/0 | HEAD PASS |
| `tests/j12aF_remote.test.mjs` | 1/0 | 1/0 | HEAD PASS |
| `tests/j12aF_spots.test.mjs` | 3/0 | 3/0 | HEAD PASS |
| `tests/j12aF_timing.test.mjs` | 9/0 | 9/0 | HEAD PASS |
| `tests/j12aF_visual.test.mjs` | 4/0 | 4/0 | HEAD PASS |
| `tests/j12a_spots.test.mjs` | 2/0 | 2/0 | HEAD PASS |
| `tests/j12bH_tangles.test.mjs` | 2/0 | 2/0 | HEAD PASS |
| `tests/j12b_kite_session.test.mjs` | 10/0 | 10/0 | HEAD PASS |
| `tests/j9_cityx_content.test.mjs` | 11/0 | 11/0 | HEAD PASS |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 11/1 | 9/3 | allowed whole-file mapdata/terrain pin; allowed whole-file mapdata/terrain pin; base/env (identical normalized assertion) |
| `tests/pages/glb_parts.test.mjs` | 9/1 | 9/1 | base/env (identical normalized assertion) |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1/3 | 1/3 | base/env (identical normalized assertion); base/env (identical normalized assertion); base/env (identical normalized assertion) |
| `tests/qa_sweep.test.mjs` | 3/0 | 2/1 | verified qa_sweep patch |
| `tests/ring_a_ne.test.mjs` | 7/1 | 7/1 | allowed whole-file mapdata/terrain pin |
| `tests/ring_a_sw.test.mjs` | 8/1 | 8/1 | allowed whole-file mapdata/terrain pin |
| `tests/schools/sc07_integration.test.mjs` | 7/1 | 7/1 | UNRESOLVED |
| `tests/schools/sc07r_legacy.test.mjs` | 12/1 | 12/1 | UNRESOLVED |
| `tests/sensitive_sites.test.mjs` | 9/0 | 8/1 | verified SENS1 patch |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 96/0 | 96/0 | HEAD PASS |
| `tests/v2/g6e_rules.test.mjs` | 16/0 | 16/0 | HEAD PASS |

### A0–A5 và phạm vi

| Gate | Kết quả | Evidence |
|---|---|---|
| A0 | PASS: contract, tip, hashes, repro không skip | requires.json, merge.json, inputs.json, M-mapdata-repro.tap |
| A1 | PASS: red M/BASE, final plain+preload 12/0/0, ownership/height/triangle | red.tap, base-red.tap, final.tap, final-preload.tap, owner_cover.json |
| A2 | PASS về 0 new issues; raw diag/tour exit 1 base/env 404 | qa_comparison.json, waterbfs.log, diag.log, tour/ |
| A3 | **FAIL**: 30 frame hợp lệ nhưng T1 h1/h3 còn viền ô vuông | shots.json, visual_review.json, owner/ |
| A4 | **FAIL** GO rule: còn assertion không được miễn | regress.json, test-select-final.log, test-select-M.log |
| A5 | PASS: 31 path so BASE, 15 path mới so M; scope sạch | scope.json, cleanup.json, diff-stat-M.txt, provides.json |

Đã bỏ đúng các bản sao OSM/horizon do job tạo, detached worktrees BASE/W và thư mục input scratch T; không xóa temp của job khác. Chỉ commit WRITE_SET trên branch mac/WLAKER. Các commit sửa mã và báo cáo có trailer Co-Authored-By đúng yêu cầu; merge khởi tạo M thiếu trailer, được ghi FAIL metadata trong self_review.md/commits.json và không rewrite mốc M đã khóa. `ring_a/**`, traffic, horizon code, LM, shared code ngoài spots và pin fixtures không bị sửa. Ba Provides đạt. `scope.json` kiểm thay đổi mới so M đúng tập thu hẹp; `git diff --check` đạt.

Incidental: không có edit incidental mới sau M. Bốn dòng i18n registry từ WLAKEF giữ nguyên M và đã được giải thích ở phần lịch sử; không đổi tools/source_text_context.mjs, tools/pre_c2c_content.mjs hoặc tools/build_pages.mjs.

### Gaps, bài học và tự duyệt

Cần sửa/đo lại handoff mép ngoài patch ở h1/h3 trên Metal trong job tiếp; cần quy trình chủ sở hữu xử lý world/OPSQ source pins và raw CITYX traffic provenance. Lý do tâm kite cũ nằm trong L không đúng với input thực tế, được ghi như một sai khác hợp đồng thay vì sửa lý do cho khớp.

Bài học: **phải kiểm HLOD bằng asset thật và xác nhận layer được vẽ**; kiểm owner count xanh chưa chứng minh vật liệu chuyển tiếp đẹp. `self_review.md` rà lại từng TASK 1–6 và A0–A5, ghi PASS/FAIL cùng lệnh/evidence. FAIL A3/A4 còn mở nên không thể GO. Đây là kết luận kỹ thuật, không phải owner approval.

STATUS: NO-GO: T1 h1/h3 còn viền bậc vuông; hồi quy còn assertion không thuộc ngoại lệ pin mapdata/terrain.

## WLAKERF (2026-11-14)

Kết luận: **NO-GO**. T1 h1/h3 đã hết viền bậc vuông trong ảnh nguồn `b09396bd8`; h2 có mép nước liên tục và viền kem hẹp hơn. Tuy nhiên ảnh T3 h2 của nguồn đó còn các ô màu chữ nhật ở dải chuyển tiếp. Nguồn cuối `fb4059d5b62c6c8d7cf623746348e56a1bab93df` thêm phép hoà liên tục đã xanh trong Node nhưng **chưa có ảnh GPU của chính nguồn cuối**. Có **17 thư mục lượt chụp được ghi lại**, vượt giới hạn ≤6 lượt; không dùng sáu nhóm ảnh chọn cuối để che các lượt phát triển/khôi phục thêm. A3 chưa đạt nên không nhận GO hoặc owner approval.

### Mốc và phạm vi

- BASE ghim: `87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d`; không dùng local noibo.
- START đã merge `--no-ff 6bad2ddad7841f77e39dab60db803e20885f2740` bằng SHA, object có sẵn. M: `18caf2d2ed3546a422bff9ed9005fb15110efa17`. Merge metadata ban đầu `6f31bbe573bdad80a4066553a649961f5681c76c` được amend **chỉ message** để thêm trailer; tree bằng M, W dùng tree bất biến đó (`merge.json`).
- Các commit mã: `e11d01655` → `b09396bd8` → `fb4059d5b62c6c8d7cf623746348e56a1bab93df`. Commit báo cáo cuối ghi tại E/commit.txt. Nhánh: `mac/WLAKERF2`.
- E = `/Users/macstudio/hp-world-work/jobs-out/WLAKERF`; bản bàn giao cùng nội dung: `/Users/macstudio/hp-world-work/jobs-out/WLAKERF2/WLAKERF2_REPORT.md`.
- Nguồn mã dừng ở phút 107.9 (<T+120). Sau đó chỉ kiểm HEAD, đối chiếu bằng cache BASE/M và dọn scratch sở hữu. Không child agent, push, deploy, restart dịch vụ, cài đặt, tải mạng hay API trả phí.

### F1/F2: chẩn đoán và mã cuối

`cover_cpu.json` đo đúng **2048² trên 4096 m = 2 m/texel**, cả w681124218 và w798646580. Mask không vi phạm giới hạn 2 m. `t1_layers/` và `t1_layers.json` giữ ảnh Metal W trước sửa, đủ all-layers và ablation từng ground/water ở h1/h2/h3. Viền vẫn còn khi ẩn horizon: patch LU_LITE và normal bị trung bình từ taluy sang dải đất khô cũng tham gia. Asset HLOD thật có độ phân giải **20 m full /40 m lite**, alpha thô và RGB nước trong texel alpha=0; chỉ đếm owner không đo được các yếu tố này.

Mã dùng cùng **311 cạnh Float32** của bảy hồ và parity của các hole để tính `wlakeSD` trong mọi ground sớm/muộn: coarse, local, hồ cũ, horizon_ground, CITYX và group thêm sau. Non-patch discard khi sdL<13; patch discard khi sdL≥13. Không thêm ngoại lệ depth/dither trong band B. G của texture 2 m giữ khoảng cách mọi polygon nước để sửa alpha HLOD **chỉ trên đất khô**, với smoothstep 4 m (hai texel), không lấp nước sông/canal thật.

Patch mượn map HLOD và suy world UV từ geometry đã tải. RGB được nội suy bilinear có trọng số alpha; RGB xanh của nước trong texel trong suốt không được dùng làm màu đất. Nguồn b093 còn nhảy màu khi trọng số bilinear khô tiến về 0; nguồn cuối hoà với mẫu rộng theo trọng số đó. Normal trên đỉnh đất khô đặt lên, offset khớp 0.035 m ở mép ngoài; màu bờ giảm về dải 1.8 m. Water tint và đường cắt trong dùng sdL analytic (đường −1.32 m của taluy 3 m). Công thức cao độ địa hình không đổi so M.

### A0/A1: đầu vào, ownership và regression

- `requires.json`: 9/9 trên `git show BASE:<path>`, REQUIRES_NOT chỉ trước merge; tip và ba Provides đạt.
- `inputs.json`: 1684 asset manifest đúng bytes/SHA; tar SHA `e9465cd81ca284f11ffa5cc59be36fa28c5c32675ca22ce8d87508d056d8c9dc`. CSV SHA `83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92`; supplement `d16bcabfcc1e9df624e8f54f2ff8c8877c4cf68af4e7e96695dfb04f91ec1ed8` bằng M; đủ 15 J4 có SHA riêng.
- M và HEAD `node --test tests/mapdata_repro.test.mjs`: 1 pass/0 fail/0 skip (`M-mapdata-repro.tap`, `head-mapdata-repro.tap`).
- HEAD `node --test --test-concurrency=1 tests/wlake_lakes.test.mjs`, plain và preload: **13/0/0 mỗi lượt** (`final.tap`, `final-preload.tap`). Test tự nạp register ở statement đầu.
- `owner_cover.json`: 0.5 m, **1,598,989 mẫu mỗi tier**, 830,209 mẫu band mỗi tier; cả bảy hồ, 0 zero owner, 0 multiple owner, 0 deep-L non-patch owner. Patch +8864 tam giác, cùng T1/T3, dưới +14k/+16k; base_grid 160801 mẫu ngoài L+40 m đạt.
- `red.tap`: core handoff trên WLAKER đỏ với bước màu **0.4 linear RGB**; `base-red.tap` đỏ vì BASE chưa có patch. Khi thêm các mẫu mạnh hơn, assertion đỏ gốc giữ nguyên. HEAD có bước ngoài band 0.000002417; sai số SDF so terrain tối đa 0.000063108 m.
- `support-red-b093.tap`: regression bổ sung đỏ đúng lỗi hỗ trợ bilinear **0.116666667** trên b093. Nguồn cuối còn **0.000070140 linear RGB**, cả hai tier. Đây là mẫu analytic của shader thật; không thay cho nghiệm thu ảnh hiện tại.

### CITYX, spots và dữ liệu dẫn xuất

Giữ nguyên phần đã đạt từ tip WLAKER theo chỉ dẫn vòng này. `derived.json`: terrain/mapdata, ba output spots, schools, jobs_transport, so16 art, i18n và CITYX C/manifest đều bằng byte M. Không sửa generator hoặc traffic source.

`cityx_identity.json`: chín C = `-1_3, -2_3, -4_-2, 1_2, 2_1, 2_2, 3_1, 3_2, 3_3`; **95 non-C cells** và `traffic.json.gz` bằng byte BASE, ring_a/** không đổi. `cityx_merge.json`/`cityx_cells.json` ghi rõ tái dùng output M, không giả một lượt dB/dH mới. Hai traffic generator BASE/HEAD đã chạy sớm; `traffic-generated-comparison.json` có **0 khác biệt ngoài provenance**. Hai source SHA mapdata/terrain và metadata của manifest +9 C cells là nguyên nhân: draft owner đổi đúng 21 trường provenance, validator đạt. Không có source mismatch bất ngờ (`traffic_pin_audit.json`).

`fish_diff.json`: giữ nguyên 125 BASE id/stand/cast; 11 row mới thuộc L, validateSpot null, stand khô/cast ướt. `spots_split.json`: 136 fish/65 kite/162 anchors, 0 fish point trong kite circle, 0 kite vi phạm khoảng cách r+5, 0 anchor trong L. `sweep_diff.json`: đúng tám grid point bị bỏ, tất cả sdL<−2, không thêm/di chuyển điểm khác. `sens1-proof.json`: jobs_transport chỉ khác provenance.map.sha256/map.blob.

F4 giữ đúng ghi nhận: **không tâm kite cũ nào ở trong L**; tâm (1338,1170) có sdL +3.587757 m nhưng circle r39.5 cắt hồ; ba id tiếp dịch do ranking generator. `pin_followups.json` liệt kê đủ `cong_vien_pho_lach_tray_1`, `_2`, `_3`, `_4`, với old→new và lý do, không viết lại thành “old centre in L”.

### F3 và owner patches ngoài commit

SC07/SC07R dùng world sau strip SCHOOLS2011: BASE **2216e6f1…**, M **6862be21…**, HEAD **d92e188d…**. OPSQ có hash gộp world/foot_surface/quanhoa. `pin_followups.json` ghi expected/base/M/head, nguyên nhân WLAKE block và đường dẫn patch; `preservation.json` chứng minh world ngoài block bằng M, Opera inputs bằng BASE, toàn bộ file read-only giữ nguyên. Không sửa test/fixture/pin trong nhánh.

Owner patches ở `pin_patches/`: life2 (count +11 row theo thứ tự generator), qa_sweep (316→308), sens1 (đúng hai digest), sc07, opsq (chỉ sourceHash), cityx-traffic-owner (chỉ provenance), rg2-policy (tám vị trí dòng dịch +47, text/class/reason giữ nguyên). RG2 là follow-up vị trí của cùng world edit, không phải edit fixture trong commit. LTSTADaFU artifact cũng ghi nhận individual mapdata/terrain provenance pin và dùng patch traffic đã kiểm.

Đã áp vào throw-away HEAD `fb4059d5b62c6c8d7cf623746348e56a1bab93df`: LIFE2/qa_sweep/SENS1 **29 pass/0 fail/0 skip**; F3 + RG2 + LTSTADaFU **73 pass/0 fail/1 skip** (case môi trường hiện hữu). `verify-target.json`, `verify.tap`, `verify-F3.tap` giữ bằng chứng. Patch nằm ngoài commit để pin owner xử lý khi merge. NX112 sau commit mã: 6/0/0 (`nx112-post-commit.tap`).

### A2/A3: QA và giới hạn ảnh

Diag BASE/HEAD cùng lỗi asset GLB 404 đã có; __hp.diag() rỗng, các invariant giao thông đều 0. Waterbfs cùng năm đích tới được. Tour nguồn b093 tạo 27 PNG, đã đọc qua ba contact sheet; exit 1 vì missing assets cũ, không dùng làm chứng nhận GPU nguồn fb cuối.

Probe bổ sung r2200/bước2 phát hiện **390 điểm đất chung bị tách trên đảo An Biên so BASE**, 0 spawn/bench mới unreachable (`land_reach.json`). Height/navigation data bằng byte M; đây là phần đã có của hồ/đảo M, không thêm cầu hoặc đổi đảo trong vòng sửa shader. Không suy rằng probe giới hạn này chứng minh navigation toàn thế giới. **A2 toàn bộ chưa đạt**: điều kiện không có đất mới unreachable so BASE không được chứng minh, và tour chưa chạy trên source cuối; không dùng việc giữ byte M để biến điều kiện đó thành PASS.

Sáu nhóm so sánh BASE/W/HEAD × T1/T3 có 30 frame: Metal Apple M5 Ultra, đúng __hp.tier, horizon_ground có onBeforeRender thật, **0 horizon 404, 0 URL 404 mới so BASE**. Phone An Biên đứng (924,416), mắt cao hơn đất 1.65 m và sdL thuộc [3,6]. `shots.json`, `shots_table.md`, `visual_review.json` ghi rõ **source ảnh b093 khác source cuối fb**. T3 h2 còn block màu trong ảnh cuối; Node đã sửa tính liên tục nhưng không chụp tiếp vì đã vượt allowance. `owner/` giữ bốn frame, **h2 T3 FAIL được giữ lại**, không chỉ chọn ảnh đẹp.

**A3 FAIL:** 17 thư mục lượt chụp thay vì tối đa sáu; nguồn cuối chưa có native frame. Ảnh T1 h1/h3 cải thiện và owner count xanh không đủ để đổi thành GO. Bài học: kiểm asset HLOD thật, alpha/RGB/normal và đúng source cuối; kiểm độ phủ và analytic sample không chứng nhận hình ảnh.

### A4: selector và đối chiếu BASE

Lệnh bắt buộc dùng `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d --run --no-cache`, timeout 6600 s (≥90 phút), có Mac-wide slot. **SELECTOR_FULL_SKIPPED:** helper base_coverage được 56 test dùng (>40); task cấm full suite. Adapter attachment chỉ sửa plan trong bộ nhớ thành union dependency/name theo từng file + regression bắt buộc; không sửa primer/repo tools. Không chạy full 1745-file suite. Adapter giữ Darwin helpers và `return await runTests` để lease tồn tại đến cuối.

`TEST_SELECT pass=12902 fail=94 files=1127 ms=2960719 skip=50`

Lượt trên bắt đầu trước source freeze. Mọi dependency của thay đổi runtime/test được refresh bằng lượt M và lượt cuối sau sửa support, cùng SHA cố định:

`TEST_SELECT pass=7713 fail=52 files=670 ms=2801928 skip=23`

`TEST_SELECT pass=6631 fail=40 files=563 ms=2409598 skip=16`

`regress.json`: đầy đủ 34/34 regression bắt buộc; 45 file còn đỏ được đối chiếu từng assertion, **0 chưa phân loại**. Loại: BASE-identical, whole-file mapdata/terrain pin, owner patch F3 có verify, hoặc LIFE2/qa_sweep/SENS1 patch đã verify. NX265 timeout một lượt đạt 64/0 ở retry; NX140 retry còn một lỗi trùng BASE; giữ cả log gốc/retry. BASE cache sớm có server dependencies chưa link; các file HEAD lỗi đã chạy lại với dependencies có sẵn được link đúng, không cài package.

Chuẩn hoá chỉ root/tmp paths, port/PID, dòng stack và timing; không xoá SHA nguồn hoặc giá trị assertion. NX08 trước-hook cùng thiếu `/opt/box/game-shot.mjs` trên cả hai phía; /proc và Darwin quarantine là base/env, laptop CI chạy lại Linux. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` không phải lý do NO-GO. Audit sau báo cáo (`selection-post-report-audit.json`) có 1128 file được chọn, 1127 có kết quả trong tập 1144 file đã chạy; file còn lại chính là Darwin quarantine trên. Các test browser có sẵn được chạy headless như selector chọn. NO-GO có A3 của deliverable và giới hạn A2 nêu trên; FULL, chờ slot và lỗi BASE/env không phải lý do chặn.

### A5, Incidental và tự duyệt

`scope.json`: 31 path so BASE nằm WRITE_SET; mới so M chỉ world.js, water.js, wlake_lakes test và báo cáo. `cleanup.json`: xóa đúng input OSM/horizon và scratch/worktree job đã tạo; không xóa temp của job khác. `git diff --check` đạt; Provides đạt. Không đổi horizon code, shared code ngoài spots kế thừa, source-text checkers, server, tools/qa, KNOWLEDGE hoặc ring_a.

Incidental mới trong commit: **không có**. Bốn dòng registry i18n của merge cũ giữ nguyên M. Tám vị trí RG2 chỉ có trong external owner patch, không vào nhánh.

`self_review.md` rà TASK 1–6/A0–A5 với PASS/FAIL + lệnh + evidence. A0/A1 và A4 scoped đạt theo ngoại lệ đã nêu; phần dữ liệu giữ M; A2 toàn bộ và A3 vẫn FAIL, nguồn cuối chưa được xác minh render. Không bỏ qua FAIL này để nhận GO.

STATUS: NO-GO: A2/A3 chưa đạt; ảnh T3 h2 cuối còn block màu; shader fb4059d5b chưa được xác minh GPU; vượt giới hạn 6 lượt chụp.
