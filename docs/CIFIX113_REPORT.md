# CIFIX113 — ngân sách bộ nhớ của supervisor NX83

Base ghim: `d2a77cf7b889a4b4c4c485865febdddc0ee1e876`; nhánh `mac/CIFIX113`.
Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX113`.
Máy kiểm: macOS arm64, Node `v24.22.2`; không có chứng nhận GPU mới.

## Tái hiện và nguyên nhân

Đã đọc CLAUDE.md, phần KNOWLEDGE liên quan, docs/CIFIX103_REPORT.md và tư liệu MAC_ATTACH (orig_spec, failures, ids, culprit.diff, culprit_log cùng log thô).

Hai tệp CI đều **đã xanh trên d2a77cf7b889a4b4c4c485865febdddc0ee1e876** bằng đúng lệnh CI: CIFIX70 **2/0/0**, RGCLEAN3j **10/0/0** (đạt/hỏng/skip). Theo mục 1 của job, giữ nguyên byte cả hai tệp. Không lặp lại việc đổi hash/census của CIFIX103.

`culprit.diff` cho thấy RGCLEAN3j chuyển đúng cặp tên UBND sang `contentText` và `signMaterial`, giữ các tùy chọn vẽ. TASK gốc yêu cầu “Preserve k.sign's legacy public API, fixed bilingual sign, geometry/buffers/flags/poles/cache/RNG”. Mã UBND, bảng JSON và UiText giữ nguyên; 10 ca hiện có tiếp tục kiểm census, raw-expression controls, T1/T3, vi/en, subtitle rỗng, paint/style/buffer/flags/cache/RNG và VM thật. Test mới của merge quét toàn bộ shipped graph; `status=null` của child không tự chứng minh oracle sai hay OOM.

Đối chứng riêng xác nhận lỗi trong **mã chạy supervisor NX83**: guard 6656 MiB dùng `memory.current` của cả cgroup, dù đã có RSS của cây child/fixture riêng. Cgroup gồm tiến trình khác và file cache. Trên nguyên byte helper ở base:

- Cgroup cao hơn ngưỡng đúng 1 byte làm consumer nhỏ bị ngắt và mất TAP/inventory.
- RSS riêng vượt ngưỡng trong khi cgroup thấp lại không kích hoạt guard.

Sửa phạm vi đo, giữ nguyên ngưỡng **6656 MiB**. Dùng RSS cây tiến trình được supervisor sở hữu khi có telemetry; giữ cgroup làm bằng chứng tài nguyên và fallback khi không liệt kê được tiến trình. Cgroup pressure không bị che khỏi báo cáo. RSS cây riêng và tổng cgroup là hai đại lượng khác nhau; đây không phải tối ưu hay tuyên bố giảm RAM.

Cơ chế trên có thể gây child bị ngắt sớm như CIFIX70; log CI đính kèm không có row/telemetry cgroup để chứng minh đó chính là nguyên nhân lần CI cũ. Timeout census Linux của RGCLEAN3j không tái hiện trên base ghim và không được tuyên bố đã sửa OOM. Hai test đã xanh được giữ nguyên theo chỉ dẫn của job.

## Thay đổi, tệp:dòng

- `tests/pages/fixtures/nx83/nx83_lifetime.mjs:164`: tính RSS riêng một lần cho cả sample và guard; `:171` áp dụng ngân sách cho đúng cây. Không đổi inventory/TAP, exit/signal, timeout, process ownership, reaping hoặc cleanup.
- `tests/pages/cifix113_nx83_resource_scope.test.mjs:1`: tự nạp register ở statement đầu; mọi import còn lại là dynamic. `:54` kiểm consumer thật với cgroup cao; `:104` tiêm số đo RSS quá ngân sách và kiểm ngắt/cleanup thật. Chỉ giả telemetry, không cấp phát hơn 6 GiB. Trước mọi signal, kiểm PID còn sống, ancestry của phiên test và cwd trong cây riêng.
- `KNOWLEDGE.md:1`: ghi bẫy cgroup dùng chung, đối chứng và giới hạn bằng chứng. Toàn bộ byte KNOWLEDGE cũ còn nguyên.
- `docs/CIFIX113_REPORT.md`: báo cáo này, giống từng byte với `E/CIFIX113_REPORT.md`.

## Test oracles updated

Không sửa assertion, kỳ vọng, ngưỡng hoặc skip của bất kỳ test cũ nào. Hai tệp CI, inventory NX83, UBND, UiText, checker/build, content và baseline giữ nguyên byte base. Không có rebaseline hoặc khôi phục sink chữ thô.

## Kiểm thử trước/sau

Mọi lệnh có timeout; không chạy full suite. Các số là đạt/hỏng/skip, exit của lệnh Node được lưu riêng trong `*.exit`.

| Lệnh từ gốc repo | Base | Candidate | Evidence trong E |
| --- | --- | --- | --- |
| `timeout -k 5s 900s node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` | 2/0/0; 0 | 2/0/0; 0 | `before-cifix70.tap`, `after-cifix70.tap` |
| `timeout -k 5s 900s node --test --test-concurrency=1 tests/pages/rgclean3j_slice.test.mjs` | 10/0/0; 0 | 10/0/0; 0 | `before-rgclean3j.tap`, `after-rgclean3j.tap` |
| `timeout -k 5s 120s node --test --test-concurrency=1 --test-reporter=tap tests/pages/cifix113_nx83_resource_scope.test.mjs` | 0/2/0; 1 | 2/0/0; 0 | `base-new-regression-plain.tap`, `after-new-regression-plain.tap` |
| Cùng regression với `--import ./tests/net/register.mjs` trước `--test` | 0/2/0; 1 | 2/0/0; 0 | `base-new-regression-preload.tap`, `after-new-regression-preload.tap` |
| `timeout -k 5s 1800s node --test --test-concurrency=1 tests/pages/nx83_release_fixture_lifetime.test.mjs` | Không chạy pilot riêng | 4/0/0; 0 | `after-nx83-lifetime.tap`, `focused-nx83/` |

Lượt NX83 đặt `NX83_EVIDENCE_DIR=E/focused-nx83`, `TMPDIR=E/tmp`. Giữ đủ các ca lỗi assertion/early exit/no result/late exit/torn events/interruption, không nới điều kiện success. Hai consumer thật có RSS cây riêng lấy mẫu tối đa 3.607.199.744 / 3.692.789.760 byte, không abort/leak; đây là số sau sửa, không phải phép đo giảm RAM trước/sau.

Regression cuối cùng còn được chép nguyên byte vào checkout độc lập `E/pinned-base` đúng SHA ghim: plain và preload đều **0/2/0**, exit 1 vì hai assertion ngân sách, không phải import/setup. Git metadata nằm riêng trong E; object alternate chỉ đọc từ kho Git có sẵn, dependency server là link preinstalled; không fetch/install. `pinned-checkout-proof.json`, `pinned-base-proof.json`, `pinned-new-regression-proof.json` ghi HEAD/hash/status. Overlay regression đã được xóa và base trở lại sạch trước replay các lỗi selector. Hash regression không đổi giữa lượt đỏ trên base và lượt xanh.

Khảo sát bổ sung trên base: `timeout -k 5s 180s /usr/bin/time -l env RGCLEAN3J_CENSUS=legacy node --max-old-space-size=512 tests/pages/rgclean3j_slice.test.mjs` kết thúc 134, V8 heap OOM (`base-census-heap512.*`). Đây là phép thử cố ý ép heap thấp, không phải gate hay giới hạn được đặc tả; nó không chứng minh nguyên nhân CI và không dẫn tới sửa parser/ngưỡng.

Syntax hai tệp JS thay đổi (`timeout -k 5s 60s node --check FILE`) và `git diff --check` đều đạt.

## Regression selector

Preview nguyên thay đổi, dùng timeout **5400 giây**, trả FULL vì helper được **76 test dùng (>40)**; closure trước escalation là 81/1889 tệp. Ghi **SELECTOR_FULL_SKIPPED** vì CIFIX113 cấm full suite. `E/select-focused.mjs` dùng chính `buildGraph/reach/modesOf/stemOf/stemHits`, đối chiếu số lượng với `selectedBeforeFull` và union từng tệp thay đổi; thêm ba test bắt buộc, áp dụng `loadDarwinTests/applyDarwinQuarantine` với tập thay đổi gốc trước khi ghi files-from. Không mất coverage. Proof: `selector-focused-proof.json`.

Union có 82 tệp, quarantine watchdog để lại 81 seed. Tool mở rộng dependency của các seed thành 132 tệp, `full=false`; quarantine hiện có bỏ đúng watchdog, thực chạy **131 tệp**. Không thực thi selection FULL 1889 tệp. Lệnh thật:

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX113/tmp timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2a77cf7b889a4b4c4c485865febdddc0ee1e876 --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX113/selector-focused-files.txt --run --no-cache --concurrency 2 --test-timeout 180000
```

