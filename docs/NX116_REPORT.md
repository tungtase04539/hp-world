**NXXd / PLAN_NEXT6 NX116 — Contact detail Today and Likes cards**

**PARTIAL về nghiệm thu:** tính năng đã triển khai và kiểm riêng đạt, nhưng cổng mặc định của hộp sau bàn giao đã trượt `tests_timeout` ở 2.070s. Kiểm từng nhóm đủ 187 tệp và lần `--no-tests` trước không thay thế được cổng đầy đủ; kết luận GO trước đã được rút lại.

Người chơi mở chi tiết người quen nay thấy lịch sử trò chuyện, mua hàng và quà theo đúng loại ngày, tổng việc nhờ đã hoàn thành, cùng tên sở thích tác giả viết khi đạt Quen (60 điểm). Quà luôn ghi rõ chưa khả dụng; giao diện chỉ đọc lịch sử, không đưa ra thao tác tặng quà hoặc nhận việc.

Nguồn audit upstream: `ad37da55eb9216e1214e1d3bed643e2f106bee81` (11/11/2026). Dispatch BASE thực tế, bất biến trong hộp: `69731e9daac48c42361daaf2a89a4c3e1e364b8a`. Commit regression đỏ: `3442f18`. Commit mã và bộ kiểm tra: `f692fa435c9e05aeec43e9f4feb0b46ec9abca64`. Bằng chứng dưới `/work/evidence/nxxd/` (E); input `/work/attach/NXXd-in/` (IN). Thời điểm bắt đầu và ngừng feature ghi trong `started.txt`, `feature_complete.txt`.

Đã đọc primer trước khi khám phá mã, source-facts.md, owner-excerpts.md, CLAUDE.md và KNOWLEDGE.md §8e/G12c; task được ưu tiên khi khác primer. `timeout 60s node "$IN/audit.mjs" manifest` chạy trước khi dùng input, exit 0, `MANIFEST PASS files=6` (`E/manifest.txt`). SHA-256 input nằm trong `E/input_hashes.txt`; SHA-256 mã/fixture cuối nằm trong `E/final_source_hashes.json` và `E/browser/results.json`.

**Thay đổi và hợp đồng dữ liệu.**

`js/npc80/contacts.js` thêm projection thuần, frozen `contactDetails(record,relationship,{gameDay,vnDay,lang})`; giữ nguyên `npcContacts(records,state,profiles)` và không thêm tham số vào NPC80 index. Projection trả `talked`, `purchases`, `giftUsed`, `completedFavours`, `likesUnlocked`, `likes`, cùng hai khóa ngày đã kiểm tra. `null` nghĩa là chưa rõ; map ngày hợp lệ rỗng nghĩa là chưa có lượt/0. Map lỗi, thiếu map, thiếu khóa ngày hoặc đồng hồ online không hợp lệ không được đổi thành lượt chưa dùng.

Chỉ giá trị trong `relationship.completions` bằng chính xác `'favour:'+npcId` được đếm. `row.completions`, NPC khác, event, buy và chuỗi có hậu tố không được tính. Nhãn là **Tổng số việc nhờ đã hoàn thành / Total completed favours**; không có số việc đang mở, số việc hôm nay hay giới hạn việc nhờ mỗi ngày.

`js/phone/npc_contacts.js` dùng `npcInstant(view.game)`, `gameTime`, `vnDay` trên notification sẵn có. Signature chứa projection và hai khóa ngày, nên cập nhật cùng điểm và đổi ngày vẫn hiện đúng. Schedule/stats hoặc tick trong cùng ngày với nội dung không đổi giữ nguyên control/meter identity. Hai thẻ dùng `i1-phone-panel`, kiểu chữ sẵn có và `view.node`/textContent; RelationMeter vẫn đi qua kit thật. Back/Close, scroll/focus, CSS leases, shared service, current/abort/account guards giữ đường chạy sẵn có.

Nội dung giải thích đúng luật: nói chuyện +2 một lần/ngày game; mua +1 tối đa ba lần/ngày game; việc nhờ +10 mỗi completion riêng biệt; không giảm điểm vì vắng mặt. Quà đúng sở thích +6, trung tính +1, không thích +0, tối đa một lần/ngày thật Việt Nam; hiển thị bản ghi dùng quà nhưng luôn ghi **Tặng quà chưa khả dụng / Gifts are not available yet**. Không quảng cáo lượt quà còn dùng được, không có nút gift/task.

