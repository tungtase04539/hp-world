# J2 + J2F — báo cáo vòng sửa trong BOX

**STATUS: NO-GO.** F1/F2 đã sửa và có hồi quy đạt. F3 là bản đề xuất gộp SQL, **không được nhập/triển khai**: snapshot của một SELECT có thể bỏ sót timed ban vừa commit trong lúc chờ account lock. BOX cũng không có lịch sử `3df64070` để hoàn tất đối chứng bắt buộc. Không coi test PGlite xanh là chứng minh consistency PostgreSQL.

Bằng chứng ngoài repo: `/work/evidence/J2F/`; bản báo cáo đồng nhất ở `J2F_REPORT.md` và `J2_REPORT.md` trong thư mục đó. Mã và báo cáo được commit, không push/deploy. Checkpoint đã lưu trước mốc 75 phút. Các commit runtime: F1 `70231a8`, F2 `b101377`, F3 candidate `42b2ddf`; F4 là commit chứa báo cáo này và cập nhật số kiểm cuối.

## Phạm vi và đầu vào

Linux BOX, Node 24.21.0, dependency server cài sẵn, PGlite; không mạng, không cài gói, không PostgreSQL thật. Checkout `40b170d` là bản nhập mã J2, không phải Git object `0649333a` hoặc `3df64070`. Spec J2.md, reviewer scratchpad/drain test và raw logs Windows không có trong BOX; thực hiện các finding chép trong yêu cầu và lane change. `environment.json` ghi giới hạn này. Không đọc `.env`, khóa hoặc dữ liệu người chơi; không sửa worktree khác, không gọi tác tử con.

Các fixture trình duyệt có sẵn trong root suite chạy dưới semaphore `tools/qa/gpulock.mjs`. Không chạy game hoặc đo GPU/FPS. Những lỗi do đường dẫn Windows/asset/dependency trong BOX được giữ nguyên và đối chiếu, không sửa các tệp ngoài phạm vi.

## Kết quả J2 gốc và vòng sửa

- **J2 1a / F1:** trước J2, ba địa chỉ danh xưng viết thường lọt theo mô tả task. J2 thêm nhánh title + `isNamePart`, nhưng chặn cả số người thân. Trên mã J2 nhập, năm địa chỉ bắt buộc vẫn bị chặn, còn 18 câu reviewer và 26/36 câu tự viết bị chặn/gắn cờ nhầm. F1 chỉ thu hẹp nhánh mới; các địa chỉ và ba câu thường J2 giữ đúng kết quả.
- **J2 1b / F2:** gateway cũ bỏ tin theo rate trước khi hỗ trợ. J2 thêm bucket hỗ trợ, nhưng tin thường cũng rút token. Trên J2 nhập, ba test J2 đạt; hai test mới trượt: ordinary drain làm mất SUPPORT_LINE, flood thường gọi full filter hai lần. Sau F2: gateway 5/5 đạt; pre-screen 3/3 đạt.
- **J2 1c:** predicate public 16+ ở fresh/final/loop/attach được giữ nguyên. Bốn ca đổi band `16-17`→`13-15`/`14-15`, demo public on/off vẫn đạt. Public on: KICK(ADMIN), close 4009, không session; off giữ kết quả J2. `13-15` chỉ tiêm ở ranh giới đọc vì schema không có band này; không đổi migration.
- **J2 storm / F3:** J2 giữ BEGIN + account FOR UPDATE + sanctions aggregate + COMMIT. F3 candidate gộp còn một statement và bỏ thêm một read thừa, nhưng chưa bảo toàn snapshot sau lock wait; chi tiết bên dưới. Final-read regression: J2 nhập 15/17, hai lỗi chỉ là số statement; candidate 17/17. Nhóm admission gồm audit closed/admit, public band và final read: 31/31.
- **F4:** báo cáo đầy đủ này, JSON so suite và proof encoding đã tạo. Không có log UTF-16 Windows cũ để sửa trực tiếp; thay bằng hai lượt suite mới ghi UTF-8. Decoder kiểm cả UTF-16 BOM/không BOM và giữ nguyên lỗi tiếng Việt.

Các số pg cũ chỉ là số được ghi trong KNOWLEDGE/task, **không đo lại trong BOX**: `3df64070` p50/p95/max 583.62/700.87/706.91 ms; J2 618.32/806.63/827.73 ms. Reviewer p95 1179.6/1032.2/1411.3 ms khi host khoảng 96% busy. Một lượt 806.63 ms không đủ chốt acceptance lặp lại.

