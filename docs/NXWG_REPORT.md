# NXWG — shared G11 service-work kernel

Kernel và hồi quy đã hoàn tất; trạng thái bàn giao còn thiếu bằng chứng lịch sử merge trong snapshot một commit.

Base admitted: `1dd9d42aa40f7399f1a2a5731d91e67a58a490b0` (snapshot một commit). Source pinned: `be619be7265ce107524cb4ee895279c330269e7e`. SHA256SUMS đầu vào và 17 hash producer khớp; 11 Requires và 4 Provides đạt. Bằng chứng `/work/evidence/nxwg/`; mọi lệnh acceptance và exit được ghi trong `commands.jsonl`. Không cài dependency, dùng mạng, trình duyệt, tác tử con, push hay deploy.

## Phạm vi và binding APPROACH_NXW

Thay đổi chỉ gồm `server/src/game/v2/service_work.js`, hai dòng 30/36 của `server/test/i1b_boot.test.js`, các `server/test/nxwg_*.test.js` mới và báo cáo này. Binding deviation được duyệt là kernel dùng chung và hai assertion provider động; không thêm feature thật, sửa loader, danh sách I1 hay adapter hiện hữu. Provider thật repair/photo/tour và hiệu ứng sản phẩm thuộc các gói NXWc/d/e tiếp theo; fixture chỉ được tiêm bằng registry.

## Hợp đồng consumer

Feature phải `if(ctx?.enabled===false)return;` trước mọi truy cập app. Có thể `await i1Server(app).jobs()` để lấy tables/plugins; sau đó tạo host và work. `createServiceWork` không đăng ký route, provider hoặc timer. `registerServiceProvider(app,kind,p)` đăng ký ngay khi `v2services` đã có; nếu chưa có thì `i1Server(app).link('svc_'+kind, async()=>...)`. Không chờ `whenI1Ready` trong register. Lookup `tourPhoto`, jobs4Service, authority, social, talent và các dịch vụ khác thực hiện trong operation/callback.

Constructor: `{app,kind,jobId,reservedJobId,host,tables,makeInnerTask?,extraIds?}` trả facade frozen; cấu hình sai ném `TypeError('service_work_dependencies')`. Mapping cố định `repair/sua_xe/svc_repair`, `photo/chup_anh/svc_photo`, `tour/huong_dan/svc_tour`. Host là G6/G2 `createJobHost` với plugin thật. `extraIds` mặc định `[]`, photo cho phép `['photoId']`. Callback server `makeInnerTask({app,q,kind,jobId,taskId,sellerId,buyerId,target,seed,rank,ctx,host,tables,now})` trả đúng offer `{jobId,rank,seed,task,minDurationS,roles}` của `host.makeOffer`; callback có thể chỉnh context G6 theo target đã xác minh. Callback chỉ dùng `q` cho DB. Không có callback thì dùng host.makeOffer trực tiếp với context/rank/seed do server cung cấp.

Các port dùng transaction `q` của G11; không tự mở transaction, đọc app.db hay gọi authority.context bên trong q:

| Port | Input | Result | Ghi DB |
|---|---|---|---|
| `readForQuote(q,input)` | `{sellerId,buyerId,target,kind?,now?}`; target chứa `task_id`, now từ G11 bị bỏ qua, dùng giờ server | `{taskId,kind,jobId,buyerId,target,expiresAt}` | Không, kể cả binding |
| `bindOpenOrder(q,input)` | `{sellerId,taskId}` | `{taskId,orderId}` | Chỉ gắn một order đang mở đúng người mua/người bán/kind/target vào wrapper; gọi từ submit |
| `readVerified(q,input)` | `{order}`; order SQL hoặc G11 output, tối thiểu `{id}` | `{taskId,orderId,quality,seconds,afkMs,modifiers,hasVenue,extraIds}` | Không |
| `consume(q,input)` | `{order}` | `{taskId,orderId,consumed:true}` | Chuyển reservation thành done, wage/xp/job_xp/active_seconds=0 |

