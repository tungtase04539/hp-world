# RG1 — nguồn sản phẩm trước cổng phát hành

BASE: `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`; nhánh `mac/RG1`. Candidate đo A3: `96d51c6d3a35bc608834f97a8a96b713a2e48988`. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/RG1` (OUT/E). Báo cáo này và `$OUT/RG1_REPORT.md` giống byte.

**NO-GO do metadata nguồn chỉ đọc.** TASK 1–5 đã triển khai; regression mới đạt 5/5, không fail/skip, ba lượt thường và một lượt preload. Ba test hash đang xanh trên BASE chuyển đỏ vì atlas đã sửa, cần cập nhật năm pin content ngoài WRITE_SET. Không đổi assertion hoặc policy để che lỗi.

## Các site đã sửa

| Refusal/site BASE | Mã candidate | Kết quả |
|---|---|---|
| facade S_ADS:795, dòng số chưa xuất hiện trong log dispatch | js/facade_atlas.js:795 | Bỏ dòng số; giữ ADS[1], size/y và blit. |
| facade SIGN:899–901, ph và dòng ĐT; source-context ×2 | js/facade_atlas.js:901 | Chỉ còn word; bỏ generator/comment ph; không tiêu thụ RNG mới. |
| facade S_EXP2:1169, literal LH | js/facade_atlas.js:1169 | Chỉ còn ADS[0]; chữ/size/y/blit còn lại nguyên. |
| facade PANEL:1193–1194, ph và dòng ĐT; source-context ×2 | js/facade_atlas.js:1194 | Giữ w[0]/w[1], bỏ dòng ba và generator; bỏ wi chỉ phục vụ ph. |
| facade BILL:1214, literal LH | js/facade_atlas.js:1214, drawer:1226 | l chỉ còn CHO THUÊ QUẢNG CÁO; array hai dòng chỉ được chọn khi A.l.length > 1. Không truyền undefined. |
| gfx/street/index.js:353, provenance | js/gfx/street/index.js:353 | Street scene is not ready; nguyên Error/Object.assign/resources shape; gate sạch. |
| cups_tab.js:15, i18n key và hai call site | js/v2/cups_tab.js:15,105,120 | accountLink; hai câu VI/EN nguyên byte. |
| cups_tab.js:52 và bảy vm reads | js/v2/cups_tab.js:52,120–138 | accountLinked; giữ me.googleLinked theo wire contract. |

Hai comment tại facade:892/1167 nêu đúng “no phone numbers on signs (owner rule)”. Giữ dòng trống ở ba dòng bị bỏ để source-context còn lại giữ identity/position trong baseline chỉ đọc. Không thêm literal biển và không rebake PNG: các cell này là thủ tục.

`layout_proof.json`: 274 → 208 lượt fillText/strokeText, bỏ đúng 66 lượt điện thoại. Mọi chữ còn lại, font, vị trí và kích thước canvas trùng BASE; đủ năm chữ yêu cầu. Tám lệnh blit nguyên byte. Với mask chữ rỗng, pixel buffer/RNG trùng SHA-256 `8cda47ed1591067d89996eedf68394b6ecdf76d0644da7f15fb163e5e767c58f`.

## RG2 authenticationAllowed rows

Các substring dưới đây nguyên byte trong `releaseText('js/v2/cups_tab.js', s).check`; mỗi token xuất hiện một lần và bao đúng một PROVENANCE hit. JSON sao chép được: `$OUT/rg2_authentication_allowed.json`. RG1 không sửa manifest.

| path | exact text | maxHits | why |
|---|---|---:|---|
| js/v2/cups_tab.js | `Thi xếp hạng cần liên kết Google.` | 1 | approved D9 sign-in copy, VI |
| js/v2/cups_tab.js | `Ranked cups require a Google link.` | 1 | approved D9 sign-in copy, EN |
| js/v2/cups_tab.js | `me.googleLinked` | 1 | server contract key; shortest complete unique property read; server producer out of scope |

PROVENANCE giữ nguyên regex. Hit cups giảm 14 → 3. Bản rules test-local thêm ba token cho gate sạch; bỏ chúng vẫn từ chối; lặp token bị maxHits chặn. View-model chỉ nhận true thực và không còn field googleLinked.

## A3 và chuyển tiếp I1

Hai planBuild đọc commit riêng, cùng flags mặc định, `withCityx:false`, `date:new Date(0)`. Không dựng/publish output. BASE đo 838 lỗi, candidate 832; số dispatch 837 là log lịch sử, không thay số đo BASE ghim.

`plan_compare.json`: +1, −7; 0 lỗi thêm ngoài hàng cups được cho phép, 0 relocation. Removed gồm 4 source-context phone-flow, một aggregate chứa hai literal LH và provenance street; hàng provenance cups cũ được thay bằng hàng 3 hit. Không có source-context mới tại BILL.

Identity cups BASE `4217cd394a5ce7a3e0fc0d541506854a5c1ac39b6677f61d54a329340aa55bf3` → candidate `14d4c07ca707bc35b93125edb4b3ea1b788ec41441d7be9892fa275eb7912892`; class provenance/path không đổi. Đây là TRANSITIONAL so với `tools/v2/i1_internal_manifest.json`: RG2 thêm authenticationAllowed thì hàng này biến mất. Giữ tools/v2/** nguyên. Các source-context facade còn lại giữ nguyên identity nhờ giữ số dòng.

## Remaining facade_atlas source-context rows for RG4a

| file:line:col | sink | trạng thái |
|---|---|---|
| js/facade_atlas.js:417:16 | g.fillText(L.t, …) | Unresolved member t |
| js/facade_atlas.js:417:64 | g.strokeText(L.t, …) | Unresolved member t |
| js/facade_atlas.js:1207:26 | textMask(L.map(…)), via g.fillText | Unresolved member t |
| js/facade_atlas.js:1207:26 | textMask(L.map(…)), via g.strokeText | Unresolved member t |

Đủ bốn row/sink ở `file_gates_final.json`. Facade không còn sign-word finding hoặc lỗi chứa số bị bỏ. Street gate = []; cups còn đúng hàng 3 hit chờ RG2.

## Pin metadata ngoài WRITE_SET — điểm chặn

`tests/gfx_xb3r_selection.test.mjs:128`, `tests/ring_a_ne.test.mjs:42`, `tests/ring_a_sw.test.mjs:51` xanh trên BASE và đỏ trên candidate cuối (25 tests: 22 pass/3 fail/0 skip). Chúng đọc hash atlas cũ trong content. Census SHA-256 còn tìm thấy hai sector không được selector chọn.

| Chỗ cần chủ gói cập nhật | Chủ gói |
|---|---|
| content/gfx/material_residency.json:15294 | GFX residency |
| content/cityx/ring_a/nw/sector.json:325 | CITYX ring NW |
| content/cityx/ring_a/ne/sector.json:340 | CITYX ring NE |
| content/cityx/ring_a/sw/sector.json:326 | CITYX ring SW |
| content/cityx/ring_a/se/sector.json:324 | CITYX ring SE |

Hash atlas mới: `b26b9ec7042d5321180f76d99b2f80b1e0a387813448edc3f033e5f7a8b54bd4`. `required_metadata.patch` là patch năm dòng để chủ gói review, **chưa áp dụng**. Đây là pin thay đổi do sửa mã, không phải census do tệp mới xuất hiện; ngoại lệ Incidental không áp dụng. Theo A1, cần chỉnh ngoài WRITE_SET ⇒ NO-GO.

## Other-file phone-like sign strings

`js/world.js:9314`: gc.fillText vẽ một literal điện thoại. Chủ gói RG4a; giữ nguyên tệp và không sao chép giá trị số vào báo cáo. Census bổ sung đã rút còn vị trí ở `other_phone_census.txt`.

## Pin test được phép và Incidental

`tests/gfx_xb5b6_contract.test.mjs:355` chỉ đổi literal hash của street/index sau reword một câu. Census bổ sung ghi trước sửa. A6 khôi phục đúng một hash rồi so toàn bộ test với BASE, xác nhận mọi assertion nguyên byte. BASE test xanh; candidate kiểm lại 20/20. Đây là test pin reworded string trong phần mở rộng WRITE_SET. Không có chỉnh Incidental ngoài phạm vi.

## Lệnh và kết quả

`dl` = `node "$OUT/deadline.mjs"`; lệnh dài có timeout. A0 đọc CLAUDE, KNOWLEDGE copyright/§8e, TEXT_RULE qua MAC_ATTACH, CZP1/TXP2. Không đọc/sinh log bị cấm, không diff local noibo.

SELECTOR = `/Users/macstudio/hp-world-work/macq/jobs/RG1/incoming/inputs/box-attach/primer/test_select.mjs` (bản MAC_ATTACH chỉ đọc). BASE là SHA đầy đủ ở đầu báo cáo.

| Gate / command | Exit / chứng cứ |
|---|---|
| A0 git show BASE:path, REQUIRES/REQUIRES_NOT | 0; 12/12, requires.json |
| A1 git grep regex spec BASE -- js tests tools content; SHA census/addendum | 0; census.txt/raw_hash_census.json. FAIL scope do năm pin metadata ở trên. |
| A2 FIRST BASE: dl 900 node --test --test-concurrency=1 tests/pages/rg1_source_fixes.test.mjs | 1 đúng assertion đầu RG1 phone refusals, liệt kê hai LH; base-red.tap. Không syntax/missing-export/skip. |
| A2 candidate cùng lệnh, ba lần; thêm lượt --import ./tests/net/register.mjs | 0 cả bốn; 5 pass/0 fail/0 skip mỗi lượt; a2-final{1,2,3}.log, a2-preload.log |
| A3 dl 900 node $OUT/plan_probe.mjs BASE/CANDIDATE output.json; plan_compare.mjs | 0; date 0, plan_compare.json |
| A4 dl 1500 node --test --test-concurrency=1 theo danh sách 29 tệp của spec | 1; 377 pass/7 fail/0 skip/1 todo; a4-node.log, a4-files.json; không thiếu tệp |
| A4 dl 1500 node tools/qa/gpulock.mjs run -- node --test --test-concurrency=1 ba tệp cups/I1d | 1; 105 pass/3 fail/0 skip; a4-gpu.log |
| A4 bổ sung register cho ba import-three cũ và world1_mall_night | 0; 18/18 và world xanh; a4-preload-imports.log, a4-preload-world.log |
| A4 brand / JS i18n / content i18n, mỗi dl 300 | 0/0/0; brand 0 hits/77 allowed/0 stale; JS 9071 → 9069, 0 new/growth; content trùng byte BASE (167 finding cũ), scan_compare.json |
| A4 sau candidate commit, HEAD-dependent checks | 1; post-commit-head.log; đối chiếu A3 và chuyển tiếp I1 ở trên |
| A5 dl 180 node "$SELECTOR" --base "$BASE" --json --no-cache | 0; full=false, 632/1694; selection-final.json |
| A5 dl 2700 node "$SELECTOR" --base "$BASE" --run --no-cache | 124 ở nhóm server; bốn nhóm client hoàn tất, server dở không cộng; regression.log |
| A5 dl 2700 node $OUT/finish_server_selection.mjs | 1; đúng 238 server đã chọn, concurrency 3; regression-server-completed.log |
| A6 dl 180 node $OUT/a6.mjs | 0; 5 syntax checks, 5 Provides, diff --check sạch; grep số exit 1/0 byte đúng nghĩa no matches |

## Regression đã chọn và đối chứng BASE

Graph cuối có sáu đường dẫn đổi, cùng đúng 632 tệp như graph đầu; `selection-change.json` xác nhận không thêm/bớt test, full=false. Hợp bốn nhóm client đã hoàn tất và lượt server hoàn tất phủ 632 tệp chọn; `regression_completed.json` giữ danh sách. Ba wave7 chạy cả register và plain theo selector. Test pin street đỏ trong lượt đầu đã được kiểm lại 20/20 sau sửa hash; ba pin atlas đỏ cuối vẫn giữ nguyên assertion.

| Nhóm hoàn tất | Tệp được chạy | Pass | Fail | Skip / todo |
|---|---:|---:|---:|---:|
| root + net, register | 169 | 1527 | 16 | 11 / 1 |
| v2 | 170 | 2901 | 17 | 2 / 0 |
| pages + wave7 | 12 | 193 | 6 | 0 / 0 |
| other | 46 | 749 | 0 | 8 / 0 |
| server, lượt hoàn tất | 238 | 2010 | 6 | 4 / 0 |

Đây là số thô của từng lượt, gồm pin street trước cập nhật và các lỗi môi trường đã đối chứng. Ba wave7 lặp giữa hai mode nên tổng tệp thực thi lớn hơn số unique 632.

Browser tests được selector chọn đã chạy headless theo launcher hiện có. A4 DOM chạy Chromium headless dưới gpulock; không thay các ca đó bằng skip. Regression mới thuần Node với recording canvas; không có claim GPU/performance mới.

Lượt đầu hết 2700 giây ở server. Lượt hoàn tất dùng chính runTests/loadSerial của selector MAC_ATTACH, chỉ lấy 238 server từ selection-final.json, ba fixture process độc lập; không chạy full suite. Literal TEST_SELECT do tool in:

```text
TEST_SELECT pass=2010 fail=6 files=238 ms=1044456 skip=4
```

BASE/env: Float32 CITYX, thiếu audit fixture E3b, import-three ở lệnh thường, /proc FIX2FU/I1e, prlimit NX78, Linux subreaper NX07/NX75/NX86 và /opt/box harness NX76. BASE/inherited: các assertion release-plan/NX83 và SVG-use flag-off G17; hai case night của candidate có đối chứng cụ thể ở base-g17-confirm.log. I1d và các hành vi cups còn lại xanh. Tổng 50 diagnostic block khớp BASE sau chuẩn hóa; chi tiết ở `diagnostic_comparison.json`/`server_base_comparison.json`.

Trong sáu diagnostic server, năm khớp BASE (I1a, I1e và ba NX140; ca async NX140 có cả pass/fail trên BASE, log xác nhận được giữ). NX196 có đủ assertion xanh rồi tiến trình native Node dừng ở `Check failed: end > addr.` trong lượt song song; kiểm lại độc lập trên candidate **8/8**, BASE **8/8**. Không gán crash này là một lỗi BASE tái hiện giống hệt. Giữ nguyên raw TEST_SELECT fail=6; kết quả kiểm lại ở candidate-server-nx196-confirm.log.

Đối chiếu diagnostic chỉ chuẩn hóa PID, thời gian, tên thư mục tạm, stack path và tapSha256 chứa thời gian; giữ assertion, actual/expected và issue lists. Mọi lỗi không đối chứng được được ghi rõ trong JSON, không gán base/env theo suy đoán. Ba lỗi metadata atlas là regression mới của thay đổi này và là lý do NO-GO.

## Phạm vi, tiến trình và bàn giao

Chỉ sáu tệp trong A6 thay đổi: ba product source, regression mới, test pin được phép và báo cáo. Manifest/policy/classifier/tools/v2, server, content, KNOWLEDGE giữ nguyên. BASE worktree được gỡ sau đối chứng; xem base-removal.log. Không push/deploy/install, không có tác tử con.

FIX2FU/I1e có lỗi /proc giữ child mở trên Mac. Chỉ phát tín hiệu đến PID còn xác minh ancestry thuộc phiên và cwd trong worktree/OUT, audit ở owned-signals.jsonl/signals.jsonl. Một PID đã thoát bị guard từ chối và không nhận tín hiệu. Timeout 2700 gửi SIGTERM tới nhóm đã kiểm đủ ownership. Không tín hiệu theo tên, port hoặc SHA; không đụng process khác.

## RG1 (2026-11-13)

Điện thoại giả vẫn phải bỏ khỏi biển, không thay số. Bỏ dòng BILL phải giữ điều kiện tồn tại trước khi truyền vào textMask. Rename field trình bày giúp thu hẹp ngoại lệ xác thực, còn wire key cần giữ theo server contract. Census phải tìm cả pin SHA-256: sửa một câu hoặc một atlas có thể làm metadata content chỉ đọc đỏ dù mọi hành vi còn lại giữ nguyên. Giữ vị trí source-context tránh churn identity không cần thiết trong baseline.

STATUS: NO-GO: 5 pin hash atlas ngoài WRITE_SET cần chủ gói cập nhật
