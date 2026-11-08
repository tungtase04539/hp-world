# NX11 — Một world provider trong kiểm thử HTTP

Ngày: 2026-11-08. Dispatch/root base: `6bf4a68f3fd816e78a55ace2686ead7a9104fa61`.
Bằng chứng và self-review: `/work/evidence/nx11/`.

Fixture HTTP đã dùng đúng một world provider do graph production đăng ký.
Registry vẫn từ chối duplicate thật; service đầu tiên và HTTP state vẫn hoạt động
sau lần thử đó. Chỉ đổi hai entry point kiểm thử, hai fixture mới và báo cáo này.

Đã đọc primer trước, CLAUDE.md, phần G15b/I1 của KNOWLEDGE.md và hợp đồng G0b/G0c.
KNOWLEDGE.md giữ nguyên để integrator append ghi chú cuối báo cáo.

## Boot và phạm vi fixture

Boot thực tế: `startServer` → `FEATURES` → `game/v2.register` →
`loadV2Features` discovery các feature production → `features/world_v2.register` →
`api/world_v2.register(app, {enabled:true, bus, fuel:createI1WorldFuel(app)})` →
`app.provide('worldV2', service)` và hai route → `i1.ready('world_v2')`.
Fixture chờ readiness I1 và lấy world bằng `app.get('worldV2')` sau `startServer`.
Đường bật giữ nguyên mọi entry trong FEATURES, gồm các feature I1 khác.

Inspect chạy đầu tiên để đếm provide, lấy từng instance route thực từ router,
đếm timer/subscription và nhận diện phần do street scheduler tạo từ call site.
Clock được cài ngay trong inspect trước các feature hoặc tick đầu tiên; pha
`before` dùng epoch cộng thời gian monotonic, tiếp theo là ranh giới start/after/end.
Kỳ vọng occurrence và zone lấy từ canonical `loadWorldTables()`; API production
tự tải dữ liệu canonical. Không có tables injection vào wrapper, options seam mới,
thay đổi lịch transit, Validator, CAPS hay gán session.area.

So flag-off dùng hai graph khác nhau có chủ đích: FEATURES thiếu registry làm
reference và FEATURES production có registry bị gate bởi `v2.enabled=false`.
Snapshot đầy đủ phải bằng nhau; GET state/POST buy đều 404, không world service,
không world timer/subscription và 16 benches. Đường bật có 82 benches.

## Red trước sửa và kết quả thực thi

Trước sửa đã lưu SHA/hashes tại `dispatch.json`. SHA-256 HTTP target gốc:
`701bd1529f98ee9044572e0271034e868ab7dd8c64d2c2aaab657b361aef3e83`.
Chỉ thêm regression trước lần red đầu. Tệp HTTP gốc còn nguyên byte;
`red-target-integrity.json` xác nhận. Child bỏ `NODE_TEST_CONTEXT`, chạy TAP có
timeout riêng, kiểm số ca thực thi, exit, signal và không skip/cancel/todo.

Lệnh red/green chính, từ gốc repo:

```sh
timeout 180s node --test --test-concurrency=1 server/test/nx11_world_provider.test.js
timeout 180s node --test --test-concurrency=1 server/test/world_v2_http.test.js
```

Red đầu: exit 1; child exit 1, 2 ca thực thi, 1 đạt/1 lỗi,
0 skip/cancel. Lỗi thật là `service worldV2 already provided`, stack đi qua
registry provide và API được append lần hai trong fixture HTTP gốc. Không phải
thiếu helper/import/bootstrap. `red.log`, `red-verdict.json` giữ lỗi/exit.
Đã copy regression/helper mới vào snapshot dispatch riêng `/tmp/nx11-dispatch`;
replay cùng lệnh ở đó vẫn đỏ cùng lỗi (`red-pristine-replay.log`). Không restore
base lên cây đang sửa.

Green regression: exit 0, 1 ca outer đạt, child HTTP 2/2 và child startup rejection
1/1, không skip/cancel/todo, không bị kill/timeout (`green-first.log`). Green HTTP
độc lập: exit 0, 2/2, không skip/cancel/todo (`http-first.log`).

