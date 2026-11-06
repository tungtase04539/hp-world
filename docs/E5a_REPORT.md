# E5a — CITYX offline traffic sidecar

**PARTIAL. Không có sidecar được nghiệm thu hoặc commit.** Generator chặn một cổng không đạt 0,5 m; E5b chưa được dùng kết quả này.

## Base, phạm vi và checkpoint

- Run date: 2026-11-06 UTC; bắt đầu khoảng 17:48 UTC. Báo cáo checkpoint đã được tạo trước T+20; generator và oracle đầy đủ đã chạy trước T+90.
- BOX root/base phẳng: `aba2e311e43b033de42d2d3bbc75134d00aa1689`.
- Host source SHA do dispatcher cung cấp trong FACTS.md: `75053533ae7e36b926610416a8f5a6790a24c68b` (audit 07/11). Primer từ `65db57b33b75530bcdcc99b025c5d8d422e62c26`. Không giả định có các object host trong hộp.
- Đã đọc primer, APPROACH_E5 trước schema/facts, CLAUDE và KNOWLEDGE CITYX-1/CITYX-2B/J9/J9F; kiến trúc và diễn giải release của APPROACH_E5 được giữ.
- Chỉ thay đổi generator mới, test mới, báo cáo này và đúng một mục E5a ở EOF KNOWLEDGE. Không sửa js, test cũ, dữ liệu/generator đường, release rules, manifest, cell, asset hoặc runtime. Không gọi gen_cityx.generate(), tải mạng, cài phụ thuộc, chạy Chromium, push hoặc deploy.
- 15/15 REQUIRES và 4/4 PROVIDES đạt; đây là kiểm ký hiệu, không chứng nhận artifact gzip. Evidence: `requires.stdout`, `requires_final.stdout`, `provides.stdout` dưới `/work/evidence/e5a/`.

## Cổng bị chặn — phủ toàn cạnh, không chỉ đoạn trong dải

Dải đóng 1588–1849 m dùng để chọn cạnh. Một cạnh đã được chọn phải có ánh xạ liên tục cho toàn bộ chiều dài theo mọi chiều hợp pháp. Oracle dùng đúng roadDeps, deckRoads với roadTop=0.11, buildRoadGraph radius=1588/margin=60/groundLevel=2.11, junctions thật và separateCarriageways; không dùng ROADS_DT phẳng làm chuẩn.

| Thuộc tính | Giá trị |
| --- | --- |
| Cạnh lõi / định danh ổn định | core edge 140; OSM 203717132; ri 68; dir 0 |
| Khóa cổng toàn cạnh | `osm:203717132:ri:68:dir:0:arc:16.916288..468.802730` |
| Hạn chế chiều | oneway=1, chỉ dir=0; không tự tạo chiều ngược |
| L cạnh lõi | 451.8864440917969 m |
| Khoảng arclength gốc của way | 16.916288208033798 .. 468.8027303674756 m |
| Khoảng core arclength thiếu | 451.27981449248637 .. 451.8864440917969 m |
| Đầu cuối lõi (x,y,z) | (1856, 2.11, 649) |
| Gần nhất trên cùng way mở rộng | edge 178, s=51.597747802734375: (1855.668701171875, 2.11, 648.4903564453125) |
| Sai lệch 3D | **0.6078613874490706 m > 0.5 m** |
| Nối tiếp thật ở node mở rộng | refs 357 và 4492; đường nối tiếp ri=1893/OSM 1362807277 hiện có, không phải cớ để bỏ đuôi core hay đổi way của cổng |

Oracle độc lập xét min/max bán kính trên từng segment, dùng edgePoint/edgeY cho mọi đỉnh và bước ≤1 m, xác định 85 cạnh đủ điều kiện và 127 cổng toàn cạnh hợp pháp. Đầu cuối trên là chứng cứ hình học chính xác cho việc không thể đạt ngưỡng với graph hiện có. Giao cắt mới đã tách cạnh và dịch đầu cuối; không nối đường giả, không ngoại suy s>L, không thay snapping hay nới ngưỡng.

Hai lượt CLI cuối cùng đều exit 1 tại cùng khoảng thiếu và không ghi output. Bằng chứng: `strict_oracle.mjs`, `strict_oracle.json`, `strict_graphs.json.gz`, `strict_oracle_final.{command,stdout,stderr,exit}`, `run1.*`, `run2.*`.

Một prototype trước đó chỉ phủ các khoảng trong dải, cho sai lệch lớn nhất 0.28674493255654504 m. Cách hiểu đó bỏ sót đuôi cạnh đủ điều kiện và đã bị loại; không được dùng kết quả 7/7 của prototype làm nghiệm thu cuối. Prototype chỉ nằm ngoài repo tại `draft09/traffic.json.gz` và `rejected_band/`; không có `content/cityx/traffic.json.gz` trong patch.

## Phần đã triển khai và schema hp.cityx.traffic/1

