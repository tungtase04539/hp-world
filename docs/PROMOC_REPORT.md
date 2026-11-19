# PROMOC - phim Tri ân 20/11, bản 2

Ngày 19/11/2026; nhánh `mac/PROMOC`; base ghim `deeed90b8e5f9f0a13456b113cd7717174809d42`. Code quay/ghép và patch biển: `9c80756e2809c1793a8989ddbf0917c739ce5eb4`.

## Bàn giao

Trong `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`: `film_v2_master_2160x2880.mp4`, `film_v2_1080x1440.mp4`, `film_v2_contact.png` (28 khung cách đều, 4 cột, ô 270x360 và khe 4px như v1), `PROMOC_NOTE.txt`. Hai phim không audio, 60 fps, 3.060 khung / 51,000s. Master H.264 High, yuv420p, CRF14, BT.709, faststart; bản 1080 dùng Lanczos/CRF16. Kết quả kiểm cuối: ffprobe, giải mã toàn bộ, 3.060 timestamp cách đều 1/60s, faststart đều qua; scan 270x360 không có hai khung liên tiếp trùng ảnh. Đã trích 9 khung encode native để đối chiếu, soi mẫu cổng/THCS/trời đêm và khung cuối phim.

Stills bàn giao trước phim: THCS lúc **15:29:41 +07**, cổng lúc **15:46:20 +07**, trong `stills_C/`; mỗi cảnh có 6 PNG native, contact và sidecar. Cổng 2160x2880; dải THCS 2160x936 và thêm 6 composite 2160x2880 trong `stills_C/triptych_native/`. Bắt đầu 15:21:56; cả hai bộ stills trong 30 phút. Thời điểm phim sẵn sàng: 2026-11-19T16:10:07+07:00 (48 phút 11 giây sau lúc bắt đầu).

## Sửa đúng hai cảnh

- **f01, khung 0-299:** áp nguyên `gatesign.patch` sau marker READY lúc 15:36:51; SHA256 patch `2f2050de43f9fdac78e59845c735629cd1d62e498aaf71577b746e08ffb25809`. Biển nền kem, chữ đỏ đậm, tự sáng giới hạn trong UV biển. Giữ camera/đám đông/đồng hồ của PROMOA2; quay liên tục300 khung, không ghép các phiên rig độc lập.
- **p08a_thcs, khung 1650-1919:** máy phía đường, thấp/gần cổng phía đông G2, tiến nhẹ từ (-334.5,4.4,231.8) đến (-333.8,4.5,231.9), lens 20mm. Cổng, tên NGÔ QUYỀN và băng chàm thoáng cây suốt 270 khung; giữ giờ hoàng hôn sang chạng vạng và chiều chuyển động. Hai range 0:136/135:270 trùng PNG khung 135 với SHA256 `d9bb48daea658b5b9c69f85d2e61b3c15f4e7d21906f6a3c7433715f24f2e331`.

V1: biển THPT chìm trong mái, cây che biển THCS. V2: sửa đúng hai điểm đó; preview 810x1080/60fps/CRF16 dùng kiểm THCS, sau đó soi PNG native và bản ghép cuối. Giữ nguyên nhịp dựng 51s đã duyệt. C1 và các cảnh trường khác đã kiểm mẫu: C1 nhìn mặt sau biển G1/G2 và bị công trình che; f05 nhìn phía sau/bị tường che, các góc còn lại ngoài hình. Soi contact native và raycast 3x3/biển ở 31 pose C1, 6 pose/cảnh trường; không cần quay lại chúng (`gate_visibility.json`).

## Soát chuyển động

Giải mã đủ 3.060 khung v1 ở 270x360 để đo sai khác liên tiếp; không có hai khung liên tiếp trùng ảnh. Soi từng cut tại 300,450,600,750,900,1050,1200,1380,1650,1920,2160,2520,2760,2820 và các chuỗi panel tại 1380/1650/1920: slide 18 khung, lệch 0/6/12, không thấy pop/flash bất thường. **Khung990** là flash chụp ảnh lớp đã duyệt, giữ nguyên. Signature 2160-2519 không có đứt đoạn đường máy; bước lớn nhất 2,459 m/khung tại 2403, chênh bước liền kề tối đa 0,1185 m, góc tối đa 1,128 độ/khung; giữ đường tốc độ gốc. Trong các mẫu rig/nhãn/cảnh không thấy T-pose, trượt chân, nhãn nhấp nháy hay LOD/texture bật. Mẫu trời đêm native không thấy dải màu thô nên không thêm grain. Không phát hiện lỗi chuyển động khách quan cần sửa thêm; bằng chứng `motion_v1/`, `motion_v2/`.

