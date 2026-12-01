# NXTa / NX84 — fixture thu nhập ca cảng xác định

Đã chứng minh lỗi thật trên BASE và sửa fixture; 20/20 lượt toàn bộ tệp gốc
cùng 20/20 lượt hồi quy đạt. Kết quả chung PARTIAL vì selected còn lỗi NX21
kế thừa, đã tái hiện trên BASE; phần cần sửa nằm ngoài WRITE_SET.

Bản dispatch và BASE của hộp: `3589b573da8edb0dcae64bc3c6f01a9a54860030`.
Nguồn noibo được xác minh trong đầu vào: `befe55662fe198a2a87de5d15e347495db5896dc`.
Node `v24.21.0`, Linux, 4 CPU, trần RAM 6656 MiB; chỉ dùng dependency có sẵn.
Bằng chứng ở `/work/evidence/nxta/`; `dispatch.json` ghi HEAD trước mọi sửa đổi.
MANIFEST đạt 9/9 tệp, source pin khớp 23/23 (`manifest-check.json`,
`source-pin-check.json`). Đã đọc primer, quy tắc kho và các đầu vào NXTa.
`upstream.json` giữ marker `NOIBO_MERGED G3gFUFU 75053533 00:16`;
host kiểm lại REQUIRES_LOG khi nhập kết quả.

## Chẩn đoán và thay đổi

Lỗi hiện tại được tái hiện qua assertion payout thật của
`G3g real replay uses jobs3 + jobs4 daily income and own G2 completed-job minutes`.
Trước khi sửa tệp hiện hữu, đã thêm hồi quy/fixture mới rồi chạy lệnh acceptance;
`base-unchanged.json` và `base-consumer.js` xác nhận consumer nguyên byte,
SHA256 `eae51c29cf47669970dab9a37bdf9091d236938eade982d331c83ba3c569a6f5`.

Seed ambient `2026-11-09T16:59:50.000Z` được clock thật căn giờ game 8 thành
`2026-11-09T16:59:51.667Z`, cách nửa đêm VN 8333 ms. Hai receipt
`job_wage=1750000`, `job4_wage=1750000` và task `boc_xep` đã hoàn thành
9000 giây thuộc cùng tài khoản, ngày VN `2026-11-09`. Vòng thật settle lúc
`2026-11-09T17:05:51.667Z`, ngày VN `2026-11-10`; SQL history đúng quy tắc
trả `0/0`. Assertion tiền gốc thất bại `16201 !== 5670`, exit 1, signal null.
Consumer sống 9005.902 ms, RSS cây process lấy mẫu đạt 1142720 KiB;
maxRSS process có DB là 1131968 KiB. Lượt ambient thường
`2026-11-09T04:00:00.000Z` chạy cùng lệnh child, đạt assertion gốc, exit 0,
sống 8367.747 ms. Chi tiết command, tài khoản/task, hàng seed, khoảng ngày,
settlement, stdout/stderr và cleanup: `base-children.json`,
`base-child-0.tap`, `base-child-1.tap`, `base-diagnosis.json`.

Giả thuyết ban đầu là căn giờ game từ wall clock làm vòng ca qua ngày VN;
trace SQL và settlement ở trên xác nhận nguyên nhân này trên dispatch.
CI lịch sử trên
`433f29f` từng đạt 27/27; replay so sánh sau đó mới thất bại. `ci.json`
giữ cả hai sự kiện. Peak RSS và vòng đời child lịch sử chưa được ghi,
vẫn là unknown. Lượt chẩn đoán đầu được giữ trong `base-red-initial.tap`;
tiền phụ thuộc seed nội dung ngẫu nhiên khi đó, không dùng các số lịch sử
hoặc số tiền đã trả làm kỳ vọng mới.

Fixture hiện dùng `ceil(V2_CLOCK_EPOCH_MS + realMsUntilGameHour(epoch,8))`,
tức `2026-11-01T17:39:51.667Z`, ngày VN `2026-11-02`. Ca thu nhập có
seed nội dung `nx84-daily-income` để các process nhận cùng lịch sự kiện.
Vòng settle lúc `17:45:51.667Z` cùng ngày VN. History vẫn là `3500000/150`;
payout đúng `5679`, XP `12`, quality `1.25`, verified minutes `3.99425`.
Consumer tiếp tục gọi recorder, replay, service, PGlite, planner và settle thật.
Kỳ vọng gốc vẫn gọi settle với hai tổng cố định; strict equality, valid và XP
giữ nguyên. Các phần production, economy, clock, bảng và replay nguyên byte.

