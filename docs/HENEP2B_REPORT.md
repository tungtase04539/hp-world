# HENEP2B · Ngọn đèn duy nhất

Phim dọc tập 2, dựng theo `promo/hen/ep2/timeline.json`, bản lời và phụ đề mới. Cả hai MP4 có **4.357 khung**, 1080 × 1920, 30 fps. Khung đầu là 0. Timeline có 24 đoạn hình và mốc 17 ở đúng 145,23 s. Ô 17 trên bảng ảnh dùng khung đen cuối phim, số 4356.

## Hai lần đèn sáng

Ở chợ Sắt, Na cúi khóc dưới đèn đang sáng. Bên ngõ nhà, mẹ ngẩng đầu cười mà ĐÈN MẸ vẫn tắt. Khi Na và Bin lạc, Hến đứng một mình nắm vạt áo. Đèn trên đầu cậu chớp hai lần. Khung toàn giữ 31° chúc xuống, nhìn thấy Hến trong đúng một vũng sáng ở cửa ngõ trong cả 219 khung. Khi thu còn 180 × 320, vũng sáng rộng 66 px, chiếm 36,7 % chiều ngang. Hến cao 9,7 px ở cỡ xem này.

Tối hôm sau, từ vị trí máy của cảnh 15 có ít nhất 3 đầu đèn khác trong khung. Sau câu “Mẹ ơi. Con thấy mẹ rồi.”, ĐÈN MẸ chớp và sáng ấm. Cảnh 15b giữ Hến cao tối thiểu 52,4 % và mẹ 52,2 % chiều cao khung. Hai người cách nhau 0,433 m trên mặt hè. Mẹ cúi tới ngưỡng −0,45 rad ở khung 4133 và đạt −0,76 rad khi hạ vai. Kiểm giao tam giác da, áo và tay ở cả ba cảnh kết ghi 0 khung chạm. Cảnh 16 mở rộng và tối dần qua 18 khung 4339–4356.

Ở cảnh 4, góc cúi của Na đo trên mặt nằm giữa −0,65 và −0,59 rad. Suốt cảnh 5, mẹ vẫn ngẩng 0,205 rad. Hến giữ đầu ở −0,51 rad suốt các cảnh 10, 10b và 11. Trong 11b và 11c, khoảng cách từ từng trẻ đến Hến giảm ở mọi bước chạy rồi giữ nguyên khi dừng.

## Mốc đèn

Mốc tiếng lấy theo giây gốc. Sự kiện hình bắt đầu ở khung đầu có thời điểm trình chiếu bằng hoặc sau mốc tiếng. Điểm kết dùng `round(145.23 × 30)`.

| Nhịp | Giây | Khung | Hành động |
| --- | ---: | ---: | --- |
| 1 | 5,01 | 151 | Chỉ cột trên đầu chú công nhân tắt. Sáng lại ở khung 175. |
| 3 | 19,15 | 575 | Cụm đèn cầu phía trên người quay lưng tắt. |
| 4 | 28,64 | 860 | Đèn chợ đã sáng từ khung 652. Tăng sáng khi Na còn cúi khóc. |
| 5 | 39,25 | 1178 | Mẹ đang ngẩng đầu. ĐÈN MẸ tắt, những cột khác vẫn sáng. |
| 6 | 47,94 | 1439 | Cột ngay trên đầu Hến bắt đầu tối dần theo bước chân. |
| 7 | 59,64 | 1790 | Cắt đồng thời đèn phố và cửa sổ. Mức Y trung bình trước và sau là 81,2 → 29,1 (thang video 8 bit). |
| 10b | 85,59 | 2568 | Hai chớp ở 2568–2570 và 2574–2576. Giữ sáng từ 2579, chuyển từ đỏ cam sang vàng ấm ở 2604. Mọi đèn khác và cửa sổ đều tắt. |
| 15 | 129,06 | 3872 | Giữ ĐÈN MẸ tắt trong phố đã lên đèn, từ đầu cảnh 15. |
| 15b | 136,26 | 4088 | Chớp ở 4088–4090, tắt ở 4091–4093, rồi tăng sáng ấm từ 4094. Đủ mức ở 4133. |

## Kiểm từng nhịp