Giới hạn: đây là kiểm toàn thời lượng bằng giải mã/metrics, cộng soi khung quanh cut và mẫu native; không phải kiểm thủ công từng pixel/khung. Rig và hình học mảnh vẫn mang đặc tính game. Các phiên school độc lập có thể khác pha rig nhỏ; chỉ camera, bố trí crowd và clock của cảnh quay lại được giữ, không tuyên bố pixel-identical cho f01 mới.

## Nguồn và chất lượng

12 nguồn city không sửa giữ nguyên SHA256/byte, gồm C1; kiểm lại 14 receipt gốc kể cả school/C1 snapshot sau capture. Ghép trường bằng stream-copy, **900 khung giữ lại trùng hash ảnh giải mã**. Overlay PNG cuối phim lấy đúng nguồn v1. Lúc ghép, toàn bộ nguồn từng cảnh còn đủ; master encode H.264 một lần trực tiếp từ graph các nguồn, không dùng film_v1 làm đầu vào và không thêm vòng ProRes trung gian. Nguồn school H.264 CRF12 và city ProRes đã có lần mã hóa capture; master là lần delivery kế tiếp, bản1080 thêm một lần delivery. Không tuyên bố hai file H.264 cuối giống pixel sau mã hóa khác nhau.

**Giới hạn nguồn sau encode:** lần kiểm SHA lúc 2026-11-19T15:50:38.207689+07:00 xác nhận đủ 14 nguồn gốc. Lần kiểm lại sau khi hai phim hoàn tất phát hiện các thư mục `PROMOB/E/city51_master`, `film51_inputs`, `owner51` không còn. Đã giữ biên nhận SHA, hai clip quay lại trong `jobs-out/PROMOC/master-changes/`, school v2 và phim cuối. Không phát sinh transcode từ film_v1; không thể kiểm SHA lại các đường dẫn đã mất. Các lệnh dưới ghi đúng quy trình đã chạy; muốn ghép lại cần khôi phục các nguồn cũ theo receipt.

Quay trên **packaged dist**: THCS từ base ghim, cổng từ 9c80756 có patch. Dry-run packager ghi 4.608 tệp/1.369 MB rồi exit2 do Wrangler bị thay bằng `/usr/bin/false`; không deploy. School runner giữ QA substitution thời gian trong response loopback của dist. Metal Apple M5 Ultra, TIER3, weather clear, HUD ẩn, MSAA4x, fixed resolution; mỗi sidecar có GPU/tier/canvas. Không page/clock error hoặc context loss. Tên bịa và chữ dùng policy/UiText của runner gốc.

Đo có gpulock **35 khung native 2160x2880: 185,8 ms/khung** (render+PNG, chưa tính boot/settle/encode); 300 khung cổng khoảng 56s thuần capture, thực tế phiên 77s. Đây là tốc độ xuất offline, không phải FPS game. Dự trù 2-4 phút cho hai cảnh trên tải tương tự, cộng thời gian ghép/encode/kiểm cuối tùy tải Mac.

## Kiểm thử

```text
TEST_SELECT pass=89 fail=0 files=12 scope=promo1-and-gatesign-one-file-at-a-time
TEST_SELECT_INFO base=deeed90b8e5f9f0a13456b113cd7717174809d42 changed=25 selected=798/2185 full=no graph_ms=566 parsed=5988 reparsed=0
```

Dòng đầu là tổng 12 lần `TEST_SELECT` trong log:73 pass/9 tệp promo1, 16 pass/3 tệp gate. Dùng API chính thức `runTests`/test-slot của primer, từng tệp, timeout 5.400s. Regression mới `promo1_promoc.test.mjs` qua plain Node và preload (3/3); chạy cùng core từ base ghim cho **1 pass/2 fail**, bắt biển THCS bị cắt và encoder base chưa xuất H.264 trực tiếp. Các gate browser test chạy headless theo harness. Không có base/env failure trong tập đã chạy.

