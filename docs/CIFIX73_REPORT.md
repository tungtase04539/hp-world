# CIFIX73 — sửa hồi quy census đầu vào của TXP2c

Ngày: 2026-11-14. Base ghim: `60f9ebf29fdb7af88166b3fa10b698ec5082fae8`.
Nhánh: `mac/CIFIX73`. macOS arm64, Node 24.22.2; E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX73`.

## Nguyên nhân và phạm vi

Đã đọc `CLAUDE.md`, phần E10/CIFIX25/CIFIX41 của `KNOWLEDGE.md` và các đầu vào MAC_ATTACH, gồm `orig_spec.md`, `failures.txt`, `culprit.diff`.
Ba tệp được yêu cầu đều còn đỏ trên base ghim; không có tệp nào đã xanh để bỏ qua.

Finding TXP2c trong log CI tái hiện nguyên dạng. Regex pinned Git của E10 xét source thô, bắt `rev-parse` cùng phép ghép `a + ':' + path` trong test kiểm số lượt đọc object. Nhưng `a` do `f.commit()` tạo trong repo fixture `.repo-*`, và mọi lệnh Git đều dùng `-C f.repo`; không có ref lịch sử của checkout hay đầu vào ngoài nào cần gate. `culprit.diff` thêm chính hai dòng này tại `tests/pages/txp2c_modules.test.mjs:266`.

Base hiện tại có thêm một false positive cùng lớp ở `tests/tools/test_select_core.test.mjs`: chuỗi source giả chứa `ls-tree` và SHA literal. Chuỗi chỉ được ghi vào repo mini để phân tích dependency; test này không thực thi lệnh Git trong chuỗi. Tệp do commit `d692a3a78` đưa vào, độc lập với merge TXP2c. Sửa nhỏ cùng lớp ở fixture này cần thiết để ba consumer census hết finding, không đụng scanner hay sản phẩm.

## Sửa và bằng chứng không làm yếu test

- `tests/pages/txp2c_modules.test.mjs:266`: dựng spec từ `[a, path].join(':')` thay phép cộng chuỗi. Đầu vào lệnh `rev-parse` giữ nguyên byte; assertion hai path chung OID và mỗi object chỉ đọc một lần giữ nguyên kỳ vọng.
- `tests/tools/test_select_core.test.mjs:194`: đưa SHA fixture vào hằng `PINNED_TREE` rồi nội suy vào source giả. Toàn bộ bảng SCAN trước/sau giữ nguyên byte, gồm SHA `f61725749d67c352b62bc02e674064be9f69eaac`, command và path `assets/n2`.
- `tests/cifix73_hermetic_fixtures.test.mjs:1`: regression mới tự nạp register đầu tệp, gọi E10 thật bằng structured events. Positive yêu cầu ba assertion E10 chạy, không skip/TODO và không finding. Hai đối chứng âm chèn source có pin Git ngoài qua read overlay vào từng fixture; E10 phải báo lỗi đúng tệp. Không ghi đè tracked file.
- `KNOWLEDGE.md:11755`: ghi bẫy census và yêu cầu đối chiếu argv/byte fixture.

Đặc tả TXP2c TASK 1–2 yêu cầu provider đọc “that commit's blob text”, “≤ 1 cat-file per blob per plan” và plan độc lập working tree/ref khác. Hai biểu thức trước/sau vẫn tạo cùng spec `<a>:js/data.js`, `<a>:js/use.js`, `<a>:js/assets.js`, `<a>:js/glbparts.js`, `<a>:js/duplicate.js`. Không đổi giá trị cũ → mới nào trong kỳ vọng; chỉ đổi cách dựng đầu vào fixture. Test selected commit A/B/C/D, dirty working tree, mutation/escape, brand và memo vẫn chạy đủ.

`E/equivalence.mjs` thực thi chính các biểu thức trước/sau trong VM, so sánh 15 argv với ba commit mẫu; thực thi toàn bộ bảng SCAN trước/sau và so sánh JSON/byte; kiểm các assertion còn lại nguyên dòng. `E/equivalence-proof.json` lưu kết quả. Ba test census gốc, `tools/source_text_context.mjs`, `tools/build_pages.mjs` đều nguyên byte so với base. Không thêm allowlist/env gate, đổi skip/ngưỡng/expected hoặc asset/ASSETS_SHA.

## Kiểm thử trước/sau

Mỗi lệnh được bọc `python3 E/deadline.py <giây> <nhãn> <lệnh...>`; log và metadata nằm tại `E/<nhãn>.log/.json`. TMPDIR trỏ E/tmp; không cài dependency hoặc fetch mạng. Bảng ghi **pass / fail / skip**; fail tính cả parent của subtest theo Node.

| Lệnh từ gốc repo | Timeout | Trước trên base | Sau | Log trước → sau |
|---|---:|---:|---:|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` | 900s | 2 / 1 / 0, exit 1 | 3 / 0 / 0, exit 0 | before-e10 → after-e10 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs` | 900s | 23 / 3 / 0, exit 1 | 24 / 2 / 0, exit 1 | before-nx20 → after-nx20 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx225_hermetic_census.test.mjs` | 900s | 3 / 2 / 0, exit 1 | 5 / 0 / 0, exit 0 | before-nx225 → after-nx225 |
| `node --test --test-concurrency=1 tests/cifix73_hermetic_fixtures.test.mjs` | 300s | 3 / 1 / 0, exit 1 | 4 / 0 / 0, exit 0 | regression-base-red → regression-after-plain |
| `node --test --test-concurrency=1 tests/pages/txp2c_modules.test.mjs` | 900s | — | 16 / 0 / 0, exit 0 | area-txp2c-plain |
| `node --test --test-concurrency=1 tests/tools/test_select_core.test.mjs` | 600s | — | 21 / 0 / 0, exit 0 | area-selector-core-plain |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix73_hermetic_fixtures.test.mjs` | 300s | — | 4 / 0 / 0, exit 0 | regression-after-preload |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/txp2c_modules.test.mjs` | 900s | — | 16 / 0 / 0, exit 0 | area-txp2c-preload |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/tools/test_select_core.test.mjs` | 600s | — | 21 / 0 / 0, exit 0 | area-selector-core-preload |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern 'NX20 real E10 census' tests/nx20_hermetic_inputs.test.mjs` | 900s | — | 1 / 0 / 0, exit 0 | after-nx20-census |

