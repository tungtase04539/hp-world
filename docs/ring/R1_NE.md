# R1b — vành A, góc Đông Bắc

Trạng thái: NO-GO cho dữ liệu. Driver dừng ở deep validation của đường XB8c1 đã gộp; chưa có index/inventory nào đủ điều kiện commit. Hợp đồng đích vẫn là `hp.ring-a.sector/1`. Xem `docs/R1b_REPORT.md` và bằng chứng `base-proof.json` trong jobs-out/R1b.

## Khóa và nguồn

146 khóa NE, x ≥ 0, z < 0, cạnh ô 450 m, khoảng cách nhỏ nhất chính xác từ hình vuông đóng tới gốc ≤ 6000 m. R0 đã loại các ô hoàn toàn trong lõi. Giữ 133 khóa A và 13 khóa biên B nguyên tử; không đổi sourceRing để khớp nhãn vành A. Danh sách đầy đủ là fixture `tests/fixtures/ring_a_ne/sector_input.json`, sao nguyên byte từ attachment.

| z | x, gồm hai đầu | Số khóa | Nguồn B |
|---:|---:|---:|---:|
| -14 | 0…2 | 3 | 3 |
| -13 | 0…5 | 6 | 1 |
| -12 | 0…7 | 8 | 1 |
| -11 | 0…8 | 9 | 1 |
| -10 | 0…9 | 10 | 1 |
| -9 | 0…10 | 11 | 1 |
| -8 | 0…11 | 12 | 1 |
| -7 | 0…11 | 12 | 0 |
| -6 | 0…12 | 13 | 1 |
| -5 | 0…12 | 13 | 0 |
| -4 | 0…12 | 13 | 0 |
| -3 | 1…13 | 13 | 1 |
| -2 | 2…13 | 12 | 1 |
| -1 | 3…13 | 11 | 1 |

