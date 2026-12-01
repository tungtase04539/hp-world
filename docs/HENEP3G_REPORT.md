# HENEP3G · Đồng hồ Bưu điện

**Chưa thể giao phim (NOT_SHIPPABLE).** Bản hình dùng diễn viên thế thân N1 mặc phục trang Hến trong 16 cảnh quay gốc. Cột “Trước” dựng lại mười khung bằng góc máy của `fix/HENEP3F`. Chưa có bản phim F hoặc bản diễn Hến đã duyệt trong các thư mục nguồn được phép đọc. Khi có hai nguồn này, cần khôi phục bản diễn đã duyệt rồi đối chiếu lại khuôn mặt, khẩu hình, nhát cắn và mười khung trước khi giao.

Khung hình đếm từ 0. Mỗi giây tương ứng 30 khung hình. Mốc thời gian trong bảng là thời gian trên bản MP4. Nhánh sửa là `fix/HENEP3G`, base `c1d09e54d16d337a3023a92ab335ebfad6d406a0`. Các cảnh lấy từ thành phố `e575d408f2437135ca8c08ccea98d34ef5f4a406` trên Metal, tier 3, qua một khóa GPU.

## A · Màu Nhà hát Lớn

Ảnh chuẩn `docs/nhahat_ban_ngay.jpg` chụp mô hình Nhà hát trong ánh sáng ban ngày. Màu sơn trung vị đọc từ 3.950 đỉnh tường Nhà hát là `#EFD9A0`. Màu tương ứng trên 1.987 đỉnh Bưu điện là `#F4DFA4`. Mỗi cảnh có hai lượt dựng đối chứng vật liệu tường tại cùng góc máy và cùng tư thế. Hiệu hai lượt cho vùng tường thực sự nhìn thấy, loại các đường phào trắng, cột, chân dung và người đứng phía trước. Phép đo bỏ biên ba pixel. H là trung bình góc trên vòng tròn, S và V là trung bình số học. Mẫu phim dùng RGB 8 bit giải mã từ MP4 bằng ma trận BT.709. Mẫu chuẩn lấy từ ảnh PNG gốc của lượt dựng ban ngày.

| Mẫu tường | Pixel | H | S | V | S so với ban ngày | ΔH so với ban ngày |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Bưu điện · 5 s · f150 | 399.797 | 40,1° | 49,5% | 53,4% | — | — |
| Nhà hát · ban ngày | 311.799 | 41,9° | 41,4% | 56,4% | 100% | 0° |
| Nhà hát · 60 s · f1800 | 164.733 | 40,8° | 46,7% | 68,7% | 112,8% | -1,1° |
| Nhà hát · 95 s · f2850 | 81.262 | 40,8° | 46,4% | 69,1% | 112,0% | -1,1° |
| Nhà hát · 131 s · f3930 | 24.098 | 39,6° | 44,8% | 68,9% | 108,1% | -2,3° |
| Nhà hát · 137 s · f4110 | 126.736 | 40,7° | 46,7% | 68,9% | 112,6% | -1,2° |

Cả bốn mẫu đêm đạt ngưỡng S ≥ 70% của chuẩn Nhà hát ban ngày và |ΔH| ≤ 10°. Trong ảnh pháo bật/tắt cùng góc f3941, mặt tiền tăng RGB trung bình (+14,9, +7,7, +6,0) mức. Ở f3954, khi chùm lạnh nở, mức tăng là (+10,1, +5,3, +12,8). Trung vị độ sáng bầu trời xấp xỉ 16,2/255 ở cả bốn khung đối chứng. Trong ô mái 308 × 134 pixel, nhiều nhất 1,27% mẫu đạt 250 ở bất kỳ kênh nào.

## Danh mục sửa theo khung hình

