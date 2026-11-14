# CIFIX87 — kết thúc ngoại lệ TXP2b sau RG4c

Base ghim: `d3938abbd8f1a2721742797207cbaa3f402c197b`. Nhánh: `mac/CIFIX87`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX87`.

## Nguyên nhân gốc và quyết định sửa oracle

Đúng lệnh CI `node --test --test-concurrency=1 tests/pages/txp2b_rewrites.test.mjs` trên base sạch hiện tại đạt **13 đạt / 1 hỏng / 0 skip**, exit 1 (`E/base_txp2b.tap`). Lỗi duy nhất trùng tư liệu CI: meta-test TXP2bFUFU tại dòng 101 đòi ba diagnostic nhưng classifier trả không diagnostic, `0 !== 3`.

RG4c chủ đích chuyển `drawEffectWord`/`wordTexture` từ chuỗi thô sang UiText. `culprit.diff` xác nhận cả ba site cũ đã được viết lại, còn meta-test TXP2bFUFU và ngoại lệ tạm chưa được kết thúc. Đây là kỳ vọng test đã hết hiệu lực; khôi phục ba refusal trong runtime sẽ trái hợp đồng đã duyệt.

Bằng chứng yêu cầu, đọc qua MAC_ATTACH tại `CIFIX87-in/orig_spec.md`:

- TASK 2, dòng 34: “take UiText only (string ⇒ TypeError from ui_text)”; dùng `drawUiText(ctx, t, 0, 0, Infinity)` và `drawUiText(ctx, t, 0, 0, W-70*scale)`.
- TASK 6(a), dòng 39: “⇒ 0 source-context errors inside drawEffectWord/wordTexture”. A3, dòng 54, yêu cầu “the 3 rows gone; 0 ADDED errors”.
- Báo cáo tiền nhiệm `docs/TXP2bFUFU_REPORT.md:49` ghi rõ: “Remove the temporary allow-list and its temporary regression expectations when RG4c merges”.

Vì vậy sửa test theo ngoại lệ bước 3 của CIFIX87 và quyết định orchestrator 14/11: chấm dứt ngoại lệ đã được phê duyệt, bắt mọi diagnostic trở lại. Không sửa runtime để tái tạo lỗi mà RG4c đã loại bỏ.

## Test oracles updated

Chỉ một tệp test cũ đổi: `tests/pages/txp2b_rewrites.test.mjs`. Không xóa/skip test, không nới ngưỡng hoặc bỏ kiểm tra tính năng khác; vẫn đủ 14 ca.

| Vị trí trước → sau | Trước → sau | Căn cứ và vì sao đúng |
| --- | --- | --- |
| `:45–67` → helper bị gỡ; `:75` → `:54` | Census lọc ba `Unresolved binding word` được hoãn rồi so `[]` → so toàn bộ diagnostic texture với `[]` | TASK 6(a)/A3 và TXP2bFUFU:49 yêu cầu ba site đã sạch và ngoại lệ kết thúc. Chính sách từ chối được siết lại. |
| `:78–134`, riêng `:101` → `:57–110`, riêng `:76` | Meta-test bắt buộc 3 diagnostic/cho phép ba site cũ → bắt buộc 0 diagnostic/đòi từ chối mọi finding | TASK 2/6(a): 3 → 0 là thay đổi có chủ đích. Giữ kiểm cả hai callback thật, lỗi mới trong/ngoài hai hàm, diagnostic trùng/đổi lý do/đổi cột và dịch vị trí; các vòng kiểm âm nay chạy trên finding được tiêm thực sự thay vì mảng rỗng. |
| `:145` → `:122` | Release assertion riêng textures lọc ngoại lệ → toàn bộ `checkContent(...).errors` phải bằng `[]` | Cùng quyết định trên. Mọi lỗi content khác và mọi tệp khác vẫn phải sạch như trước. |

## Thay đổi và regression mới

- `tests/pages/txp2b_rewrites.test.mjs:51`: hai oracle census/release nghiêm ngặt; meta-test sau RG4c tại dòng 57.
- `tests/pages/cifix87_rg4c_oracles.test.mjs:1`: register là statement đầu, import repo động. Chạy nguyên hai callback oracle với classifier và release checker thật; ca UiText hiện tại phải sạch, các ca tái nhập slip, slip + forwarder, banner và cả ba site sau dịch dòng/cột phải bị từ chối. Fixture chỉ nằm trong bộ nhớ.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy fixture: phải khôi phục cả binding `word`, phép đo/cache và sink; đổi riêng call site tạo lỗi unbound hoặc làm mất cạnh forwarder.
- Báo cáo này; bản sao `E/CIFIX87_REPORT.md` có cùng nội dung.

Regression mới chạy trước khi sửa test cũ, trên nguyên byte base ghim: **1 đạt / 4 hỏng / 0 skip**, exit 1; bốn ca hỏng đều là `Missing expected exception` vì ngoại lệ cũ vẫn cho phép các sink thô (`E/base_regression_red.tap`). Không phải lỗi load/export/syntax. Sau sửa, regression mới và CIFIX82 đều xanh ở plain Node lẫn preload: **8/0/0** mỗi lượt.

`E/regression_fixture_initial.tap` là lượt thăm dò fixture ban đầu chưa khôi phục binding đầy đủ; không dùng nó làm bằng chứng fails-on-base. Bằng chứng đỏ chính thức ở trên được ghi sau khi fixture đã tạo đúng các diagnostic `Unresolved binding word`.

## Lệnh kiểm thử và kết quả

Mọi lệnh chạy từ worktree trừ đối chứng ghi rõ `E/base-repo`; dùng `TMPDIR=E/tmp`, `timeout --signal=TERM --kill-after=5s`. Bộ ba là **đạt/hỏng/skip**. Không chạy full suite.

| Lệnh sau `node` | Timeout | Trước → sau / kết quả | Exit | Log trong E |
| --- | ---: | --- | ---: | --- |
| `--test --test-concurrency=1 tests/pages/txp2b_rewrites.test.mjs` | 1800 s | 13/1/0 → 14/0/0 | 1 → 0 | `base_txp2b.tap`, `target_plain.tap` |
| `--test --test-concurrency=1 tests/pages/cifix87_rg4c_oracles.test.mjs` trước sửa oracle | 180 s | 1/4/0, fails-on-base | 1 | `base_regression_red.tap` |
| `--test --test-concurrency=1 tests/pages/cifix87_rg4c_oracles.test.mjs tests/pages/cifix82_txp2b_glyphs.test.mjs` | 180 s | 8/0/0 | 0 | `regressions_plain.tap` |
| Cùng hai regression, thêm `--import ./tests/net/register.mjs` | 180 s | 8/0/0 | 0 | `regressions_preload.tap` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rg4c_effect_word.test.mjs tests/j13aF_fx.test.mjs` trên base | 900 s | 18/0/0 | 0 | `base_area.tap` |
| Cùng nhóm RG4c/FX, thêm `tests/pages/txp2b_rewrites.test.mjs` trên candidate | 1800 s | 32/0/0 | 0 | `area_preload.tap` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs` sau `git add` | 180 s | 90/0/0 | 0 | `staged_checks.tap` |
| `--check tests/pages/txp2b_rewrites.test.mjs` và `--check tests/pages/cifix87_rg4c_oracles.test.mjs` | 30 s mỗi lệnh | đạt | 0 | Kiểm cú pháp trực tiếp |
| `git diff --check` | ngắn | đạt | 0 | Kiểm diff trực tiếp |

Nhóm RG4c giữ nguyên các assertion: không có refusal ở effect-word sites/chess-fx; log 216 trường hợp vẽ có SHA-256 đã ghim `2569f71855c09d81f20aafa3eeb6d3048f8634c7a9d25982030742297fdf4d4c`; API từ chối chuỗi thô, giữ lời VI/EN ở tier 0/3, nội dung NFC và kiểm brand JSON. Đây là đối chiếu lệnh vẽ Node, không phải phép đo pixel/GPU mới.

## Selector và đối chiếu base/env

Lệnh chọn và chạy bắt buộc (timeout **6000 s**, trên 90 phút, bao gồm thời gian chờ slot):

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX87/tmp timeout --signal=TERM --kill-after=5s 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d3938abbd8f1a2721742797207cbaa3f402c197b --json
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX87/tmp timeout --signal=TERM --kill-after=5s 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d3938abbd8f1a2721742797207cbaa3f402c197b --run
```

