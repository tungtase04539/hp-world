# HENFILM5 · Đội tàu sau lưng hai mẹ con ở Bến Bính

Trong toàn cảnh cuối, 17 chiếc tàu có phần thân hoặc cabin đọc được trước khi hình tối dần. Ở cảnh Hến bước tới cạnh mẹ, con số là 15–16. Cú nhìn theo tiếng còi chỉ thấy ca nô hoa tiêu **Tăm Bạc (C16)** với đèn trắng trên đỉnh cột.

📍 **Đầu bến gỗ Bến Bính, khoảng (−24, −1008). Nhìn về phía đông, xuôi sông Cấm dọc bến Hoàng Diệu.**

## Đội tàu trong thành phố

Nhánh `fix/PORTSHIP2` thêm 16 tàu và ba cẩu, đưa tổng số lên **35 tàu và năm cẩu**. Cả 16 tàu dùng bộ vỏ, cabin, sơn và đèn hành trình của PORTSHIP1. Mỗi tàu mới có tên hư cấu riêng trong bảng chữ sơn trên mạn.

| Vị trí | Tàu mới | Dấu mốc trong hệ tọa độ thành phố |
| --- | --- | --- |
| Neo chờ trong lòng sông | C20–C30, 11 chiếc | Từ thuyền cá Vảy Sương ở (77, −1044) đến tàu hàng Vân Nước ở (500, −1321). Các hàng neo nằm hai bên đoạn luồng cong. |
| Bến Hoàng Diệu | C31 Diềm Sóng và C32 Vành Tre | (661, −1139) và (770, −1169). Dây buộc dẫn tới bích trên bờ. |
| Vũng neo xa về hạ lưu | C33 Viền Mây, C34 Bờ Chớp, C35 Chỉ Bạc | (710, −1364), (805, −1304) và (848, −1210). Từ bến nhìn thấy cả dáng cabin và đèn ở lớp tàu xa. |

Ba cẩu mới đứng tại (527, −1062), (654, −1102) và (757, −1139). Năm cẩu dùng chung một lưới instancing, kể cả đèn làm việc. Năm vùng tàu dùng chung một vật liệu atlas, mỗi vùng chọn giữa lưới gần và lưới bóng dáng xa theo khoảng cách người chơi.

Thuyền người chơi chạy hết `BEN_BINH_PASSAGE` từ (−24, −1019), rồi thử tiếp cận mũi và mạn của cả 35 tàu. Khoảng hở nhỏ nhất dưới sống tàu là 0,45 m. Từ vỏ collider có đệm đến luồng Bến Bính còn ít nhất 14,82 m, đến tuyến phà 47,33 m và đến mép nhịp hoặc dốc cầu HVT 16,23 m. Hai vỏ có đệm gần nhất cách nhau 7,57 m. Bán kính lớn nhất của vỏ có đệm là 1.581,12 m, trong giới hạn chơi 1.588 m. Có 40 đa giác chắn vỏ, 10 bích neo và 20 chân cẩu. Bốn góc collider của cả 20 chân đều ở cao độ đất 2 m.

## Ảnh duyệt và chi phí tại đầu bến

`fleet2_views.jpg` ghép tám ảnh của game. Hai hàng đầu so sánh cùng máy trước và sau ở hoàng hôn và ban đêm. Hàng ba là kè Hoàng Diệu và toàn cảnh ban ngày sau khi thêm tàu. Hình chiếu từ trên cao chứa trọn đường bao của cả 35 vỏ. Hàng cuối so sánh Bến Bính ở TIER 1.

