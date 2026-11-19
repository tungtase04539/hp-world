# PROMOA2 — quay lại ba cảnh trường

Ngày 19/11/2026, nhánh `mac/PROMOA2`, base cố định `18a48c2b144a56279a6c2ad97c7a9c1044802d62`.

Đã thay đúng ba cảnh trong `PROMO_SHARED/schoolA_master.mp4` và sidecar JSON lúc **14:04:39 +07**. Master **2160×2880, 60 fps, H.264 CRF12, yuv420p, 1.200 frame / 20,000 giây**, giải mã toàn bộ thành công. Bản cũ ở `schoolA_master.prev.mp4`. **600 frame của bốn cảnh đã duyệt trùng hash ảnh giải mã**, C1 giữ nguyên SHA-256; không quay lại sân cuối hoặc xuất lại C1.

Stills được bàn giao trước master, lúc **14:01:20 +07**: `PROMO_SHARED/stills_A2/` có **19 PNG gốc** (6 cổng, 6 bảng, 7 ảnh lớp gồm flash), ba contact sheet và ba sidecar. Đã ghi cả mốc STILLS và `PROMOA2 COMPLETE` trong `PROMOA_NOTE.txt`. Các bản xem nhỏ, master, bằng chứng và báo cáo nằm trong `jobs-out/PROMOA2/`; không commit hình/video/E/dist.

## Ba cảnh đã sửa

- **Ảnh lớp, 900–1049:** máy cao 1,5 m so với sàn nhóm, cách nhóm khoảng 5 m, tiến nhẹ; hai hàng so le sát nhau, áo dài ở giữa cạnh áo khoác và đồng phục. Nhóm rộng khoảng 80–90% khung. Chọn nắng vàng phía đông lúc 07:36–07:39 để chiếu vào mặt, exposure capture ×1,3. Khung riêng cho capture nâng artwork canvas hiện có 1,4 m, đưa headline lên phần ba trên. Sáu nhãn hàng trước hiện dần sau frame60, dưới mặt, không đè nhau/phông. Flash và khởi phát vỗ tay 12 người tại frame90 cục bộ, tức frame990 toàn đoạn.
- **Bảng, 600–749:** máy sát, chúc xuống, giữ khung gần tĩnh suốt 2,5 giây; nền là tường vàng và cây, không còn biển đỏ. Sáu lời tri ân đã được API fixture chấp nhận được vẽ thành hai cột/ba hàng bằng UiText, font Be Vietnam Pro tiếng Việt. Tay dùng IK thật của game, có phấn, chân đứng yên; nhãn ở dưới thân để không che lời nhắn. Áo khoác sọc của người xem ở mép tiền cảnh.
- **Cổng, 0–299:** giữ đường máy liên tục và khe cổng, hạ phần cuối; thêm 15 người chào ở hai bên lối vào. Lối máy thoáng; lúc kết thúc có 17 silhouette cao ít nhất 12% khung và 11 nhãn đọc được. Giới hạn nâng nhãn để tránh các cụm chữ kéo dài lên trời.

## Các vòng kiểm tra

- **V1 nội bộ 810×1080:** đã sửa bố cục/ánh sáng; phát hiện phông còn thấp, nét chữ bảng chật và nhãn che lời nhắn.
- **V2:** soi mẫu native rồi kiểm độc lập cấu hình cuối ở 810×1080; nâng phông, đưa áo dài ra trước, bố trí lại sáu lời nhắn và nhãn; thay vẫy toàn thân bằng động tác với tay. Không gửi thêm phiên bản để chủ sở hữu lựa chọn.
- **V3:** master cuối; bản xem nhỏ là Lanczos trực tiếp từ master. Cả ba bản xem nhỏ H.264 CRF16 đều 810×1080, 60 fps, 1.200 frame, giải mã đủ 20 giây.