| Trường | Diễn giải/cách mã hóa |
| --- | --- |
| schema | Chuỗi chính xác hp.cityx.traffic/1. |
| provenance | ODbL 1.0, OpenStreetMap contributors, tham chiếu LICENSE/OSM_SOURCE hiện có; SHA nguồn chuẩn LF, raw manifest/104 cells/license, generator và schema. Không chép tên/operator/tags kinh doanh. |
| parameters | playRadius 1588; margin 60; groundLevel 2.11; roadTop 0.11; coreRadius 1600; roadSeam 1849; bounds và tileSize 450 từ manifest; Q=1.5 đọc từ builder; signalMatchMarginM=3. |
| core | Graph cầu thật, junction/control inputs, semantic SHA riêng. Mỗi xs/zs/cum/ys có byte digest float32LE: uint32LE số phần tử rồi các giá trị IEEE754, count 0 cho null. Không có controller sống. |
| graph | Node/edge order của buildRoadGraph; adjacency refs edge*2+dir; xs/zs/cum/ys là JSON arrays phục hồi Float32Array. Giữ L/c/hw/sw/ri/lv/kind/oneway/traffic/partner/vehicleLeft và arclength way gốc. Hai id nguồn dạng số kèm :s được tách thành osmId số và osmPart=s, không mất suffix. |
| junctions | Khóa x/z/h ổn định, geometry công khai giữ nguyên. Mọi disc chạm roadSeam dùng geometry legacy; full geometry chỉ dùng ngoài disc đó. Core plans không đổi. Arm có numeric ID, origin/tangent/trim/setback/width/inbound/ph; projection phục hồi ri/dir/source arclength cho adapter. |
| signals | 88 evidence rows với source-array index/coordinate, scope và kết quả nearest eligible junction trong rad+3; tie theo stable key. buildSignalPlans dùng d/O/dir/ri và metadata way dựng bằng projection. Compound plans có OSM authorization, numeric phase/arm IDs; renderer records từ createJunctionControl/edgePoint/edgeY cùng graph. |
| crossings | Mọi source row trong bounds và ngoài 1600 m; geometry + directed edge/arclength và khoảng cách nếu ghép được; ambiguous/unmatched tường minh. Không phát sinh sơn vạch/zebra. |
| seamPorts | Cả cạnh có polyline chạm dải, theo chiều hợp pháp, khóa osmId/ri/dir/source-arc; dãy ordered extended intervals và breakpoint proofs ≤0.5 m. Fail trước khi ghi khi thiếu interval hoặc không khớp. |
| cellEdges | Phân hoạch toàn arclength ở mọi đường lưới 450 m và vòng 1600 m; floor cho tọa độ âm. owner=coreOnly/cityx/outOfBounds. Midpoint chỉ phân loại các khoảng đã cắt, không dùng midpoint cạnh để gán ô. |
| audit | Counts, unmatched evidence, true terminals, source-arm ambiguity, geometry surfaces và 3 đường hai chiều có thật. Không có timestamp, timing, RSS hay đường dẫn máy trong JSON. |

Canonical fingerprint: SHA-256 của JSON.stringify({graph,junctions,controls,parameters:{playRadius,graphMargin,groundLevel}}), đúng insertion order và array order của serializer; Float32 byte SHA tách riêng. Semantic core đo trong prototype: `40c4cad2201a089abc6f7c17832882c0826563024503e0dc14f506b2bc8fcdc2`. Source SHA riêng giúp phân biệt sửa comment/graphics với drift topology.

CLI bắt buộc --out; scratch trong repo bị từ chối. Inputs được clone trước roadnet vì MARKS có thể bị annotate. Gzip level 9, MTIME=0 và OS=255; dữ liệu chỉ được ghi sau validateCityxTraffic. Validator kiểm finite/index/typed-array semantics, hashes, toàn bộ cổng, cell coverage, nguồn OSM, projection arms, dựng lại buildSignalPlans, renderer controls và corridor directions/turn lanes. Khi thành công generateCityxTraffic({out}) trả audit/byte counts/RSS; hiện nó cố ý throw ở cổng hỏng.

## Số đo chẩn đoán (không phải artifact nghiệm thu)

| Chỉ số | Số đo |
| --- | --- |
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
| seamPorts | 129 |
| splitPorts | 21 |
| cellKeys | 217 |
| cellIntervals | 5305 |
| originalCells | 104 |
| Cổng toàn cạnh thực sự cần có | 127 (prototype 129 khoảng trong dải đã bị loại) |
| Byte prototype gzip / inflated | 1760336 / 8619581 |
| Peak RSS prototype | 833048 KiB |
| Peak RSS hai lượt strict | 765056 / 728240 KiB |
| Byte artifact nghiệm thu | Không có: strict generator không ghi output |

Hash prototype không có giá trị release: gzip `0dca9b70723e6f3974c60df5a872ab1b06ef73c55f1afd7bd13929828ca62d93`, inflated `fa769cd045188742bffb3ea760de0670836d952436c32fd57b5d547d2a979237`. Hai bản band-only đầu tiên nằm trong rejected_band; full-edge byte determinism chưa thể chứng nhận, cmp cuối exit 2 do không có output. Không tự coi hai lỗi giống nhau là bằng chứng gzip deterministic.

## Tất cả OSM signals chưa ghép