G11 provider consumer dùng `jobId:()=>jobId`, `quote` gọi readForQuote rồi tính giá thật theo target; `verify(q,order)` gọi readVerified(q,{order}); `deliver(q,order,payment)` gọi consume(q,{order}) và hiệu ứng thật cùng q. Bất kỳ lỗi nào sau consume phải rollback cả transaction G11. Không có sổ cái, XP hay bus payment trong kernel. Chính G11 ghi `svc_buy`/`svc_wage`, counter, log và receipt.

## HTTP và shape chính xác

`registerServiceWorkRoutes(app,work)` là chỗ duy nhất cài `POST /v1/services/<kind>/work`. Route là literal; router hiện hữu chấp nhận thêm dấu `/` cuối, không match suffix. `bodyLimit=256*1024`. Mỗi app dùng chung limiter cho các work route: rate=2 request/giây, burst=15, max=20000 account keys. Identity copy policy G11: Bearer tối đa4096 ký tự, auth.verifyAccess, subject UUID →401; limiter →429; account active và age `16-17` hoặc `18+`, authority.canPlay=true và chưa daily limit →403 (thiếu authority →503). Seller lấy từ token, không nhận từ body/query.

Request chỉ có các trường sau, mọi trường thừa/thiếu bị400:

```js
{action:'prepare', buyerId:uuid, target:{/* scalar target */}}
{action:'submit', taskId:'j4:<uuid>', events:[/* original G6 events */]}
// Photo configured with extraIds:['photoId']:
{action:'submit', taskId:'j4:<uuid>', events:[/* G6 events */], photoId:'photo_id'}
{action:'cancel', taskId:'j4:<uuid>'}
```

`target`: tối đa7 key (thêm task_id do consumer khi quote/start thành8), JSON≤256 byte; key snake_case tối đa32 ký tự, value số hữu hạn hoặc chuỗi `[a-z0-9_.:-]{1,64}`. Cấm prototype keys, task_id từ prepare và các key authority score/quality/time/rank/payment/wage/xp/seed/timestamps. Provider consumer vẫn sở hữu kiểm tra target thật và quyền với asset/ảnh. `photoId` chỉ là ID bằng chứng đính kèm đã đóng băng sau submit; không tự chứng minh upload/ownership. Events qua giới hạn G2, không nhận chất lượng, thời gian ca hoặc số tiền từ client.

Các method phục vụ route là `await work.prepare(sellerId,{buyerId,target})`, `await work.submit(sellerId,{taskId,events,...extraIds})`, `await work.cancel(sellerId,{taskId})`; sellerId luôn là actor server đã xác thực. Chúng sở hữu transaction riêng và không được gọi bên trong q của G11.

Response200 prepare:
```js
{taskId,kind,jobId,buyerId,target,task:innerTask,rank,seed,acceptedAt,expiresAt,minDurationS:innerMin}
```
Response200 submit:
```js
{taskId,kind,orderId,submitted:true,valid:true,quality,verifiedMinutes,submittedAt,replay:false}
// Exact replay while reservation/order are live returns the same fields, replay:true.
```
Response200 cancel: `{taskId,status:'cancelled'|'expired'}`; repeated cancel returns that status. Error JSON: `{error:code}`. Các ID lowercase UUID; taskId public `j4:<uuid>`; mọi timestamp là UTC ms, seconds/phút theo tên.

## Dữ liệu, khoá và lỗi

prepare warm authority/playtime trước db.tx, khoá accounts active theo thứ tự ID, lấy giờ server sau khi đã lấy khoá, kiểm lại account/age/playtime/session/accepted position. Context có port contextInTx/usedTodaySInTx thì mọi operation, kể cả các port chỉ nhận q, đều dùng q-aware port; prepare/submit/cancel dùng snapshot authority đã warm khi producer chưa có port q-aware. Các port nhận q dựa vào authorization của G11 ngoài transaction, rồi kiểm lại account/age, playtime đã persist và session identity/freshness bằng q; chúng chỉ gọi contextInTx/usedTodaySInTx nếu có. G6 jobs3/jobs4/mixed và G19 talent_work_slots cùng loại trừ; ca_tau accepted đã quá hạn vẫn do producer sở hữu. Unique accepted index bảo vệ prepare cạnh tranh. Huỷ chỉ cần seller còn hợp lệ, không giữ slot khi buyer disconnect/deleted. Expiry không cần timer: prepare/submit/cancel và listOffers của G2 expire tại `expires_at<=now` giải phóng accepted.

