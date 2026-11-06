# Chính sách Jobs4

## jobs4 accept policy (G2d)

`createJobs4({db, tables, plugins = [], policies = {}, authority = {}, playtime = {}, bus, now = Date.now, flags = {}} = {})`
và `createSoloJobs4({store, tables, plugins = [], policies = {}, now, rng, onEvent, flags = {}} = {})`
nhận chính sách theo ID plugin. `JOBS4_POLICY_HOOKS` là mảng đóng băng
`['offerContext', 'accept']` từ `server/src/game/jobs4/index.js`.

```js
const policies = {
  [plugin.id]: {
    offerContext: async (q, input) => ({vehicle: {kind: 'car', owned: true}}),
    accept: async (q, input) => { /* kiểm điều kiện và ghi bằng chính q */ },
  },
};
await registerJobs4(app, {enabled: true, bus: ctx.bus, plugins, policies});
```

Đây là điểm nối I1 bằng `register` của `server/src/api/jobs4.js`, được import với
tên `registerJobs4`. I1 phải cấp cả plugin và policy vào lần đăng ký tạo dịch vụ
live. Các handler giữ dịch vụ đó trong closure; thay `app.provide('jobs4', ...)`
sau khi đăng ký không thay chính sách của handler. G2d không tự nối plugin vào boot.

`policies` phải là plain object (prototype `Object.prototype` hoặc `null`). Mỗi
khóa phải là ID plugin đã đăng ký; mỗi entry là plain object chỉ có hai khóa hook
trên. Sai object, ID hoặc khóa gây `TypeError('jobs4_policy_unknown')`; hook hiện
diện nhưng không phải hàm gây `TypeError('jobs4_policy_invalid')`. Engine giữ bản
sao đóng băng của map và từng entry.

Plugin khai báo `acceptPolicy: 'required'` phải có hook `accept` ngay lúc dựng
engine, nếu thiếu gây `TypeError('jobs4_policy_missing')`. Đây là quy tắc đóng khi
thiếu policy: không tạo dịch vụ cho nghề bắt buộc kiểm tra nhận ca. Giá trị
`acceptPolicy` khác `'required'`, hoặc `validate` hiện diện nhưng không phải hàm,
gây `TypeError('invalid_plugin')` tại host. Plugin cũ không có metadata này vẫn
giữ hành vi cũ. `host.requiresAcceptPolicy(id)` cho biết yêu cầu đó.

Hook `offerContext(q, input)` nhận:

```js
{account, jobId, rank, role, groupId, at, ctx}
```

`role`/`groupId` là vai và ID nhóm, hoặc `null` khi chơi đơn; `at` là thời điểm tạo
đề (UTC ms); `ctx` là `trustedContext` mô tả bên dưới. Input được đóng băng sâu.
Online await hook trong giao dịch tạo đề, dưới khóa tài khoản, trước
`host.makeOffer`. Hook đọc DB bằng `q` của giao dịch đó. Kết quả phải là plain
object, structured-cloneable và `JSON.stringify` không quá 8192 byte UTF-8, nếu
không đề bị từ chối với `offer_context_invalid`. Kết quả được clone trước khi dùng.

Engine bỏ `gameHour`, `role`, `groupId` khỏi kết quả hook, kể cả đề chơi đơn, rồi
ghép `{...ctx, ...rest, gameHour, ...(group ? {role: group.role, groupId: group.id} : {})}`.
Giờ luôn từ đồng hồ engine; vai và nhóm luôn từ engine. Hook có thể cấp các sự
thật khác cho `makeTask(seed, rank, ctx)` thuần và đồng bộ. Hook chỉ chạy khi tạo
đề mới, không chạy lại cho đề đã lưu.

Hook ném lỗi có `status` kiểu number làm đề không khả dụng: mã là `error.message`
nếu khớp `/^[a-z][a-z0-9_]{0,47}$/`, nếu không là `offer_context_unavailable`.
`issueTask` trả `{ok:false, code}`; danh sách đề và solo chiếu thành
`{available:false, reason:code}`. Lỗi không có `status` kiểu number được ném tiếp.

Hook `accept(q, input)` nhận chính xác 11 khóa JSON:

```js
{
  account, taskId, jobId, rank, role, groupId, reqId,
  acceptedAt, expiresAt, task, ctx,
}
```

`role` là vai đã lưu, nếu chưa có thì `plugin.roles[0]`; nhóm dùng vai của thành
viên. `groupId`/`reqId` là `null` nếu vắng. `acceptedAt` là `at`, `expiresAt` là
`at + 20 * 60000`, đúng hạn UPDATE nhận ca. `task` là JSON đề đã lưu. `ctx` là
`trustedContext` của tài khoản đó. Hook nhận bản structured clone đóng băng sâu;
giá trị trả về bị bỏ qua. `applyAcceptPolicy(engine, q, input)` là helper async
được xuất từ `task.js`, không làm gì nếu thiếu hook và truyền nguyên lỗi hook.

Online nhận ca kiểm eligibility, khóa tài khoản, xử lý hết hạn, khóa/kiểm đề, xử
lý replay rồi kiểm slot công việc. Sau `assertWorkSlot`, hook chạy cùng `q` trước
UPDATE `accepted`. Nhóm tạo đề cho từng thành viên rồi gọi hook trước UPDATE
`accepted`, tất cả trong một giao dịch start. Lỗi bất kỳ rollback tiền, đề và
nhóm; nhóm vẫn `open`. Replay của ca đã nhận hoặc nhóm đã chạy không gọi hook.
Hook nhận ca có thể ném lỗi có `status` để API trả đúng status/message; engine
truyền nguyên lỗi, còn HTTP ánh xạ lỗi không có status thành 503
`service_unavailable` như trước. Chỉ dùng `q`, không dùng `db` toàn cục trong hook.

Solo chạy cả hai hook đồng bộ với `(q, input)`, `q` chính là handle `store.tx`.
Hàm ví dùng cùng store có giao dịch lồng nhau; lỗi hook rollback cả ví và trạng
thái ca trong giao dịch ngoài. Thenable từ bất kỳ hook nào gây
`fail('policy_async', 500)` và được gắn xử lý rejection. Tác dụng phụ async ngoài
giao dịch không được hỗ trợ; không khai báo hook solo bằng `async`.

`trustedContext(ctx)` từ shared host trả duy nhất:

```js
{position: {x, z} /* hoặc null */, vehicle: null, weather: {rain: false} /* hoặc null */}
```

Vị trí chỉ được giữ khi cả `x` và `z` là số hữu hạn. Vehicle nhận số hữu hạn,
chuỗi tối đa 32 ký tự, hoặc plain object JSON cloneable có `JSON.stringify` tối
đa 512 byte UTF-8, được clone sâu. Các giá trị khác thành `null`. Weather chỉ giữ
`rain` khi là boolean. Đầu vào thiếu, `null`, không phải object hoặc getter ném
lỗi trả cả ba trường `null`. Không truyền callback hay khóa khác; kết quả đóng
băng sâu. Online vị trí đến từ entity của phiên live qua authority; solo lấy từ
ctx người gọi, không phải bằng chứng có thẩm quyền của máy chủ.

`evaluate({jobId, task, events, elapsedS, afkMs = 0, ctx} = {})` giữ các kiểm tra
log/thời gian/AFK trước đó. Nếu plugin có `validate(events, task, ctx)`, host gọi
với đúng ba tham số: clone đóng băng của log gốc, clone đóng băng của task và
`trustedContext(ctx)`, ngay trước `scoreLog`. Chỉ `{ok:true}` đồng bộ được đi tiếp.
Lỗi ném hoặc thenable tạo cờ `plugin_error`; từ chối lấy `r.code` nếu khớp regex
mã lỗi trên, nếu không là `invalid_trusted_context`. Ca lỗi vẫn chốt `done` với
`valid:false`, `quality:0`, `verifiedMinutes:0`, tiền/XP bằng 0; không có wage.

Không hỗ trợ `score` ba tham số: G0 vẫn gọi `score(events, task)` với hai tham số.
Không có hook DB lúc finish, cơ chế khám phá policy khi boot hoặc nguồn thời tiết
mới. Nguồn weather đáng tin và wiring live thuộc adapter tích hợp. Không có
migration, route hoặc công thức kinh tế mới.
