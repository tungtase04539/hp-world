# Hến tập 2 · Bản nhẹ v4

Tập phim kết ở bàn cờ vỉa hè hồ Tam Bạc. Trong lúc cả phố mất điện, Hến vẫn cúi đầu khi ngọn đèn duy nhất bật lên trên cậu. Tối hôm sau, cậu tự đi tìm ông. Khung cuối giữ hai ông cháu dưới đèn sau câu “Hai con xe cũng được!”. Mẹ của Hến vắng mặt trong bản hình.

Nhánh `fix/HENEP2C` kế thừa bản giao HENEP2B `4247fa7a9a09819617b68b70ddfc54b5ba3a1cb6`. Commit `hotfix/rel2-live` của Mac là `e575d408f2437135ca8c08ccea98d34ef5f4a406`, đã có trong lịch sử của nhánh. Gói thành phố để quay cũng mang đúng SHA này. Thay đổi trong Git thuộc công cụ quay và báo cáo.

## Bản giao

Hai luồng hình có đúng **4.221 khung**, 1080 × 1920, 30 fps, H.264 High, CRF 15, yuv420p, BT.709. Hình chạy từ khung 0 đến 4.220, tổng cộng 140,70 giây. Mỗi gói hình dài 512 tick trên đồng hồ 15.360 tick/giây. Bản xem giữ trọn 141,20 giây của `mix.wav`, gồm cả 0,50 giây âm thanh sau điểm kết hình. Âm thanh ALAC giải mã về PCM 16 bit, stereo 48 kHz, trùng từng mẫu với WAV.

| Tệp | Byte | SHA-256 |
| --- | ---: | --- |
| `hen_tap2_picture_1080x1920.mp4` | 110.783.440 | `bf2e32d3d636db95dad74319a705873b4d88ce7a01bb5b5684c2cb591d07884c` |
| `hen_tap2_preview_with_audio.mp4` | 123.787.724 | `0dd31b64257264c28ba6b0beb281f5d067db6606e0f0064d19b8433d4ab3fe46` |
| `hen_tap2_contact.jpg` | 527.365 | `215bc51d4fab679dd4157fc742e471db459a7ce77a540a173670d57f263e0958` |

Contact sheet gồm 6 cột × 4 hàng. Mỗi ô lấy đúng một khung của bản hình đã giao và ghi số cảnh cùng giờ bắt đầu trong v4. Thẻ kết ở 140,70 giây là mốc kết hình.

## Các cảnh thay mới

| Nhịp | Dựng hình theo lời v4 |
| --- | --- |
| 3 | Bin mặc áo vàng, đầu cúi 33°, lẻn vào ngõ Tam Bạc. Ở khung 569 bóng đèn có RGB (235, 227, 218). Sang khung 570 bóng tối còn (28, 32, 40). Sau đó hai cửa chớp mở. Người mặc sơ mi và cô bán cá quay ra một lần, cả hai khuôn mặt đều ở trong hình suốt lượt quay. |
| 5 | Bàn cờ tương tác `life_chess-lake` ở (−933, 345), sát hồ Tam Bạc. Bàn, hai ghế và 32 quân thuộc trò chơi. Ông ngồi đối diện công nhân bến cảng, cúi 42,7–45,6° khi đi quân. Đèn trên bàn giữ sáng suốt 266 khung. |
| 13 | Hồi tưởng cắt lần lượt tới Na ở chợ, Bin dưới bóng đèn vừa tắt và Hến đi cúi đầu trên Điện Biên Phủ. Ba đoạn đều lấy từ chính các cảnh 4, 3 và 6. |
| 13b | 91 khung đầu trở lại cảnh 5. Từ khung 3.565, sáu người đứng thành vòng quanh bàn, ông vẫn cúi đầu và mỉm cười. Cả hai nhịp hồi tưởng dùng hệ số bão hòa 0,79. |
| 15 | Điện Biên Phủ đã có điện. Ba cột phố thật ở x ≈ 796, 829 và 862 sáng lần lượt khi Hến đi tới. Cắt nối bước đi giữa các cột. Mỗi cột có mạch riêng. Người mặc sơ mi và cô bán cá dừng lại nhìn một lần, trên hình đủ cả 18 khung quay đầu của mỗi người. |
| 16 | Hến đi đến ghế trống rồi ngồi xuống đối diện ông. Cùng một đèn chiếu sáng hai ghế và mặt bàn. |
| 16b | Cận Hến hơi cúi, mỉm cười khi xin ông chấp một con xe. Chuyển động môi lấy biên độ từ bản thu lời riêng của Hến. |
| 17 | Ông cười và bắt đầu giơ bàn tay ở khung 4.114, theo lời ông ở 137,04 giây. Ba người xem đứng sau bàn. Khung rộng giữ nguyên tới hình cuối. |