Đo hướng mặt, ngực và hông từng người ở từng khung. Cột “đảo” là số lần đảo hướng lớn nhất theo `check_yaw`. “Đế trong hình” là vị trí thấp nhất của đế giày nhìn thấy, tính từ cạnh trên. Với cận mặt, chân có thể ở ngoài khung. Máy giữ hành động chính ở phần trên. Phần dưới của các cảnh cận mặt được hạ sáng để đọc chữ. Sai số chạm đất lớn nhất toàn phim là 0,000014 mm.

| Nhịp | Khung đầu–cuối | Số khung | check_yaw | Đảo | Đế trong hình | Hình đã dựng |
| --- | ---: | ---: | --- | ---: | ---: | --- |
| 1 | 0–188 | 189 | PASS | 0 | 66,5 % | Cột của chú công nhân tắt rồi sáng lại |
| 2 | 189–373 | 185 | PASS | 0 | 66,5 % | Cô bán cá ở Chợ Sắt, sau đó cắt qua cột chắn |
| 2b | 374–449 | 76 | PASS | 0 | — | Cột chắn và tiếng coong ngoài hình |
| 3 | 450–651 | 202 | PASS | 0 | 66,5 % | Một người quay lưng bên đèn cầu |
| 4 | 652–961 | 310 | PASS | 0 | 66,5 % | Na cúi khóc, cận mặt rồi trở về khung có người ngước nhìn |
| 5 | 962–1281 | 320 | PASS | 0 | 66,5 % | Mẹ đi về, mặt ngẩng cười, cột phía trên tắt |
| 6 | 1282–1553 | 272 | PASS | 0 | 66,5 % | Hến cúi đầu, sau đó Na nhảy và Bin chạy |
| 6b | 1554–1685 | 132 | PASS | 0 | 66,5 % | Theo giày Hến dọc kè |
| 7 | 1686–1845 | 160 | PASS | 0 | — | Cúp điện trong một khung |
| 8 | 1846–1984 | 139 | PASS | 0 | 66,5 % | Hai lưng áo đi sâu vào ngõ rồi khuất trong tối |
| 8b | 1985–2046 | 62 | PASS | 0 | 66,5 % | Người mặc sơ mi khum tay gọi |
| 9 | 2047–2290 | 244 | PASS | 0 | 66,5 % | Hàng xóm đứng gọi dưới đèn tắt |
| 10 | 2291–2522 | 232 | PASS | 0 | 66,5 % | Hến nắm vạt áo, máy tiến dần |
| 10b | 2523–2597 | 75 | PASS | 0 | — | Hến nhắm mắt, hai nhịp chớp trên đầu |
| 11 | 2598–2816 | 219 | PASS | 0 | 56,3 % | Khu phố tối, một vũng sáng ở cửa ngõ |
| 11b | 2817–2885 | 69 | PASS | 0 | 66,5 % | Na và Bin chạy thẳng về phía đèn |
| 11c | 2886–2996 | 111 | PASS | 0 | 66,5 % | Hai đứa dừng bên Hến, người lớn tới sau |
| 12 | 2997–3262 | 266 | PASS | 0 | 66,5 % | Ông nói khẽ cạnh Hến, camera thấp thấy đầu đèn |
| 13 | 3263–3529 | 267 | PASS | 0 | 66,5 % | Na → người bên hồ → Hến trên Điện Biên Phủ |
| 13b | 3530–3698 | 169 | PASS | 0 | 66,5 % | Mẹ ngẩng mặt dưới ĐÈN MẸ tắt |
| 14 | 3699–3856 | 158 | PASS | 0 | — | Cận Hến quay mặt về hướng nhà |
| 15 | 3857–4033 | 177 | PASS | 0 | 66,5 % | Mẹ đi tới, Hến gọi, các cột khác đã có điện |
| 15b | 4034–4159 | 126 | PASS | 0 | 66,5 % | ĐÈN MẸ sáng rồi mẹ cúi đầu khóc |
| 16 | 4160–4356 | 197 | PASS | 0 | 66,5 % | Khung mở rộng, hai người đứng trong cùng vũng sáng |
| 17 | Sau 4356 | 0 | Mốc kết | — | — | Ô cuối trên bảng ảnh |

## Hình, tiếng và phụ đề

