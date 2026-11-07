# E5b — một mô phỏng giao thông qua CITYX, chỉ sau cờ

Ngày chạy: 2026-11-07 UTC. Kết luận BOX: PARTIAL, chưa nghiệm thu GO.
Browser giữ runtime disabled vì strict core-control comparison; Node sim có
carriageway/displacement failures và CPU paired mean+1.740104% vượt gate±1%.
Bằng chứng ngoài repo: `/work/evidence/e5b/`. Không push, deploy, tải gói hoặc
đổi release/default. Làm một mình, không tác tử con.

## Mốc nguồn và hợp đồng

Base phẳng: `fbae187a7e7b68250ec9074ec1cf2bc421e8dad9`, snapshot đối chiếu
`/work/e5-base`. Đây là cây đầu vào hậu CD12R dùng làm reference flag-off.
Lịch sử host không có trong input; không suy dựng SHA dispatch noibo bị thiếu.
`FACTS.md` ghi audit `75053533ae7e36b926610416a8f5a6790a24c68b`, không được
đánh tráo audit đó thành SHA dispatch hậu CD12R.

Đã đọc primer, APPROACH_E5, FACTS, SCHEMA, HOST_E14, CLAUDE, các mục
KNOWLEDGE CITYX/J9/J9F/E1c/E4, E1c/E4/CD10 Still open và ba report CD12R.
REQUIRES 27/27; audit cuối xác nhận cùng số contracts. Marker J/P/R đều `NO_CANDIDATE`; ba upstream report
đều có NO-GO/giới hạn riêng, không có repair mới được giữ. E5b không tuyên bố
đã sửa các tồn đọng CD10/CD12R: owner cycles, pedestrian exclusion, ref42,
Phố Ga hoặc bridge lamp geometry.

E5a có sẵn và không bị sửa:

| Dữ liệu | Giá trị |
| --- | --- |
| gzip SHA256 | `ac2cb50b9df21a1987106ed4176928fd459ae480ac85199065095703fbf5dcbb` |
| JSON inflate SHA256 | `0488cc0b51ef9f03ddf526fb60dc35c178fb3a9b7928deb8d804458fff45af6c` |
| core semantic SHA256 | `40c4cad2201a089abc6f7c17832882c0826563024503e0dc14f506b2bc8fcdc2` |
| core / extended nodes | 482 / 1831 |
| core / extended edges | 640 / 2344 |
| seam ports / split ports | 127 / 21 |
| seam alignment max | 0.4126001493 m; số đo của sidecar, chưa thay runtime traversal |
| crossings | 139: matched 102, ambiguous 3, unmatched 34 |
| CITYX signal evidence | 23, matched 14; 11 signal junctions, 36 renderer records |

`preflight.json` và validator E5a dùng core deck-aware thật của dispatch.
Hai khác biệt partner trên bridge edges 355/388 là phép đặt partner=0 sẵn có
trong createTraffic sau build graph, không phải thay topology/sidecar.
Validation runtime đối chiếu geometry, stable way, controls và core plans;
không nhập tools hoặc OSM thô trong browser. Không có API prerequisite bị thiếu.
SHA nguồn và lệnh thực tế ở `final-run-sources.json`, `remaining-commands.json`,
`final-commands.json`; các attempt cũ vẫn được giữ.

## Hook và atomic installation

Thay đổi duy nhất trong main.js, sau CITYX warmup và trước animate:

```diff
+    if (cityx?.stats) await (await import('./cityx_traffic.js')).installCityxTraffic({scene,world,traffic,cityx,tier:TIER});
```

Không thêm static import hoặc frame loop. Guard giữ boot fixture chỉ có warmup.
`installCityx(context)` là thuộc tính non-enumerable của cùng object traffic,
để giữ hợp đồng Object.keys của CD12Rb. Hook đòi frameNo/logicMs bằng 0;
fleet trước cài đã có population và controller occupancy.

Module mới inert khi import. Fetch một sidecar/lifecycle, nhận gzip thô hoặc
JSON đã được HTTP inflate; giới hạn 24 MiB cho cả packed/decoded, deadline mặc
định 15 s, trần 30 s, AbortController và reader cancellation. Thiếu/hỏng/version
không hỗ trợ/cancel/dispose trả `{enabled:false, reason, dispose, stats}` và giữ
core dùng được. Kết quả một lần thử install được ghi ở world.cityxTraffic;
flag-off không tạo thuộc tính đó. Duplicate trả cùng kết quả/promise.

