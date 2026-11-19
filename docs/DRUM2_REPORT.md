# DRUM2 - động tác trống và phim v3c

19/11/2026, nhánh `mac/DRUM2`, base ghim `d3c18714f172f710d322336caa4004053a6c9e98`. Phim vào thư mục chung lúc **18:40:52**, kiểm xong và ghi **DRUM2 FILM V3C READY 18:42:33 +0700**, khoảng 19 phút sau khi bắt đầu.

## Bàn giao

Trong `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`:

- `film_v3c_master_2160x2880.mp4` và bản `_female.mp4`: 745.875.318 / 747.544.740 byte.
- `film_v3c_1080x1440_female.mp4`; `film_v3c_web_810x1080.mp4`: web **12.860.474 byte**, dưới 14 MB.
- `film_v3c_poster.jpg`, `film_v3c_contact.png/.jpg`, JSON nguồn và ffprobe.
- `f03_drum2_draft_810.mp4`: bản v3, 150 khung, 810x1080/60fps/CRF16; `stills_E/f03_drum2_{windup,contact,rebound,ready}.png`: PNG native 2160x2880 và sidecar; `stills_E/f03_drum2_strip.png`: 12 khung, mỗi 2 khung từ 50 đến 72.
- `drum2.patch` chỉ gồm `js` và `tests`; `drum2.READY` ghi sau patch. Lần giao game đầu 18:29:37, trước khi quay phim; bản cuối đã cập nhật.

Đủ bốn video dài **3.060 khung / 51,000 giây / 60fps**, H.264 High/yuv420p/BT.709/faststart. Chỉ thay f03 ở khung 450-599. **2.910 packet hình giữ lại giống hệt 3b**; city lấy bằng stream-copy từ mốc 23 giây của master 3b, không thêm thế hệ mã hóa. 2.392 packet AAC và timestamp giống hệt 3b. Giải mã trọn phim: không khung đen, không khung liên tiếp trùng, PTS đúng `i/60`.

## Chuyển động và kiểm chứng

`drum_strike.js` tách lấy đà 0,33s, quất 0,115s, nảy và hồi 0,20s; vai/khuỷu đi trước cổ tay. Dùi lên-sau vai, tay dưới đỉnh đầu, rồi về trước ngực. Giữ GRIP1 và solver hai xương; thêm xoay/nghiêng thân, tay trái đối trọng, chân trái trước và IK giữ bàn chân. Nhịp nhanh/tang thu nhỏ cả tay và thân; biến thiên theo chỉ số nốt, không dùng trạng thái ngẫu nhiên. Game và phim cùng gọi `poseStroke`.

| Phép đo | Fixture full/lite | Nhân vật trong master |
| --- | --- | --- |
| Khuỷu gập khi lấy đà | 90 độ | 90,67 độ tại khung 53 |
| Khuỷu gập lúc chạm mặt | 28,0005 độ | 28,0002-28,0018 độ |
| Dùi với mặt da lúc chạm | 59 độ | 60 độ |
| Thân xoay / gối chùng | 12 / 7,36 độ | Có chuyển động thân, chân giữ chỗ |
| Góc nảy cổ tay | 17,88 độ | Thấy rõ trong strip |
| Sai số đầu dùi lúc chạm | Dưới 1,5 cm; thực tế gần sai số số học | Tối đa 1,35e-8 m |
| Trượt bàn chân | Dưới 1e-6 m trong fixture | Tối đa 0,459 mm qua các mẫu |

Nhịp hình đúng khung 450/480/510/540/570, tức 7,5/8/8,5/9/9,5 giây. `audio-beat-check.json` dùng lowpass 180Hz, cửa sổ RMS 5ms, tìm trong khoảng nhỏ hơn 80ms: đỉnh tăng bass lệch -10/-45/0/+35/-10ms, có giọng nói cùng phổ. Đối chiếu WAV ở 2/25/48s: lag **0 mẫu**, tương quan trên 0,999995. Không đổi mix đã duyệt; chưa nghe thủ công qua loa.

## Ba bản và giới hạn

V1 giao ảnh/strip/nháp lúc **18:31:37**: đã có khuỷu gập và cú quất nghiêng; nảy còn rộng, chân hẹp. V2 lúc **18:34:45**: nảy nhỏ, chân trước/sau; xem strip phát hiện tay ready khuất sau thân. V3 lúc **18:38:38**: tay về trước ngực, rút dùi khỏi vành trước khi hồi; bổ sung oracle ready và số đo xương trong sidecar. Nháp, contact sheet và nhận xét từng bản ở `E/owner/` và bản sao jobs-out/DRUM2/owner.

