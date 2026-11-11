# NXSa / NX79 — vòng đời tiến trình kiểm tra phạm vi đường

Dispatch: `9c4f677c73178f049b18b4601a2c71eb860b1a3a` (snapshot một commit của noibo).
Facts được đính kèm từ `befe55662fe198a2a87de5d15e347495db5896dc`.
Node `v24.21.0`; quota CPU `400000/100000` = 4 CPU; cgroup memory.max
`6979321856` byte = 6656 MiB. Không cài phụ thuộc, chạy trình duyệt hoặc đo GPU.
Bằng chứng: `/work/evidence/nxsa/`.

MANIFEST đầu vào: 12/12 tệp khớp cả kích thước và SHA-256. Năm source pin khớp.
Bảy REQUIRES khớp; `contracts.json` đính kèm cung cấp merge evidence
`NOIBO_MERGED NX37 3583e26dfc 20:49`. Snapshot trong hộp chỉ có commit gốc,
không có lịch sử merge tương ứng; không suy diễn lịch sử Git bị lược bỏ.

Replay nền chạy consumer thật với đầy đủ 42 test NX37 và ba test E3 trước khi
hủy một lượt thứ hai tại barrier ngay sau capture thật. Node test runner bị hủy
bằng AbortController; không chủ động gửi SIGKILL để dựng lỗi. Sau runner kết
thúc, capture worker PID 2306 vẫn sống và giữ `input-iJZAo6`. Regression thất bại
ở assertion không được còn tiến trình con; exit 1, signal null. Chỉ sau khi ghi
kết quả thất bại, harness mới thu hồi tiến trình của chính mình.
`base-red.tap`, `base-red-exit.json`, `base-release/*/result.json` và
`base-red-resources.jsonl.gz` giữ bằng chứng. `base-red-hashes.json` ghim bytes
regression và toàn bộ fixture, giống bản chạy sau sửa. Các replay trước được
lưu riêng; lỗi hook source ở instrumentation-v1 không được tính là base witness.

Lỗi xác định được: spawnSync chặn vòng sự kiện của owner; khi node:test hủy
owner, nested runner/capture worker không được owner thu hồi. Thay bằng runner
bất đồng bộ được gọi ngay từ test NX37 hiện hữu. Runner tạo thư mục input riêng,
ghi worker start/exit, chờ controller close và worker exit, rồi xóa input. Hủy
worker trước cho controller cơ hội thu hồi worker. Các giới hạn 100000 ms child,
110000 ms parent, 4 MiB output vẫn giữ; deadline hay ép KILL đều thất bại.
TERM/KILL chỉ nhắm PID đã ghi cho lượt đó, có giới hạn và chờ thu hồi.

Runner dựng argv/loader tường minh, bỏ NODE_TEST_* và NODE_OPTIONS, không sao chép
execArgv kế thừa, kiểm đủ tên TAP và mọi tổng đếm. Assertion lỗi thực sự, early
exit 7, exit 0 không có kết quả và late exit 9 sau assertion đạt đều làm parent
thất bại. Scratch được kiểm tra ở thành công, lỗi và hủy; lượt sau sở hữu input
độc lập. Các negative control ghi đầy đủ TAP của worker vào log regression.

Thân assertRoadScope và toàn bộ source NX37 từ `const json` trở đi không đổi
byte: giữ synchronous API, bảy chỉ số [104,406,407,590,591,592,593], 80 m,
provenance/fingerprint, mọi mutation assertion, unrelated-building acceptance,
geometry attribute/multiset negatives, capture lặp trên input không đổi.
Cache thật giữ net để kiểm mutation; lần capture lặp tồn tại tạm để so sánh.
E3 child hoàn tất trước capture trong NX37; không có bằng chứng duplicate capture
đang chạy chồng để sửa thêm. Producer/capture/primitiveTable/nearBuffer không đổi.

