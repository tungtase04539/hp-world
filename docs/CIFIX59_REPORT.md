# CIFIX59 — khôi phục đọc pin Git SHA-256 sau NX300

Base ghim: `04f5a2edfb7c179face33a9d4c338b34b130400e`; nhánh `mac/CIFIX59`, Node v24.22.2 trên macOS arm64. Bằng chứng ở `/Users/macstudio/hp-world-work/jobs-out/CIFIX59` (E). Tệp CI vẫn đỏ trên base này; không thuộc trường hợp đã xanh.

Merge NX300 `dc6c8bdfbd3454e71c6e1fa99484978937b6306f` đổi bộ đọc raw regex `[0-9a-f]+` thành bộ đọc token và giới hạn `{7,40}`. Việc giới hạn độ dài làm mất hỗ trợ OID SHA-256 dài 64 ký tự mà caller NX48 đã có: `tools/v2/i1_asset_manifest.mjs:120` đọc pin rồi kiểm đủ 40 hoặc 64 ký tự theo `git rev-parse --show-object-format`. Parser trả `null`, nên caller báo `i1_manifest_pin_invalid` trước khi đọc payload. Ca cũ `tests/v2/nx48_asset_manifest.test.mjs:233` tạo kho Git SHA-256 thật, không có kỳ vọng lỗi thời. `docs/NX48_REPORT.md:22,49` ghi rõ hỗ trợ object format này; `docs/NX300_REPORT.md:5` cũng đã ghi nhận xung đột hợp đồng và NO-GO trước merge.

Đặc tả NX300 yêu cầu đọc khai báo tĩnh, bỏ comment/string/template/regex, từ chối khai báo trùng và biểu thức động, đồng thời nêu pin lịch sử 7–40 ký tự. CIFIX59 giữ toàn bộ hardening đó và khôi phục thêm đúng độ dài 64 cho caller hiện hữu. Không nhận các độ dài 41–63 hoặc >64; không đổi pin thực, asset, caller, GLB_PART_BYTES, lexical helpers hay test cũ.

Thay đổi:

- `tools/asset_urls.mjs:31`: thêm lựa chọn đúng 64 chữ số hex thường vào điều kiện literal.
- `tests/pages/cifix59_sha256_pin.test.mjs:9`: bốn test mới cho pin SHA-256, decoy/comment, độ dài/ký tự sai, khai báo không tĩnh/trùng/ghi lại. Chỉ import Node và `tools/asset_urls.mjs`, không cần Three.js hoặc `js/**`.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy tương thích độ dài pin.

Các test trước sửa chạy khi production vẫn nguyên byte base (`E/base-untouched-source.diff` rỗng). Test hồi quy mới được viết trước sửa và hỏng tại assertion hành vi `null !== pin64`, không phải setup/import/timeout/skip. Test cũ không đổi, nên không có ngoại lệ đổi kỳ vọng cần biện minh.

Các số dưới đây là đạt/hỏng/skip. Không có skip trong test mới. Các log `.tap` giữ stdout/stderr của reporter spec mặc định trên host.

| Tệp / chế độ | Trước sửa | Sau sửa | Exit trước → sau | Log trong E |
|---|---:|---:|---|---|
| NX48, đúng lệnh CI | 53/1/0 | 54/0/0 | 1 → 0 | `base-nx48.tap`, `final-nx48.tap` |
| Test CIFIX59 mới, plain Node | 2/2/0 | 4/0/0 | 1 → 0 | `base-regression.tap`, `final-regression.tap` |
| Test CIFIX59 mới, preload register | 2/2/0 | 4/0/0 | 1 → 0 | `base-regression-preload.tap`, `final-regression-preload.tap` |
| NX300 static-reader cũ | 34/0/0 | 34/0/0 | 0 → 0 | `base-nx300.tap`, `final-nx300.tap` |
| Nhóm Pages/GLB/NX300 | 75/3/0 | 75/3/0 | 1 → có cùng 3 lỗi trong selector | `base-area.tap`, `test-select.log`, `area-comparison.json` |

