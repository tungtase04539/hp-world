# HENEP3 · Đồng hồ Bưu điện

**Ở Phố Cảng này… · Tập 3 · Người kể chuyện Hến**

Bản hình có **4.416 khung**, 1080 × 1920, 30 hình/giây. Hến cắn bánh ở **f2687**. Ba kim trùng vạch XII ở **f3873**. Quả pháo đầu tiên bung trên Nhà hát ở **f3891**, đúng 18 khung sau giao thừa. Các số khung trong báo cáo tính từ 0.

## Bản giao

| Tệp | Byte | SHA-256 |
| --- | --- | --- |
| hen_tap3_picture_1080x1920.mp4 | 148.898.115 | `fdcf8f1c90ec011533874f235ba423bff9ef576b9bbaf679a1f6901f9e3315e0` |
| hen_tap3_preview_with_audio.mp4 | 156.559.765 | `d40a827a0c59aa871f7b2a3c68987dddc9986822c46c2ead83bbca1ba75934db` |
| hen_tap3_contact.jpg | 702.392 | `be1cbb595e99732104808e6326f0f8abaab8044dc8938083642977fe7b35d13b` |

Hai track hình đều dài 147,200 giây. Khoảng cách giữa hai PTS liên tiếp là 512 đơn vị ở thang 15.360 Hz. H.264 High, BT.709, yuv420p, CRF 15. SPS/PPS đồng nhất trên 46 đoạn ghép. Cả đoạn qua mối nối hồi tưởng đã được giải mã lại. Bản hình chỉ có video. Bản nghe thử giữ trọn bản phối dài 147,71 giây, mã hóa AAC 256 kbit/s. Sau f4415, track âm thanh còn khoảng 0,51 giây. Phụ đề cháy từ tập tin ASS nguyên gốc.

Các mốc 1–23 và 5b chia thành 24 khoảng hình, với 42 lượt quay và 4 đoạn dùng lại. Mốc 24 bắt đầu ngay tại picture_end = 147,21 giây. Contact sheet có một ảnh lấy từ từng khoảng hình, kèm tên, thời điểm và số khung. Nhãn 24 nằm ở chân trang.

## Bảng kiểm

| Kiểm tra | Kết quả | Đo trên bản giao hoặc lượt quay |
| --- | --- | --- |
| Thành phố và kết xuất | ĐẠT | Hotfix e575d408f2437135ca8c08ccea98d34ef5f4a406. __hp.tier = 3. __hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). Canvas 1080 × 1920. Các lượt GPU chạy nối tiếp qua mac_gpulock. |
| Định dạng và nhịp | ĐẠT | Giải mã 4.416 khung. ffprobe xác minh toàn bộ PTS trên cả hai track hình. |
| Tỷ lệ mặt số | ĐẠT | Mặt số chiếm ít nhất 56,746% chiều ngang trong các cận, so với mức yêu cầu 35%. |
| Cú điểm 12 giờ | ĐẠT | Góc đọc lại tại f3872 là -6,15°, tại f3873 là -0,35°. Ba kim tại f3873 cùng có góc đúng 0°. |
| Hướng nhìn và động tác quay | ĐẠT | check_yaw kiểm 24 nhịp, gồm đầu, ngực, hông và ma trận của cư dân instanced. Chi tiết theo nhịp ở bảng địa điểm. |
| Chân tiếp đất | ĐẠT | Sai số đế lớn nhất ở vai chính 4,66e-6 mm, ở quần chúng 1,19e-4 mm. Quãng nhảy mừng bàn thắng và pháo hoa được đo so với độ cao cú nhảy. |
| Da và cận nhân vật | ĐẠT | Mẫu má Hến có R − B thấp nhất 66. Đã kiểm kích thước và hướng mặt trên mọi khung ở nhịp 7, 8, 13, 17 và 22. |
| Nhịp bước và bánh mì | ĐẠT | Tốc độ tiến của Hến 0,36 m/s, nhịp clip đi bộ bằng 0,5 lần. Một đỉnh động tác cắn ở f2687 rồi hình cắt của ổ bánh đổi. |
| Đám đông và pháo hoa | ĐẠT | 1.276 cư dân qua lọc khung ở cảnh mở sân, 902 ở cảnh lan lượt nhìn, 1.347 ở cảnh pháo. Góc chúc máy pháo hoa 25,968°. |
| Hướng nhìn trong toàn cảnh | ĐẠT | Trong cùng góc rộng, 431/902 người đã hướng về Hến ở f2858, tăng đến 902/902 ở f2964. Sai lệch hướng cuối tối đa 0,005°. |
| Hồi tưởng bàn cờ | ĐẠT | Cuối cú máy chờ, Hến đã bước vào hình. Tâm mẫu má ở 46,994% chiều ngang và 26,12% chiều cao. Góc kế là cận ông mỉm cười. |
| Vùng đặt phụ đề | ĐẠT | Trong 30% cuối khung hình sạch, độ chênh sáng lớn nhất trên hàng lấy mẫu là 3,23/255. |
| Phối âm, cháy chữ | ĐẠT | Tương quan PCM mono 12 kHz giữa AAC giải mã và mix.wav tại cùng mẫu là 0,999996. So 295 khung với bản ASS kết xuất độc lập, PSNR thấp nhất 52,77 dB ở 360 × 640. |
| Dò vùng đỏ | ĐẠT | 4.416 khung mỗi bản. Đã xem các bảng rà cùng khung toàn cảnh. Kết quả ở dưới. |

