# V2FIX3b — Chi phí khởi động V2 trên Pages

Bật V2 làm số request tăng **+2 ở T0** và **+28 ở T1**, với trần +60. Heap JavaScript sau GC tăng **+26.15 MiB ở T0** và **+28.03 MiB ở T1**. Mục tiêu là +28 MiB và trần là +32 MiB.

Trung vị ba boot T1 vượt mục tiêu +28 MiB đúng 0.03 MiB. Trung vị năm boot T1 cho Δ sau GC +26.15 MiB. Cả hai phép đo được giữ nguyên thứ tự lượt chạy.

Nhánh `fix/V2FIX3b`, BASE `c68bd0a2300a92e78dcdd6e5c8d076fd76af2685` của `fix/V2FIX3`. Merge local `noibo` (`d3c5d36784496212f403b83d2b726b9516199765`) ngay đầu lượt trả về `Already up to date`. Mã đo `1f64b982c7d5e3a26dec5c108d9ca871301249a1`, tài sản cố định `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. `V2_DEFAULT = false`. Toàn bộ phép đo dùng bản phát hành cục bộ và `HPW_NO_DEPLOY=1`.

## Trước và sau

Mỗi Δ là trung vị ON trừ trung vị OFF của cùng chỉ số. Các trung vị theo lớp được tính riêng nên tổng của chúng có thể lệch với Δ request. Hai hàng V2FIX3 lấy từ báo cáo vòng trước. Bốn hàng tiếp theo đo lại trên cùng Mac ở vòng này.

| Bản | Tier | Δ request | Δ JS | Δ content/v2 | Δ icon | Δ audio | Δ khác | Δ heap sau GC (MiB) | Δ heap raw (MiB) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| V2FIX3 đã báo cáo | T0 | +107 | +89 | +8 | +5 | 0 | +5 | +30.71 | +30.66 |
| V2FIX3 đã báo cáo | T1 | +109 | +89 | +8 | +5 | 0 | +7 | +31.60 | +78.44 |
| BASE đo lại | T0 | +103 | +89 | +8 | +3 | +0 | +4 | +30.46 | +30.99 |
| BASE đo lại | T1 | +106 | +89 | +8 | +3 | +0 | +6 | +31.66 | +22.63 |
| V2FIX3b | T0 | +2 | -11 | +8 | +2 | +0 | +3 | +26.15 | +31.50 |
| V2FIX3b | T1 | +28 | -11 | +8 | +3 | +0 | +28 | +28.03 | +8.96 |

Mỗi ô chính dùng ba boot độc lập, mỗi boot mở browser và context mới. Thứ tự sáu view là `cam_spawn`, `pano_001_h270`, `pano_014_h180`, `cam_high_lake`, `cam_street_low`, `game_6`. Seed 314159, viewport 640×360, thời tiết quang, giờ cố định, `server=off`, `assetsrc=pages`, service worker bị chặn, SwiftShader và thời gian ổn định 1.800 ms giống V2FIX3. Các lượt T1 thứ 4 và 5 chỉ bổ sung cho thống kê năm boot. Tổng cộng 32 boot trong hai ma trận, ngoài các phép kiểm tra hành vi.

| Bản | `__hp.tier` | V2 | Request | JS | Sau GC (MiB) | Raw (MiB) | Peak JS tới ready (MiB) | Boot / ready (ms) | Nội dung / gzip (MiB) |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| BASE | 0 | OFF | 986 | 806 | 197.45 | 399.73 | 328.40 | 18351 / 43637 | 35.86 / 19.58 |
| BASE | 0 | ON | 1089 | 895 | 227.91 | 430.73 | 322.50 | 18370 / 44988 | 42.18 / 20.18 |
| BASE | 1 | OFF | 1012 | 806 | 198.49 | 429.23 | 319.46 | 18438 / 47209 | 40.70 / 23.23 |
| BASE | 1 | ON | 1118 | 895 | 230.15 | 451.86 | 321.37 | 18514 / 49501 | 47.20 / 24.04 |
| V2FIX3b | 0 | OFF | 985 | 806 | 195.68 | 403.23 | 286.93 | 78223 / 118151 | 35.85 / 19.57 |
| V2FIX3b | 0 | ON | 987 | 795 | 221.83 | 434.73 | 291.72 | 90077 / 128684 | 42.46 / 20.49 |
| V2FIX3b | 1 | OFF | 988 | 806 | 196.62 | 449.61 | 354.60 | 73563 / 93116 | 37.94 / 21.18 |
| V2FIX3b | 1 | ON | 1016 | 795 | 224.64 | 458.57 | 318.13 | 54208 / 102150 | 47.22 / 24.04 |

`__hp.gpu` ở mọi lượt là `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. Chromium 157.0.8103.79, Node v24.22.2 và esbuild 0.28.2. Mỗi boot xác nhận `__hp.tier` và sáu view. V2 ON hoàn tất với `enabled=true, current=true`. Peak lấy từ CDP mỗi 250 ms trước ready. Mốc boot là lúc `__hp.teleport` sẵn sàng. Cột gzip cộng kích thước body nén cục bộ ở mức 6. Ma trận cuối chạy đồng thời với hồi quy trên máy Mac dùng chung. Thời gian boot và ready đều chịu ảnh hưởng của tải CPU, kể cả ở OFF.

