# CIFIX137 — xác nhận bản sửa census CVH và thêm hồi quy

Ngày: 2026-11-18. Nhánh: `mac/CIFIX137`. Base dispatch duy nhất:
`a7c48529c72fc3f619c8bdef0b15a14156692cbf`.
Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX137` (E).

## Kết quả và nguyên nhân gốc

Hồi quy CI đã được CVHCENSUS1 sửa trước dispatch. Sáu tệp đạt nguyên lệnh CI ngay trên base; ca census của NX20 cũng đạt. NX20 còn lỗi snapshot G5b có sẵn trên base Mac arm64, tách riêng dưới đây. Không sửa lại mã game hoặc các tệp kiểm thử cũ.

`MAC_ATTACH/failures.txt` ghi cùng một finding trong cả bảy tệp:
`tests/cvhflag1_runtime.test.mjs: pinned Git input`. `culprit.diff:616` thêm tệp CVHFLAG1, trong đó dòng 671 đọc blob `91689cc15035e99b9f5904c36eb91436f99330b6:<file>` bằng `git show` nhưng chưa khai báo đầu vào với E10. Merge `274724545cc5` mang các thay đổi CVH vào nhánh NQFIX2; không phải lỗi logic rời ảnh lớp.

Blob 111 dòng tại merge thủ phạm khớp từng byte với phần thêm tệp trong attachment, SHA-256 `41c8751cd08b1b4c58302d6e3fbc4751df99185f0b682675411bc682045db07e`; chứng cứ ở `E/culprit-source-origin.json`.

E10 quét test và module được import, chỉ nhận khai báo env_gate tĩnh; thiếu khai báo này khiến E10 hỏng, rồi lan tới sáu consumer census khác. Các rule và assertion census đúng, không cần nới hay thêm allowance.

Commit đã có `afc2c68a7a5867873e095ca575e0e143d90f66c5` (CVHCENSUS1) thêm import tĩnh `envSkip, gitHas` tại `tests/cvhflag1_runtime.test.mjs:1`, gate lịch sử tại dòng 45–46 và dùng cùng pin tại dòng 53. `git merge-base --is-ancestor afc2c68a7 a7c48529c72fc3f619c8bdef0b15a14156692cbf` trả 0. Diff bản sửa được lưu ở `E/existing_fix.diff`.

Giữ ý định BACKLOG_Q4/CVHFLAG1 đã ghi ở `docs/CVHFLAG1_REPORT.md:4`: Release 2 mặc định dùng Cung Văn hoá release 1, bản dựng lại opt-in. Không đổi flag, geometry, asset, pin hoặc ngân sách.

## Thay đổi của CIFIX137

- `tests/cifix137_cvh_input_contract.test.mjs:1`: tự register trước các import runtime; test mới chạy Node thuần ở plain/preload.
- Dòng 23: `CIFIX137_SOURCE_REF` là đối chứng blob Git local bất biến, có khai báo `gitHas`, kiểm định dạng và tồn tại, thiếu input phải fail. Mặc định đọc source hiện tại.
- Dòng 82: chạy census E10 thật ở cả hai chế độ, giữ đủ ba assertion và không chấp nhận skip/todo.
- Dòng 91: read overlay bỏ riêng import khai báo CVH; census phải trả đúng finding cũ. Không sửa file thật, checker, allowance hay assertion.
- Dòng 103: chạy nguyên assertion byte CVH cũ, xác nhận pass, rồi thêm drift ngoài vùng CVH qua read overlay và yêu cầu assertion cũ từ chối.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, bản sửa đã có, cách phân biệt đối chứng lịch sử với base dispatch và lỗi G5b arm64.

## Tái hiện nguyên lệnh CI trước/sau

Mỗi tệp chạy riêng từ gốc worktree bằng đúng lệnh sau, có timeout bọc ngoài runner:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix122_actgear2_inputs.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix73_hermetic_fixtures.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix84_nqoc_env_gate.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix94_nqocq3_input_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx225_hermetic_census.test.mjs
```

Trước thay đổi, HEAD và worktree sạch tại base ghim. `TMPDIR` đặt trong scratch riêng dưới `/Users/macstudio/hp-world-work/tmp`, được cleanup khi runner kết thúc. Node native arm64 `v24.22.2`, không cài dependency hoặc tải mạng. Số trong bảng là đạt/hỏng/skip, gồm cả subtest theo Node.

