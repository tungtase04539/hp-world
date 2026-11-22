# HENEP2 · Đèn đường không thích cúi đầu

Bản hình có **4.211 khung** tại 30 hình/giây, dài **140,367 giây**. Bản nghe thử dài **140,87 giây**, dùng trọn bản phối và phụ đề chủ phim giao. Cả hai bản là H.264 1080 × 1920, BT.709, yuv420p, CRF 15. Mốc 21 trong timeline nằm đúng tại `picture_end` và có thời lượng bằng 0. Bản nghe thử kéo dài khung đen cuối thêm 15 khung để giữ phần đuôi âm thanh.

Các tệp giao nằm trong `~/hp-world-work/jobs-out/HENEP2/`. Contact sheet chọn một khung trong bản MP4 của mỗi cảnh và ghi mốc bắt đầu.

| Tệp | Byte | SHA-256 |
| --- | ---: | --- |
| hen_tap2_picture_1080x1920.mp4 | 158.617.888 | b3e22da989e7ae7010af72b28ccdf4b3ba1e780147832dabc2eed4011565db1f |
| hen_tap2_preview_with_audio.mp4 | 167.241.539 | 638b106ce04a3c004ad9c5e567d75a958c4601875c4c9b788fdc7186f984b362 |
| hen_tap2_contact.jpg | 671.379 | 664d52d1c943babd96463c81040a70c6fa6f84ac50596452ac47bb4b94b2f145 |

## Thành phố và thời gian dựng