## JavaScript và chi phí truyền

Ở cả T0 và T1, số URL JavaScript chỉ có khi ON giảm từ 101 trên BASE xuống đúng một là `js/v2/integration/boot.bundle.js`. Có 86 module ngoài được cả OFF lẫn ON tải và 4 đích ngoài không được yêu cầu trong sáu view. CDP ghi 0 request JS do bundle khởi tạo trong cả 8 boot ON của ứng viên.

Ở cả hai tier, 12 URL JS cũ chỉ xuất hiện khi OFF, nên thay đổi ròng là −11 request JavaScript. Ở T1, ba lượt OFF lấy 3, 27 và 3 tài sản horizon. Ba lượt ON cùng lấy 27. Khoản chênh 24 request tài sản thế giới ở trung vị giúp giải thích vì sao Δ tổng ở T1 lớn hơn T0.

Mỗi boot ON tải đúng một bundle và một gói JSON. Mọi boot OFF tải 0 bản của cả hai. CDP ghi tên bên khởi tạo từng request trên ứng viên. Không module nào đã gộp bị tải thêm ở URL độc lập. Các trang khác, worker và game cũ vẫn dùng cùng instance native của các module chung. Danh sách URL và initiator nằm trong `accepted/trace-analysis.json` và từng boot trong `accepted/boots/`.

esbuild gộp 202 module, so với 84 ở BASE. Bundle đổi từ 899,995 B (271,447 B gzip) thành 2,197,691 B (649,207 B gzip). Gói 183 đường dẫn giữ nguyên 5,332,009 B (1,061,554 B gzip), SHA-256 `e39908beb7123a7aafa0b79ae819dc98ecd3a84e4cb834f529d97a3d6ca1757e`. Hai bản có 4580 đường dẫn và cùng byte `_headers`.

Phân giải tĩnh các `import(new URL(...).href)`, nhánh hằng và danh mục điện thoại có hash đã kiểm. Tám caller trong bản phát hành cùng đi qua namespace của bundle. Mã giữ URL nguồn làm gốc cho JSON, CSS, sprite và worker. Các module cảng `crane_physics.js`, `pilot.js` và các phụ thuộc đều có mặt trong bundle. Mã minigame dịch vụ khởi tạo khi bắt đầu nghề. Vật lý câu cá và hàm hiện diện trong truyện dùng instance mà chế độ cũ đã tải. Trong một lượt T0 OFF, mở camera sau khi chốt số liệu chỉ lấy `photo4.js`, `apps4.css` và `icons.svg`. Tám thành phần camera hiển thị.

