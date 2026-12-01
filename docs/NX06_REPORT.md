# NX06 — Hồi quy vòng đời nội thất có giới hạn

Base dispatch/root: `cc356492e8f9e96f6277e0e29789b8d1b97da065`.
Môi trường: Node `v24.21.0`, Linux offline; chỉ sửa harness, không cần browser/GPU.
Bằng chứng: `/work/evidence/nx06/`; mốc bắt đầu và SHA-256 lưu trong `dispatch.json`.

## Nguyên nhân và phạm vi

Harness loại toàn bộ import của controller nhưng thiếu `getV2Enabled` và `createShop4Scene`.
Lần vào mall đầu tiên gọi `roomScene()` → `getV2Enabled()` phát sinh ReferenceError.
`enter()` bắt lỗi, giữ nguyên hành vi production và chờ request `leave`; handler của test đầu tiên
chờ deferred mà thân test chỉ resolve sau `await enter()`. Vì vậy cả hai phía chờ nhau;
toast nằm sau await leave nên chưa xuất hiện tại thời điểm treo. Không phải lỗi import/bootstrap.

`js/interior/index.js` giữ nguyên từng byte (SHA-256
`72804aebbe54f2a18b8258dc4ddd0f651b8bbfa7a4db4dfb56510af1d985039d`).
Không thay fade, hàng đợi request, epoch/account/access authority, routing, renderer hay API.

## Thay đổi

Prelude cấp đủ các binding bị loại cùng import; `getV2Enabled=()=>false` giữ rõ phạm vi mall legacy,
`createShop4Scene` fail nếu vô tình được gọi. Bốn ca vẫn gọi controller thật qua data URL.
Supervisor chỉ chạy tệp lifecycle hiện hữu bằng `process.execPath`, loader và đường dẫn tuyệt đối;
bỏ `NODE_TEST_CONTEXT`, gom TAP/progress/stdout/stderr/exit/signal, kiểm đủ bốn ca thực chạy,
không skip/cancel/TODO và thoát tự nhiên. Reporter nhận `test:dequeue` để biết ca đang chờ trước khi có verdict.

Harness dùng interval handle thật để một timer không được giải phóng vẫn giữ child sống;
callback poll được gọi có kiểm soát và không thể gọi sau clear. Teardown giải phóng deferred thuộc ca,
chờ action, phát pagehide, kiểm dispose/clear, leave, tháo listener window và hook mô phỏng,
rồi mới khôi phục chính xác descriptor global gốc trong finally. Lỗi action được giữ để fail teardown;
toast được ghi ngay với scenario/action/request và kiểm danh sách kỳ vọng. Khi hỏng, context/toast đã có
được chụp trước khi resolve deferred; với vòng chờ gốc, toast chỉ phát sau khi deferred leave được giải phóng.
Mỗi ca có timeout 5 s, action/drain 1.5 s; child deadline 12 s, parent timeout 20 s;
khi hết hạn kill cả nhóm process thuộc child và await close để thu hồi runner.

## Red / green và thu hồi tài nguyên

Các lệnh nghiệm thu chính xác, chạy từ gốc repo:

```sh
timeout 35s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx06_interior_exit.test.mjs
timeout 35s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/interior_lifecycle.test.mjs
```

| Bằng chứng | Exit / thời gian thực | Kết quả |
| --- | --- | --- |
| `red-exact.*` trước sửa tệp hiện hữu | 1 / 12.735 s | Child deadline 12 s, executed=1/completed=0; đúng ca join/leave |
| `red-tap.tap`, thêm `--test-reporter=tap` trước sửa tệp hiện hữu | 1 / 12.772 s | TAP đỏ thật; parent fail=1, cancel/skip=0; cả nhóm child bị kill |
| `red-pristine-exact.tap` trong dispatch tree nguyên vẹn | 1 / 12.708 s | Cùng vòng chờ; không thiếu module/fixture |
| `red-pristine-final.tap`, supervisor cuối trên dispatch tree | 1 / 12.670 s | Vẫn executed=1/completed=0; target SHA trùng dispatch |
| `green-exact.*`, lệnh supervisor cuối | 0 / 2.646 s | Parent 1/1; child tự thoát code=0, signal=null trong 1.917 s; đủ 4/4 |
| `green-lifecycle-exact.*`, lệnh lifecycle cuối | 0 / 1.653 s | 4/4, cancel/skip/TODO=0; bộ đếm teardown toàn 0 |

