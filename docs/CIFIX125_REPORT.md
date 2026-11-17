# CIFIX125 — phạm vi bộ đếm bộ nhớ của validator NX82

GO cho bản sửa validator: regression mới đỏ trên base, xanh 4/4 ở cả plain/preload; bốn tệp CI giữ nguyên byte và giữ kết quả 25 đạt / 0 hỏng / 6 skip Linux trước/sau. Selector hoàn tất, giữ nguyên exit 1 và phân loại đầy đủ 33 trạng thái hỏng bên dưới. Nghiệm thu Linux NX82 còn thuộc CI sau merge.

Base duy nhất: `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`; nhánh `mac/CIFIX125`; Node 24.22.2, macOS arm64. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX125`. Đã đọc CLAUDE.md, các mục KNOWLEDGE liên quan, toàn bộ đặc tả LTOVAL1 và culprit.diff/failures/logs qua MAC_ATTACH. Không dùng local noibo làm base.

## Kết quả tái hiện trên base

Đúng bốn lệnh CI, bọc `timeout --kill-after=10s 930s` (NX82: 120s), từ gốc worktree:

| Tệp | Đạt / hỏng / skip | Thời gian | Evidence E |
| --- | --- | --- | --- |
| `tests/gfx_gbre_world.test.mjs` | 1 / 0 / 0 | 167,844 s | `before-gfx_gbre_world.log` |
| `tests/nx82_gfx_contract_fixture_lifetime.test.mjs` | 0 / 0 / 6 | 0,077 s | `before-nx82.log` |
| `tests/pages/rg2_release_policy.test.mjs` | 14 / 0 / 0 | 59,329 s | `before-rg2.log` |
| `tests/pages/rgclean3m_slice.test.mjs` | 10 / 0 / 0 | 200,558 s | `before-rgclean3m.log` |

Ba tệp gfx/RG2/RGCLEAN3m **đã xanh trên aaf1e4182d3a1972cdac279ffc6feb238c4797bf**; giữ nguyên byte. NX82 có sẵn sáu skip `process.platform !== linux` vì `/proc`, cgroup và process group; giữ nguyên. `final-pinned-proof.json` xác nhận SHA-256 của cả bốn tệp không đổi so với base. Không thêm hoặc mở rộng skip.

Lệnh Node nguyên văn:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbre_world.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx82_gfx_contract_fixture_lifetime.test.mjs
node --test --test-concurrency=1 tests/pages/rg2_release_policy.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3m_slice.test.mjs
```

## Bốn tệp CI sau sửa

Kết quả trong chính lượt selector, root với register, Pages plain, tất cả concurrency=1 (cùng mode của các lệnh CI):

| Tệp | Base đạt/hỏng/skip | Candidate đạt/hỏng/skip |
| --- | --- | --- |
| gfx_gbre_world | 1/0/0 | 1/0/0 |
| nx82_gfx_contract_fixture_lifetime | 0/0/6 | 0/0/6 |
| pages/rg2_release_policy | 14/0/0 | 14/0/0 |
| pages/rgclean3m_slice | 10/0/0 | 10/0/0 |

`required-after.json` lưu từng tên, trạng thái và thời gian từ raw selector. Cả bốn tệp CI vẫn nguyên byte base. Regression mới cũng đạt 4/0/0 trong selector.

## Nguyên nhân đã chứng minh và giới hạn

Failure CI NX82 ở `consumer_runner.mjs:156` là assertion cuối `validate`, với `memory.events max 0→73`, `oom=oom_kill=0`. Các kiểm tra exit/signal, TAP đầy đủ, cleanup và ngân sách trước dòng đó đã qua cho row đang được xét. Đây là từ chối tại validator, không phải lỗi assertion của consumer XB1 được log này chứng minh.

`memory.events` là bộ đếm tổng cgroup. `runFile` đã lấy membership bằng `cgroupProcs` và `fixtureMemory`, gom `cgroupShared` qua các sample, rồi chỉ dùng `memory.current` tổng để enforce khi độc quyền. Nhưng assertion counters còn vô điều kiện: một consumer hoàn tất, RSS riêng thấp, cùng cgroup với tiến trình khác vẫn bị đánh hỏng vì áp lực tổng. Test mới gọi classifier và validator thật, tái hiện đúng delta 0→73 và lỗi của base mà không cần Linux hoặc cấp phát GiB.

