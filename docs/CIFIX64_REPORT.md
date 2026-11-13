# CIFIX64 — hồi quy fixture SC06 sau SC04FU

Base ghim: `76674282cdc5cb96e17bb9e9eca7953d9c9a19ae`. Nhánh: `mac/CIFIX64`.
Môi trường: macOS arm64, Node `v24.22.2`, native checkout của job; bằng chứng tại `/Users/macstudio/hp-world-work/jobs-out/CIFIX64` (E).

## Nguyên nhân gốc và căn cứ sửa fixture

Đúng lệnh CI trên base hiện tại tái hiện **0 đạt / 20 hỏng / 0 skip**, tất cả là `ui_text_unregistered`; không có trường hợp đã xanh cần bỏ qua.

`culprit.diff` của merge `ce249f0` đổi `signs.acquire()` từ chuỗi do `validateSchoolSign()` trả về sang `contentText(names, id, 'vi')`, rồi `uiSlice`/`drawUiText`. Đây là yêu cầu được duyệt, không phải thay đổi nội dung tên: đặc tả SC04FU trong MAC_ATTACH ghi **“names from content/schools/names.json via contentTable/contentText”** và **“pass tables by reference”**. Cùng patch đã đổi fixture `NAMES` của SC04 sang `contentTable`.

Patch tài liệu SC04FU còn nói rõ: **“SC06 must pass the registered content/schools/names.json table by reference”**; **“clones/spreads are unregistered and rejected.”** Test SC04FU kiểm JSON thô/copy phải bị từ chối ở `acquire()` (`tests/schools/sc04_signs.test.mjs:375`). Test SC05FU cũng kiểm `createDecorLayer` từ chối JSON thô (`tests/schools/sc05_decor.test.mjs:338`). SC07 đã dùng `loadContentTable` cho cả hai bảng rồi truyền nguyên tham chiếu (`tests/schools/sc07_integration.test.mjs:169`, `:201`).

Fixture SC06 còn tiêm `JSON.parse(...)` cho decor và `Object.fromEntries(...)` cho names, không đăng ký cả hai. Trên base hiện tại, SC05FU làm decor lỗi ngay trong `initSchools`, che lỗi names do SC04FU tại lần tick đầu. Đối chứng chỉ đăng ký decor cho kết quả **2/19/0** khi đã thêm regression mới; lỗi cũ còn lại đi qua `contentText → signs.acquire → commitDetail → tick`. Đây là hai đầu vào fixture không còn đúng hợp đồng UiText đã duyệt.

Áp dụng ngoại lệ test sai của mục 3: cập nhật **đầu vào dùng chung**, không thay kỳ vọng của test nào. Đăng ký tùy ý trong runtime sẽ trái yêu cầu caller đăng ký và làm yếu hợp đồng factory từ chối JSON thô, nên không sửa runtime. Dữ liệu tên/bản dịch, API, việc kiểm brand/NFC và luồng UiText của SC04FU giữ nguyên.

## Thay đổi

| Tệp:dòng | Thay đổi và mục đích |
|---|---|
| `tests/schools/sc06_runtime.test.mjs:13` | Named import `contentTable` sau register đầu tệp. |
| `tests/schools/sc06_runtime.test.mjs:25` | Decor: JSON thô → `contentTable` với đường dẫn `content/schools/decor.json`. |
| `tests/schools/sc06_runtime.test.mjs:61` | Names: bảng tạo từ đúng các row cũ → `contentTable` với đường dẫn `content/schools/names.json`; truyền bảng trả về nguyên tham chiếu. |
| `tests/schools/sc06_runtime.test.mjs:39` | Canvas giả ghi nhận các lần vẽ chữ để quan sát đầu ra runtime thật. |
| `tests/schools/sc06_runtime.test.mjs:121` | Regression mới kiểm T0/T3: bảng frozen, tên resident sau font-ready, đúng chữ decor, bảng không đổi và ngân sách cũ vẫn đạt; dispose qua finally. |
| `KNOWLEDGE.md:1` | Ghi bẫy đăng ký fixture tại caller và lỗi decor che lỗi names. |

