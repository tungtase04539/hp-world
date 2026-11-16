# CIFIX120 — sửa hồi quy phép đo motion NQOC sau NPCIDLE2

Base ghim: `811ae2d423b0199280664dc7951da234d2abab72` (HEAD sạch lúc bắt đầu); nhánh `mac/CIFIX120`. Máy Apple Silicon macOS, Node `v24.22.2`, `darwin/arm64`; evidence tại `/Users/macstudio/hp-world-work/jobs-out/CIFIX120` (E).

## Nguyên nhân gốc

Đúng lệnh CI `node --test --test-concurrency=1 tests/nqo/nqoc_build.test.mjs` tái hiện **27 đạt / 1 hỏng / 4 skip** trên base ghim. Ca hỏng là `NQOCFU runs the real production sole/fade functions on CPU skinning`, với `ReferenceError: held is not defined` trong `change()` được thực thi bởi `tools/char/nqo/runtime_motion.mjs` (`E/nqoc_before.log`).

Attachment `culprit.diff` của merge `092284a6c6af4398bc184d6badb45cd9c0640985` cho thấy NPCIDLE2 đổi `js/n1_character.js:759` để chọn candidate Idle chỉ khi `!riding && !seated && !held && !hold && maleIdleClip`. Ba biến cuối có trong closure của player thật. Công cụ đo NQOC trích nguyên hàm `change` từ source và chạy bằng `new Function`, nhưng chưa cung cấp ba biến này. Đo Idle vì thế lỗi trước khi skinning; các clip khác đo riêng có thể che lỗi vì short-circuit.

Lỗi còn chặn các đường `pipeline.mjs`, `correct_motion.mjs` và `audit.mjs` của NQOC khi chúng gọi phép đo Idle, không chỉ ca test. Đặc tả NPCIDLE2 §3 yêu cầu `default 'C3' until the owner picks`, dùng chung một công tắc cho NPC/player nam, và `Female rigs unchanged`. Đây là lỗi môi trường thực thi của công cụ đo, không phải oracle cũ ghim một dáng đã được chủ ý thay đổi.

## Sửa gì

- `tools/char/nqo/runtime_motion.mjs:15`: ghi rõ phạm vi đo clip asset gốc; dòng 17 bổ sung `held=null`, `hold=null`, `maleIdleClip=null` vào closure. Công cụ tiếp tục chạy nguyên các hàm production, chọn chính clip trong GLB hoặc clip override được truyền vào, và dùng fade 0,22 s/căn đế như trước.
- `tests/nqo/cifix120_runtime_motion.test.mjs:27`: hồi quy đủ tám clip, oracle nâng đế 4 cm và bypass `Sit`/`SitDown`, thời lượng/số mẫu và input bất biến. Dòng 43 kiểm Idle override có endpoint dịch hông 12 cm, 31 mẫu trong 1 s, không bị thay bằng candidate player hoặc wrap về đầu.
- `KNOWLEDGE.md:1`: ghi bẫy phụ thuộc closure khi trích hàm production và cách kiểm hồi quy.

Hai ca mới được chạy trước khi sửa helper, trong checkout có runtime đúng base: **0 đạt / 2 hỏng / 0 skip**, cả hai hỏng cùng `held is not defined` (`E/regression_before.log`). Câu đầu test tự nạp `../net/register.mjs`; mọi import repo sau đó đều động.

`runtime_policy_before.json` và `runtime_policy_after.json` giống từng byte (`cmp` đạt), gồm hash source, hash ba hàm production và mọi setting đo. Diff so với base xác nhận `js/n1_character.js`, `js/npc4.js`, `js/npc_idle_variant.js`, dữ liệu Idle và asset pin không đổi.

## Test đã chạy

Các lệnh bên dưới chạy từ gốc worktree, qua `/opt/homebrew/bin/timeout`: 300 s cho focused test, 600 s cho NPCIDLE2, **5400 s cho mọi lệnh test_select**. Đạt/hỏng/skip đếm theo ca test; `files` trong dòng `TEST_SELECT` đếm tệp thực chạy.

