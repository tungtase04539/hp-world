# R0b — dữ liệu nhà vành 10 km, ứng viên POI và ước lượng tải

Đây là gói dữ liệu offline. Không đổi runtime, v2 rows, classifier, placement, CITYX generator hay binding budget. Các số dưới đây do tools/data/ring_lib/b_report.mjs đọc từ payload và evidence; các kiểm tra được tạo bởi b_audit.mjs.

## Đầu vào và quyền sở hữu

R0-ov CSV/source khớp MANIFEST; source.sha256 khớp CSV. Release 2026-09-23.0; CITYX release 2026-09-23.0. R0a ban đầu: tests_r0a_initial.txt; đủ logical bắt buộc, report GO; mọi entry R0a được re-hash. R0a MANIFEST SHA: `5f27b4a59784dcd5ea1091c710374ede397743c6ed57483197fd1001a0259777`.

| Input | SHA-256 |
| --- | --- |
| ov_ring.csv | 32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11 |
| ov_ring.source.json | 65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9 |
| ov_cityx.csv | 83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92 |
| type_rules.json | a21c39b0675bb80c168f156ce35c06d817322aaff21bf0f49f853b3204858a29 |
| kits/index.json | 9513d562faa2d175ce5baf52329821f206adc593ab953cc372ea695f277871b5 |

Nguồn cấp phép và ghi công gốc được giữ trong source manifest của input; bản dẫn xuất giữ nguồn qua checksum, không sao chép tên thương mại từ input. Không dùng ảnh hay mạng.

| Rows read | coreOwned <=1750 m | outside sectors | Ring A | Ring B |
| --- | --- | --- | --- | --- |
| 437,119 | 25,478 | 60,390 | 150,502 | 200,749 |

Centroid >1750 và cell có trong R0a mới thuộc bundle; ring theo sector, gồm cả phần ô vượt bán kính ngoài. Mọi footprint được sở hữu giữ lại dù có cờ. Context civic/estate tính một lần trên cả hai vành; các ô 300 m sát lõi không thấy core RB.

## Cờ, typing và chất lượng nối dữ liệu

| Ring | terrainWet | osmWet | sliver | inCityx | outsideWorld | lm | terrainWet ngoài OSM water | Landuse coverage | Amenity joins |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | 3,769 | 323 | 1,580 | 50,740 | 0 | 0 | 3,578 | 9.542% | 1,515 |
| B | 2,737 | 419 | 2,315 | 0 | 89,207 | 0 | 2,497 | 37.702% | 569 |

terrainWet dùng groundHeightNoDeck<1; osmWet loại wetland và trừ holes. Chênh lệch là dữ liệu để R1/R2 chọn mô hình nước, không phải sửa terrain. Bundle không có footprint thiếu family hoặc khóa name; các ID duy nhất, thứ tự tăng đã được kiểm trên toàn bộ hai tệp (buildings_check.json và final data tests).

| Family | A | B |
| --- | --- | --- |
| civic | 1,236 | 524 |
| collective_old | 5,931 | 5,482 |
| f10_suburban | 0 | 187,159 |
| f11_estate | 61 | 0 |
| f12_roadside | 1,010 | 120 |
| highrise_new | 197 | 189 |
| market | 135 | 3 |
| port_warehouse | 487 | 745 |
| temple | 145 | 42 |
| tube | 141,300 | 6,485 |

| Rule | A | B |
| --- | --- | --- |
| cityx_mall | 1 | 0 |
| civic_guess | 0 | 1 |
| e6_large_apartment | 135 | 186 |
| e6_large_warehouse | 432 | 730 |
| e6_mid_apartment | 5,746 | 5,291 |
| e6_mid_office | 141 | 186 |
| e6_tube | 140,934 | 5,970 |
| estate_row | 61 | 0 |
| fallback | 366 | 515 |
| osm_civic | 23 | 13 |
| osm_hospital | 268 | 107 |
| osm_market | 133 | 2 |
| osm_petrol | 8 | 3 |
| osm_school | 912 | 378 |
| osm_site | 995 | 112 |
| osm_temple | 133 | 34 |
| osm_temporary | 7 | 5 |
| osm_warehouse | 55 | 15 |
| ov_apartments | 50 | 5 |
| ov_apartments_high | 3 | 2 |
| ov_civic | 8 | 4 |
| ov_hospital | 4 | 14 |
| ov_market | 1 | 1 |
| ov_office_hotel | 48 | 1 |
| ov_religious | 12 | 8 |
| ov_school | 21 | 7 |
| suburban | 0 | 187,159 |
| untagged_tall | 5 | 0 |

Hai mươi sector đông nhà nhất (tất cả footprint được sở hữu):

