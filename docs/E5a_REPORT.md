# E5aF — hoàn tất CITYX offline traffic sidecar

Đã sinh và kiểm `content/cityx/traffic.json.gz`, schema **hp.cityx.traffic/1**. Hai tiến trình sinh độc lập giống hệt từng byte; bộ nghiệm thu đạt **27/27**, không fail/skip. Artifact sẵn cho E5b đọc theo guard CITYX; payload vẫn ngoài release mặc định.

## Base, phạm vi và bằng chứng

- Base phẳng trong hộp: `3154c6b47ffc1c84ca7f99829be8da4d827245b1` (`BASE=$(git rev-list --max-parents=0 HEAD)`), ngày 2026-11-06 UTC. Không suy luận từ lịch sử host; SHA nguồn host trong FACTS là `75053533ae7e36b926610416a8f5a6790a24c68b`.
- Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác, rồi APPROACH_E5/SCHEMA/FACTS và luật repo. Không có bản `E5a.md` riêng trong phaseD hoặc attachment được giao; allowlist E5aF và hợp đồng kèm theo được áp dụng, không dựng lại tài liệu thiếu từ suy đoán.
- Preconditions đạt theo nội dung file: generator/report tồn tại; grep trước sửa trả `218: ... seam >0.5 m ...`; marker trạng thái chưa hoàn tất có count=1; artifact chưa tồn tại. Giữ nguyên stdout/exit của từng lệnh trong `preconditions.log`/`.exit`.
- Chỉ thay đổi generator, test sidecar, báo cáo này, nối thêm vào đúng mục `## E5a` hiện có ở KNOWLEDGE và gzip mới. Toàn bộ phần KNOWLEDGE có trên base giữ nguyên byte. 108 file CITYX có sẵn (104 cell + 4 metadata/license), runtime, test khác, release rules và nguồn đường giữ nguyên byte.
- Evidence gốc của lượt này: `/work/evidence/e5aF/`; mỗi lệnh nghiệm thu có `.command`, `.stdout`, `.stderr`, `.exit`, `.json`. `self_review.md` đối chiếu từng gate. Không dùng mạng/cài gói/tác tử con/Chromium/GPU/push/deploy.

## Seam: cách đọc binding E5aF

Quy tắc E5aF thay yêu cầu phủ toàn cạnh trong lần E5a nền; điều phối áp dụng sign-off này ở bước apply. Với mỗi cạnh lõi đủ điều kiện và mỗi chiều hợp pháp, ngưỡng **≤0.5 m** cùng phủ interval liên tục áp dụng cho phần trong dải đóng **1588–1849 m**, tiếp tục tới **breakpoint chung hoặc node graph mở rộng đầu tiên** ở hai biên. Nếu vòng biên nằm giữa một extended interval, không kết thúc ở vòng đó. Phần có r>1849 thuộc graph mở rộng được đo và khai báo rõ, không biến thành ngoại lệ cho phần trong dải.

Core dựng bằng `roadDeps`, `deckRoads(...,{roadTop:.11})`, `buildRoadGraph` radius=1588/margin=60/groundLevel=2.11, junction thật và `separateCarriageways`. Port key và `sourceInterval` giữ khoảng arclength **toàn cạnh gốc** để định danh ổn định; `from/to` là phạm vi core có chứng minh. `band` ghi các khoảng cắt vòng giải tích; `handoffs` ghi điểm vào/ra đầu tiên với core/extended XYZ, coreS, edge/dir/s, node hoặc chỉ số vertex và độ lệch. Endpoint core giữ lại cũng là breakpoint của source interval trên polyline mở rộng. `intervals` được sắp theo arclength, có bằng chứng tại mọi breakpoint của cả hai polyline; `breakpoints` chứng minh cùng node và khoảng cách khi chuyển extended edge. Không tạo node/đường/chiều ngược; không ngoại suy s>L; không đổi ngưỡng hay thêm danh sách ngoại lệ theo way.

