# J8 — Test-harness dependencies và server tests

Đã sửa preflight phụ thuộc, đưa fixture rollback vào Git và cô lập cổng/Docker giả. Ba lượt full server đã hoàn tất, nhưng **0/3 lượt xanh**: bản rollback nguyên byte làm hai kiểm tra ops ngoài phạm vi lỗi cả ba lượt. LIFE1/LIFE2/party và Docker dry-run đạt 3/3 trên backend ws; nguyên nhân hai flake trên host chưa được xác nhận.

Bản hộp ngày 31/10/2026: base `deee435d990d394256a8a58757e5a4b0afec1249`, Node 24.21.0/Linux. `3df64070` không có trong object database, nên không nhận đây là phép kiểm trên đúng SHA host. Snapshot hộp có track script dưới `phaseD/rel`, khác mô tả worktree host; phép kiểm thiếu `phaseD/` bên dưới chủ động loại thư mục này tạm thời. Không cài gói, mở Chrome, đọc `server/.env*`, sửa product code, push hoặc deploy.

## Phụ thuộc và runner

- Server: `@electric-sql/pglite` (devDependency), `jose`, `pg`, `sharp`, `uWebSockets.js`, `web-push`, `ws`.
- QA: `esbuild`, `playwright-core`. Giữ hai manifest/lockfile hiện có, không nhân đôi dependency.
- `nightfix_verify.mjs` kiểm đủ gói của suite trước khi chạy; thiếu gói exit 2 và liệt kê theo thư mục cùng lệnh `npm ci --include=dev` dành cho host. Không tự cài, không coi global/NODE_PATH là cài đặt local. `--check-deps` kiểm nhanh điều kiện chạy.
- Suite lỗi trả exit 1. Negative control khiến tiến trình test lỗi đã xác nhận mã này; atlas đạt với exit 0. Runner đặt `HPW_SERVER_DEPS` cho checkout đang kiểm.
- Năm test Chrome trong ba file được báo rõ trên console/TAP/metadata; runner in lệnh host qua `tools/qa/gpulock.mjs run --`. Không coi các test này là đạt.

## Bản sao sạch và rollback

Tạo detached worktree `/work/j8-fresh` từ base hộp, không có `node_modules`, không cài gói. Runner cũ chạy server trong 42,596 s: 289 đạt, 203 lỗi, 4 skip nhưng **exit 0**. Danh sách toàn bộ lỗi: `fresh-base-failures.json`, TAP trong `fresh-base-suites/` ở evidence. Runner mới dừng sau **0,256 s**, exit 2, nêu đủ 9 gói; không tạo TAP hoặc chạy test.

Lệnh mặc định trên repo có server deps dừng sau 0,211 s vì thiếu `tools/qa/node_modules` (esbuild/playwright-core). Không chạy full/dom/tools/build theo lane change. Thử di chuyển server/node_modules đúng yêu cầu bị hệ điều hành từ chối EACCES; thư mục gốc còn nguyên, không đổi quyền/xoá/cài lại. Worktree sạch cung cấp phép kiểm thiếu dependencies độc lập.

Đã đọc toàn bộ script cung cấp, không có giá trị bí mật hoặc đường dẫn credential host. Copy nguyên byte vào `server/ops/prod_rollback.ps1` (2.951 byte), SHA256 `e30f31ce46d40a98f06ba67f3d89a546c035c49b07a02ef5a5bc36287bbd3501`. Default Repo là đường dẫn checkout; các kết nối DB chỉ dùng tên biến môi trường. Bản script còn cần `prod_common.ps1` cùng thư mục nếu dùng để vận hành; kiểm thử stub toàn bộ production calls.

Trước sửa, bỏ `phaseD/` trong worktree làm 4 test rollback lỗi ENOENT. Sau sửa và không có `phaseD/`: **6 đạt, 0 lỗi, 2 skip rõ lý do thiếu PowerShell**. SQL chạy trong PGlite, hai lần dưới app role giới hạn, giữ JSONB khác. Tạm bỏ script mới: exit 1 sau 0,266 s, hai assertion nêu rõ `Missing tracked rollback script: server/ops/prod_rollback.ps1`. Phụ thuộc cho fresh proof dùng loader donor sẵn có với `HPW_SERVER_DEPS=/work/repo/server`, không npm ci.

