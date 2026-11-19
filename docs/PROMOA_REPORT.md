# PROMOA — bàn giao đoạn trường Tri ân 20/11

Ngày 19/11/2026, nhánh `mac/PROMOA`, base cố định `29fbe2d4e78c3a54879fb65cdb84863e8d20cabe`.

Đã hoàn thành master gốc **2160×2880, 60 fps, 1.200 khung, 20,000 giây**, từ frame 0 đến hết frame 1199. Tệp H.264 CRF12, yuv420p, không âm thanh, không upscale. FFprobe xác nhận thông số; FFmpeg giải mã toàn bộ thành công. Master đã sao chép sang `jobs-out/PROMO_SHARED/schoolA_master.mp4` để PROMOB ghép phim.

## Phạm vi và chỉ đạo cập nhật

Theo ghi chú chủ sở hữu 12:25, chỉ trình một bản v1 ở chất lượng cuối; v1/v2/v3 810×1080 là kiểm tra nội bộ. Đã sửa các lỗi khách quan A1–A5 của đạo diễn lúc 12:58. Chỉ đạo 13:12 đổi cảnh sân cuối sang giờ vàng, `night=0`, và C1 tiếp nối giữ cùng giờ. Chỉ đạo 13:24 tăng toàn phim lên **50 giây / 3.000 khung**; phần trường vẫn **0–1199**. PROMOB sở hữu timeline toàn phim, các cảnh thành phố và compositor. Các dòng cảnh >=1200 trong JSON của nhánh này giữ nguyên base để tránh xung đột với PROMOB; tên tệp JSON cũ không biểu thị độ dài phim cuối.

## Tệp bàn giao

Tất cả có bản trong `/Users/macstudio/hp-world-work/jobs-out/PROMOA/`:

| Tệp/thư mục | Nội dung |
| --- | --- |
| `owner/schoolA_v1_master_2160x2880.mp4` | Master trường cuối, 20,000 giây, CRF12 |
| `owner/schoolA_v1_master_2160x2880.json` | FFprobe, danh sách bảy cảnh, xác nhận giải mã |
| `owner/schoolA_v1_master_2160x2880.contact.png` | 12 khung phân bố đều toàn đoạn |
| `owner/schoolA_v{1,2,3}_810x1080.mp4` | Ba vòng kiểm tra, mỗi bản 1.200 khung, CRF16; kèm JSON/contact |
| `owner/critique_v{1,2,3}.md` | Tự phê bình và thay đổi của từng vòng |
| `master_samples/` | 43 PNG gốc của bảy cảnh, sidecar và contact từng cảnh |
| `continuation/schoolA_C1_master.mp4` | C1 hỗ trợ PROMOB, 180 khung / 3 giây, 2160×2880 |
| `continuation/` | Sidecar C1, sáu PNG gốc và contact |
| `handover.json`, `school_crowd.json` | Máy, giờ, ngoại hình, định danh, pose và pha động tác bàn giao |
| `validation.json`, `logs/`, `timing/` | Bằng chứng chất lượng, kiểm thử, đo thời gian có GPU lease |
| `SHA256SUMS.txt` | Hash các tệp bàn giao; không gồm chính manifest |

Các bản gốc nằm trong `E/owner`, `E/master-school` và `E/final-master-b`. Bản nhỏ cuối đã xuất sang `PROMO_SHARED/schoolA_latest.mp4`. Master và C1 riêng đã xuất sang `schoolA_master.mp4` và `schoolA_C1_master.mp4`. Không commit video, PNG, E hoặc dist.

## Nội dung, máy quay và nhịp dựng

Khoảng frame trong bảng bao gồm hai đầu. Mọi điểm cắt nằm trên nhịp 60 fps; không lặp/bỏ khung ở mối ghép.

| Frame | Giây | Cảnh, chuyển động và trạng thái |
| --- | --- | --- |
| 0–299 | 0–5 | Một đường máy liên tục thấp từ phố, dưới băng ngang, qua G1 rồi mở sân. Máy đầu `[-185.8,3.05,273.2]`, nhìn cổng; AGL thấp nhất 1,05 m, qua cổng khoảng 1,55 m. Trời sáng khoảng 10:40. |
| 300–449 | 5–7,5 | Track gần hàng chào cờ, máy đầu `[-220,4.3,276.6]`, FOV 58,72°. Attention thật của 64 rig; 12 nhãn gần. Khoảng 13:04. |
| 450–599 | 7,5–10 | Orbit thấp gần trống tại `[-208.54,307.45]`, bán kính khoảng 2,8 m. Năm cú đánh đúng lưới 30 khung, khoảng 14:28. |
| 600–749 | 10–12,5 | Push qua vai người xem bảng ở `[-207.76,263.49]`; đọc/vẫy tay. Khoảng 15:40. |
| 750–899 | 12,5–15 | Orbit gần quầy hoa; người chơi chuyển bó hoa ở frame cục bộ 36. Khoảng 16:40. |
| 900–1049 | 15–17,5 | Orbit nhẹ nhóm ảnh lớp 12 người trước backdrop; vỗ tay so le, flash frame cục bộ 108. Giờ vàng khoảng 17:10–17:19. |
| 1050–1199 | 17,5–20 | Sân đông người, chào/vẫy và vỗ tay; máy thấp để nối crane. Giờ vàng khoảng 17:10–17:16, `night=0`. |

