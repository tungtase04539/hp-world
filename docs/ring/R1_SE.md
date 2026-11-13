# R1dR — Vành A, góc Đông Nam

Đã sinh đủ **146 ô / 53,210 record**, deep-valid qua hai lượt độc lập, raw/semantic SHA và inventories bằng nhau. Index `hp.ring-a.sector/1` cùng bốn inventory là dữ liệu tạm cho R1e; payload ô giữ ngoài Git. `budget.claim:"none"`, `fits:null`.

## Phạm vi và nguồn

APPROACH_R1 đợt 2 ràng buộc wire `hp.gfx.cityx/1`, compact `hp.gfx.ring-cell/1` và index `hp.ring-a.sector/1`. Base cố định `f3e82085b069b901a3d7742479955adc1f848bf2` chứa R1aF; nhánh làm việc `mac/R1dR`. Driver/tests R1d được giữ từ `0241d419620ecf8a5be353880441a94d7ecb9656` sau khi merge `fix/R1d` (already up to date), rồi `mac/R1d`.

- CSV SHA-256: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91.889.960 byte; khớp source, R0b và hai manifest đính kèm.
- sectors SHA-256: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- Fixture là bản sao nguyên byte sector input, SHA-256 `bc2d072e0b7fe485088f6f36deaf1ebd34fdf0af0606f93158348f83b38d182f`.
- 146 khóa x≥0,z≥0, ô vuông 450 m giao đĩa kín 6.000 m; 133 nguồn A và 13 nguồn B. Toàn bộ halo 60 m giữ nguyên từ partition toàn vòng.

Khóa theo `stream.compare`: `0,10`, `0,11`, `0,12`, `0,13`, `0,3`, `0,4`, `0,5`, `0,6`, `0,7`, `0,8`, `0,9`, `1,10`, `1,11`, `1,12`, `1,13`, `1,2`, `1,3`, `1,4`, `1,5`, `1,6`, `1,7`, `1,8`, `1,9`, `10,0`, `10,1`, `10,2`, `10,3`, `10,4`, `10,5`, `10,6`, `10,7`, `10,8`, `11,0`, `11,1`, `11,2`, `11,3`, `11,4`, `11,5`, `11,6`, `11,7`, `12,0`, `12,1`, `12,2`, `12,3`, `12,4`, `12,5`, `13,0`, `13,1`, `13,2`, `2,1`, `2,10`, `2,11`, `2,12`, `2,13`, `2,2`, `2,3`, `2,4`, `2,5`, `2,6`, `2,7`, `2,8`, `2,9`, `3,0`, `3,1`, `3,10`, `3,11`, `3,12`, `3,2`, `3,3`, `3,4`, `3,5`, `3,6`, `3,7`, `3,8`, `3,9`, `4,0`, `4,1`, `4,10`, `4,11`, `4,12`, `4,2`, `4,3`, `4,4`, `4,5`, `4,6`, `4,7`, `4,8`, `4,9`, `5,0`, `5,1`, `5,10`, `5,11`, `5,12`, `5,2`, `5,3`, `5,4`, `5,5`, `5,6`, `5,7`, `5,8`, `5,9`, `6,0`, `6,1`, `6,10`, `6,11`, `6,2`, `6,3`, `6,4`, `6,5`, `6,6`, `6,7`, `6,8`, `6,9`, `7,0`, `7,1`, `7,10`, `7,11`, `7,2`, `7,3`, `7,4`, `7,5`, `7,6`, `7,7`, `7,8`, `7,9`, `8,0`, `8,1`, `8,10`, `8,2`, `8,3`, `8,4`, `8,5`, `8,6`, `8,7`, `8,8`, `8,9`, `9,0`, `9,1`, `9,2`, `9,3`, `9,4`, `9,5`, `9,6`, `9,7`, `9,8`, `9,9`.

## Lệnh và đường gọi

