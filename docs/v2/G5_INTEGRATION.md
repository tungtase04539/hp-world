# G5gc — điểm nối vận tải cho I1

Ngày 2026-11-07. G5aK đã giải quyết hợp đồng frame/G14: precheck trên dispatch
đạt 29/29, gồm mount/update/dispose cả bốn nghề với kit thật. G5g NO-GO cũ được
lưu nguyên tại `docs/G5g_REPORT.md`; không dùng lỗi slot cũ làm blocker hiện tại.

G5gc dừng trước triển khai ở hợp đồng weather A5(ii). Bốn module index/server/solo
của G5gc chưa được tạo; các snippet có tên Provides dưới đây là **đích bàn giao
I1 sau khi gate được giải quyết**, chưa phải package có thể bật. Chi tiết và
bằng chứng mới: `docs/G5gc_REPORT.md`, `/work/evidence/g5gc/`.

## Weather: một giá trị, hai consumer

I1a cung cấp `jobWeather(state)` tại `js/shared/v2/jobs/weather_ctx.js`:
`{kind, rain, key}`, frozen. `kind:'showers'` thành
`{kind:'showers',rain:true,key:'rain'}`. `shiftModifiers` của G2 đã đọc
`weather.key`; physics của G5c/G5d đọc `weather.rain`. Không lấy URL, visual
weather, client request hoặc đồng hồ khác làm authority.

G2d vẫn chiếu `offerContext` input qua `trustedContext`: callback chỉ thấy
`input.ctx.weather = {rain:true}`, mất `kind/key`. Vì `jobWeather({rain:true})`
phải trả không mưa, callback A5(ii) `(at,input)=>input.ctx.weather` không giữ
được giá trị chuẩn hóa. Engine thật online/solo vẫn lấy weather gốc cho pay.
Do đó ca bắt buộc A5(ii) hiện mưa cho pay nhưng khô cho physics. Không suy ngược
`kind` từ boolean: A5(iii) yêu cầu `{rain:true}` bị coi là invalid.

**Handoff bắt buộc I1b/I1f — WEATHER_SAME_VALUE:** bind cùng sampler/jobWeather
value vào engine ctx và transport `weatherOf`. Đoạn sau biểu diễn binding cần
có; `sampleJobWeather(at)` do I1b cấp từ nguồn server và I1f cấp từ nguồn solo,
không phải nguồn do G5gc dựng:

```js
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';

// jobWeatherSource là nguồn đáng tin do I1 bind; không phải URL/visual/client.
const sampleJobWeather = at => jobWeather(jobWeatherSource(at));
const weatherOf = at => sampleJobWeather(at);
const context = async account => {
  const at = now();
  const base = await authority.context(account);
  return {...base, weather: sampleJobWeather(at)};
};
// I1 đặt context vào authority mà api/jobs4.register đang resolve.
// G2 API thực tế chưa nhận opts.context; nó đọc quest3Authority.context.
// Không truyền một opts.context bị API bỏ qua rồi nhận binding đã hoạt động.
```

Server sampler có thể async nếu authority context cũng await cùng giá trị.
Solo sampler phải đồng bộ. Target policy chỉ normalize bằng `jobWeather`;
absent/error/invalid trả `jobWeather(null)`, báo lần lượt
`onWeatherFallback('unbound'|'error'|'invalid')` và offer vẫn khả dụng. Solo
thenable không await, gắn catch no-op và báo `'error'`. Online có thể await.
`offerContext` output phải chứa đúng normalized weather, JSON ≤8192 byte.

Control bằng external sampler đóng trên cùng value đã đạt qua engine thật,
nhưng **không thay thế** ca A5(ii) bắt buộc đọc `input.ctx.weather`. Owner G2d/I1a
cần thống nhất lại ranh giới input đó hoặc điều chỉnh ca contract; G5gc không
được sửa host/offers/solo/rank/weather_ctx hay tạo adapter để che projection.
Nếu I1 chỉ bind engine ctx mà quên `weatherOf`, phụ cấp có thể mưa nhưng physics
vẫn khô; đây là gate của cả I1b và I1f, không phải cảnh báo giả định chung.

## Jobs4 server và solo — đích wiring

```js
import {register as registerJobs4} from '../../server/src/api/jobs4.js';
// Target Provides: chưa tồn tại vì semantic NO-GO.
import {createTransportServer, createRideProvider} from '../../server/src/game/jobs4/transport.js';

const {plugins, policies} = createTransportServer({
  tables, transportTable, fleetTables, now, weatherOf, onWeatherFallback,
});
await registerJobs4(app, {enabled:true, tables, bus, plugins, policies});
```

API thật giữ engine trong closure: phải cấp cả plugins và policies tại lần
register này; thay `app.provide('jobs4', facade)` sau đó không thay handler.
Không có route `/v1/jobs4/transport/*`. Taxi và xe ôm phải có
`acceptPolicy:'required'`; thiếu policy gây `jobs4_policy_missing` khi dựng.
Online hook chỉ dùng q hiện có; không gọi app.db hoặc mở transaction mới.
Ordinary accept và group start đều debit trước UPDATE accepted cùng transaction.
Solo dùng REAL `createSoloJobs4`, `createSoloFleet`, G20 wallet và cùng store.tx;
không localStorage trực tiếp, group bonus hay service online.