Pages dùng manifest chỉ lúc dựng, đóng dấu SHA-256 của nguồn, đầu vào đã biến đổi và ESM sinh ra. Bộ kiểm tra áp policy theo đường dẫn gốc cho 202 nguồn và 44 đầu vào do compiler sinh/sửa, gồm wrapper. Output vẫn qua lưới byte, brand, tài sản và tham chiếu. Đã bỏ hai ngoại lệ biển chữ dành riêng cho bundle. Phép thử âm đưa biển giả vào hai module cảng và wrapper, cả ba bị từ chối. Nhãn diagnostic hợp lệ ở module vật liệu cũng bị từ chối nếu chuyển sang wrapper (`accepted/text-check-control.json`). Nội dung liên kết tài khoản thuộc module Cúp được nạp khi mở thẻ. `accepted/build-comparison.json` ghi danh sách caller, nguồn được kiểm và chênh lệch tệp phát hành.

## Heap raw T1 qua năm boot

Raw đo bằng `performance.memory.usedJSHeapSize` sau sáu view. Chỉ số dùng cho trần +32 MiB là `Performance.getMetrics().JSHeapUsedSize` sau `HeapProfiler.collectGarbage`. Hai phép đo nhằm vào hai thời điểm và phạm vi bộ nhớ khác nhau.

| Bản | V2 | Raw từng boot (MiB) | Raw trung vị | JS trước GC trung vị | JS sau GC trung vị |
|---|---|---|---:|---:|---:|
| BASE | OFF | 429.51, 429.23, 405.84, 405.14, 405.35 | 405.84 | 207.80 | 197.34 |
| BASE | ON | 450.91, 479.18, 451.86, 462.04, 460.35 | 460.35 | 242.52 | 229.68 |
| BASE | **Δ ON−OFF** | | **+54.50** | **+34.73** | **+32.33** |
| V2FIX3b | OFF | 404.22, 532.29, 449.61, 407.64, 416.48 | 416.48 | 209.54 | 197.10 |
| V2FIX3b | ON | 475.71, 442.14, 458.57, 432.67, 445.94 | 445.94 | 237.36 | 223.25 |
| V2FIX3b | **Δ ON−OFF** | | **+29.46** | **+27.82** | **+26.15** |

Số +78.44 MiB của V2FIX3 là chênh lệch hai trung vị raw với ba boot. Trong báo cáo cũ, raw ON trải từ 457.33 đến 499.41 MiB, còn JS sau GC chỉ từ 229.03 đến 230.70 MiB. Đo lại BASE với năm boot cho thấy phần bộ nhớ sống sau GC ổn định hơn raw. Trong lượt BASE ON có raw 479.18 MiB, bộ đếm JS của CDP giảm từ 272.72 xuống 230.22 MiB sau GC, thu hồi 42.50 MiB.

Đối chiếu trực tiếp `Runtime.getHeapUsage` trên Chromium cho thấy raw xấp xỉ `usedSize + backingStorageSize`. Ở T1 OFF đối chứng của BASE, hai phần là 217.78 và 209.95 MiB, raw là 427.73 MiB. Ở mười boot T1 của V2FIX3b, sai số lớn nhất giữa raw và tổng đo ở lần gọi CDP kế tiếp là 592 B. Backing storage và thời điểm dọn các object tạm đều tác động đến raw. Vòng trước thiếu các bộ đếm thành phần nên không thể quy chính xác +78.44 MiB cho một loại object. Dữ liệu trước/sau GC từng lượt nằm trong `accepted/trace-analysis.json`.

Ngay trên T1 OFF của ứng viên, hai lượt đầu có raw 404.22 và 532.29 MiB trong khi JS sau GC là 196.62 và 196.59 MiB. Backing storage trước GC của hai lượt là 199.19 và 303.50 MiB. Cùng thời điểm, trace ghi 3 và 27 request cho tài sản horizon.

