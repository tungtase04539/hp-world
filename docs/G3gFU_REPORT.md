# G3gFU — fixture G3fFU và UNLOAD live payout

Ngày 06/11/2026. Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước khi kiểm repo;
precondition theo nội dung đạt: `ship_shift.js` có `unloadPins`, `port.js` và migration238
đều tồn tại. PGlite có sẵn trong `server/node_modules`; không cài gói, không dùng tác tử
con, không lấy tag/history/ancestor làm điều kiện kiểm. Bằng chứng lượt này nằm tại
`/work/evidence/g3gfu/`, không thay thế bằng chứng lịch sử của G3g.

Baseline thực tế: **19/27 server đạt, 8 lỗi, 0 skip** (`server-baseline.log`);
contract **4/4 đạt** (`contract-baseline.log`). Fixture ra hiệu cũ gửi loại tín hiệu
theo cue dự báo G3b; G3fFU dùng chuyển động đã xảy ra. Fixture UNLOAD còn mong invalid
dù upstream đã sửa. Ca mới đi qua recorder G3a, `shipStevedoreReplayTask`, replay
G3b/G0 và action/submit của service thật; không mock quality/replay hoặc sửa log.

Có một lỗi thật ở adapter `port.js`, được phép sửa theo ngoại lệ T1: mean sáu grade
0,8 thành **0,7999999999999999**. Replay G3fFU vẫn `valid:true`, flags rỗng, nhưng
port chuyển quality thẳng vào planner có minimum0,8 nên nhận `invalid_evaluation`,
zero tiền/XP/event. `quality-floor-red.log` tái hiện qua service trước khi sửa;
`scorer-baseline.json` giữ đầu ra scorer. G2 đã dùng `clampQuality` tại biên evaluate.
Port nay dùng cùng hàm G0 trước `planShipSettlement`: một import, một thay đổi quality
và chú thích. Receipt scorer gốc, task, log/timestamp và công thức tiền/XP giữ nguyên.
Regression giữ log sai tín hiệu nhưng valid, yêu cầu thưởng đúng minimum0,8.

| Test baseline lỗi | Phân loại và kiểm sau cập nhật |
|---|---|
| real log → per-round ledger/XP/event | Fixture dự báo cũ và lỗi quality ở biên; dùng tín hiệu quan sát, grade1,25 đúng một lần, ledger/XP/event/retry/restart; thêm regression floor thật. |
| authority AFK and u18 limit | Zero XP do cùng lỗi quality; adult/minor dùng cùng seed, quality và verifiedMinutes để kiểm chỉ XP tăng. AFK/giới hạn ngày vẫn phải zero. |
| real replay uses jobs3 + jobs4 daily income | Cùng lỗi quality; giữ history jobs3/jobs4 thật và đối chiếu G0 settle với phút đúng nghề. |
| two service instances race start/submit/finalize | Cùng lỗi quality làm không có ledger; giữ forced rollback lần ghi XP thứ hai và đua hai service, đúng một lần trả. |
| G2 expiry races two finalizers | Cùng lỗi quality làm wage0; giữ expiry G2 thật và race placeholder expired/cancelled, chốt receipt đúng một lần. |
| emission rejection or async failure | Cùng lỗi quality khiến không emit; nay kiểm lỗi emit không rollback khoản trả đã commit. |
| two live valid roles get per-member actual device bonus | Fixture ra hiệu cũ và cùng lỗi quality; recorder thật, grade từ milestone cẩu đã chạy kể cả trễ do truck, bonus riêng cho distinct/duplicate/unknown device. |
| real UNLOAD lashing incompatibility… | Kỳ vọng invalid đã lỗi thời; đổi tên/kiểm valid với pin1–4 trước pickup và khoản trả thật cho một hoặc hai bốc xếp. |