Lệnh NX48 chạy riêng cả trước và sau, bọc `timeout 300s`:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs
```

Các lệnh sau chạy trước và sau sửa, bọc `timeout 60s`:

```sh
node --test --test-concurrency=1 tests/pages/cifix59_sha256_pin.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix59_sha256_pin.test.mjs
node --test --test-concurrency=1 tests/pages/nx300_static_pin.test.mjs
```

Nhóm baseline khu vực, bọc `timeout 600s`:

```sh
node --test --test-concurrency=1 tests/pages/nx300_static_pin.test.mjs tests/pages/glb_parts.test.mjs tests/pages/build_pages.test.mjs
```

Hai assertion đỏ mới đều là pin SHA-256 nhận `null`: ca static và ca live pin sau comment/decoy. Hai ca từ chối vẫn đạt ngay trên base. Cùng tệp test được giữ nguyên byte ở lượt đỏ và xanh, SHA-256 `a9564fe42b204e0d086d4b8026a9f0f4a8371224910f077676482248e9e3052a`.

Số sau sửa của nhóm Pages/GLB/NX300 được trích từ selector: `E/area-comparison.json` đối chiếu đủ 78 tên test và verdict với lượt baseline, không thiếu hoặc lặp tên. Ba lỗi cũ là public plan từ HEAD, deploy dry-run gate và oversize public plan; đều vấp các từ chối source-context/phát hành có sẵn. Không nới allowlist hay đổi assertion để làm xanh các lỗi này.

Selector dùng đúng base ghim, không dùng ref noibo local. Plan `E/test-select-plan.json` có `full=false`, chọn 95/1617 tệp và đúng bốn đường dẫn thay đổi. Plan và run bọc timeout lần lượt 180 s / 3600 s; run dùng concurrency 1, deadline Node 900000 ms. Sau baseline đầu, các lượt chạy dùng `TMPDIR=E/tmp`; selector và controls có `HPW_NO_DEPLOY=1`.

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 04f5a2edfb7c179face33a9d4c338b34b130400e --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 04f5a2edfb7c179face33a9d4c338b34b130400e --run --no-cache --concurrency 1 --test-timeout 900000
```

Selector exit 1, không chạy full suite. Literal cuối:

```text
TEST_SELECT pass=1089 fail=23 files=95 ms=1698449 skip=10
```

| Nhóm selector | Tệp | Đạt/hỏng/skip |
|---|---:|---:|
| root/net, preload register | 45 | 384/10/2 |
| v2, preload register | 18 | 169/7/0 |
| Pages, plain Node | 14 | 149/6/0 |
| Công cụ/nhóm khác, plain Node | 18 | 387/0/8 |

Không có ca bị hủy trong selector. Hai test browser có sẵn `tests/v2/fixtures/nxjc/rendered.test.mjs` đã chạy và đạt 2/2; tool dùng headless Chromium, Metal và `acquireGpu`/gpulock (`tools/qa/nxj_origin_viewports.mjs:452,455`), cổng cấp từ `listen(0)`. Đây là regression do selector chọn, không phải gate mới hoặc phép đo hiệu năng GPU. Mười skip kế thừa gồm hai ca CITYX cần `R0_OV`/`R0_ATTACH` và tám ca công cụ ảnh thiếu python+Pillow. Không thêm skip hay thay điều kiện test.

Cả 23 lỗi trên 10 tệp đều là **base/env** theo quy tắc job. `E/selector-comparison.json` khớp đủ tên test, file và lỗi đầu với controls; `E/error-signatures.json` khớp 23/23 thông báo/assertion đầy đủ trước JS stack sau chuẩn hóa đường dẫn repo/temp riêng. Với hai JSON NX83, đối chiếu chính xác `issues`, exit code và cờ `forced`, bỏ PID/thời gian/thư mục ngẫu nhiên. Phân loại này không khẳng định mọi lỗi chỉ do macOS hoặc là nguyên nhân của CI lịch sử.

