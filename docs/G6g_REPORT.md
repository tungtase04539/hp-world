# G6g — nhóm hướng dẫn và chụp ảnh

Dispatch BASE: `440755dcfd3d30da5ee067950fd49635c3b345ef` (`noibo`, 07/11/2026).
Phạm vi: adapter server và solo chưa nối boot, dùng G6c/G2/G3f/G3g thật.
Không tạo migration, plugin `tour_photo`, UI hoặc bộ mô phỏng/tiền công mới.
Commit implementation: `c791095b50a23f8801dcf8b2466ed1020d4d0e87`; các commit
hoàn tất sau đó chỉ chốt báo cáo. Hash nội dung code/test của tree đã kiểm:

| Tệp | SHA256 |
| --- | --- |
| server/src/game/jobs4/service_tour.js | 72dc649736275ce1152b9af094bb13187bacf4fdbef653981f7f3bb726c9381e |
| js/v2/solo/service_tour.js | ee29543bff0a7b592e64a20630480426cce3446193d6120c419ea7714181a21f |
| server/test/jobs4_service_tour.test.js | 5242466b9b644cf9a4868e1af4e689e5ffccc3cf94d21d44b42a4aa70fea4e25 |
| tests/v2/g6g_solo.test.mjs | d519c09c32f5e125441d20d3cd0e76a721bfec5f8fb8d244439af442b2b1e866 |

## Nguồn và contract gate

Đã đọc PROJECT_PRIMER trước khám phá, INPUTS/COMMON/BASE_FACTS, APPROACH_G6 §§1–8
và final cross-check, BUILD_G6; đối chiếu migration221/238, G2 host/task/groups/pay,
G3f `G3_PORT_WIRE_V1` và ghi chú tích hợp G3g. Các promise trong BASE_FACTS được
kiểm lại bằng mã thật của dispatch, không coi chúng là implementation sẵn có.

- SHA256SUMS đầu vào đạt: `/work/evidence/g6g/input_hashes.txt`.
- REQUIRES 40/40: `/work/evidence/g6g/requires.txt`; PROVIDES 3/3:
  `/work/evidence/g6g/provides.txt`. Cả ba export có test hành vi.
- `/work/evidence/g6g/source_hashes.json` giữ SHA256 đầy đủ của các đầu vào và 36
  tệp dependency/entrypoint đã đọc; tất cả dependency bằng byte của BASE.
- Hai test mới được viết trước production và chạy trên `/work/base-g6g`, chỉ
  overlay test, dùng deps có sẵn: `red_base_solo.txt`, `red_base_server.txt`.
  Bản test đã commit cũng đỏ với ERR_MODULE_NOT_FOUND ở đúng production import:
  `red_committedtests_solo.txt`, `red_committedtests_server.txt`; hash từng overlay
  và lệnh chạy trong `red_committedtests_overlay.json`. Giữ cả các lần đỏ trước đó.
  Exit code nằm trong các tệp `.exit`; đây không phải lỗi thiếu tệp test.

## Vai, task và giới hạn quyền

Online: `huong_dan` là leader thật, dùng plugin/XP `huong_dan`; `tho_anh` dùng
plugin/XP `chup_anh`. Một người có guide thật và photographer NPC; hai người có
hai vai thật. `xe_om` luôn NPC cho tới G5. Test “1/2/3 real” của APPROACH §7.4
được hiểu theo final cross-check: 1/2 hợp lệ; người thứ ba hoặc yêu cầu real
`xe_om` bị từ chối, không được nhận vai photographer thứ hai.

Guide và photo dùng cùng seed, route, ID du khách và task G6c. Photo có brief
“Cả đoàn trong khung”; geometry lấy G6c/G16, `tourSim` nhận log guide đã lưu.
Guide thật không được thay bằng log NPC. Sau guide submit, photo state có
`task.tour.actions` chỉ gồm movement đã commit (walk_start/walk_end/gather) để G6c
hiển thị đúng geometry; trường actions không chứa lựa chọn story/quiz trong log
guide. Issued task trong placeholder
vẫn giữ nguyên. Wire chỉ có submit toàn log, nên đây là snapshot sau submit;
I1 không được coi nó là một luồng movement trực tiếp trong lúc guide chưa nộp.
Solo chọn photographer thì guide NPC
chạy lịch trong chính task guide G6c; NPC không có tài khoản/ledger/XP. `xe_om`
chỉ xuất hiện trong roster NPC, không được đưa thành một job nhận tiền.

