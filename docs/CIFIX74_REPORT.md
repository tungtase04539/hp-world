# CIFIX74 — kiểm chứng hồi quy cleanup NX102

Base duy nhất: `60f9ebf29fdb7af88166b3fa10b698ec5082fae8`; nhánh `mac/CIFIX74`, worktree sạch lúc bắt đầu. Môi trường Darwin arm64, Node v24.22.2. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX74`. Đã đọc `CLAUDE.md`, các mục NX102/CIFIX24/CIFLAKY trong tài liệu repo và tư liệu MAC_ATTACH của CIFIX74.

**Đã xanh trên `60f9ebf29fdb7af88166b3fa10b698ec5082fae8`: 16 đạt / 0 hỏng / 0 skip.** Chạy đúng lệnh CI trước mọi sửa đổi. CIFLAKY `daa6c88fe8c5bc6d5e17ce04e2c4d52df1fa0c40` đã sửa cách cô lập fixture và nằm trong lịch sử của base dispatch. CIFIX74 giữ nguyên toàn bộ mã chạy, test NX102 hiện có, inventory và baseline gap.

Nguyên nhân assertion trong log CI: `server/test/nx102_route_census.test.js:209` ở `e2dc82e` đòi **toàn bộ** thư mục fixture không có `tmp-*`. Census khác có thể đang dùng một thư mục như vậy; kết quả cleanup của lượt đang kiểm không quyết định được sự tồn tại của sibling. Các co-writer và thay đổi trước đó được ghi tại `docs/CIFLAKY_REPORT.md`. Bản hiện tại tạo root riêng tại `server/test/nx102_route_census.test.js:28`, kiểm root đó sau cleanup tại `:224`, đồng thời cấm thêm entry mới vào shared fixtures tại `:229`.

`culprit.diff` của MAC_ATTACH chỉ thêm 77 dòng `docs/RG4bFU_REPORT.md`. Không có thay đổi mã chạy để quy lỗi cleanup trực tiếp cho RG4bFU. `server/scripts/route_census.mjs` ở merge RG4bFU và base dispatch khớp SHA-256 `3d4de3012b0a8273f3555fce025946280d040380ff7ba4623d802a40a09ebe7c`; phần cleanup chỉ xóa thư mục do chính lượt đó tạo. Bằng chứng hiện có giải thích và tái tạo chính xác assertion CI; không chứng minh tiến trình nào đã để lại sibling trong lượt CI gốc. Không sửa tên API hay làm lại TASK 7/8; giữ nguyên ý định verification-only của RG4bFU.

Thay đổi trong CIFIX74:

- `server/test/cifix74_census_isolation.test.js:13`: thêm regression hành vi, sao chép nguyên byte test/script census và ba JSON reviewed sang scratch riêng, giữ một sibling `tmp-*` có marker trong fixture riêng đó rồi chạy chính ca setup-failure trong tiến trình con. Đòi đúng 1 test chạy/đạt, 0 hỏng/skip, đúng lỗi `injected_setup_failure`, không gap mới, không scratch sở hữu còn sót, và dữ liệu sibling còn nguyên. Mọi thư mục được regression tạo đều được xóa bằng `finally`; không tạo sibling trong fixtures của repo, không xóa thư mục của lượt khác.
- `KNOWLEDGE.md:1`: ghi bẫy về quyền sở hữu thư mục và phân biệt đối chứng lịch sử với base đã sửa.
- `docs/CIFIX74_REPORT.md`: báo cáo này, sao chép nguyên byte ra `E/CIFIX74_REPORT.md`.

Không sửa, xóa, skip, nới timeout/ngưỡng hoặc đổi kỳ vọng của bất kỳ test hiện có nào. Ngoại lệ sửa test sai không được dùng trong job này. Ca mới gọi nguyên test hiện tại, bao gồm kiểm cleanup trong root sở hữu; vì thế không thay kiểm cleanup bằng việc bỏ qua mọi thư mục tạm.

Các số dưới đây theo thứ tự đạt/hỏng/skip. Lệnh chạy từ gốc repo trừ dòng có `cd server`. Mọi lệnh dài có timeout; `TMPDIR=E/tmp` giữ scratch và cache trong evidence của job. Log ghi đầy đủ stdout/stderr, không dùng mạng/cài gói.

| Kiểm tra | Lệnh | Kết quả / evidence |
| --- | --- | --- |
| CI gốc, tư liệu cung cấp | `cd server && node --test --test-concurrency=1 test/nx102_route_census.test.js` ở `e2dc82e` | 15/1/0, exit 1; MAC_ATTACH `failures.txt`, đúng lỗi shared-directory tại `:209` |
| CI trước sửa | `cd server && node --test --test-concurrency=1 test/nx102_route_census.test.js` | 16/0/0, exit 0, 66.738 s; `E/base-ci.log` |
| Regression mới, plain | `cd server && node --test --test-concurrency=1 test/cifix74_census_isolation.test.js` | 1/0/0, exit 0; `E/regression-current.log` |
| Regression mới, preload | `node --test --import ./tests/net/register.mjs server/test/cifix74_census_isolation.test.js` | 1/0/0, exit 0; `E/regression-preload.log` |
| Guard cô lập đã có | `node --test tests/ci/ciflaky_guard.test.mjs` | 3/0/0, exit 0; `E/ciflaky-guard.log` |
| Đối chứng lịch sử | `python3 E/historical-control.py` chạy cùng regression với nguyên byte test NX102 ở `e2dc82e` | Regression 0/1/0; child 0/1/0, đúng assertion `fs.readdir(fixtures)` tại `:209`; `E/regression-historical.log` |
| Đối chứng base ghim | Cùng helper, test NX102 lấy từ `60f9ebf` | 1/0/0, exit 0; `E/regression-pinned-base.log` |
| CI sau thay đổi | `cd server && node --test --test-concurrency=1 test/nx102_route_census.test.js` | 16/0/0, exit 0, 52.232 s; `E/after-ci.log` |

Helper lịch sử tạo bản sao hai test trong E, symlink các dependency về worktree này. Regression tự sao chép nguyên byte test/script và ba JSON sang scratch riêng trước khi tạo sibling; JSON gốc chỉ được đọc, không bị pollute kể cả khi chạy song song. Script runtime đã được đối chiếu khớp byte với **cả hai** commit; không checkout/ghi đè tệp đích đang xanh. SHA-256, ref, argv, cwd, timeout, thời gian và exit code của từng đối chứng có trong `E/historical-controls.json`. Đây là đối chứng đỏ trên phiên bản lịch sử bị lỗi, **không phải fails-on-base dispatch**: base đã xanh nên không thể đồng thời tuyên bố regression đỏ trên base đó. Theo yêu cầu không đụng test đã xanh, không tạo thay đổi sản phẩm giả để đạt nhãn này.

Selector và phạm vi:

Đã chạy `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 60f9ebf29fdb7af88166b3fa10b698ec5082fae8 --run`, timeout ngoài 5400 s. Plan chọn 62/1738 tệp, `full=false`; một `TEST_SELECT_DARWIN_SKIP` loại watchdog `/proc` đã quarantine, nên thực chạy 61 tệp. `E/selector-plan.json` và `E/selector-plan-final.json` có cùng danh sách, kể cả sau khi chuyển regression sang fixture riêng. Selector chờ đủ 1,200,008 ms rồi tự `TEST_SELECT_WAIT_OVERFLOW` và chạy theo cơ chế fail-open; không sửa cấu hình suất. Không chạy full suite.

Selector hoàn tất, exit 1; không chạm timeout ngoài. Nguyên dòng kết quả:

```text
TEST_SELECT pass=840 fail=46 files=61 ms=1354509 skip=1
```

| Nhóm selector | Tệp | Đạt/hỏng/skip |
| --- | ---: | ---: |
| root/net, register | 15 | 165/1/1 |
| v2, register | 13 | 159/40/0 |
| Pages | 4 | 78/3/0 |
| other | 18 | 354/2/0 |
| server | 11 | 84/0/0 |

Ca skip trong footer là kiểm attached CSV cũ (`R0_OV not set`), khác với tệp watchdog được quarantine trước chạy. Regression CIFIX74 đạt trong nhóm server. Log đầy đủ: `E/test-select.log`; không nhận kết quả này là toàn nhánh xanh.

Đối chứng các lỗi chọn thêm dùng checkout sparse sạch tại `E/pinned-base`, HEAD đúng `60f9ebf29fdb7af88166b3fa10b698ec5082fae8`; trạng thái sạch trước khi chạy có trong `E/base-checkout.json`. Chỉ symlink dependency đã cài, không install/fetch. Các lệnh dưới đây chạy từ checkout đó, với `TMPDIR=E/tmp`:

| Đối chứng base | Lệnh | Đạt/hỏng/skip, child exit / evidence |
| --- | --- | --- |
| NX79 và graph port/food | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/nx79_road_scope_lifetime.test.mjs tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/v2/g4d_isolation.test.mjs tests/v2/nx21_port_isolation.test.mjs` | 18/40/0, exit 1; `E/base-selected-regressions.log`, 62.273 s; thêm `NX79_OUT=E/base-nx79` để giữ raw child TAP |
| I1e `/proc` | `python3 E/base-i1e-control.py`; child `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='^I1e smoke timeout cleans a real detached grandchild before returning$' tests/v2/i1e_activation.test.mjs` | 0/1/0, child exit 1; `E/base-i1e.log`, `E/base-i1e-result.json`; supervisor 1.943 s, deadline 40 s |
| Pages | `node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='^(kế hoạch dựng từ HEAD|deploy_pages: giữ cổng cấm phát hành|RG4e residuals are exactly)' tests/pages/build_pages.test.mjs tests/pages/rg4e_ui_text.test.mjs` | 1/3/0, exit 1; `E/base-pages.log`, 195.925 s |
| Semaphore F2 | `HPW_TEST_SEM_HELD=1 node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='^F2: (HPW_TEST_SLOTS=1|hai lượt giữ)' tests/tools/tsport_test_select.test.mjs` | 0/2/0, exit 1; `E/base-tsport.log`, 1.341 s; giữ đúng env của child selector |