## Các suite Node chạy được trong hộp

CITYX **70/70**, atlas **13/13**. Net: **522 đạt, 4 lỗi, 2 skip / 528 test**, runner exit 1. Cả bốn lỗi đã chạy lại trên detached base `deee435` và trùng tên; ba file test cùng toàn bộ `js/` không thay đổi:

| File | Test lỗi trước và sau |
| --- | --- |
| `tests/net/economy_review.test.mjs:82` | all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole |
| `tests/net/helmet_relb_regression.test.mjs:8` | shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent |
| `tests/net/helmet_relb_regression.test.mjs:58` | shipped actor spawn timing sample (owned geometry, 30 fresh clones) |
| `tests/net/helmet_remote_relb.test.mjs:11` | local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset |

Hộp thiếu lịch sử asset `f617257…`/blob N1 ở `6fc748…`; test cuối cũng thấy thiếu N1 và assertion `root 0`. Không chép/sinh GLB hoặc đổi product code để che lỗi. Hai skip net cũng đòi asset N1/N2 local. Bằng chứng: `net-before-after.json`, `base-net-failures.tap`, `net-failure-source-identity.json`, `suites/net-net.tap`. Không dùng timing sample này làm kết luận hiệu năng.

## Serial server và trạng thái điều tra

Đã chạy năm lượt base gồm 10 file: life2, life2_http, life_http, map_pins, platform_http, platform_party_http, playtime, pre_c2b_auth_cascade, pre_c2b_ops, prod_migration_plan; giữ thứ tự npm test. Mỗi lượt 24 test: 22 đạt, 1 lỗi, 1 skip PostgreSQL thật. LIFE1 409 và party FK23503: **0/5** lần tái hiện; không được diễn giải thành đã sửa flake. pre_c2b_ops dry-run: **5/5** lỗi 126 do executable Docker giả nằm trong `/tmp` gắn noexec. Fixture mới dùng hàm Bash chỉ trong child shell; cả bốn fixture HTTP dùng port 0 mặc định (admin cũng 0), tránh dùng chung cổng cố định. Kiểm ops riêng sau sửa: 2/2 ca đạt; một lượt chạy trực tiếp bốn file sửa, không loader cổng: 5/5 ca đạt. Đây là số ca kiểm thử, không phải năm lượt lặp.

PGlite của bootTestServer là memory riêng cho mỗi app, `env:{}`/`envFile:null`; npm test mặc định mỗi file một process. Chưa có bằng chứng DB/clock/module singleton bị rò giữa bốn file. Thêm 15 lượt cặp LIFE1/party có quan sát HTTP/session đều đạt (0/15 lỗi). Các 409 trong log là nhánh wait_turn/come_closer/sit_first được test mong đợi, không phải ca thất bại. uWebSockets.js không nạp được do binary ABI137 đòi GLIBC_2.38; tất cả fixture đang dùng fallback ws. Thử hai server chung cổng trên backend ws bị EADDRINUSE. Vì vậy chưa thể chứng nhận nguyên nhân flake trên backend native của host. Baseline và ba lượt full sau sửa đã hoàn tất; mỗi ca LIFE1/LIFE2/party đạt 3/3 sau sửa, số liệu đầy đủ ở mục dưới.

## Full server: bằng chứng đã hoàn tất

Baseline sạch chạy `cd server && npm test`: **893 đạt, 2 lỗi, 15 skip / 910 test**, exit 1, 1.739,994 giây. LIFE1, LIFE2, party và cả hai kiểm tra ops đều đạt. Hai lỗi baseline:

- `server/test/ops_netprobe.test.js:62` — `/probe answers PING, closes on anything else, enforces the per-socket limits`: sau sự kiện đóng ở client, `stats().open` vẫn là 1 thay vì 0. Chạy riêng trên detached base cũng lỗi cùng assertion. Chưa chứng minh nguyên nhân; file nằm ngoài allowlist.
- `server/test/pre_c2b_ops.test.js:24` — `VPS dry-run validates compose without building or starting any service`: executable Docker giả trả 126 trên `/tmp noexec`; fixture trong J8 đã sửa lỗi này.