Ba cột ở cảnh 15 chuyển sáng trong các khoảng 3.766–3.784, 3.797–3.815 và 3.829–3.847. Mỗi lần chuyển dài 0,60 giây. Đo trực tiếp vùng kính trong bản H.264 cho RGB trước lần bật tương ứng (30, 34, 42), (29, 33, 41), (28, 32, 40). Cả ba đạt (235, 227, 218). Khung cúp điện 1.735 và tín hiệu đèn của Hến từ khung 2.513 nằm trong những cảnh giữ nguyên từ B.

Nhân vật phụ dùng các mẫu cư dân trong gói thành phố. Hến ở các cảnh mới dùng hình của chính cậu tách từ bản B bằng mặt nạ thị giác cục bộ. Chu kỳ đi gồm 38 hình liên tiếp. Cận mặt và góc nghiêng lấy từ các khung riêng. Khi ngồi, phần thân trên ghép với chân có khớp của nhân vật trong game để đầu gối gập, giày chạm đất, và mép bàn che người đúng phối cảnh. Hai câu thoại cuối dùng các tệp `m16b.mp3` và `m17.mp3` để điều khiển miệng diễn viên. Tiếng phát trong bản xem luôn lấy từ bản mix.

## Đối chiếu hình và hướng đầu

16 cảnh giữ lại gồm 2.741 khung. So sánh SHA-256 của từng khung YUV đã giải mã từ bản hình cuối với bản B cho kết quả trùng toàn bộ. 1.123 khung quay mới ghi hướng đầu, ngực, hông và độ cao đế giày ngay lúc kết xuất trên Apple M5 Ultra, Metal, T3. Với Hến, phép đo dùng tư thế đặt hình diễn xuất vào cảnh và phần thân có khớp khi ngồi. Phép so hồi tưởng chọn lại khung theo chỉ số giải mã, áp cùng độ bão hòa, rồi so SSIM từng khung sau nén. SSIM nhỏ nhất của 357 khung dùng lại là 0,992657.

`check_yaw --light` kiểm lại chuỗi hướng người của từng đoạn mới. Phần kế thừa dùng chứng nhận trong `docs/HENEP2B_REPORT.md` và phép khớp hình theo SHA-256. Cột nguồn dưới đây ghi số khung của từng cuộn, tính từ 0. B và C là bản HENEP2B và HENEP2C.

| Nhịp | Khung đầu–cuối | Nguồn đo | check_yaw |
| --- | ---: | --- | --- |
| 1 | 0–188 | B1 · 0–188 | PASS |
| 2 | 189–373 | B2 · 189–373 | PASS |
| 2b | 374–449 | B2b · 374–449 | PASS |
| 3 | 450–650 | C3 · 450–650 | PASS |
| 4 | 651–960 | B4 · 652–961 | PASS |
| 5 | 961–1226 | C5 · 961–1226 | PASS |
| 6 | 1227–1498 | B6 · 1282–1553 | PASS |
| 6b | 1499–1630 | B6b · 1554–1685 | PASS |
| 7 | 1631–1790 | B7 · 1686–1845 | PASS |
| 8 | 1791–1929 | B8 · 1846–1984 | PASS |
| 8b | 1930–1991 | B8b · 1985–2046 | PASS |
| 9 | 1992–2235 | B9 · 2047–2290 | PASS |
| 10 | 2236–2467 | B10 · 2291–2522 | PASS |
| 10b | 2468–2542 | B10b · 2523–2597 | PASS |
| 11 | 2543–2761 | B11 · 2598–2816 | PASS |
| 11b | 2762–2830 | B11b · 2817–2885 | PASS |
| 11c | 2831–2941 | B11c · 2886–2996 | PASS |
| 12 | 2942–3207 | B12 · 2997–3262 | PASS |
| 13 | 3208–3473 | B4 · 839–929 / C3 · 525–604 / B6 · 1386–1480 | PASS |
| 13b | 3474–3667 | C5 · 1066–1156 / C13b · 3565–3667 | PASS |
| 15 | 3668–3872 | C15 · 3668–3872 | PASS |
| 16 | 3873–4016 | C16 · 3873–4016 | PASS |
| 16b | 4017–4105 | C16b · 4017–4105 | PASS |
| 17 | 4106–4220 | C17 · 4106–4220 | PASS |

Trong bảy đoạn quay mới, mỗi người có tối đa 0 lần đảo hướng theo ngưỡng của `check_yaw`. Sai số tiếp đất lớn nhất của đế đang chạm sàn là 0,0000013 mm. Với cảnh giữ từ B, báo cáo nguồn ghi 0,000014 mm. Đế giày nhìn thấy thấp nhất ở 66,5% chiều cao hình. Khung cận giữ mặt và miệng phía trên vùng chữ. Khoảng cách trên hình từ mốc đầu đến đỉnh đầu đạt ít nhất 61 px cho ông ở cảnh 5, 474 px cho Hến ở cảnh 16b, 75 px cho ông và 73 px cho Hến ở cảnh 17. Cận cảnh 12 giữ nguyên khuôn hình đã kiểm từ B. Đã xem lại hai đoạn đông người 8b và đầu cảnh 9 trên bản B trước khi giữ hình.

