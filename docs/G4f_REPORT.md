# G4f — quầy, học công thức và ghép G2/G14

Đã hoàn thành mã,46/46test G4f, hai full suite và một phiên Chromium. Kết quả PARTIAL do các gate G4a/G4b cùng lỗi full-suite G11 chưa đạt; không có thiếu REQUIRES hay bypass API. Dispatch BASE: `dd75e2b15404f501e269c8dcb56d1051b3ab9045` (cây sạch lúc vào hộp). SHA được đề bài kiểm trước: `9ada07ae431a775481af2debd8bf51500db2b18b`; primer ghi `65db57b33b75530bcdcc99b025c5d8d422e62c26`. Hộp chỉ có nhánh `main`, không có ref `noibo`: lệnh so với `noibo` trả 128, giữ log thay vì tự tạo ref hay coi là đã so được.

Bằng chứng: `/work/evidence/g4f/`. Đã đọc primer trước mọi thao tác khác; `verify_attach.log` xác nhận 86 hash, `contracts_requires.log` xác nhận 45/45 REQUIRES trên dispatch thật. `inspected_sources.json` ghim mã G2/G14/host/API/runner/solo/G8 và helper Chromium đã đọc; `upstream_hashes.json` ghim 443 tệp nguồn, dữ liệu và test upstream. Không dùng các trích đoạn upstream làm bằng chứng mã đã tồn tại.

Test được viết trước module: `g4f_fixtures`, `g4f_counter`, `g4f_authority`, `g4f_solo`, `g4f_isolation`, `g4f_stage` và `server/test/jobs4_food.test.js`. Hai suite nền chạy tuần tự, trước khi thêm mã runtime. Bản nền v2: 1.242 đạt, 3 lỗi, 14 skip; lỗi theo tên và chi tiết ở `base_v2_tests.json`/`base_v2.log`: G3c portrait corner-1 bị cắt và hai migration220 (`240 !== 232`). Baseline server:1.786 test,1.760 đạt,10 lỗi,16 skip. Tám lỗi G3g (ca nhóm), `/probe answers PING, closes on anything else, enforces the per-socket limits`, và `speed: < 1 ms per message (p99), deterministic` đã có trước thay đổi. Tên+chi tiết đầy đủ ở `base_server_tests.json`.

Các quyết định theo hợp đồng: toàn bộ tuning là `jobs_food.json` cộng `talk: jobs_food_talk.json`; `shopJobs` lấy từ bảng đã tiêm. Mọi lương/XP/cap/AFK/u18 vẫn gọi G0/G2. Quầy không làm phép nhân theo số khách, premium, két, nguyên liệu hay danh tiếng. Bài học là đề đầy đủ một món, chỉ lưu qua receipt port; không gửi vào dịch vụ ca có lương. Sổ chỉ qua port được tiêm; solo chỉ chọn khóa receipt `v2.food.solo`.

Điểm cần đối chứng ở upstream: test `G4a flag-off has no imports from existing client/server/entry paths` đang quét mọi module server/solo như entrypoint, chưa miễn trừ hai adapter G4f được yêu cầu. Giữ test và import tường minh; suite đã xác nhận lỗi mới; G4f giữ nguyên test và đường import tường minh. Hunk tiếp theo phải thuộc G4a/I1: miễn trừ chính xác `server/src/game/jobs4/food.js` và `js/v2/solo/food.js`, tiếp tục quét mọi consumer ngoài ranh G4.

I1 cần ghép ở nơi tạo dịch vụ, không thay `app.provide` sau khi route đã giữ closure:

