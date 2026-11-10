# NXRb — NX75: vòng đời fixture migration lồng nhau

Kết quả hiện tại: sửa được lỗi thứ tự tại consumer thật; regression và các ca gốc đạt. Chưa đủ điều kiện GO: hai batch 20 lượt không hoàn tất trong ngân sách đo được, và bộ test được selector chọn còn lỗi ngoài allowlist. Không miễn trừ các lỗi đó.

## Nguồn, phạm vi và thời hạn

- Source noibo: `befe55662fe198a2a87de5d15e347495db5896dc`.
- Flattened root BASE và HEAD ban đầu: `8ec8205182152e00008957dc2572994488f2c512`.
- JOB_STARTED: `1794336994` = 2026-11-10 18:56:34 UTC; JOB_END: `1794347794` = 21:56:34 UTC. Không đặt lại mốc khi chạy kiểm.
- Đã đọc primer trước khi thăm mã; task hiện tại thắng primer cũ. Hash tất cả 10 đầu vào trong manifest và ba tệp neo khớp (`input-hashes.json`).
- Chỉ sửa hai consumer được phép, thêm fixture/regression NX75 và báo cáo này. Không sửa SQL, runner, migration_220, fleet_running, fixture NX07, helper dùng chung, CI, package/lock, world/render hay dữ liệu.
- Bằng chứng ngoài repo: `/work/evidence/nxrb/`. Không browser/GPU/diag/perf; không thay chính sách CI. Hai REQUIRES_LOG thuộc host; kho Git phẳng trong hộp không có lịch sử merge để chứng thực chúng.

## Nguyên nhân đã chứng minh và giới hạn suy luận

Log lưu trữ có concurrency 16 rồi retry 4; retry không cô lập. SIGKILL chứng minh lần chạy bị ngắt, không chứng minh OOM hoặc nguyên nhân của lần CI đó.

Regression mới đọc import `runTarget` của consumer NX07 hiện hành rồi gọi đúng target migration 220 và G9r migration 240. Probe chỉ giữ kết quả `createDb` thật ngay sau `waitReady`, trước khi caller nhận handle; không thay SQL, dữ liệu hay assertion. Trên harness cũ, hủy caller không dừng target đầu; target thứ hai vào `createDb` khi target đầu vẫn giữ DB và root. Tại lần đỏ 03: first held lúc `1794337644011`, second db-enter lúc `1794337644709`, first db-closed lúc `1794337646916`. Hai target đều thoát 0; regression thất bại vì thứ tự tài nguyên, không vì bootstrap hay SIGKILL.

G7 cũ cũng tiếp tục callback sau khi tín hiệu caller bị hủy trong acquisition; assertion yêu cầu AbortError bắt được sai hành vi này. Case giữ nguyên tên public/game, chạy DB thật và migration thật. Bản sửa chờ acquisition, đóng handle rồi mới trả lỗi hủy; game mode chỉ bắt đầu sau disposal. Không mở thêm một full migration boot để thử helper.

`base-red.tap` được ghi trước mọi sửa đổi tệp cũ: 4 ca, 2 đạt/2 lỗi, exit 1, signal null. Hash regression ở lần đỏ và lần xanh đầu giống nhau: `76f533d5bf6bd1adb87112e67d47100a54e01d3a0368a55cdcf0c6a74542b8c5`. `base-red-exit.json` giữ SHA của cả regression lẫn hai consumer nguyên bản. `assertion-preservation.json` xác nhận mọi dòng assertion của hai consumer giữ nguyên.

## Thay đổi fixture

`fixtures/nx75/lifetime.mjs` xếp lượt theo toàn bộ lifetime, đăng ký after-hook trước acquisition, chờ close trong finally và truyền lỗi body/close. Lỗi cleanup làm lượt sau bị chặn. NX07 truyền signal/context vào wrapper; mutation body giữ turn tới khi fixture đóng xong. G7 dùng cùng cơ chế cho mỗi public/game DB; mỗi lifecycle chỉ có một boot.

