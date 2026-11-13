# R1a — Vành A Tây Bắc

Trạng thái: **NO-GO**. Chưa có index `hp.ring-a.sector/1` được kiểm chứng để R1e tiêu thụ. Hai lượt độc lập dừng ở deep validation của ô `-1,-12`; không đưa payload không hợp lệ vào Git.

Hợp đồng áp dụng là APPROACH_R1 đợt 2, trên base ghim `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. Những tài liệu hộp cũ trong attachment đã bị thay thế. Chỉ đọc dữ liệu sector, hai manifest và overture.

## Khóa và nguồn

Fixture [sector_input.json](../../tests/fixtures/ring_a_nw/sector_input.json) giữ nguyên byte attachment, SHA-256 `220862ec4df4135f54e7b0fc5496593c648ef1b669bf8f0fcff8bd36561b89eb`.
Tập sở hữu gồm 146 khóa, x<0 và z<0, hình vuông đóng cạnh 450 m giao đĩa bán kính 6.000 m trong danh sách sector R0: 133 khóa sourceRing A và 13 khóa sourceRing B. Không đổi nhãn B ở biên. `quadrantKeys` tính giao hình học từ tọa độ nguyên và sắp theo `stream.compare`; `verifyInputs` từ chối mất/thêm/trùng khóa hoặc đổi sourceRing.

- CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91.889.960 byte, 437.119 dòng nguồn.
- R0 sectors: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- CSV phải khớp source sidecar, attachment manifest và `tools/data/ring/MANIFEST.json.runs.R0b.csvSha`.
- Index dự kiến lưu `sources.toolShas` với đường dẫn tương đối repo của các module dùng chung được import, bao gồm dependency nối tiếp; không lưu đường dẫn host.

## Lời gọi và điểm dừng

Driver [ring_a_nw.mjs](../../tools/data/ring_a_nw.mjs) cung cấp `buildRingASector({input,out,scratch})`, `verifyInputs(...)` thuần và `quadrantKeys(sectors)`.

```sh
node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$OUT/ring_a/nw" --scratch "$S1"
node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"
node tools/data/ring_a_nw.mjs --check "$OUT/ring_a/nw" "$S2/again"
```

Các lệnh nghiệm thu được bọc deadline; xem báo cáo để biết exit và bằng chứng. Phân vùng gọi nguyên bản:

```js
withDarwinResourceAdapter({scaleDir:scratch}, () =>
  partitionRing({csv,ringData:'tools/data/ring',scaleDir:scratch,out:scratch}));
