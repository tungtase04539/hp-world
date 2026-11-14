# CIFIX75 — hồi quy kiểm thử LTSTADa

Base dispatch: `87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d`; nhánh `mac/CIFIX75`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/CIFIX75` (E).

## Nguyên nhân và ngoại lệ sửa test

Đã đọc `CLAUDE.md`, các mục liên quan của `KNOWLEDGE.md`, `orig_spec.md`, `failures.txt` và `culprit.diff` qua MAC_ATTACH. Không dùng ref noibo cục bộ.

LTSTADa thêm `|| siteCentroid(T.site)` vào `makeCtx` (`js/lm/index.js:132`), đồng thời thêm fallback tương tự vào `list.center` (dòng 270). Đây là yêu cầu có chủ đích của TASK 2 trong đặc tả gốc:

> key absent from generated LM/LM_CENTROID ⇒ makeCtx centroid + list `center` (idle_build nearestLandmarks e.center[0]) fall back to the site centroid.

Đoạn này ở `orig_spec.md:33`; `E/intent-evidence.json` lưu đường dẫn MAC_ATTACH, SHA-256 tài liệu/diff thủ phạm, nguyên assertion base và commit sửa pin có sẵn.

M2L2 đưa `lmTarget.site = DIMS.polygon` vào `makeCtx` để dựng Bảo Đại riêng, dù module vẫn chưa được đăng ký. Vì vậy centroid mới được tính từ chính footprint này; nó không phải phụ thuộc ẩn vào dữ liệu LM sinh sẵn. Assertion ở `tests/lm/m2l2_baodai.test.mjs:115` trên base đánh đồng hai điều đó và đòi `undefined`. Ép runtime trả lại `undefined` sẽ bỏ fallback đã được đặc tả yêu cầu cho target không có generated key.

Chỉ **một test cũ** đổi kỳ vọng, theo ngoại lệ mục 3 của CIFIX75:

| Test | Giá trị cũ → mới | Vì sao đúng / kiểm soát còn giữ |
|---|---|---|
| `M2L2 module is inert in every production registry and source import graph` | `k.centroid === undefined` → `[11588.33540802213, 18790.084716459198]`; `k.lm` cùng vị trí | TASK 2 yêu cầu fallback site. Oracle tính mômen tam giác trực tiếp từ footprint D9, độc lập helper shoelace production. Bổ sung khẳng định `LM_CENTROID.baodai` và `LM.baodai` đều vắng. Giữ mọi kiểm registry, active list và quét import production của test cũ. Không skip, đổi ngưỡng hoặc bỏ kiểm inertness. |

Không sửa runtime, asset, ASSETS_SHA, checker import graph hoặc pin. Tất cả thay đổi runtime/terrace/seat của LTSTADa được giữ nguyên.

Mười một tệp còn lại đã xanh trên `87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d`. Chúng từng hỏng vì ba nguồn LM đổi byte và thêm đích `svd_lachtray`, làm các finite computed-import exceptions fail-closed. Commit `652977dde` (LTSTADaFUFU, có sẵn trên base) đã cập nhật đúng các pin/danh mục trong `tools/qa/i1_offgraph.mjs`; CIFIX75 không đụng những tệp đã xanh.

## Thay đổi

- `tests/lm/m2l2_baodai.test.mjs:21`: nhập trực tiếp hai bảng LM; dòng 116 kiểm không có Bảo Đại, dòng 120 tính oracle từ D9 và dòng 130 kiểm cả `centroid` và `lm`.
- `tests/lm/cifix75_centroid_contract.test.mjs:17`: regression chạy đúng guard cũ trong process Node riêng. Positive control (dòng 50) dùng nguyên runtime. Bốn negative controls (dòng 55, 65) chỉ thay nguồn trong bộ nhớ: thiếu centroid, sai centroid, thêm generated centroid, thêm generated LM position. Hai mutation bảng dùng đúng giá trị centroid nên so giá trị đơn thuần không thể bắt được phụ thuộc mới.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, cách kiểm độc lập và bẫy `NODE_TEST_CONTEXT` của runner con.

## Kiểm chứng

Mọi lệnh có timeout qua `E/run_command.py`: test riêng tối đa 1800 giây, regression 300 giây; selector tối thiểu 5400 giây. Log/JSON mỗi invocation ở E. Runner chỉ cho phép signal PID hậu duệ của chính nó có cwd trong worktree/E nếu timeout. Riêng fixture I1e lỗi `/proc` để lại interval children sau khi assertion đã hỏng ở cả HEAD và base; bốn PID fixture được dọn bằng SIGTERM sau khi xác minh chuỗi cha tới đúng runner/session, thời gian bắt đầu và cwd trong worktree/E. `owned-i1e-cleanup.json` giữ từng bằng chứng trước signal; không signal nhóm hoặc PID của job khác, không kết thúc selector/test worker.

Các lệnh tái hiện dùng đúng lệnh trong yêu cầu, mỗi tệp chạy riêng:

```text
node --test --test-concurrency=1 tests/lm/m2l2_baodai.test.mjs
node --test --test-concurrency=1 tests/nq/nq13_integration.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/<tên>.test.mjs
```

`<tên>` lần lượt là `g3a_isolation`, `g3c_isolation`, `g4a_isolation`, `g4b_isolation`, `g4c_isolation`, `g4d_isolation`, `g4e_isolation`, `i1c_qa`, `i1e_proof`, `nx21_port_isolation`. `E/run_named.py` giữ danh sách/lệnh đầy đủ; `before-*.log` và `after-*.log` giữ output nguyên bản.

| Tệp | Trước: đạt/hỏng/skip | Sau: đạt/hỏng/skip |
|---|---|---|
| `tests/lm/m2l2_baodai.test.mjs` | 10/1/0 | 11/0/0 |
| `tests/nq/nq13_integration.test.mjs` | 20/0/0 — đã xanh trên `87e5130` | 20/0/0 |
| `tests/v2/g3a_isolation.test.mjs` | 2/0/0 — đã xanh trên `87e5130` | 2/0/0 |
| `tests/v2/g3c_isolation.test.mjs` | 2/0/0 — đã xanh trên `87e5130` | 2/0/0 |
| `tests/v2/g4a_isolation.test.mjs` | 4/0/0 — đã xanh trên `87e5130` | 4/0/0 |
| `tests/v2/g4b_isolation.test.mjs` | 5/0/0 — đã xanh trên `87e5130` | 5/0/0 |
| `tests/v2/g4c_isolation.test.mjs` | 5/0/0 — đã xanh trên `87e5130` | 5/0/0 |
| `tests/v2/g4d_isolation.test.mjs` | 6/0/0 — đã xanh trên `87e5130` | 6/0/0 |
| `tests/v2/g4e_isolation.test.mjs` | 3/0/0 — đã xanh trên `87e5130` | 3/0/0 |
| `tests/v2/i1c_qa.test.mjs` | 6/0/0 — đã xanh trên `87e5130` | 6/0/0 |
| `tests/v2/i1e_proof.test.mjs` | 3/0/0 — đã xanh trên `87e5130` | 3/0/0 |
| `tests/v2/nx21_port_isolation.test.mjs` | 47/0/0 — đã xanh trên `87e5130` | 47/0/0 |
| **Tổng 12 tệp** | **113/1/0** | **114/0/0** |

Fails-on-base: `node --test --test-concurrency=1 --test-name-pattern="accepts the approved" tests/lm/cifix75_centroid_contract.test.mjs` chạy khi consumer và runtime còn nguyên byte base. `regression-base-witness.log`: 0/1/0, exit 1 đúng assertion stale centroid (không lỗi import/cú pháp/timeout). Sau đó sao nguyên byte regression cuối vào checkout detached `E/base` ở đúng SHA ghim, sạch trước khi thêm duy nhất tệp test (`base-state.json`); chạy toàn bộ file bằng lệnh plain, timeout 300 giây: `regression-detached-base.log` 0/5/0, exit 1. Positive control bị từ chối, guard cũ lại chấp nhận missing-centroid mutation. Hai log harness ban đầu `regression-before.log`/`regression-base.log` không dùng làm bằng chứng đỏ vì chưa xử lý context runner/source loader.

Sau sửa:

```text
node --test --test-concurrency=1 tests/lm/cifix75_centroid_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/cifix75_centroid_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstada_stadium.test.mjs
```

Lần lượt 5/0/0, 5/0/0 và 12/0/0; exit 0 (`regression-plain.log`, `regression-preload.log`, `stadium-final.log`). Tệp mới tự nạp register ở câu lệnh đầu; các import repo chỉ động sau đó. `runtime-unchanged.json` so byte/hash 10 nguồn liên quan với pinned base và đều trùng; `git diff --exit-code <base> -- js tools content assets assets_lite` exit 0. E10 census dùng `git ls-files`, nên đã chạy lại sau khi stage test mới: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`, 3/0/0, exit 0 (`e10-staged.log`).