`culprit.diff` LTOVAL1 thay shader/raster đường chạy, nguồn hình học thuần, bỏ decal và các pin liên quan; không sửa validator NX82. Mối liên hệ bisect là thông tin CI, không phải bằng chứng shader gây lỗi logic validator hay gây OOM. Trên Mac ba lỗi timeout/SIGKILL không tái hiện; không sửa hoặc tuyên bố đã tối ưu chúng. Không có telemetry membership/RSS của lần CI trong attachment, nên không khẳng định đã đo được cgroupShared ở lần đó. Kiểm Linux nguyên bản sẽ do CI sau merge thực hiện.

Lịch sử trên base xác nhận guard RAM theo sole tenant và clock CPU của world đã có từ `daa6c88fe` (CIFLAKY). `docs/CIFLAKY_REPORT.md:140` nêu “Đo bộ nhớ theo cây process thuộc fixture; container memory.current chỉ enforce khi chứng minh sole tenant, còn lại là diagnostic”; `:108` còn ghi ba lỗi NX82 vì `cgroup memory.events check` trong stress. Bản sửa này hoàn tất cùng phạm vi cho oracle events còn sót, không nhận là thay đổi tối ưu renderer của LTOVAL1.

Ý định LTOVAL1 giữ nguyên: toàn bộ renderer, raster, geometry track và asset/pin không đổi. Không chỉnh checker chữ, công thức shader hoặc dữ liệu để chữa test tài nguyên.

## Thay đổi

- `tests/fixtures/nx82/consumer_runner.mjs:156`: hai comment; dòng 158 chỉ so counters khi `!row.cgroupShared`, cùng phạm vi như guard memory.current hiện hữu. Mọi byte khác của helper giữ nguyên, được đối chiếu trong `final-pinned-proof.json`.
- `tests/cifix125_nx82_memory_events.test.mjs:1`: tự register ở câu đầu, mọi import repo sau đó là dynamic; bốn ca Node gọi validator/classifier thật và inventory gốc. Các đối chứng kiểm membership shared/unknown/exclusive, biên 6656 MiB, signal/deadline/forced teardown, TAP thiếu/sai/skip mới và tài nguyên còn lại.
- `KNOWLEDGE.md:1`: ghi bẫy bộ đếm tổng, bằng chứng và giới hạn tái hiện; giữ toàn bộ byte sổ cũ.
- `docs/CIFIX125_REPORT.md`: báo cáo này, cùng byte với E/CIFIX125_REPORT.md.

## Test oracles updated

Ngoại lệ áp dụng: mục 3 của CIFIX125 cho phép sửa khi “chính test sai”. Không đổi bất kỳ assertion của bốn tệp CI hoặc inventory, kỳ vọng hình học, hash/pin, threshold hay skip.

Duy nhất `tests/fixtures/nx82/consumer_runner.mjs:156` (base) → `:158` (candidate): trước đòi counters bất biến ở cả cgroup dùng chung; sau chỉ đòi khi độc quyền. Bằng chứng đúng phạm vi đã tồn tại trong `tests/fixtures/nx80/memory.mjs:10` (“memory.current includes unrelated CI lanes and page cache… only if every cgroup process belongs to its tracked tree”), test hợp đồng `tests/nx80_queue_fixture_isolation.test.mjs:213`, và chính guard NX82 `consumer_runner.mjs:155`. `docs/CIFIX113_REPORT.md:20` cũng ghi chính sách ngân sách riêng của cây được sở hữu. Bộ đếm events có cùng phạm vi cgroup, không có attribution PID; khác biệt số 73 không chứng minh một consumer vi phạm.

| Trường hợp qua validator thật | Trước | Sau |
| --- | --- | --- |
| Consumer hoàn tất, RSS thấp, shared/unknown, max 0→73 | từ chối sai | chấp nhận |
| Cgroup độc quyền, max 0→73 | từ chối | từ chối |
| RSS riêng = 6656 MiB / 6656 MiB + 1 byte | chấp nhận / từ chối | giữ nguyên |
| Sole-tenant peak vượt 6656 MiB dù có sample shared | từ chối | từ chối |
| Signal, timeout, forced teardown, TAP thiếu/sai, skip mới, leak | từ chối | từ chối |

