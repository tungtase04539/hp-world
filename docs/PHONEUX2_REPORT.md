# PHONEUX2 — Điện thoại trong phố trên màn cảm ứng

Ở màn dọc, điện thoại mở từ đáy và có hai nấc. Khi mở nửa màn hình, người chơi vẫn thấy nhân vật và đi được bằng cần điều khiển.
Bốn thẻ Bản đồ, Nhiệm vụ, Liên lạc và Thêm nằm ở đáy màn dọc. Khi xoay ngang, các thẻ nằm trên bảng bên phải, phố vẫn chạy bên trái.
Phím M mở Bản đồ. Bấm thông báo Tin nhắn mở đúng ứng dụng trong thẻ Liên lạc.
Người chơi có thể quay lại bằng nút Lùi, Esc hoặc cử chỉ. Nút × đóng điện thoại ngay.
HTML ở màn chính và Bản đồ trên PC khớp từng byte với bản gốc.
Chrome vào được phố ở cả bốn kích thước và ghi nhận 0 lỗi trang.
**Chưa thể đánh dấu phát hành.** Các bài kiểm tra điện thoại đạt. Sáu phép thử hồi quy vẫn lỗi trên cả bản đối chiếu sạch. Khi mở điện thoại, 5 trong 8 giá trị FPS trung vị đo được thấp hơn bản đối chiếu.

## Bản đối chiếu

Lượt ngày 21/11 bắt đầu tại `9b1fc090704a54cf7bad17f752213ee5efede33b` và kiểm tra gói `68c823b925589717fbf48d53ce5f27ae49850e02`. Giao diện vào `hotfix/rel2-live` ở commit `e1df8c5b1`. Ngày 23/11, nhánh `fix/PHONEUX2c` tiến thẳng tới bản đối chiếu hiện hành `e575d408f2437135ca8c08ccea98d34ef5f4a406`. Cả hai nhánh cùng có mã điện thoại đã duyệt.

Các đường dẫn minh chứng bên dưới tính từ `jobs-out/PHONEUX2/`. Gói cuối ở `E/dist/` có SHA ghi trong `E/dist/version.json`. Nhật ký đóng gói bằng `--dry-run` ở `continuation/final-package.log`. Bản đối chiếu ngày 23/11 ở `continuation/E/dist/`. Gói ngày 21/11 được lưu ở `continuation/package-21nov/dist/`. Mẫu bấm đã duyệt ở `jobs-out/PHONEUX1/phone_preview.html`. Các phép đo dùng nhân vật trong phố chơi đơn trên cổng loopback.

| Khung nhìn | Khi mở | Camera và điều khiển |
| --- | --- | --- |
| 390 × 844 | Nửa cao 422 px, đầy cao 797 px dưới vùng an toàn 47 px | Camera lệch dọc 211 px, joystick cách bảng 20 px |
| 360 × 780 | Nửa cao 390 px, đầy cao 780 px | Camera lệch dọc 195 px, joystick cách bảng 20 px |
| 844 × 390 | Bảng rộng 360 px ở mép phải, cao 390 px | Camera lệch ngang 180 px, joystick bên trái điều khiển được nhân vật |
| 1366 × 768 | Điện thoại PC | Giữ cấu trúc, điều khiển và kiểu hiển thị của bản gốc |

Bốn thẻ có vùng bấm cao 64 px, nút đóng 52 × 52 px và nút Lùi 48 × 48 px. Nút nhảy và tương tác ẩn khi mở điện thoại cảm ứng. Ở màn dọc mở đầy, joystick cũng ẩn. Lượt thử đã đóng bằng nút ×, vuốt dọc và vuốt ngang. Khi bật giảm chuyển động, bảng đổi nấc ngay. Thông báo ưu tiên của TOAST-TOP nằm trên bảng mở đầy, cách đỉnh lần lượt 53 px và 6 px ở hai màn dọc. Hàng đợi thông báo thường do HUD quản lý.

