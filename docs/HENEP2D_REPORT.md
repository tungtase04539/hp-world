# Hến tập 2 · Sửa màu da và góc mặt

Bản D sửa 464 khung ở cảnh 15, 16 và 17. Hến có da ấm khi đi qua cửa hiệu. Ở bàn cờ, thấy được mắt sau kính, má và đường hàm dưới lưỡi trai. Khi ông cười, Hến vẫn hơi cúi và quay mặt về phía máy đúng một lần. Tất cả 3.757 khung còn lại khớp từng byte sau giải mã với HENEP2C.

## Đối chiếu hình

Chỉ số khung bắt đầu từ 0. Cột cuối ghi số khung có ít nhất một mẫu Y, U hoặc V khác bản C. Bảng SHA-256 trong thư mục giao có một dòng cho mỗi khung của cả hai bản, kèm hình chữ nhật nhỏ nhất chứa các mẫu thay đổi. Tọa độ cuối của hình chữ nhật là cận trên mở. [Bảng đối chiếu 4.221 khung](HENEP2D_FRAME_SHA256.tsv)

| Khung đầu–cuối | Cảnh | Số khung | Số khung khác |
| --- | --- | ---: | ---: |
| 0–3667 | 1–13b | 3.668 | 0 |
| 3668–3872 | 15 · đi ngang cửa hiệu | 205 | 205 |
| 3873–4016 | 16 · đến ghế và ngồi xuống | 144 | 144 |
| 4017–4105 | 16b · cận Hến xin chấp xe | 89 | 0 |
| 4106–4220 | 17 · ông cười | 115 | 115 |

Hai khoảng khác liên tục là **3668–4016** và **4106–4220**. Ở cả hai khoảng, phép ghép chỉ tác động đến đầu, cổ và mép hình cũ của Hến. Hợp của các vùng khác nằm trong x = 53–591, y = 472–935. Toàn bộ vùng phụ đề từ hàng 1344 đến 1919 khớp từng mẫu trong cả 4.221 khung.

Có thể kiểm độc lập từng cột SHA bằng cách giải mã từng bản MP4 rồi đối chiếu các dòng theo thứ tự trình chiếu.

```sh
ffmpeg -v error -i "$movie" -map 0:v:0 -vsync 0 -c:v rawvideo -pix_fmt yuv420p -f framehash -hash sha256 -
```

## Màu da trước cửa hiệu

Lớp chỉnh màu cho biển cửa hiệu ở bản C phủ lên má Hến trong 74 khung cận, từ 3668 đến 3741. Đầu cảnh rộng ở khung 3742 đã có da ấm. Bản D giữ diễn xuất tách từ chính Hến trong lượt B, gồm 38 pha bước chân và đúng bộ quần áo. Đã chiếu lại khuôn mặt vào cảnh gốc, loại phần da khỏi lớp màu biển hiệu và chỉnh sắc da theo cận 16b. Ở mép mũ và tóc, đã tách lại nền lá cây và vệt trắng của cửa kính trong các pha có lẫn nền.

Phép đo dùng RGB 8 bit từ bản MP4 giải mã BT.709. Với mỗi khung, vùng đo gồm da lộ ở má, mũi và hàm. Mặt nạ lập trên C rồi dùng cùng tọa độ trên D. Một elip nhỏ ở má kiểm tra độc lập dấu và ngưỡng R − B. H là góc màu HSV của bộ RGB trung bình. Mẫu 16b ở khung 4053 cho RGB (188,6 / 125,2 / 66,8), H = 28,8°. Mẫu đường phố 10b ở khung 2538 cho (191,7 / 136,5 / 96,8), H = 25,1°.

| Khung | Pixel da | RGB trước (R / G / B) | RGB sau (R / G / B) | R − B trước | R − B sau | H sau | Lệch H so với 16b |
| ---: | ---: | --- | --- | ---: | ---: | ---: | ---: |
| 3668 | 1322 | 100,1 / 114,0 / 123,1 | 155,0 / 114,3 / 75,1 | −23,0 | 79,9 | 29,5° | 0,7° |
| 3678 | 709 | 96,1 / 109,4 / 117,7 | 150,2 / 108,5 / 69,1 | −21,6 | 81,2 | 29,2° | 0,4° |
| 3688 | 1243 | 103,6 / 122,6 / 135,6 | 165,2 / 122,8 / 80,3 | −32,1 | 84,9 | 30,0° | 1,3° |
| 3700 | 1162 | 112,3 / 127,6 / 138,8 | 167,7 / 127,8 / 88,1 | −26,5 | 79,6 | 29,9° | 1,1° |
| 3709 | 1293 | 105,1 / 116,7 / 124,4 | 155,9 / 115,9 / 77,7 | −19,3 | 78,2 | 29,3° | 0,5° |
| 3719 | 1247 | 100,9 / 112,5 / 120,3 | 151,9 / 113,2 / 77,3 | −19,4 | 74,6 | 28,9° | 0,1° |
| 3729 | 1433 | 109,6 / 126,1 / 137,2 | 166,5 / 128,0 / 91,4 | −27,6 | 75,1 | 29,2° | 0,5° |
| 3740 | 1165 | 112,6 / 129,1 / 140,3 | 167,3 / 130,2 / 94,3 | −27,7 | 73,0 | 29,5° | 0,7° |
| 3750 | 363 | 143,1 / 105,9 / 83,1 | 143,5 / 106,1 / 83,7 | 60,0 | 59,8 | 22,5° | 6,3° |
| 3760 | 348 | 139,9 / 102,4 / 78,3 | 140,7 / 103,0 / 78,9 | 61,6 | 61,8 | 23,4° | 5,4° |