```sh
node --max-old-space-size=2048 tools/data/ring_a_se.mjs --input "$IN" --out "$OUT/ring_a/se" --scratch "$S1"
node --max-old-space-size=2048 tools/data/ring_a_se.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"
node tools/data/ring_a_se.mjs --check "$OUT/ring_a/se" "$S2/again"
```

Mỗi lượt dùng output/scratch mới. Driver kiểm pins/146 khóa, gọi `withDarwinResourceAdapter({scaleDir:scratch}, () => partitionRing({csv,ringData,scaleDir:scratch,out:scratch}))`. Đúng ba worker riêng, old generation 768 MiB, qua `runCellQueue`. Mỗi khóa gọi `processCell({key,rowsDir,contextDir,ringData,workDir:<out>/cells/<key>,retain:true})`, sau đó `validateCityxGfx(manifest,{dir,deep:true})`. Builder throw dừng queue và ghi key cùng `e.ringFailure`; không bỏ khóa, vá payload hoặc retype.

`resourceEvidence:"darwin-adapter: cgroup=process RSS"`: trường tương thích Linux là RSS tiến trình và block scratch trên Mac, không phải cgroup. Timing/RSS ở log, bị bỏ khỏi compact trước gzip. Driver lọc cờ heap main rồi `setFlagsFromString('--max-old-space-size=0')` trước khi tạo isolate. Regression đo heap thật xác nhận main giữ heap 2048 MiB; worker old generation 768 MiB. Các module shared giữ nguyên byte so với base.

## Hình dạng và bàn giao

Index: `schema,quadrant,tile,playableRadius,ownedKeys,sourceRingByKey,sources{csvSha256,sectorsSha256,toolShas},cells{key:{records,sourceRecords,mainGzipBytes,fullSidecarGzipBytes,files[{path,bytes,sha256Raw,sha256Semantic}],profiles,mix}},inventories{path:sha256Raw},budget,hostItems,determinism,status`. `toolShas` ghim imports tương đối bắc cầu. Semantic SHA là gunzip rồi chuẩn hóa CRLF→LF. `--check` kiểm sâu lại mọi ô ở cả hai cây, mọi byte/hash và inventories; chỉ thành công mới ghi `independentRuns:2`.

Payload đầy đủ: `/Users/macstudio/hp-world-work/jobs-out/R1dR/ring_a/se/cells/<key>/**`, **876 tệp / 69,581,512 byte**. R1e lấy payload này, đối chiếu `sha256Raw` trong index trước khi tích hợp, hoặc tái sinh bằng driver. Cây lượt hai đã giữ hashes rồi xóa cùng scratch. Phần commit **1,449,920 byte** ≤4 MiB; mọi inventory <1,5 MiB, không có inventory ngoài Git.

| Tệp | Byte trên đĩa | SHA-256 raw |
|---|---:|---|
| `seams.json` | 275,439 | `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4` |
| `graph.json.gz` | 426,799 | `4636b099013b92983156f063346431ff8125d4322e1ffde2719e28c0e7a708ee` |
| `water.json.gz` | 13,069 | `5c8228d074fb965f15e8ca7052858bc79ecfc933bad57f37ee77d70fe0724268` |
| `rows.proposed.json` | 227,390 | `46762007b62b839e2336e6965a6635bc0983f3cd073d2b820af06c2ef141cfd9` |

- Seams: 812 crossing = 455 cell + 357 radial tại 1600/1750/1850/6000 m; giữ edge/node IDs, layer, oneway, bridge, point, fromKey/toKey/toQuadrant/ownerKey. Cell crossing hướng từ SE ra ngoài, `sourceDirection` giữ chiều gốc, oneway đổi dấu tương ứng. Radial có `radialDirection`. Owner là ô chứa midpoint theo độ dài toàn edge. R1e ghép bằng ID nguồn và điểm.
- Graph: 7,992 node / 10,721 edge; IDs giữ nguyên, giữ cả endpoint ngoài SE để tham chiếu đủ. 38 bridge có layer và `rendered:false`.
- Water: 77 polygon / 3 hole; giữ outer/holes/kind, không đổi wetland thành water.
- Rows: 689 candidate, 16 ineligible với lý do; chỉ đề xuất, không quota hoặc stop order, không sửa content/v2.