Toàn bộ graph typed arrays, controller, stable-way/directed-arclength remap,
parking spans, nodeIn/noExit/terminal và hash maps được stage trước swap.
Remap gồm prev/next/follow, progress, rollback, presentation ref và retirement
anchor. Commit đồng bộ giữ object traffic, array agents, object/ID/order/pose/
skin/RNG và các instance groups; cập nhật cả public graph/junctionControl.
Lỗi noteSpawn giữa migration khôi phục descriptor của mọi tác tử; controller
cũ không bị thay. Bubble/cache được làm mới cho graph đã cài.

Context đọc keys đã publish và retiringKeys snapshot; xét các interval thực
thay midpoint, gồm ô âm và cạnh qua nhiều ô. Core-only không cần CITYX resident.
Retiring không nhận spawn/route; mất residency đưa tác tử sang draining trước
normal step. Draining giữ slot CAP/pose, chỉ remove qua đường cleanup cũ khi
ngoài frustum hoặc bị che; không gọi stepRetired của walker với xe.

Footprint probes dùng cityx.collide trên thân và swept positions; bước bị từ
chối giữ pose trước đó. Không đẩy xe ngang khỏi đường để thoát footprint.
Walker dùng sidewalks, controls chung và matched mid-edge crossings. Đây vẫn
là prototype cần safety gates; chưa chứng nhận toàn bộ crossing/ownership,
carriageway, mọi wait episode hoặc rollback giữa nhiều grant trong một frame.

Signals dùng createJunctionControl và signalState/traffic clock hiện có;
createTrafficSignals nhận ARRAY, cùng stop/arm geometry. Chỉ OSM matches có
signal; vùng ngoài coverage khoảng 2.3 km vẫn unsignalled. Một poles batch và
một lamps batch, mask residency trên batch; dispose wrapper chỉ của instance
CITYX này, trả lại dispose gốc và hủy signal geometry/material. Không updater
thứ hai, không fleet thứ hai, không rebuild graph theo cell residency.

## Kiểm tra đã có và giới hạn bằng chứng

- Red trước runtime: `red.tap`, exit 1, 9/9 feature assertions fail; sidecar E5a
  đã hiện diện. Thiếu module/API/hook là feature failure, không phải thiếu data.
- Focused ban đầu: `feature-final.log`, exit 0, 17/17, không skip.
- Regression yêu cầu: `cityx-regression.log`, exit 0, 115/115, không skip;
  gồm boot guard cũ, CITYX content và sidecar hiện diện.
- Sau sửa non-enumerable: `feature-verified.tap`, exit 0, 21 tests: 20 pass,
  1 skip CD12Rb NO_CANDIDATE cũ. 18 test E5b đều pass, không skip.
- Strict aggregate base/candidate đều timeout 1800 s, exit 124, dừng tại
  interior_lifecycle. Candidate aggregate chạy ở checkpoint trước các bổ sung
  cuối; không ghi thành một full-suite final PASS. Base thiếu link server deps
  làm favicon thiếu gói xử lý ảnh; đã nối bộ dependency sẵn có để kiểm bổ sung, không
  cài gói. Cả hai có asset skips/TODO E15 kế thừa.
- Supplemental traffic cuối: `traffic-verified.log`, 151 tests, 133 pass,
  1 fail, 11 skip, 6 TODO. Fail E3 mapdata SHA là kế thừa. Lần trước có thêm lỗi
  Object.keys do hook enumerable (`traffic-final.log`); đã sửa trong runtime,
  giữ nguyên test cũ. Cần đối chiếu inventory hoàn chỉnh ở self_review.

Identity dùng module/PRNG riêng từng phía, core world thật có decks, 3601
ordered state/RNG observations mỗi row. Observer giữ agent fields, renderPose,
rollback, control occupancy/reservations/routeCache, logical clocks/deadlines;
định danh object graph/control tĩnh qua hash/canonical cycles. Encoder intern
TÊN trường, không bỏ giá trị; test mutation kiểm RNG, deadline, pose, route,
reservation, order và cycles. Import parser ghi 388 static modules, 1097 edges,
54 computed imports, 7 worker edges; duy nhất cạnh dynamic mới là guarded hook.

