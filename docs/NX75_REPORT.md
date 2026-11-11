# NXRb / NXRbF — NX75: vòng đời fixture migration lồng nhau

Cập nhật NXRbF: đã hoàn tất đủ 20 isolated + 20 contended (120/120 attempt, 440/440 ca ngoài cùng), thu hồi handle DB đến muộn và báo lỗi rõ khi thiếu capability supervisor. Bốn tệp ngoài phạm vi có cùng 15 lỗi trên replay mã pre-NXRb và candidate. STATUS cuối vẫn PARTIAL vì gói đính kèm thiếu NXRb.md và original Git tree/log gates; không thể chứng thực toàn bộ acceptance gốc không được cung cấp. Các mục NXRb trước phần “NXRbF” dưới đây giữ nguyên lịch sử lượt đầu; kết quả mới nằm ở cuối báo cáo.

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


## NXRbF — rà soát đối kháng trước sửa (2026-11-10)

Mốc hộp sửa: snapshot `1b19d64` chứa NXRb; bắt đầu 22:17 UTC, trần 240 phút đến 02:17 UTC ngày 11/11. Đã đọc primer trước. `NXRb.md` được nhắc trong task nhưng không có trong cả hai tar đính kèm; kho chỉ có snapshot trên, không có object pre-NXRb `befe5566`/`8ec82051`. Không suy ra spec hay cây lịch sử từ mô tả. Phạm vi làm việc giữ đúng 14 tệp NXRb hiện hữu, hai consumer và fixture NX75; không sửa fixture NX07, production, các test thất bại ngoài phạm vi, KNOWLEDGE hay cấu hình. Bằng chứng vòng sửa ở `/work/evidence/nxrbf/`; bằng chứng NXRb kể trên là lịch sử từ báo cáo, không được mang vào hộp này.

Đã đọc toàn bộ 14 tệp trước khi sửa; hash đầu vào ở `review-inputs.json`.

| Tệp rà soát | Phát hiện / kết luận |
| --- | --- |
| lifetime.mjs | M/F1: chờ acquisition vô hạn sau abort; after-hook và lượt tiếp theo cũng mắc kẹt. Cần grace có hạn, giữ callback thu hồi handle đến muộn và chặn lượt sau nếu chưa thu hồi. |
| process.mjs | M/F2: thiếu kiểm platform và thông báo Python 3 vắng; lỗi spawn nguyên ENOENT không nêu yêu cầu fixture. Startup handshake cũng chưa có hạn độc lập. |
| supervise.py | M/F2: giả định `/proc`/`prctl`; không có preflight rõ ràng. Thu thập `/proc` bỏ lỗi từng PID có thể cho kết quả rỗng nếu môi trường không hỗ trợ. |
| repeat.mjs | L/F3: controller lưu readiness/đóng competitor, nhưng chưa chứng thực riêng closure và thời gian sống trọn entry; cần giữ mọi attempt và tăng kiểm chứng. Loop hiện serial, không có idle giữa entry; vấn đề lượt trước là chạy trùng selector. |
| check-evidence.mjs | L/F3: validator contended bỏ kiểm stopReason/cleanupErrors và mốc competitor đóng; cần kiểm raw record. Counts 20 × 3, nested 6+3 và mutations 2+7 giữ nguyên. |
| probe-events.mjs | L/F4: probe đã nhận handle nhưng timeout chờ release ném lỗi trước close. Cần đóng handle khi chính probe lỗi, không chỉ dựa vào supervisor. |
| observe.mjs | Neo source chính xác, không đổi SQL/assertions; không phát hiện lỗi bổ sung. |
| schema-control.mjs | Có cancellation trên consumer G7 thật, nhưng release ngay nên chưa chứng minh handle đến sau grace; bổ sung ca regression. |
| competitor.mjs | Một DB riêng, seed 75, không migration. Ghi closed trong finally sau close; cần validator đọc bản ghi này (F3). |
| straggler.mjs | Ca detached owner tự tạo và cố ý bỏ TERM, có deadline; không phát hiện lỗi bổ sung. |
| nx75_migration_fixture_lifetime.test.mjs | Thiếu ca acquisition qua grace/late close và unsupported host (F1/F2); giữ bốn ca gốc và mọi assertion. |
| nx07_migration_scope.test.mjs | 80/80/115 giây và assertions 2 PASS/7 DETECTED còn nguyên; không phát hiện lỗi bổ sung. |
| g7_schema.test.mjs | Bảy bảng, migrate hai lần, RLS/FORCE/server_only/public giữ nguyên; F1 nằm trong wrapper. |
| docs/NX75_REPORT.md | M/F5: 20+20 chưa hoàn tất; bốn test lỗi chưa có đối chứng pre-NXRb. Đang xử lý, không coi retry hay snapshot relay là pre-NXRb. |