| Lệnh | Trước sửa | Sau sửa | Evidence |
|---|---:|---:|---|
| `node --test --test-concurrency=1 tests/nqo/nqoc_build.test.mjs` | 27/1/4, exit 1 | 28/0/4, exit 0 | `nqoc_before.log`, `nqoc_after_plain.log` |
| `node --test --test-concurrency=1 tests/nqo/cifix120_runtime_motion.test.mjs` | 0/2/0, exit 1 | 2/0/0, exit 0 | `regression_before.log`, `regression_after_plain.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nqo/nqoc_build.test.mjs tests/nqo/cifix120_runtime_motion.test.mjs` | — | 30/0/4, exit 0 | `focused_after_preload.log` |
| `node --test --test-concurrency=1 tests/npcidle2.test.mjs` | — | 83/0/0, exit 0 | `npcidle2_after_plain.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` | — | 54/0/0, exit 0 | `selector_report_supplement.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/lm/nx125_schools.test.mjs tests/tools/script_hygiene.test.mjs` | — | 95/0/0, exit 0 | `indexed_census.log` |

Lượt census cuối chạy sau khi đưa test/báo cáo mới vào Git index, để các kiểm tra dùng danh mục tệp tracked nhìn thấy đầy đủ file mới; không cần cập nhật snapshot/count nào.

Bốn skip của NQOC đều có sẵn trên base: thiếu `gltfpack/library.js` và WASM ở fallback Linux `/work/attach/A2G-in/...`; không đổi gate/skip hay nạp thêm attachment ngoài task. Cảnh báo min/max POSITION của fixture synthetic có sẵn, không phải lỗi test.

NPCIDLE2 kiểm dáng mặc định C3, các candidate hợp lệ/full/lite, chân đứng không trượt, player thật chuyển đứng/cưỡi, và output nữ bằng base của tính năng: 83 ca đều đạt. Đây là kiểm CPU; không có tuyên bố GPU mới.

## Regression selector

Đã chạy preflight `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --json`: chọn 89/1918 tệp, `full=no`; `E/test_select_plan.json` lưu lý do từng tệp.

Preflight sau khi thêm báo cáo (`E/test_select_final_plan.json`) bao gồm cả bốn tệp thay đổi: chọn 90/1918, `full=no`. Tập này thêm duy nhất `tests/v2/nx48_asset_manifest.test.mjs`; đã chạy bổ sung đúng chế độ preload: 54/0/0. Hợp tập hai lượt bao phủ tập chọn cuối.

Đã hoàn tất đúng lệnh bắt buộc:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --run
```

Kết quả nguyên văn (`E/test_select.log`):

```text
TEST_SELECT pass=1090 fail=14 files=88 ms=1030710 skip=18
```

Lệnh exit 1 bởi đúng 14 ca **base/env** đã đối chứng bên dưới, không có lỗi của deliverable; `skip=18` của reporter gồm một TODO có sẵn. Lượt chính chạy 88 tệp, một tệp quarantine, cộng một tệp bổ sung NX48 đã đạt đủ tập chọn cuối 90 tệp. Đã chờ slot 20 phút (`TEST_SELECT_WAIT_OVERFLOW 1200003`) rồi selector tự tiếp tục theo cơ chế có sẵn.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: watchdog đọc `/proc`, quarantine có sẵn của Mac; ghi **base/env**, CI laptop chạy lại trên Linux. Không chạy full suite.

## Đối chứng base/env

Bốn ca `NX86 actual original consumer...` và `NX86 supervisor...` (`failure`, `abort`, `deadline`) trong `tests/nx86_mackit_negative_fixture.test.mjs` lỗi tại `tests/fixtures/nx86/supervise.py:18`: `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found`. Đây là API Linux, không có trên Darwin.

Đã xuất đúng tám tệp test/fixture từ base ghim bằng `git archive` vào `E/base_nx86`; `E/nx86_base_provenance.json` xác nhận mọi tệp giống từng byte với candidate. Chạy lại chính bốn ca trên snapshot base, cùng preload và môi trường Mac:

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern 'NX86 (actual original|supervisor)' /Users/macstudio/hp-world-work/jobs-out/CIFIX120/base_nx86/tests/nx86_mackit_negative_fixture.test.mjs
```

Kết quả base **0/4/0**, exit 1, cùng bốn tên và cùng lỗi `prctl` (`E/nx86_base_env.log`); candidate trong selector cũng đúng bốn lỗi này. Phân loại **base/env**, giữ nguyên test; CI laptop chạy lại trên Linux theo MAC TEST RULE.