Cả mười mẫu có R > B và R − B ≥ 20. Biên nhỏ nhất là 59,8. Tám mẫu thuộc cỡ cận lệch màu nhiều nhất 1,3° so với 16b. Kiểm riêng vùng má qua toàn bộ 74 khung cận cho R − B từ −39,1 đến −14,9 trước sửa và từ 70,9 đến 93,8 sau sửa. Cả 131 khung rộng cho R − B từ 59,9 đến 110,7 trên vùng má.

## Mặt Hến ở bàn cờ và các cảnh đã rà

Đầu Hến khi ngồi lấy từ cận chính diễn viên ở khung C4017. Đã tách tóc sát đường viền, lọc màu với alpha nhân trước khi thu nhỏ và ghép vào cổ áo trên thân cũ. Ở cảnh 17, góc nhìn đổi dần từ khoảng 47° xuống 27° về phía máy khi lời ông bắt đầu ở 137,04 giây. Lượt quay diễn ra ở khung 4112–4124 rồi giữ đến hết phim. Hến cúi 12,0° ở cảnh này. Có thể đối chiếu cả khung rộng và chi tiết mặt ở 3950, 4130 và 4200. [Ảnh trước và sau](../before_after.jpg)

| Cảnh | Kết quả rà từng khung |
| --- | --- |
| 3 · 201 khung | Bin và hai người ở cửa sổ xuất hiện trong cảnh. Không có hình tách của Hến. |
| 13 · 266 khung | Trong phần hồi tưởng cuối, Hến hiện ở 3379–3426 và 3459–3473 qua lượt diễn gốc trong game. Đo đủ 63 khung thấy má, R − B thấp nhất 48,0. Đoạn xen giữa quay đèn và tán cây. Mép tóc sạch. |
| 13b · 194 khung | Bàn cờ có ông, người công nhân và nhóm đứng xem. Hến chưa xuất hiện. |
| 15 · 205 khung | Rà đủ 38 pha đi qua hai cỡ hình. Đã làm sạch vệt nền cửa kính và lá còn bám mũ, tóc. |
| 16 · 144 khung | Áp mép tóc sạch trong 58 khung đi tới ghế. Trong 86 khung chuyển sang ngồi, mắt, má và hàm đọc được ở góc ba phần tư. Giữ điểm tựa của thân và chân. |
| 16b · 89 khung | Cận ấm dưới đèn, không thấy quầng ở mép tóc. Phép đo xuyên suốt trên má cho R − B trên 121 ở cả 89 khung. Toàn cảnh khớp SHA-256 với C. |
| 17 · 115 khung | Kiểm mặt nghiêng ở đầu cảnh, trong lượt quay và khi giữ góc cuối. Thấy mắt và kính cùng nằm trên mặt. |

## Hướng đầu, chân, bố cục và biển bảng

`check_yaw --repair` đạt **24/24 cảnh**. Ba cảnh sửa dùng chuỗi đo hướng đầu, ngực và hông khi kết xuất từng khung trên Metal, Apple M5 Ultra, T3. 21 cảnh còn lại kế thừa kết quả PASS của C sau khi kiểm mã băm của từng khung trong toàn cảnh.

| Cảnh | Chuyển động đo được | Số lần đảo chiều | check_yaw |
| --- | --- | ---: | --- |
| 15 | Hến giữ hướng khi đi. Hai người nhìn theo quay đầu 37,82° mỗi người. | 0 | PASS |
| 16 | Hến xoay cả người 57,87° vào ghế. Đầu đi cùng hông. | 0 | PASS |
| 17 | Hến quay đầu 20,00° về phía máy khi ông cười. Hông giữ hướng. | 0 | PASS |

Sai số tiếp đất lớn nhất trong ba cảnh là 0,00000107 mm. Đế giày thấp nhất trong hình ở mức 66,5% chiều cao, phía trên dải phụ đề 30%. Bộ quay ghi 0 lượt vẽ vật thể cấm. Bộ dò màu đỏ đọc đủ 4.221 khung, nối được 3.537 vùng chuyển động và gom thành 2.147 nhóm hình ứng viên. Đã đối chiếu các vùng sửa với ảnh đại diện, xem 42 vệt giao vùng sửa thuộc 37 nhóm. Màu đỏ ở đây thuộc mũ, trang phục hoặc người cạnh bàn. Không thấy bảng hay băng rôn khẩu hiệu đỏ.

## Tệp giao và kiểm giải mã

