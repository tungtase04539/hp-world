# PROMOB — phim Tri ân 20/11, phần thành phố và bộ ghép

Ngày 19/11/2026. Nhánh `mac/PROMOB`; base ghim `29fbe2d4e78c3a54879fb65cdb84863e8d20cabe`. Mọi mốc trong báo cáo dùng giờ ICT.

## Phạm vi được chốt

Ghi chú chủ dự án 14:00 và vòng đạo diễn 14:10 trong `PROMO_SHARED/ORCHESTRATOR_NOTE.txt` thay lịch 30/40/45 giây bằng **51,000 giây, 3.060 khung, 60 fps**. PROMOA giữ 0–1199; PROMOB nhận 1200–3059. Theo quyết định 12:15 và 12:25, chủ dự án chỉ nhận **v1 ở chất lượng cuối**; v1/v2/v3 nhỏ là các lượt kiểm lỗi nội bộ, không phải ba phương án mỹ thuật tự ý trình chủ.

Nguồn quay là **packaged dist của base ghim**, `E/dist`. Lệnh dry-run Pages dựng được 4.608 tệp; wrapper trả 2 khi gặp `HPW_WRANGLER=/usr/bin/false` ở kiểm tra cuối. Không deploy. Không sửa tệp sản phẩm, không thêm hook vào `js/main.js`; tệp vẫn đúng 1.798 dòng. Những can thiệp vào đồng hồ, máy quay, đèn, trang phục hoạt động và UI chỉ nằm trong trình quay `tools/promo/` và phản hồi HTTP cục bộ.

## Bản giao

Thư mục kết quả: `/Users/macstudio/hp-world-work/jobs-out/PROMOB/`. Nguồn và bằng chứng nằm trong `E/` của worktree, không commit video/ảnh.

| Tệp | Hợp đồng |
| --- | --- |
| `film_v1_master_2160x2880.mp4` | Phim đủ 51 giây; 2160×2880, 60 fps, H.264 High, CRF14, yuv420p, BT.709, faststart |
| `film_v1_1080x1440.mp4` | Lanczos từ master, 60 fps, CRF16 |
| `film_v1_master.mov` | ProRes 422 HQ, yuv422p10le, trung gian giữ lại |
| `cityB_v1_master_2160x2880.mp4` | Phần 20–51 giây, 1.860 khung; H.264 CRF12 |
| `cityB_v1_master.mov` | Phần thành phố lấy đúng 1.860 khung từ trung gian ProRes |
| `film_v1_contact.png` | 16 khung trải đều toàn phim |
| `cityB_v3_810x1080.mp4`, `film_v3_810x1080.mp4` | Bản kiểm nội bộ cuối, CRF16, 1.860/3.060 khung |
| `critique_v1.md`, `critique_v2.md`, `critique_v3.md` | Tự kiểm và các lỗi đã sửa qua ba lượt |
| `stills_B/` | PNG nguồn gốc và contact sheet của từng cảnh/dải |

Các bản chính cũng được công bố ở `PROMO_SHARED/film_v1_master_2160x2880.mp4`, `film_v1_1080x1440.mp4`, `film_v1_contact.png`; `cityB_latest.mp4` và `film_latest.mp4` là bản xem nhanh cuối. Chưa có audio theo chỉ đạo 12:25: orchestrator ghép bản âm thanh riêng. Bộ ghép vẫn hỗ trợ `--audio`.

**Xác minh cuối đạt lúc14:54:42; công bố tệp lúc14:55:09 ICT.** ffprobe giải mã đếm đủ3.060 khung cho ProRes, H.264 native, bản1080 và draft toàn phim; đủ1.860 khung cho hai master thành phố và draft thành phố. Tất cả60 fps, đúng51,000/31,000 giây, BT.709, không audio. Lượt độc lập `ffmpeg -xerror` giải mã hết3.060 khung master H.264, exit0, stderr rỗng. Đã xem ảnh ghép tại1199/1200, từng bộ dải, các mốc chuyển và khung cuối3059; thẻ kết không cắt mất dòng.