## Counts, negative và teardown

Số dưới đây là quan sát tại boot, không phải hằng số kiểm thử lấy từ lịch sử I1.
Assertions khóa parity hai graph off và phần tài nguyên world sở hữu.
`http-observations.json` chứa snapshot nguyên vẹn; `counts-summary.json` chứa bảng.

| Quan sát | Off, thiếu registry | Off, registry production | On, production |
|---|---:|---:|---:|
| Game/admin routes | 116/5 | 116/5 | 174/5 |
| Timer registrations/live | 51/51 | 51/51 | 62/61 |
| Subscription kinds/callbacks | 19/65 | 19/65 | 20/75 |
| World provide attempts/success | 0/0 | 0/0 | 1/1 |
| World route instances | 0 | 0 | 2 |
| Street scheduler timers/subscriptions | 0/0 | 0/0 | 1/4 |
| Benches | 16 | 16 | 82 |

Hai route là `GET /v1/world/state`, `POST /v1/world/buy`; timer
`v2_street_events` chạy 10.000 ms, bốn subscription là `player:join`,
`player:leave`, `social:caps`, `conn:close`. Timer registrations và live khác nhau
vì có timer một lần đã chạy; totals được ghi để tham khảo, không hardcode.

Negative nằm trong lệnh HTTP thật ở trên: gọi
`app.provide('worldV2', app.get('worldV2'))`, assert lỗi hiện hữu. Tổng attempts
thành 2, success vẫn 1, rejected 1; identity service không đổi, route vẫn đúng 2,
không tăng route/timer/subscription so với ngay trước negative, HTTP xác thực sau
negative trả 200 và body y hệt. Scheduler đã stop/start có chủ đích trước pha event,
nên số đăng ký tích lũy tại negative là 2 timer/8 subscription; negative đóng góp 0.

Hai client thật đi guest → join ticket → HELLO/WELCOME/WORLD/READY → CAPS → STATE
được gateway chấp nhận. HTTP không auth trả 401, hai state xác thực giống nhau,
payload start/end giống nhau, mỗi transition đúng một lần; overlapping ticks và
stop/start/replay không lặp transition. Unrelated, stale, cleared, legacy và
reconnect không được nhận event ngoài thẩm quyền. Quan sát: K1, `k1.86.0`, 7 WS
clients kể cả reconnect; không ghi auth tokens (`G15b connected truth` trong log).

Ca fault riêng vẫn boot toàn bộ FEATURES rồi cố tình throw trước listen:

```sh
timeout 45s node --test --test-concurrency=1 --test-reporter=tap server/test/fixtures/nx11/startup_rejection.mjs
```

Exit 0, 1/1; trước reject đã có 1 provide/1 service, 2 route, 1 scheduler timer.
Đây là fault fixture riêng, không biến lỗi startup thật thành thành công.
`startServer` tự undo DB/transport/timer khi reject; fixture bổ sung stop hooks
vì lúc đó chưa có `app.stop`. Log: `startup-rejection-first.log`.

Mọi ca off/on/fault đều dừng scheduler, chạy stop hooks một lần, clear timer,
dispose listener, đóng DB/transport. Client được ghi nhận ngay khi mở, terminate
và bỏ listener khi kết thúc. Teardown ghi 0 timer, 0 world subscription,
0 bus/v2 listener, 0 connection; DB đóng, probe cả hai cổng bị từ chối kết nối,
mọi client CLOSED và không listener, không lỗi stop. Child thoát tự nhiên.

## Kiểm chứng bổ sung và gates

```sh
timeout 180s node --test --test-concurrency=1 server/test/world_v2_scheduler.test.js server/test/world_v2_transit.test.js server/test/world_v2_buy.test.js server/test/world_v2_bench.test.js server/test/world_v2_migration.test.js server/test/shared_benches.test.js
```