## F1: địa chỉ và câu đếm người

Veto chỉ áp dụng sau danh xưng trong nhánh title viết thường của J2. So dạng có dấu để phân biệt họ/hồ, già/gia, thợ/thọ; phủ quyết cụm `bình thường` nhưng giữ địa chỉ `nhà 9 anh bình`. Không mở rộng household/school rules. Hồi quy kiểm `flagReport` thật ở lối gọi private, kể cả trường hợp ghi DB về sau có thể lỗi.

`f1-reviewer-before.tap`/`f1-reviewer-after.tap`: 0/18 → 18/18. Toàn bộ file sau sửa: 63/63, gồm 18 reviewer + 36 câu mới, 5 must-block, 3 câu thường J2 và kiểm dấu. Năm must-block: `nhà tớ ở 7 anh dũng`, `ở 15 chu văn an nhé`, `ở 7 anh dũng`, `o 12 ba trieu`, `ở 45 ông ích khiêm`. Ba câu thường: `nhà 2 hàng xóm`, `ở ngõ một mình`, `hẻm ba con mèo`.

`filter-verdict-diff.json` quét corpus và mọi literal safety_filter bằng AST: 2002 chuỗi duy nhất, đúng 44 chuyển block/flag→pass so J2 nhập. Đối chứng bỏ riêng mệnh đề title mới của J2 có đúng 8 thay đổi sau. **Đây là projection để calibration, KHÔNG phải phép so commit 3df64070.**

| Câu | Projection trước title rule | J2F |
|---|---|---|
| nhà tớ ở 7 anh dũng | pass | block + flag |
| ở 15 chu văn an nhé | pass | block + flag |
| ở 7 anh dũng | pass | block + flag |
| o 12 ba trieu | pass | block + flag |
| ở 45 ông ích khiêm | pass | block + flag |
| o 7 anh dung | pass | block + flag |
| o 15 chu van an nhe | pass | block + flag |
| nhà 9 anh bình | pass | block + flag |

Không có thay đổi verdict nào khác trong projection. `filter-diff-host.mjs` chuẩn bị phép so thật trên host; JSON giữ rõ provenance, không gán projection thành lịch sử Git.

## F2: dành token cho ứng viên tự hại

`maySelfHarm` dùng cùng normalize/tokenizer, split/pair/leet-edge readings và vocabulary selfharm biên dịch lại theo `setLists`. Sàng lọc stem theo thứ tự, bỏ ràng buộc dấu/gap/allow/incitement để chỉ nhận dư; infix/star được xét bảo thủ mà không tạo regex wildcard. Chỉ ứng viên mới được lấy token và gọi analyzeChat/filter đầy đủ. Vẫn trả CHAT_REJECTED RATE và không broadcast.

Reviewer burst: hết bChat, `haha`, `chán quá`, `chào mọi người`, rồi `mình muốn tự tử` — trước timeout SUPPORT_LINE; sau có một SUPPORT_LINE và một selfharm alert, một full-filter/report call. Flood 1.000 tin thường: 0 full-filter call; flood 1.000 tự hại: 2 call tối đa. Cổng chống spam cũ đóng sau 501 drop; packet sau bị bỏ qua. Không đổi ngưỡng/cooldown để làm test xanh.

Coverage AST/corpus: 36 dòng support, 0 bỏ sót (`prescreen-coverage.json`). Coverage bổ sung tại return thật của analyzeChat trong safety_filter tests, gồm câu sinh bằng vòng lặp: **40 dòng support khác nhau / 323 lượt support, 0 bỏ sót** (`prescreen-runtime-coverage.json`). Lượt hook loại benchmark speed vì instrumentation thêm chi phí; full suite serial không hook vẫn chạy riêng. Test reload danh sách, infix/wildcard và giới hạn 140 code point đều đạt.

Lượt hook đầu dùng negative name-pattern nhưng Node vẫn chạy benchmark qua tên parent file, nên p99 có instrumentation trượt ở 1.830 ms. Giữ nguyên log tại `supplemental-first-run/`; chạy lại bằng `--test-skip-pattern=speed:` đạt 113/113. Không đổi mã sản phẩm hoặc ngưỡng benchmark.

## F3: SQL, số lượt DB và blocker consistency