Receipt `final51_verification.json` và `delivery51.json` ghi số byte, codec, màu và SHA-256 của cả bảy video. Master H.264:457.494.098 byte, SHA-256 `671d40af9a449ed55ac69a14498b5e752cc1bfc2677ea8162c83e95703e24750`; bản1080:84.311.776 byte, SHA-256 `f5c8aa1647a274f75d7d6ac611ecd9223be5c81d93fb3c804db761e35d9606e4`. Nguồn trường là PROMOA2, SHA-256 `2449ea11c6b2c2496adef83f6855f892a676795c553913cbdc58d59f9901a432`; handover rev16 hiện hành khớp snapshot đã ghép. Bản50 giây được cất riêng trong `E/owner/50s_check/`, tệp giao thay bằng hardlink mới theo thao tác rename nguyên tử, không ghi đè inode cũ.

## Lịch hình cuối

Khoảng khung trong bảng là nửa mở `[đầu, cuối)`; toàn bộ tham số nhịp nằm trong `tools/promo/city_timeline.json`.

| Khung | Giây | Nội dung |
| --- | --- | --- |
| 0–1200 | 0–20 | Master trường của PROMOA |
| 1200–1380 | 20–23 | C1 nâng từ sân, giữ golden hour |
| 1380–1650 | 23–27,5 | Câu cá / thả diều / cờ tướng bên hồ |
| 1650–1920 | 27,5–32 | THCS Ngô Quyền / Nhà hát lớn / Nhà Kèn; sunset → blue hour |
| 1920–2160 | 32–36 | Lê Chân / công viên trung tâm / hồ Tam Bạc; đêm |
| 2160–2520 | 36–42 | Một đường máy Bưu điện → cầu Hoàng Văn Thụ |
| 2520–2760 | 42–46 | Sân vận động Lạch Tray |
| 2760–2820 | 46–47 | Thành phố mở rộng từ sân vận động |
| 2820–3060 | 47–51 | Thẻ kết trên cùng cú máy cuối |

Ba lần trượt dải bắt đầu đúng 1380/1650/1920, dài 18 khung, lệch 0/6/12 khung; khe chàm `#1C2557`. Tại master, mỗi dải 2160×936, hai khe 36 px. Chuyển từ bộ ba cuối sang Bưu điện dùng đúng ảnh cuối của bộ ba, tan trong 24 khung. Mốc sân 2520 và toàn cảnh 2760 là cut đúng nhịp.

Thẻ kết có năm nhóm: “Phố Cảng”; “Chơi ngay trên web · điện thoại và máy tính”; “phocang.app”; “Không cần cài đặt”; “Từ 16 tuổi”. Thông điệp web/điện thoại/máy tính chia thành hai hàng thị giác để nằm trong central 80%; cap height đo thật tại bản 1080 là **32,767 px**. Canvas dùng Baloo 2 / Be Vietnam Pro có Vietnamese subset, không SVG text. Stagger 9 khung, fade 18 khung, rise 24 px tại master; tất cả đứng yên từ 47,9 đến 51,0 giây, đủ 3,1 giây đọc. Caption địa danh mặc định tắt, bật bằng `--captions`.

## Hình và tính liên tục