Hash tệp hiện hữu được đối chiếu trước red; `dispatch.json`, `red-exact.json`, `red-bounded.json`.
Chỉ regression và reporter mới được thêm trước red. Tạo dispatch tree riêng rồi chép helper mới vào;
không restore base đè lên working edits. `dispatch-pristine.json` và `red-pristine-final.json` chứng minh bytes target.

| Ca giữ nguyên | Assertion hành vi | Interval cấp / clear | Tài nguyên đã dispose |
| --- | --- | --- | --- |
| Join chờ leave đang dở | Actions chỉ join/leave trước resolve; join sau cùng vẫn hiện diện | 2 / 2 | 3 |
| Offline và hết lease | Giữ nguyên snapshot khi offline; rejoin cùng location qua authority | 1 / 1 | 2 |
| Thu hồi access / đổi account | Đóng phòng, không tự rejoin; leave mang account cũ | 2 / 2 | 4 |
| Poll lỗi thời | Poll đã gửi thật; phản hồi obsolete không thay phòng mới | 2 / 2 | 3 |

Sau **mỗi** ca: intervals/listeners/views/entrances/hooks/interactions/deferreds/work/requests=0;
kiểm ca trước đã quiesce trước khi bắt đầu ca tiếp theo. Pagehide được phát khi có view đang dùng
hoặc cache; kiểm nó clear interval/dispose scene, rồi tháo rõ hai lifetime listener window.
`teardown-summary.json`, `green-lifecycle-exact.stdout.log` chứa bộ đếm và hai toast kỳ vọng.

Lần prototype red đầu chỉ kill runner, để sót worker PID396. Đã sửa thành process group trước lần red TAP
được nghiệm thu và dọn riêng worker cũ. Probe process ban đầu lọc nhầm `comm=node` thay vì Node24
`MainThread`, được đánh dấu không hợp lệ; `process-audit.json` ghi sửa sai và kiểm không còn worker.
Không dùng phép đếm active handle toàn cục để suy luận cleanup.

## Đối chứng và mutation

Các fixture nhỏ nằm ngoài repo ở `/work/evidence/nx06/fixtures/`; mỗi bản có manifest SHA và diff riêng.
Cùng lệnh supervisor phía trên, thêm `--test-reporter=tap`, cwd là fixture:

| Fixture | Exit / thời gian thực | Bằng chứng |
| --- | --- | --- |
| `binding-only` (dispatch target + đúng hai stub thiếu) | 0 / 2.343 s | 4/4, child tự thoát 1.664 s; xác nhận nguyên nhân chỉ ở harness |
| `missing-binding` (bỏ stub gate khỏi harness đã sửa) | 1 / 2.694 s | Đủ 4 ca thực chạy; timeout action 1.5 s báo pending leave/scenario trước release; toast ReferenceError được ghi; không bootstrap lỗi |
| `retained-interval` (bỏ native clear, vẫn giảm bộ đếm mô phỏng) | 1 / 12.475 s | Cả 4 ca PASS, counters=0 nhưng child không tự thoát; supervisor kill/reap và báo chờ natural exit sau ca cuối |

Xem `mutation-results.json`, `binding-only.tap`, `missing-binding.tap`, `retained-interval.tap` và các `.diff`.
Hai kết quả âm cố ý được giữ nguyên; không có fixture lỗi, runtime lỗi hay timeout-only PASS trong commit.

## Selector, brand và hợp đồng