Base ghim: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. SHA256 sectors R0: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`. SHA256 CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`. SHA256 attachment sector: `ee4b46370e9c1019a093e7158971174a89c33d450155a7acadc42b4732c0fa1c`. Attachment ghi snapshot cũ `2440c54a82c66f7059d8624fe6a51b05bc7630c5`; SHA sectors vẫn khớp base ghim. Chỉ sector.json, MANIFEST.json, OVERTURE_MANIFEST.json và overture/* được dùng.

## Cách gọi và luồng cố định

`export async function buildRingASector({input,out,scratch})`, `verifyInputs({...})`, `quadrantKeys(sectors)` ở `tools/data/ring_a_ne.mjs`. Hàm verifyInputs là gate thuần: schema, tile/radius, ba pin CSV, SHA sectors, tập khóa chính xác không trùng, sourceRing theo R0.

`node --max-old-space-size=2048 tools/data/ring_a_ne.mjs --input "$IN" --out "$OUT/ring_a/ne" --scratch "$S1"`

`node --max-old-space-size=2048 tools/data/ring_a_ne.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"`

`node tools/data/ring_a_ne.mjs --check "$OUT/ring_a/ne" "$S2/again"`

Mỗi lệnh đi qua deadline.mjs trong evidence. Hai lượt độc lập chạy tuần tự. Driver gọi `withDarwinResourceAdapter({scaleDir:scratch}, () => partitionRing({csv,ringData,scaleDir:scratch,out:scratch}))` trên toàn vành. Nhãn số đo Darwin là `darwin-adapter: cgroup=process RSS`. Ba Worker của chính driver, maxOldGenerationSizeMb:768, đi qua runCellQueue; mỗi khóa gọi `processCell({key,rowsDir,contextDir,ringData,workDir:out+'/cells/'+key,retain:true})`, halo 60 m giữ nguyên. Sau đó `validateCityxGfx(manifest,{dir,deep:true})`. Lỗi dừng hàng đợi, ghi khóa cùng ringFailure gốc hoặc null; lỗi deep có errorTally riêng. Không sửa builder, không điền chiều cao, không bỏ khóa.

Khi thành công, compact hp.gfx.ring-cell/1 được lưu ring-cell.json.gz sau khi bỏ bốn số đo phụ thuộc lần chạy (ms, heapBytes, rssBytes, peakRSSKiB); số đo còn trong log. File descriptor ghi byte, SHA256 raw và SHA256 gunzip + LF. --check kiểm cả 292 ô, đối chiếu toàn bộ file và inventory, index trừ determinism; chỉ khi tất cả khớp mới ghi determinism.verified:true.

## Hình dạng index và inventory dự kiến

sector.json: schema, quadrant, tile, playableRadius, ownedKeys đã sort bằng stream.compare, sourceRingByKey, sources{csvSha256,sectorsSha256,inputShas,ringShas,toolShas}, cells{key:{records,sourceRecords,mainGzipBytes,fullSidecarGzipBytes,files[{path,bytes,sha256Raw,sha256Semantic}],profiles,mix}}, inventories{path:sha256Raw}, inventoryLocations, budget, hostItems, determinism, status. toolShas ghim closure import tương đối của các module dùng chung. Payload từng ô nằm ngoài Git tại jobs-out/R1b/ring_a/ne/cells; các file còn lại ≤4 MiB. Inventory >1.5 MiB giữ ngoài Git và được đánh dấu committed:false.

Inventory đọc qua readRing, giữ ID/hình học R0 và bỏ trường tên/tags:

- seams.json: ports từ graph edge hoặc road/alley piece qua biên khóa sở hữu; pairKeys chuẩn hóa, fromKey/toKey, fromQuadrant/toQuadrant, điểm giao, ownerKey ở giữa chiều dài polyline, source/edgeId/wayId/nodeIds, layer/oneway/bridge; các port tròn ở 1600, 1750, 1850, 6000 m có radius. Port tròn có thể nằm trong cùng ô ở hai phía bán kính.
- graph.json.gz: toàn bộ edge giao hình vuông đóng sở hữu, kèm các node endpoint dù endpoint nằm ngoài ô. ID không đổi.
- water.json.gz: polygon giao ô, giữ holes và kind wetland; cầu lấy theo sectors R0, layer giữ nguyên và rendered:false. Chưa dựng mesh nước/cầu.
- rows.proposed.json: các nhóm markets/fronts/busStops/destinations có tâm trong ô sở hữu, category/key/sourceRing/eligible/reason; candidatesOnly:true, không đăng ký gameplay hoặc thứ tự tuyến.

## Chi phí theo tier

Chưa có tổng hợp sector hợp lệ vì 0/146 ô vượt qua deep validation. Không suy p95/max/sum từ ba payload lỗi. Driver chỉ tổng hợp sau khi tất cả khóa thành công, dùng p95 của ring_budget.mjs cho calls/tris/geometryBytes; lưu p95, max + maxKeys, sum, hai reference perCell và các ratio so với ring_options.json và RING_BUDGET[P].source.perCell. Budget luôn claim:"none", fits:null.

| Tier | p95/max/sum calls | p95/max/sum tris | p95/max/sum geometryBytes |
|---|---|---|---|
| T3 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ |
| T2 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ |
| T2M | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ |
| T1 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ |
| T0 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ |

hostItems lấy nguyên compact mix có overCap && !waived, không viết lại chính sách hay số liệu. Hiện chưa có danh sách sector hoàn chỉnh.

## Cổng còn mở cho R1e

Upstream XB8c1/XB8b1 phải giải quyết height/floors null của đường processCell trước, rồi chạy lại đủ 146 khóa hai lần và commit index/inventories đã kiểm. Không được dùng ba payload chẩn đoán hiện có làm dữ liệu bàn giao. R1e nhận index cùng SHA payload qua attachment hoặc tái sinh bằng driver; quyết định radius/budget thuộc RB1 → owner → XB8c1G.

Còn XB8b2, XD7 approved:true, G0R/G15R, R1h, RING_READY, XH3 + XH3_OK; đường/đất/nước/cầu chưa có mesh vành trong builder dùng ở đây. Runtime, loader, flag, traffic, gameplay rows và Pages không đổi. Việc này không có GPU/browser gate riêng.