Giờ được giải theo mốc dusk thực của game: `17.671221017837524` giờ. Mỗi sidecar ghi kiểm tra night đầu/cuối; tất cả qua. Giờ vàng và đèn có thể tắt ở cảnh cuối là chủ ý theo chỉ đạo 13:12, thay yêu cầu sunset ban đầu.

## Đám đông, nhãn và hoạt động

64 actor tham gia qua WebSocket thật trên server cục bộ production-mode, PGlite memory, cổng loopback tạm. Có 31 nam, 33 nữ; 46 học sinh và 18 cựu học sinh; tên/niên khóa hư cấu qua chính sách thật. 40 bộ NQ và 24 đồ thường: đồng phục, nơ, áo khoác mùa đông, áo dài/lễ, công nhân và các kiểu casual. Đổi pha phân phối để người cạnh nhau đa dạng hơn. TIER3 có cap96, không cần tăng giới hạn product; cảnh rộng settle đủ 64 N1 rig, cảnh trống có 49 rig gần.

Tiền cảnh gồm 20 người thành cụm so le, bốn người đi trên lối trống và hai cặp chào/vẫy; hàng xa tạo chiều sâu. Cuối đường cổng chiếu được 48 actor vào khung, 17 silhouette bảo thủ cao 1,65 m lớn hơn 12% chiều cao khung. Cảnh chào cờ cuối có 43 người chiếu vào khung, 19 silhouette lớn; cảnh sân cuối có 46 người, 18 silhouette lớn ở frame1199. Đây là số hình chiếu, không khẳng định mọi người đều không bị người khác che.

Nhãn lấy từ định danh API thật, vẽ canvas qua `ui_text.js` (`contentTable`, `userText` với moderator, `drawUiText`), font Be Vietnam Pro có tiếng Việt. Tên 23 px/niên khóa 11 px ở chiều cao1080; cỡ chữ tên đáp ứng mục tiêu cap-height 22 px khi xuất1080×1440. Chỉ 12 nhãn gần tránh nhau, bảo vệ headline backdrop; hai cảnh toàn sân có ít nhất 12 nhãn trong mọi khung. Cảnh ảnh lớp ẩn nhãn theo A3. Không sửa chính sách nhãn của bản game phát hành.

| Hoạt động | Đường thật và phần dàn cảnh |
| --- | --- |
| Định danh/trang phục | `/v1/nq/id`, `/v1/nq/look`; dữ liệu thật đến remote avatars. Gieo `n1_gender` đúng trước khi vào. |
| Chào cờ | Cờ replication `CARGO << 3 = 64` của người đi bộ kích attention thật; không dùng bit AWAY128. |
| Trống | `__hp.nq.qa.drum.open()`, `choose('vao_lop')`, `strike('mat')`; động tác dùi/world thật. Khởi phát sớm 5 khung để cực đại cú đánh rơi vào frame450/480/510/540/570. HUD ẩn. |
| Bảng | Sáu lời tri ân theo mẫu ấm áp, qua POST `/v1/nq/board`; người xem có động tác đọc/vẫy. Không mô phỏng nét viết tay. |
| Hoa | 12 đóng góp thật qua POST `/v1/nq/flowers`; bó hoa3D trong công cụ dùng recipe hình học game, chuyển từ bàn tay người chơi sang người trực quầy. |
| Ảnh lớp | POST `/v1/nq/classphoto` start/join/shoot cho 12 người, N1 clap thật; flash PointLight chỉ trong công cụ. Nhóm rộng khoảng 67% khung, máy AGL3m để giữ headline. |

## Tự phê bình qua ba vòng

V1 hoàn thành12:47, khoảng 35 phút sau khởi động: pipeline đủ 20 giây, đám đông/API thật, nhưng hàng xa có nhãn chồng nhau; ảnh lớp quá nhỏ, nhiều tường trống; đội hình đều. V2 hoàn thành12:55: sửa va chạm nhãn và khung ảnh lớp, nhưng chữ ảnh lớp còn nhỏ, trang phục lặp theo cột và nhãn bật đột ngột lúc vào sân. Đã phát hiện hai phiên độc lập không trùng pixel nên không chia đoạn giữa một shot.

