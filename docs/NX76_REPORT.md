# NXRc / NX76 — Phone fixture ownership and online readiness

Bản sửa chỉ nằm trong năm tệp hiện hữu được cho phép cùng regression/fixtures NX76. Chưa đạt GO: chiến dịch 20 isolated + 20 contended cho mỗi entry không vừa ngân sách đo trên hộp và lease owner; hai lượt selector đầy đủ còn lỗi, dù lượt cuối giữ đủ21 ca gốc và8 regression xanh. Không giảm số lượt để tuyên bố đạt.

Source facts: `befe55662fe198a2a87de5d15e347495db5896dc`. Source SHA và flattened root BASE của hộp: `46f162c89398cc89e112c48a5fee844af61f2a9c`. Mọi hash attachment trong manifest và whole-file source anchors khớp; bằng chứng: `/work/evidence/nxrc/input-checks.json`. Job bắt đầu 2026-11-10T18:58:55Z; deadline tuyệt đối 22:58:55Z. Owner duy nhất bắt đầu 19:04:17.450Z; hạn sửa mã 19:34:17Z, kiểm browser 21:24:17Z, cleanup 21:34:17Z, lease 21:44:17Z.

## Nguyên nhân đã tái hiện

Trước khi sửa tệp hiện hữu, regression gọi `runChild` thật và tiến trình con tự tạo có hậu duệ detached mượn CDP thật. `base-red/output.tap` có 6 ca: 1 pass, 5 fail, exit 1, không signal. Launcher đã exit nhưng `runChild` đã resolve trong khi hậu duệ còn chờ release để kiểm owner. Timeout cũng trả về khi hậu duệ detached còn sống. Owner được giữ sống xuyên suốt và các fixture tự dọn hậu duệ trong finally; không giả lỗi CDP, không launcher browser thứ hai. Đây là lỗi sở hữu/thứ tự cleanup tái hiện được; chưa chứng minh nó là nguyên nhân của mọi lỗi CI lưu trữ.

Queue dùng G8/PGlite thật: buy/open/join thành công, `queues.k1=1`; DTO fixture thiếu `ports.account` trong khi net có account. `shop4.js` báo `account_changed`, QueueCard vắng mặt. Sau khi thêm captured account vào DTO do fixture sở hữu, cùng consumer dựng QueueCard thật, rời k1 bằng đúng một request UUID và replay receipt thật. Không sửa producer, không `params.api` bypass ở ca online queue. Injection clock, command routing và request recording gốc giữ nguyên.

Regression còn chứng minh setup đã nhận DB nhưng không close khi setup về sau lỗi; disposer lỗi đầu tiên ngăn các disposer còn lại và concurrent dispose gọi lại callbacks. Fault injection chỉ bao acquisition/disposal fixture; DB và engines vẫn thật. Sau sửa, cleanup được đăng ký trước setup, memo hóa, awaited, thử mọi callback và trả toàn bộ lỗi. Cùng lịch contended và seed nx76:76:01 tại borrowed-session-ready, matched-base có8 ca/pass2/fail6, exit1/signal null; matched-final8/8 pass, exit0/signal null. Cả hai competitor exit0, cleanupErrors[], reap.remaining[]. Bằng chứng matched-red-green.json xác nhận cùng command/stage/case/seed và hash regression6421e29e8c6a22a5a9e3bbd553a1520503a31cd3f0815ab35c8c75d9e9865a2a.

Một kỳ vọng mới trong regression viết nhầm `undefined` sau queue_leave đã được sửa thành giá trị hợp đồng chính xác `0`; giữ lần trượt đầu và chạy lại old consumer bằng đúng Git bytes, với SHA-256 từng module trong log loader. Một race trong code quan sát `/proc` của regression được sửa bằng một snapshot duy nhất. Không bỏ/giảm assertion gốc.

## Bản sửa và assertion map

