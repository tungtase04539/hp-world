# PROMOE - phim Tri ân 20/11, v3 và v3b

Ngày19/11/2026; nhánh `mac/PROMOE`; base ghim `64d94112d27214a51fa109a9fd1073e229091a17`. Không rebase/push/deploy/production/child agent. `js/main.js` nguyên1.798dòng; KNOWLEDGE chỉ nối thêm; không commit E/media.

## Bàn giao

**V3 giao17:30:46, READY17:35:34; v3b giao18:07:23, READY18:08:18 (+07), trước cả hai hạn.** Bản cuối: `PROMO_SHARED/film_v3b_master_2160x2880_female.mp4`. Giữ đủ bộ v3 theo brief và bộ v3b riêng:

- `film_v3b_master_2160x2880.mp4`: 745.922.103byte, hình không tiếng; bản `_female.mp4`: 747.591.533byte, copy video/AAC256k.
- `film_v3b_1080x1440_female.mp4`: Lanczos/CRF16/AAC256k.
- `film_v3b_web_810x1080.mp4`: **12.856.826byte**, 1850k/max2700k/buf5400k/AAC128k, dưới14MB.
- Poster810x1080; contact PNG28khung bố cục4x7; contact JPG rộng1800px; JSON nguồn/ffprobe.

Cả4video **3.060khung/51,000s/60fps, H.264 High/yuv420p/BT.709/faststart**. V3 web12.846.860byte. Không dùng fallback. Bản sao/bằng chứng ở `jobs-out/PROMOE/{owner,native-v3b,verification-v3b,logs}`; báo cáo đồng nhất tại docs, E và jobs-out/PROMOE.

## Thay đổi theo cảnh

| Khung phim | Cảnh | Bản cuối |
| --- | --- | --- |
| 0-299 | f01 cổng | V3 giữ native PROMOD; v3b quay lại ridge.patch bỏ thanh ngói nổi. Camera/clock,128người, biển day0.42/night0.30 nguyên. Ảnh frame0 công bố17:55:03. |
| 300-449 | f02 chào cờ | V3 giữ native PROMOD; v3b sửa mái D6, giữ đứng nghiêm/camera/clock. |
| 450-599 | f03 trống | drum.patch+GRIP1, IK tay/đầu dùi. Hit450/480/510/540/570, mặt/tang/mặt/tang/mặt. Orbit hết cột che, thân nghiêng nhẹ. V3b cuộn ngón/cái quanh cán, sửa vùng ngón cái body đồng phục; sai số tip mẫu tiếp xúc tối đa2,09e-7m. |
| 600-749 | f04 bảng | Phấn chạm ô trống dưới phải, nhấc2cm/xuống dòng, nét phấn theo tip. Tiêu đề/năm lời tri ân đọc được; hạ máy. Sai số tiếp xúc mẫu0cm. V3b giữ native v3. |
| 750-899 | f05 hoa | GLB cô giáo áo dài tím mận/tóc búi thấp/cao1,60m. Hai bước tới, trao hai tay tại810. V3b xoay máy~31độ thấy mặt cô, khuỷu gập42/51độ tại chuyển hoa, bó hướng dương FLOWER1 cỡ1,3x; tâm hai cặp tay lệch3,02e-8m. Cô giữ hoa trước ngực, học sinh hạ tay/cúi đầu, bốn bạn phía sau. |
| 900-1049 | f06 ảnh lớp | Đa số tạo dáng; ba người vỗ tay sau flash990, lòng bàn tay đối nhau, pha/nhịp riêng3,0-3,49Hz, mở~10cm. Không thấy mái, giữ native v3. |
| 1050-1199 | f06b sân | Theo owner16:40: sân chiều sáng ấm, trời xanh nhạt/hồng đào, vẫy tay gập khuỷu; ánh sáng được duyệt17:33. V3b bỏ thanh mái, giữ cử chỉ v3 bằng `--gesture-build E/dist-v3`. |
| 1200-1379 | C1 | Cùng browser/rig/clock ngay sau f06b, đủ128rig, sửa mái; ánh sáng chuyển về city trước1380. |
| 1380-3059 | city | Giữ hình/camera/cut/clock v2, cùng intermediateCRF10 dùng trong v3, không encode thêm cho master v3b. |

f06b bắt đầu1050 theo timeline base, không đổi sang1080 như mô tả brief. Tên bịa qua name policy, nội dung/tên qua UiText/font tiếng Việt. Giữ `audio/mix_female.wav` đã duyệt; không thêm nhạc/footage.

## Nhận xét các bản và giới hạn