| Evidence ID | x,z | Kết quả |
| --- | --- | --- |
| osm-signal:5 | -1177, 1345.5 | no eligible public junction within rad + 3 m |
| osm-signal:6 | -1159.5, 1387.5 | no eligible public junction within rad + 3 m |
| osm-signal:7 | -1147.9, 1344.2 | no eligible public junction within rad + 3 m |
| osm-signal:8 | -1147, 1371.6 | no eligible public junction within rad + 3 m |
| osm-signal:74 | 1760.8, 1406.7 | no eligible public junction within rad + 3 m |
| osm-signal:75 | 1775.1, 1379.7 | no eligible public junction within rad + 3 m |
| osm-signal:81 | 1861.4, 113.4 | no eligible public junction within rad + 3 m |
| osm-signal:82 | 1862.1, 60.8 | no eligible public junction within rad + 3 m |
| osm-signal:83 | 1872.4, 105.6 | no eligible public junction within rad + 3 m |

14/23 source rows ghép 11 nút; 9 row trên giữ nguyên, không thêm policy hoặc suy từ class/pano. 23 junction records có plan gồm các thành viên compound chia sẻ cùng authorization; không phải 23 signal heads. 36 renderer/control approach records đo được trong prototype.

## Tất cả crossings mơ hồ/chưa ghép

| Evidence ID | x,z | Disposition | Vị trí được giữ / lý do |
| --- | --- | --- | --- |
| osm-crossing:0 | -2124, -505.2 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:2 | -2086.6, -771.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:4 | -2032.8, -724 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:5 | -2011.9, -417.2 | ambiguous | edge 288/dir 0 s=583.581299, d=4.000000m <= 10.00m; edge 288/dir 1 s=0.500000, d=4.000000m <= 10.00m; edge 1194/dir 0 s=0.000000, d=4.031129m <= 8.00m; edge 618/dir 0 s=71.840103, d=4.031129m <= 8.00m |
| osm-crossing:28 | -1765.9, -882.8 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:31 | -1742.3, -845.8 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:35 | -1720.8, -802 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:42 | -1643.1, -540.9 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:44 | -1625.4, -863.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:46 | -1607.7, -558.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:47 | -1607.5, -643.4 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:48 | -1607.5, -606.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:49 | -1606.7, -728.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:50 | -1606.5, -859.8 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:51 | -1606.1, -774.1 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:52 | -1605.8, -817.9 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:56 | -1593.7, -584.5 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:57 | -1593.4, -755.5 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:58 | -1593.2, -798.9 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:59 | -1593.2, -669.6 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:60 | -1593.1, -540.8 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:61 | -1592.6, -712.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:62 | -1592.2, -887.1 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:63 | -1592.1, -842.8 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:77 | -1463.2, -885.3 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:208 | 75.5, 1844.5 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:279 | 1035.8, 1272.9 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:284 | 1101.8, 1279.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:288 | 1130.9, 1340.7 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:292 | 1139.7, 1345.4 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:294 | 1188.5, 1323.1 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:296 | 1199.6, 1318.1 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:306 | 1247.9, 1295.9 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:350 | 1671.2, -76.6 | unmatched | no drive edge within half-width + 3 m |
| osm-crossing:382 | 1907.4, 139.9 | ambiguous | edge 1714/dir 0 s=83.622826, d=0.100000m <= 5.75m; edge 1714/dir 1 s=0.399918, d=0.100000m <= 5.75m; edge 1340/dir 0 s=0.399759, d=0.110366m <= 5.75m; edge 1340/dir 1 s=425.599997, d=0.110366m <= 5.75m |
| osm-crossing:388 | 2119.6, 468.7 | ambiguous | edge 335/dir 0 s=464.570929, d=6.888516m <= 9.50m; edge 541/dir 0 s=435.976527, d=6.969700m <= 9.50m |
| osm-crossing:399 | 2189.6, 513.5 | unmatched | no drive edge within half-width + 3 m |

139/403 source rows nằm trong phạm vi; 102 matched, 3 ambiguous, 34 unmatched. Các matched/ambiguous locations được chiếu trên cạnh có chiều hợp pháp; không tự tạo crossing khi không có chứng cứ.

## Terminals và geometry audit giữ tường minh

Hai đầu cụt thật của graph mở rộng sau có incident refs chỉ thuộc cạnh hiện tại; không có cạnh khác đi ra hợp pháp. Khóa dưới đây là khoảng của prototype đã bị loại; source way và node evidence vẫn là dữ kiện của graph thật.

| Source/port chẩn đoán | Node / x,y,z | Incident refs / lý do |
| --- | --- | --- |
| `osm:240361586:ri:96:dir:1:arc:46.356560..0.000000` | 289 / [1575, 2.11, 361] | [526]; upstream graph has no other legal outgoing edge |
| `osm:240361586:ri:96:dir:0:arc:121.358001..143.427747` | 290 / [1537.2, 2.11, 459.2] | [527]; upstream graph has no other legal outgoing edge |

Projection source arms chưa ghép (không nằm trong signal plan được bật):

| Junction | Arm | Kết quả |
| --- | --- | --- |
| `j:1270.000000,1171.000000:2.000000` | 1065 | unmatched: no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `j:-2058.723534,-489.439495:2.000000` | 3831 | unmatched: no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `j:-2003.068795,-489.904907:2.000000` | 3889 | unmatched: no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `j:-2110.297161,-517.602581:2.000000` | 3893 | unmatched: no same-class source segment within 6.75 m and tangent cosine >= 0.75 |
| `j:2560.000000,294.200000:2.000000` | 5216 | unmatched: no same-class source segment within 6.75 m and tangent cosine >= 0.75 |

