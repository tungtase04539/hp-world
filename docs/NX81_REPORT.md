# NXSc / NX81 — vòng đời acceptance G5e

Dispatch SHA: `49eb34f528733644337417ecf17ff0ce805162d5` (cũng là root/base của hộp). Snapshot tham chiếu: `befe55662fe198a2a87de5d15e347495db5896dc`. Node `v24.21.0`, Linux, 4 CPU; `memory.max=6979321856` byte (6656 MiB). Mã kiểm tra được commit trước báo cáo: `0a981089e363be0289c56acd7a0ed3073edea063`.

Chưa tái hiện được lỗi consumer trên dispatch. Entry point `tests/v2/g5e_authority.test.mjs`, shared oracle và toàn bộ production giữ nguyên byte. Vì thiếu behavioral base-red hợp lệ, gói này không chứng nhận sửa lỗi và phải giữ PARTIAL. Không thêm wrapper vào consumer hoặc đổi chính sách CI khi chưa có bằng chứng nó sửa được lỗi.

## Đầu vào, hợp đồng và chẩn đoán

Đã kiểm tra đủ 12 mục trong `MANIFEST.json`, gồm kích thước và SHA-256; các raw CI log/XML còn có hash trong `ci_manifest.json`. Ba source pin của attachment đều khớp dispatch. Bằng chứng: `/work/evidence/nxsc/input-manifest-check.json`, `source-hashes.json`, `dispatch.json`, `contracts.json` và `assertion-inventory.json`.

CI lịch sử: worker của entry point nhận SIGKILL sau 2838 ms và 3632 ms; driver trả 1, signal của driver là null. Retry riêng đạt một oracle trong 10834 ms và 10992 ms. Lượt đầu dùng concurrency 16, retry dùng 4. Archive không ghi peak RSS, cgroup events hoặc lịch đầy đủ của các worker: nguyên nhân SIGKILL, kể cả OOM, vẫn unknown. Không quy lỗi authority từ signal này.

Oracle đã có START cố định, DB PGlite memory thật, clock tiêm cho online/solo, account riêng, `finally` gọi các stop và `await db.close()`. Registry đăng ký stop để dừng push và nhả bus singleton; DB memory không tạo thư mục database trên đĩa. Event kết thúc oracle xảy ra sau khi toàn bộ `finally` trả về. Việc worker đóng rồi biến mất khỏi `/proc` xác nhận phần tài nguyên của tiến trình được thu hồi; không có telemetry trực tiếp của từng callback/allocator trong archive. Không giả định cleanup hoặc clock bị thiếu.

Pilot gốc: exit 0 trong 15202 ms, đủ một tên oracle, không skip; RSS cây tiến trình tối đa 1191030784 byte, cgroup current tối đa 2290790400 byte. Pilot cạnh tranh: một fixture tự tạo giữ 16 MiB qua IPC barrier và một oracle, exit 0 trong 15489 ms, không leak. Các số này chỉ mô tả hộp CPU này, không chứng minh nguyên nhân CI concurrency 16. Một child wrapper thêm tiến trình chưa có bằng chứng giảm allocation hay sửa nguyên nhân đó.

## Base replay và thay đổi được giao

Trước mọi sửa đổi file có sẵn, đã thêm regression/fixture và chạy consumer nguyên bản. Lượt instrumentation v1 trả 1 do parser mới nhầm tổng kết `# todo 0` với directive TODO; đó là lỗi instrumentation, không phải base witness. Giữ nguyên `base-red-instrumentation-v1.tap`, exit và hash tương ứng. Sửa parser, replay base; sau khi đặt tên helper theo G5e, replay lại bằng byte cuối cùng. Không trộn các phiên bản.

`base-red.tap` cuối trả **0**, 5 pass, 0 fail/skip trong 54440 ms; tên file theo lệnh acceptance không biến log xanh này thành bằng chứng đỏ. `base-red-hashes.json` ghi byte của regression, mọi fixture và consumer. Chính các byte và lịch này được dùng ở final/matrix. Điều kiện actual base failure/flake chưa đạt.