Các đoạn dùng trực tiếp 1.215 khung từ bản HENEP2F sau khi đổi nhịp. Đầu cảnh 1 phát lại đúng chuyển động HENEP2F trong 90 khung để đặt tựa mới. Cảnh 6 lấy từ cảnh 5 cũ, 6b từ cảnh 6 cũ, cảnh 7 giữ cú cúp điện một khung. Cảnh 8b và phần đầu cảnh 9 dùng lại đám đông. Hai đoạn hồi tưởng dùng 436 khung từ chính bản dựng này, với hệ số bão hòa 0,77. Các cảnh còn lại quay trong thành phố của `hotfix/rel2-live` tại `e575d408f2437135ca8c08ccea98d34ef5f4a406`. Bản này đã nằm trong base `fix/HENEP2F` tại `a900ad879cfd00c844116f0e3f15ffb10993c05c`.

Các lần quay qua gpulock ghi `__hp.tier = 3`, `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Bộ hình dùng Hến cùng bảy cư dân Meshy. Đèn Hến ở (−414,9 / 11,65 / −710,6), ĐÈN MẸ ở (−434,4 / 11,65 / −735,2). Cảnh toàn dùng kích thước và vị trí đèn trong bản đồ. Các khung đối thoại cận dùng lại chính mẫu đầu đèn và giá trị mạch trong tiền cảnh để thấy cả bóng đèn lẫn nét mặt.

Hai luồng hình dùng H.264 High, yuv420p, BT.709, CRF 15. Mỗi khung dài đúng 512 tick, thang thời gian 15.360 tick/giây. Hình dài 145,23333 s trên đồng hồ 30 fps. Bản xem có phụ đề ASS in vào hình và toàn bộ `mix.wav` mã hóa ALAC, 48000 Hz, 2 kênh. So sánh SHA-256 của PCM sau giải mã trùng bản âm thanh đầu vào. Âm thanh dài 145,73 s, giữ cả đuôi 0,50 s sau hình.

Máy quét kiểm từng pixel gốc trong cả 4.357 khung của mỗi MP4, nhóm các vùng đỏ theo thời gian. Kết quả bản hình gồm 3.759 vệt đỏ, 2.083 nhóm hình khác nhau và 960 nhóm khả nghi có chữ hoặc có dáng biển. Bản xem gồm 3.862 vệt đỏ, 2.183 nhóm hình khác nhau và 951 nhóm khả nghi có chữ hoặc có dáng biển, có 288 đại diện cần xem riêng sau khi in phụ đề. Đọc các ô có chữ ở bản hình và các ô riêng của bản xem. Có biển hàng quán “PHỞ BÒ”, “BIA HƠI”, “IN QUẢNG CÁO”, “ĐIỆN MÁY”, biển tuyển sinh ngoại ngữ, cờ sao, áo phản quang và mũ đỏ của Hến. Số bảng khẩu hiệu đỏ nhận diện được là 0. Chỉ số `forbiddenDraws` bằng 0 ở mọi khung.

Ở cỡ 180 × 320, nét phụ đề hiện trong bản xem tại các khung 2463, 3750 và 4005. Các khung 2570 và 4098 rơi vào khoảng lặng và có 0 pixel nét chữ mới. Bảng ảnh JPG kích thước 1120 × 2115, ghi số nhịp và mốc bắt đầu từng cảnh.

| Tệp | Kích thước | SHA-256 |
| --- | ---: | --- |
| `hen_tap2_picture_1080x1920.mp4` | 133.526.843 byte | `a676649a829374fb800719544726c8f1eb4d18ff9e614759e07ae1d1f5e222b9` |
| `hen_tap2_preview_with_audio.mp4` | 146.745.115 byte | `59a7bb6441ab3e94e03de0e3a918aa69f5dd556ba9b5b06140a148aead94f62d` |
| `hen_tap2_contact.jpg` | 548.450 byte | `6bd0aa9aaafe82c290c99b83d69b4c5587ed602cff3e02b9e2e74c0710a91d96` |

Bản hình HENEP2F trước khi dựng có SHA-256 `217eb8d86f7f3781b85689eac4145116cf0cc3975550cdd3ddd5196dbda3a448`. SHA-256 PCM 16 bit sau khi giải mã cả bản xem lẫn bản nguồn là `5d92fdaf8b64c44110460601d41e8b96111bca8680cf0d3b1b6c6952859d3835`.

## Nhịp phim và địa điểm người chơi có thể tìm

Tọa độ ngang dùng thứ tự x và z theo mét. Khi có ba số, số giữa là độ cao đầu đèn.

| Nhịp | Địa điểm thật trong game | Cách tìm |
| --- | --- | --- |
| 1 | Điện Biên Phủ, cột đèn của chú công nhân | Đi dọc dãy nhà kính tới chân cột (230,4 / −462,1). Cột kế tiếp cách khoảng 33 m về phía đông. |
| 2 | Chợ Sắt rồi tuyến Trần Hưng Đạo – Phan Bội Châu | Tìm sạp cá Quang Trung (−1115,6 / 276,6). Từ mặt Nhà hát lớn trên Trần Hưng Đạo, đi tây bắc tới hàng cột chắn. |
| 2b | Hai cột chắn trên hè Phan Bội Châu | Tới (−84,9 / 9,2). Cột thứ hai cách khoảng 1,5 m. |
| 3 | Hồ Tam Bạc, đèn cầu bên lan can | Từ sạp cá đi về phía hồ. Theo lối gạch tới cột nhiều đèn cầu (−1027,8 / 292,2). |
| 4 | Hè chợ Sắt, khoảng trống giữa các sạp | Từ sạp cá đầu dãy Quang Trung đi vài bước tới cột có bóng tròn (−1117,8 / 275,8). Na đứng trước cột, bên mép hè. |
| 5 | ĐÈN MẸ ở ngã Nguyễn Thượng Hiền – Phố Tam Bạc | Theo Nguyễn Thượng Hiền ra bờ sông, tìm cột cần vươn ở (−432,9 / −736,6). |
| 6 | Điện Biên Phủ phía đông | Đi qua cột ba cầu ở x≈763 tới chân cột (795,6 / −451,7), rồi nhìn dọc hàng cửa hiệu. |
| 6b | Vỉa kè Phố Tam Bạc | Từ ĐÈN MẸ đi dọc kè chừng 72 m về đông nam, theo mép gạch dưới chân Hến. |
| 7 | Điện Biên Phủ phía đông, dãy đèn trước cửa hàng | Đến (782 / −443,5), nhìn dọc phố về phía đông. Cột x≈796 nằm trong dãy. |
| 8 | Ngõ ven kè Phố Tam Bạc | Theo bờ kè từ ĐÈN MẸ khoảng 63 m về đông nam, đi tiếp theo chiều Na và Bin khuất sau hàng cây. |
| 8b | Lan can kè đoạn sâu trong ngõ | Đi tiếp tới mốc khoảng 98 m, cạnh người mặc sơ mi ở đầu nhóm hàng xóm. |
| 9 | Cùng đoạn kè 98–102 m | Đứng phía dưới bậc hè nhìn lên những người đang gọi ở khoảng (−381 / −652). |
| 10 | Đầu ngõ Tam Bạc, cột của Hến | Từ ĐÈN MẸ đi chừng 32 m dọc kè về đông nam. Chân cột ở (−413,3 / −711,9). |
| 10b | Cần đèn ngay trên chỗ Hến đứng | Tại cùng chân cột, nhìn lên đầu đèn (−414,9 / 11,65 / −710,6). |
| 11 | Dãy nhà phố cổ và cửa ngõ bên kè | Đứng ở cột cảnh 10, nhìn con đường chạy giữa kè và các mặt tiền. Máy quay nhìn chếch từ cao qua khu phố. |
| 11b | Đường về cột của Hến | Từ phía sâu của ngõ đi ngược về cửa ngõ. Hai trẻ bắt đầu đoạn chạy cuối cách Hến khoảng 11–12 m. |
| 11c | Vũng sáng trước chân cột cảnh 10 | Theo đường của hai trẻ đến (−414,9 / −710,6). Ông và người mặc sơ mi đến từ phía sau. |
| 12 | Mép đường ngay dưới cần đèn của Hến | Từ chân cột nhìn dọc kè, ông đứng cạnh Hến trong cùng vũng sáng. |
| 13 | Chợ Sắt → hồ Tam Bạc → Điện Biên Phủ | Lần lượt tìm cột bóng tròn giữa các sạp, cột nhiều cầu bên hồ và cột cần vươn x≈796. |
| 13b | Ngã Nguyễn Thượng Hiền, ĐÈN MẸ | Quay về cột (−432,9 / −736,6), theo hướng mẹ đi ở cảnh 5. |
| 14 | Cột của Hến nhìn về cột của mẹ | Đứng ở chân cột cảnh 10, nhìn ngược dọc kè khoảng 32 m về ngã Nguyễn Thượng Hiền. |
| 15 | Đầu ngõ nhà Hến tối hôm sau | Từ phía đông nam theo dãy đèn về cột đầu tiên sát ngã Nguyễn Thượng Hiền. Hến đợi ở chân cột. |
| 15b | ĐÈN MẸ ở ngã rẽ về nhà | Giữ nguyên điểm đứng. Nhìn bóng đèn trên hai mẹ con và dãy đèn xa tiếp tục sáng dọc phố. |
| 16 | Cùng vỉa hè Phố Tam Bạc | Lùi vài bước dọc phố để thấy cả hai người, chân cột và toàn vũng sáng. |
| 17 | Mốc kết hình | Timeline đặt thẻ kết ngay tại điểm cắt. Ô cuối trên contact sheet dùng khung đen cuối của cảnh 16. |

## Hồi quy

`tests/promo1_*.test.mjs` đạt 94/94. `test_select` xét 13 tệp thay đổi và chọn 79/2.340 tệp. Tổng lượt kiểm của 79 tệp là 976 đạt, 6 lỗi và 8 tự bỏ qua do thiếu bộ đầu vào R0_OV hoặc công cụ glTF. Kết quả này dùng lần chạy riêng đạt của NX79 và MIG1. Hai bộ thử dùng trình duyệt đều chạy headless qua gpulock. NXJc và NXJcc đạt 2/2 với 15 lần đo trang thật, 54 trường hợp giao diện. G3a đạt phép thử thu phóng, đổi hướng và gắn lại khung trên PC và điện thoại. Ba ca watchdog và ca dọn tiến trình cháu I1e đạt trong môi trường Linux riêng của lần quay.

Ở lượt MIG1 đầu, bộ bảo vệ PID từ chối gửi tín hiệu vì fixture nằm trong thư mục tạm, ngoài worktree. Thư mục tạm của lần thử đã được xóa. Khi kết thúc kiểm, `timeout` PID 41435 có PID cha 1, tiến trình Node ngủ PID 41436 là con của nó. Lệnh thử đã đặt hạn sẵn lúc khoảng 18:05 ngày 23/11/2026, giờ Việt Nam. Lượt chạy lại đặt fixture trong worktree và dọn sạch nhóm của lượt đó.

Sáu ca lỗi cũng đã được ghi nhận trên base trong `docs/HENEP2F_REPORT.md`. Tên và kết quả bên dưới giúp phân biệt chúng với các phép kiểm bản phim.

| Bộ thử | Chi tiết |
| --- | --- |
| Build Pages | `D_portrait_man_ga.webp` có 10.650 byte, fixture chờ 42.648. |
| CIFIX112, plain và preload | Hai ca ghim mã băm bộ kiểm trường học. |
| CIFIX76 | Giá trị băm OPSQ khác mốc của bộ thử. |
| RGCLEAN3b | Giá trị băm của tệp được bảo vệ khác mốc của bộ thử. |
| NQOCFU | `remoteSoleMatrices` thiếu trong đường kiểm đế giày mạng. |

## Tái lập bản giao

Chạy từ worktree với bộ đầu vào tập 2, bản hình HENEP2F và các diễn viên trong thư mục promo. Các lệnh sau dựng và đối chiếu bản phim cục bộ.

```sh
export HPW_NO_DEPLOY=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
node mac-kit/mac_gpulock.mjs run --timeout-sec 7800 -- node tools/promo/hen/only_lamp_shoot.mjs --master
node tools/promo/hen/only_lamp_finish.mjs
node tools/promo/hen/check_yaw.mjs --only-lamp
node tools/promo/hen/only_lamp_verify.mjs
node tools/promo/hen/audit_b.mjs --only-lamp
node tools/promo/hen/audit_b.mjs --only-lamp --preview
```
