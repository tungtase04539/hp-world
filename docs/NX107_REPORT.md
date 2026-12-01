# NX107F — tách clock của test idle khỏi harness tải

Lượt native idle riêng đã xanh **11/11**, exit 0, không skip; selector vẫn
có lỗi timing. CPU clock thô/thiếu API không còn gây assertion ở test idle. Gate tải vẫn chưa đạt: lượt CPU cuối có
p95 3,061 ms, max **77,220 ms >16**. Không nới ngưỡng, bỏ mẫu hay chạy bù.

**Nguồn.** Root thực tế của hộp là
`32569e09e099c8b893f036eb49f91265c6facaef`, snapshot nhánh NXUd đã review.
Test nhận vào có SHA256
`da027a3c73d568134ebc5861fe160160dfabdad3c463e244ced5bd41bbbe8028`, khớp
bản cuối của báo cáo trước. Không có `jobs/NXUd.md`, `APPROACH_NXU` hoặc
Git objects `cb660e02`, `ece3dc14c5546430802b99b1429ba13a017c9642`,
`be619be7265ce107524cb4ee895279c330269e7e`. Attachment có facts/contracts,
source hashes và CI history, không có source test wall gốc. Không dựng lại
một commit base từ phỏng đoán, không nhận kết quả 11/11 lịch sử là lượt mới.
6/6 attachment khớp manifest. Chi tiết tại
`/work/evidence/nx107f/provenance.json`.

Báo cáo và manifest nhận vào được giữ riêng ở `received-report.md` và
`received-frozen.json` trong evidence. Những FAIL của NXUd không bị đổi
thành PASS. Toàn bộ bằng chứng mới ở `/work/evidence/nx107f/`.

**Thay đổi.** Chỉ sửa test, fixture NX107 và báo cáo này. Production AI,
chess rules, fixture vị trí, API v1, self-play wall/FIFO, 200 ply/mức,
seed, +16/+6 và các test khác giữ nguyên. `unchanged-contracts.json` kiểm
byte ngoài block slice (chỉ import helper thay đổi), đủ 11 tên test.
Không sửa KNOWLEDGE.md vì ngoài WRITE_SET; không dùng NX105/NX109 làm
input/dependency/gate, không sửa tab Hoạt động hoặc split fishing/kite.

`tests/j13b_ai.test.mjs` dùng `createAI({level:3,seed:33})`, wall clock và
scheduler mặc định. Khôi phục chính sách tối đa ba lần thử wall như facts
và CI history đính kèm; mỗi lần đủ 20 search, cùng generator seed 13013.
Đây là khôi phục semantics đã biết, không tuyên bố khôi phục byte của file
upstream không được gửi. Chỉ qua khi p95 <=8 ms **và** max <=16 ms; hết ba
lần vẫn đỏ. Tất cả raw samples được ghi, không cắt outlier/trừ wait/overhead.

CPU capability, spin và corrupt/empty nằm trong `load-case.mjs`, chỉ chạy
khi harness gọi tường minh bằng `node --test`; tên file không thuộc glob
`*.test.mjs`. Cùng workload/seed, engine và `scheduleTask` được import từ
production thật. `cpu-clock.test.mjs` kiểm các clock missing/nonfinite/
backwards/coarse, CPU worker không thể cộng vào giá trị trả về, và dữ liệu
hỏng/rỗng không được qua; không dùng clock giả làm bằng chứng load.

**Clock và giới hạn.** Trên Linux của hộp, đọc trực tiếp
`process.threadCpuUsage()` có p95 bước khoảng 1 ms. `/proc/thread-self/schedstat`
cũng thô; `hrtime` mịn nhưng là wall time nên không được dùng giả làm CPU.
Thử futex làm accounting cập nhật nhưng thêm wait vào mỗi lần đọc, không
chọn đường này. Các phép dò có raw tại `clock-exploration.json`,
`futex-exploration.json`, `accounting-exploration.json`.

Helper cuối gọi `process.cpuUsage()` để cập nhật accounting rồi **bỏ toàn
bộ giá trị trả về**, chỉ lấy `(threadCpuUsage.user + system)/1000` của đúng
luồng. Không lấy tổng CPU của process/worker làm clock. Unit control trả
về tổng process cực lớn vẫn cho thread delta 0,001 ms. Kiểm cách ly thật
với bốn worker: 505,097 ms wall nhưng chỉ 0,947 ms CPU của luồng đo; từng
worker busy và thoát 0 (`isolation-probe.json`). Không trừ các số đó khỏi
mẫu AI, không sleep trong spin control.

