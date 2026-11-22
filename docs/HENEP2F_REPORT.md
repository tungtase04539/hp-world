# HENEP2F · Quay lại năm nhịp của tập 2

Bản hình giao có **4.211 khung**, dài **140,366667 giây**. Sáu đoạn quay lại chiếm 881 khung. Cả 3.330 khung ở các cảnh khác trùng bản HENEP2 theo hai phép so SHA-256 độc lập, trên gói H.264 và trên các mặt phẳng YUV sau giải mã. Mỗi khung mới cũng trùng bản giải mã của đúng đoạn quay tương ứng.

| Nhịp | Khung đầu–cuối, tính cả hai đầu | Số khung | Khung đối chiếu trong `fix_contact.jpg` |
| --- | --- | ---: | --- |
| 1 · Công nhân cúi đầu | 0–188 | 189 | 149, 157, 177 |
| 7 · Điện Biên Phủ mất điện | 1440–1599 | 160 | 1542, 1543, 1573 |
| 18b · Hến ngẩng đầu | 3487–3741 | 255 | 3527, 3569, 3616 |
| 19 và 19b · Hai mẹ con dưới đèn | 3742–3875 và 3876–3914 | 134 + 39 | 3752, 3868, 3892 |
| 20 · Tối hôm sau | 3915–4018 | 104 | 3927, 3966, 3988 |

Ảnh đối chiếu có năm hàng. Mỗi hàng ghép ba cặp ảnh cùng số khung, bản HENEP2 bên trái và bản HENEP2F bên phải. Số khung trong báo cáo đếm từ 0.

## Hình và ánh sáng

**1 · Vũng sáng dưới chân công nhân.** Máy đi theo chú rồi dừng trước lúc cúi, giữ nguyên cùng một mảng vỉa hè trong cả lần tắt và lần sáng lại. Góc đầu đi từ +0,14 xuống −0,68 rad rồi trở về +0,14 rad. Đèn tắt hẳn ở khung 151 và sáng đủ ở khung 175. Vùng 168 × 120 pixel bắt đầu tại (375, 1335) có Y′ trung bình **203,92 → 44,32 → 199,84** ở ba khung trên ảnh đối chiếu. Người công nhân cao ít nhất 25,72% chiều cao ảnh trong suốt cảnh.

**7 · Mất điện.** Máy đứng yên nhìn dọc Điện Biên Phủ. Trong khung thấy bốn đầu đèn cần vươn, bốn vũng sáng, các mặt tiền cửa hàng và cửa sổ. Lớp quay che các cây gần trục máy. Cùng một tín hiệu cắt đầu đèn, vũng sáng, bảng hiệu, cửa sổ và phần tự phát sáng trong atlas mặt tiền. Riêng bầu trời giữ ánh sáng đêm. Trước và sau điểm cắt, hệ số điện của biển hiệu là 1 → 0, cường độ cửa sổ 1,10 → 0 và cường độ phát sáng lớn nhất của vật liệu mặt tiền 0,95 → 0.

| Mẫu từ MP4 giao | Thời điểm | Y′ trung bình toàn ảnh, mã 8 bit |
| --- | ---: | ---: |
| Khung 1542, ngay trước khi tắt | 51,400 giây | 81,1618 |
| Khung 1543, ngay sau khi tắt | 51,433 giây | 29,0550 |
| Khung 1573, sau một giây | 52,433 giây | 29,0630 |

Mốc 51,42 giây nằm giữa hai khung đầu tiên trong bảng. Tỉ số sau/trước là **35,80%**, đạt giới hạn 55%. Phép đo lấy trung bình toàn bộ 2.073.600 mẫu Y′ trong mỗi khung giải mã ở dải BT.709 TV. Nếu trừ mức đen 16, tỉ số là 20,03%. Tính độ chói tuyến tính theo BT.709 cho kết quả 0,152623 → 0,011774, bằng 7,71%. Trung bình 103 khung trước khi tắt là 81,1482. Trung bình 57 khung sau là 29,0556, cao nhất 29,0647.

