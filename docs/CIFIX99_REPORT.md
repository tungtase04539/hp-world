# CIFIX99 — kiểm chứng hồi quy RGCLEAN3g

Base ghim: `5cf861e26e867b739cb9bf3262e35b17c4c931e2`; nhánh `mac/CIFIX99`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/CIFIX99`.

## Kết quả trên base hiện tại

**Đã xanh trên `5cf861e26e867b739cb9bf3262e35b17c4c931e2`.** Trước mọi chỉnh sửa, đúng lệnh CI `node --test --test-concurrency=1 tests/pages/rgclean3g_slice.test.mjs` đạt **6 đạt / 0 hỏng / 0 skip**, exit 0 (`E/base-rgclean3g.log`). Vì bước 1 yêu cầu “đã xanh ⇒ không đụng”, CIFIX99 giữ nguyên runtime, bảng content và test đích; không tạo bản sửa sản phẩm trùng lặp.

Đã đọc `CLAUDE.md`, các mục KNOWLEDGE liên quan, orig_spec/failures/ids/culprit_log qua MAC_ATTACH và các hunk runtime/test trong culprit.diff. Mọi base/diff đều dùng SHA ghim, không dùng ref noibo cục bộ.

## Nguyên nhân và bản sửa đã có

- CI đính kèm tại merge `cbf39e900582c63458ea491374e6159381e5a371` ghi **5 đạt / 1 hỏng / 0 skip**. Lỗi duy nhất ở `assertDispatchDelta`: actual có 28 diagnostic, còn snapshot `DISPATCH_ERRORS` có 37 hàng và phép trừ một hàng compound vẫn đòi 36. Tám hàng chênh thuộc các slice đã được gộp và dọn chữ hợp lệ: route_sheet (1, RGCLEAN3c), life2 (1, 3d), buudien (2, 3e), bvviettiep (1, 3f), rap78 (3, 3i). Attachment `failures.txt` liệt kê đủ tám hàng bị kỳ vọng thừa. Đây là oracle đóng băng trạng thái của sibling ở dispatch cũ, không phải lỗi vẽ chữ của compound.
- Ý định gốc vẫn được giữ: orig_spec, mục TASK yêu cầu “map the finite GENERAL_SITES sign IDs to registered paired title rows” và “Preserve the shared cached material factory”; mục PARALLEL cho phép các sibling đã được gộp. `js/lm/general_compound.js:2` đăng ký JSON/UiText, `:57` lấy title theo ID và `:165` vẽ qua `contentText`/`drawUiText`. Không khôi phục raw canvas sink để tái tạo diagnostic cũ.
- Commit **`fe3dd0fdcaec8a1cd2603c7f1c5f66628551b282`**, đã là ancestor của base ghim, sửa oracle trước job này: `tests/pages/rgclean3g_slice.test.mjs:116` tiêu thụ từng occurrence từ snapshot để chặn diagnostic mới/đổi/trùng quá số lần và chấp nhận sibling đã sạch. Assertion hai occurrence facade `1207:26` vẫn giữ tại `:131`; test owned source, negative raw sink, parity và legacy API vẫn chạy. Diff bỏ qua CRLF lưu tại `E/existing-oracle-fix.diff`; CIFIX99 không sửa lại các assertion này.
- Trên cây hiện tại, provider shipped thật chỉ còn bốn diagnostic trong các owner của snapshot, đều của facade (417:16, 417:64, 1207:26 hai lần). Cả năm nguồn sibling ở trên đều được checker thật xác nhận sạch. Không dùng count tuyệt đối này làm baseline mới.

## Thay đổi CIFIX99

- `tests/pages/cifix99_rgclean3g_oracle.test.mjs:1`: regression tự nạp register ở statement đầu, rồi mới import repo động. AST trích đúng helper `assertDispatchDelta` và fixture/utility hiện có, không sao chép một implementation oracle mới. Danh sách shipped và provider lấy cùng đường `selectFiles`/`createSourceModules`, với `checkContent`/`releaseText` thật.
- `:47`: chấp nhận diagnostic của cây hiện tại và giữ hai occurrence facade; `:55`: kiểm từng sibling và tổ hợp các sibling đã sạch; `:66`: từ chối hàng mới, đổi reason, dịch dòng và trùng quá số occurrence; `:81`: khôi phục riêng raw fill/stroke của compound và yêu cầu cả checker lẫn oracle từ chối.
- `KNOWLEDGE.md:1`: thêm nguyên nhân và lưu ý phân biệt đối chứng lịch sử với base đã xanh. Thêm báo cáo này và bản đồng nhất trong E.
- Không sửa test cũ; không đổi expectation, skip, ngưỡng, allowance, asset/ASSETS_SHA, flags, runtime hay `tools/ai`. Không thay checker/ui_text/build_pages hoặc baseline để làm xanh.

## Test oracles updated

Không có trong CIFIX99. Test đích đã xanh và giữ nguyên byte từ base; phần trên mô tả bản sửa `fe3dd0fdc` đã có trước dispatch, không phải một ngoại lệ cập nhật oracle của job này.

## Kiểm thử trực tiếp và đối chứng đỏ

Các lệnh chạy từ worktree CIFIX99, không cài dependency hoặc fetch. Các dòng dưới có supervisor `timeout -k 5s`; số liệu theo thứ tự đạt/hỏng/skip. E là thư mục evidence nêu đầu báo cáo.

| Lệnh sau `node` | Timeout | Kết quả | Exit | Log E |
| --- | ---: | --- | ---: | --- |
| `--test --test-concurrency=1 tests/pages/rgclean3g_slice.test.mjs`, trước sửa | 300 s | 6/0/0 | 0 | `base-rgclean3g.log` |
| Cùng lệnh CI gốc sau thêm regression | 300 s | 6/0/0 | 0 | `after-rgclean3g.log` |
| `--test --test-concurrency=1 tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 180 s | 4/0/0 | 0 | `regression-plain.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 180 s | 4/0/0 | 0 | `regression-preload.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rgclean3g_slice.test.mjs tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 300 s | 10/0/0 | 0 | `target-preload.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`, sau stage | 180 s | 3/0/0 | 0 | `staged-e10.log` |