| Sector | Ring | Buildings | Footprint m² |
| --- | --- | --- | --- |
| 14,-15 | B | 1,084 | 65,362.07 |
| -7,-3 | A | 1,040 | 56,989.08 |
| 14,-16 | B | 1,039 | 67,221.80 |
| -1,4 | A | 1,022 | 70,964.95 |
| 0,4 | A | 994 | 66,976.94 |
| 3,-17 | B | 970 | 57,606.09 |
| 5,-19 | B | 970 | 66,136.95 |
| 6,-19 | B | 970 | 61,510.41 |
| 4,2 | A | 948 | 75,668.94 |
| 7,6 | A | 933 | 71,059.54 |
| -14,17 | B | 913 | 53,283.12 |
| -4,3 | A | 909 | 66,429.61 |
| -13,10 | B | 902 | 54,058.54 |
| 1,-11 | A | 901 | 51,133.79 |
| -2,-11 | A | 892 | 53,814.36 |
| -3,4 | A | 883 | 79,313.57 |
| 8,1 | A | 873 | 60,669.75 |
| 8,-20 | B | 872 | 50,321.06 |
| -13,14 | B | 864 | 52,846.64 |
| -6,1 | A | 860 | 73,159.74 |

Tag class/subtype → rule hits:

| Tag | Rule hits |
| --- | --- |
| (empty)/(empty) | cityx_mall: 1; civic_guess: 1; e6_large_apartment: 303; e6_large_warehouse: 1,092; e6_mid_apartment: 10,709; e6_mid_office: 327; e6_tube: 146,643; estate_row: 53; fallback: 879; osm_civic: 36; osm_hospital: 375; osm_market: 135; osm_petrol: 10; osm_school: 1,282; osm_site: 1,107; osm_temple: 167; ov_market: 2; suburban: 187,158; untagged_tall: 4 |
| (empty)/civic | ov_civic: 10 |
| (empty)/commercial | e6_large_apartment: 1; e6_large_warehouse: 2; e6_mid_apartment: 12; e6_tube: 4; fallback: 2; osm_petrol: 1; untagged_tall: 1 |
| (empty)/entertainment | e6_large_apartment: 1; e6_large_warehouse: 2 |
| (empty)/medical | ov_hospital: 1 |
| (empty)/religious | ov_religious: 17 |
| apartments/residential | ov_apartments: 55; ov_apartments_high: 5 |
| carport/outbuilding | osm_school: 1 |
| church/religious | ov_religious: 1 |
| commercial/commercial | ov_office_hotel: 8 |
| dormitory/residential | e6_large_warehouse: 1; osm_school: 5 |
| garage/residential | e6_mid_apartment: 2 |
| garages/residential | e6_large_warehouse: 1; e6_mid_apartment: 2 |
| grandstand/entertainment | osm_school: 2 |
| greenhouse/agricultural | e6_large_apartment: 1 |
| hospital/medical | ov_hospital: 17 |
| hotel/commercial | ov_office_hotel: 5 |
| house/residential | e6_large_apartment: 4; e6_large_warehouse: 8; e6_mid_apartment: 122; e6_tube: 254; estate_row: 8; suburban: 1 |
| industrial/industrial | osm_warehouse: 69 |
| kindergarten/education | ov_school: 1 |
| library/civic | ov_civic: 1 |
| office/commercial | ov_office_hotel: 36 |
| public/civic | ov_civic: 1 |
| residential/residential | e6_large_apartment: 2; e6_large_warehouse: 5; e6_mid_apartment: 2; e6_tube: 2 |
| retail/commercial | e6_mid_apartment: 3 |
| roof/outbuilding | osm_temporary: 12 |
| school/education | ov_school: 14 |
| temple/religious | ov_religious: 2 |
| terrace/residential | e6_large_apartment: 9; e6_large_warehouse: 51; e6_mid_apartment: 185 |
| train_station/transportation | e6_tube: 1 |
| university/education | ov_school: 13 |
| warehouse/commercial | osm_warehouse: 1 |

Amenity joins:

| Amenity | Count |
| --- | --- |
| clinic | 5 |
| college | 352 |
| fuel | 11 |
| hospital | 388 |
| kindergarten | 87 |
| marketplace | 136 |
| place_of_worship | 185 |
| school | 650 |
| townhall | 42 |
| university | 228 |

## Đối chiếu CITYX

Hướng bắt buộc: 80,994/80,994 dòng khớp mọi trường CSV dạng chuỗi; thiếu 0, khác 0. Release giống nhau nên đây là cổng bắt buộc. Chiều ngược có 29 dòng thêm; khoảng cách bên dưới là từ bbox WKT đến mép query gần nhất, bằng mét.

