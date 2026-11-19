# FLOWERFILM - sửa tay trao hoa, phim v3g

READY **20:14:22 ngày 19/11/2026 (+07), base phim v3f**. Base mã ghim `9d135adb5322d47ea0ebef9660dc52c97fddb9de`; nhánh `mac/FLOWERFILM`. Không push/deploy/rebase/child agent. `js/main.js` giữ 1798 dòng.

## Bàn giao

Trong `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`: `film_v3g_master_2160x2880.mp4`, `film_v3g_master_2160x2880_female.mp4`, `film_v3g_1080x1440_female.mp4`, `film_v3g_web_810x1080.mp4`, poster JPG, contact PNG/JPG và JSON nguồn. Web **12.989.532 byte**. Cả bốn video **3060 khung / 51 giây / 60 fps**; audio đúng `audio/mix_female_v2.wav`.

Chỉ thay f05, khung 750-899. **2910 gói hình ngoài f05 giữ nguyên hash**, 150 gói mới khớp nguồn quay; PTS đúng `i/60`. Giải mã toàn phim: **3060 khung, 0 đen, 0 trùng liên tiếp**. Nhận FLAG READY lúc 20:08:49; không dùng fallback v3e.

`stills_E/f05_release_strip.jpg`: 15 crop native 1500x1500, thu 500x500, ô 5x3, khung 798-896 cách 7 khung. `stills_E/f05_release_before_after.jpg`: cột 817/824/831, hàng trên v3e, hàng dưới bản mới. Bản cuối công bố **20:11:32**, trước master; mỗi ảnh có sidecar tier/GPU/canvas. Bản sao bằng chứng, nháp và log trong `jobs-out/FLOWERFILM/`; bản dựng tái quay giữ tại `E/dist-publish`.

## Nguyên nhân và sửa

Không phải chỉ một phép slerp chọn cung dài: `setHold` cũ khóa hướng bàn tay theo thế cầm, trong khi IK kéo vị trí cánh tay xuống; giải IK tiếp trên kết quả cũ còn tích lũy xoắn. Adapter phim lại dùng một driver rút tay riêng rồi trả đột ngột sáu xương về dáng nghỉ ở 1,65 s. Khi hết điều khiển, `setHold(null)` còn có thể lóe bind pose.

Chuyển release vào `gesture_flowers.js`: giữ đỡ **0,15 s**, rút đồng bộ **0,55 s** theo cung trước bụng, nghỉ hai tay xuôi cạnh đùi, lòng bàn tay hướng vào đùi; sau đó cúi thân/đầu **12 độ**, xuống/giữ/lên **0,4/0,3/0,4 s**. Driver dùng một mốc xương ổn định, slerp hướng bàn tay theo cung ngắn, chia pronation sang cẳng tay, chặn swing/twist và giữ cùng bán cầu quaternion. Hủy sớm cũng chạy đủ release; cleanup không bật về bind pose. Bỏ driver ghi đè trong phim. Receiver thường được kiểm; receiver áo dài giữ đúng đường cũ, có đối chiếu quaternion 156 khung với base.

16 ca nam/nữ, full/lite, giver/receiver, thường/hủy: cổ tay tối đa **75,000007 độ**, cẳng tay **7,801 độ**, dot liên tiếp tối thiểu **0,996399**, tay trước hông tối thiểu **8,747 cm**; không có palm backward-up. Trong cảnh quay, tay trước hông ít nhất **10,233 cm**, trao đúng **810**, tâm hai cặp tay lệch **4,38e-8 m**. Camera, ánh sáng, cô áo dài tím mận, hướng dương, bốn bạn và thời điểm trao giữ nguyên.

## Nháp và giới hạn

- V1, 19:55:27: nháp 810x1080/60/CRF16 đủ 150 khung, đã hết bật tay sau hông; cần giữ riêng nhịp receiver áo dài.
- V2: giữ nhịp receiver, có strip native; phát hiện cổ tay vượt 80 độ khoảng 2-3 độ trên một số rig.
- V3 cuối: chia xoắn sang cẳng tay để không mất điểm đỡ trên rig ngắn, nghỉ cạnh đùi tự nhiên hơn; 26 PNG native tại `E/native-publish/`, nháp CRF16 tại `E/owner/v3-final/`.

