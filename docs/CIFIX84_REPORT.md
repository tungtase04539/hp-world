# CIFIX84 — gate gltfpack NQOC và census E10

- Base ghim: `5e6e37ad7fe1576c4db716109e83690b486382d6`; nhánh `mac/CIFIX84`.
- Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX84` (E). Đọc CLAUDE.md, KNOWLEDGE.md phần E10 và MAC_ATTACH: orig_spec.md, failures.txt, ids.txt, culprit.diff, culprit_log.txt.

## Nguyên nhân và sửa

`culprit.diff` của merge `ca9592025cf5` thêm test NQOC có fallback gltfpack bên ngoài repo và khai báo `envSkip` bằng `await import('../helpers/env_gate.mjs')`. Gate thật đã hoạt động, nhưng bộ nhận khai báo trong `tests/e10_hermetic_census.test.mjs:62` chỉ nhận import tĩnh. Vì vậy E10 báo `tests/nqo/nqoc_build.test.mjs: box default path`; CIFIX73, NX20 và NX225 gọi census thật nên cùng đỏ.

Đặc tả NQOC gốc §TASK 4 yêu cầu “hermetic, gltfpack-gated like tests/a2g_npc4_geom.test.mjs”; A1 yêu cầu chạy plain Node. Quy tắc Mac yêu cầu register trước khi import các module repo. Giữ cả hai bằng cách:

- `tests/nqo/gltfpack_env.mjs:1`: chuyển nguyên biểu thức chọn packer, kiểm JS/WASM và lời gọi `envSkip` vào helper chỉ dùng Node, với import tĩnh env_gate mà E10 nhận được.
- `tests/nqo/nqoc_build.test.mjs:12`: import động helper sau register; giữ thứ tự nạp các module có Three và toàn bộ body/assertion của 32 test.
- `tests/cifix84_nqoc_env_gate.test.mjs:75`: regression chạy E10 thật; read overlay bỏ khai báo helper phải bị bắt, thêm một đầu vào ngoài riêng vào test cũng phải bị bắt. Helper vẫn thuộc phạm vi census.
- `tests/cifix84_nqoc_env_gate.test.mjs:95`: chạy bốn bundle test thật với packer thiếu: non-strict giữ bốn skip có tên input/owner; strict phải chạy cả bốn và lỗi `ERR_MODULE_NOT_FOUND` đúng đường dẫn đã cấp.
- `KNOWLEDGE.md:1`: ghi bẫy dynamic import và cách giữ hợp đồng E10 cùng loader.

Không đổi kỳ vọng, assertion, ngưỡng, allowlist, rule hay điều kiện skip. `assertions_preserved.json` đối chiếu byte với base: bốn test CI nguyên byte; first test/loader và toàn bộ phần còn lại từ `const need` của NQOC nguyên byte; lời gọi gate và fallback được chuyển nguyên trạng. Đây là sửa mã chạy của test harness NQOC, không phải ngoại lệ cập nhật oracle. Không có thay đổi asset/ASSETS_SHA, tools/ai hay runtime nhân vật.

## Tái hiện trước và sau

Mỗi lệnh CI chạy riêng từ gốc repo, bọc `timeout 900`; số liệu là đạt/hỏng/skip, kể cả subtest và parent bị lỗi:

| Tệp | Base trước sửa | Sau sửa | Kết luận |
| --- | --- | --- | --- |
| tests/cifix73_hermetic_fixtures.test.mjs | 3/1/0, exit 1 | 4/0/0, exit 0 | Đã sửa |
| tests/e10_hermetic_census.test.mjs | 2/1/0, exit 1 | 3/0/0, exit 0 | Đã sửa |
| tests/nx20_hermetic_inputs.test.mjs | 23/3/0, exit 1 | 24/2/0, exit 1 | Census đã xanh; còn base/env G5b |
| tests/nx225_hermetic_census.test.mjs | 3/2/0, exit 1 | 5/0/0, exit 0 | Đã sửa |

Không tệp nào trong bốn tệp đã xanh ở dispatch. Tổng 31/7/0 → 36/2/0; cả năm assertion lỗi do NQOC đã hết. Log `before_<stem>.log` và `after_<stem>.log` trong E.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix73_hermetic_fixtures.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx225_hermetic_census.test.mjs
```

### Regression mới và khu vực NQOC

Trước sửa, chỉ thêm/stage regression trên base ghim rồi chạy:

```sh
timeout 300 node --test --test-concurrency=1 tests/cifix84_nqoc_env_gate.test.mjs
```

Kết quả 1/1/0, exit 1, lỗi `ERR_ASSERTION` đúng finding NQOC từ E10; không phải thiếu module, timeout, cú pháp hay skip (`regression_base_red.log`). Regression kiểm strict/non-strict đã đạt ngay trên base.

NQOC trước sửa: `timeout 300 node --test --test-concurrency=1 tests/nqo/nqoc_build.test.mjs` → 28/0/4, exit 0 (`before_nqoc_plain.log`). Sau sửa:

```sh
timeout 300 node --test --test-concurrency=1 tests/cifix84_nqoc_env_gate.test.mjs tests/nqo/nqoc_build.test.mjs
timeout 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix84_nqoc_env_gate.test.mjs tests/nqo/nqoc_build.test.mjs
```

Cả hai đạt 30/0/4, exit 0 (`after_nqoc_plain.log`, `after_nqoc_preload.log`): regression mới 2/0/0, NQOC 28/0/4. Bốn skip NQOC là gate cũ vì attachment CIFIX84 không cấp gltfpack JS/WASM; không chứng nhận bundle production hoặc GPU. Các gate mới chỉ dùng Node.

### Base/env

NX20 còn subtest `g5b` và parent tương ứng: snapshot geometry G5b có sai số arm64, ví dụ `-0.7253087079993067` so fixture `-0.7253087079993069`. Nguyên JSON assertion lỗi trùng byte trước/sau (`nx20_base_env_comparison.txt`); trước sửa tái hiện trực tiếp trên HEAD/base ghim sạch. Census sau sửa ghi `E10 actual missing: []`. Không sửa fixture hoặc nới so sánh; theo MAC TEST RULE, đây là base/env để laptop chạy lại Linux, không phải lỗi deliverable.

## Test selector

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --json
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --run --no-cache
```

Selection 59/1785 tệp, `full=no`; chạy 58 tệp sau quarantine Mac. Exit 1, log `test_select_run.log`:

```text
TEST_SELECT pass=856 fail=13 files=58 ms=802604 skip=15
```

Không chạy full suite; không cần SELECTOR_FULL_SKIPPED. Runner chờ đủ slot 1.200.009 ms rồi tự tiếp tục (`TEST_SELECT_WAIT_OVERFLOW`); không can thiệp semaphore. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env do `/proc`, để laptop CI chạy lại Linux. Test browser E9 real-font được selector chạy headless và đạt; không chạy cổng GPU của school tests hoặc đưa ra chứng nhận GPU/perf.

Cả 13 tên lỗi của selector tái hiện trên detached checkout đúng base ghim trong E, dùng dependency đã cài sẵn qua symlink, không cài/fetch. `selector_base_comparison.json` đối chiếu đủ tập tên lỗi; 43 refusal source-context của Pages trùng byte và cùng exit thực tế 1 thay vì kỳ vọng 2 của guard dùng stub. Không có lỗi mới thuộc CIFIX84.

| Tệp lỗi selected | Kết quả trên base (đạt/hỏng/skip) | Nguyên nhân base/env | Log E |
| --- | --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0 | Thiếu symbol Linux `prctl` trên Darwin | base_nx86_mackit_negative_fixture.log |
| tests/v2/i1e_activation.test.mjs | 10/1/0 | `ENOENT scandir /proc`, còn fixture sau assertion | base_i1e_activation.log |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0 | Supervisor yêu cầu Linux `/proc` + prctl | base_v2_supervisors.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | Cùng yêu cầu Linux; startup không được giữ | base_v2_supervisors.log |
| tests/pages/build_pages.test.mjs | 2/2/0 (lọc bốn ca liên quan) | 43 source-context refusal có sẵn; guard stub thoát 1/expected 2 | base_build_pages_failures.log |

Các lệnh đối chứng từ detached base, mỗi lệnh bọc `timeout 300` hoặc `timeout 900`:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
node --test --test-concurrency=1 --test-name-pattern '^(kế hoạch dựng từ HEAD|deploy_pages:)' tests/pages/build_pages.test.mjs
```

I1e để hai tiến trình fixture detached sống ở mỗi cây do census `/proc` ném lỗi trước cleanup. Trước từng SIGTERM, kiểm lại PID là hậu duệ shell do phiên này tạo và cwd nằm trong worktree CIFIX84 hoặc E. Chỉ dừng bốn PID fixture 83922, 83919, 98181, 98170; không dừng test worker/selector hay tiến trình job khác. `owned_process_inspection.json`, `owned_fixture_cleanup.json` ghi ancestry/cwd, `owned_fixture_cleanup_verified.txt` xác nhận cả bốn đã hết. Giữ nguyên verdict fail trên cả base/candidate; selector tiếp tục và hoàn tất. Không sửa harness I1e ngoài phạm vi. Test deployment chỉ dùng `stub_wrangler`, không đọc tài khoản hay thực hiện deployment.

## Phạm vi và bàn giao

Incidental: không có. Năm tệp commit: KNOWLEDGE.md, báo cáo này, regression CIFIX84, helper gltfpack và import test NQOC. `git diff --check` sạch; bốn tệp CI nguyên byte. Checkout base và các symlink dependency riêng được dọn sau đối chứng. Không push/deploy/release, không cài/fetch, không có child agent. Bản E/CIFIX84_REPORT.md giống từng byte báo cáo này.

STATUS: GO