## Đồng hồ và tiếng động

Vòm tháp Bưu điện thật định vị tâm mặt số tại (x, y, z) = (−36,374 / 16,600 / −700,963). Mặt số màu ngà, số La Mã màu đen, kim giây màu đồng. Lớp đồng hồ giữ nguyên vị trí trên tháp qua tất cả các góc máy.

| Sự kiện | Giây nguồn | Khung | Kết quả |
| --- | --- | --- | --- |
| Bắt đầu | 0 | 0 | 10:10:00. Kim chạy theo thời gian thực. |
| Sáng thứ Hai | 12,76 | 383 | Kim phút quay 1 vòng/s. Trong cú chèn f490–550, kim giờ đi từ VII đến IX. |
| Cà phê | 22,83 | 685 | 09:30, tốc độ bằng 0,05 lần thời gian thực. |
| stop | 35,04 | 1051 | 20:47:00. Các kim giữ nguyên trong cảnh nín thở. |
| Bàn thắng | 38,28 | 1148 | Kim chạy tiếp từ 20:47. |
| spin | 66,84 | 2005 | Bắt đầu ở 23:55. Kim phút quay 1,992 vòng/s. Hai bóng kim mờ cùng quay theo. |
| bite | 89,58 | 2687 | Một lần chạm miệng và rơi vụn bánh. |
| Bắt đầu hãm | 100,01 | 3000 | Kim phút hãm liên tục trong 60 khung. |
| sync | 102,01 | 3060 | 23:59:32 trên kim giây. Sau khi bắt nhịp, mỗi giây ứng với 30 khung. |
| midnight | 129,11 | 3873 | 00:00:00. Kim giờ / phút / giây bằng 0° / 0° / 0°. |
| midnight + 0,6 s | 129,71 | 3891 | Hạt pháo đầu tiên trong toàn cảnh Nhà hát. |
| Kết hình | 147,21 | 4416 | Biên sau f4415. |

Giữa sync và midnight có đúng 813 khung, tức 27,1 giây. Để kim giây tích tắc đúng 1 Hz và đến 12 giờ đúng tiếng, lấy giờ ở sync là 23:59:32,9. Giá trị “23:59:4x” trong mô tả timeline chỉ là ước lượng và lệch với hai mốc âm thanh này.

Cột góc ảnh dưới đây được đo bằng cách quét một cung ±12° quanh XII tìm thân kim giây màu đồng trên khung MP4 đã giải mã. Số đo âm nằm bên trái XII. Bản MP4 và ảnh chứng minh nằm trong jobs-out/HENEP3, ảnh ở thư mục docs cạnh bản báo cáo giao cùng phim. [Ba khung cạnh giao thừa](HENEP3_MIDNIGHT.png)

