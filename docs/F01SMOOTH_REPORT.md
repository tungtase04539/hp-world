# F01SMOOTH - cảnh mở đầu và film_v3d

Bàn giao **18:56:06 +07 ngày 19/11/2026**, khoảng 13 phút sau khi bắt đầu. Base ghim `d3c18714f172f710d322336caa4004053a6c9e98`, nhánh `mac/F01SMOOTH`; không rebase/push/deploy/production/child agent. `js/main.js` giữ 1.798 dòng; KNOWLEDGE chỉ nối thêm.

## Sản phẩm

Trong `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`:

- `film_v3d_master_2160x2880.mp4`: 740.684.673 byte; bản `_female.mp4`: 742.354.159 byte.
- `film_v3d_1080x1440_female.mp4`: 92.817.964 byte; `film_v3d_web_810x1080.mp4`: **12.990.733 byte**, dưới 14 MB.
- `film_v3d_poster.jpg`, `film_v3d_contact.png/.jpg`, `film_v3d.json`.
- `f01_smooth_draft_810.mp4/.json`, `f01_smooth_master_2160x2880.mp4/.json`; `stills_E/f01_smooth_strip.jpg` gồm frame 0,12,...,288, ô 270x360, lưới 8x4; sáu PNG native `stills_E/f01_smooth_{00000,00060,00120,00179,00239,00299}.png`.
- `f01_smooth_speed.csv/.json/.png`: số liệu từng frame và đồ thị. Milestone trong `F01_NOTE.txt` và `E/PROGRESS.txt`.

Cả bốn phim đủ **3.060 frame / 51,000 giây / 60 fps**, H.264 High, yuv420p, BT.709, faststart. Ghép trên **v3c**, giữ cảnh trống DRUM2. IDR tại frame 300; stream-copy 2.760 packet còn lại, tất cả hash video trùng nguồn. Không thêm thế hệ mã hóa master ngoài f01 mới. Audio dùng `audio/mix_female.wav`; 2.392 packet AAC và timestamp trùng v3c.

Giải mã toàn phim thành công: **0 frame đen, 0 frame liên tiếp trùng**, PTS chính xác `i/60`; 299/300 khác nhau, không mất/thêm frame. Bằng chứng ở `E/verification/`, bản lưu `jobs-out/F01SMOOTH/verification/`.

## Cảnh mới và các bản nháp

V1 công bố khoảng 18:47: đường máy đã liên tục nhưng điểm đầu vướng mái che bên kia đường, nhãn xếp quá cao. V2 lúc 18:48 đưa điểm đầu về vỉa hè, bỏ nhãn địa danh HUD; còn hai người bị gom cùng vị trí khi nhường đường. V3 sửa đội hình, cho người bước bằng animation đi bộ, mở cửa 90 độ từ trước frame 0, làm pitch đơn điệu và khóa nhãn. Nháp cuối lúc 18:54:07. Các bản/strip/critique ở `E/owner/v1`, `v2`, `v3`, `v3-final`.

Một Bezier bậc ba, bốn điểm điều khiển, hình chiếu thẳng theo trục cổng tới đầu hồi đồng hồ. Cao 1,7 -> 2,6 m trên sân; yaw không đổi, roll 0. Vào nhẹ 20% tốc độ hành trình, tăng 45 frame, đi đều qua cổng, hãm từ frame 210 và đứng yên trước cut. Tốc độ tối đa 6,697 m/s; bước đổi tốc độ lớn nhất **3,324%**; frame 285 còn **2,363%** hành trình (base: **98,754%**). Qua mặt cổng frame 133, hết cánh cửa frame 158; nhãn xuất hiện cùng nhau frame 170-200. Thay đổi góc giữa hai bước liên tiếp tối đa 0,000276 độ. Đọc lại camera thật cả 300 frame: sai số vị trí 0 m, hướng < 7e-16.

**14 ID cố định**, chọn theo khung cuối, không đổi người/sắp lại nhãn; cả 14 còn trong khung tới cut, dịch chuyển nhãn tối đa 2,252 px/frame quy về chiều cao 1080. Nhánh thoát khung fade 12 frame. Giữ roster 128 người, giờ/ánh sáng/exposure, biển ngày 0,42/đêm 0,30 và ridge fix của 3b. Tên qua policy/API thật và UiText; không thêm tên, nhạc hay footage.

Quay trên **packaged dist của base**, qua fixture loopback/PGlite memory. TIER3, Apple M5 Ultra/ANGLE Metal, MSAA4, trời quang, HUD ẩn, dynres off; tier/GPU/canvas trong mọi sidecar. Mỗi cảnh quay nguyên trong một Chrome: đối chiếu frame 0 ở hai phiên native cho PSNR 52,869 dB, không pixel-identical, nên không ghép các khoảng frame giữa hai phiên. Đo dưới gpulock **300 frame native = 171,977 ms/frame** gồm render+PNG; toàn vòng ghi khoảng 190 ms/frame. Dự trù 0,17-0,22 giây/frame, khoảng một phút cho 300 frame cộng boot/settle. Đây không phải FPS game.

## Rà các điểm cắt khác