Kiểm actual core road triangles + raw cell roads/roadsBand có 165/167 arm probes trong dải nằm trên bề mặt đã có; 2 probe sau giữ unmatched, không tự vẽ đường:

| Junction | Arm | x,z |
| --- | --- | --- |
| `j:1607.000000,-31.000000:2.000000` | 855 | 1617.8924785348813, -17.92902575814238 |
| `j:1270.000000,1171.000000:2.000000` | 1065 | 1266.1189138958825, 1182.6432583123526 |

Hai probe này cùng 5 source-arm rows ở trên là giới hạn chẩn đoán phải kiểm lại trước E5b; không được coi là bề mặt/arm đã chứng minh hợp lệ. Geometry legacy công khai được giữ nguyên. Các probe, hit triangle source/height và các junction extension bị chặn ở dải được giữ trong draft09.stdout/draft09/traffic.json.gz ngoài repo.

Ba corridor chẩn đoán dùng các cạnh hai chiều thật, có adjacency và turn-lane permissions; không bù cho cổng lỗi:

| Corridor | Start x,y,z | End x,y,z | Refs đi / về |
| --- | --- | --- | --- |
| corridor:0 | [-1567, 2.11, -16] | [-2009, 2.11, -420] | [1548, 1982, 572, 574, 576] / [577, 575, 573, 1983, 1549] |
| corridor:1 | [1168.9, 2.11, -804.7] | [2662, 2.11, -900] | [224, 226, 254, 1620] / [1621, 255, 227, 225] |
| corridor:2 | [1514, 2.11, -437] | [2062.52562247125, 2.11, -427.348633912167] | [1103, 1101] / [1100, 1102] |

## Hash nguồn và dữ liệu bất biến

Nguồn text chuẩn UTF-8, CRLF/CR → LF; raw manifest/cell/license được hash nguyên byte. Schema attachment SHA-256: `2be74096a16db82bb9eedbd57aed44666de8cf5a03903c7bce0cbd3400f04ed0`. Generator SHA dưới đây là source cuối, không phải source của prototype.

| Nguồn text | SHA-256 (LF) |
| --- | --- |
| js/bridges.js | `d538d7a2536079057e64eb7c0a8b863befb23023361f044a45aaf3225b23845a` |
| js/cityx_policy.js | `d2791e7f45969665e3848c6d0aa2b71ce216c58cd4e2859266055cc4bfd9b0bd` |
| js/mapdata.js | `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0` |
| js/roadgraph.js | `7c699fec58f20a3364df083ed32c5cf875e0a23e6050a07904c076b3e75b8d45` |
| js/roadmarks.js | `8c6b5cb365a61182784bd6ef88efe03b5edcafedf19c37062576a1d0de0e905d` |
| js/roadnet.js | `6e437ab730bab8504da30ff677d349ad49f5ebc20160b85771accfc81d4ec6e0` |
| js/sidewalks.js | `15e63732a29e0a20e55084015b1d5a407aefab88bdae871ec773b5e0985b97dc` |
| js/signal_corridors.js | `64e39b21c4fbdb49205b4e5f8ebf12b43f1ece416bb32095f7434568879c7d99` |
| js/signal_display.js | `10e347287be4aa6f5d904911c706040d4d6ff63a969c0a9177861b2fd38e4a1b` |
| js/signal_plan.js | `db04bbeed8883f342466c1eb91b66f17c36680b532d4f7c804ec86961679aac1` |
| js/terrain.js | `407b30bcb8e10db07556e126d966dcad260d7108292ace617e830c2dacfc5cc1` |
| js/traffic_boxes.js | `3f0e981e3fb231b3399fb7759fa68256987c4fa6d16a5679c62a6af9081a3b80` |
| js/traffic_cache.js | `3a56599234b038220d139b0a3ad19ccae5a299286c3c157f845931a98c28bcb0` |
| js/traffic_control.js | `5c62820f7faa0741327e415c8e445edd7271ecf813e9e52b4d14b0b6d4247f0e` |
| js/traffic_lanes.js | `5caa23b9417cf0860ee3120a5b7129289e8450aedd9e62bb93e7acda08951e42` |
| js/traffic_movements.js | `33e757c52668f1e905e955dd8a8b71821fa9dacb29b81a5510a3ab909fff450d` |
| js/traffic_path.js | `5470e0d099cf0e675e49301674962331efc85e51840d7e7460a09b16b51f6333` |
| js/traffic_rules.js | `ff14378bbfa3b8bb19ce2a1d0bfdfe6fd5fbdd1fc71e5e201d183d8a872aaaa5` |
| js/xsection.js | `b720b65994a2ff392bb9d8bb7aa79f8d6f45ef21182924fd14cf80c2d70d6587` |
| tools/cityx_node_loader.mjs | `82e4eb0fad8e07c722ba4fd7f7f27451fbffdc01d5af7c5f7bc45f365a22d37f` |
| tools/data/cityx_osm.mjs | `04b216989923790fe5cc14612e4a8a32016360f9e2f014f5a05f11676a859981` |
| tools/gen_cityx.mjs | `3721cb33ff1b5c2a64b9b7cd0ef5aad12cc9d146002679100f1f59633a11ad94` |
| tools/gen_cityx_traffic.mjs | `83bdf2294d287062afdd1c521cfc54ac68b06c0e275f210cba08200fac47a8e4` |

