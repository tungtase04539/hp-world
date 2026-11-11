# NX107 — đo CPU của lát tìm kiếm cờ vua

Chưa đủ điều kiện GO. Test dùng CPU của đúng luồng và các đối chứng phát hiện
đúng dữ liệu hỏng/công việc quá hạn. Tuy nhiên clock của hộp có bước khoảng
1 ms, gate có tải ghi max 46,928 ms, và witness base không có TAP hợp lệ.
Không bỏ mẫu, đổi giới hạn, thêm skip hoặc chạy lại để lấy kết quả xanh.

**Nguồn và phạm vi.** Dispatch/root SHA
`ece3dc14c5546430802b99b1429ba13a017c9642`; upstream được attachment xác nhận
`be619be7265ce107524cb4ee895279c330269e7e`. Bản sao hộp có lịch sử rút gọn,
không suy luận ancestry từ upstream. MANIFEST sha256
`73207c3d912be4e9488bcad5ec045d9289ba1a0ed5dc303c0ba3ab8534657560`;
6/6 kích thước và hash tệp attachment khớp. Primer sha256
`0644e1c3e4ae8f77974e6aa46a1feb7dff6f6356fd810e53e394065f8db0fe2e`.
Mọi source hash dispatch khớp, không có source drift lúc nhận việc:

| Tệp dispatch | SHA256 | Đối chiếu attachment |
| --- | --- | --- |
| `tests/j13b_ai.test.mjs` | `2d6c9191c4426a10024dc6f7c35cbd97dab6859f0eb54c556634c94f910f5e86` | khớp |
| `js/act3d/chess-ai.js` | `bfd8b8e23ddc07be94a04c18fb4e3f994b8473b64e4f7596e74341cfeb0444b3` | khớp |
| `js/shared/chess_rules.js` | `923bf78e0efaa08ff578f6f2ec954e531553917e64937046914470ae87eab5c2` | khớp |
| `tests/fixtures/j13b_positions.mjs` | `ba28f8c06098851a310275af8d9b58bbfa549ab57c1b895ed3c424d408df6918` | khớp |

Hash cuối của test: `da027a3c73d568134ebc5861fe160160dfabdad3c463e244ced5bd41bbbe8028`.
Các hash attachment đầy đủ, kích thước và môi trường nằm tại
`/work/evidence/nx107/provenance.json`. Mã fixture tự viết, không chép engine
hoặc dependency. Chỉ đổi test, ba tệp fixture NX107 và báo cáo này; production,
luật, API v1, tab Hoạt động, split fishing/kite, hold NX105/NX109 nguyên vẹn.
Không dùng NX105/NX109 làm dependency, input hoặc gate.

**Chẩn đoán và phép đo.** `createAI` nhận clock trả về
`(process.threadCpuUsage().user + system) / 1000` theo ms của luồng hiện tại.
Clock này điều khiển cả slice budget, timeCap, reported slices và elapsedMs;
đây là thay đổi semantics có chủ ý ở test. Wall elapsed được đo riêng cho
từng search và toàn bộ lượt. Không cộng CPU của worker vào clock, không trừ
thời gian chờ hoặc overhead. Có kiểm finite, không âm, monotonic và probe
16.384 lần gọi chính wrapper được inject. Probe ghi toàn bộ bước dương,
min/p95 bước, số lần bằng nhau, CPU/wall batch và overhead mỗi call gồm cả
vòng probe. Yêu cầu min và p95 bước dương đều <=0,05 ms để tránh một bước
nhỏ tình cờ che clock thô. Clock thiếu, không finite hoặc đi lùi bị từ chối.

Giữ nguyên 20 vị trí từ cùng generator/seed 13013, L3/seed 33, p95 <=8 ms và
max <=16 ms. Lượt cuối chỉ chạy một lần; raw slices từng search giữ nguyên,
chỉ sort bản sao để tính percentile. Logs có FEN, move, nodes/depth, caps,
CPU/wall elapsed, raw slices và probe. Khối probe gốc, selfplay wall/FIFO,
200 ply/mức, +16 ms và mọi test khác giữ nguyên byte, kiểm trong
`unchanged-contracts.json` và `post-matrix-checks.json`.

**A1 và witness.** Chạy đúng ba lượt base đã định trước trước consumer edit,
mỗi lượt giữ ba lần thử nội bộ gốc; không chạy lượt thứ tư. Bốn worker busy
loop chờ ready/start barrier và đều thoát 0 sau ma trận. Các lỗi thật đều
ở `slice limits missed in 3 runs`, không timeout hoặc lỗi search khác:

| Lượt base | p95 ba lần (ms) | max ba lần (ms) | Exit |
| --- | --- | --- | --- |
| base-1 | 4,354133 / 3,389963 / 3,200807 | 32,562206 / 28,940373 / 24,032143 | 1 |
| base-2 | 6,104006 / 5,853995 / 4,611152 | 39,110688 / 45,747740 / 25,867781 | 1 |
| base-3 | 6,142516 / 4,811188 / 3,107551 | 31,015931 / 32,582890 / 30,826200 | 1 |