## TEST_SELECT

Lệnh bắt buộc, timeout ngoài 5400 giây:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d --run --no-cache
```

`selection.json` / `selected-files.txt`: chọn 58/1745 tệp, `full=false`, 4 đường dẫn đổi. Selector đã chờ slot 90.288 giây rồi chạy; thực thi 57 tệp, không chạy full suite. Một tệp bị quarantine theo dòng `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` vì `/proc` trên macOS, base/env theo quy định host, Linux CI chạy lại.

Kết quả nguyên bản (exit 1), `test-select.log` / `selector-summary.json`:

```text
TEST_SELECT_INFO base=87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d changed=4 selected=58/1745 full=no graph_ms=1790 parsed=5076 reparsed=5076
TEST_SELECT pass=837 fail=15 files=57 ms=1047472 skip=10
```

Mười skip thuộc test có sẵn: hai cần `R0_OV`/`R0_ATTACH`, tám cần Python+Pillow; giữ nguyên mọi điều kiện của chúng. CIFIX75 regression và cả 12 tệp CI nêu không có skip. Selector chạy nguyên các lane được chọn; không bỏ test vì task chỉ dùng Node cho gate riêng. Cả 15 lỗi đều đã đối chứng khớp base.

## Đối chứng lỗi selected trên base

Checkout `E/base` đúng pinned SHA, sạch trước khi sao regression mới; dependency cài sẵn chỉ được symlink, không cài/fetch. Các lệnh đối chứng NX/I1e chạy từ `E/base`, timeout 900 giây, dùng `node --import ./tests/net/register.mjs --test --test-concurrency=1` rồi các tệp tương ứng trong bảng. Riêng Pages chạy đúng lane plain, timeout 1800 giây:

```text
node --test --test-concurrency=1 tests/pages/build_pages.test.mjs tests/pages/rg4e_ui_text.test.mjs
```

Không sửa test/fixture để né lỗi macOS.

| Tệp đối chứng | Base đạt/hỏng/skip | Lỗi trùng HEAD | Evidence |
|---|---|---|---|
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 0/1/0 | `full original named-test inventory`; cùng actual/expected danh mục | `base-nx79.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` + `tests/v2/i1e_activation.test.mjs` | 12/5/0 | Bốn ca `prctl: symbol not found`; một ca `ENOENT scandir /proc` | `base-linux-fixtures.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | Hai ca supervisor yêu cầu Linux, `unsupported platform: darwin` | `base-nx07.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | Một ca startup không được hold sau 35 giây; ba ca supervisor Linux | `base-nx75.log` |
| `tests/pages/build_pages.test.mjs` + `tests/pages/rg4e_ui_text.test.mjs` | 43/3/0 | Cùng mảng source-context cũ; dry-run exit 1 thay vì 2 do build từ chối trước stub login; RG4e cùng 4 residuals thay vì kỳ vọng 5 | `base-pages.log` |

`base-comparison.json` kiểm từng tên test, tệp:dòng, diagnostic và actual/expected/errno/code/path (giữ cả mảng nhiều dòng), đồng thời so byte test source: **15/15 lỗi khớp base**. Tổng các lệnh đối chứng selected là 73 test, 58 đạt / 15 hỏng / 0 skip. Theo MAC TEST RULE chúng là base/env, không thuộc deliverable CIFIX75; Linux CI chạy lại. Các lỗi Pages là lỗi có sẵn trên base, không quy chúng thành lỗi riêng của macOS. Test dry-run hiện hữu dùng `stub_wrangler`, không gọi tài khoản Cloudflare.

Checkout đối chứng đã được dọn sau khi lưu bằng chứng (`base-cleanup-state.json`, `base-remove.log`); chỉ xóa tệp regression và symlink dependency do job tạo trước khi `git worktree remove` checkout sạch.

## Phạm vi và giới hạn

Không có chỉnh census incidental. Công việc và tests riêng chỉ dùng Node; không cần GPU để chứng minh sửa assertion. Không push/deploy/restart, cài dependency hoặc fetch mạng; không child agent; không truy cập credential/auth home. Báo cáo được sao cùng nội dung vào `E/CIFIX75_REPORT.md`; `E/self_review.md` ghi tự rà soát, `E/commit.txt` ghi commit bàn giao trên `mac/CIFIX75`.

STATUS: GO
