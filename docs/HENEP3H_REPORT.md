# HENEP3H · Hến trong “Đồng hồ Bưu điện”

**SHIPPABLE.** Bản hình H giữ góc máy, ánh sáng và nhịp cắt của HENEP3G. Trong 16 cảnh gốc có vai Hến, 13 cảnh nhìn thấy cậu và ba cảnh đặt cậu ngoài khung. Cả 13 cảnh cùng một đoạn hồi tưởng đã dùng lại bản diễn Hến được duyệt. Đối chiếu toàn bộ phim với G cho kết quả 2.775 khung giống từng pixel và từng gói H.264.

Nhánh `fix/HENEP3H` xuất phát từ `bde817655242f9d7af10b262fdad3a9329be5ccb`. Số khung trong báo cáo đếm từ 0, gồm cả hai đầu mỗi khoảng.

## Khuôn mặt, trang phục và nhát cắn

Hai ảnh ở 83,600 giây lấy trực tiếp từ MP4 giao F và H. Phép chiếu đưa H về hệ tọa độ máy F với cùng tỉ lệ cho cả khuôn mặt. Thấy rõ mũ lưỡi trai đỏ, lọn tóc đen phủ trán, hai gọng kính tròn, cổ áo trắng và các sọc sáng trên vai áo khoác đen. Góc toàn thân ở f2580, f2640 và f2880 cho thấy quần sẫm, giày sáng và bánh mì. [Ảnh đối chiếu f2508](hen_face_2508.jpg)

| Phép đo trên f2508 | Kết quả |
| --- | --- |
| Hình mũ | Tỉ lệ giao trên hợp của vùng đỏ liền nhau là 93,92%. Độ lệch sắc độ trung vị trên phần giao là 0,60°. |
| Kính, tóc và miệng | Tương quan luma F/H của hai vùng gọng kính là 0,989 và 0,997. Tóc mái đạt 0,992 và vùng miệng đạt 0,994. |
| Sọc vai phải trong ảnh | Hai đỉnh luma cao hơn nền áo 184,0 và 170,4 mức ở F, 124,2 và 150,1 mức ở H sau khi nhận ánh sáng đêm của G. |
| Mép tóc | Trên 856 pixel cách mép tóc 2–5 pixel, phân vị 95 của sai số luma tuyệt đối so với nền là 2,70/255. Số pixel sáng hơn nền quá 20 mức là 0. Mở rộng phép đo sang 26 khung ở nhiều góc khác nhau cho cùng kết quả trên 21.743 pixel quanh đầu. |
| Da | Trong 1.624 khung nhìn thấy Hến, 1.602 khung có một vùng da mặt nguyên vẹn để đo. Phép chiếu và chiều sâu loại các vùng da bị che hoặc ra ngoài ảnh. R − B thấp nhất là 59 ở f4185, RGB (170, 139, 111), so với ngưỡng 20. Ở f2508, RGB là (197, 159, 119), R − B bằng 78. |
| Nhát cắn | Khung f2640 giữ bước chân và toàn thân. Ở f2687, Hến đưa bánh chạm miệng bằng đúng tay và khẩu hình của bản diễn gốc. Các khung sau cho thấy vết khuyết ở đầu ổ bánh. R − B trên mặt ở f2687 là 75. |

Nguồn diễn là các cuộn `HENEP3F_takes` cùng dữ liệu góc máy của chúng. Bản hình HENEP3 chứa ảnh gốc của cùng từng khung trước khi F cắt lại. Phần lộ thêm ở các góc rộng dùng chính trang phục đã chụp của Hến. Thân áo, cánh tay mang bánh và quần lấy từ f2668, f2760 và f2810. Cảnh gãi đầu giữ đầu và cánh tay đang diễn ở từng khung F, dùng tư thế đứng HENEP2D cho phần cổ tay áo và thân dưới. Góc đám đông dùng bước đi chính diện của cuộn `turn`. Sau khung cuối của cuộn, chân theo chu kỳ 84 khung của bản diễn. Đoạn hồi tưởng dùng lại đúng pha này.

Góc G được dựng trên Metal, tier 3, qua một khóa GPU. Hai lượt dựng cùng cảnh, có và ẩn N1, xác định những pixel cần thay bằng nền sạch. Chiều sâu của cảnh giữ đúng các cư dân và đồ vật đi trước Hến. RGB tóc được nội suy với alpha nhân trước. Hồi tưởng bờ hồ dùng chính màu tóc trong từng khung, với một vùng matte bên trong lấy từ góc nghiêng khớp của cảnh đến hồ.

## Các khoảng thay đổi so với G

