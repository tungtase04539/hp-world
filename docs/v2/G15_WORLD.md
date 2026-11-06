# G15a — dữ liệu phố và lịch dùng chung

Trạng thái 06/11/2026 sau **G15aFU: GO cho dữ liệu và API thuần G15a**. Host đã sửa hai ID trong P0: `obj.bench.k6.02` ở (483.91,-852.11), yaw .22; halt `stop.k3.ho_tam_bac` ở (-748.71,220.59). Bộ sinh kiểm lại hình học hiện tại, đạt 0 vi phạm rồi xuất đủ 23 điểm dừng / 151 object và BENCHES_V2. Hai lần sinh cùng `--check` giữ nguyên byte của cả bảy output. G15b/c/d có thể dùng các bảng đã commit qua hợp đồng dưới đây; wiring sản phẩm vẫn thuộc I1. Bằng chứng PARTIAL của G15a ban đầu và kết quả follow-up nằm trong [G15a_REPORT.md](../G15a_REPORT.md).

## Ranh giới API

Các module nằm trong `js/shared/v2/world/`, nhận `tables = {transit, transit_geo, world_v2, objects, events, economy?, needs?, world_copy?}` đã parse. Không nạp JSON ở runtime, không đọc dịch vụ trình duyệt, thời gian thực hay số ngẫu nhiên. Không nhập module world từ G0. Mọi hàm export được đóng băng; dữ liệu kết quả được đóng băng sâu. Các đầu vào được mượn và không bị sửa/đóng băng thêm.

`nowMs` phải là số nguyên an toàn UTC, không âm, dưới `8e15` theo giới hạn clock G0. Trước epoch v2 vẫn hợp lệ. Adapter làm tròn xuống đồng hồ đã đồng bộ trước khi gọi. Lỗi trả `{ok:false,code}` đóng băng; các helper boolean trả false cho dữ liệu hình học sai. `zoneOf` trả null khi ngoài đĩa, lỗi có cấu trúc khi tọa độ/bảng sai.

| Export | Đầu vào | Kết quả |
|---|---|---|
| `busStateAt` | `(tables, routeId, busIndex, nowMs)` | `{routeId,busIndex,x,z,yaw,phase,stopId,nextStopId,arcM,speedMs}`; phase `drive`/`dwell`; stopId chỉ có lúc dwell |
| `busesFor` | `(tables,tier)` | Danh sách `{routeId,busIndex}` theo thứ tự routes và index; tier nguyên 0–3 |
| `nextArrivals` | `(tables,stopId,nowMs,tier=3)` | Một `{routeId,busIndex,arrivalMs,departureMs}` cho mỗi xe được chọn có phục vụ điểm; arrival >= now; sắp thời gian, routeId, index |
| `ferryStateAt` | `(tables,boatIndex,nowMs)` | `{boatIndex,x,z,yaw,phase,pier,nextPier,departureMs}`; phase `crossing`/`docked`/`moored`; pier null khi đang qua sông |
| `ferryDockedAt` | `(tables,'south'\|'north',nowMs)` | Trạng thái boardable đang dock, hoặc null; lỗi đầu vào vẫn là lỗi có cấu trúc |
| `streetEventsAt` | `(tables,'K1'…'K8',nowMs)` | Đúng các occurrence G0 `{id,type,zone,gameDay,startHour,endHour,durationGameHours}` đang hoạt động |
| `worldObjects` | `(tables)` | Bản chiếu đóng băng sâu của `objects.positions` |
| `zoneOf` | `(tables,x,z)` | K1…K8/null, Voronoi từ các seed D7; hòa khoảng cách giữ thứ tự nguồn |
| `quote` | `(tables,kind,{objectId,itemId?})` | `{ok:true,price,source,itemId}`; fuel trả `{ok:false,code:'fuel_delegated',owner:'G9'}` |
| `purchaseEligibility` | `(tables,request,actor,nowMs)` | `{ok:true,objectId}` hoặc lỗi; **b và c dùng chung hàm này** |