| Tệp lỗi được selector ghi nhận | Số lỗi | Nguyên nhân khớp base |
|---|---:|---|
| `tests/cityx_traffic_data.test.mjs` | 2 | Cùng ca `real deck-aware core…` chạy trực tiếp và qua importer NX79; cùng chênh lệch `26.710436557693374` so với `26.71043655769337`. |
| `tests/fix2fu_watchdog.test.mjs` | 3 | External timeout, idle descendants, normal completion đều `ENOENT`, scandir `/proc`. |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 1 | `spawn /usr/bin/prlimit ENOENT`. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Original consumer và ba chế độ failure/abort/deadline cùng thiếu symbol `prctl`. |
| `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs` | 3 | Public HEAD plan, deploy dry-run gate, oversize plan cùng các từ chối source-context/phát hành; đã có trong baseline 78 ca. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | Hai ca báo `event append barrier did not hold a live incomplete record` và `input/helper missing before child completion`; ca interruption cùng `helperAlive: false` ở dòng 83. |
| `tests/v2/i1e_activation.test.mjs` | 1 | Smoke timeout/descendant cleanup cùng `ENOENT` đọc `/proc`. |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 6 | Cùng supervisor yêu cầu Linux `/proc` + `prctl`; ca đầu NX75 cùng timeout `real migration 220 startup must be held`. |

Controls dùng detached worktree B tại `E/base-worktree`, đúng commit base ghim, không đổi mã. Tạo bằng `timeout 180s git worktree add --detach B 04f5a2edfb7c179face33a9d4c338b34b130400e`; chỉ nối lại dependencies preinstalled của worktree chính, không cài hay fetch. Các lệnh dưới chạy tại B; mọi lệnh có `--test-concurrency=1`:

| Đối số sau `node` | Timeout | Đạt/hỏng/skip | Exit | Log trong E |
|---|---:|---:|---:|---|
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/cityx_traffic_data.test.mjs tests/fix2fu_watchdog.test.mjs` | 300 s | 10/4/0, thêm 1 file bị hủy khi hết deadline | 124 | `base-control-root1.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx79_road_scope_lifetime.test.mjs tests/nx78_cityx_fixture_isolation.test.mjs tests/nx86_mackit_negative_fixture.test.mjs` | 300 s | 13/6/0 | 1 | `base-control-root2.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` | 180 s | 10/1/0 | 1 | `base-control-i1e.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs` | 180 s | 1/2/0 | 1 | `base-control-nx07.log` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 180 s | 2/4/0 | 1 | `base-control-nx75.log` |
| `--test --test-concurrency=1 tests/pages/nx83_release_fixture_lifetime.test.mjs` | 180 s | 1/3/0 | 1 | `base-control-nx83.log` |

FIX2FU và I1e để lại fixture/timer sau lỗi `/proc`. Đã giữ nguyên verdict lỗi và chỉ thu hồi PID thuộc cây lệnh của job, xác minh lại PPID, thời điểm sinh và cwd trong worktree/E trước mỗi signal; không kill theo tên, port hoặc SHA. `E/process-cleanup.json` lưu từng proof và signal, `E/owned_processes.py` là công cụ evidence riêng. Bốn assertion liên quan của control root1 đã chạy xong trước deadline; file-cancel của control không được tính là bằng chứng test đạt. Selector cuối hoàn tất đủ bốn nhóm, không có ca bị hủy.

`E/scope-initial.json` chứng minh mọi byte production ngoài thân `parseAssetsSha` giữ nguyên; test cũ, `js/assets.js`, `js/glbparts.js`, caller NX48 và internal build không đổi. `node --check` cho module và test mới, `git diff --check` đều exit 0. Census E10 và script hygiene được selector chạy và đạt. Incidental: không có; chỉ bốn đường dẫn đã nêu thay đổi. Không đổi asset/ASSETS_SHA, tools/ai, package/config/CI; không fetch từ mạng ngoài/cài dependencies, push, deploy hoặc restart server.

Hai báo cáo có cùng nội dung; commit local của bốn tệp được ghi tại `E/commit.txt`. GO áp dụng cho bản sửa và các test của CIFIX59: test CI cũ đạt 54/54, regression mới đạt 4/4 ở cả hai chế độ, NX300 giữ 34/34, không có lỗi mới trong selector. CI sau merge vẫn chạy toàn bộ trên Linux theo quy trình của owner.

STATUS: GO