| ID extra (informational) | Edge distance m |
| --- | --- |
| 61e25a04-93ef-4298-9305-f0a936e94ee0 | 0.0208 |
| 9e463b86-a5d7-49f4-8758-d675d6711998 | 0.0221 |
| 1750bc22-1f32-4a1a-91fc-3eeca722f2f1 | 0.0416 |
| 6d271848-a11d-495f-b072-dedb5ed6f112 | 0.0442 |
| c3202037-ccb2-4c32-9180-c6797fcbe017 | 0.0520 |
| eb6c5c9a-69a2-4899-ac99-43901530980f | 0.0774 |
| 84fb46df-baf6-4458-bf1e-b7dccfbc7672 | 0.0885 |
| ab5b8574-2a0a-4120-a229-cd991d951111 | 0.1248 |
| 6c0041f7-8948-449e-afd8-8bc86a08be34 | 0.1352 |
| bc11c98e-f81e-4c78-a49c-59775f170927 | 0.1768 |
| 414eeb3a-db13-4cff-957b-dd554585b873 | 0.1872 |
| 498117dd-01d6-4d75-843a-ea0828fad371 | 0.2654 |
| e4234892-2c62-4d99-b36c-c04ab1bc9ff8 | 0.3537 |
| 35ab0f5d-42f3-418c-b1ae-c3ed5810bd6b | 0.3953 |
| c501588d-dc17-4f81-852b-481e4b6baf10 | 0.4577 |
| 8d8494d5-7fd9-4389-8018-7930d2b856bb | 0.5305 |
| 879f3588-fb6a-4974-ac67-87f70c8d9855 | 0.6762 |
| 5a9829f5-e45e-48f2-8eba-1a6e9a8f542d | 0.6866 |
| 638b2d6c-60a5-45eb-a9ea-f7fb53826a82 | 0.8842 |
| f283cbed-63d4-4394-bbab-53caff059723 | 0.9050 |
| a0d5cb4f-e802-4ead-9393-cdb537f69bf2 | 0.9466 |
| 2aae90d1-5825-418e-9b6b-6c86d4148eb8 | 1.0923 |
| 962efbdd-5298-4fda-bb8b-c8be2d908ad5 | 1.1755 |
| a0b58f12-3bb6-43ee-a8ea-b2d4e39e0ffa | 1.2171 |
| 6ac57065-79b2-4b71-9577-d2e9726071d7 | 1.2691 |
| b6ed8290-5f89-4f8c-9361-218b5db2324e | 1.4251 |
| ede1192a-a24d-4f29-b5ed-7bea9737cf0f | 1.4459 |
| 407d3faa-96ed-4b4a-998d-1e4182403e51 | 1.4772 |
| 05bfdfcb-093b-41d9-8ce3-885f0a5f12ca | 1.5500 |

XB1 runner dùng chính CSV CITYX: 53,021 record tham chiếu, 48,631 cùng Overture ID với bundle; 47,360 cùng family, 1,271 đổi family. 4,390 record tham chiếu không thuộc tập ring, gồm band/core hoặc không nối bằng cùng ID.

| XB1 rule → R0b rule | Family before → after | Count |
| --- | --- | --- |
| e6_tube → e6_tube | tube → tube | 45,047 |
| e6_mid_apartment → e6_mid_apartment | collective_old → collective_old | 1,943 |
| e6_tube → osm_school | tube → civic | 375 |
| e6_tube → osm_site | tube → f12_roadside | 230 |
| e6_tube → e6_mid_apartment | tube → collective_old | 138 |
| e6_large_warehouse → e6_large_warehouse | port_warehouse → port_warehouse | 105 |
| fallback → fallback | tube → tube | 100 |
| e6_tube → osm_hospital | tube → civic | 92 |
| e6_tube → osm_market | tube → market | 91 |
| e6_mid_apartment → osm_school | collective_old → civic | 88 |
| e6_tube → osm_temple | tube → temple | 55 |
| fallback → osm_school | tube → civic | 42 |
| e6_large_apartment → e6_large_apartment | collective_old → collective_old | 33 |
| e6_mid_apartment → osm_site | collective_old → f12_roadside | 32 |
| ov_apartments → ov_apartments | collective_old → collective_old | 29 |
| ov_office_hotel → ov_office_hotel | highrise_new → highrise_new | 27 |
| e6_mid_office → e6_mid_office | highrise_new → highrise_new | 26 |
| ov_school → ov_school | civic → civic | 20 |
| e6_mid_apartment → osm_hospital | collective_old → civic | 19 |
| e6_tube → osm_civic | tube → civic | 17 |
| e6_mid_apartment → e6_mid_office | collective_old → highrise_new | 13 |
| e6_large_warehouse → osm_site | port_warehouse → f12_roadside | 11 |
| e6_tube → estate_row | tube → f11_estate | 11 |
| e6_mid_apartment → osm_market | collective_old → market | 6 |
| e6_tube → e6_mid_office | tube → highrise_new | 6 |
| fallback → osm_site | tube → f12_roadside | 6 |
| ov_religious → ov_religious | temple → temple | 6 |
| e6_mid_apartment → osm_temple | collective_old → temple | 5 |
| e6_tube → fallback | tube → tube | 5 |
| ov_civic → ov_civic | civic → civic | 5 |
| e6_large_warehouse → osm_school | port_warehouse → civic | 4 |
| e6_mid_apartment → e6_large_apartment | collective_old → collective_old | 4 |
| untagged_tall → untagged_tall | highrise_new → highrise_new | 4 |
| e6_large_apartment → osm_school | collective_old → civic | 3 |
| e6_mid_apartment → e6_large_warehouse | collective_old → port_warehouse | 3 |
| e6_mid_apartment → osm_civic | collective_old → civic | 3 |
| e6_mid_apartment → osm_petrol | collective_old → f12_roadside | 3 |
| e6_tube → osm_petrol | tube → f12_roadside | 3 |
| e6_large_apartment → e6_large_warehouse | collective_old → port_warehouse | 2 |
| e6_large_apartment → osm_site | collective_old → f12_roadside | 2 |
| e6_large_warehouse → e6_large_apartment | port_warehouse → collective_old | 2 |
| e6_large_warehouse → osm_hospital | port_warehouse → civic | 2 |
| fallback → e6_mid_apartment | tube → collective_old | 2 |
| fallback → osm_market | tube → market | 2 |
| ov_hospital → ov_hospital | civic → civic | 2 |
| cityx_mall → cityx_mall | market → market | 1 |
| e6_large_apartment → osm_hospital | collective_old → civic | 1 |
| e6_large_warehouse → osm_civic | port_warehouse → civic | 1 |
| e6_mid_office → e6_mid_apartment | highrise_new → collective_old | 1 |
| osm_warehouse → osm_warehouse | port_warehouse → port_warehouse | 1 |
| ov_apartments_high → ov_apartments_high | highrise_new → highrise_new | 1 |
| ov_market → ov_market | market → market | 1 |

