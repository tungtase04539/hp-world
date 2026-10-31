# J1 — Màu chữ HUD PC trong cửa sổ nhỏ

Ngày kiểm: 2026-10-31. Môi trường: hộp Linux, Chromium CPU/SwiftShader, asset lite; chỉ kiểm chức năng và hình ảnh.

## Phạm vi và bản gốc

- `css/lean-hud.css`: khai báo màu UI3 tại các pill PC, clock, wallet, hướng dẫn và các nút/nền liên quan. Chỉ đổi `color` và chú thích; giữ nguyên hình học, font, media query và các rule cảm ứng.
- `tests/lean_hud_contrast.test.mjs`: phân tích CSS tĩnh, kiểm màu độc lập media, resolve token ngày/đêm và WCAG >=4.5:1.
- `KNOWLEDGE.md`: ghi quy tắc màu HUD PC cửa sổ nhỏ trong cùng commit.
- `docs/J1_REPORT.md`: báo cáo này.

Base được giao: `tonghop 3df64070`. Lịch sử Git trong hộp chỉ có snapshot `ead465acdf60d85d36600871fae06b408de6ba02` (`base`); không có object `3df64070`. Đối chiếu dùng checkout nguyên trạng của snapshot tại `/work/j1-base`, ảnh gốc từ `git archive HEAD`, sau đó dựng detached worktree cùng commit để các test dùng Git có metadata đúng. Không tạo ref giả. Thông tin gốc: `/work/evidence/j1/base.json`.

## Kiểm thử trước/sau

- Regression mới: bản gốc trượt 5/5 do thiếu màu; sau sửa đạt 5/5. Bằng chứng: `logs/regression-before-git.log` (detached worktree nguyên trạng), `logs/regression-after.log`; lượt archive đầu cũng được giữ ở `logs/regression-before.log`.
- Lệnh nhóm HUD được yêu cầu: trước 42 đạt / 6 trượt / 1 bỏ qua (gồm 5 lỗi J1 mong đợi); sau 47 đạt / 1 trượt / 1 bỏ qua. Lỗi có sẵn: `landmark labels yield to cached HUD rectangles without reading DOM during projection` trong `tests/lean_hud_pc_tablet.test.mjs:113`, `ERR_MODULE_NOT_FOUND` cho `three` khi nhập `js/landmarks.js` không qua loader. Test layout cũ bỏ qua do chưa có `LEAN_PC_SNAPSHOT` của bộ QA Windows. Bằng chứng cả hai bản: `targeted.json`, `logs/targeted-{before,after}.log`. Test `landmark labels` đạt khi dùng loader sẵn có trong lệnh toàn repo.
- Hai skip toàn repo có sẵn trên base: layout cần `LEAN_PC_SNAPSHOT`; `W7D-14 audit/facade_fp.json: cột mono (0/1/2) ở cuối obs và open` thiếu `audit/facade_fp.json` trong snapshot. Hình học J1 được đo độc lập bằng ma trận Chromium thật.
- Kiểm byte CSS sau khi bỏ chú thích và khai báo `color`: toàn bộ phần còn lại giống base. Hash các tệp bảo vệ, gồm `game-ui.css`, token UI3 và JS, không đổi: `css-only-audit.json`.
- Lệnh toàn repo: base detached worktree 742 test, 725 đạt / 15 trượt / 2 bỏ qua; sau sửa 747 test, 730 đạt / 15 trượt / 2 bỏ qua. Cùng đúng 15 tên lỗi và nguyên nhân trước/sau, không có lỗi mới: `failure-comparison.json`, `full-before-git.json`, `logs/full-before-git.log`, `logs/full-after.log`. Lượt archive ban đầu (`logs/full-before.log`) có thêm hai lỗi do thiếu metadata Git; lượt worktree đã loại trừ hai lỗi công cụ đó. Ma trận computed style ngày/đêm của 10 cấu hình đã đạt, gồm PC fine, PC none và cảm ứng thật. Sáu lượt `game-shot` trước/sau đều đạt: 0 pageerror, 0 request JS/GLB cùng origin hỏng, 0 GLB lỗi ở lần tải cuối; `game-shots-summary.json`.

Các đường dẫn bằng chứng tương đối trong báo cáo thuộc `/work/evidence/j1/`.

## Lệnh chấp nhận

