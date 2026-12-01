# G13STORY1c · Sổ truyện, kho quán và chi phí khởi động V2

Nhánh `fix/G13STORY1c`. Mã đo chi phí khởi động là `a5782b4ce`, với hai cha `2eeeb16c8` (G13STORY1b, BASE của selector) và `008ea09bc` (noibo có V2FIX3b và G8KHO1c). Trên Mac, mốc noibo này có tên `mig2/noibo`. Ref `noibo` ngắn trỏ tới tổ tiên `d3c5d3678`. `V2_DEFAULT=false`, URL trống chạy chế độ cũ và `?v2=1` bật V2.

## Hai chỗ giao nhau

Sổ truyện là một module ESM riêng của bản phát hành. Cả `openBook` và `openStory` trong `js/dot3q.js` nạp module này theo thao tác của người chơi. `tools/v2/i1_pack.mjs` giữ Sổ truyện ngoài danh sách entry của bundle. Trình duyệt phân giải các import JSON của Sổ khi mở module. Sổ vẫn dùng `await import('../shared/story3.js')` và đăng ký bảng chữ qua `contentTable`.

Khi phát lại giao dịch Quán, solo kiểm nội dung lệnh và hồ sơ ký `helper_npcs`. Biên nhận hợp đồng trả lại danh sách phụ việc đã ghi cho hồ sơ ký. Lệnh dùng chung hiển thị người phụ việc của hồ sơ đang xem. Sau đó, mỗi quán trong ảnh chụp cũ thiếu `ingredients` được khôi phục qua `shopPlaceView`. Phép thử Ch5 bao phủ cả hai loại biên nhận cũ, kể cả kiểm biên nhận gốc sau khi đọc lại.

## Kiểm thử chức năng

| Bộ kiểm | Node thường | Có `--import ./tests/net/register.mjs` |
|---|---:|---:|
| Ma trận Ch1–Ch6, solo và online | 41/41 | 41/41 |
| G8KHO1, gồm kho solo và HTTP cùng các bộ G8 liền kề | 37/37 | 37/37 |
| V2FIX3 pack | 11/11 | 11/11 |

Mỗi lượt ma trận chương ghi 23 biên nhận online và 27 biên nhận solo. Ch3 và Ch4 kiểm cổng mở với tiến trình đã lưu. Hai bộ cài riêng trong worktree dùng Node v24.22.2, esbuild 0.28.2 và Playwright Core 1.48.2. CLI `i1_pack.mjs --check` đọc được bản dựng. Gói sinh lại qua `--out` trùng byte với bản dựng. Cả hai bản cùng có 184 đường dẫn trong pack. [Kết quả và mã băm TAP](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/focused-gates.json) · [So sánh pack và bundle](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/release-comparison.json)

Hai phiên Chrome T1 riêng đều ghi 0 request tới module Sổ, bảng lời mở khóa và 12 tệp chương trước khi mở Sổ. Trong mỗi phiên, lần mở đầu tải đúng 14 tài nguyên này và hiển thị đủ Ch1–Ch6. Lần mở lại hiển thị cùng sáu chương và phát sinh 0 request tới 14 đường dẫn. Cả trang và console đều sạch lỗi. [Trace phiên thứ nhất](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/book-first-use-early.json) · [Trace phiên thứ hai](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/book-first-use.json)

## Chi phí khởi động

Đo bản dựng Pages cục bộ của từng commit, cùng bộ tài sản `9073cf7f5` và `HPW_NO_DEPLOY=1`. Mỗi ô chính là trung vị của ba lần mở Chrome mới, context mới. Δ lấy trung vị ON trừ trung vị OFF trước khi làm tròn. Heap dùng `JSHeapUsedSize` qua CDP sau `HeapProfiler.collectGarbage`. Trần là +60 request và +32 MiB sau GC, mục tiêu +28 MiB.

| Bản đo | Tier | Request OFF | Request ON | Δ request | Heap OFF (MiB) | Heap ON (MiB) | Δ heap (MiB) |
|---|---|---:|---:|---:|---:|---:|---:|
| Trước · noibo `008ea09bc` | T0 | 985 | 991 | **+6** | 197.45 | 222.67 | **+25.21** |
| Trước · noibo `008ea09bc` | T1 | 1012 | 1018 | **+6** | 198.66 | 224.55 | **+25.89** |
| Sau · G13STORY1c `a5782b4ce` | T0 | 987 | 997 | **+10** | 197.47 | 222.68 | **+25.21** |
| Sau · G13STORY1c `a5782b4ce` | T1 | 1014 | 1025 | **+11** | 198.58 | 224.76 | **+26.18** |