| Khung | Giờ đọc | Kim giờ / phút / giây từ mesh (°) | Góc kim giây đo từ ảnh | RGB trên thân kim |
| --- | --- | --- | --- | --- |
| 3843 | 23:59:59 | 359,99167 / 359,9 / 354 | -6,05° | 145, 75, 25 |
| 3872 | 23:59:59 | 359,99972 / 359,99667 / 354 | -6,15° | 151, 74, 20 |
| 3873 | 00:00:00 | 0 / 0 / 0 | -0,35° | 165, 70, 12 |
| 3874 | 00:00:00 | 0,00028 / 0,00333 / 0 | -0,35° | 165, 70, 12 |
| 3890 | 00:00:00 | 0,00472 / 0,05667 / 0 | -0,35° | 164, 72, 10 |

## Diễn viên và mẫu da

Hến dùng hen_rigged.glb và hen_anim_all.glb của tập 2. Tóc, da, kính, mũ đỏ và áo khoác đều thuộc diễn viên 3D. Lớp phố có chiều sâu để người và đạo cụ che khuất đúng. Ông, hai em nhỏ, công nhân, người mặc sơ mi và người bán hàng ở chợ dùng các rig NPC4/Meshy trong hotfix. Cư dân ở gần máy dùng mẫu chi tiết cao. Riêng ở nhịp 22, ánh pháo hắt lên mặt hai ông cháu khi ông nói “Mình đi chậm, đồng hồ đợi.”

Mỗi dòng ghi khung có R − B nhỏ nhất ở một góc máy, lấy trung vị từng kênh trong cùng đĩa đặt trên gò má theo landmark của rig. Mẫu đọc từ bản hình đã giải mã ở 540 × 960 sau lọc diện tích. Tọa độ quy đổi về 1080 × 1920. Ở hai cận ngược của bàn cờ, đĩa mẫu thuộc người trước máy. Với ông, bảng lấy các góc hở má, tránh chỗ Hến, khách qua đường hoặc chiếc cốc che mặt. Những khuôn mặt quay lưng hoặc quá nhỏ để đo được kiểm bằng rig ở bảng hướng nhìn.

| Góc máy | Người | Số khung đo | Khung thấp nhất | Điểm (x, y) | RGB | R − B |
| --- | --- | --- | --- | --- | --- | --- |
| children | Hến | 165 | 1364 | 480, 574 | 221, 182, 144 | 77 |
| grand | ông | 110 | 1494 | 448, 626 | 148, 86, 52 | 96 |
| scratch | Hến | 137 | 1574 | 546, 790 | 223, 186, 150 | 73 |
| trapped | Hến | 86 | 2516 | 508, 782 | 217, 173, 126 | 91 |
| bread | Hến | 104 | 2561 | 468, 548 | 222, 178, 132 | 90 |
| stepBite | Hến | 104 | 2665 | 638, 74 | 201, 158, 117 | 84 |
| turn | Hến | 89 | 2780 | 474, 602 | 188, 152, 122 | 66 |
| realize | Hến | 165 | 3245 | 566, 842 | 218, 171, 127 | 91 |
| wait | ông | 114 | 3648 | 378, 594 | 162, 116, 81 | 81 |
| smile | ông | 78 | 3707 | 546, 734 | 180, 113, 69 | 111 |
| together | Hến | 122 | 4136 | 820, 772 | 219, 175, 132 | 87 |
| together | ông | 122 | 4072 | 160, 704 | 167, 97, 54 | 113 |
| farewell | Hến | 70 | 4391 | 542, 590 | 217, 172, 126 | 91 |

## Vùng đỏ và đạo cụ

Ở lượt dựng đầu, bộ quét tìm được chữ trắng trên một bảng cửa hàng đỏ, sau chiếc nón lá trong nhịp 10. Lượt giao thay bề mặt chữ ở dải mặt tiền và xử lý sơn đỏ trên lớp phố trước khi vẽ diễn viên, đồng hồ, dây đèn và pháo. Tại f1868, vùng 30 × 22 pixel có góc trên trái (290, 590) giảm từ 143 pixel vượt ngưỡng đỏ xuống 0. Các vùng còn lại trong bảng rà thuộc mũ Hến, quần áo, đèn hậu xe máy, ghế nhựa, vòm gạch tháp và vật liệu của phố. Rà lại khung toàn và các vùng nghi có chữ trên cả hai bản xác nhận cảnh quay sạch băng rôn, bảng khẩu hiệu, bảng chữ đỏ và nhãn hiệu thật.

