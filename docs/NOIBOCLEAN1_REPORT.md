# NOIBOCLEAN1 — Dọn bằng chứng E/ và đồng bộ selector QA

Ngày 17/11/2026, Mac arm64. Base duy nhất: `5752f63d352e6b6c742f708f76ebcfd2ff694b67`; nhánh `mac/NOIBOCLEAN1`. Commit mã: `680c846657c5f01348ddf5a37bcae1956e81099c`.

Phần sửa mã đã hoàn thành và không phát sinh lỗi kiểm thử mới. Kết luận toàn hộp là **NO-GO do sự cố Git trỏ ra ngoài worktree**, cần orchestrator kiểm tra tác động; không lấy các lỗi base/env làm lý do NO-GO. Không push, deploy, phát hành hoặc viết lại lịch sử; không dùng tác tử con.

## Thay đổi và tham chiếu E/

- Xóa toàn bộ **473 tệp, 66.691.819 byte** của `E/` trong một commit. Không thay đổi lịch sử Git; snapshot cũ còn tại base và cây đối chứng riêng trong jobs-out.
- Thêm đúng dòng `/E/` cùng chú thích `thư mục bằng chứng của hộp, không commit` vào `.gitignore`.
- Thêm `tests/repo_hygiene_evidence.test.mjs`: plain Node, timeout Git 30 giây, kiểm tra index không track `E` và dòng ignore; skip rõ ràng khi không ở Git worktree.
- Chỉ đổi selector trong `tools/qa/ld_invite_browser.mjs:28`, `tools/qa/d9_solo_browser.mjs:19`, `tools/qa/d9_browser.mjs:103` sang `#brandIdp`. Giữ nguyên `d9LoginProvider==='google'`.
- Thêm đúng một bullet được giao tại `KNOWLEDGE.md` §8e.

Đã dò tệp tracked ngoài `E/`, gồm tests/tools/js/server/docs và các tên helper/JSON thực sự có trong gói E. Chỉ có **một consumer thực thi**; năm dòng còn lại tham chiếu gói này là ghi chép lịch sử trong `docs/ENTRY1OR_REPORT.md`, không phải import/read đang chạy. Các đường dẫn E trong báo cáo job khác cũng được lưu trong census, không coi chúng là phụ thuộc thực thi. Bằng chứng: `e-reference-audit.json`.

| Di chuyển | Đích | Consumer cập nhật |
|---|---|---|
| `E/dispatch_input.mjs` | `tests/fixtures/entry1or/dispatch_input.mjs` | `tests/entry1_release.test.mjs:8` |

Helper giữ nguyên pin dispatch lịch sử `bd85b535998e413a082c9355950ed7ecb3432d6c`, assertion `gitHas` và timeout; chỉ sửa import `gitHas` theo vị trí mới. Pin này là fixture bất biến của ENTRY1OR, không phải base/diff target của NOIBOCLEAN1.

Consumer nói trên không được lặp lại trong WRITE_SET, nhưng Work 1 yêu cầu rõ “If a test or tool needs one of those helpers, move it ... and update the reference”. Đã sửa đúng một import, không đổi assertion. Không có thay đổi mã tracked nào khác ngoài các tệp giao và cập nhật consumer này.

## Kiểm tra tập trung

Mọi lệnh dài có timeout; mọi lệnh selector có timeout 90 phút. Sau khi cô lập Git, cây đối chứng giữ nguyên toàn bộ tệp tracked tại base, cùng 12.441 mục audit không checkout như môi trường ban đầu; diff tracked của base rỗng. Bản sao nguyên byte của test mới được đặt untracked tại cây base chỉ để chứng minh đỏ trên base.

| Kiểm tra | Ứng viên | Base ghim |
|---|---|---|
| Test hygiene plain | 1 đạt / 0 hỏng / 0 skip | 0 / 1 / 0 |
| Test hygiene với register | 1 / 0 / 0 | 0 / 1 / 0 |
| Bản source archive không có Git | 0 / 0 / 1; lý do skip rõ | không áp dụng |
| Test mới + `tests/entry1*.test.mjs`, D9 review, RGCLEAN3b/3d | 105 đạt / 3 hỏng / 0 skip | 104 đạt / cùng 3 hỏng / 0 skip; chưa có test mới |
| `node --check` ba tool QA | đạt cả ba | không áp dụng |
| `grep -rn brandGoogle` trên mjs/js/html/css, loại node_modules | 0 kết quả, exit 1 | trước sửa có ba selector |
| `git ls-files -- E`; `git check-ignore E/NOIBOCLEAN1_probe` | rỗng; bị ignore | E còn 473 tệp |

