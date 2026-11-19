# DRUM3 - sửa vai, quay f03, phim v3e

19/11/2026, nhánh `mac/DRUM3`, base `356ace8dc3fa1cad8e083940adc6032521b24523`. **DRUM3 FILM V3E READY 19:40:25 +0700**, khoảng 23 phút sau khi bắt đầu. Game/capture commit `9d135adb5322d47ea0ebef9660dc52c97fddb9de`.

## Bàn giao

Trong `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`:

- `film_v3e_master_2160x2880.mp4`, `_master_2160x2880_female.mp4`, `_1080x1440_female.mp4`, `_web_810x1080.mp4`; web **12.990.682 byte**, dưới 14 MB.
- `film_v3e_poster.jpg`, `film_v3e_contact.png/.jpg`, JSON nguồn; `f03_drum3_draft_810.mp4` đủ 150 khung, 60 fps, CRF16.
- `stills_E/f03_drum3_shoulder_strip.jpg`: 16 crop native 760x760, thu 380, ghép 8x2, khung 0/10/.../140/149. `f03_drum3_before_after.jpg`: v3d bên trái, mới bên phải; lấy đà khung 53 phía trên, hồi khung 70 phía dưới. Đã giao trước master, sau đó cập nhật từ master chính thức. Sáu PNG 2160x2880 và sidecar tại khung 0/30/53/60/70/149.
- `drum3.patch` chỉ gồm `js` và `tests`, `drum3.READY` ghi sau patch. Bằng chứng, nháp, nhận xét và script kiểm ở jobs-out/DRUM3; không commit ảnh/video/E.

## Nguyên nhân và sửa

**A:** đường tay cũ kéo humerus ra sau; swivel theo hướng dùi và phép xoay tích lũy làm da vai xoắn, kéo ống tay thành gai. Chuyển tay sang mặt phẳng trước-bên, trả arm/forearm về frame nghỉ trước mỗi lần giải IK; adapter cục bộ bao phủ cả lượt giải cổ tay của GRIP1.

**B:** khuỷu ready bị hút vào sườn, tang contact cũng quá sát thân. Đưa khuỷu ra ngoài, đổi pole liên tục khi về tiếp xúc; ready trong fixture dạng tay **25,81 độ**, cẳng tay nâng **42,02 độ**. Giữ điểm chạm, nhịp và cấu trúc lấy đà/quất/nảy/hồi.

**C:** `RightShoulder` có ở cả full/lite nhưng trước đây đứng yên. Nay nâng **12-20 độ**, protract **0-6 độ**, spine nghiêng **4 độ** lúc lấy đà. Sửa hàm chuyển pha C1, tăng độ chính xác tìm góc chạm và thêm rào mặt trống trơn để tránh bước đẩy 3 mm của controller.

Vệt tối còn lại có self-shadow của áo/tay. Rig đang đánh tạm không nhận shadow map, vẫn đổ bóng đất, hoàn nguyên khi dừng. Giới hạn: đây cũng tắt nhận bóng môi trường trên rig trong hoạt động; ánh sáng và camera cảnh giữ nguyên. Nếp vải/đường viền mesh vẫn có góc khi phóng rất gần; không sửa topology.

## Kết quả

| Kiểm đủ 150 khung native | Kết quả | Giới hạn |
| --- | ---: | ---: |
| Humerus nâng | 84,091 độ | 100 độ |
| Duỗi ra sau | 0 độ; toàn bộ phía trước | 10 độ |
| Xoắn so với rest của asset | 32,218 độ | 45 độ |
| Hở capsule tay/thân | 2,210 cm | 2 cm |
| Bước swivel lớn nhất | 50,615 độ | không lật 90 độ |
| Khuỷu/góc dùi lúc chạm mặt da | 28 / 60 độ | DRUM2, sai số dưới 0,001 độ native |

Capsule dùng trục trong frame nhân vật: thân `(0,.98,0)` đến `(0,1.30,0)`, R=11 cm; tay từ RightArm đến RightForeArm, R=4,5 cm. Đây là mô hình kiểm khoảng hở, không phải phép kiểm mọi tam giác vải. Sai số đầu dùi lớn nhất khi chạm 1,74e-8 m; trượt chân dưới 0,459 mm. Nhịp khung phim 450/480/510/540/570 giữ nguyên.