Hồi quy chạy consumer trong child riêng dưới cả seed lỗi và ambient thường,
kiểm tên ca thực sự chạy, tổng TAP, hai wage, chủ task, history SQL, timestamp,
ngày VN và toàn bộ kết quả chuẩn hóa. Preload chỉ thay `Date.now` của child;
timers, `performance.now` và deadline cha vẫn theo thời gian thực. Observer
PGlite chỉ ghi truy vấn/đáp án, không thay SQL, tham số, kết quả hoặc lỗi.
Diagnostic child dùng Base64 để giữ nguyên stdout JSON qua escaping của TAP;
các tệp TAP/stderr đã giải mã cũng được lưu.

## Ranh giới và bảo toàn assertion

Một PGlite riêng được migrate và seed 13 wage, 7 task cùng một hợp đồng
jobs3 đã hoàn thành. Các ca kiểm trước/đúng/sau nửa đêm VN, thời điểm thường,
trước/đúng/sau giờ game 8, trước/đúng/sau nửa đêm kế tiếp. Kỳ vọng tổng dùng
phép chia nguyên UTC+7 độc lập, kiểm history trước khi gọi settle. Receipt
đúng nửa đêm được tính, receipt ở nửa đêm kế tiếp thuộc ngày sau. Wage
dương của đủ năm nguồn được tính xuyên nghề; wage âm, receipt tài khoản khác,
nguồn không hợp lệ và quest key sai bị loại. Phút chỉ lấy task `done`, cùng
tài khoản/nghề; task nghề khác, tài khoản khác, cancelled và jobs3 không cộng.
Schema receipt không có cột nghề; trường job trong dữ liệu mô tả nguồn ca,
không áp thêm điều kiện nghề vào wage SQL.

Mười ca đều so tổng cố định rồi so payout nguyên: ngày có decay/cap trả
`5687`, ngày kế tiếp với `3400000/5` trả `16250`, XP đều `12`. Dữ liệu tổng
hợp chứa cả hàng muộn hơn thời điểm truy vấn trong cùng ngày: history lọc
toàn khoảng ngày, không có điều kiện `created_at <= at`. Bài này khóa đúng
ngữ nghĩa hiện hữu, không giả định ngày VN khác nhau phải trả bằng nhau.

`assertion-inventory.json` và `verify_assertions.py` đối chiếu BASE/final:
27 tên test, 240 lời gọi assert, 28 lời gọi denied. Chỉ ba phép thay fixture
được phép; mọi byte khác của consumer bằng BASE. Giữ đầy đủ kiểm migration,
membership/leader/presence/auth/wire, stale/conflict/lost response, chống
thay bằng G2, kết nối ngắt và NPC takeover, tour isolation, replay ledger/XP/event,
daily cap và own-job minutes, minor/AFK, rollback/race, forged log/reaction/seed,
storm và clock các vòng sau, eligibility mất sau submit, device bonus/rank,
expiry/finalize/duplicate finish, cancellation, emission failure, truck/crane,
thứ tự khóa, UNLOAD và cascade/RLS. Không thêm điều kiện, bỏ ca, nới so sánh
hoặc chuyển assertion thành skip.

## Lệnh và bằng chứng nghiệm thu

Tất cả lệnh chạy từ `/work/repo`, `BASE=$(git rev-list --max-parents=0 HEAD)`,
`E=/work/evidence/nxta`. Mỗi lệnh giữ exit riêng; không qua pipe che lỗi.

| Lệnh | Exit | Bằng chứng |
| --- | --- | --- |
| `timeout -k 10s 300s node --test --test-concurrency=1 --test-reporter=tap server/test/nx84_port_income_fixture.test.js` trước sửa consumer | 1 dự kiến | `base-red.tap`, `base-red.exit` |
| Cùng lệnh hồi quy sau sửa | 0, 3/3 | `regression.tap`, `regression.exit`, `final-children.json` |
| `timeout -k 10s 300s node --test --test-concurrency=1 --test-reporter=tap server/test/jobs4_port_service.test.js` | 0, 27/27 | `original-1.tap`, `original-1.exit` |
| `timeout -k 10s 7200s node server/test/fixtures/nx84/repeat.mjs --runs 20 --out "$E/repeats.json"` | 0, 20+20 lượt đạt | `repeat.log`, `repeat.exit`, `repeats.json`, `repeats.json.logs/` |
| `timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base "$BASE" --json` | 0, full=false, 17 tệp | `selection.json`, `selection.exit` |
| `timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base "$BASE" --run` | 1, ba tệp lỗi kế thừa | `test_select.log`, `test_select.exit`, `post-repeat-commands.json` |
| `python3 "$E/verify_results.py"` | 0 | `verified-results.json`, `verified-results.log`, `verified-results.exit` |
| `python3 "$E/verify_assertions.py"` | 0 | `assertion-verification.log`, `assertion-verification.exit` |

`base-final-command-parity.json` xác nhận command/cwd/deadline child không đổi
giữa base-red và final dưới cả hai ambient; exits lần lượt 1/0 và 0/0,
signal đều null. Standalone hồi quy cuối sống 20488.687 ms, exit 0, 3/3;
tệp gốc đạt 27/27. Không chạy full suite hoặc npm test.