Lệnh Node tập trung dùng `--import ./tests/net/register.mjs --test --test-concurrency=1`; test mới còn chạy riêng plain và preload. Log: `regression-final-{plain,preload}.log`, `regression-base-isolated-{plain,preload}.log`, `regression-archive-skip.log`, `named-{candidate,base}-isolated.log`, `brandGoogle-final-scan.log`.

Ba lỗi của nhóm bắt buộc giống base: một oracle ENTRY1OR còn so include manifest trước dòng DACAU2A; hai census RGCLEAN3b/3d bị lỗi export trùng trong `js/life_solo.js`. Không sửa các oracle này vì job không thay đổi hành vi tương ứng.

### Smoke D9 solo

Đã chạy thành công `node tools/qa/gpulock.mjs run -- bash tools/qa/d9_solo.sh`, headless, **4/4** trường hợp: rộng 1280/390 × storage sạch/cũ. Tất cả mở age dialog, 0 request net/auth/Supabase và 0 lỗi JavaScript. Đây là kiểm front door CPU, không chứng nhận GPU/perf.

Script gốc ghim cổng 9808 và đường dẫn tạm dùng chung. Harness chỉ trong jobs-out chạy nguyên script, thay server bằng bind cổng **0**, ánh xạ URL sang cổng thực **58394**, và cố định cơ sở import module. Không sửa assertion browser hay `.sh` tracked. Trước khi dừng server, harness xác minh PID thuộc shell vừa tạo và cwd thuộc worktree. Log: `d9-solo-final.log`, `d9-solo-final/owned-signals.jsonl`.

Lượt harness đầu lỗi `ERR_INVALID_URL` trước khi mở browser; đã sửa cơ sở import trong harness jobs-out và giữ nguyên log thất bại `d9-solo-run.log`. Lượt cuối đạt đủ bốn ca.

## Selector và đối chứng hồi quy

Preflight từ công cụ được giao:

```sh
timeout 90m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5752f63d352e6b6c742f708f76ebcfd2ff694b67 --json
```

Kết quả: 482 đường dẫn thay đổi, 1.957 test trong census; FULL vì `tests/fixtures/entry1or/dispatch_input.mjs được 78 test dùng (> 40)`.

**SELECTOR_FULL_SKIPPED**: spec cấm full suite. Không chạy FULL. Dùng nguyên API `buildGraph`, `reach`, `modesOf`, `stemHits` để lấy hợp lựa chọn từng tệp (101 test), cộng danh sách regression được giao thành 110 tệp. Runner cuối dùng nguyên `runTests`, serial/concurrency, semaphore Mac và `applyDarwinQuarantine` của selector, với đúng danh sách tệp thực sự thay đổi. Harness ở `selector-plan.mjs`, `run-selector.mjs`, `selector-supervisor.py`; không sửa công cụ selector.

```text
TEST_SELECT pass=1319 fail=74 files=109 ms=912916 skip=20
```

Có một dòng `TEST_SELECT_DARWIN_SKIP` cho `tests/fix2fu_watchdog.test.mjs` (rò fixture /proc trên macOS, owner WDMAC), nên chạy 109/110 tệp; 20 skip trong dòng tổng là skip ở cấp test. Quarantine là base/env, CI laptop chạy lại Linux. Việc chờ suất không được coi là lỗi; lượt đối chứng browser đã chờ 74.232 ms rồi chạy bình thường.

Lượt CLI dự phòng đầu cũng được lưu:

```sh
timeout 90m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5752f63d352e6b6c742f708f76ebcfd2ff694b67 --files-from /Users/macstudio/hp-world-work/jobs-out/NOIBOCLEAN1/test-select-files.txt --run
```

```text
TEST_SELECT pass=1796 fail=82 files=165 ms=1891391 skip=22
```