V1: hết gai sau cổ và vai lõm; tang còn bóng đậm/khuỷu sát thân. V2: áo lấy đà sạch, tang còn khoảng hở 1,62 cm. V3: sửa pole, ready, C1 và nhận bóng; strip cho thấy A/B đã hết. Nháp v1/v2/v3 đều 810x1080/60fps/CRF16, kèm nhận xét ở `E/owner/`.

Cả bốn bản phim **3.060 khung / 51,000 s / 60 fps**. Giải mã hết master: không khung đen, không khung trùng, PTS đúng i/60. **2.910 packet hình giữ lại và 2.392 packet AAC/timestamp giống hệt v3d**; chỉ thay f03. Audio dùng `PROMO_SHARED/audio/mix_female.wav`, đối chiếu tại 2/25/48 s: lag 0 mẫu, tương quan trên 0,999995. Không nghe thủ công qua loa.

## Kiểm thử và công cụ

```text
TEST_SELECT pass=112 fail=0 files=16 scope=promo1-plus-drum3-and-grip-one-file-at-a-time
DRUM3 plain=5/5 preload=5/5; fails-on-base=3 failures/5 tests
DRUMFIX1=20/20; grip xanh; ESM_STDIN_CHECK=5; js/main.js=1798 lines
```

Chạy toàn bộ `tests/promo1_*.test.mjs`, drum2, drumfix1, grip1_morph, grip1_repin, nqfix1f_drum, từng tệp qua API `runTests` của primer và lease Mac. CLI preview base ghim chọn 493/2194 trước thay đổi compositor. Header yêu cầu `--run` rộng nhưng đặc tả DRUM3 cấm selector 53 phút/full suite: dùng preview và API chạy phạm vi cho phép; không chạy selector rộng/full suite. Không lỗi base/env, không sửa oracle ngoài phạm vi, không incidental.

Build `deploy_pages --dry-run` với `/usr/bin/false` dừng ở kiểm auth trước khi dựng; đã dùng trực tiếp cùng `build_pages --project phocang`, không đăng nhập/deploy. Master quay **packaged dist `E/dist-v3`**, TIER3, Metal Apple M5 Ultra, MSAA4, weather clear, HUD gameplay ẩn, dynres off; giữ nhãn tên đã duyệt. Có GPU lease đo **150 khung, 185,17 ms/khung** gồm render+PNG, không phải FPS game. Dự trù 0,2-0,3 s/khung, khoảng một phút cho f03 kể cả boot/encode.

Hai browser độc lập có overlap khung 53 PSNR **53,357 dB**, không pixel-identical: giữ cả cảnh trong một browser, không ghép dải khung. Tool capture thêm số đo xương và strip mỗi 10 khung. Compositor thêm `--preserve-packets` để tránh chèn thêm SPS/PPS vào IDR đã hợp lệ. Nguồn f01 dùng native F01SMOOTH: bản tách bằng segment mang offset container 34 ms, đã loại trước bản giao cuối. Các cảnh còn lại/city stream-copy từ v3d, không mã hóa lại.

## Xuất lại

Từ worktree DRUM3, dùng thư mục mới:

```sh
export HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false
export TMPDIR=/Users/macstudio/hp-world-work/tmp/DRUM3
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
mkdir -p E/reproduce
cp /Users/macstudio/hp-world-work/jobs-out/DRUM3/native-v3/*.mp4 E/reproduce/
timeout 1800 node tools/build_pages.mjs --project phocang \
  --commit 9d135adb5322d47ea0ebef9660dc52c97fddb9de --out E/dist-reproduce
timeout 1800 node tools/promo/school/capture_school.mjs --build E/dist-reproduce \
  --out E/reproduce --only f03_trong --version DRUM3-reproduce \
  --size 2160x2880 --crf 12 --stroke-strip --measure
timeout 1800 node tools/promo/school/compose_final.mjs --input E/reproduce \
  --city E/reproduce/city.mp4 --out E/owner/reproduce --name film_v3e_reproduce \
  --refresh-opening --preserve-packets --owner DRUM3
timeout 900 node tools/promo/school/verify_final.mjs \
  E/owner/reproduce/film_v3e_reproduce_master_2160x2880_female.mp4 E/verify-reproduce
```

STATUS: GO