SHA của gói thành phố là `4ae890b1e3a1a6842d6930f15ede156768ace7f9`. Tại lần chốt máy, hotfix/rel2-live đã nhận NOMURAL1. NOSLOGAN1 vẫn ở nhánh riêng. Mọi cảnh quay qua đồng hồ 30 Hz trong Chromium headless, DPR 1, `__hp.tier = 3`, `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Mỗi lần mở máy quay đều đi qua gpulock. Tổng thời gian đặt cảnh, vẽ, đo và mã hoá các take được sử dụng là **759,1 giây**. Các khung hồi tưởng được kiểm SHA-256 và chép nguyên từ bản quay cảnh 4.

Gói hình không có track âm thanh. Bản nghe thử ghép `mix.wav` bằng ALAC và cháy chữ từ `caps.ass` bằng libass. SHA-256 PCM giải mã từ bản nghe thử trùng bản phối gốc, `1e359b139ea245d4c3751143b56f93a8b80b00206252d1f633291332b1485ead`. Đồng hồ hiển thị của bản hình có đúng một khung mỗi 512 tick ở thang 15.360 tick/giây.

## Dò đèn trước khi quay

Ảnh và số đo nằm ở `probe/`, cùng `probe.md` trong thư mục giao phim. Ảnh 01–02 giữ nguyên máy ở Điện Biên Phủ. Tắt một cột làm cường độ lưới của cột ấy từ 0,085 về 0 và RGB tuyến tính mặt đường từ (0,09317; 0,06133; 0,03505) về (0; 0; 0). Cột kế giữ nguyên 0,085 và RGB (0,09306; 0,06129; 0,03501). Đầu đèn, quầng và instance vũng sáng đều theo đúng cột. Ảnh 07–09 cho thấy hai đầu đèn riêng rẽ.

Ảnh 03 giữ cửa sổ ở 1,1 khi tắt hết L. Ảnh 04 giữ nguyên máy, tắt thêm W trong một khung. 18 vật liệu mặt tiền dùng chung atlas. Vì thế cảnh 16–16b dùng phương án ba đợt trong NOTES, bật kính rồi hai nhóm mặt tiền cách nhau 0,30 giây. Tất cả cảnh cần luật theo từng người dùng lớp đèn từng cột. Màu đỏ cam chuyển vàng ở 18b chỉ tác động lên đầu đèn, quầng, vũng và nguồn lưới của Đèn Mẹ.

**Đèn Mẹ** là cobraI ở Phố Tam Bạc sát Nguyễn Thượng Hiền. Tọa độ (x, y, z) chân cột **(−432,918; 2,250; −736,597)**, đầu đèn **(−434,444; 11,650; −735,228)**. Ảnh 05 là góc ngước. Mốc đầu tiên nằm giữa phố, cách cobraI gần nhất 29,6 m. Vị trí đã chọn cách tim ngã giao 14,6 m. Đã cập nhật tên địa điểm trong bảng quay của KICH_BAN và NOTES. Ảnh 06 đo tuyến Phố Tam Bạc way 962470755 sâu 102 m. Nhóm người đóng ở mốc 98 m để cột gần nhất trong cảnh 12 có cần vươn nhìn thấy được.

Ở cảnh 2–2b, bộ bố trí phố trực tiếp trả về hai cột chắn gần Nhà hát nhất ở **(−84,909; 2,250; 9,161)** và **(−86,380; 2,250; 9,453)** trên Phan Bội Châu. Hai cột cách mốc kịch bản khoảng 86 m. Phim lấy ban công và cặp cửa vòm ở hông Nhà hát rồi cắt sang đúng đoạn hè này. Lớp phim nạp mẫu hình học `bollard` và đúng tư thế của hai hàng trong `probe/kerb.json`. Bé trai dùng da và xương riêng, chạy vòng bằng `Skip_Forward` của bộ chuyển động bé gái vì GLB của bé trai thiếu clip đó. Ba cư dân phố giữ một tư thế đứng hoặc dùng chu kỳ đi. Riêng cảnh 16c dùng phương án đặt năm rig tại chỗ vì vậy có thể ấn định góc cúi của từng người. Hai phương án ghi trong NOTES được dùng ở 16–16b cho cửa sổ và 16c cho người đi bộ.

## Mốc đèn trên tiếng thật

Đếm khung từ 0. Mỗi mốc được đặt ở mẫu 30 Hz đầu tiên tại hoặc sau thời điểm trong timeline.

| Cảnh | Giây | Khung | Dấu hiệu |
| --- | ---: | ---: | --- |
| 1 | 5,01 | 151 | cột trên đầu chú công nhân tắt (chú cúi ngay trước đó), sáng lại sau 0,8 s khi chú vội ngẩng |
| 3 | 19,15 | 575 | CHỈ cột đèn cầu trên đầu người bên hồ tắt |
| 4 | 26,93 | 808 | ĐÈN MẸ tắt khi mẹ cúi; sáng lại ngay trước chữ "Vào tới nhà" |
| 4 | 28,64 | 860 | mẹ ngẩng, ĐÈN MẸ sáng lại |
| 5 | 38,61 | 1159 | cột trên đầu Hến tắt dần theo bước (bắt đầu) |
| 7 | 51,42 | 1543 | MẤT ĐIỆN toàn phố L0 W0 trong 1 khung |
| 16 | 93,83 | 2815 | điện về, W 0→1 theo đợt (0 / +0,3 / +0,6 s); đèn đường chỗ có người vẫn 0 |
| 17 | 107,29 | 3219 | cô bán cá ngẩng nửa chừng, cột trên đầu cô chớp 0→0,8 trong 0,5 s rồi về 0 khi cô cúi lại |
| 18b | 117,63 | 3529 | Hến bắt đầu ngẩng; ĐÈN MẸ bắt đầu ấm từ đỏ cam |
| 18b | 120,43 | 3613 | ĐÈN MẸ đạt vàng ấm đầy |
| 20 | 132,23 | 3967 | cột trên đầu Hến tắt dần |
| 20b | 134,86 | 4046 | mẹ cúi một nhịp, ĐÈN MẸ tắt |
| 20b | 136,06 | 4082 | mẹ ngẩng, ĐÈN MẸ sáng, mẹ vào ngõ |

## Hình và chuyển động

Bộ kiểm HENFILM3 đọc phương vị đầu, hông và ngực trên mọi khung, gồm diễn viên vào trễ hoặc ra giữa cảnh. **27/27 cảnh PASS.** Bảng ghi biên độ theo độ và số lần đảo chiều. Mức thấp nhất của đế giày trong khung là 66,50% chiều cao từ trên. Sai số lớn nhất giữa đế giày và mặt đi bộ nhỏ hơn 0,001 mm. Trong 93 khung bé gái giữ vạt áo, khoảng cách lớn nhất từ mép da bàn tay tới áo là 6,0 mm. Phép giao tam giác giữa hai nhân vật ghi 0 khung xuyên nhau. Ở 18b, 19 và 19b, bộ kiểm cũng lấy bề mặt da đã biến dạng của hai mẹ con trên từng khung, đối chiếu với tư thế của bản quay. Cả ba cảnh có 0 lần xuyên nhau.

Sáu vùng mặt trích từ bản hình ở 11, 12, 17 và 19 nằm trong tệp giao `docs/kiem_mat.jpg`. Có thể nhìn thấy mắt bé gái và ông trong lúc mất điện, cô bán cá lúc ngẩng nửa chừng, rồi hướng nhìn trái ngược của hai mẹ con dưới Đèn Mẹ.

| Beat | Actor | Frames | Head − hips ° | Head − torso ° | Head world ° | Hips world ° | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | cong_nhan | 189 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 1 | dan1 | 189 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 1 | dan2 | 189 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 2 | ban_ca | 97 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 2 | dan1 | 88 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 2b | dan1 | 76 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 3 | dan2 | 205 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 4 | me | 347 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 5 | hen | 278 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 5 | be_gai | 62 | 0.20 / 0 | 2.50 / 0 | 0.00 / 0 | 0.20 / 0 | PASS |
| 5 | be_trai | 62 | 2.50 / 0 | 2.50 / 0 | 97.86 / 0 | 100.36 / 0 | PASS |
| 6 | hen | 160 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 7 | — | 160 | — | — | — | — | PASS |
| 8 | hen | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | me | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | ong | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | ban_ca | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | cong_nhan | 173 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 8 | so_mi | 173 | 0.00 / 0 | 0.52 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | be_trai | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | be_gai | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | dan1 | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | dan2 | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 8 | dan3 | 173 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | hen | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | me | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | ong | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | ban_ca | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | cong_nhan | 91 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 9 | so_mi | 91 | 0.00 / 0 | 0.51 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | be_trai | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | be_gai | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | dan1 | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | dan2 | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 9 | dan3 | 91 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | hen | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | me | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | ong | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | ban_ca | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | cong_nhan | 188 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 10 | so_mi | 188 | 0.00 / 0 | 0.52 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | be_trai | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | be_gai | 188 | 2.50 / 0 | 2.50 / 0 | 28.65 / 0 | 28.65 / 0 | PASS |
| 10 | dan1 | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | dan2 | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | dan3 | 188 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 11 | hen | 93 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 11 | be_gai | 93 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 12 | hen | 86 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 12 | ong | 86 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | hen | 131 | 0.00 / 0 | 0.88 / 0 | 72.77 / 0 | 72.77 / 0 | PASS |
| 13 | me | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | ong | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | ban_ca | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | cong_nhan | 131 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 13 | so_mi | 131 | 0.00 / 0 | 0.51 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | be_trai | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | be_gai | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | dan1 | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | dan2 | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13 | dan3 | 131 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | hen | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | me | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | ong | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | ban_ca | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | cong_nhan | 18 | 1.04 / 0 | 2.50 / 0 | 0.00 / 0 | 1.04 / 0 | PASS |
| 13b | so_mi | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | be_trai | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | be_gai | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | dan1 | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | dan2 | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 13b | dan3 | 18 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 14 | hen | 213 | 2.50 / 0 | 2.50 / 0 | 1.09 / 0 | 3.59 / 0 | PASS |
| 14 | me | 213 | 2.50 / 0 | 2.50 / 0 | 8.43 / 0 | 10.93 / 1 | PASS |
| 14 | ong | 213 | 2.50 / 0 | 2.01 / 0 | 5.44 / 0 | 7.94 / 1 | PASS |
| 14 | ban_ca | 213 | 2.50 / 0 | 2.50 / 0 | 8.43 / 0 | 10.93 / 0 | PASS |
| 14 | cong_nhan | 213 | 2.50 / 0 | 2.50 / 0 | 8.43 / 0 | 10.93 / 0 | PASS |
| 14 | so_mi | 213 | 2.50 / 0 | 2.50 / 0 | 8.43 / 0 | 10.93 / 0 | PASS |
| 14 | be_trai | 213 | 2.50 / 0 | 2.50 / 0 | 5.44 / 0 | 7.94 / 1 | PASS |
| 14 | be_gai | 213 | 2.50 / 0 | 2.50 / 0 | 1.09 / 0 | 3.59 / 0 | PASS |
| 14 | dan1 | 213 | 2.50 / 0 | 2.50 / 0 | 8.43 / 0 | 10.93 / 0 | PASS |
| 14 | dan2 | 213 | 2.50 / 0 | 2.50 / 0 | 8.43 / 0 | 10.93 / 0 | PASS |
| 14 | dan3 | 213 | 2.50 / 0 | 2.50 / 0 | 8.43 / 0 | 10.93 / 0 | PASS |
| 15 | hen | 154 | 0.00 / 0 | 0.00 / 0 | 180.00 / 0 | 180.00 / 0 | PASS |
| 15 | me | 154 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 15 | ong | 154 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | ban_ca | 154 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | cong_nhan | 154 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 15 | so_mi | 154 | 0.00 / 0 | 0.53 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | be_trai | 154 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | be_gai | 154 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | dan1 | 154 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | dan2 | 154 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | dan3 | 154 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 16 | me | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | ong | 137 | 2.50 / 0 | 2.01 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | ban_ca | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | cong_nhan | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | so_mi | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | be_trai | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | be_gai | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | dan1 | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | dan2 | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16 | dan3 | 137 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | me | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | ong | 143 | 2.50 / 0 | 2.01 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | ban_ca | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | cong_nhan | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | so_mi | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | be_trai | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | be_gai | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | dan1 | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | dan2 | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16b | dan3 | 143 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16c | dan1 | 95 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16c | dan2 | 95 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16c | dan3 | 95 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16c | cong_nhan | 95 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 16c | ong | 95 | 2.50 / 0 | 2.01 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 17 | hen | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | me | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | ong | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | ban_ca | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | cong_nhan | 178 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |
| 17 | so_mi | 178 | 0.00 / 0 | 0.52 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | be_trai | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | be_gai | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | dan1 | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | dan2 | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 17 | dan3 | 178 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 18 | me | 129 | 0.00 / 0 | 0.00 / 0 | 17.76 / 1 | 17.76 / 1 | PASS |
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
| 20b | me | 192 | 2.50 / 0 | 2.50 / 0 | 0.00 / 0 | 2.50 / 0 | PASS |

## Kiểm biển đỏ

Đã giải mã toàn bộ 4211 khung hình gốc và 4226 khung bản nghe thử. Bộ rà theo vùng đỏ liên thông, đối chiếu các vùng theo khung liên tiếp và giữ hình đọc rõ nhất của mỗi chuỗi. Bản hình có 3124 chuỗi ứng viên và bản nghe thử có 3214. Lớp máy quay cũng đo số lần một mesh khẩu hiệu đã nhận diện còn có thể vẽ.

Bộ quét kiểm mọi điểm ảnh ở 1080 × 1920 trước khi gom ô 3 × 3. Đã xem 736 vùng đại diện có đặc điểm giống bảng và chữ trong bản hình, cùng 249 vùng đại diện cần xem thêm sau khi ghép phụ đề. Ảnh trích ở độ phân giải gốc cho thấy bảng đỏ chữ vàng tại đầu ngõ ghi “Trường Trung học Phổ thông Lương Thế Vinh”. Các biển buôn bán đọc được gồm điện máy, trung tâm ngoại ngữ, nội thất, in ấn và phở. Những vùng đỏ khác gồm cờ, ô chợ, gạch, mũ và áo phản quang. Lượt OCR bổ sung ở 2 hình/giây lấy 281 ảnh. Không phát hiện bảng cổ động hoặc băng rôn khẩu hiệu đỏ ở cả hai bản. Tổng số lần mesh khẩu hiệu đã nhận diện lọt vào lớp máy quay là **0**.

## Cảnh quay và đường tìm trong trò chơi

Tọa độ trong bảng là (x, z) theo mét. Thời gian là mốc TTS trong timeline.

| Cảnh | Giây | Địa điểm thật | Người chơi tìm đến |
| --- | ---: | --- | --- |
| 1 | 0,00 | Điện Biên Phủ, cột (230,4; −462,1) | Đi dọc phố tới dãy đèn đối diện khối nhà kính. Cột kế tiếp ở (263,3; −461,9). |
| 2 | 6,27 | Chợ Sắt, Nhà hát lớn, Phan Bội Châu | Tìm sạp cá đầu dãy trên hè Quang Trung (−1115,6; 276,6). Từ mặt Nhà hát ở Trần Hưng Đạo, đi khoảng 86 m về phía tây bắc tới hai cột chắn trên Phan Bội Châu. |
| 2b | 12,45 | Hai cột chắn Phan Bội Châu | Đứng bên mép hè ở (−84,9; 9,2). Cột kế cách 1,5 m về phía tây. |
| 3 | 14,98 | Hồ Tam Bạc, đèn cầu (−1027,8; 292,2) | Từ Chợ Sắt đi về hồ. Theo lối lát caro và lan can xanh tới cột nhiều đèn cầu. |
| 4 | 21,83 | Đầu ngõ nhà Hến, Đèn Mẹ | Theo Nguyễn Thượng Hiền từ Bến Bính ra sông. Đến Phố Tam Bạc, rẽ phải tới cột cobraI đầu tiên. |
| 5 | 33,40 | Điện Biên Phủ phía đông | Theo dãy cửa hàng về phía đông, qua cột ba cầu gần x=763 rồi cột cần vươn x=796. |
| 6 | 42,66 | Kè Phố Tam Bạc, cách Đèn Mẹ 72 m | Từ cột đi về phía đông nam, giữ lan can sông ở bên phải và lần theo mép gạch. |
| 7 | 47,97 | Điện Biên Phủ, dãy nhà gần cột công nhân | Trở về đoạn x=230, nhìn dọc hàng cửa kính về phía đông. Máy cao nhìn xuống dãy phố ấy. |
| 8 | 53,31 | Bờ sông Tam Bạc, cách Đèn Mẹ 98 m | Đi theo Phố Tam Bạc về đông nam từ ngã Nguyễn Thượng Hiền. Hến đứng sát bậc hè và lan can. |
| 9 | 59,07 | Cạnh hàng rào trong ngõ Tam Bạc | Tại điểm tụ tập, nhìn về mép lan can chỗ chú sơ mi đứng gần Hến. |
| 10 | 62,11 | Lòng ngõ cạnh kè Tam Bạc | Từ mép hè nhìn về nhóm dưới tán cây. Bé gái tiến từ phía lan can tới cạnh Hến. |
| 11 | 68,40 | Mé ngoài vỉa kè, (−381,6; −652,8) | Đứng đối diện bậc vỉa ở điểm 98 m, nhìn về hai người. |
| 12 | 71,48 | Ông và Hến ở kè, rồi cobraI (−394,5; −684,4) | Từ chỗ hai ông cháu nhìn ngược đường về miệng ngõ. Đây là cột cần vươn gần họ nhất. |
| 13 | 76,27 | Đầu hàng dọc kè Tam Bạc | Về điểm tụ tập 98 m, quay mặt về hướng Nguyễn Thượng Hiền. |
| 13b | 80,66 | Chỗ Hến cất còi dẫn đường | Đi cùng hướng với đầu hàng, dọc lan can về Đèn Mẹ. |
| 14 | 81,26 | Ba đoạn mép hè trên cùng một đường ven sông | Từ mốc 93 m đi ngược về nhà, qua mốc 49 m và bậc thật gần mốc 18 m. |
| 15 | 88,35 | Miệng ngõ dưới Đèn Mẹ | Ra ngã Nguyễn Thượng Hiền, tìm đúng thân cobraI ở hè phía bờ sông. |
| 16 | 93,48 | Phố cổ bờ đông Tam Bạc gần Nguyễn Thượng Hiền | Đứng phía lan can ở (−416,3; −696,9), nhìn chéo về dãy nhà có biển bia hơi. |
| 16b | 98,05 | Cùng dãy cửa sổ ven sông | Giữ nguyên hướng nhìn từ lan can. Hai cột có người ở dưới vẫn tắt. |
| 16c | 102,81 | Điện Biên Phủ, dãy hè cạnh cột công nhân | Quay lại cột x=230 của cảnh 1, nhìn năm người bên mặt tiền sáng ở lối đi phía đông. |
| 17 | 105,99 | Cột liền kề Đèn Mẹ, (−413,3; −711,9) | Từ Nguyễn Thượng Hiền đi về đông nam đến cột cobraI kế dãy nhà có biển phở. |
| 18 | 111,92 | Một mình dưới Đèn Mẹ | Quay lại cột ở (−432,9; −736,6). Trong hồi tưởng cũng chính là người và máy của cảnh 4. |
| 18b | 116,23 | Cần vươn trên miệng ngõ | Đứng ngay cạnh chân Đèn Mẹ. Nhìn lên khoảng 9,4 m tới đầu đèn vươn ra khỏi chân 2,05 m. |
| 19 | 124,71 | Đèn Mẹ nhìn sát tầm người rồi từ thấp | Từ mép hè, nhìn lên qua hai mẹ con tới cần đèn. |
| 19b | 129,18 | Cùng cột và hàng người phía sau | Giữ điểm nhìn thấp. Dọc vỉa là chỗ những người còn lại đứng nghỉ. |
| 20 | 130,48 | Điện Biên Phủ phía đông, cột x=796 | Theo hướng cảnh 5, tìm lại cửa hàng điện nước và cột cần vươn. |
| 20b | 133,96 | Đầu ngõ Phố Tam Bạc | Theo lối mẹ đi về cùng Đèn Mẹ ở ngã Nguyễn Thượng Hiền. |

## Hồi quy

`test_select` chọn 91 trong 2.339 tệp. Lượt Node đầu chạy 81 tệp hồi quy và hai tệp chuyên về phim cùng preload trong kho. Có 1.096 ca đạt, 6 lỗi và 8 ca được bộ thử bỏ qua. Tệp manifest NX48 được chọn thêm khi tính cả báo cáo, đạt 54/54. Năm tệp được chọn thêm bởi phần tối ưu giao tam giác đạt 61/61. Cả nhóm kiểm phim `tests/promo1_*.test.mjs` đạt 94/94.

| Bộ thử chưa xanh trên Mac | Kết quả quan sát |
| --- | --- |
| NQOCFU | Bộ thử không tìm thấy `remoteSoleMatrices` trong mã đế giày mạng. |
| Build Pages | Dung lượng `D_portrait_man_ga.webp` là 10.650 byte, fixture chờ 42.648 byte. |
| CIFIX112 | Hai chế độ plain và preload đều gặp giá trị băm khác mốc trong bộ kiểm trường học. |
| CIFIX76 | Chứng cứ OPSQ ghim giá trị băm khác bản mã hiện có. |
| RGCLEAN3b | Kiểm bảo vệ tệp trả về giá trị băm khác mốc đã ghim. |
| I1e trên macOS | Fixture dọn tiến trình đọc `/proc` và trả về `ENOENT`. |
| MIG1 trên máy chung | Fixture tạo nhóm tiến trình với cwd trong thư mục tạm. Bộ chặn xác minh quyền sở hữu đã chặn lệnh dừng nhóm đó theo quy tắc máy quay chung. |

Ba tệp về tiến trình có 26/28 ca đạt, với hai lỗi MIG1 và I1e nêu trên. Lượt chạy riêng 26 ca còn lại đạt 26/26. Không sửa bất kỳ test oracle hoặc tệp sản phẩm nào để thay kết quả.

Hai ca NXJc và NXJcc chạy Chromium headless qua gpulock đã đạt 2/2, với 15 tổ hợp kích thước, ngôn ngữ và hành vi lấy nét. Tổng cộng tám ca hồi quy còn lỗi như bảng trên.

## Tái lập

Từ worktree, dựng gói vào `E/live` từ đúng SHA ở trên bằng `node tools/build_pages.mjs --commit <sha> --out E/live`. Đặt `HPW_NO_DEPLOY=1`. Bọc từng lệnh GPU bằng `node mac-kit/mac_gpulock.mjs run --timeout-sec 6200 --`. Lần lượt chạy `node tools/promo/hen/probe_b.mjs`, `node tools/promo/hen/scout_kerb_b.mjs`, rồi `node tools/promo/hen/shoot_b.mjs --master`. Kiểm riêng các cặp người bằng `node tools/promo/hen/shoot_b.mjs --contacts` qua gpulock. Chạy bộ kiểm với `node tools/promo/hen/check_yaw.mjs --ep2 --input E/master`. Lệnh `node tools/promo/hen/finish_b.mjs` ghép bản hình, âm thanh, phụ đề và contact sheet. Lệnh `node tools/promo/hen/audit_b.mjs` và lượt thứ hai có `--preview` tạo các tấm rà vùng đỏ để xem lại.