- `tests/v2/fixtures/nx08/child.mjs`: giữ owner qua toàn bộ descendant checks; timeout/cancel TERM rồi KILL sau 3 giây, đợi close/descendant exit, lưu ownership/errors; after hook đợi mọi client rồi mới dọn session. Borrowed session không gửi FINISH. Lưu caller NX08_OUT trước bootstrap và phục hồi sau readiness; fixed TAP đi vào thư mục lượt riêng.
- `tools/qa/i1d_server.mjs`: readiness DTO có account capture cùng request account; cleanup trước setup, awaited, idempotent, mọi lỗi hiển thị. Identity override trong online test capture account khi tạo DTO.
- `tests/v2/nx08_phone_contract.test.mjs`: giữ đủ ba child paths và catalogue negatives; thêm kiểm fail/todo/signal/nested TAP.
- `tests/v2/i1d_swap.test.mjs`: giữ đủ 12 app/component và vòng 5 turn; cleanup view trước DOM restore và authority.
- `tests/v2/i1d_online.test.mjs`: giữ đủ năm tên TAP, QueueCard/position/leave/zone/UUID, vote/cups/service/till, unlinked/solo negatives, rejected-load retry, identity-switch loading và lost-completion receipt. Thêm VI queue, success replies, real receipt replay. Các vòng 8 và 300 turn, clock advance 300000 không đổi.
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`: delayed borrower, timeout detached, actual G8 QueueCard, aggregate cleanup errors, real setup fault, real failed disposal, cancellation, spawn error. Fault cases phải pass assertions; không chấp nhận failing nested target làm green.


Retained assertion locations trên mã cuối:

| Nhóm | Vị trí giữ lại | Count/negative |
|---|---|---|
| NX08 cups/fleet/catalogues + catalogue negatives | tests/v2/nx08_phone_contract.test.mjs:7, :14, :20, :23 |4 top-level; nested96/4/7; no skip/cancelled/fail/todo |
| Nine solo swaps | tests/v2/i1d_swap.test.mjs:11, :25 |9 components,5 turns mỗi ca |
| Service/till/cups swaps | tests/v2/i1d_swap.test.mjs:29, :44 |3 components; tổng12 |
| Online G8 | tests/v2/i1d_online.test.mjs:15, :18, :22, :24 |position1, actual QueueCard, one leave,k1,UUID; VI/EN/replay thêm |
| Online G17/G11 | tests/v2/i1d_online.test.mjs:28, :32, :36, :40, :43 |no career rank, vote/cup/service/till real effects |
| Unlinked/solo/retry | tests/v2/i1d_online.test.mjs:47, :48, :50, :51, :54 |locked/solo cards, no authority calls, error/retry |
| Identity switch/lost completion | tests/v2/i1d_online.test.mjs:56, :60, :63, :69 |clear prior snapshot, skeleton, same receipt, one delivery |
| New lifecycle/cleanup assertions | tests/v2/nx76_phone_fixture_ownership.test.mjs:26, :42, :52, :75, :82, :88, :98 |8 top-level cases; disposal faults asserted |

## Commands, attempts và đo lường

Tất cả raw logs, state JSON, process ownership, timings, exit/signal nằm ở `/work/evidence/nxrc/`; không commit. `run.py` ngoài repo là supervisor/subreaper đo RSS tổng cây, bounded TERM/KILL, reaps adopted descendants và ghi memory.current/peak/events của cgroup. Parent RSS không được dùng thay job peak. 50 ms sampling có thể bỏ lỡ spike; RSS cộng có thể đếm chung trang bộ nhớ. Không diễn giải số đo Chromium CPU thành hiệu năng render/GPU.

Các lệnh test dùng `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1` với entry đầy đủ. Mỗi attempt có command nguyên văn trong summary. `base-i1d-cycle`: 17 ca, 16 pass/1 QueueCard fail, 46.390 s. `base-phone-cycle`: 4/4 pass, 111.212 s; nested cups 96, fleet 4, catalogues 7, đều 0 fail/skip/cancelled/todo. Đã copy fixed logs khỏi session ngay sau old consumer, trước khi tên có thể bị ghi lại.

`targets`: 21/21 pass, 239.365 s; `final-regression-2`: 6/6 pass, 51.366 s. Những lần này có chồng lấn chẩn đoán, không dùng làm kết luận isolation/performance. `base-red-8` và `base-red-final`: 8 ca, pass2/fail6; cancellation là behavioral red bổ sung. `final-regression-8`: 8/8 pass, 55.987s. Measurement đầu có lỗi code quan sát /proc do đọc hai snapshot; giữ failed attempt, sửa bằng một snapshot. Measurement driver đầu trả0 dù row incomplete; đã sửa propagation exit, không coi lượt đó là batch đạt. `final-regression-identical`: cùng regression cuối, 8/8 pass, 77.800s, exit0/signal null; `identity-dto`: 1/1 pass, capture account không chạy theo net identity về sau. Tất cả supervisor summaries lúc này có live0/zombies0. Measurement contended hoàn tất4 entries: phone316.842s, swap35.156s, online48.663s, ownership59.795s; tất cả exit0/signal null, nested TAP đủ, competitor exit0, không forced cleanup, remaining[]. Đây là4 pilots, không160 campaign attempts. Pilot phone đã load lịch checkpoint trước sửa; không dùng để tuyên bố cùng phiên bản base/final, cặp matched-ordering riêng ở trên dùng lịch cuối. Measurement tài nguyên có chồng lấn các lệnh độc lập và không phải isolated acceptance. Mọi lần lỗi vẫn giữ nguyên; không retry ẩn thất bại.


Toàn bộ attempts được lập chỉ mục tại `attempt-index-detailed.json` (command, seed hoặc nhãn unavailable, elapsed, exit/signal, TAP counts, RSS, cleanup); không thay failed attempt bằng lần chạy lại. Bảng dưới gồm supervisor và các entry bên trong measurement/matched pair, vì vậy không cộng số hàng thành campaign repetitions. Mỗi directory giữ raw/nested logs riêng. Seed mới của lịch là `nx76:76:01`; các test gốc giữ RNG/UUID của chúng, không gán seed hồi tố. Những snapshot môi trường và /tmp của lượt chẩn đoán đầu không có dữ liệu được đánh dấu unavailable.

| Evidence directory | s | pass/fail/tests | exit / signal |
|---|---:|---:|---|
| accept-selected | 1001.604 | selected (literal ở dưới) | 1 / None |
| acceptance-initial | 0.432 | driver/probe | 0 / None |
| base-i1d-cycle | 46.39 | 16/1/17 | 1 / None |
| base-phone-cycle | 111.212 | 4/0/4 | 0 / None |
| base-red | 33.336 | 1/5/6 | 1 / None |
| base-red-8 | 53.084 | 2/6/8 | 1 / None |
| base-red-corrected | 57.339 | 1/5/6 | 1 / None |
| base-red-final | 59.38 | 2/6/8 | 1 / None |
| evidence-checks | 0.731 | driver/probe | 0 / None |
| final-regression | 38.955 | 5/1/6 | 1 / None |
| final-regression-2 | 51.366 | 6/0/6 | 0 / None |
| final-regression-8 | 55.987 | 8/0/8 | 0 / None |
| final-regression-identical | 77.8 | 8/0/8 | 0 / None |
| identity-dto | 25.337 | 1/0/1 | 0 / None |
| matched-base/01-ownership | 60.007 | 2/6/8 | 1 / None |
| matched-base-ordering | 60.172 | driver/probe | 1 / None |
| matched-final/01-ownership | 62.216 | 8/0/8 | 0 / None |
| matched-final-ordering | 62.375 | driver/probe | 0 / None |
| measure-contended-final | 460.693 | driver/probe | 0 / None |
| measure-final | 289.207 | driver/probe | 0 / None |
| measured-contended-final/01-nx08 | 316.842 | 4/0/4 | 0 / None |
| measured-contended-final/01-online | 48.663 | 5/0/5 | 0 / None |
| measured-contended-final/01-ownership | 59.795 | 8/0/8 | 0 / None |
| measured-contended-final/01-swap | 35.156 | 12/0/12 | 0 / None |
| measured-final/01-nx08 | 175.106 | 4/0/4 | 0 / None |
| measured-final/01-online | 37.69 | 5/0/5 | 0 / None |
| measured-final/01-ownership | 41.195 | 7/1/8 | 1 / None |
| measured-final/01-swap | 35.106 | 12/0/12 | 0 / None |
| repeat-reject-reduced-count | 0.372 | driver/probe | 1 / None |
| targets | 239.365 | 21/0/21 | 0 / None |
| test-select | 1322.418 | selected (literal ở dưới) | 1 / None |

Các lỗi driver/probe không tính behavioral red: measure-final wrapper từng trả0 dù nested ownership exit1; final-regression đầu5/6 do kỳ vọng mới sai undefined/0. Cả lỗi, raw output và lần sửa đã giữ. Không có timeout/signal nào bị gọi là bằng chứng OOM.

## Chiến dịch 20+20 và ngân sách

`repeat.mjs --mode isolated|contended --runs 20 --out <new-dir>` tạo fresh Node process, giữ loader gốc, một entry mỗi lần; contended có đúng một competitor kiểm owner tại readiness boundary được giữ bằng handshake. Cùng seed/schedule có thể chạy với archived source qua loader đọc đúng Git bytes. Harness kiểm đủ tên/count TAP, nested logs, exits, owned descendants và memory. Đầu ra đã tồn tại bị từ chối; batch thiếu 80 attempts phải fail, không resume/retry che lỗi. Regression không gọi repeat, không mở browser riêng.

Measurement có một entry mỗi lần trong runner; các lệnh chẩn đoán độc lập có chồng lấn và được ghi rõ, nên không tính là isolated acceptance. Entry phone qua runner mất 175.106 s. Cả 40 lượt phone đã cần 7004.24 s; ba entry khác và hai selected runs chưa tính. Budget lưu cả 40 chu kỳ, competitor, hai selected caps 1800 s, implementation và reserve review/report 1800 s trong `budget.json`. Không đủ lease owner; không bắt đầu batch đã biết không thể hoàn thành. Measurement không được tính thay campaign 20+20.

| Entry | Isolated bắt buộc | Contended bắt buộc | Kết quả campaign |
|---|---:|---:|---|
| NX08 phone | 20 | 20 | Chưa chạy đủ; PARTIAL |
| I1d swap | 20 | 20 | Chưa chạy đủ; PARTIAL |
| I1d online | 20 | 20 | Chưa chạy đủ; PARTIAL |
| NX76 ownership | 20 | 20 | Chưa chạy đủ; PARTIAL |


Container memory.peak ghi5409247232 bytes (5158.66MiB), memory.max6979321856 bytes; events oom=0,oom_kill=0,max=0. Peak này gồm controller/cache/owner và các lệnh độc lập trong container, không phải chỉ parent RSS. Hai selected process trees lần lượt peak2298.50/2271.53MiB, không gồm owner riêng; measurement có `aggregateWithOwnerTreeRssPeakBytes` tính owner cùng thời điểm. Whole-job aggregate RSS xuyên các supervisor độc lập không có số đo đáng tin, không cộng các maxima riêng để tạo số giả. Owner tree hiện11 processes,1177.29MiB tại snapshot19:51Z; đây là snapshot, không phải peak. `resource-review-mid.json`, per-attempt summaries và `budget.json` ghi rõ phạm vi/unavailable. Không có trusted-host admission/RSS lịch sử CI hay real-GPU measurement.

## Selector, contracts, scope và cleanup

Preview JSON của cả hai lượt xác nhận `full=false`,30 entries; chạy nguyên tập được chọn, không filter hoặc full suite. Lệnh nguyên văn: `node /work/attach/primer/test_select.mjs --base 46f162c89398cc89e112c48a5fee844af61f2a9c --run`, cap1800s mỗi lượt, clear NODE_TEST_CONTEXT. Chỉ tiêu selected-green **FAIL**.

```text
TEST_SELECT pass=272 fail=16 files=30 ms=1319903 skip=20
TEST_SELECT pass=273 fail=15 files=30 ms=999258 skip=20
```

Lượt đầu exit1/signal null,1322.418s; lượt hai exit1/signal null,1001.604s. Cả hai hoàn tất, không timeout, supervisor live[]/zombies[]. Lượt cuối có21 ca gốc+8 regression xanh, nested cups96/fleet4/catalogues7 xanh và không skip/todo/cancelled ở focused entries.20 skips của những entry được selector chọn khác vẫn được báo nguyên trạng. Raw output ở `test-select/output.tap` và `accept-selected/output.tap`; đuôi `.tap` của hai tệp này là tên evidence: selector read-only cấu hình spec reporter, không phải raw TAP. Direct tests, child logs và repeat attempts dùng TAP. Summary/names/failures của selector được giữ, không giả tái tạo TAP đã không phát ra.

Lượt đầu NX08 trượt thật tại G9 `960-en-day/stored`: nút Assign to slot cao42.67999267578125px so với44px. Lượt sau đạt không xoá lỗi trước; producer/render/CSS nằm ngoài allowlist. Không đổi tolerance, sleep hoặc assertion, không miễn trừ owned failure. G3a/G3c current probe và NX21 trượt NX21_CRANE_LAYOUT390x844 (predictor clipped), positive controls, source export và proof matrix. E10 báo host path trong tests/npc5/nk1b.test.mjs. Đây là các lỗi chưa khép, không tuyên bố kế thừa để được GO. `selection-result.json` và `selection-second-result.json` giữ nguyên hai tập lỗi.

Static acceptance scanner từng nhầm trường DTO `todo` là option node:test; commit539bab7 đổi thành `todoCount`, vẫn giữ count và assertion0; `todo-skip-final.json` không có hit. Acceptance sau commit với `--no-base-rerun` trả ACCEPT_SUMMARY ok=1 status=PARTIAL, tests:null. Read-only accept_check.mjs chỉ thực hiện tests/Provides/scope khi status GO; exit0 này chỉ xác nhận nhánh PARTIAL, không chứng nhận test xanh. Đã dùng ngân sách lượt selected thứ hai độc lập và đầy đủ thay vì đổi verdict để ép checker chạy.

Audit local:26 đường dẫn allowlist,8037 tệp protected không đổi hash,0 brand hit; `scanBrandText(file,text)` gọi trên từng tệp đổi, không exemption.12 REQUIRES và Provides LAST-line regex dùng JS m đều khớp. NOIBO_MERGED NX08/NX34a/I1dFUFU do host xác minh; lịch sử flatten của hộp không chứng nhận các log gates này. Không sửa shared DOM/NXIb, runtime/CSS/data/packages/locks/CI; `protected-key-hashes.json` giữ riêng các anchor bị cấm. Diag/render không áp dụng vì world không đổi.

Owner duy nhất được giữ qua hai selected runs và acceptance trước dừng (`accept-before-stop.json`,exit0/statusPARTIAL/tests:null). FINISH gửi20:03:08Z; session-stop20:03:18.687Z và owner supervisor exit0/signal null sau3541.348s, không timeout. Một native-start/một native-exit; Chromium native exit0/signal null lúc20:03:08.837Z.38 connected/38 disconnect, mọi disconnect ownerAlive:true. Không restart hoặc launcher native thứ hai.

Unchanged session.mjs finally gửi TERM cho group game-shot, chờ10s rồi dùng fallback SIGKILL cho tiến trình game-shot chưa exit. Vì vậy session-stop ghi signalSIGKILL; đây là cleanup có chủ đích, không phải spontaneous failure/OOM. Browser đã exit0 trước fallback. Supervisor reaps hậu duệ:live[]/zombies[]. Census cuối so khớp1908 PID+start identities từ mọi ownership/supervisor record:remaining[]. Static server38131 và CDP44785 đều ECONNREFUSED111. Profile /tmp do native-start ghi được xoá chỉ sau khi owner/hậu duệ đã exit; retained evidence không xoá. Bằng chứng:cleanup-before-finish.json,cleanup-final.json,owner-run/summary.json,session/session-stop.json cùng owner/client logs. Cleanup20:04Z sớm hơn hạn21:34:17Z; browser checks kết thúc20:00Z sớm hơn21:24:17Z.

Sequential outputs có20 fixed logs/negative-results trong5 thư mục riêng, gồm targets, hai measurements và hai selector states;sequential-log-retention-current.json ghi path/size/SHA256. Old-consumer fixed logs được copy ngay sau chạy; metadata/logs owner không bị ghi đè. Client chỉ đóng context/connection mượn. Early /tmp inventories không có dữ liệu không được suy ngược thành sạch; temp-inventory-mid.json gắn nhãn unavailable, còn cleanup cuối quan sát trực tiếp đầy đủ recorded identities.

Code commits e926ea41fdd12284f5ead6aecd4beb559be0f7c3 và539bab77c35a14ad6042e06c75b791b1e0ef2b15 hoàn tất trước owner+30min; fbdcb63 ghi hai selector results. Mọi commit dùng chủ đề NXRc tiếng Việt và Co-Authored-By yêu cầu; không push/amend/rewrite. Sau commit báo cáo cleanup, preview JSON lần cuối vẫn phải full=false rồi chạy lệnh supplied acceptance với --no-base-rerun, kết quả lưu accept.json. Vì verdict PARTIAL, checker không mở browser/chạy lại selected; hai lượt selected riêng ở trên là bằng chứng test, không dùng exit0 của checker để nói GO. `/work/evidence/nxrc/self_review.md` đối chiếu từng acceptance item; campaign160 attempts và selected-green vẫn FAIL. Không thay CI policy/serial.json, không có serial-policy proposal vì không có thay đổi policy hay trusted-host admission measurement.

Lessons: `close` của launcher không chứng minh detached descendants đã xong; registry owns shared owner, view owns borrowed handles. DTO account và request phải cùng capture. Cleanup phải đăng ký lúc acquisition, giữ tất cả lỗi và không dựa vào assertion đạt. Bootstrap có thể thay output directory; per-attempt evidence cần phục hồi rõ ràng. SIGKILL/retry CI chỉ là dữ kiện, không phải chẩn đoán OOM/admission. Không sửa policy CI trong hộp; không đề xuất thay serial policy khi chưa có trusted-host measurement.

STATUS: PARTIAL: chưa đủ160 lượt20+20 trong owner lease; hai selected runs còn lỗi, gồm G9 producer bị cấm sửa ở lượt đầu.
