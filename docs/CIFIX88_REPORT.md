# CIFIX88 — hồi quy drift khóa đồng phục NQ

Base ghim và HEAD lúc tái hiện: `efcdc6b6ad5201ea861eec36a984c4438bb143a7`. Nhánh sở hữu: `mac/CIFIX88`. Máy: macOS arm64, Node v24.22.2 được cấp sẵn. Bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX88`.

## Nguyên nhân gốc và sửa chữa

Merge NQOD2 `7b0a9ffce026c19d9e98711dca8bd7bd0aedf922` thay literal cục bộ trong `js/nq/role/uniform.js` bằng import `NQ_LOOK_STORAGE` từ `js/shared/nq_looks.js`. Khóa vẫn là `hp3d.nq.uniform.v1`; D1 và D2 thực sự đọc/ghi cùng khóa. `culprit.diff:294,308–328` trong MAC_ATTACH chứng minh thay đổi này. Đây là thay đổi nguồn khai báo, không phải migration khóa hoặc đổi dữ liệu pack.

`tools/schoolpack/validate.mjs` vẫn đọc literal từ consumer cũ nên so khóa pack với `undefined`, tạo lỗi chặn `/legacy/storageKeys/uniform legacy_drift`. `sp_nq_pack` và `sp_scaffold` cùng thất bại do lỗi validator đó; `sp_nq_drift` còn có một oracle độc lập ghim vị trí literal đã hết hiệu lực.

- `tools/schoolpack/validate.mjs:332`: đối chiếu literal uniform tại module chung hiện hành. Giữ nguyên regex, phép so bằng, mã lỗi, kiểm các khóa khác và cơ chế `read(..., {live:true})` cho workspace riêng/fallback về checkout.
- `tests/schoolpack/sp_nq_drift.test.mjs:18`: đổi duy nhất đường dẫn nguồn của khóa uniform; bằng chứng ngoại lệ bên dưới.
- `tests/schoolpack/cifix88_uniform_storage.test.mjs:1`: regression mới tự nạp register trước các import repo, chạy được plain và preload. Ca ở dòng 15 dùng controller D2 và reader D1 thật để kiểm khóa pack, đọc preference, hai dạng ghi `{on}`/`{on,look}` và mặc ngoài trường khi cưỡi xe; sau đó chạy validator thật. Ca ở dòng 42 kiểm workspace có module chung, từ chối khóa chung sai phiên bản/sai tên/rỗng và khóa pack sai, kể cả consumer cũ còn chứa literal hợp lệ.
- `KNOWLEDGE.md:1`: ghi bẫy đối chiếu nơi khai báo thay vì nơi dùng hằng chung.

Không sửa mã controller/selector NQOD2, nội dung/asset/ASSETS_SHA, identity, server, tools/ai hoặc bộ kiểm tra chữ. Không cài gói, fetch mạng, dùng child agent, push, deploy hay restart dịch vụ.

## Test oracles updated

Chỉ sửa oracle `tests/schoolpack/sp_nq_drift.test.mjs:18`, test “legacy storage, cells, event and supplementary literal keys equal live NQ”. Trước: `uniform: 'js/nq/role/uniform.js'`; sau: `uniform: 'js/shared/nq_looks.js'`. Giá trị storage trước → sau vẫn `hp3d.nq.uniform.v1` → `hp3d.nq.uniform.v1`. Assertion `source(file).includes("'" + l.storageKeys[k] + "'")` ở dòng 19 giữ nguyên; mọi assertion/count/flag/site/server/storage khác giữ nguyên. Không sửa `sp_nq_pack.test.mjs` hoặc `sp_scaffold.test.mjs`.

Căn cứ chủ đích được giao trong đặc tả gốc NQOD2 qua MAC_ATTACH:

> Storage `hp3d.nq.uniform.v1` (= D1 `NQ_LOOK_STORAGE`, read by D1 `readSavedNqLook` → `{on, look}`)

Đây là `orig_spec.md:11`; A0 ở dòng 40 yêu cầu `NQ_LOOK_STORAGE`/`readSavedNqLook` tại `js/shared/nq_looks.js`, và TASK 2 dòng 50 yêu cầu giữ `{on}` trước khi chọn look, rồi ghi chính xác `{on, look: effective token}`. Diff thủ phạm nhập binding chung và dùng nó cho cả `getItem`/`setItem`; nguồn hiện tại là `uniform.js:5,147,153`, khai báo/reader D1 tại `nq_looks.js:4,20`. Vì vậy yêu cầu literal nằm trong consumer là oracle sai: thêm lại khóa trùng ở controller sẽ tạo hai nguồn cho cùng hợp đồng. Đường dẫn mới kiểm đúng nơi khai báo, vẫn bắt đổi khóa; regression mới chứng minh cả hành vi thật và đối chứng âm.

## Tái hiện và kiểm tra tập trung

Mỗi lệnh dưới chạy riêng từ gốc worktree, có timeout 300 giây; `TMPDIR` trỏ E/tmp để scratch thuộc job. Các số là đạt/hỏng/skip. Base sạch được chạy trước khi sửa validator/oracle; không tệp CI nào đã xanh trước sửa.

| Lệnh | Base trước sửa | Sau sửa |
| --- | --- | --- |
| `node --test --test-concurrency=1 tests/schoolpack/sp_nq_drift.test.mjs` | 5/1/0, exit 1 | 6/0/0, exit 0 |
| `node --test --test-concurrency=1 tests/schoolpack/sp_nq_pack.test.mjs` | 2/1/0, exit 1 | 3/0/0, exit 0 |
| `node --test --test-concurrency=1 tests/schoolpack/sp_scaffold.test.mjs` | 5/1/0, exit 1 | 6/0/0, exit 0 |
| `node --test --test-concurrency=1 tests/schoolpack/cifix88_uniform_storage.test.mjs` | 0/2/0, exit 1 | 2/0/0, exit 0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schoolpack/cifix88_uniform_storage.test.mjs` | 0/2/0, exit 1 | 2/0/0, exit 0 |

