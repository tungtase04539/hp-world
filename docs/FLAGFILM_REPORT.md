# FLAGFILM - cờ sân trường và film_v3f

Base ghim `9d135adb5322d47ea0ebef9660dc52c97fddb9de`, nhánh `mac/FLAGFILM`; đã merge F01SMOOTH `dafb1739f`, giữ cảnh trống DRUM3. Bắt đầu 19:52:21 +07 ngày 19/11/2026; ảnh đầu 19:59:50, phim đầu 20:08:49. **FLAG FILM V3F READY 20:23:17 +07**, sau30 phút56 giây; bản chốt đã sửa cả nền chuyển C1.

## Bàn giao

Trong `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`: `film_v3f_master_2160x2880.mp4` không tiếng, bản `_master_2160x2880_female.mp4`, `_1080x1440_female.mp4`, `_web_810x1080.mp4` dưới 14 MB; poster JPG, contact PNG/JPG và `film_v3f.json`. Bốn bản đủ 3060 frame / 51 giây / 60 fps, H.264 High, yuv420p, BT.709. Audio lấy đúng `audio/mix_female_v2.wav`.

Dung lượng lần lượt726.418.608 /728.090.360 /92.818.896 /12.989.519 byte. Giải mã toàn bộ bản cuối:0 lỗi,0 frame đen,0 frame lặp liên tiếp; PTS đúng `i/60`. AAC byte-identical với bản mã hóa từ mix_female_v2. Hash mọi file shared trùng bản local; chứng cứ `E/verification/published-files.json`. Vùng cờ lộ trong18 frame đầu city khớp tail C1 mới, PSNR tối thiểu44.93 dB.

Ảnh đã công bố trước master: `stills_E/flag_f02_{0,75,149}.png`, `flag_f01_{240,299}.png`, `flag_f06b_0.png`, `flag_C1_{0,60}.png`, mỗi ảnh có sidecar; `flag_before_after.jpg` trái=v3e, phải=mới, trên=f02/75, dưới=f01/299. Mọi mốc ở `FLAG_NOTE.txt` và `E/PROGRESS.txt`. Hồ sơ đầy đủ lưu trong `jobs-out/FLAGFILM/`.

Cột F1 `top_model=17`, `top/site.h=17.4`, base 0.8; shaft x1.25, finial và collider giữ nguyên. Vải cao 1.6 x rộng 2.4 m, sao cùng tỷ lệ, amplitude 0.119 (=0.085 x1.4). Hành trình kéo và vùng ẩn lá cờ tĩnh theo chiều cao mới. Trong game, gather vẫn thấp và flag kéo đủ hành trình; riêng response của phiên quay giữ vải trên đỉnh để f01/f02 đúng brief.

Quay lại f01 theo F01SMOOTH, f02, f06b, C1; camera f02 không cần đổi, giữ hàng người hướng cờ. Ảnh native cho thấy toàn lá cờ trên nền trời, cao hơn mái và đầu hồi. Quét hộp cột qua tất cả frame f03/f04/f05/f06: ngoài frustum, nên giữ nguyên. Rà cuối phát hiện nền đứng ở đầu city còn cờ thấp: thay phần nền lộ ra bằng frame1379 mới trong 30 frame đầu; giữ chuyển động ba ô 18 frame, lệch 6 frame. Mã hóa lại đoạn1380-1629 tới IDR kế; **2030 packet giữ lại trùng hash nguồn**, 780 frame quay mới +250 frame chuyển cảnh mã hóa lại. Không thay thời lượng/cảnh city.

C1 ease-in36 frame: bước đầu từ14.516 xuống0.219 m/s, góc33.854 xuống0.502 độ/s. Từ frame36 camera trùng đường cũ; vị trí/tốc độ cuối và ánh sáng1379/1380 giữ nguyên. F06b/C1 chung browser/rig/clock, seam1199/1200 đúng16.666667 ms.

## Các phiên và giới hạn

- V1 lúc19:58: nháp f02 810x1080/60/CRF16; phát hiện QA phase giữ vải thấp dù cột đã cao. Giữ bản lỗi và critique để đối chiếu.
- V2 lúc20:00: chỉ giữ vải tại masthead trong phiên quay; đủ bốn cảnh nháp, không đổi đồng hồ/đội hình/camera. Cờ rõ trên trời; thử ease-in C1.
- V3: native2160x2880, nháp810/60/CRF16 lấy từ native; 28/7/6/7 PNG mẫu cho f01/f02/f06b/C1, contact sáu ảnh mỗi cảnh đã xem. Sửa thêm nền chuyển city cũ, duration concat tránh lệch5 tick tại1630, và khóa SPS/PPS giống nguồn (CRF12, SAR không khai báo). Bản trung gian CRF10 bị lỗi giải mã ở điểm nối đã loại; tool nay kiểm hash extradata và giải mã toàn phim trước publication. Critique/contact trong `E/owner/v1`, `v2`, `v2-yard`, `v3`.