```text
TEST_SELECT pass=188 fail=14 files=17 ms=563981 skip=11
```

Batch chính chạy từ `20:22:42.215Z` tới `21:08:51.353Z` ngày 10/11/2026,
tổng 2769137.222 ms (46.152 phút): 20 original + 20 regression, 600 ca
top-level, 60 lần consumer payout thật và 200 mẫu history boundary. Không
fail/cancelled/skip/todo; mọi exit 0, signal null. Mọi process đều giữ seed
ngày VN `2026-11-02`, settle cùng ngày, totals `3500000/150`, payout `5679`,
XP `12`. `verified-results.json` kiểm độc lập đủ raw logs, thứ tự/tên/count,
hai ambient, outcomes, close DB, roots/processes; `final-code-pins.json`
và hash trong kết quả khóa đúng mã đã lặp.

Thời gian original min/mean/max 111.480/117.374/126.419 giây; regression
19.560/21.025/24.489 giây (`resource-summary.json`). RSS cây lớn nhất lấy mẫu
1588128 KiB (khoảng 1.515 GiB); maxRSS process lúc exit cao nhất 1550304 KiB.
Các số này là quan sát BOX CPU, không phải đánh giá hiệu năng sản phẩm.

Runner luân phiên ambient, chạy nối tiếp toàn bộ consumer và hồi quy;
deadline mỗi child 285000 ms. Chỉ ca payout bên trong hồi quy/chẩn đoán dùng
name pattern; các lượt acceptance/lặp không lọc ca của hai tệp. Runner không
retry, không ghi đè output cũ; ghi JSON sau từng lượt kể cả thất bại. Nó so
đúng tên/count/skip/todo/cancelled và kết quả chuẩn hóa giữa mọi process,
lưu tất cả stdout/stderr cùng command, iteration/mode, ngày bắt đầu/settlement,
exit/signal, thời gian thực, RSS và quan sát dọn dẹp. Child có nhóm process
riêng; deadline/abort giết cả cây, thu process, đóng handles và xóa root tạm.
Lượt xanh bắt buộc quan sát đủ DB close, không còn process/handle ngoài stdio.

Batch đầu được dừng bằng SIGTERM sau khi phát hiện kiểm nghiệm thu hiểu nhầm
trường metadata `todo` của bộ đọc TAP thành tùy chọn test. Đã đổi tên trường
thành `markedTodo`/`markedSkip`, vẫn từ chối các marker này. Toàn bộ log đầu
giữ tại `initial-batch/`: 3 lượt original đạt, 2 lượt regression đạt, lượt
regression thứ 3 bị ngắt có exit 1 và cleanup cuối không còn process. Không
tính batch này vào 20 lượt nghiệm thu; batch chính bắt đầu lại từ 1 trên mã
đã commit. Đây là chạy lại sau sửa helper, không phải thử lại một lỗi assertion
để tìm kết quả xanh. Không bỏ bất kỳ kết quả thất bại/ngắt nào.

Kiểm deadline và AbortSignal riêng: `cleanup-controls.json`, cả hai child
thoát nonzero có lý do dự kiến, không process còn sót, root đã xóa. Các lượt
này là kiểm cleanup, không tính vào pass acceptance. Kiểm base thất bại do
assertion cũng quan sát đủ DB close. PGlite dùng memory, root tạm không giữ
database sau lượt chạy. Max RSS process và tổng RSS cây lấy mẫu 100 ms được
ghi riêng; lấy mẫu có thể bỏ sót đỉnh ngắn, tổng VmHWM không đồng nghĩa đỉnh
đồng thời. Đây không phải số đo PostgreSQL nhiều kết nối hoặc hiệu năng GPU.

## Selected kế thừa và đề xuất ngoài phạm vi

Nhóm server selected đạt 35/35, gồm cả hai tệp NX84. Ba tệp failed là
`tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs` và
`tests/v2/nx21_port_isolation.test.mjs`. Đã dựng worktree BASE nguyên trạng
`3589b573da8edb0dcae64bc3c6f01a9a54860030`, gọi chính `runTests` của selector
cho từng tệp để giữ group/cwd/flags; metadata giữ nguyên command đầy đủ.
Exits cả ba là 1, signal null; thời gian 7157.550, 6992.121, 128396.351 ms.
Không cần link dependency/asset. Worktree trước/sau sạch, nhóm process không
còn, worktree/root được xóa (`baseline-selected.json`,
`baseline-selected-{1,2,3}.log/.stderr/.exit`).

Các lỗi sau khớp tên và số lần giữa BASE và final, không có lỗi mới trong
selected (`selected-baseline-comparison.json`):