Reservation `v2_jobs4_task`: job_id=`svc_<kind>`, group_id=NULL, status=accepted; wrapper chính xác `{kind,version:'g11.service-work.v1',buyerId,innerTask,boundOrderId:null}`. accepted_at=server time; expires_at=accepted+ORDER_TTL_MS (1800000 ms từ G11); min_duration_s=(expires-accepted)/1000=1800. Inner minimum tách vào settlement_context, cùng target/hasVenue và proof. Ordinary listOffers chỉ tạo offered rows cho ordinary jobId, không va unique live index. G2 finish trước expiry bị minimum reservation chặn; tại/sau expiry bị status chặn; sau consume chỉ trả stored replay và không trả lương/bus event.

Quote chỉ đọc. Submit sau start mới tìm order mở chưa hết hạn; lấy toàn bộ open presence orders của seller và open orders của reserved buyer, yêu cầu đúng một order và target/task/buyer/kind/jobId khớp. Competing/foreign/rebound order bị từ chối. verifyTask nhận job_id ordinary, innerTask và innerMin; wrapper/reserved job/minimum reservation không vào scorer. Future/AFK/too-short/forged log bị từ chối. Lưu evaluation/events_hash/submitted_at/result một lần; settlement_context giữ eventsJson từ JSON.stringify của original parsed events (không normalize/project/sort lại), SHA256 chuỗi đó và extraIds. Đây là bytes JSON của event đã parse, không bảo toàn whitespace toàn HTTP body. Replay đòi đúng chuỗi event và extraIds; thay key order cũng là changed replay.

readVerified đọc lại order từ DB, đối chiếu caller order/binding/target/expiry, chất lượng chính xác trong evaluation/result và cột numeric(4,3), hash gốc. Seconds=`max(0,min(verifiedMinutes*60,(submitted_at-order.created_at)/1000))`; đợi complete không tăng seconds. G11 vẫn clamp/floor lần nữa. Consume zero active_seconds tránh tính thời gian reservation lần hai trong G11 counters.

| HTTP/status | Code | Trường hợp |
|---|---|---|
|400|bad_request|body/action/target/taskId/events/extraIds sai|
|401|unauthorized|token/subject sai|
|403|not_eligible|account/session/playtime/slot/expiry/short minimum không hợp lệ|
|403|invalid_evidence|G6 evaluator từ chối log hoặc AFK|
|404|work_missing / order_missing|không có reservation đúng owner/kind/version hoặc open order|
|409|work_mismatch / order_mismatch|buyer/kind/target/task/order không khớp|
|409|order_conflict / order_bound / order_unbound|competing/rebound/chưa binding|
|409|work_unverified / work_consumed|chưa có proof hợp lệ hoặc consume lần hai|
|409|order_closed / expired|G11 đã huỷ/đóng/hết hạn|
|409|idempotency_conflict|changed replay|
|409|seller_busy|hai người không hiện diện gần nhau/cùng channel|
|409|work_slot_conflict|G19 talent slot đang chiếm|
|429|rate_limited|hết burst|
|503|service_unavailable|thiếu authority/G6 service hoặc task generation thất bại|

## Bằng chứng và giới hạn

Lỗi gốc lưu trong regression-base.txt: sorted đạt, reversed/shuffled thất bại `v2_feature_failed:svc_fixture`, cause `service v2services not provided`; không ERR_MODULE_NOT_FOUND. regression-base-tests-first.txt là toàn bộ bài hồi quy đầu tiên trước khi tạo production kernel. Sửa lỗi cleanup test ban đầu đã lưu trong regression-base-initial.txt, không thay production để làm đỏ.