Các identity probe compact trước đó đã thiếu field và KHÔNG có giá trị nghiệm
thu. Attempt prefinal bị ngắt vì sửa API và encoder; giữ note/source hashes.
Chỉ kết quả matrix cuối và độ phủ thực của nó được dùng trong phần kết quả cuối.

Sim đọc 104 cell payload thật, roads/roadsBand/sidewalk meshes và footprint
polygons, thêm core roadNet triangles và áp đúng mask radius của band.
Oracle body/swept độc lập với runtime collision disk probes; không miễn seam.
Đây là sampling 9 điểm thân và bước swept 0.35 m, chưa là chứng minh liên tục
polygon/thân; carriageway triangles của các tầng elevated chưa được xác nhận.
Natural run 600 s dùng traffic.update và actual hydrated graph, observer đổi
qua năm điểm mỗi 60 s. Các keys trong harness được publish từ payload oracle;
đây không phải chứng minh loader/GPU budgets của một scene browser thật.

Ba corridor E5a được thử bằng route fixtures thật, mỗi chiều giữ ID qua hai
radius. Placement chỉ một lần trước observation, sau warmup population tại
approach; không dịch chuyển tác tử trong trace. Fixture ghi arclength/way/ID,
frame dt và integrated steps. Các thất bại/thiếu crossing vẫn là FAIL.

Các probe sim cũ từng bỏ triangle thiếu hoặc chỉ xét tâm, nên các PASS trong
sim-probe/sim-legacy-final cũ KHÔNG phải acceptance. First failures lịch sử giữ:
vehicle id197 edge113 (1644.0714,-655.2176), t43.2, displacement1.32746m >1.31081;
walker id303 edge262 (1858.8949,1375.4873), t118, footprint cell4,3 building238;
walker edge1704 gần(-1878.4,159.3), cell-5,0 building298. Guard cuối đã được sửa,
nhưng chỉ raw cuối quyết định còn lỗi hay không.

Tests mới có route ô âm không ở midpoint, fake broken admission và forged red
grant bị observer từ chối; rollback occupancy có prefill thật; missing/stalled
fetch/body, disposal trong body/async fingerprint; real loader retire/restore/
remove/dispose race giữ xe còn trong view và dọn reservation khi khuất.
Đây là unit lifecycle proof, chưa thay race với payload/renderer thật hoặc
cancellation tại mọi stage của browser decode.

## Ngân sách và release

Các CAP dùng chung, không cộng thêm CITYX:

| TIER | bikes | cars | vehicles | walkers | legacy fleet+shadow | thêm signals |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0/1 | 140 | 26 | 166 | 70 | 13 | <=2 |
| 2 | 380 | 70 | 450 | 200 | 13 | <=2 |
| 3 | 520 | 90 | 610 | 260 | 13 | <=2 |

NPC4 có 4 groups rider tùy chọn sẵn có (baseline17), không phải E5 thêm group;
walkerReserve/walkCap thấp hơn tiếp tục có hiệu lực. gates.mjs chạy fresh
process T0/1/2/3 × NPC4 on/off, kiểm prefill/ID/pose/RNG, rollback, refs public,
allocated mesh capacity và nonempty calls sau update, active+retiring cùng CAP.
`gates-final.json` cũ count=0 trước update không được dùng thay gate mới.

APPROACH_E5 §2 cho phép đúng một code file inert được selector cũ chọn:
`js/cityx_traffic.js`. Zero CITYX data/asset payload mới được chọn;
`content/cityx/traffic.json.gz` vẫn loại. Hai release policy files phải giữ
byte-identical. New flagoff test gọi checkRefs nguyên bản với sources/importmap
thật; không nới validator. Main negative flags '', missing, '', 0, true đều off.

Gfx2 manifest `content/cityx/gfx2/manifest.json`: NOT PRESENT. Không sửa XB8b2
files hoặc cells. Painted CITYX stop line/zebra là follow-up XB8 regeneration.

