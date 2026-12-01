# G9FU — fleet và sửa tier

Base thực tế: `654f851` (`base`), checkout sạch khi bắt đầu. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi khám phá mã. Bản giao không có `docs/G9_REPORT.md`, `phaseD/jobs/G9.md`, tier slice/test G9, hoặc `phone-shots/common.mjs`. Không thể đối chiếu báo cáo cũ; dùng yêu cầu G9FU và G9 §BUILD_PLAN/GDD đính kèm. Không cài phụ thuộc; dùng PGlite/Chromium có sẵn.

## Đã làm

- Migration224: bốn bảng `v2_fleet*`, cascade/RLS, bốn kind đúng fleet.json, slot1..4, condition0..100, fuel hữu hạn≥0, tier0..3. Giữ nguyên economy_* và dữ liệu xe cũ. Không có CHECK fuel≤tank.
- `server/src/game/fleet.js`, `server/src/api/fleet.js`: giấy phép, mua, xếp/cất xe, mở2→4ô, nâng tier, thuê/cho lái nghỉ, thu tiền; GET/POST `/v1/fleet`. Export register(app), tắt không gọi app hay tạo route. Identity dùng auth, tuổi16+, trạng thái active và quest3Authority canPlay/daily limit.
- Khoá accounts trước mọi giao dịch. RequestId gốc trong receipt; ledger key `fleet:<account>:<sha256(requestId)>`, không lowercase request. Hai ID chỉ khác case có xe/ledger/receipt riêng. Replay trả receipt ban đầu, intent khác báo409; rollback không mất tiền/xe/receipt, fact chỉ sau commit.
- Licence chấp nhận một job transport level≥10; legacy xeom/shipper/taxi được ánh xạ qua LEGACY_MAPS. **Finding:** rank Chủ đòi venue nhưng licence lại là điều kiện để có venue đội xe; fallback level10 phá vòng này theo G9FU.
- `slots:[2,4]` là dữ liệu duy nhất về cấp đội. `level_up` mở2→4; không tự gán giá chưa được tác giả viết, không thêm cấp khác. Nâng thêm trả501. Phí giấy phép/xe/lái và tier lấy từ bảng gốc.
- Lái thuê trả trước30k/24giờ thật, không tự gia hạn/âm ví; hết hạn ngừng sinh tiền kể cả offline. PassivePerDay là lãi **net** sau chi phí theo GDD6.5; không trừ lương lần hai từ giá trị net. Thao tác cho nghỉ không hoàn phần còn lại. Đây là cơ chế trả trước để không có lao động miễn phí hoặc lịch auto-debit mới.
- Két `v2_fleet_till` fallback dùng passiveCap, giới hạn cả tiền đã sinh trong ngày và tiền đang giữ; collect không reset earned. Accrual tách ngày VN và hạn thuê, giữ phần lẻ nguyên để nhiều lần đọc không nhân tiền; đồng hồ lùi không mở lại budget. Ví đầy giữ quyền thu trong két.
- SoloStore adapter dùng cùng reducer và wallet G20 trong cùng transaction. Mọi key của feature có prefix `fleet.`; key wallet vẫn do G20 quản lý. Online/solo đã chạy cùng chuỗi mua4kind, slot, tier0→3, hire/release/expiry, collect/replay/restart.
- App điện thoại VI/EN dùng markup kit hiện có, có giấy phép, số ô, danh sách xe, mua/xếp/cất, tier, lái, két; request chưa rõ kết quả giữ nguyên qua remount. G0 lazy loader tự thay pending khi module tồn tại. Thêm net.fleet có kiểm identity trước/sau await. Garage có lối vào Đội xe khi v2 bật. Không sửa Activities tabs, Board v1 hay hold fishing/kite.

## G0 follow-up needed

Chưa có tank sizes, fuel/wear/repair formulas, report_use, level prices ngoài fleet.json và free tow state. Không dựng các quy tắc này. `fuel`, `repair`, `report_use` trả501 `not_available` trước khi trừ tiền hay lưu receipt. Không chỉnh content G0.

## Left for I1

