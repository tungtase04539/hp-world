# PORTSHIP1 · Đội tàu cảng sông Cấm

Bản xem trước ngày 21/11/2026 trên nhánh `fix/PORTSHIP1`, từ `hotfix/rel2-live` tại `e1df8c5b1ca295f2e5616c88a01f8e51e610599d`. Chủ dự án duyệt hình trước khi phát hành.

## Nhìn từ thành phố

Từ đầu bến gỗ Bến Bính có thể nhìn qua đội tàu phục vụ ra tàu hàng và cần trục ven bờ. Từ kè Hoàng Diệu, người chơi đứng gần mũi tàu container 144 m. Từ cầu Hoàng Văn Thụ nhìn được hai dãy tàu và khoảng nước dành cho thuyền đi qua. Cảnh trong phim có thể quay lại ngay trong bản thành phố này.

Bộ ảnh ở `~/hp-world-work/jobs-out/PORTSHIP1/`.

| Tệp | Nội dung |
| --- | --- |
| `layout_topdown.jpg` | Sơ đồ 1980 × 1170, đường bờ và cầu theo dữ liệu game, 19 thân tàu đúng hướng, mã tra loại và chiều dài, đường đò, lối đi của thuyền người chơi và thước 100 m |
| `kit_sheet.jpg` | 2402 × 1885, mỗi hàng là một trong bảy kiểu tàu. Bốn cột cho thấy mạn phải và góc 3/4 từ mũi, ban ngày và ban đêm. Trong cùng một hàng, cả bốn hình dùng cùng tỷ lệ |
| `views.jpg` | 2034 × 3633, sáu cặp ảnh TIER 3 lúc 17:36 và 21:00, cùng một ảnh TIER 1 lúc 17:36 |
| `measurements/` | 13 khung hình sau thay đổi, hai ảnh gốc cùng góc bến, bản ghi bộ dựng hình và phép đo khi cố định chuyển động |
| `live/` | Phép đo cùng góc bến với giao thông và tác nhân của thành phố hoạt động |
| `tests/` | Kết quả từng tệp kiểm thử |

Tọa độ mắt tính bằng mét. Ở cả hai ảnh trên sông, người chụp đã lên thuyền điều khiển được của Bến Bính.

| Góc chụp | x | y | z | Góc nhìn dọc |
| --- | ---: | ---: | ---: | ---: |
| Đầu bến gỗ Bến Bính | −24 | 3,65 | −1009 | 58° |
| Bờ kè Hoàng Diệu | 150 | 3,90 | −985 | 59° |
| Trên cầu Hoàng Văn Thụ | −43,95 | 22,35 | −1091,5 | 62° |
| Trên thuyền Bến Bính | 0 | 1,93 | −1100 | 63° |
| Cầu bến hàng Hoàng Diệu | 286 | 4,40 | −1015 | 66° |
| Toàn cảnh sông Cấm | −225 | 183 | −870 | 56° |

## Bảy kiểu tàu

Hai tàu hộp cũ ở cầu cảng và x = 6500 được thay bằng 8 tàu hàng và 11 phương tiện nhỏ. Tàu tuần du ngoài khơi tiếp tục chạy theo quỹ đạo cũ. Ba tàu đầu buộc dây vào bờ, 16 phương tiện còn lại giữ vị trí neo để có thể lặp lại các góc quay. Bản xem trước dùng đội tàu tĩnh, không có lượt rời bến hay còi mới.

| Kiểu | Số chiếc | Dấu hiệu nhận biết |
| --- | ---: | --- |
| Tàu container ven biển | 4 | Lầu lái trắng ở đuôi, container nhiều màu cỡ 12,08 × 2,43 × 2,55 m xếp theo khoang, vách tôn gân và cửa có thanh khóa |
| Tàu hàng rời | 4 | Ba nắp hầm, hai cần trục boong có dây nâng, lầu lái và xuồng cứu sinh phía lái |
| Tàu lai dắt | 2 | Thân đầy, lầu lái phía trước, lốp đệm mạn và tời kéo phía lái |
| Sà lan và tàu đẩy | 2 | Khoang hàng thấp, mũi bè, tàu đẩy nhỏ ghép vào đuôi. Mỗi nửa có vỏ và vùng va chạm riêng |
| Ca nô hoa tiêu | 2 | Cabin màu cam, kính lái nghiêng, sàn làm việc ở mũi |
| Phà chở khách | 2 | Hai tầng, mái che, ghế và dãy cửa sổ dọc khoang khách |
| Thuyền cá gỗ | 3 | Mạn ốp ván, mũi vểnh, giàn lưới và dây chằng |

