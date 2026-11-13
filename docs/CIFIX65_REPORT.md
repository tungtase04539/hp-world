# CIFIX65 — hồi quy nguồn UiText của atlas biển trường

Base ghim: `76674282cdc5cb96e17bb9e9eca7953d9c9a19ae`. Nhánh: `mac/CIFIX65`. Môi trường: macOS arm64, dependency cài sẵn; evidence tại `/Users/macstudio/hp-world-work/jobs-out/CIFIX65` (E). Không dùng ref noibo cục bộ.

## Nguyên nhân và bản sửa

TXP1 thêm `acceptsUi`/`memberOfUi` ở `tools/source_text_context.mjs:963`: chỉ các dạng cú pháp đã duyệt mới có bằng chứng UiText. Atlas cũ cất `uiSlice(...)` trong object do `layout.lines.map(...)` trả về, rồi vẽ `line.text`. Gate không chứng minh nguồn chữ qua object này. Nó báo cả sink `js/schools/signs.js:204:23` và lời gọi cục bộ `:220:15` của cùng luồng. Đây là lỗi tích hợp với hợp đồng TXP1 mục 2b, không phải kỳ vọng test sai.

`js/schools/signs.js:167`, `:174`, `:192`, `:195`, `:201`: giữ metadata và chữ thuần của layout để đo; chuyển `uiSlice(entry.text, offset, end)` vào vòng vẽ, gán một const rồi truyền thẳng cho `drawUiText`. Giữ offset, phép đo, font, scale, tọa độ, palette, budget và API. Không sửa gate, policy/baseline, content, asset hoặc ASSETS_SHA.

`tests/schools/cifix65_signs.test.mjs:16`, `:24`: hồi quy mới đọc source thật, yêu cầu không có finding tại sink/lời gọi cục bộ và release check không lỗi. Hai đối chứng thay đối số tại sink thật bằng literal và `uiPlain(entry.text)` vẫn phải bị từ chối. Câu lệnh đầu tự nạp register; mọi repo import là dynamic. Không đổi bất kỳ test cũ nào.

`KNOWLEDGE.md:1`: ghi nguyên nhân, hai vị trí của cùng luồng và cách giữ nguồn UiText trực tiếp tại chỗ vẽ.

## Kiểm thử

Mọi lệnh dài chạy qua `python3 E/deadline.py <giây> ...`; helper chỉ signal PID có ancestry thuộc phiên này và cwd trong worktree/E sau khi kiểm tra. Lệnh bên dưới được ghi từ gốc worktree.

| Lệnh | Trước sửa: đạt/hỏng/skip | Sau sửa: đạt/hỏng/skip | Evidence |
| --- | --- | --- | --- |
| `node --test --test-concurrency=1 tests/schools/sc04_signs.test.mjs` | 14/1/0, exit 1; đúng hai finding CI | 15/0/0, exit 0 | `before-sc04.tap`, `after-sc04.tap` |
| `node --test --test-concurrency=1 tests/schools/cifix65_signs.test.mjs` | 1/1/0, exit 1; assertion thật, không lỗi parse/import | 2/0/0, exit 0 | `base-red.tap`, `after-cifix65.tap` |
| `node --test --test-concurrency=1 tests/schools/sc04_signs.test.mjs tests/schools/cifix65_signs.test.mjs` | — | 17/0/0, exit 0 | `after-plain.tap` |
| Lệnh trên thêm `--import ./tests/net/register.mjs` trước `--test` | — | 17/0/0, exit 0 | `after-preload.tap` |

Test cũ giữ mọi kỳ vọng, kể cả chữ nguyên vẹn, dấu cách liền nhau, cả hai cỡ atlas, biên mực dấu tiếng Việt, font readiness, LRU và budget.

