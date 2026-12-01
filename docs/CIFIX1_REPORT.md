# CIFIX1 — hồi quy shaderpin của XB8aFUFU

## Kết quả và phạm vi

BASE hộp: `75681008d9dd5de69425d2ca8a0c73fc5950685e` (snapshot một commit của noibo hiện tại). Đã tái hiện đúng lỗi CI; tệp chưa được sửa xanh trước lượt này.

| Lệnh CI cho `tests/gfx_xb8a_shaderpin.test.mjs` | Tổng | Đạt | Hỏng | Skip | Exit |
| --- | ---: | ---: | ---: | ---: | ---: |
| BASE trước sửa | 4 | 3 | 0 | 1 | 0 |
| Candidate cuối | 4 | 4 | 0 | 0 | 0 |

Không sửa runtime, asset, `ASSETS_SHA`, dependencies hay `tools/ai`. Không chạy full suite, push hoặc deploy. Chỉ sửa test sai điều kiện đầu vào theo ngoại lệ tại mục 3 của CIFIX1; bằng chứng đặc tả và các assertion được giữ bên dưới.

## Nguyên nhân gốc

`culprit.diff:500` cho thấy XB8aFUFU thêm test thứ tư `pre-XB8a archive: building, terrain and core shader SHAs equal candidate and immutable pins`. Nó đăng ký vô điều kiện rồi `return t.skip(...)` nếu `/work/base-pre/js/horizon_city.js` không tồn tại. CI và lượt CIFIX1 không có cây/archive pre-XB8a đó; `failures.txt:8` và lần tái hiện cùng báo `External pre-XB8a tree unavailable: /work/base-pre/js/horizon_city.js`.

Merge thủ phạm chỉ đổi QA/test/docs; không có thay đổi shader production để sửa. Ba test cũ đo buildings/terrain/core vẫn đạt. Đây là lỗi đưa đầu vào riêng của lượt QA thành điều kiện bỏ qua test lâu dài trên noibo.

## Vì sao được sửa test và giữ nguyên kỳ vọng

Yêu cầu gốc T5, `/work/attach/CIFIX1-in/orig_spec.md:17`, ghi đúng:

> If `/work/attach/XB8aFUFU-base/js/horizon_city.js` exists, ADD a test-side check: run the shaderpin harness against that file too and assert equal SHAs (tests only).

Ghi chú dòng 2 đổi vị trí cây thành `/work/base-pre`; nó không đổi điều kiện “If ... exists”. T2(c) cũng yêu cầu khi không có baseline thì dựa trên byte-level shader pins và flag-off unit tests, đồng thời không nhận pixel parity là PASS. Vì vậy sửa đúng là luôn thực thi kiểm pin của candidate, và thực thi thêm đối chiếu archive khi có đầu vào thật.

| Test | Kỳ vọng cũ → mới | Bằng chứng giữ độ chặt |
| --- | --- | --- |
| legacy building material pin | SHA/key giữ nguyên → giữ nguyên | Toàn bộ test, stub và fixture giữ nguyên byte so với BASE |
| legacy terrain pin | SHA/key giữ nguyên → giữ nguyên | Toàn bộ test và `legacyExtra.terrain` giữ nguyên byte |
| legacy dormant core pin | SHA/key giữ nguyên → giữ nguyên | Toàn bộ test và `legacyExtra.core` giữ nguyên byte; không suy nhánh này được vẽ |
| test T5 mới của XB8aFUFU | thiếu archive mặc định → SKIP; nay thiếu archive → bắt buộc candidate khớp pin và diagnostic parity chưa đo | T5 gốc chỉ yêu cầu phần archive nếu file tồn tại; cả bốn test vẫn chạy. Có archive thì giữ hai `deepEqual` cũ cho từng loại, mỗi loại CITYX off/on |

Không đổi bất kỳ giá trị shader SHA, program key, ngưỡng hay fixture pin. Vertex pin chung vẫn `6c2450aa938bcefa9b83a0efe0ed9c33e8ac419f152d36c24e925f05f8137279`; cả sáu fragment SHA/key có trong log trước/sau và không đổi. Ba test cũ cùng harness và pin constants trước T5 đã được so sánh nguyên byte với `HEAD` của BASE.

## Sửa gì