Candidate dùng CTE MATERIALIZED khóa cùng hàng `accounts FOR UPDATE`, LATERAL aggregate đọc ban/sanction, trả status/age_band cùng kết quả. Một vòng final stage: 4→1 statement. Bỏ thêm `latestSanctionMs` đầu vốn luôn bị final result ghi đè; đây là round trip duy nhất bỏ thêm ngoài gộp final. Tổng SQL chờ trước attach: 12→8; SQL phát trước WELCOME có thêm hai trust write bất đồng bộ: 14→10. Không đổi db.js, poolMax, session/persist/sim, migrations hay vòng tuổi.

PGlite chứng minh các giá trị/refusal đã kiểm: missing/deleted/banned, u12, đổi band ổn định và tối đa 4 lượt, xóa trong budget await, ban vĩnh viễn/có hạn/hết hạn/thu hồi, mute/shadow/warn, DB failure và socket đóng. Test statement-count quan sát 4 statement/pass trên J2 (BEGIN/COMMIT tính cả), đúng 1/pass trên candidate; vòng band có thể gọi nhiều pass.

**Blocker:** transaction B INSERT timed ban, FK giữ KEY SHARE của accounts. Final SELECT lấy snapshot S0 rồi chờ FOR UPDATE. B COMMIT, account vẫn active; aggregate trong cùng SELECT vẫn dùng S0 nên có thể không thấy ban. J2 đọc sanctions bằng một SELECT mới/snapshot S1 sau lock, nên thấy ban. MATERIALIZED/LATERAL không làm mới snapshot. Lịch cụ thể lưu trong `f3-snapshot-race.md`.

`j2_hello_final_lock_pg.test.js` là regression host: quan sát lock wait thật qua pg_stat_activity, commit ban, đòi BANNED/no session. **BOX skip, chưa chạy.** Không tuyên bố F3 hoàn tất hoặc query tương đương dưới concurrency. Một routine phía DB có thể giữ snapshot sau lock trong một round trip; nó cần thay đổi hợp đồng triển khai/quyền ngoài phạm vi lượt này. Giữ transaction/read cũ là phương án an toàn khi chưa có thiết kế thay thế. Không lách bằng runtime DDL/migration/quyền CREATE hay gọi batch nhiều câu là một statement.

### Mô hình 100 HELLO / pool 8 / 100 ms mỗi query

| Mô hình 100 ms/query | CPU trước | p50 ms | p95 ms | max ms | SQL chờ / phát |
|---|---:|---:|---:|---:|---:|
| J2 trước 1 | 25.49% | 30865.40 | 49232.02 | 51270.31 | 12 / 14 |
| J2 trước 2 | 15.90% | 30737.79 | 49034.36 | 51069.90 | 12 / 14 |
| J2 trước 3 | 13.30% | 30771.19 | 49152.85 | 51200.34 | 12 / 14 |
| J2F sau 1 | 48.58% | 9780.45 | 10408.32 | 10464.61 | 8 / 10 |
| J2F sau 2 | 44.81% | 9856.41 | 10487.22 | 10556.87 | 8 / 10 |
| J2F sau 3 | 42.64% | 9832.51 | 10498.19 | 10526.38 | 8 / 10 |

Median p95: **49152.85 → 10487.22 ms**. Cột SQL chờ/phát phân biệt await admission và SQL đã submit trước WELCOME; query counter cuối đếm tại submission cho cả pg/PGlite. Raw JSON 100 client/run, CPU trước mỗi run, SQL và per-HELLO samples: `storm-{before,after}-{1,2,3}.json`; tổng hợp `storm-summary.json`. Các mẫu counter cũ giữ riêng ở `storm-counter-before-correction/`, không dùng kết luận cuối.

Cận lý thuyết với RTT 100 ms: một HELLO 12×100 = 1200 → 8×100 = 800 ms; 100 HELLO/pool 8 có work floor 15000 → 10000 ms, p95 work floor 95×statements×100/8 = 14250 → 9500 ms. Lịch fixed waves: p95 ceil(95/8)×statements×100 = 14400 → 9600 ms; max ceil(100/8)×statements×100 = 15600 → 10400 ms. Chưa tính DB/JS. **Mô hình này không thể p95 ≤ 1 s với pool 8.**

CPU trước ba lượt model sau là 42.64–48.58%; các lượt này không đáp ứng điều kiện host rảnh để duyệt hiệu năng pg. Số liệu là mô phỏng RTT trong BOX, dùng cùng số statement và cận lý thuyết; giữ rõ CPU trong từng JSON.

PGlite tuần tự hóa transaction và cả chờ RTT trong BEGIN/COMMIT, nên J2 cao hơn cận pool lý tưởng. Không suy mức giảm mô hình thành cải thiện pg thật. Bước sau: đo RTT/queue, đưa DB gần gateway, hoặc thiết kế batch/cache có invalidation nhất quán. Real PostgreSQL được chuyển cho Claude theo lane change; không có số pg mới trong BOX.

