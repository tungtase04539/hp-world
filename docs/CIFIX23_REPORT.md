# CIFIX23 — kiểm lại hai hồi quy CI của NXKb

Base: `2c7b01902a7e209b2a1ef857d797ad62deb4b4be`, worktree sạch lúc bắt đầu; Node `v24.21.0`, Chromium `/usr/bin/chromium`, Playwright có sẵn. Đã đọc primer trước, luật repo, phần KNOWLEDGE liên quan, `orig_spec.md`, `culprit.diff`, `failures.txt` và `ids.txt` được đính kèm. Không tìm tổ tiên hoặc dựng lại lịch sử noibo. Bằng chứng: `/work/evidence/cifix23/`.

**Kết quả trên base hiện tại:**

- `tests/v2/i1f_http.test.mjs`: **đã xanh trên 2c7b01902a7e209b2a1ef857d797ad62deb4b4be**, 5 đạt / 0 hỏng / 0 skip ngay lần chạy đúng lệnh CI.
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`: **đã xanh trên 2c7b01902a7e209b2a1ef857d797ad62deb4b4be**, 8 đạt / 0 hỏng / 0 skip khi đặt thư mục bằng chứng NX08 trên mount cho phép thực thi. Lần đầu chạy không đặt biến này có lỗi môi trường riêng, được giữ nguyên và giải thích dưới đây.

Theo mục 1 của CIFIX23, giữ nguyên cả mã chạy và test. Không có bản vá runtime cần áp dụng trên snapshot này; không xác định được thay đổi trung gian nào đã khiến hai tệp xanh lại.

**Nguyên nhân và đối chiếu NXKb:** CI đính kèm ghi `SIGKILL`: I1f 0 đạt / 1 hỏng / 0 skip; NX76 2 đạt / 1 hỏng / 0 skip rồi tiến trình test bị giết. Hai lần chạy trên mã hiện tại chưa tái hiện tín hiệu đó. Chỉ từ log này không đủ chứng minh lỗi logic, thiếu bộ nhớ hoặc nguyên nhân gốc trong NXKb; không quy lỗi CI cũ cho môi trường hiện tại.

Đặc tả NXKb yêu cầu “Add semantic ordinal-standing and cup-division badges” và “do not … reinterpret a placing as a career rank”. Phần runtime trong `culprit.diff` thêm hai model/renderer và dùng chúng tại rep/cups. Các phần đó vẫn hiện diện: `js/ui/v2kit.js:157`, `:163`, `:365`, `:369`; `js/phone/rep.js:148`, `:151`, `:153`; `js/v2/cups_tab.js:114`, `:123`, `:128`. Không hoàn nguyên NXKb, sửa công thức nghề, thưởng, ownership hay thay đổi kỳ vọng để làm xanh test.

**Bẫy môi trường đã chứng minh:** lần chạy NX76 đầu tiên hỏng cả 8 test ở before hook với `NX08 session startup failed`, trước các assertion chức năng. `tests/v2/fixtures/nx08/bootstrap.mjs:84` mặc định chọn `os.tmpdir()`; `tests/v2/fixtures/nx08/session.mjs:13` sinh script `chrome-pipe.sh` tại đó và `:19` giao nó làm executable của Chromium. Trong hộp này `/tmp` có `noexec`, còn `/work` cho phép thực thi (`mount-options.txt`). Chạy riêng chính `session.mjs` với `NX08_OUT` dưới `/tmp` giữ được lỗi cụ thể `spawn /tmp/cifix23-noexec-…/chrome-pipe.sh EACCES` trong `noexec-session/game-shot.log`, exit 1. Đặt `NX08_OUT=/work/evidence/cifix23/nx76-baseline` cho cùng lệnh test đạt đủ 8 test, gồm G8 QueueCard thật và hai ca lỗi authority. Biến này chỉ chọn nơi lưu bằng chứng/session; không bỏ test, đổi timeout hay thay assertion. Đây là lỗi khởi động khác lỗi `SIGKILL` của CI.

**Lệnh đã chạy**, từ gốc repo, mỗi tệp riêng và chỉ một Chromium tại một thời điểm:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1f_http.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs
# Chạy lại nguyên lệnh NX76, chỉ chọn nơi lưu bằng chứng trên /work:
NX08_OUT=/work/evidence/cifix23/nx76-baseline node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs
# Đối chứng nguyên nhân lỗi khởi động, không sửa repo:
proof_dir=$(mktemp -d /tmp/cifix23-noexec-XXXXXX)
NX08_OUT="$proof_dir" node tests/v2/fixtures/nx08/session.mjs
# Kiểm cuối sau khi viết tài liệu:
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1f_http.test.mjs
NX08_OUT=/work/evidence/cifix23/nx76-final node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs
timeout 600s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
git diff --check
```

| Lượt | I1f đạt / hỏng / skip; exit | NX76 đạt / hỏng / skip; exit | Bằng chứng |
| --- | --- | --- | --- |
| CI đính kèm, ad37da5 | 0 / 1 / 0; 1 (`SIGKILL`) | 2 / 1 / 0; 1 (`SIGKILL`) | `/work/attach/CIFIX23-in/failures.txt` |
| Base, lệnh nguyên văn | 5 / 0 / 0; 0 | 0 / 8 / 0; 1 (before hook, `/tmp` noexec) | `before-i1f_http.tap`, `before-nx76_phone_fixture_ownership.tap` |
| Base, NX08_OUT dưới /work | — | 8 / 0 / 0; 0 | `before-nx76-with-evidence.tap`, `nx76-baseline/` |
| Sau tài liệu, runtime/test giữ nguyên | 5 / 0 / 0; 0 | 8 / 0 / 0; 0 | `after-i1f_http.tap`, `after-nx76_phone_fixture_ownership.tap`, `nx76-final/` |

Hai tệp đích đạt tổng 13 / 0 / 0 cả trước và sau khi viết tài liệu với NX08_OUT dưới /work; `test-results.json` lưu số đếm và exit từng lượt. Selector của primer chọn thêm 20 tệp do đọc/quét KNOWLEDGE và báo cáo (`selected=20/1389`, `full=no`, kế hoạch trong `test-select-plan.json`). Chỉ chạy tập này, không chạy cả bộ. Kết quả nguyên văn, exit 0, `test-select.log`:

```text
TEST_SELECT pass=254 fail=0 files=20 ms=466485 skip=11
```

11 skip không được tính là pass: thiếu `R0_OV` (1), thiếu Git asset/audio pin cho kiểm Pages/deploy (4), các ca shell của bộ Mac-port báo SKIP (6). Không phục dựng Git asset, tìm đăng nhập hoặc sửa điều kiện skip. `git diff --check` đạt. Lệnh nghiệm thu bắt buộc sau commit là `node /work/attach/primer/accept_check.mjs --tag CIFIX23 --tests-timeout-sec 900 --out /work/evidence/cifix23/accept_check.json`; nhật ký lưu tại `accept_check.log`.

**Tệp thay đổi:** `KNOWLEDGE.md:2353` ghi bẫy noexec/NX08 và cách giữ bằng chứng; `docs/CIFIX23_REPORT.md:1` ghi chẩn đoán, lệnh và kết quả. Không test nào được thêm/sửa/xoá/skip/nới ngưỡng/đổi kỳ vọng. Manifest `unchanged-files-before.json` và `unchanged-files-after.json` kiểm SHA-256 hai tệp test cùng ba tệp JS runtime của NXKb. Không đổi asset, ASSETS_SHA, tools/ai, dependency hoặc cấu hình; không push/deploy.

STATUS: GO