`process.mjs` và `supervise.py` dùng root riêng, bỏ NODE_TEST_CONTEXT, ép TAP và giữ các kiểm substantive/bootstrap/cancelled/skipped/todo. Supervisor Linux dùng subreaper, ghi PID/start-time/PGID, thu hồi cả hậu duệ detached. Khi hủy/quá hạn: TERM, KILL sau 2 giây nếu cần, chờ và reap trong tổng giới hạn 10 giây; chỉ xóa root sau khi hết owner. Thư mục evidence được giữ khi lỗi. Môi trường chỉ truyền qua spawn; evidence giữ tên biến, không giữ giá trị. Ownership token dựa trên PID và output path duy nhất.

Regression còn khẳng định lỗi acquisition, assertion và close không bị nuốt; cleanup fault bị bắt bằng assert.rejects và chặn lượt sau. Case parent-exit/deadline tạo hậu duệ tự làm, buộc KILL fallback và khẳng định `/proc/<pid>` biến mất. Đây là lỗi cleanup được regression kiểm, không phải target lỗi được coi là đạt.

Giới hạn chưa chứng nhận: supervisor hiện cần Linux `/proc`, `prctl` và Python 3; chưa kiểm host khác. DB trong G7 chạy trong process của consumer: cancellation chờ acquisition/close hoàn tất, nhưng handle bị kẹt vô hạn bên trong `createDb` trước khi trả về chưa có cơ chế thu hồi riêng ngoài deadline của process gọi. Không tuyên bố đáp ứng trọn vẹn giới hạn này.

## Assertion và population được giữ

| Kiểm | Vị trí giữ lại | TAP/population |
| --- | --- | --- |
| Exit đúng của migration 220 / 240; deadlines 80/80 giây | nx07_migration_scope.test.mjs:12,17 | 2 tên NX07 nguyên bản |
| Mutation 2 PASS / 7 DETECTED; deadline 115 giây | nx07_migration_scope.test.mjs:22 | Tên thứ ba nguyên bản, đủ chín kết quả |
| Fresh owner history; defaults/origins/integer CHECK/legacy isolation/FK cascade/RLS; runner idempotence | migration_220.test.mjs:10, fixtures/nx07/proofs.mjs:40, scopes.mjs:29 | 6/6 nested TAP: public/game × owned/catch-up + 2 parent |
| Migration 240, partial-DDL retry, selective fuel backfill, constants/CHECK/RLS, SQL trực tiếp hai lần | server/test/fleet_running.test.js:47, fixtures/nx07/proofs.mjs:128 | 3/3 nested TAP: parent + owned/catch-up |
| Unrelated forward DDL thực sự tạo index; bỏ owner/history và năm mutation constraint/backfill phải bị phát hiện | fixtures/nx07/mutations.mjs:31,53,75 | forward-220/240 PASS; omit-220/240 và năm weak/backfill DETECTED |
| Bảy bảng home ở game; migrate lần hai; RLS/FORCE RLS; đúng server_only; public không policy | g7_schema.test.mjs:10,16,19,21,24,27 | 2/2 public/game, nguyên tên |
| Boundary hủy NX07/G7; assertion/acquisition/cleanup faults; hậu duệ detached/deadline | nx75_migration_fixture_lifetime.test.mjs:32,88,107,143 | 4/4, không skip/todo/cancelled |

`check-evidence.mjs` kiểm đúng tên/counts của mọi entry, nested 6+3 TAP và đủ chín mutation theo thứ tự; batch thiếu bất kỳ lượt nào phải lỗi. Mỗi run dùng NX07_EVIDENCE_DIR riêng để target-220/target-240/mutations không bị ghi đè.

## Mọi lần thử

Lệnh chuẩn: `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 <entry>`. Mỗi lệnh có timeout riêng; các lệnh lặp giữ `--runs 20`, không giảm số lượt hay nới deadline. Lệnh thực, seed 75, thời gian, exit/signal, TAP, tree RSS và ownership nằm trong command/process/result JSON, stdout.tap, memory.json, summary.ndjson và nested/ của từng attempt.