Code/test checkpoint đã đóng băng tại `f105504673108b8f296b5f6383c487b47873af44`; SHA256 từng tệp trong `validated-source.json`, SHA commit bàn giao trong `final-head.txt`. Snapshot không chứa lịch sử NOIBO_MERGED; history-prerequisites.txt ghi rõ ba regex không thể kiểm lại trong clone một commit. Không tạo log lịch sử hoặc refresh pin. PGlite tuần tự chứng minh idempotency/rollback và các Promise cạnh tranh trên một DB serial, không chứng minh row-lock nhiều connection PostgreSQL. Dịch vụ chỉ online; đối chứng solo chỉ dùng G6/G2 task/scorer/time. Chưa có provider sản phẩm, số chủ dự án chưa chốt không được bịa. World/render không đổi: diag/waterbfs/screenshot N/A.

## Kết quả hồi quy và trace

`regression.txt`: 31/31 đạt, 0 skip/todo/cancelled (28 test NXWG và 3 test G6f được import từ fixture producer nguyên byte). `boot-orders.txt`: 6/6 I1a/I1b đạt, 0 skip/todo/cancelled. `selection.json`: 28/1315 tệp, `full=false`; JSON thu riêng stdout, thông tin chọn nằm `selection-info.txt`. Test selector cuối trên mã đã đóng băng kết thúc exit0, dòng nguyên văn: `TEST_SELECT pass=299 fail=0 files=28 ms=984339 skip=11`. Không chạy full suite.11 ca bỏ qua gồm R0_OV chưa đặt(1), Pages thiếu các Git object asset/audio(4), Mac-only environment(6); giữ nguyên, không tính là đã qua các gate tương ứng.

| Trường hợp | Bằng chứng thực tế |
|---|---|
| Boot | Registry thật sorted/reversed/shuffled, fixture đứng trước services và service_tour trong shuffled; registration hoàn tất trước listen, không đợi whenI1Ready từ feature; stop timers=0 |
| Flag off | Proxy không cho đọc bất kỳ property app; fixture return ngay. Boot thật V2=false không tạo work/provider/route; HTTP404 và stop timers=0 |
| HTTP identity | Token thiếu/sai/quá4096 →401; request thứ16 trong burst →429, dùng chung limiter qua repair/photo; deleted →403; U18 daily3600s →403 |
| HTTP body | Trường seller/score/time/rank/payment ngoài hợp đồng →400; target quá dài →400; body vượt256KiB →413; suffix route →404 |
| G2/listOffers | Mỗi svc_repair/svc_photo/svc_tour cùng ordinary offered row tồn tại; GET jobs4 →200, finish reservation trước expiry →403; tại expiry không trả tiền; sau consume chỉ replay, không bus event |
| Task generation | Rank thật từ v2_job_xp: fixture800XP/level4 →tho; seed server, task không dùng client rank. Reservation minimum1800s; inner minimum repair240.7s/photo240.5s/tour240s |
| Evidence | Thiếu order/foreign task/forged part/foreign plugin/AFK/future/too-short bị từ chối, không submitted_at. Exact live replay giữ evaluation/result/timestamp, changed bytes hoặc photoId →409 |
| Binding | Quote không sửa row; buyer/target/kind/owner sai bị từ chối; order_open của buyer; hai open row →order_conflict, foreign seller →order_mismatch; huỷ order đã bind không cho rebound |
| Atomicity | Promise prepare2 lần chỉ1 thành công; consume2 lần chỉ1 thành công. Lỗi effect sau consume rollback task/effect/ledger. Cancellation và đúng expiresAt giải phóng slot |
| Slot isolation | Jobs3, accepted jobs4, mixed tour_photo, ca_tau quá hạn và talent_work_slots đều chặn prepare; ordinary/mixed/paid proof không thể đổi thành dịch vụ |
| Context | Authority được warm ngoài tx; thay session trong warm, q-aware canPlay=false hoặc usedTodaySInTx=3600 đều từ chối; appDb guard không phát hiện nested global DB call |

Trace tài chính repair (fixture giá6000, không phải đề xuất giá sản phẩm): sau submit, verified seconds230; chờ complete thêm15s vẫn230. Một transaction completion thành công và replay chỉ có `svc_buy=-6000`, `svc_wage=15572`, effect1; reservation `status=done,wage=0,xp=0,job_xp=0,active_seconds=0`. Effect1 là effect bảng test, không xác nhận sửa xe/ảnh/tour sản phẩm. Transaction effect_failure trước đó không để lại ledger/effect và task vẫn accepted. Hai phép consume trực tiếp cạnh tranh cũng chỉ một lần thành công; đây là PGlite serial.