```text
TEST_SELECT_INFO base=files changed=81 selected=132/1889 full=no graph_ms=1494 parsed=5373 reparsed=5373
TEST_SELECT pass=1551 fail=19 files=131 ms=1142441 skip=20
```

Exit **1**, giữ nguyên kết quả. `base=files` là cách CLI xử lý files-from; danh sách được suy ra từ diff đối với **d2a77cf7**, không dùng local noibo. Có `TEST_SELECT_WAIT`, không có overflow. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine `/proc` có sẵn, base/env; laptop CI chạy lại Linux. 20 skip của reporter gồm 19 skip có sẵn (OSM hai mode, R0_OV/R0_ATTACH, tám Python/Pillow, bảy GLTFPACK) và một todo; `selector-skip-lines.txt` lưu 19 dòng skip. Không thêm skip.

Hai tệp CI đạt đủ 12 ca, regression mới 2 ca và NX83 4 ca đều xanh trong chính selector. Giữ mode/preload/headless của test hiện có theo tool; không bật `--gpu` hoặc dùng kết quả này chứng nhận GPU. Raw: `selector-run.stdout`, `selector-run.stderr`, `selector-run.exit`.

## Replay các tệp đỏ

Replay toàn bộ từng tệp trên checkout base sạch và candidate: `node [--import ./tests/net/register.mjs cho root/net/v2] --test --test-concurrency=2 --test-timeout=180000 --test-reporter=E/case-reporter.mjs FILE`; server giữ cwd server. Mỗi process có deadline 900 giây, wrapper 5400 giây, `HPW_TEST_SEM_HELD=1` như selector; mọi argv/cwd/exit lưu trong `replay-*.meta.json`. Không chạy lại full selection trên base.