| Lỗi | Kết quả | Bằng chứng trên bản dựng |
| --- | --- | --- |
| A · Tường nhạt, cảnh pháo phủ hồng | **FIXED** | f1800, f2850, f3930, f4110 giữ sắc vữa vàng đất. f3930 có nền trời sẫm, các chùm vàng, hồng và xanh tách nhau, thấy rõ diềm và mái. Chân dung ở giữa mặt tiền còn nguyên. |
| B · Đồng hồ rời khỏi tháp, cận đêm giống ban ngày | **FIXED** | Đối chiếu f150 với f2040. Cùng tháp Bưu điện, vòng gạch, vòm, phào đứng và hồi tam giác. f0, f2040, f3011 và f3850 cho thấy vị trí đồng hồ trên tháp. Các cảnh đêm có mép trời tối, ánh đèn hắt từ hai phía của đồng hồ. f3873 giữ đủ XII và ba kim. |
| C · Góc máy che mặt hoặc mất nhân vật | **FIXED về bố cục, chờ đối chiếu bản diễn Hến** | f536–678, ba người đi đường lần lượt ngước nhìn đồng hồ rồi chạy ngang sân. Ở f600, mặt số ở 16,3% chiều cao. Ba người chạy tách nhau ở 35,5%, 48,2% và 63,9% bề ngang, ngay bên dưới hồi tháp. f2580, f2640 và f2687 cho thấy toàn thân, bước chân, rồi máy ngẩng theo miếng bánh lên miệng. f2850–2940 có khoảng trống giữa đám đông nhìn vào nhân vật đội mũ đỏ. |
| D · Phòng xem phạt đền và dãy xe trên kệ | **FIXED** | f900–1050, f1133–1189 và đoạn nhớ lại f3360–3475. Ở f990 thấy mép vỉa hè, bàn gỗ kê TV, mái hiên cửa hàng và đám người đứng trước đường phố đêm. f1031 cho thấy sân cỏ và quả bóng trên màn hình. |
| E · Người giống nhau, hai quả cầu trắng | **FIXED** | f3750–3781 là trung cảnh đếm ngược. Cư dân có mẫu thân, màu áo, tỉ lệ và pha chuyển động riêng. f4110, f4170 và f4230 cho thấy kết thúc với các bóng nhỏ trên dây đèn, mặt tiền và lối đi giữa đám đông. |

Ở f2880, tâm má của vai Hến ở 45,0% bề ngang và 43,0% chiều cao. Có 519/519 cư dân trong lượt quay hướng về điểm đứng của cậu, sai số dưới 5°. Ở f3750, kiểm 289 cặp vị trí cư dân liền kề. Trên 12 góc máy, cả 2.559 cặp cách nhau tối đa 1,5 m và nằm trong bán kính 18 m quanh máy đều có mẫu nhân vật khác nhau. Đội hình dùng 12 mẫu gần, 8 mẫu xa, 8 màu áo và hệ số tỉ lệ 0,95–1,05.

## F · Các mốc giữ nguyên

| Kiểm tra | Kết quả |
| --- | --- |
| Đồng hồ và pháo | Toàn bộ 1.105 khung có mặt số dùng hàm thời gian của bản trước. Trục kim giây đo trên MP4 là -6,10° ở f3872 và -0,25° ở f3873. Cả ba góc hình học bằng 0° ở f3873. Quả pháo đầu tiên mở ở f3891, tàn pháo cuối ở f4074. Đến 137 s, các nguồn sáng trên diễn viên lấy hướng từ hai dây đèn dọc quảng trường. |
| Bánh mì và diễn xuất | Một đỉnh động tác, đổi vết cắn đúng f2687. Tại khung này, tâm má ở 41,2% chiều cao. Trên 14 mẫu má nhìn thấy của ông và vai Hến, R − B nhỏ nhất là 60 mức. Các số đo của Hến ở đây là của thế thân. |
| Hướng nhìn, tiếp đất | `check_yaw --post` đạt 24/24 nhịp. Sai số tiếp đất tối đa của diễn viên là 3.89e-9 m và của quần chúng là 1.19e-7 m. |
| Phụ đề | Chiếu điểm hàm của diễn viên, cư dân và người đi xe qua máy quay, mặt phẳng cắt và khung cắt cuối. Trong 44 cảnh gốc có 626.970 lượt chiếu trong khung. Điểm thấp nhất ở 68,0% chiều cao, f4017 (fireworks). Năm đoạn hồi tưởng dùng lại khung đã kiểm. Phụ đề bắt đầu ở y1344, tức 70%. |
| Đáy hình | Đo luma trên 576 dòng cuối ở cả 4.416 khung. Độ lệch chuẩn ngang nhỏ nhất là 2,95 mức ở f3476. Phần dưới giữ chi tiết lát sân, mặt phố hoặc quần áo đến mép hình. |
| Băng rôn và nhãn hiệu | Các lớp băng rôn và quảng cáo bị tắt ở mọi cảnh. Quét 4.416 khung có 5.995 vệt đỏ qua thời gian và 4.487 mẫu phân biệt. Kiểm ảnh toàn khung và 94 ô ưu tiên, tối đa bốn ô mỗi nhịp. Màn hình TV chỉ vẽ sân và bóng. |

## Tệp bàn giao

| Tệp | Kích thước | Byte | SHA-256 |
| --- | --- | ---: | --- |
| `hen_tap3_picture_1080x1920.mp4` | 1080 × 1920 | 145.850.400 | `3d9bddda38427ae0da9abdb73c102c4796bf9a907ea6281bc37693db2dc2c106` |
| `hen_tap3_contact.jpg` | 1628 × 1852 | 1.413.614 | `9b55f64a3922df2b11b54f2189aa1a273e3f9cf0d5ac3e9195cb19db3150fbf0` |
| `before_after.jpg` | 2220 × 970 | 963.244 | `d46e1a3857b727c5bdf2adf94f317c0d25883e62a3e9dc2e1f505c3101330559` |
| `docs/nhahat_ban_ngay.jpg` | 1080 × 1920 | 499.578 | `355faf3520b965939e5e47eb0830394839ca5b1a8cc1befb091eaaf8c842fb87` |