Năm chuyển family lớn nhất và ngữ cảnh quan sát được:

- e6_tube → osm_school: 375. Landuse {"(none)":369,"residential":6}; amenity {"university":75,"school":196,"kindergarten":43,"college":61}; ring {"A":375}. Amenity OSM mới bổ sung nghĩa sử dụng công trình trước ngưỡng hình học.
- e6_tube → osm_site: 230. Landuse {"construction":230}; amenity {"(none)":230}; ring {"A":230}. Landuse construction của R0a kích hoạt site; không phải tên hoặc amenity mới.
- e6_tube → e6_mid_apartment: 138. Landuse {"(none)":136,"residential":1,"industrial":1}; amenity {"(none)":138}; ring {"A":138}. Footprint CITYX đã bị clip theo đường/vỉa hè; R0b dùng footprint CSV nguyên gốc nên area/width vượt ngưỡng E6.
- e6_tube → osm_hospital: 92. Landuse {"(none)":92}; amenity {"hospital":88,"clinic":4}; ring {"A":92}. Amenity OSM mới bổ sung nghĩa sử dụng công trình trước ngưỡng hình học.
- e6_tube → osm_market: 91. Landuse {"(none)":91}; amenity {"marketplace":91}; ring {"A":91}. Amenity OSM mới bổ sung nghĩa sử dụng công trình trước ngưỡng hình học.

Finding của đối chứng: kỳ vọng chỉ khác context không hoàn toàn đúng. Trong 48,631 ID chung, 38,829 có chênh area >0.01 m² và 3,511 chênh width >0.01 m. Giữ nguyên mọi context XB1 và chỉ thay shape/footprint từ CSV làm 163 family đổi; giải thích trực tiếp 151 thay đổi family cuối. tools/gen_cityx.mjs clip theo road/sidewalk offsets trước khi lưu tile; R0b đúng hợp đồng giữ raw footprint. Không sửa classifier để ép hai tập khớp.


Runner XB1 exit và hard findings riêng: ["cityx:cellOver85"]. Chúng là thông tin của bộ kit hiện tại, không làm thay đổi classifier hoặc điều kiện sở hữu R0b.

## Ứng viên, chưa phải v2 rows

| Ring | Markets | Fronts | Bus stops | Destinations |
| --- | --- | --- | --- | --- |
| A | 20 | 1,371 | 221 | 93 |
| B | 5 | 584 | 254 | 49 |

| Fronts/sector | Sectors A | Sectors B | Total |
| --- | --- | --- | --- |
| 0 | 239 | 851 | 1,090 |
| 1 | 41 | 90 | 131 |
| 2 | 28 | 68 | 96 |
| 3 | 34 | 41 | 75 |
| 4 | 42 | 33 | 75 |
| 5 | 30 | 9 | 39 |
| 6 | 34 | 1 | 35 |
| 7 | 22 | 4 | 26 |
| 8 | 62 | 3 | 65 |

| Bus source | A | B |
| --- | --- | --- |
| osm | 181 | 142 |
| gap | 40 | 112 |

