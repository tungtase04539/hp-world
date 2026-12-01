# NX100 / NXXc — cảnh báo shop vào hộp thư hiện có

Dispatch root bất biến: `e9672b243aae5ef8262b73311f0d2085903612b7` (`base`). Snapshot nguồn đầu vào: noibo `ad37da55eb9216e1214e1d3bed643e2f106bee81`, kiểm ngày 11/11/2026. Đối chiếu 10 dòng nguồn trong `SOURCE_MANIFEST.json`: 10/10 SHA-256 khớp dispatch. Bắt đầu lúc `2026-11-11T11:47:15Z`; feature cutoff 13:47:15Z, hard stop 14:47:15Z.

Code commit lúc 12:03:34Z; hash mã/test không đổi kể từ đó (`feature_freeze.json`). `c1aefa7137e51119b0ea2a816ec3330da2f8dd4d` — `NX100: gửi cảnh báo ngày 7 và 12 vào hộp thư`. Môi trường: Node `v24.21.0`, PGlite `0.5.10`, HTTP transport `ws`, cổng game/admin 0; dùng dependencies đã có, không cài thêm.

Bằng chứng: `/work/evidence/nxxc/`. Đọc primer trước; đọc `source-facts.md`, `owner-excerpts.md`, `CLAUDE.md` và các phần KNOWLEDGE liên quan, gồm §8e. Manifest đầu vào đạt, exit 0 (`manifest.txt`). Hash đầu vào và nguồn lưu tại `input_hashes.json`, `source_hashes_base.json`.

## Thay đổi

Reclaim gọi `writeShopInactivityNotice(q,notice,context)` ngay trước `shop.save`, dùng nguyên `q` của `shop.locked`. Campaign, receipt, marker, thu hồi/hoàn trả và tiến độ quét cùng giao dịch. Bỏ đúng thông báo `v2.till.filled` số tiền 0; nhánh thu nhập thật giữ nguyên.

UUID v8 tất định lấy 128 bit từ SHA-256 của `nx100:<accountId>:<lotId>:<key>`, giữ version/variant UUID. Bao gồm lot vì reducer key không có lot. `ON CONFLICT (id) DO NOTHING` và PK receipt bảo vệ retry. Chỉ xử lý `after.mail.slice(before.mail.length)`, không backfill marker cũ.

Campaign có state `sent`, attachment `[]`, audience chỉ một tài khoản, actor `system:shop4_reclaim`; `sent_at=now()` từ DB. Receipt dùng SELECT tài khoản active đúng hợp đồng. Nội dung VI/EN tự viết, nhãn chung Mặt tiền/Sạp chợ; giải thích mốc 7/12 ngày thật, thu hồi theo rules, hoàn tiền mua mặt tiền đã ghi nhận, không hoàn tiền mua đối với chỗ thuê, trả đồ/nguyên liệu về kho và tiền két về ví. Không thêm tiền/vật phẩm hay chính sách kinh tế.

Hạn thư là nửa đêm VN của ngày bắt đầu episode trong key cộng `rules.reclaimDays`, có phân biệt `open:` và `played:`. Không dùng ngày quét để gia hạn. Không đổi clock DB, route, schema, timer, mailbox limit hay claim.

## RED trước production edits

```sh
timeout 600s node --test --test-concurrency=1 server/test/nx100_shop_notices.test.js > /work/evidence/nxxc/base_fail.txt 2>&1
```

Exit **1**, 1 test / 0 pass / 1 fail / 0 skip. Assertion hành vi ở HTTP GET thật: expected **2**, actual **0**. Reducer đã có `[7,12]`; không có lỗi import/fixture. Dùng `bootTestServer`, `getJson`, guest/auth thật và DB của fixture G8; dừng server trước khi đóng DB. Shop clock được đặt `Date.now()` trước claim/open, giữ start rồi tiến +7d/+12d. Inbox/claim vẫn dùng `now()` thật của DB.

GREEN ban đầu: `initial_green.txt`, exit 0, 1/1 pass. GREEN đầy đủ:

```sh
timeout 600s node --test --test-concurrency=1 server/test/nx100_*.test.js > /work/evidence/nxxc/regression.txt 2>&1
```

Exit **0**, **15/15 pass**, 0 fail/cancel/skip/TODO; 339899 ms, không test bị bỏ hoặc nới assertion. `regression.exit` lưu mã thoát. Hai snapshot kinh tế thô before/warnings/settled có trong các dòng `NX100_ECONOMY` và `economy_snapshots.json.gz`. So sánh warnings với before bằng deep equality; hoàn trả ngày 14 kiểm riêng đúng entitlement hiện hữu.

Lượt bao phủ đầu `regression_attempt1.txt`: exit 1, 13/15 pass, không skip. Hai lỗi fixture được giữ nguyên bằng chứng: ca disk restart chưa bật registry v2 nên ledger từ chối debit mua mặt tiền (`bad_amount`); ca thu nhập lấy Date.now() rơi ngoài giờ mở bán mặc định nên chưa có till event. Sửa setup test bằng registry lifecycle như fixture G8 và lệnh hours thật bao phủ giờ game đang chạy. Giữ toàn bộ assertion hành vi/kinh tế; không sửa ledger, rules hay đồng hồ DB.

## Ma trận kiểm

| Hạng mục | Kiểm thử / bằng chứng | Kết quả |
|---|---|---|
| A1 + A4: consumer thật, 0/3/7/12/14, hai thư riêng, foreign/auth/claim | `real reclaim delivers...authenticated holder inbox` | PASS |
| A2/A3: schema, sent_at DB, audience 1 account, VI/EN, attachment rỗng, ví/ledger/kho | Test HTTP chính; `NX100_ECONOMY` | PASS |
| A4: hai chủ/ba lot, cùng reducer key, quét lặp/đồng thời | `identity includes owner and lot` — 3 campaign ngày 7, 6 ngày 12 | PASS |
| A2/A4: restart, ON CONFLICT, claim serial 1/2/3, đổi chủ/quay lại chủ cũ | `notices survive a disk DB restart` — đóng/mở DB trên đĩa + registry lifecycle | PASS |
| A3/A4: episode played mới, cùng holder/serial, hạn thư riêng | `a new played-day episode changes identity and expiry` | PASS |
| A3/A4: N3 có/không, chơi mỗi ngày nhưng không mở bán | Hai test `N3=true/false` | PASS |
| A3: ngày open khác ngày acquired/played/sweep, nửa đêm UTC+7 | `N3 expiry follows the dated open episode` — UTC hour 17 | PASS |
| A2/A4: bỏ quét tới ngày 12, hai marker đúng một lần; thuê 0 refund, cart, queue, till thật | `skipped sweeps emit both due markers once` | PASS |
| A3/A4: episode quá khứ riêng, thư 7 và thư 12 trễ tại ngày 15 đều hết hạn | `past and delayed episodes...actual HTTP inbox and claim` | PASS |
| A2/A4: lỗi giữa campaign/receipt | `rollback at receipt` — nhìn thấy campaign 1/receipt 0, rollback khớp toàn DB, retry đạt | PASS |
| A2/A4: lỗi sau save | `rollback at save` — campaign/receipt/notice đều 2 trước rollback, retry đạt | PASS |
| A2/A4: lỗi sau flush, trước progress | `rollback at progress` — rollback cả till settlement/storage/offer/progress, retry đạt | PASS |
| A3/A4: inactive không receipt, inactive/foreign inbox+claim bị chặn, reactivation không backfill | `active-account receipt rule rejects an inactive recipient` | PASS |
| A3: inbox limit 100, attachment rỗng vẫn claim được, không grant | `registered mailbox retains its 100-message limit` — fixture 102 thư bằng writer thật trong q có khóa | PASS |
| A2: không backfill marker legacy | `previously processed legacy markers are not backfilled` — ngày 12 chỉ gửi marker mới | PASS |

## Gate bàn giao