Sở thích lấy trực tiếp `record.likes[].vi/.en`, mở ở Quen+, fallback ngôn ngữ còn lại khi thiếu/rỗng; thiếu cả hai tên không hiện raw tag. Không có dependency/request catalog NX97, timer, clock parameter, machinery tải muộn hoặc asset mới. DOM test chặn fetch và setInterval trong ca hai mounts.

**Đỏ trước sửa, xanh sau sửa.**

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx116_contact_cards.test.mjs > "$E/base_fail.txt" 2>&1
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx116_*.test.mjs > "$E/regression.txt" 2>&1
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx45_contact_detail.test.mjs > "$E/nx45.txt" 2>&1
```

| Lần kiểm | Exit | Kết quả | Bằng chứng |
|---|---:|---|---|
| BASE, trước production edits | 1 | 0/3 đạt, 3 assertion hành vi đỏ, không lỗi import/fixture | base_fail.txt, base_fail.exit |
| NX116 cuối | 0 | 20/20 đạt: 15 DOM + 5 projection; 0 skip/todo/cancel | regression.txt, regression.exit |
| NX45 giữ nguyên | 0 | 20/20 đạt, 0 skip/todo/cancel | nx45.txt, nx45.exit |

BASE expected `true`, actual `false` tại `talkDays[current game day]=true is visible`, và hai ca VI/EN `authored localized like is visible at 60`. Cả ba đi qua mount/lifecycle/kit thật, `npcContacts`, record đã convert từ hồ sơ n21 thực tế và thao tác mở contact. Assertion khóa 59 kiểm cả text và attributes/aria trước khi nâng 60. Không thay đổi ba assertion đỏ đó để đạt xanh.

Log bước giữa `regression_expanded.txt` giữ một lỗi dữ liệu kiểm thử: object completion chỉ có giá trị chuỗi vẫn hợp lệ, phải cho tổng 0. Đã sửa dữ liệu malformed completion sang giá trị số để kiểm nhánh unknown; không đổi hành vi hoặc assertion acceptance. `regression_initial.txt` giữ lần xanh của ba ca đầu.

| Ca acceptance | Kiểm trực tiếp | Kết quả |
|---|---|---|
| A1 | real mount + kit + npcContacts: talked, 1/3, gift used/unavailable, total 2; VI/EN 59→60 | PASS |
| A2 | 0 và 3/3; global exact completions; missing/malformed; online NaN/missing clock; luật gain/no decay; bất biến input | PASS |
| A3 | tên n21 tác giả; VI/EN fallback hai chiều; blank/missing labels; markup dài chỉ text; không raw tag, request/timer | PASS |
| A4 | cùng điểm đổi count/total/likes; đổi ngày VN độc lập ngày game; khóa lại 60→59; unchanged identity; Back/Close; hai mounts/CSS; loading/error/retry/disposal; current/abort/account/mode/flag | PASS |
| A5 | một stock shooter/CDP page; resize ba viewport; nội dung dài VI/EN, detail/Today/Likes/Back; layout/scroll/focus/errors; xem ảnh | PASS |

**Browser trong hộp.**

```sh
timeout 660s node tests/v2/fixtures/nx116/browser.mjs > "$E/browser.txt" 2>&1
```

Exit 0 (`browser.exit`). Runner gọi stock `/opt/box/game-shot.mjs` đúng một lần qua `timeout 600s`, gắn `chromium.connectOverCDP`, rồi `page.setViewportSize` trên page của shooter. Fixture cục bộ dùng mount/kit/provider thật, không boot world. Các `*.test.mjs` mới không import runner và không chứa đường dẫn `/opt/box`. Chromium có service workers blocked do stock launcher; finally đóng browser và nhóm tiến trình shooter. Sau probe gửi SIGTERM, rồi SIGKILL khi shooter chưa thoát trong 5s; `results.json` ghi signal cuối SIGKILL và `processes_after.txt` xác nhận không sót tiến trình. Summary stock là ảnh đầu của fixture, không phải chứng nhận game/world boot hoàn tất.

| Viewport | Ngôn ngữ | PNG của runner | Control nhỏ nhất (w × h, px) | Overflow ngang |
|---|---|---:|---:|---:|
| 390×844 | VI | 5 | 69.1875 × 44 | 0 |
| 390×844 | EN | 5 | 85.75 × 44 | 0 |
| 844×390 | VI | 5 | 69.1875 × 44 | 0 |
| 844×390 | EN | 5 | 85.75 × 44 | 0 |
| 1280×800 | VI | 5 | 69.1875 × 44 | 0 |
| 1280×800 | EN | 5 | 85.75 × 44 | 0 |

371 assertions đạt; 30 captures + ảnh stock ban đầu đã được xem trực tiếp qua view_image. Chữ có dấu đọc được; chuỗi dài liền nhau tự xuống dòng; `<img>`/`<script>` được hiện như văn bản fixture; nhãn fallback cuối tới được bằng cuộn dọc. Back quay về đúng row có focus ring và scroll cũ. Bằng chứng: `E/browser/results.json` (boxes/assertions/errors/hash), `inspection.json`, `<viewport>-<lang>-{detail,today,likes,likes-bottom,back}.png`, `stock/nx116-fixture/01.png`, `game-shot.log`, `processes_after.txt`. Không có pageerror, console error, request lỗi hoặc descendant overflow trong probe. Đây chỉ là CPU DOM/chức năng; không chứng nhận GPU, hiệu năng hay world visual parity.

**Bộ kiểm tra được chọn và đối chiếu BASE.**

```sh
timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache > "$E/selection.json"
timeout 60s node "$IN/audit.mjs" selection "$E/selection.json"
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache > "$E/selected.txt" 2>&1
```

Selection exit 0; `SELECTION PASS selected=187 full=false` (`selection_audit.txt`), trước khi chạy. Không chạy full suite. Một lần gọi audit quá sớm khi selector còn đang ghi JSON đã được giữ trong `selection_audit_early_attempt.txt`; lần audit sau khi selector hoàn tất đạt trước `--run`.

Lệnh `--run` bắt buộc chạm timeout 1.800s, exit **124** (`selected.exit`); không sinh dòng tổng kết `TEST_SELECT pass=…`. Không coi lần này là hoàn tất/xanh. Root group đã hoàn tất 69 tệp: 618 tests, 612 pass, 3 fail, 3 skip; v2 đã xong 73/99 tệp tới hết `nx116_projection`, có 480 dòng case đạt, không lỗi v2 đã in. `E/initial_run_summary.json` ghi rõ đây là số dòng prefix, không phải summary cả suite. I1e public planner kiểm tra hai build plan mất hơn 9 phút, là một phần của lần kiểm tích hợp có deadline.

Đã chạy phần chưa hoàn tất bằng `runTests` export của cùng `/work/attach/primer/test_select.mjs`, `timeout 1800s`, lưu `selected_remaining.txt`, exit 1. Phần đã hoàn tất giữ nguyên, không lặp suite. Danh sách gốc/còn lại và kế hoạch nhóm: `selection.json`, `execution_plan.json`, `remaining_selection.json`, `remaining_tests_canonical.txt`. Ba đường dẫn server trong kế hoạch CLI vốn tương đối với cwd server; lần chuẩn bị continuation đã chép thiếu prefix, khiến chúng rơi vào nhóm other. Node bỏ qua ba đường dẫn không khớp thay vì chạy chúng, nên `files=45` dưới đây chỉ là số argument của wrapper: thực chạy 42 tệp. `remaining_path_fix.json`, `continuation_summary.json` ghi rõ lỗi này. Đã chạy riêng ba tệp `server/test/...` bằng `runTests` cùng script với `timeout 600s`, lưu `selected_server.txt`, exit 0. Không chỉnh tệp test và không lặp 11 tệp other đã đạt.

Lệnh continuation và sửa đường dẫn giữ nguyên bộ chạy/nhóm/concurrency của primer:

```sh
timeout 1800s node --input-type=module > "$E/selected_remaining.txt" 2>&1 <<'NODE'
import fs from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const tests=fs.readFileSync('/work/evidence/nxxd/remaining_tests.txt','utf8').trim().split('\n');
process.exitCode=runTests(process.cwd(),tests);
NODE
timeout 600s node --input-type=module > "$E/selected_server.txt" 2>&1 <<'NODE'
import fs from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const tests=fs.readFileSync('/work/evidence/nxxd/final_groups_tests.txt','utf8').trim().split('\n').filter(f=>f.startsWith('server/test/'));
process.exitCode=runTests(process.cwd(),tests);
NODE
```

| Nhóm continuation | Tệp thực chạy | Tests | Pass | Fail | Skip |
|---|---:|---:|---:|---:|---:|
| v2 còn lại | 26 | 1.144 | 1.134 | 10 | 0 |
| pages | 5 | 77 | 72 | 0 | 5 |
| other | 11 | 150 | 136 | 0 | 14 |
| server, đường dẫn đã sửa | 3 | 56 | 56 | 0 | 0 |

Dòng nguyên văn của continuation (không phải summary toàn bộ 187 tệp):

```text
TEST_SELECT pass=1342 fail=10 files=45 ms=1007752 skip=19
TEST_SELECT pass=56 fail=0 files=3 ms=155644
```

`E/coverage_manifest.json` đối chiếu selection: root 69 + v2 đầu 73 + v2 tiếp 26 + pages 5 + other 11 + server 3 = **187 tệp thực chạy**, không thiếu/thừa. Không tạo summary tổng hợp TEST_SELECT giả cho lần đầu bị timeout.

Các skip cũ do thiếu pinned actor/storage history, R0_OV/R0_ATTACH, G23 D3, Python/Pillow hoặc host macOS. Không dùng skip để chứng minh chức năng, không nới hoặc sửa test cũ; riêng NX116/NX45 có 0 skip.

Hai lỗi đầu đã tái hiện trên đúng BASE trong worktree `/work/nxxd-base`, dùng cùng Node, loader và node_modules được chuẩn bị sẵn, không cài gói. Lệnh BASE: `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs`. Exit 1; 3 pass / 2 fail, 0 skip. `E/base_selected_first.txt`, `base_selected_first.exit`, `base_compare_hashes.json` giữ kết quả/hash input giống nhau.

| Lỗi nền | BASE | Candidate | Nguyên nhân |
|---|---|---|---|
| E10 every pinned Git, host or box input declares its environment contract | FAIL | FAIL | `tests/npc5/nk1b.test.mjs: host path` chưa gate |
| XB2a static isolation | FAIL | FAIL | `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js` chưa nằm allowlist |

Ca NX87 `deadline and abort reap owned descendants and close supervisor handles` cũng trượt trong selected: abort sau 300ms trước khi tiến trình probe in được dòng đầu, stdout rỗng. Chạy lại đúng ca, cùng input trên BASE và candidate bằng `timeout 60s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='deadline and abort reap owned descendants and close supervisor handles' tests/nx87_overlap_fixture_contract.test.mjs`: cả hai exit 0, 1/1 pass, 0 skip (`E/base_nx87_cleanup.txt`, `current_nx87_cleanup.txt` và các `.exit`). Đây là lỗi timing môi trường đã phục hồi, không coi lần selected đầu là xanh. Source test/supervisor giữ nguyên byte, đối chiếu hash tại `base_compare_hashes.json`.

Một lần so cả tệp NX87 trên BASE (`E/base_nx87.txt`) chạm timeout nội bộ 100s của nhóm mutation không liên quan; chính ca cleanup đạt. Lỗi dấu nháy của shell ghi log làm wrapper exit 2 sau khi Node kết thúc; `base_nx87_attempt.json` ghi rõ lần này không được dùng thay bằng chứng chạy đúng ca. Không sửa test cũ hoặc nới deadline.

Hai lỗi NX34b trong continuation tái hiện ở đúng BASE bằng `timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='NX34b pinned-base legacy|NX34b render builders' tests/v2/nx34b_vehicle_templates.test.mjs`: exit 1, 0 pass / 2 fail / 0 skip (`E/base_nx34b.txt`, `.exit`). Cả hai cây thiếu source trong pinned commit `60351fe1b63ffe550d243cd8e40ca925f8bc1599`, gồm vehicle_kit.js và vehicles.js. Không tải hoặc dựng lại lịch sử thiếu.

Tám lỗi NX76 đầu đều từ before hook: `NX08 session startup failed`, chưa chạy thân ca. So cả tệp trên BASE bằng `NX08_OUT=/work/evidence/nxxd/base_nx76 timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs` đạt 8/8, exit 0. Candidate chạy cùng lệnh/input chỉ đạt 5/8, exit 1: hai ca fault authority chạm deadline con 20s, ca cancellation không kịp readiness 1,2s (`E/base_nx76.txt`, `current_nx76.txt`, các `.exit`, `nx76_compare_attempt.json`). Sau khi tất cả nhóm tích hợp kết thúc, chỉ chạy lại ba ca lỗi, không lặp năm ca đã đạt:

```sh
NX08_OUT=/work/evidence/nxxd/base_nx76 timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='NX76 real authority (setup|dispose) fault|NX76 runChild cancellation' tests/v2/nx76_phone_fixture_ownership.test.mjs > "$E/current_nx76_failed_cases.txt" 2>&1
```

Kết quả exit 0, **3/3 pass, 0 skip/todo/cancel** (`current_nx76_failed_cases.txt`, `.exit`), giữ nguyên deadline và source. Vì vậy lỗi startup/timeouts đã phục hồi trong lần kiểm đúng ca; không coi lần selected đầu hoặc lần 5/8 là xanh. Existing NX76 dùng runner NX08 và ba phiên Chromium riêng của nó để đối chiếu BASE/candidate/ba ca lỗi, tuần tự; A5 chỉ có một phiên và không chạy lại. `base_nx76/contract-*/session-stop.json`, owner logs và `nx76_owner_sessions.json` giữ quá trình đóng. `base_remaining_hashes.json` xác nhận test/fixture liên quan giữ nguyên byte. Hai shell BASE có lệnh lọc log `rg` không có trên PATH ở cuối nên wrapper exit 127; exit Node đã được lưu trước đó, kết luận lấy từ `.exit` và summary Node, không lấy exit wrapper.

**Requires/Provides, phạm vi và brands.**

```sh
timeout 60s node "$IN/audit.mjs" contracts "$BASE"
timeout 60s node "$IN/audit.mjs" scope "$BASE"
timeout 60s node "$IN/audit.mjs" brands "$BASE"
```

Contracts exit 0: 15 REQUIRES kiểm trên immutable BASE, 3 Provides kiểm file cuối đều đạt (`E/contracts.txt`). Hai `REQUIRES_LOG` NXIb/G12c thuộc gate dispatcher depsd; audit ghi rõ đã được dispatcher nhận, không giả tạo lịch sử merge trong Git snapshot phẳng. Provides giữ `export const contactDetails`, `export const npcContacts`, `export function mount`.

Scope và brands đạt exit 0, 9 tệp kể cả báo cáo, 0 ngoài WRITE_SET, 0 brand hits (`E/scope_final.txt`, `brands_final.txt`; log mã ban đầu `scope.txt`, `brands.txt`). Mọi existing test/fixture, nội dung NPC, CSS, shared/solo/server, index, registry, các hệ Activities/chess/fishing/kite và package/dependency files đều giữ nguyên byte. Không có asset/art/emoji/SVG text mới, symlink được track, download/install, secret, push/deploy hoặc đổi public flag. Symlink dependency chỉ nằm trong worktree BASE ngoài repo chính và bị ignore; không được đưa vào patch/bằng chứng. Root node_modules vắng ở cả hai cây; server/node_modules của hộp được dùng chung, như `E/base_environment.json` ghi nhận.

**Bài học sẵn để nối KNOWLEDGE.md (tệp đó chỉ đọc trong task này).**

- Snapshot NPC80 đã mang records và relationship: projection chi tiết dùng trực tiếp seam này, không thêm tham số index hay catalog request.
- Online clock không hợp lệ phải giữ unknown; chỉ day map hợp lệ rỗng mới có nghĩa 0/chưa ghi nhận. Ngày game và ngày VN là hai khóa riêng.
- Completion của NPC80 là map toàn cục với value `kind:npcId`; tổng việc nhờ phải lọc value bằng đúng identity, không đếm map cục bộ hoặc mọi loại.
- Đưa projection cùng hai day keys vào signature của detail giúp đổi ngày có count vẫn 0 được refresh, trong khi schedule/stats giữ control identity.
- Fixture browser trong hộp nằm ngoài đường import test portable; chỉ attach một stock-shooter session, lưu boxes/errors/ảnh và xem ảnh trước kết luận.
- Trước kết luận GO phải chạy đúng cổng `accept_check.mjs --tag ...` mặc định. `--no-tests` chỉ chứng minh cấu trúc; coverage chạy tiếp từng nhóm không chứng minh cổng nguyên khối đã đạt deadline.

**Kết quả cổng đầy đủ sau bàn giao và vòng sửa nghiệm thu.**

Hộp chạy `node /work/attach/primer/accept_check.mjs --tag NXXd` sau lượt đầu và nhận `ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout`: selected 187/1321, full=false, tiến trình bị SIGKILL sau 2.069.844ms, không có final TEST_SELECT/pass/fail/file count. Log đã tới nhóm pages sau root và v2. Requires/Provides không thiếu, 0 todo/skip mới, 0 uncommitted và evidence không rỗng; `report_guessed` chỉ là cảnh báo hợp lệ vì task quy định tên NX116_REPORT.md. Bản gốc `/work/evidence/accept/round1.txt`/`.json` được chép nguyên vẹn vào `E/box_accept_round1.txt`/`.json`, hash ở `E/acceptance_followup_start.json`.

Lần kiểm cấu trúc cũ dùng `--no-tests` từng trả `ACCEPT_SUMMARY ok=1 status=GO fails=-`; lưu riêng `E/initial_accept_check.txt`/`.json`/`.exit` và `initial_self_review.md`. Lần đó không chạy selected nên không đủ để chứng nhận GO. Tôi đã kết luận GO quá sớm từ coverage theo nhóm và kiểm cấu trúc; vòng này sửa kết luận, không đổi mã tính năng hoặc bất kỳ test cũ nào.

Không có lỗi chức năng NX116 mới được cổng báo, nhưng timeout là gate chưa đạt, không phải cảnh báo được bỏ qua. E10/XB2a và hai ca NX34b đã tái hiện trên BASE; các skip cũ và các lần timing phục hồi giữ nguyên như trên. Không sửa các test nền hoặc code ngoài WRITE_SET, không tăng timeout, đổi selector/concurrency hoặc bỏ test để làm cổng xanh. Các ca mới NX116 chạy dưới một giây trong log; phần lâu gồm các suite cũ chỉ đọc (I1e public planner hơn 9 phút ở lần đầu, pages hơn 6 phút ở continuation). Chưa có cách sửa cổng mặc định trong phạm vi NX116 được chứng minh; cần một lần cổng đầy đủ hoàn tất trước khi nâng trạng thái. Không cần `tools/diag.mjs` vì không sở hữu world/render; không có chứng nhận GPU/performance/parity.

Sau commit đổi trạng thái, đã chạy lại đúng cổng mặc định bằng `timeout 120s node /work/attach/primer/accept_check.mjs --tag NXXd`, lưu `E/accept_check_partial.txt`/`.exit`: exit **0**, `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`, chỉ cảnh báo `report_guessed`. Ở trạng thái PARTIAL, công cụ không chạy lại selected và không kiểm nhánh Provides/evidence dành cho GO; kết quả này chấp nhận báo cáo PARTIAL, không chứng minh test gate đầy đủ đã đạt. Requires/Provides và scope/brands vẫn có audit độc lập được lưu. Self-review cuối `E/self_review.md` ghi gate đầy đủ FAIL; bản sao báo cáo ở `E/NXXd_REPORT.md`. Chỉ báo cáo thay đổi trong vòng sửa này; source hash tính năng/fixture vẫn khớp lần đã kiểm, như `E/acceptance_followup_start.json`.

STATUS: PARTIAL — cổng nghiệm thu đầy đủ hết hạn 2070s; chưa có lần chạy mặc định hoàn tất để chứng nhận GO.

## Fix round NXXdF

Vòng sửa duy nhất này chỉ chỉnh trình bày Today/Likes trong `detail()` và CSS của danh bạ. BASE trong hộp là `588ff10` (snapshot phẳng của rv/NXXd / box/NXXd `03adafb5` theo dispatch); bằng chứng mới ở `/work/evidence/nxxdf/` (E). Phần NXXd phía trên là lịch sử, giữ nguyên các thất bại và giới hạn cũ.

F1–F2: Today thành danh sách nhãn–giá trị gồm Trò chuyện, Mua hàng, Quà và tổng việc nhờ. Trạng thái in đậm bên phải, điểm thưởng trong ngoặc phía sau; mỗi hàng giữ `data-nx116-counter`. Tổng việc nhờ có nhãn `Tổng cộng / Total`. Thiếu dữ liệu vẫn là `Chưa rõ … / … unknown`; quà luôn ghi chưa khả dụng cùng luật quà đúng một lần. Một dòng chữ phụ dưới danh sách gom luật nói chuyện/mua hàng/việc nhờ/không mất điểm. Luật nói chuyện vẫn ghi một lần/ngày game.

F3: Sở thích dùng danh sách flex có xuống dòng, bỏ bullet và thụt lề; mỗi tên là chip dùng token card/line/radius-key. Tên giữ nguyên textContent, kể cả chuỗi markup thử nghiệm và từ rất dài.

Kiểm riêng bước đầu: NX116 22/22 + NX45 giữ nguyên 20/20, tổng **42/42**, không skip/todo/cancel (`E/regression.txt`). Bộ kiểm mới đỏ trên production BASE (`E/base_regression.txt`); giữ toàn bộ assertion hành vi cũ và thêm hai ca VI/EN kiểm trạng thái trước, tổng việc nhờ, không có mẫu `+N · N`, luật quà và thông báo chưa khả dụng xuất hiện đúng một lần.

A5 candidate đã đạt **403 assertions**, cùng ba viewport 390×844, 844×390, 1280×800 và VI+EN; 30 captures trong page do stock shooter mở, một Chromium mỗi lần (`E/browser/results.json`). Thẻ Today cao **305 px VI / 289 px EN**, tương ứng **36,1% / 34,2%** chiều cao 390×844, thấp rõ so với mốc khoảng 60% trong art review. Đo lại cùng fixture trên BASE thực tế là 396 px ở cả hai ngôn ngữ (46,9% viewport), nên mức giảm trực tiếp là 91 px / 107 px (23,0% / 27,0%). Không dùng mốc 60% làm số đo BASE. Đã xem trực tiếp đủ 12 khung Today/Likes của sáu tổ hợp; thẻ hiện đọc như danh sách ngắn, luật thưởng là chữ phụ. Chip xuống dòng tự nhiên, markup vẫn là văn bản. Đang hoàn tất cổng selection/selected; chưa kết luận GO.


Các lệnh trong vòng này (chạy từ repo, E=/work/evidence/nxxdf):

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx116_contact_cards.test.mjs > "$E/base_regression.txt" 2>&1
# Lệnh trên chạy trước production edits; 9 pass / 8 assertion failures, 0 skip/todo/cancel.
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx116_*.test.mjs tests/v2/nx45_contact_detail.test.mjs > "$E/regression.txt" 2>&1
NX116_OUT="$E/browser" timeout 660s node tests/v2/fixtures/nx116/browser.mjs > "$E/browser.txt" 2>&1
timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache > "$E/selection.json"
node /work/attach/NXXd-in/audit.mjs selection "$E/selection.json"
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache > "$E/selected.txt" 2>&1
```

