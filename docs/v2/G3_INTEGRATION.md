# Ca tàu: máy chủ và kho mixed V1

Entry chưa nối boot là `server/src/game/jobs4/port.js`. I1 gọi `register(app, opts)`
khi bật v2; G3h sở hữu client/solo/lobby. Không có plugin kinh tế `ca_tau`, hàng nghề
mới, timer, subscriber hoặc service được tạo khi import. Bốn plugin thường được I1
truyền thẳng cho G2, không qua service này.

```js
import { createPortShips, finalizeDue, register } from '../../server/src/game/jobs4/port.js';

const port = createPortShips({
  db, tables, authority, playtime, bus, now: () => clock.nowMs(),
  weatherOf: nowMs => sharedWeather.snapshotAt(nowMs),
  eventModifiers: ({ accountId, jobId, now, q }) => portEventModifiers(q, accountId, jobId, now)
});
await port.create(accountId, { role: 'ra_hieu', reqId: 'opaque-client-request' });
// I1 owns lifecycle scheduling; both forms are bound and timer-free here.
await port.finalizeDue(clock.nowMs());
await finalizeDue(port, clock.nowMs());
await register(app, { enabled: true, tables, authority, playtime, bus, weatherOf });
```

`createPortShips` trả facade frozen với `create/join/leave/start/action/state/submit/cancel`
nhận `(authenticatedAccountId, body)` và `finalizeDue(nowMs?)`. Hàm named
`finalizeDue(port, nowMs?)` cần service đã tạo; không dùng singleton hoặc `this`.
`register` trả service và đăng ký provider `portShips`. `enabled:false` được kiểm
trước mọi truy cập app/DB; khi không có override, thứ tự là config.v2.enabled rồi
`parseBool(V2_ENABLED)`, mặc định tắt. Không có adapter discovery mới trong gói này.

Authority bắt buộc cung cấp `context(id)` tin cậy, `sessionOf(id)` trả
`{channel,entity:{x,z}}`; `deviceIdOf(id)` thiếu thì thiết bị unknown, không tăng thưởng.
Device key được băm trước khi lưu. Weather cần `weatherOf(nowMs)` hoặc
`authority.weatherOf(nowMs)`; nếu không, dùng `context.weather` tin cậy. Gateway nền
không cung cấp weather nên I1 phải nối nguồn thời tiết chung. Không dùng gameHour cũ
của gateway. `seedOf` chỉ là hook máy chủ mặc định crypto; `standardMinutes` tùy chọn
phải nằm trong khoảng G0, mặc định G3f tính 6 phút. Không nhận hai trường này qua HTTP.

Provider được warm trước checkout để gateway/playtime nạp cache. Ngay trong giao dịch,
service gọi lại authority và playtime, đọc trạng thái/age/created_at account đã khóa,
và đối chiếu playtime_daily của ngày VN. Adapter dùng DB nên cung cấp
`authority.contextInTx(q,id)` và `playtime.usedTodaySInTx(q,id)`, hoặc dùng `q` trong
tham số tùy chọn thứ hai `{q,now}` của các callback thường; không mở transaction lồng.
Hạ quyền chơi, giới hạn ngày và AFK được kiểm lại lúc chốt mọi người nhận, kể cả đã submit.

Migration forward-only `238_jobs4_port.sql` tạo đúng hai bảng chung:

| Bảng | Hợp đồng |
|---|---|
| v2_jobs4_mixed_shift | id UUID, kind ca_tau/tour_photo, leader FK, party_id, seed, status, round, scenario/state JSONB, revision, expires_at |
| v2_jobs4_mixed_member | shift/account, role, device_key, round, task_id, log, submitted_at, result; PK shift/account và unique shift/role |

FK account và member→shift đều CASCADE. Index theo kind/status/deadline, party/leader,
account/shift và create receipt. Migration runner sở hữu checksum/rerun no-op và
FORCE RLS/policy server_only ở schema game; schema public dùng RLS theo pattern 220.
Không sửa bảng G2, không dùng group/member G2. G6g tái dùng migration này với
`kind='tour_photo'`, namespace state riêng; mọi query mixed của port lọc ca_tau,
kể cả truy cập member qua parent. Port không được tiến, xem hoặc sửa tour_photo.

Private state giữ nguyên reducer/schema `G3_PORT_WIRE_V1` của G3f, thêm `port` V1:

| Trường private | Nội dung |
|---|---|
| create | reqId + SHA256 của kind/account/op/toàn body create; giữ qua restart/terminal |
| requests | version, accountId/op/round/reqId/hash; tối đa 50.000, hết ngân sách từ chối, không loại receipt cũ |
| active | vòng, fromMs/deadlineMs; mỗi member có placeholder, own rank/XP context, device, playedMinutesStart, modifiers |
| rounds | chứng từ bất biến từng vòng: version/round, evaluation thật, quality, finishedAtMs, replay hashes và kết quả từng task |
| taskJson | chuỗi JSON nguyên thứ tự khóa của task, đối chiếu nội dung với JSONB trước replay; cần vì scorer G3b V1 dùng JSON.stringify |
| membershipRevision/lastNowMs | retry roster khi thay đổi trong lúc chờ khóa; đồng hồ máy chủ không được lùi |
| nextRound/openUntilMs/scenario | vòng chờ khi cổng vòng sau chưa mở; lobby hết 10 phút thì cancelled |

Lobby10phút, trần50.000 receipt và batch100 call đến hạn là hạn mức hạ tầng kỹ thuật
của service, không thêm công thức kinh tế hoặc dữ liệu owner. Expiry120s đọc trực tiếp
tuning `placeholderExtraSeconds` đã có.

Receipt request giữ toàn bộ body bằng hash canonical, kể cả revision gốc. Replay được
kiểm trước stale/terminal, trả public state hiện tại và replay:true; body khác cùng key
trả conflict. State/result task của người khác, seed call, device/log/hash không ra wire.
`taskJson` là serialization của dữ liệu cùng task, không dựng/retime log hoặc thay scorer.
Action mỗi vai/vòng tối đa 2.000; log tối đa 2.000 event, 256 byte/event, toàn body
262.144 byte UTF-8. Kiểm thứ tự gốc trước G2 normalizeLog, yêu cầu envelope không mất dữ liệu.

Mọi mutation, kể cả GET tiến lười và finalizeDue: đọc roster có parent-kind, khóa account
theo ID tăng dần, sau đó shift FOR UPDATE, so lại membershipRevision/roster, rồi task
theo account ID. Thay đổi roster trong lúc chờ retry tối đa bốn lần; stale revision HTTP
không tự áp lại command. Bằng chứng PGlite kiểm SQL lock order và nhiều service; không
thay thế thử deadlock PostgreSQL nhiều kết nối của I1.

Create/join cần party thật, presence cùng channel và cách leader không quá 40m, role/rank,
canPlay/playtime và không nhận jobs3 accepted chưa hết hạn hoặc jobs4 accepted đang sống.
Start/cancel phải do leader hiện tại của party, đồng thời là leader call. Mỗi lần bắt đầu
vòng kiểm lại toàn bộ cổng cho 2–4 người thật online; crane tối thiểu tho, truck tho_ca,
hai bốc xếp từ hoc_viec. `gameTime(now)` G0 quyết định shiftWindowOpen cho từng nghề;
storm/thunderstorm chặn vòng. Không đủ điều kiện vòng tiếp theo thì giữ open cùng các
chứng từ đã chốt; GET hoặc start sau có thể mở vòng khi đủ điều kiện. SAVEPOINT bảo đảm
thử mở vòng sau thất bại không mất vòng trước.

Mỗi người thật ở đầu vòng có accepted placeholder G2 job_id ca_tau, group_id NULL,
task `{kind:'ca_tau_round',shiftId,round}`, expiry deadline+120s. Deadline lấy maximum
shiftMinutes[1] của các role-job đang tham gia + tuning 4 phút; trên bảng nền đều là
12 phút. `min_duration_s` reservation bằng khoảng accepted→expiry: `/finish` G2 từ
chối trước expiry, tại expiry G2 tự expire nó. Không có thời điểm ordinary finish
chấm và nhả reservation sớm; schema nền chấp nhận ca_tau nên không dùng fallback.

