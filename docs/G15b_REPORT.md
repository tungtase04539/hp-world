# G15b — World API, giao dịch và lịch biến cố phố

Kết quả **PARTIAL**. Hoàn thành API đồ uống/tap, cổng fuel, scheduler bền vững, chuyển ghế16/82 và kiểm chứng HTTP/WS thật. Không mở mua vé/lên bus/phà online: probe qua movement validator hiện hữu bị speed/water/mode reject. Full v2 có hai failure mới do inventory migration220 chưa chứa bảng230; hunk I1 sửa inventory nằm trong [G15_WIRING.md](v2/G15_WIRING.md), chưa áp dụng vì ngoài allowlist.

## Mốc và phạm vi

Ngày chạy06/11/2026. Host nêu noibo dispatch4ab4609f; archive trong hộp có root/base `d5f56eb` (SHA đầy đủ được ghi lại ở evidence/base_sha.txt; dùng chính tag base để đối chiếu). Đọc COMMON/CONTRACT/SOURCE_NOTES/OWNER_DEFAULTS.json/GDD_WORLD, CLAUDE/KNOWLEDGE và G15_WORLD đã merge; inputs hash và31 REQUIRES đạt trước khi viết mã. Không có tác tử con, cài gói, mạng, Chromium, push hay deploy. Chỉ dùng deps cài sẵn và các file được phép; c/d chưa merge nên không import implementation của họ.

Bằng chứng ngoài repo: `/work/evidence/g15b/`; review bắt buộc ở `self_review.md`. Đây là server-only: không sửa main/gateway/validator/anticheat/ledger/content/shared/client/manifest hoặc migration cũ. Các hunk tích hợp chỉ là tài liệu.

## Đã triển khai

- `server/src/db/migrations/230_events.sql`: chỉ một bảng FK-free `v2_street_events`, occurrence_key PK, area/type/game_day/hours/started_at/ended_at; kiểm định dạng/range và hai index. CREATE IF NOT EXISTS, reapply giữ nguyên row; không ALTER bảng cũ, không đổi schema/source. Runner hiện hữu tự bảo vệ table mới trong game bằng FORCE RLS/server_only.
- `server/src/game/transit.js`: lấy actor từ session active có conn, accepted entity hữu hạn/tươi <=2 s, không pending correction; từ chối mẫu trước connectedAt mới, giữ chính xác sub-ms khi so reconnect. Class chỉ decode accepted state byte. Dùng chung purchaseEligibility, chiếu stopZone+1.5 m và pontoon+1 m, bus server-time ±3 s cho toàn bộ canonical indices; không tạo fleet hoặc stream tọa độ. Tea/vending giữ socket D7 và trần3 m, tap socket1 m, fuel shared centre/socket8 m.
- `server/src/api/world_v2.js`: async register có strict enable precedence; off không app call/IO/route/timer/subscriber. GET `/v1/world/state` trả đúng events/epochMs/version, POST `/v1/world/buy` chỉ nhận keys CONTRACT. Bearer auth, limiter4/s burst12, active account/age16+ và canPlay/playtime như life; position/time/class đều từ server, quote/geometry từ bảng tiêm/shared.
- Paid tea/vending khóa account rồi advisory key trong **cùng db.tx** với ledger. Key `w15:<kind>:<objectId>:<reqId>`, toàn khóa <=160 và đúng syntax; source `v2_tea`/`v2_vending`, cùng đường kiểm receipt vé `v2_bus_fare`/`v2_ferry_fare`. Receipt dưới lock được kiểm account/source/amount trước current funds/location/dock/time/age-play eligibility; ledger.already quyết định replay. Replay trả balance đã lưu, không lấy current balance và không effect. Key collision cross-account, source/item/amount conflict, insufficient funds và rollback được kiểm.
- `quest3Authority.context` đọc ngoài tx để tránh nested PGlite queue deadlock khi authority đọc playtime; chỉ **kiểm kết quả** sau receipt lookup đối với first attempt. Late replay vẫn được khi context null/canPlay false, hết proximity/window hoặc không còn session.
- Drink event đúng schema được validate trong tx rồi emit **sau awaited commit**, chỉ first tea/vending/tap; tea itemId='tea', amount=quote hoặc0. Không có needs mutation/giá thứ hai. Vending có hai item trùng amount bị fail closed `ambiguous_item`, vì ledger hiện không có metadata để phân biệt durable intent ấy; mặc định8k/10k/12k không trùng. Delivery sau commit là best effort: crash có thể mất effect, replay không gửi bù; không có outbox.
- Tap miễn phí không gọi ledger0; dedupe in-flight/repeated theo account+requestId, conflict đổi target; map giới hạn20000 và fail closed khi đầy, không evict receipt thành lần dùng mới. Sau restart RAM reset, cùng requestId tiếp tục tới consumer G10 để dedupe bền vững; tap hiện không numeric needs effect.
- Fuel kiểm geometry/wire-class/km và từ chối request container_tractor rồi gọi `opts.fuel(accountId,{vehicleClass,km,requestId})` nguyên trạng, sau khi nhả G15 account lock. Không tính tiền/fill/tank hoặc ghi fuel ledger. In-flight dedupe, retry giữ input; fake G9 commit rồi mất reply vẫn chỉ một purchase. Thiếu port409 fuel_unavailable. Backend G9 thật trên dispatch còn fuel501; ba_gac/small_truck/container_tractor không có class authority riêng trong accepted wire. G15 không thể chứng minh actual container khi nó dùng wire car; I1/G9 phải bind/kiểm quyền xe thật trước khi mở fuel production, không lấy class do client khai để lấp khoảng trống. Fake tests chỉ chứng minh wire-class và declared-container refusals.
- `server/src/game/street_events.js`: một timer10 s tên ổn định, serialize cả timer/state ticks. K1–K8 dùng streetEventsAt/seed/epoch G0; start chỉ INSERT mới, end từ DB lẫn RAM bằng UPDATE WHERE ended_at IS NULL RETURNING. Chỉ emit transition đã commit; missed historic trong hôm nay lưu im lặng, future schedule lấy shared. Restart/late join không spam start; state đọc/merge DB hôm nay. Zone refresh từ accepted entity ngay trước state/push; clear stale/closed/missing/reconnect/out-of-core, không dùng SPAWNS hoặc claimed zone. Stop dispose timer/listeners, chỉ clear assignment G15 còn sở hữu; không DB write từ movement/frame.
- `server/src/social/bench.js`: statement đầu register là setBenchesV2(v2On(app)); v2On đúng config ?? parseBool(env), ===true. Mọi BENCHES read đổi activeBenches, occupancy/channel/chat/ACK/reconnect giữ luồng hiện hữu; off16/on82. G10 tiếp tục sở hữu recovery qua s.bench/seatOf.