Nháp v1 lúc16:48 (15phút sau khởi đầu),810x1080/CRF16: trống/bảng mới, cảnh khác cũ. Nháp v2 lúc17:19: hết cột che trống, khoảng viết riêng, sửa clap ảnh lớp; hoa còn nguồn v2. V3 lúc17:30: đủ cô giáo/trao hoa/sân/C1 mới; tay nắm còn hở, góc mặt cô bị vai che, hoa đơn giản. V3b lúc18:07 sửa các điểm ấy và thanh ngói nổi. Critique từng bản trong `E/owner/CRITIQUE_v*.md`.

**Nắm dùi v3b còn góc cạnh ở webbing/ngón cái khi xem cực cận**, dù ngón đã cuộn quanh cán. Body không có xương ngón; dùng biến dạng có giới hạn, không fist morph cũ bị phóng đại. Cô giáo không có rig mặt/ngón độc lập hoặc vải mô phỏng; không tuyên bố có nụ cười động. Hoa lớn che một phần thân người; nét phấn minh họa động tác, chưa phải chữ viết tay hoàn chỉnh. Những cảnh/thành phố đã duyệt giữ nguyên. Kiểm chuyển động bằng giải mã toàn phim và mẫu native, không duyệt thủ công từng pixel.

## Kiểm chứng và thế hệ mã hóa

V3b giải mã đủ3.060khung, PTS=`i/60`, **0khung đen/0khung liên tiếp trùng**. Đã xem8PNG native quanh1199/1200 và1379/1380; seam đầu tăng16,6666667ms, đủ128rig, màu/sáng nối được. Mỗi cảnh ít nhất6PNG2160x2880 và sidecar tier/GPU/canvas. Cận tay wind-up/contact/rebound công bố17:59:53 trước master; trống/bảng đầu tiên trong8phút từ16:33:28.

VCL cả9nguồn giữ nguyên khi concat; mux nữ copy mọi video packet. f04/f06 giữ đúng native v3; riêng v3 đã kiểm450khung f01/f02 trùng hash ảnh với PROMOD. Cả4biến thể v3b có faststart. Bằng chứng: `E/verification-v3b/{verification,packet-preservation,audio-alignment,faststart}.json` và PNG điểm nối.

V3b có **2.392packet AAC và timestamp giống hệt v3**. V3 đối chiếu WAV tại2/25/48s cho lag0mẫu/0ms, tương quan>0,999995; hit hình đúng lưới30khung, không trộn tiếng browser. **Chưa nghe thủ công qua loa**: đây là kiểm đồng bộ bằng số với mix đã duyệt. Bass gần hit lệch-45 tới+35ms do có giọng nói cùng phổ, không dùng làm bằng chứng percussion chính xác.

School/C1: captureH.264CRF12 thế hệ1; concat/mux thêm0. City: ProRes thế hệ1 -> PROMOC H.264CRF14 thế hệ2 -> cắt chính xácCRF10 thế hệ3; v3/v3b stream-copy cùng intermediate, thêm0. Không có IDR tại23s (lân cận20,8/24,9667), nên cần lần encode đó. HD/web thêm1 thế hệ so với master.

## Kiểm thử

```text
TEST_SELECT pass=291 fail=0 files=21 scope=promo1-plus-delivered-gesture-and-pin-oracles-one-file-at-a-time
TEST_SELECT_INFO base=64d94112d27214a51fa109a9fd1073e229091a17 changed=44 selected=843/2193 full=no graph_ms=653 parsed=6013 reparsed=10
ESM_STDIN_CHECK pass=42
```

Toàn bộ promo1, drumfix1/boardwrite1/nqfix1f/gesture1/grip1/flower1 và pin oracle liên quan chạy từng tệp qua API `runTests` của primer, lease Mac chính thức, timeout5400s. Test mới liên quan modules qua plain/preload. Fails-on-base:3fail/1pass/1skip, bắt normalized skin weight, phấn hở18,87cm và sân tối. Không có lỗi base/env trong tập đã chạy. ESM stdin và diff-check qua. Metadata C1 bổ sung sau vòng test chỉ qua syntax, không đổi render.

Header yêu cầu CLI selector --run nhưng đặc tả phim phía sau cấm selector rộng53phút/full suite và chỉ định promo1: theo giới hạn cụ thể đó, chạy CLI preview với base ghim và API runTests phạm vi trên; **không chạy broad CLI --run/full suite**. Preview không chọn FULL. Log/script phạm vi được lưu trong E và jobs-out/PROMOE/logs.

## Test oracles updated