Năm nút lọc của Bản đồ nằm cùng một hàng trong bảng 360 px. Liên kết “Xem trên bản đồ” ở Hoạt động tự xuống hàng khi thiếu chỗ. Phép đo dò cả những vùng cuộn nằm bên trong từng ứng dụng.

## Ảnh trước và sau

| Nội dung | Tệp trong thư mục minh chứng |
| --- | --- |
| Mẫu đã duyệt | `before/approved-portrait.png` |
| Bản gốc ở cả bốn kích thước | `before/<kích-thước>-home-day.png`, `-maps-day.png`, `-home-night.png` |
| Bốn thẻ và một ứng dụng mỗi thẻ, ngày và đêm | `after/<kích-thước>-{day,night}-{map,quest,contact,more}.png`, cùng các ảnh `maps`, `tour-stamps`, `messages`, `wallet` |
| Màn dọc đầy, thông báo trên cùng và trả lại HUD | `after/{390x844,360x780}-{full-night,toast-top,closed}.png` |
| Màn ngang và PC | `after/844x390-{day-map,night-more,closed}.png`, `after/1366x768-{home-day,maps-day,home-night}.png` |
| Ảnh ghép | `contact-sheet.png` so sánh ba bố cục, `tabs-day-night.png` hiển thị đủ bốn thẻ của hai giao diện |

## Kiểm tra lại trên bản phát hành ngày 23/11

Bản đối chiếu hiện hành đã có giao diện mới. Ảnh trước khi đổi giao diện ở `before/` (ngày 21/11). Lượt ngày 23/11 dùng `continuation/before/` cho bản đối chiếu hiện hành và `continuation/after/` cho lượt kiểm tra đủ các thao tác. Mỗi tệp JSON ghi SHA của gói đã mở.

| Phép kiểm | Kết quả ngày 23/11 | Minh chứng trong `continuation/` |
| --- | --- | --- |
| Ba màn cảm ứng và PC | 61 ảnh sau, đủ bốn thẻ ngày và đêm trên cả ba màn cảm ứng. Cần điều khiển di chuyển nhân vật khi còn nhìn thấy phố. Bản đồ từ phím M và Tin nhắn từ thông báo đều trở về đúng thẻ. | `after/*.json`, `browser.log` |
| Thông báo và xoay màn hình | Ở màn ngang, thông báo nằm trên cả phần phố và bảng Sổ tem, cách đỉnh 6 px. Sau khi xoay dọc và chọn “Vẫn chơi màn hình dọc”, Sổ tem vẫn mở trong thẻ Nhiệm vụ. Bảng cao 422 px, camera dịch 211 px. Nút Lùi và nút đóng đều hoạt động. | `rotation-toast.json`, `844x390-notice.png` |
| Kích thước nút và ứng dụng | 17 ứng dụng chơi đơn mỗi cỡ. Cả chín mục V2 đúng thẻ khi bật. Với dữ liệu trực tuyến giả lập cục bộ, cả 10 lượt mở ứng dụng ở hai bố cục rộng 360 px đều vừa ngang và có vùng bấm từ 48 px. | `after/*.json`, `v2/*.json`, `online-fit.json` |
| PC | HTML màn chính và Bản đồ khớp từng byte sau khi chuẩn hoá địa chỉ loopback. Vị trí, kích thước và 42 thuộc tính hiển thị cũng khớp. | `before/pc-*.html`, `after/pc-*.html`, `pc-styles.json` |
| Ba tệp kiểm thử PHONEUX2 | 10/10 ở mỗi chế độ Node thường và nạp trước register. Mỗi tệp chạy dưới một giây. | `node-plain.log`, `node-registered.log` |
| Tray, J11, phạm vi CSS, kiểm tra đồ hoạ và E10 | 107/107 | `named-gates.log` |
| Điện thoại và HUD | 287 đạt, 1 ca tự bỏ qua trong nhóm gốc. HUD trường đạt 19/19. Nhóm V2 đạt 57/57 với register theo cấu hình CI. G9 chạy Chrome headless, đạt 4/4. | `phone-hud.log`, `phone-hud-nq.log`, `phone-v2-registered.log`, `g9.log` |
| Tiếng Việt và tiếng Anh | Kiểm tra khoá dịch đạt. Kiểm tra nội dung đạt với 167 mục đã cho phép. Kiểm tra mã JS báo cùng 460 mục trên bản đối chiếu và bản tiếp tục, trong đó có 0 mục ở `js/phone/`. | `i18n-keys.log`, `i18n-content.log`, `i18n-delta.json` |