Raw input SHA-256 (104 cells + 4 metadata files), kiểm nguyên byte so baseline:

| Input | SHA-256 |
| --- | --- |
| content/cityx/-1_3.json.gz | `f7283a3e41a8b7015f69c0958afe4f5be092572b31646bd4752d330569e111e3` |
| content/cityx/-1_4.json.gz | `91e47f86a896ebb8974982b07f7f30b3269f85b2fbd9a78ade408e4114338a5d` |
| content/cityx/-1_5.json.gz | `ca6a06c7747fab815556df03490c9907200b2a396c9251a0579ddd1a23932e48` |
| content/cityx/-1_6.json.gz | `d6dee5263ade89b669f8283ce02b735f1f8cd2864594e1b142ca3ec63f1e0792` |
| content/cityx/-2_2.json.gz | `f7f4ae1e111b31ca6b0036eb3723ce3323e0e4d03a6d3a126794fea3d2d263c4` |
| content/cityx/-2_3.json.gz | `6e3c9a4b7abcffc235fa3dcf9346dbe95fd8af9d591df88c09b18181f5a8afcf` |
| content/cityx/-2_4.json.gz | `e3743e21186a294e6f32604c6a3a22302712038063a61593c3deef21bb907dcc` |
| content/cityx/-2_5.json.gz | `7fe3b8c80f666d677e7c87a7ee68a0c8fd8b62265021a70996fa73c43f6e5416` |
| content/cityx/-2_6.json.gz | `5b18ac403c1fe3afd0c0b9d307a326fbc374de787506594691ae1d73e249d044` |
| content/cityx/-3_-2.json.gz | `f50f885b0bc0d535514a813b86a21ba2b616e46f125003969f89635b22acfd11` |
| content/cityx/-3_1.json.gz | `c6d6de883e674fab187825ff6f4089c28d4c547aaa385133faeb299abb65fd7f` |
| content/cityx/-3_2.json.gz | `72aebca8fc733097b13f8f2dae57ba02a657d2121c776b7cfe118f1ec10fd5e3` |
| content/cityx/-3_3.json.gz | `1557e51b481dc28ad873cd6e41dfddc9c2a63e48dc4ec8653b595e0d80da78dd` |
| content/cityx/-3_4.json.gz | `3b720b248d156db4757464f6c7fb7b4976afe588d484274ba029c01962fa1e56` |
| content/cityx/-3_5.json.gz | `bed1295c15448489cc3ead3a65e0b4998374ee82e47f2bfb5200dc4ee729802a` |
| content/cityx/-3_6.json.gz | `bad192c4b00a6fc703e05b281f53ae0332cb64b973f8c46a73c3243d6d094a9d` |
| content/cityx/-4_-1.json.gz | `6ad4875b3d17e00a2da1dd049c6faab6883e6d27f6cfd949fdec301893b5bc51` |
| content/cityx/-4_-2.json.gz | `d62ae9dfd6f9b209b2444ab8e4ef1dfa596a81959bb20144626dd0202e2bbd4a` |
| content/cityx/-4_0.json.gz | `856f9dd13b10bdb5f9df1e473dba52b7900e0fee0960614d9645799f0567e26d` |
| content/cityx/-4_1.json.gz | `189cbca56c3a6d9fd5fbc9dcbf42b594194458d77e11aa1a15a0d7425273a9ba` |
| content/cityx/-4_2.json.gz | `5f6b4b22b2fcd9aefc3f1a519dbbc2ac87a06c189e9b9bee4d43f5a6c076b40a` |
| content/cityx/-4_3.json.gz | `0e7e8286a479363a37a0a2ae80f819ba6754706317f987fded9eea762e60d3c5` |
| content/cityx/-4_4.json.gz | `3ee6e6c4eb9a47c0dd0e5432500598ed1a9ec88e64e22ec47e9a252eb5691551` |
| content/cityx/-4_5.json.gz | `dedd6ac116f0c073cf8bb73cc30d2cb5e84525d11d19e9a38b2490399635ab6a` |
| content/cityx/-4_6.json.gz | `7724a1ae3d16bd90b16f0c0c76f5bb0d664c8e2755c4d9e77b73d492a15a2875` |
| content/cityx/-5_-1.json.gz | `51dedfa9b500f85a7282e63c5845a628473e5cee18e665c28be970b97bf80004` |
| content/cityx/-5_-2.json.gz | `aed16df70d228da822f7f2868b0901aaf77c9cf4c0b2c435e2e884f89132903c` |
| content/cityx/-5_0.json.gz | `2caa7959eeeee4bcfd421ea9487d334ff49cd6e6033808e5a1630e00abf7b7df` |
| content/cityx/-5_1.json.gz | `a127d1e2f4cb0cd62d0c3822824299ce3384459e81f589a113cc0d627477a6f3` |
| content/cityx/-5_2.json.gz | `40de1806731fbd79078ca74eeac46c84c5a9d023a4daba8e505cb2f85b580d3f` |
| content/cityx/-5_3.json.gz | `7b782120e8122c8cffa73b533541952d5433d184d30d2b3c4fd9f920a1211e2c` |
| content/cityx/-5_4.json.gz | `4b587436dffc5280727ecfc937b961ca5e993aec06e74362183473ab85ea691f` |
| content/cityx/-5_5.json.gz | `044e84d038d34c8f98421abd609ba5723875a144c6fe995fe259a08b7bfbfc12` |
| content/cityx/-5_6.json.gz | `101d3f119874c559816d44f1c62b1273c7c1e00da487bed215c68942cd2865ba` |
| content/cityx/0_3.json.gz | `89817e51af6a4109d2c0eaf4e5c664df6e0a4aa0b701f087a8e1d7fa5aa4e72e` |
| content/cityx/0_4.json.gz | `cb337a2ce2b29c9e7aa2e825069dffc73b49d724e1371afe1157b11f6f48c56a` |
| content/cityx/0_5.json.gz | `785fecfc3e1ee8b2746967bd0378448108167f4a0c88e669e681479ea09580f9` |
| content/cityx/0_6.json.gz | `41afd40f1014460f3341d70a9287833faea23827ac16128a0f353409ceb7450c` |
| content/cityx/1_2.json.gz | `7e6297729e78b53dd1d685d3fc5fe3f4e9aa0607f291554b624f11f77d5442e5` |
| content/cityx/1_3.json.gz | `0339e2a2c45cff69f13a9a5dc1f4abe4a226a05c3d1b8eb5011c3976722f95dc` |
| content/cityx/1_4.json.gz | `f214480f3c3dbd8a9664d98c8a5fe1b4fae242dbba9cdbd64737390778ea4cfe` |
| content/cityx/1_5.json.gz | `821cd94dea00b50aeb43e067e63ae2150b2df03c23fd386924224c98cdfe2aa1` |
| content/cityx/1_6.json.gz | `2d3eae4d1ce22f5125e2611fc1f47ff803063cbab40cdd95a23fbb158439ae73` |
| content/cityx/2_-2.json.gz | `950e61b7ead348282e5c9ac9a035796db069b84a83c40bd8f06cecee866fddc0` |
| content/cityx/2_1.json.gz | `f20fc4206ad6321e0dc1078a406c65afe7061fb6e89f315243b6cf91d13faad3` |
| content/cityx/2_2.json.gz | `c879bfa64bee4da63405e5de36e5beae474ad8e7495add3e6599254ff9769f3d` |
| content/cityx/2_3.json.gz | `0ac310434b73798cba255c879de9c89b2903e32f8529f045cff524bdb0226642` |
| content/cityx/2_4.json.gz | `88b55afb907df28ddc982d3ab2feecdb1c2032ce07b561fef121230039e37ab0` |
| content/cityx/2_5.json.gz | `b6d70f92809d0d607594c2dcec8cbdfebd8e54af0adb21912b4459d7ec5533ec` |
| content/cityx/2_6.json.gz | `0c790d814f96f9553d511633885ee218c5208755694513c09f0b60bf5204d52c` |
| content/cityx/3_-1.json.gz | `b7d7ec1be06f2ec1d0262f28b0be32c29c187b1da733a3b2ceb913e76e428f7e` |
| content/cityx/3_-2.json.gz | `77d3b20a4f0c52673801f3b9edc8df0f2acb7fb790d6a4ebcb5f7f1436fe1dce` |
| content/cityx/3_0.json.gz | `b253bc2c949695e8534b69332fa1b07dee65b1e7ce8b66a200d142349f32f08b` |
| content/cityx/3_1.json.gz | `4688fecc0564f77995297546e94cb01d8ea29f5135aa6798e64bff3b7d28e862` |
| content/cityx/3_2.json.gz | `4bf84d1d99e42363f5f2d7f26ce5b77506265b13629d3da3fec261bad47f5765` |
| content/cityx/3_3.json.gz | `b86705c4332847c70fee406817c9df421ca5910af2ff317d897776f1b22f0f71` |
| content/cityx/3_4.json.gz | `988fe51468aa779b54e2b1a90b438090e93ef57bc4fcfa7c3631bdaedffb1189` |
| content/cityx/3_5.json.gz | `a1cdd392ddf6e755c1c7afdd916750bbb4c503228a7cb203416f933377b091aa` |
| content/cityx/3_6.json.gz | `d94122f08a5b053ffe4b116c8324341c59a5ccee5adc67c44c41ebc1caf5fda6` |
| content/cityx/4_-1.json.gz | `ab6fc25567eb669c415b6c1a85c3037fff118d9db7fc6034e1660303b2978700` |
| content/cityx/4_-2.json.gz | `d948638e4dec2b2e2195d09e83f7461522ef20ddab6301d06c852bc417d6625f` |
| content/cityx/4_0.json.gz | `2577dc80f9b0373875de37b6f2673b6a785e84d209a8fd369cca0f84f5415684` |
| content/cityx/4_1.json.gz | `396df8aaa6d10004e9217968f381bc08521c80754ebfaa762b08bee8eaae597c` |
| content/cityx/4_2.json.gz | `a155c36bb986103698c99c7ac08c49afda536055dc7ab814ae1ac0ea3742a0db` |
| content/cityx/4_3.json.gz | `ad33d27a230b583f1c2ce15d180fd6f67702e22b535efd98df5e0384b6578661` |
| content/cityx/4_4.json.gz | `0d1c8d9e55f76c269ee816b118019e6b40701337068a39cd6b4057644e4822d1` |
| content/cityx/4_5.json.gz | `534a104eb72df17ab4404805617c3351bb5606ba6426c0890cb8dda8fced7d40` |
| content/cityx/4_6.json.gz | `8453401d60c6b5cbe5ded5b91db1f7ccb985b062f2ace310674bb54d0784489b` |
| content/cityx/5_-1.json.gz | `d108f140bdfcec3e31017d057dbdd6f700ba97450bedaebdaf2d5762bd0fd8b7` |
| content/cityx/5_-2.json.gz | `b2c222b5816319e03aa1cdad61004c28dda7d6eb4774049f0bfd2f2cd21385e2` |
| content/cityx/5_0.json.gz | `b3f514429720aa2069f8688e35f2a4a014ae0af86b24eeecd1ec0b2623be91f6` |
| content/cityx/5_1.json.gz | `2c7a1c783c0fe7ac1fece1e149c44a90f42e0223b854f54d124730fd4c59694e` |
| content/cityx/5_2.json.gz | `0d0d13d9bfeebe438770689049c06d64836ed385b1272c5ca0144f4b3f6bd986` |
| content/cityx/5_3.json.gz | `ea062639518fde843615c027ccdbd094c38873168c4096f4404ff2a6e5aaff94` |
| content/cityx/5_4.json.gz | `bce169214c2e3140d9899c945a42067825f41a98d15a0e069b8207156b9df687` |
| content/cityx/5_5.json.gz | `27da0e5e5028398dc94d528b579c7b0ea3d78efdb0aead928bdfcfd6cff91fbe` |
| content/cityx/5_6.json.gz | `c62ef8d7866d2c9877a01f9fb1562ba61382377817231bf23e70e3f680896a8e` |
| content/cityx/6_-1.json.gz | `55cfb7af71486ec866779f75f62f5510417ca28b086411dd6c95831cf89d9928` |
| content/cityx/6_-2.json.gz | `2cf7f49a61b4e46ce89c7cb713e062ae9ca7f19eea501f6bfbe03aef7e1c9cac` |
| content/cityx/6_0.json.gz | `acb568968b9022f64717eb388dc795b1e06cb115ba93eb17bde616f0c4eeebee` |
| content/cityx/6_1.json.gz | `9c526e8f91c4c5bdc1a247b505bb90532ef02ecbc33ed8ce69fb94723f749fab` |
| content/cityx/6_2.json.gz | `886fd960747b487a1a8b788961cb8b231eb1599693e9146f40c304a294ac6df1` |
| content/cityx/6_3.json.gz | `35880483985c7dae554374db76bce5b675baa904ef29b35cfa57e4d50cf22155` |
| content/cityx/6_4.json.gz | `7c50aa3520bb729f98d58d76bb834ccae295dd720caf00647581af92ba3c8f77` |
| content/cityx/6_5.json.gz | `377b1fdca5b230c55c4b46b70ed53cb7600a76864aebbd72a57883b146a160b7` |
| content/cityx/6_6.json.gz | `89f180f8d0b5bd7133aa4ef459623c932a70cb8afbe2df024b4fbb08b6517ec9` |
| content/cityx/7_-1.json.gz | `069ad8ff0e939a0104926652bd4a0abf8e5bd4e4b062382e49a675fc15e80d5e` |
| content/cityx/7_-2.json.gz | `38d93f631ed80718f92c33edaa5ac6d18d508d4dbdc07125c97540efa81df886` |
| content/cityx/7_0.json.gz | `3713895ce3aae02a7110a7e549832e5da9e58ec2d7cbed92b23da641e87ff382` |
| content/cityx/7_1.json.gz | `ee11c33c3cf4b4288b746b67a1671c9ee81c7367b1f0c4c3f872923160106636` |
| content/cityx/7_2.json.gz | `9d9a25344cf0693d32d21a1f06f4f766c32a505f593040980667550ae7491cea` |
| content/cityx/7_3.json.gz | `8f1453466dd4cd7ae8ed3cdba24be79a90848f9623ceb51c93c858805935028c` |
| content/cityx/7_4.json.gz | `a9080a85d6e1e93d750e114e82f493969a4eb7acfb8947a0ccdecc13b715f417` |
| content/cityx/7_5.json.gz | `09569d6412ffc168bb8f058ddadc058d53e87aecedd6e5bec2a5f0ba142483b3` |
| content/cityx/7_6.json.gz | `cabaaf7212863e9c1a818dcaffe1c1be7e0ac54be8530fc28900e1dc81d96369` |
| content/cityx/8_-1.json.gz | `b66bb2f7bcfca49643e7f4d24c7853e43e7504714e01da64be2eb1787a93e0d1` |
| content/cityx/8_-2.json.gz | `7805d0f6ef752a8193284b1e8ca1f8126d6f3263f2c4d0a1263b723113c03f01` |
| content/cityx/8_0.json.gz | `28918ee40475f1502481ac7a5e43f8183929841f556edb735e90f19050cc31dc` |
| content/cityx/8_1.json.gz | `e70930e0b2ba7b61d8b40b4fb83c3d4d36c42464f38b5ddf7d310badffefc86e` |
| content/cityx/8_2.json.gz | `c733ebf63bd3f1c9bf1a8790d199286849f774dbe5207743089e1af2212759e5` |
| content/cityx/8_3.json.gz | `447cfd4a9050f2ed9ec03b348301bc8c360e213e8dda60abbc69925c2811db5c` |
| content/cityx/8_4.json.gz | `d47196bdd415d653f5f644b76bf4b02bc3cb0ff1e81d152aeb64a2e0beead8cf` |
| content/cityx/8_5.json.gz | `9b6ad60d650bec8e90997c54377212f24e253c02dba9ea96149b50898e575d14` |
| content/cityx/8_6.json.gz | `b9d725229d94379736e9dcd2edf4d810cc28f2450b499aca8526ba71c8903fa3` |
| content/cityx/LICENSE.txt | `41d8c41bc7c820666c2d2e1ba9dc2ce81cd9e3427268c3f3289a4e79ef62b3fa` |
| content/cityx/OSM_SOURCE.json | `eee2d9db93285322ccba17fec1d819862c63af614ad4f2b864803d661bdf6a21` |
| content/cityx/OVERTURE_SOURCE.json | `3559589e30723932361f9cb40076be369652ec9f2238a7e682516f6a44aa9b94` |
| content/cityx/manifest.json | `a97ceb4361b9a891293a3aab9e68b6ebc0d0bd1063454e3e099c10bed003ca05` |