T1 cũng có hai lần mở bổ sung cho mỗi cấu hình. Qua năm lần, Δ trên noibo là +7 request và +26.02 MiB. Bản gộp là **+11 request và +26.10 MiB**. Xét từng cặp ON/OFF cùng số thứ tự của bản gộp, mức cao nhất là +14 request và +26.49 MiB. Vòng V2FIX3b trước đây ghi +2/+28 request và +26.15/+28.03 MiB theo T0/T1. [Báo cáo V2FIX3b](../V2FIX3b/V2FIX3b_REPORT.md)

Đã chạy 32 phiên đo trên Chrome 157.0.8103.79 headless với SwiftShader, viewport 640×360, seed 314159, thời tiết quang, giờ khóa, `server=off`, `assetsrc=pages`, service worker bị chặn và 1.800 ms ổn định mỗi góc. Sáu góc lần lượt là `cam_spawn`, `pano_001_h270`, `pano_014_h180`, `cam_high_lake`, `cam_street_low`, `game_6`. Mỗi phiên xác nhận tier và trạng thái V2. Tất cả phiên ON tải đúng một bundle và một pack, các phiên OFF tải 0. Cả 32 phiên ghi 0 request riêng cho module Sổ, bảng lời mở khóa và 12 tệp chương. [Số đo từng phiên và trung vị](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/matrix-summary.json) · [Đối chiếu ngưỡng](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/boot-verdict.json)

So với noibo đo cùng phương pháp, chênh lệch ON−OFF tăng thêm 4 request ở T0 và 5 ở T1. Hai URL JavaScript chỉ xuất hiện khi bật V2 là bundle và `npc_targets.js`, dùng chung cho xuất thân solo và Sổ. `js/v2/solo/world.js` dùng `zones_ext.json` để tính quyền vào vùng. Trace cho thấy `convert.js` nạp `chapter_facts.js`, còn `quest3_solo.js` nạp `story3.js` cho lối chơi cũ. Dữ liệu NPC, món ăn, công thức, địa điểm và `ui_text.js` đều đã có bên dùng lúc boot V2 trên noibo. [Nguồn request trong 32 phiên](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/book-shared-imports.json) · [Trace T1 ON](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/boots/measured_T1_on_1.json)

Bản dựng lại từ `a3848bb6d` sau các sửa đổi ở test có cùng 4.584 đường dẫn và kích thước. Bundle, pack, các module `dot3q`, Sổ truyện, Quán solo, cờ V2 cùng `_headers` trùng byte với bản đã đo. [SHA-256 đối chiếu](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/reviewed-release.json)

## Hồi quy

Lượt cuối trên `a3848bb6d` dùng `node tools/ci/test_select.mjs --base 2eeeb16c8 --run --no-cache --concurrency 4 --test-timeout 300000`. Selector chọn 942/2.077 tệp theo G13STORY1b và 951/2.077 theo noibo hiện tại. Đã chạy thêm 58 tệp chỉ có trong lựa chọn theo noibo. Hai lựa chọn đều có `full=false`. Quy tắc Darwin của V2FIX3b cách ly một tệp watchdog đòi Linux `/proc`. Tổng cộng đã chạy 999 tệp riêng biệt. [Lựa chọn theo BASE](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/selection-oracles-base.json) · [Lựa chọn theo noibo](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/selection-oracles-noibo.json)

| Lượt cuối | Tệp đã chạy | Đạt | Lỗi thô | Bỏ qua |
|---|---:|---:|---:|---:|
| So với G13STORY1b | 941 | 10.874 | 19 | 31 |
| Bổ sung theo noibo | 58 | 455 | 3 | 1 |
| Tổng | **999** | **11.329** | **22** | **32** |

**Có 0 lỗi hồi quy mới so với BASE.** Trong 22 phép kiểm đỏ, 21 phép tái hiện cùng tên bài và cùng vị trí lỗi trên `2eeeb16c8`. Phép còn lại là NX83 ở `tests/pages/nx83_release_fixture_lifetime.test.mjs:75`, gặp `kill EPERM` trong lượt đồng thời. Chạy lại nguyên tệp đạt 4/4 trên bản gộp và 4/4 trên BASE. [Selector chính](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/selector-final.log) · [58 tệp bổ sung](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/selector-extra.log) · [Đối chiếu 22 trường hợp](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/selector-comparison.json) · [Tổng hợp đã kiểm](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/selector-verdict.json)