Counters vẫn lưu nguyên ở telemetry; không hạ ngưỡng, bỏ worker reaping, hoặc chấp nhận child bị ngắt.

## Regression mới: đỏ trên base, xanh sau sửa

```sh
timeout --kill-after=5s 120s node --test --test-concurrency=1 --test-reporter=tap tests/cifix125_nx82_memory_events.test.mjs
timeout --kill-after=5s 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/cifix125_nx82_memory_events.test.mjs
```

Cả hai mode: **base 3 đạt / 1 hỏng / 0 skip, exit 1 → candidate 4 đạt / 0 hỏng / 0 skip, exit 0**. Lỗi base đúng assertion counters ở `validate`, không phải thiếu module/setup. Các file `final-base-{plain,preload}.*`, `final-candidate-{plain,preload}.*` giữ TAP và exit của phiên bản test cuối.

Đối chứng `E/pinned-base` chứa chín module/inventory lấy nguyên blob Git tại base ghim và test cuối: `final-base-{plain,preload}.*` đều 3/1/0. Đối chứng thêm trên **full checkout sạch** `E/base-replay`, HEAD đúng base ghim, chỉ chép nguyên byte test mới tạm thời: `full-base-{plain,preload}.*` tiếp tục 3/1/0, exit 1; sau đó bỏ riêng overlay này và xác nhận checkout sạch. `full-base-regression-proof.json` ghi HEAD, overlay duy nhất, hash và trạng thái sạch; `final-pinned-proof.json` ghi nguồn/hashes module và bốn test gốc. SHA-256 test cuối ở cả base/candidate: `be9321139f6504f9fe15c5fac8e927be2ede68f8fd839cc4ec722594d1b717ad`.

Syntax `node --check` cho hai file JS và `git diff --check` đạt.

## Selector và kiểm sau sửa

**SELECTOR_FULL_SKIPPED**: preview với pinned base quyết định FULL vì helper được 81 test dùng (>40). Spec cấm full suite. `E/select-focused.mjs` dùng đúng `buildGraph/reach/modesOf/stemOf/stemHits` của primer để lấy union từng file đổi, đối chiếu `selectedBeforeFull`, cộng bốn tệp CI và regression mới. Không sửa selector.

Lượt bắt đầu trước khi thêm báo cáo: closure 85/1980; 86 seed sau quarantine; official selection mở rộng thành 142 tệp, thực chạy 141 (`full=no`). `selector-initial-proof.json` ghi đúng input và closure của lượt này; `selector-focused-files.txt` được giữ nguyên byte. Báo cáo thêm đúng một test `tests/v2/nx48_asset_manifest.test.mjs`: chạy riêng theo mode v2 của selector, **54/0/0, exit 0**, `after-report-delta.*`. Đối chiếu cuối: closure 86, 87 seed, 143 expanded, 142 sau quarantine; tập 142 bằng tập 141 ban đầu cộng đúng delta đó, không thiếu coverage. Proof: `selector-final-proof.json`, `selector-coverage-proof.json`.

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX125/tmp timeout --kill-after=10s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX125/selector-focused-files.txt --run --concurrency 1 --test-timeout 900000
```

Hai dòng selector nguyên văn:

```text
TEST_SELECT_INFO base=files changed=86 selected=142/1980 full=no graph_ms=1717 parsed=5641 reparsed=5641
TEST_SELECT pass=1537 fail=33 files=141 ms=2603411 skip=26
```

`base=files` là cách CLI xử lý files-from; các seed được suy ra từ diff với **aaf1e4182**, không dùng local noibo. Có `TEST_SELECT_WAIT 3 slot=4/6`; chờ slot không coi là lỗi. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine `/proc` có sẵn, base/env; CI Linux chạy lại. Giữ mode/preload/headless của test hiện có theo selector. Test/gate mới chỉ Node; không có chứng nhận GPU.

Exit **1**, không timeout; giữ nguyên 33 trạng thái hỏng trên 19 tệp. **31** trạng thái khớp base theo tên/predicate; **2** là leaf/parent NX265 timeout, cùng cơ chế trên base nhưng khác tên ca. `selector-verdict.json` đối chiếu toàn bộ danh sách TEST_SELECT_FAILED, không thiếu tệp; không có lỗi ở helper/test mới của deliverable. Nhóm server đạt **84/0/0**. Raw: `selector-run.stdout`, `selector-run.stderr`, `selector-run.exit`.

26 skip của reporter gồm **25 skip + 1 todo** theo thống kê Node; 25 dòng skip và thống kê todo được lưu trong `selector-skip-lines.txt`. Quarantine watchdog là một tệp loại trước khi chạy, được ghi riêng ở TEST_SELECT_DARWIN_SKIP. Không thêm skip hoặc thay timeout của test cũ.

Lệnh Node của delta v2 (có wrapper timeout):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/v2/nx48_asset_manifest.test.mjs
```