- Đầu C1 lấy `schoolA_C1_master.mp4` cuối của PROMOA, 180 khung, quay ngay sau 1199 trong cùng browser/rig/clock. Handover rev16 đã đọc lại: vị trí `[-219.9980776, 4.3004119, 277.7989015]`, FOV `58.7155071`, dayFraction `0.7196064313`, night `0`. Không dùng crowd tạm hay vòng cyan của bản kiểm đầu. Sidecar C1 ghi 64 actor được vẽ, 46 trong vùng nhìn đầu cảnh, 18 cao hơn 12% chiều cao khung và 12 hero tag đọc được.
- Câu cá dùng tương tác thật và KeyE ở 0,3 giây; kết ở trạng thái `floating`. Diều là native paper kite đang `flying`, dây dài 5 m. Cờ là native ván xiangqi, hai lượt đã đi; người đối diện cam được ẩn và thay bằng N1 mặc trang phục, có hai người xem. Ba hoạt động được quay lại gần theo vòng đạo diễn14:10; mép nước câu cá/cờ/hồ được rà soát theo ghi chú14:20. Không dùng ảnh hoạt động giả.
- Tọa độ trường, Nhà Kèn, tượng, Bưu điện, cầu và sân được đối chiếu registry/plan thật. Cổng THCS quay từ phố, gần và thấp; tượng lớn hơn; công viên ưu tiên lối đi, hàng đèn; cảnh đêm tăng phơi sáng qua capture-only knobs, giảm bloom còn 55% ở các cảnh liên quan.
- Bưu điện giữ khoảng 1,2 giây mở đầu chậm; giữa đường máy lên khoảng32 m rồi hạ23 m bên nhịp dẫn, kết ở30 m nhìn ngang vòm. Mẫu60 fps đo displacement tối đa **2,459 m/khung**. Clearance có181 mẫu, 0 vi phạm; 0,6% ray nhìn bị che ở đầu tuyến, không chạm đường máy; vẫn ghi cảnh báo tốc độ147,5 m/s so với ngưỡng chung70 m/s. `look.timing` cho hướng máy ổn định trên cầu trước khi đường bay kết thúc. Không tuyên bố đã chứng minh tính liên tục gia tốc C2 về toán học.
- Sân Lạch Tray dùng chính `createPitchGoals` của game ở penalty mode để có vạch, lưới và khung thành, đèn cột và khán đài native. Cảnh cuối bắt đầu từ vị trí cuối sân rồi mở rộng ra đô thị.
- Có **90 PNG nguồn native và 13 contact sheet** trong `stills_B/final51/`: C1 sáu ảnh 2160×2880; 12 nguồn còn lại bảy ảnh mỗi nguồn, gồm chồng giữa. Dải quay native 2160×936; toàn khung 2160×2880. Ảnh đã xem trước khi quay dài và xem lại contact của bản nguồn cuối. Rà toàn bộ270 khung câu cá,270 khung cờ và240 khung hồ: không thấy mảng đất trống màu cam ở mép nước. Các mẫu của bộ ba sau ghép bổ sung ở `E/owner51/composite_samples/`.

Mọi sidecar capture ghi TIER3, GPU `ANGLE Metal Renderer: Apple M5 Ultra`, canvas đúng kích thước, DPR2, MSAA4, shadow map 2048, anisotropy16. Weather clear, HUD tắt, `aq=0`, `dynres=off`. Không context loss, không blank frame, không page/clock error trong những nguồn đã dùng. C1 có sidecar riêng của PROMOA.

## Ba lượt tự kiểm

1. **v1 nội bộ, 12:24**: 600/1.800 khung ở lịch 30 giây, đủ các cảnh và slate trường. Core test 2 giây xong 12:15, ba phút sau bắt đầu. Lỗi: crowd C1 tạm chưa khớp, thẻ cạnh khung bị cắt, một số đèn gắt, công viên tối, đường xa mảnh. Đã sửa tọa độ cầu, góc bị cây che, thiếu khung cuối bộ ghép.
2. **v2 nội bộ, 12:52**: dùng đoạn trường thật, vẫn lịch 30 giây; hạ bloom, thêm chiều sâu sương, sửa RGB→BT.709, đối chứng ảnh chồng. Đạo diễn 12:58 chỉ rõ đêm tối, trường bị cây che, tượng nhỏ, công viên thành khối tối và vòng cyan ở C1. Đây là các lỗi khách quan đã sửa tiếp.
3. **v3 nội bộ cuối**: giữ bản 30 giây cũ trong `E/owner/30s_check/`, cập nhật bản xem nhanh theo lịch 51 giây của chủ. Sửa sáng đêm/cận địa danh; nhận C1 cùng phiên của PROMOA; thêm ba hoạt động thật, Nhà Kèn, Bưu điện→cầu, sân; sửa morph tay kéo dài trong hoạt động; quay lại cận hoạt động, thay người cờ cam, hạ đường cầu, tăng chuyển động sân và phơi sáng theo vòng đạo diễn14:10; tắt mesh vòng tên; thêm thông điệp web/điện thoại/máy tính. Kiểm ảnh master trước khi thay đổi các đường mảnh chỉ rung ở draft. Đây là nguồn của v1 master giao chủ, không phải một vòng đổi gu tự phát.