Lượt đối chứng chạy trên bản sao Git sạch của `hotfix/rel2-live` tại `e575d408f`. Cả 16 tệp từng báo lỗi ngày 21/11 vẫn có lỗi. Tệp CIFIX76 cũng báo ảnh đối chiếu T3 lệch mã băm. Tổng cộng 25 phép thử lỗi trong 17 tệp. Ví dụ, tệp ảnh `D_portrait_man_ga.webp` dài 10.650 byte trong khi phép thử đòi 42.648 byte. Thưởng 4v4 trả 12.000 trong khi phép thử đòi 10.000. Danh sách tên phép thử, mã thoát và nhật ký nằm ở `continuation/clean-base-failures.json` và `continuation/clean-base-failures.log`.

So trực tiếp với `hotfix/rel2-live`, lượt tiếp tục chỉ sửa báo cáo. `js/main.js` có 1.798 dòng và cùng Git blob `92cb3f9c8` với bản đối chiếu. `test_select --base hotfix/rel2-live` chọn 63 trong 2.326 tệp. Có 56 tệp chạy trên Mac và 7 tệp chạy trong môi trường Linux riêng. Kết quả sau khi chạy lại một ca đóng gói trên Mac là **880 đạt, 6 lỗi, 14 tự bỏ qua**. Sáu lỗi thuộc năm tệp sau. Từng phép thử đều đã tái hiện trên bản đối chiếu sạch.

| Tệp được chọn còn lỗi | Nguyên nhân quan sát được |
| --- | --- |
| `tests/nqo/nqoc_build.test.mjs` | Hàm dựng nhân vật đọc biến `remoteSoleMatrices` chưa được định nghĩa. |
| `tests/pages/build_pages.test.mjs` | Kích thước ảnh chân dung khác số đã ghim. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | Hai ca kiểm tra ở chế độ thường và chế độ nạp register cùng lỗi. |
| `tests/pages/cifix76_rg4a_oracles.test.mjs` | Mã băm nguồn cho ảnh T3 khác bản đã ghim. |
| `tests/pages/rgclean3b_slice.test.mjs` | Mã băm `tools/build_pages.mjs` khác bản đã ghim. |

Danh sách chọn và kết quả từng nhóm nằm ở `continuation/selection-current.json` và `continuation/regression-summary.json`. Lượt Linux đầu thiếu esbuild cho ARM64 và thư mục ghi của bài thử máy chủ. Chạy lại với đúng phiên bản esbuild trong tệp khoá và thư mục thử riêng cho kết quả máy chủ 28/28. Ca kiểm tra lệnh đóng gói thiếu mã thoát trong giới hạn bộ nhớ 3 GiB của Linux, sau đó đạt 1/1 trên Mac (`continuation/packaging-guard-mac.log`). Phép thử vòng đời tiến trình chỉ có trên Mac đã đạt trong lượt ngày 21/11, mã kiểm thử và mã điều khiển của phép thử đó trùng với bản hiện hành.

### Đo FPS ngày 23/11