Toàn bộ 46 lỗi selector khớp đầy đủ multiset tên lỗi với base, không thiếu hay thêm tên; `E/selector-base-comparison.json` lưu từng ca và số đếm. Nhóm server không có lỗi. Phân loại:

- `base/pre-existing`: NX79 chỉ thu được 14 tên đạt trong inventory 42 tên. G3a/G3c/NX21 bị chặn bởi `NX21_UNKNOWN_EDGE: js/lm/index.js -> import('./' + file) @8514`, dẫn tới các lỗi matrix đã có; G4d nhận 25 module food thay vì mảng rỗng. Cùng lỗi trên checkout base, không sửa các cổng này.
- `base/pre-existing`: hai test build Pages vấp các refusal đã có từ source của HEAD ghim; CLI dùng dry-run/stub. RG4e còn kỳ vọng finding `world_meshes.js` đã biến mất trên base, trong khi bốn finding street/world-label vẫn đúng nguyên byte. Không đổi kỳ vọng/gate/manifest.
- `base/env`: I1e đọc `/proc` trên macOS. Hai ca F2 phụ thuộc job ID (kỳ vọng `job=-`, thực tế `job=CIFIX74`) và env semaphore được selector truyền xuống. Tái hiện cả hai với cùng env trên base. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` cũng là base/env; laptop CI chạy lại trên Linux.

I1e giữ fixture sau lỗi `/proc`. Chỉ bốn PID fixture của selector và đối chứng base được gửi SIGTERM, theo thứ tự con trước cha, sau khi kiểm lại start time, ancestry sống về shell do phiên này tạo và cwd trong worktree/E ngay trước từng tín hiệu. Hai PID của lượt selector đã được xác nhận thoát; đối chứng base tự kết thúc exit 1 sau cleanup. `E/selector-process-audit.json`, `E/base-i1e-owner.json` và `E/signal-audit.jsonl` lưu audit; không signal process group hoặc tiến trình job khác. Các lỗi vẫn được giữ đỏ trong số liệu.

`E/verification.json` giữ số đếm và SHA-256 các log đích trước/sau, regression và guard. `E/scope.json` xác nhận script/test/fixture NX102 vẫn khớp base và không có `tmp-cifix74-*` trong fixtures repo. Gates CIFIX74 chỉ dùng Node; selector chạy các test hiện có theo chế độ được chọn. Không đo GPU, sửa asset/ASSETS_SHA, sửa tools/ai hoặc gate tools, install/fetch, push, deploy, restart server vận hành hay dùng child agent. GO áp dụng cho deliverable CIFIX74 và các test mới, với base/pre-existing và base/env đã đối chứng ở trên.

Incidental: không có.

STATUS: GO