Trước `--run`: `timeout 60s node /work/attach/primer/test_select.mjs --base cc356492e8f9e96f6277e0e29789b8d1b97da065 --json`
exit 0, chọn 19/1195, `full=false` (`selector-plan.json`). Không chạy full suite.

Lệnh bắt buộc:

```sh
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Exit 1 sau 233.523 s (`selector-run.json`, `selector.stdout.log`, `selector.stderr.log`). Dòng nguyên văn:

```text
TEST_SELECT_FAILED tests/e10_hermetic_census.test.mjs
TEST_SELECT pass=154 fail=1 files=19 ms=231514 skip=14
```

**Toàn bộ lỗi được chọn:** `E10 every pinned Git, host or box input declares its environment contract`.
Replay có giới hạn trên clone Git pristine `/tmp/nx06-base-replay` tại dispatch base:
`timeout 35s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/e10_hermetic_census.test.mjs`
exit 1 / 0.895 s, pass=2/fail=1, cancel/skip=0; trùng đúng 11 mục chưa khai env contract:
`tests/e3c1_contract.test.mjs`, `tests/e3c1_strips.test.mjs`, `tests/gfx_street_data.test.mjs`,
`tests/gfx_xb8a_shaderpin.test.mjs`, `tests/v2/g15d_transit.test.mjs`, `tests/v2/g2d_host.test.mjs`,
`tests/v2/g4b_data.test.mjs`, `tests/v2/g5a_data.test.mjs`, `tests/v2/g5b_integration.test.mjs`,
`tests/v2/g5d_acceptance.test.mjs`, `tests/v2/g7_rules.test.mjs`.
`base-e10-git.tap`, `base-e10-comparison.json` chứng minh lỗi kế thừa, không sửa ngoài scope.
Lần thử `base-e10.tap` thiếu metadata Git nên không dùng làm bằng chứng hành vi.
14 skip kế thừa gồm R0_OV/R0_ATTACH (2), Git storage pin thiếu (4), Python/Pillow thiếu (8);
không có skip trong các ca NX06/lifecycle. Không suy diễn rằng đầu vào thiếu đã được kiểm đạt.

Sau commit implementation, chạy kiểm nghiệm thu primer:
`timeout 1800s node /work/attach/primer/accept_check.mjs --tag NX06 --tests-timeout-sec 1500 --out /work/evidence/nx06/accept-check.json`.
Exit 0 / 282.714 s: `ACCEPT_SUMMARY ok=1 status=GO fails=-`, uncommitted=0, todo_skip=0,
Provides regex thiếu=0. Hai dòng văn xuôi trong mục Provides chỉ được cảnh báo không machine-checkable;
hai regex thực và bốn REQUIRES đã kiểm độc lập. Trước lần chạy này cũng đọc plan cuối `full=false`, cùng base, cùng 19 tệp.
Lần selector lồng trong checker có thêm một lỗi biến thiên; dòng nguyên văn trong `accept-check.json`:

```text
TEST_SELECT_FAILED server/test/i1g_harness.test.js
TEST_SELECT_FAILED tests/e10_hermetic_census.test.mjs
TEST_SELECT pass=153 fail=2 files=19 ms=232051 skip=14
```

Ca thêm: `I1g own ephemeral server discovers all I1 services, authenticates generated actors and flushes before stop`,
assertion `rows.some(r=>r.kind==='action'&&r.action==='catalog')` tại `server/test/i1g_harness.test.js:48`.
Checker replay từng tệp lỗi trên worktree base có dependency và phân loại cả hai là preexisting;
không có lỗi mới hay chưa phân loại (`tests.classified` trong `accept-check.json`).
Replay riêng ca catalog trên clone base bằng
`timeout 120s node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='I1g own ephemeral server' test/i1g_harness.test.js`
(cwd `/tmp/nx06-base-replay/server`) lại đạt 3/3 lượt, lần lượt 29.361 / 21.690 / 19.980 s
(`base-i1g-catalog.json`, `base-i1g-catalog-{1,2,3}.tap`). Vì vậy không tuyên bố ca này hỏng ổn định;
giữ cả kết quả fail/pass. Bytes test/bot server trùng base (`inherited-target-byte-identity.json`),
ngoài phạm vi NX06. Báo cáo phân biệt rõ lần selector đầu chỉ lỗi E10 với lần kiểm sau có cả I1g.
Replay cả tệp I1g trên clone base cũng đạt 5/5 trong 48.316 s:
`timeout 120s node --test --test-concurrency=1 --test-reporter=tap test/i1g_harness.test.js`, cùng cwd server
(`base-i1g-file.json`, `base-i1g-file.tap`). Không xoá các kết quả trái chiều hoặc khẳng định đã tìm nguyên nhân I1g.
Kiểm nghiệm thu sau commit bổ sung báo cáo được lưu riêng trong `accept-check-final.json` và log cùng tên;
implementation/test bytes giữ nguyên so với commit `4c8c982` đã được kiểm đầy đủ.

`timeout 120s node tools/ci_brand_grep.mjs --json`: exit 1 / 53.826 s, hai hit có sẵn tại
`js/gfx/lod/horizon_data.js:1556` và `js/gfx/profile.js:4`; bytes cả hai trùng base, ngoài phạm vi.
Không có hit trên đường dẫn thay đổi. Quét rõ từng tệp sửa bằng `scanBrandText`/`brandHits` với allowlist rỗng
cũng có 0 hit (`brand.json`, `brand-changed-files.json`, `brand-explicit-changed.json`); không thêm exemption.

REQUIRES 4/4 đạt bằng JS `RegExp(m)` trên tệp cuối; Provides 2/2 đạt bằng đúng `timeout 10s rg -n`:

```sh
timeout 10s rg -n 'export\s+function\s+initInteriors\b' js/interior/index.js
timeout 10s rg -n 'nx06_interior_exit|NX06' tests/net/nx06_interior_exit.test.mjs
```

`contracts.json` giữ đầy đủ regex/lệnh/exit. `initInteriors`, `getV2Enabled`, prelude và loader register đều giữ hợp đồng.
Không đổi world/render, không cần diag/GPU; không có runtime reproducer production nên không sửa runtime.

## Phạm vi và bàn giao

Năm đường dẫn thay đổi, đều thuộc allowlist:

- `tests/net/interior_lifecycle.test.mjs`
- `tests/net/nx06_interior_exit.test.mjs`
- `tests/net/fixtures/nx06/harness.mjs`
- `tests/net/fixtures/nx06/progress-reporter.mjs`
- `docs/NX06_REPORT.md`

Scope proof lưu cả `git diff --name-only "$DISPATCH_BASE"`, `git ls-files --others --exclude-standard`
và `git diff --stat "$DISPATCH_BASE"`, gồm tệp mới/staged (`scope-unstaged.json`, `scope-final.json`).
`git diff --check` đạt. Tự rà từng acceptance trong `/work/evidence/nx06/self_review.md`;
nghiệm thu sau commit lưu `accept-check.json` và log tương ứng.
Lỗi E10, I1g biến thiên, hai brand hit và 14 env skip ở trên vẫn tồn tại ngoài phạm vi; NX06 không thêm lỗi kiểm thử.

## NX06 (2026-11-08)

Ghi chú sẵn để tích hợp viên append vào KNOWLEDGE.md (tệp này không bị sửa):
Khi chạy controller qua data URL sau loại import, phải cấp đủ binding (gồm v2 gate tắt rõ ràng).
Catch-and-leave có thể che lỗi harness bằng deferred leave; ghi context trước khi giải phóng deferred,
chờ mọi action và kiểm toast. Giả interval phải cấp/clear handle thật; pagehide không tự gỡ lifetime
listeners. Giám sát tiến trình con với NODE_TEST_CONTEXT đã bỏ, đếm ca thực chạy và yêu cầu thoát tự nhiên.

STATUS: GO