- `server/src/game/v2/features/jobs4.js`: truyền `tables`, `plugins: [...existingPlugins, ...createFoodPlugins({tables,catalog,tuning})]` và `policies` vào lời gọi `registerJobs4(app,{enabled:true,bus:ctx.bus,...})` hiện có. `createFoodJobs4` là composition riêng, không tự đăng ký route. `deps.authority` vẫn là gameplay authority G2; authority học công thức là thành viên riêng được trả về.
- G8: tiêm `counter` vào `createShop4({adapter,...})`, cung cấp `soState(q,accountId)` từ adapter Sổ của G16 và giữ task/log/elapsed/AFK trên server. Quầy dùng nguyên sáu plugin cùng station IDs D3; I1/G8 đặt anchor trong nội thất thật.
- G12/G16: `transaction(accountId,fn)` phải tuần tự hóa theo tài khoản, khóa accounts trước khóa Sổ, dùng cùng `q` cho receipt và stamp. Cấp `tx.readSo()/writeSo(state)/readReceipt(id)/writeReceipt(id,record)` cùng `proofs.find/taste(tx,accountId,{foodId,evidenceId})` và `proofs.teacherNear(tx,accountId,npcId)`. Đây là các adapter cần tiêm, không phải tuyên bố DTO công khai của G16 có raw setter. Mỗi dấu mới gọi `so.confirm(accountId,entryId,{kind,stamp},q)` trong cùng giao dịch; giữ callback `afterCommit` đến sau outer commit, bỏ khi rollback. Online bỏ provisional `emits` của G4; G16 là nơi duy nhất phát theo từng stamp. Memory/solo chỉ có provisional completion khi đủ ba dấu.
- Solo: dùng cùng G20 store cho `createSoloJobs4({plugins:createFoodPlugins(...),...})` và `createSoloFood`. Adapter G16 bắt buộc đồng bộ `read(tx)`, `write(tx,state)`, `proofs.find/taste`, `proofs.teacherNear`, trên đúng transaction đó; thiếu port phải unavailable. Không đoán khóa Sổ, raw setter, proof hay ví riêng. G2 giữ `v2.jobs4.pendingWallet`; G20 sở hữu bridge vào ví chung. Q7 chỉ nhập seen.
- Client: G2 `createRunner` nhận UI plugin gọi `mountFoodJob`; nối clock `nowMs()` của runner sang `now()` của mount, presentation dùng kit G14 thật. Chưa có import boot/phone/product wiring. G11/G8 sở hữu premium khách thật trên trần1,25; G10 áp dụng no/Sảng khoái; G15 kích hoạt cỗ. G4 không sửa công thức của các chủ gói đó.

Không đổi world/render/asset: diag, waterbfs và đo GPU thật không thuộc lượt này. Browser riêng chỉ chứng minh chức năng và ngân sách cấu trúc với renderer/tier thực; không dùng FPS hay thời gian khung SwiftShader làm kết luận hiệu năng.


Bằng chứng RED: `red_v2.log` (exit1) có các lỗi target `Cannot find module .../food/authority.js`, `counter.js`, shared/client `index.js`, solo `food.js` cùng hai assertion thiếu stage/CLI; `red_server.log` (exit1) thiếu đúng `server/src/game/jobs4/food.js`. Test và fixture đã tồn tại; không lấy lỗi thiếu test làm bằng chứng. Runtime chỉ được thêm sau `red_done` lúc13:55:40 UTC. Hai assertion mới ban đầu đọc `tables.jobs.validation.maxEvents` không tồn tại đã được sửa sang G2 `logLimits(tables.jobs).maxEvents`; không sửa upstream hay nới giới hạn. Snapshot base giới hạn18MiB trong evidence giữ phiên bản test cuối để đối chứng lại sau full suite:809tệp thường gồm802nguồn/content/lib từ BASE và7test overlay đúng byte; chỉ liên kết dependency có sẵn ở chế độ đọc, không chép dependency hay asset. Manifest `base_red_snapshot_verified.json` xác nhận từng tệp. RED cuối lúc16:15UTC chạy cùng lệnh,7/7v2 fail và1/1server fail đúng target; `red_final_v2.log` và `red_final_server.log` đều exit1, không có lỗi thiếu tệp test.