## Movement gate: dừng boarding trước fare integration

Lệnh đã chạy **trước** API/fare integration: `node /work/evidence/g15b/movement_probe.mjs > /work/evidence/g15b/movement_probe.log`. Probe dùng REAL `Validator`, `vehicleAllowed`, qPos/dqPos, default guards, trace15 Hz dự kiến120 s và dừng ở reject đầu. Không mount/driver giả, không tắt guard/ownership. Client anchor dispatch: main.applyPose -> pState.sit -> net.curMode; c/d chưa merge nên SIT là mode pose hiện hữu dự định.

| Phương tiện/mode | Accepted trước reject | Reject đầu | Chi tiết |
|---|---:|---|---|
| bus/SIT |169|11.333333 s speed|distance1.700735 m > limit1.6 m|
| bus/WALK |191|12.8 s speed|distance4.700266 m > limit4.6 m|
| bus/PILLION |0|0.066667 s mode|không có driver được server gán|
| ferry/SIT hoặc WALK |0|0.066667 s water|pontoon/đò vẫn là water đối với land mode|
| ferry/PILLION |0|0.066667 s mode|không có driver được server gán|

Raw trace gzip, movement_probe.json/.log/.mjs được giữ trong evidence. `BOARDING_AVAILABLE=false` không có opts bật né. First bus/ferry purchase kiểm geometry/time hiện tại rồi trả409 boarding_unavailable, không debit. Test preseed receipt vé chỉ chứng minh replay balance khi đã hết dock/time và sau remount; **không** phải bằng chứng một fare purchase hay boarding thành công. Đổi route/index/pier/departure không biến receipt đó thành pass vì không có boarding mutation nào. Cần owner movement có quyền thật, bind departure bền vững và trace120s không reject trước khi mở lại; G15 không sửa authority/protocol.

## Kiểm thử và bằng chứng

Các lệnh test chạy `--test-concurrency=1`. Sáu file test mới được copy riêng vào worktree `/work/base`, dùng cùng deps đã có và cùng command; không copy implementation vào base. Test mới không phụ thuộc attachment hoặc symlink asset. `new_tests_base.tap` chỉ ra target thiếu: world_v2.js/street_events.js/transit.js, assertion migration230 missing và bench16!=82; không phải thiếu test file/dependency. Final tất cả23 assertion/subtest đạt, không skip.

