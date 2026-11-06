# G5g — điểm nối I1 và hợp đồng đang chặn

Ngày 2026-11-06, archive BASE `05c26a5adaa76fa1302190731f2be9fbf18ba49a`.
**Chưa có runtime G5g để import.** Cổng ngữ nghĩa trước triển khai trượt ở
G5a/G14; các đoạn dưới là mục tiêu bàn giao sau khi owner sửa hợp đồng, không
phải hướng dẫn bật một module đã nghiệm thu. Báo cáo: `docs/G5g_REPORT.md`.

## G5a/G14: phải thống nhất trước khi nối runner

`docs/v2/G5_TRANSPORT.md:136` yêu cầu MiniGameFrame nhận và giữ nguyên
`{title, header:Element, body:Element, footer:Element}`; timer nhận
`remainingS`; meter nhận `quality`. Frame thật gọi đúng các props này ở
`js/jobs4/transport/frame.js`, kiểm cả ba slot trong cây DOM rồi cập nhật
qua `kit.update`.

Kit thật `js/ui/v2kit.js` nhận `bodyElement`, tự dựng header/footer, timer đọc
`remainingMs`, meter đọc `value`. `kit.update` dựng lại nội dung; chỉ
`bodyElement` đã lưu trong props được giữ. Vì thế gắn các node vào kết quả render
một lần cũng chưa giải quyết được update/disposal. G5a/G14 cần thống nhất cả
mount, cập nhật số/đơn vị và quyền sở hữu slot. Không thêm một kit thay thế vào
G5g. Probe Node/fake document: `/work/evidence/g5g/semantic_ui.test.mjs`.

Sau khi sửa ở đúng owner, I1 dùng kit thật và runner thật:

```js
// Mục tiêu sau khi cổng G5a/G14 và G5g Provides đạt; hiện chưa runnable.
import {createV2Kit} from '../../js/ui/v2kit.js';
import {createRunner} from '../../js/jobs4/runner.js';
import {mountTransportJob} from '../../js/jobs4/transport/index.js';

const kit = createV2Kit({doc: document, tables, lang, tier});
// Mini-game nhận task đã accept từ G2; clock là thời gian tương đối ca.
// I1 cấp authenticated transport, emit, onComplete, scene, camera, controls,
// vehicle observation, settings và callback leave/dispose cho runner/mount.
// Phải truyền chính kit ở trên vào mountTransportJob; kiểm mount/update/dispose
// cả bốn nghề trước khi đưa vào registry runner.
```

## G2d: rental thuộc ordinary accept transaction

G2d đã có đủ seam; không còn HOST HOLD cũ về accept/finish và không có route
`/v1/jobs4/transport/*`. I1 phải truyền cả plugin và policy ngay lúc tạo dịch vụ
HTTP; thay `app.provide('jobs4', facade)` sau đó không đổi engine trong closure.

```js
// Target wiring — transport.js của G5g chưa được tạo do semantic NO-GO.
import {register as registerJobs4} from '../../server/src/api/jobs4.js';
import {createTransportServer} from '../../server/src/game/jobs4/transport.js';

const {plugins, policies} = createTransportServer({
  tables, transportTable, fleetTables, now,
});
await registerJobs4(app, {enabled: true, bus, plugins, policies});
```

`createJobs4` và real `api/jobs4.js register` nhận `policies[id]` với đúng hai hook
`offerContext(q,input)` / `accept(q,input)`. Hook online async, solo sync. Mọi SQL
dùng q hiện có; không mở transaction và không dùng `app.db` từ hook. Taxi/xe ôm
phải có `acceptPolicy:'required'`; thiếu accept hook gây
`jobs4_policy_missing` ngay khi dựng engine. Ordinary accept và group start đều
gọi hook trước UPDATE accepted trong cùng transaction. Lỗi sau debit phải
rollback ledger cùng task/group.

Mục tiêu rental: taxi học việc 30.000 đ từ `fleetTables.fleet.taxiApprenticeRental`,
lease 60 phút từ `transportTable.defaults.taxiLeaseMinutes`, key lowercase
`job4rent:<taskId>`, source `job4_rental`, flow `expense`. Xe ôm đọc
`defaults.xeOmRentalPrice` hiện bằng 0 và không gọi ledger. Online kiểm ledger
join task theo thời điểm accept, so sánh `accepted_at > cutoff`; đúng biên
60 phút phải trả lại. Solo dùng cùng G20 store/wallet và key
`v2.transport.lease.<account>` trong transaction accept; không có ví hoặc seed
authority thứ hai. Đây là yêu cầu chưa được triển khai, chưa có bằng chứng cho
hook taxi G5g thật.

`offerContext` chỉ trả vehicle kind/owned, initial observation, weather và group
size khi groupId khác null. Owned lấy từ G9 fleet của account; học việc unowned;
thiếu vị trí từ chối `position_required`. Group size đếm member bằng q của group
start. `role/groupId/gameHour` do G2 giữ quyền. Static ports thuần của shared
factory cần jobs rows, route planner G5d, nearest road access và pothole radius
theo geometry; truck cần loading duration do owner/I1 cấp, chưa có default sản
phẩm. Không lấy số 8s/5s của fixture G5d làm số production.