Dòng RED/GREEN nguyên văn đã ghim trong `red_green_lines_initial.json` (test có thật trước runtime):

| Lệnh | Log và dòng | Kết quả |
|---|---|---|
|`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4f_*.test.mjs` trên BASE trước runtime|red_v2.log:7,28,49,70,91|Thiếu đúng authority/counter/index/client index/solo target; exit1 dòng181|
|Cùng lệnh trên BASE|red_v2.log:143,162|Assertion thiếu stage/CLI G4f; không phải thiếu tệp test|
|`node --test --test-concurrency=1 server/test/jobs4_food.test.js` trên BASE|red_server.log:7,39|Thiếu đúng server composition; exit1|
|Lệnh v2 tập trung trên output|green_v2_final.log:37,39,40,46|34test/34pass/0fail/exit0|
|Lệnh server tập trung trên output|green_server_02.log:15,17,18,24|12test/12pass/0fail/exit0|

GREEN tập trung: `green_v2_final.log`34/34, `green_server_02.log`12/12. Server test dùng PGlite+runner migration thật (gồm221), đủ sáu offer/accept/finish, `settle()` thật, ledger `job4:<taskId>` một hàng,8 finish đồng thời/retry không nhân lương/XP. Log future/server-future, đảo thứ tự, khóa lạ và quá số event không được sửa thành ca có lương. HTTP router+transport thật trả413 cho finish quá256KiB. AFK/u18 vẫn qua host; paid solo/server cùng task/log/time khớp. PGlite không là chứng nhận khóa concurrent PostgreSQL.

Counter đã qua menu learned-only theo shopJobs, đủ6 chu/station IDs, lỗi throw đúng4code, incomplete recipe, cache đổi task/Sổ/time/AFK và cưỡng bức hash collision; mixed tea giữ grade riêng. Khách0 có log rỗng, không bịa order served. Với0/4/8/16/32/160, G0 counterShiftPay giữ cùng pay tại inputs đã verify; G4 không gọi wallet/till/stock/rep.

Authority đã qua find/taste giả/mất/sai seller/future, tim+nem, teacher gần/sai/vắng, lesson đủ công thức cho cả6, log sớm/giả/không đủ, cross-account và changed-body conflict,8 yêu cầu cùng/khác requestId. G16-shaped q callback chạy một lần sau outer commit; lỗi ghi receipt hoặc outer commit hủy mọi stamp/receipt/callback. tim/nem không có provisional emits; hoc hoàn tất một lần, replay0. Request được snapshot trước async proof. Lesson chạy cạnh service có lương không đổi wallet/XP/v2_jobs4_task. Solo thực dùng createMemorySoloStore, thành công đồng bộ, throw/thenable rollback chung, thiếu proof unavailable, receipts không chứa state snapshot và không có ví/Sổ thứ hai.

Browser: lệnh `node tools/qa/g4f_shots.mjs --out /work/evidence/g4f --helper /opt/box/game-shot.mjs --review-file /work/evidence/g4f/browser_review`, `browser_01.log` exit1; helper `helper/g4f/summary.json` exit0. Chỉ1 phiên Chromium156.0.8078.73, helper mở rồi CLI nốiCDP; không video/trace. 9 lượt qua real createRunner+createV2Kit+presentation+mountFoodJob(banh_mi_que), fake clock/transport, mỗi lượt60event/body7539–7540B/quality1.25, finish đúng3khóa taskId/reqId/events, không gửi score/money. Outcome đã hiện và được xem ảnh;9 disposal trả0 child/owned/geometries/programs, giữ đúng1 texture cache của renderer;0 JS/HTTP/request error. `shots/contact.png`, `shots/runner-outcome.png`, các `run-*.json`, `visual_review.md` giữ ảnh/log. Thời tiết clear, giờ21; __hp.tier thực0, __hp.gpu ghi ANGLE/Vulkan SwiftShader; profile được yêu cầu tách riêng.