Ở năm boot V2FIX3b, backing storage trước GC có trung vị 206.94 MiB OFF và 209.79 MiB ON. Riêng JS của ON thu hồi từ 9.09 đến 16.02 MiB sau GC. Khoảng cách với trần +32 MiB của ma trận ba boot là 5.85 MiB ở T0 và 3.97 MiB ở T1.

Để giảm bộ nhớ giữ lại, renderer NPC80 dùng trực tiếp profile, record đã chuyển đổi, anchor và path đã được preflight xác nhận. Nhánh truyện cũng đọc dữ liệu từ cùng bộ nhớ đệm. Cách đọc độc lập của NPC và việc vô hiệu hóa phiên cũ vẫn được kiểm bằng test.

## Hành vi và hồi quy

Solo và online T1 khớp BASE về registry, app điện thoại, mode nhiệm vụ, lời mời origin và nội dung đã chuẩn hóa (SHA-256 `84b88acdec81d1976994a68195b1ec3796040eae3ea915dd6897cede216f4426`). Cả năm app jobs4, shop4, fleet, house và origin đều mở đúng UI. Server kiểm thử online chạy riêng ở cổng tạm. Cả BASE và ứng viên cùng ghi một `net::ERR_FAILED` tại `/v1/status` ở phép kiểm online. Checkout nguồn chạy đến ready qua các đường dẫn riêng và không có lỗi page/console. Xem `accepted/behaviour-summary.json`.

Một lượt T1 solo riêng mở Sổ truyện thật rồi bắt đầu nghề ngư dân sông. Sổ hiển thị, runner chuyển sang active và mount cả canvas lẫn khung nghề cá. Khi bắt đầu nghề trước khi hobby cũ đã nạp vật lý, DevTools ghi đúng một lượt JS theo hành động là `/js/hobby/fish_sim.js` từ bundle. Trong ma trận sáu góc nhìn, game cũ nạp module này qua `fish_mesh.js`. Lượt này không có lỗi page/console. Bằng chứng trong `accepted/first-use.json`.

- Bộ V2FIX3 về pack đạt 11/11 ở cả Node thường và `--import ./tests/net/register.mjs`. BASE đạt 8/8 ở cả hai chế độ. CLI `--check` đọc bản export và `--out` trùng byte với pack đã phát hành. Bộ kiểm nghề cá/dịch vụ, boot và pack đạt 56/56.
- Chín tệp hồi quy nêu đích danh ở V2FIX3 cùng phép kiểm Cúp bằng Chrome headless có 171 pass, 1 fail và 0 skip. Cùng một lỗi trên BASE và ứng viên ở `tests/pages/build_pages.test.mjs:263`, WEBP `assets/art/cde/D_portrait_man_ga.webp` có 10,650 B trong khi oracle mong 42,648 B. i18n JS, i18n content và brand đều trả exit 0 theo chính sách CI của repo.
- `node tools/ci/test_select.mjs --base noibo --run --no-cache --concurrency 3` chọn 742/2068 tệp, `full=false`. Cấu hình Darwin của V2FIX3 được đặt trong `selector-host/mac-kit` của job. Selector cách ly `tests/fix2fu_watchdog.test.mjs` vì fixture cần Linux `/proc`. Các test browser đã chọn chạy headless, gồm g17b và nx276. Dòng tổng thực tế là `TEST_SELECT pass=8657 fail=45 files=741 ms=2818994 skip=26`.
- So riêng với BASE `fix/V2FIX3`, selector chọn 747 tệp. Đã chạy thêm cả 8 tệp nằm ngoài selection theo `noibo`, gồm oracle manifest và font. Lượt bổ sung ghi `TEST_SELECT pass=102 fail=3 files=8 ms=12123`.
- Chạy lại riêng đạt 4 assertion từng đỏ trong lượt chính. Chi tiết gồm tên assertion và chẩn đoán cả hai lượt trong `accepted/regression-results.json`.
- Hai lượt selector ghi tổng cộng 48 fail. Trong đó có 43 assertion đã đỏ trên BASE, bốn assertion đạt khi chạy lại và một test cha NX87 đỏ do các test con. Test cha cũng đạt trong lượt chạy riêng 39/39.