A5 giữ fixture mount/provider/kit thật, kiểm Back/Close/scroll/focus và chuỗi dài ở cả VI/EN. `NX116_OUT` chỉ cho runner lưu evidence vòng sửa riêng; thêm hash CSS và assertion trình bày, giữ toàn bộ assertion hành vi. Từng tổ hợp có 5 captures; control nhỏ nhất VI **69,1875 × 44 px**, EN **85,75 × 44 px**; document/root/descendant overflow **0**; pageerror/console error/request failure **0**. Xem `E/browser/summary_table.json`, `inspection.json`, `processes_after.json`. Stock launcher bị đóng như runner cũ (SIGTERM rồi SIGKILL sau 5 giây); không còn Chromium/game-shot chạy. Đây là kiểm DOM/chức năng bằng CPU, không phải phép đo hiệu năng hoặc chứng nhận thế giới/GPU.

Selection audit: **80 tệp, full=false** (`E/selection_audit.txt`), chạy sau khi audit xong. E10/XB2a trong nhóm root trượt cùng assertion trên BASE `588ff10`: `tests/npc5/nk1b.test.mjs: host path` chưa gate và cạnh import `ao_geometry.js -> dialects.js` chưa nằm allowlist. Đối chiếu tại worktree `/work/nxxdf-base`, cùng Node/loader, `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs`: 3 pass / 2 fail, exit 1 (`E/base_preexisting.txt`, `.exit`, `preexisting_test_hashes.json`). Không sửa hai lỗi nền này.

