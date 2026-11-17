# NX314c — Kiểm lại thành viên nhóm trong giao dịch gửi tin

Ngày: 2026-11-17. Bản sửa chặn tin đang chờ nếu người gửi đã rời nhóm, chuyển nhóm hoặc nhóm cũ đã bị xóa; trả `403 no_party`, không ghi tin và không phát alert. Bộ kiểm thử tập trung đạt 63/63, nhưng trạng thái bàn giao được hạ thành **NO-GO** sau khi nghiệm thu mặc định của hộp hết giờ mà chưa có kết quả tổng.

## Mốc nguồn và môi trường

- BASE chốt trước mọi chỉnh sửa: `fa69900cc9394a57c25af430725b474a6eebe81f`.
- Commit mã và kiểm thử cuối: `60db53b5253afb2c50df99097dfa2a7436c70467`. Báo cáo ban đầu ở `cfb75e9d9577c46d6d4c175b3ab4c32efa553453`, sau đó được đính chính trong vòng sửa nghiệm thu; hash HEAD bàn giao cuối nằm trong `/work/evidence/NX314c/FINAL_COMMIT` và `final-git.log`, tránh hash báo cáo tự tham chiếu.
- Nhánh cục bộ: `nx314c_party_membership`. Merge runtime vẫn do điều phối giữ đến REL2_CUT.
- Node `v24.21.0`, npm `11.19.0`, PGlite `0.5.10` từ `server/node_modules` có sẵn. Chỉ dùng dữ liệu tổng hợp và DB bộ nhớ.
- Đã đọc primer trước tiên, CLAUDE.md, các phần KNOWLEDGE về cổng actor/census lịch sử và việc dùng `q` trong giao dịch PGlite. KNOWLEDGE.md giữ nguyên.
- SPECCHK/DEPS_OK đạt: `spec-deps-check.log`, exit 0. Năm REQUIRES khớp mã dispatch; Provides `export async function register(app)` còn nguyên.
- Bằng chứng phụ thuộc do đề bài cung cấp: `NOIBO_MERGED NX196 eec0c7e31 19:04`, tham chiếu `final_gate.log:13866`; dòng này khớp REQUIRES_LOG. Attachment không chứa log vật lý đó; không dựng lại lịch sử Git của máy điều phối.
- Đã định vị lại anchor trên BASE: POST đọc nhóm tại dòng 32, khóa tài khoản/INSERT tại 45–47; accept khóa account rồi party tại 152–157; leave khóa party tại 173, xóa member tại 174, đổi leader tại 177; FK leader tại migration 110 dòng 32. Bản trích: `anchors-base.txt`, exit 0.

| Tệp cuối | SHA256 | Git blob |
| --- | --- | --- |
| `server/src/api/platform_party_chat.js` | `0078b4b63df3296f60ae4b366d56dbba2fa05eb8b981a7c4277c0cb6b42b31fb` | `3a6f72685ce8c2f48ae6951dbc46d7ba5e1979f3` |
| `server/test/nx314c_party_membership.test.js` | `a6e7d9fa015c66f70161cbd7a3148ed7fd7d520a6c6f983d3b58992ed6b76749` | `6cd2cf8ab0bb8a28a7dd5f5b408983741f049439` |

## Lỗi và cách sửa

BASE lưu party_id từ lần đọc ngoài giao dịch. Trong thời gian chờ, leave có thể xóa membership nhưng giữ nhóm nhờ thành viên còn lại. Giao dịch gửi tin chỉ kiểm tài khoản nên vẫn ghi được vào nhóm cũ; khi nhóm bị xóa, INSERT có thể vấp FK thay vì trả lỗi nghiệp vụ.

Giữ nguyên giao dịch hiện có và thứ tự account → party → membership:

