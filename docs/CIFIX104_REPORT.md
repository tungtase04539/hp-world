# CIFIX104 — bộ nhớ của replay oracle RGCLEAN3dFU

Base ghim: `3429b3f85713bef69d4329381a35f82af81fdac1`; nhánh riêng `mac/CIFIX104`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/CIFIX104`. Không dùng ref noibo cục bộ; không push, deploy, cài gói, fetch hay dùng GPU/agent con.

## Nguyên nhân và phạm vi sửa

Merge thủ phạm `4c8a5c5` chỉ thay báo cáo, slice test và thêm `rgclean3dfu_oracles.test.mjs`; không thay runtime LIFE2. Meta-test mới lấy nguyên setup của slice, dựng cả đồ thị module phát hành và quét checker thật để sinh `actual`. Sau đó nó đã tiêm diagnostic nhưng vẫn đọc/biến đổi tất cả nguồn với `releaseText` trong từng mutation. Đây là công việc integration bị lặp lại trong replay assertion. Bản FUFU sau đó tăng số mutation, vẫn giữ cơ chế này.

Log Linux đính kèm chỉ chứng minh SIGKILL sau 124,5 giây, không chứng minh OOM. Đúng lệnh CI trên Mac base kết thúc sau 63,80 giây, RSS đỉnh 3.054.321.664 byte, 4 đạt/1 hỏng. Lỗi assertion hiện tại là diagnostic mới của `js/lm/thcsnq.js` với metadata `signText` ở dòng 118: `TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN`. Không có SIGKILL trong lần tái hiện Mac. Regression mới giới hạn heap child 256 MiB tái hiện heap exhaustion/SIGABRT trước khi có callback test ở cả plain và preload.

Sửa riêng harness replay: trích các declaration/helper cần thiết và hai callback oracle thật từ slice; tiêm nguồn/diagnostic nhỏ, hợp lệ; giữ Git, hash và byte file thật cho protected guard. Fixture độc lập dùng ledger 37 hàng trừ đúng bốn occurrence đã hoàn thành 3c/3d/3e; đủ 33 hàng để tiếp tục kiểm từng sibling ngay khi cây hiện tại đã sạch. Thêm đối chứng finding trong một file sạch ngoài các owner lịch sử. Không sửa checker, nguồn sản phẩm, content, asset, ASSETS_SHA hay test slice.

Các vị trí sửa: `tests/pages/rgclean3dfu_oracles.test.mjs:17` (trích setup cần thiết), `:31` (biên checker/release giả cho replay), `:42` (fixture hợp lệ độc lập), `:64` (finding file sạch); `tests/pages/cifix104_rgclean3dfu_memory.test.mjs:13` (hai lượt child có giới hạn heap); `KNOWLEDGE.md:1` (nguyên nhân và bẫy đối chứng âm).

## Test oracles updated

Không đổi, xóa, skip, nới ngưỡng hay đổi kỳ vọng của assertion cũ. Chỉ thay đầu vào/harness của meta-test; các callback census/protected và ledger được đọc nguyên byte từ test slice. Đặc tả gốc, Task 1, yêu cầu “Run tests/pages/rgclean3d_slice.test.mjs plain and with register preload on the merged noibo tree” và nói “no product code change unless a test proves a defect”. Báo cáo ngay trong culprit.diff mô tả test mới là “executes both real oracle callbacks ... then rejects restoration of each removed occurrence”. Sai sót nằm ở harness replay: vừa tiêm diagnostic vừa lặp integration đắt tiền, và dùng census live đã không hợp lệ cho các đối chứng âm. Sửa boundary này giữ callback, ledger và mọi kỳ vọng; kiểm tra mã sản phẩm thật vẫn thuộc slice không đổi.

- `tests/pages/rgclean3dfu_oracles.test.mjs`: setup/actual trước = toàn bộ graph và diagnostic live; sau = replay callback thật bằng toàn bộ 33 diagnostic được phép. Hai positive controls bắt đầu từ input hợp lệ; negative controls vẫn từ chối bốn cleanup được khôi phục, dòng mới, đổi lý do/tọa độ, duplicate thừa, mất từng facade occurrence và drift byte baseline thật. Đây cũng loại lỗi đối chứng âm đạt giả khi census live đã có một finding ngoài fixture.
- `tests/pages/cifix104_rgclean3dfu_memory.test.mjs`: regression mới, chạy trọn 5 callback bằng child plain/preload dưới heap 256 MiB, đòi 5 đạt/0 hỏng/0 skip/0 cancel; timeout child 120 giây, output giới hạn 2 MiB. Xóa `NODE_TEST_CONTEXT` cho child để Node thực sự chạy test runner độc lập.

`oracle-integrity.json` đối chiếu AST xác nhận cả **4/4** lời gọi assertion trong meta-test cũ giữ nguyên nguồn. Hash/byte slice, LIFE2, authority, JSON, ASSETS_SHA, checker, manifest và baseline đều bằng base ghim. Replay mới có **31** lượt census hợp lệ và **110** lượt census bị từ chối, bên trong ba test census cũ; hai protected guard vẫn chạy với Git và filesystem thật. Đây là số lượt đối chứng, không phải số test TAP.

## Kiểm chứng

Ký hiệu P/F/S = đạt/hỏng/skip. Mọi lượt dưới đây đều có 0 cancel. Tổng hợp máy đọc được: `focused-results.json`.

| Lượt | Base P/F/S | Sau sửa P/F/S | Evidence |
| --- | --- | --- | --- |
| Đúng lệnh CI của test đích | 4/1/0 | 5/0/0 | `before-ci.tap`, `after-ci.tap` |
| Regression mới, plain | 0/2/0, hai child hết heap | 2/0/0 | `regression-{before,after}-plain.tap` |
| Regression mới, preload | 0/2/0, hai child hết heap | 2/0/0 trong lượt gộp dưới | `regression-before-preload.tap`, `after-preload.tap` |
| Test đích + regression mới, preload | — | 7/0/0 | `after-preload.tap` |
| Slice thật, plain | 10/1/0 | 10/1/0, cùng diagnostic thcsnq | `slice-{before,after}-plain.tap` |
| Slice thật, preload | — | 10/1/0, cùng diagnostic thcsnq | `slice-after-preload.tap` |

Đo cùng `/usr/bin/time -l` quanh đúng lệnh CI: thời gian runner **63,800 → 1,223 giây** (wall clock của `time`: **63,85 → 1,28 giây**), RSS đỉnh **3.054.321.664 → 100.286.464 byte**. Đây là đo tiến trình trên Mac, không phải chứng nhận số RAM của CI Linux; giới hạn heap mới chứng minh regression fails-on-base ở cả hai chế độ.

Các lệnh đã chạy từ gốc repo, mỗi lệnh bọc `timeout 600s` (đo sau sửa dùng `timeout 120s`):

```text
node --test --test-concurrency=1 tests/pages/rgclean3dfu_oracles.test.mjs
node --test --test-concurrency=1 tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rgclean3dfu_oracles.test.mjs tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3d_slice.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rgclean3d_slice.test.mjs
```

Hai lệnh regression được chạy khi test đích vẫn nguyên byte base trước khi sửa harness; failure là heap exhaustion/SIGABRT, không phải loader, thiếu input hay không chạy callback.

## Selector và đối chiếu base

Lượt chính sau khi cố định Git binding (timeout ngoài **5400 giây**, đúng 90 phút):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3429b3f85713bef69d4329381a35f82af81fdac1 --run --concurrency 2 --test-timeout 180000
TEST_SELECT pass=1057 fail=37 files=78 ms=652807 skip=18
```