Quay trên **packaged dist** SHA `b1d10f715`, TIER3, Apple M5 Ultra/ANGLE Metal, MSAA4,2160x2880, clear weather, HUD ẩn, dynres off; sidecar có tier/GPU/canvas.128 N1 rigs đủ mỗi frame, không context loss/error/clock error. f06b/C1 dùng đúng gesture build đã duyệt `4279efa18afc94d9e6366642d1fe974de21cda2d` qua response loopback.

Đo có gpulock:300 frame f01 trung bình205.067 ms/frame;150 frame f02 là210.167 ms/frame, gồm render+PNG, không phải FPS game. Dự trù0.20-0.35 giây/frame native khi máy chung tải, cộng boot/settle/encode. Hai Chrome overlap f02/75 cho PSNR50.790 dB, không pixel-identical; vì vậy chỉ chia theo nguyên cảnh. Nhịp tăng tốc giữa C1 và nhãn lớn là bố cục nguồn, công việc này chỉ sửa cú bật đầu. Không tuyên bố nghe audio qua loa; kiểm nguồn AAC, timestamp và giải mã.

## Kiểm thử

```text
TEST_SELECT pass=92 fail=0 files=13 scope=promo1-one-file-at-a-time
New regression: plain 6/6; preload 6/6; pinned base fail 6/6 in both modes.
```

Đã gọi primer `test_select.mjs --base 9d135adb5322d47ea0ebef9660dc52c97fddb9de --files tests/promo1_camera.test.mjs --run` với timeout5400 giây. CLI vẫn mở rộng78 test, trong khi preview toàn diff chọn957/2196: dừng đúng cây tiến trình của phiên sau khi xác minh ancestry/cwd, chuyển sang API `runTests` của chính primer với lease Mac, từng tệp promo1. Không chạy full suite; không coi chờ slot là lỗi. Log `E/logs/promo-scoped.log`, runner `E/run-promos-scoped.mjs`.

`nqflagfix`:5 pass,2 fail giống hệt base (T1:8847/8851; T3:23585/23621, census mái đã cũ), ghi **base/env (baseline)**; không sửa các assertion đếm này. Test mới tự nạp register đầu tệp. ESM stdin-check mọi JS/MJS đổi; `js/main.js`1798 dòng, KNOWLEDGE giữ nguyên byte phần base và chỉ nối thêm. Không push/deploy/production/child agent; E và media không commit.

## Test oracles updated

Quyết định: brief FLAGFILM yêu cầu chính xác cột17 m, vải2.4x1.6 và vùng ẩn theo chiều cao.

- `tests/nq/nqflagfix.test.mjs:26`: bán kính2 ->2.5, ngưỡng ground+9 ->ground+h-2.2.
- `tests/nq/nqflagfix.test.mjs:64`: fixture height12 ->ground+h-1.
- `tests/nq/nqflagfix.test.mjs:102`: đỉnh hành trình10.215 ->15.695; giữ toàn bộ kiểm lifecycle/drawRange.

Các oracle mang vào từ merge F01SMOOTH, theo yêu cầu dùng đường máy/runner mới: `tests/promo1_school.test.mjs:35` số người bước4 ->19; `tests/promo1_school_v3.test.mjs:54` cho phép riêng camera/labels f01 đổi, vẫn khóa clock/timeline/f02; `tests/promo1_ffmpeg.test.mjs:62` allowlist thêm `school/opening.mjs`. `tests/promo1_school_reshoot.test.mjs:10` và `tests/promo1_school_v2.test.mjs:11` chỉ resolve import mới trong data-URL, không đổi assertion. Chi tiết quyết định trong `docs/F01SMOOTH_REPORT.md` đã merge.

Incidental: không có.

## Tái xuất native

Chạy từ worktree này, giữ các input shared đã ghim. Lệnh build dry-run dựng xong trả2 vì WRANGLER=false; kiểm `E/dist/version.json` trước quay. Không đăng nhập hay triển khai.

```sh
export HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false
export TMPDIR=/Users/macstudio/hp-world-work/tmp/FLAGFILM
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
mkdir -p "$TMPDIR"
timeout 1800 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
# E/gesture-v3 đã lưu cùng hồ sơ: chỉ gesture_clap/wave/rig từ SHA nêu trên.
timeout 1800 node tools/promo/school/capture_school.mjs --build E/dist \
  --out E/native-reproduce --only f01_cong_mo,f02_chao_co \
  --size 2160x2880 --crf 12 --measure --version FLAGFILM-v3
timeout 1800 node tools/promo/school/capture_school.mjs --build E/dist \
  --gesture-build E/gesture-v3 --out E/native-reproduce --only f06b_san_hoang_hon \
  --size 2160x2880 --crf 12 --version FLAGFILM-v3 \
  --continue-rise /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/cityB_rise_provisional.json
timeout 1800 node tools/promo/school/compose_flagfilm.mjs \
  --input E/native-reproduce --out E/owner/reproduce
timeout 1200 node tools/promo/school/verify_final.mjs \
  E/owner/reproduce/film_v3f_master_2160x2880_female.mp4 E/verify-reproduce
```

STATUS: GO
