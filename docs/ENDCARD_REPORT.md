# ENDCARD — phim v3j

Ngày 19/11/2026, nhánh `mac/ENDCARD`, base ghim `26e203107cbcd035516999cfd9e61c1e30b9af09`. Hoàn tất lúc **21:09:07 +07**, khoảng 13 phút sau khi bắt đầu. Không push/deploy/release.

## Bàn giao

Đủ sáu tệp trong `jobs-out/PROMO_SHARED/` và `jobs-out/ENDCARD/`: `film_v3j_master_2160x2880.mp4`, `film_v3j_master_2160x2880_female.mp4`, `film_v3j_1080x1440_female.mp4`, `film_v3j_web_810x1080.mp4`, `film_v3j_poster.jpg`, `film_v3j_contact.jpg`. Mỗi phim có **3.060 khung, 60 fps, 51,000 giây**; cả stream audio và container cũng đúng 51,000 giây. Master H.264 High/yuv420p/BT.709; 1080 Lanczos/CRF16/AAC256k; web 1850k/max2700k/buf5400k/AAC128k, **13.020.776 byte <14 MB**. Âm thanh lấy đúng `PROMO_SHARED/audio/mix_female_v3.wav`; các bản AAC mã hóa trực tiếp từ WAV. SHA256 từng tệp ở `film_v3j.json`.

Ảnh `stills_E/endcard_new_2900.png` và `stills_E/endcard_before_after.jpg` đã công bố trước master, có mốc trong `ENDCARD_NOTE.txt`. Marker cuối: `ENDCARD FILM V3J READY 2026-11-19T21:09:07.727700+07:00`.

Năm dòng đúng nguyên văn yêu cầu; không còn “game”/“chơi” trên thẻ mới. HTML dùng Baloo 2 và Be Vietnam Pro local, đủ Vietnamese subset; câu mời **một hàng**, rộng 73,92% khung, trong lề 80%. Giữ màu, wash, font tiêu đề/địa chỉ; baseline HTML khớp canvas cũ. Stagger9/fade18/rise24px giữ nguyên; toàn bộ chữ đứng yên từ **2874 đến3059**, trước hạn2880.

## Hình và phép nối

Nguồn final-wide cũ đã mất theo PROMOC_REPORT; dựng lại định nghĩa phim51s, version4 trên **packaged dist của base ghim**. Wrapper `deploy_pages --dry-run` với `/usr/bin/false` dừng trước build ở kiểm đăng nhập; dùng trực tiếp `build_pages.mjs` cùng commit, không gọi dịch vụ ngoài. TIER3, ANGLE Metal Apple M5 Ultra, canvas2160×2880, DPR2, MSAA4, weather clear/HUD hidden/aq0/dynres off; sidecar ghi đầy đủ. Hai range lệch hash khung150 nên quay lại **một take liên tục300 khung**; không ghép hai nửa lệch.

Khung nguồn0 và60 trùng PNG cũ từng byte. Soi ảnh cạnh nhau tại2759/2760/2800, ảnh3000 trước/sau và8 PNG native2160×2880: không thấy mất dấu, cắt dòng, nháy nối hay khung trắng. PSNR so v3i ở **2760–2815: trung bình43,450408 dB, min42,431286/max44,504507**. Các khung sau có sai khác dựng bất đồng bộ nhỏ; không tuyên bố cả cảnh pixel-identical. Camera, giờ, exposure và fog giữ đúng định nghĩa cũ.

Không có IDR2760; IDR gần trước là2520 (đã kiểm NAL type5). **Stream-copy0–2519**, mã hóa lại **2520–2759 CRF10**, thay **2760–3059 CRF10**. Hash VCL của2520 khung giữ lại trùng v3i: `a887e000e41023382161c2701a93d32c36538cfe19f64aed54df6fef8e0cc047`. Dùng Annex B giữ SPS/PPS ở từng đoạn. Khai báo duration42/4/5 trong concat để tránh TS ước lượng hụt một khung tại đuôi B-frame; bản thử50,966667s đã bị gate chặn và sửa trước công bố.