Giới hạn: động tác với phấn không sinh nét chữ mới; lời nhắn đã có sẵn. Các rig vẫn dùng khuôn mặt/hoạt ảnh game. Hai phiên độc lập render frame149 ảnh lớp không trùng pixel (PSNR38,699 dB), nên chỉ chia theo nguyên cảnh, không ghép range giữa cảnh. Không thấy T-pose, trượt chân hoặc xuyên cổng trong các mẫu đã soi; kiểm mẫu không phải kiểm thủ công từng pixel của cả đoạn. Các cảnh đã duyệt và giờ vàng sân cuối giữ nguyên.

## Kiểm chứng

Quay trên **packaged dist của base**, không quay source tree. Dry-run đóng gói 4.608 tệp/1.369 MB rồi trả exit2 vì Wrangler được thay bằng `/usr/bin/false`; không truy cập tài khoản/deploy. Metal Apple M5 Ultra, TIER3, MSAA4x, canvas2160×2880, weather clear, HUD ẩn, `aq=0&dynres=off`. Mỗi sidecar ghi tier/GPU/canvas. Ba clip mới: 0 page errors, 0 clock errors, không context loss. Clearance qua 151/76/76 mẫu, không violation/occlusion; đã soi PNG native và contact cuối.

```text
TEST_SELECT pass=65 fail=0 files=7 scope=promo1-one-file-at-a-time
TEST_SELECT_INFO base=18a48c2b144a56279a6c2ad97c7a9c1044802d62 changed=12 selected=124/2182 full=no
```

Chạy bảy tệp `tests/promo1_*.test.mjs` từng tệp bằng `runTests`/test-slot của primer, timeout5.400s. Regression mới `promo1_school_reshoot.test.mjs` qua cả plain Node và preload; nạp cùng scene/props/shot JSON từ base bằng `PROMOA2_BASE_REF` cho **4 fail / 1 pass**, bắt máy ảnh lớp, nhịp flash, khung bảng và người chào gần cổng. Không có lỗi base/env trong tập đã chạy.

Header yêu cầu CLI selector `--run`, nhưng đặc tả phim phía sau cấm selector rộng 53 phút và chỉ cho promo1. Theo giới hạn cụ thể đó, đã chạy selector chính thức ở chế độ preview với base ghim và chạy API `runTests` trong phạm vi trên; **không chạy CLI broad `--run`, không chạy full suite**. Log preview và từng lần TEST_SELECT nằm trong `logs/`. Kiểm ESM bằng `node --input-type=module --check`, `git diff --check`; `js/main.js` vẫn 1.798 dòng. Không sửa oracle/census có sẵn; không có Incidental.

## Xuất lại

Đo có `gpulock`, native2160×2880, lần lượt 35/35/36 frame: **cổng172,7 ms; bảng173,3 ms; ảnh lớp189,4 ms/frame**, gồm render và PNG, không phải FPS game. Dự trù 3–5 phút cho ba clip với hai Chrome trên tải máy tương tự, thêm khoảng 1–2 phút remux/giải mã/so hash.

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1800 node tools/deploy_pages.mjs \
  --project phocang --commit 18a48c2b144a56279a6c2ad97c7a9c1044802d62 --dry-run --out E/dist
timeout 1800 node --import ./tests/net/register.mjs tools/promo/school/capture_school.mjs \
  --build E/dist --size 2160x2880 --crf 12 --only f01_cong_mo,f04_bang_tri_an,f06_anh_lop \
  --out E/rebuild --version v3 --ffmpeg /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
timeout 1800 node tools/promo/school/replace_school.mjs \
  --source /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/schoolA_master.prev.mp4 \
  --input E/rebuild --out E/owner/schoolA_rebuild_2160x2880.mp4
```

Thêm `--samples --measure` để đo/mẫu; chia `--only` theo nguyên cảnh vào hai thư mục nếu chạy hai Chrome. Công cụ replacement chỉ stream-copy, xác nhận 600 frame giữ lại trùng pixel và từ chối thay master dùng chung nếu nguồn đã đổi. Đã commit code/tài liệu bằng tiếng Việt trên nhánh job; hash ghi riêng trong `jobs-out/PROMOA2/COMMIT.txt`. Không push/deploy/release, không Docker/production, không sửa product JS/CSS.

STATUS: GO