Probe 16.384 lần gọi wrapper thật, kiểm finite/nonnegative/monotonic,
min và p95 bước dương <=0,05 ms. Gate CPU fail trước search nếu capability
không đạt; điều này chỉ tồn tại trong load harness. Probe cuối dưới tải:
min **0,001 ms**, p95 **0,006 ms**, overhead CPU gồm wrapper/refresh/vòng
probe **0,004838928 ms/call**, không hiệu chỉnh. Clock inject điều khiển cả
slice budget, timeCap, slices và elapsedMs; wall elapsed ghi riêng.
Probe wall mặc định cũng ghi đủ 16.384 bước: min 0.000089000 ms,
p95 0.000331000 ms (`wall-resolution.json.gz`).
Độ phân giải mịn và kiểm cách ly không chứng minh gate max sẽ qua: lần cuối
vẫn đỏ 77,220 ms. Chưa quy spike này cho production hay một loại preemption;
không coi phép đo trong hộp là chứng nhận latency browser/GPU.

**A1, đóng băng và base.** `frozen.json` chỉ có **một generation mới**,
đóng băng 11:28:52 UTC trước base: stress runner, clock/probe wrapper,
load case và unit control. Reporter TAP có sẵn từ đầu. SHA256 runner:
`d817071e4f116cb08e3802d6e7f35cb1d743c78500341654872134ada341a6c0`;
clock:
`4476d350e8e1dbd7759c91e9e476c4be90d8f43ee1876b9d76e33add03e33310`.
`frozen-before-base.json`, `frozen-before-final.json` và hai summary lưu
hash; không sửa lại các bytes đã đóng băng sau khi chạy base.

Base chạy đúng ba lần trên archive nguyên vẹn của **root nhận việc**,
không phải upstream wall base còn thiếu. Test và helper legacy của archive
được giữ nguyên; witness bên ngoài có cùng bytes cho base/final. Mỗi child
có TAP hợp lệ, đúng tên `20 L3`, đủ 20 search, exit 1, không skip/timeout.

| Root load | p95 / max (ms) | Assertion |
| --- | --- | --- |
| base-1 | 3,992 / 12,848 | guard clock thô; KHÔNG đạt witness bound |
| base-2 | 4,009 / 20,021 | max <=16 |
| base-3 | 4,021 / 47,043 | max <=16 |

Do base-1 không lỗi ở bound và không có snapshot upstream wall, **A1 chưa
đạt**. Không chạy lần thứ tư hay đổi manifest để che lỗi. Root whole-file
native thực đo 10/1, max 16,843 ms; không thể ghi thành base xanh 11/11.
Yêu cầu đối chiếu base xanh còn thiếu đầu vào.

**A2/A3 và controls.** Chạy một matrix verify duy nhất, bốn worker giữ
busy qua mọi child, cùng runner đã đóng băng. Kết quả từ TAP gốc:

| Lượt | p95 / max (ms) | Pass/fail | Exit |
| --- | --- | --- | --- |
| final whole-file idle native | 3,009906 / 10,339513 | 11/0 | 0 |
| CPU target, 4 worker | 3,061 / 77,220 | 0/1 | 1 |
| spin, 4 worker | 3,700 / 95,528 | 0/1 | 1 |
| corrupt, 4 worker | finite-sample assertion | 0/1 | 1 |
| empty, 4 worker | nonempty assertion | 0/1 | 1 |
| whole-file wall, 4 worker | 3 lần đều lỗi bound | 10/1 | 1 |

Whole-file load p95/max lần lượt 11,115535/108,616729;
5,601262/16,549897; 5,731747/25,581562 ms. Không có lỗi ngoài test slice.
Spin ở pump index 1 (pump thứ hai), call index 3 trước returned reading:
CPU 263,543 -> 283,548 ms, delta **20,005 ms**, wall 43,129824 ms.
Mẫu thực chứa spin là `searches[0].slices[1]` = 20,319 ms;
`workload-parity.json` xác nhận 20 FEN giống nhau trên root/idle/load/controls.
Đúng assertion `slice max <=16ms` đỏ, nhưng target thường cũng đỏ, nên
**không nhận đây là control đạt A3**. Corrupt/empty đỏ đúng assertion và
raw gốc đủ 20 search; thiếu positive reference xanh nên A3 tổng vẫn FAIL.

Có thêm lỗi harness: các JSON clock dài được Node TAP chia thành comment
chunks 64 KiB; parser một-dòng đóng băng từ chối bốn CPU child. TAP envelope,
tên test, assertion và exit vẫn đầy đủ. `decode.py` chỉ nối lại comment
chunks để đọc JSON, không sửa/đổi TAP hay chạy search. Nó ghi SHA256 TAP gốc,
hash JSON, số chunk, toàn bộ raw ở `measurements-full.json.gz` và bảng ở
`measurements-summary.json`. `final/summary.json` giữ exit 1 cùng lỗi parser
và `controlsComparedWithGreen=false`; không dùng replay để đổi gate thành
PASS. Parser này cần sửa trước một vòng witness mới; không đóng băng lần hai
trong fix round này.