| Bản | Khung đã quét ở 1080 × 1920 | Vệt đỏ | Nhóm hình | Nhóm nghi có chữ |
| --- | --- | --- | --- | --- |
| hình | 4.416 | 6.236 | 4.608 | 3.370 |
| phụ đề | 4.416 | 6.466 | 4.888 | 3.494 |

Bản nghe thử có 504 hình đại diện cần so thêm sau khi ghép chữ và nén lại. Máy quét dùng cùng ngưỡng trên từng pixel gốc như tập 2 trước khi gom ô 3 × 3.

Màn hình tivi được vẽ từ hình sân xanh, đường sân trắng, một quả bóng và các bóng cầu thủ. Bảng tỉ số, chữ chạy và tên đội đều vắng mặt. Đèn trên sân là những dây bóng treo vào các cột và cây thật. Pháo bung theo đồng hồ khung, từ đúng f3891.

## Nhịp phim, địa điểm và đường tìm trong trò chơi

Tọa độ địa điểm là (x, z), tính bằng mét trong thế giới trò chơi. Cột check_yaw ghi số lượt người có hướng được kiểm trong nhịp. Số 0 ở nhịp chỉ quay mặt đồng hồ nghĩa là cả nhịp chỉ có đạo cụ.

| Nhịp | Khung đầu…cuối | Địa điểm trong phim | Cách người chơi tìm | check_yaw |
| --- | --- | --- | --- | --- |
| 1 | 0…244 | Tháp góc Bưu điện, rồi mặt phố | Tìm Bưu điện thành phố trên bản đồ. Từ điểm vào (−13,7, −699,2), đi khoảng 23 m về phía tây tới góc có vòm tròn, nhìn lên. | PASS · 11 |
| 2 | 245…376 | Bàn cờ thật bên hồ Tam Bạc | Từ điểm Hồ Tam Bạc, theo kè khoảng 24 m về phía tây tới Cờ tướng · Tam Bạc (−933, 345). | PASS · 7 |
| 3 | 377…678 | Điện Biên Phủ phía đông và tháp Bưu điện | Đi dọc Điện Biên Phủ qua cột ba cầu gần x = 763 đến cột cần vươn x = 796. Đồng hồ chèn nằm trên tháp ở nhịp 1. | PASS · 38 |
| 4 | 679…931 | Quán nước vỉa hè Bưu điện | Từ tháp đi ra mép vỉa hè về cụm ghế nhựa và bàn trà buudien-tea (−41,7, −688,81). | PASS · 3 |
| 5 | 932…1132 | Vỉa hè Điện Biên Phủ và tháp Bưu điện | Trở lại cột x = 796, đứng ở hè phía bắc. Tivi dựng trên hè cạnh (793,5, −451). | PASS · 33 |
| 5b | 1133…1231 | Cùng hè đặt tivi, rồi tháp | Từ vị trí khán giả ở nhịp 5 nhìn vào tivi. Góc đồng hồ sau bàn thắng vẫn ở cùng vòm trên Bưu điện. | PASS · 33 |
| 6 | 1232…1396 | Lối đi cạnh bàn cờ hồ Tam Bạc | Từ bàn cờ đi vài bước dọc hè. Hai em nhỏ vượt qua Hến ngay trên lối này. | PASS · 3 |
| 7 | 1397…1506 | Bàn Cờ tướng · Tam Bạc | Đứng cạnh bàn ở (−933, 345), phía đối diện ghế ông ngồi. Có thể chơi cờ tại bàn này. | PASS · 2 |
| 8 | 1507…1643 | Hè ngay trước bàn cờ | Từ ghế ông bước về phía lối đi, cách bàn khoảng 1,4 m. | PASS · 2 |
| 9 | 1644…1867 | Quảng trường Nhà hát Lớn | Tới điểm Quảng trường Nhà hát lớn (−10,7, 75,6), đi vào sân lát phía trước bậc thềm. | PASS · 1.276 |
| 10 | 1868…2122 | Sân trước Nhà hát và tháp Bưu điện | Đứng giữa những hàng người trước Nhà hát ở khu z = 60. Góc máy đồng hồ đặt tại Bưu điện. | PASS · 418 |
| 11 | 2123…2213 | Cột loa trong sân Nhà hát | Từ điểm vào quảng trường đi về phía bậc thềm, tới mép lối đi gần (1, 58). Loa và micro là đạo cụ phim. | PASS · 343 |
| 12 | 2214…2449 | Hàng người cuối sân, xen đồng hồ Bưu điện | Quay về phía lối từ điểm vào quảng trường, tới (−1, 61), rồi tìm tháp như nhịp 1. | PASS · 402 |
| 13 | 2450…2639 | Đuôi đám đông tại Nhà hát | Từ điểm vào sân đi về phía chính điện tới (−2, 63). Hến đứng sát sau hàng người. | PASS · 458 |
| 14 | 2640…2768 | Cùng lối lát ở quảng trường | Đứng ở phía sau đám đông gần z = 63, nhìn dọc hướng Hến đi về +z. | PASS · 420 |
| 15 | 2769…2964 | Từ đuôi đám đông ra toàn sân Nhà hát | Từ chỗ Hến nhìn về sân phía bậc thềm. Đám đông quay dần từ sát Hến tới đầu sân. | PASS · 905 |
| 16 | 2965…3127 | Mặt số trên tháp Bưu điện | Từ điểm Bưu điện thành phố tìm vòm tròn trên tháp góc phía tây. | PASS · 0 |
| 17 | 3128…3292 | Cuối quảng trường Nhà hát | Theo lối Hến đi chậm tới (−2, 66,6), rồi nhìn trở lại các hàng người. | PASS · 398 |
| 18 | 3293…3589 | Điện Biên Phủ ban sáng, hè đặt tivi, sân Nhà hát | Lần lượt tìm cột cần vươn x = 796, vỉa hè phía bắc của cột và khoảng sân trước Nhà hát. | PASS · 973 |
| 19 | 3590…3781 | Bàn cờ hồ Tam Bạc và đầu lối vào | Theo kè từ điểm Hồ Tam Bạc tới bàn. Ngồi phía ghế ông, nhìn về lối Hến đi vào từ phía đông. | PASS · 2 |
| 20 | 3782…3872 | Quảng trường Nhà hát và Bưu điện | Từ cuối sân nhìn về đám đông đếm ngược. Mặt số trong cú cắt kế nằm tại tháp ở nhịp 1. | PASS · 418 |
| 21 | 3873…4017 | Tháp Bưu điện, rồi toàn cảnh Nhà hát Lớn | Đứng ở khoảng sân giữa điểm vào và bậc Nhà hát để nhận ra mặt tiền trong góc máy cao. Pháo hoa nổ phía trên nhà hát. | PASS · 1.347 |
| 22 | 4018…4139 | Hai ông cháu cuối sân Nhà hát | Quay về chỗ Hến dừng ở nhịp 17. Ông đứng ngay bên trái cậu. | PASS · 443 |
| 23 | 4140…4415 | Lối giữa sân Nhà hát, Giao thừa năm sau | Từ điểm Quảng trường Nhà hát lớn đi thẳng qua khoảng lát giữa hai mép sân. Ban tổ chức đứng bên cạnh lối. | PASS · 468 |
| 24 | 4416 (0 khung) | Mốc kết hình trong timeline | Mốc 147,21 s khép lại sân ở nhịp 23 và có thời lượng bằng 0. | Mốc kết |