| Tệp dưới tests/ | Base đạt/hỏng/skip | Candidate | Phân loại |
| --- | --- | --- | --- |
| `net/nx77_traffic_fixture_isolation.test.mjs` | 5/1/0 | 5/1/0 | base/env: Darwin sampler chỉ ghi một owned process, test đòi ít nhất ba |
| `nx20_hermetic_inputs.test.mjs` | 24/2/0 | 24/2/0 | base/env: G5b float arm64; gồm parent subtest-failed |
| `nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | 2/4/0 | base/env: supervisor Linux/prctl |
| `pages/build_pages.test.mjs` | 33/1/0 | 33/1/0 | base/inherited: ledger ảnh CDE đòi 42648 byte, blob ghim là 10650 |
| `pages/cifix102_school_metadata.test.mjs` | 2/1/0 | 2/1/0 | base/inherited: oracle raw label đòi 1 finding, hiện tại 0 |
| `qa/nx265_d13_evidence.test.mjs` | 64/0/0 | 64/0/0 | timeout 20 giây trong selector không tái hiện |
| `tools/tsport_test_select.test.mjs` | 14/2/0 | 14/2/0 | base/env: jobId lấy CIFIX113 từ đường dẫn E, khác giả định fixture |
| `v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | base/env: `/proc` không có trên Darwin |
| `v2/nx07_migration_scope.test.mjs` | 1/2/0 | 1/2/0 | base/env: supervisor chỉ hỗ trợ Linux |
| `v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | 2/4/0 | base/env: Linux supervisor/startup witness |

Cả hai phía có **175 case, 157/18/0**, cùng trạng thái/skip và cùng assertion/actual/expected ở 18 ca hỏng. Chín tệp khớp toàn bộ payload lỗi sau chuẩn hóa prefix checkout, temp, PID, thời gian; không so stack. Riêng NX188 có cùng assertion `cleanup.owned.length >= 3`, thực tế **1** ở cả hai, actual=false/expected=true. Diagnostic JSON chứa RSS lấy mẫu khác nhau **1130496 / 180224 byte**; giữ nguyên các giá trị này, không chuẩn hóa RSS và không tuyên bố toàn bộ message giống nhau. `replay-comparison.json` giữ exact-payload mismatch đó; `replay-verdict.json` chứng minh cùng predicate thất bại và lưu giá trị thô. Mười tệp test đỏ đều nguyên byte base.

Trong 19 lỗi selector, **18** được xác nhận trên base; **một timeout NX265** không tái hiện trên cả base/candidate (64/0/0 mỗi phía). Không gọi timeout này là đã được sửa hoặc đã chứng minh hỏng giống hệt base. Không có lỗi ở mã/test mới của deliverable. Các dữ liệu thô và sai khác được giữ trong `replay-*.jsonl`, `replay-differences.json`, `replay-verdict.json`.

I1e để lại hai interval fixture sau khi assertion `/proc` đã hỏng. Chỉ dọn leaf rồi parent riêng của lượt chạy, không signal worker/selector. Mỗi signal kiểm mới PID/start/ancestry tới shell của phiên và cwd trong worktree hoặc E. Receipt selector: `selector-owned-i1e-cleanup.json`; replay: trường `cleanup` của hai meta I1e. Không signal tiến trình job khác hoặc theo tên/port/SHA.

## Incidental và phạm vi cuối

Không có incidental edit. Diff chỉ bốn path đã nêu. `scope-audit.json` chứng minh hai test CI và 10 pin runtime/checker/content/inventory khác nguyên byte; toàn bộ KNOWLEDGE cũ và regression đã chạy cũng được kiểm hash. Không đổi asset/ASSETS_SHA, flags, tools/ai hoặc các checker bảo vệ. Không push, deploy, restart dịch vụ, cài gói hay fetch mạng. Code và báo cáo được commit trên nhánh riêng; bằng chứng Git cuối ở `E/final-git.json`.

STATUS: GO