Ba tệp CI: tổng 12/3/0 → 15/0/0. Regression fails-on-base chạy nguyên test mới với validator base ngay trước patch; cả hai lỗi là assertion nhận đúng một `legacy_drift` thay vì danh sách rỗng, không phải lỗi import/fixture. Hai mode sau sửa đều 2/0/0. Nhật ký: E/`before-*.tap`, `base-new-*.tap`, `after-*.tap`; tổng có máy đọc tại `focused-results.json`.

## Hồi quy do selector chọn

Lệnh bắt buộc (timeout 5400 giây, đủ thời gian chờ test slot):

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX88/tmp timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base efcdc6b6ad5201ea861eec36a984c4438bb143a7 --run
```

Kế hoạch cuối gồm đủ năm tệp thay đổi: 72/1800 tệp, `full=no`; thực thi 71 tệp. Dòng kết quả nguyên văn, exit 1:

```text
TEST_SELECT pass=1007 fail=17 files=71 ms=906978 skip=15
```

Selector tự in `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` vì fixture `/proc` có thể để lại con trên macOS; đây là **base/env**, laptop CI chạy lại trên Linux. Một tệp quarantine này khác với 15 ca skip trong các tệp đã chạy. Không bỏ test trình duyệt do giới hạn Node: tệp NXJc được chạy nguyên trạng qua gpulock, cả candidate và base cùng timeout lease sau khoảng 180 giây, trước khi mở Chromium (`browserLaunches=0`); không có bằng chứng GPU/hình ảnh được tuyên bố. Không chạy full suite, không cần `SELECTOR_FULL_SKIPPED` vì `full=no`.

Chạy đối chứng **chỉ bảy tệp bị lỗi** bằng `timeout 5400s python3 E/base_compare.py`. Script sao lưu đúng năm tệp của candidate, lấy byte tracked từ base ghim, bỏ hai tệp mới của job và xác nhận `git status --porcelain` rỗng trước khi chạy. `finally` phục hồi nguyên byte/mode cả năm tệp. Không tạo checkout dùng ref noibo. Lệnh từng tệp có dạng `node [--import ./tests/net/register.mjs] --test --test-concurrency=1 --test-reporter=spec <file>`: preload cho NX86 và các tệp v2, plain cho Pages/F2. Mỗi tệp có hạn 600 giây, riêng NXJc 1900 giây. Cwd, argv, exit, thời gian và số ca đầy đủ tại E/`base-selected-results.json`; trạng thái base sạch và phục hồi tại `base-comparison-state.json`, `base-candidate-restored.json`.

| Tệp selector hỏng | Hỏng candidate | Base đạt/hỏng/skip | Nguyên nhân khớp |
| --- | ---: | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | 2/4/0 | **base/env**: Python gọi Linux `prctl`, macOS không có symbol |
| `tests/pages/build_pages.test.mjs` | 2 | 32/2/0 | Có sẵn trên base: cùng danh sách 43 lỗi source-context trong nguồn ngoài phạm vi; gate dựng và deploy cùng từ chối |
| `tests/tools/tsport_test_select.test.mjs` | 2 | 14/2/0 | **base/env**: fixture đòi `job=-`, scratch E/tmp được nhận diện `job=CIFIX88`; parser fixture không tìm thấy row tương ứng |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | 0/2/0 | **base/env**: cùng `GPU lock timeout`, ba slot đang bận; chưa mở Chromium |
| `tests/v2/i1e_activation.test.mjs` | 1 | 10/1/0 | **base/env**: `ENOENT`, `scandir '/proc'` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | 1/2/0 | **base/env**: supervisor yêu cầu Linux `/proc` và `prctl`, từ chối darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | 2/4/0 | **base/env**: cùng assertion startup không được giữ và ba lỗi supervisor darwin |

E/`selected-base-comparison.json` xác nhận đủ **17/17** lỗi khớp tên, thông báo và toàn bộ các dòng thêm trong diff assertion, không có lỗi chỉ xuất hiện ở một phía; phần Pages so cả thứ tự/giá trị các diagnostic, không chỉ heading lỗi. E/`compare_failures.py` tái tính đối chiếu từ nhật ký thô. Tổng bảy tệp base là 61 đạt/17 hỏng/0 skip; đây là tập đối chứng, không phải chạy lại toàn bộ 71 tệp trên base. Lỗi mới do deliverable: **0**. Không sửa các test/harness ngoài oracle đã nêu.

I1e lỗi trước cleanup trên cả hai phía và để lại hai fixture con mỗi lượt, giữ tệp test mở. Chỉ sau khi ca lỗi và các ca còn lại đã in kết quả, dừng riêng bốn PID đó bằng SIGTERM; ngay trước mỗi signal đều kiểm thời điểm sinh PID, ancestry sống tới tiến trình của shell/lượt chạy này và cwd đúng worktree CIFIX88. Bằng chứng: E/`owned-fixture-cleanup.json`, `base-owned-fixture-cleanup.json`, hai tệp `*-descendants-observed.json`. Sau hoàn tất, cả 448 identity đã quan sát ở selector và 81 ở base đều không còn sống (`selector-processes-finished.json`, `base-processes-finished.json`). Không signal tiến trình của job khác, không thu hồi khóa GPU/port hoặc xóa scratch ngoài job.

Nhật ký selector: E/`test-select.log`; kế hoạch: `test-select-final-plan.json`; nhật ký base: `base-selected-00.log` đến `base-selected-06.log`, `base-comparison-run.log`. `scope-proof.json` chứng minh oracle cũ chỉ đổi đúng một đường dẫn, hai test pack/scaffold, controller D2, reader D1 và pack JSON khớp byte base. `git diff --check` đạt.

## Incidental

Không có.

STATUS: GO