108/108 existing content files giữ byte-identical, không thêm entry content/cityx. Inventory SHA `79ad10870bc41f1b6390910fefbaf3d58f1d534de60664829e69fa04c34138bf`. Evidence: baseline_content.json, unchanged_content.json, input_hashes.json và baseline_tree.txt. Manifest vẫn đúng 104 tiles, không thay cách đếm của J9.

## Acceptance và bằng chứng đỏ

Test được viết và chạy trước generator/sidecar. Red command: `timeout 300s node --import ./tests/net/register.mjs --test tests/cityx_traffic_data.test.mjs`; exit 1 với AssertionError “missing feature: tools/gen_cityx_traffic.mjs and/or content/cityx/traffic.json.gz”, không phải thiếu test hay dependency. Nguồn test đỏ và hash được giữ trong red_test_source.mjs/.sha256; stdout/stderr/exit trong red.*.

| Gate / evidence prefix | Exit | Kết quả cuối |
| --- | --- | --- |
| requires, requires_final | 0 | 15/15 |
| provides | 0 | 4/4 exports/report markers |
| run1, run2 | 1, 1 | Full-edge seam failure trên cùng way/interval; không có output |
| compare_runs, compare_final | 2, 2 | Không có gzip hợp lệ để cmp |
| copy_artifact | 1 | Không có run1 để copy; không tạo file đích |
| feature_final (300s, exact acceptance 1) | 1 | 9 tests: 2 pass, 7 fail vì artifact bị chặn; 0 skip |
| combined (1200s, exact acceptance 3) | 1 | 25 tests: 18 pass, 7 fail của feature; 16 tests hiện có đều pass |
| regressions | 0 | 16/16 existing CITYX data/shipping/J9; 0 skip |
| release | 0 | 1194 → 1194 selected files; addedSelected=[], cityxData=[], newRefusals=[] |
| scope | 0 | Đúng allowlist; KNOWLEDGE append-only, một heading |
| brand_root / brand_final | 1 / 1 | Một hit kế thừa giống hệt tại js/gfx/profile.js:4; không đổi js; stale=0 |
| Changed-file brandHits | 0 | 0 hit mới trên bốn tệp thay đổi và JSON prototype đã inflate; không có JSON cuối để nghiệm thu |

