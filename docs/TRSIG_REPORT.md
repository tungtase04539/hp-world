# TRSIG — đèn Nhà hát lớn và góc nhìn từng loại tín hiệu

Đã sửa phần hiển thị và bổ sung ba nút có bằng chứng của chủ dự án. Chưa đạt nghiệm thu: jam và các gate CITYX/scope đóng băng vẫn đỏ. Không coi các ảnh hoặc kiểm hình học là chấp thuận của chủ dự án hay chấp thuận phát hành.

- Base ghim: `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`; không dùng ref noibo cũ.
- Nhánh: `mac/TRSIG`. Implementation commit: `503eaace440aa18b1406ab5aef7d738143bfe95c`.
- E / bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/TRSIG`. Commit báo cáo được ghi thêm trong `commits.json` sau khi commit; không tự nhúng SHA của chính báo cáo.
- Mã traffic.js, traffic_control.js, signal_plan.js và observer không đổi byte. Nguồn được đo trước commit; đối chiếu SHA ở `source_hashes.json`, `ab.json` và từng boot trong `final-shots.json`.

## Thay đổi và phạm vi

Xóa hai lời gọi/helper w4Traffic và vòng ba hộp Cầu Đất cùng comment; world.js chỉ có 20 dòng xóa. Generator thêm OWNER_SIGNALS với tên ba giao lộ và nguồn owner 13/11, không nhận là OSM. Thuộc tính OSM_SIGNALS.owner không enumerable; OSM vẫn 88 phần tử, deepEqual và dòng grab của generator được giữ.

Roadnet nhận deps.OWNER_SIGNALS ?? OSM_SIG.owner ?? [], cùng bán kính với OSM, mức ưu tiên 200, xuất sigSrc và stats.sigOwner. Có đúng ba thay đổi signal/zebra/plan trong 1.442 nút; mọi plan còn lại giữ bằng snapshot chuẩn hóa tham chiếu cyclic (chỉ context hướng/gốc arm làm tròn 10 chữ số thập phân; timing và gán pha giữ đúng tuyệt đối). buildSignalPlans không sửa. Poles chỉ đặt trên nhánh inbound.

| Nút thực | Signal | Zebra | Nguồn | Cột mới |
| --- | --- | --- | --- | --- |
| (36.2893, -101.9315) | false → true | false → true | owner | 3 |
| (41.0000, 59.0000) | false → true | true → true | owner | 2 |
| (-39.2004, -4.2403) | false → true | false → true | owner | 2 |

Tổng: **26 → 29 nút, 76 → 83 cột**. Lạc Long có đúng hai cột side=-1. Cần nằm trên mặt đường trong cả kiểm tọa độ và ma trận mesh thật; basis determinant +1, bản geometry phản chiếu đảo winding và dùng lại material.

Khung hiển thị lấy tiếp tuyến stop stripe thật, giữ dx/dz tác giả làm metadata controller. Điều này tránh lệch hơn 20° ở nhánh cong (-35,79). Metadata renderer n hướng vào đường; frameNx/frameNz giữ khung gốc. Toàn bộ offset X của bộ đếm, gồm cả vị trí từng segment, theo đúng side của housing.

Vehicle: mỗi đèn có nắp và hai má; sâu 0,20 m, hướng vào lòng đường 8°, bán kính lens 0,105 m. Tia tâm bị che ở ±50/60/80°; giới hạn hình học của toàn đĩa ngang khoảng 55° so với mặt đèn. Pedestrian: sâu 0,35 m, cửa 0,26 m, hộp 0,868 × 0,476 m, hình 1,4×. Hoods/fins nằm trong geometry cột gộp và không thêm material; lamp không đổ bóng, LITE giữ hide hình người ngoài 120 m. Dims xuất ở SIGNAL_GEOMETRY.

## A0–A3: hợp đồng, dữ liệu và test đỏ trước sửa

- requires.json: 15/15 điều kiện trên git show BASE đạt. Không đọc hoặc sinh final_gate.log.
- census.txt: 179 hit trong BASE tests/tools/server, có nhãn propagates / synthetic / pins-count. Caller trực tiếp giữ cùng OSM array; cloneDeps trong CITYX làm mất .owner.
- Sparse checkout ẩn đầu vào tracked của generator: materialize nguyên byte vào basewt, rồi regen BASE có diff rỗng (regen-base.diff). Regen cuối idempotent; roadmarks chỉ thêm ba dòng owner (regen-final.diff).
- Test được viết sau snapshot A2, chạy đỏ trước sửa: red-base.tap và red-base-final-proof.tap có đúng **TRSIG 41,59 signal=false**, cùng lỗi cần Lạc Long, che hình người và palette tĩnh. Không SyntaxError, timeout hay skip trong red regression.
- tests/net/trsig_signals.test.mjs tự nạp register ở câu đầu; **8/8 plain Node và 8/8 preload**, không browser, không skip. traffic_heads kiểm 83 cột × 200 thời điểm = 16.600 pole-time.
- Raycaster vào cây pole mesh thật: 29.960 tia driver cùng nhánh, hai cao mắt 1,2/1,5 m, 8–60 m bước 4 m, 0 tia tới năm mẫu mỗi hình (đầu, thân, hai chân, hông). Pedestrian 1,6 m ở mỗi pose kerb đối diện -2/0/+2 m thấy ít nhất **80%** mẫu. 6.420 pose driver / 12.840 tia vehicle trên ba aspect: đầu trên thấy ở mọi pose; 20 tia repeater bị che, không pose nào mất cả hai đầu. Cross-street walk không bị gate theo driver khác nhánh.

Lệnh A3 cuối (a3-final.tap) gồm đúng sáu file được yêu cầu: **35 test, 32 pass, 3 fail, 0 skip**. Hai fail mới là CITYX source hash/provenance vì roadmarks/roadnet đổi mà sidecar không được regenerate; fail Float32/Math.hypot 26.710436557693374 so với 26.71043655769337 trùng BASE trên Mac (cityx-base.tap: 10 pass / 1 fail). Không sửa assertion hay dữ liệu CITYX ngoài phạm vi để làm xanh.

## A4: jam CPU BASE/final

Một lượt 1 phút được đo trước: 0.8 s wall (timing.json). Sau đó 84 lượt, tối đa 4 process, cùng seed 1–3, tier 1/3, các centre và 15/30 phút đúng spec; Opera chỉ 15 phút. Mỗi lượt dùng observer không sửa và --assert; exit 1 của observer được lưu ở cell, không bị coi là pass. ROOT=basewt cho BASE. Không dùng shortcut xa; không suy mean speed từ crossTotal.

Mỗi hàng là trung bình ba seed; stuck và >150 là tổng ba seed. Stopped là phần trăm mean(stoppedByMinute)/(bike+car). CrossTotal là proxy được spec yêu cầu. Opera chỉ đánh giá D5. **9/14 hàng đạt, 5/14 không đạt**. S-class không có lỗi mới theo từng cell; S1/S2/S4 ở ba nút mới bằng 0; S2/S4 toàn cục cũng bằng 0 (new_junction_safety.json).

| Centre | Tier | Phút | Cross BASE→final | Stopped % | Stuck sum | >150 sum | Wait mean s | Wait p90 s | Gate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -5,72 | 1 | 15 | 720.667 → 1058.333 | 0 → 14.234 | 0 → 61 | 0 → 55 | 20.2 → 19.3 | 41.467 → 36.533 | stoppedShare, stuck, over150 |
| -5,72 | 1 | 30 | 1468.333 → 1973.667 | 0 → 20.796 | 0 → 68 | 0 → 63 | 18.267 → 19.2 | 35.667 → 35.7 | stoppedShare, stuck, over150 |
| -5,72 | 3 | 15 | 1170.333 → 1770.667 | 0 → 0 | 0 → 1 | 0 → 0 | 17.7 → 19.367 | 32.767 → 36.867 | PASS |
| -5,72 | 3 | 30 | 2366 → 3558.333 | 0 → 0 | 0 → 1 | 0 → 0 | 17.367 → 19.133 | 32.067 → 36.467 | PASS |
| 150,-455 | 1 | 15 | 922 → 906 | 0 → 0 | 4 → 2 | 0 → 0 | 21.333 → 20.9 | 38.9 → 38.233 | PASS |
| 150,-455 | 1 | 30 | 1814.667 → 1809.667 | 0 → 0 | 6 → 4 | 0 → 0 | 21.4 → 21.3 | 39.067 → 38.767 | PASS |
| 150,-455 | 3 | 15 | 1877.667 → 2084 | 0.497 → 0.016 | 40 → 6 | 0 → 0 | 25.3 → 24.933 | 46.3 → 47.033 | PASS |
| 150,-455 | 3 | 30 | 3810.333 → 4199 | 0.256 → 0.008 | 41 → 8 | 0 → 0 | 25 → 24.8 | 45.833 → 46.9 | PASS |
| 260,450 | 1 | 15 | 724 → 743.667 | 0 → 0 | 1 → 0 | 0 → 0 | 24.267 → 21.633 | 50.233 → 39.167 | PASS |
| 260,450 | 1 | 30 | 1453.333 → 1466.333 | 0 → 0 | 5 → 6 | 0 → 0 | 24.867 → 23.167 | 49.8 → 42.567 | PASS |
| 260,450 | 3 | 15 | 1076.667 → 1102.333 | 0 → 0 | 4 → 12 | 0 → 0 | 24.767 → 23.733 | 46.533 → 43.433 | stuck |
| 260,450 | 3 | 30 | 2152.667 → 2177.667 | 0.012 → 0.085 | 7 → 27 | 0 → 0 | 25.7 → 24.933 | 48.167 → 44.467 | stuck |
| 0,0 | 1 | 15 | 756.667 → 1261 | 0 → 0 | 0 → 1 | 0 → 0 | 13.7 → 17.2 | 28.2 → 33.433 | waitMean, waitP90 |
| 0,0 | 3 | 15 | 1234.333 → 1917 | 0 → 0.015 | 0 → 2 | 0 → 0 | 17.567 → 19.267 | 33.967 → 37.267 | PASS |

ab.json và jams/*.json chứa số gốc, source/harness hash, lỗi --assert và trạng thái từng cell. Không sửa traffic/controller/plan để chữa các miss này; TRJAM là công việc sau.

## A5: GPU và ảnh

Mọi boot đi qua gpulock; một lease bao quanh các browser tuần tự. Adapter: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Không dùng D3D11/SwiftShader cho kết luận GPU. Assets thiếu ở sparse checkout được đọc từ object Git local tại pin, lazy fetch tắt; không cài/tải asset hay deploy.

56 ảnh gốc = bảy nút × driver 25 m/pedestrian × T3/T1 × 12/21h; timefreeze=1. Từng boot có source hashes. Đã xem cả 56 panel qua bốn contact sheet, ghi từng frame và SHA ở visual_review.json.

| Tier | Giờ | Ready ms | JS errors | Contact sheet |
| --- | --- | --- | --- | --- |
| T3 | 12:00 | 8097 | 0 | contact-t3-12.png |
| T3 | 21:00 | 7808 | 0 | contact-t3-21.png |
| T1 | 12:00 | 7266 | 0 | contact-t1-12.png |
| T1 | 21:00 | 7445 | 0 | contact-t1-21.png |

Defect/gap ảnh của lượt chụp cuối: cả bốn driver frame J(357.5,-261.1) bị hàng xe đậu và tán cây che đầu mục tiêu. Onboarding hint còn ở góc trên trái. Giữ ảnh gốc; không coi bốn khung bị che là bằng chứng nhìn xuyên môi trường. Không thấy cặp vehicle đỏ+xanh cùng lúc trong phần không bị che. Node ray gate chỉ xét housing, không chứng nhận xuyên cây/nhà/xe.

Scene audit quan sát trước freezeStatic để merge không giấu quả đèn: **BASE 6 → final 0** mesh màu tín hiệu ngoài traffic_signal_*, r<0,4 m, trong 60 m nút đèn. BASE tái hiện đúng sáu quả cầu tại cặp w4Traffic. Vehicle exclusions được liệt kê trong JSON (trước freeze chưa có actor xe, danh sách rỗng).

- Signal draws: **2 → 3**, thêm duy nhất batch housing mirrored khi có cột âm.
- Housing triangles được submit theo capacity world: **7.500 → 11.644 = 1,553×**, trần 1,6×. Geometry mỗi cột 100 → 142 triangle.
- World filter giữ 75 → 82 cột render, còn net có 76 → 83; giữ chính sách filter sẵn có.
- diag full/lite: exit 0, 0 lỗi JS. Waterbfs: 5/5 bến, log và PNG giống BASE (water_compare.json). Lượt waterbfs bằng chứng cuối dùng HPW_DEBUG_DIR trong OUT; lượt đầu dùng debugDir mặc định của tool và không dọn temp chung.

scene_audit.json, draw_calls.json, gpu_gates.json, diag-*.log, water_compare.json và final-scene_audit.json lưu số chi tiết. Một lần thử GPU trước đó hết thời gian chờ lease; lượt serial cuối đầy đủ và đạt, không đoán kết quả từ lượt lỗi.

## A6: regression được chọn

Selection cuối: **721/1694, full=false** (selection-final.json; selection.json được đồng bộ với selection cuối). Không chạy full suite. Lượt --run nguyên bản theo preamble dùng base ghim và no-cache, hết giới hạn 2.400 s sau fixture /proc giữ event loop. Đã xác minh PID, ancestry từ invocation riêng và cwd trước khi dọn đúng child/test file của job; bằng chứng *ownership.json và *cleanup.json.

Lượt đầu đã thử prefix 299 file. Chạy tiếp đúng 422 file chưa hoàn tất hoặc mới được chọn qua API runTests của cùng selector, cùng grouping/register và timeout riêng; không mở rộng thành full. Lượt này cũng chạm 2.400 s trong nhóm server tuần tự (có case 68–70 s); giữ prefix 607 file và chạy lại đúng file bị ngắt server/test/nx111_social.test.js cùng suffix 114 file. Hợp của prefix và suffix là 721 file được chọn, không có file ngoài selection cuối. Hai lượt bị giới hạn được giữ nguyên trong bằng chứng; không coi các file bị ngắt là đã pass. Các test browser có sẵn được chạy headless khi selector chọn, theo quy tắc Mac; tests/gates mới vẫn chỉ Node.

```text
TEST_SELECT pass=3400 fail=22 files=422 ms=2400130 skip=8
TEST_SELECT pass=1191 fail=3 files=114 ms=1280700 skip=3
```

Replay BASE chỉ phục vụ phân loại, không dùng để bỏ qua lỗi mới. regression_comparison.json giữ từng file/title/error/actual/expected. Chỉ gắn base/env khi toàn bộ chi tiết lỗi giống sau chuẩn hóa đường dẫn, timestamp, PID/duration của envelope và tên scratch; giữ nguyên các số đo gate. Nhóm đang có: {"base/env":34,"base-passes":41,"changed-failure":5,"not-yet-replayed":0}. Các file có fail khi BASE pass hoặc có fail khác BASE:

- tests/cityx_data.test.mjs
- tests/cityx_traffic_data.test.mjs
- tests/gfx_xb2c_health_world_t1.test.mjs
- tests/gfx_xb2c_health_world_t3.test.mjs
- tests/net/e15_bridge_signal_mount.test.mjs
- tests/net/nx37_road_scope.test.mjs
- tests/net/nx79_road_scope_lifetime.test.mjs
- tests/net/traffic_cd12c_mapdata_scope.test.mjs
- tests/net/traffic_cd12c_ref42_stop.test.mjs
- tests/net/traffic_cd12r_c_ref42.test.mjs
- tests/net/traffic_cd5.test.mjs
- tests/net/traffic_cd9_ring.test.mjs
- tests/ring_a_ne.test.mjs
- tests/ring_a_sw.test.mjs
- tests/pages/nx83_release_fixture_lifetime.test.mjs
- tests/schools/sc07_integration.test.mjs

Không còn file chưa replay trong bảng so sánh.

Các gate scope E3/NX37 cũ không cho đổi tile Opera, và pin CD12Rc vẫn là 75 entry khác trong khi final có 82; không nới logic frozen tests. CITYX giữ sidecar cũ theo phạm vi, nên provenance/hash chưa xanh. Các lỗi Linux /proc, /opt/box/game-shot.mjs, input audit/fixture thiếu và numeric pin khác ARM được ghi riêng; không dùng chúng làm lý do duy nhất cho NO-GO. Hai health/cache run và hai ca Pages/NX83 cũng đỏ trên BASE nhưng chi tiết lỗi khác, nên vẫn ghi changed-failure thay vì tự gắn identical-base.

check_i18n_js --ci: exit 0 (ratchet), 9.071 strict findings / 1.005 owner file giống BASE; không có literal UI mới từ thay đổi này. ci_brand_grep: 0 hit, 77 allowed, 0 stale; content 0 hit. Không sửa tools/source_text_context.mjs, pre_c2c_content.mjs hoặc build_pages.mjs.

## A7, provides và phần còn lại

scope.json: branch mac/TRSIG, changed+untracked trong WRITE_SET, world có 0 dòng thêm, 5/5 Provides khớp. KNOWLEDGE chỉ append một mục TRSIG (2026-11-13), mọi byte trước giữ nguyên (knowledge_append.json). Detached basewt đã gỡ sau khi các replay cuối hoàn tất (basewt_cleanup.json). Incidental: **không có**; count 76→83 trong traffic_cd9_signals là dòng được WRITE_SET cho phép, có // TRSIG.

Khoảng trống ngoài phạm vi: nút hai nhánh (-43.1,-96.6) không thêm đèn. CITYX data không regenerate; cloneDeps làm mất .owner. Các ảnh bị che và gate đỏ được giữ nguyên trong bằng chứng. Không có push, deploy, release hoặc chấp thuận hình ảnh của chủ dự án.

Sai lệch feature stop: đã ghi freeze lúc 13:14 UTC; final review lúc 13:42 UTC phát hiện offset X của từng segment countdown chưa phản chiếu hết dù anchor đã phản chiếu. Sửa đúng hợp đồng này sau T+100, thêm kiểm từng segment, rồi chạy lại plain/preload A3 và toàn bộ GPU serial; nguồn ảnh cuối khớp SHA. Giữ post-freeze-correction.json, không giấu việc sửa muộn. Bộ selector lớn chạy trước sửa presentation nhỏ này; gate tập trung và ảnh chạy sau, jam chỉ phụ thuộc nguồn net/controller không đổi.

SHA256 nguồn final: traffic_signals.js 8f072bae3f8edd7af2fb3d39457ee924efa8e7bdf7bb433dca9e2bd378984373; roadnet.js c074d921ec21d8712d02e192eb6956976f49890a07eb1ff14b193520b3c236ba; roadmarks.js 19e9a83595b04d071dbdcc93efde961d34f147ffddeb51f30092daa2547984d1. Các file traffic/controller/plan readonly so BASE đều byte-identical.

STATUS: NO-GO: A3/CITYX, jam A4 and selected regression gates are not green