Không dùng lượt đầu làm gate cuối: đưa tên test vào `--files-from` khiến chúng bị coi là tệp sửa, mở rộng thêm test và bỏ qua quarantine của các test đó; một phần lượt này còn chịu sự cố Git dưới đây. Sau đó chạy lại lựa chọn thực tế bằng API gốc và Git đã cô lập. Đây vẫn không phải full suite. Log cả hai lượt giữ nguyên: `test-select-run.log`, `test-select-final.log`.

**Toàn bộ 74 failure cuối tái hiện trên base ở 22 tệp**, không có failure mới. Có 73 khối diagnostic có cùng tên/vị trí/thông báo lỗi chính sau khi thay tiền tố đường dẫn hai cây; failure còn lại là parent NX21 có các subtest hỏng, xuất hiện trên cả hai phía. Không sửa hoặc bỏ assertion. Chi tiết máy đọc: `failure-comparison.json`.

| Tệp | Failure ứng viên | Failure base | Phân loại |
|---|---:|---:|---|
| `tests/e10_hermetic_census.test.mjs` | 1 | 1 | base/env |
| `tests/entry1_release.test.mjs` | 1 | 1 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | 4 | base/env |
| `tests/pages/build_pages.test.mjs` | 2 | 2 | base/env |
| `tests/pages/cifix111_rgclean3c_integration.test.mjs` | 1 | 1 | base/env |
| `tests/pages/rgclean3b_slice.test.mjs` | 1 | 1 | base/env |
| `tests/pages/rgclean3c_slice.test.mjs` | 1 | 1 | base/env |
| `tests/pages/rgclean3d_slice.test.mjs` | 1 | 1 | base/env |
| `tests/pages/rgclean3e_slice.test.mjs` | 1 | 1 | base/env |
| `tests/pages/rgclean3h_slice.test.mjs` | 1 | 1 | base/env |
| `tests/pages/rgclean3l_slice.test.mjs` | 1 | 1 | base/env |
| `tests/pages/rgclean3n_slice.test.mjs` | 2 | 2 | base/env |
| `tests/qa/nx182_gdd_trace.test.mjs` | 1 | 1 | base/env |
| `tests/tools/tsport_test_select.test.mjs` | 2 | 2 | base/env |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | 2 | base/env |
| `tests/v2/g3a_isolation.test.mjs` | 2 | 2 | base/env |
| `tests/v2/g3c_isolation.test.mjs` | 2 | 2 | base/env |
| `tests/v2/g4d_isolation.test.mjs` | 2 | 2 | base/env |
| `tests/v2/i1e_activation.test.mjs` | 2 | 2 | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | 2 | base/env |
| `tests/v2/nx21_port_isolation.test.mjs` | 38 | 38 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | 4 | base/env |

Tổng hàng bảng là 74; NX21 gồm failure của parent. Các nhóm nguyên nhân: pin/census/migration cũ, thiếu `/proc` hoặc helper Linux trên Mac, bootstrap game vướng export trùng, và fixture semaphore suy luận job từ đường dẫn jobs-out. Đối chứng: `named-base-isolated.log`, `base-e10-nx86.log`, `base-root-v2.log` (25/52), `base-browser.log` (0/2), `base-remaining.log` (91/12).

Đã chạy test browser hiện hữu do selector chọn: `tests/v2/fixtures/nxjc/rendered.test.mjs`, headless Chrome qua gpulock/ANGLE Metal. Cả hai ca đỏ trên ứng viên và base: timeout 300.000 ms tại cùng `realPage` khi chờ game sẵn sàng, 0 hàng đo. Không dùng nó làm bằng chứng GPU/look/perf, không dừng hoặc bỏ regression chỉ vì cần browser.

Fixture I1e Linux phát sinh ENOENT `/proc` và giữ các tiến trình timer sau khi báo hết assertion. Harness dọn riêng các hậu duệ do phiên tạo, kiểm ancestry và cwd trước từng SIGTERM; giữ nguyên các failure. Bằng chứng `selector-owned-cleanup.jsonl`, `test-select-final-cleanup.jsonl`, `base-root-v2-cleanup.jsonl`. Không signal tiến trình job khác, không kill theo tên/cổng/SHA. Các lượt chạy đã kết thúc.

