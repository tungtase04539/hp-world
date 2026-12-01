# PHONEUX2 — Điện thoại trong phố trên màn cảm ứng

Ở màn dọc, điện thoại mở từ đáy và có hai nấc. Ở nấc nửa màn hình, người chơi vẫn nhìn thấy nhân vật và đi bằng joystick.
Ở màn ngang, bảng nằm bên phải. Bốn thẻ nằm trên cùng để dành phần bên trái cho phố.
Bản đồ, mục tiêu, danh bạ, ví và các ứng dụng dùng dữ liệu của ván đang chơi. Phím tắt và thông báo mở đúng ứng dụng và thẻ.
Người chơi có thể quay lại bằng nút Lùi, Esc hoặc cử chỉ. Nút × đóng điện thoại ngay.
HTML ở màn chính và Bản đồ trên PC khớp từng byte với bản gốc.
**NO-GO.** Chrome chạy đủ ba cỡ màn cảm ứng, ghi nhận 0 lỗi trang. Còn 16 tệp kiểm thử có lỗi tái hiện trên SHA gốc.

## Bản đối chiếu

Nhánh `fix/PHONEUX2` xuất phát từ `hotfix/rel2-live` tại `9b1fc090704a54cf7bad17f752213ee5efede33b`. Bản sửa giao diện cuối là `998827481828a53cb7c96987d45034fa43866c50`. Thư mục minh chứng là `jobs-out/PHONEUX2/`. SHA của gói giao nằm trong `E/dist/version.json`. Mẫu bấm đã duyệt ở `jobs-out/PHONEUX1/phone_preview.html`. Các phép đo dùng nhân vật thật trong phố chơi đơn chạy trên cổng loopback.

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

## Kiểm tra

- Chrome đã vào phố ở cả bốn kích thước. Trên ba màn cảm ứng, lượt thử bấm từng thẻ vào ban ngày và ban đêm, mở 17 ứng dụng chơi đơn, dùng phím M, mở thông báo Tin nhắn và quay lại bằng cả nút lẫn cử chỉ. Cả chín ứng dụng V2 xuất hiện ở đúng thẻ khi bật V2. Danh tiếng dùng quyền chơi đơn đang được game đăng ký. Các số đo, quãng đường nhân vật đi được và danh sách lỗi của từng lượt ở `after/<kích-thước>.json` và `v2/<kích-thước>.json`.
- Với dữ liệu trực tuyến mô phỏng cục bộ, Chrome mở thêm Cuộc gọi, Nhóm, Hội, Vòng quay và Gara ở cả hai bố cục rộng 360 px. Cả 10 lượt có vùng bấm từ 48 px và nội dung vừa chiều ngang. Dữ liệu này chỉ dùng để kiểm tra giao diện. Kết quả và mã chạy ở `online-fit.json` và `online-fit.mjs`.
- Ba tệp `tests/phoneux2_*.test.mjs` chạy riêng từng tệp bằng Node thường và với `--import ./tests/net/register.mjs`. Mười ca bao gồm ánh xạ, liên kết sâu và tham số, hai nấc, ngưỡng vuốt, camera, lịch sử quay lại và ảnh chụp DOM của PC. Nhật ký là `node-plain.log` và `node-registered.log`.
- J11, tray, đồ hoạ và E10 đạt 58/58 trong `named-gates.log`. Nhóm HUD bổ sung đạt 166 ca, 1 ca tự bỏ qua, 0 lỗi trong `phone-hud.log`. Các hợp đồng điện thoại đạt 59/59 trong `phone-contracts.log`. G9 chạy headless gồm luồng Đội xe và vỏ điện thoại, đạt 4/4 trong `g9.log`.
- Các bài vòng đời cần procfs và trình duyệt Linux chạy trong container riêng giới hạn tài nguyên. Lượt đầu đạt 30/32. Hai ca I1e thiếu đường dẫn Git trong container đầu. Chạy lại cả tệp với đúng đường dẫn đạt 11/11. NX86 đạt 6/6, watchdog đạt 3/3 và hai ca máy chủ cần `/work` hoặc procfs đều đạt. Kết quả ở `linux-fixtures.log`, `i1e-linux.log`, `nx86-linux.log`, `watchdog-linux.log` và `server-platform-linux.log`.
- `check_i18n.mjs` đạt. `check_i18n_content.mjs --ci` đạt với 167 mục đã cho phép. `check_i18n_js.mjs --ci` báo 55 mục ở cả hai bản. Đối chiếu theo đường dẫn, dấu vân tay và số lần xuất hiện cho kết quả giống nhau, không phát sinh mục mới trong `i18n-delta.json`.
- Sáu phép thử nguồn chữ đã đạt trong `sign-provenance.log`. Cổng thương hiệu báo 0 lỗi trong mã chạy và 9 kết quả đã có trong dữ liệu. `brand.log` và `brand-base.log` giống từng byte.
- Mã SHA-256 của DOM trình duyệt PC là `59d29cec8144b97e3e2782eb972e10e319ecf8b00eba4cb1fef58b51491402a7` ở màn chính và `d61936ef1e8b50342b46ed3bc8bef4dc12a5e14388ab3b3289d3c828264da6a3` ở Bản đồ. `before/pc-*.html` và `after/pc-*.html` chỉ chuẩn hoá địa chỉ máy chủ cục bộ. Chrome cũng trả về cùng vị trí, kích thước và 42 thuộc tính hiển thị cho cả 168 phần tử ở màn chính và 98 phần tử trong Bản đồ, chi tiết ở `pc-styles.json`. `js/main.js` có 1.798 dòng và cùng nội dung với bản gốc.

