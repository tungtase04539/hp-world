# CIFIX66 — sửa hồi quy font trang QA NQ20

Base ghim: `aa7e817f2f3a2a21d94ce0c738a5242e65ad9e10`.
Nhánh: `mac/CIFIX66`. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX66` (E).
Môi trường: macOS arm64, Node 24.22.2; dùng dependency được cấp sẵn.
Mọi diff và đối chứng dùng SHA ghim, không dùng ref noibo cục bộ.

## Nguyên nhân và bản sửa

Đúng lệnh CI trên base tái hiện **2 đạt / 1 hỏng / 0 skip** tại
`tests/ui3_fonts.test.mjs:56`: `tools/qa/nq/nq20_wall_view.html` chứa
`@font-face` ngoài chủ sở hữu duy nhất `css/ui3/fonts.css`.
Attachment `culprit.diff:1087–1092` xác nhận merge NQ20 `ee52bbc` thêm
sáu face đó. Hợp đồng C-FONTS trong KNOWLEDGE và kỳ vọng test cũ vẫn đúng.

- `tools/qa/nq/nq20_wall_view.html:6`: thay sáu face nội tuyến bằng một link
  `/css/ui3/fonts.css`. Dùng lại Be Vietnam Pro với đủ Vietnamese/Latin Extended/Latin,
  `font-display: swap` và URL `?v=2` đã kiểm provenance; không đổi byte asset.
- `tools/qa/nq/nq20_wall_shot.mjs:11`: phục vụ `.css` bằng `text/css`.
  Đối chứng chỉ sửa HTML làm regression mới đỏ vì server trả `application/octet-stream`
  (`E/html-only-regression.tap`), chứng minh cần sửa server cùng trang.
- `tests/nq/cifix66_fonts.test.mjs:9`: regression HTTP dùng chính server QA,
  kiểm link CSS, MIME, byte stylesheet và chín WOFF2 của weight 400/500/600,
  revision và byte file tương ứng. Chỉ biên Playwright/GPU được giả lập;
  dừng chủ ý trước WebGL/screenshot, không phải bằng chứng GPU hoặc glyph.
- `KNOWLEDGE.md:1`: ghi chủ sở hữu font và bẫy MIME của server QA.

Giữ ý định `orig_spec.md` TASK 5: font tự host và chờ
`document.fonts.load`/`document.fonts.ready` trước dựng tường. Script module của trang,
`fontOk`, layout và mã tường giữ nguyên byte (`E/source-review.json`).
Không sửa, xoá, skip, nới ngưỡng hay đổi kỳ vọng bất kỳ test cũ nào.

## Kiểm thử trực tiếp và regression đỏ trên base

Các lệnh dưới chạy từ gốc worktree, bọc `gtimeout --foreground` (90 s cho
regression mới; 300 s cho các test cũ). Số liệu là đạt/hỏng/skip.

| Lệnh | Trước | Sau | Log trong E |
| --- | --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ui3_fonts.test.mjs` | 2/1/0, exit 1 | 3/0/0, exit 0 | `base-ui3.tap`, `final-ui3.tap` |
| `node --test --test-concurrency=1 tests/nq/nq20_wall.test.mjs` | 28/0/0, exit 0 | 28/0/0, exit 0 | `base-nq20.tap`, `final-nq20-plain.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq20_wall.test.mjs` | không chạy trước | 28/0/0, exit 0 | `final-nq20-register.tap` |
| `node --test tests/nq/cifix66_fonts.test.mjs` | 0/1/0, exit 1 | 1/0/0, exit 0 | `base-regression-final-plain.tap`, `final-regression-plain.tap` |
| `node --import ./tests/net/register.mjs --test tests/nq/cifix66_fonts.test.mjs` | 0/1/0, exit 1 | 1/0/0, exit 0 | `base-regression-final-register.tap`, `final-regression-register.tap` |
| `node --test --test-concurrency=1 tests/nq/nq00_contract.test.mjs tests/nq/nq07_board.test.mjs` | không chạy trước | 56/0/0, exit 0 | `final-nq00-nq07.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` | selector: 3/0/0 | sau đưa file mới vào index: 3/0/0, exit 0 | `selector.log`, `final-census.tap` |