Thêm `nx81_authority_fixture_lifetime.test.mjs` và bốn fixture riêng trong `tests/v2/fixtures/nx81/`: driver đo G5e, preload quan sát/đối chứng, fixture barrier nhỏ và `repeat.mjs`. Không shared helper, oracle thay thế, mock, bản sao adapter, dữ liệu production hoặc test filter. Mỗi child dùng argv tường minh; `NODE_TEST_*`, test filter và `NODE_OPTIONS` kế thừa bị loại bỏ. Driver chờ `close`, kiểm PID kèm thời điểm sinh để tránh nhầm PID tái sử dụng, ghi worker events, TAP và mẫu RSS/cgroup. Deadline child tối đa 300 giây; timeout/cleanup cưỡng bức làm kết quả fail. Scratch do mỗi lượt sở hữu, raw JSON lớn được gzip ngoài Git.

Lịch hủy chủ động chỉ gửi TERM cho worker đã bắt đầu oracle và có RSS ít nhất 256 MiB, rồi chờ runner thu hồi nó. Lần gọi kế tiếp dùng worker mới và phải có đủ inventory oracle. Đây là negative control có chủ đích; không tính TERM này là lỗi base. Probe hủy driver riêng trả nonzero và thu hồi hết descendant; kỳ vọng exit 143 của script probe ban đầu quá chặt vì exception chưa bắt làm Node trả 1. Giữ cả kết quả và đánh giá trong `parent-abort*.json`; không coi đó là witness hay lượt matrix đạt.

## Assertions và đối chứng lỗi

Tên oracle duy nhất, giống nhau trong client và server:

`G5e E1 real migrated online/solo grid: accepted G9 use prediction, partial/fill, paid/free, replay/conflict and ownership`

Giữ nguyên SHA-256 oracle `2caa6ab405cdd5968aa1f7fef2c4bd8b668c1390ef61e7eb4cc68bbe0f7cef5e` và 37 vị trí assertion tĩnh: 6 ok, 22 equal, 8 deepEqual, 1 rejects; số lần chạy thực còn gồm các vòng lặp. Giữ đầy đủ lost fuel/use reply, request replay giống hệt, conflict, distance plausibility/clamping và delta mới, rollback/insufficient funds, ownership khác account, fuel/condition parity, prediction và paid/free repair. Không thay tolerance, clock, số mẫu, concurrency trong test hay skip. Quy tắc ba-gac dùng motorcycle rate và xe port-truck do job cấp miễn phí vẫn nằm trong production nguyên byte; không bịa một assertion riêng về hai quy tắc đó trong oracle này.

Năm tên regression nằm trong `REGRESSION_NAMES`; inventory cuối phải đúng 5/5. Các đối chứng gọi acceptance entry point thật: assertion sau oracle hoàn chỉnh phải fail; before-hook thoát 23 phải fail; before-hook thoát 0 nhưng thiếu tên oracle phải bị từ chối; exit 23 sau kết quả oracle hoàn chỉnh cũng phải fail. Child bị hủy phải fail và không leak, rồi child sạch kế tiếp phải đạt oracle. Kết quả lỗi có chủ đích không được tính vào lượt original đạt. Bằng chứng đầy đủ trong `final-runs/`, `oracle-inventory-comparison.json`, raw TAP/worker JSONL và mỗi `result.json`.

## Lệnh acceptance và ma trận

Mọi lệnh chạy từ repo, có timeout giữ exit/signal, không pipe che lỗi. Evidence root: `/work/evidence/nxsc/`.