## HOST_REQUIRED E14

Không có GPU/pin/FPS acceptance trong BOX. host.mjs/ views.json và pin_compare.mjs
là handoff; views.json byte-identical attachment (SHA256
`1de5a29a177b20ef1e15e0442db3ba1f1ae0de5c1977dc17c529723ee8ff9a87`).
Host runner còn báo pending cho complete seam-agent/races/signal visual review;
không được xem source CLI tồn tại là chứng nhận E14 đã đạt.

RTX 4060 thật, gpulock, T1/T3, 10:00 và 21:00, before/after, flag off/on;
eye road+8m, look distance35m ở road+3.5m, khóa camera matrices:

| View | x,z | Heading / target |
| --- | --- | --- |
| seam_east | 1607,-31 | 0 |
| seam_south | 20.8,1600 | 0 |
| avenue | 1730,-430 | .65 |
| typed_street | -182.1,2075.6 | 0 |
| cell_4_2 | 2136,1017 | .2 |
| cell_5_2 | 2301,1226 | 1.56 |
| mall_approach | -352.3,3008.4 | nhìn 4.02,2800.72 |
| east_boundary | 3900,570 | -1.57 |

Theo ba seam corridors hai chiều; 300 main-scene frames trên Lê Hồng Phong và
Hồ Sen, năm cặp AB/BA, median/p95; cold phone T1 390x844 DPR3, năm fresh runs,
heap <=base+5%, Start <=base+0.3s. Đối chiếu NPC4 skins/contact, head/control,
retirement và fleets. Không thay view bị cản bằng tọa độ khác mà không ghi lại.

```sh
timeout 5400s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/cityx_traffic/host.mjs --base "$E14_BEFORE" --root "$E14_AFTER" --views tools/qa/cityx_traffic/views.json --tiers 1,3 --hours 10,21 --frames 300 --pairs 5 --out "$E14_OUT/visual-perf"
timeout 2400s node tools/qa/cityx_traffic/cpu_pairs.mjs --before "$E14_BEFORE" --after "$E14_AFTER" --tier 1 --pairs 8 --minutes 4 --out "$E14_OUT/cpu-off"
timeout 900s node tools/diag.mjs --port 18240 --quality full
timeout 900s node tools/diag.mjs --port 18240 --quality lite
timeout 300s node tools/waterbfs.mjs
timeout 2400s node --import ./tests/net/register.mjs tools/qa/cityx_traffic/sim.mjs --root "$E14_AFTER" --payload content/cityx/gfx2 --tiers 1,3 --seeds 1,2,3 --seconds 600 --dt 0.05 --routes all --out "$E14_OUT/sim-gfx2.json"
```

Server before18241/after18240, mỗi server deadline5400s. Pin chỉ do E14 owner
review rồi đổi trong scope riêng. Giữ strict J10 failure kế thừa vì static
cityx_policy.js request; không sửa expected pin để che mismatch:

```sh
timeout 1800s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/j10_hlod_shots.mjs --mode identity --record --variant after --tiers 2,3 --port 18241 --source-commit "$E14_BEFORE_SHA" --out "$E14_OUT/pin-before"
timeout 1800s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/j10_hlod_shots.mjs --mode identity --record --variant after --tiers 2,3 --port 18240 --source-commit "$E14_AFTER_SHA" --out "$E14_OUT/pin-after"
timeout 60s node tools/qa/cityx_traffic/pin_compare.mjs --before "$E14_OUT/pin-before/flag-off-record.json" --after "$E14_OUT/pin-after/flag-off-record.json" --out "$E14_OUT/cityx_flagoff_expected.candidate.json"
```

## Kết quả cuối: Node và CPU

Runtime freeze03:36:42 UTC, commit958879b; QA usage comments ởe02597a.
Draft report đã commit00:42:21 (T+4:35), install hoạt động01:05:29.
Không đạt full identity tạiT+90 hoặc complete sim gates tạiT+150.
Không sửa runtime sauT+178:56; tất cả gate dưới đây giữ thất bại thật.