```sh
node --test tests/lean_hud_contrast.test.mjs tests/lean_hud.test.mjs tests/lean_hud_layout.test.mjs \
  tests/lean_hud_pc_tablet.test.mjs tests/hud_pc.test.mjs tests/hud.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

Chi tiết 15 lỗi của lệnh toàn repo (không sửa ngoài phạm vi J1); từng tên và stack được giữ trong log trước/sau:

| Test | Lý do quan sát được |
| --- | --- |
| `act_compact.test.mjs`: activities retain actual state counts and every authored coach key | Thiếu Git object `74050a34`. |
| `audio_review.test.mjs`: Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | Fixture DOM thiếu `dots.append`. |
| `en_polish.test.mjs`: phone contact, call and quest labels have EN paths | Assertion chuỗi `Active tasks · your progress`. |
| `ld_invite.test.mjs`: front door pictures and OG art match approved provenance | Đường dẫn được test trích thành `assets/brand/ui3-out/hero-` không tồn tại. |
| `ld_invite.test.mjs`: invitation uses the site mode and preserves legal, age, identity and boot hooks | Regex `PUBLIC_SOLO` cũ không khớp. |
| `ld_invite.test.mjs`: first page code transfer delta stays under 10 KiB and art references have provenance | Thiếu Git object `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481`. |
| `ld_queue_frontage.test.mjs` | Thiếu package máy chủ `ws`. |
| `ld_queue_server.test.mjs` | Thiếu package máy chủ `ws`. |
| `npc_talk_runtime.test.mjs`: dialogue adds a social line, keeps original story lines, language and completion action | Fixture DOM thiếu `dots.append`. |
| `preship_fixset.test.mjs`: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | Thiếu `@electric-sql/pglite`. |
| `preship_fixset.test.mjs`: rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | Hộp không có `powershell.exe`, exit status là `null`. |
| `preship_fixset.test.mjs`: rollback executes recovery in order when cleanup fails (all production calls stubbed) | Cùng thiếu `powershell.exe`. |
| `tour_overlay_policy.test.mjs`: save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Test ghim đường dẫn Chrome Windows. |
| `ui3_brand.test.mjs` | Thiếu package máy chủ `sharp`. |
| `wave7_atlas.test.mjs` | Stub canvas không trả `getImageData().data`. |

## Ảnh và cách kiểm

Các lệnh chạy tuần tự, `--path /index.html?quality=lite` mặc định, thêm `--shots 1 --frames 0 --settle-s 20`; không dùng các số thời gian của SwiftShader để kết luận hiệu năng:

```sh
node /opt/box/game-shot.mjs --root <base-hoặc-repo> --out /work/evidence/j1/<before-hoặc-after> --name j1-day-800 --w 800 --h 600 --time 10 --shots 1 --frames 0 --settle-s 20
node /opt/box/game-shot.mjs --root <base-hoặc-repo> --out /work/evidence/j1/<before-hoặc-after> --name j1-day-1280 --w 1280 --h 720 --time 10 --shots 1 --frames 0 --settle-s 20
node /opt/box/game-shot.mjs --root <base-hoặc-repo> --out /work/evidence/j1/<before-hoặc-after> --name j1-night-800 --w 800 --h 600 --time 21 --shots 1 --frames 0 --settle-s 20
```

| Ảnh | Trước | Sau |
| --- | --- | --- |
| PC ngày 800×600 | `before/j1-day-800/01.png` | `after/j1-day-800/01.png` |
| PC ngày 1280×720 | `before/j1-day-1280/01.png` | `after/j1-day-1280/01.png` |
| PC đêm 800×600 | `before/j1-night-800/01.png` | `after/j1-night-800/01.png` |

Mỗi thư mục còn có `title.png` và `summary.json`; tiêu chí vào game dựa trên `01.png` và trạng thái runtime, không lấy ảnh tiêu đề làm bằng chứng đã chơi. `browser-check.mjs` dùng game thật, đo màu/nền hiệu dụng và rect/font/padding/border; chỉ thay `lean-hud.css` tại vị trí cascade gốc trên cùng DOM. Khi so pixel, hàng đợi RAF của game được giữ ngắn để cố định thế giới, vẫn cho trình duyệt paint và CSS transition hoàn tất. Không dựng HUD giả, không đổi viewport hoặc font giữa hai ảnh trong một cặp.

## Màu và pixel đã xác nhận

Chromium đã xác nhận PC fine ở 800×600, 1280×500, 1280×720; PC none 1280×720; cảm ứng 390×844, tất cả trong hai theme. `#clock` có nền riêng transparent; phép đo đi lên `#hud-top` để lấy nền pill thực. `.lean-guide-copy` đi lên `#hud-objective`. Ngày: chữ `#2A1B17` trên `#FFF8EE`, 15,71:1; đêm: `#F2F6FA` trên `#13263A`, 14,16:1. Khoảng cách giữ `--teal`, 4,81:1 ngày và 8,52:1 đêm.

Ở PC fine 800×600, 1280×500 và PC none 1280×720, chữ kem cũ `#FFF3DB` có tương phản ngày chỉ 1,04:1. Ban đêm màu kem cũ vốn đạt 13,98:1; chuyển sang token đêm tăng lên 14,16:1 và đổi sắc chữ/icon kế thừa màu. Vì vậy diff pixel đêm ở vùng top/objective khoảng 5–6%, vượt 1% nhưng được giải thích bằng đúng thay đổi màu này (max delta kênh màu 31), không có dịch chuyển hình học. PC fine 1280×720 vốn dùng đúng token nên tất cả vùng HUD đối chiếu có diff 0% trong cả hai theme.