Sai sót harness: Node 24 mặc định reporter spec; kiểm TAP đã từ chối cả ba
log, dù hậu tố tệp là `.tap`. Đây không phải baseline TAP đạt A1. Giữ đầy đủ
`base/base-{1,2,3}.tap`, stderr, `base/summary.json`, `base-harness.log`,
`initial-stress.mjs`, `initial-cpu-clock.mjs`, `frozen-before-base.json`.
Sau đó thêm `--test-reporter=tap` và sửa probe để đo overhead của chính
wrapper, rồi đóng băng lại TRƯỚC sửa consumer. Vì bytes witness khác giữa
base và final, A1 vẫn FAIL, dù mã bốn burner/barrier/load không đổi. Không
biến log spec thành TAP hoặc gọi đây là đối chứng cùng byte đạt chuẩn.

Hash harness ban đầu:
`27f1a34111a2b01d60bfe6bb278599d5c35ca04fe00b38b44516f67f83022440`.
Hash harness cuối:
`ef728ac4357e4b5ae01d85e8af581dffdbefb0f8a8da10270668b6e1002cc7fe`.
Hash clock helper ban đầu:
`6cbaa76091196363a35410aaca3f585c259a9cdc8a537fb3cedb92dc75518339`;
cuối:
`30b190b756f6239fa0defa099e520c6a829c02d9e758346319ac0a57581bdc15`.
`tests/fixtures/nx107/frozen.json` lưu cả hai thế hệ, còn
`frozen-before-consumer.json` và summary cuối kiểm hash cố định sau consumer
edit. Khác biệt này được giữ làm FAIL, không che bằng hash mới.

**A2/A3 và đối chứng.** Mọi child cuối có TAP hoàn chỉnh, đúng tên/số test,
không skip, cancelled hoặc signal; tất cả search chạy đủ 20 trước kiểm mẫu.

| Lượt cuối | p95 / max (ms) | Test pass/fail | Exit / kết luận |
| --- | --- | --- | --- |
| toàn tệp idle | 4,003 / 12,005 | 10 / 1 | 1; guard clock thô |
| target, 4 worker | 3,999 / 46,928 | 0 / 1 | 1; max >16, clock cũng thô |
| spin, 4 worker | 4,002 / 20,812 | 0 / 1 | 1; đúng assertion max <=16 |
| corrupt, 4 worker | không tổng hợp mẫu đã làm hỏng | 0 / 1 | 1; finite-sample assertion |
| empty, 4 worker | không tổng hợp mẫu rỗng | 0 / 1 | 1; nonempty assertion |
| toàn tệp, 4 worker | 4,001 / 7,261 | 10 / 1 | 1; guard clock thô |

Gate final không xanh: không thay bằng kết quả max thấp của whole-file.
Idle clock min/p95 bước 0,991/1,003 ms, overhead CPU 0,001220581 ms/call;
target có tải min/p95 bước 0,010/1,006 ms, overhead CPU 0,001275574 ms/call.
Giá trị max 46,928 ms giữ nguyên; chưa quy nguyên nhân cho production.
Các số này là dữ liệu chẩn đoán trên clock không đủ độ phân giải, không là
chứng nhận latency wall của thiết bị/browser.

Spin dùng chính `scheduleTask` export để đánh số pump và reset counter.
Pump index 1 (pump thứ hai), call index 3, spin trước returned reading:
CPU 157,833 -> 178,288 ms, delta 20,455 ms; wall 24,738710 ms. Raw
`searches[0].slices[1]` = 20,455 ms chứa spin, max toàn lượt 20,812 ms;
TAP thất bại đúng `slice max <=16ms`, không dựa vào sleep, fake AI, thiếu
mẫu hoặc lỗi khác. Corrupt thay một mẫu trong bản sao bằng NaN; empty xóa
các mẫu trong bản sao. Raw đầu vào vẫn lưu, hai control không được phép qua.
`clock-guards.json` kiểm riêng missing/nonfinite/coarse/backwards; không
sử dụng clock giả làm chứng cứ AI.

Chỉ test slice lỗi ở whole-file có tải; không có lỗi ngoài slice cần miễn.
Whole-file base idle xanh 11/11, không skip. Regressions rules/perft/
allocation/adapter xanh 35/35, không skip. Evidence: `base-idle.tap`,
`idle.tap`, `regressions.tap`, `final/{slice,spin,corrupt,empty,whole-file}.tap`,
`final/summary.json`, `measurements-summary.json`.

**Lệnh, exit và tài nguyên.** Mọi argv đầy đủ, timeout, exit, wall elapsed
và log nằm trong `commands.jsonl`; exit từng harness child trong summary.
Các lệnh đều chạy từ `/work/repo` trừ base attribution có cwd ghi riêng.
Selector đã ghi thêm mismatch hash của output generator trong j12b_spots;
cùng test trên root SHA cũng lỗi (3/1), đúng cùng ba hash trong diff.
Đây là lỗi kế thừa; không sửa generator/output ngoài scope.