| Attempt/evidence | Kết quả và cách tính |
| --- | --- |
| base-cycle/ | Hai consumer nguyên bản 5/5, exit 0; 90,132 s; tree RSS peak 1.363.832.832 byte |
| base-attempt-01-bootstrap.tap | exit 1; probe giải mã source sai, không tính behavioral red; giữ toàn bộ log |
| base-attempt-02-behavioral.tap | 1/3 đạt, hai lỗi boundary thật; exit 1; có trước sửa consumer |
| base-red.tap, base-red-03-nested/ | 2/4 đạt, hai lỗi boundary thật; exit 1; hash và trạng thái fixture lưu đầy đủ |
| final-regression.tap | Cùng regression 4/4, exit 0; 45,641 s |
| targets.tap | 5/5, exit 0; 127,207 s; đủ nested/mutations; có chồng với selector nên không coi là isolated |
| test-select.log | 22 tệp, exit 1; giữ toàn bộ 15 lỗi và 20 skip ngoài targeted entries |
| test-select-02.log | Chạy lại toàn bộ 22 tệp sau commit mã: 187 pass/15 fail/20 skip, exit 1; cùng bốn tệp lỗi; targeted entries đạt |
| accept.json | Lệnh acceptance đúng task sau preview/commit: exit 0, status PARTIAL, tests=null; không chứng nhận test xanh |
| repeat-isolated/ | Setup lỗi TMPDIR trùng khi ghép môi trường; dừng/dọn qua supervisor, signal KILL sau TERM; incomplete, không tính là batch đạt |
| repeat-isolated-02/ | Dừng vì selector còn chạy; không tính isolated; owner/root đã dọn; incomplete |
| repeat-isolated-03/ | Hai chu kỳ đầy đủ đạt; NX07 lượt 3 cũng đạt; G7 lượt 3 bị hủy khi budget đã chứng minh không vừa. Batch exit 1, incomplete |
| repeat-contended/ | NX07 đạt; bộ đo readiness đọc JSON đang ghi làm G7/regression lỗi đo. Target TAP G7/regression vẫn đạt, nhưng attempt không được miễn. Giữ log; batch exit 1, incomplete |
| repeat-contended-02/ | Sau công bố readiness bằng rename: chu kỳ đầu đủ cả ba entry đạt; dừng controller theo budget. Batch exit 1, incomplete |
| base-red-replay/ | Replay đúng byte consumer BASE qua loader ngoài repo: vẫn 2/4 đạt, exit 1, signal null; 72,439 s; cleanup đạt |

Không dùng retry để biến batch hỏng thành đạt. Bảng trên giữ cả setup lỗi và lần đo kiểm sửa lỗi; không cộng chúng thành 20 lượt.

## Bảng 20 isolated + 20 contended

| Entry | Isolated đạt / yêu cầu | Contended đạt sau sửa readiness / yêu cầu | Verdict batch |
| --- | --- | --- | --- |
| nx07_migration_scope | 3/20 | 1/20 | INCOMPLETE, FAIL |
| g7_schema | 2/20 (+1 bị hủy) | 1/20 | INCOMPLETE, FAIL |
| nx75_migration_fixture_lifetime | 2/20 | 1/20 | INCOMPLETE, FAIL |

Không có kết luận ổn định thống kê. Competitor đúng một process, mở một PGlite DB với bảng nhỏ tự làm, seed 75, không chạy migration. Nó được mở tại event db-ready thật đã ghi timestamp và giữ đến khi target xong, rồi đóng DB và chờ cleanup. Peak cây gồm cả competitor được supervisor ngoài ghi; không dùng RSS riêng parent làm peak job.

## Budget, tài nguyên và cleanup

`job.json`, `budget.json`, `budget-update-01.json` và các budget-stop JSON giữ quyết định theo đồng hồ thật. Con số archive 57,1 phút chỉ là tham khảo, không dùng như số đo hộp. Chu kỳ gốc 90,132 s; regression 45,641 s. Hai chu kỳ isolated đủ cả ba entry thực tế mất 184,191 và 203,568 s, trung bình 193,880 s: dự kiến 3.877,6 s cho 20 chu kỳ, vượt cap 2.700 s/mode. Tại lúc quyết định, còn 8.703,7 s; 38 chu kỳ còn lại dự kiến 7.367,4 s + acceptance 692,5 s + dự phòng review/report 1.800 s = 9.860,0 s, chưa kể contention. Vì vậy dừng batch, không giảm inputs/counts, báo PARTIAL.