Các helper lịch `busPlan`, `ferryPlan` trả bản phân tích `{ok:true,…}` đóng băng để audit. `streetScheduleForDay(tables,zone,day)` và `streetModifiers(tables,occurrences,jobId)` chuyển thẳng sang G0 `zoneEventsForDay` và `eventModifiers`. `streetEventsAt` chuyển thẳng sang `activeEvents`; seed bắt buộc `v2-street-events`. Không đổi occurrence ID, affinity, 12 type, 1–2 lần/ngày, 1–3 giờ, modifier +.20/+0.10 hay trần G0 +.35.

`geo.js` có `pathMeasure(path) -> {path,cumM,lengthM}`, `pathPoint(measure,arcM,closed=true) -> {x,z,yaw}`, `projectPath(measure,x,z) -> {x,z,distanceM,arcM,segmentIndex}`, `offsetDrivePath(path,halfWidths,miterLimitM=2)`, `normalizeDrivePath(path,stops)`, `insideBox(box,x,z)`, `localPoint(pose,dx,dz)`, `frozenCopy`, `validNow`, `mod`. Path dùng cặp `[x,z]`, box dùng `{c:[x,z],u:[ux,uz],hu,hn,n?}`; u được chuẩn hóa khi thử điểm trong box.

## Schema dữ liệu đã xuất qua G15aFU

Các file dưới đây đã được xuất từ gói P0 sửa bởi host và kiểm lại trên map/graph của dispatch. Giữ nguyên metadata, tên, fare, target và quy tắc G0; chỉ thay các trường tọa độ/route/variants được giao.

`transit.json`: chỉ thay `routes[].stops`, `positions`, `ferry.route`, `ferry.pos`. Giữ G0 version/owner/schema/rowOwners, tên tuyến, fare, headway 30, stopTarget 24 xấp xỉ và ownerReview. Positions là đúng 23 bus_stop +2 ferry_pier, lấy nguyên `transit_rows.json`. Route/pos đò chỉ lấy A. Các tên hành trình đã sửa của D7 nằm ở `transit_geo.routes[].name`, gồm Ga – Sân Lạch Tray.

`objects.json`: chỉ thay `positions` bằng đúng `objects_rows.positions`, gồm 52 bench, 30 tea_stall, 20 vending, 10 public_tap, 8 ward_board, 4 fuel, 2 chess_table, 1 court, 23 bus_stop, 1 ferry. Giữ mọi targetCount, existingCount và quy tắc G0; headline “16 existing benches” không có nghĩa thêm tám ghế đá.

`events.json`: chỉ thay positions/variants. Mỗi position là `{id:'event.<typeId>.<kZone>',typeId,zone,x,z,source:{file:'d7/data/zones.json',id:'Kx',seedIndex:0}}`, chỉ tạo ở zone có affinity >0. Tọa độ chính là seed nguồn, không rải tọa độ mới. Variants lấy `world_copy.variants` nếu file có mặt, nếu không là `[]`. G15v chạy riêng; c luôn overlay variants khi tải. Sau khi v nhập về, host có thể tái sinh projection trong patch G15 riêng.

`world_v2.json`: `{version:1,owner:'G15',busesPerRoute,lowTierIndices,streetSeed,bus,vending,fuel,ferryService,interaction}`.

- `busesPerRoute={'01':5,'02':6,'03':6}`, `lowTierIndices=[0,2,4]`; runtime tier thấp chọn cố định 0/2/4, không tạo lịch khác.
- `bus={dwellS:20,rampS:4,run24Hours:true}`.
- `vending=[{id,name:{vi,en},price}]`: water 8000, tea 10000, juice 12000. Các tên đều chung; không có tác dụng needs tự chế.
- `fuel={authority:'G9',classMap:{motorbike:'motorbike',car:'car',small_truck:'small_truck',ba_gac:'motorbike',container_tractor:null}}`. Không có giá, kích thước bình hay cap G15.
- `ferryService={boats:2,cruiseMs:2.6,dockS:45,crossingS:87,openGameHour:5,closeGameHour:22}`.
- `interaction={teaRadiusM:3,vendingFrontM:1.2,vendingRadiusM:1.2,tapRadiusM:1,boardRadiusM:1.5,fuelRadiusM:8}`. Tea radius dùng bán kính mặc định nearestBench hiện tại; vending radius là mặc định G15 quanh socket phía trước. Các giá trị này là dữ liệu để owner điều chỉnh; giới hạn fuel 8 m vẫn bắt buộc ở eligibility.