Giá trị cũ → mới chỉ là **object JSON thô → bảng clone/frozen/registered có cùng dữ liệu**. `verify-integrity.mjs` ở E đối chiếu AST với base: cả **16 lời khai báo test cũ** (14 khai báo tạo 20 ca mặc định qua hai vòng lặp tier, cùng hai khai báo tùy chọn) giữ nguyên byte. SHA-256 và tên từng lời gọi ở `unchanged-tests.json`. Cả hai biểu thức tạo dữ liệu cũ còn nguyên byte bên trong wrapper `contentTable`; không đổi tên, chuỗi, assertion, threshold, skip hay điều kiện của ca cũ. Cùng bằng chứng xác nhận `index.js`, `signs.js`, `decor.js`, `ui_text.js` giữ nguyên byte so với base.

Regression được thêm và chạy **trước khi sửa hai fixture**: plain và preload đều 0/21/0, ca mới lỗi `ui_text_unregistered` trên runtime base ghim. `regression-only.diff` ghi đúng patch ở bước đỏ. Sau đăng ký hai bảng, cùng tệp đạt 21/0/0 ở cả hai cách chạy. Canvas spy chỉ chứng minh luồng text/logic, không dùng để kết luận raster, độ đọc hay GPU.

## Kiểm thử

Mỗi lệnh dưới chạy trong worktree, bọc `timeout` 120 s cho SC06, 180 s cho nhóm liên quan; không cài gói hoặc fetch mạng. Số là **đạt/hỏng/skip**.

| Lệnh | Trước | Sau | Log ở E |
|---|---:|---:|---|
| `node --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs` (đúng lệnh CI) | 0/20/0 | 21/0/0 | `base-sc06.tap`, `final-sc06.tap` |
| Lệnh trên sau chỉ thêm regression, chưa sửa fixture | 0/21/0 | — | `base-regression.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs` | 0/21/0 với regression | 21/0/0 | `base-regression-register.tap`, `final-sc06-register.tap` |
| Lệnh CI khi chỉ đăng ký decor, còn names thô | 2/19/0 với regression | — | `decor-only-sc06.tap` |
| `node --test --test-reporter=tap --test-concurrency=1 tests/schools/sc04_signs.test.mjs tests/schools/sc05_decor.test.mjs tests/schools/sc07_integration.test.mjs tests/ui_text/txp1a_api.test.mjs` | 49/1/0 | 49/1/0, cùng một lỗi base | `base-area.tap`, `final-area.tap` |
| Cùng bốn tệp trên với `--import ./tests/net/register.mjs` | — | 49/1/0, cùng một lỗi base | `final-area-register.tap` |
| `node E/verify-integrity.mjs` | — | Đạt: 16 khai báo cũ và 2 biểu thức dữ liệu giữ nguyên | `unchanged-tests.json` |

Một lỗi kế thừa đã có trên base: `SC04FU registered content paints losslessly with zero source-context findings`, audit `js/schools/signs.js:204:23` và `:220:15` trả `UI text sink: source text`. Không sửa hoặc bỏ qua assertion này. Đây là lỗi nguồn/audit có sẵn trên base, không suy rằng chỉ macOS gây ra nó; không phải lỗi mới của fixture SC06. `area-base-comparison.json` xác nhận tên test và cả hai diagnostic trùng hoàn toàn giữa base/final/plain/preload. Theo tệp: SC04 14/1/0; SC05 13/0/0; SC07 8/0/0; UiText API 14/0/0.

## Regression selector