Các kết quả NXRbF bên dưới sẽ cập nhật theo bằng chứng mới.

### NXRbF — triển khai và phép đo ban đầu

F1: `withDb` giữ owner promise xuyên qua cancellation, cho 2.000 ms thu hồi (regression inject 30 ms), rồi trả lỗi `NX75_DB_RECLAIM_TIMEOUT` nếu chưa đóng. after-hook cũng thất bại và lane bị poison, nên không có lifecycle kế tiếp trên tài nguyên còn sống. Owner vẫn nhận handle đến muộn và gọi close đúng một lần; promise `error.reclamation` giữ kết quả/lỗi đóng. Không thể cưỡng chế dừng native initialization trong cùng process khi nó không bao giờ resolve; khi đó lane vẫn đóng và supervisor deadline ngoài là lớp thu hồi process. Regression trì hoãn handle tới SAU rejection/after-hook, kiểm cả close thành công và close lỗi; callback schema không được chạy.

F2: fixture kiểm Linux và `/proc` trước setup; supervisor kiểm đọc `/proc/self`, bật rồi đọc lại trạng thái subreaper. Thiếu Python 3, thiếu proc, không có prctl hay startup quá 5 giây đều lỗi rõ `NX75 supervisor requires Linux ... /proc ... prctl ... Python 3`, không skip hay pass. Regression chạy cả đường runProcess và Python capability faults. F3 bổ sung kiểm raw competitor process, stopReason/cleanupErrors và thời điểm close sau entry teardown. F4 probe tự đóng DB cả khi controller không release trước hạn.

Hai ca mới đỏ trên helper chưa sửa: `red-added-02.tap`, 0/2, lỗi đúng bounded acquisition và unsupported host; bản đầu `red-added.tap` có lỗi helper thiếu nên chỉ giữ lịch sử setup, không tính behavioral RED. `green-added.tap` 2/2; `regression-final.tap` đầy đủ 6/6, không skip/todo/cancelled. Mọi dòng assert cũ được giữ (`assertion-preservation.json`); regression count tăng từ 4 lên 6.

Chu kỳ nền chạy riêng 107,313 s = NX07 58,221 + G7 16,131 + NX75 32,769 s (còn lại overhead), đạt 3+2+4 ca. `budget.json` ghi 20 isolated dự kiến 2.146,26 s; contended cộng 25% dự phòng 2.682,825 s, so cap 2.700 s/mode được ghi trong báo cáo NXRb và trần job 14.400 s. Không chạy selector/acceptance cùng batch. Không đổi counts/deadlines hoặc bỏ assertion để giảm thời gian.

Đối chứng pre-NXRb: từ `source-facts.json` khôi phục hai consumer, SHA-256 trùng cả hai whole-file anchor (NX07 e14f65f7…, G7 f7e9a7b1…). Cây replay bỏ 12 tệp NXRb thêm mới; các file còn lại lấy snapshot relay nguyên byte. `pre-nxrb-replay.json` + `pre-nxrb.patch` ghi toàn phép đảo. Bốn test nguyên bản chạy một lần, 54 ca =39 đạt/15 lỗi/0skip/0cancelled, 138,273 s. Không có original Git object pre-NXRb nên phép này chứng thực mã đảo theo đúng 14 tệp đã mô tả, không chứng thực lịch sử merge/log.

Cùng bốn tệp trên candidate: 54 ca =39 đạt/15 lỗi, 0skip/cancelled; `four-comparison.json` xác nhận cùng tên và thông báo lỗi sau chuẩn hóa đúng root tuyệt đối, thư mục export ngẫu nhiên và duration_ms. Có 19 dòng not-ok do TAP lỗi chứa lại TAP con; số ca fail của runner là 15, không cộng chồng. E10 vẫn lỗi cùng danh sách external input; G3a/G3c/NX21 vẫn `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage` và các positive controls/matrix phụ thuộc. Không sửa bốn tệp này. Chu kỳ final isolated đạt 3+2+6=11 ca trong 112,164 s; mọi nested population/mutation giữ nguyên.


### NXRbF — kết quả trọn 20+20