Bản hình dài **140,70 giây**, một luồng H.264, BT.709, yuv420p, 1080 × 1920, đúng 30 fps. Tỷ lệ điểm ảnh 1:1, tỷ lệ hiển thị 9:16. Mỗi khung dài 512 tick trên đồng hồ 15.360 tick/giây. Toàn phim dùng x264 **CRF 0** với một cấu hình AVC xuyên suốt. Cách mã hóa không mất dữ liệu này bảo toàn từng mẫu YUV ngoài mặt nạ khi tua hoặc phát liên tục. FFmpeg giải mã khớp đủ 4.221 SHA đã tính từ các mặt phẳng YUV trước khi nén.

AVFoundation giải mã liên tục đủ 4.221 khung. Phép đối chiếu độc lập tại 12 mốc khớp SHA-256 với FFmpeg, kể cả hai phía điểm cắt 3668 và cảnh cận 16b. Chrome trên Mac tua được đến đủ 11 mốc thử trong thẻ video ở 1080 × 1920. Màu trung bình của các ô 5 × 5 pixel trên Chrome lệch FFmpeg nhiều nhất 3 đơn vị trên thang 8 bit.

| Tệp trong `jobs-out/HENEP2D/` | Byte | SHA-256 |
| --- | ---: | --- |
| [Bản hình](../hen_tap2_picture_1080x1920.mp4) | 773.532.897 | `c5780455ef67cfc937d7ec3c3456e9ed9d1c67435c15a231cdfa24d4d25ff403` |
| [Contact sheet · 24 cảnh](../hen_tap2_contact.jpg) | 717.695 | `bb9c363015bff8ad48884efc682c486247de302620802d23b7b6a00d94bda51e` |
| [Trước và sau · 3700, 3740, 3950, 4130, 4200](../before_after.jpg) | 579.797 | `aca754b752b89ad37a84e753ca5aecdddc1bdb6c34a0f08f0d92b5d05c836d42` |
| [SHA-256 từng khung](HENEP2D_FRAME_SHA256.tsv) | 599.688 | `945a565ea3231e08367001738a9589bcf16a0ab6a6b91aa74c47eed406d939f7` |

## Nguồn và tái lập

Nhánh `fix/HENEP2D` bắt đầu ở `ac1d4cc332ef6dbb664a091392f46e91ed368a40`. SHA-256 bản hình C là `bf2e32d3d636db95dad74319a705873b4d88ce7a01bb5b5684c2cb591d07884c`. Gói thành phố để quay dùng đúng phiên bản `e575d408f2437135ca8c08ccea98d34ef5f4a406` của C. SHA-256 đầu vào v4 như sau.

| Đầu vào | SHA-256 |
| --- | --- |
| `timeline.json` | `b265dbffaa7c46db163cba56959a8985a0b76ef2a6bdb30dfc9d564dc715d0a5` |
| `mix.wav` | `2ea4d9b531d0e524923c083a3ff833495f31f913b0929a2538132cacadcc2861` |
| `lines.json` | `7a847b1dbd3ea710297871cc18df9b66a67239a459bb4777e30010e27d6c95e0` |

Trình tự chạy trong worktree dùng Python 3 với NumPy 1.26.4, Pillow 10.4.0 và OpenCV 4.10.0.84. Các bước dựng và đo trên GPU dùng một suất gpulock.

```sh
export HPW_NO_DEPLOY=1 HPW_MAC_GPU_SLOTS=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
node mac-kit/mac_gpulock.mjs run -- node tools/promo/hen/light_plates.mjs --from-light
python3 tools/promo/hen/repair_textures.py
node mac-kit/mac_gpulock.mjs run -- node tools/promo/hen/repair_capture.mjs
python3 tools/promo/hen/repair_finish.py
node tools/promo/hen/check_yaw.mjs --repair
python3 tools/promo/hen/repair_review.py
node tools/promo/hen/audit_b.mjs --repair
```

## Hồi quy

Bộ promo đạt **94/94**. Bộ chọn xét 14 tệp, chọn 74 trong 2.340 tệp kiểm thử. Tổng hợp sau các lượt chạy lại có **954 đạt, 6 lỗi, 8 bỏ qua**. NXJc và NXJcc đạt 2/2 trên Chrome headless qua gpulock, gồm 15 phép đo trang thật và 54 trạng thái giao diện. Các ca watchdog và dọn tiến trình con chạy trong không gian PID riêng với 2 CPU, 2 GiB. Các lần chạy lại dùng môi trường Git của Mac cho NX153 và I1e, cùng tiến trình init riêng cho NX79 và TSPORT.

Sáu lỗi trùng với kết quả đã ghi ở HENEP2C. Build Pages ghim kích thước `D_portrait_man_ga.webp`. Hai lượt CIFIX112 ghim mã băm bộ kiểm trường học. CIFIX76 ghim mã băm OPSQ. RGCLEAN3b ghim tệp bảo vệ. NQOCFU thiếu `remoteSoleMatrices`. Bảy ca yêu cầu bộ gltfpack và một ca yêu cầu dữ liệu R0_OV được trình chạy ghi bỏ qua. Các phép kiểm bản phim đều đạt.