| Lệnh | Kết quả | Bằng chứng |
| --- | --- | --- |
| `timeout -k 10s 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/v2/nx81_authority_fixture_lifetime.test.mjs` trên consumer dispatch | 0; 5/5; không phải base-red hợp lệ | `base-red.tap`, `base-red.exit.json`, `base-red-hashes.json` |
| Cùng lệnh regression final | 0; 5/5; 43519 ms | `regression.tap`, `regression.exit.json` |
| `timeout -k 10s 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/v2/g5e_authority.test.mjs` | 0; 1/1; 14453 ms | `originals.tap`, `originals.exit.json` |
| `timeout -k 10s 300s node --test --test-concurrency=1 --test-reporter=tap server/test/g5_running_parity.test.js` | 0; 1/1; 13304 ms; inventory giống client | `oracle.tap`, `oracle.exit.json` |
| `timeout -k 10s 3600s node tests/v2/fixtures/nx81/repeat.mjs --isolated 10 --contended 10 --out /work/evidence/nxsc/repeats.json` | 0; mỗi file 10 isolated + 10 contended; 1015801 ms | `repeats.json`, `repeats.log`, `frozen.json`, `matrix-audit.json` |
| `timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base 49eb34f528733644337417ecf17ff0ce805162d5 --json` | 0; full=false; 21 tệp; có original và regression | `selection.json`, `selection-validation.json` |
| Selector `--run --concurrency 1`, giới hạn 1800 giây | 1; chạy hết 21 file; 184 pass, 15 fail, 20 skip; 595628 ms | `test_select.log`, `test_select.exit.json` |
| `timeout -k 10s 60s node tools/ci_brand_grep.mjs --json` và scan từng file thay đổi | 0 hit repo và sáu file thay đổi; allowlist gốc hợp lệ | `brand-repo.json`, `brand-changed.json` |

Ma trận chốt digest `af924ef71c03ca1c585dd9c6a5bf695c6559242fce09dd05d6d96d11a4c9dd72`. Mỗi row ghi digest này, file/mode/iteration, argv, exit/signal, inventory/count/skip đầy đủ, thời gian, PID/events, scratch ownership và memory. Mỗi regression có một complete original chạy riêng được credit vào cùng 10 isolated + 10 contended; các negative không được credit, không chạy thêm hai heavy suite đồng thời. Contention chỉ có một fixture 16 MiB tại barrier cộng một heavy child. Không retry-until-green; thay code sẽ buộc bỏ matrix và chạy đủ lại.

Ma trận hoàn tất, exit 0: cả `tests/v2/g5e_authority.test.mjs` và regression mới đều **10/10 isolated + 10/10 contended = 20/20**. 140 lần gọi process (20 regression, mỗi regression có sáu child); 60 oracle hoàn chỉnh gồm 20 complete được credit, 20 assertion-negative và 20 late-exit-negative. Mỗi negative schedule chạy đủ 20 lần; chỉ 20 complete child được credit. Tất cả inventory, worker exit và hash khớp; không retry, timeout, forced cleanup hoặc leak. `repeats.csv` ghi đủ 20 row, `matrix-audit.json` kiểm độc lập raw result.

RSS cây tiến trình được lấy mẫu mỗi 50 ms; đỉnh quan sát 1416392704 byte (1350.78 MiB). Cgroup current cao nhất được lấy mẫu 2660716544 byte (2537.46 MiB); kernel memory.peak 2664853504 byte (2541.40 MiB), bao gồm tmpfs, dưới 6656 MiB. `memory.events` max/oom/oom_kill/oom_group_kill đều 0, giới hạn không đổi; các trường telemetry cần thiết đều đọc được. Các fixture contention đều release và được reap. Archive CI không có những số đo này; không gán ngược số đo hộp cho CI lịch sử.

Dòng nguyên văn của selector:

`TEST_SELECT pass=184 fail=15 files=21 ms=593457 skip=20`

