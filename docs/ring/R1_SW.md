# R1c — vành A góc Tây Nam

Bàn giao ngoại tuyến theo APPROACH_R1 wave 2: index `hp.ring-a.sector/1`
và bốn inventory. Cell payloads giữ trong `jobs-out/R1cR/ring_a/sw/cells/`.
Thông tin chứng nhận hai lượt và lệnh/exit nằm trong `docs/R1c_REPORT.md`;
`sector.json.determinism` chỉ được đánh dấu sau khi `--check` đạt.

## Key và nguồn

146 key, 133 A và 13 B-border; x<0, z>=0, tile 450 m, playableRadius 6000 m.
Mọi số nguyên x trong khoảng đóng dưới đây tạo key `x,z`; danh sách đầy đủ
và sourceRing nằm trong index và `tests/fixtures/ring_a_sw/sector_input.json`.
Không bỏ hoặc đổi nhãn key B-border.

| z | x từ…đến (bao gồm hai đầu) | Số key |
| --- | --- | --- |
| 0 | -14…-4 | 11 |
| 1 | -14…-3 | 12 |
| 2 | -14…-2 | 13 |
| 3 | -13…-1 | 13 |
| 4 | -13…-1 | 13 |
| 5 | -13…-1 | 13 |
| 6 | -12…-1 | 12 |
| 7 | -12…-1 | 12 |
| 8 | -11…-1 | 11 |
| 9 | -10…-1 | 10 |
| 10 | -9…-1 | 9 |
| 11 | -8…-1 | 8 |
| 12 | -6…-1 | 6 |
| 13 | -3…-1 | 3 |

Base ghim `f3e82085b069b901a3d7742479955adc1f848bf2`, đã có R1aF.
CSV SHA-256 `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`.
R0 sectors SHA-256 `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
Fixture đầu vào SHA-256 `aa07d394bc5f77878848b0ec6cb6d610a0014900561236b418b9f74aaf2551bd`.
Chỉ sector/MANIFEST/OVERTURE_MANIFEST và overture/* được dùng từ attachment;
tài liệu box-era đã superseded. CSV, tên và raw tags không nằm trong commit.
`sector.sources.toolShas` ghim 106 module/data được import tương đối, gồm
đồ thị phụ thuộc dùng chung. Không sửa công cụ XB8c1/XB8b1 hoặc runtime.

## API và lệnh chính xác

`tools/data/ring_a_sw.mjs` xuất `quadrantKeys(sectors)`,
`verifyInputs({sector,sectors,sectorsSha256,csvSha256,sourceCsvSha256,ringCsvSha256})`
và `buildRingASector({input,out,scratch})`. Validator thuần từ chối key,
sourceRing và SHA drift trước partition. Input/output/scratch phải tách nhau;
output rỗng, scratch mới. Hai lượt dùng scratch riêng ngoài OUT, trong worktree
được cấp; lượt 2 bắt đầu sau khi lượt 1 kết thúc.

```sh
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_sw.mjs \
  --input "$IN" --out "$OUT/ring_a/sw" --scratch "$S1"
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_sw.mjs \
  --input "$IN" --out "$S2/again" --scratch "$S2/p"