**Giới hạn nhịp:** trao 810 và cut 900 chỉ cách 1,5 s; sau release 0,7 s, khoảng 0,3 s ngẩng cuối của cúi chào nằm ngoài f05. Game có đủ chu kỳ; phim giữ cut đã duyệt. Không có rig ngón để đan tay. Chưa nghe audio qua loa; đã kiểm nguồn WAV, timestamp và giải mã. Hai browser có sai khác pixel (overlap 817: PSNR 33,897 dB), nên lấy nguyên cảnh từ một phiên.

## Kiểm thử

```text
TEST_SELECT pass=142 fail=0 files=14 scope=promo1-plus-flower-gesture-bouquet-one-file-at-a-time
TEST_SELECT_INFO base=9d135adb5322d47ea0ebef9660dc52c97fddb9de changed=8 selected=467/2195 full=no
ESM_STDIN_CHECK pass=8
```

18 test mới qua cả plain `node --test` và preload. Trên base: **17 fail / 1 pass**; bắt xoắn, dấu quaternion, thiếu release/cancel/bow. Theo lệnh riêng FLOWERFILM cấm selector 53 phút/full suite, CLI chỉ chạy preview; dùng API `runTests` của primer, lease Mac, timeout 5400 s, từng file promo1 và test hoa/cử chỉ/bó hoa. Không chạy broad CLI `--run`; không có base/env trong tập đã chạy.

## Test oracles updated

`tests/nq/gesture1_modules.test.mjs:127`: trước `update(.8) === false`, `update(1) === false`; sau cả hai `true`, thêm `update(1.5) === false`. Theo quyết định trong brief: “The same clean release applies when the exchange is cancelled early.” Giữ kiểm callback đúng một lần và bó hoa đã gỡ. Incidental: không có.

## Tái quay

Quay **packaged dist e4d0f7db8**, TIER3, Apple M5 Ultra/ANGLE Metal, MSAA4, weather clear, HUD ẩn, aq0/dynres off, canvas2160x2880. Sửa cleanup ở `085a99902` không chạy trong 150 khung f05. Dry-run deploy dừng preflight; dựng trực tiếp bằng `build_pages`, không đăng nhập hay deploy. Đo có gpulock **150 khung = 212,033 ms/khung**, gồm render+PNG, không phải FPS game; dự trù 32 s ghi hình và khoảng 1-2 phút gồm boot/encode trên tải tương tự.

```sh
export HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false
export TMPDIR=/Users/macstudio/hp-world-work/tmp/FLOWERFILM
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
mkdir -p "$TMPDIR"
timeout 1800 node tools/build_pages.mjs --project phocang --commit e4d0f7db8 --out E/reproduce-dist
timeout 1800 node tools/promo/school/capture_school.mjs --build E/reproduce-dist \
  --out E/reproduce-native --size 2160x2880 --crf 12 --version FLOWERFILM-reproduce \
  --only f05_tang_hoa --release-strip --measure \
  --teacher /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/teacher/co_giao_aodai.glb
timeout 1800 node tools/promo/school/compose_flower.mjs \
  --base /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/film_v3f_master_2160x2880.mp4 \
  --shot E/reproduce-native/f05_tang_hoa.mp4 --out E/reproduce-film
timeout 1200 node tools/promo/school/verify_final.mjs \
  E/reproduce-film/film_v3g_master_2160x2880_female.mp4 E/reproduce-verify
```

Tool fixes: normalize ảnh RGB/RGBA trước tile để không có hàng đen; concat `auto_convert=0` sau khi kiểm SPS/PPS giống nhau, tránh chèn thêm 43 byte vào IDR. `PROMO_SHARED/flowerfix.patch` chỉ chứa diff `js tests` từ base ghim, kèm `flowerfix.READY`.

STATUS: GO