- `tests/gfx_xb8a_shaderpin.test.mjs:79`: đặt tên phản ánh hai phần bắt buộc pin và tùy chọn archive.
- `tests/gfx_xb8a_shaderpin.test.mjs:84`: thiếu cây mặc định chỉ ghi diagnostic; mọi lỗi khác hoặc thiếu đường dẫn `XB8A_PRE_BASE` được chỉ định đều fail.
- `tests/gfx_xb8a_shaderpin.test.mjs:116`: luôn đo đủ buildings/terrain/core qua hook thật và assert candidate bằng immutable pins; giữ nguyên so sánh archive/candidate/pin nếu có archive.
- `KNOWLEDGE.md:2339` và mục CIFIX1 ở cuối tệp: ghi nguyên nhân, điều kiện T5 và bẫy không được coi candidate smoke là bằng chứng pre-XB8a.

Không dùng `t.skip()`, không bỏ đăng ký test, không tạo hoặc dựng lại tổ tiên. Diagnostic nêu rõ archive parity chưa đo; kết quả này chỉ khép hồi quy test CIFIX1.

## Lệnh đã chạy và bằng chứng

Lệnh CI chính xác, từ gốc repo, trước và sau sửa:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb8a_shaderpin.test.mjs
```

Kết quả `4/3/0/1 → 4/4/0/0` theo thứ tự tổng/đạt/hỏng/skip; log `/work/evidence/cifix1/shaderpin-before.log` và `shaderpin-after.log`.

Cùng lệnh với các biến môi trường dưới đây kiểm nhánh đọc archive và từ chối lỗi:

| `XB8A_PRE_BASE` | Đạt/hỏng/skip | Exit | Ý nghĩa |
| --- | --- | ---: | --- |
| `/work/repo` | 4/0/0 | 0 | Chỉ smoke cơ chế reader với source hiện tại, **không** chứng minh pre-XB8a parity |
| `/work/evidence/cifix1/missing-archive-probe` | 3/1/0 | 1 | Đường dẫn được cấu hình thiếu phải fail bằng ENOENT |
| `/work/evidence/cifix1/changed-archive-probe` | 3/1/0 | 1 | Probe bản source hiện tại có chèn một GLSL comment; SHA vertex khác bị bắt tại `buildings: pre-XB8a vs candidate` |

Các exit 1 trong hai probe âm là kết quả đúng mong đợi. Manifest lệnh/biến/kết quả: `shaderpin-probes.json`; log `shaderpin-available-smoke.log`, `shaderpin-missing-probe.log`, `shaderpin-changed-probe.log` trong cùng thư mục evidence.

Theo primer đã chạy các tập được selector chọn (không chạy toàn bộ):

```sh
node /work/attach/primer/test_select.mjs --base 75681008d9dd5de69425d2ca8a0c73fc5950685e --run
node /work/attach/primer/test_select.mjs --files tests/gfx_xb8a_shaderpin.test.mjs --run
```

Lượt đầu với thay đổi đăng ký đang thử: `TEST_SELECT pass=162 fail=1 files=19 ms=84093 skip=17` (`test-select.log`). Sau sửa T5 luôn chạy, lượt theo tệp: `TEST_SELECT pass=126 fail=1 files=16 ms=74435 skip=17` (`test-select-file.log`). Kết quả selector cuối với toàn bộ patch: **`TEST_SELECT pass=163 fail=1 files=19 ms=88192 skip=17`** (`test-select-final.log`), tăng đúng một test thực thi và không tăng skip.

Lỗi duy nhất của các lượt selector là `E10 every pinned Git, host or box input declares its environment contract`. Đã đặt lại đúng source shaderpin BASE trong `try/finally`, chạy riêng lệnh sau, rồi khôi phục candidate:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
```

BASE và candidate cuối đều 3 test, 2 đạt/1 hỏng/0 skip, danh sách cùng đúng 12 input gồm shaderpin (`e10-before.log`, `e10-after.log`, `e10-comparison.json`). Đây là lỗi có sẵn; không sửa census hoặc allowlist. Các 17 skip của tập chọn thuộc R0 inputs (2), I1E_BASE (3), storage pin (4) và Python/Pillow (8); không tính chúng là đạt.

Lần thử nhầm đường dẫn repo-local `node tools/ci/test_select.mjs --files tests/gfx_xb8a_shaderpin.test.mjs --run` báo `MODULE_NOT_FOUND` (`test-select-unavailable.log`); đã dùng đúng bản đính kèm như các lệnh trên. Không cài thêm gói. `git diff --check` đạt.

Cây pre-XB8a thật không được cấp trong CIFIX1; đối chiếu lịch sử shader và các cổng ảnh của XB8aFUFU không được tuyên bố đã đo lại. Tất cả evidence nằm dưới `/work/evidence/cifix1/`.

STATUS: GO