FFmpeg giải mã toàn bộ sạch, mỗi tệp đúng một video stream; bản nữ thêm một AAC stream. Kiểm3060 PTS: sai số tối đa0,000000334s so n/60. Native **AVFoundation/QuickTime** giải mã đủ3060 khung, không lỗi; **WebKit18** phát đến cuối, tua9 mốc gồm42/46/47/48/50,983333s, không video/page error. Đây là kiểm engine WebKit/QuickTime, không điều khiển cửa sổ Safari của người dùng.

## Rà soát và kiểm thử

V3i có lời mời cũ và hai dòng nhỏ tách rời. Bản HTML thử đã đúng chữ nhưng baseline lệch nhẹ; đã chỉnh bằng font metrics. Bản v3 cuối giữ nhịp cũ, câu mời một hàng; đoạn xem nhanh5s/810×1080/60fps/CRF16, ảnh mẫu và nhận xét ở `E/owner/`. Giới hạn hình học/LOD thành phố của nguồn vẫn còn; không sửa phần phim khác.

```text
TEST_SELECT pass=76 fail=0 files=10 scope=promo1-one-file-at-a-time
```

Dòng trên là tổng kết10 tệp `promo1_*.test.mjs` theo lần chạy cuối; dùng API `runTests` và test-slot primer, từng tệp, timeout5400s. Log gốc/summary ở `E/logs/test_select*.log`. Regression mới3/3 qua plain và preload; chạy cùng bài thử với renderer lấy từ base cho **1 fail/2 pass**, đúng lỗi thiếu lời mời mới. Kiểm thêm FFmpeg thật cho stagger/hold và PTS qua nối B-frame. Không có base/env failure trong tập này. Preview selector: base ghim, changed4, selected94/2186, full=no. Theo lệnh cụ thể cấm selector53 phút/full suite, không chạy broad CLI `--run`; đã chạy phạm vi promo1 được chỉ định qua API chính thức. Không cập nhật test oracle ngoài phạm vi; không incidental.

ESM `node --input-type=module --check < file`, `git diff --check` qua. `js/main.js` giữ1798 dòng; KNOWLEDGE chỉ nối thêm. Không commit hình/phim/E.

## Tái xuất

Đo có gpulock **30 khung2160×2880:8157ms =271,9ms/khung**, gồm capture/PNG pipe, chưa gồm boot/settle/encode. Ước tính quay300 khung khoảng82s thuần, thực tế2–4 phút nếu phải quay lại khi overlap lệch; ghép/kiểm/xuất các cỡ thêm vài phút tùy tải máy. Lệnh từ worktree:

```sh
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
export FFPROBE_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffprobe
export TMPDIR=/Users/macstudio/hp-world-work/tmp/ENDCARD
export HPW_NO_DEPLOY=1
mkdir -p E "$TMPDIR"
timeout 900 node tools/build_pages.mjs --commit 26e203107cbcd035516999cfd9e61c1e30b9af09 --out E/dist
timeout 30 node tools/promo/city_film.mjs --version 4 --seconds 51 --out E/film51.json
timeout 1200 node tools/promo/render_city.mjs --film E/film51.json --build E/dist --only f10_ket --size 2160x2880 --dpr 2 --out E/wide
timeout 120 node tools/promo/overlays.mjs --build E/dist --size 2160x2880 --out E/overlays
timeout 900 node tools/promo/replace_endcard.mjs --mode segment --wide E/wide/f10_ket.mov --overlays E/overlays --out E/endcard
timeout 900 node tools/promo/replace_endcard.mjs --mode assemble --source /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/film_v3i_master_2160x2880.mp4 --out E/endcard
timeout 1200 node tools/promo/replace_endcard.mjs --mode deliver --audio /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/audio/mix_female_v3.wav --out E/endcard
```

Công cụ mới tự kiểm số khung, fps, kích thước, thời lượng video/container, giải mã toàn bộ và giới hạn14 MB. Bằng chứng bàn giao trong `jobs-out/ENDCARD/evidence/`; báo cáo này đồng nhất tại docs/, E/ và jobs-out/ENDCARD/.

STATUS: GO