| Profile | Scene geometry counters tối đa | Live servings | D5 delta |
|---|---:|---:|---|
| T3 |8 calls /1.008 triangles|5|đạt|
| T2 |7 /840|4|đạt|
| T2M |6 /660|3|đạt|
| T1 |5 /464|2|đạt|
| T0 |3 /274|1|đạt|

Đây là kiểm ngân sách cấu trúc, không là kết luận hiệu năng GPU; scene QA riêng không chứng nhận nội thất/actor thật. Ba viewport960×540,390×540,844×390; có reduced motion và tay trái. F5FAIL tại portrait390×540 (T1 thường vàT0 reduced): nút leave y34,546875..78,546875 chồng rail y66,53125..97,234375. Ảnh cũng cho thấy chữ portrait chật. G4b `hud.js::foodLayout` co tọa độ theo sy=540/844 nhưng CSS giữ min-height44px của leave. Hunk cần chủ G4b/I1 nằm ở layout responsive và CSS portrait (giữ vùng chạm44px, bố trí lại rail/gauges/quality/tabs khi chiều cao thấp); không nới D5 hay sửa chúng trong G4f. Bằng chứng JSON giữ FAIL, helper pass không được dùng che lỗi layout.

Scope/immutability: `contracts_all.log`52/52 (45 REQUIRES đọc dispatchBASE,7 Provides đọc output); `pre_browser_scope.log` bao gồm tệp untracked, đạt. `upstream_unchanged_final.json`443 tệp repo cộng helper đều byte-equal. Đối chiếu mở rộng `g0_families_unchanged.json` giữ nguyên592 tệp shared/table/test/G2/G14/migration của dispatch, kể cả toàn bộ test G0 hiện có. `brand_full.log`exit1 có một hit tên thiết bị cũ tại js/gfx/profile.js:4 (token nguyên văn trong evidence); `brand_inherited_sources.json` xác nhận nguồn/tool/baseline/allowlist liên quan byte-equal dispatch. Không sửa generated/world để làm xanh brand gate. Full v2 cuối:1.293 test,1.275 đạt,4 lỗi,14 skip;34test mới đều đạt. comparison_v2.json so từng tên và toàn chi tiết lỗi (chỉ bỏ runtime):3 lỗi cũ khớp hệt,1 lỗi mới G4a isolation; không mất test nền. Server full đã hoàn tất lúc16:15:07UTC:1.798test/1.771pass/11fail/16skip, exit1; cả12test G4f đạt. Ở lượt server cuối bị ngắt bởi API đã xuất hiện lỗi mới `test/erase_context.test.js`: native V8 `UnregisterWasmAllocation`, check `jit_page_->allocations_.erase(addr) == 1`; không có ở baseline. Không gọi là lỗi kế thừa. `erase_context_sources.json` ghim8nguồn trực tiếp liên quan byte-equal dispatch; nguyên nhân chưa được xác định, không sửa upstream hay thay lệnh suite. Log nguyên văn giữ ở `interrupted_server.log`; lượt này không có tổng kết/exit nên không thay thế full suite. Khi nối lại15:18 UTC không còn tiến trình test/waiter; đã chạy lại đúng `npm test` tuần tự từ15:19 UTC, rồi mới chạy RED snapshot. `interruption_1518.json` ghi rõ giới hạn; không xóa crash bằng rerun. Đối chiếu đầy đủ đã hoàn tất trong `comparison_server.json`; hai test erase_context đạt ở lượt chạy lại. Quan sát crash trước đó vẫn là giới hạn chưa giải quyết, không được xóa bằng lần pass sau.