Chrome chạy dưới khoá GPU chung. Ở mỗi kích thước, phép đo luân phiên bản đối chiếu `e575d408f` → bản tiếp tục `1db8099e4` → bản tiếp tục → bản đối chiếu. Mỗi lần vào phố dùng cùng vị trí, góc nhìn, giờ và hạt giống. Mỗi giá trị trong bảng là trung vị của sáu mẫu bốn giây, sau năm giây làm nóng. Cấu hình là `__hp.tier = 2`, tỉ lệ điểm ảnh 1 và `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

| Khung nhìn | Màn chính, gốc → tiếp tục | Trong Bản đồ, gốc → tiếp tục |
| --- | ---: | ---: |
| 390 × 844 | 15,34 → 14,18 | 14,69 → 15,31 |
| 844 × 390 | 14,75 → 14,57 | 14,75 → 14,82 |
| 360 × 780 | 14,63 → 14,12 | 14,48 → 14,32 |
| 1366 × 768 | 15,31 → 16,95 | 16,19 → 14,78 |

Năm trong tám trung vị thấp hơn bản đối chiếu. Mức giảm lớn nhất trên màn cảm ứng là 1,16 FPS ở màn chính 390 × 844. Cả 16 lần vào phố đều có 0 lỗi trang. Các mẫu đo ở `continuation/performance.json`. Đối chiếu SHA-256 cho thấy 4.716 trong 4.717 tệp công khai giống từng byte giữa các gói. Chỉ `version.json` khác vì ghi phiên bản đóng gói. Kết quả so gói đo ở `continuation/measurement-payload.json`, kết quả so gói cuối và kiểm tra PC ở `continuation/delivery-check.json`.

## Kiểm tra trước khi gộp ngày 21/11

- Chrome đã vào phố ở cả bốn kích thước. Trên ba màn cảm ứng, lượt thử bấm từng thẻ vào ban ngày và ban đêm, mở 17 ứng dụng chơi đơn, dùng phím M, mở thông báo Tin nhắn và quay lại bằng cả nút lẫn cử chỉ. Cả chín ứng dụng V2 xuất hiện ở đúng thẻ khi bật V2. Danh tiếng dùng quyền chơi đơn đang được game đăng ký. Các số đo, quãng đường nhân vật đi được và danh sách lỗi của từng lượt ở `after/<kích-thước>.json` và `v2/<kích-thước>.json`.
- Với dữ liệu trực tuyến mô phỏng cục bộ, Chrome mở thêm Cuộc gọi, Nhóm, Hội, Vòng quay và Gara ở cả hai bố cục rộng 360 px. Cả 10 lượt có vùng bấm từ 48 px và nội dung vừa chiều ngang. Dữ liệu này chỉ dùng để kiểm tra giao diện. Kết quả và mã chạy ở `online-fit.json` và `online-fit.mjs`.
- Ba tệp `tests/phoneux2_*.test.mjs` chạy riêng từng tệp bằng Node thường và với `--import ./tests/net/register.mjs`. Mười ca bao gồm ánh xạ, liên kết sâu và tham số, hai nấc, ngưỡng vuốt, camera, lịch sử quay lại và ảnh chụp DOM của PC. Nhật ký là `node-plain.log` và `node-registered.log`.
- J11, tray, đồ hoạ và E10 đạt 58/58 trong `named-gates.log`. Nhóm HUD bổ sung đạt 166 ca, 1 ca tự bỏ qua, 0 lỗi trong `phone-hud.log`. Các hợp đồng điện thoại đạt 59/59 trong `phone-contracts.log`. G9 chạy headless gồm luồng Đội xe và vỏ điện thoại, đạt 4/4 trong `g9.log`.
- Các bài vòng đời cần procfs và trình duyệt Linux chạy trong container riêng giới hạn tài nguyên. Lượt đầu đạt 30/32. Hai ca I1e thiếu đường dẫn Git trong container đầu. Chạy lại cả tệp với đúng đường dẫn đạt 11/11. NX86 đạt 6/6, watchdog đạt 3/3 và hai ca máy chủ cần `/work` hoặc procfs đều đạt. Kết quả ở `linux-fixtures.log`, `i1e-linux.log`, `nx86-linux.log`, `watchdog-linux.log` và `server-platform-linux.log`.
- `check_i18n.mjs` đạt. `check_i18n_content.mjs --ci` đạt với 167 mục đã cho phép. `check_i18n_js.mjs --ci` báo 55 mục ở cả hai bản. Đối chiếu theo đường dẫn, dấu vân tay và số lần xuất hiện cho kết quả giống nhau, không phát sinh mục mới trong `i18n-delta.json`.
- Sáu phép thử nguồn chữ đã đạt trong `sign-provenance.log`. Cổng thương hiệu báo 0 lỗi trong mã chạy và 9 kết quả đã có trong dữ liệu. `brand.log` và `brand-base.log` giống từng byte.
- Mã SHA-256 của DOM trình duyệt PC là `59d29cec8144b97e3e2782eb972e10e319ecf8b00eba4cb1fef58b51491402a7` ở màn chính và `d61936ef1e8b50342b46ed3bc8bef4dc12a5e14388ab3b3289d3c828264da6a3` ở Bản đồ. `before/pc-*.html` và `after/pc-*.html` chỉ chuẩn hoá địa chỉ máy chủ cục bộ. Chrome cũng trả về cùng vị trí, kích thước và 42 thuộc tính hiển thị cho cả 168 phần tử ở màn chính và 98 phần tử trong Bản đồ, chi tiết ở `pc-styles.json`. `js/main.js` có 1.798 dòng và cùng nội dung với bản gốc.

Lệnh đóng gói dùng `HPW_NO_DEPLOY=1`, `HPW_WRANGLER=/usr/bin/false`, `--project phocang --commit HEAD --dry-run` và thư mục `E/dist`. Trình đóng gói ngày 21/11 ghi 4.669 tệp, gồm `version.json`. Biên bản lượt đó hiện ở `continuation/package-21nov/dist.build.json`. Mã ra 2 là kết quả của phép kiểm tra đăng nhập gọi `/usr/bin/false`. Các lượt Chrome chạy dưới `gpulock`.

### Hồi quy tại SHA nhận việc ngày 21/11

`test_select` chọn 778 trong 2.315 tệp, bao gồm cả các bài dùng trình duyệt. Danh sách dựa trên các đường dẫn thay đổi từ SHA gốc. Thêm báo cáo cho cùng 778 tệp. Trên Mac, 771 tệp cho 8.553 ca đạt, 28 ca lỗi, 51 ca tự bỏ qua và 1 ca để làm sau. Bảy tệp còn lại đã chạy trên Linux. Tệp `regression-final.log` lưu toàn bộ lượt chạy, `regression-summary.json` liệt kê từng tệp có lỗi cùng nhật ký đối chứng.

Lượt trên Mac báo lỗi ở 19 tệp. Hai tệp máy chủ đạt khi chạy trên Linux và NX83 đạt khi chạy riêng lại trên Mac (`nx83-mac.log`). Cả 16 tệp còn lại đều tái hiện lỗi trên SHA gốc. Nhóm V2 đạt 2.775 ca, 4 ca tự bỏ qua.

| Nhóm | Kết quả đối chiếu | Nhật ký |
| --- | --- | --- |
| CITYX, R1b/R1c, sân cầu | Các giá trị băm địa hình, cầu và dữ liệu sân đang khác bản ghim | `base-cityx.log`, `base-regressions.log`, `base-selected-other.log` |
| Đóng gói, CIFIX112, CIFIX116, RGCLEAN3b/3d | Kích thước ảnh đã đổi. Các phép kiểm tra lịch sử còn ghim giá trị băm cũ của `tools/build_pages.mjs` | `base-pages.log`, `base-ship-signs.log` |
| NX131, M2L2, NQOE3, NQOCFU | Danh mục chữ JS đã vượt mốc. Bản sao tạm của M2L2 thiếu dữ liệu biển. NQOE3 lệch giá trị băm, NQOCFU thiếu `remoteSoleMatrices` | `base-selected-other.log`, `i18n-delta.json` |
| Thưởng 4v4, NX140 | Số thưởng thực là 12.000 so với 10.000 trong phép thử. Phép thử NX140 về lỗi bất đồng bộ sai ở cùng dòng trên cả hai bản | `base-server-red.log`, `base-nx140.log` |
| SRVIMG | Gói máy chủ thiếu ba tệp dữ liệu và mã cho vòng quay đầu xe ở cầu Hoàng Văn Thụ | `base-server-image.log` |

## FPS khi mở điện thoại ngày 21/11

`perf.mjs` luân phiên gốc → mới → mới → gốc, khởi động lại ván ở mỗi lượt và dùng cùng vị trí, giờ, thời tiết, hạt giống. Mỗi màn có sáu mẫu bốn giây cho mỗi bản sau năm giây làm nóng. Cả hai chạy với `__hp.tier = 2`, tỉ lệ điểm ảnh 1 và `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