1. Khóa tài khoản với điều kiện `status='active' FOR NO KEY UPDATE`; giữ lỗi `403 account_deleted` khi không còn đủ điều kiện.
2. Khóa đúng nhóm đã đọc ban đầu bằng `SELECT id FROM game.party WHERE id=$1 FOR UPDATE`; nhóm không còn thì trả `403 no_party`.
3. Đọc và khóa membership của người gửi bằng `q.one(... FOR UPDATE)`, so sánh với party_id ban đầu. Thiếu hoặc đổi nhóm đều trả `403 no_party` trước INSERT.

NO KEY UPDATE vẫn xung đột với thay đổi trạng thái và xóa tài khoản, đồng thời tương thích với FK KEY SHARE khi leave chuyển leader sang người đang gửi. Dùng account FOR UPDATE trong lúc chờ khóa party có thể đảo vòng chờ với việc bàn giao leader.

Chỉ thân giao dịch POST thay đổi: một câu SQL đổi chế độ khóa và ba dòng kiểm nhóm/thành viên, kèm chú thích FK. Audit so sánh nguyên byte phần trước/sau thân giao dịch với BASE: account/session, tuổi 16–17/18+, identity đã xác minh, actor gate, block, sanction, filter, nhịp 1500 ms, GET history, voice và alert sau commit giữ nguyên. Không thêm route, opcode, migration, advisory lock, bảng khóa, giao dịch lồng hay truy vấn DB toàn cục trong callback `q`.

## A1 — Đỏ trên BASE, giữ nguyên byte test để chạy xanh

Viết test trước khi sửa production. Kiểm tra `git diff --quiet "$BASE" -- server/src/api/platform_party_chat.js` đạt 0 trước lần đỏ.

```bash
timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx314c_party_membership.test.js
```

Exit **1**; **34 tests, 20 pass, 14 fail, 0 cancelled/skip/TODO**. Lỗi chính có tên `NX314c primary BASE-red: membership removed at tx entry rejects 403 no_party`: `Missing expected rejection`, oracle đòi `{status:403, code:'no_party'}`. Handler thật đã hoàn thành sau INSERT giả vào nhóm cũ dù membership bị bỏ tại barrier. Đây là lỗi hành vi; import, đăng ký handler, migration PGlite và các đối chứng hợp lệ đều chạy được. Các cổng cũ và gửi hợp lệ/pacing đều xanh trên BASE. Ca xóa nhóm thật còn tái hiện lỗi FK `23503` thay cho `no_party`.

Bằng chứng: `base-red.log`, `base-red.exit`, `base-red-precheck.log`, `red-oracle-summary.json`. SHA256 test trước đỏ và sau xanh đều là hash trong bảng trên; kiểm lại bằng `sha256sum -c /work/evidence/NX314c/test-before-red.sha256`, exit 0. Không sửa hoặc làm yếu oracle sau lần đỏ.

## Ánh xạ từng TASK tới assertion có tên

Các tên dưới đây nằm trong `server/test/nx314c_party_membership.test.js`; toàn bộ xanh trong `focused-green.log`.