Đối chiếu full suite dùng đúng lệnh đề bài từ `/work/repo`, mỗi lần có output/mã thoát và thời gian; `compare_suites.py` chỉ loại runtime trong ngoặc, giữ nguyên tên, assertion, stack, UUID, hash và giá trị trong payload. Manifest `suite_name_summary.json` xác nhận mọi tên baseline còn nguyên; `comparison_v2.json` và `comparison_server.json` giữ từng bản ghi, kể cả tên trùng.

| Suite / lệnh | Dispatch BASE: tổng / pass / fail / skip | Output: tổng / pass / fail / skip | Exit BASE / output |
|---|---:|---:|---:|
|`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs`|1259 /1242 /3 /14|1293 /1275 /4 /14|1 /1|
|`(cd server && npm test)`|1786 /1760 /10 /16|1798 /1771 /11 /16|1 /1|

V2 có34test G4f mới đạt; ba lỗi baseline giữ đúng tên và toàn chi tiết: `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap`, `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`, và bản `game` cùng tên migration. Lỗi mới duy nhất là `G4a flag-off has no imports from existing client/server/entry paths`.

Server có12test G4f mới đạt. Bảy lỗi khớp hệt baseline (ngoài runtime) theo tên:

- `G3g authority AFK and u18 limit at start/submit/finalization; u18 boosts only XP`.
- `G3g real replay uses jobs3 + jobs4 daily income and own G2 completed-job minutes`.
- `G3g two service instances race start/submit/finalize; transaction rollback leaves no half-pay`.
- `G3g G2 expiry races two finalizers; terminal receipt repairs expired/cancelled placeholders once`.
- `G3g emission rejection or async failure cannot roll back the committed round`.
- `G3g real UNLOAD lashing incompatibility stays invalid and never creates a second boc_xep payout`.
- `/probe answers PING, closes on anything else, enforces the per-socket limits`.

Hai lỗi có tên đã có ở baseline nhưng payload không khớp là `G3g real log → per-round ledger/XP/event; one remaining real member; restart and new reqId never repay` (thời gian/AFK/eventsHash/ID khác) và `G3g two live valid roles get per-member actual device bonus for distinct/duplicate/unknown devices` (thời gian/ID khác). Không gộp hai trường hợp này vào inherited; giữ trong newOrChangedFailures theo quy tắc chi tiết phải trùng. `speed: < 1 ms per message (p99), deterministic` chuyển fail→pass, không mất test.

Lỗi server mới là `directed pair cap: two eats count; third start refuses; cap inserted after start still serves buyer` cùng test cha `G11 engine and HTTP: transactional providers, caps, identity, safety, replay, rollback and leases`. `final_server.log:1709,1720,2290` ghi Missing expected rejection tại services_v2_engine.test.js:150. Nguồn G11 và cộng tác viên byte-equal BASE trong `g11_failure_sources.json`. Chẩn đoán tuần tự sau full suite, `node --test --test-concurrency=1 server/test/services_v2_engine.test.js`, đạt23/23 ở `diagnostic_g11.log`, exit0; không thay thế fail full suite. Test dùng Date.now rồi tăng50phút10giây trước ca pair-cap; hai completion cách5phút có thể qua ngày VN. Đây là giả thuyết nhạy đồng hồ, chưa chứng minh nguyên nhân của lượt full.

Hunk bàn giao G11/I1 để chủ gói kiểm, không áp dụng trong G4f: trong test cha nêu trên, thay `let time=Date.now()` bằng `let time=Date.parse('2026-11-06T00:00:00Z')`, giữ riêng bài kiểm midnight hiện có. `g11_followup.patch` lưu đề xuất chưa áp dụng/chưa kiểm; không thay luật pair cap hay đồng hồ runtime. G4f vẫn FAIL gate không có lỗi mới.