## Sửa công cụ và bàn giao lõi

- `capture.mjs`: đóng băng delta ngay trước solo boot nhưng không chặn tải asset; replay prefix cho `--range`; PNG mẫu; hash core/PNG/preset trong resume key; kiểm nightEnd chỉ tại cuối thật của cảnh; xuất activity telemetry; CLI kết thúc sau cleanup đã await để handle nền không giữ job DONE.
- `runtime.mjs`: camera cuối cùng thắng viewOffset hoạt động; hook capture chạy sau activity; await kite; cho body thật hiện ở cảnh cờ; tắt riêng grip morph lỗi kéo tay, giữ native IK; hỗ trợ pitch native; bloom/exposure/fog và ẩn `mp_nametags`; telemetry hoạt động.
- `ffmpeg.mjs`: giới hạn bốn encoder threads/hai filter threads trên host dùng chung; PNG lossless qua pipe, màu BT.709.
- `compose_tri_an_30s.mjs`: tên cũ nhưng đọc độ dài từ timeline; nhận school/C1/placeholder, city-only, audio, caption; không upscale; giữ frame cuối; `n-1` để khớp slide; ProRes HQ, H.264, Lanczos; assert ffprobe. Ở master, ảnh nền chuyển cảnh được trích riêng thành PNG để không giữ cả clip 4K trên các nhánh split/trim trong RAM.
- `render_city.mjs`: tối đa hai capture slot của job; hai nửa cùng replay, một PNG chồng so SHA-256 trước khi stream-copy. Bộ nguồn51s có bốn cảnh khớp byte: THCS, Nhà hát lớn, hồ Tam Bạc và sân Lạch Tray. Tám cảnh dùng một take liên tục sau khi ảnh chồng lệch: câu cá, diều, cờ, Nhà Kèn, Lê Chân, công viên, Bưu điện→cầu và toàn cảnh cuối. C1 giữ take cùng phiên của PROMOA. Receipt `sources51_receipt.json` ghi chi tiết; không nối hai nửa có sai khác. Sidecar ghép lấy telemetry cuối từ nửa B.
- `city_film.mjs`, `city_timeline.json`, `overlays.mjs`: camera đã kiểm, một timeline, chữ canvas font game. `clock.mjs` giữ nguyên; `camera.mjs` thêm nhịp hướng nhìn độc lập, có regression kiểm giữ mục tiêu và nhịp không hợp lệ, không đổi mặc định.

Mỗi sửa lõi chặn quay đã ghi `PROMO_SHARED/core_fixes.txt` và chép bản hiện hành sang `PROMO_SHARED/core/`; có cả dependency `shots.mjs`/`overlays.mjs`. Quyền miễn gpulock chỉ áp dụng capture offline; benchmark vẫn dùng lock. Trong giai đoạn đầu có một lần chồng ba browser khoảng 24 giây trước khi thêm semaphore riêng; không có context loss. Sau đó đã giới hạn hai slot. Một Node capture DONE còn handle và một FFmpeg ghép master đệm quá nhiều được dừng bằng PID cụ thể sau khi xác minh ancestry và cwd của chính job; receipts trong `E/logs/owned_*cleanup.json`.

## Kiểm thử