Kiểm thử khu vực: `node --test --test-concurrency=1 tests/schools/sc05_decor.test.mjs tests/schools/sc06_runtime.test.mjs tests/schools/sc07_integration.test.mjs tests/pages/txp1_ui_text.test.mjs tests/ui_text/txp1a_api.test.mjs tests/pages/nx17_text_context.test.mjs tests/pages/nx17f_text_context.test.mjs tests/pages/czp1_source_context.test.mjs` → 184/20/0, exit 1 (`area.tap`). Toàn bộ 20 lỗi nằm trong SC06. Chạy riêng `node --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs` tại worktree base ghim → 0/20/0, exit 1 (`base-sc06.tap`); cùng 20 ca và cùng nguyên nhân `ui_text_unregistered` trong decor, trước khi luồng vẽ được gọi. `base-sc06-comparison.json` đối chiếu tên ca. Phân loại base/inherited; không sửa SC06 ngoài phạm vi.

Probe Node `node E/paint-parity.mjs` so sánh module base thật với candidate trên 40 tên content và một fixture dấu cách liền nhau, bốn tier, hai kiểu metrics thường/dấu cao: 328 lượt. Mọi thao tác canvas, chữ, font, scale, tọa độ và stats khớp sâu; chữ ghép lại đúng nguyên bản. `paint-parity.json` lưu hash trace cho tám profile. Đây là kiểm chứng lệnh vẽ, không phải raster/GPU.

`node --check js/schools/signs.js`, `node --check tests/schools/cifix65_signs.test.mjs`, `git diff --check` → exit 0. Test SC04 cũ cũng kiểm source/brand/imports và không có raw canvas text sink.

## Selector và đối chứng base

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 76674282cdc5cb96e17bb9e9eca7953d9c9a19ae --json --no-cache` → exit 0, changed=4, selected=495/1660, full=false (`selection.json`). Không chạy full suite, không cần SELECTOR_FULL_SKIPPED.

Lượt bắt buộc: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 76674282cdc5cb96e17bb9e9eca7953d9c9a19ae --run --no-cache --test-timeout 120000`, bound 4800 giây → exit 1 sau khi hoàn tất cả 495 tệp; `regression.log`. Footer nguyên văn:

```text
TEST_SELECT pass=5933 fail=35 files=495 ms=3550133 skip=16
```

| Nhóm | Đạt | Hỏng | Skip có sẵn | Cancelled |
| --- | ---: | ---: | ---: | ---: |
| root/net | 550 | 7 | 2 | 0 |
| v2 | 2593 | 17 | 2 | 0 |
| pages | 176 | 6 | 0 | 0 |
| other | 658 | 0 | 8 | 0 |
| server | 1956 | 5 | 4 | 0 |
| Tổng | 5933 | 35 | 16 | 0 |

33 occurrence lỗi khớp nguyên nhân với base ghim; hai occurrence thuộc nhánh DOM G17bF đã xanh khi chạy riêng trên cả base và candidate. Không có lỗi mới chưa xử lý. `regression-summary.json` lưu tổng/nhóm/tệp hỏng; `regression-comparison.json` đối chiếu đủ 33 ca, chuẩn hóa riêng PID, đường dẫn evidence và timestamp. Hai test CIFIX65 mới cùng SC04 cũ xanh trong nhóm other chạy plain; không skip/cancelled trong các test này.

Các lệnh đối chứng sau chạy tại worktree detached ở đúng base ghim, với dependency cài sẵn; chỉ chạy tệp đã hỏng trong phạm vi lựa chọn:

| Lệnh `node --import ./tests/net/register.mjs --test --test-concurrency=1 <tệp>` | Base: đạt/hỏng/skip | Phân loại và bằng chứng |
| --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` (thêm `--test-timeout=120000`, bound ngoài 150 giây) | 0/3/0, thêm 1 file cancelled do bound; exit 124 | base/env: cả ba ca `ENOENT /proc`; `base-watchdog.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0, exit 1 | base/env: bốn ca cùng `prctl: symbol not found`; `base-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs` (thêm `--test-timeout=20000`) | 10/1/0, exit 1 | base/env: cùng lỗi `ENOENT /proc` của detached-child census; `base-i1e.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0, exit 1 | base/env: cùng yêu cầu Linux supervisor `/proc` + `prctl`; `base-nx07.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0, exit 1 | base/env: cùng startup wait 35 giây và Linux supervisor; `base-nx75.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8/0, exit 1 | base/env: cùng thiếu `/opt/box/game-shot.mjs` trước khi fixture khởi động; `base-nx76.tap` |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 96/0/0, exit 0 | Selector ban đầu hỏng nhánh 1280 px night; chạy lại riêng candidate cùng lệnh đạt 96/0/0, exit 0. Giữ kết quả thô, phân loại transient đã xanh khi chạy riêng; `base-g17bf.tap`, `recheck-g17bf.tap` |

Đối chứng pages dùng `node --test --test-concurrency=1 --test-timeout=120000 <tệp>`, bound ngoài 600 giây; tất cả exit 1:

| Tệp | Base: đạt/hỏng/skip | Phân loại và bằng chứng |
| --- | --- | --- |
| `tests/pages/build_pages.test.mjs` | 32/2/0 | base/inherited: release plan còn các refusal/đầu vào khác và stub đăng nhập chưa được tới; `base-build-pages.tap` |
| `tests/pages/glb_parts.test.mjs` | 9/1/0 | base/inherited: cùng release-plan all-clear assertion; `base-glb-parts.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1/3/0 | base/inherited: cùng ba assertion lifetime/barrier/interruption của fixture; `base-nx83.tap` |

Tên ca và nguyên nhân assertion đầu tiên của cả sáu lỗi pages khớp base; không nhận release-plan tổng thể là đã xanh.

Đối chứng server chạy tại `E/base/server` bằng `node --test --test-concurrency=1 --test-timeout=120000 <tệp>`, bound ngoài 180 giây; cả ba exit 1:

| Tệp | Base: đạt/hỏng/skip | Phân loại và bằng chứng |
| --- | --- | --- |
| `test/i1a_economy.test.js` | 6/1/0 | base/env: cùng thiếu `/work/i1a-restart-XXXXXX`; `base-server-i1a.tap` |
| `test/i1e_internal.test.js` | 6/1/0 | base/env: cùng thiếu `/proc/self/task/<pid>/children`; `base-server-i1e.tap` |
| `test/nx140_gateway_seq_fuzz.test.js` | 0/3/0 | base/inherited: cùng hai assertion canary và `child-rss-ceiling` ở resource-baseline; `base-server-nx140.tap` |

Không đổi assertion hoặc skip để xử lý các lỗi này. Watchdog/I1e đã phát verdict lỗi nhưng để lại child/handle trên Mac; chỉ dọn PID của phiên này sau khi kiểm ancestry về shell đã khởi chạy và cwd trong worktree/E. Audit từng PID: `process-audit.jsonl`, cùng log bound của đối chứng. Selector giữ các verdict hỏng đó. `base-comparison-progress.json` giữ các đối chiếu trung gian; đối chiếu cuối nằm trong `regression-comparison.json`.

Browser regression hiện hữu chạy headless theo lựa chọn, gồm `tests/e9_xq_labels.test.mjs`, `tests/v2/fixtures/nxjc/rendered.test.mjs` và G17bF. Không dùng kết quả DOM/font để tuyên bố perf hoặc chất lượng GPU.

## Phạm vi và giới hạn

- Không sửa test cũ; không có ngoại lệ đổi kỳ vọng.
- Không push, deploy, cài dependency hoặc fetch mạng; không dùng child agent.
- Không có Incidental edit.
- Gate riêng và hồi quy mới là Node-only; các test trình duyệt hiện hữu do selector chọn đã chạy headless theo host rules. Không đưa ra tuyên bố nghiệm thu GPU.

STATUS: GO
