# V2FIX3 — chi phí khởi động V2 trên bản Pages

**NO-GO.** Khi bật V2, T0 phát sinh thêm 107 yêu cầu và T1 thêm 109, vượt trần +60. Heap sau GC tăng 30.71 MiB ở T0 và 31.60 MiB ở T1, với trần +32 MiB. Qua ports, mỗi lượt ON chỉ tải một gói. JavaScript chiếm +89 yêu cầu ở T0 và +89 ở T1.

BASE `d7b95872731d5a707c934771149fa48fb1092d7b` trên nhánh `fix/V2FIX3` gồm báo cáo của lần chạy trước. `noibo` lúc dispatch là `d3c5d36784496212f403b83d2b726b9516199765`. Commit mã đã đo là `7d02c9dc7467c09f9b9688f34a92103ee1c32e54`, `ASSETS_SHA=9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. Mac arm64, Node v24.22.2, esbuild 0.28.2, Chromium 157.0.8103.79. A0 đạt 12 REQUIRES và 1 REQUIRES_NOT trên blob của BASE.

## Bản dựng và phép thử đỏ

Preflight đơn lẻ đọc 175 tệp trên BASE. Chạy thêm `prepareI1JobTables` đưa tập ghi nhận lên 183 đường dẫn, khớp tập fetch thật qua ports. Gói nội dung có 5,332,009 B (1,061,554 B gzip). Bundle có 899,995 B (271,447 B gzip). esbuild gộp 84 mô-đun, giữ 84 đích ngoài tại URL gốc, kể cả URL động còn do trình duyệt phân giải. Hai tập không có phần tử chung và mọi URL ngoài đều tồn tại.

Mỗi phiên giữ promise của giá trị đã đóng băng. `response()` tuần tự hóa khi được gọi. Lỗi HTTP/parse của gói cảnh báo một lần, đường dẫn thiếu đi qua lượt đọc riêng. Các kiểm tra bảng, NPC và truyện vẫn chạy. Hai mô-đun vật lý cảng và phụ thuộc của chúng giữ URL gốc để bộ kiểm tra chữ của Pages phân tích được từng nguồn. Hai nhãn UI/diagnostic trong manifest được giới hạn ở đường dẫn bundle.

Khi chạy API trực tiếp từ Git, danh sách entry lấy từ manifest của commit, gồm cả trang con như `cam-nang/index.html`. Test dùng một trang con chia sẻ mô-đun với boot, một trang ngoài manifest và hai tệp bị sửa trong checkout. Bản cũ gộp nhầm mô-đun dùng chung. `nested-page-red.tap` ghi lỗi này. Sau sửa, pack và bundle trùng byte với ứng viên trước đó theo `final-build-hashes.json`. Bảng dưới dùng lượt đo mới trên commit mã cuối.

Đã đối chiếu đường dẫn, kích thước và nội dung của 4577 tệp BASE với 4580 tệp của ứng viên. Bản dựng thêm bộ đọc, gói JSON và bundle. Các tệp cũ đổi là `js/v2/integration/ports.js`, `js/v2/registry.js`, `version.json`. `_headers` giống nhau. Cả hai bản dựng chạy `releaseText`, `checkContent`, `checkRefs` và kiểm tra header. `output-check.json` ghi SHA-256 của ba tệp mới, hai mô-đun được viết lại và `_headers`.

Test đỏ báo `V2FIX3 preflight fetched 175 files`, 8 assertion đỏ, 0 skip. Cùng test trên ứng viên đạt 8/8 cả lệnh có register lẫn lệnh Node thường. Đối chiếu SHA chuẩn hóa gồm preflight, bảng nghề và nội dung lấy qua accessor prose. Hai lệnh CLI `--check` và `--out` cũng đạt, byte của `--out` trùng tệp phát hành.

## T0 và T1

Mỗi ô là trung vị ba boot độc lập trên máy phục vụ loopback. Hai nhánh dùng cùng sáu góc nhìn của V2DEFb sau khi V2 ready, seed 314159, 640×360, SwiftShader, tài sản từ bản Pages, `server=off`. Mỗi lượt ghi `__hp.tier` và `__hp.gpu`. Đo heap raw bằng `performance.memory` trước GC, heap GC bằng `Performance.getMetrics/JSHeapUsedSize` sau `HeapProfiler.collectGarbage`. Peak lấy mẫu mỗi 250 ms từ điều hướng đến ready. Boot ms lấy tại cùng mốc `__hp.teleport` của V2DEFb. Gzip là kích thước mô phỏng khi nén từng phản hồi local ở mức 6.

| Bản | __hp.tier | __hp.gpu | V2 | Request | GC MiB | Raw MiB | Peak MiB | Boot ms | Ready ms | Body raw / gzip MiB |
| --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BASE | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | OFF | 985 | 197.54 | 401.59 | 318.64 | 16546 | 39746 | 35.85 / 19.57 |
| BASE | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | ON | 1355 | 228.29 | 436.97 | 343.40 | 16174 | 40801 | 45.23 / 20.82 |
| AFTER | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | OFF | 985 | 197.56 | 406.18 | 307.76 | 17142 | 41618 | 35.85 / 19.57 |
| AFTER | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | ON | 1092 | 228.28 | 436.84 | 304.37 | 16927 | 42471 | 42.32 / 20.20 |
| BASE | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | OFF | 988 | 198.48 | 423.13 | 314.19 | 16244 | 40667 | 37.94 / 21.18 |
| BASE | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | ON | 1358 | 230.18 | 448.52 | 319.16 | 16343 | 41917 | 47.32 / 22.42 |
| AFTER | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | OFF | 987 | 198.27 | 402.06 | 325.56 | 16867 | 42853 | 37.25 / 20.68 |
| AFTER | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | ON | 1096 | 229.87 | 480.50 | 310.20 | 16665 | 42934 | 44.73 / 22.13 |

| Bản | Tier | Δ tổng | Δ JS | Δ content/v2 | Δ icon | Δ audio | Δ khác | Δ GC / raw MiB | Δ body raw / gzip MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BASE | T0 | +370 | +171 | +189 | +4 | +0 | +6 | 30.75 / 35.37 | 9.38 / 1.25 |
| AFTER | T0 | +107 | +89 | +8 | +5 | +0 | +5 | 30.71 / 30.66 | 6.46 / 0.63 |
| BASE | T1 | +370 | +171 | +189 | +4 | +0 | +6 | 31.70 / 25.39 | 9.38 / 1.25 |
| AFTER | T1 | +109 | +89 | +8 | +5 | +0 | +7 | 31.60 / 78.44 | 7.48 / 1.45 |

Mỗi Δ lấy trung vị ON trừ trung vị OFF cho riêng chỉ số đó. Tổng các trung vị theo lớp có thể lệch với Δ tổng. Nếu ghép theo thứ tự lượt chạy rồi lấy trung vị ba hiệu, T0 là +109 yêu cầu và T1 là +108. Heap sau GC theo cách ghép cặp là +30.71 MiB ở T0 và +31.60 MiB ở T1. Các hiệu từng cặp nằm trong `gates.json`.

| Gate | T0 | T1 |
| --- | --- | --- |
| Δ request ≤ 60 | **FAIL** | **FAIL** |
| Δ heap GC ≤ 32 MiB | PASS | PASS |
| Peak ON ≤ 105% BASE ON | PASS | PASS |
| Boot ON ≤ 110% BASE ON | PASS | PASS |
| Fetch qua ports ≤ 2 | PASS | PASS |
| Fetch trực tiếp, cùng URL và initiator | PASS | PASS |
| OFF trùng BASE theo lượt | PASS | **FAIL** |
| 0 lỗi page/console mới | PASS | PASS |
| 0 URL nguồn EXCLUSIVE | PASS | PASS |
| V2 ready/current | PASS | PASS |

Trong đồ thị BASE, 64 URL JS xuất hiện thêm ở ON cũng có đường từ `index.html` không đi qua boot. Ví dụ, `main.js → npcs.js → npc80/index.js → v2/solo/index.js` và `main.js → phone/apps.js → phone/jobs4.js → jobs4/index.js → jobs4/runner.js`. Các caller NPC, điện thoại, nghề và sổ tay phải dùng chung instance. Đích chi tiết và đường dẫn đầy đủ ở `graph-reasons.json`. Danh sách URL còn tải khi bật V2 nằm ở `gates.json` theo từng tier.

Mỗi tier có 101 URL JS xuất hiện trong ít nhất một lượt ON và vắng trong cả ba lượt OFF. Trong đó có 35 URL ở `js/shared/v2/`, 22 ở `js/v2/solo/`, 9 ở `js/jobs4/` và 7 ở `js/npc80/`. Con số +89 trong bảng là chênh lệch tổng yêu cầu JS theo trung vị, có tính cả các yêu cầu riêng của OFF.

OFF T1 khác 25 URL khi so từng cặp lượt ở `/assets_lite/horizon/*`, `/assets_lite/npc4_P7_l2_f0.glb`. Số URL thêm/thiếu lần lượt là 0/1, 0/0, 24/0. `gates.json` ghi nguyên tập và độ dao động giữa các lượt BASE.

Trong snapshot T0 của BASE, cây con giữ qua nhãn `files → Map` tăng 15.13 MiB và qua `raw → string` tăng 3.73 MiB. `a1_attr.json` có 15 nhóm đầu, đường dẫn request theo lớp và heap từng lượt. Thống kê lấy cây con lớn nhất theo nhãn dominator trên cạnh mạnh, nên các hàng có thể lồng nhau. Lượt chụp T0 ON đầu vượt giới hạn chuỗi của Node khi đọc snapshot. Lượt chụp lại đã dùng bộ đọc theo dòng.

## Fetch trực tiếp ngoài ports

CDP ghi nhận 20 URL JSON trực tiếp trong lượt ON. Bảng ghi caller thực tế trên BASE T0 và AFTER T0 theo dòng và cột trong mã phát hành. `initiators.json` ghi cả T1. Đây là các lượt đọc ngoài ports cần chuyển đến chủ sở hữu tương ứng. Một số URL cũng xuất hiện trong OFF.

| Đường dẫn được yêu cầu | BASE | AFTER |
| --- | --- | --- |
| `/content/v2/events.json` | `/js/v2/street_events.js:1:342` | `/js/v2/street_events.js:1:342` |
| `/content/v2/jobs_service.json` | `/js/shared/v2/jobs/service/fishing.js:1:487` | `/js/shared/v2/jobs/service/fishing.js:1:487` |
| `/content/v2/npc_index.json` | `/js/world_labels.js:1:267` | `/js/world_labels.js:1:267` |
| `/content/v2/objects.json` | `/js/v2/world_objects.js:1:397` | `/js/v2/world_objects.js:1:397` |
| `/content/v2/places.json` | `/js/phone/rep.js:1:587` | `/js/phone/rep.js:1:587` |
| `/content/v2/transit.json` | `/js/v2/world_meshes.js:1:199` | `/js/v2/world_meshes.js:1:199` |
| `/content/v2/transit_geo.json` | `/js/v2/vehicle_kit_transit.js:1:184` | `/js/v2/vehicle_kit_transit.js:1:184` |
| `/content/v2/ui/cell_labels.json` | `/js/cellsink.js:1:701` | `/js/cellsink.js:1:701` |
| `/content/v2/ui/gear_kiosk.json` | `/js/lm/gear_kiosk.js:1:45` | `/js/lm/gear_kiosk.js:1:45` |
| `/content/v2/ui/general_compound_labels.json` | `/js/lm/general_compound.js:1:81` | `/js/lm/general_compound.js:1:81` |
| `/content/v2/ui/interior_labels.json` | `/js/interior/special/kit.js:1:92` | `/js/interior/special/kit.js:1:92` |
| `/content/v2/ui/landmark_labels.json` | `/js/cellsink.js:1:782` | `/js/cellsink.js:1:782` |
| `/content/v2/ui/nametags.json` | `/js/life2.js:1:1305` | `/js/life2.js:1:1305` |
| `/content/v2/ui/npc_labels.json` | `/js/npcs.js:1:30` | `/js/npcs.js:1:30` |
| `/content/v2/ui/opera_banners.json` | `/js/opera_banners.js:1:395` | `/js/opera_banners.js:1:395` |
| `/content/v2/ui/places.json` | `/js/interior/place_text.js:1:19` | `/js/interior/place_text.js:1:19` |
| `/content/v2/ui/post_office_labels.json` | `/js/lm/buudien.js:1:179` | `/js/lm/buudien.js:1:179` |
| `/content/v2/ui/shop_sign_words.json` | `/js/shopsign_atlas.js:1:68` | `/js/shopsign_atlas.js:1:68` |
| `/content/v2/ui/world_labels.json` | `/js/world_labels.js:1:32` | `/js/world_labels.js:1:32` |
| `/content/v2/world_copy.json` | `/js/v2/street_events.js:1:269` | `/js/v2/street_events.js:1:269` |

## Hành vi và hồi quy

T1 đạt đối chiếu solo và online với hai tiến trình `startI1Internal` trên cổng tạm. Hash nội dung chuẩn hóa lấy từ game context qua `__hp.hooks.on('frame')` là `84b88acdec81d1976994a68195b1ec3796040eae3ea915dd6897cede216f4426`. Trạng thái cờ, danh sách feature/app, mode UI nhiệm vụ và việc mời chọn origin trùng BASE trong từng chế độ. Năm app jobs4, shop4, fleet, house và origin đều mount đúng app, không có ErrorChip. Online BASE và AFTER cùng ghi một `net::ERR_FAILED` ở `/v1/status`. Chi tiết lỗi, readiness và danh sách đầy đủ nằm trong `a4_behaviour.json`. Checkout thường tải 183 đường dẫn riêng qua ports, 0 lỗi page/console.

Hồi quy nêu đích danh trong A5 có 75 pass, 1 fail, 0 skip. Lỗi kế thừa tại `tests/pages/build_pages.test.mjs:263` cùng so sánh byte ảnh WEBP `assets/art/cde/D_portrait_man_ga.webp`, thực tế 10650, oracle 42648. Đối chứng trên worktree BASE tách riêng cho cùng kết quả. Hai kiểm tra i18n và brand đều thoát 0.

Selector chọn 715/2068 tệp, `full=false`. Lệnh selector chính dừng với exit 124 trước khi in dòng tổng. Log tuần tự xác nhận 129 tệp server đã chạy xong trước tệp tại mốc timeout. Lượt bổ sung chạy 122 tệp được chọn để hoàn tất phạm vi và kiểm lại các lỗi. Dòng thật của lượt đó là `TEST_SELECT pass=1239 fail=4 files=122 ms=1271197 skip=3`.

Bốn nhóm đã kết thúc gồm 463 tệp. Nhóm server có 251 tệp. Hai tập 129 và 122 tệp phủ đúng toàn bộ nhóm này. Selector Darwin tự cách ly một watchdog đọc /proc. Các lượt trên đã chạy đủ 714 tệp còn lại.

Chrome headless chạy thành công phép thử DOM 390/1280 px ở `tests/v2/g17b_cups_tab_dom.test.mjs` và HUD ở `tests/v2/nx276_needs_d2_glyphs.test.mjs`. `regression-results.json` phân loại từng assertion theo tên test và chẩn đoán trên ứng viên và BASE, sau khi chuẩn hóa tiền tố đường dẫn worktree và thư mục tạm.

Các nhóm có dòng tổng trong lệnh chính gồm root+net (register) (1270 pass, 7 fail, 0 huỷ, 3 skip), v2 (2914 pass, 16 fail, 0 huỷ, 2 skip), pages+wave7+mapdata (671 pass, 20 fail, 0 huỷ, 0 skip), other (1213 pass, 1 fail, 0 huỷ, 15 skip).

- Trùng lỗi BASE — `server/test/i1a_economy.test.js`, `server/test/m4_settle.test.js`, `server/test/nx140_gateway_seq_fuzz.test.js`, `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/pages/build_pages.test.mjs`, `tests/v2/i1e_activation.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`.
- Cùng test đỏ, chẩn đoán khác BASE — `server/test/i1e_internal.test.js`, `tests/v2/nx76_phone_fixture_ownership.test.mjs`.
- Đỏ riêng ứng viên — `tests/entry1_release.test.mjs`, `tests/pages/cifix112_registered_school_oracles.test.mjs`, `tests/pages/cifix116_cultural_sign_manifest.test.mjs`, `tests/pages/cifix127_entry_manifest.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs`, `tests/pages/rgclean3b_slice.test.mjs`, `tests/pages/rgclean3d_slice.test.mjs`, `tests/pages/rgclean3dfu_oracles.test.mjs`, `tests/rel2fix1_regression.test.mjs`, `tests/shuttle/a_manifest.test.mjs`, `tests/v2/nx154_front_catalog.test.mjs`.

Các lỗi riêng ở Pages gồm oracle băm nguyên tệp dựng và oracle khóa `signTextAllowed`. Phép thử NX83 về ngắt tiến trình ghi `kill EPERM` ở ứng viên và đạt khi chạy lại trên BASE. Hai chẩn đoán khác BASE giữ phân loại riêng. I1e khác PID trong đường dẫn `/proc/self/task/`, còn NX76 khác dấu thời gian trong thông báo lỗi khởi động.

## Test oracles updated

Không sửa oracle ngoài WRITE_SET. `tests/v2/nx154_front_catalog.test.mjs:220` so nguyên byte với tệp nguồn, gồm khoảng trắng. TASK 2 yêu cầu `response()` trả `JSON.stringify(value)`. Hành vi này được kiểm trực tiếp trong `v2fix3_pack.test.mjs`. Các pin của Pages trên byte mã dựng và policy manifest được đối chiếu riêng với BASE.

## V2FIX3 (2026-11-21)

Phải tính cả cạnh import động của các entry ngoài boot và đo request thực sau khi bật V2. Gói nội dung loại được 182 lượt đi qua ports. Phần còn lại là các mô-đun dùng chung, import JSON trực tiếp và tài sản khi đổi góc nhìn. Nhóm iPhone là T1 theo device.js. Phép đo trên iPhone thật thuộc chủ dự án.

Tất cả bằng chứng nằm trong `/Users/macstudio/hp-world-work/jobs-out/V2FIX3`. Bản dựng chỉ ở thư mục chứng cứ. Git lưu mã, test, manifest và báo cáo. `self_review.md` đối chiếu từng mục TASK và A0–A6.

STATUS: NO-GO: T0 +107, T1 +109 request (trần +60), còn mô-đun JS, content/v2, icon và tài sản thế giới