Reducer G3f sở hữu NPC/mốc/thứ tự/thời gian action và replay log. Host giữ reducer ở
vòng hiện tại để tự chốt tiền trước khi gate vòng sau. Presence cập nhật chỉ caller
state/action/submit; gap >60s chuyển NPC trước khi refresh, khóa payout của vòng đó.
Người reconnect được xét lại cho vòng sau; không khôi phục thưởng vòng đã takeover.
Rút lui không nhận thưởng. Cancel chốt vòng hiện tại bằng zero và giữ vòng trước.
Đủ vai thật terminal hoặc deadline thì chốt ngay vòng. finalizeDue xử lý tối đa 100 call
ca_tau đến hạn theo thứ tự deadline/id; I1 gọi lại nếu còn backlog. Không có timer nội bộ.

Terminal evaluation được ghi và đọc lại trong cùng giao dịch dưới khóa trước khi trả
thưởng. Chỉ `port.rounds` chứng minh đã trả, không suy từ status/result placeholder.
Planner thật `planShipSettlement` dùng verifiedMinutes không vượt server elapsed,
AFK max(authority idle, log gap), own XP/rank, age, played minutes đầu vòng, history
thu nhập VN-day của G2 và số phút done của own job. History thật gồm job_wage/job4_wage
và các nguồn G0/G2 đã bổ sung; ngưỡng thu nhập ngày của G0 hiện là soft cap, không tự
biến thành hard cap. Group bonus nằm trong cùng hàm G0; u18 chỉ tăng XP. Không debit xe.
G3gFU dùng `clampQuality(tables.economy, proof.quality)` của G0 trước planner, cùng
biên đánh giá của G2: mean sáu grade0,8 có thể thành0,7999999999999999 do số thực.
Replay valid ở biên này vẫn nhận thưởng chất lượng tối thiểu; receipt scorer gốc,
log và điều kiện valid/AFK/eligibility được giữ nguyên.

Cùng transaction: ledger `job4:<taskId>` khi money>0, seedLegacyXpSql thật
`(q,accountId,jobId,tables,nowMs)`, cộng v2_job_xp/recompute level, ghi task role-job
done/quality/valid/flags/wage/XP/finished_at/revision+1 kể cả placeholder expired/cancelled,
ghi member result và round receipt. Reuse member ở vòng sau không mất receipt cũ.

Sau commit, chỉ kết quả mới valid phát `v2.shift.done` với sáu field đúng G2:
`{accountId,shiftId:taskId,jobId,quality,valid:true,amount:money}`. G0 validateBusEvent
kiểm payload trước bus thật. Invalid có quality0 nên không emit, giống G2. Không thêm
field thiên phú; G19 đọc taskId từ shiftId. Lỗi emit/rejected Promise không rollback;
`onEmissionError(error)` tùy chọn, không có outbox nên crash sau commit có thể mất event.

Wire dùng đúng PORT_WIRE/G3f: GET state query duy nhất `{shiftId}`; POST create
`{role,reqId}`, join `{shiftId,role,revision,reqId}`, leave/start/cancel
`{shiftId,revision,reqId}`, action `{shiftId,round,revision,reqId,action}`, submit thay
action bằng events. Unknown key/query bị từ chối. Nested action theo reducer G3f;
account/seed/rank/quality/device/money không nhận từ client. Auth Bearer theo jobs3;
error `{error:code}` với 400/401/403/404/409/413/503, không trả snapshot trong lỗi.

UNLOAD theo G3fFU dùng task chang_buoc có
`unloadPins:{version:1,support:'source'}` cùng corners/cues chấm trên support nguồn.
`port.js` giữ toàn bộ projection trong JSONB và taskJson; đối chiếu canonical DATA
vẫn nhận task này. Service gọi `scoreShipShift`/`shipRolePlugin`; consumer replay
G3b trực tiếp phải truyền `shipStevedoreReplayTask(task)` cho `scoreStevedoreRole`.
Giữ nguyên craneTrack vật lý và mọi event/timestamp: pin1–4 được tháo trước pickup.
Test service G3gFU bao phủ UNLOAD thật và hai payout boc_xep cùng vòng, đúng một
ledger/XP/task/event mỗi người kể cả retry, restart và finalizeDue.

Grade ra hiệu là mean của các cặp quan sát chuyển động [t−1500,t], dùng đúng một lần;
không lấy mean thêm với grade cue dự báo G3b. Grade cẩu giữ mean của quality vật lý
và grade follow. Mọi công thức tiền/XP vẫn thuộc G0/G2.
H1 nhận N/A cho mọi profile renderer của G3g; không đo GPU/Chromium trong gói máy chủ.