Mã được kiểm cố định tại commit `babdd00` (11 hash mã NX75 khớp trước/sau cả hai batch, `batch-code-integrity.json`). Controller `/work/evidence/nxrbf/run-batches.mjs` chạy từng mode nối tiếp; mỗi mode gọi nguyên `repeat.mjs --mode isolated|contended --runs 20 --out <thư_mục_riêng>`. Không chạy selector/acceptance/Chrome/test khác trong khoảng batch 22:42:48–23:58:34 UTC. Hai mode có supervisor ngoài ghi peak toàn cây, timeout 2.690 s + dự phòng cleanup 10 s, không tăng cap 2.700 s được nêu trong báo cáo trước.

| Entry | Isolated | Contended | Population mỗi entry |
| --- | --- | --- | --- |
| nx07_migration_scope | 20/20 đạt | 20/20 đạt | 3 ca; nested 6+3; đủ 2 PASS +7 DETECTED |
| g7_schema | 20/20 đạt | 20/20 đạt | 2 ca public/game nguyên bản |
| nx75_migration_fixture_lifetime | 20/20 đạt | 20/20 đạt | 6 ca (4 gốc +2 regression mới) |
| Tổng | 60/60 attempt, 220/220 ca | 60/60 attempt, 220/220 ca | Không retry, skip, todo, cancelled hay failure |

`checkBatch` đạt cho cả hai mode và kiểm lại đủ từng run 1..20, tên entry, count, bootstrap, nested TAP, chín mutation theo thứ tự. Contended có đúng một competitor mỗi entry, bắt đầu sau db-ready thật, ready trước entry kết thúc, close sau entry teardown và trước supervisor settles. Kiểm thêm `evidence-negative-checks.json`: early competitor close, raw deadline, cleanup error và incomplete batch đều bị từ chối; không sửa raw evidence.

| Số đo | Isolated | Contended |
| --- | --- | --- |
| Tổng thời gian mode | 2.261,699 s (37m41,699s) | 2.284,299 s (38m04,299s) |
| Tổng target trung bình/chu kỳ | 112,885 s | 113,553 s |
| Tổng target min–max/chu kỳ | 106,179–134,105 s | 106,950–119,323 s |
| Peak RSS toàn cây có supervisor | 1.522.880.512 byte | 2.307.579.904 byte (gồm competitor) |
| cgroup memory.peak sau mode | 3.533.688.832 byte | 3.736.756.224 byte |
| OOM / OOM kill trước–sau | 0→0 / 0→0 | 0→0 / 0→0 |

Cgroup peak là high-water cả container, không gán riêng fixture. RSS lấy mẫu 50 ms có thể bỏ lỡ đỉnh ngắn. Đây là đo tài nguyên fixture Node/PGlite, không đo perf game/GPU. Hai mode hoàn tất dưới cap và trần 240 phút; không cần thay SQL, boot count, inputs hay assertion để giảm thời gian. Khác biệt hữu ích so lượt NXRb là chạy serial, không chồng selector/acceptance, không idle giữa entry. `budget.json` giữ calibration nền/final/contended và kết quả thật, không dùng số archive làm số đo hộp.

Audit sau hai batch (`cleanup-audit-batches.json`): 545 process records gồm calibration/regression/batches; mọi remaining=[], cleanupErrors=[], scratchRemoved=true; không còn root trên đĩa và không có PID/start-time owner còn sống. Thông báo unsupported-platform là lỗi chủ động được regression assert, không phải một target bị lỗi rồi tính PASS.

### NXRbF — phạm vi, giới hạn và bàn giao

Bảy tệp đổi: lifetime/process/supervise/probe-events/check-evidence, regression NX75 và báo cáo. Hai consumer gốc không đổi byte trong vòng sửa; 8.040 tệp tracked ngoài nhóm 14 NXRb không đổi, gồm 1.576 tệp js/server-src/content; toàn fixture NX07 nguyên blob. Mười input hash trong manifest khớp (`input-hashes.json`). `scope.json`, `protected-integrity.json`, `assertion-preservation.json` lưu kiểm phạm vi/assertion; `brand.json` 7 tệp/0 hit, không exemptions; git diff --check đạt. Không sửa production, SQL, migrations, runner, dependency/lock, các test lỗi ngoài phạm vi hay chính sách CI.