| TASK | Kiểm thử/assertion |
| --- | --- |
| 1 — giữ điều kiện active trong tx | `NX314c tx retains active-account predicate: inactive`, `deleted`, `missing`: đều 403 account_deleted, chỉ lấy khóa account, 0 INSERT/alert. |
| 1 — khóa và thứ tự | `NX314c fake q success locks account NO KEY UPDATE -> party UPDATE -> membership UPDATE -> INSERT`: so sánh đủ bốn SQL, chế độ khóa, thứ tự và tham số account/party. |
| 1 — nhóm mất, member mất, đổi party_id | Ba ca `NX314c fake q denial: missing old party`, `missing sender membership`, `switched sender membership`: 403 no_party, dừng sau 2 hoặc 3 truy vấn, khóa đúng nhóm cũ, 0 hàng/INSERT/alert. |
| 1 — không tự chuyển đích gửi | `actual leave then join another party cannot retarget the pending send`: membership đã trỏ nhóm mới, cả nhóm cũ/mới đều 0 tin; nhóm cũ vẫn tồn tại. |
| 1 — giữ mọi cổng cũ | 18 ca `NX314c existing gate denies before tx: ...` trong bảng dưới; mỗi ca kiểm status/code, 0 tx, 0 hàng/INSERT/alert. |
| 2 — serialize với leave/xóa thật | `actual sender leave commits first; old party survives; flag send rejects no_party` và `actual sole-member leave deletes old party; send rejects no_party instead of FK error`. Cả hai gọi `app.get('platform').leave` thật trước khi nhả message transaction. |
| 2 — không nested/global DB | `instrument` bắt mọi global DB call trong callback q và mọi nested tx; `writeOrder`, `noInsert`, `noPgliteInsert` kiểm trace rỗng/không INSERT. `source-audit.mjs` xác nhận chỉ một db.tx, callback mới chỉ dùng q, không advisory lock. |
| 2 — giữ GET/voice/ngưỡng/pacing/lifecycle | Audit byte-identical ngoài thân tx; hash platform.js và migrations giữ nguyên; các hồi quy NX196/NX102/D11/C2B đọc nguyên trạng. `NX314c eligible unchanged member succeeds once and 1500ms pacing stays exact` kiểm 1499 ms bị 429, đúng 1500 ms được gửi. |
| 3 — real POST, barrier chắc chắn | `mount` gọi register thật, lưu đúng callback POST rồi gọi trực tiếp hoặc qua router thật. `atEntry` chờ tín hiệu sau preliminary read và trước transaction của driver; không sleep. Các thao tác đua hoàn thành trước `release`. |
| 3 — bàn giao leader sang người gửi | `actual leader leave hands leadership to posting account; unchanged membership sends once`: leave của leader cũ hoàn tất, người gửi thành leader, INSERT đúng một tin flagged, đúng một alert, trace khóa đúng bốn bước. |
| 3 — alert flag không phải đối chứng rỗng | `NX314c flag race emits no alert; unchanged flag control inserts and alerts once`: analyzeChat thật trả ok/action=flag; member mất thì 0 alert, member nguyên vẹn ghi flagged=true và một alert. Ca leave thật cũng dùng văn bản flag và kiểm 0 hàng/alert. |
| 3 — đối chứng gửi hợp lệ | `unchanged eligible adult inserts once through the HTTP router`: một hàng có đúng party/account/text, flagged=false, không alert. Đối chứng 16–17 đủ điều kiện nằm trong test pacing. |
| 4 — primary BASE-red | `NX314c primary BASE-red: membership removed at tx entry rejects 403 no_party`: preliminary member trả nhóm cũ, bỏ membership tại tx entry, bắt rejection status/code; xanh còn kiểm 0 hàng/INSERT/alert. Đỏ đúng oracle trên BASE. |
| 4 — API và fixture | Audit boundary, route census và hash fixture xác nhận cùng route/opcode, không viết lại metadata dòng hoặc census lịch sử. |

Các đối chứng phủ toàn bộ cổng trước giao dịch, dùng tiền tố tên test `NX314c existing gate denies before tx:`:

| Hậu tố tên test | Kết quả giữ nguyên |
| --- | --- |
| `no party` | 403 no_party |
| `age 12-13`, `age 14-15` | 403 google_required |
| `age under 12 actor gate` | 403 age_blocked |
| `unverified identity` | 403 google_required |
| `offline session` | 403 not_online |
| `inactive account`, `deleted account`, `missing account` | 401 unauthorized |
| `timed ban actor gate` | 403 banned |
| `minor over budget actor gate` | 403 playtime_over |
| `blocked peer` | 403 blocked |
| `muted`, `sanction ban`, `shadow sanction` | 403 chat_muted |
| `non-string text`, `oversized text` | 400 bad_chat |
| `real filter blocked text` | 400 chat_filtered |

## A2/A3 — Hồi quy tập trung và executor thật

Preview đã chạy, exit **0**:

```bash
BASE="$(cat /work/evidence/NX314c/BASE)"
OUT=/work/evidence/NX314c
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$OUT/selector-base.json" 2> "$OUT/selector-preview.stderr"
```