V3 cuối hoàn thành13:29: sửa A1–A5, tiền cảnh đông và lớn hơn, nhãn gần dễ đọc, nhóm ảnh lớp lớn hơn có flash/vỗ tay, thêm người đi/chào, cú đánh trống đúng beat. Đổi cảnh cuối sang giờ vàng và quay C1 liên tục theo yêu cầu mới. Bản nhỏ v3 là Lanczos từ master cuối nên cùng trạng thái hình ảnh. Chi tiết nằm ở ba tệp `critique`.

Giới hạn còn lại: bảng là đọc/vẫy, hoa trao tại quầy; chưa có nét viết tay, thầy cô riêng ở bàn trao hoa hoặc cảnh lớp học. Máy ảnh lớp cao 3 m thay vì ngang ngực để giữ headline. Hàng lễ vẫn khá đều; chỉ nhãn gần được hiện theo A2/A3. Phim chưa có âm thanh vì phần đó làm riêng. Không thấy xuyên cổng/cột, T-pose, thiếu mesh hay UI còn sót trong 43 ảnh master đã soi; kiểm tra mẫu không phải lời bảo đảm từng pixel của toàn 1.200 khung.

## Bàn giao frame1199 và C1

`handover.json` **rev16**, trạng thái `rendered frame 1199`:

```json
{
  "position": [-219.9980775822222, 4.300411946666667, 277.79890147555557],
  "lookAt": [-239.323729429378, 3.604423553873052, 282.9013303912407],
  "fov": 58.71550708558255,
  "dayFraction": 0.7196064312987858,
  "night": 0
}
```

64 actor trong `school_crowd.json` có appearance8byte, NQ look, casual outfit, identity, pose và pha emote. C1 dài 180 khung/3 giây được quay trong cùng browser, cùng mixer, đồng hồ và rig ngay sau frame1199; camera đầu lấy đúng position/look/FOV thực. Tệp trường vẫn chỉ 1.200 khung; C1 là tệp bàn giao riêng cho PROMOB. FFprobe và giải mã toàn C1 cũng qua.

## Build và các sửa công cụ

Quay trên **packaged dist của base cố định**, không quay source tree. Lệnh dry-run tạo 4.608 tệp/~1.369 MB, sau đó trả exit2 ở kiểm tra auth của Wrangler đã chủ động vô hiệu bằng `/usr/bin/false`. Không deploy. Chrome thật dùng `ANGLE Metal Renderer: Apple M5 Ultra`, TIER3, MSAA4x, DPR1, canvas2160×2880, weather clear, HUD ẩn, `aq=0&dynres=off`. Sidecar mỗi shot ghi GPU/tier/canvas/chất lượng và frame.

- Thêm `tools/promo/school/`: server/bot fixture, scene/wardrobe, nhãn UiText, hoạt động, camera/clock wrapper, continuation và finisher.
- Giữ native timing lúc kết nối multiplayer để spawn hoàn tất; sau đó giữ pose replication, replay rig thật với bước1/60s, reset mixer và pre-roll 90 khung sau khi tài nguyên settle. Abort khi không settle, mất context, thiếu nhãn hoặc sai lighting.
- Một hook chỉ trong **response của static server quay phim** thay `if (!perfStatic) time += dt;` thành `if (!perfStatic) time = window.__schoolSimTime ?? (time + dt);`. Chỉ server công cụ phục vụ, URL có `qa=1`; không sửa file trong dist hoặc mã product. `js/main.js` vẫn chính xác 1.798 dòng.
- Nhận core do PROMOB công bố: `capture.mjs` (offline waiver/range/PNG/bootstrap/guard), `ffmpeg.mjs` (hạn threads), `runtime.mjs` (fog/bloom/exposure phục vụ quay). Không tự sửa cùng lỗi lõi của PROMOB; trường viết wrapper riêng.
- `film_tri_an_30s.json` chỉ sửa cảnh<1200 và roster; `KNOWLEDGE.md` chỉ nối thêm. Không sửa công cụ audit text/build để né finding.

Hai trình duyệt đã render một frame overlap độc lập: PNG không trùng hash, PSNR **40,504545 dB** ở frame299, khác chủ yếu pha dáng đi. Vì vậy master chỉ chia theo **toàn shot** ở điểm cắt; mọi chuyển động liên tục quay một lượt. Không tuyên bố render độc lập bit-exact. Cặp1199→C1 được giữ cùng phiên để tránh sai khác này.

## Kiểm thử và bằng chứng