RED cuối giữ nguyên test/fixture đã kiểm hash và cùng lệnh tập trung trên snapshot source/content BASE giới hạn: `red_final_v2.log:8,29,50,71,92` thiếu đúng5module G4f, dòng144/163 là assertion thiếu stage/CLI; `red_final_server.log:8` thiếu đúng server composition. Cả hai exit1; dòng chính xác và SHA256 của toàn log trong `red_green_lines_final.json`. Bản output xanh tương ứng34/34v2 +12/12server; không nới hoặc sửa test upstream.

Hunk follow-up G4a/I1 chính xác (không được áp dụng trong G4f): ở `tests/v2/g4a_isolation.test.mjs`, trước vòng scan, khai báo `const G4F_ADAPTERS=['server/src/game/jobs4/food.js','js/v2/solo/food.js'];`; trong điều kiện skip hiện có thêm `||G4F_ADAPTERS.includes(p)`. Các đường còn lại giữ nguyên; `g4f_isolation` quét lại toàn js/server/index ngoài ranh G4 và kiểm import không side effect. Không đổi regex để che import.

Hunk G4b/I1 tối thiểu để xem xét cho đúng overlap đã đo, trong `hud.js::foodLayout`, sau vòng đặt R1/R2/R3 và trước mirror tay trái (chưa áp dụng/chưa QA; không phải tuyên bố sửa xong toàn portrait):

```diff
+  if(mode==='port'&&jobId==='banh_mi_que'&&
+      result.leave.y+Math.max(44,result.leave.h)>result.rail.y)
+    result.leave.y=result.controls.R1.y;
   if(leftHanded){
```

Ở390×540, hunk này dự kiến đưa leave vào cột trái y429,9375 cùng hàng R1/R2 phía phải, sau work kết thúc y424,8125; giữ min-height44 và nguyên rect rail/gauges D5. Ở390×844 reference không kích hoạt nhánh. Chủ G4b vẫn phải kiểm lại toàn bộ3viewport/tay trái/reduced-motion, xử lý chữ/ticket/gauge bị chật và chứng minh mọi child nằm trong panel; G4f không sửa CSS/D5 hay coi dự kiến này là kết quả browser xanh.

Hunk I1 ở `server/src/game/v2/features/jobs4.js`: thêm import `createFoodPlugins` từ `../../../../../js/shared/v2/jobs/food/index.js`, rồi thay options hiện chỉ `{enabled:true,bus:ctx.bus}` bằng `{enabled:true,bus:ctx.bus,tables:foodPorts.tables,plugins:[...existingPlugins,...createFoodPlugins({tables:foodPorts.tables,catalog:foodPorts.catalog,tuning:foodPorts.tuning})],policies}`. `foodPorts`, `existingPlugins` và `policies` là binding I1 phải tạo/tiêm tại composition; chúng chưa tồn tại ở feature hiện tại, không phải một API upstream được G4f tự thêm. `foodPorts.tuning={...jobsFood,talk:jobsFoodTalk}`; catalog nhận soFood authored. Không thay `app.provide('jobs4')` sau route registration.

Hunk I1/G8 tại nơi gọi `createShop4` (và createSoloShop4 nếu có): truyền `adapter:createFoodCounterAdapter({tables:{...tables,jobs_food:tuning},catalog,plugins:createFoodPlugins({tables,catalog,tuning})})` cùng `soState(q,accountId)` thật. G8 hiện giữ task/events/elapsed/afk và dựng records cho `serveCustomer` ở counterFinish; không truyền client foodIds/Sổ/quality. D3 anchor thuộc host nội thất, giữ station IDs trong persisted task.

Hunk I1 authority: tạo `createFoodAuthority({tables,catalog,plugins,transaction,proofs,rng,now})` hoặc dùng thành viên authority của `createFoodJobs4`. Transaction mới phải bao `db.tx`, serial hóa/khóa account trước Sổ, trả promise chỉ sau OUTER commit. `tx.writeSo(next)` so sánh với state hiện tại để suy ra đúng entry+stamp mới, gọi G16 `so.confirm(accountId,entryId,{kind:'find'|'taste'|'cook',stamp:'tim'|'nem'|'hoc'},q)`, và trả nguyên `{state,changed,afterCommit}`. Các receipt port dùng cùng q/store riêng do I1 cấp; G4 không chọn SQL/table hay route. G12 chỉ cấp presence server; find/taste cần evidenceId đã verify của account+food+seller. Bỏ provisional emits online, không phát thêm bus event. G16 q callback được giữ qua transaction và gọi sau commit; rollback bỏ toàn bộ.