Các bài trình duyệt dùng Chrome headless với cổng động. Pipe NX08 dùng `game-shot.mjs` của repo và ánh xạ đường dẫn Chromium của Linux sang Chrome trên Mac. Riêng hai timer vô hạn của fixture I1e tự thoát sau 45 giây, sau hạn kiểm 20 giây của bài. Cùng cấu hình này được dùng cho ứng viên và đối chứng BASE. [Cấu hình Darwin của lượt chạy](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/host/darwin-fixtures.cjs)

Hai bài trình duyệt kiểm cache thế giới đều đỏ trên BASE và bản gộp. Ở T1, cả hai ghi 32 phản hồi HTTP lỗi. Ở T3, cả hai ghi 36. Cả tám đường dẫn tài nguyên của mỗi tier đều thiếu trên đĩa ở hai checkout. Mọi pha trình duyệt hoàn tất và cả hai phía ghi 0 lỗi JavaScript trên trang. [Đối chiếu từng đường dẫn](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/selector-browser-comparison.json)

Trong kiểm riêng NX140, kịch bản có seed vượt trần RSS 1 GiB ở cả hai checkout. Đỉnh hệ điều hành đo trên BASE là 1.083.015.168 byte và trên bản gộp là 1.074.823.168 byte. Ba phép kiểm của tệp cho cùng kết quả trên hai phía. [Đối chứng tài nguyên của gateway](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/nx140-comparison.json)

## Test oracles updated

| Tệp và dòng | Trước | Sau và căn cứ |
|---|---|---|
| `tests/pages/rgclean3b_slice.test.mjs:358` | SHA-256 của `tools/build_pages.mjs` là `8ddb4c53adcbaacf5a5af04f53756147697f080ddb2809f78c2cc776254fe43f` | Ghim chính xác `52e02d02aaea91b47efc5514238b18f1e0e9b99c3464a800dcc87a722af858a2`. G13STORY1c yêu cầu giữ bộ dựng và kiểm tra bundle của V2FIX3b. SHA mới là của cả commit V2FIX3b đã duyệt và noibo `008ea09bc`. |
| `tests/pages/rgclean3d_slice.test.mjs:268` | Cùng SHA-256 cũ `8ddb4c53…fe43f` | Cùng SHA-256 mới `52e02d02…858a2` theo yêu cầu trên. Đối chứng tiếp tục kiểm từng byte của bộ dựng. |
| `tests/v2/nx154_front_catalog.test.mjs:220` | So văn bản HTTP với JSON nguồn có thụt dòng. | So chính xác với `JSON.stringify(JSON.parse(read(OVERLAY)))`. V2FIX3 §2 trả chuỗi JSON từ giá trị đã đóng băng để giải phóng bản văn nguồn. NX154 vẫn kiểm cache, số lần tải, tính bất biến và dữ liệu của 120 mặt tiền. [Quyết định V2FIX3](/Users/macstudio/hp-world-work/macq/wt/_hostq/G13STORY1c/docs/V2FIX3_REPORT.md) |

Chú thích tại `tests/pages/rgclean3b_slice.test.mjs:357` và `tests/pages/rgclean3d_slice.test.mjs:267` trước đây dẫn ENTRY1 §1. Hai dòng nay ghi rõ bản dựng được duyệt gồm ENTRY1 và V2FIX3b tại `008ea09bc`.

Các phép thử đột biến của ENTRY1OR, RGCLEAN3 và CIFIX đạt 47/47 sau khi cập nhật hai mã băm. Hai tệp được selector chọn thêm, gồm cả kiểm manifest cầu đá, đều đạt. Phép thử Ch5 ở `tests/v2/g13story1_chapters.test.mjs:516` bổ sung tình huống phát lại hai loại biên nhận cũ trên hồ sơ riêng. [Kết quả kiểm đột biến](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/pin-mutations.log) · [Kiểm lại NX154](/Users/macstudio/hp-world-work/jobs-out/G13STORY1c/triage/head/tests__v2__nx154_front_catalog.test.mjs.log)

STATUS: GO