Thân tàu được dựng theo các mặt cắt ngang từ sống đến boong, có bụng loe, đường cong mép boong, dải sơn chống hà đỏ, dải mớn nước, lan can và cửa sổ tròn. Sơn, gỗ, thép, kính và chữ trên mạn dùng hai atlas canvas tự vẽ. Tên tàu là tên hư cấu, đi qua `contentTable`, `contentText` và `drawUiText`.

Đèn mạn trái đỏ và mạn phải xanh có chụp che, mỗi bên mở 112,5°. Đèn trắng cột buồm mở 225°, đèn trắng ở đuôi mở 135°. Mặt kính buồng lái và khoang ở tự phát sáng theo `NIGHT_U` của thành phố. Hai cần trục bờ có đèn làm việc. Mặt thép, vỏ container và phần tối của cửa sổ có mặt nạ riêng để giữ được màu đèn trong cảnh đêm.

## Vị trí trong game

Kích thước là dài toàn bộ × ngang, tính bằng mét. Góc 0° hướng đông, quay dương về bắc. Trục z âm hướng bắc. Với sà lan, chiều dài đã gồm tàu đẩy.

| Mã | Tên mạn | Kiểu | Dài × ngang (m) | x | z | Góc mũi |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| C01 | VẠT NẮNG | Tàu container | 144 × 23 | 203 | −1021 | 192° |
| C02 | MÂY SON | Tàu hàng rời | 122 × 19 | 366 | −1054 | 12° |
| C03 | DẢI LỤA | Tàu container | 132 × 23 | 536 | −1091 | 12° |
| C04 | VỆT TRĂNG | Tàu hàng rời | 119 × 19 | 104 | −1174 | 171° |
| C05 | THỀM GIÓ | Tàu container | 152 × 23 | 380 | −1257 | 18° |
| C06 | MÀU PHÙ SA | Tàu hàng rời | 106 × 19 | −165 | −1047 | 176° |
| C07 | NẾP SÓNG | Tàu container | 136 × 23 | −432 | −1169 | −9° |
| C08 | MƯA BẠC | Tàu hàng rời | 114 × 19 | 697 | −1232 | 198° |
| C09 | NÚT DÂY | Tàu lai dắt | 30 × 9,6 | 70 | −1070 | 151° |
| C10 | ÉN CHỚP | Ca nô hoa tiêu | 17 × 4,8 | 23 | −1039 | 23° |
| C11 | LƯỚI TƠ | Thuyền cá gỗ | 13 × 3,8 | 47 | −1138 | −14° |
| C12 | BỜ LÚA | Sà lan có tàu đẩy | 63 × 10,6 | 244 | −1196 | 20° |
| C13 | CHUYẾN BIẾC | Phà chở khách | 31 × 8,1 | 86 | −1003 | 188° |
| C14 | DÂY NÂU | Tàu lai dắt | 28 × 9,6 | 398 | −1115 | −18° |
| C15 | MẠN MỘC | Thuyền cá gỗ | 12 × 3,8 | −347 | −991 | 12° |
| C16 | TĂM BẠC | Ca nô hoa tiêu | 19 × 4,8 | −158 | −1148 | 11° |
| C17 | THÚNG THAN | Sà lan có tàu đẩy | 58 × 10,6 | −478 | −1016 | 175° |
| C18 | NẮNG ĐAN | Thuyền cá gỗ | 14 × 3,8 | 590 | −1126 | 26° |
| C19 | HIÊN MÂY | Phà chở khách | 29 × 8,1 | 598 | −1335 | 199° |

Hai cần trục bờ ở (221, −993) và (375, −1026). Sáu dây từ C01–C03 đến sáu bích neo đặt theo điểm đầu tiên đủ cao trên bờ. Khi dựng thế giới, mỗi thân được dò qua năm điểm ngang ở các lát cắt cách nhau tối đa 3 m bằng `groundHeightNoDeck` và `waterLevelAt`. Một thân chỉ được dựng và đăng ký va chạm khi dưới sống còn trên 0,18 m nước. Mớn nước tàu container và tàu hàng rời được chọn lần lượt là 2,55 m và 2,45 m cho lòng sông sâu 3 m của game.