Pair caps thật qua createServices và ledger G11: repair3 đơn/720s/tổng lương48750; photo2 đơn/480s/tổng32500; tour2 đơn/480s/tổng32500. Đơn tiếp theo bị pair_cap. Counter earnedToday của receipt sau bằng tổng lương đã trả trước; reservation active_seconds luôn0. Không ghi job4_wage và không tăng XP từ consume.

Solo twins: cả sua_xe/chup_anh/huong_dan dùng cùng seed/rank và tham số G6 now/gameHour/weather/soUnlocked với createSoloJobs4 thật; task và log được đối chiếu đầy đủ; quality1.25 và verifiedMinutes khớp kernel/G6 host. Photo case quality0.8 cũng khớp solo. Context account/session/position được từng host tự cấp; ca này xác nhận task, score và verified time, không chứng nhận hai object authority giống byte. G11 seconds chỉ tính phần nằm sau created_at của order: trường hợp order bắt đầu lúc submit cho0s; không nhận idle sau submit. Chỉ task/scorer/time có solo twin; không tạo service kernel hoặc wage dịch vụ trong solo.

Các parity case áp dụng gồm replay, rollback, quality_bounds, repair/photo/tour pair_caps, flag_off, reservation_minimum, consume, boot và auth. real_customer_bonus eat/ride và pair caps eat/ride nằm ở producer G11 hiện hữu, không thuộc kernel này; không đổi quy tắc hoặc nhận bằng chứng mới cho chúng.

## Lệnh nghiệm thu

Cwd `/work/repo`; `BASE=1dd9d42aa40f7399f1a2a5731d91e67a58a490b0`, `INPUT=/work/attach/NXWg-in`, `EVIDENCE=/work/evidence/nxwg`. Các biến trong bảng chỉ viết gọn; `commands.jsonl` lưu argv đầy đủ, thời điểm bắt đầu và exit của từng lượt, kể cả các lượt đỏ và lượt bị dừng. Started10:22:36Z, ngừng feature trước13:52:36Z, hard14:22:36Z; code/test chốt11:30Z.

| Lệnh (deadline giây) | Exit | Bằng chứng |
|---|---:|---|
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" inputs` |0|contracts-inputs.txt; SHA256SUMS9/9 |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" requires` |0|contracts-requires.txt;11/11 |
| `node "$INPUT/run-deadline.mjs" 120 node /work/attach/primer/test_select.mjs --base "$BASE" --json` |0|selection.json;full=false;28 tệp |
| `node "$INPUT/run-deadline.mjs" 1800 node /work/attach/primer/test_select.mjs --base "$BASE" --run` |0|test_select.txt;299pass/0fail/11skip |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nxwg_*.test.js` (shell mở rộng hai tệp) |0|regression.txt;31/31 |
| Cùng lệnh regression trước production edit |1 expected|regression-base-tests-first.txt; boot regression-base.txt2pass/2fail do order |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/i1b_boot.test.js server/test/i1a_coordinator.test.js` |0|boot-orders.txt;6/6 |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" provides` |0|provides-final.txt;4/4 |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/brand-changed.mjs" "$BASE"` |0|brand-final.txt;5 changed files,0 hits |
| `node "$INPUT/run-deadline.mjs" 60 git diff --name-status "$BASE"` |0|diff-name-status-final.txt |
| `node "$INPUT/run-deadline.mjs" 60 git diff --stat "$BASE"` |0|diff-stat-final.txt |
| `node "$INPUT/run-deadline.mjs" 60 git diff --check "$BASE"` |0|diff-check-final.txt |
| `node "$INPUT/run-deadline.mjs" 60 python3 "$EVIDENCE/audit_scope.py"` |0|allowlist-final.txt; chỉ5 paths, i1b chỉ30/36,16 producer nguyên byte |

