# XB6FFU — theo sau XB6F, 06/11/2026

Đối chứng bất biến được cấp trong hộp: `e01f3b1aaef31d763b0daa65fb6b0581348f20d7` (`base`, snapshot noibo sau XB6F). Hộp ban đầu chỉ có một commit, không có object noibo/XB6 trước merge. Giữ nguyên lịch sử squashed XB6F; không tách H1..H4 hoặc đổi pin shader `tools/qa/gfx/xb6_base_sha.json` đã được re-archive trên noibo tại a9b65b1f.

## Thay đổi đã kiểm theo mục

1. Phượng: đỉnh bloom `.8` cho coverage `.70` đỏ, `.25` xanh non; `flush` và `turn` được chặn theo phần còn lại. Near/depth/impostor dùng cùng aSeason. Ramp `veg.flower_phuong.light` đổi `#E2452C` → cam đỏ `#E65C3E`, luma linear `.2483`. Hoa rụng đã có trong hệ litter hiện tại. Không thay lịch nở hoa.
2. Ảnh xa: harness đặt camera gần ngang cao hơn điểm ngắm 12 m, khoảng cách 3D đúng 300 m; giữ riêng góc cao hơn 70 m. Cần xem ảnh thực trước khi kết luận thấy tán mục tiêu.
3. Nhựa ướt: riêng asphalt T3, `wetAlbedoMul=.88`, `wetSpecular=.08`, `puddleContrast=.9`, mask noise `.46–.70` (cũ `.54–.78`). Giữ rãnh và loại vạch; các lớp khác dùng mask mặc định. `surface_data.js` chỉ sinh bằng `node tools/gfx/xb6_data.mjs`.
4. Identity: chụp base/candidate tắt cờ trên cùng Chromium, shared asset root và manifest SHA-256 từng GLB thực phục vụ. Harness hỗ trợ hai view yêu cầu và route revert riêng road/grass/tree_season nếu còn lệch. So sánh này xác minh thay đổi FFU so snapshot được cấp; không thay thế cặp gốc trước XB6 đang thiếu.
5. Cỏ: vertex colour linear từ lawn `ground.grass.typ #58743A` ở gốc tới `light #7A9452` vàng xanh ở ngọn, material trắng để không nhân màu hai lần. Giữ hình học hai quad/4 tam giác, sampler, density, fade và cỏ khô theo mùa.
6. Hai hàng bàng `01-15` (tổng 1.074) / `12-15` (1.039) giữ nguyên theo quyết định owner/Claude Design. Đây là dữ liệu thiết kế đã được chấp thuận, không coi là yêu cầu sửa hoặc chờ duyệt.

## Kiểm ban đầu và bằng chứng

- Canopy: hồi quy mới trượt trên XB6F trước sửa; sau sửa 10/10 test cây + generator + shader identity đạt, gồm 10/06, 12/01 và chuyển tiếp 365 ngày × ba jitter.
- Wet: 8/8 surface/water/generator/shader identity đạt.
- Grass: 8/8 grass/paving/generator/shader identity đạt. `grass-colours.json` xác minh màu thực trong BufferAttribute và material trắng.
- `/opt/box/game-shot.mjs --name xb6ffu-initial --path '/index.html?quality=lite&aq=0&timefreeze=1' --shots 1 --w 640 --h 360 --settle-s 8 --time 10 --hud off`: đạt, vào game T1, 0 pageerror / console error / JS-GLB request lỗi. Bằng chứng `/work/evidence/shots/xb6ffu-initial/`.
- Waterbfs base/candidate 5/5, output khớp byte; brand grep base/candidate khớp byte.

Toàn bộ log, manifest, raw RGBA gzip và ảnh đặt `/work/evidence/xb6ffu/`. `/work/evidence/xb6ffu/PROGRESS.md` ghi dần kết quả. Full gate sẽ chạy sau khi đóng Chromium để kiểm j13b_ai và textfilter p99 trong điều kiện không tranh CPU với game.

## Giới hạn môi trường

Không có `/dev/dri`: Chromium 156 dùng SwiftShader, chỉ kiểm chức năng/hình ảnh. Không có ảnh GPU thật 1280×720; ảnh hộp giữ 480×270 identity / 640×360 review. Không suy FPS/thời gian khung/draw-call từ hộp. Có 92 GLB lite (302,549,236 bytes), không GLB full; T3 dùng lite twins từ cùng asset root có ghi fallback. Không có node_modules gốc/server; không cài gói. Không chạy launcher Windows/GPU `tools/diag.mjs`/`tools/tour.mjs` trong hộp theo chỉ dẫn; lấy `__hp.diag()` trong harness, không nhận đã chạy hai tool đó.

STATUS: HOÀN TẤT PHẦN DỮ LIỆU/TEST — identity flag-off 24/24 khớp byte (identity-sync/final.json). Còn mở (xem jobs/XB6FFU-FOLLOWUP.md): ảnh GPU thật cho phượng/nhựa ướt/cỏ, ảnh 300 m có cây, full gate (j13b_ai, textfilter p99).