`timeout -k 5s 420s python3 E/history-controls.py` lấy nguyên byte test đích từ Git ở hai SHA, rồi chạy **cùng regression** bằng `node --import E/oracle-overlay.mjs --test --test-concurrency=1 --test-reporter=tap tests/pages/cifix99_rgclean3g_oracle.test.mjs`. Overlay chỉ thay kết quả đọc đúng tệp oracle trong tiến trình con, không ghi đè tệp đang xanh. Mỗi child có timeout 180 s:

| Oracle input | Kết quả | Exit | Log E |
| --- | --- | ---: | --- |
| Merge lỗi `cbf39e900582c63458ea491374e6159381e5a371` | 2/2/0; hỏng đúng hai ca chấp nhận sibling sạch, `ERR_ASSERTION` | 1 | `historical-regression.tap` |
| Base ghim `5cf861e26e867b739cb9bf3262e35b17c4c931e2` | 4/0/0 | 0 | `pinned-base-regression.tap` |

Đây là đối chứng đỏ trên **oracle lịch sử**, không phải fails-on-base dispatch và không phải chạy toàn cây thủ phạm. Base ghim đã xanh nên không thể tuyên bố regression đỏ trên base đó trong khi vẫn tuân thủ “đã xanh ⇒ không đụng”. Hai ca âm tính vẫn đạt với oracle lịch sử, chứng minh lỗi đỏ là chính sách chấp nhận chứ không phải loader/fixture. `E/scope-and-history.json` lưu argv/cwd/timeout/exit/SHA-256 của input, ancestry và hash tám tệp nguyên trạng.

## Selector và đối chiếu base

Lệnh preview: `timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5cf861e26e867b739cb9bf3262e35b17c4c931e2 --json` (`E/selector-plan.json`, `E/selector-plan.stderr`). Chọn **77/1861 tệp, full=false**. Không chạy full suite.

Lệnh chạy: `TMPDIR=E/tmp timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5cf861e26e867b739cb9bf3262e35b17c4c931e2 --run` (`E/test-select-run.log`). Đợi slot chung theo cơ chế selector, không rút ngắn thời gian chờ. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env đã quarantine; CI Linux chạy lại.

Selector nhận slot sau **872.011 s**, chạy xong tự nhiên, exit 1; không chạm timeout ngoài. Sau một quarantine Darwin, thực chạy **76 tệp**. Dòng nguyên văn:

```text
TEST_SELECT pass=1053 fail=34 files=76 ms=740914 skip=18
```

Test gốc RGCLEAN3g **6/0/0**, regression CIFIX99 **4/0/0** ngay trong lượt selector này. Cả **34 lỗi** đều được replay trên checkout base ghim: cùng tên ca, error/errno/syscall, assertion, actual/expected/operator. `E/base-comparison.json` lưu từng ca; 30 body bằng nhau sau chuẩn hóa prefix repo, timestamp, PID và thời gian, bốn body còn khác JS async stack tail do thứ tự pipe-close/test-start (ba NX86, một RGCLEAN3n), còn error và assertion bằng nhau. Không gọi raw stack là byte-identical. Không chuẩn hóa số diagnostic, count, ngưỡng hoặc dữ liệu assertion.