Mọi lệnh có .command, .stdout, .stderr, .exit và .json trong /work/evidence/e5a. self_review.md đối chiếu acceptance 1–5, REQUIRES/PROVIDES, allowlist và các thất bại thực. Brand scan được chạy lại trên js của root phẳng, kết quả JSON trùng hoàn toàn (brand_comparison.json); lỗi kế thừa này không biện hộ cho lỗi cổng E5a.

## Bàn giao

Cần công việc có quyền sửa nguồn hình học/graph giải quyết đúng OSM 203717132/ri 68, rồi sinh lại sidecar và chạy đủ acceptance 1–5; E5a không có quyền sửa upstream nên dừng ở chứng cứ này. Không sửa E5b để lờ mismatch hoặc tự vá artifact. Kiểm lại 2 surface probes/5 arm associations còn unmatched. Giữ cờ mặc định tắt và payload ngoài release selection.

Painted stop lines/zebras cần XB8 regeneration riêng; alley nav ngoài phạm vi. E5b/runtime và các CD12R hooks chạy sau, không thuộc patch này. Không có render/world change nên Chromium/diag và kết luận hiệu năng không áp dụng.

STATUS: PARTIAL: OSM 203717132 ri=68 core arc 451.27981449248637..451.8864440917969 không đạt seam <=0.5 m (0.6078613874490706 m); không có sidecar được nghiệm thu
