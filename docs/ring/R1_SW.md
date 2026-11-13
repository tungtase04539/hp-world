# R1c — dữ liệu ô Tây Nam, hợp đồng tạm đợt 2

Trạng thái: **NO-GO**. Driver đã gọi đúng pipeline chung nhưng deep validator
từ chối ô `-1,11`; chưa có index `hp.ring-a.sector/1` hoặc inventory được chứng
nhận để R1e sử dụng. Không nối runtime. Chi tiết gate và bằng chứng ở
`docs/R1c_REPORT.md`.

## Phạm vi và nguồn

Fixture `tests/fixtures/ring_a_sw/sector_input.json` giữ nguyên 4.886 byte từ
attachment `sector.json`, SHA-256
`aa07d394bc5f77878848b0ec6cb6d610a0014900561236b418b9f74aaf2551bd`.
146 key có `x<0,z>=0`, khoảng cách chính xác từ gốc đến hình vuông đóng
450 m không quá 6.000 m; các ô fully-core đã bị R0 loại. Có 133 key nguồn A,
13 key nguồn B, phạm vi x=-14..-1 và z=0..13. Danh sách đầy đủ và
`sourceRingByKey` nằm trong fixture; không đổi nhãn 13 ô B ở biên.

Base ghim: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`.
SHA-256 `tools/data/ring/sectors.json`:
`51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
CSV:
`32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`.
Chỉ đọc sector/MANIFEST/OVERTURE_MANIFEST và overture từ attachment;
không dùng các tài liệu box-era đã bị thay thế. Không commit CSV, tên hoặc tags.

## API và lệnh

`tools/data/ring_a_sw.mjs` xuất `quadrantKeys(sectors)`,
`verifyInputs({sector,sectors,sectorsSha256,csvSha256,sourceCsvSha256,ringCsvSha256})`
và `buildRingASector({input,out,scratch})`. Validator thuần từ chối key drift,
sourceRing drift và sai SHA trước partition. Thư mục output phải rỗng,
scratch phải mới, input/output/scratch tách nhau.

```sh
node --max-old-space-size=2048 tools/data/ring_a_sw.mjs \
  --input "$IN" --out "$OUT/ring_a/sw" --scratch "$S1"
node --max-old-space-size=2048 tools/data/ring_a_sw.mjs \
  --input "$IN" --out "$S2/again" --scratch "$S2/p"
node tools/data/ring_a_sw.mjs --check "$OUT/ring_a/sw" "$S2/again"
```

Driver gọi nguyên `withDarwinResourceAdapter({scaleDir:scratch}, () =>
partitionRing({csv,ringData,scaleDir:scratch,out:scratch}))` trên toàn bộ vòng.
`resourceEvidence` là `darwin-adapter: cgroup=process RSS`; không phải cgroup
memory thật. Tiếp theo là đúng ba worker riêng trong cùng file, mỗi worker
đặt `resourceLimits.maxOldGenerationSizeMb:768`, cấp việc qua `runCellQueue`. Mỗi key gọi
`processCell({key,rowsDir,contextDir,ringData,workDir:out+'/cells/'+key,retain:true})`
và `validateCityxGfx(manifest,{dir,deep:true})`.

Builder throw hoặc deep validation fail làm dừng queue, đóng worker và ghi
`failure.json` gồm key, message, nguyên `ringFailure` nếu builder cung cấp.
Không sửa chiều cao, footprint, classifier hoặc bỏ ô. Compact
`hp.gfx.ring-cell/1` chỉ được ghi sau deep validation; timing/RSS giữ ở log,
không đưa vào payload tái lập.

## Dạng bàn giao dự kiến, hiện chưa được phát hành

Index `hp.ring-a.sector/1` chứa quadrant/tile/playableRadius, ownedKeys sắp theo
`stream.compare`, sourceRingByKey, sources với CSV/sectors/input pin và hash
toàn bộ đồ thị import tương đối của module chung. Mỗi `cells[key]` có records,
sourceRecords, mainGzipBytes, fullSidecarGzipBytes, files
`{path,bytes,sha256Raw,sha256Semantic}`, profiles và compact mix.
Semantic hash = gunzip nếu gzip rồi chuẩn LF. Mọi file ô ở jobs-out,
không commit. `--check A B` yêu cầu 146 key duy nhất, deep-valid cả hai cây,
hash mỗi file khớp index, inventory khớp và index bằng nhau trừ determinism;
sau đó mới đánh dấu hai lượt verified.