Exit 0, 27/27, 0 skip/cancel/todo (`world-focused.log`): giữ coverage bus/ferry,
boarding guard, purchase/replay, scheduler rollback/restart, migration và benches.
Phạm vi chứng minh là sửa fixture HTTP, không phải thêm chức năng transit.

Đã xem plan có bound trước khi run, cùng root base: `selector-plan.json`,
12/1.200 tệp, `full=false`; không dùng `--full` hay toàn suite.

```sh
timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Selector exit 0, dòng chính xác tại `selector-run.log`:

```text
TEST_SELECT pass=105 fail=0 files=12 ms=325664 skip=5
```

Không có selected failure. Năm skip là một ca R0 thiếu `R0_OV` và bốn ca Pages
thiếu pinned asset Git objects/deploy inputs; không thuộc target HTTP/regression.
Một kiểm bổ sung I1e từng chậm ở selector nên đã chạy control có bound:
ca timeout riêng đạt 1/1 ở base và candidate. Replay cả file I1e đầu tiên trên
archive thiếu Git metadata lỗi 2 ca setup; không dùng làm bằng chứng lỗi nền.
Sau khi thêm metadata Git chỉ trong snapshot ngoài repo (không checkout/restore
source), replay cả file đạt 11/11 (`selector-i1e-base-git-replay.log`). Giữ mọi log
thử ban đầu; không sửa I1e hoặc tool ngoài scope.

REQUIRES: 8/8 bằng JS `RegExp(pattern, 'm')`; Provides: 2/2 bằng cả RegExp và
`timeout 10s rg -n 'G15b REAL HTTP' server/test/world_v2_http.test.js`,
`timeout 10s rg -n 'nx11_world_provider|NX11' server/test/nx11_world_provider.test.js`.
Lệnh và output: `check_contracts.mjs`, `contracts.json`.

`timeout 120s node tools/ci_brand_grep.mjs --json`: exit 1 ở cả candidate lẫn
dispatch snapshot, cùng hai hit nền `js/gfx/lod/horizon_data.js:1556` và
`js/gfx/profile.js:4`; 0 hit ở changed files (`brand.json`, `brand-base.json`,
`brand-scope.json`). Không sửa lỗi nền ngoài allowlist.

Scope proof dùng đủ `git diff --name-only <DISPATCH_BASE>`,
`git ls-files --others --exclude-standard`, rồi `git diff --stat <DISPATCH_BASE>`;
mọi path thuộc allowlist. Hash các production contract target không đổi.
Không sửa KNOWLEDGE, graphics/world/data/migration/registry/provide hoặc dependency.
Không assets/download/browser/GPU/push/deploy; diag không áp dụng cho thay đổi test.

Commit dùng subject `NX11: dùng một world provider trong kiểm thử HTTP` và trailer
`Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. Acceptance checker chạy sau commit;
kết quả cuối, SHA commit, scope/stats và mọi acceptance item được ghi trong
`/work/evidence/nx11/self_review.md`. Không còn công việc implementation NX11;
hai hit brand nền và thiếu input của các ca skip không được chứng nhận đã sửa.

## NX11 (2026-11-08)

Ghi chú sẵn để integrator append EOF KNOWLEDGE.md: fixture HTTP world phải dùng
provider do production FEATURES/registry discovery đăng ký và lấy bằng
`app.get('worldV2')`; không append thêm API world. Cài clock trong inspect đầu tiên
trước feature register/tick. So flag-off registry bị gate với graph thiếu registry
có chủ đích; canonical tables được wrapper tự tải, không có options tables seam.
Kiểm duplicate bằng `app.provide('worldV2', app.get('worldV2'))`: lỗi duplicate
vẫn bị từ chối và service/HTTP đầu tiên còn hoạt động. Fixture phải dọn stop hooks
cả khi startup reject trước khi có app.stop; kiểm timer/listener/client/DB/cổng.
Off parity đo 116 route/5 admin/51 timer/19 subscription kinds/65 callback/16 benches;
production on 1 world provider, 2 world routes, 1 timer/4 subscription world và
82 benches. State/start/end/exclusion/reconnect/replay thật giữ nguyên.

STATUS: GO