Hunk I1/G20 solo: `createSoloJobs4({store,tables,plugins:createFoodPlugins({tables,catalog,tuning}),now,rng,...})` là dịch vụ ca trả lương; `createSoloFood({store,tables,catalog,plugins,rng,now,so:soAdapter})` chỉ học. soAdapter phải có synchronous read/write/proofs trên exact tx và được I1 nối G16 createSoloSo cùng G20 store; public G16 DTO không mặc nhiên là raw setter. Không dùng snapshot Sổ trong receipt, không đưa lesson vào paid offers và không import seen thành confirmed. Cổng không có trả unavailable.


Các tệp thay đổi đều trong allowlist; 16 tệp mới và đúng một đoạn EOF của KNOWLEDGE.md:

| Tệp | Vai trò |
|---|---|
|js/shared/v2/jobs/food/index.js|Sáu plugin G0 thật, mảng frozen|
|js/shared/v2/jobs/food/counter.js|Quầy, replay/cache và kiểm order|
|js/shared/v2/jobs/food/authority.js|Proof, bài học, receipt và afterCommit|
|server/src/game/jobs4/food.js|Composition G2 qua ports|
|js/v2/solo/food.js|Receipt solo, đồng bộ cùng transaction Sổ|
|js/jobs4/food/index.js|Bản đồ sáu mount và dispatcher|
|server/test/jobs4_food.test.js|PGlite, migration221, settlement/HTTP thật|
|tests/v2/g4f_fixtures.test.mjs|Fixture dữ liệu đầy đủ và sáu plugin|
|tests/v2/g4f_counter.test.mjs|Quầy, raw log, dynamic cache và collision|
|tests/v2/g4f_authority.test.mjs|Proof, serialization, rollback và emits|
|tests/v2/g4f_solo.test.mjs|SoloStore thật và paid-solo parity|
|tests/v2/g4f_isolation.test.mjs|Ranh import và import không side effect|
|tests/v2/g4f_stage.test.mjs|Hợp đồng stage/CLI|
|tools/qa/g4f_stage.html|Stage biệt lập dùng runner/kit thật|
|tools/qa/g4f_shots.mjs|CLI một helper Chromium/CDP, không product wiring|
|docs/G4f_REPORT.md|Báo cáo kết quả và hunk I1|
|KNOWLEDGE.md|Append duy nhất `## G4f (2026-11-06)`|

Mã runtime/test được kiểm ở checkpoint `d6ae39c`; từ checkpoint chỉ báo cáo và số byte trong đoạn KNOWLEDGE của G4f được hoàn thiện. Hash SHA-256 nguồn quan trọng (toàn bộ manifest: inspected_sources.json, upstream_hashes.json và output_sources_final.json):