| Lệnh (cwd repo trừ khi ghi khác) | Kết quả | Evidence |
|---|---|---|
| `node /work/attach/G15b-in/checks.mjs inputs` và `... requires /work/repo` |PASS inputs,31/31 REQUIRES|inputs.txt, requires.txt|
| `(cd /work/base/server && node --test --test-concurrency=1 test/world_v2_*.test.js)` |base-red cả6 file đúng target|new_tests_base.tap|
| `(cd server && node --test --test-concurrency=1 test/world_v2_*.test.js)` |23 pass,0 fail/skip|world_final.tap|
| `(cd server && node --import ../tests/net/register.mjs --test --test-concurrency=1 test/shared_benches.test.js)` |5/5 pass|shared_benches_final.tap|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` |945 pass,3 fail,9 skip /957|v2_final.tap|
| Cùng full-v2 command trong `/work/base` |947 pass,1 fail,9 skip /957|v2_base.tap, v2_comparison.json|
| `node /work/attach/G15b-in/checks.mjs provides /work/repo` |5/5 PASS|provides.txt|
| `node tools/ci_brand_grep.mjs` |FAIL kế thừa, output bằng base|brand_final.txt, brand_base.txt, brand_comparison.txt|
| `node /work/attach/G15b-in/checks.mjs brand /work/repo base` |PASS phần thay đổi|brand_changed.txt|
| `HPW_DEBUG_DIR=/work/evidence/g15b/waterbfs node --import ./tests/net/register.mjs tools/waterbfs.mjs` |5/5 tới được|waterbfs.log, waterbfs/water_debug.png|
| `git diff --check` và scope/prefix audit |PASS|diff_check.txt, scope_audit.json, diff_stat.txt, git_status.txt|

Full v2 không đạt: hai failure **mới** là `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS` và bản `game`, tại tests/v2/migration_220.test.mjs:24, actual có thêm v2_street_events. Không đổi bảng/prefix/schema để giấu lỗi. Bản base cùng tên hai test ấy đạt; owner I1 cần thêm đúng table vào inventory (hunk chưa áp dụng). Failure kế thừa đúng tên `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap`, cùng assertion `portrait-controls corner-1 clipped outside stage` có trên base.9 skip trùng base. Brand toàn repo cũng giữ nguyên hit cũ js/gfx/profile.js và các encoded literals; scan diff mới đạt. Không sửa các file ngoài quyền để ép suite xanh.

HTTP/WS proof trong world_final.tap boot server thật, thêm feature **chỉ trong test**. Hai client V2 ở cùng derived K1 nhận state identical và đúng một start/end; tổng7 connection gồm unrelated/stale/closed/legacy CAPS và resume, bị loại đúng trường hợp. Saved spawn chuẩn rồi gửi STATE qua gateway/Validator thật, không assign session.entity/session.area. Flag-off so với omitted feature:51 timer,51 timer registrations,19 subscriber kinds,116 route,16 benches; hai world routes404 và snapshot subscription/timer/route bằng nhau. Migration test riêng chứng minh delta chỉ table230, reapply giữ row, FK0, indexes3 và runner game policy hp_game đúng.

## Tự nghiệm thu và bàn giao

| Acceptance | Kết luận |
|---|---|
| B1 migration/idempotence/off parity/16 benches |PASS|
| B2 mọi paid kind first/replay/concurrent/restart/late replay |FAIL toàn mục: tea/vending đạt; first fares dừng bắt buộc bởi movement. Old fare receipts chỉ replay, không claim debit/boarding.|
| B3 geometry/route/dock/time/class/fuel delegation/tap |FAIL phần actual extended-class authority: adapter/refusal/retry/tap tests đạt, nhưng actual container dùng wire car chưa thể phân biệt; G9 fuel production unavailable/deferred.|
| B4 hai connected client/state/start/end/restart/leap/dispose |PASS|
| B5 trace120s không rejection |FAIL, boarding disabled theo gate|
| B6 contracts/hunks/required commands/no shared edits |FAIL tổng gate vì hai inventory failure mới; Provides/REQUIRES, new23/23, benches5/5, changed-brand/scope/diff đạt.|

[G15_WIRING.md](v2/G15_WIRING.md) bàn giao hunk server FEATURES sau game/v2; client dynamic start trong gate với placeholder entry c; explicit authenticated net port/error->code; G20 initSolo/registry và **một** store/wallet; G9 online/solo + G5e registerFuelTank một activation; G10 phân loại point kind/dedupe/recovery; G2 payTask/solo.finish ghép eventModifiers vào modifiers cũ. G11/G0 còn chênh owner default real-customer premium “trên cap” với services.js hiện clamp effectiveQuality: ghi rõ, không sửa pay engine. REL2/I1 owns release content/assets manifest; XB5/XB6 consume G15a positions/fixedProps; Activities props-only; weather/n31 thuộc G12.

Ảnh game: **[]**. Diag/tour/browser/perf: **N/A server-only, không Chromium/GPU, c/d chưa merge**; không dùng mask waterbfs hoặc mock làm bằng chứng render/online boarding. Host/c/d cần ảnh UI/map VI/EN và diag trên môi trường thích hợp sau wiring; waterbfs5/5 chỉ là kiểm reachability nền. Giữ defaults tables:17 canonical buses5/6/6, tier thấp hiển thị9 nhưng server validate17; ferryA/service theo shared; vending8k/10k/12k, tap0, không bịa needs/fuel amounts.

Chỉ append mục G15b vào KNOWLEDGE.md và commit file allowlist với subject `G15b: giao dịch giao thông và lịch biến cố phố`. Không push/deploy. Self-review chi tiết từng điều kiện/lệnh/bằng chứng và diff/status ở `/work/evidence/g15b/self_review.md`.

STATUS: PARTIAL: movement authority không hỗ trợ ride120s nên first fares/boarding dừng; full v2 còn hai migration220 inventory failures mới ngoài allowlist; I1 wiring/G9 fuel deferred.