Bằng chứng: `base-server-summary.json`, `baseline-full-result.json`, `base-probe-alone.tap`, `base-probe-result.json`. Tên `*-server-*.tap` giữ từ harness, nhưng nội dung full npm test dùng Node **spec reporter**; tổng cuối của Node và exit code npm là kết quả chính thức. Mười lăm skip có sẵn gồm 8 ca uWS, 3 ca PostgreSQL, 2 ca PowerShell, 1 Docker Compose và 1 HTTPS thật.

Để giữ cổng trong phạm vi, các lượt full dùng `NODE_OPTIONS=--import=/work/evidence/J8/ports.mjs`, `PRE_C2B_STORAGE_PORT=18098`, `HPW_SERVER_DEPS=/work/repo/server`; preload chỉ đổi cổng listen cố định sang 18080–18095. Baseline thêm resolver đọc dependency từ bản đã cài, không sửa source trên đĩa. Năm lượt tail cũng ghim/remap cổng theo phạm vi J8; vì vậy đây không phải phép tái hiện môi trường cổng/transport của host. Bốn file sau sửa còn được chạy trực tiếp bằng port 0, không preload.

| Lượt full | Tổng | Đạt | Lỗi | Skip | Exit npm |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base sạch | 910 | 893 | 2 | 15 | 1 |
| Sau sửa 1 | 910 | 891 | 4 | 15 | 1 |
| Sau sửa 2 | 910 | 892 | 3 | 15 | 1 |
| Sau sửa 3 | 910 | 892 | 3 | 15 | 1 |

Cả ba lượt dùng cùng checksum mã kiểm thử; checkpoint 105 phút chỉ thay tài liệu. LIFE1, LIFE2, party và Docker dry-run đạt **3/3 mỗi ca**. Full suite đạt **0/3 lượt xanh**; kể cả khi loại các lỗi đã có bằng chứng trên base, hai lỗi SO-9/BOM mới vẫn chặn nghiệm thu cả ba lượt.

`/probe` lỗi 3/3 lượt sau sửa, cùng assertion đã lỗi ở full baseline và kiểm riêng trên base. Ca `server/test/safety_filter.test.js:24` — `speed: < 1 ms per message (p99), deterministic` — lỗi 1/3 lượt sau sửa, assertion dòng 42 báo p99 1,099 ms. Năm kiểm tra riêng trên detached base, đã định trước và chạy sau toàn bộ full suites, tái hiện **3/5 lượt lỗi cùng assertion** (p99 2,242 / 1,137 / 1,110 ms); hai lượt còn lại đạt. Source test giống hệt, product code không đổi. Đây là lỗi ngưỡng thời gian cũng xảy ra trên base; không sửa các file `safety_filter*`, không nới ngưỡng hoặc kết luận hiệu năng từ hộp.

Bằng chứng đối chiếu: `final-validation.json`, `after-server-summary.json`, `after-server-{1,2,3}.tap`, `base-speed-summary.json`, `base-speed-{1,2,3,4,5}.tap`. Exit của tiến trình Python thu log không được dùng thay exit npm.

## Xung đột mới do yêu cầu copy nguyên byte

Hai kiểm tra ops **đạt trên detached base**, nhưng script mới làm chúng lỗi; đây **không phải ngoại lệ có sẵn trên base**:

- `server/test/fix1_regress.test.js:454` — SO-9 yêu cầu mọi script `.ps1` trực tiếp trong ops có `Exit-Ops`, `Wait-Dong` hoặc `Read-Host`. Rollback production tự động không có marker này.
- `server/test/ops_static.test.js:156` — yêu cầu mọi `.ps1` có BOM UTF-8. Script được cung cấp là ASCII, không BOM; thêm BOM sẽ vi phạm yêu cầu giữ nguyên byte.