Thân tàu dùng cùng các mặt cắt cho hình vẽ và va chạm. Biên va chạm mở thêm 1,85 m để bù phần mũi và đuôi nhô ngoài vòng va chạm của thuyền người chơi dài 6,8 m. Có 21 đa giác thân, tám chân cần trục và sáu bích neo.

| Đại lượng kiểm tra trên bản đồ và địa hình game | Kết quả |
| --- | ---: |
| Khoảng nước nhỏ nhất dưới sống | 0,45 m |
| Bán kính lớn nhất tính đến biên va chạm, trong vòng chơi 1588 m | 1477,47 m |
| Khoảng cách nhỏ nhất từ biên va chạm đến mép hình chiếu mặt cầu và đường dẫn Hoàng Văn Thụ | 16,23 m |
| Từ tim đường đò Bến Bính trong dữ liệu vận tải đến biên va chạm gần nhất | 47,33 m |
| Từ tim lối ra sông của thuyền người chơi đến biên va chạm gần nhất | 14,82 m |
| Khoảng hở nhỏ nhất giữa biên va chạm của hai tàu khác nhau | 8,72 m |

Các khoảng hở ngang được lấy mẫu tối đa mỗi 1,5 m. Thử thêm bằng bộ điều khiển phương tiện của game, thuyền xuất phát tại (−24, −1019), lái liên tục đến (740, −1280) và vượt đủ sáu chặng. Trong 38 lần áp sát riêng, từ mũi và ngang mạn của từng tàu, cả 19 thân đều chặn được thuyền.

## Hiệu năng

Bốn cụm dọc sông dùng chung một vật liệu. Mỗi cụm chỉ vẽ một mức chi tiết tại một thời điểm. Ngưỡng chuyển là 510 m trên TIER 3 và 270 m trên TIER 1. Ở xa vẫn có dáng thân, khối hàng, cabin, kính và đèn hành trình. Hai atlas màu và phát sáng có cạnh 1024 px trên TIER 3 và 512 px trên TIER 1. Tổng hình học bốn cụm nếu lấy toàn bộ mức gần là 45.584 tam giác trên TIER 3 và 32.208 trên TIER 1. Toàn bộ mức xa là 6.116 tam giác.

Cùng góc Bến Bính, trời quang, 17:36, mục tiêu 60 FPS và DPR 1. Mỗi lượt làm nóng 60 khung đã vẽ rồi đo 600 khung đã vẽ. FPS là số khung chia cho tổng thời gian. Draw call và tam giác là trung vị của toàn bộ lượt vẽ, kể cả hậu kỳ. Bộ đếm riêng gắn vào lệnh vẽ của từng cụm. Cả hai bản dùng cùng mã tài nguyên, thời điểm, góc máy và hạt giống ngẫu nhiên.

Chrome chạy ở cửa sổ thật trên Mac. Giá trị `__hp.gpu` là `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` trong tất cả các phép đo tại bến. `__hp.tier` thực đo là 3 ở 1280 × 720 và 1 ở 932 × 430. Cấu hình thứ hai dùng nhận diện Android và cảm ứng, với `IS_MOBILE=true`, `LITE=true`. Mốc 60 FPS trên điện thoại vật lý còn chờ đo trên thiết bị.

| Cảnh ở bến | TIER | FPS trước → sau | Draw call trước → sau | Tam giác trước → sau |
| --- | ---: | ---: | ---: | ---: |
| Cố định chuyển động | 3 | 59,29 → 59,58 | 149 → 152 | 1.432.190 → 1.454.760 |
| Cố định chuyển động | 1 | 59,29 → 59,35 | 166 → 169 | 542.408 → 559.334 |
| Giao thông hoạt động, lượt 1 | 3 | 59,29 → 59,35 | 162 → 166 | 1.475.223 → 1.500.213 |
| Giao thông hoạt động, lượt 1 | 1 | 59,40 → 59,00 | 177 → 180 | 568.080 → 585.004 |
| Giao thông hoạt động, lượt 2 | 3 | 59,35 → 59,70 | 163 → 166 | 1.477.823 → 1.500.035 |
| Giao thông hoạt động, lượt 2 | 1 | 59,41 → 59,52 | 177 → 180 | 568.080 → 585.002 |

Trung bình hai lượt có giao thông là 59,32 → 59,52 FPS ở TIER 3 và 59,40 → 59,26 FPS ở TIER 1. Mỗi lượt đo bản gốc và bản xem trước trong một lần khởi động thành phố riêng. Số lượt vẽ của các tác nhân đang chuyển động có thể thay đổi giữa hai phiên.