Nhịp 18 lấy trực tiếp các khoảng hình sau từ lượt quay gốc rồi giảm bão hòa về 0,76. Nhịp 19 trở lại đúng bàn life_chess-lake với 32 quân cờ thật. Độ bão hòa ở hồi tưởng bàn cờ là 0,84.

| Đoạn hồi tưởng | Khung dựng | Khung nguồn |
| --- | --- | --- |
| rush | 3293…3394 | 379…480 |
| penalty | 3395…3456 | 941…1002 |
| ball | 3457…3490 | 1016…1049 |
| wave | 3491…3589 | 2863…2961 |

## Hồi quy

test_select chọn 75 tệp. Nhóm Node thông thường gồm 68 tệp, 895 ca đạt, 6 ca lỗi và 8 ca tự bỏ qua. Gói kiểm phim tests/promo1_*.test.mjs đạt 94/94. NXJc và NXJcc dùng Chrome headless thật qua gpulock. Lượt mặc định gặp hộp chọn vai của sự kiện trường đang hoạt động ngày 23/11, che thẻ xuất thân và làm hai ca dừng. Lượt chạy lại dùng hồ sơ khách đã chọn vai như trong trò chơi, giữ nguyên các thao tác chọn xuất thân và các assertion. Hai ca đạt 2/2.

