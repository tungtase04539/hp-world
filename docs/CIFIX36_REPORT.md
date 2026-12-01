# CIFIX36 — I1f HTTP / NX76 ownership, vòng 2

Base hiện tại: `8ff574b8d1ee4f21e0ea84e791a6759741230189`, worktree sạch khi bắt đầu; Node `v24.21.0`. Commit mã: `3146014`. Đã đọc primer trước, `docs/CIFIX23_REPORT.md`, luật repo, KNOWLEDGE liên quan và toàn bộ tư liệu CIFIX36 cần cho hai tệp. Không truy tìm hoặc dựng lại tổ tiên noibo. Bằng chứng được lưu dần tại `/work/evidence/cifix36/`.

**Kết quả tái hiện trên base:** I1f **đã xanh trên `8ff574b8d1ee4f21e0ea84e791a6759741230189`**, 5 đạt / 0 hỏng / 0 skip bằng đúng lệnh CI. Giữ nguyên tệp test và mã nghiệp vụ. NX76 chạy nguyên lệnh có 0 đạt / 8 hỏng / 0 skip: tất cả hỏng ở before hook khởi động NX08, chưa tới assertion chức năng.

**Nguyên nhân lỗi tái hiện và bản sửa:** `tests/v2/fixtures/nx08/bootstrap.mjs:84` mặc định tạo output trong `os.tmpdir()`; `session.mjs` cũ sinh `chrome-pipe.sh` tại output rồi giao nó cho Playwright làm executable. `/tmp` của hộp có `noexec`, nên chmod không giúp được. Đối chứng trực tiếp trước sửa ghi rõ `spawn /tmp/cifix36-noexec-…/chrome-pipe.sh EACCES`, exit 1 (`noexec-before/session/game-shot.log`). Đặt `NX08_OUT` dưới `/work` trước sửa cho đủ 8/8 đạt, xác nhận lỗi khởi động này chặn đường mặc định. Đây chỉ là đối chứng; không dùng env override để nghiệm thu bản vá.

CIFIX23 mới ghi cách đổi `NX08_OUT`, nên lệnh nguyên văn vẫn hỏng trên hộp hiện tại. CIFIX36 sửa phần thực thi fixture:

- `tests/v2/fixtures/nx08/session.mjs:13`: dùng launcher cố định trong checkout, không sinh executable ở output.
- `tests/v2/fixtures/nx08/session.mjs:19`: truyền `NX08_NODE=process.execPath` chỉ cho game-shot owner, để launcher dùng đúng Node như trước.
- `tests/v2/fixtures/nx08/chrome-pipe.sh:1`: tệp thường mode `100755`, exec đúng `pipe.mjs`, giữ nguyên từng đối số Chromium và pipe FD. Checkout `/work/repo` cho phép thực thi; output `/tmp` chỉ chứa dữ liệu/log.
- `KNOWLEDGE.md:2372`: bổ sung bẫy và cách sửa mặc định, không xoá kết quả lịch sử CIFIX23.

Sau sửa, **đúng hai lệnh CI, không đặt `NX08_OUT`, đạt 13 / 0 / 0**. Đối chứng trực tiếp sau sửa vẫn đặt output ở `/tmp` có `noexec`: READY và CDP thật hoạt động, `sessionCount=1`, dừng bằng FINISH, session exit 0, owner đã thoát (`noexec-after/result.json`). Giữ nguyên owner game-shot, `pipe.mjs`, bridge, kiểm tài khoản, cleanup hậu duệ, timeout và mọi assertion.

**Đối chiếu NXKb và giới hạn kết luận:** `orig_spec.md` yêu cầu “Add semantic ordinal-standing and cup-division badges” và “do not redesign ranking or reinterpret a placing as a career rank”. `culprit.diff` thay G14 models/renderers, rep/cups consumers và CSS; không thay NX08 session/launcher, PGlite, đường HTTP hay quản lý tiến trình. I1f import G14 qua `js/v2/integration/jobs.js:26`; NX76 dùng G14 tại Shop4. Đồ thị import có đường dẫn cố định không ghi nhận đường tới rep/cups trong hai ca đích (`nxkb-import-paths.json`; đây là phân tích nguồn, không phải coverage chạy).

Không hoàn nguyên hoặc sửa huy hiệu NXKb để đoán chữa signal. `baseline.json` và `unchanged-files-after.json` xác nhận SHA-256 nguyên vẹn của cả hai test đích, ba tệp JS runtime NXKb và hai tệp CSS. Không đổi kỳ vọng, giá trị ghim, ngưỡng, skip hoặc điều kiện bỏ qua; không cần ngoại lệ sửa test. Hai tệp fixture thay đổi cơ chế khởi động, không thay nội dung kiểm thử.

Log CI đính kèm là **I1f 0 đạt / 1 hỏng / 0 skip, NX76 2 đạt / 1 hỏng / 0 skip, đều `SIGKILL`**. Không tái hiện được signal này trên base hoặc bản sửa. `memory.events` của chính các lượt hộp không có OOM kill; tư liệu CI không có số liệu đủ để kết luận OOM hay cơ chế gây kill trong NXKb. Bản sửa launcher chứng minh khắc phục lỗi noexec hiện tại, **chưa chứng minh khắc phục SIGKILL mà CIFIX36 được giao xử lý**. Vì vậy không đổi kết luận nguyên nhân của CI thành lỗi môi trường chỉ dựa vào kết quả hộp.