Các đối chứng còn lại dùng `--import E/base_runtime_overlay.mjs`: preload chỉ trả blob Git của `tools/char/nqo/runtime_motion.mjs` tại base khi Node nạp module đó. Đây là tệp code cũ duy nhất được sửa; mọi test/dependency hiện có của các ca môi trường vẫn nguyên byte base. `E/base_runtime_overlay_provenance.json` ghi SHA-256 blob và diff; test mới/tài liệu không được nạp trong các ca đối chứng.

| Test lỗi trong selector | Lỗi candidate và base giống nhau | Đối chứng base (đạt/hỏng/skip) | Evidence |
|---|---|---:|---|
| Hai ca `tests/v2/fixtures/nxjc/rendered.test.mjs` | `GPU lock timeout` sau 180 s; lease Apple GPU đang bận, trước khi launch Chromium | 0/2/0 | `nxjc_base_env.log` |
| `tests/v2/i1e_activation.test.mjs:153` | `ENOENT ... scandir '/proc'` trong `tools/qa/i1_boot_smoke.mjs:285` | 0/1/0 | `i1e_base_env.log` |
| Hai ca đầu `tests/v2/nx07_migration_scope.test.mjs` và bốn ca `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Supervisor yêu cầu Linux `/proc`/`prctl`; ca NX75 đầu chờ startup 35 s rồi cùng assertion `real migration 220 startup must be held` | 0/6/0 | `nx07_nx75_base_env.log` |
| `tests/pages/build_pages.test.mjs:175` | CDE `assets/art/cde/D_portrait_man_ga.webp`: actual `10650`, expected `42648` tại dòng 263, cùng giá trị trên base | 1/1/0 (pattern chọn hai ca HEAD) | `pages_base_env.log` |

Lệnh browser đối chứng (timeout 300 s) giữ đúng headless/Metal/gpulock của test sẵn có; không dùng renderer thay thế và không nhận chứng nhận pixel/GPU khi lease chưa được cấp:

```text
NXJC_BASE=811ae2d423b0199280664dc7951da234d2abab72 NXJC_OUT=/Users/macstudio/hp-world-work/jobs-out/CIFIX120/nxjc_base_env node --import ./tests/net/register.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX120/base_runtime_overlay.mjs --test --test-concurrency=1 tests/v2/fixtures/nxjc/rendered.test.mjs
```

Lệnh migration đối chứng (timeout 120 s):

```text
node --import ./tests/net/register.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX120/base_runtime_overlay.mjs --test --test-concurrency=1 --test-name-pattern '^(NX07 migration scope: (migration 220|G9r)|NX75 lifetime: (actual NX07|actual G7|acquisition|parent exit))' tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

Lệnh Pages đối chứng (timeout 300 s) đọc cùng HEAD ghim, helper/ledger/asset giữ nguyên; không chữa lỗi sổ asset ngoài phạm vi job:

```text
node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX120/base_runtime_overlay.mjs --test --test-concurrency=1 --test-name-pattern '^kế hoạch dựng từ HEAD:' tests/pages/build_pages.test.mjs
```

I1e lỗi `/proc` còn giữ hai tiến trình fixture sống và chặn lượt v2. Đã dọn đúng PID 50866/50865 sau khi xác minh mới toàn bộ chuỗi cha tới invocation selector 87398, chủ sở hữu log riêng của job, thời điểm tạo và cwd đều trong worktree. Không signal runner, browser hoặc tiến trình ngoài cây này. `E/selector_i1e_owned_cleanup.json` ghi bằng chứng trước từng SIGTERM; ca test vẫn đỏ, không biến cleanup thành PASS. Đối chứng I1e chạy qua `timeout 60s python3 E/run_i1e_base_control.py`, tự ghi PID con khi spawn, tái hiện `/proc` rồi dọn đúng hai con sau cùng kiểm tra (`E/i1e_base_owned_cleanup.json`). Kiểm lại cả bốn PID gốc đều không còn (`E/owned_cleanup_verified.json`). Không sửa helper Linux hay thêm skip.

## Test oracles updated

Không sửa bất kỳ test cũ, assertion, kỳ vọng, ngưỡng hoặc điều kiện skip nào. Chỉ thêm hai ca hồi quy; lỗi được sửa tại công cụ đo đang chạy.

## Incidental

Không có chỉnh sửa incidental. `git diff --check` đạt; `cmp` hai báo cáo và hai bản runtime policy đạt. Không đổi asset/ASSETS_SHA, `tools/ai`, các cổng text/build, không cài package/fetch, không push/deploy/restart và không dùng child agent. Commit chỉ trên nhánh `mac/CIFIX120`.

STATUS: GO
