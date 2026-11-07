# G5gcFU — bàn giao vận tải cho I1b/I1f

Ngày 2026-11-07. Package có bốn module runtime và đủ bảy Provides; không tự bật
v2 hay đăng ký vào default boot. G5gc_REPORT.md giữ nguyên NO-GO lịch sử.
Amendment G5gcFU thay ca weather A5(ii) bằng sampler đóng trên cùng ONE W.
Bằng chứng mới và trạng thái nghiệm thu: `docs/G5gcFU_REPORT.md`.

## WEATHER_SAME_VALUE — bắt buộc I1b và I1f

`jobWeather(state)` trả `{kind,rain,key}` frozen. G2 dùng `key` cho phụ cấp,
G5 dùng `rain` cho physics. `trustedContext` cố ý chỉ giữ `{rain}` trong input
của offer policy. Không suy `kind` từ boolean và không sửa host/offers/rank.
**Cùng một giá trị W phải vào authority ctx và transport weatherOf.**

Đây là binding I1b tối thiểu, với snapshot thật đã lấy từ nguồn authority.
API G2 lấy context từ service `quest3Authority`; nó không đọc `opts.context`.
`app.replace` là API registry thật để thay service đã đăng ký; không provide
trùng service và không thay facade jobs4 sau khi route đã giữ engine cũ.

```js
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {createTransportServer, createRideProvider} from '../../server/src/game/jobs4/transport.js';
import {register as registerJobs4} from '../../server/src/api/jobs4.js';

// I1 cấp snapshot server, geometry và observation; không lấy client/URL/visual.
const W = jobWeather(authorityWeatherSnapshot);
const baseAuthority = app.get('quest3Authority');
app.replace('quest3Authority', {
  ...baseAuthority,
  async context(id) {
    const ctx = await baseAuthority.context(id);
    if (!ctx) return ctx;
    return {...ctx, weather: W, initialObservation: observeTransportStart(id)};
  },
});
const {plugins, policies} = createTransportServer({
  tables, fleetTables, transportTable,
  potholeRadiusM, loadingDurationS,
  weatherOf: () => W, onWeatherFallback,
});
await registerJobs4(app, {enabled: true, tables, bus, plugins, policies});
```

`W` trong snippet là snapshot giữ ổn định của binding. Khi I1 thay weather giữa
các operation, I1 phải bảo toàn **WEATHER_SAME_VALUE cho từng operation**, kể cả
request đồng thời; hai sampler lấy weather độc lập hoặc cache account bị request
khác ghi đè không đủ. Test A5(ii) online/solo dùng đúng một
`W=jobWeather({kind:'showers'})`, task mưa và REAL offer modifiers chứa đúng
`jobs.rows[id].weatherModifiers.rain`.

Thiếu sampler, sampler lỗi hoặc giá trị invalid vẫn có offer khô, lần lượt gọi
`onWeatherFallback('unbound'|'error'|'invalid')`. Object chỉ có `{rain:true}`
invalid. Server await sampler; solo phải đồng bộ, thenable bị bỏ và consume
rejection, báo `error`. Output policy là JSON nhỏ hơn 8192 byte, chứa weather
chuẩn hóa và vehicle facts; không nhét table hoặc function qua hook JSON.

## Chữ ký và trách nhiệm authority

- `createTransportPlugins(transportTable, {jobs,potholeRadiusM,loadingDurationS,port?})`
  trả array frozen bốn plugin `xe_om,giao_hang,taxi,xe_tai`. Các static ports cũng
  có thể đến từ ctx của host thuần. Index bind REAL `planRoute`, project start
  lên road edge selectable cùng component, và bind `truckRules.replayTrailer`
  dùng REAL G5b. `score(events,task)` giữ hai đối số; `validate(events,task,ctx)`
  kiểm live finish position, telemetry và trailer trước score/pay.
- `initialObservation={atMs:0,x,z,v,h,a?}` phải là observation thật của authority
  tại điểm bắt đầu capture; không tự tạo speed/heading. I1 giữ start pose của
  task đã lưu khi accept/bắt đầu runner. Thiếu observation trả
  `initial_observation_required`; thiếu trusted position lúc finish không trả
  tiền. Context service phải bổ sung observation từ host đang giữ xe; G2 hook
  input projection không có nó nhưng G2 truyền original ctx vào makeTask.