H.264 High, BT.709, yuv420p 8 bit, 30/1 fps, 4.416 khung, 147,200 giây, một luồng hình. Toàn bộ 49 bản ghi x264 đều ghi CRF 15,0. PTS của từng khung bằng 512 × số khung trên thang 15.360 Hz. Ảnh tiếp xúc có 59 ô, từ 0 đến 145 giây, cách nhau 75 khung. Khi giải mã lại theo số khung, PSNR luma thấp nhất là 43,33 dB cho 59 ô của ảnh tiếp xúc và 44,24 dB cho mười ô “Sau”.

Mỗi ô ảnh tiếp xúc gồm toàn bộ khung hình dọc. Bảng so sánh ghép các cặp tương ứng 5, 20, 33, 60, 68, 88, 96, 125, 131 và 139 giây. Trong cột “Trước”, bốn cảnh ở 88, 96, 125 và 139 giây dùng thế thân khi dựng lại vai Hến, kể cả khi vai này ở ngoài khung. Sáu ảnh còn lại cũng dựng lại từ mã F. Dùng MP4 F có SHA-256 `2b221638be61f9a3b417f66d15e7f3c8dccfb3dc1d78f34eeb91eda574f673c8` để thay toàn bộ cột này khi có nguồn.

## Hồi quy và đầu vào

`test_select` chọn 74/2.340 tệp. Qua các môi trường hỗ trợ, 954 ca đạt, sáu ca lỗi đã biết và tám ca tự bỏ qua. Bộ 14 tệp `promo1_*.test.mjs` đạt 94/94. Hai ca NXJc và NXJcc đạt trên Chrome headless qua khóa GPU, với vai khách được chọn trước trong hồ sơ thử nghiệm. Nhóm SRVMAC đạt 28/28 khi cấp thư mục fixture riêng có quyền ghi. Các ca vòng đời Linux chạy trong container tạm của tác vụ. MIG1 đạt 11/11 trên Mac. I1e đạt 10 ca trên Mac và một ca dọn nhóm tiến trình trên Linux.

Sáu lỗi đã có trong báo cáo HENEP3F. Ca NQOCFU thiếu `remoteSoleMatrices`. Fixture ảnh chân dung chờ 42.648 byte trong khi tệp có 10.650 byte. Hai ca CIFIX112 gặp sai băm bộ trường học. CIFIX76 gặp sai băm bằng chứng OPSQ và RGCLEAN3b gặp sai băm `tools/build_pages.mjs`. Mã sản phẩm và các assertion của sáu ca này giữ nguyên.

| Đầu vào giữ nguyên | SHA-256 |
| --- | --- |
| `timeline.json` | `cd9118d7fb3e90ea5edae3c82eddbfc0599264e093ae714da20c4d4b65389e40` |
| `mix.wav` | `d16bd15b4a42b8c873240ed6ab72d78fe9dca3df9bd7b44bbecb11a2f387a471` |
| `caps.ass` | `e0cbfcf8baece771d053fb8f6b495c7433914f539db5ad27bf466fa922798d69` |

## Tái lập

Chạy từ worktree trên Mac có ffmpeg và ffprobe trong `jobs-out/PROMO_SHARED/bin`. Lệnh dưới đây tái lập bản có thế thân và cột ảnh dựng lại.

```sh
export HPW_NO_DEPLOY=1 HPW_MAC_GPU_SLOTS=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
node mac-kit/mac_gpulock.mjs run --timeout-sec 1800 -- node tools/promo/hen/post_shoot.mjs --daylight
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_shoot.mjs --master --blocking-double
node mac-kit/mac_gpulock.mjs run --timeout-sec 1800 -- node tools/promo/hen/post_shoot.mjs --master --light-reference --shots=fireworks
node mac-kit/mac_gpulock.mjs run --timeout-sec 1800 -- node tools/promo/hen/post_previous.mjs
node mac-kit/mac_gpulock.mjs run --timeout-sec 1800 -- node tools/promo/hen/post_shoot.mjs --master --caption-audit --blocking-double
node tools/promo/hen/post_finish.mjs --before-frames=E/ep3/before
node tools/promo/hen/check_yaw.mjs --post
node tools/promo/hen/post_owner_review.mjs
node tools/promo/hen/post_luma.mjs --owner-cut
node tools/promo/hen/audit_b.mjs --owner-cut
```