Regression mới ban đầu đỏ khi toàn bộ production còn đúng base ghim.
Kiểm lại **đúng byte test cuối** trên checkout detached `E/base` của SHA ghim:
plain/preload đều 0/1/0 với `NQ20 must load the single shared font owner`,
actual `[]`, expected `['/css/ui3/fonts.css']`.
`E/base-regression-proof.json` xác nhận hash test bằng nhau và production diff rỗng.
File mới tự nạp `../net/register.mjs` ở câu lệnh đầu, import module repo động.
Các test NQ20 đã xanh trên base giữ nguyên byte.

## Bộ chọn regression và lỗi base/env

Preflight và lượt chạy bắt buộc (outer deadline lần lượt 300 s và 3600 s):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aa7e817f2f3a2a21d94ce0c738a5242e65ad9e10 --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aa7e817f2f3a2a21d94ce0c738a5242e65ad9e10 --run --no-cache --test-timeout 180000
```

Chọn **57/1673 tệp, full=false**, chạy đủ 57 tệp; không chạy full suite.
UI3 và regression mới đều đạt trong selector. Footer nguyên văn, exit 1:

```text
TEST_SELECT pass=786 fail=18 files=57 ms=652149 skip=10
```

| Tệp hỏng kế thừa | Số hỏng | Nguyên nhân / log đối chứng base trong E |
| --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | thiếu `/proc`; `base-root-env.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python/macOS thiếu `prctl`; `base-root-env.log` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | timeout lease GPU dùng chung, trước Chromium; `base-native-env.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 | thiếu `/proc`; `base-v2-env.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | supervisor yêu cầu Linux; `base-v2-env.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | startup hold / supervisor Linux; `base-v2-env.log` |
| `tests/pages/build_pages.test.mjs` | 2 | các từ chối source-context đã có trên HEAD ghim; `base-pages-env.log` |

Các lệnh đối chứng trên `E/base` (bọc `E/run.py` với deadline 300/600/600/1200 s):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/fix2fu_watchdog.test.mjs tests/nx86_mackit_negative_fixture.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 tests/v2/fixtures/nxjc/rendered.test.mjs
node --test --test-timeout=180000 tests/pages/build_pages.test.mjs tests/pages/rel2_release_blockers.test.mjs
```

Kết quả đối chứng tương ứng: **2/7/0, 13/7/0, 0/2/0, 50/2/0**, tất cả exit 1.
`E/base-comparison.json` đối chiếu từng tên test và toàn bộ thông báo lỗi,
code/actual/expected/operator: **18 khớp, 0 chưa xác minh**. Chỉ chuẩn hoá đường
checkout, bỏ thời gian và Node stack frames; giữ Python traceback và dữ liệu assertion.
Phân loại cả 18 là **base/env** theo quy tắc Mac của job, không quy thành lỗi bản vá.
10 skip là các guard có sẵn; không thêm skip.

Test browser được chọn đã chạy theo luồng headless/gpulock như mã hiện có;
candidate và base cùng lỗi `GPU lock timeout ... (3 slots busy)` trước launch.
Không thu hồi khóa của job khác, không dùng renderer phần mềm hoặc đưa ra nhận định GPU.
Hai test Pages chỉ chạy fixture/dry-run, không phát hành.

## Tự duyệt và an toàn host

`E/run.py` đặt scratch của test trong E, giới hạn thời gian và ghi `commands.jsonl`.
Preload thu hồi fixture chỉ xử lý timer/child còn sót sau lỗi `/proc`; giữ nguyên lỗi
và assertion. Mọi signal của helper đều kiểm lại ancestry và cwd trong worktree/E,
ghi `fixture-cleanup.jsonl`. Lượt đầu có cảnh báo callback sau khi fixture kết thúc;
đã hoàn thiện thu hồi callback và kiểm lại FIX2FU/NX86: **2/7/0**, khớp base.
Log selector gốc được giữ nguyên.

Kiểm scope đúng 5 tệp kể trên; `git diff --check` đạt. Không sửa asset/ASSETS_SHA,
js/content runtime, tools/ai, công cụ kiểm văn bản hoặc test cũ.
Không push, deploy, release, restart server dùng chung, cài gói, lấy dữ liệu ngoài,
đọc credential/auth home hay dùng child agent. Test HTTP dùng cổng ephemeral loopback.
Hai bản báo cáo `docs/CIFIX66_REPORT.md` và `E/CIFIX66_REPORT.md` có cùng nội dung.
Incidental: không có.

STATUS: GO