Không có lỗi lưu/truyền projection: test đối chiếu public role task với taskJson,
taskJson với JSONB, `unloadPins`, corners/cues và craneTrack vật lý; adapter G3fFU và
G3b/G0 đều replay valid, flags không có `task_substitution`. Test UNLOAD chạy hai nhánh:
ra_hieu rút lui (chỉ chang_buoc nhận thưởng), hoặc cả hai cùng online và submit.
Nhánh hai người tạo **hai payout boc_xep qua service thật**, mỗi người đúng một ledger
`job4:<taskId>`, task done, XP đúng nghề và event đã qua validator G0. Retry cùng body,
reqId mới, restart và finalizeDue không trả thêm hoặc đổi receipt cũ.

Fixture đợi đủ các handoff NPC trước submit để grade quan sát dùng trọn course.
Test ra hiệu kiểm grade cặp quan sát đúng một lần; grade cue dự báo G3b khác giá trị
này và không được trộn thêm. Ca truck dùng milestone thực tế khi đối chiếu, không
giả định track NPC chưa bị trễ.

T2 dùng kiểm nội dung tệp, không chạy Git. Snapshot đầu vào đã không còn subprocess
`git diff g3-base`, nhưng regex module chứa U+0008 thay vì `\b`, đồng thời bỏ sót
`server/src/main.js` vì chỉ thử hai boot path không tồn tại. Test nay đọc bắt buộc
`js/main.js`, `index.html`, server main/app/v2 registry; không được import jobs4/port.
`port.js` không được gọi setTimeout/setInterval. Chuẩn hóa LF trong tệp test, không
thêm `.gitattributes` hoặc cấu hình Git.

T3 cập nhật [G3g_REPORT.md](G3g_REPORT.md) và
[G3_INTEGRATION.md](v2/G3_INTEGRATION.md): UNLOAD live payout đã được bao phủ,
contract projection/grade quan sát và biên quality hiện tại được mô tả rõ.
KNOWLEDGE chỉ nối section G3gFU; không sửa nội dung lịch sử.

| Lệnh | Kết quả | Bằng chứng |
|---|---|---|
| `cd server && node --test --test-concurrency=1 test/jobs4_port_service.test.js` (baseline) | 19 đạt / 8 lỗi / 0 skip | `server-baseline.log` |
| Cùng lệnh, candidate đầu | 25 đạt / 2 lỗi assertion mới, đã sửa | `server-candidate-1.log` |
| Server `--test-name-pattern='real log →'`, trước vá port | 0 đạt / 1 lỗi, valid proof nhưng payout invalid | `quality-floor-red.log` |
| Server `--test-name-pattern='real log →\|real UNLOAD'`, sau vá | 2 đạt / 0 lỗi / 0 skip | `quality-floor-unload-green.log` |
| Lệnh server đầy đủ, cuối | 27/27 đạt / 0 lỗi / 0 skip | `server-final.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3g_*.test.mjs` | 4/4 đạt / 0 lỗi / 0 skip | `contract-final.log` |

G3gFUFU chạy lại đúng hai lệnh ngày 06/11/2026, cùng kết quả trên, đều exit0 và
0 cancelled; log xác nhận ở `/work/evidence/g3gfufu/{server-final.log,contract-final.log}`.

T4 thuộc G0: `tests/v2/migration_220.test.mjs` còn `first.current===232`, trong khi
snapshot noibo có `240_fleet_running.sql`. Hai ca public/game đã lỗi trước lượt này;
không sửa hoặc chạy lại suite G0 để đổi phạm vi nghiệm thu. Các suite toàn repo trong
báo cáo G3g gốc là kết quả lịch sử, không phải kết quả chạy lại của G3gFU.

Giới hạn kiểm: PGlite kiểm persistence/transaction và nhiều service trên một DB;
không chứng minh khóa PostgreSQL nhiều kết nối. Công việc server/tests/docs không
đổi renderer/world, không dùng Chromium hoặc số đo hiệu năng CPU.

Scope: `server/test/jobs4_port_service.test.js`, `tests/v2/g3g_contract.test.mjs`,
hai tài liệu cập nhật, báo cáo này, KNOWLEDGE append-only, và vá quality tối thiểu trong
`server/src/game/jobs4/port.js`. Không đổi migration238, exports
createPortShips/register/finalizeDue, kind-filter ca_tau, store G6g hoặc boot.

STATUS: XONG