## Release plan default và phocang

Đã gọi `planBuild` thật từ `tools/build_pages.mjs` tại base và commit mã, ngày đầu vào cố định để đối chiếu. **Không đạt `errors=[]`: mỗi site có cùng bốn lỗi sẵn trên base**; không sửa công cụ text/build để che lỗi.

| Site | Lỗi base / ứng viên | Số đầu ra mỗi phía | Đối chiếu |
|---|---:|---:|---|
| default | 4 / 4, giống nhau | 4.517 | 4.516 mục giống nguyên; chỉ `version.json.sha` đổi theo commit |
| phocang | 4 / 4, giống nhau | 4.517 | 4.516 mục giống nguyên; chỉ `version.json.sha` đổi theo commit |

Bốn lỗi: `js/life_solo.js:7` export trùng `soloLifeWalletRef`; ba finding `source-context: UI text sink: source text` tại `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41`. Tất cả nằm ngoài WRITE_SET. Theo MAC TEST RULE, các lỗi kế thừa này được ghi base/env và không tự làm job NO-GO.

**2.191 đường dẫn/byte đầu vào phát hành không đổi.** Đã so từng mục đầu ra gồm loại, kích thước, blob OID và SHA-256 nội dung; chỉ metadata SHA của phiên bản khác. `E/` không góp mục phát hành nào. Bằng chứng: `release-base-final.json`, `release-candidate-final.json`, các ledger `release-*-entries.json`, `release-parity.json`. Không tạo hay triển khai bản phát hành.

## Sự cố Git ngoài phạm vi — lý do NO-GO

Trong khi dựng cây đối chứng, Git có lúc trả `--show-toplevel` là `/Users/macstudio/hp-world-work/jobs-out/CIFIX121/base-snapshot` dù cwd và `-C` là cây NOIBOCLEAN1 hoặc base riêng. Các biến `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR` không được đặt. Biểu hiện cùng dạng sự cố `core.worktree` đã ghi trong `docs/CIFIX102_REPORT.md:102`; chưa lưu origin cụ thể của config trước khi thêm override riêng.

**Lệnh `git checkout-index -f -z --stdin` nhận 2.983 đường dẫn baseline và đã exit 0 trước khi kiểm lại Git top. Vì config trỏ sai, lệnh này có thể đã ghi các tệp baseline sang cây CIFIX121. Không có bằng chứng để kết luận tác động ngoài cây đã được khôi phục.** Không tự đọc, sửa, xóa hoặc reset cây của job khác để xử lý tiếp.

Đã đặt `core.worktree` bằng config riêng từng worktree NOIBOCLEAN1 và base (không thay config chung), khôi phục chỉ base riêng với `checkout-index --prefix` tuyệt đối, kiểm Git top hai phía đúng và diff tracked base rỗng. Sau đó chạy lại các gate liên quan và toàn bộ đối chứng trên hai cây riêng. Log: `base-setup.log`, `git-isolation-initial.json`, `git-isolation.json`, `git-worktree-origins.log`, `shared-git-incident.json`.

Orchestrator cần kiểm tra cây CIFIX121 bị trỏ tới trước khi đóng sự cố và duyệt nhập job. NO-GO này là về tác động có thể phát sinh từ thao tác của hộp, không phải vì 74 failure base/env hoặc thời gian chờ slot.

## Test oracles updated

Không có assertion/oracle nào được sửa. `tests/entry1_release.test.mjs:8` chỉ đổi `../E/dispatch_input.mjs` thành `./fixtures/entry1or/dispatch_input.mjs`, theo yêu cầu chuyển helper và cập nhật consumer tại Work 1.

## Incidental

Không có thay đổi census/registry/count/snapshot incidental. Override Git riêng, cây base, harness và bằng chứng đều là dữ liệu ngoài bản vá tracked của repo.

Báo cáo này có cùng nội dung tại `docs/NOIBOCLEAN1_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/NOIBOCLEAN1/NOIBOCLEAN1_REPORT.md`. Bản vá mã đã commit trên nhánh job; báo cáo được commit riêng, không viết lại commit xóa E.

STATUS: NO-GO: chưa xác minh tác động ghi ngoài worktree do Git trỏ sang cây CIFIX121