Có 7,976 mặt tiền đủ tiêu chí trước greedy; so sánh quy mô lõi hiện hành là 8×15. 102 điểm dừng không snap được vào piece p/s/t trong 40 m. Gap phase khởi động lại ở mỗi graph section, nên không bao phủ các chuỗi cạnh ngắn. Market area là union chính xác của outer polygons/footprints sẵn có, không suy diện tích từ node.

Motor component lớn nhất: 98.100%, khớp R0a 98.100%, 15,182 node, 1,610,568.0/1,641,757.1 m; 144 components. Nguồn Dijkstra là node 1851098020, cách gốc 39.97 m. 3 đích không tới được theo chiều đường. Route loại khoảng nối từ điểm đến tới node; near chỉ lấy place R0a trong 2 km.

| Destination kind | A | B |
| --- | --- | --- |
| airport | 1 | 2 |
| bus_station | 7 | 2 |
| hospital | 23 | 6 |
| industrial | 26 | 29 |
| market | 7 | 0 |
| pier | 22 | 7 |
| port | 0 | 2 |
| university | 7 | 1 |

## Ước lượng ngân sách

Estimate from the current CITYX look. XB2 kits and XB8 LOD change the per-building cost; XB8c re-measures with real kit cells and owns the binding row in js/gfx/budget.js.

Calibrate 74 ô có toàn bộ hình vuông ở r≥1850. NNLS dùng buildings, footprintArea, motorLength, alleyLength và intercept; cùng định nghĩa feature cho fit và prediction. Land area dùng raster union 5 m trong annulus; không đưa vào hồi quy. Các feature và residual LOO từng ô nằm trong budget_estimate. Download cùng một payload qua các tier; triangles/bytes cư trú khác nhau theo tier.

| Model | Coefficients [buildings, area, motor, alley, intercept] | R² | LOO median % | LOO p90 % |
| --- | --- | --- | --- | --- |
| T0 triangles | 22.641461; 0.070107; 3.435488; 0.557425; 7,390.111081 | 0.68745 | 9.865 | 31.544 |
| T0 bytes | 2,011.618225; 1.790489; 184.273030; 43.548527; 405,787.149316 | 0.77753 | 7.892 | 24.700 |
| T1 triangles | 24.242549; 0.135870; 6.216616; 0.000000; 10,592.691523 | 0.56661 | 12.494 | 38.352 |
| T1 bytes | 2,010.618870; 1.822465; 185.700428; 42.603396; 414,725.391820 | 0.77503 | 7.946 | 24.933 |
| T2 triangles | 19.462091; 0.251551; 10.538558; 0.000000; 15,794.154225 | 0.51416 | 14.233 | 45.300 |
| T2 bytes | 2,008.033562; 1.915637; 188.932137; 42.085933; 420,025.669627 | 0.77207 | 8.152 | 24.929 |
| T3 triangles | 15.702154; 0.369650; 14.552566; 0.000000; 20,506.217990 | 0.50429 | 15.286 | 42.935 |
| T3 bytes | 2,005.951113; 1.984550; 191.684928; 41.326682; 427,798.887009 | 0.76955 | 8.150 | 25.125 |
| download | 593.110471; 0.580183; 53.419300; 18.045602; 93,108.730719 | 0.83489 | 7.209 | 18.955 |

| Ring | Cells | Download MiB | Files above Pages cap |
| --- | --- | --- | --- |
| A | 532 | 176.968 | 0 |
| B | 1,100 | 275.162 | 0 |

Pages file cap đọc từ build tool/config: 26,214,400 byte. Tổng tăng asset download ước tính 452.130 MiB; nếu theo dõi các asset tương lai trong git, tăng blob trước Git packing cùng lượng đó. R0b không commit ring assets.

| Tier | A triangle cap | A byte cap | B triangle cap | B byte cap | Resident cells / triangles / bytes |
| --- | --- | --- | --- | --- | --- |
| 0 | 44,231 | 3,214,356 | 20,000.00 | 1,895,517 | 4 / 80,000 / 16,777,216 |
| 1 | 73,641 | 3,238,292 | 23,333.33 | 1,906,589 | 6 / 140,000 / 25,165,824 |
| 2 | 104,145 | 3,260,116 | 25,000.00 | 1,922,141 | 12 / 300,000 / 50,331,648 |
| 3 | 134,339 | 3,279,380 | 25,000.00 | 1,936,541 | 20 / 500,000 / 83,886,080 |

A=max CITYX cost; B=min(CITYX p50, resident budget/cells). T0 adjacent cap lấy từ budget(0).triangles. Tỷ số thinning = cap/p95; hệ số giữ thực tế = min(1, tỷ số); đây không phải mô phỏng kit LOD.