Trung vị FPS của lần đối chiếu bản sửa giao diện cuối (`runtime-performance.json`).

| Khung nhìn | Màn chính, gốc → mới | Trong Bản đồ, gốc → mới |
| --- | ---: | ---: |
| 390 × 844 | 15,22 → 16,58 | 14,63 → 16,67 |
| 844 × 390 | 15,21 → 15,80 | 15,03 → 16,20 |
| 360 × 780 | 16,68 → 16,54 | 15,58 → 16,44 |
| 1366 × 768 | 14,57 → 15,62 | 15,21 → 15,78 |

Trong lượt này, màn chính ở 360 × 780 giảm 0,14 FPS. Trong lượt thứ hai, màn chính ngang giảm 0,47 FPS. Gộp đủ 12 mẫu cho mỗi bản và mỗi màn, cả tám trung vị đều tăng. Ba màn cảm ứng tăng từ 0,18 đến 1,24 FPS. Các mẫu và phép tính ở `performance.json` và `performance-comparison.json`. Phép đếm riêng ghi 1.060/1.060 nhịp có khung hình ở bản gốc và 1.042/1.042 ở bản mới (`rendered-frames.json`). Tệp `package-equivalence.json` đối chiếu SHA-256 của toàn bộ tệp công khai giữa bản đã đo và gói giao.