Audit phạm vi dùng WRITE_SET **NXXdF** hiện tại; packet NXXd cũ có newOnly và không cho CSS nên không dùng các điều kiện phạm vi đã hết hiệu lực đó. `node "$E/audit.mjs"` tái dùng `scopePattern` của packet và kiểm byte ngoài `detail()`, render/signature, likes text nodes và 45 tệp bảo vệ, gồm contacts/projection/NX45/G12/I1. Kết quả PASS, 5 tệp đúng scope; Activities tabs, chess host API v1 và fishing/kite không đổi. Brands dùng nguyên `node /work/attach/NXXd-in/audit.mjs brands "$BASE"`: PASS, 0 hits. `git diff --check` đạt. Chi tiết: `scope.txt`, `scope.json`, `diff_stat.txt`, `brands.txt`, `final_source_hashes.json`; self-review được chốt sau cổng cuối. Không có dependency/asset hoặc thay đổi ngoài allowlist.


Lượt selected đầu chạm timeout **1.800s**, exit **124**, không có dòng tổng kết TEST_SELECT (`E/selected.txt`, `.exit`). Root: 323 tests, 319 pass / 2 lỗi nền / 2 skip; v2: 453 tests, 452 pass / 0 fail / 1 skip. Ba tệp pages đầu đã hoàn tất; hai tệp `nx83_release_fixture_lifetime` và `rel2_release_blockers` bị ngắt giữa chừng. `execution_plan.json` ghi 68/80 tệp xong và 12 tệp còn lại (2 pages + 9 other + 1 server), đường dẫn server giữ tiền tố `server/` khi đưa vào `runTests`. Không coi lượt đầu bị timeout là đạt.