58 kiểm tra trong sáu tệp `tests/promo1_*.test.mjs` đạt, chạy từng tệp một: camera14, city4, clock13, ffmpeg8, runtime7, shots12. Test mới city chạy cả plain và preload. Sau sửa bộ ghép PNG nền chuyển cảnh, test FFmpeg thật chạy lại và đạt; nó kiểm ba triptych, các khung lệch 6, merge24, sân42, wide46, card47/47,9, khung3059 và audio ngắn không cắt hình. Lõi base với cùng regression mới đỏ bốn test như dự kiến: không có range/bootstrap/ghép thay trường/hoạt động mới. Log `E/logs/final51_base.log` và bản kiểm cuối tương ứng.

Lệnh selector bắt buộc đã chạy với timeout90 phút, concurrency1, base ghim và TMPDIR riêng; không chạy full suite. Kết quả nguyên văn:

```text
TEST_SELECT pass=1308 fail=18 files=107 ms=1751378 skip=18
```

Log: `E/logs/test_select_run.log`. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là /proc trên Mac, base/env. Không coi dòng selector là xanh toàn bộ.

| Tệp thất bại selector | Phân loại / đối chứng |
| --- | --- |
| `tests/cvhflag1_runtime.test.mjs` | base: oracle byte thế giới cũ; cùng lỗi trên base |
| `tests/nqo/cifix120_runtime_motion.test.mjs` | base: `remoteSoleMatrices` undefined; cùng lỗi |
| `tests/nqo/nqoc_build.test.mjs` | base: `remoteSoleMatrices` undefined; cùng lỗi |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: Linux prctl/supervisor, cùng lỗi Mac |
| `tests/pages/build_pages.test.mjs` | base: asset byte oracle `10650 !== 42648`; test đọc HEAD chính là base, nguồn test/build/asset không đổi |
| `tests/qa/nx265_d13_evidence.test.mjs` | timeout20s khi host bận; chạy riêng lại đạt15/15, base cũng đạt15/15; lỗi tạm thời, không gọi là lỗi giống base |
| `tests/v2/i1e_activation.test.mjs` | base/env: /proc, cùng lỗi |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: Linux supervisor, cùng lỗi |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: Linux supervisor/startup, cùng lỗi |

Các log đối chứng ở `E/logs/base_*.log`, lần retry ở `E/logs/nx265_retry.log`. Selector plan cuối51s chọn126 tệp, full=false. Sau lượt chính, chạy thêm4 tệp do tài liệu/knowledge chọn (78 test, gồm font headless với gpulock) và12 tệp camera mới được chọn, từng tệp một, đều đạt; promo camera14 cũng đạt. Không lặp toàn selector dài. Log bổ sung: `E/logs/final51_selected_extra.log`. ESM syntax dùng `node --input-type=module --check < file`; `git diff --check`; kiểm lại 1.798 dòng main.

## Test oracles updated

- `tests/promo1_ffmpeg.test.mjs:105`: trước URL kỳ vọng có `&aq=0&time=5.5`; sau có `&aq=0&dynres=off&time=5.5`. Căn cứ nhiệm vụ yêu cầu “no dynamic resolution”; chỉ thêm tham số này vào regex, giữ mọi khẳng định khác.

## Incidental

Không có sửa census/registry fixture ngoài phạm vi. `KNOWLEDGE.md` chỉ nối thêm ghi chú PROMOB. Không sửa tools text scanner/build để né finding.

## Thời gian render đo được

Mẫu **30 khung native 2160×2880 có gpulock**: `E/master_benchmark/f07_vuon_len.json`, recordMs8343, tương đương **278,1 ms/khung**. Đây là thời gian capture/pipe của mẫu, chưa gồm boot, settle, replay prefix, so ảnh chồng, quay lại take lệch hay ghép/xuất. Không phải phép đo game chạy realtime60fps. Ước lượng trên host hiện tại: 15–25 phút cho các nguồn thành phố với hai Chrome, cộng thời gian mã hóa master/downscale; thời gian thay đổi theo tải host. Các dải chỉ cao936 thường nhanh hơn toàn khung.