Header yêu cầu CLI selector `--run`, nhưng đặc tả phim phía sau cấm selector rộng 53 phút/full suite và chỉ định promo1. Theo giới hạn cụ thể đó, chạy preview selector với base ghim và API `runTests` trong phạm vi nêu trên; **không chạy CLI broad `--run` hoặc full suite**. Không có quyết định FULL. ESM `node --input-type=module --check < file`, `git diff --check` đều qua; `js/main.js` giữ 1.798 dòng.

## Test oracles updated

Theo quyết định chủ sở hữu mục 1/GATESIGN1: biển sáng kem, chữ đỏ đậm thay bảng chìm; chỉ đổi các màu oracle đang ghim màu cũ:

- `tests/nq/nqgate1.test.mjs:126`: `['#2e5550','#7a3a4c','#2e5550']` -> `['#1f4a45','#7a1a2a','#1f4a45']`.
- `tests/nq/nqgate1.test.mjs:128`: stroke `#2e5550` -> `#1f4a45`, vẫn đúng 2 viền.
- `tests/nq/nqgate1fufu.test.mjs:59`: lọc ink tên `#7a3a4c` -> `#7a1a2a`; giữ kiểm chữ NGÔ QUYỀN và font tiếng Việt.

## Incidental

Không có.

## Xuất lại

School runner lấy từ `mac/PROMOA2`; tách `film_school.json` để giữ timeline city. Thêm `--only/--version` cho replacement, TMPDIR riêng, `--direct-h264` và `--overlay-dir` cho compositor. Script kiểm PNG dùng `-vsync 0` tương thích FFmpeg của máy. Các lệnh dưới chạy tại worktree PROMOC; nguồn v1/snapshot trong PROMOB chỉ đọc. `E/master` tái sử dụng các nguồn không đổi theo `source_receipt_verified.json`.

```sh
export FFMPEG_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
export FFPROBE_PATH=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffprobe
export TMPDIR=/Users/macstudio/hp-world-work/tmp/PROMOC
export HPW_NO_DEPLOY=1
mkdir -p "$TMPDIR"
HPW_WRANGLER=/usr/bin/false timeout 1800 node tools/deploy_pages.mjs \
  --project phocang --commit deeed90b8e5f9f0a13456b113cd7717174809d42 --dry-run --out E/dist
HPW_WRANGLER=/usr/bin/false timeout 1800 node tools/deploy_pages.mjs \
  --project phocang --commit 9c80756e2809c1793a8989ddbf0917c739ce5eb4 --dry-run --out E/dist_gate
timeout 1800 node --import ./tests/net/register.mjs tools/promo/school/capture_school.mjs \
  --build E/dist_gate --size 2160x2880 --crf 12 --only f01_cong_mo \
  --out E/gate_master --version PROMOC-v2 --ffmpeg "$FFMPEG_PATH"
timeout 300 node tools/promo/city_film.mjs --version 4 --seconds 51 \
  --handover /Users/macstudio/hp-world-work/macq/wt/PROMOB/E/film51_inputs/handover.json --out E/film_v2.json
timeout 1800 node tools/promo/render_city.mjs --build E/dist --film E/film_v2.json \
  --only p08a_thcs --size 2160x2880 --dpr 2 --out E/master
timeout 1800 node tools/promo/school/replace_school.mjs \
  --source /Users/macstudio/hp-world-work/macq/wt/PROMOB/E/film51_inputs/schoolA_master.mp4 \
  --input E/gate_master --only f01_cong_mo --version PROMOC-v2 --out E/owner/schoolA_v2_master.mp4
timeout 5400 node tools/promo/compose_tri_an_30s.mjs --film E/film_v2.json \
  --in E/master --out E/owner/final --school E/owner/schoolA_v2_master.mp4 \
  --overlay-dir /Users/macstudio/hp-world-work/macq/wt/PROMOB/E/owner51/overlays/2160x2880 \
  --direct-h264 --name film_v2
```

Thêm `--samples --measure` cho school capture để đo lại có gpulock. THCS quay native 2160x936 của dải; composite cuối 2160x2880, 60 fps. E/ và mọi hình/phim không commit. Báo cáo này đồng nhất ở `docs/`, `E/` và `jobs-out/PROMOC/`; commit bàn giao ghi trong `jobs-out/PROMOC/COMMIT.txt`.

STATUS: GO