Chu kỳ contended sau sửa readiness: NX07 123,232 s, G7 40,046 s, regression 60,635 s. Supervisor toàn phép đo đạt tree RSS peak 2.229.555.200 byte; isolated supervisor peak 1.486.340.096 byte. `/sys/fs/cgroup/memory.peak` quan sát 3.814.686.720 byte, là high-water của container cả công việc, không quy riêng cho fixture. memory.events có oom/oom_kill/oom_group_kill đều 0 trong các snapshot đã lưu. RSS lấy mẫu 50 ms từ toàn cây `/proc`, gồm supervisor; có thể bỏ lỡ đỉnh ngắn hơn chu kỳ lấy mẫu. Không có số đo RSS archive; không suy OOM từ SIGKILL.

Các supervisor kết thúc đều ghi remaining=[] và scratchRemoved=true. Attempt bị hủy vẫn thất bại/incomplete. Cleanup audit sau cả hai selector và acceptance lần đầu: 104 process records, tất cả remaining=[] và root đã biến mất, 0 cleanup errors. `check-evidence.mjs` trả exit 1 cho cả isolated-03 và contended-02 với lỗi incomplete batch. Không còn root/owner từ các process đã ghi. Lỗi cleanup không bị chuyển thành warning.

## Selected tests, contracts, brand và scope

Đã preview JSON trước selector, `full=false`, không lọc 22 entry đã chọn. Kết quả literal:

```text
TEST_SELECT pass=187 fail=15 files=22 ms=692533 skip=20
TEST_SELECT pass=187 fail=15 files=22 ms=651561 skip=20
```

Các tệp lỗi: tests/e10_hermetic_census.test.mjs (host-path census trong tệp không được sửa); tests/v2/g3a_isolation.test.mjs, g3c_isolation.test.mjs và nx21_port_isolation.test.mjs (NX21_CRANE_LAYOUT tại layout 390×844 cùng các positive controls/matrix phụ thuộc). Đều ngoài allowlist; chưa có đối chứng base đầy đủ để miễn trừ, và không miễn trừ. Targeted entries có fail/skip/todo/cancelled=0. Selector toàn bộ không xanh nên acceptance mục 4 chưa đạt.

`contracts.json`: sáu REQUIRES nội dung dùng JS RegExp cờ m đều đạt; Provides khớp dòng STATUS cuối. Hai log gate không có trong lịch sử Git phẳng, để host kiểm. `brand.json` gọi scanBrandText(file,text) cho mọi changed text file, không exemptions. `scope.json` gồm diff và untracked; `unchanged-hashes.json` xác nhận 2.290 production/data blob hashes nguyên bản cùng SHA-256 của DB/migrate/220/240, hai consumer bị cấm sửa và toàn fixture NX07. Inventory SHA-256 base/current giống nhau. `git diff --check` đạt.

Commit mã và báo cáo: `a28c4e269710d56da23bf2384511dffedd64048e`, subject tiếng Việt NXRb và trailer Co-Authored-By đúng yêu cầu. Sau preview mới full=false, đã chạy lệnh acceptance đúng task với `--no-base-rerun`, kết quả `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`, exit 0 (`accept.json`). Công cụ chỉ chạy tests khi STATUS GO; ở đây `tests:null`, `provides:null`, nên kết quả này chỉ chấp nhận báo cáo PARTIAL, không chứng nhận test xanh. Đã bổ sung lượt selector thứ hai nguyên 22 entry (`test-select-02.log`), exit 1 với cùng 187 pass/15 fail/20 skip; không đổi báo cáo thành GO để ép công cụ chạy. Lượt preview/acceptance sau commit báo cáo dùng đích riêng `selection-final.json`/`accept-final.json`, giữ nguyên JSON lần đầu.

## Bài học và việc còn lại

Lifetime gồm acquisition, work, close, hậu duệ và scratch removal; Promise.race với abort không tự thu hồi handle đang đến muộn. Chờ `close` một runner không chứng minh mọi detached descendant đã được reap. Dùng root/evidence riêng từng attempt và công bố readiness nguyên tử giúp giữ cả nguyên nhân lẫn các lần lỗi đo.

Cần host tiếp tục đủ 20+20 với budget phù hợp, kiểm mọi selected failure trong phạm vi owner của chúng, xác nhận hai merge-log gate và tính phù hợp Linux/Python trước khi nhận GO. Không đề nghị/sửa serial policy: không có bằng chứng admission trên hộp. Không thay owner decisions, Activities, Board API hay fishing/kite.

STATUS: PARTIAL: chưa đủ 20+20 trong budget đo được; selected tests còn lỗi; cần host kiểm giới hạn supervisor và log gates