Oracle trong test dựng lại core từ nguồn, tự cắt segment/circle và tự liệt kê breakpoint độc lập với helper generator: **85 cạnh, 127 cổng, 129 khoảng trong dải**, 29 điểm chuyển interval, 21 cổng bị tách. Mọi khoảng liên tục đạt ≤0.5 m. Cực đại trong dải và cả continuation đều **0.4126001493389944 m** (core edge 208, OSM 240586428, ri 113, dir 0, core s=244.1295928955078, r≈1828.774 m). Đối chiếu độc lập thêm 22955 điểm/breakpoint tại `seam_measurements.stdout`; không có cổng khác vượt ngưỡng trong dải.

Ca từng chặn artifact được xử lý bằng đúng điểm bàn giao:

| Thuộc tính | Giá trị |
| --- | --- |
| Khóa toàn cạnh | `osm:203717132:ri:68:dir:0:arc:16.916288..468.802730` |
| Chiều | oneway=1; chỉ dir=0 |
| Phần trong dải | core 0..308.32259596678233 m |
| Tiếp tục tới node | core s=399.68206752693493; extended edge 177, s=399.6820373535156, node 199 |
| Điểm graph mở rộng | (1824.84765625, 2.11, 607.1093139648438), r≈1923.188 m |
| Sai lệch điểm bàn giao | 0.03447295528693014 m |
| Đo toàn đuôi ngoài dải | core 308.32259596678233..451.8864440917969 m; gồm các sub-interval trước/sau node 199 |
| Đoạn có lệch lớn nhất | core 451.27981449248637..451.8864440917969 m; source arc 468.1961007707592..468.8027303674756 m |
| Sai lệch đã khai báo | **0.6078613874490706 m** tới cùng extended way, edge 178, s=51.597747802734375 |
| Điểm cuối core | (1856, 2.11, 649), r≈1966.199 m (>1849) |
| Continuation thật | node 199, outgoing refs [356, 4368] |

Bản band-only cũ chỉ đo 0.2867 m chưa có continuation nên không dùng làm nghiệm thu. Lần này điểm bàn giao đi thêm 91.3594715601526 m từ vòng 1849 đến node 199; đuôi cuối lệch 0.607861 m được giữ trong audit, không bị loại khỏi dữ liệu.

## Toàn bộ tailBeyondSeam

`audit.tailBeyondSeam` có **20 row = 20 cổng hợp lệ có phần r>1849** (18 cạnh, kể cả đầu ngoài dải theo chiều đi vào). Mỗi row có `kind: tailBeyondSeam`, key ổn định osmId/ri/dir/original-way arc, liên kết `port` tới khóa toàn cạnh, `ranges` phủ toàn bộ phần ngoài dải, `segments` chia ở các vertex/projected breakpoint và lấy mẫu bước ≤2 m trên cùng extended way/chiều hợp pháp. `coreFrom/coreTo`, `sourceInterval`, `maxDeviation` của row chỉ **sub-interval có độ lệch đo lớn nhất**; các phần khác vẫn ở `segments`, không bị bỏ. `note` nêu quyền sở hữu ngoài roadSeam và lý do không áp ngưỡng legacy tại đó. Validator dựng lại tất cả row/segment, kiểm finite/key/order/count và bác bỏ thiếu row hoặc segment.

