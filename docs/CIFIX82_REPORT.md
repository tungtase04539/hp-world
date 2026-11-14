# CIFIX82 — kiểm tra hồi quy TXP2b

Base ghim: `2e6d367af19ee48d01a52abe4758492ed0f072f9`. Nhánh: `mac/CIFIX82`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX82`.

## Kết quả trên base hiện tại

**Đã xanh trên `2e6d367af19ee48d01a52abe4758492ed0f072f9`.** Trước mọi chỉnh sửa, đúng lệnh CI `node --test --test-concurrency=1 tests/pages/txp2b_rewrites.test.mjs` đạt **14 đạt / 0 hỏng / 0 skip**, exit 0. Log: `E/base-txp2b.tap`. Giữ nguyên toàn bộ runtime, JSON và test đích theo bước 1 của đặc tả CIFIX82.

Đã đọc `CLAUDE.md`, các mục KNOWLEDGE liên quan, toàn bộ orig_spec/failures/ids/culprit_log qua MAC_ATTACH, các hunk runtime/test trong culprit.diff và hai báo cáo TXP2bFU/FUFU hiện tại. Không dùng ref noibo cục bộ.

## Nguyên nhân và bản sửa đã có

- Log CI đính kèm ở merge thủ phạm `1820a68ca76ebcc83b66f92a714d7eb6b00a551d` ghi **9 đạt / 2 hỏng / 0 skip**. TXP2b chuyển chữ Việt sang content/UiText nhưng vẫn đưa `GLYPHS[opts.piece]` vào `strokeText`/`fillText`, gây bốn diagnostic computed-member, gồm hai diagnostic ở caller faceAtlas. Ba diagnostic `word` khác thuộc drawEffectWord/wordTexture, được giao riêng cho RG4c.
- Merge TXP2bFU `6243080a40a1af9eca0794075b1a1525cc97cb9c` đã chứa commit `e48948fd36c0093c541862fbb20cc2289c00a6d8`: đăng ký 14 glyph Han trong JSON và dùng `contentText(T, [opts.piece, 'han'])` + `drawUiText` ở cả stroke/fill (`js/act3d/textures.js:49`). Vietnamese names và glyph output giữ nguyên.
- Lỗi alias trong CI là regex test đòi `this.setAgeGroup`, trong khi runtime dùng `api.setAgeGroup` (`js/net/session.js:396`); lifecycle wrapper gọi method không gắn receiver. TXP2bFU đã thay regex bằng kiểm hành vi chuyển đúng argument và return value đến canonical API (`tests/pages/txp2b_rewrites.test.mjs:148`); runtime alias không cần sửa. Đối chứng trích nguyên assertion regex cũ từ Git xác nhận nó từ chối cả source thủ phạm lẫn source base; hai alias có cùng body.
- Merge TXP2bFUFU `17172e7b6` đã chứa commit `5754c489172d788c444c07c48768fa7b27636e57`: hai assertion texture chỉ hoãn đúng ba site RG4c bằng AST/call pattern (`tests/pages/txp2b_rewrites.test.mjs:45`), tiêu thụ từng diagnostic một lần, vẫn bắt mọi lỗi mới. Base ghim chứa cả hai merge này. Bằng chứng ancestry/alias và hash 13 tệp nguyên trạng: `E/scope-and-history.json`.

## Thay đổi CIFIX82

- Thêm `tests/pages/cifix82_txp2b_glyphs.test.mjs:1`: tự nạp register ở statement đầu; import repo động. Chạy nguyên callback census và release hiện có qua đầu vào cô lập; dùng checkContent/releaseText/classifier thật. Một ca chấp nhận nguồn hiện tại, hai ca tái nhập riêng stroke/fill glyph thô và yêu cầu cả hai assertion cũ từ chối. Không bắt buộc giữ helper hoãn sau khi RG4c loại nó cùng các call site.
- Thêm bài học CIFIX82 vào `KNOWLEDGE.md:1`; thêm báo cáo này.
- Không sửa test cũ; không thay kỳ vọng, skip, ngưỡng hoặc allowance. Không cần ngoại lệ bước 3. Incidental: không có.

## Regression và đối chứng đỏ

Mọi lệnh Node dưới đây có `TMPDIR=E/tmp`, chạy dưới `timeout -k 10s`; không chạy full suite.

| Lệnh | Timeout | Đạt/hỏng/skip | Exit | Log trong E |
| --- | ---: | --- | ---: | --- |
| `node --test --test-concurrency=1 tests/pages/txp2b_rewrites.test.mjs` trước chỉnh sửa | 1800 s | 14/0/0 | 0 | `base-txp2b.tap` |
| `node --test --test-concurrency=1 tests/pages/cifix82_txp2b_glyphs.test.mjs` | 180 s | 3/0/0 | 0 | `new-regression-plain.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix82_txp2b_glyphs.test.mjs` | 180 s | 3/0/0 | 0 | `new-regression-preload.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/txp2b_rewrites.test.mjs tests/pages/cifix82_txp2b_glyphs.test.mjs` | 1800 s | 17/0/0 | 0 | `target-preload.tap` |

Cùng ca chấp nhận nguồn được chạy trong fixture riêng dưới E với nguyên byte `js/act3d/textures.js` từ merge `1820a68`; tools và callback oracle dùng base ghim hiện tại. Lệnh `node --test --test-concurrency=1 --test-name-pattern='CIFIX82 current texture release and census accept' tests/pages/cifix82_txp2b_glyphs.test.mjs`, timeout 180 s. Kết quả **0 đạt / 1 hỏng / 0 skip**, exit 1, đúng assertion liệt kê bốn computed-member tại 50:20, 51:18, 155:105, 155:105 (`E/historical-regression-red.tap`, `historical-regression.json`). Không lỗi loader/export, không skip. Đây là đối chứng nguồn lịch sử, không phải chạy toàn cây thủ phạm.

Yêu cầu regression đỏ trên base dispatch không tái hiện vì lỗi đã được sửa trước job; không gọi đối chứng lịch sử là fails-on-base `2e6d367`. Test đích và runtime hiện tại giữ nguyên đúng quy tắc “đã xanh ⇒ không đụng”.

## Selector và đối chiếu base/env

Lệnh chọn: `TMPDIR=E/tmp timeout -k 10s 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2e6d367af19ee48d01a52abe4758492ed0f072f9 --json` (`E/selection.json`, `selection.stderr`).

Lệnh chạy: `TMPDIR=E/tmp timeout -k 10s 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2e6d367af19ee48d01a52abe4758492ed0f072f9 --run` (`E/test-select-run.log`). Chọn 59/1776 tệp, full=no; nhận slot sau 764130 ms. Không chạy full suite.

Selector exit 1; thực chạy 58 tệp sau quarantine Darwin. Dòng nguyên văn:

```text
TEST_SELECT pass=834 fail=18 files=58 ms=638658 skip=15
```

Cả ba ca CIFIX82 đều đạt trong selector. **16 lỗi có cùng test name và diagnostic trên base riêng**; so sánh chỉ chuẩn hóa prefix repo, timestamp, PID và giá trị thời gian lease (`E/base-env-comparison.json`).

Chạy lại `--json` với cùng base/timeout sau thay đổi cuối vẫn chọn đúng 59 tệp, full=no, không thêm/bớt tệp so với lượt đã chạy (`E/final-selection.json`). Sau `git add`, chạy lại E10 bằng lệnh preload/timeout 180 s ở trên: 2/1/0, vẫn chỉ diagnostic nqoc_build đã có trên base; tệp mới đã tracked không thêm finding (`E/staged-e10.tap`).

| Phân loại | Tệp | Số lỗi | Điều kiện trùng base |
| --- | --- | ---: | --- |
| base/env | `tests/e10_hermetic_census.test.mjs` | 1 | `tests/nqo/nqoc_build.test.mjs: box default path` chưa khai báo env gate |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Darwin thiếu symbol `prctl` |
| base/env | `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor đòi Linux `/proc` và `prctl` |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Cùng Linux supervisor refusal và startup hold assertion |
| base/env | `tests/v2/i1e_activation.test.mjs` | 1 | `ENOENT: scandir '/proc'` |
| base/env | `tests/pages/build_pages.test.mjs` | 2 | Cùng release refusals ở HEAD và stub dry-run exit 1 thay vì 2 |
| base/env | `tests/tools/tsport_test_select.test.mjs` | 2 | Cùng job identity CIFIX82 và inherited slot context |