`selection-final.json` chọn 79/1873 tệp, `full=false`, đúng bốn đường dẫn thay đổi. `selector-final.log` là kết quả chính. Test đích và regression mới đều đạt trong selector. Không chạy full suite. Dòng quarantine do selector cung cấp:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Selector còn chọn browser test hiện hữu `tests/e9_xq_labels.test.mjs`: đã chạy headless Chromium/SwiftShader, ca real-font atlas đạt (112 hàng). Các gate và regression riêng của CIFIX104 chỉ dùng Node; không dùng kết quả software để chứng nhận GPU/perf, không chạy các CLI GPU native NX125/NX142.

Lượt đầu, trước cố định binding, được giữ tại `selector-run.log`: `TEST_SELECT pass=1056 fail=38 files=78 ms=1400364 skip=18` (timeout ngoài 6000 giây, concurrency 1). Trong lúc chờ, `core.worktree` trong config Git chung trỏ sang cây khác; ngay cả `git -C` có thể lệch cây. Đã ghim `core.worktree` trong `config.worktree` riêng CIFIX104, nơi host đã bật `extensions.worktreeConfig`, rồi `sparse-checkout reapply` riêng để phục hồi skip bit audit. Không sửa config chung, không stage deletion audit giả. `git-binding.json` lưu đối chiếu; lượt chính chạy lại sau cố định và A1 xanh.

Đối chiếu **tất cả 13 tệp đỏ**: tạm khôi phục đúng byte pinned base trong chính cây riêng, kiểm `git diff BASE` rỗng và không có file untracked, chạy từng tệp; sau đó phục hồi đủ bốn file candidate theo SHA-256 và chạy lại cùng lệnh. `replay-state.json` xác nhận `baseWorktreeExact=true`, `candidateRestoredExact=true`. Mỗi tệp dùng `--test --test-concurrency=1 --test-timeout=180000`, preload register cho nhóm root/v2, plain cho pages/lm; timeout ngoài 300 giây/tệp, 1800 giây cho driver. Lệnh đầy đủ và exit ở `replay-{base,candidate}-commands.json`, log thô và event JSON ở `replay-{base,candidate}-NN.{log,jsonl}`.