| Key (đã chứa original-way arc) | Toàn đuôi, core arc theo dir (m) | Sub-interval cực đại, core arc (m) | Max deviation đo (m) |
| --- | --- | --- | --- |
| `osm:1002844685:ri:339:dir:0:arc:0.000000..189.325836` | 0.000000000..189.325826269 | 0.000000000..189.325826269 | 1.4210854715202e-14 |
| `osm:1002845497:ri:342:dir:0:arc:293.315822..966.001885` | 293.315817278..1183.003784180 | 293.315817278..966.001869348 | 5.98483123604742e-06 |
| `osm:1002845498:ri:343:dir:0:arc:607.000824..623.756434` | 0.000000000..279.547759030 | 0.000000000..16.755611481 | 1.39328959359427e-05 |
| `osm:1099289096:ri:357:dir:0:arc:590.117145..707.076986` | 0.000000000..255.748249220 | 0.000000000..116.959836026 | 1.49308043334724e-05 |
| `osm:1103970280:ri:392:dir:0:arc:0.000000..51.659536` | 0.000000000..153.206829448 | 0.000000000..51.659537450 | 0.00729725764609724 |
| `osm:1218740932:ri:449:dir:0:arc:290.442623..469.038378` | 227.435032324..406.030792236 | 227.435032324..406.030792236 | 8.45755665871697e-06 |
| `osm:174626771:ri:46:dir:0:arc:307.512979..335.380967` | 307.512991655..335.380981445 | 307.512991655..335.380981445 | 6.37085748499069e-06 |
| `osm:174626771:ri:46:dir:1:arc:335.380967..307.512979` | 0.000000000..27.867989790 | 0.000000000..27.867989790 | 6.37085748499069e-06 |
| `osm:203717132:ri:68:dir:0:arc:468.196101..468.802730` | 308.322595967..451.886444092 | 451.279814492..451.886444092 | 0.607861387449071 |
| `osm:203717140:ri:70:dir:0:arc:454.487300..455.539996` | 14.274923873..15.327620506 | 14.274923873..15.327620506 | 2.8421709430404e-14 |
| `osm:240388308:ri:98:dir:0:arc:1126.291570..1377.418889` | 588.796986947..839.924316406 | 588.796986947..839.924316406 | 2.27373675443232e-13 |
| `osm:240891589:ri:124:dir:0:arc:653.357914..1182.398050` | 17.008389709..546.048522949 | 17.008389709..546.048522949 | 1.13686837721616e-13 |
| `osm:241060936:ri:130:dir:0:arc:1711.010128..1711.722219` | 0.000000000..0.712090600 | 0.000000000..0.712090600 | 5.6843418860808e-14 |
| `osm:242303372:ri:180:dir:0:arc:134.340156..134.912641` | 0.000000000..0.572484264 | 0.000000000..0.572484264 | 4.2632564145606e-14 |
| `osm:244148435:ri:193:dir:0:arc:1683.794180..1685.069767` | 0.000000000..1.275587345 | 0.000000000..1.275587345 | 1.4210854715202e-14 |
| `osm:628124432:ri:211:dir:0:arc:887.999998..1194.055281` | 33.011178393..1559.306884766 | 247.301195343..553.356479548 | 0.000101443789800599 |
| `osm:71210758:ri:12:dir:0:arc:1417.432993..1449.904965` | 213.108804170..575.001525879 | 542.529553633..575.001525879 | 0.343909088762864 |
| `osm:71210758:ri:12:dir:1:arc:1449.904965..1417.432993` | 0.000000000..361.892721709 | 0.000000000..32.471972246 | 0.343909088762864 |
| `osm:921567738:ri:294:dir:0:arc:106.977300..446.814089` | 0.000000000..549.270423003 | 0.000000000..339.836771404 | 1.23811458136778e-05 |
| `osm:921567742:ri:295:dir:0:arc:1161.198525..1372.553612` | 667.727546730..1216.514892578 | 667.727546730..879.082632884 | 1.13375701645175e-05 |

Số đầy đủ không làm tròn và mọi sample XYZ/edge/s được giữ trong gzip; `artifact_summary.json` giữ bảng row đầy đủ, và `run1.stdout` giữ audit nguyên vẹn.

## Audit source arms và surface probes

Không có chứng cứ đủ để ghép 5 source arms và 2 surface probes; giữ chúng thành loại audit có định nghĩa, không tạo match. Tất cả 5 arm không thuộc junction có plan được bật. Validator dựng lại projection từ roads gốc, đối chiếu `audit.armAssociations`/`unresolvedArms` và đếm đủ; kiểm lại bề mặt bằng triangle của core roadnet thật cùng `roads`/`roadsBand` trong các cell manifest. Kết quả surface: **165/167** probe có triangle, **2/167** không có.

Loại `unresolvedArm`: source ID là `arm:<id>`, source là origin arm, probe là điểm kiểm theo tangent; reason: không có source segment cùng class trong 6.75 m và |cos tangent|≥0.75.