Chạy tiếp chỉ phần chưa hoàn tất bằng bộ chạy primer, không đổi concurrency hoặc nới assertion:

```sh
timeout 1800s node --input-type=module > "$E/selected_remaining.txt" 2>&1 <<'JS'
import fs from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const tests=JSON.parse(fs.readFileSync('/work/evidence/nxxdf/remaining_tests.json','utf8'));
process.exitCode=runTests(process.cwd(),tests);
JS
```


Continuation exit **0**, đã chạy đủ 12 tệp còn lại: pages 22/22, other 104 pass / 0 fail / 14 skip, server 5/5. Dòng nguyên văn (chỉ continuation, không phải tổng giả cho lượt timeout):

```text
TEST_SELECT pass=131 fail=0 files=12 ms=893760 skip=14
```

`E/coverage_manifest.json` đối chiếu đủ **80/80 tệp**: root 32 + v2 33 + pages đầu 3 + pages tiếp 2 + other 9 + server 1, không thiếu/thừa. Các skip có sẵn thuộc dữ liệu/lịch sử/asset hoặc môi trường host; không thay test cũ, không dùng skip chứng minh chức năng. NX116/NX45 và A5 không skip. Hai lỗi root đã xác nhận có sẵn trên BASE; không có lỗi assertion mới trong phạm vi. Commit mã: `525b44c` — `NX116: gọn thẻ Hôm nay và Sở thích của người quen`.

