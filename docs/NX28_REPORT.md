# NX28 — Học món trong Sổ thật

Base của hộp: `5f9aba78148c1f9e947a099d11276579377086ef` (snapshot noibo được giao). Ngày thực hiện: 2026-11-09. Primer được đọc trước khi khảo sát mã; CLAUDE.md, các mục KNOWLEDGE liên quan, NX01_FOOD_PROOFS v1, G4_FOOD_CONTRACTS và producer tests là nguồn hợp đồng. Hai trích đoạn thiết kế được cung cấp giữ nguyên hash D5 `70bed061c4bc9d73c7b4d1f3ec161fbadd4462e2db78fc03a8f4a0fd01ed48c3` và D6 `a32e40685101bff98b0ea292e0e674be236f479b204830b5a0369176c034ece0`.

Consumer đã nối được tìm → nếm qua G10 → bài học G4 đầy đủ → ba dấu trong Sổ G16 → `canSellFood=true`, không nhận ca trả công. Kết quả tổng thể PARTIAL vì không đạt quy trình một lần boot/một phiên Chromium và lần chạy selector bắt buộc hết 1.800 giây. Bằng chứng lỗi và lần phục hồi được giữ riêng, không tính thành một lần chạy sạch.

## API consumer v1

Provides:

```text
js/v2/integration/food_learning.js :: export const FOOD_LEARNING_VERSION\s*=\s*1\b
js/v2/integration/food_learning.js :: export function createFoodLearning\(
```

`createI1ClientJobs(...).foodLearning` là service trong phiên I1 solo đã bật v2; bằng `null` khi tắt hoặc online. Gọi trực tiếp factory khi tắt/online trả `{enabled:false,code,ready,busy,dispose}` mà không truy cập các dependency. `FOOD_LEARNING_VERSION=1`.

`createFoodLearning(game, options)` là seam **host tin cậy**. Options gồm `solo`, `so`, `tables`, G4 `catalog`/`plugins`, G12 `npc:{records,anchors,paths}`, UTC `now`, `rng`, `signal`, `isCurrent` và `checkWork`. `solo.store` phải chính là store của needs và Sổ. `so` là `startSo` đang hoạt động, đã hoàn tất readiness/import. `prepareI1JobTables` lấy NPC từ cache `content.preflight()`, không tìm `game.i1Client` khi boot. Boot không đợi ngược từ Sổ sang jobs: jobs chờ Sổ rồi bind service đồng bộ.

Các action sau nhận **đúng một ID string**; object, DTO hay đối số bổ sung bị từ chối. Không nhận evidence, receipt, task, score, vị trí, NPC, thời tiết hoặc thời gian từ người gọi action.

| Phương thức | Kết quả |
| --- | --- |
| `find(foodId)` | Promise frozen `{ok:true,foodId,stage:'find',replayed,learned}` hoặc `{ok:false,code}`. Capture NX01 rồi confirm G4. |
| `taste(foodId)` | Cùng dạng, `stage:'taste'`. G10 consume thật dùng key đã lưu; captureTaste tham chiếu key đó rồi confirm. |
| `startLesson(foodId)` | Promise frozen `{ok:true,foodId,lessonId,task,startedAtMs,finished,replayed}` hoặc lỗi. Task/ID do authority tạo. |
| `finishLesson(lessonId)` | Cùng dạng lesson result; chỉ dùng log do mount sở hữu hoặc submission đã lưu. Không có đối số events. |
| `abortLesson(lessonId)` | Promise `{ok:true,lessonId,abandoned}`; submission đang chờ trả `submission_pending` và được giữ để replay. |