| Source ID / junction | Source x,z | Probe x,z | Reason |
| --- | --- | --- | --- |
| `arm:3889` / `j:-2003.068795,-489.904907:2.000000` | -2003.068794664, -489.904907099 | -2009.789085988, -475.926701145 | no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `arm:3831` / `j:-2058.723534,-489.439495:2.000000` | -2057.732313576, -500.246653920 | -2052.054095125, -512.549460562 | no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `arm:3893` / `j:-2110.297161,-517.602581:2.000000` | -2110.297161290, -517.602580645 | -2122.136202465, -506.839815941 | no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `arm:1065` / `j:1270.000000,1171.000000:2.000000` | 1270.000000000, 1171.000000000 | 1265.265098928, 1185.204703217 | no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `arm:5216` / `j:2560.000000,294.200000:2.000000` | 2560.000000000, 294.200000000 | 2564.209878493, 278.763778860 | no same-class source segment within 6.75 m and tangent cosine >= 0.75 |

Loại `unmatchedSurfaceProbe`: source ID là `arm:<id>`, source là tọa độ kiểm ở trim+2.3 m; reason: không có triangle core/cell đường hiện có chứa điểm.

| Source ID / junction | Source x,z | Reason |
| --- | --- | --- |
| `arm:1065` / `j:1270.000000,1171.000000:2.000000` | 1266.118913896, 1182.643258312 | probe has no containing triangle in the existing core roads or manifest-listed cell roads/roadsBand |
| `arm:855` / `j:1607.000000,-31.000000:2.000000` | 1617.892478535, -17.929025758 | probe has no containing triangle in the existing core roads or manifest-listed cell roads/roadsBand |


## Artifact, schema và số lượng thực

| Chỉ số | Giá trị |
| --- | --- |
| Gzip bytes | 2120313 |
| Inflated JSON bytes | 10010018 |
| Gzip SHA-256 | `ac2cb50b9df21a1987106ed4176928fd459ae480ac85199065095703fbf5dcbb` |
| Inflated SHA-256 | `0488cc0b51ef9f03ddf526fb60dc35c178fb3a9b7928deb8d804458fff45af6c` |
| Generator SHA-256 (LF) | `278dc8354b103cdbc0e3e630a299406139ce0aa46776a592ed282571f8100647` |
| Core semantic SHA-256 | `40c4cad2201a089abc6f7c17832882c0826563024503e0dc14f506b2bc8fcdc2` |
| Gzip | level 9; MTIME=0; OS=255; stable field/array order |
| Peak RSS run1 / run2 (KiB) | 798492 / 806940 |
| coreNodes | 482 |
| coreEdges | 640 |
| nodes | 1831 |
| edges | 2344 |
| junctions | 1923 |
| coreJunctions | 1433 |
| osmSignals | 88 |
| cityxSignalEvidence | 23 |
| matchedSignalEvidence | 14 |
| signalJunctions | 11 |
| plannedJunctions | 23 |
| renderers | 36 |
| crossings | 139 |
| matchedCrossings | 102 |
| ambiguousCrossings | 3 |
| unmatchedCrossings | 34 |
| seamEdges | 85 |
| seamPorts | 127 |
| tailBeyondSeam | 20 |
| unresolvedArms | 5 |
| unmatchedSurfaceProbes | 2 |
| splitPorts | 21 |
| cellKeys | 217 |
| cellIntervals | 5305 |
| originalCells | 104 |

Các top-level field giữ nguyên schema `hp.cityx.traffic/1`: `provenance`, `parameters`, `core`, `graph`, `junctions`, `signals`, `crossings`, `seamPorts`, `cellEdges`, `audit`. ODbL/OpenStreetMap attribution tham chiếu file giấy phép hiện có; không chép raw name/operator/brand/timestamp/machine path vào artifact. Graph giữ thứ tự node/edge, adjacency edge*2+dir, lanes/oneway/vehicleLeft/partner, osmId/ri và suffix osmPart, cấp cầu/y và source arclength. xs/zs/cum/ys khôi phục Float32Array từ JSON arrays.