## Chi phí theo tier

Các bộ ba là **calls / tris / geometryBytes**. p95 dùng `ring_budget.p95` trên 146 ô; max, maxKeys, sum và tỷ lệ p95/max/sum so với cả hai nguồn có đầy đủ trong index. Không nhận budget fit.

| Tier | p95 | max | sum | p95 / options | p95 / RING_BUDGET.source |
|---|---|---|---|---|---|
| T3 | 5 / 9,781 / 3,505,804 | 6 / 30,486 / 4,471,018 | 594 / 686,569 / 241,200,097 | 1.0000 / 1.2143 / 1.1731 | 1.0000 / 1.2143 / 1.1731 |
| T2 | 5 / 9,781 / 3,505,804 | 6 / 30,486 / 4,471,018 | 594 / 686,569 / 241,200,097 | 1.0000 / 1.2143 / 1.1731 | 1.0000 / 1.2143 / 1.1731 |
| T2M | 4 / 9,652 / 3,491,770 | 5 / 11,701 / 4,197,961 | 512 / 656,527 / 236,871,565 | 1.0000 / 1.2159 / 1.1922 | 1.0000 / 1.2159 / 1.1922 |
| T1 | 4 / 9,652 / 3,491,770 | 5 / 11,701 / 4,197,961 | 512 / 656,527 / 236,871,565 | 1.0000 / 1.2159 / 1.1922 | 1.0000 / 1.2159 / 1.1922 |
| T0 | 1 / 9,534 / 3,461,278 | 1 / 11,627 / 4,181,121 | 146 / 645,906 / 234,066,638 | 1.0000 / 1.2094 / 1.2072 | 1.0000 / 1.2094 / 1.2072 |

Hai nguồn perCell hiện khớp nhau, giữ nguyên số:

| Tier | perCell calls / tris / geometryBytes |
|---|---|
| T3 | 5 / 8,055 / 2,988,370 |
| T2 | 5 / 8,055 / 2,988,370 |
| T2M | 4 / 7,938 / 2,928,732 |
| T1 | 4 / 7,938 / 2,928,732 |
| T0 | 1 / 7,883 / 2,867,124 |

Mix lấy nguyên compact. Các key dưới đây vượt cap mà không waiver; giữ HOST, không retype:

| Loại | Key | Family | Count / n | Share | Waived |
|---|---|---|---:|---:|---|
| HOST | `0,13` | f10_suburban | 186/193 | 0.963731 | false |
| HOST | `1,13` | f10_suburban | 331/346 | 0.956647 | false |
| HOST | `1,7` | tube | 230/269 | 0.855019 | false |
| HOST | `11,7` | f10_suburban | 372/408 | 0.911765 | false |
| HOST | `12,0` | tube | 63/74 | 0.851351 | false |
| HOST | `12,5` | f10_suburban | 407/429 | 0.948718 | false |
| HOST | `13,1` | f10_suburban | 141/165 | 0.854545 | false |
| HOST | `13,2` | f10_suburban | 245/285 | 0.859649 | false |
| HOST | `2,13` | f10_suburban | 316/331 | 0.954683 | false |
| HOST | `2,5` | tube | 380/447 | 0.850112 | false |
| HOST | `8,9` | tube | 52/60 | 0.866667 | false |

## Cổng mở cho R1e

R1e cần XB8b2, XD7 approved, G0R/G15R, R1h, RING_READY sau RB1/XB8c1G và XH3/XH3_OK. Ground/road/water/bridge surface meshes chưa có merged ring builder; R1e/R1h chọn cách dựng ở quyết định RB1. Nơi xuất bản payload, fit/bán kính và gameplay integration thuộc các owner đó. Không có runtime/loader/flag wiring, GPU claim hoặc thay đổi Pages trong gói này.