## Lệnh tái tạo

Chạy từ worktree; dùng lại `E/dist` đã dựng từ base ghim, không dựng từ nhánh live khác. C1 phải dùng bản PROMOA nối tiếp cùng phiên; không thay bằng crowd stand-in.

```sh
export FFMPEG_PATH="$PWD/E/deps/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
export FFPROBE_PATH="$PWD/E/deps/node_modules/@ffprobe-installer/darwin-arm64/ffprobe"
export TMPDIR=/Users/macstudio/hp-world-work/tmp/PROMOB
export HPW_NO_DEPLOY=1
PROMOB_SHARED=/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED

timeout 60 node tools/promo/city_film.mjs --version 3 --seconds 51 \
  --handover "$PROMOB_SHARED/handover.json" --out E/city_51s.json

timeout 5400 node tools/promo/render_city.mjs --film E/city_51s.json \
  --build E/dist --out E/city51_master --size 2160x2880 --dpr 2 \
  --only p07a_cau_ca,p07b_tha_dieu,p07c_co_tuong,p08a_thcs,p08b_nha_hat,p10c_nha_ken,p08c_le_chan,p09a_cong_vien,p09c_ho_tam_bac,f09_buu_dien_cau,f09_san_lach_tray,f10_ket

timeout 5400 node tools/promo/compose_tri_an_30s.mjs --film E/city_51s.json \
  --in E/city51_master --out E/owner51_repro --build E/dist \
  --school "$PROMOB_SHARED/schoolA_master.mp4" \
  --rise "$PROMOB_SHARED/schoolA_C1_master.mp4" --name film_v1

timeout 5400 node tools/promo/compose_tri_an_30s.mjs --film E/city_51s.json \
  --in E/city51_master --out E/owner51_repro --build E/dist --city-only \
  --rise "$PROMOB_SHARED/schoolA_C1_master.mp4" --name cityB_final
```

`render_city.mjs` thực thi hai Chrome theo nửa mở: cảnh270 khung `[0,136)` + `[135,270)`; cảnh240 `[0,121)` + `[120,240)`; cảnh360 `[0,181)` + `[180,360)`; cảnh300 `[0,151)` + `[150,300)`. Mỗi nửa B replay từ0. Khung135/120/180/150 so SHA-256; bỏ bản chồng của A khi ghép. Nếu khác, quay `[0,n)` một lượt. C1 của PROMOA không cắt giữa cảnh. Không chạy thêm capture khác khi hai slot đang dùng.

Thêm `--audio /đường/dẫn/mix.wav` để mux; thêm `--captions` để hiện nhãn. Lệnh trên tự assert ffprobe kích thước/fps/số khung/thời lượng ở từng bản xuất. Kiểm độc lập:

```sh
timeout 600 "$FFPROBE_PATH" -threads 2 -v error -count_frames -select_streams v:0 \
  -show_entries stream=width,height,r_frame_rate,nb_read_frames,duration \
  -of json E/owner51_repro/film_v1_2160x2880.mp4
timeout 600 "$FFMPEG_PATH" -v error -xerror -threads 2 \
  -i E/owner51_repro/film_v1_2160x2880.mp4 -f null -
```

## Giới hạn còn lại

Một phần tán cây vẫn che phướn ngang cổng THCS, nhưng bảng tên trường đọc được. Đường phố/nhà xa và bờ bên kia cầu mang LOD thủ tục của game; quầng đèn tròn, vật liệu sân và mặt nước có giới hạn native. Sân không có đám đông khán giả hay trận đấu tự dựng thêm. Các dây/cạnh rất mảnh còn có thể rung nhẹ ở bản810; PNG native đã kiểm trước khi chọn cảnh. Không có motion blur hoặc light trail giả. Chuyển sunset→blue hour dùng daynight nội suy thật ở ba dải, không cần ghép hai take bằng wipe. Chưa có âm thanh; thời điểm hình đã chốt cho bản phối51 giây riêng.

STATUS: GO