Canonical core digest không đổi so với E5a nền: SHA-256 của `JSON.stringify({graph,junctions,controls,parameters:{playRadius,graphMargin,groundLevel}})` theo đúng insertion/array order. Byte digest mảng riêng dùng uint32LE element count rồi IEEE754 float32LE theo edge và xs/zs/cum/ys, count=0 cho null. Đã clone dependency arrays trước roadnet và kiểm hash nguồn trước/sau sinh. Không có live controller state trong JSON.

Signals vẫn chỉ từ OSM_SIGNALS với rad+3 m: 88 source rows, 23 thuộc CITYX, 14 ghép 11 junction; 23 records có plan do các compound members dùng chung authorization, 36 renderer/control approaches. Crossings giữ đủ 139/403 source rows trong phạm vi: 102 matched, 3 ambiguous, 34 unmatched; không tự tạo zebra/stop paint. Cell index vẫn chia toàn arclength ở grid 450 m/vòng 1600, floor tọa độ âm, owners coreOnly/cityx/outOfBounds.

## OSM evidence chưa ghép

| Signal evidence | Source x,z | Reason |
| --- | --- | --- |
| osm-signal:5 | -1177.000000000, 1345.500000000 | no eligible public junction within rad + 3 m |
| osm-signal:6 | -1159.500000000, 1387.500000000 | no eligible public junction within rad + 3 m |
| osm-signal:7 | -1147.900000000, 1344.200000000 | no eligible public junction within rad + 3 m |
| osm-signal:8 | -1147.000000000, 1371.600000000 | no eligible public junction within rad + 3 m |
| osm-signal:74 | 1760.800000000, 1406.700000000 | no eligible public junction within rad + 3 m |
| osm-signal:75 | 1775.100000000, 1379.700000000 | no eligible public junction within rad + 3 m |
| osm-signal:81 | 1861.400000000, 113.400000000 | no eligible public junction within rad + 3 m |
| osm-signal:82 | 1862.100000000, 60.800000000 | no eligible public junction within rad + 3 m |
| osm-signal:83 | 1872.400000000, 105.600000000 | no eligible public junction within rad + 3 m |

| Crossing evidence | Source x,z | Disposition / reason |
| --- | --- | --- |
| osm-crossing:0 | -2124.000000000, -505.200000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:2 | -2086.600000000, -771.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:4 | -2032.800000000, -724.000000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:5 | -2011.900000000, -417.200000000 | ambiguous: multiple edge projections within 0.25 m of nearest distance |
| osm-crossing:28 | -1765.900000000, -882.800000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:31 | -1742.300000000, -845.800000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:35 | -1720.800000000, -802.000000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:42 | -1643.100000000, -540.900000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:44 | -1625.400000000, -863.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:46 | -1607.700000000, -558.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:47 | -1607.500000000, -643.400000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:48 | -1607.500000000, -606.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:49 | -1606.700000000, -728.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:50 | -1606.500000000, -859.800000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:51 | -1606.100000000, -774.100000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:52 | -1605.800000000, -817.900000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:56 | -1593.700000000, -584.500000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:57 | -1593.400000000, -755.500000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:58 | -1593.200000000, -798.900000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:59 | -1593.200000000, -669.600000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:60 | -1593.100000000, -540.800000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:61 | -1592.600000000, -712.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:62 | -1592.200000000, -887.100000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:63 | -1592.100000000, -842.800000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:77 | -1463.200000000, -885.300000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:208 | 75.500000000, 1844.500000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:279 | 1035.800000000, 1272.900000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:284 | 1101.800000000, 1279.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:288 | 1130.900000000, 1340.700000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:292 | 1139.700000000, 1345.400000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:294 | 1188.500000000, 1323.100000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:296 | 1199.600000000, 1318.100000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:306 | 1247.900000000, 1295.900000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:350 | 1671.200000000, -76.600000000 | unmatched: no drive edge within half-width + 3 m |
| osm-crossing:382 | 1907.400000000, 139.900000000 | ambiguous: multiple edge projections within 0.25 m of nearest distance |
| osm-crossing:388 | 2119.600000000, 468.700000000 | ambiguous: multiple edge projections within 0.25 m of nearest distance |
| osm-crossing:399 | 2189.600000000, 513.500000000 | unmatched: no drive edge within half-width + 3 m |