// Đúng ba Worker của driver, resourceLimits.maxOldGenerationSizeMb:768.
runCellQueue(ownedKeys, workers, onResult);
processCell({key,rowsDir,contextDir,ringData,workDir:out+'/cells/'+key,retain:true});
validateCityxGfx(manifest,{dir,deep:true});
```

Halo 60 m và context lấy từ toàn bộ phân vùng 1.632 ô. Không lọc context theo quadrant, không dùng worker slot của shared worker. `resourceEvidence` là `darwin-adapter: cgroup=process RSS`; đây là RSS tiến trình, không phải phép đo cgroup. Heap 768 MiB là cấu hình Worker; giới hạn V8 hiệu lực vẫn cần giải quyết vì telemetry của Node trên host trả 2.348.810.240 byte dù đã lọc cờ heap khỏi `execArgv` của Worker.

`processCell` trả compact và sinh hình học, nhưng các tuple nhà có height `null`, các plan có height/floors `null`. Schema yêu cầu số hữu hạn và số tầng nguyên dương. Với `-1,-12`, 122/122 nhà và 122/122 plan vi phạm, deep validator trả 254 lỗi. Gọi shared API trực tiếp trên detached base tái hiện cùng lỗi và payload gzip khớp nguyên byte. Builder không throw nên `e.ringFailure:null`; đây là lỗi hợp đồng dữ liệu/schema dùng chung, không phải lỗi riêng môi trường Mac. R1a không được sửa, vá hoặc bỏ qua các bản ghi này.

## Dạng dữ liệu đã triển khai trong driver, chưa phát hành

Nhánh thành công chưa được kiểm chứng do điểm dừng trên. Không có `content/cityx/ring_a/nw/sector.json` hoặc inventories được commit.

Index `hp.ring-a.sector/1` dự kiến có `quadrant`, `tile`, `playableRadius`, `ownedKeys`, `sourceRingByKey`, `sources`, `cells`, `inventories`, `externalInventories`, `inventoryCounts`, `budget`, `hostItems`, `determinism`, `status`. Mỗi cell lưu counts, kích thước main/FULL, profiles và compact mix; `files[]` lưu đường dẫn tương đối, byte, `sha256Raw` và `sha256Semantic` (gunzip và chuẩn LF). Compact `hp.gfx.ring-cell/1` loại telemetry thời gian/bộ nhớ khỏi dữ liệu deterministic, giữ telemetry trong log. `--check` kiểm sâu lại từng ô, recompute mọi hash và so hai index trừ block determinism; chỉ khi đạt mới ghi `independentRuns:2`.

Inventories dự kiến chỉ lấy qua `readRing('tools/data/ring',logical)`:

| Tệp | Dạng và cách giữ nguồn |
| --- | --- |
| `seams.json` | `hp.ring-a.seams/1`, `crossings[]`: graph/road/alley ID, node IDs, layer, oneway, bridge, point, fromKey/toKey, toQuadrant, hai sides đảo được, ownerKey theo midpoint chiều dài; giao lưới và giao bán kính 1600/1750/1850/6000 m |
| `graph.json.gz` | `hp.ring-a.graph/1`, edge nguyên hình học giao các ô sở hữu, node đầu/cuối giữ nguyên ID; bridges có layer và `rendered:false` |
| `water.json.gz` | `hp.ring-a.water/1`, polygon giao ô sở hữu giữ nguyên outer/holes; wetland giữ loại wetland |
| `rows.proposed.json` | `hp.ring-a.rows-proposed/1`, `candidatesOnly:true`, ID/nhóm/tọa độ/key/sourceRing/eligible/reason; không tạo gameplay row, quota hoặc thứ tự trạm |

Các trường tên, tên đường, operator, brand và tags thô không được đưa vào inventories. Inventory >1,5 MiB ở jobs-out; index và inventories commit tổng ≤4 MiB. Payload ô chỉ ở `jobs-out/R1a/ring_a/nw/cells/` sau khi có lượt thành công; các payload hiện có là chẩn đoán thất bại.

## Chi phí theo tier

Chưa có 146 ô hợp lệ nên p95/max/sum toàn sector và tỷ lệ so ledger đều **UNMEASURED**. Không suy p95 sector từ mẫu, không tuyên bố vừa ngân sách. Nhánh thành công đặt `budget:{basis:'hp.gfx.ring-options/1',claim:'none',fits:null,profiles:{...}}`, đối chiếu từng metric với cả ring_options và RING_BUDGET.source.perCell.

| Tier | calls/tris/geometryBytes ô lỗi `-1,-12` | p95/max/sum sector |
| --- | --- | --- |
| T3 | 5 / 1323 / 466759 | UNMEASURED |
| T2 | 5 / 1323 / 466759 | UNMEASURED |
| T2M | 4 / 1323 / 466759 | UNMEASURED |
| T1 | 4 / 1323 / 466759 | UNMEASURED |
| T0 | 1 / 1303 / 462333 | UNMEASURED |

`ring_budget --check` exit 1 và có JSON khớp detached base: ledger/fingerprints có sẵn không nhất quán; ghi base/env theo quy tắc nhiệm vụ. Đây không mở bất kỳ fit gate nào. Mix ô lỗi có top share 120/122, `overCap:true`, `waived:true`; chưa có census mix toàn sector, nên không kết luận danh sách HOST over-cap rỗng.

## Cổng còn mở cho R1e

HOST phải giải quyết trước lỗi height/floors giữa partition/cell/builder/schema và xác nhận giới hạn heap Worker. Sau đó chạy lại hai lượt độc lập từ scratch mới, deep-valid đủ 146 khóa, kiểm tất cả hash, inventories và bảng chi phí rồi mới tạo index. Các kiểm tra coverage/hash/seams/budget còn đỏ thể hiện phần bàn giao thiếu thật.

R1e vẫn sở hữu tích hợp bốn quadrant, nơi lưu payload, quyết định bán kính/ngân sách RB1, XB8b2, XD7, G0R/G15R, R1h, RING_READY và XH3. Chưa có merged builder cho mặt đất/đường/nước/cầu ở ring cells; không đăng ký graph/rows vào runtime, không có browser/GPU claim và không thay loader, mapdata hoặc Pages.