**Tài nguyên và cleanup.** Node v24.21.0, Linux 6.8.0-31-generic x64,
quota `cpu.max=400000 100000`, RAM 6.656 MiB. Matrix base 30,784 s;
final 130,175 s. Child deadline 225 s, matrix 1.180 s; không timeout/signal.
Mọi child đã close, bốn worker mỗi matrix đều exit 0, không forced terminate.
Sau matrix memory peak 2.005.700.608 byte, oom/oom_kill=0;
`post-matrix-checks.json` giữ resources, cleanup và bốn hash vẫn khớp.

**Portability và kiểm chung.** Toàn tệp với CPU API giả trả cùng một tick
luôn bằng nhau (mô phỏng 16.384 equal reads của máy Windows) xanh 11/11,
exit 0; wall attempt đầu max 29,298637 ms, attempt hai max 6,846008 ms.
Mô phỏng thiếu API chạy đủ 20 search/lần, không có CPU capability assertion,
nhưng cả ba wall attempts đỏ max 38,198154 / 16,099509 / 41,891957 ms,
whole-file 10/1 exit 1. Giữ nguyên lỗi timing này, không tuyên bố portability
11/11 trên mọi máy. Hai phép mô phỏng dùng AI/wall clock thật, chỉ thay API
CPU bằng preload trong evidence; không phải thực thi native Windows.

Selector đã chạy hết **35/1314 tệp, full=false**, concurrency 1, exit 1.
Dòng tổng kết nguyên văn:

`TEST_SELECT pass=377 fail=4 files=35 ms=1733661 skip=20`

Ba tệp đỏ: E10, j12b và AI. Có hai lỗi timing ở file AI: self-play (block giữ nguyên byte) và
slice wall. Slice có ba p95/max: 14,697938/94,010902; 4,093702/75,684019;
3,199382/53,452056 ms. **Không nhận yêu cầu loại lỗi NX107 khỏi selector
là đã đạt**. Lỗi self-play bổ sung cũng được giữ, không suy diễn kế thừa
chỉ từ việc source không đổi; assertion self-play là `r.elapsedMs<=r.timeCap+16`.
`selector-slice.json`, `selector-selfplay-error.txt`, `selector-result.json`
và `test-select.log` giữ đầy đủ lỗi/số đo. 20 skip đều thuộc test sẵn có
(host/input/opt-in), danh sách tại `selected-skips.txt`; NX107 không thêm skip.
Root SHA nguyên vẹn tái hiện hai lỗi kế thừa: E10 `every pinned Git, host or
box input declares its environment contract` và j12b `two generator runs
produce byte-identical checked-in outputs`, tổng 5 pass / 2 fail, exit 1.
`root-archive-hashes.json` chứng minh blob test/engine/clock đúng root;
`root-inherited.log` giữ TAP/chi tiết lỗi. `inherited-comparison.json`
xác nhận j12b cùng assertion dòng 50 và cùng ba hash trong diff. Archive chỉ đọc Git context của
repo qua GIT_DIR/GIT_WORK_TREE cho E10, không sửa object/index hay source.
Không sửa các lỗi ngoài scope này.

Requires 6/6, brand toàn repo và changed-file audit đều exit 0; allowlist
đúng bảy tệp, không brand hit. Hồi quy rules/perft/allocation/adapter xanh **35/35**, exit 0, không skip.
Unit CPU clock mới xanh **3/3** cả lượt riêng lẫn selector. Không chạy full
suite, không thay threshold, seed, workload hoặc adds skip để cứu gate.

Mã đo khớp commit `55ab6c5` và `tested-source-hashes.json`; sau matrix chỉ
cập nhật báo cáo. Self-review duy nhất tại `self_review.md` ánh xạ A1–A5,
kể cả FAIL. `provides.log`, `changed-audit-final.log`, `diff-check.log`,
`diff-stat.txt` và `commands.jsonl` giữ kiểm cuối/argv/exit. `accept-check.log`
ghi kiểm bàn giao sau commit; acceptance format của một báo cáo PARTIAL
không chứng nhận các gate FAIL đã qua. Tất cả thay đổi đã commit với tiêu
đề NX107F tiếng Việt và trailer yêu cầu; không push/cài gói/tác tử con.

| Acceptance | Kết quả fix round |
| --- | --- |
| A1 witness | FAIL: root khác upstream còn thiếu; base-1 lỗi capability |
| A2 idle/platform | Native final 11/11; coarse simulation 11/11; thiếu base upstream xanh; missing simulation timing đỏ |
| A3 load/control | FAIL: target max 77,220 ms; không positive reference xanh; parser JSON chunks lỗi |
| A4 selector/regression | PARTIAL: regression 35/35, unit 3/3; selector 377/4/20, AI vẫn đỏ |
| A5 scope/handoff | Requires/Provides, brand, allowlist, diff check, self-review và commit đã ghi bằng chứng |

STATUS: PARTIAL: idle native 11/11 xanh; thiếu base upstream xanh/A1; CPU load max 77,220 ms và A3 chưa đạt; selector còn hai lỗi timing AI cùng E10/j12b kế thừa.