Mọi matched/ambiguous crossing location, directed edge/s, tọa độ và tolerance giữ đầy đủ trong `crossings`; validator đối chiếu source indices, phép chiếu và số lượng thật.

## Terminals và corridor hợp pháp

| Port | Node / position | Incident refs / reason |
| --- | --- | --- |
| `osm:240361586:ri:96:dir:0:arc:0.000000..143.427747` | 290 / [1537.2, 2.11, 459.2] | [527] / upstream graph has no other legal outgoing edge |
| `osm:240361586:ri:96:dir:1:arc:143.427747..0.000000` | 289 / [1575, 2.11, 361] | [526] / upstream graph has no other legal outgoing edge |
| `osm:242304099:ri:181:dir:1:arc:185.524707..0.000000` | 533 / [1544, 2.11, -175] | [1018] / upstream graph has no other legal outgoing edge |

| Corridor | Start / end | Outbound / inbound refs |
| --- | --- | --- |
| corridor:0 | [-1567, 2.11, -16] / [-2009, 2.11, -420] | [1548, 1982, 572, 574, 576] / [577, 575, 573, 1983, 1549] |
| corridor:1 | [1168.9, 2.11, -804.7] / [2662, 2.11, -900] | [224, 226, 254, 1620] / [1621, 255, 227, 225] |
| corridor:2 | [1514, 2.11, -437] / [2062.52562247125, 2.11, -427.348633912167] | [1103, 1101] / [1100, 1102] |

Đã kiểm adjacency, chiều và turn-lane permissions cả hai chiều; các đường có sẵn nối r<1600 tới r>1849, không thêm connector.

## Nguồn bất biến và phạm vi

Schema attachment SHA-256: `2be74096a16db82bb9eedbd57aed44666de8cf5a03903c7bce0cbd3400f04ed0`. Toàn bộ source LF hashes/raw input hashes nằm trong provenance của artifact và `input_hashes.json`; inventory raw 108 file trong `baseline_content.json`, đối chiếu bằng `scope_invariants.stdout`. Nguồn manifest SHA-256: `a97ceb4361b9a891293a3aab9e68b6ebc0d0bd1063454e3e099c10bed003ca05`. 104 tile vẫn đúng hash của manifest; không đổi cell count của J9.

Checker scope gốc của attachment là checker **E5a tạo mới**: báo create-only file đã có trên base cho generator/test/report và đòi thêm heading E5a vào KNOWLEDGE. Điều này mâu thuẫn trực tiếp giao việc **E5aF sửa file có sẵn, không thêm section**. Giữ nguyên checker/config gốc; lưu nguyên lỗi ở `scope_original*.stdout`, exit 1, không gọi đó là gate đạt. Đã chép checker **nguyên byte** ra `/work/evidence/e5aF/scope-e5af/check_scope.mjs`, chỉ thay `scope.json` bên cạnh để phản ánh đúng năm path được giao. `scope_invariants.py` bổ sung kiểm toàn prefix KNOWLEDGE nguyên byte, đúng một heading E5a, không có heading cấp hai mới, 108 file content nguyên byte, không symlink và không thay đổi nào ngoài allowlist. Hai gate E5aF này là kiểm phạm vi áp dụng cho lượt sửa; không sửa luật repo hoặc attachment.

## Nghiệm thu và lịch sử lỗi trong lượt

Baseline feature tái hiện 2 pass / 7 fail vì thiếu sidecar (`baseline_tests.*`, exit 1). Diagnostic seam ban đầu vướng phép so lv tuyệt đối giữa đoạn cầu core và đoạn cầu dài hơn của graph mở rộng; lv là giá trị theo đoạn, đã bỏ điều kiện dư đó và vẫn dùng profile y/3D để chứng minh mức cầu (`seam_draft.stderr`). Lượt test nháp đầu đạt 10/11, chỉ lỗi so arclength float tuyệt đối ~3×10⁻¹⁴ m ở endpoint tail; sửa assertion thành epsilon 1e-7 m, không nới ngưỡng hình học 0.5 m. Lượt feature tiếp theo đạt 11/11 (`feature_draft2.*`).