Sau code commit đã chạy đúng chuỗi:

```sh
E=/work/evidence/nxxc
IN=/work/attach/NXXc-in
BASE=$(git rev-list --max-parents=0 HEAD)
timeout 120s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$E/selection.json"
timeout 60s node "$IN/audit.mjs" selection "$E/selection.json"
timeout 1800s node /work/attach/primer/test_select.mjs --base "$BASE" --run --no-cache > "$E/selected.txt" 2>&1
timeout 60s node "$IN/audit.mjs" contracts "$BASE"
timeout 60s node "$IN/audit.mjs" scope "$BASE"
timeout 60s node "$IN/audit.mjs" brands "$BASE"
```

Selection JSON và audit đều exit **0**, `SELECTION PASS selected=241 full=false` (`selection.json`, `selection_audit.txt`). Không chạy full suite. Lượt bắt buộc `timeout 1800s ... --run --no-cache` exit **124**, ngắt lúc `server/test/channels.test.js` đang chạy; không có dòng tổng `TEST_SELECT pass=...` từ lượt này và không coi timeout là xanh (`selected.txt`, `selected.exit`, `selection_interrupted_summary.txt`). Dòng literal có thật:

```text
TEST_SELECT_INFO base=e9672b243aae5ef8262b73311f0d2085903612b7 changed=4 selected=241/1326 full=no graph_ms=15088 parsed=4167 reparsed=4167
```

Bốn nhóm đầu hoàn tất: root/net 45 pass/0 fail/1 skip; v2 296/0/1; pages 46/0/4; other 118/0/6. Tổng 505 pass/0 fail/12 skip hiện hữu; chi tiết `completed_groups.json`. Nhóm server có 17 file hoàn tất chưa báo lỗi trước file ngắt. `selection_progress.jsonl` ghi PID/file và thời gian chuyển file.

Để tránh chạy lại các nhóm đã qua, `run_remaining.mjs` ngoài repo nạp đúng `runTests`/`loadSerial` từ selector gốc, kiểm `full=false` và mã timeout 124, lấy danh sách từ `selection.json`, tiếp tục từ file bị ngắt. Lệnh có deadline riêng:

```sh
timeout 4200s node /work/evidence/nxxc/run_remaining.mjs > /work/evidence/nxxc/selected_remaining.txt 2>&1
```

Literal mở đầu: `NX100_RESUME {"pid":10380,"interrupted":"server/test/channels.test.js","completedFiles":75,"remainingFiles":166,"full":false}`. Không thêm test ngoài selection; file ngắt được chạy lại vì chưa có kết quả toàn file. Lượt kiểm tiếp exit **124** lúc 13:46:51Z, ngắt ở `server/test/nx49_shop_occupancy.test.js`. Đã hoàn tất thêm 107 file, tổng 182/241; còn 59 file tính cả file bị ngắt. `selected_remaining.exit`, `remaining_progress.jsonl` và `remaining2_selection.json` ghi phạm vi tiếp tục. Cả 15 ca NX100 đạt lại trong lượt này, không skip.

Có năm ca lỗi tại `nx102_route_census.test.js` trong lượt kiểm tiếp (không kết luận toàn lượt xanh). Đối chứng riêng đúng tệp trên dispatch BASE, cùng dependencies cài sẵn, fixture/nguồn/manifest-lock khớp SHA-256 và digest môi trường khớp (`nx102_inputs.json`, `nx102_comparison.json`):

```sh
timeout 600s node /work/evidence/nxxc/run_nx102.mjs /work/nxxc-base > /work/evidence/nxxc/nx102_base.txt 2>&1
timeout 600s node /work/evidence/nxxc/run_nx102.mjs /work/repo > /work/evidence/nxxc/nx102_candidate.txt 2>&1
```