| Tệp | CI đính kèm | Base dispatch | Sau CIFIX137 |
| --- | --- | --- | --- |
| cifix122_actgear2_inputs | 3/1/0 | 4/0/0 — đã xanh trên a7c48529c72f | 4/0/0 |
| cifix73_hermetic_fixtures | 3/1/0 | 4/0/0 — đã xanh trên a7c48529c72f | 4/0/0 |
| cifix84_nqoc_env_gate | 1/1/0 | 2/0/0 — đã xanh trên a7c48529c72f | 2/0/0 |
| cifix94_nqocq3_input_contract | 2/1/0 | 3/0/0 — đã xanh trên a7c48529c72f | 3/0/0 |
| e10_hermetic_census | 2/1/0 | 3/0/0 — đã xanh trên a7c48529c72f | 3/0/0 |
| nx20_hermetic_inputs | 25/1/0 | 24/2/0 — census xanh, G5b base/env | 24/2/0 — cùng lỗi G5b |
| nx225_hermetic_census | 3/2/0 | 5/0/0 — đã xanh trên a7c48529c72f | 5/0/0 |
| Tổng | 39/8/0 | 45/2/0 | 45/2/0 |

Log từng tệp và lệnh chính xác ở `E/before/`, `E/after/`, mỗi thư mục có `results.json`.

## Base/env trên Mac

`tests/nx20_hermetic_inputs.test.mjs` có ca `NX20 real E10 census has zero owned misses and no added misses` đạt ngay trên base. Lỗi còn lại là leaf `g5b` trong nhóm kiểm fixture và parent của nó, nên Node đếm 2 fail. Snapshot so deep-equal số `-0.7253087079993067` với fixture `-0.7253087079993069`, cùng các sai số cỡ 2e-16; tái hiện trước mọi thay đổi CIFIX137. Đây cũng là bẫy arm64 đã được CIFIX84/CIFIX122 ghi trong KNOWLEDGE. Không nới so sánh, repin fixture, skip hay sửa mã game để che sai số. Lượt sau giữ đúng cùng giá trị sai và cùng ca census đạt; Linux CI sẽ chạy lại.

## Hồi quy mới và đối chứng đỏ

```sh
node --test --test-concurrency=1 tests/cifix137_cvh_input_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix137_cvh_input_contract.test.mjs
CIFIX137_SOURCE_REF=274724545cc5 node --test --test-concurrency=1 tests/cifix137_cvh_input_contract.test.mjs
CIFIX137_SOURCE_REF=274724545cc5 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix137_cvh_input_contract.test.mjs
CIFIX137_SOURCE_REF=a7c48529c72fc3f619c8bdef0b15a14156692cbf node --test --test-concurrency=1 tests/cifix137_cvh_input_contract.test.mjs
CIFIX137_SOURCE_REF=a7c48529c72fc3f619c8bdef0b15a14156692cbf node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix137_cvh_input_contract.test.mjs
node --test --test-concurrency=1 tests/cvhflag1_runtime.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cvhflag1_runtime.test.mjs
```

| Nhóm | Plain, đạt/hỏng/skip | Preload, đạt/hỏng/skip |
| --- | --- | --- |
| Hồi quy mới, source hiện tại | 3/0/0 | 3/0/0 |
| Hồi quy mới, source dispatch a7c48529c72f | 3/0/0 | 3/0/0 |
| Hồi quy mới, source thủ phạm 274724545cc5 | 2/1/0, exit 1 đúng finding CI | 2/1/0, exit 1 đúng finding CI |
| CVH runtime gốc, toàn bộ T1/T3 OFF/ON | 8/0/0 | 8/0/0 |

Đối chứng source thủ phạm đỏ đúng ca census mới, hai ca mutation còn lại đạt. Source dispatch và source hiện tại đều xanh. Test cũ không bị sửa để đạt.

Bốn lượt `CIFIX137_SOURCE_REF=invalid-ref` hoặc `0000000000000000000000000000000000000000`, kết hợp `HP_TEST_STRICT=0|1`, chạy `node --test --test-name-pattern '^CIFIX137 CVH declares' tests/cifix137_cvh_input_contract.test.mjs`: mỗi lượt 0/1/0, exit 1 đúng lỗi định dạng/thiếu Git input. Các lệnh, env, số đếm và log ở `E/checks.json`; timeout mỗi child 300 giây, runner ngoài 1800 giây. Hồi quy mới còn được chạy nguyên `node --test tests/cifix137_cvh_input_contract.test.mjs`, đạt 3/0/0.

Giới hạn yêu cầu fails-on-base: base dispatch đã chứa CVHCENSUS1, nên không thể trung thực gọi ca đỏ trên source merge thủ phạm là đỏ trên base dispatch. Đối chứng lịch sử chỉ thay byte CVH mà E10 đọc bằng `git show`; E10 và mọi assertion vẫn chạy trên cây hiện tại. Không checkout hoặc giả lập cả runtime cũ. Source dispatch phải xanh; source thủ phạm phải đỏ đúng finding trong attachment.

## Test selector