Sửa cấu hình JSON có tác dụng qua tables được inject, không cần sửa API. Bộ sinh khởi tạo lại từ OWNER_DEFAULTS và quy tắc đã ghi ở trên; muốn giữ bản chỉnh khi tái sinh, host phải cập nhật nguồn/default/pin tương ứng. `--check` báo drift có chủ ý thay vì âm thầm nhận chỉnh sửa.

`transit_geo.json`: `{version:1,owner:'G15',provenance,playRadiusM,zones,routes,stops,ferry,fixedProps,objects,kit}`.

- `provenance={generator,inputSha256,geometrySha256}`: khóa là đường dẫn tương đối và nhãn block BENCHES gốc. Hash dữ liệu D7, các quy tắc geo/place/route/sites, owner defaults và hình học **đang có trong repo**. Không ghi HEAD, giờ chạy hay đường dẫn host. HEAD dispatch chỉ nằm trong evidence.
- `zones`: nguyên zone rows D7, giữ `id,lotZone,name,pos,seeds` và thứ tự nguồn; `playRadiusM` từ constants hiện tại.
- `routes[]`: `{id,name,colour,colourHex,loop,sourcePath,ways,directedEdges,drivePath,driveLengthM,halts}`. `directedEdges[]` giữ `{edgeIndex,osmWay,dir,hw,fromNode,toNode}` từ đồ thị hiện tại. `halts[]` là `{stopId,haltArcM,haltDistanceM}` sau khi đưa halt đầu về arc 0. `stops[]` giữ **nguyên** halt/stopZone/bayMarking/arcM/code và thông tin nguồn D7.
- `drivePath` là polyline đóng đã offset phải `max(1.4,hw-1.6)` m từng đoạn theo way. Miter kéo dài tối đa 2 m từ mỗi đầu offset; vượt giới hạn thì bevel. Không dùng polyline minh họa làm làn xe và không xê dịch halt.
- `objects[]`: 127 chi tiết đất (111 mới +16 cũ), giữ metadata D7, thêm `source,modelId,footprint,interaction,render`. `interaction={x,z,radiusM}` hoặc null; `render={modelId,pose:{x,z,yaw},existingGeometry}`. Legacy giữ flag để c chỉ dựng phần bổ sung; bộ seller đi cạnh quầy trà theo kit.
- `ferry`: nguyên A cùng `id,selectedRoute:'A',pierNames,northAccess`; không có option B runtime. Giữ pontoon/shed/gangway/boardYaw, path đủ năm điểm và nguồn đường tiếp cận bờ Bắc.
- `fixedProps[]`: 23 nhà chờ/cột, 23 vạch bay, hai pontoon, hai shed, hai gangway, một lối đi bờ Bắc và hai cột đèn =55 prop. Mỗi prop có id, nguồn, modelId, pose/footprint hoặc endpoints, surface; socket tương tác/render nằm cùng prop. `kit.models` giữ đầy đủ parts, use sockets, budgets và material refs D7, không lấy art/cache/front/shop rows.
- Lối bờ Bắc nối mép ngoài shed đến mép đường `accessNorthRoad.osmWay` hiện tại; rộng bằng gangway 2 m. Hai đèn ở 1/3 và 2/3 chiều dài, sát phía phải ngoài lối đi; chân lấy kích thước pole XD3 scale .5. Đây là phép dựng cố định, không phải cơ chế dời vật khi va chạm. Mọi va chạm mới đều STOP.

## Lịch và cửa mua dùng chung

Bus: `H=30*(7175/24)/60=149.479166…` giây thực; `C=N*H`. Xe k rời halt đầu tại `epoch+kH+mC`; dwell halt đầu là 20 giây **trước** mốc đó, cả chu kỳ âm. Mỗi drive được chia theo tỷ lệ độ dài arc; dwell cuối đóng đúng C. `v=L/(C-n*20)` phải trong [5,9.5]. Profile có hai ramp 4 giây, peak `distance/(duration-4)`; duration <8 giây là `impossible_bus_segment`, không kéo dài chu kỳ. `busPlan` công khai cruise và peak từng đoạn. Route01 tier thấp có chu kỳ gap 60/60/30 phút game; không có “dịch vụ 60 phút đều”.