Regression mới chạy đỏ trước khi sửa hai fixture, khi HEAD vẫn đúng base ghim; lỗi là assertion census với đủ hai finding, không phải lỗi import, thiếu export hay skip. Các đối chứng pin ngoài đã đạt ở lượt đỏ. Sau staging file mới, E10 vẫn đạt khi census thực sự quét cả regression mới.

NX20 còn `base/env`: subtest `g5b` trong “NX20 defaults consume originals and reject missing/corrupt/version/override inputs in both strict modes” và parent của nó. Cùng lỗi đã hiện trước bất kỳ sửa code nào trên base: so sánh snapshot geometry strict có `-0.7253087079993067` thay `-0.7253087079993069` trên Mac arm64. Sau sửa, structured failure JSON giống từng byte, SHA-256 `b4c91927c3f0ed095aedf15cb2697613b4b7440695952e6b8ff018a2bcbe6c80`; xem `E/base-env-compare.json`. Riêng “NX20 real E10 census has zero owned misses and no added misses” chuyển xanh, diagnostic `E10 actual missing: []`. Không đổi fixture số thực, tolerance hay test g5b; laptop CI kiểm lại trên Linux theo MAC TEST RULE.

## Regression selector và kiểm cuối

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 60f9ebf29fdb7af88166b3fa10b698ec5082fae8 --json` (mỗi lượt timeout 5400s) đạt: lượt trước khi thêm báo cáo chọn 57/1738 tệp, lượt đủ năm tệp chọn 58/1738, cả hai `full=false`; `E/selection-before-run.log`, `E/selection-final.log`, `E/selection.json`.

Lệnh cùng base với `--run` (timeout 5400s) hoàn tất exit 1, chờ suất `TEST_SELECT_WAIT 1193013 slot=4/6` rồi chạy 57 tệp. Một `TEST_SELECT_DARWIN_SKIP` có sẵn cho `tests/fix2fu_watchdog.test.mjs` dùng `/proc`, ghi base/env để laptop CI chạy lại trên Linux. Không chạy full suite. Dòng nguyên bản trong `E/selector-run.log`:

```text
TEST_SELECT pass=796 fail=56 files=57 ms=889008 skip=12
```

Mười hai dòng skip có sẵn lưu ở `E/selector-skips.txt`. E9 real-font raster đã chạy browser **headless** và đạt; NX125/NX142 chạy các case Node được chọn. Không dùng lượt này để chứng nhận hiệu năng/GPU. Deploy guard chỉ chạy `--dry-run` với `tests/pages/stub_wrangler.mjs`, không dùng tài khoản hay triển khai thật.

I1e thất bại vì helper quét `/proc` trên Mac và để fixture con còn sống sau khi mọi assertion đã xong. Đã xác minh ancestry đến đúng supervisor E/deadline của phiên và cwd trong worktree trước SIGTERM hai PID fixture 74340, 74339; worker sau đó tự thoát và selector chạy tiếp. Chứng cứ `E/owned-signal-74340.json`, `E/owned-signal-74339.json`. Đối chứng I1e trên candidate/base tái hiện cùng 10 pass / 1 fail / 0 skip; cleanup chỉ dừng con fixture đã xác minh, lưu `E/compare-owned-*.cleanup.json`.

Đã hoàn tất cặp đối chứng cho cả 12 tệp lỗi trên checkout base ghim trong E: **90 pass / 56 fail / 0 skip ở mỗi cây**, cùng tên ca và failure JSON sau chuẩn hóa; `E/selector-base-compare.json` có `allInherited: true`. Cả 56 failure của selector là **base/env theo MAC TEST RULE**, không có failure mới của deliverable. Mọi command/exit/event nguyên bản lưu ở `E/selected-base-comparison-*.log`, `E/compare-*.jsonl`, `E/compare-*.stderr.log`. Chỉ chuẩn hóa đường dẫn checkout/temp, `duration_ms` trong diagnostic TAP con của NX21, timestamp, PID và `wait_ms`/`held_ms` của log semaphore TSPORT; giữ nguyên tên ca, code, actual/expected nghiệp vụ và nội dung lỗi. Không sửa các test này.

| Tệp đối chứng | Base = candidate, pass / fail / skip | Lỗi có sẵn |
|---|---:|---|
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 0 / 1 / 0 | Inventory ca NX37 không khớp kỳ vọng |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 / 4 / 0 | `prctl` không có trên Darwin |
| `tests/pages/build_pages.test.mjs` | 32 / 2 / 0 | Public plan đã có source-context errors; dry-run guard exit 1 thay 2 |
| `tests/pages/rg4e_ui_text.test.mjs` | 11 / 1 / 0 | Cùng lệch residual `world_meshes` |
| `tests/tools/tsport_test_select.test.mjs` | 14 / 2 / 0 | Env job `CIFIX73` thay `-`; lease critical null |
| `tests/v2/g3a_isolation.test.mjs` | 1 / 1 / 0 | `NX21_UNKNOWN_EDGE` tại dynamic import `js/lm/index.js` |
| `tests/v2/g3c_isolation.test.mjs` | 1 / 1 / 0 | Cùng `NX21_UNKNOWN_EDGE` |
| `tests/v2/g4d_isolation.test.mjs` | 5 / 1 / 0 | Cùng tập food modules xuất hiện trong off graph |
| `tests/v2/i1e_activation.test.mjs` | 10 / 1 / 0 | Helper cleanup đọc `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 / 2 / 0 | NX75 supervisor yêu cầu Linux |
| `tests/v2/nx21_port_isolation.test.mjs` | 11 / 36 / 0 | Lỗi off graph kế thừa lan sang các controls |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 / 4 / 0 | Supervisor Linux và startup/cancellation trên Darwin |

