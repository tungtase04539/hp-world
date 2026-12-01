# G3cF — một vòng sửa giao diện cẩu

Ngày 05–06/11/2026 (UTC). Baseline được giao: `rv/G3c`, `625aa737`; hộp cung cấp snapshot một commit `8ce235a` (`base`), không có ref `g3-base`. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md`, luật repo và `APPROACH_G3.md`; giữ dung sai ±0,02 tại §7.1. Code commit `567b6f1`. Không sửa các tệp nền/G3a, physics, props, Activities, Board API hoặc wiring game. Không cài gói, không push.

**PARTIAL.** F1–F7 đạt các kiểm tra chức năng. Bốn ảnh cuối dùng đúng cùng bộ byte của client; nhưng F8 **FAIL** khi xem ảnh: nhãn số góc vẫn phủ một phần silhouette container ở touchdown và portrait. Không coi `shots.json.pass=true` hoặc test rect xanh là chứng nhận “toàn bộ viền thùng nhìn thấy”. Giới hạn một phiên cho toàn lượt cũng không đạt: có một phiên chuẩn bị hết hạn trước khi chụp, một phiên chụp cuối; shared V2 còn tự gọi hai smoke Chromium của G9; lệnh kiểm thử độc lập cuối mở thêm một browser không chụp ảnh. Không mở vòng sửa/chụp tiếp.

## F1–F8: trước, sau, bằng chứng

| Mục | Trước | Sau trong bản bàn giao | Kết quả / ảnh cuối |
|---|---|---|---|
| F1 HIGH | Portrait: gauges 145 px, bottom 260 px che nhãn góc và predictor. | Gauges rộng 110 px ở góc phải, dưới dòng nhiệm vụ. Sân và dải nút nằm trong các hàng grid riêng. Bộ đặt nhãn đo DOMRect thật, tránh gauges và các nhãn khác. | PASS: `portrait-controls.png`; test rect ở sáu tình huống. |
| F2 | Bốn nhãn dài đè nhau, tràn đáy và nút; predictor phủ thùng đang nâng. | Bốn ngoặc có số 1–4, một dòng “Lệch góc lớn nhất”; mỗi góc còn aria-label chứa offset riêng. Clamp theo sân đã trừ dải điều khiển, dịch vị trí khi va nhau. Predictor tránh bbox chiếu độc lập của thùng. | PASS cho các cặp rect được yêu cầu: `rtg-day-mid-lift.png`, `sts-night-gust.png`, `portrait-controls.png`. Nhãn số vẫn che thùng ở hai ảnh: xem F8 FAIL. |
| F3 | Mọi scoring beat có thể bật “Chuẩn!”, kể cả sway trong travel; backlog có thể phát lại banner cũ. | Chỉ milestone khoá hoặc touchdown thật mới phát feedback, dùng timestamp mô phỏng của sự kiện; travel luôn ẩn banner. Touchdown được grade từ contact thật. | PASS: không banner ở `rtg-day-mid-lift.png` / `sts-night-gust.png`; banner tại `aligned-touchdown.png`. Test thêm reject, lock, travel, touchdown, hết hạn. |
| F4 | Finish bottom 234 px và hint bottom 240 px chồng nhau. | Hint là hàng grid riêng trong controls; finish là ô riêng, không còn absolute bottom. | PASS: `portrait-controls.png`; kiểm rect hint/finish và hit target ≥44 px. |
| F5 | Dấu chấm trong góc, gió, predictor, quality trên sân QA. | Dùng chung `formatCraneNumber`, `Intl.NumberFormat('vi-VN')`; predictor phân tách hai tọa độ bằng `;`. Stage dùng cùng formatter cho timer/quality. Không còn `toFixed` đi tới DOM trong mount/stage. | PASS: `899,6 cm`, `1,4 m/s`, `1,250` trong ảnh; test text ở cả sáu cấu hình. |
| F6 | Isolation cần ref hộp `g3-base`, kiểm diff toàn repo. | Kiểm năm entry/manifest không import crane; chín tệp G3a dùng SHA-256 cố định từ bytes baseline, actual tính từ filesystem. Không gọi git hoặc rev-parse. Export không `.git` vẫn chạy kiểm import và skip riêng hash gate. | PASS: `tests-final.log`, `isolation-no-git.log` (1 pass / 1 skip, exit 0). Không áp dụng cho ảnh. |
| F7 | Sloppy 0,828125; test cho phép ±0,03. | Thêm một lần chạy ray 0,25 từ 202 đến 3202 ms vào trace sloppy, tạo lần khoá good lệch 8,3413 cm; giữ 14 miss và touchdown mạnh. Kết quả **0,8125**; perfect **1,25**, average **1,00**. Cả ba kiểm ±0,02 qua replay riêng và G0 harness. | PASS: `sloppy-replay.json`, `tests-final.log`. Không sửa weights, tolerances, design hoặc scorer. |
| F8 | Ảnh G3c cũ trước sửa cuối và có overlap. | Chụp đủ bốn PNG cuối trong một phiên chụp; sourceBefore/sourceAfter bằng nhau. Rect HUD không chồng; kiểm mắt phát hiện nhãn góc che viền thùng ở touchdown/portrait. | **FAIL** về toàn bộ outline và giới hạn phiên toàn lượt. Chi tiết dưới đây. |

## Bốn ảnh cuối và giới hạn phép kiểm

Tất cả nằm trong `/work/evidence/g3cf/`, T1 trong stage G14 giả lập, renderer CPU SwiftShader. Ba ảnh PC 1280×720, portrait 390×844. Stage ghi nhãn rõ “chưa nối game”; không chứng minh tích hợp G14 thật hoặc hiệu năng GPU.

| Ảnh | Quan sát bằng mắt | Kết luận |
|---|---|---|
| `rtg-day-mid-lift.png` | Thùng đang nâng, khoá thật, chưa landed; predictor nằm dưới, không phủ thùng. Bốn số tách nhau và không phủ controls/gauges. Không “Chuẩn!”. | PASS các yêu cầu của ảnh này. |
| `aligned-touchdown.png` | State landed, offset 0,4 cm, đủ bốn ngoặc, predictor và controls rõ. Tuy nhiên các mảng nền của nhãn số phủ một phần thân/viền thùng nhỏ trong khung hình. | **FAIL** yêu cầu whole box + container outline không bị che. |
| `sts-night-gust.png` | Thùng 40 ft có hàng, đêm, gió giật 1,4 m/s; bốn số tách nhau, không chồng controls. Không predictor theo rank và không banner thành công khi travel. | PASS các yêu cầu của ảnh này. |
| `portrait-controls.png` | Gauges trên phải rộng 110 px; predictor nguyên dòng; hint và finish tách hàng; toàn bộ nút ≥44 px. Nhãn 1/3/4 còn phủ một phần thùng nguồn. | PASS F1/F4; **FAIL** nếu yêu cầu ảnh không còn nhãn phủ thùng. |

`layout-final.json` / `layout-final-capture.json` đo sáu cấu hình: bốn cấu hình ảnh cộng portrait mid-lift và portrait night. Test kiểm mọi cặp gauges / bốn nhãn / worst-offset / predictor / controls; containment của nhãn trong stage; hint/finish; predictor/thùng; cả thùng nằm trong stage. Test **không kiểm nhãn số/thùng**, nên không bắt lỗi outline. `visual-review.json` lưu phần giao bbox và kết luận kiểm mắt; bbox chỉ là biên bảo thủ, PNG là bằng chứng quyết định.

Phiên chuẩn bị không có ảnh: hai probe bị chậm khi thế giới và stage cùng giữ WebGL, rồi test rect đạt sau khi giải phóng renderer thế giới; owner hết hạn chờ trước capture (`preflight/shots.json`). Phiên chụp cuối boot default URL qua `/opt/box/game-shot.mjs`, lưu tier/GPU, entry, network từ đầu và asset-fetch, rồi chuyển trang thế giới sang blank để giải phóng renderer. Sau đó chụp bốn ảnh và đóng stage. `shots.json` có 0 pageerror / console error / denied request ở stage, launcher exit 0, source hashes không đổi. `worldReleasedForStage=true` nói rõ phạm vi này; không dùng assetFetch sau blank làm chứng cứ tải thế giới. Không dùng FPS/draw-call CPU làm kết luận hiệu năng.

## Kiểm thử, an toàn và phạm vi

Lệnh và log đều ở `/work/evidence/g3cf/`:

- `G3C_LAYOUT_OUT=/work/evidence/g3cf/layout-standalone.json node --test tests/v2/g3c_*.test.mjs`: **23/23**, 0 skip (`tests-standalone.log`), chạy độc lập không cần CDP/session file. Lượt gắn vào browser chuẩn bị cũng đạt 23/23 (`tests-final.log`). Giữ 19 ca gốc, tách isolation thành hai ca, thêm formatter, feedback và layout. Hai tệp test mount/props tự nạp loader Three có sẵn để chạy trực tiếp, không cần npm.
- Shared V2 trên revision cuối: **288 tests, 283 pass, 2 fail, 3 skip** (`v2-final.log`). Cả 23 G3c đạt, gồm layout trong phiên Chromium chụp cuối. Hai fail là migration 220 public/game: danh sách bảng kỳ vọng thiếu năm bảng v2 đã có trên snapshot; test/migration/server bytes không đổi. Ba skip là hai input G3a design và ref G3a dispatch không có. Một lượt V2 khởi động trước đó được ngắt để tránh test layout tự mở browser (`v2-interrupted.log`).
- Một lần gọi lại own suite dùng CDP URL sau khi browser đã đóng: 22 pass / 1 lỗi môi trường `ECONNREFUSED` (`tests-final-exact.log`). Không coi lượt này là regression hay lượt xanh; lượt độc lập sau đó xanh 23/23 ở `tests-standalone.log`.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: **2083 tests, 1975 pass, 5 fail, 102 skip, 1 TODO** (`root-final.log`), đúng số lượng và năm tên lỗi kế thừa đã ghi ở báo cáo G3c. Các lỗi: D5 i18n, E10 census input, E15 shader pin, X0aF parity fixture, J11 CSS scope. Đã đối chiếu bytes các input liên quan với `8ce235a` (`unchanged-shared-inputs.log`, exit 0). E10 chạy lại sau khi test mới đã được commit vẫn chỉ báo hai đường dẫn cũ `tests/gfx_street_data.test.mjs` / `tests/v2/g9_phone.test.mjs`, không có tệp G3c (`e10-after-commit.log`).
- Requires **18/18**, Provides **5/5**; waterbfs **5/5** (`requires.log`, `provides.log`, `waterbfs.log`, `water_debug.png`).
- Brand grep phần client thay đổi: **0 hit**, 0 stale (`brand-changed.json`). Toàn repo có 1 hit kế thừa ở `js/gfx/profile.js:4` (`brand.log`), tệp không đổi. Không thêm emoji trong diff.
- Secscan HARD: **NOT RUN** — không có executable/ruleset `secscan` trong repo, gói attach hoặc hộp. Rà diff không thấy thêm sink HTML, eval, credentials, dependency hoặc network vào client; đây không thay thế kết quả secscan của máy nhập patch.
- `git diff --check` đạt; `scope.json` ghi allowlist và hash các tệp giữ nguyên. Activities/Board API không nằm trong diff. Không sửa `.git*`, cấu hình, symlink, `CLAUDE.md`, `AGENTS.md`, `KNOWLEDGE.md`, dependency hoặc asset. Thông tin kỹ thuật mới được ghi tại báo cáo này vì allowlist không cho sửa KNOWLEDGE.

Đã dừng feature work sau khoảng 20 phút, trước trần 150 phút. Code đã commit; báo cáo được commit riêng sau kiểm tra. Không mở thêm vòng sửa. Phần còn lại để chủ dự án đánh giá là nhãn số nằm ngoài silhouette thùng ở touchdown/portrait, giới hạn phiên browser của lượt và gate secscan ngoài hộp.

STATUS: PARTIAL