Selector chính chọn **61/1796 tệp, full=no**; nhận slot sau 2 ms, chạy 60 tệp sau quarantine Darwin, exit 1. Dòng nguyên văn (`E/test_select_run.log`):

```text
TEST_SELECT pass=838 fail=15 files=60 ms=550114 skip=15
```

`skip=15` của reporter gồm 14 skip và 1 todo có sẵn. Cả 14 ca TXP2b và 5 ca CIFIX87 đều đạt trong selector. Sau khi thêm báo cáo, `--json` cùng base/timeout chọn 62/1796, full=no, chỉ thêm `tests/v2/nx48_asset_manifest.test.mjs` (`E/final_selection.json`, `selection_comparison.json`). Tệp bổ sung chạy bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs`, timeout 300 s: **54/0/0**, exit 0 (`E/supplemental_nx48.tap`). Phủ đủ mọi tệp được chọn cuối; không tự tạo một dòng TEST_SELECT tổng gộp.

**15/15 lỗi có cùng test name và diagnostic trên bản base riêng** tại `E/base-repo`, detached đúng SHA ghim, `git status --short` rỗng. Clone local/shared, chỉ nối dependency sẵn có; không fetch/install. `E/base-env-comparison.json` và `base-env-diagnostic-diff.txt` xác nhận không có diagnostic mới. So sánh chỉ chuẩn hóa prefix repo, timestamp ISO, PID fixture, thời gian lease `wait_ms`/`held_ms` và frame nội bộ Node do thứ tự runner; giữ nguyên frame repo, mã lỗi, actual/expected và operator của assertion.

| Phân loại | Tệp | Số lỗi trùng base | Diagnostic |
| --- | --- | ---: | --- |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python không có symbol `prctl` trên Darwin. |
| base/env | `tests/v2/nx07_migration_scope.test.mjs` | 2 | Supervisor yêu cầu Linux `/proc` và `PR_SET_CHILD_SUBREAPER`. |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Cùng điều kiện supervisor Linux/startup hold không được tạo. |
| base/env | `tests/v2/i1e_activation.test.mjs` | 1 | `ENOENT: scandir '/proc'`. |
| base/inherited | `tests/pages/build_pages.test.mjs` | 2 | Cùng danh sách refusal HEAD và stub dry-run exit 1 thay vì 2. |
| base/env | `tests/tools/tsport_test_select.test.mjs` | 2 | Fixture đòi `job=-` trong khi job thật là CIFIX87; slot lồng trả null trong ngữ cảnh selector. |

Các lệnh đối chứng dưới đây chạy từ `E/base-repo`; chỉ các tệp selector chọn. I1e/pages/tsport giữ `HPW_TEST_SEM_HELD=1` như selector:

| Lệnh sau `node` | Timeout | Đạt/hỏng/skip | Exit | Log trong E |
| --- | ---: | --- | ---: | --- |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 300 s | 5/10/0 | 1 | `base_core_failures.tap` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` | 300 s | 10/1/0 | 1 | `base_i1e.tap` |
| `--test --test-concurrency=1 tests/pages/build_pages.test.mjs` | 900 s | 32/2/0 | 1 | `base_pages.tap` |
| `--test --test-concurrency=1 tests/tools/tsport_test_select.test.mjs` | 300 s | 14/2/0 | 1 | `base_tsport.tap` |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo selector; CI laptop chạy lại trên Linux. E9 real-font atlas được selector chạy trong Chromium headless và đạt; không dùng nó làm tuyên bố GPU/perf mới. Test deploy-policy chỉ dùng `stub_wrangler`/dry-run, không gọi Wrangler thật hoặc triển khai.

I1e để lại hai fixture chờ do lỗi `/proc` ở mỗi cây. Trước từng SIGTERM thủ công đến đúng bốn PID do phiên này tạo, đã xác minh identity/start time, chuỗi cha/con tới shell của lệnh test (shell lượt selector đã exec thành timeout), cwd trong worktree/E. Gửi con trước cha, từng PID riêng; cả bốn đã thoát. Chứng cứ: `E/selector_processes.json`, `selector_processes_later.json`, `selector-owned-cleanup.json`, `base_i1e_processes.json`, `base-i1e-owned-cleanup.json`. Không signal tiến trình của job khác, theo tên hoặc port.

## Phạm vi và Incidental

Chỉ bốn tệp nêu trên đổi. Incidental: không có. `E/unchanged-runtime.json` chứng minh 14 tệp runtime/content/gate/test vùng liên quan trùng byte base ghim, gồm textures/chess-fx, bảng effect_words, manifest, ui_text và ba tool được bảo vệ. Không đổi asset/ASSETS_SHA hoặc tools/ai; không install, network fetch, push, deploy/release, restart server hay child agent.

STATUS: GO