Lệnh identity1200s exit124: 11/12 cặp khớp3601 complete state/RNG observations
mỗi cặp. Supplement T3/seed3 command300s exit0, đủ3601 observations.
Tổng12/12 cặp khớp43212 observations mỗi phía; identity-complete.json dẫn
đúng hai nguồn. Lệnh gốc vẫn exit124, không đổi deadline hoặc ghi thànhPASS.
Source traffic/main của các cặp không đổi; footprint guard mới chỉ ở module
không được import trong flag-off. Imports:388 modules/1097 edges,54 computed
imports/7 workers; chỉ thêm cạnh dynamic guarded. Raw ởidentity.json và
identity-raw; encoder-verified.tap3/3 giữ mutation tests cho mọi loại state.

Sim exact2400s command hoàn tất exit1, cả6 rows exit1 và12000steps/600s.
Dữ liệu/raw/input SHAs ởsim-legacy.json, sim-legacy-raw/*.json và các sample
gzip; summary thuận tiện ởfinal-metrics.json. Vehicles/walkers là IDs phân biệt
trong từng run600s, không phải population đồng thời; các cột check là số
observations. Crossing count của harness chưa định danh đủ102 matched records.

| Tier/seed | vehicles / walkers | body/swept checks | cell changes | signal approaches / crossings | off-carriageway | displacement |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1/1 | 363 / 158 | 480044 | 214 | 52940 / 15 | 2693 | 0 |
| 1/2 | 352 / 148 | 464859 | 203 | 51104 / 11 | 4219 | 0 |
| 1/3 | 346 / 159 | 482919 | 216 | 56219 / 12 | 3063 | 0 |
| 3/1 | 635 / 181 | 855117 | 252 | 56832 / 12 | 10587 | 0 |
| 3/2 | 621 / 182 | 835453 | 248 | 69749 / 12 | 13341 | 1 |
| 3/3 | 611 / 187 | 843637 | 255 | 54501 / 12 | 12251 | 0 |

Tổng46154 off-carriageway observations, một displacement failure. First failure
T1/1: bike147, edge2320 dir1 s37.1750756, pose(1848.4465894,-593.7773128),
t3.2s; body probe(1849.2531259,-594.6033873),y2.11 không có carriageway hit.
T3/seed2 còn có walker id712, edge1602 dir0 s51.4378800 tại
(964.8195714,1680.7963996), y2.1007426, t144.4s: displacement3.6359791m
>0.6129470m, frame dt0.05s, elapsed/integrated0.1s, một integrated substep.
Các first failures khác, IDs/coordinates/arclengths đầy đủ giữ trongfirstByKind.

Không thấy footprint/residency/red/in-view vanish trong các sample cuối;
denominators:3962029 body/swept checks,2859151 residency-body checks,
5418 removal checks,341345 signal-approach observations. Không nâng các số0
này thành chứng minh toàn diện: observer đổi điểm mỗi60s, toàn bộ104 payload
cells được publish trong oracle; không mô phỏng đúng residency budget browser.
Max seam stationary và walker wait ghi59.95s (T3/3:57.85/59.90s); cửa sổ quan
sát này không chứng minh không có episode dài khi giữ observer cố định.
Unit loader race có fixed observer, nhưng real-payload unload/restore/dispose
và mọi async decode stage vẫn thiếu. Core r<1588 không được safety oracle này
remeasure; defects core kế thừa chỉ được đối chiếu bằng strict traffic tests.

Ba route thật có stable way/path như sau; mỗi row được thử cả6 tier/seed runs.
18/36 traversals đủ cả1600/1849, không đạt yêu cầu cả ba corridor hai chiều.

| Corridor / stable ways | outbound refs | inbound refs | Kết quả |
| --- | --- | --- | --- | --- |
| corridor:0 / 288,380,103 | 1548,1982,572,574,576 | 577,575,573,1983,1549 | Hai chiều fail carriageway |
| corridor:1 / 40,46,302 | 224,226,254,1620 | 1621,255,227,225 | Outbound PASS; inbound retire vì ô chưa publish |
| corridor:2 / 197 | 1103,1101 | 1100,1102 | Hai chiều PASS |

Ví dụT1/1: corridor0 outbound id151 tại(-1692.3139944,-19.9302703),
edge774,s123.1325,t15.7s fail body road coverage; inbound id153 tại
(-1748.5544473,89.9139491),edge288,s575.3221605,t73.1s cũng fail.
Corridor1 inbound id146,edge810,s8,(2655.1377812,-906.9476593) chuyển retiring
ở0.05s vì body chạm unpublished interval, chưa có crossing. Không dịch chuyển
tác tử trong trace; placement chỉ trước observation. Giữ IDs, crossings, frame dt,
integrated substeps và maxima trongmỗi corridor raw.

Clock sample đã thấy các pha ở36 signal renderer refs; đó không phải forced
admission qua mọi pha hoặc chứng minh zero conflicting grants. 102 matched
crossings chưa được exercise đủ;3 ambiguous/34 unmatched vẫn báo rõ.

Gates fresh T0/1/2/3 × NPC4 on/off exit0,8/8. Prefill ID/order/pose/RNG, public
graph/controller swap, rollback, CAP và allocation đều đạt trên fixture.
Các cap là ceiling chung; nonempty tính sauupdate, không dùng count0 trướcframe.
NPC4-on trong harness là createTraffic với riderSkin:true và lower walkCap;
chưa thay cho full NPC4 skin loading/contact review trên renderer thật.

| TIER / NPC4 | prefill bike/car/walk | lower walkCap | allocated fleet | actual nonempty calls | added fleet / signal calls |
| --- | --- | ---: | ---: | --- | --- |
| 0 / off | 65/9/36 | default | 13 | 6–7 | 0 / 2 |
| 0 / on | 65/9/36 | 42 | 17 | 5–6 | 0 / 2 |
| 1 / off | 65/9/36 | default | 13 | 6–7 | 0 / 2 |
| 1 / on | 65/9/36 | 42 | 17 | 5–6 | 0 / 2 |
| 2 / off | 101/13/67 | default | 13 | 6–6 | 0 / 2 |
| 2 / on | 101/13/67 | 120 | 17 | 5–5 | 0 / 2 |
| 3 / off | 117/15/67 | default | 13 | 7–7 | 0 / 2 |
| 3 / on | 117/15/67 | 156 | 17 | 6–6 | 0 / 2 |

CPU off exact command exit1. Unmodified traffic_cpu_ab source SHA a761b030165be17a0340f70e17275a35bc41a449d3414159f6caa3f487d6a94d.
ROOT của mỗi snapshot và actual imported TIER=1 được kiểm bằng process riêng.
Tất cả16 sides fresh/sequential, ba centers mặc định,4 simulated minutes/area;
không Chromium/test/generator đồng thời. Host-load samples nằm trong mỗi raw
gzip và summary.json; không loại/chọn lại cặp.

| Pair | seed | order | pooled after/before | change % |
| --- | ---: | --- | ---: | ---: |
| 1 | 1 | AB | 1.049869408 | +4.986941 |
| 2 | 2 | BA | 1.222138637 | +22.213864 |
| 3 | 3 | AB | 0.933854965 | -6.614504 |
| 4 | 1 | BA | 1.019717275 | +1.971728 |
| 5 | 2 | AB | 1.002600440 | +0.260044 |
| 6 | 3 | BA | 0.936435564 | -6.356444 |
| 7 | 1 | AB | 1.005666555 | +0.566656 |
| 8 | 2 | BA | 0.968925458 | -3.107454 |

Mean paired change=+1.740104%, abs>1%: FAIL. Median=+0.413350%;
không dùng median hoặc lý do noise thay gate. Per-area mean of paired ratios:

- center(-5,72): +3.006967%.
- center(150,-455): +2.502154%.
- center(260,450): -0.942596%.

CPU on đo chỉtraffic.update, oracle ở ngoài timing; indicative Node/BOX,
không phải FPS/GPU acceptance. Payload decode và install dưới đây cũng bao gồm
công việc CPU của Node; graph hydration nằm trong install, chưa tách cost riêng.

| tier/seed | mean / p95 ms | peak heap / RSS MiB | payload load / install ms |
| --- | ---: | ---: | ---: |
| 1/1 | 2.7861 / 6.4623 | 404.06 / 745.98 | 2950.24 / 987.53 |
| 1/2 | 2.7456 / 6.5574 | 348.10 / 691.05 | 2805.17 / 940.55 |
| 1/3 | 2.8088 / 6.2522 | 345.23 / 692.55 | 2592.24 / 729.73 |
| 3/1 | 4.4174 / 11.6009 | 495.09 / 836.83 | 2933.71 / 996.81 |
| 3/2 | 4.0251 / 10.6378 | 582.09 / 958.77 | 2582.47 / 829.72 |
| 3/3 | 4.2840 / 11.5642 | 511.70 / 849.06 | 2800.26 / 765.07 |

## Browser: blocker đã xác định

Một Chromium156.0.8078.73/SwiftShader T1 được tái sử dụng qua các navigation;
service workers/cache bị chặn. Smoke đọc interface/SHA của box helper và dùng
entry sequence tương ứng; helper không có attach API nên KHÔNG được gọi nguyên
CLI. Đây là giới hạn của smoke adapter, không nhận là literal helper invocation.
Original diag chạy nguyên source bằng adapter chỉ chặn tools/qa/launch.mjs.

Base/off, candidate/off và public selected-file off đã vào game, không pageerror,
không importjs/cityx_traffic.js hoặc fetchtraffic.json.gz. Original diag base/off
và candidate/off exit0; candidate/on ở core cũng exit0, nhưng không chứng minh
extension: install thực tế trảenabled:false, reason`CITYX traffic: core control
fingerprint`. Ba views seam/avenue/mall đều0 active CITYX agents, tức coverageFAIL.

Đọc core controller qua CDP trong navigation missing-sidecar, cùng browser
(không launch thêm, không fetch thêm sidecar), thấy2/759 control records khác ở
scalar stop. Browser graph vẫn482 nodes/640 edges; runtime đã qua validation
geometry trước khi trả core-control failure. Evidencebrowser-control-diff.json:

| Ref | Sidecar stop | Browser stop | Delta m |
| --- | ---: | ---: | ---: |
| 713 | 290.5526162021111 | 290.55261620211087 | -2.2737367544323206e-13 |
| 1130 | 84.8648935806934 | 84.86489358069339 | -1.4210854715202004e-14 |

Các phase/centre/signal fields trong snapshot này giống nhau. Đây là chênh lệch
floating point ở phépso sánhstrict, chưa phải bằng chứng topology E5a sai.
Không sửa sidecar hoặc nới validator trong lượt đã freeze. Node preflight vẫn
có giá trị trên Node reconstruction, nhưng không được dùng tuyên bố browser
installation đã hoạt động. Follow-up E5b cần comparator semantic có giới hạn
rõ và browser regression trước khi nhận installation; không tự rewrite E5a.

Smoke exact command exit1; finished04:25:19 UTC, đúngmột browser launch.
Các request/response URL,status,MIME,bytes,SHA và workers được ghi trước
navigation trongsmoke/summary.json. Helper SHA256:
43f5bf908587d69a68256251fc03158fb9cd05668e11a49ecac800410ca73b35.

| Navigation | Result | HTTP responses | sidecar requests | JS errors | diag exit |
| --- | --- | ---: | ---: | ---: | ---: |
| base-off | PASS riêng case | 655 | 0 | 0 | 0 |
| candidate-off | PASS riêng case | 674 | 0 | 0 | 0 |
| public-off | PASS riêng case | 652 | 0 | 0 | n/a |
| candidate-on | FAIL | 726 | 1 | 0 | 0 |
| missing-sidecar | PASS riêng case | 688 | 1 | 0 | n/a |
| corrupt-sidecar | PASS riêng case | 691 | 1 | 0 | n/a |

Flag-off URL-set identity FAIL:572 base vs592 candidate unique signatures,
30 differences gồm2 script-byte changes được phép (main.js/traffic.js),
4 base-only và24 candidate-only URLs không được phép. Shared URLs có cùng
status/MIME/body hash ngoài2 scripts đó; các URL khác là legacy audio,
fonts, NPC4 donors và horizon. Chưa tách được nguyên nhân scheduling/weather
của harness hay E5-induced behavior; không bỏ chúng hoặc ghi thànhPASS.
No missing lite GLB donors ở cảhai snapshot (paired empty lists), không có
Cityx404 ngoài deliberate missing-sidecar. Public view0 sidecar requests.

Original diag SHA256dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674,
exit0 ởbase/off,candidate/off,candidate/on-core,0JS errors. On-core diag không
thay extension route diag: cảba views có0 active CITYX agents. Residency keys
lần lượt3,-1;3,-1;-1,6. Dispose snapshot vẫndisabled,0owned signal meshes;
không chứng minh disposal của một successful browser install. Missing sidecar
HTTP404 (một expected console network error) và corruptJSON đều đểcore usable,
0pageerror. Browser stalled-decode và real installed-context races chưa có.

Hero provenance, parseHeroKeep/rbHash đềuPASS: keepHashaac29fa2, rbHasha101a2dc.
Hai scratch links đã được finally xóa; không có audit/path trong patch.
PNG đã xem thật: game entered, không blank; seam/mall còn dither do settle
ngắn. Không nhận visual-quality/GPU/FPS/pin. Chi tiếtvisual-inspection.md.

Sealed feature command exit0,18/18,no skips. Required CITYX regression trên
runtime cuối exit0,116/116,no skips (cityx-sealed.log). Supplemental strict-file
inventory exit124 ở task cutoff04:30:00: reached32/55 files,31 paired files hoàn
tất,168 names mỗi phía. Một khác biệt: nametags allocation test candidate333.28
B/frame fail trong khibase32.32 pass. Một paired recheck sau đó cảhai exit0,
7/7; nguồn test/nametags/remote_avatars byte-identical trong hai cây. Giữ failure
gốc, không gọi full strict suite PASS hoặc xóa outcome bất lợi. Complete existing
traffic-file comparison vẫn151/151 tên/trạng thái nhưbase, gồm inherited E3 fail.

## Audit cuối và phần việc còn thiếu

Đã đọc lại acceptance1–8; self_review.md ghi verdictFAIL/PASS riêng từng gate,
command/exit và raw evidence. REQUIRES27/27, PROVIDES6/6, scope, diff-check,
release selector đềuexit0. Release chọn1244→1245 files: chỉ thêm module inert
js/cityx_traffic.js, không CITYX data/asset, sidecar vẫn excluded, không removed
selected files/new refusals. Build/reference policy không đổi; public defaultoff.
Điều này là shipping-selection PASS, chưa là public-behavior acceptance do
browser URL-set identity FAIL ở trên.

Whole-repo brand CLI exit1 cảbase/candidate với cùngmột inherited hit tại
js/gfx/profile.js:4; brand-comparison.json chứng minh cùnghit/stale entries.
Changed-file và added-line brandHits exit0, không hit mới; không sửa file ngoài
scope để làm xanh baseline. protected-bytes-final.json xác nhận1018 existing
test files không đổi, KNOWLEDGE giữ nguyên prefix2620305bytes và đúngmột E5b
section nối EOF, main đúngmột hook, loader chỉthêm retiringKeys và declaration
byte-identical. Sidecar, release files và protected runtime hashes giữ nguyên.

Evidence khoảng22MiB, dưới100MiB; evidence-size.json ghi sốbytes thực. Hero
scratch links đã xóa, browser đã đóng. No push/deploy hoặc GPU/pin acceptance.
Report đóng sau mốcT+235 khoảngmột phút để ghi đầyđủ final audits; không kéo
lượt quáT+240. Runtime vẫn frozen ởT+178:56.

Follow-up E5b còn cần comparator control portable quaNode/Chromium, sửa và
chứng minh carriageway/walker displacement, đủ3 corridors hai chiều/mọi matched
crossing, all-phase conflicts và real installed-context residency/disposal;
ngân sách NPC4 skins thật, full strict/URL identity và CPU±1% phải đạt riêng.
Host CLI còn incomplete verification; E14 commands/views/hours ở trên là handoff,
không chứng nhận đã đủ host acceptance. Gfx2 NOT PRESENT; painted markings là
XB8 regeneration follow-up, không chỉnh cells trong E5b.

STATUS: PARTIAL: browser install/URL identity FAIL; carriageway/displacement/corridor FAIL; CPU +1.740104% >±1%; strict/identity deadlines và safety coverage chưa đạt.