| Lệnh chính (đường dẫn được giữ trong ledger) | Exit | Evidence |
| --- | --- | --- |
| check_contracts.mjs requires <root> | 0 | requires.json |
| stress.mjs --mode base --workers 4 | 1 | base-harness.log; ba child exit 1, TAP invalid |
| whole-file base idle, reporter tap | 0 | base-idle.tap |
| whole-file final idle, reporter tap | 1 | idle.tap |
| stress.mjs --mode verify --workers 4 --spin-cpu-ms 20 | 1 | final-harness.log; năm child exit 1 |
| bốn regression cờ vua, reporter tap | 0 | regressions.tap; 35/35 |
| clock-guards.mjs | 0 | clock-guards.json |
| test_select.mjs --base <root> --json | 0 | selection.json, full=false, 34/1313 |
| test_select.mjs --base <root> --run --concurrency 1 | 1 | test_select.log; 375 pass / 3 fail / 20 skip |
| ci_brand_grep.mjs --json | 0 | brand-repo.json |
| baseline E10 trên root checkout | 1 | base-e10.tap; 2/1, cùng test kế thừa |
| baseline j12b_spots trên root checkout | 1 | base-j12b-spots.tap; 3/1, cùng mismatch hash |

Có thêm `--test-reporter=tap` cho các child chứng cứ vì reporter mặc định
Node 24 là spec. Selector tự dùng reporter của nó, giữ nguyên literal:

`TEST_SELECT pass=375 fail=3 files=34 ms=1511251 skip=20`

Ba tệp lỗi: E10 và j12b_spots đã được xác nhận lỗi trên root SHA;
AI NX107 lỗi assertion max (27,503 ms), đồng thời probe clock không đạt.
Không gọi lỗi AI là kế thừa: base idle 11/11 xanh. 20 skip thuộc các test
sẵn có (host/input/opt-in); giữ danh sách tại `selected-skips.txt`, không
thêm skip ở NX107. Lượt selector hoàn tất, exit 1, không timeout.
`selector-result.json` và `selector-slice-observation.json` ghi chi tiết. Không full suite/npm test/--full; không exception NX105.
Lượt selection đầu gộp stderr được giữ tại `selection-initial-combined.log`;
selection.json cuối là stdout JSON riêng, stderr riêng, đã kiểm full=false
trước --run.

Node v24.21.0, `cpu.max=400000 100000` (quota 4 CPU), RAM giới hạn
6.656 MiB. Cgroup sau matrix có memory peak 1.797.722.112 byte và oom=0,
oom_kill=0. Child deadline 225 s (<300), matrix 1.180 s (<1.200); thực tế
base 33,486 s, final 73,621 s, child dài nhất final 48,485 s. Mỗi matrix
chờ đủ ready/start, child close và bốn worker exit 0; không forced terminate,
không signal/timeout/OOM. CPU từng burner chỉ ghi riêng cho chứng cứ load.
Child xóa toàn bộ NODE_TEST_*, NX107_* và NODE_OPTIONS kế thừa rồi đặt
control riêng; worker execArgv rỗng, child flags cố định. Cleanup và trạng
thái trong `post-matrix-checks.json`, hai summary và ledger.

**Kiểm chung và bài học.** Requires 6/6 đạt. Brand toàn repo exit 0, không
hits/stale; audit changed-file ban đầu exit 0, không path ngoài allowlist,
brand hit hoặc error. Audit cuối ở `changed-audit.json` kiểm đủ 5 tệp; `diff-check.txt`,
`diff-stat.txt` và `provides.json` lưu lệnh bắt buộc. Self-review cuối đối
chiếu các exit này và trạng thái Git sau commit. Provides đạt 1/1. Không sửa KNOWLEDGE.md; bài học:
chọn reporter TAP tường minh trước đóng băng witness; một bước CPU nhỏ
không chứng minh độ phân giải tốt; clock inject thay đổi cả deadline;
spin phải ở sau sliceStart và trước pushed sample. Không diễn giải kiểm CPU
thành chứng nhận wall-time/render trên thiết bị.

Bắt đầu 10:11 UTC ngày 11/11/2026; feature stop 10:24 UTC, còn trên 100 phút
cho selector/cleanup/report, trước mốc T+90 và hard stop T+120. Commits test
trước: `9da2fb4`, `7b0aa6f`, tiêu đề NX107 tiếng Việt và trailer yêu cầu;
không rewrite/push/deploy/cài gói. Self-review cuối ở
`/work/evidence/nx107/self_review.md` ánh xạ từng acceptance, kể cả FAIL.
Checkout riêng dùng attribution đã xóa (exit 0); chỉ còn worktree chính.
`accept-check.log` ghi kiểm tra bàn giao sau commit; exit 0 ở kiểm tra này
chỉ xác nhận bàn giao PARTIAL hợp lệ, không biến các gate FAIL thành GO.

STATUS: PARTIAL: thiếu witness base TAP cùng byte; CPU clock thô; gate tải max 46,928 ms và whole-file idle chưa xanh.