Mã lỗi giữ nguyên lỗi producer khi có, gồm `invalid_request`, `unknown_food`, `npc_absent`, `teacher_absent`, `recipe_stage_required`, `conflict`, `invalid_consumption`, `invalid_lesson_log`, `incomplete_recipe`, `unavailable`; consumer thêm `work_slot_conflict`, `lesson_busy`, `lesson_abandoned`, `lesson_mount_required`, `invalid_lesson`, `invalid_journal`, `session_unavailable`. Lỗi không phải kết quả hoàn tất. `ready` resolve `{ok:true}` hoặc `{ok:false,code}`; `error` giữ mã phản hồi gần nhất, được xóa khi retry bắt đầu thành công.

Các read/host seam:

- `describe(foodId)` trả frozen `{ok:true,foodId,stamps:[tim,nem,hoc],learned,seller,teacher,nearSeller,nearTeacher,lesson,error}`; ba stamps là boolean. Guidance chứa ID/tên, vị trí lịch hiện tại, `atWork/offHours/moving`, giờ làm. Trả lỗi nếu chưa sẵn sàng/phiên hết hiệu lực.
- `lesson(lessonId)` trả detached frozen lesson result cộng `status` và `events`; không ghi hoặc sửa task/start. Đây là seam committed task cho **NX30**. Nó chỉ đọc lesson mà journal hiện sở hữu; NX30 không được tạo lại task từ seed hoặc thay `startedAtMs` bằng lúc mount.
- `mountLesson(root, lessonId, {onClose})` chỉ dành cho host UI. Root là section do Sổ thật sở hữu, có ownerDocument. Service tự đọc task đã commit và tạo real G14/G4 presentation + mount. Trả `{ok:true,dispose}` hoặc lỗi. `dispose()` nghĩa là abort; `onClose(reason)` có thể nhận `finished`, `aborted`, `disposed`, `submission_pending` hoặc `unavailable`. Không có seam nhận task/log từ UI.
- `busy()`, `subscribe(fn) → unsubscribe`, `sample()`, `whenIdle()` và `dispose()` phục vụ host/lifecycle. `sample` không điều khiển camera. Disposer của mount chạy bất đồng bộ qua action; host có thể chờ `whenIdle()`.

## Một store, receipt và retry

Service dùng nguyên `createSoloFoodProofs`, `so.api.foodAdapter({proofs})`, `createSoloFood`, needs G10, catalog/prose/plugins G4 và G12 đã validate. Không có proof engine, scorer, Sổ snapshot hoặc wallet mới. `now` là common world UTC clock của I1; vị trí lấy trực tiếp `game.pState.pos`; mưa lấy schedule canonical với mode dayNight, không lấy forced visual weather. NX01 giữ toàn bộ chính sách talkable/work/stationary/4 m/shelter. Hướng dẫn UI không cấp bằng chứng.

Journal chỉ dùng **một logical key** `v2.i1.food.learning.v1` trong root G20 hiện hữu `hp3d.v2.solo.v1`:

```text
version:1, nextSerial, foods[canonicalFoodId].find|taste,
lesson:{foodId,startId,lessonId,status,submission}
```

Mỗi find/taste giữ captureId, confirmId, evidenceId, done; taste thêm consumptionId/consumed. ID có serial tăng và purpose; không dùng lại ID cho intent khác. Có tối đa 30 food rows, hai operation mỗi món và một lesson/submission hiện tại. Tổng journal ≤327680 UTF-8 bytes (`FOOD_EVENT_LIMITS.bodyLimit+65536`); submission ≤262144 bytes. Log vẫn phải qua giới hạn G4/G2 về event count, mỗi event và toàn bộ request, với giới hạn thấp hơn nếu task/table yêu cầu. Serial hết miền safe integer hoặc journal hỏng thì fail closed. Operation hoàn tất được giữ trong 30 rows; không có queue tăng vô hạn hoặc root localStorage mới.