`nextArrivals` trả lần đến trong tương lai, kể cả đúng now; để thấy xe đang dwell dùng `busStateAt`. arrival/departure có thể là ms phân số vì H không nguyên ms; deadline cho API integer là `Math.ceil(timestamp)`. Lúc dwell, `nextStopId` là điểm đến sau khi rời điểm đang đứng. Lịch chạy xuyên ngày, không reset ở 00:00 game.

Đò: boat0 xuất phát nam, boat1 bắc lúc 05:00; mỗi lượt 87 giây, sau đó dock 45 giây, hai bên có departure mỗi 132 giây. Độ dài đủ năm điểm A là 227,959454 m, vận tốc arc thực 2,620224 m/s; số thiết kế 2,6 không thay đổi crossing clock. Với defaults, mỗi boat có 38 lượt/ngày, departure cuối ở 6378,791667 s từ đầu ngày (21:20:12 game), cập ở 6465,791667 s (21:37:40 game). Departure kế tiếp bị bỏ vì sẽ quá 22:00. Sau chuyến cuối boat moored ngay ở bến vừa tới và không boardable. Trước 05:00 không có cửa mua; đúng 05:00 boat đã crossing. `departureMs` là departure hiện tại khi crossing, kế tiếp khi docked, lần mở dịch vụ kế tiếp khi moored. Nếu owner chỉnh số lượt thành lẻ, parity qua ngày vẫn giữ bến cuối, không nhảy vị trí ở nửa đêm.

Request chung: chỉ plain object có `kind,objectId,reqId` và các khóa dưới đây. `reqId=/^[a-z0-9_-]{8,80}$/`. ID luôn lookup bằng bảng/kind, không đoán bằng prefix/substring.

| kind | Khóa thêm | Điều kiện |
|---|---|---|
| bus | routeId, busIndex | stop.* thuộc route; index nguyên trong toàn bộ lịch; actor ở stopZone; đúng xe đang dwell tại stop đó |
| ferry | pier | objectId là row ferry `ferry.ben_binh.south`, pier south/north tường minh; actor trong pontoon; đúng cửa dock boardable |
| tea | itemId? = tea | Đúng tea_stall và trong bán kính socket |
| vending | itemId | Đúng máy và item world_v2; trong bán kính socket phía trước |
| tap | itemId? = water | Đúng public_tap và bán kính socket 1 m mặc định; giá G0 =0, adapter không ghi ledger 0 |
| fuel | vehicleClass, km | Đúng trạm, actor trong 8 m từ tâm forecourt và socket; class đúng trusted actor, không container_tractor; km hữu hạn >0, <=MAX_SAFE_INTEGER, không clamp theo bình |

Các khóa khác, kể cả tổ hợp khóa của kind khác, bị từ chối. `actor={x,z,vehicleClass?}` phải do adapter tin cậy cung cấp. Quote đọc route fare 7000 / ferry fare 5000 / objects tea price 3000 / tap 0 từ G0, vending từ world_v2. Quote không gọi G9; eligibility không gọi port hay gây tác dụng. b/c phải làm replay/auth/freshness/ownership/transaction riêng rồi dùng chung eligibility cho first attempt. Fuel chuyển km nguyên trạng sang port G9; nhu cầu/tank/tiền thuộc owner khác.

Các vector b/c nằm trong `tests/v2/g15a_objects.test.mjs`: mép stop 3×1.25 m và epsilon ngoài; thời điểm trước/đúng departure; index/route sai; mép pontoon và epsilon ngoài; crossing/closed; socket tea/tap/vending; fuel 8 m, class giả, miễn phí theo class, km sai; khóa dư/reqId sai/ID không khớp. Không chép lại các phép kiểm này trong consumer.