**18b · Đèn Mẹ ở tiền cảnh.** Trục máy nhìn từ sau xuống 30°. Sau khi chừa chỗ phụ đề, tia qua tâm ảnh nghiêng 30,46–33,64°. Tính từ đỉnh đầu đến đế giày, Hến chiếm 45,83–50,44% chiều cao ảnh và mẹ chiếm 40,50–41,85%. Hến bắt đầu ngẩng ở mốc 117,63 giây, từ −0,57 lên +0,25 rad. Để thấy cả đầu đèn cao 9,4 m và vai hai mẹ con, lớp quay chiếu riêng phần kim loại và kính của chính mẫu Đèn Mẹ vào tiền cảnh. Tâm kính nằm tại 36% chiều ngang và 12% chiều cao ảnh. Nguồn sáng vẫn nằm ở đầu cột thật, đổi từ đỏ cam sang vàng ấm và chiếu xuống cả hai vai lẫn vỉa hè.

| Vùng đo RGB trong MP4, (x, y, rộng, cao) | Khung 3564 | Khung 3616 |
| --- | --- | --- |
| Vai Hến (531, 570, 24, 24) | 100,34 / 74,30 / 64,08 | 141,67 / 110,71 / 78,73 |
| Vai mẹ (735, 543, 21, 24) | 164,23 / 129,28 / 106,17 | 182,52 / 151,16 / 115,39 |
| Mặt đường (813, 1104, 60, 45) | 131,40 / 73,87 / 53,67 | 208,84 / 170,41 / 106,79 |

**19 và 19b · Ba dáng dưới đèn.** Máy thấp 0,27 m nhìn chếch từ sau. Đầu cần đèn thật cong xuống ở góc trên phải. Trong cả 173 khung, cằm mẹ hướng về ngực ở −0,790 rad, lưng trên gập thêm 0,30 rad và đầu Hến hướng lên +0,250 rad. Hai điểm đứng cách nhau 0,444 m. Góc quay ngang của cả hai đầu giữ nguyên. Phép thử giao tam giác trên hai cơ thể sau biến dạng ghi nhận 0 khung chạm hoặc xuyên trong cả 18b, 19 và 19b.

**20 · Hai người đi ngược chiều.** Máy thấp nhìn chéo ở cùng đoạn Điện Biên Phủ và cùng hướng máy với cảnh 5. Hến cúi −0,61 rad, công nhân cúi −0,55 rad. Đã xem đủ 104 khung của đoạn cuối. Hến hiện rõ suốt cảnh, tán lá ở ngoài đường đi của người. Đầu đèn nằm cách mép trên 6,95–18,45% chiều cao ảnh. Nó bắt đầu mờ ở khung 3967 (132,233 giây) và xuống 10% ở khung 3981.

## Chân, phụ đề và biển hiệu

Đế chân trụ khớp mặt đi với sai số lớn nhất dưới 0,000002 mm. Điểm thấp nhất của nhân vật chính ở mức 66,50% chiều cao ảnh, chừa ít nhất 33,50% phía dưới cho phụ đề. Đã rà 881 khung mới trong bản giao ở 1080 × 1920. Bộ dò gom 1.144 vệt đỏ thành 423 hình đại diện và lọc 177 hình cần đọc chữ hoặc kiểm hình dạng biển. Các vật đỏ dễ nhầm là cờ và biển cửa hàng, gồm cả biển nội thất và tủ bếp ở cảnh 20. Qua kiểm tra hình và danh sách vật thể vẽ, cả sáu đoạn đều sạch biển hoặc băng rôn khẩu hiệu đỏ.

## Kiểm hướng quay đầu

Chạy `node tools/promo/hen/check_yaw.mjs --ep2 --input E/retake/master --beats=1,7,18b,19,19b,20` trên dữ liệu từng khung của đúng sáu đoạn đã ghép. Trong mỗi ô, số trước là khoảng biến thiên tính bằng độ, số sau là số lần đảo hướng vượt ngưỡng của bộ kiểm. Cảnh 7 chỉ có đường phố.

| Beat | Actor | Frames | Head − hips ° | Head − torso ° | Head world ° | Hips world ° | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | cong_nhan | 189 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 1 | dan1 | 189 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 1 | dan2 | 189 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 7 | — | 160 | — | — | — | — | PASS |
| 18b | me | 255 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 18b | hen | 255 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 19 | hen | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | me | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | ong | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | ban_ca | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | cong_nhan | 134 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 19 | so_mi | 134 | 0.00 / 0 | 0.52 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | be_trai | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | be_gai | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | dan1 | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | dan2 | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19 | dan3 | 134 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | hen | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | me | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | ong | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | ban_ca | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | cong_nhan | 39 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 19b | so_mi | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | be_trai | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | be_gai | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | dan1 | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | dan2 | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 19b | dan3 | 39 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 20 | hen | 104 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 20 | cong_nhan | 104 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |

## Gói quay và bản giao

Gói thành phố dùng `hotfix/rel2-live` tại `e575d408f2437135ca8c08ccea98d34ef5f4a406`, gồm NOSLOGAN1 và bảy cư dân Meshy. Commit hợp nhất đầu tiên trên `fix/HENEP2F` là `65a5a9bed`, có cha thứ nhất `52cef6d60`. Các thay đổi sau hợp nhất thuộc công cụ quay và báo cáo.

Mỗi lần quay chạy qua gpulock trong Chromium headless. Sáu đoạn đều ghi `__hp.tier = 3`, `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` và canvas 1080 × 1920. Bản giao là H.264 High, BT.709 dải TV, yuv420p, CRF 15, 30 hình/giây, chỉ có luồng hình. Cả 27 khung mở cảnh đều là keyframe. Mỗi khung giữ đúng 512 tick trên thang 15.360 tick/giây.

| Tệp | Dung lượng | SHA-256 |
| --- | ---: | --- |
| `hen_tap2_picture_1080x1920.mp4` | 149.146.949 byte | `217eb8d86f7f3781b85689eac4145116cf0cc3975550cdd3ddd5196dbda3a448` |
| `fix_contact.jpg` · 1378 × 2363 | 763.486 byte | `2246b28cf162e02e482ab5dd263d92f71f6d247c2f3df270cf2441410b214280` |
| Bản hình HENEP2 dùng để ghép | 158.617.888 byte | `b3e22da989e7ae7010af72b28ccdf4b3ba1e780147832dabc2eed4011565db1f` |

## Tái lập

Từ worktree, dùng bản HENEP2 đã giao trong `jobs-out/HENEP2/` cùng timeline, rig và điểm đặt cột của tập 2. Dựng gói cục bộ, quay sáu đoạn, kiểm hướng, ghép hình và rà biển bằng các lệnh sau.

```sh
export HPW_NO_DEPLOY=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
node mac-kit/mac_gpulock.mjs run --timeout-sec 6200 -- node tools/promo/hen/shoot_b.mjs --retake --master
node tools/promo/hen/check_yaw.mjs --ep2 --input E/retake/master --beats=1,7,18b,19,19b,20
node tools/promo/hen/splice_b.mjs
node tools/promo/hen/audit_b.mjs --retake
```

## Hồi quy

Bộ thử chuyên phim `tests/promo1_*.test.mjs` đạt **94/94**. Bộ chọn hồi quy xét chín tệp công cụ và báo cáo, chọn 74/2.340 tệp. Lượt chạy 73 tệp trên Mac ghi 945 ca đạt, 8 ca lỗi và 10 ca được bộ thử tự bỏ qua. Bộ chọn tự cách ly tệp watchdog cần `/proc` trên Linux.

Hai lỗi dọn tiến trình NX79 và TSPORT đạt khi chạy lại riêng với kiểm tra quyền sở hữu PID. Ca MIG1 cũng đạt khi tiến trình phụ dùng thư mục làm việc của lần quay. Hai ca trình duyệt NXJc và NXJcc đạt 2/2 trong Chromium headless qua gpulock, với 15 phép đo trang thật và 54 phép đo trạng thái giao diện. Ca I1e tạo tiến trình cháu tách nhóm và dựa vào `/proc` để dọn, nên được lọc khỏi lượt chạy trên máy chung. Các ca tự bỏ qua còn lại phụ thuộc vào tệp đầu vào hoặc công cụ glTF của bộ thử.

Sáu ca hồi quy sau vẫn lỗi, cùng kết quả đã ghi trong báo cáo HENEP2.

| Bộ thử | Kết quả |
| --- | --- |
| Build Pages | Ảnh `D_portrait_man_ga.webp` có 10.650 byte, fixture chờ 42.648. |
| CIFIX112 (plain và preload) | Hai ca so khớp giá trị băm của bộ kiểm trường học. Giá trị hiện tại khác mốc đã ghim. |
| CIFIX76 | Giá trị băm của chứng cứ OPSQ khác mốc đã ghim. |
| RGCLEAN3b | Giá trị băm bảo vệ tệp khác mốc đã ghim. |
| NQOCFU | Bộ thử đế giày mạng tìm hàm `remoteSoleMatrices` trong mã hiện tại và thất bại. |