- Quyết định DRUM trong brief/drum.patch: `tests/nq/nqfix1f_drum.test.mjs:38` so quaternion lúc hit thay rest; `tests/nq/nqfix1f_drum.test.mjs:39` đọc lại palm chuyển động; `tests/nq/nqfix1f_drum.test.mjs:41` thay `advance(200)`/trở về rest bằng khôi phục vị trí, `advance(360)`/`strike.k>.7` kiểm wind-up. Không bỏ test hoặc đổi assertion tính năng khác.
- Owner17:36 bắt buộc GRIP1: `tests/npcidle3.test.mjs:126`, `tests/npcidle4.test.mjs:67` pin N1 từ `dd020455f8a494212cb31ff09c0cbdf339463ec86a9fb2c0462660cf3a549045` sang `f8975642baf038f0f77dcd9a9cc225eae521674802b63707c0c48103a6bfba74`; pin khác giữ nguyên.
- Cùng quyết định: `tests/net/fbsalute_repin.test.mjs:25` thêm undoGrip1 trước provenance cũ, toàn bộ kiểm cũ nguyên. Helper mới `tests/nq/grip1_repin.test.mjs:12` dùng pin PROMOE `dd020455...` thay upstream vì base chưa có gesture runtime; chứng minh mọi byte ngoài accessor nguyên. Không áp gesture1_repin/game gesture runtime upstream.

Incidental: không có fixture census/registry sửa ngoài phạm vi.

## Tool và lệnh xuất lại

Quay trên **packaged dist**: v3 `E/dist-v3` từ4279efa18; v3b `E/dist-v3b-final` từd7782084d, adapter live trong commit bàn giao. Deploy dry-run dừng ở preflight; dùng trực tiếp build_pages/WRANGLER=false, không đọc auth/deploy. TIER3/AppleM5Ultra/ANGLE Metal/MSAA4/weatherclear/HUDẩn/aq0/dynresoff/fixed2160x2880. Server chỉ loopback/PGlite memory/cổng tạm. Tối đa2Chrome offline miễn gpulock; chia **nguyên cảnh**, vì overlap hai phiên PSNR50,13dB, không pixel-identical.

Tool sửa: cùng driver grip tránh tranh geometry; thumb blend liên tục tránh2vertex gần4mm tách93mm; hoàn trả pose animation sạch trước IK cô giáo để rewind không giữ tay cũ; grip hoa±5,5cm theo giấy gói; giữ atlas/hướng hoa khi chuyển owner; `--refresh-opening` dùng cổng/chào cờ mới, `--gesture-build` giữ clap/wave đã duyệt cho roof-only, metadata C1 ghi override đó.

Đo có gpulock **39khung2160x2880=212,23ms/khung** gồm render+PNG, không phải FPSgame. Capture v3b~208-224ms/khung (không gọi là phép đo perf). Dự trù0,2-0,3s/khung cộng boot/settle/encode, khoảng4-7phút cho1.080khung quay lại với2browser khi tải tương tự.

Lệnh tái xuất master v3b trong worktree PROMOE, giữ f04/f06 native như đã giao; dist/nguồn E được giữ tại chỗ:

```sh
export HPW_NO_DEPLOY=1
export HPW_WRANGLER=/usr/bin/false
export TMPDIR=/Users/macstudio/hp-world-work/tmp/PROMOE
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
mkdir -p E/master-reproduce
cp /Users/macstudio/hp-world-work/jobs-out/PROMOE/native-v3b/f04_bang_tri_an.mp4 E/master-reproduce/
cp /Users/macstudio/hp-world-work/jobs-out/PROMOE/native-v3b/f06_anh_lop.mp4 E/master-reproduce/
timeout 1800 node tools/build_pages.mjs --project phocang --commit HEAD --out E/dist-reproduce
timeout 1800 node tools/promo/school/capture_school.mjs --build E/dist-reproduce \
  --out E/master-reproduce --size 2160x2880 --crf 12 --version PROMOE-v3b \
  --only f01_cong_mo,f02_chao_co,f03_trong,f05_tang_hoa \
  --teacher /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/teacher/co_giao_aodai.glb
timeout 1800 node tools/promo/school/capture_school.mjs --build E/dist-reproduce \
  --gesture-build E/dist-v3 --out E/master-reproduce --size 2160x2880 --crf 12 \
  --only f06b_san_hoang_hon --version PROMOE-v3b-ridge \
  --continue-rise /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/cityB_rise_provisional.json
timeout 1800 node tools/promo/school/compose_final.mjs --input E/master-reproduce \
  --city E/native/city_v2_1380_3059.mp4 --out E/owner/reproduce \
  --name film_v3b_reproduce --refresh-opening
timeout 1800 node tools/promo/school/verify_final.mjs \
  E/owner/reproduce/film_v3b_reproduce_master_2160x2880_female.mp4 E/verify-reproduce
```

Thêm `--samples --measure` để đo>=30khung có gpulock; `--samples --grip-closeups --only f03_trong` xuất cận tay cùng clock. Không render đè native đã hardlink. Ghép y nguyên không quay: compose với `--input /Users/macstudio/hp-world-work/jobs-out/PROMOE/native-v3b`.

STATUS: GO