Trước consume, consumer lưu bền capture/confirm/consume IDs trong synchronous G20 transaction và kiểm persistence cả trước/sau. Missing journal, rollback, thenable hoặc quota ngăn consume. G10 trả needs view, nên consumer không coi kết quả đó là key. Replay thấy receipt thật `v2needs:solo:receipt:<key>` thì không consume lại; NX01 kiểm intent kind/canonical food/result và binding một consumption cho một evidence. Receipt sai/thiếu sau khi đã consumed hoặc bị reuse không cấp dấu. `tasty` không được UI truyền, mặc định G10 false. Consume không phải giao dịch mua: không trừ tiền hoặc bịa sale/wallet receipt.

Capture/confirm retry dùng đúng ID đã lưu, kể cả sau reload. Nếu consume commit rồi confirm lỗi, nhu cầu không bị tác động lần hai. Nếu stamp đã commit nhưng consumer chưa nhận/lưu câu trả lời, đọc stamp hiện hữu rồi refresh backend. Mỗi dấu và G4 request/lesson receipt vẫn do **cùng synchronous q** của `createSoloFood` ghi; không có await trong transaction và không gọi async public `so.confirm` bên trong q. Refresh/notification chỉ xảy ra sau khi producer trả thành công và persistence được xác nhận. Test quan sát transaction IDs chứng minh ba stamp writes và receipt tương ứng chung q; rollback không phát cached success.

Authority `startLesson` không trả thời điểm bắt đầu. Consumer đọc record ở `v2.food.solo.receipts['food:lesson:'+JSON.stringify(['solo',lessonId])]`, kiểm kind/account/food/teacher/lessonId, task v1/full lesson/one matching order, startedAtMs hợp lệ và start request fingerprint/task tương ứng. Không ghi vào record. Mount dùng `now-startedAtMs`; mount trễ không kéo dài thời gian hoặc retime event.

Active/prepared reload **explicitly abandons** attempt cũ; lần start mới dùng request/lesson mới, không sửa task/start cũ. Log live chỉ ở mount. Trước finish, lưu submission ID và **exact events** vào journal rồi mới gọi authority. Lost reply/`unavailable` giữ submission nguyên byte và đóng input; reload/retry gửi đúng request/log đó. Nếu authority đã finish, replay không ghi thêm dấu/receipt/needs effect. Chỉ lỗi recipe/presence dứt khoát khi mount còn sống mới mở lại attempt cho input tiếp và cấp finish request ID mới. Pending submission không được abort để chuyển sang việc trả công.

Không có wage, XP, debit, inventory, till, G19 effect, recipe học tắt hoặc timestamp padding. CanSell chỉ đến từ reducer G4 và ba dấu confirmed trong G16.

## UI, quyền điều khiển và lifecycle

Detail `am_thuc` của `mountJournal` lazily nhận service sau bind. Nó dùng D1 buttons/D6 layout, stage gates, seller/teacher work-hours/directions, trạng thái retry, lock double-click và kích thước tối thiểu 44 px. Xem tile hoặc seen import không capture tìm/nếm. Các trang Sổ và Album khác giữ nguyên luồng cũ.

Lesson dùng `createFoodPresentation`/`createTraDaPresentation`, `mountFoodJob` và scoped `food-action` bridge như paid runner. Mount sở hữu emit timestamp thực; consumer chỉ giữ/kiểm các emit đó. `onExit` luôn abort. Nút “Hoàn tất bài học” riêng chỉ mở khi full recipe đã served và đủ thời gian; authority vẫn kiểm lại mọi điều kiện và teacher ở start/finish. Blur/dispose giữ cancellation của G4. Root ngăn keydown/keyup lan sang legacy world input sau khi G4 dịch phím, tránh KeyE mở hội thoại NPC khi đang học. Đóng detail trong lúc start reply đến trễ sẽ abort attempt vừa tạo, không giữ work slot mồ côi.