| Ring/Tier | Over triangles count/share | Over bytes count/share | Keep factor triangles/bytes | Heaviest resident triangles/limit | Heaviest resident bytes/limit |
| --- | --- | --- | --- | --- | --- |
| A/T0 | 0 / 0.000% | 0 / 0.000% | 100.000% / 100.000% | 156,780 / 80,000 | 10,206,700 / 16,777,216 |
| A/T1 | 0 / 0.000% | 0 / 0.000% | 100.000% / 100.000% | 313,564 / 140,000 | 15,109,639 / 25,165,824 |
| A/T2 | 0 / 0.000% | 0 / 0.000% | 100.000% / 100.000% | 836,159 / 300,000 | 28,042,928 / 50,331,648 |
| A/T3 | 0 / 0.000% | 0 / 0.000% | 100.000% / 100.000% | 1,724,977 / 500,000 | 44,706,966 / 83,886,080 |
| B/T0 | 290 / 26.364% | 76 / 6.909% | 65.572% / 92.925% | 139,424 / 80,000 | 9,289,537 / 16,777,216 |
| B/T1 | 397 / 36.091% | 76 / 6.909% | 55.659% / 93.030% | 288,549 / 140,000 | 13,357,924 / 25,165,824 |
| B/T2 | 619 / 56.273% | 76 / 6.909% | 42.592% / 93.303% | 703,795 / 300,000 | 22,536,912 / 50,331,648 |
| B/T3 | 777 / 70.636% | 76 / 6.909% | 32.938% / 93.267% | 1,382,680 / 500,000 | 33,780,193 / 83,886,080 |

Worst 10 theo từng trần (sector: giá trị):

| Ring/Tier | Triangles | Bytes |
| --- | --- | --- |
| A/T0 |  |  |
| A/T1 |  |  |
| A/T2 |  |  |
| A/T3 |  |  |
| B/T0 | 5,-19: 42,059; 6,-19: 40,150; -11,-16: 40,040; -13,10: 39,128; 14,-15: 38,064; 14,-16: 37,252; -13,-9: 37,075; -14,17: 36,763; -18,-13: 36,237; 3,-18: 36,149 | 5,-19: 2,911,312; 6,-19: 2,831,937; 14,-15: 2,820,008; 14,-16: 2,741,406; -13,10: 2,721,355; -11,-16: 2,676,095; -14,17: 2,628,372; 8,-20: 2,573,804; -13,14: 2,520,650; 3,-18: 2,519,984 |
| B/T1 | -11,-16: 57,097; 5,-19: 56,676; -23,-1: 53,100; -22,-6: 52,740; -18,-13: 52,675; -13,-9: 52,551; 6,-19: 52,391; -13,10: 52,042; -9,-16: 51,769; -19,-13: 51,282 | 5,-19: 2,923,377; 6,-19: 2,842,329; 14,-15: 2,826,417; 14,-16: 2,748,346; -13,10: 2,732,321; -11,-16: 2,690,631; -14,17: 2,637,518; 8,-20: 2,582,095; -13,14: 2,529,783; 3,-18: 2,529,363 |
| B/T2 | -11,-16: 78,861; -22,-6: 77,781; -23,-1: 76,833; -9,-16: 76,370; 5,-19: 74,760; -18,-13: 74,646; -23,-4: 74,637; -19,-13: 73,518; -19,-7: 72,644; -13,-9: 72,110 | 5,-19: 2,938,995; 6,-19: 2,855,173; 14,-15: 2,833,091; 14,-16: 2,755,529; -13,10: 2,746,193; -11,-16: 2,709,436; -14,17: 2,647,893; 8,-20: 2,591,826; 3,-18: 2,540,997; -13,14: 2,540,115 |
| B/T3 | -22,-6: 101,570; -11,-16: 100,043; -9,-16: 100,007; -23,-1: 99,479; -23,-4: 97,968; -18,-13: 95,797; -19,-13: 94,772; -19,-7: 94,351; 4,14: 93,387; 5,-19: 92,785 | 5,-19: 2,954,555; 6,-19: 2,868,201; 14,-15: 2,840,286; 14,-16: 2,763,279; -13,10: 2,760,199; -11,-16: 2,728,260; -14,17: 2,658,798; 8,-20: 2,601,944; 3,-18: 2,552,785; -13,14: 2,550,985 |

| T0 adjacent set | Pairs over cap |
| --- | --- |
| A | 1 |
| B | 1 |
| A/B seam | 0 |

Toàn bộ cặp vượt trần và sector của neighbourhood nặng nhất nằm trong budget_estimate.proposal; combinedResident kiểm thêm hàng xóm qua seam. Adjacent gồm cạnh hoặc góc chung, kiểm bảo thủ hơn chỉ cạnh. Fit còn sai số lớn ở p90; đây là trần đề xuất để XB8c đo lại, không phải cam kết bộ nhớ hay hiệu năng.

<!-- R0b budget totals -->
Bổ sung tổng prediction theo TIER (đọc budget_estimate bằng final_report_extra.py trong evidence). Đây là tổng chi phí của mọi sector, không phải lượng cư trú đồng thời:

| Ring | TIER | Tổng triangles | Tổng bytes / MiB |
| --- | --- | --- | --- |
| A | 0 | 10,378,137.14 | 661,405,071.30 / 630.765 |
| A | 1 | 14,147,188.88 | 666,374,510.29 / 635.504 |
| A | 2 | 19,988,976.43 | 671,292,587.41 / 640.194 |
| A | 3 | 25,598,461.69 | 676,818,043.47 / 645.464 |
| B | 0 | 17,041,836.72 | 1,059,594,645.23 / 1,010.508 |
| B | 1 | 23,672,506.55 | 1,069,986,843.63 / 1,020.419 |
| B | 2 | 33,887,595.11 | 1,078,977,660.04 / 1,028.993 |
| B | 3 | 43,562,128.92 | 1,089,749,316.54 / 1,039.266 |

Phạm vi kích thước: growth.r0bDataBytes trong budget_estimate là subtotal buildings_summary + poi_candidates tại thời điểm fit (1,557,066 byte). Tổng 4 entry dữ liệu R0b trong MANIFEST là 2,472,411 byte; tổng additions gồm cả tools/tests/docs được kiểm riêng trong acceptance.json.

<!-- /R0b budget totals -->

## Tái lập, thời gian, bộ nhớ và kích thước

| Output | contentSha (decompressed, LF) | Equal |
| --- | --- | --- |
| budget_estimate.json | 02df59c64d9e56455f6bb4b804db51b0c7e34532c38bbba79dd615f0469b5c80 | true |
| bundle/buildings_A.json.gz | 7eff4c49fc28bbd166d88008764d442d8eee4c1e9025f8ca96925169bc0617b8 | true |
| bundle/buildings_B.json.gz | 3f23e825cbbf0bdcc07d802d31291075f965d1498932263c96851744f67f22ac | true |
| buildings_summary.json | 3f30250ccc2815c96e427ea4ae1bb695dc53d14f2f2f1d73475d903394314f61 | true |
| poi_candidates.json | 81ebfa7971152cf8c29ef8057cac24aa0195bf3ff6d3dc0959845bfea35b19e3 | true |
| sector_stats.json.gz | fc92c346ed9c74d08df543a6707e6bda9d06b09d1c7c498cb38c481da48f0c1c | true |

MANIFEST cũng khớp: true; SHA 5b8d6b9760531e33fc32401dd88ff1dd1ae0f8db59f40b192861f8f6c12026b6.

| Step | Seconds | Peak RSS MiB |
| --- | --- | --- |
| buildings-A | 73.596 | 817.79 |
| buildings-B | 133.521 | 903.47 |
| budget | 2.400 | 129.12 |
| attach-crosscheck | 11.173 | 1,146.24 |
| context-both-rings | 49.286 | 1,057.72 |
| merge-manifest | 0.246 | 200.36 |
| poi | 8.116 | 333.14 |
| summary | 0.038 | 108.72 |
| metrics-xb1-cityx.json | 56.258 | 1,300.56 |
| assign-A | 113.678 | 1,847.98 |
| assign-B | 179.290 | 2,060.09 |

Đây là thời gian công cụ CPU trong hộp, không phải FPS hoặc hiệu năng game. Chỉ một process nặng chạy mỗi lúc; suite nền kết thúc trước các pass nhà. Lượt XB1 đầu dùng để đối chiếu, lượt có preload metrics ghi runtime/RSS mà không sửa tool tham chiếu.

Optional assign/gate A: 150,502 records; G1=0, G2=0; forced 0/150,502 (0.000%); prepare/assign/gate 50.00/36.34/26.57 s.
Optional assign/gate B: 200,749 records; G1=0, G2=0; forced 0/200,749 (0.000%); prepare/assign/gate 56.32/74.33/47.84 s.

Committed additions 2,635,097 byte / 4,194,304 byte; bundle 43,572,857 byte / 120 MB; evidence 46,467,700 byte / 200 MB. JSON >1 MiB dùng gzip; không cần split theo ring cho committed logicals.

## Kiểm thử và bất biến