Target rental: taxi 30.000 đ từ fleet table, lease 60 phút từ transport defaults,
key lowercase `job4rent:<taskId>`, source `job4_rental`, flow `expense`. Query
ledger join task dùng `accepted_at > cutoff`, đúng biên 60 phút phải trả lại.
Xe ôm price 0 không gọi ledger. Solo lưu
`v2.transport.lease.<account>={paidAt,taskId}` cùng transaction debit/accept.
Các policy transport thật và business witnesses này chưa được triển khai.

Static factory ports cần jobs rows, REAL G5d `planRoute`, nearest road access,
potholeRadiusM theo geometry. Không tự nâng giá trị fixture thành default.
Finish phải validate stored task bằng trusted live position (≤30m) trước G0
score hai đối số; trailer dùng REAL G5b `stepTractorTrailer`.

## Runner, kit và running backend

```js
import {createV2Kit} from '../../js/ui/v2kit.js';
// Target Provides sau gate:
import {mountTransportJob} from '../../js/jobs4/transport/index.js';
const kit = createV2Kit({doc:document, tables, lang, tier});
const mounted = mountTransportJob(host, {...transportPorts, kit, lang});
```

I1f phải dùng **cùng lang** cho kit và transport ports, truyền nguyên object kit.
Không wrapper/adapter/double. Model frame giữ `remainingS` và `quality`;
frame đổi thành `{remainingMs}` và `{value}` tại kit boundary. MiniGameFrame nhận
`{title,headerElement,bodyElement,footerElement}`; kit re-append đúng node caller
khi update. API/signatures upstream chi tiết: `docs/v2/G5_TRANSPORT.md`.
Runner G2 sở hữu task đã accept, event envelope, upload/finish và cancellation;
I1 cấp clock/vehicle/scene/camera/controls/emit, rồi dispose trên mọi đường thoát.
G5gc composition qua `mountTransportJob` chưa có nên không nhận G4 đã đạt.

Chỉ sau flag enabled, I1 gọi `installTransportVehicles` bằng registrar
`registerVehicleTemplate` hiện có; không sửa default boot hoặc input arbitration.
G5e `createVehicleState({backend,clock,tables,defaults,kindRows,...})` và
`mountFuelChip` dùng snapshot/ACK thật. Backend online là
`createFleet(...).transact(account,body)`, solo là
`createSoloFleet({store,wallet,tables,now,transportLevel}).transact(body)`.
G9r actions `report_use`/`fuel`/`repair` trả lần lượt khối
`use:{km,bumps,clampedKm,clampedBumps}`, `fuel:{km,amount}`,
`repair:{points,amount,free}`. G9 sở hữu tiền/tank/condition; không tạo reducer khác.
I1 nối `vehicleState.fuelTank={vehicleClass(),missingKm(),refill(km)}` cho G15;
G15 không debit thêm. Transit là handoff G5f→G15/I1 riêng, không import tại đây.

## Ride provider và observer — handoff bắt buộc

Target: `app.get('v2services').registerProvider('ride',createRideProvider(ports))`.
G11 thật đòi `jobId/quote/verify/deliver`; optional available phải từ chối seller
đang có accepted jobs4 task. G11 sở hữu identity/device/friends/presence, pair
cap 3/ngày, ledger và +10% khách thật TRÊN trần quality1.25. Provider không grant.

I1 bind read-only sessions và server alight observer; social ride thật dùng
`cars:Map<driverSession,{vm,seats:[passengerSession|null]}>`, không key account.
Observer phải chứng thực driver/buyer/current sessions/position/server clock;
restart, thiếu observation hoặc alight quá10s phải fail closed. Quote chọn anchor
và planned route ở server, lưu start/time/driver vào order details. Verify cần
seated hoặc alight≤10s, displacement≥max(150m,0.6×planned), đích≤40m,
seconds≥distance/SPEED.car, quality1.0. Không nhận self-report, sửa social/ride,
đổi G11 hoặc fabricate timestamp. Provider G5gc và kiểm trả tiền G3 chưa có.

## Gate host

Lượt G5gc chỉ Node/PGlite/fake document, không mở Chromium dù image có sẵn.
Stock `tools/diag.mjs` gọi `openGame` từ `tools/qa/launch.mjs`, dùng Playwright,
Chromium và GPU lock; không có fake-document world port. Waterbfs kiểm graph
nước riêng, không là end-to-end world smoke. I1/H1 còn world diag, observer,
weather binding, full runner composition và GPU review sau khi package đạt.

STATUS: NO-GO: contract G2d/I1a weather A5(ii) mất kind/key trước weatherOf; G5gc runtime chưa triển khai.