Một subscription `gamehooks.on('frame', ...)` thuộc mount cập nhật G4 sau camera update chính (`main.js:1380`) trên mỗi frame đã render; remove khi close. Không thêm rAF/world loop. Work room là Group trong scene hiện hữu, trên một camera layer chưa dùng, gồm geometry G4 và ánh sáng host. Layer chỉ thấy work room nên base/actor room geometry budget bằng 0 là đúng phạm vi, không lấy draw calls của cả thành phố. Close phục hồi layer/camera, remove stage/lights và modal/input. Đây là bố trí presentation, không phải kết luận hiệu năng CPU/GPU; gfx2 defaults không đổi.

Paid adapter accept, policy accept, runner creation/start, tour/ship create/join/start và mount/station đều từ chối lesson busy. Lesson start kiểm real accepted G2/legacy work, runner đang có task, mounted job, hobby, tour lobby/open/running, photo, mount/interior/home và talent work-slot read seam có sẵn **trước** khi tạo record. Không thêm work-slot authority. Runner đã tạo nhưng chưa start không chiếm slot; start của nó kiểm lại lesson.

Abort, account change, flag/session loss, setup failure và teardown dispose proofs/mount/frame/modal/input resources. Khi phiên mất hiệu lực giữa hold, clock port chỉ dùng elapsed đã quan sát cuối để G4 dọn input; stale emit vẫn bị chặn, không lưu sang phiên mới. Finish refresh Sổ committed trước khi đóng mount/trả focus vào button còn hiện và dùng được. Async completion kiểm current/signal lại trước khi refresh UI. Online không tạo local proof service và không fallback sang solo.

## Bridge standalone

`readSoMarks`/`importSoMarks` đi qua G16 membership/schema và kiểm prefix tim→nem→hoc với timestamp không giảm. Standalone food hợp lệ được chuyển vào shared backend trước learning; seen-only vẫn seen và không bán. Stamp sai/thứ tự sai được báo `invalid_entry_or_food_order`, known food giữ seen/unconfirmed. Shared timestamp thắng; source cũ không thể gắn taste/hoc trước một find mới hơn trong shared store.

Sau async hash, solo import đọc lại logical marks ngay trước commit đồng bộ để giữ dữ liệu shared mới. Chỉ cập nhật import marker sau durable commit; giữ source, marker tài khoản khác, unrelated entries/root/account metadata, album/photo claims và wallet. Refresh Sổ sau learning đọc backend đã commit vì foodAdapter.write không notify UI. Refresh/import thật có thể append receipt G16 import riêng; các receipt cũ được giữ.

## Kiểm chứng và bằng chứng

Thư mục bằng chứng: `/work/evidence/nx28/` (hiện khoảng 13 MB; không có asset/dependency được đưa vào patch).

1. **Red trước implementation:** `base-red-tap.tap` có assertion `NX28 missing enabled find action in real Sổ at actual seller`, không phải lỗi import module. Bản base git độc lập `/work/nx28-base-git` giữ implementation nguyên base; cùng final test/fixtures có hash trong `independent-base.json`. `independent-base-red-final-tap.tap`: 31 test, 1 pass/30 fail, 0 skip/TODO; test đầu vẫn đúng lỗi thiếu action. Red không được coi các failure thiếu service thứ cấp là chứng minh hành vi riêng.
2. **Green consumer:** lệnh bắt buộc `timeout 420s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx28_food_learning.test.mjs` đạt 31/31, 0 skip/TODO trên source cuối (`green-final-command.tap`, reporter mặc định). Lượt bổ sung `--test-reporter=tap` ghi TAP thật vào `green-final-tap.tap`. Snapshots `test-snapshots/{real-flow,consume-interruption,finish-interruption,rain-policy}.json` giữ store/receipt/input thô cho các assertion. Test cuối bao gồm focus return sau refresh và account switch trong active hold.
3. **OFF parity độc lập:** `timeout 90s node --import ./tests/net/register.mjs tests/v2/fixtures/nx28/off_probe.mjs` chạy trên base và candidate. `off-base.json` và `off-candidate.json` khớp nguyên byte (`off-parity.json`): Sổ off, 0 learning actions, 0 new saves/proof calls, paid `hoa_tieu` accept/state/durable bytes giống nhau, một storage root.
4. **Hợp đồng:** `contracts-final.json` kiểm 22/22 REQUIRES và 2/2 Provides. Test còn gọi VERSION và real producers, không chỉ regex. Syntax/brand/scope checks cuối ghi dưới evidence và self_review.