Commit 1 thực sự chạy bốn tệp R0b, lỗi module thiếu (tests_commit1.txt):

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/data/ring_budget.mjs' imported from /work/repo/tests/ring_prep_budget.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/data/ring_buildings.mjs' imported from /work/repo/tests/ring_prep_buildings.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/data/ring_buildings.mjs' imported from /work/repo/tests/ring_prep_final_data.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/data/ring_poi.mjs' imported from /work/repo/tests/ring_prep_poi.test.mjs
```

Focused final: {"default":{"tests":21,"suites":0,"pass":20,"fail":0,"cancelled":0,"skipped":1,"todo":0,"duration_ms":2400.32913},"full":{"tests":50,"suites":0,"pass":49,"fail":0,"cancelled":0,"skipped":1,"todo":0,"duration_ms":43857.312616}}.

| Suite | Tests | Pass | Fail | Skip | Cancelled |
| --- | --- | --- | --- | --- | --- |
| base | 1850 | 1808 | 12 | 30 | 0 |
| final | 1871 | 1828 | 12 | 31 | 0 |

Lỗi mới theo tên: 0; lỗi kế thừa: 12.

- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- resize uses premultiplied alpha and dilation does not grow cutout coverage
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- tests/a12_n2_split.test.mjs
- tests/a13_2d.test.mjs
- tests/a16a_facade.test.mjs
- tests/a4_cde_art.test.mjs
- tests/gfx_capture_gate.test.mjs
- tests/ld_queue_frontage.test.mjs
- tests/ld_queue_server.test.mjs
- tests/ui3_brand.test.mjs

Allowed paths, append-only docs/KNOWLEDGE, parsed R0a MANIFEST và các đường runtime: đạt. Base worktree sạch: true; runtime ring imports 0; brand hits trong 23 tệp thay đổi: 0. js/mapdata.js SHA d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0. Waterbfs base/final giống nhau: true; 5/5 theo log. ci_brand_grep output giống base: true; kết quả nền được giữ nguyên, không sửa denylist.

tools/diag.mjs và tools/tour.mjs không bắt buộc và không chạy: không đổi runtime, hộp node-only không có Chromium/GPU. Thiếu dependencies/ảnh fixture/Git ancestry được phản ánh bằng lỗi/skip nền, không coi là test pass.

Các lệnh acceptance:

```sh
git diff --name-only noibo...HEAD
git diff --quiet noibo -- js server content assets lib tools/gfx tools/gen_cityx.mjs tools/process_osm.mjs
git -C /work/base status --porcelain
git grep -n "data/ring" -- js server content
R0_OV=/work/attach/R0-ov R0_J9F=/work/attach/J9F-in R0B_BUNDLE=/work/evidence/r0/bundle node --test tests/ring_prep_*.test.mjs
node tools/data/ring_build_final.mjs --attach /work/attach/R0-ov --j9f /work/attach/J9F-in --ring tools/data/ring --out tools/data/ring --bundle /work/evidence/r0/bundle
node tools/data/ring_build_final.mjs --attach /work/attach/R0-ov --j9f /work/attach/J9F-in --ring tools/data/ring --out /work/tmp/r0b-again/ring --bundle /work/tmp/r0b-again/bundle
node tools/data/ring_lib/b_audit.mjs --mode determinism
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs
node tools/data/ring_lib/b_audit.mjs --mode acceptance
```

Bằng chứng: attach_check.json; tests_r0a_initial.txt; tests_commit1.txt; tests_base.txt/tests_final.txt; tests_full_ring.txt; buildings_check.json; cityx_comparison.json và xb1-cityx/; build/ và build-again/; determinism.json; acceptance.json; water_*.txt; brand_*.txt. Các bundle chỉ nằm ngoài git.

## Bàn giao và tự phản biện

| Consumer | Reads | Use |
| --- | --- | --- |
| XB8c | buildings_summary; budget_estimate; external buildings_A/B bundle | Counts, typing, proposed caps, real kit/LOD re-measurement and binding budget row |
| XD7 | sector_stats.json.gz | Per-sector source table for district mix; no placement authored here |
| R1/R2 | R0a roads/graph/water/terrain; poi_candidates; sector_stats; external bundle | Ring generation and v2 lots, review flags and complete-square fringes |
| G8 / D7 | poi_candidates.markets/fronts | Market/front lots and cart-hotspot source candidates |
| G15 / D7 | poi_candidates.busStops/destinations | Stop/position/long-haul planning; review unsnapped and unreachable rows |
| H5 | sector_stats, buildings_summary and external bundle | Coverage/outsideWorld and horizon handover; no runtime horizon change |

Không có fingerprints; 99.725% footprint không có class/subtype. Suburban/estate/civic suy theo hình học và ngữ cảnh, dễ sai đối với nhà xưởng nhỏ, nhà trong sân và khu xây mới. Landuse phủ 9.542% A / 37.702% B; ngoài phủ không tự đoán residential. Amenity polygon có thể gán chức năng campus cho nhà phụ. rowContexts dùng cả streetKey và along của piece nên cùng tên phố không chứng minh một dãy quy hoạch. Các ô ngoài WORLD và nước không khớp cần R1/R2 kiểm trực quan trên host.

Phạm vi MULTIPOLYGON cố ý theo first-ring của XB1, không phải toàn bộ diện tích mọi thành phần. StallsEstimate không chứng minh số quầy thực; cluster 80 m có thể gộp các nguồn gần nhau. Bus gap sampling không nối phase qua junction; snap và shortest path không chứng minh hoạt động vận tải thực. Hồi quy dựa trên look CITYX hiện tại và extrapolate ra vùng thưa, không có bảo đảm LOD/kit tương lai.

Claude copies `/work/evidence/r0/bundle/` to `C:/Users/Admin/hp-world-work/ring-data/R0/` (out of git) for XB8c/R1/R2.

STATUS: GO
