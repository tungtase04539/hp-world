# A18 — Nhãn thế giới trong Be Vietnam Pro

## Thiết kế

`js/world_labels.js` tạo một canvas 1024×1024 duy nhất. `ShelfPacker` xếp các ô có đệm 4 px; mỗi sprite giữ UV con và dùng cùng `CanvasTexture`, vì vậy landmark, NPC và bảng phụ không tạo texture riêng. Atlas chờ `document.fonts.load('600 32px "Be Vietnam Pro"', ...)`, tự đăng ký các subset 600 self-hosted nếu trang chưa nạp `fonts.css`, và cảnh báo một lần rồi dùng `system-ui` nếu font không sẵn.

Mỗi ô vẽ chữ `600` bằng canvas `fillText` trên pill bo tròn. Màu nền, chữ và hairline lấy `--glass-solid`, `--ink`, `--line`; bóng mềm dùng sắc độ phù hợp ngày/đêm. Khi đổi ngôn ngữ, cùng `(text, size)` lấy lại ô cũ nên không vẽ lại; khi theme đổi, atlas vẽ đè vào đúng các ô đang dùng trước khi đánh dấu texture dirty. `?labels=0` vẫn đặt `visible = false` cho mọi sprite `userData.worldLabel`.

## Đếm texture

Trước A18, `world.makeTextSprite` cấp một `CanvasTexture` cho mỗi sprite label. Sau A18, mọi sprite trỏ tới `world.labelAtlas.texture`; `world.labelAtlas.stats().textureCount` là 1 và các callsite cũ không thể dispose texture dùng chung. Probe atlas bằng Chromium ghi `textureCount: 1`, `fontLoaded: true`, và font `600 32px "Be Vietnam Pro"` trong `/work/evidence/a18/atlas-preview-stats.json`.

## Ảnh và crop đối chiếu

Nguồn camera là `/work/attach/A18-in/ref/world_shots.mjs`. Tôi đã chạy `/opt/box/game-shot.mjs` với `quality=lite`, TIER 1, `--font-check`, 640×360 và time 10; world SwiftShader vẫn chưa trả `window.__hp` sau hơn 8 phút nên lượt được dừng, không dùng ảnh giả làm nghiệm thu. Nhật ký giới hạn ở `/work/evidence/a18/chromium-smoke-timeout.txt`. Vì vậy chưa có bộ screenshot gameplay TIER 1/3 dưới đây:

- `t1_day__proc_lm_rap78`, `t1_day__proc_lm_lechan`, `t1_day__proc_lm_ubnd`;
- `t1_night__proc_lm_rap78`, `t1_night__proc_lm_lechan`, `t1_night__proc_lm_ubnd`;
- cùng sáu tên `t3_day__*` và `t3_night__*`;
- crop diacritics `Lê Chân`, `Nhà hát`, `Ủy ban` và ảnh ghép trước/sau, reference/sau ở `/work/evidence/quality/`.

Ảnh atlas kiểm tra trực tiếp với font thật là `a18-atlas-day.png`, `a18-atlas-night.png` và montage `a18-reference-atlas-side-by-side.png` trong `/work/evidence/quality/`; chúng xác nhận đúng dấu ở `Lê Chân`, `Nhà hát`, `Ủy ban`, pill token ngày/đêm, hairline và bóng. Ảnh trước A18 là reference read-only trong `/work/attach/A18-in/ref/`; reference cho thấy chữ Segoe đậm có viền tối và không có pill. Tự phê bình: atlas preview chưa chứng minh vị trí label, occlusion hay độ sắc 1×/3× trong cảnh thật; atlas 1024² cũng đặt giới hạn cho tên dài. Cần chạy lại game-shot trên hộp/host có thời gian dựng world đủ dài trước khi nhận nghiệm thu hình ảnh.

## Kiểm thử

| Lệnh | Kết quả |
| --- | --- |
| `node --test tests/a18_labels.test.mjs` | Đạt 2/2 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 1.160 đạt, 8 lỗi base, 6 skip; log `/work/evidence/a18/full-tests.log` |
| Chromium `game-shot.mjs` TIER 1/3, ngày/đêm, `--font-check` | TIER 1 smoke timeout ở world build SwiftShader; chưa chấp nhận screenshot gameplay |

`git diff --stat noibo` được chạy riêng; nếu ref không có trong hộp, log lỗi Git được lưu trong `/work/evidence/a18/diff-noibo.log` và stat đối chiếu dùng commit `f2871a9` (base thực tế).

STATUS: NO-GO: thiếu screenshot gameplay TIER 1/3 do world build SwiftShader vượt thời gian hộp; atlas/test code đã đạt, cần chạy lại game-shot để đóng nghiệm thu hình ảnh