Lệnh đối chứng: `node E/compare_selected.mjs --partial` rồi `node E/compare_selected.mjs` (mỗi lượt timeout 2400s), chạy riêng từng tệp bằng `node [--import ./tests/net/register.mjs] --test --test-concurrency=1 --test-reporter E/compare-reporter.mjs <file>`; root/net/v2 có preload, pages/tools chạy plain như selector. Audit dữ liệu sau chuẩn hóa chạy cùng script với toàn bộ kết quả đã cache (timeout 60s), exit 0; `E/selected-base-comparison-audit.log`. Checkout base chỉ dùng dependency symlink có sẵn, không cài hoặc fetch; được dọn sau kiểm chứng.

`node --check` cả ba tệp test mới/sửa (mỗi lệnh timeout 60s) và `git diff --check` đạt. `E/test-results.json` tổng hợp command/exit/count của mọi lượt đích; `E/self_review.mjs` kiểm lại scope, bằng chứng và hai bản báo cáo trước commit. Chỉ năm tệp được commit: hai fixture test, regression mới, KNOWLEDGE và báo cáo. Không push, deploy, sửa tools/ai, asset hoặc ASSETS_SHA.

## Incidental

Không có edit census/registry/count/snapshot ngoài các tệp sửa nêu trên.

STATUS: GO