| Cảnh trong bản dựng | Khung gốc của cảnh | Khung có pixel giải mã thay đổi |
| --- | --- | --- |
| Đến hồ · `arrival` | 245–376 | 262–376 |
| Trẻ ở hồ · `children` | 1232–1396 | 1232–1396 |
| Cận ông · `grand` | 1397–1506 | Sao nguyên G |
| Gãi đầu · `scratch` | 1507–1643 | 1507–1643 |
| Kẹt giữa đám đông · `trapped` | 2450–2535 | 2450–2535 |
| Lấy bánh · `bread` | 2536–2639 | 2536–2639 |
| Bước chân, nhát cắn · `stepBite` | 2640–2768 | 2640–2768 |
| Quay người · `turn` | 2769–2831 | 2769–2831 |
| Đám đông nhìn Hến · `wave` | 2832–2964 | 2832–2964 |
| Chợt hiểu · `realize` | 3128–3292 | 3128–3292 |
| Hồi tưởng quảng trường · `memorySquare` | 3476–3589 | 3476–3589 |
| Hồi tưởng ở hồ · `wait` | 3590–3703 | 3606–3703 |
| Cận ông cười · `smile` | 3704–3746 | Sao nguyên G |
| Ông và Hến · `together` | 4018–4139 | 4018–4139 |
| Lối đi giữa đám đông · `lane` | 4140–4279 | 4140–4279 |
| Cận đồng hồ đeo tay · `watch` | 4280–4345 | Sao nguyên G |
| Chào ông · `farewell` | 4346–4415 | 4346–4415 |

So sánh MD5 cả ba mặt phẳng YUV giải mã và SHA-256 gói nén theo từng PTS. Tổng cộng 1.641 khung thay đổi trong chín khoảng liên tục gồm **262–376, 1232–1396, 1507–1643, 2450–2964, 3128–3292, 3476–3589, 3606–3703, 4018–4279 và 4346–4415**.

Cả 35 cảnh dựng ngoài 14 cảnh ghép dùng nguyên luồng nén của G. N1 có số pixel nhìn thấy bằng 0 suốt ba cảnh `grand`, `smile` và `watch`. Ở `arrival`, 17 khung đầu dùng lại gói G. Hai khung f262–263 còn vắng Hến nhưng dùng chung ảnh tham chiếu với phần sau nên được mã hóa lại. Ở `wait`, cả 16 khung trước khi N1 bắt đầu vào hình được sao nguyên.

## Các sửa A–E của G

| Nội dung | Kiểm tra trên bản H |
| --- | --- |
| Màu Nhà hát, đồng hồ đêm | Các cảnh tháp Bưu điện, ba kim đúng XII ở f3873 và cảnh pháo trên mái đều khớp pixel với G. Ở phần bù nền Nhà hát phía sau N1, vật liệu tường dùng riêng chương trình đổ bóng của Nhà hát. Tại f2681, 90% pixel ngoài bóng N1 trong tấm nền dựng lại lệch tối đa 4 mức RGB so với G. |
| Bố cục | Cảnh ba người chạy dưới tháp, TV ngoài trời và ký ức về TV giữ nguyên gói hình. Ở f2687 thấy mặt, tay và bánh trong cú ngẩng máy. Ở f2880 đám đông đứng quanh Hến. Gói hình cảnh đếm ngược và đội hình cư dân giữ nguyên. |
| Ánh sáng, quần chúng và dây đèn | Đã so 28 khung thuộc cả 14 cảnh ghép, gồm f2850 và f4110. Trên 48.605.798 pixel nằm ngoài hai bóng nhân vật và biên đệm 12 pixel, phân vị 95 của sai số luma tuyệt đối tối đa là 2,79/255, phân vị 99 tối đa là 5,21/255 và PSNR thấp nhất là 45,60 dB. Ở f4170 và f4230 thấy khoảng trống giữa các hàng người và bóng đèn trên dây. |
| Hướng diễn | `check_yaw --post` đạt 24/24 nhịp, đủ 4.416 khung. Đối với Hến, bộ kiểm tra đọc đúng khung nguồn F, xác nhận hướng chiếu và tham chiếu kết quả yaw của bản diễn đã duyệt. Các vai còn lại dùng số đo từng khung của góc G. |
| Quét đỏ | Quét 4.416 khung ở độ phân giải giao. Có 6.196 vệt đỏ, 4.659 mẫu phân biệt và 3.275 mẫu được xếp ưu tiên dò chữ hoặc bảng ngang. Đã xem toàn cảnh và 94 ô đại diện, tối đa bốn ô mỗi nhịp. Các ô có mũ Hến, áo quần, ghế, phương tiện, cửa và biển phố sẵn có. Không phát hiện băng rôn hoặc nhãn hiệu mới. |

## Bàn giao