Create/join/start kiểm party, presence cùng channel trong 40m, canPlay, age/u18,
daily limit, rank và work slot. Start kiểm lại mọi người; settlement kiểm lại
eligibility của từng recipient, kể cả người đã submit. XP legacy được seed bằng
`seedLegacyXpSql(q,id,jobId,tables,at)` trước `jobRankState`. Giờ lấy từ
`gameTime(now())`; `ctx.gameHour` legacy không quyết định cửa ca.

Migration221 thật nhận reservation:

```js
{ task_id:'j4:<uuid>', job_id:'tour_photo', group_id:null, status:'accepted',
  task:{kind:'tour_photo',shiftId,innerTask} }
```

Không có row G2 group, không thêm `tour_photo` vào `servicePlugins`. Minimum của
reservation bằng thời gian từ accepted tới expiry; expiry online = deadline +
120s, solo = deadline +1ms. Ordinary G2 finish trước expiry bị chặn; sau expiry
G2 đóng slot. Guard ordinary task-kind của G6c giữ nguyên. G2 accept/group-start
khác bị accepted slot chặn. Tour chỉ unwrap `innerTask` do authority đã lưu.
Tour cũng không expire/rewrite một reservation `ca_tau` đang accepted: G3/G2
phải kết thúc slot đó trước khi tour có thể bắt đầu.

## API server và wiring cho I1

```js
createTourPhoto({
  db, tables, authority, playtime, bus?, now?, seedOf?,
  serviceCtx?, eventModifiers?, onEmissionError?
})
// -> {create,join,leave,start,submit,cancel,state,finalizeDue}
// create/join/leave/start/submit/cancel/state(accountId, body) -> Promise<{state,replay}>
// finalizeDue(nowMs?) -> Promise<[{shiftId,finalized? ,replay?}]>

await register(app, {enabled:true, tables, authority, playtime, serviceCtx,
  eventModifiers, deviceIdOf?, bus?, now?})
```

`tables` chứa economy/jobs/ranks thật. `authority.context(id,{q,now})`,
`sessionOf(id)` và `deviceIdOf(id)` là nguồn server. Có thể cấp
`contextInTx(q,id)` và `playtime.usedTodaySInTx(q,id)`; các hàm preload tương ứng
vẫn cần có. Provider trong transaction phải dùng `q`, tránh deadlock PGlite.
Device không biết được lưu null và không tăng bonus; device biết được hash.

I1 đăng ký module mới từ composition root đang bật v2, sau G6f/G2, truyền
`serviceCtx(q,id)` từ `jobs4Service` để lấy passport-backed `soUnlocked` (và
`prose` nếu provider có). Truyền authority/presence, thời tiết G1, playtime,
device và `eventModifiers({accountId,jobId,now,q})` của G15. Mặc định modifier
bổ sung là `[]`; không tự tạo street-event hay premium. Bus mặc định là v2bus.
Adapter `register` provide service tên `tourPhoto`; I1 không đăng ký một ordinary
tour plugin. Có thể gọi `finalizeDue` từ lifecycle có sẵn; module không tạo timer.
Hàm đó chỉ dành cho authority, không có route cho client hay account tùy ý.

Flag: `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`;
chỉ true mới bật, `opts.enabled=false` thắng mọi cấu hình. Off không gọi app/DB/
bus/timer và route trả 404. Stop đánh dấu service unavailable cho handler đã đăng ký;
không có subscriber/timer riêng cần hủy.

HTTP cùng identity/safe pattern api/jobs3, Bearer UUID/account active, age/playtime:

| Route | Body/query chính xác |
| --- | --- |
| GET `/v1/jobs4/service/tour/state` | `{shiftId}` query, không khóa thừa/lặp |
| POST `.../create` | `{role,reqId}` |
| POST `.../join` | `{shiftId,role,reqId,revision}` |
| POST `.../leave`, `.../start`, `.../cancel` | `{shiftId,reqId,revision}` |
| POST `.../submit` | `{shiftId,taskId,reqId,revision,events}` |