Phép đối chứng bốn tệp chạy nguyên test trên cây đảo NXRb và candidate: cả hai 39 pass/15 fail/54 tests, 0 skip/todo/cancelled. `four-comparison-full.json` phân tích TAP đúng ranh diagnostic (không đếm lại TAP con trong lỗi), xác nhận cả 15 tên và toàn diagnostic khớp sau chuẩn hóa root, thư mục export ngẫu nhiên và duration. Bằng chứng này chứng minh các lỗi hiện hữu không do bảy tệp sửa và không do 14 thay đổi NXRb theo inventory đã cung cấp; không thay được original pre-NXRb object hay REQUIRES_LOG lịch sử. Không sửa bốn test đó.

Cần chủ repo bổ sung đúng NXRb.md để kiểm các hard limits/REQUIRES/acceptance không xuất hiện trong task fix và xác nhận hai log gate trên lịch sử host. Hộp chỉ nhận primer + NXRb-in (manifest/source-facts/CI/APPROACH), không có NXRb.md trong danh sách giải nén hoặc hai attach tar; thông tin thiếu đã báo ngay đầu lượt. Đã xử lý hết phần mã và kiểm có thể thực hiện, không tự đặt thêm quyền hay đoán contract.


### NXRbF — selector và lệnh bàn giao

Preview selector cuối `selection-final.json`: full=false, 22/1.270 tệp được chọn, không lọc bỏ tệp đỏ. Lệnh `node /work/attach/primer/test_select.mjs --base 1b19d64 --run` chạy riêng sau hai batch, exit 1 với literal:

```text
TEST_SELECT pass=189 fail=15 files=22 ms=434697 skip=20
```

Bốn `TEST_SELECT_FAILED` vẫn là e10_hermetic_census, g3a_isolation, g3c_isolation, nx21_port_isolation. Các tệp mục tiêu NX07/G7/NX75 đạt, fail/skip/todo/cancelled=0; 20 skip thuộc các tệp khác. So lượt NXRb, hai regression mới bổ sung đúng hai pass (187→189), không giảm số lỗi hay đổi tests để xanh. Không tuyên bố selector hoàn toàn xanh; lỗi kế thừa được chứng minh riêng bằng toàn diagnostic pre-source replay/candidate.

Lệnh hai phía của đối chứng được lưu trong `commands.json`. Pre-source test thực thi tại `/work/nxrbf-pre/tests/...`, preload register từ checkout relay; register và các dependency ngoài hai consumer có cùng blob trong hai cây. Cả hai cây chạy nguyên bốn file, không name filter, không sửa test. Regression mới đỏ/đạt dùng name filter chỉ khi kiểm riêng hai ca mới; calibration và tất cả batch chạy nguyên file đủ sáu ca.

Bằng chứng `/work/evidence/nxrbf/` gồm TAP gốc, process/memory, command/result, budget, hai batch đầy đủ và kiểm đối chứng. Các memory JSON lớn được gzip lossless (`compressed-files.json` giữ SHA-256 nguyên bản), không xóa log thất bại. Bản ghi progress được cập nhật dần để có thể nối lại. Commit mã: `babdd00`; mọi commit vòng sửa có subject tiếng Việt `NXRbF:` và trailer `Co-Authored-By: gpt-6-astra <noreply@openai.com>`.

Acceptance sau commit báo cáo `6d50e80`: `node /work/attach/primer/accept_check.mjs --tag NXRbF --spec /in/task.md --report docs/NX75_REPORT.md --out /work/evidence/nxrbf/accept.json`, exit 0, `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`. `tests:null`, `provides:null` là hành vi công cụ với PARTIAL; đây là kiểm chấp nhận báo cáo đúng trạng thái, không thay cho selector đã chạy và không chứng nhận acceptance gốc bị thiếu. Không dùng --no-tests hoặc --no-base-rerun. Lần kiểm sau commit chốt được lưu riêng `accept-final.json`/`accept-final.log`.

Audit cuối sau selector (`cleanup-audit-final.json`) vẫn 545 process records, 0 owner sống/0 cleanup lỗi/0 scratch còn lại, và không có `/tmp/nx75-*`. Evidence không có symlink/tệp đặc biệt/tên quá hạn; hai memory JSON lớn 12.357.647 byte được gzip còn 1.377.421 byte. Kết quả hoàn tất trước trần 240 phút, khoảng 114 phút từ mốc bắt đầu; không push. Các giới hạn còn mở chỉ là đầu vào spec/lịch sử host được nêu ở trên.

STATUS: PARTIAL: 20+20 đạt; 15 lỗi kế thừa được replay đối chứng; thiếu NXRb.md và original pre-NXRb Git/log gates để chứng thực toàn bộ acceptance gốc