| Tệp trong `jobs-out/HENEP3H/` | Kích thước | Byte | SHA-256 |
| --- | ---: | ---: | --- |
| `hen_tap3_picture_1080x1920.mp4` | 1080 × 1920 | 141.231.434 | `cccef31be9eaca8a982a3823b1aa6b3f9c06e5821fb276b58872979bcef227f5` |
| `hen_tap3_contact.jpg` | 1628 × 1852 | 1.416.710 | `fae972af218dcbd62968b97829a14d6f4942ada8d7c86f10f03d7458b66ff650` |
| `before_after.jpg` | 2220 × 970 | 899.193 | `e8dcff725831647be2b1bf687cf01905aa729ac1863d55531b48f33ad5f810d6` |
| `docs/hen_face_2508.jpg` | 860 × 686 | 217.381 | `c98deb635732d813b7f658260c37235f055bc717bb07f93a8f9417c4ea8cebed` |

MP4 chỉ có một luồng hình H.264 High, yuv420p, BT.709, 30/1 fps, 4.416 khung, dài 147,200 giây. Cả 51 bản ghi x264 đều ghi CRF 15,0. Các PTS bằng đúng 512 lần số khung trên thang 15.360 Hz.

Ảnh tiếp xúc có 59 khung có nhãn, cách nhau 75 khung từ 0 đến 145 giây. Bảng trước/sau lấy trực tiếp từ hai MP4 G và H tại 10, 42, 50, 82, 88, 96, 105, 115, 135 và 145 giây. Các cặp ở 50 và 115 giây khớp pixel trong phim. Đối chiếu từng ô JPEG với lần giải mã độc lập cho PSNR luma tối thiểu 43,33 dB ở ảnh tiếp xúc, 43,82 dB ở cột G và 43,83 dB ở cột H.

## Hồi quy

Bộ chọn hồi quy ở base G chọn 74/2.340 tệp. Có 954 ca đạt, tám ca tự bỏ qua và sáu ca lỗi đã được ghi nhận trong báo cáo G. Hai ca Chrome headless NXJc và NXJcc chạy qua khóa GPU. Các ca SRVMAC, MIG1 và I1e chạy trên Mac và các ca vòng đời tiến trình Linux chạy trong container tạm của tác vụ. Bộ kiểm thử phim quảng bá `tests/promo1_*.test.mjs` đạt 94/94, trong đó sáu ca yaw cũng đạt khi chạy riêng.

Sáu lỗi là trường `remoteSoleMatrices` thiếu trong NQOCFU, số byte chân dung `D_portrait_man_ga.webp` lệch so với fixture, hai ca CIFIX112 ghim băm bộ trường học, ca CIFIX76 ghim bằng chứng OPSQ và ca RGCLEAN3b ghim băm `tools/build_pages.mjs`. Commit chỉ chứa công cụ dựng phim và báo cáo.

## Tái lập

Chạy từ gốc worktree trên máy Mac có Chrome, Metal, Vision, ffmpeg, ffprobe, Python với NumPy, OpenCV và Pillow. Hai bản MP4 đối chứng G và F có SHA-256 lần lượt là `3d9bddda38427ae0da9abdb73c102c4796bf9a907ea6281bc37693db2dc2c106` và `2b221638be61f9a3b417f66d15e7f3c8dccfb3dc1d78f34eeb91eda574f673c8`. Bản diễn HENEP3 được F chứng nhận có SHA-256 `fdcf8f1c90ec011533874f235ba423bff9ef576b9bbaf679a1f6901f9e3315e0`.

```sh
export HPW_NO_DEPLOY=1 HPW_MAC_GPU_SLOTS=1 OPENBLAS_NUM_THREADS=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_restore_shoot.mjs
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_restore_shoot.mjs --source-set
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_restore_shoot.mjs --night-plates --shots=trapped,bread,stepBite,turn,wave,realize,together,lane,watch,farewell
node tools/promo/hen/post_restore_packets.mjs
python3 tools/promo/hen/post_restore.py priors
swiftc -O -module-cache-path E/ep3/swift-cache tools/promo/hen/post_restore_matte.swift -o E/ep3/contour
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- E/ep3/contour E/ep3/native-mattes
python3 tools/promo/hen/post_restore.py extract
python3 tools/promo/hen/post_restore_comp.py
node tools/promo/hen/post_restore_poses.mjs
node tools/promo/hen/post_finish.mjs --restore --before="$HOME/hp-world-work/jobs-out/HENEP3G/hen_tap3_picture_1080x1920.mp4"
node tools/promo/hen/check_yaw.mjs --post
node tools/promo/hen/audit_b.mjs --restored-post
for check in frames identity skin background sheets red; do python3 tools/promo/hen/post_restore_review.py "$check"; done
```