Start/cancel leader-only; leave self-only. `reqId` là chuỗi opaque 1–160 ký tự,
revision là safe integer không âm, shiftId UUID, taskId public `j4:<uuid>` của
caller đã lưu. Bất kỳ task/seed/duration/money/quality/rank/device/account/species/
weight thêm vào body đều bị từ chối. Small body/query ≤2048 byte; toàn body submit
≤256KiB; envelope event ≤256 byte và số lượng theo G2 `logLimits(tables.jobs)`.
Thứ tự gốc được kiểm trước `normalizeLog`; không sort một log lỗi thành hợp lệ.
POST không nhận query. Client phải refetch sau stale_revision rồi tạo reqId mới;
retry mạng phải giữ nguyên body/revision/reqId.

## State, receipt và recovery

Chỉ migration238 `v2_jobs4_mixed_shift/member`, parent `kind='tour_photo'`.
Member SELECT/UPDATE/INSERT và recovery đều kiểm kind qua parent; ca_tau không
được truy cập theo shiftId tour, sửa hoặc settle. G3 routes cũng từ chối tour.
Mọi mutation khóa accounts theo thứ tự ID, rồi shift, rồi task theo account ID.
Snapshot roster/membership revision được kiểm lại sau lock; đổi roster thì retry.

Private shift `state` có `version:1`, members/lastSeenMs/withdrawn/disconnected,
`membershipRevision`, `openUntilMs`, `lastNowMs`, create receipt, requests,
active và terminal/receipt. `active` giữ fromMs, deadlineMs và member taskId,
rank, modifiers, deviceKey, playedMinutesStart. Member row giữ log/submitted_at/
result; task/scenario là bản authority. Request receipts tối đa4096, hash toàn
command cùng account/op/kind. Cùng reqId khác body là idempotency_conflict.

Terminal proof giữ evaluations, hash log/scenario, finishedAt và cancelled;
receipt giữ inputs planner và results theo member. Nó độc lập với placeholder
status/result mutable của G2. Trong cùng transaction: persist/re-read proof dưới
lock, gọi `planMixedSettlement`, ledger dương với key `job4:<memberTaskId>`,
source `job4_wage`, job đúng vai, flow income; cập nhật own-job XP và placeholder
về job thật/done/result một lần; lưu member result và group receipt. Rollback
không để lại nửa tiền/XP/log/receipt. Final receipt chặn trả lại tiền/XP qua reqId
mới, hai instance, restart, G2 expiry hoặc placeholder cancelled.

Public state gồm shiftId/kind/version/status/revision/leaderId, roster ba vai,
ownRole, taskId/task riêng caller, startedAtMs/deadlineMs, final quality/result.
Không trả raw log, device hoặc private receipts. Caller/kind/party được xác thực
trước lazy recovery. Outsider/wrong-kind state không làm mutation. Poll chỉ cập
nhật lastSeenMs của caller sau kiểm disconnect; không kéo dài hoạt động người khác.

Lobby deadline 10 phút. Running deadline = start + maxDurationMs của stored
scenario; mất presence hoặc heartbeat quá60s chuyển trạng thái disconnected bền,
không được poll lại để lấy quyền. Missing/withdrawn/disconnected/cancelled/AFK
nhận0. Member bị xóa account có zero receipt, không seed lại XP hoặc tạo lại
placeholder bị FK cascade; người còn lại vẫn được settle. Party membership được
kiểm lại cho từng recipient trước trả tiền. Khi mọi real member terminal hoặc
deadline tới, settlement dùng log đã lưu;
submit muộn không thêm evidence. `finalizeDue` dùng cùng proof, account lock và
eligibility; không tự hủy một log hợp lệ đã submit. Lobby hủy trước start không
có wage task để settle. Các giới hạn10 phút/60s/120s/4096 là engineering limits,
không phải công thức kinh tế hoặc tuning look.