Đã chạy sáu tệp `tests/promo1_*.test.mjs`, từng tệp với concurrency1 và lease test slot Mac, tổng 60 test qua. New regression `tests/promo1_school.test.mjs` qua cả plain `node --test` và preload. Với `PROMOA_BASE_REF` trỏ base cố định, cùng harness nạp shot JSON của base: 5 test fail/2 pass, bắt được timeline, roster, đường cổng, mật độ reveal và nhịp trống cũ. Đây là negative control cho dữ liệu base, không phải tuyên bố đã chạy toàn suite trên checkout base.

```text
TEST_SELECT_SCOPE base=29fbe2d4e78c3a54879fb65cdb84863e8d20cabe files=6 reason=film-spec-forbids-broad-selector-run
TEST_SELECT pass=60 fail=0 files=6 ms=943
TEST_SELECT_INFO base=29fbe2d4e78c3a54879fb65cdb84863e8d20cabe changed=17 selected=120/2181 full=no graph_ms=599 parsed=5979 reparsed=7
```

Header yêu cầu CLI selector `--run`, nhưng phần đặc tả phim đến sau cấm selector rộng 53 phút và chỉ cho promo1. Đã ưu tiên giới hạn cụ thể này: chạy official selector ở chế độ preview (timeout5.400s), rồi dùng `runTests`/`acquireSlot` của chính primer chạy sáu tệp promo, mỗi lần một tệp. **Không chạy CLI broad `--run`, không chạy full suite.** Preview cuối chọn120/2181tệp, `full=no`; log lưu cùng bằng chứng. Không có lỗi base/env trong tập đã chạy. Không có regression browser được chọn trong tập promo.

Kiểm tra bổ sung: ESM syntax tất cả JS/MJS thay đổi, `git diff --check`, main1.798dòng; clearance tất cả đường máy qua (cổng151mẫu, không va chạm/occlusion); settle thành công, clockErrors rỗng, không WebGL context loss; ffprobe và full decode master/v1/v2/v3; 43 PNG trường và 6 PNG C1 gốc2160×2880.

## Test oracles updated

- `tests/promo1_ffmpeg.test.mjs:105`: URL kỳ vọng trước là `...&aq=0&time=5.5...`, sau là `...&aq=0&dynres=off&time=5.5...`. Lý do: đặc tả PROMOA bắt buộc tắt dynamic resolution và core đã đáp ứng; chỉ thêm tham số đó, giữ mọi assertion khác.

## Incidental

Không có sửa census/registry/snapshot ngoài phạm vi do số lượng tệp.

## Thời gian và lệnh xuất lại master

Đo thật2160×2880 với `--samples --measure`, dùng `gpulock`. Mỗi cảnh chụp35PNG để đo (ảnh lớp36), tối thiểu30khung. Thời gian trung bình render+PNG của cổng/chào cờ/trống/bảng/hoa/ảnh lớp/sân cuối lần lượt **178,7 /174,3 /194,4 /232,3 /215,2 /172,3 /169,4 ms/khung**. Đây là chi phí capture offline, không phải benchmark FPS game. Master thực tế đầy đủ có169–228ms/khung. Dự trù một browser6–8phút cả boot/settle/encode, hai browser chia theo shot4–6phút trên tải host tương tự; còn phụ thuộc tài nguyên máy dùng chung.

Từ worktree này, với gói base đã kiểm chứng trong `E/dist`:

```sh
timeout 3600 node --import ./tests/net/register.mjs tools/promo/school/capture_school.mjs \
  --build E/dist --size 2160x2880 --crf 12 --out E/rebuild-master --version v1_master \
  --ffmpeg /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
timeout 900 node tools/promo/school/finish_school.mjs \
  --input E/rebuild-master --version v1_master \
  --ffmpeg /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg \
  --ffprobe /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffprobe
```

Để xuất cả C1 trong cùng phiên, thêm vào lệnh capture:

```sh
--continue-rise /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/cityB_rise_provisional.json
```

Để đo và xuất mẫu thay vì video, thêm `--samples --measure --out E/rebuild-samples`. Để chạy hai capture song song, chia `--only f01_cong_mo,f02_chao_co,f03_trong` và `--only f04_bang_tri_an,f05_tang_hoa,f06_anh_lop,f06b_san_hoang_hon` vào hai output khác nhau; không chia giữa shot. Chỉ capture offline dùng miễn gpulock của job, tối đa hai Chrome; đo vẫn dùng lease.

Lệnh đóng gói đã dùng, chỉ dry-run:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1800 node tools/deploy_pages.mjs \
  --project phocang --commit HEAD --dry-run --out E/dist
```

Không push/deploy/release, không Docker/production, không thay đổi main/product. Code và tài liệu được commit cục bộ trên nhánh job; hash sau commit lưu ở `jobs-out/PROMOA/COMMIT.txt`.

STATUS: GO