## Các lỗi selector đối chứng trên base

Chỉ replay các tệp thực sự đỏ, trên `E/base-replay` sạch, HEAD đúng base ghim; giữ preload của root/net/v2 và plain cho Pages/other. Không replay toàn bộ selection trên base. Bảy tệp root đầu chạy chung với `timeout --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 FILES`; NX86 bọc 120s, I1e 300s, NX07/NX75 180s. Tên từng FILES và kết quả:

| Tệp dưới tests/ | Base đạt/hỏng/skip | Candidate | Phân loại và chẩn đoán |
| --- | --- | --- | --- |
| cifix73_hermetic_fixtures.test.mjs | 3/1/0 | 3/1/0 | base-red: E10 thiếu contract actgear2/actgear2_rods |
| cifix84_nqoc_env_gate.test.mjs | 1/1/0 | 1/1/0 | base-red: cùng hai E10 rows |
| cifix94_nqocq3_input_contract.test.mjs | 2/1/0 | 2/1/0 | base-red: cùng hai E10 rows |
| e10_hermetic_census.test.mjs | 2/1/0 | 2/1/0 | base-red: cùng hai E10 rows |
| entry1_release.test.mjs | 5/1/0 | 5/1/0 | base-red: include manifest đã có thêm shuttle/match4v4, oracle còn ghim trước đó |
| nx20_hermetic_inputs.test.mjs | 23/3/0 | 23/3/0 | E10 kể trên; base/env: G5b last-bit float arm64 và parent subtest-failed |
| nx225_hermetic_census.test.mjs | 3/2/0 | 3/2/0 | base-red: E10 và child NX20 cùng hai rows |
| nx86_mackit_negative_fixture.test.mjs | 2/4/0 | 2/4/0 | base/env: Python `prctl` không tồn tại trên Darwin |
| v2/i1e_activation.test.mjs | 10/1/0 | 10/1/0 | base/env: `ENOENT scandir /proc` |
| v2/nx07_migration_scope.test.mjs | 1/2/0 | 1/2/0 | base/env: supervisor requires Linux, unsupported platform darwin |
| v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | 2/4/0 | base/env: cùng supervisor; startup witness không được giữ |

11 tệp này: **75 case, 54/21/0** ở cả hai phía; cùng tên và trạng thái từng case. `base-known-comparison.json` ghi đối chiếu; `base-known-signatures.json` kiểm các dấu lỗi cụ thể (hai E10 rows, float −0.7253087079993067/−0.7253087079993069, prctl, /proc, Darwin supervisor). TAP/exit gốc: `base-red-root.*`, `base-nx86.*`, `base-i1e.*`, `base-nx07.*`, `base-nx75.*`. Không gọi thời gian/PID/RSS của các lượt là bằng nhau; không sửa các oracle ngoài nhiệm vụ này.

Các tệp Pages đỏ cũng đã replay nguyên tệp trên base, plain, concurrency=1, timeout test 900000 ms, wrapper 930s. Hai command/argv/cwd/exit chính xác nằm ở `base-red-pages-first.meta.json` (build_pages + CIFIX111) và `base-red-pages-bce.meta.json` (RGCLEAN3b/3c/3e):

| Tệp dưới tests/pages/ | Base đạt/hỏng/skip | Candidate | Chẩn đoán base-red |
| --- | --- | --- | --- |
| build_pages.test.mjs | 32/2/0 | 32/2/0 | HEAD plan có ba text findings; dry-run dừng tại cùng plan (exit 1 thay vì 2) |
| cifix111_rgclean3c_integration.test.mjs | 2/1/0 | 2/1/0 | whole-shipped census còn cùng ba findings |
| rgclean3b_slice.test.mjs | 10/1/0 | 10/1/0 | whole-shipped residual đòi 0, thực tế 3 |
| rgclean3c_slice.test.mjs | 5/1/0 | 5/1/0 | whole-shipped residual đòi 0, thực tế 3 |
| rgclean3e_slice.test.mjs | 9/1/0 | 9/1/0 | cùng ba findings thay vì [] |
| rgclean3n_slice.test.mjs | 9/2/0 | 9/2/0 | cả hai project từ chối cùng row vase:52:20 mới |