Shared quality = mean valid real members trong `planMixedSettlement` G3f. Mỗi
người dùng job/rank/duration/history riêng, G0 groupMoneyBonus/u18Boost qua G2;
empty-valid quality hữu hạn bằng economy minimum, tiền/XP0. Không chép rate,
cap/decay, quality clamp hay premium. Sau commit mới validate và emit
`v2.shift.done` đúng sáu trường `{accountId,shiftId,jobId,quality,valid,amount}`,
shiftId = public memberTaskId. Theo G2 pay.js, invalid/AFK quality0 không emit.
Bus lỗi không đảo payment và replay không emit thêm; không tạo bus schema/outbox.

## Solo

```js
createSoloTourPhoto({store,tables,now,rng,onEvent?,soUnlocked?})
// -> {store,create,join,leave,start,submit,cancel,state}
// methods(accountId,body,trustedContext) -> {state,replay}, synchronous
```

Dùng store G6/G2/G20 được inject; một real guide hoặc photographer, các vai khác
NPC. Join thêm người bị từ chối. Trusted context do host cấp canPlay/age/played
minutes/accountCreatedAt/venues/weather/jobIdleMs; không phải HTTP client body.
`soUnlocked` là list hoặc provider đồng bộ theo account. Seed từ rng inject.
Pure task/evaluation helpers nằm cùng tệp solo vì allowlist chỉ cho hai runtime
module; server import chính các helper này. Import không truy cập browser storage.

Namespace `v2.service.tourPhoto.<account>` giữ shifts/private receipt; reservation,
XP và serial nằm trong `v2.jobs4.account.<account>`, tiền chờ nằm đúng
`v2.jobs4.pendingWallet`. Mọi thay đổi trong một store.tx đồng bộ. G20 giữ bền toàn
document; test khởi tạo lại `createLocalSoloStore` kiểm reload/replay, không có
storage thứ hai hoặc công thức wage khác trong adapter.

## Validation và giới hạn

Targeted cuối đạt21/21 server và8/8 solo, có disk/G20/lock/ca_tau reservation,
public movement context, late party loss và deleted-account recovery. Toàn bộ jobs4
trên tree cuối đạt116/116 (`jobs4_final_tree.txt`, exit0). Mọi lần đỏ của rà soát được giữ trong
`review_red_*.txt` và lần thử gate window sai giả định nằm ở
`server_targeted_final.txt`; bảng live hiện mở24h, kiểm seam window dùng injected
restricted table, không sửa job data.

Full v2 trên code đã commit:1636 tests,1617 pass,6 fail,13 skip
(`full_v2_committed.txt`, exit1; cả8 G6g đạt). Lượt này chạy lại sau chỉnh sửa
server cuối, không lấy kết quả trước chỉnh sửa làm bằng chứng final.
Full server cuối:1989 tests,1968 pass,5 fail,16 skip (`server_final.txt`, exit1;
cả21 G6g đạt). Lần trước có1983/1962/5/16; log trước vẫn được giữ.
Các lỗi đều có đối chứng base theo tên ở
`base_client_failures_git.txt`/`base_g3c_isolation.txt` và
`base_server_failures_exact.txt`; không sửa test/runtime upstream.
`failure_comparison.json` giữ hai tập tên và counts; cả V2/server có zero new
failures. Pristine base đối chứng giữ HEAD bằng BASE và working tree sạch.

Các lệnh chạy từ root repo; logs nằm trong `/work/evidence/g6g/`, kèm `.exit`:

| Lệnh | Kết quả / log |
| --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6g_*.test.mjs` | 8/8; `solo_final.txt`, exit0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` | 1636 total/1617 pass/6 fail/13 skip; `full_v2_committed.txt`, exit1 |
| `(cd server && node --test --test-concurrency=1 test/jobs4_service_tour.test.js)` | 21/21; `server_g6g_review_final.txt`, exit0 |
| `(cd server && node --test --test-concurrency=1 test/jobs4_*.test.js)` | 116/116; `jobs4_final_tree.txt`, exit0 |
| `(cd server && npm test) > /work/evidence/g6g/server_final.txt 2>&1` | 1989 total/1968 pass/5 fail/16 skip; exit1; cả21 G6g đạt |