dl 600 node tools/data/ring_a_sw.mjs --check "$OUT/ring_a/sw" "$S2/again"
```

OUT là `/Users/macstudio/hp-world-work/jobs-out/R1cR`; IN là attachment R1c-in.
`dl` là deadline wrapper ngoài Git, xác minh ancestry và cwd trước mọi signal.
Driver gọi nguyên `withDarwinResourceAdapter({scaleDir:scratch}, () =>
partitionRing({csv,ringData,scaleDir:scratch,out:scratch}))` cho toàn vòng.
`resourceEvidence:'darwin-adapter: cgroup=process RSS'` là RSS tiến trình,
không phải cgroup memory. Halo 60 m giữ nguyên ở biên quadrant.

Đúng ba Worker threads trong cùng file (`isMainThread` split), được cấp việc
qua `runCellQueue`, `resourceLimits.maxOldGenerationSizeMb:768`; main 2048 MiB.
Node trên Mac ưu tiên cờ V8 của parent hơn resourceLimits, kể cả bỏ execArgv.
Factory đặt cờ heap cho isolate mới khi khởi tạo, đợi cả ba handshake rồi
khôi phục cờ; main giữ giới hạn ban đầu. Mỗi worker phải báo old-generation
768 MiB và heap limit <=1024 MiB (gồm overhead V8), nếu không thì dừng trước
queue. `--heap-check` dùng cùng factory; regression chạy parent 2048 MiB và
đo ba heap limit 1006632960 byte, main không đổi.

Mỗi key gọi `processCell({key,rowsDir,contextDir,ringData,
workDir:out+'/cells/'+key,retain:true})`, sau đó
`validateCityxGfx(manifest,{dir,deep:true})`. Builder throw dừng queue, đóng
worker, ghi `failure.json` với key và nguyên `e.ringFailure`. Deep failure
cũng dừng. Timing/RSS ở log; compact `ring-cell.json.gz` bỏ telemetry.

## Dạng index và inventory

Index có schema/quadrant/tile/playableRadius, ownedKeys theo `stream.compare`,
sourceRingByKey, sources (CSV/sectors/input SHA và toolShas), cells, inventories,
inventoryFiles, budget, hostItems, determinism, status. Mỗi cells[key] chứa
records, sourceRecords, mainGzipBytes, fullSidecarGzipBytes, profiles, mix,
files `[{path,bytes,sha256Raw,sha256Semantic}]`. Path file tương đối với
`cells/<key>/`. Semantic hash là gunzip nếu gzip, rồi chuẩn LF.
`--check A B` từ chối cùng một thư mục (kể cả alias realpath), yêu cầu đủ
146 key duy nhất, deep-valid cả hai cây, hash file đúng index, inventory và
index giống nhau trừ determinism. Chỉ sau đó mới ghi runs:2/verified:true.

Inventory từ `readRing('tools/data/ring',logical)`; chọn feature giao owned
cells, giữ hình học/ID nguồn để R1e nối đường. Không sinh mesh hoặc gameplay.

| File | Dạng dữ liệu và phạm vi |
| --- | --- |
| seams.json | 660 crossings graph/road/alley: id, edgeId/roadId, nodeIds, layer, oneway, bridge, point, fromKey/toKey, toQuadrant, fromRegion/toRegion, ownerKey; radialRadii 1600/1750/1850/6000; 43 bridge entries rendered:false |
| graph.json.gz | 4366 nodes và 5291 edges; node IDs và w:s edge IDs giữ nguyên; gồm endpoint nodes của edges được chọn; ownedKeys trên từng edge |
| water.json.gz | 31 polygon với kind, outer, holes, area, ownedKeys; không chuyển wetland thành water (sector này không có wetland được chọn) |
| rows.proposed.json | 495 candidates thuộc owned cells; id/category/x/z/key/sourceRing/eligible/reason, candidatesOnly:true; busStops không snap bị reject; không có tên/tags |

Owner của crossing là key chứa trung điểm theo chiều dài polyline nguồn.
Inventory >1,5 MiB giữ ngoài Git với hash/bytes và committed:false; tổng index
và inventory commit <=4 MiB. Bốn inventory hiện đều dưới ngưỡng và được commit;
cell payloads không được commit. Chỉ copy index/inventory sau double-run check.

## Chi phí và HOST

Không có budget fit claim: `basis:"hp.gfx.ring-options/1", claim:"none", fits:null`.
p95 dùng `ring_budget.p95`; limits giữ nguyên từ ring_options và
`RING_BUDGET[P].source.perCell`. Hai nguồn limits bằng nhau ở base ghim.
Geometry bytes là số đo hình học, không phải VRAM; sum sector không là
resident working set. Các tỷ lệ dưới đây >1 vẫn được ghi nguyên.

| Tier | p95 calls / tris / geometryBytes | max | sum | Giới hạn mỗi ô (cả hai nguồn) | p95 / giới hạn |
| --- | --- | --- | --- | --- | --- |
| T3 | 5 / 9759 / 3505665 | 5 / 11753 / 4204315 | 603 / 584397 / 209509747 | 5 / 8055 / 2988370 | 1.000000 / 1.211546 / 1.173103 |
| T2 | 5 / 9759 / 3505665 | 5 / 11753 / 4204315 | 603 / 584397 / 209509747 | 5 / 8055 / 2988370 | 1.000000 / 1.211546 / 1.173103 |
| T2M | 4 / 9759 / 3505665 | 5 / 11753 / 4204315 | 499 / 581433 / 209082931 | 4 / 7938 / 2928732 | 1.000000 / 1.229403 / 1.196991 |
| T1 | 4 / 9759 / 3505665 | 5 / 11753 / 4204315 | 499 / 581433 / 209082931 | 4 / 7938 / 2928732 | 1.000000 / 1.229403 / 1.196991 |
| T0 | 1 / 9521 / 3426503 | 1 / 11667 / 4182931 | 146 / 572193 / 206706867 | 1 / 7883 / 2867124 | 1.000000 / 1.207789 / 1.195101 |

Max tris/geometryBytes ở ô `-1,4`; danh sách maxCell (cả ties) và overCapKeys
của từng metric/tier nằm nguyên trong index. HOST dưới đây lấy trực tiếp
`compact.mix.overCap && !compact.mix.waived`, không retype hoặc tự waive:

| HOST key | n | top.family | top.share | smallShare | waived |
| --- | --- | --- | --- | --- | --- |
| -1,13 | 404 | f10_suburban | 0.9900990099009901 | 0.009900990099009901 | false |
| -10,9 | 448 | f10_suburban | 0.9352678571428571 | 0.03571428571428571 | false |
| -12,7 | 242 | f10_suburban | 0.987603305785124 | 0.012396694214876033 | false |
| -14,0 | 402 | f10_suburban | 0.9527363184079602 | 0.029850746268656716 | false |
| -14,1 | 62 | f10_suburban | 1 | 0 | false |
| -14,2 | 138 | f10_suburban | 0.8985507246376812 | 0.036231884057971016 | false |
| -2,13 | 586 | f10_suburban | 0.9778156996587031 | 0.017064846416382253 | false |
| -8,11 | 301 | f10_suburban | 0.9667774086378738 | 0.03322259136212625 | false |
| -9,10 | 524 | f10_suburban | 0.8702290076335878 | 0.04389312977099236 | false |

`ring_budget --check` exit 1 với output giống byte trên detached base:
`base/env`, fingerprint/evidence dùng chung đã stale; không phải fit claim.
Quyết định budget/radius vẫn thuộc RB1 → chủ dự án → XB8c1G → R1e.

## Cổng còn mở cho R1e

R1e dùng index và bốn inventory, lấy payload từ jobs-out/R1cR/ring_a/sw/cells
qua bàn giao Mac rồi kiểm sha256Raw, hoặc tái sinh bằng driver này.
Cell hiện chỉ có buildings; ground/road/water surface mesh và bridge mesh
cần R1e/R1h quyết định. Bridges vẫn rendered:false. Candidates chưa phải
rows gameplay; chưa có traffic/bus registration, runtime loader hay ring flag.
R1e còn cần XB8b2, XD7 approved:true, G0R/G15R, R1h, RING_READY/XB8c1G sau RB1,
XH3 và XH3_OK. Milestone GATE_C_OK cũ không thay các cổng này.
Không mở cổng runtime; js/mapdata.js, loader, index.html và sw.js giữ nguyên.
Literal grep `ring_a` có ba dòng có sẵn trong zone keys của G0R ở base;
candidate giống nguyên byte và không có tham chiếu `content/cityx/ring_a`
hoặc đường dẫn quadrant mới. Pages chọn thêm 0 file; giao với 290
`STREET_PLAN_SOURCE_PATHS` rỗng. Chi tiết ở `fence_check.json`.