| Tên lỗi | Số lần |
| --- | ---: |
| `G3a current port integration boundary: default graph, flag, inert imports and contracts` | 2 |
| `G3c current port integration boundary: default graph, flag, inert imports and contracts` | 2 |
| `NX21 ordinary G3a/G3c consumers need no historical revision` | 1 |
| `guarded-enabled-only-import / G3a`, `/ G3c` | 2 |
| `innocuous-props-implementation / G3a`, `/ G3c` | 2 |
| `CRLF-text / G3a`, `/ G3c` | 2 |
| `NX21 mutations and positive controls execute through BOTH old consumers` | 1 |
| `NX21 source export has no Git, tags, ancestors or git executable` | 1 |
| `NX21 writes its complete executable proof matrix` | 1 |

Lỗi nguồn là `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped
outside stage`. Host double `tests/fixtures/nx21/ports.mjs` trả toàn viewport
cho overlay; mã crane hiện đo theo overlay nằm trong stage. Đề xuất chính
xác ngoài WRITE_SET: sau `const id = this.dataset.crane;` thêm
`if (id === 'overlay') return stage;`. CSS hiện đã quy định overlay inset:0.
`unowned-proposal.patch` và `unowned-proposal.md` chỉ nằm trong evidence.
Probe nguyên trạng khi nạp đúng một nhánh này qua loader overlay đạt exit 0,
16 producers, 5 profiles, 3 layouts, zero import effects
(`unowned-proposal-probe.json/.log/.exit`). Đây là chẩn đoán host double,
không phải kiểm render hay admission đã nhập. Không sửa tệp NX21 hoặc
production; cần chủ sở hữu sửa và chạy lại selected trước GO.

11 skip có sẵn thuộc đầu vào ring chưa đặt, bốn kiểm Pages thiếu Git asset
pins và sáu kiểm host theo nền tảng; tên/lý do nguyên văn trong
`test_select.log`. Không thêm skip cho bài NX84, không coi missing input đã
đạt. Selected nonzero vẫn là điều kiện chưa đạt, dù nguyên nhân kế thừa.

## Phạm vi và kiểm cuối

WRITE_SET: chỉ `server/test/jobs4_port_service.test.js`,
`server/test/nx84_port_income_fixture.test.js`, `server/test/fixtures/nx84/**`,
`docs/NX84_REPORT.md`. Không đổi dependency, policy scanner, serialOnly,
production hoặc các quyết định nội dung/chủ dự án.

REQUIRES: 11 hợp đồng trên BASE đạt trong `audit.json`; REQUIRES_LOG giữ
trong `upstream.json` và được host kiểm lại. Provides: dòng STATUS cuối
báo cáo khớp hợp đồng NX84.
Quét code/JSON dùng `scanBrandText` và `validateAllowlist` nguyên bản; prose
dùng `brandHits`. `audit.json` kiểm đủ bảy tệp thay đổi: 0 hit, 0 lỗi lexer,
outside rỗng. Scanner/allowlist nguyên byte. `git diff --check "$BASE"`
exit 0; `diff-check.txt`, `diff-stat.txt`, `changed.txt` giữ lệnh kiểm phạm vi
và `diff-commands.json` ghi exit. Chỉ một tệp hiện hữu được sửa; sáu tệp mới
đúng namespace. Không sửa assertion, dependency, asset, config hay symlink.

Commit cục bộ bằng tiếng Việt; không push/rewrite. Sau commit đã chạy
`node /work/attach/primer/accept_check.mjs --tag NX84 --report docs/NX84_REPORT.md --spec /in/task.md --out /work/evidence/nxta/accept-check.json`;
exit 0, `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`, không còn thay đổi chưa
commit. Check này không chạy lại tests khi báo cáo PARTIAL; audit và selected
riêng ở trên giữ nguyên kết luận. Kết quả/exit riêng trong evidence.
`self_review.md` là bước cuối, đối
chiếu từng điều kiện với command/raw evidence; selected xanh vẫn FAIL nên
kết quả chung giữ PARTIAL, không chuyển thành GO vì fixture đã đạt.

Bài học sẵn để bổ sung KNOWLEDGE: fixture history theo ngày VN phải dùng
mốc UTC tiêm rõ ràng và seed nội dung cố định; căn giờ game từ thời gian máy
không đảm bảo seed và settle cùng ngày. Khi phân tích CI, tách lượt gốc khỏi
replay lịch sử và giữ unknown cho telemetry thiếu. Giữ raw child TAP cùng
trace sở hữu/ngày, kiểm tên ca/count và teardown; process xanh một mình chưa
chứng minh consumer thật đã chạy.

STATUS: PARTIAL: fixture NX84 đạt base-red/final và 20+20 lượt; selected còn 14 lỗi NX21 kế thừa ngoài WRITE_SET, chưa có trusted admission cho sửa host double.