Lệnh đóng gói dùng `HPW_NO_DEPLOY=1`, `HPW_WRANGLER=/usr/bin/false`, `--project phocang --commit HEAD --dry-run` và thư mục `E/dist`. Trình đóng gói ghi 4.669 tệp, `version.json` và biên bản `E/dist.build.json`. Mã ra 2 là kết quả của phép kiểm tra đăng nhập gọi `/usr/bin/false`. Các lượt Chrome chạy dưới `gpulock`.

### Hồi quy trên bản gốc

`test_select` chọn 778 trong 2.315 tệp, bao gồm cả các bài dùng trình duyệt. Danh sách dựa trên các đường dẫn thay đổi từ SHA gốc. Thêm báo cáo cho cùng 778 tệp. Trên Mac, 771 tệp cho 8.553 ca đạt, 28 ca lỗi, 51 ca tự bỏ qua và 1 ca để làm sau. Bảy tệp còn lại đã chạy trên Linux. Tệp `regression-final.log` lưu toàn bộ lượt chạy, `regression-summary.json` liệt kê từng tệp có lỗi cùng nhật ký đối chứng.

Lượt trên Mac báo lỗi ở 19 tệp. Hai tệp máy chủ đạt khi chạy trên Linux và NX83 đạt khi chạy riêng lại trên Mac (`nx83-mac.log`). Cả 16 tệp còn lại đều tái hiện lỗi trên SHA gốc. Nhóm V2 đạt 2.775 ca, 4 ca tự bỏ qua.

| Nhóm | Kết quả đối chiếu | Nhật ký |
| --- | --- | --- |
| CITYX, R1b/R1c, sân cầu | Các giá trị băm địa hình, cầu và dữ liệu sân đang khác bản ghim | `base-cityx.log`, `base-regressions.log`, `base-selected-other.log` |
| Đóng gói, CIFIX112, CIFIX116, RGCLEAN3b/3d | Kích thước ảnh đã đổi. Các phép kiểm tra lịch sử còn ghim giá trị băm cũ của `tools/build_pages.mjs` | `base-pages.log`, `base-ship-signs.log` |
| NX131, M2L2, NQOE3, NQOCFU | Danh mục chữ JS đã vượt mốc. Bản sao tạm của M2L2 thiếu dữ liệu biển. NQOE3 lệch giá trị băm, NQOCFU thiếu `remoteSoleMatrices` | `base-selected-other.log`, `i18n-delta.json` |
| Thưởng 4v4, NX140 | Số thưởng thực là 12.000 so với 10.000 trong phép thử. Phép thử NX140 về lỗi bất đồng bộ sai ở cùng dòng trên cả hai bản | `base-server-red.log`, `base-nx140.log` |
| SRVIMG | Gói máy chủ thiếu ba tệp dữ liệu và mã cho vòng quay đầu xe ở cầu Hoàng Văn Thụ | `base-server-image.log` |

## FPS khi mở điện thoại

`perf.mjs` luân phiên gốc → mới → mới → gốc, khởi động lại ván ở mỗi lượt và dùng cùng vị trí, giờ, thời tiết, hạt giống. Mỗi màn có sáu mẫu bốn giây cho mỗi bản sau năm giây làm nóng. Cả hai chạy với `__hp.tier = 2`, tỉ lệ điểm ảnh 1 và `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

Trung vị FPS của lần đối chiếu bản sửa giao diện cuối (`runtime-performance.json`).

| Khung nhìn | Màn chính, gốc → mới | Trong Bản đồ, gốc → mới |
| --- | ---: | ---: |
| 390 × 844 | 15,22 → 16,58 | 14,63 → 16,67 |
| 844 × 390 | 15,21 → 15,80 | 15,03 → 16,20 |
| 360 × 780 | 16,68 → 16,54 | 15,58 → 16,44 |
| 1366 × 768 | 14,57 → 15,62 | 15,21 → 15,78 |

Trong lượt này, màn chính ở 360 × 780 giảm 0,14 FPS. Năm phép so sánh cảm ứng còn lại tăng. Lượt đo lại trên gói giao ở `performance.json`. Tệp `performance-comparison.json` lưu cả hai lượt cùng trung vị của đủ 12 mẫu cho mỗi bản, mỗi màn. Tệp `package-equivalence.json` đối chiếu SHA-256 của toàn bộ tệp công khai giữa bản đã đo và gói giao.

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
