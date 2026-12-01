# LOWEND2 · Chơi Phố Cảng trên máy yếu

Ba tối ưu dựng cảnh đã bật mặc định cho cả bốn hạng máy. Vị trí, góc quay, độ cao của 29 biển, các địa danh và hình học đường, vỉa hè, địa hình, mặt nước đều khớp bản gốc đã ghim.
P4 (CPU ×4) mở đến VÀO PHỐ trong 30,58 → 29,52 giây. Khung chậm nhất tính suốt lượt chơi là 2,88 → 0,87 giây. FPS trung vị trên tuyến là 29,2 → 29,2.
P6 (CPU ×6) mở đến VÀO PHỐ trong 44,22 → 42,96 giây. Khung chậm nhất tính suốt lượt chơi là 4,48 → 1,35 giây. FPS trung vị trên tuyến là 26,6 → 25,7.
Có 12 phiếu ảnh để duyệt cổng, đồng hồ, sân lễ, hiên, biển Nhà hát và đèn đêm. Chỉ khi bật `?smooth=1` thì P4 thu nhỏ atlas. Máy vẽ bằng phần mềm còn giảm số điểm ảnh.
Khi bật thử, P4 tiết kiệm 56–69 MiB bộ nhớ ảnh. Máy vẽ bằng phần mềm tiết kiệm 56–75 MiB và tăng 1,1–2,2 hình/giây tùy góc.
Trên PC TIER 3, cả ba khung hình đối chiếu biển, mặt lát và đèn đêm khớp từng điểm ảnh. Gói thử vào trường và chạy xe tới Lạch Tray với 0 lỗi trang.
Mở bộ ảnh trên điện thoại tại [owner_sheets/index.html](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/owner_sheets/index.html).

## Bản dựng và phép đo

Bộ ảnh duyệt hoàn tất lúc 01:39 ngày 21/11, giờ Việt Nam. Mốc SHIPPABLE của phần A ghi lúc 01:48. Báo cáo chốt lúc 02:34 sau khi selector và các lượt đối chứng kết thúc.

Bản gốc `3f6909f79177fe60a8767b702d5e5c948a03a9cd`. Bản đóng gói chứa sáu thay đổi runtime `9482d1e6a1f70da730ae6149bcfa4cfad9a12145`. Commit mã và kiểm thử đã xác nhận `272b332443511cb19cc61a7677fd4d0c3bdebe67`. Cả hai đóng gói trực tiếp từ Git bằng dry-run của dự án và khóa GPU chung. So SHA-256 toàn bộ 4,666 tệp từ bản kê, sáu tệp JS và `version.json` khác nhau, các tệp khác cùng byte. Pin asset `76247b71f3fe1efbebd1c60a36cace698ab9333a`. Lệnh dry-run trả 2 sau khi dựng đủ vì Wrangler được trỏ tới /usr/bin/false theo yêu cầu.