Đội tàu dùng 3 draw call ở góc bến, trên cả hai TIER. Góc kiểm tra thẳng đứng bao trọn 19 phương tiện dùng tối đa 4 draw call trong 36 khung của từng lượt. Với chuyển động cố định, tổng draw call toàn cảnh là 228 → 232 ở TIER 3 và 239 → 243 ở TIER 1. Chi phí cả đội nằm trong mức +30 và +10 do chủ dự án đặt.

## Kiểm thử

Tám tệp, 28 ca riêng, 33 lượt chạy thành công và 0 ca bỏ qua. Từng lệnh chỉ chạy một tệp.

| Tệp | Kết quả |
| --- | --- |
| `tests/lm/portship1_fleet.test.mjs` | 5/5 với `node --test`, 5/5 với `node --import ./tests/net/register.mjs --test`. Kiểm kê, nước và luồng, 7 kiểu × 3 mức chi tiết, đèn và cửa kính, ngân sách vẽ, lái thuyền, tàu tuần du |
| `tests/hvt1_bridge_clearance.test.mjs` | 3/3. Kiểm 154.240 mẫu lưu thông trên cầu, 0 vị trí bị chặn sai |
| `tests/riverbank1_shore_cover.test.mjs` | 6/6 |
| `tests/net/vehicles_feel.test.mjs` | 7/7 với bộ đăng ký mô-đun |
| `tests/horizon_silhouette.test.mjs` | 2/2 |
| `tests/gfx_perf_gate.test.mjs` | 3/3 |
| `tests/roadclear2_provenance.test.mjs` | 1/1 |
| `tests/hvt1_world_provenance.test.mjs` | 1/1 |

Quy tắc đóng gói hiện có chọn đủ sáu tệp chạy trong game, gồm năm tệp mới và `world.js`. Năm tệp mới qua kiểm tra nội dung bằng chính `releaseText` và `checkContent` của dự án. Trình duyệt đã chạy đường khởi động thực của thành phố, nhận đúng TIER và GPU, và hoàn tất mọi ảnh mà không ghi lỗi JavaScript hoặc biên dịch shader.

Công cụ tái lập là `tools/qa/portship1/capture.mjs`, gọi qua `node tools/qa/gpulock.mjs run --` lần lượt với `base`, `preview`, `sheets`, cùng thư mục ảnh và thư mục tạm. Dùng `HPW_NO_DEPLOY=1`, `HPW_GPU_SLOTS=1` và `PORTSHIP_HEADED=1`. Đo cảnh động dùng thêm `PORTSHIP_ANIMATE=1` và `PORTSHIP_STATS_ONLY=1`. Máy chủ xem trước chỉ nghe trên loopback ở cổng do hệ điều hành cấp.

## Test oracles updated

Quyết định của chủ dự án trong PORTSHIP1 ngày 21/11 là giữ tàu tuần du ngoài khơi và thay hai tàu hộp. Oracle ROADCLEAR2 trước đây băm toàn bộ `world.js`, bao gồm hai lệnh đặt tàu cũ. Trước điều chỉnh, kiểm thử dừng ở phép so sánh SHA trong `tests/roadclear2_provenance.test.mjs` dòng 12.

| Tệp và dòng sau thay đổi | Trước | Sau |
| --- | --- | --- |
| `tools/qa/roadclear/roadclear2_provenance.mjs:2` | Chỉ nhập thư viện assertion | Nhập thêm hàm hoàn nguyên đúng hai thay đổi của PORTSHIP1 |
| `tools/qa/roadclear/roadclear2_provenance.mjs:13` | Hoàn nguyên sáu đoạn xử lý mặt đường rồi so SHA | Khi thấy lời gọi đội tàu, hoàn nguyên hai đoạn đặt tàu trước, sau đó chạy đúng sáu bước và so với SHA cũ |

Hàm hoàn nguyên so khớp đúng một lần với nguyên văn từng đoạn. Toàn bộ `world.js` hoàn nguyên có SHA-256 `b3ce3740812833395f806375ab9c3c2f4700f3c0885662b83a6af4ed92e9f8f4`, trùng tệp gốc. Kiểm thử riêng đối chiếu cả thân hàm tàu cũ lẫn chuyển động ngoài khơi và bắt trường hợp sửa sai móc va chạm. `js/main.js` giữ 1798 dòng. Dữ liệu bản đồ sinh tự động giữ nguyên.