Lệnh bắt buộc dùng primer và base ghim, timeout 90 phút, không chạy full suite:

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a7c48529c72fc3f619c8bdef0b15a14156692cbf --run
```

Đã chạy `--json` trước để xác nhận không FULL, sau đó chạy nguyên lệnh `--run`. Cả hai có timeout ít nhất 90 phút. Selector chọn 82/2067 tệp (`full=no`), thực thi 81 tệp sau Darwin quarantine, exit 1. Dòng kết quả nguyên văn:

```text
TEST_SELECT_INFO base=a7c48529c72fc3f619c8bdef0b15a14156692cbf changed=3 selected=82/2067 full=no graph_ms=1431 parsed=5792 reparsed=5792
TEST_SELECT pass=1089 fail=12 files=81 ms=680129 skip=18
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Toàn bộ 12 failure được chạy lại trên worktree và index sạch tại đúng base ghim. Chỉ tạm cất ba tệp của job vào E, khôi phục đúng chúng về base, xác nhận `git status --porcelain` rỗng, rồi chạy các tệp lỗi; cuối cùng trả lại nguyên byte và stage ba tệp bàn giao. `E/selector-base/base-status.txt` và `E/verification.json` chứng minh base sạch, trùng tên failure và diagnostic của cả 12 ca.

| Tệp selector lỗi | Đối chứng base, đạt/hỏng/skip | Diagnostic trùng nhau | Phân loại |
| --- | --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0 | `dlsym(RTLD_DEFAULT, prctl): symbol not found` | base/env — Linux prctl |
| tests/pages/build_pages.test.mjs | 33/1/0 | `assets/art/cde/D_portrait_man_ga.webp`, `10650 !== 42648` | base/env — mismatch asset đã có; không quy nguyên nhân cho Mac |
| tests/v2/i1e_activation.test.mjs | 10/1/0 | `ENOENT ... scandir '/proc'` | base/env — không có /proc |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0 | `NX75 supervisor requires Linux ... unsupported platform: darwin` | base/env — supervisor Linux |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | `real migration 220 startup must be held` và cùng supervisor Linux | base/env — startup Linux bị chặn |

Lệnh đối chứng (từng tệp một, timeout child 900 giây, runner ngoài 3600 giây):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
node --test --test-concurrency=1 tests/pages/build_pages.test.mjs
node --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs
node --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs
node --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

I1e spawn hai process fixture detached trước khi đọc `/proc`; lỗi Mac làm chúng giữ worker sống sau khi các assertion đã kết thúc. Cả selector lẫn đối chứng base đều cần dọn đúng hai process do lượt đó tạo. Trước từng SIGTERM, đã xác minh PID còn thuộc cây lệnh shell chính mình khởi chạy và cwd bằng worktree CIFIX137. Không signal theo tên/cổng/SHA; không chạm process khác. Receipt PID, ancestry, cwd và thời điểm ở `E/selector-owned-cleanup.json` (6382, 6381) và `E/base-owned-cleanup.json` (39297, 39296). Các failure gốc vẫn được giữ nguyên trong kết quả. Scratch selector và base đã được xóa sau khi runner kết thúc.

Selector đã chạy test browser có sẵn `E9 real-font atlas keeps full-height ink inside .93R with contrast >=7.46` bằng helper headless và đạt (2.377 giây); không bỏ test browser được chọn. Các lane nghiệm thu `--gpu` của NX125/NX142 không được bật; không có kết luận perf/GPU. Test deploy Pages dùng `--dry-run` và `tests/pages/stub_wrangler.mjs`, không đăng nhập hay deploy thật. Toàn bộ danh sách, stdout/stderr và exit status ở `E/selector.json`, `E/selector-run.log`, `E/selector-result.json`; đối chứng base ở `E/selector-base/results.json`.

## Test oracles updated

Không có. Bảy tệp CI, test CVH gốc, E10, helper/fixture/allowance và mọi expected/threshold cũ giữ nguyên byte so với base dispatch. Không đổi test đang xanh hoặc thêm skip. Các failure do mutation trong test mới là đối chứng bắt buộc, không phải failure bị bỏ qua.

## Incidental

Không có. Không đổi asset/ASSETS_SHA, tools/ai, công cụ text hoặc package/shared infrastructure. Các gate mới chỉ dùng Node. Không chạy full suite, Docker, push, deploy thật, release, restart, cài dependency, tải mạng hoặc child agent. Chỉ xóa scratch do chính runner tạo. Commit bàn giao trên nhánh `mac/CIFIX137`.

Kết luận GO áp dụng cho deliverable CIFIX137: lỗi census đã được bản sửa trước dispatch đóng; hồi quy mới xanh, source thủ phạm đỏ; bảy test CI gốc và mọi oracle giữ nguyên byte. Hai failure NX20 cùng cả 12 failure selector đều là base/env đã được đối chứng, không phải lỗi do thay đổi này. Không tuyên bố toàn suite xanh hoặc có ca đỏ trên base dispatch đã sửa.

STATUS: GO
