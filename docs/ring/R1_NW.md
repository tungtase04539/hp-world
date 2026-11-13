# R1aF — Vành A Tây Bắc

Đã bàn giao index `hp.ring-a.sector/1` và bốn inventory theo APPROACH_R1 đợt 2. Hai lượt dựng độc lập deep-valid đủ 146 ô, 37.359 bản ghi; mọi tệp payload, inventory và index (trừ block determinism) khớp raw/semantic hash. Báo cáo nghiệm thu: [R1aF_REPORT.md](../R1aF_REPORT.md). [R1a_REPORT.md](../R1a_REPORT.md) giữ kết quả NO-GO lịch sử trước lượt sửa.

## Khóa và provenance

Fixture [sector_input.json](../../tests/fixtures/ring_a_nw/sector_input.json) giữ nguyên byte attachment, SHA-256 `220862ec4df4135f54e7b0fc5496593c648ef1b669bf8f0fcff8bd36561b89eb`. Quadrant có x<0,z<0, lưới 450 m giao đĩa 6.000 m: 133 khóa sourceRing A và 13 khóa sourceRing B. `sector.json.ownedKeys` liệt kê mọi khóa; `cells[key]` chứa counts/chi phí và hash từng tệp. Không đổi nhãn B tại biên.

- Base ghim: `d05b30ab25d4f1cdb481c4381459d480289bbbba`. Merge R1a từ commit `bf2b102b044fc69eab4ed22f181839d4e4f7a345`; ref fix/R1a trên Mac cũ, merge ref đó trả Already up to date.
- CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91.889.960 byte / 437.119 dòng; khớp attachment/source sidecar/R0b manifest.
- R0 sectors: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`; owned keys được tính lại từ sector R0 và so chính xác fixture.
- `sources.toolShas` ghim mọi dependency tương đối repo của driver, gồm partition/cell và các import nối tiếp. Dữ liệu không có timestamp, đường dẫn host, tên nguồn hoặc tags thô.

## Lời gọi tái dựng

Driver [ring_a_nw.mjs](../../tools/data/ring_a_nw.mjs) xuất `buildRingASector({input,out,scratch})`, `verifyInputs(...)`, `quadrantKeys(sectors)`.

```sh
node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$OUT/ring_a/nw" --scratch "$S1"
node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"
node tools/data/ring_a_nw.mjs --check "$OUT/ring_a/nw" "$S2/again"
node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --heap-check
```

Phân vùng toàn vành 1.632 ô qua `withDarwinResourceAdapter(...partitionRing)`, giữ halo 60 m và context ngoài quadrant. Đúng ba tiến trình con riêng, mỗi tiến trình có `--max-old-space-size=768`; `runCellQueue` cấp một khóa đang chạy mỗi handle và workDir riêng `cells/<key>`, `retain:true`. Khi bắt đầu, mỗi tiến trình báo V8 heap limit và từ chối vượt 768+256 MiB. Cả ba đã đo 1.006.632.960 byte dưới parent 2048 MiB. Đóng IPC và đợi tiến trình thoát khi queue kết thúc.

Shared `measureCell` chuẩn hóa kích thước trước tuple/plan: giữ tầng nguyên dương; nếu thiếu thì round(height/3.2) kẹp [1,60] với height hữu hạn, còn lại dùng tầng của layout kit theo class. Giữ height hữu hạn dương; nếu thiếu dùng eave từ layout storeys, fallback floors*3.2. Dùng grammar/variant sẵn có, không thêm quy tắc hình học hoặc hạ validator. Fixture height 10.5 / floors 3 giữ nguyên byte toàn bộ năm tệp.

`resourceEvidence:'darwin-adapter: cgroup=process RSS'` là RSS tiến trình, không phải số đo cgroup. Telemetry thời gian/bộ nhớ chỉ ở run logs; compact `hp.gfx.ring-cell/1` loại telemetry để tất định.

## Gói bàn giao

[sector.json](../../content/cityx/ring_a/nw/sector.json) có schema/quadrant/tile/playableRadius/ownedKeys/sourceRingByKey/sources/cells/inventories/budget/hostItems/determinism/status. Mỗi cell có records, sourceRecords, main/FULL gzip bytes, profiles, mix và files[] gồm path/bytes/sha256Raw/sha256Semantic. `--check` deep-valid lại cả hai cây và kiểm mọi file trước khi ghi determinism.independentRuns:2.

| Tệp | Nội dung R0 được giữ nguồn | Số lượng |
| --- | --- | --- |
| seams.json | Graph/road/alley ID, node IDs, layer, oneway, bridge, point, fromKey/toKey, toQuadrant, hai sides, ownerKey theo midpoint; giao lưới và bán kính 1600/1750/1850/6000 m | 677 crossings |
| graph.json.gz | Edge giao ô sở hữu giữ nguyên hình học/ID và endpoint nodes; bridge có layer, rendered:false | 4212 nodes, 5549 edges, 42 bridges |
| water.json.gz | Polygon giao ô sở hữu giữ outer/holes và loại wetland | 41 polygons |
| rows.proposed.json | Candidate trong ô, sourceRing, eligibility/rejection reason; candidatesOnly:true | 412 candidates |

Chỉ index và inventory được commit, tổng dưới 4 MiB. Payload ô ở `jobs-out/R1aF/ring_a/nw/cells/**`; R1e đối chiếu các hash trong index trước khi kéo hoặc tự tái dựng. Không có inventory ngoài repo vượt ngưỡng 1,5 MiB.

## Chi phí đo theo tier

Mỗi triple là calls / tris / geometryBytes. p95 lấy trên đủ 146 ô; max và sum là từng metric, các khóa cực đại ở budget.profiles[P].maxKey. Cột tỷ lệ áp dụng cho cả ring_options và RING_BUDGET.source.perCell (hai mẫu số hiện bằng nhau).

| Tier | p95 | max | sum | p95 / perCell |
| --- | --- | --- | --- | --- |
| T3 | 5 / 7268 / 2596896 | 5 / 11583 / 4131675 | 579 / 445067 / 158985585 | 1 / 0.9022967101179392 / 0.8690008265375438 |
| T2 | 5 / 7268 / 2596896 | 5 / 11583 / 4131675 | 579 / 445067 / 158985585 | 1 / 0.9022967101179392 / 0.8690008265375438 |
| T2M | 4 / 7268 / 2596896 | 5 / 11583 / 4131675 | 486 / 445067 / 158985585 | 1 / 0.9155958679768204 / 0.886696358697211 |
| T1 | 4 / 7268 / 2596896 | 5 / 11583 / 4131675 | 486 / 445067 / 158985585 | 1 / 0.9155958679768204 / 0.886696358697211 |
| T0 | 1 / 7112 / 2554044 | 1 / 11461 / 4101311 | 144 / 435405 / 156730381 | 1 / 0.9021945959660028 / 0.890803467167796 |

Budget luôn `basis:'hp.gfx.ring-options/1',claim:'none',fits:null`. Ring ledger --check exit 1 có JSON giống nguyên byte trên base ghim (stale fingerprints/evidence thiếu); phân loại base/env, không sửa ledger/budget/options và không chứng nhận fit.

HOST items mix over-cap không waiver: `-1,-14`, `-10,-10`, `-12,-8`, `-14,-2`, `-14,-3`, `-2,-14`, `-3,-14`, `-6,-13`, `-9,-11`. Giữ nguyên classification, không retype để đổi thống kê. Các trường mix đầy đủ nằm trong cells và hostItems.

## Cổng còn mở cho R1e

R1e nối bốn quadrant qua boundary/radial seams, kiểm source pins/hash và quyết định nơi xuất bản payload. RB1/owner vẫn quyết định ngân sách/bán kính; XB8b2, XD7, G0R/G15R, R1h, RING_READY và XH3 thuộc các cổng tích hợp theo APPROACH. Ground/road/water/bridge meshes của ring chưa có merged builder; bridge inventory rendered:false. Graph/rows chỉ là inventory, chưa đăng ký gameplay/traffic/bus.

Flag-off là cấu trúc: không sửa js/, mapdata, index.html, sw.js hoặc loader; không có runtime import ring_a. Các gate dữ liệu mới chỉ dùng Node. Browser headless của regression có sẵn, nếu được selector chọn, là kiểm hồi quy riêng và không phải GPU/perf claim cho dữ liệu này.