Ba finding nguyên văn trên base: `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41`, đều `source-context: UI text sink: source text`. Source/checker này nguyên byte base. Ba lượt base Pages có **75 case, 67/8/0**; mọi tên/trạng thái khớp selector ở `base-pages-first-comparison.json`, `base-pages-bce-comparison.json`, `base-pages-n-comparison.json`; `remaining-base-signatures.json` kiểm các payload cụ thể. Pages selector đã xong: **268/8/1**, cùng các predicate/actual/expected nêu trên. `base-red-pages-n.meta.json` lưu command của tệp thứ sáu.

`tests/tools/tsport_test_select.test.mjs` replay plain: **14/2/0**, cùng selector. `base-tsport.meta.json` lưu argv/cwd/exit, `base-tsport-comparison.json` đối chiếu đủ 16 tên. Đây là base/env: fixture dự kiến jobId khác, nhưng launcher nhận `job=CIFIX125` từ đường dẫn E; ca tiếp theo không match slot nên nhận null. Không sửa fixture/launcher. Gộp 18 tệp đỏ đã đối chiếu: **166 case, 135/31/0** ở cả hai phía.

### NX265: timeout có cùng cơ chế, khác tên ca

Giữ nguyên kết quả selector `tests/qa/nx265_d13_evidence.test.mjs`: **62/2/0**, gồm leaf `nonnumeric triangles` và parent `finite nonnegative measurements`. Lỗi xảy ra ở `spawnSync` timeout **20000 ms**, trước khi assertion giá trị chạy. Trên full base sạch, nguyên tệp cũng **62/2/0**, nhưng leaf là `quality mismatch` và parent `rejects incompatible run schema...`; vẫn `spawnSync ETIMEDOUT` đúng 20 giây. **Không nhận hai lượt này là cùng tên ca hỏng.** Candidate replay nguyên tệp đạt **64/0/0** trong 3,321 s. Logs/meta: `base-nx265.*`, `candidate-nx265.*`.

CLI child thực của NX265 là `tests/qa/fixtures/nx265/fs_probe.mjs` nạp `tools/qa/d13_report.mjs` bằng dữ liệu tổng hợp; không nạp helper NX82. Cả test, probe và reporter nguyên byte base, được ghi hash ở `scope-audit.json`. Đây là timeout dưới tải được thấy cả trên base, không phải lỗi chức năng do guard cgroup của CIFIX125; cũng không tuyên bố đã chữa timeout. Không nới 20 giây, đổi dữ liệu/kỳ vọng, thêm retry hoặc skip vào test. Lượt selector đỏ vẫn được giữ nguyên; CI Linux cần chạy lại.

I1e đã hỏng vì `/proc` nhưng để lại interval child và grandchild của chính lượt chạy. Dọn leaf rồi parent sau khi lỗi đã ghi, ở cả selector và base replay; mỗi signal kiểm mới ancestry tới shell launch của phiên và cwd trong W/E. Không signal worker/selector hoặc PID của job khác; `own-active-processes.json`, `i1e-owned-cleanup.json` giữ receipt. Giữ nguyên lỗi I1e, không tính cleanup tay là test đạt.

## Incidental

Không có incidental edit. Không đổi asset/ASSETS_SHA, tools/ai, source_text_context, pre_c2c_content, build_pages hoặc code game. Không cài/fetch, child agent, push/deploy/release hay restart dịch vụ. Commit trên nhánh `mac/CIFIX125`. `scope-audit.json` xác nhận đúng bốn path thay đổi, nguyên byte các test CI/runtime/checker/asset pin nêu trên, KNOWLEDGE cũ còn nguyên, regression đúng hash đã kiểm, hai báo cáo bằng byte, syntax và diff check đạt. Git sau commit lưu ở `final-git.json`.

STATUS: GO