**Lệnh và kết quả**, từ gốc repo, không cài dependency:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1f_http.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs
# Đối chứng trước sửa, không phải lệnh nghiệm thu:
NX08_OUT=/work/evidence/cifix36/nx76-runtime node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs
# Hồi quy consumer dùng cùng NX08 sau sửa, không env override:
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx08_phone_contract.test.mjs
node --check tests/v2/fixtures/nx08/session.mjs
sh -n tests/v2/fixtures/nx08/chrome-pipe.sh
git diff --check
# Tập kiểm tra liên quan do primer chọn:
timeout 2100s node /work/attach/primer/test_select.mjs --base 8ff574b8d1ee4f21e0ea84e791a6759741230189 --run
# Hai lỗi selector được đối chứng riêng trên worktree snapshot base đã có:
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
node --test --test-concurrency=1 tests/qa/nx153_telemetry.test.mjs
```

| Lượt | I1f đạt / hỏng / skip; exit | NX76 đạt / hỏng / skip; exit |
| --- | --- | --- |
| Base, nguyên lệnh CI | 5 / 0 / 0; 0 | 0 / 8 / 0; 1 (before hook) |
| Base, chỉ đổi NX08_OUT để đối chứng | — | 8 / 0 / 0; 0 |
| Sau sửa, nguyên lệnh CI | 5 / 0 / 0; 0 | 8 / 0 / 0; 0 |

Log trước/sau: `before-i1f-http.tap`, `before-nx76-ownership.tap`, `diagnostic-nx76-runtime.tap`, `after-i1f-http.tap`, `after-nx76-ownership.tap`; mỗi lượt có tệp `.exit`, số đếm tổng hợp trong `test-results.json`. Các log giữ nguyên định dạng stdout của lệnh CI. Kiểm cú pháp Node/shell và `git diff --check` đạt.

Hồi quy `tests/v2/nx08_phone_contract.test.mjs` sau sửa đạt **4 / 0 / 0**, exit 0, bằng nguyên lệnh không env override (`after-nx08-contract.tap`). Các child thật phải chạy substantive assertions, không skip/cancel/todo/fail và exit 0 mới cho phép ca ngoài đạt; cups thực thi 96/96, fleet 4/4, catalogue cũng qua cổng này. Một Chromium tại một thời điểm. Không đo hiệu năng/GPU hay dựng thế giới.

Selector chọn **47/1.414 tệp, `full=no`** (`test-select-plan.json`), chạy hết và exit 1. Dòng kết quả nguyên văn trong `test-select.log`:

```text
TEST_SELECT pass=671 fail=6 files=47 ms=1120452 skip=20
```

Nhóm v2 đạt 168 / 0 / 0. Cả sáu lỗi selector đều có sẵn trên snapshot base, đã chạy lại riêng và so đúng tên/nội dung:

- E10 census: base 2 / 1 / 0, trùng lỗi `tests/npc5/nk1b.test.mjs: host path` trên candidate (`base-e10-census.tap`).
- NX153 telemetry: base 12 / 5 / 0, trùng năm tên test trên candidate; Git object ghim `63f855fcbf65622f42e717c4e9eb816a7bc91f84` không có trong hộp (`base-nx153-telemetry.tap`). Không tìm hoặc phục dựng object đó.

`preexisting-failures.json` xác nhận tập tên lỗi base/candidate bằng nhau, không có tên lỗi mới. Worktree đối chứng chỉ dùng snapshot dispatch `8ff574b` có sẵn và đã gỡ; không dò merge thủ phạm. `test-select-results.json` giữ số tổng/exit và hai tệp lỗi. 20 skip được giữ riêng, không tính là pass: 2 input ring chưa bật (`R0_OV`/`R0_ATTACH`), 4 input Git asset/audio thiếu, 8 ca thiếu Python+Pillow và 6 ca shell Mac (`selected-skips.txt`). Không cài thêm gói hoặc sửa điều kiện skip.

Chỉ chạy hai tệp đích, hồi quy NX08 và tập phụ thuộc do primer chọn; không chạy toàn bộ bộ test. `scope-audit.json` xác nhận đúng bốn tệp thường trong phạm vi, launcher mode `100755`, test đích/NXKb nguyên byte; `git diff --check` đạt. Lệnh nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX36 --spec /in/task.md --tests-timeout-sec 2400 --out /work/evidence/cifix36/accept_check.json`, log `accept_check.log`. Với báo cáo NO-GO, cổng này chỉ kiểm cấu trúc báo cáo, không chạy lại selector; bằng chứng chạy test là các log và số đếm nêu trên.

Không đổi asset/ASSETS_SHA, tools/ai, package/lockfile hoặc cấu hình; không push/deploy. Không sửa mã chạy NXKb khi chưa có bằng chứng lỗi của nó. Phần còn thiếu để đóng hồi quy CI là tái hiện/giải thích SIGKILL tại hai tệp đích; không coi bản sửa noexec riêng là bằng chứng cho signal đó.

STATUS: NO-GO: chưa tái hiện hoặc xác định nguyên nhân SIGKILL của CI; đã sửa riêng lỗi khởi động NX76 trên noexec