Runner dùng chính `runTests`/`loadSerial` của selector, cùng cờ/nhóm/cwd. BASE exit **1**, 8 đạt, 1 fail và 1 cancelled (selector tính 2 lỗi): `production discovery...` timeout 90000ms và `strict-empty...` assertion `false !== true`. Literal BASE: `TEST_SELECT pass=8 fail=2 files=1 ms=313404`. Ứng viên exit **1**, 7 đạt, 1 fail và 2 cancelled; literal `TEST_SELECT pass=7 fail=3 files=1 ms=335352`. Không có hai PGlite test runner đồng thời. Worktree đối chứng đã gỡ sạch; không sửa lỗi/fixture NX102 ngoài phạm vi.

| Ca NX102 | Lượt chọn dài | BASE riêng | Ứng viên riêng | Phân loại |
|---|---|---|---|---|
| production discovery | timeout 90000ms | timeout 90000ms | timeout 90000ms | Tái hiện ở BASE |
| strict-empty | fail | `false !== true` tại dòng 151 | cùng assertion/dòng | Tái hiện ở BASE |
| failed matched adult control | timeout 90000ms | PASS 70389ms | PASS 71533ms | Không tái hiện trong cặp riêng; không coi lượt đầu đã xanh |
| setup failure cleanup | fail | PASS 8471ms | PASS 8639ms | Không tái hiện trong cặp riêng; chưa quy nguyên nhân |
| injected auth gaps... | fail | PASS 80777ms | timeout 90000ms | **Gap chưa giải quyết**: timeout chỉ có ở ứng viên trong cặp đối chứng |

Hai lỗi đầu là lỗi có trên BASE. Không đánh đồng timeout thứ ba với lỗi nền: nguồn và inputs khớp, nhưng ca BASE đạt trước ngưỡng 90 giây còn ứng viên vượt ngưỡng. Không đủ bằng chứng để quy cho tính năng hoặc môi trường. Bởi vậy giữ PARTIAL, không nới timeout/assertion hay sửa đường dẫn ngoài WRITE_SET.

Phần 59 file còn thiếu chạy bằng `run_remaining2.mjs`, vẫn nạp runner/serial của selector và kiểm union đúng 241 file gốc; không thêm test ngoài selection. Timeout thực tế 2073 giây (`remaining2_timeout_seconds.txt`), deadline 14:39Z. Lượt hoàn tất lúc 14:37:46Z, exit **1**; literal:

```text
TEST_SELECT pass=453 fail=2 files=59 ms=1999344 skip=9
```

`selection_coverage.json` chứng minh **241/241 file đã hoàn tất**, ba phần 75 + 107 + 59, không còn file chưa kiểm; không tạo dòng TEST_SELECT tổng giả cho các nhóm bị ngắt. Các skip hiện hữu được báo riêng, không tính là đạt; 15 ca NX100 không skip/TODO/cancel và đã đạt cả lượt regression lẫn lượt selection. Các test services, shop4, shop boot và ba ca reclaim G8 hiện hữu đều đạt.

Hai lỗi ở phần cuối đang đối chứng đúng dispatch BASE bằng cùng runner/flags/dependencies, nguồn test khớp SHA-256 (`tail_failure_inputs.json`):

```sh
timeout 180s node /work/evidence/nxxc/run_failed_files.mjs /work/nxxc-base server/test/nx90_claim_relationship.test.js server/test/world_v2_http.test.js > /work/evidence/nxxc/tail_failures_base.txt 2>&1
```

NX90: retry cùng claim ở dòng 114 trả HTTP 403/not_eligible, expected phản hồi 200 giống lần đầu. G15b REAL HTTP/V2: `world_v2_http.test.js:118` nhận 2, expected 1. BASE exit **1**, 8 pass/2 fail, cùng hai tên ca và cùng assertion: NX90 HTTP 403/not_eligible so với expected 200; G15b actual 2/expected 1 tại dòng 118. Literal `TEST_SELECT pass=8 fail=2 files=2 ms=168767`. Hai lỗi cuối đã tái hiện trên đúng BASE (`tail_failures_base.txt`, `tail_failures_base.exit`). `base_followups.sh` đã gỡ worktree. Lần BASE NX102 bổ sung không chạy vì không còn đủ thời gian theo kế hoạch cố định (`nx102_base_repeat_not_run.txt`); giữ nguyên gap, không đổi test/timeout/pattern.