Đã xem sáu mốc native 0/30/53/60/64/72 và crop lấy đà; có **27 PNG native** của cảnh trống. Khung ba phần tư được lùi từ 3,4 lên 3,8m và hạ nhẹ, thấy đủ chân đến đầu dùi. Giữ ánh sáng cuối buổi sáng, TIER3, Metal Apple M5 Ultra, MSAA4, weather clear, HUD gameplay ẩn, dynres off; nhãn tên bịa đã duyệt giữ như 3b.

Giới hạn: giữ cán dùi cũ dài 0,60m từ tay đến đầu, nên tay cách mặt da khoảng 0,52m và chân cách tâm mặt trống theo phương ngang khoảng 0,96m, chưa sát các gợi ý 35-45cm / 0,75-0,85m. Chuyển động là IK trên rig hiện có; vai/ngón tay còn góc cạnh khi xem cực cận. Không thêm biến dạng da trống/rung thùng. Bản master quay trong một browser, không ghép các dải khung giữa browser; năm pose trùng mốc trong hai browser nháp/master có receipt hình học giống hệt nhau, không tuyên bố pixel-identical giữa hai độ phân giải.

## Kiểm thử và công cụ

```text
TEST_SELECT pass=111 fail=0 files=16 scope=promo1-plus-drum2-and-grip-one-file-at-a-time
TEST_SELECT_INFO base=d3c18714f172f710d322336caa4004053a6c9e98 changed=9 selected=496/2194 full=no
DRUM2 plain=4/4 preload=4/4 fails-on-base=4/4
DRUMFIX1=20/20; ESM_STDIN_CHECK=7; js/main.js=1798 lines
```

Chạy toàn bộ `tests/promo1_*.test.mjs`, drumfix1, drum2, grip1_morph, grip1_repin và nqfix1f_drum, từng tệp qua `runTests` của primer, lease Mac, timeout5400s. Không có lỗi base/env trong phạm vi này. Header yêu cầu CLI `--run` nhưng phần đặc tả sau cấm selector rộng 53 phút/full suite: dùng CLI preview với base ghim và API chạy phạm vi trên; **không chạy selector rộng/full suite**. Log và script ở `E/logs` / jobs-out/DRUM2/logs. Không sửa oracle cũ hay fixture incidental.

Công cụ sửa: TMPDIR riêng DRUM2; lấy mẫu strip và đủ năm hit; số đo xương thật trong sidecar; compositor nhận `--owner DRUM2` để ghi đúng note. Không sửa bộ kiểm chữ, không sửa main, không push/deploy/release, không child agent hoặc production.

## Xuất lại master

Đã quay trên **packaged dist `E/dist-v3`, game commit `f46f9dff5`**, không quay source tree. Build dry-run dùng `/usr/bin/false`; trả mã 2 do đăng nhập bị vô hiệu hóa nhưng dist dựng thành công, không gọi dịch vụ deploy. Đo có gpulock trên **150 khung native: 187,63ms/khung** gồm render+PNG, không phải FPS game; dự trù 0,2-0,3s/khung, khoảng 1-2 phút cho cảnh kể cả boot/encode trong tải tương tự.

Chạy từ worktree DRUM2; dùng thư mục mới để giữ nguyên native đã giao:

```sh
export HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false
export TMPDIR=/Users/macstudio/hp-world-work/tmp/DRUM2
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
mkdir -p E/reproduce
for id in f01_cong_mo f02_chao_co f04_bang_tri_an f05_tang_hoa f06_anh_lop f06b_san_hoang_hon f07_vuon_len; do
  cp /Users/macstudio/hp-world-work/jobs-out/PROMOE/native-v3b/$id.mp4 E/reproduce/
done
timeout 1800 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist-reproduce
timeout 1800 node tools/promo/school/capture_school.mjs --build E/dist-reproduce \
  --out E/reproduce --size 2160x2880 --crf 12 --only f03_trong \
  --stroke-strip --version DRUM2-v3 --measure
timeout 600 "$FFMPEG_PATH" -hide_banner -loglevel error -y -threads 4 -ss 23 \
  -i /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/film_v3b_master_2160x2880.mp4 \
  -t 28 -map 0:v:0 -c:v copy -an -movflags +faststart E/reproduce/city.mp4
timeout 1800 node tools/promo/school/compose_final.mjs --input E/reproduce \
  --city E/reproduce/city.mp4 --out E/owner/reproduce --name film_v3c_reproduce \
  --refresh-opening --owner DRUM2
timeout 1800 node tools/promo/school/verify_final.mjs \
  E/owner/reproduce/film_v3c_reproduce_master_2160x2880_female.mp4 E/verify-reproduce
```

STATUS: GO