31 test bao gồm real Sổ→full lesson→canSell, all-stage reload/replay, lost reply sau committed consume/finish, same-q rollback, zero-pay/XP/debit, mount trễ/camera hook, abort/blur, KeyE containment/cleanup, teacher start/finish, paid/direct runner/tour/ship/hobby/photo exclusion, double-click, receipt missing/wrong/reused, forged context, absent/off-hours/rain/shelter, partial/future/duplicate/early logs, committed task identity, stale account/reply, closed Sổ pending start, OFF/online, legacy ordered/newer shared data và journal bounds/quota/thenables.

## Chromium và giới hạn nghiệm thu

Lệnh owner có timeout: `timeout 2600s node tests/v2/fixtures/nx28/browser.mjs --out /work/evidence/nx28/browser`. Owner dùng `/opt/box/game-shot.mjs` qua PW_PATH screenshot hook, Chromium 156/SwiftShader, 960×540, quality=lite, v2=1, serviceWorkers block. Chỉ dùng teleport QA tới vị trí seller/teacher hiện tại đo từ lịch canonical, real phone/Sổ controls và keyboard G4. QA điều khiển cùng nguồn UTC/monotonic, action không nhận timestamp/evidence DTO. Không có ảnh asset mới hoặc performance/Golden Gate claim.

Lần đầu đã click find/taste, mở G4, abort/re-enter và phát 10 event recipe thật. Fixture ban đầu đọc `net.online` khi solo net=null, được sửa và resume cùng page. Sau đó phát hiện KeyE lọt vào legacy world input mở dialogue, cản nút finish; sửa root containment trong consumer. Renderer bị cgroup OOM khi selector/PGlite chạy đồng thời (`memory-events-after-crash.txt`: oom_kill=1). Chưa ghi hoc trong lần này. `fixture-first-error.json`, `fixture-second-attempt.json`, `input-trace.json`, `console.jsonl` và ảnh lỗi giữ nguyên.

Phục hồi dùng `Page.reload` trong **cùng physical game Chromium/context**, nhưng là **world boot thứ hai**. Helper Node Date.now được giữ tạm chỉ để mở rộng cửa sổ review; page/system clock không bị chỉnh bởi thao tác giữ helper đó, và đã restore trước release (`recovery-provenance.json`). Không có browser chồng nhau. Lệnh resume: `timeout 1200s node tests/v2/fixtures/nx28/browser.mjs --resume --out /work/evidence/nx28/browser/recovery`.

Recovery đi qua Sổ đã có find/taste bền, mở lesson thật, hold→abort→re-enter, toàn bộ recipe bằng keyboard, explicit finish và Sổ learned. `recovery/flow-result.json`/`committed-flow.json`/`input-trace.json` cùng `browser/flow-audit.json` xác nhận: canSellFood=true, ba stamp thật, wallet/paid state/pendingWallet nguyên byte, đúng 10 events, event cuối 100600 ms, elapsed authority 100601 ms, exact stored submission bytes, lesson finished, modal/lesson DOM đã đóng, 0 pageerror trong flow. Đã xem ảnh `recovery/03-g4-hold.png`, `04-g4-replies.png`, `05-g4-complete.png`, `06-so-learned.png` và ảnh đầu Sổ. Flow browser chứa sửa KeyE/display. Guard trả lời start khi Sổ đã đóng, feedback, focus sau refresh và active-hold account cleanup sửa sau đó được kiểm bằng focused tests, chưa được load lại trong world để giữ số boot.