Contracts exit **0**, 11 REQUIRES trên BASE + 3 Provides trên file cuối (`contracts.txt`). Ba đầu ra đã khớp:

```text
server/src/game/v2/notices.js :: export async function writeShopInactivityNotice\b
server/src/game/shop4_reclaim.js :: writeShopInactivityNotice
server/src/game/shop4_reclaim.js :: export function createShop4Reclaim\b
```
 REQUIRES_LOG được audit ghi `DISPATCH_LOG_GATE ^NOIBO_MERGED G8c(?:c|F|U|B)*\\s`, do depsd/dispatcher kiểm; không suy bằng chứng lịch sử độc lập từ Git root đã làm phẳng của hộp.

Scope exit **0**, 4 file, outside `[]` (`scope.txt`). Dòng git `fatal: path ... not in BASE` là phép thử âm xác nhận test mới chưa tồn tại ở BASE; audit bắt và kết thúc `SCOPE PASS`. Brands exit **0**, `hits:[]` trên cả 4 file (`brands.txt`). Bản cuối được rà tại `scope_final.txt`, `brands_final.txt`; diff whitespace tại `diff_check.txt`. Self review cuối: `/work/evidence/nxxc/self_review.md`.

Tìm các tham chiếu `v2.till.filled` trong test hiện hữu bằng `timeout 30s rg -n -C 2 'v2\.till\.filled' server/test tests --glob '!nx100_*.test.js'`: không có assertion buộc reclaim phát số tiền 0. `zero_event_references.txt` giữ ngữ cảnh; các assertion thu nhập hiện hữu dùng số tiền dương và test bus kiểm schema/định tuyến, không gắn marker cảnh báo.

WRITE_SET chỉ gồm `server/src/game/shop4_reclaim.js`, `server/src/game/v2/notices.js`, test mới `server/test/nx100_*.test.js`, `docs/NX100_REPORT.md`. Các file nền, fixture hiện hữu, migrations, rules và KNOWLEDGE chỉ đọc.

Kiểm bàn giao sau commit: `timeout 120s node /work/attach/primer/accept_check.mjs --tag NXXc --spec /in/task.md --report docs/NX100_REPORT.md --no-tests --out /work/evidence/nxxc/accept.json`. `--no-tests` tránh chạy lại 241 tệp đã hoàn tất; kết quả checker là kiểm bàn giao, không đổi PARTIAL thành xanh. Mã/test giữ nguyên từ code commit; không có feature edits sau cutoff.

## Giới hạn và bài học append-ready

- PGlite chứng minh trạng thái và rollback, không chứng minh tải/khóa đồng thời nhiều kết nối PostgreSQL production.
- Không đổi world/render/asset; không cần diag, Chromium hoặc GPU, không kết luận hiệu năng hay visual parity.
- Shop clock test và clock DB là hai miền khác nhau: neo episode còn hiệu lực bằng Date.now() trước claim; test hết hạn dùng episode quá khứ riêng.
- Notice key của reducer không chứa lot; identity mailbox cần cả account, lot, key. Expiry lấy ngày episode trong key, không lấy ngày sweep hoặc marker.
- Khi thêm consumer lưu trữ, dùng q của giao dịch đang giữ khóa; lỗi sau campaign/receipt phải rollback cả marker và reclaim progress, rồi retry cùng ngày được.
- Giữ `v2.till.filled` cho thu nhập dương; cảnh báo dùng hộp thư hiện có. Không backfill marker đã xử lý.

STATUS: PARTIAL — NX100 đạt 15/15, đã kiểm 241/241 tệp; còn timeout 90000ms tại ca NX102 injected auth gaps chỉ xuất hiện ở ứng viên trong cặp đối chứng (BASE đạt 80777ms). Không đủ bằng chứng quy lỗi cho tính năng hoặc môi trường; không sửa tệp ngoài WRITE_SET.