`replay-comparison.json` so nguyên multiset event pass/fail/summary: tên, dòng/cột, error/cause/message/actual/expected/operator/details và exit. Không chuẩn hóa PID, đường dẫn, hash, count hay thông báo; reporter chỉ bỏ stack và thời gian chạy, vẫn giữ log thô. Cả 13 cặp khớp hoàn toàn; `replay-diff.json` rỗng.

| Tệp | Base P/F/S | Candidate P/F/S | Phân loại lỗi nền |
| --- | --- | --- | --- |
| `tests/lm/nx142_wave3_register.test.mjs` | 9/15/0 | 9/15/0 | base/pre-existing |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | 2/4/0 | base/env (Linux /proc/supervisor) |
| `tests/pages/build_pages.test.mjs` | 32/2/0 | 32/2/0 | base/pre-existing |
| `tests/pages/rgclean3b_slice.test.mjs` | 9/2/0 | 9/2/0 | base/pre-existing |
| `tests/pages/rgclean3c_slice.test.mjs` | 5/1/0 | 5/1/0 | base/pre-existing |
| `tests/pages/rgclean3e_slice.test.mjs` | 9/1/0 | 9/1/0 | base/pre-existing |
| `tests/pages/rgclean3h_slice.test.mjs` | 6/1/0 | 6/1/0 | base/pre-existing |
| `tests/pages/rgclean3i_slice.test.mjs` | 8/1/0 | 8/1/0 | base/pre-existing |
| `tests/pages/rgclean3l_slice.test.mjs` | 8/1/0 | 8/1/0 | base/pre-existing |
| `tests/pages/rgclean3n_slice.test.mjs` | 9/2/0 | 9/2/0 | base/pre-existing |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | base/env (Linux /proc/supervisor) |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | 1/2/0 | base/env (Linux /proc/supervisor) |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | 2/4/0 | base/env (Linux /proc/supervisor) |

Tổng replay mỗi arm: **110 đạt / 37 hỏng / 0 skip / 0 cancel**, exit 1 giống nhau ở từng tệp. NX142 thiếu `hoanbien` trong expected registry. Build-pages có bốn diagnostic facade vốn tồn tại, metadata sign thcsnq và tham chiếu JSON thcsnq chưa nằm trong bản dựng; ca deploy chỉ chạy stub, từ chối dựng nên exit 1 thay vì 2. Slice b còn census 4→33 và blob baseline lịch sử không tồn tại; c/e/i/l/n còn census/sign; h còn lỗi đối chứng nguồn lịch sử. Các lỗi này có nguyên nội dung giống base, không sửa ngoài phạm vi. NX86/NX07/NX75 yêu cầu Linux subreaper/supervisor; I1e lỗi `ENOENT scandir /proc` trên Darwin. Không biến các lỗi này thành skip hay đổi expectation.

## Kiểm tra sau stage và an toàn host

Sau khi stage đúng bốn file để census `git ls-files` thấy regression mới, chạy lại riêng hai guard đã được selector chọn (timeout ngoài 600 giây):

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/a1_release_guard.test.mjs tests/e10_hermetic_census.test.mjs
```

Kết quả: **11 đạt / 0 hỏng / 0 skip / 0 cancel**, exit 0; `final-guards.log`, `final-guards.json`. `git diff --check` đạt; diff cuối chỉ có hai test, KNOWLEDGE và báo cáo. Không có chỉnh sửa incidental hay assertion ngoài phạm vi.

I1e để fixture sống sau lỗi `/proc`. Chỉ dừng các leaf/parent của chính lệnh phiên này sau khi ghi failure và hoàn tất các callback khác; kiểm lại start time/PID identity, ancestry tới timeout của mình, cwd trong CIFIX104 và không còn child trước **từng** SIGTERM:

- Selector đầu: PID 5805 rồi 5804, ancestor timeout 91486; `owned-i1e-cleanup.json`.
- Selector chính: PID 35650 rồi 35649, ancestor timeout 29871; `selector-final-tree.cleanup.json`.
- Replay base: PID 28647 rồi 28642, ancestor timeout 92339; `replay-base-tree.cleanup.json`.
- Replay candidate: xem PID/start/ancestry/cwd trong `replay-candidate-tree.cleanup.json`, cùng ancestor timeout 92339.

Không signal theo tên, port, command line hay SHA; không signal tiến trình của job khác. Không push/deploy/release, không đọc auth home/credential, không đổi asset/ASSETS_SHA, tools/ai hoặc runtime. Bản báo cáo này và `jobs-out/CIFIX104/CIFIX104_REPORT.md` có cùng nội dung.

STATUS: GO