Selector exit 1 sau khi chạy hết 21 file; G5e và NX81 đều đạt. Bốn file lỗi: `tests/e10_hermetic_census.test.mjs`, `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs`. E10 báo host path trong `tests/npc5/nk1b.test.mjs`; các isolation fail ở `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage` cùng các positive/proof phụ thuộc. Base replay đã xác nhận cùng 15 fail trong cả bốn file, với cùng tên và nội dung lỗi. Không chỉnh file ngoài scope.

Đối chiếu dùng snapshot riêng của dispatch, kiểm đủ 8042 tracked file theo blob Git, index base riêng cho các test quét Git, cùng Node/loader/argv. Tất cả bốn file base trả 1: E10 (2 pass/1 fail), G3a (1/1), G3c (1/1), NX21 (35 pass/12 fail); tổng đúng 15 fail. `base-tree.json`, `base-tree-hashes.json.gz`, `base-failures/*.tap`, `inherited-failures.json` và `base-candidate-failure-comparison.json` lưu source identity, lệnh, exit và tên lỗi. Snapshot nằm ngoài repo và sẽ được xóa sau đối chiếu; không dùng file candidate thay base, không cài dependency hoặc sửa helper ngoài scope. Lượt probe chẩn đoán đầu dùng bound 600 giây; lệnh base cuối chạy lại với bound 300 giây để giữ đúng giới hạn child của việc, không credit vào matrix.

20 skip do môi trường hoặc platform nằm ở test khác: hai attachment ring (`R0_OV`, `R0_ATTACH`), bốn Pages thiếu Git storage pin/ASSETS_SHA, tám kiểm tra ảnh cần Python/Pillow và sáu kiểm tra platform của Mac. Toàn bộ tên và reason nguyên văn trong `environment-skips.json`; không tính chúng là pass và không thêm skip. Không chạy full suite/npm test, browser/GPU hay world/render diagnostic.

## Phạm vi, hợp đồng và bài học

WRITE_SET: chỉ năm file test/fixture mới nêu trên và báo cáo này. Entry point gốc, `server/**`, `js/**`, tools/allowlist, content/assets, package/lockfile, cấu hình/hook và KNOWLEDGE đều nguyên byte. `read-only-boundary.json` kiểm các anchor quan trọng; kiểm allowlist cuối bao gồm untracked. Diff dự kiến chỉ 6 file mới, không file có sẵn bị sửa; số dòng và allowlist cuối lưu trong `diff-stat.txt`, `changed.txt`, `write-set.json` và `status.txt`. Không install, push/deploy, sửa CI host, account/login hoặc release flag.

Cả năm REQUIRES đều khớp. REQUIRES_LOG được chứng minh bằng bản ghi attachment đã hash: `NOIBO_MERGED G5eFUF 7ce78172 07:02` trong `/work/attach/NXSc-in/contracts.json`; Git hộp chỉ có snapshot squash, không dựng thêm lịch sử. Provides của báo cáo là dòng STATUS cuối khớp regex của task; kiểm cuối ghi trong `contracts.json` và `self_review.md`.

Không có skip mới trong original/regression. Selector có 15 fail trong bốn file ngoài scope và 20 skip như trên; cả bốn file tái hiện trên dispatch base, giữ nguyên target và lưu raw base evidence. Hiện không có bằng chứng buộc đổi producer hoặc serialOnly, nên không đề xuất một policy như sửa lỗi đã biết; cần telemetry/trusted admission phía host nếu muốn đánh giá concurrency 16. Không sửa host queues, locks, logs hay live state.

Bài học: phân biệt lỗi authority với lifetime/signal, giữ byte oracle và đủ inventory, đợi close/worker exit thay vì chỉ nhìn TAP pass, và phân biệt log tổng kết với directive. Base-green có ích để đo phạm vi nhưng không thay thế witness đỏ; không bịa repair hoặc tuyên bố GO từ đối chứng hủy chủ động.

STATUS: PARTIAL: chưa tái hiện lỗi G5e base để chứng minh sửa consumer; selector còn 15 fail kế thừa ngoài scope.