Sáu fixture vòng đời tiến trình chạy trong container rev riêng của tác vụ, 3 CPU, 3 GiB, tự xóa. I1e kiểm được thu hồi nhóm tiến trình ở Linux. Tám ca khác của lượt container báo thiếu esbuild hoặc cần đường xuất ngoài repo. Lượt Mac với thư mục tạm riêng hoàn tất toàn bộ 10 ca ngoài dọn nhóm. MIG1 cũng chạy đủ 11/11 trên Mac. Ở ca dừng nhóm, một preload giữ cwd của worker trong worktree, kiểm lại từng PID, cha và cwd trước khi cho phép phát tín hiệu. Các tệp tạm khác nằm trong thư mục kiểm thử riêng dưới hp-world-work/tmp.

| Tệp còn lỗi | Ca lỗi | Chẩn đoán |
| --- | --- | --- |
| tests/nqo/nqoc_build.test.mjs | 1 | NQOCFU tham chiếu remoteSoleMatrices chưa định nghĩa. |
| tests/pages/build_pages.test.mjs | 1 | Fixture ảnh chân dung chờ 42.648 byte, ảnh trong base có 10.650 byte. |
| tests/pages/cifix112_registered_school_oracles.test.mjs | 2 | Hai chế độ đối chiếu plain và preload đều ghi sai biệt băm ở bộ trường học. |
| tests/pages/cifix76_rg4a_oracles.test.mjs | 1 | Băm chứng cứ OPSQ của base khác giá trị đã ghim. |
| tests/pages/rgclean3b_slice.test.mjs | 1 | Giá trị băm tools/build_pages.mjs đã khác mốc bảo vệ trên base. |

Các sai biệt trên đã được ghi nhận ở HENEP2_REPORT.md trên nhánh gốc. Thay đổi của tập này nằm trong tools/promo/hen/ và báo cáo này. Các tệp sản phẩm và các test oracle có cùng nội dung với base 25eaedaa671997e2a7323a478400d232c0fb336d.

## Tái lập tại worktree

Đặt HPW_NO_DEPLOY=1. Lệnh merge hotfix/rel2-live báo đã cập nhật. Dữ liệu thành phố lấy từ đúng commit e575d408f2437135ca8c08ccea98d34ef5f4a406.

~~~sh
export HPW_NO_DEPLOY=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_shoot.mjs --master
node tools/promo/hen/post_finish.mjs
node tools/promo/hen/check_yaw.mjs --post
node tools/promo/hen/post_verify.mjs
node tools/promo/hen/audit_b.mjs --post
node tools/promo/hen/audit_b.mjs --post --preview
~~~

Bảng băm xác định bốn tệp nguồn dùng để dựng.

| Tệp nguồn | SHA-256 |
| --- | --- |
| timeline.json | cd9118d7fb3e90ea5edae3c82eddbfc0599264e093ae714da20c4d4b65389e40 |
| mix.wav | d16bd15b4a42b8c873240ed6ab72d78fe9dca3df9bd7b44bbecb11a2f387a471 |
| caps.ass | e0cbfcf8baece771d053fb8f6b495c7433914f539db5ad27bf466fa922798d69 |
| lines.json | 9ae633e4d760f9e36911ec9ee07dc820762208570af8e99a41a415ac268de678 |