**Không đạt gate một phiên/boot sạch:** selector bắt buộc đã chạy Chromium DOM-only của G9 trước game; không có overlap nhưng không phải một phiên duy nhất toàn lượt. OOM buộc world reload. Owner game-shot cuối còn exit 1 do wrapper ban đầu chặn blank stats page thứ hai của helper (`world/summary.json`, `second_page_forbidden`); fixture cuối đã cho phép stats page sau review nhưng chưa chạy lại. Recovery functional result pass không thay thế helper exit/gate này.

Game-shot ghi 0 pageerror/console error, 0 same-origin JS/GLB HTTP failure, 0 served notFound; hai GLB fetch `ERR_ABORTED` khi reload giữ riêng trong helper summary. Base không cung cấp `__hp.assetFetchLog` nên không chứng nhận được final-load GLB audit qua API đó. Không quy các abort do phục hồi thành lỗi asset nền.

Diag dùng đúng Chromium còn mở: `timeout 420s node --import /work/evidence/nx28/browser/diag-register.mjs tools/diag.mjs --port 42317 --quality lite --software --settle 1000` (adapter read-only có sẵn `i1_cdp_loader`). `recovery/diag.log`: traffic/vehicle/NPC checks không có lỗi ghi nhận; exit 1 vì base thiếu committed `audit/herokit_keep_v1.json`, đã nêu trong primer. Không sửa audit/producer ngoài phạm vi. Không dùng thời gian tải, FPS/draw calls CPU để kết luận perf.

## TEST_SELECT

Đã chạy **đầu tiên** plan bắt buộc với `timeout 180s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache`; các plan theo từng thời điểm giữ trong `test-plan-*.json`. Plan sau fixture browser: `selected=163/1228`, `full=false` (`test-plan-after-review.json`). Không chạy full suite.

Lệnh bắt buộc tiếp theo: `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache`, log `test-select-run.log`, exit **124**. Literal đầu: `TEST_SELECT_INFO base=5f9aba78148c1f9e947a099d11276579377086ef changed=8 selected=162/1228 full=no graph_ms=3085 parsed=3633 reparsed=3633`. Root+net có hai failure nền E10/XB2a; v2 747 tests/746 pass/0 fail/1 skip có sẵn; pages/other đã hoàn tất; server bị ngắt giữa `jobs4_service_core`. Không có aggregate `TEST_SELECT pass=...` của lần bị ngắt.

Để hoàn tất coverage server mà không mở thêm Chromium G9, đã trích 17 server test từ plan và chạy continuation bằng `timeout 1800s node /work/attach/primer/test_select.mjs --files-from /work/evidence/nx28/remaining-server.txt --run --no-cache`. Plan thăm dò riêng `remaining-server-plan.json` là full=false, có 27 files; lúc chạy graph cập nhật chọn 26 files gồm dependencies. Lần này hoàn tất exit 1, server group 230 tests/224 pass/6 fail/0 skip; các nhóm bổ sung không fail. Literal aggregate: **`TEST_SELECT pass=321 fail=6 files=26 ms=639145 skip=5`** (`test-select-server-continuation.log`). Năm skip đều thuộc test cũ. Không gọi đây là lần chạy nguyên command bắt buộc đã hoàn tất. File static được chọn thêm bởi tên fixture browser được chạy riêng: `timeout 90s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/g2_places_browser.test.mjs`, 7/7 (`selected-browser-helper-static.tap`), không mở Chromium.

Root baseline comparison hợp lệ ở `base-existing-root-git.tap` cho cùng hai tên: `E10 every pinned Git, host or box input declares its environment contract`; `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`. Bản archive không có Git từng dùng để dò được giữ log cũ nhưng không dùng làm đối chứng. Server đối chứng bằng `timeout 900s node --test --test-concurrency=1 test/jobs4_core.test.js test/jobs4_groups.test.js test/jobs4_port_service.test.js` trên base/server: 47 tests/41 pass/6 fail, cùng sáu tên (`base-existing-server.tap`, `failure-comparison.json`):