Hồ sơ LOWEND1 dùng Chromium mới, origin loopback cổng 0, cache trống, cùng seed, màn hình CSS 932 × 430, giao diện cảm ứng, CDP CPU ×4/DPR 2 hoặc ×6/DPR 3. Cả hai nhận `__hp.tier=1` và `__hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Chặn HTTP ngoài origin và service worker. Bản phần mềm dùng 1366 × 768, DPR thiết bị 1 và trình SwiftShader được ghi trong phiếu ảnh. Các số này là phép giả lập trên máy Mac dùng chung.

Mỗi ô là trung vị của ba lượt độc lập. Base và Mặc định được phục vụ từ hai gói nguyên vẹn. Mỗi hàng A1/A2/A3 dùng gói base, chỉ thay các mô-đun của đúng mục bằng tệp đã đóng gói của bản ứng viên qua HTTP loopback. Mỗi receipt lưu SHA nguồn, tệp thực sự đã được lấy và URL. Cả năm cấu hình dùng URL không có cờ smooth. Thứ tự các cấu hình đổi theo lượt.

Mốc nút là hp3d:boot-ready. Mốc đi là lúc phím W đã làm nhân vật dịch hơn 6 cm sau khi vào phố và chọn Khách. Các chặng đo gồm sân, hiên D7, cầu thang D6, 96 vị trí trên tuyến xe máy, phố đêm. FPS p5 = 1000/p95 thời gian giữa khung, nearest rank. Mỗi lượt có 288 khoảng theo cách LOWEND1. Cột cuối theo dõi tất cả khung từ lúc vào đến khi hoàn tất cả tuyến và đã đặt đủ 29 biển. Hai lượt P6 thăm dò kết thúc tuyến sớm trước khi có biển cuối. Toàn bộ 30 lượt chính dùng cùng phép theo dõi liên tục.

| Máy | Cấu hình | Nút (s) | Đi (s) | FPS trung vị / p5 | >50 / >100 ms trên 288 | Tệ nhất trên tuyến (ms) | Tệ nhất suốt lượt (ms) |
|---|---|---:|---:|---:|---:|---:|---:|
| P4 | Gốc | 30.58 | 33.85 | 29.2 / 11.5 | 51 / 11 | 2875 | 2875 |
| P4 | Chỉ A1 · dò biển | 30.40 | 33.71 | 29.3 / 12.2 | 50 / 9 | 857 | 857 |
| P4 | Chỉ A2 · vỉa hè | 28.68 | 32.03 | 29.4 / 11.2 | 56 / 10 | 2980 | 2980 |
| P4 | Chỉ A3 · đường/nước | 30.84 | 34.55 | 29.6 / 10.9 | 47 / 10 | 2914 | 2914 |
| P4 | Mặc định · A1+A2+A3 | 29.52 | 33.06 | 29.2 / 11.1 | 56 / 11 | 873 | 873 |
| P6 | Gốc | 44.22 | 49.81 | 26.6 / 8.5 | 85 / 20 | 4482 | 4482 |
| P6 | Chỉ A1 · dò biển | 44.21 | 49.99 | 26.6 / 8.4 | 82 / 21 | 1244 | 1245 |
| P6 | Chỉ A2 · vỉa hè | 42.60 | 47.97 | 26.1 / 8.1 | 88 / 24 | 395 | 4378 |
| P6 | Chỉ A3 · đường/nước | 43.59 | 48.98 | 26.2 / 8.3 | 89 / 23 | 4497 | 4497 |
| P6 | Mặc định · A1+A2+A3 | 42.96 | 48.74 | 25.7 / 8.5 | 86 / 22 | 1239 | 1350 |

Số liệu liên tục tính cả những khung nằm giữa các chặng và sau chặng đêm cho tới khi có đủ biển. Số khoảng quan sát có thể khác theo thời điểm công bố biển.

| Máy | Cấu hình | Số khung | FPS trung vị / p5 | >50 / >100 ms |
|---|---|---:|---:|---:|
| P4 | Gốc | 319 | 29.3 / 11.4 | 59 / 14 |
| P4 | Chỉ A1 · dò biển | 317 | 29.4 / 11.0 | 59 / 13 |
| P4 | Chỉ A2 · vỉa hè | 320 | 29.4 / 10.7 | 66 / 12 |
| P4 | Chỉ A3 · đường/nước | 322 | 29.4 / 10.7 | 57 / 14 |
| P4 | Mặc định · A1+A2+A3 | 319 | 29.4 / 10.5 | 66 / 14 |
| P6 | Gốc | 336 | 26.4 / 8.2 | 100 / 25 |
| P6 | Chỉ A1 · dò biển | 334 | 26.5 / 8.1 | 98 / 26 |
| P6 | Chỉ A2 · vỉa hè | 340 | 25.9 / 7.9 | 103 / 31 |
| P6 | Chỉ A3 · đường/nước | 337 | 26.2 / 8.2 | 103 / 28 |
| P6 | Mặc định · A1+A2+A3 | 337 | 25.3 / 7.9 | 105 / 29 |

Chi phí CPU lấy từ cây mẫu CDP 2 ms. Các cột bao gồm lời gọi con và có thể chồng nhau. Ba cột dựng cảnh đo trong hồ sơ khởi động, cột dò biển đo sau khi vào.

| Máy | Cấu hình | Dò biển (ms) | Vỉa hè (ms) | Cắt đường (ms) | indexedWaterSD (ms) |
|---|---|---:|---:|---:|---:|
| P4 | Gốc | 2185 | 2607 | 4044 | 1231 |
| P4 | Chỉ A1 · dò biển | 237 | 2571 | 3930 | 1194 |
| P4 | Chỉ A2 · vỉa hè | 2248 | 714 | 4046 | 1279 |
| P4 | Chỉ A3 · đường/nước | 2246 | 2654 | 3971 | 1185 |
| P4 | Mặc định · A1+A2+A3 | 259 | 734 | 4060 | 1182 |
| P6 | Gốc | 3445 | 3887 | 5946 | 1910 |
| P6 | Chỉ A1 · dò biển | 358 | 3939 | 5964 | 1884 |
| P6 | Chỉ A2 · vỉa hè | 3421 | 1099 | 6126 | 1920 |
| P6 | Chỉ A3 · đường/nước | 3486 | 3927 | 5944 | 1755 |
| P6 | Mặc định · A1+A2+A3 | 401 | 1113 | 6123 | 1761 |

P4, khi chỉ bật từng mục. A1 đưa chi phí mẫu dò biển từ 2,19 tới 0,24 giây. A2 dựng vỉa hè từ 2,61 tới 0,71 giây. A3 cắt đường từ 4,04 tới 3,97 giây và tìm bờ nước từ 1,23 tới 1,19 giây.
P6, khi chỉ bật từng mục. A1 đưa chi phí mẫu dò biển từ 3,45 tới 0,36 giây. A2 dựng vỉa hè từ 3,89 tới 1,10 giây. A3 cắt đường từ 5,95 tới 5,94 giây và tìm bờ nước từ 1,91 tới 1,76 giây.

A3 trên P4 mở nút chậm hơn 0,26 giây dù hai stack được nhắm tới đều ngắn hơn. Trên P6, thời gian cắt đường gần như ngang nhau. Trên 288 khoảng ở P6, tổ hợp mặc định có 86 khoảng vượt 50 ms và 22 khoảng vượt 100 ms, so với 85 và 20 trên gốc. Số đo cho thấy tác động lớn nhất ở một lần khựng khi đặt biển.

Từng lượt, chỉ số khung liên tục, stack CPU, bước đi và điểm xe đến nằm trong [cold/runs.csv](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/cold/runs.csv) và các thư mục cùng cấp.

## Đối chiếu toàn bộ cảnh

A1 dựng vùng bao cho từng nhóm 128 tam giác rồi dùng raycast gốc của Three. Hình biến dạng, phép raycast tùy chỉnh và nhóm vật liệu không bảo toàn thứ tự dùng đường gốc. Các vùng bao chỉ tồn tại trong lần đặt biển. Từng giá trị số trong bản ghi vị trí được băm dưới dạng Float64 little-endian trước khi ghi JSON, kể cả dấu của số 0. Bảng số thập phân đầy đủ có ở [placements.csv](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/identity/placements.csv). Từng x/y/z, góc yaw, ma trận instance Float32, mọi khung công trình, nhãn và ma trận lưới có trong [identity/](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/identity).

| TIER | Biển / nhãn | Khung địa danh / lưới / khối | Lượt đọc thuộc tính · gốc → mới |
|---:|---:|---:|---:|
| 0 | 29 / 27 | 18 / 145 / 984 | 56,677,232 → 3,426,520 |
| 1 | 29 / 27 | 18 / 147 / 984 | 56,688,572 → 3,426,844 |
| 2 | 29 / 27 | 18 / 145 / 985 | 115,281,100 → 4,868,130 |
| 3 | 29 / 27 | 18 / 145 / 985 | 118,662,676 → 4,980,096 |

A2 tái dùng ba góc nguồn và tính tích có hướng bằng các số vô hướng. Cả 9 lần chia mặt của mỗi TIER giữ toàn bộ kênh trong/ngoài, thứ tự đỉnh, kiểu dữ liệu, trạng thái index, nhóm và số mảnh. Trên 768 tam giác đối chứng, số lượt trừ Vector3 trong đường phát tam giác từ 1.536 xuống 0.

A3 tái dùng mặt phẳng cắt và khóa đỉnh trong lần xử lý mặt lát. Cùng chỉ mục bờ được dùng khi dựng địa hình, dựng đường và kiểm tra nền cho clearance. Mỗi cạnh có một bộ delta/mẫu số bất biến, mỗi ô tính trước phía của tâm và danh sách cạnh theo loại nước. Không lưu kết quả độ cao theo tọa độ sang thế giới kế tiếp. 122 bộ đệm ô đường/vỉa hè và 25 lưới nền/nước được băm ở từng TIER. Thêm 115 lưới đã xuất ra cảnh được so sau khi cắt sân, chỉnh mép kè và thay mặt lát. 13.781 mẫu Float64 bao gồm đỉnh, lỗ, hai phía sát mép và lưới toàn vùng, giữ cùng SHA-256. Số lần hỏi tập phân loại trong phép thử giảm từ 122.724 xuống 4.413.

| TIER | SHA-256 phân chia | SHA-256 đường/vỉa hè | SHA-256 nền/nước |
|---:|---|---|---|
| 0 | `e883f8294e450c47c6160ac3a302f9f2c552886ed46ab54fbecdfa1dc737b4b5` | `6b928704488f2a7b60a4a1ba0c1d4c4a19e7548846697a131b7d0d0026df13e0` | `86f880556fd6a3b29e187859e4cbfdc07f019ae04abeaf8b1a1da9855810b94b` |
| 1 | `e883f8294e450c47c6160ac3a302f9f2c552886ed46ab54fbecdfa1dc737b4b5` | `6b928704488f2a7b60a4a1ba0c1d4c4a19e7548846697a131b7d0d0026df13e0` | `86f880556fd6a3b29e187859e4cbfdc07f019ae04abeaf8b1a1da9855810b94b` |
| 2 | `e883f8294e450c47c6160ac3a302f9f2c552886ed46ab54fbecdfa1dc737b4b5` | `6b928704488f2a7b60a4a1ba0c1d4c4a19e7548846697a131b7d0d0026df13e0` | `6907056d7f9ab0cf6b789a8d1010eb11f75116510f5350368f311023ad5eaf2e` |
| 3 | `e883f8294e450c47c6160ac3a302f9f2c552886ed46ab54fbecdfa1dc737b4b5` | `6b928704488f2a7b60a4a1ba0c1d4c4a19e7548846697a131b7d0d0026df13e0` | `6907056d7f9ab0cf6b789a8d1010eb11f75116510f5350368f311023ad5eaf2e` |

| TIER | SHA-256 bit đặt địa danh | SHA-256 115 mặt đã lắp |
|---:|---|---|
| 0 | `7d0e05cb70771fdd16c6f8769952d3fee3c4920b7ab373ac72869ff0055049ac` | `d5945a13c442ca421d3240bc11f42827d6fdef6049e040d5708dd3c75deaea02` |
| 1 | `d656baecf602e1cf1a09b40a6cc0c37ddc909fedc388ee0d46e0aa83f7e134ae` | `d5945a13c442ca421d3240bc11f42827d6fdef6049e040d5708dd3c75deaea02` |
| 2 | `b801f02bc9ee2828d868474f4b13da73f77275d0b7881f852e1fc3fa18b06802` | `68119e8817cb995f52e7964cca7b551bdbd6647fcef37dbe205e7c61fdddec82` |
| 3 | `b801f02bc9ee2828d868474f4b13da73f77275d0b7881f852e1fc3fa18b06802` | `68119e8817cb995f52e7964cca7b551bdbd6647fcef37dbe205e7c61fdddec82` |

## Ảnh duyệt và thử gói phát hành

Máy có cảm ứng vẫn chọn chất lượng theo TIER. Bản gốc và ứng viên có cùng mã xử lý zoom 90 m trên TIER 0/1, điều khiển người chơi từ xa, ánh sáng đêm và phục trang. Thử nghiệm giữ ngân sách iOS vốn có và vẫn ưu tiên cờ sharp do người dùng đặt. Các tệp đóng gói được đối chiếu từng byte. Các kiểm thử đèn, 20/40 nhân vật từ xa và thiết bị có kết quả trong bảng từng tệp.

Các phiếu xếp hai ảnh theo chiều dọc để đọc trên điện thoại. P4 giữ DPR vẽ 1,5 và MSAA của chính sách cũ. TIER 0 thử DPR 0,625. Hai trường hợp dùng atlas chính 1.024 px, atlas phụ 512 px. Mỗi cặp dùng cùng camera, projection và giờ. Ảnh cổng chụp cao hơn dòng xe, ảnh hiên và đèn chụp gần chi tiết. Nhân vật và cờ vẫn chuyển động giữa hai lần khởi động. MiB là lượng texture WebGL tại góc chụp. FPS dùng trung vị 32 khoảng khung tại chỗ. [12 ảnh và chú thích](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/owner_sheets/index.html)

Gói mặc định chạy trên P4 Metal, khởi động solo, vào sân đang làm lễ, nhận di chuyển từ phím và đi hiên/cầu thang. Xe thật đi tuyến Nhà hát – Lạch Tray bằng ga và hướng lái, đến mốc 2104 m trong 192,1 giây. Không lỗi trang hoặc HTTP. Có ảnh lúc đi trong sân, lúc đến và nhật ký vị trí/khung tại [smoke/](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/smoke).

PC T3 Metal 1366 × 768 dùng ánh sáng, vật liệu và chuỗi hậu kỳ của game. So RGB toàn khung sau giải mã PNG. Xem ảnh khuếch đại sai khác và hash ở [pc-geometry/pixels.json](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/pc-geometry/pixels.json).

| Góc cố định | Pixel khác / tổng | Sai kênh lớn nhất |
|---|---:|---:|
| sign | 0 / 1,049,088 | 0 |
| paving | 0 / 1,049,088 | 0 |
| night | 0 / 1,049,088 | 0 |

Thêm ba góc toàn cảnh độc lập qua hai lần khởi động. Cổng có 28 pixel khác ở hàng người trong sân, Nhà hát có 496 ở phần trên bảng đỏ, đèn đêm có 0. Những khác biệt này được giữ trong [đối chiếu toàn cảnh](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/pc/pixels.json).

Chụp lại đúng ba góc toàn cảnh trên từng gói để đo sai khác giữa hai lần khởi động. Lượt chụp lại so giữa gốc và ứng viên khớp mọi pixel ở cả cổng, Nhà hát và đèn. Hai lần chạy chính bản gốc cũng tái hiện sai khác ở cổng và bảng đỏ. [Số liệu từng cặp](/Users/macstudio/hp-world-work/jobs-out/LOWEND2_SHARED/pc-geometry/repeats.json)

| Góc | Gốc 1 ↔ gốc 2 | Mặc định 1 ↔ mặc định 2 | Gốc 2 ↔ mặc định 2 | Pixel ổn định trong từng gói nhưng khác giữa hai gói |
|---|---:|---:|---:|---:|
| gate | 35960 | 35966 | 0 | 0 |
| centre | 496 | 0 | 0 | 0 |
| night | 0 | 0 | 0 | 0 |

## Kiểm thử và selector

Chạy riêng 111 tệp ở cả hai chế độ (Node thường và nạp tests/net/register.mjs). 201/222 lượt xanh. 21 lượt còn đỏ có cùng tên assertion và chẩn đoán trên SHA gốc. Các fixture LOWEND2/LOWEND1 có 8 assertion xanh, đối chứng chạy cùng fixture trên base đỏ cả 8, ở cả hai chế độ. GFX patch audit và E10 hermetic census xanh cả hai. Riêng D13 ở Node thường thiếu window trên cả hai SHA. Primer ghi 2294 assertion xanh, 44 đỏ trong 23 tệp, 236 tệp chạy. Các lỗi của primer được đối chiếu theo assertion trên bản gốc. Số tệp bị cách ly bởi danh sách Darwin là 1. Xem [kết quả từng tệp](/Users/macstudio/hp-world-work/jobs-out/LOWEND2/checks/direct.csv) và [đối chiếu selector](/Users/macstudio/hp-world-work/jobs-out/LOWEND2/checks/selector-comparison.json).

Phép thử dựng cả bốn thế giới mất 33,11 giây trong Node thường và 33,06 giây với register. Hai tệp kiểm thử mới còn lại mỗi tệp dưới một giây ở cả hai chế độ trên máy Mac này.

Fixture I1e đã công bố lỗi khi đọc /proc trên Darwin, rồi giữ hai tiến trình hẹn giờ của chính lượt thử. Sau khi đối chiếu từng PID, cây cha và thư mục LOWEND2, hai tiến trình fixture đã được dọn và selector chạy tiếp. Ở hai lượt đối chứng độc lập, chỉ hai timer giả được phép tự thoát sau khi Node công bố kết quả assertion. Cùng lỗi hệ thống được giữ trong biên bản.

Selector chạy trọn từng tệp Pages. Khi một tệp đỏ, lượt đối chứng trên SHA gốc chỉ chạy các assertion đã báo. Với build_pages và NX75, phép so dùng trực tiếp chẩn đoán ứng viên do selector ghi, gồm vị trí, giá trị thực và giá trị mong đợi.

Ở NX188, assertion dòng 108 yêu cầu thấy ít nhất 3 tiến trình thuộc fixture. Selector, lần chạy riêng trên ứng viên và lần chạy trên bản gốc đều đếm được 1 bằng ps trên Darwin, và cùng trả false cho điều kiện đó. Cả ba lượt đều còn 0 tiến trình sau dọn. PID, thời điểm và RSS cụ thể của từng lần được giữ trong log gốc.

SELECTOR_FULL_SKIPPED · Diff đầy đủ so SHA ghim kích hoạt FULL do vượt ngưỡng chia sẻ. Theo phạm vi hotfix, primer chạy với --base 3f6909f79177fe60a8767b702d5e5c948a03a9cd --run --files-from E/direct-tests.txt --concurrency 1 --test-timeout 225000. Log định danh các tệp Darwin, các lỗi đã đối chứng, cùng từng tên assertion ở [checks/](/Users/macstudio/hp-world-work/jobs-out/LOWEND2/checks).

```text
TEST_SELECT_INFO base=3f6909f79177fe60a8767b702d5e5c948a03a9cd changed=27 selected=2311/2311 full="1165/2311 test bị chọn (> 50 %)" graph_ms=620 parsed=6361 reparsed=8
TEST_SELECT_INFO base=files changed=111 selected=237/2311 full=no graph_ms=648 parsed=6361 reparsed=1
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT pass=2294 fail=44 files=236 ms=2511938 skip=22
```

## Test oracles updated

Hàm `beforeLOWEND2(source,file)` hoàn nguyên từng hunk của sáu mô-đun runtime và kiểm tra mỗi hunk xuất hiện đúng một lần. Kiểm thử dùng cả LF, CRLF và nguồn bị sửa. [Mã hoàn nguyên](/Users/macstudio/hp-world-work/macq/wt/LOWEND2/tools/qa/lowend2/oracles.mjs)

- `tests/roadclear3_provenance.test.mjs:20` Trước đây đọc nguồn hiện hành rồi hoàn nguyên ROADCLEAR4. Nay hoàn nguyên chính xác LOWEND2 trước ROADCLEAR4 và ROADCLEAR3. SHA cũ và kiểm tra hunk thiếu/trùng giữ nguyên theo quyết định A3.
- `tests/roadclear4_provenance.test.mjs:10` Đầu vào trước đây là mã hiện hành, nay là mã trước A3 qua beforeLOWEND2. ROADCLEAR4 vẫn kiểm cùng SHA trên LF/CRLF và đột biến.
- `tests/roadclear4_clipping.test.mjs:9` Bản cắt lịch sử trước đây chỉ hoàn nguyên ROADCLEAR4. A3 thêm một lớp hoàn nguyên LOWEND2 trước khi chạy bản lịch sử, giữ nguyên so sánh hành vi của bộ cắt hiện hành.
- `tests/ltstadafu_artifacts.test.mjs:21` Thay đầu vào SHA hiện hành bằng mã trước A3 cho vòng kiểm kê nguồn. Giá trị SHA và hash payload gốc vẫn được kiểm.
- `tests/ltstadafu_artifacts.test.mjs:26` Sau khi chứng minh pin lịch sử, đưa SHA terrain hiện tại vào bản sao provenance trong RAM, như hai nguồn hiện tại khác. Validator đầy đủ và trường hợp làm giả của CIFIX77 vẫn chạy theo quyết định tái dùng bờ nước A3.

Incidental · Không thay asset, fixture kiểm đếm hoặc phiên bản của gói. js/main.js giữ 1.798 dòng.

## Tái hiện

Dựng từng checkout tại hai SHA ghi ở mục Bản dựng và phép đo bằng `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/qa/gpulock.mjs run -- node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. Để tái hiện một lượt, đặt HPW_LOWEND_TMP vào thư mục tạm riêng, đặt HPW_LOWEND_CANDIDATE vào gói ứng viên cho các hàng cô lập, sau đó chạy `node tools/qa/gpulock.mjs run --timeout-sec 900 -- node tools/qa/lowend2/capture.mjs <dist> <out> phone6 a1 1`. Chạy `python3 tools/qa/lowend2/summary.py <out>` khi đủ 30 lượt. Công cụ Node world.mjs nhận HP_TIER và LOWEND2_ROOT trỏ vào checkout cần đối chứng.

STATUS: GO