Chromium headless dùng khóa GPU của Mac. Canvas 1200 × 700, DPR 1, cùng hạt ngẫu nhiên và thời điểm **17 giờ 55**. Máy ở `(-24, 3.80, -1008)`, ngắm `(270, 5.40, -1130)`, góc nhìn đứng 33°. Giá trị `__hp.tier` khớp từng lượt. `__hp.gpu` trả về `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

| Tầng | FPS trước → sau | Lệnh vẽ cả phố¹ trước → sau | Cùng khung, ẩn → hiện đội tàu trước | Cùng khung, ẩn → hiện đội tàu sau | Chi phí đội tàu tăng |
| --- | ---: | ---: | ---: | ---: | ---: |
| TIER 3 | 27,69 → 30,69 | 96 → 97 | 94 → 97 (3) | 93 → 98 (5) | **+2** / +10 |
| TIER 1 | 25,45 → 29,98 | 95 → 97 | 92 → 95 (3) | 92 → 97 (5) | **+2** / +5 |

¹ Trung vị của 64 khung game. FPS dùng thời gian thực của cùng lượt, chịu ảnh hưởng tải máy dùng chung. Phép ẩn/hiện vẽ hai lần trong cùng một bước mô phỏng để tách chi phí đội tàu và cẩu khỏi giao thông cùng các vật thể khác. Bảng dùng hai lần chụp liền nhau dưới cùng khóa GPU. Hai lượt rà góc trước đó cũng đo được +2 lệnh ở mỗi tầng. FPS sau khi thêm tàu trong hai lượt ấy lần lượt là 26,22/24,68 và 14,07/13,60 (TIER 3/TIER 1).

## Bốn cảnh quay lại

Giữ đường đi, chỗ đứng trên sàn cao 2,05 m, động tác quay đầu của Hến, bộ da `hen_rigged` và mẹ `P1_l0_f0`. Cảnh 14 dùng góc nhìn đứng 38° thay cho 51°, hạ máy từ cao độ 4,31 m xuống 3,78 m rồi tiến nhẹ theo trục ngắm. Ở 15b, máy lùi cách hai mẹ con khoảng 22 m và hạ từ 5,55 m xuống 4,55 m. Góc nhìn 37° đặt dãy tàu vào hậu cảnh trong khi phần bến mở rộng quanh hai người.

| Cảnh | Khung trên bản giao, tính từ 0 | Hình và âm | Tàu đọc được¹ | Điểm thấp nhất của diễn viên² |
| --- | --- | --- | ---: | ---: |
| 14 | 3174–3299 | Hến đi tới chỗ mẹ, các hàng tàu phủ cả bốn phần tư ngang. | 15–16 | 61,11% |
| 14b | 3300–3425 | Ca nô C16, đèn trắng và một tiếng còi trầm từ bản phối. | 1 | 68,50% |
| 15 | 3426–3494 | Thấy nét mặt hai mẹ con và bàn tay mẹ khép vào tay Hến. | 1 | 67,72% |
| 15b | 3495–3614 | Hai người nhỏ trên bến, máy giữ yên khi trời chuyển xanh đêm. | 17 | 55,93% |

¹ Đo từng khung trước lớp fade. Ở kích thước 540 × 960, dùng bộ đệm độ sâu của chính thành phố, diễn viên và cầu bến để đếm phần tàu còn lộ. Một chiếc cần ít nhất 100 điểm ảnh và trải tối thiểu 12 × 4 điểm ảnh, tương đương 400 điểm ảnh và 24 × 8 ở kích thước giao. Mỗi tàu có một ID riêng. Ở đầu, giữa và cuối hai góc rộng, mỗi phần tư ngang đều có ít nhất một chiếc đạt ngưỡng. Lượt kiểm nằm ngoài khung hình phát hành.

² Chiếu các đỉnh đã biến dạng của từng diễn viên, gồm tóc, tay và giày. Trong 441 khung quay lại, điểm thấp nhất là 68,50% chiều cao, phía trên dải phụ đề bắt đầu ở 70%. Ở 15 và 15b, sai số lớn nhất giữa hai bề mặt da khi nắm là 3,08 mm. Không khung nào có hai thân xuyên nhau.

Ca nô C16 ở (−158, −1148). Đèn trắng trên đỉnh cột ở cao độ 7,17 m, chiếu xuống gần điểm ảnh (497, 758) trên bản dọc. Lấy mẫu màu RGB ở khung 3300, 3365 và 3425 xác nhận cả ba lần thấy điểm đèn sáng hơn nền. Bản phối được giữ nguyên đến hết hình, kể cả tiếng còi xa duy nhất trong 14b.

`endbg.png` lấy từ cùng máy và cùng đội tàu ở 15b vào cuối chạng vạng (18 giờ 26). Cả hai diễn viên được rút khỏi cảnh trước khi vẽ. Tấm nền RGB có đủ 17 tàu đọc được và để trống mặt bến ở giữa. `final_strip.jpg` lấy trực tiếp từ các khung 3174, 3266, 3314, 3408, 3430, 3484, 3538, 3598 của bản MP4 đã ghép.

## Kiểm tra bản giao

Bộ kiểm HENFILM3 đạt **PASS trên 20 cảnh, 3.615 khung**. 3.174 khung đầu dùng dữ liệu diễn lại với đúng gói HENFILM4. 441 khung cuối đo xương ngay khi ghi hình. Cả Hến và mẹ đều có **0 lần đảo chiều vượt 6°** ở cả bốn phép đo trong bốn cảnh cuối.

Hai bản MP4 dài **120,500 giây**, 1080 × 1920, 30 fps, H.264 CRF 15, yuv420p. Có đủ 20 mốc cắt vào khung khóa. Mỗi khung dài 512 tick ở timebase 1/15360. Cả 20 đoạn x264 ghi CRF 15,0. Đã so từng gói H.264 của khung 0–3173 với HENFILM4 và từng khung YUV giải mã của cả hai bản giao với chuỗi take. Fade bắt đầu ở khung 3585 (119,5 giây). Mọi điểm ảnh khung 3614 đều đen YUV (16, 128, 128).

Bản nghe thử lấy từ `promo/hen/ep1b/mix.wav` và dùng ALAC stereo 48 kHz. Giải mã đến hết hình cho 5.784.000 mẫu mỗi kênh. SHA-256 của PCM trùng bản phối tại `d5d372a77534f357ed3a2687aa7dc84015cede8b035cea0f708485056c8d2f01`.

| Tệp trong thư mục HENFILM5 | SHA-256 |
| --- | --- |
| `hen_tap1A_picture_1080x1920.mp4` | `632f0476f7e31e78c3fc5ee718e3552ff349c0ca88e196871c199ab8cf627194` |
| `hen_tap1A_picture_1080x1920_preview_with_audio.mp4` | `f4c91128eea22f9c6570b8e91b68f630af5154bd90a565cfd7ddf725b6e0e8fb` |
| `endbg.png` | `6f3b43ff4b996c839a513ab5c2eeab6ccb1db674a27ca4271ab5d923fa38e721` |
| `final_strip.jpg` | `46ab2fc928a02531af110111a69e24a487a393adac35e2a9049959adfdf96205` |
| `fleet2_views.jpg` | `8c543b9c0c7fc1ec73ad80106523de095e9f112334a4c395fab0f684defa296b` |

## Nguồn và cách tái lập

Nhánh sản phẩm `fix/PORTSHIP2` ở `5ae893de1e3b1873df7aa2b54fb2218463cc353a` bắt đầu từ `hotfix/rel2-live` `d8714e2ea8573cbf4e13c3b24947198162f38fa1`. Nhánh phim kế thừa `fix/HENFILM4` tại `859e60c807bffcc71b741444b6075c0e8a9e6864` rồi gộp nhánh sản phẩm. Bản dựng thành phố dùng để ghi hình là `910876ac5eef80fc89fa87f28177de8fce81fdd2`. SHA-256 của hình HENFILM4 dùng làm nguồn là `108e3b6636bd8943af25f7fd28ce227952166b2b18e98a8a3fb9941db2d68cc9`.

Các lệnh chạy trong worktree, lần lượt trên một suất GPU. Hai thư mục bản dựng và các take nằm trong `E/`.

```sh
qa_tmp=$(mktemp -d "$HOME/hp-world-work/tmp/HENFILM5.XXXXXXXX") || exit 1
export TMPDIR="$qa_tmp" HPW_NO_DEPLOY=1 HPW_MAC_GPU_SLOTS=1
node tools/build_pages.mjs --commit 910876ac5eef80fc89fa87f28177de8fce81fdd2 --out E/fleet-city
node tools/build_pages.mjs --commit 5bc7978262fac09cc699c4265117488cb55000cc --out E/h4
node mac-kit/mac_gpulock.mjs run --timeout-sec 900 -- node tools/qa/portship2/views.mjs before d8714e2ea8573cbf4e13c3b24947198162f38fa1
node mac-kit/mac_gpulock.mjs run --timeout-sec 900 -- node tools/qa/portship2/views.mjs after 5ae893de1e3b1873df7aa2b54fb2218463cc353a
node mac-kit/mac_gpulock.mjs run --timeout-sec 900 -- node tools/promo/hen/shoot.mjs --mode motion --replay-h4 --only 1,2,3,4,5,6,7,7b,7c,8,9,10,11,12,13,13b --out E/finale
node mac-kit/mac_gpulock.mjs run --timeout-sec 900 -- node tools/promo/hen/shoot.mjs --mode master --only 14,14b,15,15b --out E/finale
node tools/promo/hen/check_yaw.mjs --input E/finale
node tools/promo/hen/splice_fleet.mjs E/finale
rmdir "$qa_tmp"
```

## Hồi quy

Chạy lần lượt **53 tệp, 545 ca đạt**. Phạm vi gồm đội tàu, vật cản thuyền, cầu HVT, cache phố, nguồn gốc, chữ trên mạn, NPC, máy quay, đồng hồ, mã hóa và bộ kiểm phim. Các fixture Chromium được chọn chạy headless dưới khóa GPU. Lượt có 15 tệp fixture và bộ kiểm liên quan trong đó có E9, NQFIX3, G17b, NX276, NXJDF, G9, XB2c, NX134 và NXJc. Bài kiểm đội tàu và bài kiểm góc máy bản A đều đạt ở cả chế độ Node thuần và chế độ nạp trước `tests/net/register.mjs`.

`test_select` báo `full=false` ở cả hai lượt. Trên cây đã gộp, 743 tệp khớp đường dẫn sản phẩm, 103 khớp đường dẫn phim, tổng 753 tệp phân biệt. Danh sách rộng vì nhiều bộ kiểm quét toàn bộ nguồn hoặc dùng chung tên `session.mjs`. Theo phạm vi HENFILM4, lượt chạy lấy các tệp sửa và hồi quy liên quan.

## Test oracles updated

- `tests/lm/portship1_fleet.test.mjs:33` và `:104`. Theo HENFILM5 phần A, đội cũ có 8 tàu dài từ 100 m, 11 tàu ngắn, 3 thuyền cá và 4 vùng lưới. Bố trí mới có lần lượt 11, 24, 5 và 5. Phép thử nay còn kiểm tra đủ 35 tên, 5 instance cẩu, 20 chân cẩu và mức tăng lệnh vẽ trên hai tầng. Giữ các ngưỡng độ sâu và khoảng cách cũ.
- `tests/promo1_hen_a.test.mjs:37` và `:39`. HENFILM5 phần A tăng đội thật từ 19 lên 35 tàu. Phép thử chiếu toàn bộ đường bao của cả 35 tàu ở từng khung trong 348 khung máy nâng của cảnh 12. Hình cảnh 12 trên bản giao lấy nguyên từ HENFILM4.
- `tests/roadclear1_provenance.test.mjs:23` (nhánh sản phẩm) và `:26` (nhánh phim). Phép hoàn tác cũ bóc hai dòng đã duyệt của NQFENCE1 và STAIRCAM1. Nay còn bóc đúng một lần từng dòng nguồn đã duyệt của đội tàu. Trên nhánh phim, bóc thêm đúng ba dòng sạp cá của HENFILM4/FISHSTALL1. SHA-256 gốc `b0f304678f551c9a3bfb09daa9975f131c3414be7dcd2d3451c93e537942ee8e` vẫn là điểm so cuối cùng.

## Incidental

Nhánh sản phẩm ghi thêm sáu dòng vào `js/gfx/street_qa/plans.js` để cache phố nhận bảng tên tàu, bốn module PORTSHIP và phụ thuộc `js/sharp.js`. Cả sáu dòng đã có ở HENFILM4 từ lần bổ sung cache cho FISHSTALL1. `KNOWLEDGE.md` nối một dòng §8e cho PORTSHIP2. Cả chín tệp thuộc danh sách bảo vệ HENFILM4 và `js/mapdata.js` khớp từng byte với base live. `js/main.js` có 1.798 dòng, Git blob `04a52496d81be72c8195146c7867d2e580949116`.