| Phân loại | Tệp | Lỗi | Bằng chứng trên base |
| --- | --- | ---: | --- |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Cùng Python `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` |
| base/env | `tests/v2/nx07_migration_scope.test.mjs` | 2 | Cùng supervisor yêu cầu Linux `/proc`/`prctl`; hai target không thành công |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Cùng host refusal và startup-hold assertion |
| base/env | `tests/v2/i1e_activation.test.mjs` | 1 | Cùng `ENOENT`, syscall `scandir`, path `/proc`, callsite `i1_boot_smoke.mjs:285` |
| base/env | `tests/tools/tsport_test_select.test.mjs` | 2 | Log có `job=CIFIX99` thay vì regex `job=-`; inherited `HPW_TEST_SEM_HELD=1` làm lease null |
| base/pre-existing | `tests/pages/build_pages.test.mjs` | 2 | Cùng bốn refusal facade; dry-run stub trả 1 thay vì 2 |
| base/pre-existing | `tests/pages/rgclean3b_slice.test.mjs` | 2 | Cùng `4 !== 33`; glob `*baseline*` đọc `tests/lm/cifix93_baseline.mjs` chưa có ở dispatch cũ `c189e81` |
| base/pre-existing | `tests/pages/rgclean3c_slice.test.mjs` | 1 | Cùng `4 !== 36` do snapshot sibling cũ |
| base/pre-existing | `tests/pages/rgclean3n_slice.test.mjs` | 1 | Cùng catalogue count `390 !== 391` |
| base/pre-existing | `tests/lm/nx142_wave3_register.test.mjs` | 15 | Cùng registry có thêm `hoanbien`, chưa có trong mảng expected của flagsProbe |

Tổng: **13 base/env + 21 base/pre-existing**. Không sửa các test/feature này trong CIFIX99. GO áp dụng cho deliverable CIFIX99; không có tuyên bố toàn nhánh xanh. CI Linux vẫn cần chạy lại các ca môi trường.

Các replay dùng `TMPDIR=E/tmp HPW_TEST_SEM_HELD=1`, dưới `timeout -k 5s`, cwd `E/pinned-base`; chỉ chạy các tệp đã được selector chọn:

| Lệnh sau `node` | Timeout | Đạt/hỏng/skip | Exit | Log E |
| --- | ---: | --- | ---: | --- |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 600 s | 5/10/0 | 1 | `base-core.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs`, qua `python3 E/run-base-i1e.py` | child 300 s, supervisor 360 s | 10/1/0 | child 1 | `base-i1e.log`, `base-i1e-summary.json` |
| `--test --test-concurrency=1 tests/pages/build_pages.test.mjs` | 900 s | 32/2/0 | 1 | `base-pages.log` |
| `--test --test-concurrency=1 tests/pages/rgclean3b_slice.test.mjs tests/pages/rgclean3c_slice.test.mjs` | 600 s | 14/3/0 | 1 | `base-slices.log` |
| `--test --test-concurrency=1 --test-name-pattern='^RGCLEAN3n complete independent authored catalogue:' tests/pages/rgclean3n_slice.test.mjs` | 300 s | 0/1/0 | 1 | `base-rgclean3n.log` |
| `--test --test-concurrency=1 tests/lm/nx142_wave3_register.test.mjs tests/tools/tsport_test_select.test.mjs` | 600 s | 23/17/0 | 1 | `base-other.log` |

E9 real-font atlas chạy Chromium headless theo selection và đạt. Test deploy-policy chỉ chạy dry-run/`stub_wrangler`, không đăng nhập hoặc triển khai thật. Preview cuối cùng dùng cùng lệnh/base/timeout ở trên (`E/selector-plan-final.json`) giữ nguyên danh sách 77 tệp, full=false, không thêm/bớt coverage.

I1e lỗi `/proc` để fixture sống. Cleanup selector gửi SIGTERM đến ba PID con của phiên này sau khi lưu live ancestry về root lệnh selector, PID start và cwd trong worktree; root được nhận diện bằng FD log riêng của lần chạy. Bộ lọc ban đầu chọn thêm PID phụ `2972` thuộc worker I1e vì worker cũng giữ FD log. Đã sửa E-only supervisor để chỉ chọn leaf holder của `child.log`, rồi replay nguyên tệp I1e trên base: chỉ signal hai PID fixture, vẫn 10/1/0. Không signal test worker hoặc bất kỳ PID job khác, không dùng process group/name/port/SHA để kill. `E/selector-process-roots.json`, `E/selector-process-ownership.jsonl`, `E/base-i1e-process-roots.json`, `E/signal-audit.jsonl` giữ bằng chứng; kiểm PID/start sau đó xác nhận các PID đã signal đều thoát. Các lỗi I1e được giữ đỏ, không đổi assertion hoặc skip.

## Phạm vi và Incidental

Chỉ ba tệp trong commit: regression mới, KNOWLEDGE và báo cáo. Không có incidental. `git diff --check` đạt. Checkout base riêng trong `E/pinned-base` có HEAD đúng SHA ghim và status sạch trước replay; chỉ symlink hai dependency đã cài từ worktree này (`E/base-checkout.json`).

Không push/deploy/release, không restart dịch vụ, không đọc secrets/auth home, không sudo, không network fetch hoặc child agent. Các gate mới chỉ dùng Node; test trình duyệt hiện có nếu selector chọn được chạy theo chế độ headless của chúng, không dùng làm chứng nhận GPU/perf.

STATUS: GO