CI lịch sử xác nhận hai worker SIGKILL (17750/20163 ms), rồi mỗi rerun 42 đạt
(28598/30670 ms). Không có telemetry RSS, OOM hay timeline con lịch sử; nguyên
nhân các SIGKILL ấy vẫn chưa biết. Lỗi hủy được tái hiện độc lập trên dispatch,
không khẳng định đó là nguyên nhân CI lịch sử. Không đề nghị đổi serial policy.

Mã đóng băng tại `d7a9df5`; digest matrix
`69d9d1c0de963e2ba6370e89a9e76e908543218f62855e233d2e33b07af780e9`.
`freeze.json` chứa từng SHA-256. Mỗi lượt regression chạy một Node process mới
chứa đủ NX37 và child E3; TAP của chúng tính vào cùng 20 lượt, không chạy thêm
hai bộ geometry nặng song song. Contention chỉ một buffer 16 MiB được owner tạo
và giữ tại barrier, rồi release, chờ close và kiểm input biến mất. Preserve
in-test concurrency; không lọc tên test, retry hay giảm coverage.

Ma trận hoàn tất, exit 0 trong 885991 ms. Cả ba tệp đều 20/20: 10 isolated và
10 contended; 42 tên NX37, ba tên E3 và một tên NX79 mỗi hàng, zero skips.
`repeats.json`, `matrix-audit.json`, `matrix-audit.log` (exit 0) và
`matrix/*/` giữ đủ 60 bản ghi theo tệp với commands, exit/signal/duration,
full names/counts/skips, PID/worker events và scratch ownership. Không hàng lỗi,
forced teardown, retry hay thay đổi mã. RSS cây tiến trình trong hàng cao nhất
998.30 MiB; memory.current cao nhất 2102.89 MiB; peak cgroup tích lũy tại thời điểm kết thúc ma trận
2237.80 MiB (2346508288 byte). OOM/oom_kill/max không tăng. Sampler
ngoài repeat đo thêm tiến trình đo nên có RSS khác, ghi riêng trong
`repeat-command-exit.json`; không gộp số đo thành nguyên nhân CI lịch sử.
Selector chạy đủ danh sách 25 tệp sau ma trận, full=false. Đã phát hiện E10
census báo `tests/npc5/nk1b.test.mjs: host path`; replay trên đúng dispatch base
thất bại cùng assertion, exit 1, 2 đạt/1 lỗi/zero skips
(`inherited-e10-base.tap`, `inherited-e10-base-exit.json`). Không sửa lỗi này
ngoài WRITE_SET. G3a/G3c cũng thất bại trên dispatch base cùng `NX21_CRANE_LAYOUT:
390x844 host rectangles predictor clipped outside stage`; base command gồm đủ
hai tệp, 2 đạt/2 lỗi/zero skips, exit 1, signal null
(`inherited-port-base.tap`, `inherited-port-base-exit.json`). NX21 consumer có
các lỗi kéo theo boundary này; replay đủ toàn tệp trên base, không lọc test:
35 đạt/12 lỗi/zero skips, exit 1, signal null, 183269 ms
(`inherited-nx21-base.tap`, `inherited-nx21-base-exit.json`). Các lỗi gồm boundary
G3a/G3c, ordinary-consumers, ba positive control qua mỗi consumer,
source export và thiếu proof-matrix row; giữ nguyên mọi assertion.
Selector hoàn tất, exit 1, signal null, 644472 ms, giữ nguyên đủ 25 tệp:

`TEST_SELECT pass=242 fail=15 files=25 ms=642425 skip=20`

Bốn tệp lỗi được selector nêu: `tests/e10_hermetic_census.test.mjs`,
`tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`,
`tests/v2/nx21_port_isolation.test.mjs`. Cả bốn đã thất bại trên dispatch base;
`inherited-failures.json` giữ commands, exits, full tên lỗi và tổng đếm.
15 là số test lỗi, không phải số tệp. Đây là điều kiện chưa đạt để GO của nhiệm
vụ; không che lỗi, bỏ tệp chọn, sửa tệp khác hoặc đổi selector.
`test_select.log` giữ toàn bộ log và dòng literal ở trên.