- `potholeRadiusM` lấy từ geometry đang render. `loadingDurationS` lấy từ host
  crane. Nếu không cấp `port`, G5d dùng các anchor corridor thật trong bảng.
  Các số `.6`/`8` và đường thẳng trong tests chỉ là fixture host, không phải
  fallback runtime. Không sửa roads, content defaults hoặc solver upstream.
- `createTransportServer({tables,transportTable,fleetTables,weatherOf,
  onWeatherFallback,potholeRadiusM,loadingDurationS,port?})` trả `{plugins,policies}`.
  `tables` là jobs/economy/ranks; `fleetTables` có fleet/economy/jobs/shops/running
  (`running` là content/v2/fleet_running.json đã parse). Không tự đọc DB ngoài q.
- Taxi/xe ôm khai `acceptPolicy:'required'`. Thiếu hook làm G2 dựng engine lỗi
  `jobs4_policy_missing`. Ordinary `/v1/jobs4/accept` và group start cùng gọi
  policy trước UPDATE accepted, cùng account transaction. Không có route
  `/v1/jobs4/transport/*`.

Taxi học việc debit fleet.taxiApprenticeRental (30.000 đ), lease
transport.defaults.taxiLeaseMinutes (60 phút thật). Key lowercase
`job4rent:<taskId>`, source `job4_rental`, flow `expense`. Ledger join task dùng
`accepted_at > cutoff` và không lấy timestamp của receipt làm giờ chơi; đúng
60 phút thu lại. Replay không thu lại; thiếu tiền 409 và rollback. Xe ôm học
việc 0 đ không gọi ledger. Nghề hành khách/giao hàng ở rank cao đọc ownership
G9 thật; không tin `ctx.vehicle.owned`. Xe công việc dùng kind từ rank table.

`register(app,opts)` theo quyết định flag G0, disabled không truy cập app/DB.
Enabled cung cấp `jobs4Transport` bundle ({plugins, policies}) và đăng ký ride nếu `v2services` đã có.
Hàm này không đăng ký API jobs4: I1 phải đưa bundle vào lần register API đầu.
Có thể dùng factory trực tiếp theo snippet trên rồi đăng ký provider riêng.

## Solo, runner và G9/G15

```js
import {createSoloTransportJobs4} from '../../js/v2/solo/transport.js';
import {mountTransportJob} from '../../js/jobs4/transport/index.js';
import {createV2Kit} from '../../js/ui/v2kit.js';

const W = jobWeather(soloWeatherSnapshot);
const solo = createSoloTransportJobs4({
  store, wallet, tables, fleetTables, transportTable, now, rng,
  transportLevel, potholeRadiusM, loadingDurationS,
  weatherOf: () => W, onWeatherFallback,
});
const ctx = {...soloAuthorityContext, weather: W,
  initialObservation: observeTransportStart('solo')};
const offers = solo.offers('solo', ctx);
// Runner chọn offer, gọi solo.accept, rồi dùng task ĐÃ LƯU trong offer.
const kit = createV2Kit({doc: document, tables, lang, tier});
const mounted = mountTransportJob(host, {...transportPorts, kit, lang});
```

Solo trả public methods của REAL `createSoloJobs4` cùng `jobs,fleet,plugins,policies`.
`fleet` là REAL `createSoloFleet`, ví là G20 wallet cùng store. Lease lưu
`v2.transport.lease.<account>={paidAt,taskId}` trong cùng store.tx với debit/accept.
Nested transaction rollback cả ví/lease/task. G2 giữ `v2.jobs4.pendingWallet`;
G20 bridge giữ trách nhiệm thu khoản đó, không credit một lần nữa trong wrapper.
Solo không có service ride online hay group bonus.

`transportMiniGames` là map frozen bốn mount thật. `mountTransportJob(host,ports)`
chọn theo `ports.task.jobId`, trả nguyên controller mount. Ports gồm accepted
stored task, table, jobs, elapsed clock, observed vehicle, scene, emit, controls,
camera, settings và kit thật. Dùng cùng lang ở kit và ports, không wrap kit.
G2 runner sở hữu event envelope `{atMs,reactionMs,kind,payload}`, request
`{taskId,reqId,events}`, finish/cancel và dispose trên mọi đường thoát. Mini-game
preview không thay authority. Frame giữ public remainingS/quality và chỉ đổi
sang remainingMs/value tại kit boundary đã sửa bởi G5aK.