Chromium `156.0.8078.73` cần `--blink-settings=primaryPointerType=1` để mô phỏng `pointer:none` thật. Cờ `0` trong đề bài làm cả ba query fine/coarse/none đều false; CDP `setEmulatedMedia(pointer:none)` riêng lẻ cũng không đổi kết quả. `pointer-probe.json` kiểm cả `matchMedia` và màu của một rule CSS `@media(pointer:none)` độc lập. Lượt đầu dùng `0` bị assertion bắt, được giữ ở `browser-attempt-0.json` và `logs/browser-attempt-0.log`; lượt tiếp dùng `1`, `maxTouchPoints=0`, CDP tắt phát touch từ mouse. Không ghi đè `matchMedia` hay sửa media query của game để giả kết quả.

## Bảng tương phản Chromium (trước → sau, :1)

| Kích thước / pointer | Theme | `#clock` | `#hud-objective .lean-guide-copy` |
| --- | --- | --- | --- |
| 800×600 / fine | day | 1.04 → 15.71 | 1.04 → 15.71 |
| 800×600 / fine | night | 13.98 → 14.16 | 13.98 → 14.16 |
| 1280×500 / fine | day | 1.04 → 15.71 | 1.04 → 15.71 |
| 1280×500 / fine | night | 13.98 → 14.16 | 13.98 → 14.16 |
| 1280×720 / fine | day | 15.71 → 15.71 | 15.71 → 15.71 |
| 1280×720 / fine | night | 14.16 → 14.16 | 14.16 → 14.16 |
| 1280×720 / none | day | 1.04 → 15.71 | 1.04 → 15.71 |
| 1280×720 / none | night | 13.98 → 14.16 | 13.98 → 14.16 |
| 390×844 / coarse | day | 15.71 → 15.71 | 15.71 → 15.71 |
| 390×844 / coarse | night | 14.16 → 14.16 | 14.16 → 14.16 |

Dữ liệu thô: `browser-check.json`, `contrast-table.json`, `pixel-diff.json` và `computed/<tên-cấu-hình>/sample.json`. Cả 10 cặp giữ nguyên rect, display, visibility, font, padding, border width và border radius của 11 selector HUD được đo.

## Diff pixel đêm và cảm ứng

Tỷ lệ đếm mọi pixel có ít nhất một kênh màu khác (ngưỡng delta = 0), trên cùng DOM và khung game.

| Cấu hình | Top | Objective | Minimap | Toàn khung cảm ứng |
| --- | --- | --- | --- | --- |
| pc-fine-800x600-night | 5.148% | 6.106% | 0.000% | — |
| pc-fine-1280x500-night | 5.148% | 5.801% | 0.010% | — |
| pc-fine-1280x720-night | 0.000% | 0.000% | 0.000% | — |
| pc-none-1280x720-night | 5.148% | 5.801% | 0.000% | — |
| phone-390x844-day | 0.000% | 0.000% | 0.000% | 0.000% |
| phone-390x844-night | 0.000% | 0.000% | 0.000% | 0.000% |

Cảm ứng dùng `hasTouch:true`, `isMobile:true`, DPR 1, native `pointer:coarse`, `maxTouchPoints=1`. Sau khi vào game, công cụ bấm thật nút “Vẫn chơi màn hình dọc” (`rotateDismiss`) và xác nhận `rotateHint` đã ẩn trước mỗi ảnh. Ảnh cảm ứng hợp lệ hiển thị thế giới/HUD và giống hệt trước/sau (0% cả khung). Lượt đầu bị màn xoay điện thoại che đã bị loại; giữ để truy vết ở `browser-attempt-1.json` và `phone-rotate-gate/`, không dùng làm bằng chứng HUD.

## Danh sách cặp ảnh computed style

Mỗi thư mục dưới đây chứa `before.png`, `after.png` và `sample.json`:

- `computed/pc-fine-800x600-day/`
- `computed/pc-fine-800x600-night/`
- `computed/pc-fine-1280x500-day/`
- `computed/pc-fine-1280x500-night/`
- `computed/pc-fine-1280x720-day/`
- `computed/pc-fine-1280x720-night/`
- `computed/pc-none-1280x720-day/`
- `computed/pc-none-1280x720-night/`
- `computed/phone-390x844-day/`
- `computed/phone-390x844-night/`

Các lượt game thật có 0 pageerror, 0 console error, 0 HTTP error; GLB ở lần tải cuối không lỗi. Những request `ERR_ABORTED` riêng lẻ được giữ trong JSON, kiểm lại trạng thái cuối bằng `__hp.assetFetchLog`, theo cùng cách của game-shot. Không đo hiệu năng.

## Phạm vi Git

`git diff --stat 3df64070` không thực hiện được vì object không được mang vào hộp; lỗi gốc được lưu ở `logs/diff-requested-base.log`. Đối chiếu snapshot thực `git diff --stat ead465acdf60d85d36600871fae06b408de6ba02` chỉ có bốn tệp được phép ở đầu báo cáo; `scope.json` và `logs/diff-stat.log` lưu kiểm chứng. Không thay JS sản phẩm, token, media block PC lớn, asset hay tệp cấu hình bị cấm.

Bằng chứng dưới `/work/evidence/j1/`, khoảng 17.3 MB trước nén (dưới 50 MB); manifest chứa kích thước và SHA-256. Không push hoặc deploy.

STATUS: GO