Hai fail event còn lại thuộc **một subtest NX265 `GPU mismatch` bị timeout spawnSync 20000 ms và parent test bị tính fail theo**. Chạy riêng nguyên tệp `tests/qa/nx265_d13_evidence.test.mjs` trên base và candidate đều **64/0/0**, exit 0. Không gọi hai event này là lỗi tái hiện giống base: đây là timeout chỉ quan sát ở lượt selector, nguyên nhân chưa xác định. Test, fs_probe và d13_report đều trùng byte base; không đổi timeout nội bộ, assertion hoặc mã NX265 (`E/nx265-recheck.json`, `base-nx265.tap`, `candidate-nx265-recheck.tap`). Giới hạn này được giữ nguyên trong kết luận GO cho deliverable CIFIX82; không có lỗi từ test đích hoặc ba ca mới.

Bản đối chiếu là clone local/shared riêng tại `E/base-repo`, checkout detached đúng base ghim, chỉ symlink hai dependency directory đã có (`server/node_modules`, `tools/qa/node_modules`); không cài hoặc fetch. `git status --short` ở base rỗng. Các lệnh đối chiếu có `TMPDIR=E/tmp HPW_TEST_SEM_HELD=1` để giữ cùng ngữ cảnh selector; chỉ chạy các tệp được selector chọn:

| Lệnh sau `node` | Timeout | Đạt/hỏng/skip | Exit | Log trong E |
| --- | ---: | --- | ---: | --- |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 300 s | 5/10/0 | 1 | `base-core.tap` |
| `--test --test-concurrency=1 tests/tools/tsport_test_select.test.mjs` | 300 s | 14/2/0 | 1 | `base-tsport.tap` |
| `--test --test-concurrency=1 tests/pages/build_pages.test.mjs` | 900 s | 32/2/0 | 1 | `base-pages.tap` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` | 180 s | 2/1/0 | 1 | `base-e10.tap` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` | 300 s | 10/1/0 | 1 | `base-i1e.tap` |
| `--test --test-concurrency=1 tests/qa/nx265_d13_evidence.test.mjs` trên base | 300 s | 64/0/0 | 0 | `base-nx265.tap` |
| `--test --test-concurrency=1 tests/qa/nx265_d13_evidence.test.mjs` trên candidate | 300 s | 64/0/0 | 0 | `candidate-nx265-recheck.tap` |

E9 real-font atlas đã đạt trong Chromium headless theo selector. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env của selector; laptop CI chạy lại trên Linux.

Test deploy-policy được selector chọn chỉ dùng `stub_wrangler`/dry-run, không gọi Wrangler thật hoặc triển khai.

I1e trên Mac hỏng ở `scandir '/proc'` và để lại fixture chờ vô hạn. Phần dọn thủ công gửi SIGTERM đến đúng bốn PID fixture thuộc phiên này (hai ở selector, hai ở bản base); ngay trước từng signal đã kiểm live ancestry về shell do job mở, cwd trong worktree/E, và FD trỏ log fixture riêng của job. Không signal process theo tên, port hoặc SHA. Bằng chứng: `E/selector-process-ownership.json`, `selector-owned-processes.json`, `selector-i1e-owned-cleanup.json`, `base-i1e-owned-processes.json`, `base-i1e-owned-cleanup.json`.

## Scope cuối

Plain/preload, `node --check tests/pages/cifix82_txp2b_glyphs.test.mjs` và `git diff --check` đạt. Chỉ ba tệp CIFIX82 nêu trên thay đổi; 13 tệp runtime/content/test/gate được hash trong `scope-and-history.json` trùng byte base. Không đổi asset/ASSETS_SHA, tools/ai hoặc gate tools; không network fetch/install, push, deploy/release, restart server hay child agent.

STATUS: GO