Giữ nguyên hình các cảnh đã duyệt. Bảng ghi tốc độ máy trước/sau cut, m/s, từ đường máy nguồn; ảnh đối chiếu `E/owner/school_cut_review.jpg`, số liệu `E/cut-camera-audit.json`.

| Frame | Trước -> sau | Nhận xét |
| --- | --- | --- |
| 300 | 0 -> 0,271 | f01 đứng yên; f02 thực tế có drift rất chậm, không hoàn toàn static. |
| 450 | 0,287 -> 0,040 | Chào cờ sang trống; không quét nhanh. |
| 600 | 0,042 -> 0,034 | Trống sang bảng; đều rất chậm. |
| 750 | 0,036 -> 0,052 | Bảng sang hoa; không giật tốc độ máy. |
| 900 | 0,055 -> 0,101 | Hoa sang ảnh lớp; chuyển động nhỏ. |
| 1080 | Không có cut | Cut thực ở 1050: 0,107 -> 0,135. |
| 1200 | 0,143 -> 14,516 | **C1 vẫn bật tốc độ nâng máy**, góc đầu khoảng 33,854 độ/s. Frame 1199/1200 giữ cùng vị trí, nhưng 1201 trở đi tăng nhanh. Báo lại, không quay lại ngoài phạm vi f01. |

Giới hạn còn lại: phần trời chiếm nhiều khung cuối do giữ góc thấp hướng đầu hồi; vài nhãn có đường nối tới người. Không tuyên bố đã nghe audio qua loa; kiểm bằng packet/timestamp và giải mã. Bộ six-frame native đã xem, không thấy xuyên cổng, lỗi mái hoặc nhãn bật/đổi chủ.

## Kiểm thử

```text
TEST_SELECT pass=86 fail=0 files=12 scope=promo1-one-file-at-a-time
TEST_SELECT_INFO base=d3c18714f172f710d322336caa4004053a6c9e98 changed=17 selected=140/2194 full=no graph_ms=574 parsed=6016 reparsed=6
ESM_STDIN_CHECK pass=15
```

Chạy từng tệp `tests/promo1_*.test.mjs` bằng API `runTests` của primer và lease Mac, timeout 5.400 giây; không full suite. Đặc tả riêng cấm selector rộng 53 phút, nên CLI chỉ preview `--base ... --json`, không broad `--run`; phạm vi chạy là promo1 như đặc tả yêu cầu. Không có base/env trong tập chạy. Test mới 5/5 qua plain và preload; fails-on-base **2 fail/3 pass**, bắt frame 285 còn chạy gần hết tốc độ và thiếu đường Bezier mới. Sau chỉnh metadata, chạy lại regression và syntax; `git diff --check` sạch.

## Test oracles updated

Quyết định dẫn chiếu: brief F01SMOOTH yêu cầu thay đường máy f01, người gần trục bước tránh và HUD ẩn.

- `tests/promo1_school.test.mjs:35`: số người đi >1 m từ **4 -> 19** (4 người đi cũ + 15 người nhường đường).
- `tests/promo1_school_v3.test.mjs:54`: so nguyên f01 -> cho phép riêng `camera` và `labels` thay đổi; f02, clock, timeline vẫn so nguyên.
- `tests/promo1_ffmpeg.test.mjs:62`: allowlist hai module -> thêm đúng `school/opening.mjs` để phục vụ đường máy mới.
- `tests/promo1_school_reshoot.test.mjs:10`, `tests/promo1_school_v2.test.mjs:11`: loader data-URL thêm resolve import mới `./opening.mjs`; không đổi assertion.

Incidental: không có.

## Lệnh tái xuất

```sh
export HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false
export TMPDIR=/Users/macstudio/hp-world-work/tmp/F01SMOOTH
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
mkdir -p "$TMPDIR"
timeout 1800 node tools/deploy_pages.mjs --project phocang \
  --commit d3c18714f172f710d322336caa4004053a6c9e98 --dry-run --out E/dist-reproduce
# Dry-run dựng xong có thể trả 2 vì WRANGLER=/usr/bin/false; không đăng nhập/deploy.
timeout 1800 node tools/promo/school/capture_school.mjs --build E/dist-reproduce \
  --out E/master-reproduce --only f01_cong_mo --size 2160x2880 --crf 12 \
  --version F01SMOOTH-v3 --measure
timeout 1800 node tools/promo/school/compose_opening.mjs \
  --input E/master-reproduce/f01_cong_mo.mp4 --out E/owner/reproduce --name film_v3d_reproduce
timeout 1800 node tools/promo/school/verify_final.mjs \
  E/owner/reproduce/film_v3d_reproduce_master_2160x2880_female.mp4 E/verify-reproduce
```

Tool mới: `opening.mjs` (Bezier/tốc độ/profile), `compose_opening.mjs` (IDR/stream-copy/hash gate). Capture thêm camera thật, sidecar từng frame, PNG strip; fixture chỉ đổi góc mở cửa trong response f01. Media/E không commit. Báo cáo này đồng nhất với `E/F01SMOOTH_REPORT.md` và `jobs-out/F01SMOOTH/F01SMOOTH_REPORT.md`.

STATUS: GO