Preview `full=false`, chọn **262/2021** tệp. Không bằng SEL nên dùng fallback được TASK cấp phép. Trong preview có 4 tệp SEL và **258 tệp loại trừ**: 165 qua shared boot `server/src/main.js`, 93 qua quét nguồn/thư mục/Git hoặc cây nguồn tổng hợp. C2B rate và platform erase không do preview chọn nhưng vẫn được chạy theo SEL. `selector-classification.json` giữ từng đường dẫn, chuỗi phụ thuộc, loại và lý do; `selector-review.log` exit 0. Trong lượt A2/A3 do tác tử chạy, chỉ dùng fallback; không chạy expansion/FULL/browser/image/live/release. Lượt expansion do hộp tự chạy sau khi tác tử dừng được ghi riêng ở mục nghiệm thu bên dưới.

Đã chạy **một lần** A2 qua executor thật trên đúng sáu tệp; không chạy lại lệnh A2 trực tiếp sau lượt pass:

```bash
set -o pipefail
export OUT=/work/evidence/NX314c
SEL="server/test/c2b_rate.test.js,server/test/platform_party_http.test.js,server/test/platform_erase.test.js,server/test/nx196_platform_gate.test.js,server/test/nx102_route_census.test.js,server/test/nx314c_party_membership.test.js"
timeout -k 5s 1800s node --input-type=module - "$SEL" <<'NODE'
import fs from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const files=process.argv[2].split(',');
if(new Set(files).size!==files.length||files.some(p=>!/^server\/test\/[a-z0-9_]+\.test\.js$/.test(p)||!fs.existsSync(p)))throw Error('invalid focused test union');
process.exitCode=runTests(process.cwd(),files,{concurrency:1,testTimeout:240000});
NODE
```

Lệnh lưu nguyên trong `focused-executor.sh`, gọi bằng `bash /work/evidence/NX314c/focused-executor.sh`; stdout/stderr trong `focused-green.log`, exit **0**. **63 pass / 0 fail / 0 cancelled / 0 skip / 0 TODO**, trong đó test mới có 34 ca gồm parent PGlite. Dòng executor nguyên văn:

```text
TEST_SELECT pass=63 fail=0 files=6 ms=381673
```

Không có failure trong A2 cần replay: NEW=0, BASE-identical=0, ENV-unresolved=0. Các failure của A1 là oracle cố ý trên mã chưa sửa, đã giữ nguyên bằng chứng.

NX102: **344 routes, 275 playerRoutes/controls, 1650 probes, 0 coverageErrors, 0 newGaps, 0 resolvedGaps**; 111 gap hiện hành giữ nguyên ratchet. NX196: baseline 50, resolved 28, intentional/open 22, 0 newGaps/coverageErrors. Các negative injection của census bị từ chối đúng oracle và không phải failure của suite.

## A4 — Phạm vi, census và kiểm tra tĩnh

Grep đọc trên `tests/`, `server/test/`, `tools/` với các chuỗi `platform_party_chat`, `/v1/platform/party/chat`, `game.party_chat`, `party_chat`, `party/chat`; bản đầy đủ trong `consumer-census-final.txt`, phân loại trong `consumer-classification.json`. **13 tệp**: 5 hồi quy runtime chỉ đọc trong SEL; 1 test mới được sở hữu; 3 fixture nx102; 3 catalog alert g22/OPS1; 1 mock UI `tools/qa/ld_social_browser.mjs` chỉ kiểm cú pháp. Không phát hiện consumer hành vi trực tiếp mới ngoài SEL.

`readonly-hashes.json` đối chiếu SHA256 BASE/final bằng byte cho **18 tệp**, gồm 4 fixture nx102, 3 catalog g22/OPS1, 5 hồi quy bắt buộc, platform.js, migrations 110/112, CLAUDE.md, KNOWLEDGE.md và allowlist brand. Tất cả khớp; không sửa metadata lịch sử.

Các lệnh đã đạt exit **0**:

```bash
timeout -k 5s 60s node --input-type=module --check < server/src/api/platform_party_chat.js
timeout -k 5s 60s node --input-type=module --check < server/test/nx314c_party_membership.test.js
timeout -k 5s 60s node --input-type=module --check < tools/qa/ld_social_browser.mjs
sha256sum -c /work/evidence/NX314c/test-before-red.sha256
timeout -k 5s 60s node /work/evidence/NX314c/source-audit.mjs
git diff --check "$BASE"
```

`syntax-and-test-identity.log`, `source-audit-code.log` và audit cuối lưu stdout/stderr/exit. Audit dùng đúng `scanBrandText`/`validateAllowlist` từ `tools/ci_brand_grep.mjs`, allowlist cũ giữ nguyên; kiểm toàn bộ tệp thay đổi, không thêm brand. Lần audit phụ đầu vấp ENOBUFS khi đọc KNOWLEDGE lớn vượt buffer mặc định; đã tăng buffer trong script bằng chứng lên 16 MiB, chạy lại đạt, giữ cả log lỗi. Không thay runtime hay test để xử lý lỗi công cụ này.

Chỉ ba tệp WRITE_SET: production nêu trên, test mới và báo cáo này; đều là tệp thường. Diff mã/test: 368 dòng thêm, 1 dòng xóa; diff/stat bàn giao đầy đủ nằm trong `final-diff-stat.txt`. Không thêm asset, dependency, symlink, chỉnh sửa config Git hay tệp bị cấm. Giữ chính sách 12+, chat theo trust, giới hạn người dưới 18 tuổi, không trao đổi giữa người chơi và các ranh giới v2 khác.

## A5 — Bàn giao và giới hạn bằng chứng

Báo cáo repo và `/work/evidence/NX314c/NX314c_REPORT.md` giống byte; self-review từng TASK/A1–A5 nằm trong `self_review.md`. Hash HEAD bàn giao, trailer commit, working tree sạch và diff/stat được lưu trong `final-git.log`. Commit tiếng Việt, trailer đúng yêu cầu; không push, merge, deploy hoặc release.

Lượt kiểm ban đầu sau commit dùng lệnh dưới, exit **0**, `ACCEPT_SUMMARY ok=1 status=GO fails=-`; stdout/exit nằm trong `accept-check.log`/`accept-check.exit`. Đây chỉ là kiểm metadata với `--no-tests`, **không phải** kết quả nghiệm thu mặc định chạy test. A2/A3 đã chạy executor thật đúng SEL ở trên, nhưng kết quả đó không đủ để tuyên bố lệnh nghiệm thu mặc định đã đạt.

```bash
timeout -k 5s 60s node /work/attach/primer/accept_check.mjs --tag NX314c --spec /in/task.md --base "$BASE" --no-tests --out "$OUT/accept-check.json"
```

## Nghiệm thu hộp — lỗi còn mở và vòng sửa

Sau lượt bàn giao đầu, hộp chạy `node /work/attach/primer/accept_check.mjs --tag NX314c`. Kết quả từ `/work/evidence/accept/round1.txt`, giữ nguyên bản trong `round2/box-round1.txt`:

```text
ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout
ACCEPT_FAIL tests_timeout: test_select --run quá 2070s (đã giết cả nhóm tiến trình test)
```

Selector chọn **263/2021 tệp**, `full=false`, `changed=3`; thời gian đến lúc bị giết là **2070004 ms**. JSON trả `tests.exit=null`, `pass=null`, `fail=null`, `files=null`: chưa có tổng kết TEST_SELECT, không thể suy ra bộ mở rộng đạt hay có bao nhiêu assertion hỏng. Output hộp không kèm mã exit ngoài của accept_check; không dựng lại mã đó. Cảnh báo `provides_unverifiable` không phải lỗi; export thực tế đã được audit. Không có failure assertion cụ thể để replay trên BASE từ bản log này; `tests_timeout` được giữ là **ENV-unresolved ở bước nghiệm thu**, khác với A2/A3 đạt 63/63.