- **Wire into FEATURES:** đăng ký `api/fleet.js` (nó cung cấp game service khi cần); không sửa main.js/FEATURES trong lượt này.
- G9FUFU rà soát trên noibo: chưa có package gameplay nào phụ thuộc route này khi boot; caller online duy nhất là app Fleet mở theo yêu cầu qua `net.fleet`, có màn báo chưa tải được khi nhận 404. Probe server v2 bật vẫn trả GET `/v1/fleet` 404 và không có service `fleet`. Đây chưa phải API live trước I1; xem `docs/G9FUFU_REPORT.md`.
- G11 thay fallback bằng shared store cho shops/fleet/services, chuyển cả till lẫn earnedPassive cùng account transaction. Hiện chỉ chứng minh cap trong fleet, chưa chứng minh trần chung với G8 đang chạy độc lập.
- Chưa export rentableVehicles/creditRental: cần hợp đồng lease24h xuyên người bán/ngày và idempotency chung. Không đưa ra hook trả tiền thiếu cổng cap.
- Nối xe mới/D7, active vehicle/tier của fleet và packaging Pages vào luồng game khi các chủ gói tích hợp. G20 tiếp tục dùng cùng store/wallet cho prefix fleet.

## Tier và GPU

Base không có tier slice nêu trong giao việc, nên thêm lại helper byte, authority LOOK sau quyền xe legacy đã commit và entry garage. Chỉ tier>0 override màu/metalness/emissive; tier0 giữ paint và style=-1. Hai đường ghi màu (car và moto/LOD xa) có kiểm đủ12 BIKE_PAINT. Không thêm mesh, stride hoặc draw group. Remote-avatar edits được tách commit riêng.

Legacy client không bật v2 có thể thấy sơn đổi khi server bật cờ: admission xoá bits6–7 của b3 cũ, trong khi decoder legacy lấy toàn byte modulo12. Đây là thay đổi có chủ ý để không tin tier do client gửi; giữ phát hiện này trong KNOWLEDGE.

Không có `/dev/dri`; không nhận SwiftShader là GPU thật. T3 để host kiểm theo `docs/G9FU_GPU.md`; frames phải vào `jobs-out/G9FU/`. `tools/diag.mjs` mở browser, chưa chạy trong hộp; phải chạy trên host trước release.

## Validation

- `node --test --test-concurrency=1 tests/v2/*.test.mjs`: lượt đầu177/177; lượt cuối180/180,0skip sau bổ sung tier và full-wallet.
- Fleet riêng7/7; migration220 public/game2/2: chạy hai lần, economy_%=8, CHECK rejects, cascade, RLS. Pin220 cũ vẫn khoá current220/two tables ở base này; mở allow-list trong tests/v2/migration_220.test.mjs gồm fleet và origin231 có sẵn, giữ kiểm core và mở rộng kiểm server_only policy sang đủ8bảng v2.
- Server economy/economy_http8/8; G0b hooks + N1 appearance10/10; tier wire2/2. Remote/tier/xe/wallet19/19,0skip. Bộ đếm instance CPU không được dùng thay bằng chứng draw calls thật.
- Chromium app fixture dùng production SoloStore/wallet/fleet reducer,390×844VI và960×540EN:0pageerror/consoleerror/requestfail, licence→slots→buy→assign→hire→12h→collect, ambiguous commit/remount/same-key retry chỉ nâng1tier, cleanup đạt. Đã xem ảnh; fixture không phải full-world/hardware gate.
- Bằng chứng thô ghi dần ở `/work/evidence/g9fu/`: TAP cả lần trượt fixture đầu và lần sửa, phone-smoke.mjs/log/summary, ảnh VI/EN; không có thông tin người chơi hay khoá.

Commits sản phẩm: `2e7840a` (fleet + nền tier thiếu), `945fdd0` (chỉ remote avatar và test tier riêng cho X0a). Commit sau cùng chốt tài liệu/handoff, policy allow-list và kiểm alphabet requestId (kể cả từ chối newline cuối chuỗi); đều có trailer được yêu cầu. Không push.

STATUS: PARTIAL — phần fleet và kiểm CPU hoàn thành; T3 GPU và nối I1 còn để host/integrator.