| Gate / evidence prefix | Lệnh chính | Exit / kết quả |
| --- | --- | --- |
| run1, run2 | `timeout 1200s node --import ./tests/net/register.mjs tools/gen_cityx_traffic.mjs --out /work/evidence/e5aF/run{1,2}/traffic.json.gz` | 0 / 0 |
| compare_runs | `cmp /work/evidence/e5aF/run1/traffic.json.gz /work/evidence/e5aF/run2/traffic.json.gz` | 0; giống byte |
| copy_artifact, compare_artifact | `cp run1/traffic.json.gz content/cityx/traffic.json.gz`; `cmp` bản trong repo với run1 | 0 / 0 |
| combined | `timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cityx_traffic_data.test.mjs tests/cityx_data.test.mjs tests/cityx_shipping.test.mjs tests/j9_cityx_content.test.mjs` | 0; **27/27**, 0 fail/skip; 11 feature + 16 hồi quy |
| release | `node /work/attach/E5a-in/release_files.mjs --root /work/repo --base "$BASE"` | 0; 1194→1194; addedSelected=[], cityxData=[], newRefusals=[] |
| requires / provides | `node /work/attach/E5a-in/check_contracts.mjs --root /work/repo --phase requires` / `--phase provides` | 0 / 0; 15/15 và 4/4 |
| scope / scope_invariants | `node /work/evidence/e5aF/scope-e5af/check_scope.mjs --root /work/repo --base "$BASE"`; `python3 /work/evidence/e5aF/scope_invariants.py` | 0 / 0; phạm vi E5aF, một section E5a |
| scope_original_final | `node /work/attach/E5a-in/check_scope.mjs --root /work/repo --base "$BASE"` | 1; stale create-only/section assumptions E5a gốc, đã giải thích ở trên |
| brand_root / brand_final | `node tools/ci_brand_grep.mjs --json` (root scan dùng `--root` snapshot 739 JS files từ base) | 1 / 1; cùng một hit kế thừa js/gfx/profile.js:4, stale=0 |
| brand_compare | `node /work/evidence/e5aF/brand_compare.mjs` | 0; runtime scan giống hệt root; brandHits trên bốn file text thay đổi và JSON inflate: 0 hit mới |
| seam_measurements | `node --import ./tests/net/register.mjs /work/evidence/e5aF/measure.mjs` | 0; 22,955 điểm/breakpoint độc lập, max 0.4126001493389944 m |

Mutation tests bác bỏ: xóa port/interval; dịch breakpoint hoặc điểm handoff >0.5 m; sai sample XYZ; xóa/đảo tail row, xóa segment hoặc sai tail count; sai signal/crossing source index hay edge index; sai schema string; NaN/Infinity trong array; sai adjacency/hash; signal không có OSM authorization; midpoint-only cell residency; xóa audit arm/probe hoặc bịa surface hit. Mỗi lý do từ validator được ghi ở `combined.stdout`. Không có ca lỗi trong dải bị chuyển sang audit ngoài dải.

## Bàn giao

E5b dùng gzip đã nghiệm thu và đọc `from/to`/handoffs theo phạm vi chứng minh mới, không suy từ key toàn cạnh rằng mọi đuôi ngoài dải cũng là nghĩa vụ legacy ≤0.5 m. Hai loại audit chưa ghép là giới hạn có thật, không phải chứng cứ arm/surface hợp lệ để mở thêm traffic. Runtime, CD12R hooks, vẽ signal/walkers và guard vẫn thuộc E5b; stop-line/zebra regeneration thuộc XB8. Lượt này chỉ sinh/kiểm dữ liệu Node, không có kết luận hình ảnh hoặc hiệu năng GPU. Payload chưa được đưa vào release công khai.

STATUS: GO