Request key `w15:<kind>:<objectId>:<reqId>`: proof audit tính mọi target mua với reqId 80, đồng thời tính chặn trên cho mọi object ID với kind dài nhất. Actual key dài nhất 114 ký tự, dưới G20 128 và server 160. Các object không mua được vẫn không trở thành target hợp lệ nhờ proof độ dài.

## Ghế, tái sinh và điểm dừng bắt buộc

`generatedBenches` chỉ thêm block `// <g15:benches>` … `// </g15:benches>`: BENCHES_V2 =16 gốc +44 stone +22 tea, giữ indices 0..15, STONE/TEA và frozen row/seat identities. Chỉ benchSeatWorld/nearestBench đổi đọc sang activeBenches. setBenchesV2 dùng `on===true`, mặc định false. Block thật đã commit; 16 hàng gốc giữ nguyên byte. `tests/v2/g15a_published.test.mjs` đọc output đã commit, đối chiếu cả 66 site mới với objects.positions, kiểm bật/tắt và deep-equal 200 mẫu BASE trong fixture JSON. Fixture sinh từ BASE trước khi publish; test không cần attachment hay lịch sử Git. Các test G15a cũ vẫn kiểm idempotence, malformed/boundary và frozen identities. Không sửa `js/benches.js` hay đường legacy client sitAt.

```bash
node tools/v2/gen_world_rows.mjs --input /work/attach/G15a-in/d7
node tools/v2/gen_world_rows.mjs --input /work/attach/G15a-in/d7
node tools/v2/gen_world_rows.mjs --input /work/attach/G15a-in/d7 --check
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15a_*.test.mjs
```

Input mặc định đúng `/work/attach/G15a-in/d7`; --input cho phép thay gói đã pin. `--report /work/evidence/g15afu/<name>.json` ghi audit riêng; lệnh --check thông thường chỉ đọc và byte-compare. Bộ sinh nạp module repo hiện tại qua local adapter, chỉ nhập các rule D7 thuần; không chạy host noibo.mjs/gen_d7.mjs, không đọc cache làm hình học dispatch. Mọi validation chạy trước lần ghi đầu; phát hiện vi phạm xuất IDs + STOP, không xuất từng phần. Chỉ khi đạt mới sửa đúng fields/files được giao và đúng năm placeholder assertions. G15aFU chạy hai lần PASS với 0 vi phạm; lần hai không ghi thay đổi, --check sạch. SHA-256 cả bảy output giữ nguyên qua hai lần sinh và check; audit phạm vi trường nằm tại `/work/evidence/g15afu/publication_audit.json`.

Test output thật kiểm đủ 151 hàng theo kind 52/30/20/10/8/4/2/1/23/1, 23 stop duy nhất, 25 transit positions và memberships 9/8/7. Halt lệch drivePath tối đa 0,005602572 m; khoảng cách nhỏ nhất của halt nguồn tới node degree>=3 là 22,005129267 m, của vị trí dwell thực là 22,005806487 m. Cruise tuyến 01/02/03 lần lượt 7,497899547 / 6,905009949 / 6,391216202 m/s. Diagnostic 24 giờ game đọc output thật kiểm 24.412 mẫu, mọi cửa departure, wrap và đò A; không phải phép đo hiệu năng.

STOP gồm sai pin/count/kind/legacy row; khác path/way hiện tại hoặc chiều trái phép/U-turn; halt >1 m; halt cách node degree>=3 dưới22 m; cruise sai/segment không đủ ramp; footprint trong nhà/landmark/nước/lòng đường+0.25, lối đi <1.2 m, overlap/front/stop/ferry/hotspot và spacing 25/60/70/140/300 m sai; movement/disc/water không hợp lệ. Legacy 16 không bị áp lại phép chọn mới; water deck/gangway/bay decal giữ đúng loại bề mặt riêng. Không dùng việc fail làm lý do xóa hàng hay dời vật.

P0 đã đóng hai lỗi đặt vật bằng sửa nguồn từ host, không dời hàng trong hộp. Owner/I1 còn cần duyệt split/default tương tác nếu muốn đổi; nối các port b/c và flag seating. Sự khác nhau giữa headline target và số legacy phải giữ nguyên. Không có wiring boot/network, migration230, geometry bus/đò, art, map hay copy UI thuộc gói này.

STATUS: GO