Bằng chứng riêng: `base-so9.tap` (1/1 đạt), `base-ops-bom.tap` (1/1 đạt), `after-ops-bom.tap` (lỗi tên script mới), `so9-script-inventory.json`, `rollback-ops-contract.json`. Không sửa hai test ngoài allowlist, không thêm marker giả/skip, không đổi bytes để làm xanh. Cần chủ repo cho phép phân biệt script production tự động với script ops tương tác và chấp nhận ASCII không BOM (hoặc đổi yêu cầu vị trí/byte của bản sao). Đã chuẩn bị `host-ops-followup.patch` trong evidence, chỉ đề xuất ngoại lệ cho script này; chưa áp dụng vào repo. Hai callback assertion của đề xuất đã chạy đạt với file ops thực tế (`host-ops-proposal-check.json`), không thay thế nghiệm thu full suite.

Lượt full dùng nguồn bốn test base chồng lên worktree đã có script mới được loại khỏi bằng chứng baseline: script mới ảnh hưởng phép quét thư mục ops. Full baseline chính thức chạy lại trên worktree sạch `deee435`, mượn dependency đã cài theo resolver ESM/CJS chỉ đọc; không chép gói, tạo symlink hoặc cài npm. Các lượt dở giữ dưới tên `incomplete-*` để kiểm toán.

## Host checks for Claude

- Giải quyết xung đột BOM/pause của script automation ngoài allowlist J8, rồi chạy `cd server && npm test` ba lượt liên tiếp trên host có uWS nạp được. Đối chiếu `host-ops-followup.patch` như đề xuất, không coi kiểm callback của patch là nghiệm thu full suite.
- Cài theo lockfile trên host, chạy full/dom/net/cityx/atlas/server/tools/build; hộp không có QA node_modules.
- Chạy ba file Chrome qua gpulock; chạy hai ca PowerShell stubbed trên Windows hoặc máy có pwsh.
- PostgreSQL/Docker: `test:pg`, `pg_run.mjs`, preview READ ONLY dưới app role, phép đo pool. Hộp chỉ có PGlite.
- Đối chiếu/tái hiện trên đúng `3df64070`, có uWebSockets.js nạp được, để xác nhận hai lỗi 409/FK23503 mà bản snapshot hộp/fallback ws chưa tái hiện.

Bằng chứng và scripts: `/work/evidence/J8/`; nhật ký đã nén gzip, thêm đuôi `.gz` vào tên log/TAP được liệt kê. `final-validation.json` giữ tổng kết có cấu trúc. Checkpoint 105 phút: 14:25:47 UTC (`checkpoint-105.json`). Đã kiểm worktree tạm sạch, không symlink/junction/cross-device mount rồi xoá đúng `/work/j8-fresh` (`fresh-cleanup-audit.json`). Không thay code sau ba lượt test; checksum lưu trong `tested-source-integrity.json`. Không push hoặc deploy.

STATUS: NO-GO: bản sao rollback nguyên byte xung đột hai kiểm tra ops ngoài phạm vi; chưa xác nhận nguyên nhân hai flake trên uWS host

## Phản biện + vòng sửa rev/J8 (Claude, 2026-10-31)

- Bỏ `server/ops/prod_rollback.ps1`: `phaseD/rel/prod_rollback.ps1` (cùng blob 1f0fcd95, LF trong Git — câu "nguyên byte" so với bản CRLF ở worktree không chính xác) ĐÃ được track trong 3df64070, nên bản sao chỉ thêm một nguồn có thể lệch và làm đỏ SO-9 + BOM. Test đọc lại bản tracked qua `readRollback()`, giữ thông báo thiếu file rõ ràng và probe PowerShell.
- Nguyên nhân flake đã được phản biện tái hiện với uWS thật: cổng cố định + chạy song song, uWS `SO_REUSEPORT` chia listener giữa hai process (base 5/9 vòng lỗi, nhánh 0/9). Đổi sang port 0 là bản sửa đúng; KNOWLEDGE đã ghi nguyên nhân.
- Trạng thái sau vòng sửa: STATUS: GO (nội bộ noibo; các test cổng cố định còn lại → việc tiếp).