## Test oracles updated

Quyết định áp dụng cho từng dòng là **owner 21/11: bỏ nấc liếc**.

| Tệp và dòng trong bản mới | Trước | Sau |
| --- | --- | --- |
| `tests/phone_tray.test.mjs:36` | Dọc đi từ nửa sang liếc rồi đóng | Từ nửa đi thẳng sang đóng |
| `tests/phone_tray.test.mjs:38` | Ngang có hai độ rộng | Một độ rộng, vuốt sang phải để đóng |
| `tests/phone_tray.test.mjs:41` | Kéo xuống 50 px về liếc | Kéo xuống 50 px đóng, rung 2 px giữ nửa |
| `tests/phone_tray.test.mjs:47` | Chặn đi lại khi mở đầy/rộng ở hai hướng | Chỉ chặn khi mở đầy màn dọc |
| `tests/phone_tray.test.mjs:52` | Nửa màn hình bằng 55% | Bằng 50% chiều cao thực |
| `tests/phone_tray.test.mjs:85` | Chiều cao và độ lệch camera dùng 55% | Dùng một nửa chiều cao và một nửa chiều cao của bảng |
| `tests/j11_phone_fit.test.mjs:61`, `:62` | Tìm quy tắc ẩn joystick cho cả liếc và nửa | Tìm quy tắc joystick đứng yên ở nấc nửa |
| `tests/j11_phone_fit.test.mjs:64`, `:65`, `:66`, `:67` | Độ đục 0, ẩn, cấm đặt vị trí dọc | Độ đục 1, hiện, vị trí dọc phụ thuộc mép bảng. Giữ các kiểm tra vị trí ngang và nhận chạm |
| `tools/qa/g9_phone.mjs:259` | Smoke bấm nút chọn nấc cũ | Smoke bấm tay nắm nếu cần chuyển sang nấc đang kiểm tra |

STATUS: NO-GO