G2 hiện không có API cancel accepted task. Test race dùng `expireTasks` thật và
`createJobs4.state` thật song song với tour; nhánh cancelled-row dùng cập nhật DB
đối kháng, không gọi nó là một API cancel có thật. Fixture disk đóng/mở lại PGlite;
fixture G20 tạo lại store thật từ document đã persist, không chỉ tạo lại service.

Đối chứng giữ nguyên tên từng test, không gom lỗi mới thành “inherited”:

| Suite | Test thất bại trên cả candidate và BASE sạch |
| --- | --- |
| V2 | shared modules stay pure, frozen exports and no live imports |
| V2 | G3a boot import graph and flag decision retain reviewed base bytes outside the explicit dormant allowlist |
| V2 | G3c leaves dormant G3a files byte-identical to the delivered baseline |
| V2 | G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap |
| V2 | migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS |
| V2 | migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS |
| Server | G9r migration 240: real migrate twice, partial-DDL retry, selective backfill, constants, CHECKs and existing RLS |
| Server | /probe answers PING, closes on anything else, enforces the per-socket limits |
| Server | G11 engine and HTTP: transactional providers, caps, identity, safety, replay, rollback and leases |
| Server | G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage |
| Server | G15b REAL HTTP + connected V2 clients: accepted derived area, identical state, one start/end; unrelated/stale/cleared/reconnect excluded |

V2 base repro gồm17 test/11 pass/6 fail; server base repro gồm39/34/5. Các lỗi lần
lượt là purity scan rare_items; Git ancestor G3a thiếu; pin byte G3c; layout G3c;
hai migration220 pin232 thay vì242; migration240 còn thấy241/242; probe count1
thay vì0; ledger amount CHECK của fixture ride và parent; duplicate worldV2
registration. Chi tiết assertion và phép trừ tập tên nằm trong logs đối chứng và
`failure_comparison.json`. Không cài thêm dependency hoặc chạy PostgreSQL/GPU.

Brand grep toàn repo exit1 và log bằng byte với clean BASE (`brand_comparison.json`),
gồm token thiết bị tại `js/gfx/profile.js:4` và encoded generated data hiện hữu. Changed-file
brand/emoji scan đạt. Raw audit helper gặp ENOBUFS vì `git show BASE:KNOWLEDGE.md`
dài hơn2MiB trong khi execFileSync mặc định1MiB. Chạy cùng checker qua evidence-only
`audit_exec_buffer.mjs` nâng buffer cho đúng lệnh đọc KNOWLEDGE; không đổi assertion,
allowlist hay source checker. Audit precommit đạt sáu tệp và EOF append hợp lệ.

Các kiểm tra cuối chạy qua `/work/evidence/g6g/final_checks.py` (phase precommit
và final), lưu nguyên lệnh/exit/output trong `precommit_checks.json` và
`final_checks.json`. Requires40/40, Provides3/3 và audit assertions đạt; diff có
đúng5 additions nêu trong allowlist và1 EOF append KNOWLEDGE, không có file khác.
`git diff --check` và kiểm toàn diff so BASE đạt. Tự rà soát cuối nằm ở
`/work/evidence/g6g/self_review.md`, từng hàng có PASS/FAIL, lệnh và evidence;
không coi raw audit ENOBUFS hoặc full-suite exit1 là exit0.

G6g không có mount/UI/asset mới; visual art/placeholder và boot smoke thuộc G6f.
Không tải hoặc thay world/render, không chạy Chromium/diag/waterbfs; entrypoints
và dependency được hash bằng BASE, static test kiểm không có default import mới.
G6c dùng sunDirection thuần toán học qua geometry hiện có. Node fixture/DOM suite
không chứng nhận production I1 wiring, GPU hoặc hiệu năng. PGlite chứng minh
transaction rollback/serial replay và SQL lock order; PostgreSQL nhiều connection
vẫn là host validation, không suy chứng nhận row-lock concurrency từ PGlite.

I1 còn nối server/solo lifecycle, trusted providers và UI/shared mounts; G5 mới có
thể mở real xe_om. Không có proposal tiền/giá/art mới. Dữ liệu engineering ở trên
được công bố để I1 review; không đề nghị nới bus/G2/G3 schema hay gate hiện hữu.

STATUS: GO