20 skip môi trường kế thừa được liệt kê nguyên tên/lý do trong
`inherited-failures.json`: hai R0 do R0_OV/R0_ATTACH chưa đặt, bốn Pages do thiếu
ASSETS_SHA/storage commits, tám kiểm thử ảnh do không có python+Pillow và sáu mac-port do nhánh host chưa khả dụng.
G3a/G3c history audit báo explicit opt-in chưa yêu cầu, không được gán là kiểm
chứng lịch sử. NX37/NX79/E3 không skip. Không thêm skip mới.
Pilot contention đạt; acceptance regression cuối đạt 1/1 (51063 ms), NX37 riêng
cuối đạt 42/42 (33858 ms), consumer E3 đạt 3/3 (8705 ms); tất cả zero skips. Lệnh chuẩn dùng loader
`--import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap`;
acceptance nằm dưới timeout 240 s, repeat 2400 s, selector 1800 s; replay
NX21 ngoài phạm vi dùng 360 s để giữ nguyên toàn bộ tệp. Mọi exit và
command đầy đủ được lưu ngoài Git. Selector JSON xác nhận full=false và gồm
cả ba tệp bắt buộc; không bỏ các test khác được selector chọn.

Bộ nhớ: sample cây tiến trình 100 ms và memory.current/peak/events của cgroup
(gồm tmpfs); peak cgroup là peak tích lũy của container, RSS cộng có thể đếm lặp
trang dùng chung. Telemetry CI lịch sử không có được ghi unknown. Từng hàng
matrix ghi digest, mode/iteration, command, exit/signal, duration, tên/counts/skips,
worker/PID events và ownership scratch; dữ liệu thô nén gzip. Sau ma trận,
selector và các replay nền riêng nâng peak cgroup toàn container lên
4515614720 byte (4306.43 MiB), vẫn dưới 6656 MiB; không có OOM event.
Audit 20 lần hủy ghi worker exit 143, controller exit 1/no signal, owner exit
143 sau tối đa 441 ms; cả scratch và input owner đều biến mất (`abort-audit.json`).

Chỉ sửa WRITE_SET: test/helper NX37, regression NX79, fixture mới nx79 và báo cáo
này. Không sửa production, dữ liệu có sẵn, config, dependency hay CI policy.
Brand scan trực tiếp đủ 11 tệp thay đổi/mới (kể cả report chưa track) bằng
scanBrandText và allowlist validate không đổi: zero hits. CLI repo exit 0,
zero hits, 77 allowed, zero stale. `changed-file-brands.json`, `brand-repo.json`,
`brand-tool-pins.json` và `changed.txt`/`diff-stat.txt`/`status.txt` giữ bằng chứng.
`contracts.json` cuối kiểm đủ bảy REQUIRES, REQUIRES_LOG đính kèm, Provides regex
và byte identity checker/những test gốc. Tất cả tệp thường, không symlink;
không untracked ngoài allowlist. Diff check đạt; primer acceptance check được
chạy sau commit báo cáo; vì STATUS PARTIAL nó không thay thế selector đã chạy.
`self_review.md` ngoài Git ghi từng tiêu chí PASS/FAIL cùng bằng chứng. Tiêu chí
selected tests green là FAIL do bốn tệp lỗi kế thừa nêu trên; giữ PARTIAL.
Đã thu hồi base-replay worktree, mọi PID/scratch của việc; không push.

Bài học: runner lồng nhau phải sở hữu toàn bộ lifetime, không chỉ exit code của
controller. Snapshot TAP rỗng hoặc thiếu tên không chứng minh assertion đã chạy.
Hủy có kiểm soát cần consumer thật và giữ nguyên schedule/bytes trên base và fix.

STATUS: PARTIAL: selector fail=15 trong bốn tệp lỗi kế thừa trên dispatch base ngoài WRITE_SET; NX79 và ma trận 20 lượt đều đạt