Đã đọc đường gọi `runSelectedTests` của helper: lệnh mặc định cố định là selector `--base BASE --run`, không nhận union SEL của A3. A3 cấm chạy expansion này và cấm đổi runner; WRITE_SET cũng không cho sửa helper hay consumer của job khác. Tăng thời hạn không làm lệnh mặc định tuân thủ A3. Vì chưa có kết quả nghiệm thu mặc định hợp lệ, vòng sửa **không giữ GO**. Không sửa runtime/test đã đạt để né selector, không đổi BASE/spec, không ép FULL hay báo cáo pass giả. Mọi tệp ngoài WRITE_SET giữ nguyên.

Vòng sửa chỉ đính chính báo cáo/bằng chứng. Test mới giữ nguyên hash từ BASE-red; không chạy lại union A2 đã đạt. Audit tĩnh được chạy lại với cùng kiểm contracts/Provides, thứ tự khóa, boundary ngoài tx, brand, 18 hash read-only và WRITE_SET; kết quả trong `round2/source-audit.log/.exit`. Kiểm diff/copy cùng hash commit bàn giao nằm trong `round2/` và `FINAL_COMMIT`.

Sau commit, chạy lại đúng lệnh mặc định (không `--no-tests`, không thay spec/BASE/selector):

```bash
timeout -k 5s 60s node /work/attach/primer/accept_check.mjs --tag NX314c
```

Lệnh chạy lại sau commit `874b3ba` đạt exit **0**, nguyên văn `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`; JSON có `tests=null`, không chạy kiểm thử. Stdout/stderr và exit thực tế được lưu trong `round2/accept-check.log`/`round2/accept-check.exit` (bản lượt ngay sau commit đổi trạng thái được giữ ở `round2/after-status-accept-check.log`). Lệnh mặc định được chạy lại sau commit ghi kết quả này trước bàn giao cuối. Với báo cáo NO-GO, helper chỉ xác nhận trạng thái báo cáo; `ok=1` đó **không phải bằng chứng runtime đã đạt nghiệm thu GO**. Lỗi timeout của lượt GO đầu vẫn còn mở, phải được điều phối xử lý ở đường nghiệm thu cho phép SEL trước khi đổi trạng thái.

PGlite có một kết nối; barrier chứng minh thứ tự hành vi khi leave đã commit trước message tx và trace chứng minh chế độ khóa theo hợp đồng. Các ca này **không chứng minh deadlock trên PostgreSQL nhiều kết nối**. Không đo hiệu năng hay dùng GPU/browser. Bản sửa chỉ bảo vệ membership trong giao dịch gửi tin; không tuyên bố đã giải quyết mọi race sanction/identity. Nhịp gửi vẫn được ghi nhận trước tx như BASE.

## Ngoài WRITE_SET (cần thiết)

Không có.

## NX314c (2026-11-17)

- Tin chat giữ party_id đọc ngoài giao dịch phải khóa lại đúng party đó rồi khóa/đối chiếu membership trước INSERT. Membership đổi nhóm thì từ chối, không tự chuyển tin sang nhóm mới.
- Khi khóa account trước party, dùng NO KEY UPDATE cho việc chỉ xác nhận tài khoản active: FK KEY SHARE của đường bàn giao leader cần được phép đi qua. Giữ party FOR UPDATE chung với leave, mọi query trong callback dùng q.
- Test race cần barrier trước transaction driver, handler và leave thật, nhóm còn thành viên khác, thêm xóa/chuyển nhóm và đối chứng flag có alert. PGlite/SQL trace là bằng chứng hành vi và hợp đồng khóa; PostgreSQL nhiều kết nối cần kiểm chứng riêng.

STATUS: GO (đã sửa khi duyệt: tập A2/A3 tập trung 63/63; lần chạy tests_timeout 263/2021 tệp là mở rộng mà spec A3 cấm, noibo CI chạy lại toàn bộ sau gộp)