- under 18 daily limit blocks accept and finish and never increases money
- cap sources match contract; mixed ledger ignores other quests, negatives and yesterday
- server settlement equals pure G0 composition over worked × earned × AFK grid
- u18 XP uses the accepted playtime interval, including its first-30-minute boundary
- shared quality excludes invalid players; normalised roles and per-member cap/decay
- G3g real replay uses jobs3 + jobs4 daily income and own G2 completed-job minutes

Không sửa hoặc repin các test/producer này. Plan cuối `test-plan-final.json`: 11 paths, 163/1228 selected, full=false. Chưa chạy lại nguyên 163-file command sau các sửa lifecycle cuối; focused tests và static/syntax checks có chạy trên source cuối.

## Phạm vi và handoff

Chỉ năm implementation files được phép: integration/jobs.js, integration/food_learning.js, so_boot.js, so_view.js, so_import.js; test NX28, fixture NX28 và báo cáo này. Không sửa NX01/shared rules/SQL/server/content/assets/CSS/boot.js/photo4.js/solo.js/phone/shop4.js, dependencies, config hoặc generated maps. Activities/Board v1 và fish/kite split giữ nguyên. Không network/install/push/deploy/sub-agent hoặc khóa. Test dependencies được cấp sẵn, bản base dùng cùng server/node_modules qua liên kết ngoài candidate để đối chứng, không đưa dependency/symlink vào patch.

Final self-review ở `/work/evidence/nx28/self_review.md` ghi từng acceptance PASS/FAIL và lệnh/evidence cụ thể. Kiểm cuối: 22 REQUIRES + 2 Provides đạt; `node --check` cả 10 tệp JS/MJS đạt (`syntax.json`), scanBrandText trên mã và brandHits trên report có 0 hit (`brand-scan.json`), staged diff 11 paths/5 implementation files đều trong WRITE_SET và là regular files (`scope.json`, `diff-stat.txt`), `git diff --cached --check` đạt. Các FAIL về quy trình browser/selector không được đổi thành GO bởi focused tests.

## NX28 (2026-11-09)

Các dòng sau sẵn sàng để integrator append ở EOF KNOWLEDGE.md:

- NX28 nối `createI1ClientJobs.foodLearning` v1 vào real startSo/mountJournal am_thuc sau Sổ/import ready, dùng một G20 store với G10/NX01/G4/G16. Off/online không tạo local learning/proof instance. NPC từ cached content.preflight, clock/weather/position từ host canonical; NX01 giữ policy 4 m/lịch/mưa.
- ID-only `find/taste/startLesson/finishLesson/abortLesson`; mount host `mountLesson(root,lessonId,{onClose})`. NX30 đọc frozen committed task/start qua `lesson(lessonId)`, không dựng lại task hoặc lấy mount time. Journal `v2.i1.food.learning.v1` giữ consume/capture/confirm/start/finish IDs và exact pending submission; active reload abandon, pending finish replay nguyên byte; không trả tiền/XP/debit/G19 effect.
- G4 camera update dùng owned existing frame hook sau camera chính, không rAF mới. Root chứa keyboard để legacy KeyE không mở NPC; blur/onExit vẫn cancel/abort, explicit finish riêng. Paid/lesson checks nằm ở adapter/policy/runner và real ownership reads, không thêm work-slot authority.
- Standalone logical food import qua G16 và ordered stamps; seen không bán, malformed báo unconfirmed, shared mới hơn thắng, source/markers/album/wallet giữ nguyên. Chi tiết API/retry/evidence/giới hạn ở docs/NX28_REPORT.md. Focused 31/31 đạt; gate browser một boot/phiên và selector nguyên lượt chưa đạt, không chứng nhận GO/public/performance.

STATUS: PARTIAL: browser một phiên/boot sạch và selector bắt buộc hoàn tất chưa đạt; consumer và focused tests đã chạy được.