Intermediate không được dùng để nhận final: `regression-base-initial.txt` lưu lỗi cleanup test đã sửa trước baseline hợp lệ; `regression-first-kernel.txt` giữ lượt kernel đầu đỏ. `test-select-initial.txt` exit124 được dừng có chủ ý để giữ PGlite tuần tự; lúc đó selector mới ở client, chưa có PGlite thứ hai. `test-select-round1.txt` có dòng nguyên văn `TEST_SELECT pass=243 fail=1 files=27 ms=979735 skip=11`: một assertion mới mong seller_busy nhưng readForQuote đã chặn reserved buyer bằng work_mismatch; sửa expectation đúng cổng và bổ sung order_open với reservation hợp lệ. `regression-round3.txt` sau đó30/30; final regression31/31. Lượt `test-select-pre-q-aware.txt` sau đó đạt298pass/0fail/28files/11skip, nhưng được giữ riêng vì hardening q-only ports xảy ra trong server phase. Bộ cuối thêm kiểm tra q-aware cho cả bốn port, regression31/31. Một lượt audit evidence đọc selection.json đang ghi dở gây JSONDecodeError (allowlist-helper-race.txt exit1); chạy lại sau khi JSON hoàn tất đạt0, giữ cả hai log. Không sửa test producer để che lỗi.

Các tệp cuối đúng allowlist: service_work.js mới, nxwg_boot.test.js mới, nxwg_work.test.js mới, i1b_boot.test.js chỉ dòng30/36 và báo cáo này. Sau commit chạy `node /work/attach/primer/accept_check.mjs --tag NXWG --spec /in/task.md --report docs/NXWG_REPORT.md`; log và exit ở accept-check.txt/commands.jsonl. Bản self-review cuối ở `/work/evidence/nxwg/self_review.md`.

## Các cổng chưa thể khẳng định

Ba REQUIRES_LOG sau không tồn tại trong clone admitted một commit: `^NOIBO_MERGED G6g(?:c|F|B)*\s`, `^NOIBO_MERGED G11FUFU(?:c|F|B)*\s`, `^NOIBO_MERGED I1bB(?:c|F|B)*\s`. `history-prerequisites.txt` và `requires-log.txt` exit1 ghi trace UNAVAILABLE; hash17 tệp là bằng chứng nội dung nguồn, không được coi là log merge. Không thay lịch sử, fixture hoặc upstream để lách cổng này. Bàn giao giữ PARTIAL vì provenance này, dù kiểm thử code đạt.

Handoff owner: đối chiếu ba marker trên ở lịch sử noibo đầy đủ; NXWc/d/e vẫn cần kiểm quyền target/asset/upload/photoId, giá niêm yết và hiệu ứng thật trong cùng q G11 theo hợp đồng kernel. Không suy giá sản phẩm từ fixture6000 hoặc bổ sung số liệu chưa được quyết định. GDD đã chốt photo20000–60000, tour miễn phí và caps3/2/2; kernel không quyết định repair cost hay quyền ảnh.

NX102 census không có trong source admitted và không được selector chọn; không có kết quả census mới để nhận. Mọi đường dẫn NX102 và baseline/fixture giữ nguyên. PostgreSQL nhiều connection, GPU, UI, product effects và browser playtest không được kiểm bằng PGlite; không có world/render edit nên diag/waterbfs/screenshots N/A.

## Bài học append-ready cho KNOWLEDGE.md (không sửa file đó)

- G11 feature mới phải guard enabled=false trước app access; defer provider qua i1Server.link khi services chưa có, vì final participant đã await ready trong register.
- Không lookup tourPhoto/jobs4Service/authority trong constructor; giữ lookup trong operation hoặc callback q-aware.
- Reservation dịch vụ dùng job_id svc_<kind> để listOffers ordinary không va index; minimum reservation phải bằng toàn TTL, innerMin riêng cho verifyTask.
- Quote không binding; submit chỉ binding đúng một order open/unexpired có target.task_id và reserved buyer.
- Proof snapshot immutable và bounded tại submitted_at; consume zero wage/XP/active seconds cùng q G11 để rollback và không double-count.

STATUS: PARTIAL: kernel và hồi quy hoàn tất; thiếu ba REQUIRES_LOG trong clone snapshot một commit