## Full suites và F4

Các lệnh sau đã chạy; runner dùng thêm TAP reporter và metadata command/time/PID. Baseline dùng đúng danh sách test J2 gốc và loader phủ nguồn read-only từ `40b170d`, không sửa checkout qua lại.

```sh
(cd server && npm test)
node --test --test-concurrency=1 server/test/safety_filter*.test.js
HPW_SERVER_DEPS=/work/repo/server node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

| Suite | Tests | Pass | Fail | Skip | Giây |
|---|---:|---:|---:|---:|---:|
| Server J2 nhập | 924 | 907 | 2 | 15 | 1752.44 |
| Server J2F | 1003 | 985 | 2 | 16 | 2207.25 |
| Root J2 nhập | 748 | 728 | 18 | 2 | 544.32 |
| Root J2F | 748 | 728 | 18 | 2 | 394.89 |
| Safety serial J2F | 114 | 114 | 0 | 0 | 6.82 |

Không có tên test lỗi mới so J2 nhập. Chi tiết và raw proof: `suite-server-comparison.json`, `suite-root-comparison.json`, `suite-safety-summary.json`.

| Lỗi còn lại | J2 nhập | J2F | Đối chiếu |
|---|---|---|---|
| `server/test/ops_netprobe.test.js:42:1` — /probe answers PING, closes on anything else, enforces the per-socket limits | `server-before.tap:3059` | `server-after.tap:3183` | cùng lỗi |
| `server/test/pre_c2b_ops.test.js:17:1` — VPS dry-run validates compose without building or starting any service | `server-before.tap:3292` | `server-after.tap:3416` | cùng lỗi |
| `tests/act_compact.test.mjs:49:1` — activities retain actual state counts and every authored coach key | `root-before.tap:22` | `root-after.tap:22` | cùng lỗi |
| `tests/audio_review.test.mjs:98:1` — Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | `root-before.tap:352` | `root-after.tap:352` | cùng lỗi |
| `tests/en_polish.test.mjs:25:1` — phone contact, call and quest labels have EN paths | `root-before.tap:1231` | `root-after.tap:1231` | cùng lỗi |
| `tests/ld_invite.test.mjs:29:1` — front door pictures and OG art match approved provenance | `root-before.tap:1739` | `root-after.tap:1739` | cùng lỗi |
| `tests/ld_invite.test.mjs:52:1` — invitation uses the site mode and preserves legal, age, identity and boot hooks | `root-before.tap:1759` | `root-after.tap:1759` | cùng lỗi |
| `tests/ld_invite.test.mjs:65:1` — first page code transfer delta stays under 10 KiB and art references have provenance | `root-before.tap:1970` | `root-after.tap:1970` | cùng lỗi |
| `tests/ld_queue_frontage.test.mjs:9:1` — mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | `root-before.tap:2190` | `root-after.tap:2190` | cùng lỗi |
| `tests/ld_queue_server.test.mjs:7:1` — disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | `root-before.tap:2213` | `root-after.tap:2213` | cùng lỗi |
| `tests/nightfix.test.mjs:57:3` — generated facade contracts at TIER 0 | `root-before.tap:2745` | `root-after.tap:2745` | cùng lỗi |
| `tests/nightfix.test.mjs:57:3` — generated facade contracts at TIER 1 | `root-before.tap:2781` | `root-after.tap:2781` | cùng lỗi |
| `tests/nightfix.test.mjs:57:3` — generated facade contracts at TIER 2 | `root-before.tap:2817` | `root-after.tap:2817` | cùng lỗi |
| `tests/nightfix.test.mjs:57:3` — generated facade contracts at TIER 3 | `root-before.tap:2853` | `root-after.tap:2853` | cùng lỗi |
| `tests/npc_talk_runtime.test.mjs:21:1` — dialogue adds a social line, keeps original story lines, language and completion action | `root-before.tap:3075` | `root-after.tap:3075` | cùng lỗi |
| `tests/preship_fixset.test.mjs:117:1` — rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | `root-before.tap:3662` | `root-after.tap:3662` | cùng lỗi |
| `tests/preship_fixset.test.mjs:133:43` — rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | `root-before.tap:3682` | `root-after.tap:3682` | cùng lỗi |
| `tests/preship_fixset.test.mjs:133:43` — rollback executes recovery in order when cleanup fails (all production calls stubbed) | `root-before.tap:3709` | `root-after.tap:3709` | cùng lỗi |
| `tests/tour_overlay_policy.test.mjs:5:1` — save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | `root-before.tap:4196` | `root-after.tap:4196` | cùng lỗi |
| `tests/wave7_atlas.test.mjs:1:1` — tests/wave7_atlas.test.mjs | `root-before.tap:4791` | `root-after.tap:4791` | cùng lỗi |

Hai lỗi server: `/probe` còn một socket open thay vì 0 ở assertion close timing; VPS dry-run exit 126 vì `/tmp` mounted noexec, không chạy được fake docker shim. Test VPS giữ nguyên mã, chỉ đổi TMPDIR sang evidence có exec: 1/1 pass (`vps-dry-run-exec-tmp.tap`, `vps-dry-run-environment.json`). Không sửa test ngoài phạm vi hoặc mount hệ thống.

Root suite còn gặp lỗi lịch sử Git/asset vắng mặt, contract/mock có sẵn và đường dẫn Chrome Windows. Các test boot PGlite dưới DOM preload có thể báo TypeError rồi giữ process sống: watchdog chỉ dừng đúng child đã báo lỗi sau ít nhất 120 s không có TAP mới; không bỏ qua test chưa lỗi. Mọi PID/thời điểm/lý do ở `root-failure-watchdog.jsonl`, các test bị dừng vẫn tính FAIL. Đây là lượt có can thiệp vào process bị treo, không tuyên bố kết thúc tự nhiên. Probe độc lập: PGlite bình thường đạt, có DOM preload trượt, bỏ mock DOM trong riêng probe lại đạt (`pglite-dom-probe-summary.json`, raw JSON gzip); không sửa preload hoặc tests để làm suite xanh.

Mỗi lỗi cuối có proof trên **J2 nhập**, chưa có proof trực tiếp trên **3df64070** vì history/raw logs đó vắng mặt. JSON ghi available=false; không lấy list lỗi J2 nhập làm chứng nhận historical-base. `compare-suites.py` đọc UTF-8/UTF-16 BOM và UTF-16 không BOM; `suite-encoding-check.json` xác nhận parser cho cùng failure tiếng Việt. Các log mới đều UTF-8.

Thu dọn đã xác nhận trong `cleanup.json`: không còn listener ở 18000–18019, worker kiểm thử/model hoặc Chromium của lượt; semaphore GPU đã nhả. Không có PostgreSQL/container nào được khởi tạo trong BOX.

## Host checks for Claude

1. Đọc spec J2.md và review/raw logs gốc, xác nhận yêu cầu không thiếu ngoài phần task đã chép vào BOX.
2. Chạy `node filter-diff-host.mjs <checkout-cuối> <results> 3df64070 0649333a` với script/helper trong evidence; phải chỉ có những địa chỉ chủ đích đổi. Đối chứng từng lỗi full suite trực tiếp trên 3df64070 hoặc dùng raw proof J2 có cùng lỗi.
3. **Giải quyết F3 lock/snapshot trước khi nhập candidate.** Chạy regression `j2_hello_final_lock_pg.test.js` với TEST_DB_URL trỏ duy nhất fixture local fixj2/hp_test, cổng 18000–18019; test hiện tại được kỳ vọng phơi bày blocker, không phải một chứng nhận xanh còn chờ đo.
4. Khi đã có thiết kế giữ consistency: 3 lượt PostgreSQL 17 trước/sau, 100 HELLO/pool 8, host rảnh; lưu CPU/p50/p95/max/SQL mỗi HELLO. Harness `node tools/qa/j2_hello_storm.mjs --driver pg --port 18001 --clients 100 --pool 8 --out <json>` từ chối CPU > 25%; đợi job nặng xong và chạy lại. Mục tiêu median p95 ≤ 1 s hoặc lý do có số đo. Không đổi poolMax. Dọn compose/cổng của đúng lượt.
5. Sao chép hai bản báo cáo ngoài repo sang `C:/Users/Admin/hp-world-work/jobs-out/J2F/J2F_REPORT.md` và `C:/Users/Admin/hp-world-work/jobs-out/J2/J2_REPORT.md`. Trong BOX không tạo đường dẫn Windows giả. Bằng chứng chỉ mở bằng công cụ box_codex theo AGENTS.

STATUS: NO-GO: F3 single SELECT có thể bỏ sót ban khi chờ khóa; thiếu đối chứng lịch sử 3df64070.
