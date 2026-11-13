# R1d — Vành A, góc Đông Nam

**NO-GO:** đường XB8c1 đã ghim phát sinh collision height và plan height/floors bằng `null`. Kiểm tra sâu từ chối cả ba ô đầu `0,10`, `0,11`, `0,12`. Chưa có `sector.json` được chấp nhận; không dùng bốn inventory phụ trợ này để bật runtime.

## Phạm vi và nguồn

APPROACH_R1 đợt 2 ràng buộc wire `hp.gfx.cityx/1`, compact `hp.gfx.ring-cell/1` và index `hp.ring-a.sector/1`. Base cố định `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. Chỉ thêm tệp; shared tools, runtime, mapdata, manifest đang chạy và street plan sources giữ nguyên.

- CSV SHA-256: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91.889.960 byte; đối chiếu source + R0b + hai manifest đính kèm.
- sectors SHA-256: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- Input sector SHA-256: `bc2d072e0b7fe485088f6f36deaf1ebd34fdf0af0606f93158348f83b38d182f`; fixture là bản sao nguyên byte.
- 146 khóa: x≥0,z≥0, ô vuông 450 m giao đĩa kín 6.000 m; 133 nguồn A và 13 ô biên nguồn B. Không cắt halo theo góc.

Khóa theo thứ tự `stream.compare`:

`0,10`, `0,11`, `0,12`, `0,13`, `0,3`, `0,4`, `0,5`, `0,6`, `0,7`, `0,8`, `0,9`, `1,10`, `1,11`, `1,12`, `1,13`, `1,2`, `1,3`, `1,4`, `1,5`, `1,6`, `1,7`, `1,8`, `1,9`, `10,0`, `10,1`, `10,2`, `10,3`, `10,4`, `10,5`, `10,6`, `10,7`, `10,8`, `11,0`, `11,1`, `11,2`, `11,3`, `11,4`, `11,5`, `11,6`, `11,7`, `12,0`, `12,1`, `12,2`, `12,3`, `12,4`, `12,5`, `13,0`, `13,1`, `13,2`, `2,1`, `2,10`, `2,11`, `2,12`, `2,13`, `2,2`, `2,3`, `2,4`, `2,5`, `2,6`, `2,7`, `2,8`, `2,9`, `3,0`, `3,1`, `3,10`, `3,11`, `3,12`, `3,2`, `3,3`, `3,4`, `3,5`, `3,6`, `3,7`, `3,8`, `3,9`, `4,0`, `4,1`, `4,10`, `4,11`, `4,12`, `4,2`, `4,3`, `4,4`, `4,5`, `4,6`, `4,7`, `4,8`, `4,9`, `5,0`, `5,1`, `5,10`, `5,11`, `5,12`, `5,2`, `5,3`, `5,4`, `5,5`, `5,6`, `5,7`, `5,8`, `5,9`, `6,0`, `6,1`, `6,10`, `6,11`, `6,2`, `6,3`, `6,4`, `6,5`, `6,6`, `6,7`, `6,8`, `6,9`, `7,0`, `7,1`, `7,10`, `7,11`, `7,2`, `7,3`, `7,4`, `7,5`, `7,6`, `7,7`, `7,8`, `7,9`, `8,0`, `8,1`, `8,10`, `8,2`, `8,3`, `8,4`, `8,5`, `8,6`, `8,7`, `8,8`, `8,9`, `9,0`, `9,1`, `9,2`, `9,3`, `9,4`, `9,5`, `9,6`, `9,7`, `9,8`, `9,9`.

## Lệnh và đường gọi

```sh
node --max-old-space-size=2048 tools/data/ring_a_se.mjs --input "$IN" --out "$OUT/ring_a/se" --scratch "$S1"
node --max-old-space-size=2048 tools/data/ring_a_se.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"
node tools/data/ring_a_se.mjs --check "$OUT/ring_a/se" "$S2/again"
```

Lệnh đầu đã chạy 25,229 giây, exit 1; hai lệnh sau chưa chạy vì chặn deep validation. Mỗi lượt yêu cầu output/scratch mới, rời nhau. Driver gọi `verifyInputs`, rồi `withDarwinResourceAdapter({scaleDir:scratch}, () => partitionRing({csv,ringData,scaleDir:scratch,out:scratch}))`. Sau đó đúng ba worker riêng (old generation 768 MiB) được cấp cho `runCellQueue`; mỗi khóa gọi `processCell({key,rowsDir,contextDir,ringData,workDir:<out>/cells/<key>,retain:true})`, rồi `validateCityxGfx(manifest,{dir,deep:true})`. Không sửa hình học, chiều cao, phân loại, quota hay shared builder.

`resourceEvidence:"darwin-adapter: cgroup=process RSS"`: các trường tương thích Linux trong partition là RSS tiến trình và block của scratch; không phải số đo cgroup trên Mac. Timing/RSS chỉ ở log, bị bỏ khỏi compact gzip để dữ liệu có thể tái tạo.

V8 áp dụng cờ heap từ CLI cho isolate mới ngay cả khi lọc `execArgv`. Driver bỏ cờ main khỏi worker và xóa default đó bằng `setFlagsFromString('--max-old-space-size=0')` ngay trước khi tạo worker. Test đo heap thật xác nhận main giữ nguyên old generation 2.048 MiB (heap tổng 2.240 MiB), worker có old generation 768 MiB (heap tổng gồm young generation là 960 MiB trên Node của Mac này). Lượt sinh bị chặn đã chạy trước sửa giới hạn này; chưa có lượt đủ 146 ô với driver cuối.

## Hình dạng đầu ra

Index dự kiến do driver sinh: `schema,quadrant,tile,playableRadius,ownedKeys,sourceRingByKey,sources{csvSha256,sectorsSha256,toolShas},cells{key:{records,sourceRecords,mainGzipBytes,fullSidecarGzipBytes,files[{path,bytes,sha256Raw,sha256Semantic}],profiles,mix}},inventories{path:sha256Raw},budget,hostItems,determinism,status`. `toolShas` ghi các module shared import tương đối, kể cả phụ thuộc bắc cầu. `sha256Semantic` là gunzip nếu có rồi chuẩn hóa CRLF thành LF. `--check` kiểm lại mọi tệp, schema sâu, 146 khóa duy nhất và inventory; chỉ sau thành công mới ghi `independentRuns:2`.

Payload ở `$OUT/ring_a/se/cells/<key>/**`; giữ ngoài Git. Tại lần này chỉ có ba payload INVALID, chưa có compact hợp lệ hay index; không bàn giao như dữ liệu đủ 146 ô. Inventory >1,5 MiB được giữ ngoài Git và pin trong `externalInventories`; tổng phần commit giới hạn 4 MiB.

Bốn inventory R0 dưới đây đã được sinh hai lần riêng bằng `buildInventories`, so byte và SHA trước khi thêm vào Git. Hai lần này chỉ chứng minh inventory bằng nhau, không thay hai lượt partition + cells A2.

| Tệp | Byte gzip/on-disk | Entry | SHA-256 raw |
|---|---:|---:|---|
| `seams.json` | 275439 | 812 | `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4` |
| `graph.json.gz` | 426799 | 10721 | `4636b099013b92983156f063346431ff8125d4322e1ffde2719e28c0e7a708ee` |
| `water.json.gz` | 13069 | 77 | `5c8228d074fb965f15e8ca7052858bc79ecfc933bad57f37ee77d70fe0724268` |
| `rows.proposed.json` | 227390 | 689 | `46762007b62b839e2336e6965a6635bc0983f3cd073d2b820af06c2ef141cfd9` |

- `seams.json`: 455 crossing ô và 357 crossing xuyên bán kính 1.600/1.750/1.850/6.000 m; stable edge/node IDs, layer, oneway, bridge, điểm, fromKey/toKey/toQuadrant/ownerKey. Hướng cell chuẩn hóa từ khóa SE ra khóa không sở hữu; `sourceDirection` ghi chiều gốc, oneway đổi dấu tương ứng. Crossing xuyên bán kính có `radialDirection`. Owner là khóa chứa điểm giữa theo độ dài toàn edge. R1e nối bằng source ID và điểm, không dựa vào thứ tự mảng.
- `graph.json.gz`: 7.992 node, 10.721 edge giữ w/s/a/b và hình học R0, cùng 38 bridge có layer và `rendered:false`. Giữ endpoint ngoài owned keys để graph đủ tham chiếu. Chọn edge giao hợp các ô sở hữu, không cắt lại polyline hay gán ID mới.
- `water.json.gz`: 77 polygon, giữ outer và ba hole; không có wetland giao SE trong tập R0 này. Bộ lọc vẫn giữ nguyên kind wetland khi gặp. Chọn cả polygon giao ô, không dựng mặt nước.
- `rows.proposed.json`: 689 candidate (10 market, 548 front, 91 bus stop, 40 destination); giữ ID/vị trí/thông số được phép, bỏ tên, raw tags và street name. 16 bus stop unsnapped được đánh `eligible:false` với lý do; tất cả `candidateOnly:true`, chưa là gameplay rows.

## Chi phí theo tier

`budget` của index dùng p95 từ `ring_budget.mjs`, max cùng khóa đạt max, sum cho calls/tris/geometryBytes; tỷ lệ riêng với `ring_options.profiles[P].perCell` và `RING_BUDGET[P].source.perCell`. Luôn `claim:"none", fits:null`; không thất bại chỉ vì vượt budget.

| Tier | p95 calls/tris/geometryBytes, 146 ô | max | sum | Trạng thái |
|---|---|---|---|---|
| T3 | UNMEASURED | UNMEASURED | UNMEASURED | 0/146 ô được chấp nhận |
| T2 | UNMEASURED | UNMEASURED | UNMEASURED | 0/146 ô được chấp nhận |
| T2M | UNMEASURED | UNMEASURED | UNMEASURED | 0/146 ô được chấp nhận |
| T1 | UNMEASURED | UNMEASURED | UNMEASURED | 0/146 ô được chấp nhận |
| T0 | UNMEASURED | UNMEASURED | UNMEASURED | 0/146 ô được chấp nhận |

Không lấy ba payload bị từ chối làm chi phí sector. Mix theo từng khóa chỉ lấy compact `mix`; over-cap không được miễn sẽ thành HOST item, không tự retype. Lượt này chưa có mix hợp lệ đủ toàn sector nên danh sách HOST mix chưa đo.

## Cổng mở cho R1e

1. HOST XB8c1/XB8b1: sửa hợp đồng dimension trong đường shared; builder hiện trả `height:null,floors:null`, schema từ chối. Base đã tái hiện cùng SHA payload `0,12`; driver giữ fail-closed. Sau merge cần chạy lại cả hai lượt từ scratch mới.
2. R1e chỉ nhận index sau đủ 146 khóa deep-valid, hai lần byte/semantic bằng nhau và kiểm size; hiện index vắng mặt nên chưa có Provides hoàn chỉnh.
3. XB8b2 wire/runtime, XD7 approved, G0R/G15R, R1h, RING_READY sau RB1/XB8c1G, XH3/XH3_OK vẫn do owner tương ứng. Chưa có ground/road/water/bridge meshes cho cell; R1e/R1h chọn đường surface tại RB1.
4. Xuất bản payload ở content hay assets-storage và quyết định fit/bán kính thuộc R1e/RB1/owner; không suy từ inventory, ba sample hoặc Gate C lịch sử.