G5e `createVehicleState({backend,clock,tables,defaults,kindRows,...})` và
`mountFuelChip` đã có. Online backend là `createFleet(...).transact(account,body)`;
solo backend là `solo.fleet.transact(body)`. Giữ nguyên ACK use/fuel/repair và
idempotency key; G9 giữ tiền/tank/condition/free repair. I1 nối
`vehicleState.fuelTank={vehicleClass(),missingKm(),refill(km)}` cho G15, không
thu fuel lần hai. I1 gọi `installTransportVehicles` sau flag enabled, dùng
registrar hiện có. Transit builder/eye là G5f→G15/I1 riêng.

## Ride provider và observer

```js
app.get('v2services').registerProvider('ride', createRideProvider({
  transportTable, now: () => app.nowMs(),
  sessions: () => app.get('sessions'), ride: () => app.get('ride'),
  alightOf: readServerAlight,
}));
```

`target={anchorId}` chọn một anchor selectable của bảng. Provider tự tính route
bằng G5d, fare min(40.000,ceil1000(5.000+7.000×km)), và lưu start/time/destination/
plannedDistanceM/vehicleKind/channel/session tokens vào `quote_details`. Không
nhận price, destination coordinate, elapsed hoặc quality do client khai.
`available(q,{sellerId,now})` từ chối seller đang có accepted jobs4 task.

`ride.cars` thật là `Map<driverSession,{vm,seats:[passengerSession|null]}>`.
Provider đọc session hiện tại, freshness 2500ms như G11, không dùng account làm
key cars. Quote dùng nonce WeakMap gắn với session object; restart/reconnect
không thể dùng lại evidence. Seated verify phải đúng xe/kênh/phiên; alight dùng
port read-only `alightOf({buyerId,sellerId,driver,passenger,after})` trả
`{at,position:{x,z},driver,passenger}`. Hai reference phải là current sessions và
at là server observation sau quote, không ở tương lai, cách now ≤10s. Thiếu
port/observation thì nhánh alight đóng. I1 sở hữu observer; provider không sửa
social/ride, không fabricate timestamp và không đăng ký listener client.

Verify yêu cầu displacement≥max(150m,0.6×planned), đích≤40m,
seconds≥displacement/SPEED.car; trả quality1.0 và routeVerified. `deliver` chỉ
trả effect record, không grant. REAL G11 giữ pair cap3/ngày, same-device, safety,
ledger và bonus +10% trên quality cap. Tests đi qua G11 settlement thật.

## Host gate

G5gcFU là Node/PGlite/fake-document job, không chạy Chromium. Stock diag gọi
openGame/Chromium/GPU lock nên còn I1/H1 world gate; waterbfs không thay diag.
PGlite chứng minh transaction/rollback ở một engine, không chứng minh concurrent
PostgreSQL row locks nhiều connection. Package không thay default boot, wire,
shared vehicle hooks, migration, content hoặc dependency. I1b/I1f phải nghiệm
thu WEATHER_SAME_VALUE, observation/geometry/crane ports, runner và observer
trên game thật trước owner playtest.

## Bàn giao bắt buộc cho I1b / I1f (rev G5gcFUB)

- **Tên service:** `register(app,{enabled:true})` cung cấp `app.provide('jobs4Transport', {plugins, policies})`. Trong chế độ tích hợp, I1b không gọi `register`; nó dùng `createTransportServer().plugins/policies` và `createRideProvider` trực tiếp.
- **`ctx.initialObservation` do authority cấp:** `makeTask` fail closed bằng `initial_observation_required` nếu ctx thiếu `initialObservation={atMs:0,x,z,v,h}`; offer khi đó `available:false`. Vị trí tin cậy không có `v/h` nên không được bịa quan sát đứng yên. I1b (ctx của `quest3Authority`) và I1f (ctx solo) PHẢI thêm observation này cùng với `weather: W` (`WEATHER_SAME_VALUE`), nếu không mọi offer vận tải đều không khả dụng.
- **I1f dùng policy thuần, không dùng wrapper:** `createSoloTransportPolicies({wallet, tables, fleetTables, transportTable, plugins?, weatherOf, onWeatherFallback})` trong `js/v2/solo/transport.js` là đồng bộ, không tạo store/fleet/engine, trả map frozen `{offerContext, accept}` theo id plugin. Ghép vào MỘT `createSoloJobs4({store, tables, plugins, policies, ...})` của host (G20 wallet dùng chung). `createSoloTransportJobs4` chỉ là wrapper tiện cho test/demo và gọi chính factory này; I1f không khởi tạo nó.