Lệnh bắt buộc (bọc `timeout 1800s`, `TMPDIR=E/tmp`):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 76674282cdc5cb96e17bb9e9eca7953d9c9a19ae --run --test-timeout 180000
```

Selector chọn **48/1659 tệp, full=no**, hoàn tất với exit 1; manifest/lý do ở `test-select.json`, log ở `selected.log`. Không chạy full suite. `--test-timeout` giới hạn test có hạn chờ; không bỏ qua assertion hoặc nới ngưỡng. Nguyên dòng kết quả:

```text
TEST_SELECT pass=728 fail=16 files=48 ms=824683 skip=10
```

SC06 trong selector đạt đủ 21 ca. 10 skip là của test sẵn có; không thêm skip. Test raster font `tests/e9_xq_labels.test.mjs` đã chạy trình duyệt **headless** và đạt, theo quy tắc regression selector của host. Các gate/regression mới của CIFIX64 chỉ dùng Node/canvas spy; không có tuyên bố nghiệm thu GPU. Test `deploy_pages` có sẵn dùng dry-run và stub, không phát hành.

Các đối chứng chạy từ worktree detached ở `E/base`, HEAD đúng base ghim, dùng dependency có sẵn; không commit ở worktree đối chứng. Với năm tệp Linux bên dưới: `timeout 240s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-timeout=180000 <tệp>`. Với build_pages: cùng Node flags, bỏ preload để khớp nhóm pages, timeout 900 s.

| Tệp lỗi trong selector | Số lỗi | Đối chứng base đạt/hỏng/skip | Diagnostic / log ở E |
|---|---:|---:|---|
| `tests/fix2fu_watchdog.test.mjs` | 3 | 0/3/0 | `ENOENT ... scandir '/proc'`; `base-watchdog.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | 2/4/0 | `dlsym(RTLD_DEFAULT, prctl): symbol not found`; `base-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | 10/1/0 | `ENOENT ... scandir '/proc'`; `base-i1e.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | 1/2/0 | Supervisor yêu cầu Linux, `unsupported platform: darwin`; `base-nx07.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | 2/4/0 | Một ca chờ startup 35 s rồi `real migration 220 startup must be held`; ba ca từ chối darwin; `base-nx75.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | 32/2/0 | Hai ca gặp kho findings nội dung đã có trên base; `base-build-pages.tap` |

`regression-base-comparison.json` đối chiếu **tên và diagnostic của đủ 16 ca lỗi**, 6 tệp; **unmatched=0**. Hai ca pages còn đối chiếu đúng toàn bộ 760 finding nguồn duy nhất được in trong từng assertion, không chỉ một thông báo đại diện. Xếp 14 ca Linux là **base/env**; hai ca pages cũng thuộc phần lỗi base kế thừa, không có bằng chứng chúng chỉ lỗi trên Mac. Cùng với lỗi audit SC04 đã đối chiếu riêng ở trên, không ca nào là lỗi mới của bản sửa; không mở allowance, thay scanner hoặc sửa expectation để che chúng.

Watchdog/I1e để lại timer và fixture khi `/proc` không tồn tại. Sau khi các assertion đã báo lỗi, dọn đúng tiến trình của lượt chạy để selector tiếp tục; watchdog cần TERM rồi KILL worker do handler TERM cũng vấp `/proc`. Trước **từng** signal đều kiểm lại thời điểm khởi tạo PID, chuỗi cha về shell khởi chạy của chính session, và cwd nằm trong worktree CIFIX64 hoặc E. Bằng chứng: các `*-processes.json`, `selector-process-root.json`, `owned-cleanup.jsonl`; không chọn PID theo tên, cổng hoặc SHA, không signal tiến trình job khác.

## Phạm vi

Không có incidental. Không đổi runtime, nội dung JSON, asset, `ASSETS_SHA`, scanner/baseline hoặc `tools/ai`; không chạy full suite, browser/GPU riêng, push, deploy, restart hoặc child agent. Commit cuối cùng được ghi tại `E/commit.json`; chỉ commit trên `mac/CIFIX64`.

NOTE: đã xanh trên noibo 14ada05 (SC07FU sửa fixture trùng); nhánh này chỉ thêm spy canvas + ca hồi quy mới.
STATUS: GO