Các inventory chỉ đọc R0 qua `readRing`, giữ ID, loại tên và raw tags:

| File | Nội dung |
| --- | --- |
| seams.json | Crossings ô owned↔non-owned của graph/road/alley; crossing tại 1600/1750/1850/6000 m; edgeId/roadId, nodeIds, layer, oneway, bridge, point, fromKey/toKey, toQuadrant, ownerKey; bridges với rendered:false |
| graph.json.gz | Node endpoint và edge giao hình vuông owned; ID R0 nguyên vẹn, thêm ownedKeys |
| water.json.gz | Polygon và holes giao ô owned, giữ kind wetland |
| rows.proposed.json | Candidate R0 thuộc ô owned: id/category/x/z/key/sourceRing/eligible/reason; candidatesOnly:true |

Owner crossing là key chứa trung điểm theo chiều dài polyline nguồn.
Clipping inventory chọn feature giao ô và giữ nguyên hình học nguồn để R1e
đối chiếu đường nối. Inventory trên 1,5 MiB giữ ngoài Git với hash/bytes và
`committed:false`; tổng index và inventory commit tối đa 4 MiB.

## Chi phí

Chưa có số đo sector hợp lệ: 0/146 key vượt qua deep validation. Không suy
p95, max hoặc sum sector từ ba payload bị từ chối. Khi pipeline nguồn được
sửa, budget block phải là `basis:"hp.gfx.ring-options/1", claim:"none",
fits:null`, có p95/max/maxCell/sum calls/tris/geometryBytes cho cả năm tier,
limits từ ring_options và RING_BUDGET.source.perCell, cùng tỷ lệ p95/limit.

| Tier | Sector p95 / max / sum calls | tris | geometryBytes | Giới hạn mỗi ô calls / tris / bytes |
| --- | --- | --- | --- | --- |
| T3 | Chưa đo hợp lệ | Chưa đo hợp lệ | Chưa đo hợp lệ | 5 / 8.055 / 2.988.370 |
| T2 | Chưa đo hợp lệ | Chưa đo hợp lệ | Chưa đo hợp lệ | 5 / 8.055 / 2.988.370 |
| T2M | Chưa đo hợp lệ | Chưa đo hợp lệ | Chưa đo hợp lệ | 4 / 7.938 / 2.928.732 |
| T1 | Chưa đo hợp lệ | Chưa đo hợp lệ | Chưa đo hợp lệ | 4 / 7.938 / 2.928.732 |
| T0 | Chưa đo hợp lệ | Chưa đo hợp lệ | Chưa đo hợp lệ | 1 / 7.883 / 2.867.124 |

Hai nguồn giới hạn có cùng giá trị ở base ghim. Over-cap mix phải lấy trực
tiếp `mix.overCap && !mix.waived` thành HOST item, không phân loại lại.
Chưa có tập mix toàn sector hợp lệ; không tuyên bố hết HOST hoặc đạt budget.

## Cổng còn mở cho R1e

1. Owner XB8c1/XB8b1 xử lý null height/floors trong đường chung. R1c không sở
   hữu các file này. Payload ô `-1,11` có 11/11 null building heights và 11/11
   null plan height/floors, tái hiện trên detached base.
2. Chạy lại hai lượt độc lập sau khi source được sửa; chỉ lúc check đạt mới
   commit index/inventory và nhận payload đủ 146 key.
3. Owner budget xử lý ledger fingerprint/evidence lỗi đã có trên base;
   quyết định budget/radius qua RB1, chủ dự án, XB8c1G rồi R1e.
4. XB8b2, XD7 approved, G0R/G15R, R1h, RING_READY và XH3 vẫn là cổng tích hợp
   của R1e. Cells hiện là buildings-only; chưa có mặt nền/đường/nước hoặc
   bridge mesh, gameplay rows, traffic/bus registration hay loader.

Driver không mở cổng runtime. Fixture/QA có sẵn do selector chọn dùng loopback
ephemeral; job không khởi động lại dịch vụ.