Cổng mặc định được chạy sau commit `41b2867` bằng `node /work/attach/primer/accept_check.mjs --tag NXXdF --report docs/NX116_REPORT.md` (kèm `--out` để lưu JSON). Giữ timeout/concurrency/test discovery mặc định, không dùng `--no-tests`. Kết quả **exit 1**, `ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout`: selector vẫn chọn 80/1321, full=false, bị SIGKILL sau **2.099.783ms** (giới hạn pha test 2.100s), đã tới nhóm other nhưng chưa có summary TEST_SELECT. Không có lỗi todo/skip mới, scope, Provides hoặc uncommitted. Bằng chứng nguyên vẹn: `E/accept_check.txt`, `.json`, `.exit`.

**F1–F3 PASS; nghiệm thu tổng thể PARTIAL.** Lượt đầu timeout và coverage chạy tiếp không thay thế được cổng nguyên lượt. GO ứng viên đã được rút lại; không nới timeout, đổi selector/concurrency hay sửa test ngoài scope. Không còn sửa chức năng được yêu cầu; phần chưa đạt là thời hạn của cổng kiểm tích hợp, tương tự giới hạn đã ghi ở NXXd. `E/self_review.md` chốt từng F1–F3/gate và diff stat cuối. Sau commit trạng thái này chạy lại cùng cổng mặc định để xác nhận báo cáo PARTIAL hợp lệ (`E/accept_check_partial.*`); ở PARTIAL công cụ không chạy lại selected, nên kết quả đó không chứng nhận cổng test đã đạt.

STATUS: PARTIAL