| Nguồn | Pha | SHA-256 |
|---|---|---|
|js/shared/v2/jobs/host.js|dispatch|`4e87c9d6cc3bc61bba77813cbd06aeec84645e36985801c475207e54ded437d5`|
|server/src/game/jobs4/index.js|dispatch|`eb176f8b9f3a496bcb7e803e8f33856eae94375dc621e626b03abc4888dec61a`|
|server/src/game/jobs4/verify.js|dispatch|`8500eef350458462b66fd457a7107d0ed912f7e8e7c0e7272dc8653bb0f8d2ca`|
|server/src/api/jobs4.js|dispatch|`ae8edb6bb544a793b12dce2b803515e57cdaba7a7caf583dcefb371ad4f95713`|
|js/v2/solo/jobs4.js|dispatch|`2c4f0264c701646f4bc12f408760aea53b1cbc78f7a10987c7aa69b0c4f17bf3`|
|js/jobs4/runner.js|dispatch|`a4431f7391728127442c0d18288948e1becb0cb8be9358a064cb3a73306f0e3f`|
|js/ui/v2kit.js|dispatch|`a6f18e93178006c4f49ab845eae1a173cfbcde1cea9811af30ea7b9153ebbd97`|
|tests/v2/harness.mjs|dispatch|`7682b346f0b2db09ccbb807def8fafebbae2e731489178f9ecbe104014b9e391`|
|/opt/box/game-shot.mjs|dispatch|`43f5bf908587d69a68256251fc03158fb9cd05668e11a49ecac800410ca73b35`|
|js/shared/v2/jobs/food/index.js|output|`ca3465eaf8c962483795ec15eac709c5fd9addd68063be4e404334a301fb152b`|
|js/shared/v2/jobs/food/counter.js|output|`c944e7e6a41c8a25839c4f7c134441763b684c36dca9333de5fe277fb1c4281d`|
|js/shared/v2/jobs/food/authority.js|output|`aa9999b77d14c88c9f841239a257788e4828f340bdf4cfa2d501cba2d0a3adc1`|
|server/src/game/jobs4/food.js|output|`3e384dad45b7094ab55c4655ec8e0199b8950d3a3e80a3b8823ff8c854c539ea`|
|js/v2/solo/food.js|output|`5274b3ca71af9bf29b5e45fb54dd3ca485e8d73c95b0e8865c6fdcd99ad7b6e0`|
|js/jobs4/food/index.js|output|`88f61b3ac91d9cddfbae39497c48d066fc2862364070f83952570209b2609ba5`|
|tools/qa/g4f_stage.html|output|`21b82fc7fc402fe00caab19dd063b7371d7024b289107eb122637eafd2f01970`|
|tools/qa/g4f_shots.mjs|output|`2a4fb6ccf743a8258235921316797f894e99c6ab5ddd76041b03b84607a06be6`|

Đã có checkpoint runtime/test `d6ae39c` lúc14:19UTC (94phút sau entry, trước mốc130phút), checkpoint tài liệu `9de7afb` lúc15:21UTC. Feature work dừng sau gate ngoài allowlist; phần sau chỉ kiểm và báo cáo.17đường thay đổi gồm16tệp mới và đúng một đoạn EOF KNOWLEDGE; không route/boot/phone/migration/asset/dependency mới. `final_checks.json`, `final_scope.log`, `final_changed_scan.log`, `final_upstream.log`, `final_diffcheck.log`, `final_diffstat.log`, `final_names.log` là bộ gate giao cuối; `final_noibo.log` giữ exit128 do ref không có. `output_sources_final.json` ghim nguồn giao;15tệp code/test/stage/CLI giữ đúng byte checkpoint đã chạy test.

Bằng chứng nằm ở `/work/evidence/g4f/`, khoảng24MiB so với trần50MiB; không video/full trace, không giải nén evidence archive. `self_review.md` rà từng F1–F6 cùng lệnh/path/FAIL còn lại. Không có quyết định số mới cần chủ dự án: giữ toàn bộ default/tuning authored. Việc còn lại cần G4a/I1 chốt ranh adapter, G4b/I1 sửa layout portrait và G11/I1 kiểm ca pair-cap/đồng hồ; native V8 và hai payload G3g không khớp vẫn được bàn giao để xác minh. Ports G8/G12/G16/G20 và các hunk I1 ở trên chưa là product wiring.

STATUS: PARTIAL: G4a isolation, G4b portrait overlap, G11 pair-cap mới và hai payload G3g không khớp baseline; crash V8 của lượt bị gián đoạn chưa giải quyết