Finish của G2d gọi `plugin.validate(events,storedTask,trustedContext(ctx))`
trước scorer G0 hai đối số. I1 cấp live position qua authority hiện có; không
lấy endpoint do client khai làm trusted position. G5g phải gắn validator G5a và
replay solver G5b cho trailer, rồi chứng minh ordinary/group/solo invalid trả
0 tiền/0 XP. Chưa có wrapper này trong bàn giao NO-GO.

## Weather: còn cả nguồn và shape

G2d trustedContext giữ `weather:{rain:boolean}`; `shiftModifiers` hiện chỉ nhận
weather kiểu string như `'rain'`. Probe thật cho taxi giờ 12: string cho `[0.2]`,
object `{rain:true}` cho `[]`; string đi qua trustedContext thành null. I1/G1 và
G2/G2d phải thống nhất snapshot và input modifier để mưa đồng thời điều khiển
áo mưa/telemetry và phụ cấp. Không tự lấy thời tiết từ đồng hồ khác hoặc sửa
công thức pay ở G5g. Đây vượt quá việc chỉ tìm một nguồn weather mới.

## G11 ride và observer

```js
// Target wiring — createRideProvider của G5g chưa tồn tại.
import {createRideProvider} from '../../server/src/game/jobs4/transport.js';
const provider = createRideProvider(ridePorts); // shape ports cần chốt khi triển khai
app.get('v2services').registerProvider('ride', provider);
```

G11 thật yêu cầu `jobId(order)`, `quote(q,input)`, `verify(q,order)`,
`deliver(q,order,payment)`; available là hook optional. Không mount một service
giả hoặc thêm grant trong deliver. G11 sở hữu identity, presence/safety,
device/friends, pair cap 3/ngày, ví và bonus người thật +10% trên quality cap.

I1 phải cấp session resolver và observer server chỉ đọc. Social ride thật dùng
`cars: Map<driverSession,{vm,seats:[passengerSession|null]}>`; account-id keys
không hợp lệ. Observer cần ghi nhận alight từ sự kiện server với identity driver,
buyer, phiên hiện hành, vị trí và server clock, chỉ dùng trong 10 giây. Thiếu,
hết hạn hoặc restart phải đóng. G5g không sửa `social/ride.js`, không tự dựng
timestamp và không nhận self-report của buyer. Trusted start/destination/driver
phải được giữ trong order details; cước từ tuyến do server chọn, không từ giá,
tọa độ hoặc thời gian client gửi. Chưa nghiệm thu G5g ride qua G11.

## G9r/G5e, G15 và vehicle templates

```js
// API upstream đã có, chỉ minh họa ports; G5g composition chưa được triển khai.
import {createVehicleState} from '../../js/v2/vehicle_state.js';
import {mountFuelChip} from '../../js/jobs4/transport/fuel_chip.js';
import {installTransportVehicles} from '../../js/v2/vehicle_kit.js';
import {registerVehicleTemplate} from '../../js/vehicles.js';

const vehicles = installTransportVehicles({registerVehicleTemplate, spawn, profile});
const vehicleState = createVehicleState({
  backend: fleetBackend, clock, tables: fleetTables,
  defaults: transportTable.defaults, kindRows, state: fleetSnapshot, requestId,
});
const chip = mountFuelChip(fuelHost, {
  state: vehicleState.snapshot(),
  onRefill: () => vehicleState.fuelTank.refill(vehicleState.fuelTank.missingKm()),
  onRepair: () => vehicleState.repair(),
});
// I1 cập nhật chip bằng snapshot và thu hồi chip/state/vehicle leases khi rời ca.
```

Backend thật dùng `createFleet(...).transact(account,body)` online hoặc
`createSoloFleet({store,wallet,tables,now,transportLevel}).transact(body)` solo.
G9r `report_use` nhận `{action,requestId,vehicleId,km,bumps}` và trả
`use:{km,bumps,clampedKm,clampedBumps}`; `fuel` nhận km optional và trả
`fuel:{km,amount}`; `repair` trả `repair:{points,amount,free}`. Cả ba có
`{ok,action,requestId,vehicleId,amount,state}`. G5e giữ dự đoán rồi nhận ACK;
G9 là chủ nhiên liệu/condition/tiền. Không dựng reducer hoặc ledger khác.

I1/G15 nối `fuelTank={vehicleClass(),missingKm(),refill(km)}` vào station và
port mua nhiên liệu; mỗi activation chỉ gọi refill một lần. G15 không debit
thêm. G5f → G15/I1 bàn giao bus/ferry geometry và bow eye riêng; không import
transit từ G5g. Chỉ đăng ký templates/providers sau flag enabled. Solo dùng store
và G20 wallet chung, G2 pending-wallet bridge hiện có, không services online
hoặc group bonus.

## Cổng host

Giới hạn lượt này là Node/PGlite/fake-document 5GB, assets none; Chromium bị cấm.
Sự cố suite baseline tự chạy A9 raster và biện pháp chặn được ghi trong báo cáo,
không được tính thành world smoke. Stock `tools/diag.mjs` gọi `openGame` từ `tools/qa/launch.mjs`; launcher mở
Chromium và mặc định giữ GPU lock, không có port nhận một world Node/fake DOM.
Waterbfs là kiểm graph/nước riêng, không thay world smoke. I1 chịu wiring runtime,
observer/weather/runner; H1 chịu world diagnostic và GPU sau khi đủ asset.

STATUS: NO-GO: contract G5a/G14 props/slots/update không tương thích; weather G2/G2d chưa thống nhất; runtime G5g chưa triển khai.