Bộ dò vùng đỏ đã đọc đủ 4.221 khung ở độ phân giải gốc trong mỗi tệp. Bản hình có 3.526 chuỗi ứng viên và 1.019 vùng có dạng bảng hoặc chữ. Bản xem có 3.698 chuỗi và 1.014 vùng như vậy. Đã đối chiếu các vùng ở cảnh mới, vùng kế thừa từ bản B và 275 hình đại diện phát sinh ở bản có phụ đề. Các chỗ đỏ trong hình là quần áo, mũ, đồ vật, đèn xe hoặc biển kinh doanh. Riêng bảng thông báo đỏ kẻ dòng ở tường bệnh viện phía sau cảnh 16 được bỏ khỏi lần quay cuối. Vùng bảng ở khung 3.936 có 0 điểm ảnh đỏ sau khi quay lại. Cả hai bản đạt yêu cầu về bảng khẩu hiệu và băng rôn.

## Âm thanh và phụ đề

SHA-256 PCM sau giải mã là `361d7f1b12d475a939334f63ac2887ebe91b97f792079cf54be2d7c5729172bd`. Tệp dựng dùng trực tiếp `v4/timeline.json` cho mốc hình, `v4/mix.wav` cho tiếng và 134 sự kiện trong `v4/caps.ass` cho phụ đề. CoreText trên máy dựng chọn Helvetica thay cho Segoe UI Black. Đã xem phụ đề trên các cận mặt và câu kết.

Bản xem tái hiện nguyên văn tệp ASS chủ giao. Đối chiếu với `v4/lines.json` thấy tám chỗ khác chữ ở năm dòng thoại. Cụ thể, `n04` và `m05` viết “gầm” thay cho “gằm”. Hai chữ “cũng” của `m05` và một chữ “cũng” của `l05` thành “C NG”, trong đó một lần ngắt qua hai sự kiện phụ đề ở 36,51–38,10 giây. `l05` còn viết “bếp” thay cho “biết”, `n09` hiện “H” cho “hũ”, và `m15` hiện “C” cho “cũ”. Các mốc và bản thu tiếng vẫn theo v4.

## Hồi quy

Bộ promo đạt 94/94. Bộ chọn xét 18 tệp thay đổi, chọn 74 trong 2.340 tệp thử. Tổng số lượt đạt của các tệp đã chọn là 954, có 6 lượt lỗi và 8 lượt được trình chạy ghi bỏ qua. NXJc và NXJcc đạt 2/2 trên Chrome headless qua gpulock, với 15 phép đo trang thật và 54 trạng thái giao diện. Kiểm bổ sung G3a bằng cùng trình duyệt đạt. Ba ca watchdog và một ca I1e dọn tiến trình con chạy đạt trong một container Linux riêng, giới hạn 2 CPU và 2 GiB. MIG1 và TSPORT giữ dữ liệu tạm trong thư mục của lần thử, tiến trình cần dừng dùng worktree làm thư mục hiện hành. Ở lượt TSPORT đầu, bộ bảo vệ PID đã chặn dừng fixture. Thư mục fixture riêng được chuyển về worktree để dọn. Đã xác minh lại quan hệ cha–con, thời điểm tạo, inode và thư mục hiện hành trước khi dừng PID. Lượt chạy lại TSPORT đạt 16/16. Lượt NX79 trên Mac gặp ESRCH khi tiến trình đã thoát giữa phép kiểm và lúc dọn. NX79 sau đó đạt 1/1 trong môi trường PID riêng của lần quay. Con số tổng dùng hai kết quả chạy lại này.

Sáu lượt lỗi đã có trên HENEP2B và được ghi ở mục hồi quy của báo cáo B. Build Pages ghim kích thước `D_portrait_man_ga.webp`. CIFIX112 ghim mã băm bộ kiểm trường học ở cả hai chế độ. CIFIX76 ghim mã băm OPSQ. RGCLEAN3b ghim tệp bảo vệ. NQOCFU thiếu `remoteSoleMatrices`. Các phép kiểm bản phim ở trên đều đạt.

## Dựng lại tại worktree

Các lệnh dùng bản hình HENEP2B đã giao, bộ đầu vào v4 và gói game ghim theo SHA. Ảnh trung gian, bản đo từng khung và hồ sơ kiểm biển nằm trong `E/light`. Bản giao nằm trong `~/hp-world-work/jobs-out/HENEP2C`.

```sh
export HPW_NO_DEPLOY=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
node mac-kit/mac_gpulock.mjs run --timeout-sec 3200 -- node tools/promo/hen/light_plates.mjs
node mac-kit/mac_gpulock.mjs run --timeout-sec 3200 -- node tools/promo/hen/light_shoot.mjs --master
node tools/promo/hen/light_edit.mjs
node tools/promo/hen/check_yaw.mjs --light
node tools/promo/hen/light_review.mjs
node tools/promo/hen/audit_b.mjs --light
node tools/promo/hen/audit_b.mjs --light --preview
```
