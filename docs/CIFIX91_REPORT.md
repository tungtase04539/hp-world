# CIFIX91 — kiểm tra hồi quy CIFIX70 / REL2

## Kết quả trên base ghim

Nhánh làm việc: `mac/CIFIX91`. Base dispatch và mọi diff của job:
`c28a44a791756b2cd2d84ce66661e4c6b9e49676`.
Môi trường: macOS arm64, Node v24.22.2 được host cung cấp; không cài gói hoặc tải mạng.
Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX91` (E).

`tests/pages/cifix70_nx83_inventory.test.mjs` **đã xanh trên
`c28a44a791756b2cd2d84ce66661e4c6b9e49676`**: đúng lệnh CI đạt 2/0/0
(đạt/hỏng/skip), exit 0. Theo mục 1 của nhiệm vụ, giữ nguyên tệp test và mã
đang xanh. Không có bản sửa runtime được suy ra từ một lượt không tái hiện lỗi.

## Đối chiếu nguyên nhân

Đã đọc CLAUDE.md, KNOWLEDGE.md phần CIFIX70/NX83/REL2 và kiểm thử, cùng toàn bộ
tư liệu được cấp qua MAC_ATTACH. Log CI chỉ chứa assertion của supervisor tại
`tests/pages/cifix70_nx83_inventory.test.mjs:18`: child exit 1 thay vì 0.
Không có TAP/row của consumer REL2 trong attachment để xác định assertion con,
signal, abort reason hoặc nguồn lỗi. Không suy lỗi inventory từ exit 1 này.

`culprit.diff` và lịch sử Git thống nhất: merge
`4c7460a296cdc080041a2ef8400ea7c9326e6a21` so với parent thứ nhất
`84a15964e2d5` chỉ thêm `docs/TRJAMDEN_REPORT.md`, 292 dòng. Không đổi mã,
test, fixture, manifest hoặc asset. Đặc tả TRJAMDEN phần A0 cho phép
`NO_CANDIDATE`/report-only khi không chứng minh được giảm mọi cực đại; báo cáo
đã chọn đúng nhánh đó. Không có ứng viên mật độ xe để hoàn nguyên hoặc sửa.

Diff từ merge này tới base dispatch cũng không đổi test đích, consumer REL2,
fixture NX83, builder hoặc manifest Pages. Các thay đổi runtime sau merge nằm
ở `js/net/nametags.js` và `js/net/remote_avatars.js`; không quy một lượt xanh
cho chúng khi chưa có bằng chứng nhân quả.

Checkout detached riêng tại `E/culprit` dùng đúng commit CI nêu và liên kết
chỉ đọc dependency có sẵn. Consumer REL2 trực tiếp đạt 17/0/0, rồi đúng lệnh
CIFIX70 lịch sử đạt 2/0/0. Vì vậy chưa tái hiện được lỗi Linux lịch sử trên Mac,
kể cả tại commit thủ phạm. Không gọi đây là bằng chứng lỗi CI chập chờn, lỗi
môi trường, hoặc lỗi đã được một merge sau sửa; nguyên nhân gốc còn chưa rõ.

## Thay đổi

- `docs/CIFIX91_REPORT.md:1`: ghi kết quả, đối chứng và giới hạn xác minh.
- `KNOWLEDGE.md:1`: ghi bẫy chẩn đoán child exit 1 khi thiếu TAP/row con.
- Runtime, asset/ASSETS_SHA, tools/ai, test cũ và fixture: giữ nguyên.

## Test trước/sau

Mỗi lệnh có deadline. Lệnh kiểm tra chính dùng deadline 900 giây;
checkout lịch sử dùng 180 giây. Các lượt sau dùng TMPDIR/TMP/TEMP riêng trong
E; lượt tái hiện đầu tiên giữ nguyên môi trường mặc định. Không chạy full suite.

| Cây | Lệnh | Đạt/hỏng/skip | Exit | Log tại E |
| --- | --- | --- | --- | --- |
| Base dispatch, trước chỉnh tài liệu | `node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` | 2/0/0 | 0 | `before-cifix70.tap` |
| Commit thủ phạm | `node --test --test-concurrency=1 tests/pages/rel2_release_blockers.test.mjs` | 17/0/0 | 0 | `culprit-rel2.tap` |
| Commit thủ phạm | `node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` | 2/0/0 | 0 | `culprit-cifix70.tap` |
| Cây giao, sau chỉnh tài liệu, plain | `node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` | 2/0/0 | 0 | `after-cifix70-plain.tap` |
| Cây giao, sau chỉnh tài liệu, preload | `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` | 2/0/0 | 0 | `after-cifix70-preload.tap` |
| Base sạch, hai tệp selector lỗi | `node --test --test-concurrency=1 tests/pages/build_pages.test.mjs tests/tools/tsport_test_select.test.mjs` | 46/4/0 | 1 | `base-selector-failures.tap` |

Lượt CI Linux được cấp: 1/1/0, exit 1; không thay số đó bằng số đo Mac.
Không có test nào đổi kỳ vọng, ngưỡng, skip hoặc assertion. Không có oracle cập
nhật và không có incidental edit.

## Regression đỏ trên base

Chưa có regression mới fails-on-base: hành vi được yêu cầu kiểm tra đang xanh
trên base ghim và cả commit thủ phạm tại host này. Không tạo một lỗi setup,
skip, timeout hoặc mutation nhân tạo rồi gọi đó là tái hiện lỗi CI. Yêu cầu
chứng minh regression mới đỏ trên base vì thế chưa được đáp ứng; cần TAP/row
con từ Linux hoặc một đầu vào tái hiện đúng lỗi để hoàn thành phần này.

## Selector và kiểm tra cuối

Lệnh thực tế, TMPDIR/TMP/TEMP đặt về `E/tmp`, deadline 5400 giây bao gồm chờ
test slot toàn Mac:

```text
python3 E/deadline.py 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c28a44a791756b2cd2d84ce66661e4c6b9e49676 --run
TEST_SELECT pass=696 fail=5 files=43 ms=708096 skip=5
```

Exit 1 được giữ nguyên; log `selector-run.log`. Không chạy full suite.

Đã chọn 44/1807 tệp, `full=false`; quarantine Darwin giữ nguyên và bỏ đúng
`tests/fix2fu_watchdog.test.mjs` theo chính sách host, ghi base/env. Chờ slot
1 ms. `SELECTOR_FULL_SKIPPED`: không áp dụng, selector không chọn FULL.
Năm reporter skip có sẵn: một ca cần `R0_OV`, bốn ca NQOC cần gltfpack
library.js/WASM ngoài repo. Chúng tách biệt với một tệp quarantine Darwin và
không được tính là coverage đạt. Giữ nguyên mode chạy của selector; không bật
các lane GPU tùy chọn hoặc bỏ test được chọn vì giới hạn Node-only.

Năm lỗi chọn đều có trên base sạch; không có lỗi mới được quy cho tài liệu:

| Vị trí | Nguyên nhân trùng base | Phân loại |
| --- | --- | --- |
| `tests/pages/build_pages.test.mjs:175` | Cùng danh sách source-context/signage và thiếu tham chiếu `docs/gfx/sampler_budget.json` trong release | base kế thừa |
| `tests/pages/build_pages.test.mjs:449` | Cùng build refusal trả 1, assertion kỳ vọng 2 ở fixture kiểm đăng nhập | base kế thừa |
| `tests/tools/tsport_test_select.test.mjs:136` | Fixture đòi `job=-`; đường dẫn TMPDIR riêng nhận `job=CIFIX91` | base/env |
| `tests/tools/tsport_test_select.test.mjs:157` | Cùng regex metadata trả null rồi đọc `slot` | base/env |
| `tests/v2/i1e_activation.test.mjs:153` | Đọc `/proc` không có trên Mac, sau đó treo interval cleanup | base/env |

`compare-selector-failures.json` so toàn bộ bốn error body đầu với lượt base
46/4/0: trùng 4/4. Chỉ chuẩn hóa tiền tố workspace, ISO timestamp, PID và
metadata wait_ms/held_ms; giữ nguyên tên ca, assertion, giá trị, source findings,
line number và `job=CIFIX91`. Đối chứng không dùng local noibo ref.

`tests/v2/i1e_activation.test.mjs:153` lỗi do `processRows()` trong
`tools/qa/i1_boot_smoke.mjs:285` đọc `/proc` không có trên Mac, rồi interval
cleanup tiếp tục sống sau lỗi. Đối chứng tệp này trên checkout base sạch
`E/base`, cùng preload register, có cùng tên ca và nguyên error body; chỉ
chuẩn hóa tiền tố đường dẫn khi so sánh (`compare-i1e.json`). Node báo 10/1/0;
wrapper dùng deadline 60 giây, exit 124 vì treo cleanup (`base-i1e.tap`). Đây
là base/env, không là lý do NO-GO của deliverable.

Trong selector, để chạy tiếp các tệp còn lại, đã dừng riêng ba tiến trình
fixture Node/esbuild thuộc ca I1e sau khi ca đã lỗi và các assertion còn lại
đã chạy. Worker test tự thoát sau khi fixture đóng; giữ nguyên lỗi thật trong
kết quả selector. Trước từng SIGTERM, kiểm tra ancestry về shell đã khởi chạy
lượt này và cwd thuộc worktree; lưu đầy đủ PID, ancestry, cwd, thời điểm tại
`selector-i1e-stop.json`. Không gửi tín hiệu theo tên, cổng hoặc process group.
Wrapper đối chứng cũng kiểm tra ancestry/cwd trước tín hiệu và từ chối PID
đã thoát hoặc không còn xác minh được.

`identity.json` kiểm SHA-256 của 10 tệp test/fixture/builder/runtime liên quan:
đều nguyên byte so với base dispatch và commit thủ phạm. Checkout base sạch
không có thay đổi tracked sau đối chứng. Không chỉnh source-text/build tool,
allowance, inventory, asset hoặc assertion để lấy kết quả xanh.

`git diff --check` đạt. Phạm vi commit đúng hai tệp tài liệu liệt kê trên;
không có incidental hoặc oracle update. Các lượt test trong bảng chạy trước
commit báo cáo; kiểm tra đúng lệnh CIFIX70 trên HEAD sau commit được lưu riêng
ở `postcommit-cifix70.tap` và `delivery.json` trong E.

Không push, deploy, restart, install, network fetch, sudo, đọc bí mật hoặc dùng
child agent. Chỉ commit trên nhánh riêng. Các đối chứng và checkout riêng được
giữ trong E; không dọn thư mục hoặc tiến trình của job khác.

STATUS: NO-GO: chưa tái hiện lỗi CI; chưa có regression mới đỏ trên base