| Nhóm selector | Tệp | Pass | Fail lượt chính | Skip | TODO | Hủy |
|---|---:|---:|---:|---:|---:|---:|
| root+net (register) | 145 | 1260 | 10 | 3 | 1 | 0 |
| v2 | 194 | 3115 | 17 | 3 | 0 | 0 |
| pages+wave7+mapdata | 56 | 673 | 12 | 0 | 0 | 0 |
| other | 94 | 1480 | 0 | 15 | 0 | 0 |
| server | 252 | 2129 | 6 | 4 | 0 | 0 |

Đối chứng từng assertion cho 43 lỗi kế thừa và 0 lỗi ứng viên chưa có trên BASE. Danh sách sau ghi số assertion theo tệp. `accepted/regression-results.json` giữ tên test, vị trí và chẩn đoán trên cả hai cây.

**Đỏ trên cả hai cây**

- `server/test/i1a_economy.test.js` (1)
- `server/test/i1e_internal.test.js` (1)
- `server/test/m4_settle.test.js` (1)
- `server/test/nx140_gateway_seq_fuzz.test.js` (3)
- `tests/entry1_release.test.mjs` (1)
- `tests/gfx_xb9_boot.test.mjs` (1)
- `tests/nx86_mackit_negative_fixture.test.mjs` (4)
- `tests/pages/build_pages.test.mjs` (1)
- `tests/pages/cifix112_registered_school_oracles.test.mjs` (2)
- `tests/pages/cifix116_cultural_sign_manifest.test.mjs` (6)
- `tests/pages/rgclean3b_slice.test.mjs` (1)
- `tests/pages/rgclean3d_slice.test.mjs` (1)
- `tests/pages/rgclean3dfu_oracles.test.mjs` (2)
- `tests/shuttle/a_manifest.test.mjs` (1)
- `tests/v2/g5b_integration.test.mjs` (1)
- `tests/v2/i1e_activation.test.mjs` (1)
- `tests/v2/nx07_migration_scope.test.mjs` (2)
- `tests/v2/nx154_front_catalog.test.mjs` (1)
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs` (4)
- `tests/v2/nx76_phone_fixture_ownership.test.mjs` (8)

**Đỏ riêng BASE trong các phép đối chứng**

- `tests/pages/cifix127_entry_manifest.test.mjs` (6)
- `tests/rel2fix1_regression.test.mjs` (2)

I1e gặp cùng lỗi Darwin thiếu `/proc`. NX76 gặp cùng lỗi khởi động fixture NX08 qua `/opt/box/game-shot.mjs`, với timestamp và thư mục tạm riêng cho mỗi cây. Trong lượt selector, fixture I1e để lại hai tiến trình con sau teardown. Bản ghi `accepted/owned-fixture-accepted.json` xác nhận ancestry và cwd của từng PID trước khi thu hồi. NX83 báo `kill EPERM` ở lượt đồng thời. Assertion ngắt tiến trình đạt 1/1 khi chạy lại trên ứng viên, toàn tệp BASE đạt 4/4. Ba assertion NX87 có timeout một giây khi truy vấn tiến trình. Toàn tệp chạy riêng đạt 39/39 ở cả BASE và ứng viên.

## Test oracles updated

Chỉ bổ sung assertion cho dữ liệu NPC dùng chung, danh tính namespace, URL và camera OFF. Các oracle hiện có giữ nguyên. Không có thay đổi census/registry ngoài phạm vi.

Bằng chứng và các lệnh đo nằm trong `/Users/macstudio/hp-world-work/jobs-out/V2FIX3b`. Dữ liệu của mã đã đo ở thư mục `accepted/`. `matrix-summary.json` lưu các median, từng hiệu ghép cặp, GPU, tier và sáu view cho từng boot.

STATUS: GO
