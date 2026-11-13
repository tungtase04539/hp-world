# R2a — vành B Tây Bắc

Trạng thái: **NO-GO, 0/104 ô được nghiệm thu**. Chưa có index `hp.ring-b.sector/1` hoặc payload được phép giao R2e. Driver hiện là cổng kiểm đầu vào và fixture tái hiện lỗi upstream; chưa phải bộ sinh sector hoàn chỉnh.

## Hợp đồng và khóa

Base ghim: `fcfceecdf2ff6e93d58dfa6e1137716461986da7`. OWN lấy từ `tools/data/ring/sectors.json`: `ring === 'B' && world !== 'out' && rMin > 6000 && x < 0 && z < 0`, sắp theo `(z,x)`. Đúng 104 khóa, 73 in / 31 partial; SHA-256 của các khóa nối LF và LF cuối: `b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19`. Có 20 ô kề R1a, không giao khóa R1 nào; cộng 13 khóa sourceRing-B của R1a được 117 khóa NW in/partial.

CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91.889.960 byte. Sectors: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`. Giữ nguyên `hp.gfx.cityx/1`, bộ phân loại XB1, LOD/cards XB2 và mọi ngân sách. Payload phải nằm ngoài Git; index dự kiến có quadrant/tile/playableRadius/ownedKeys/sourceRingByKey/worldByKey/sources/manifest/inventory/costs/status. Hash nội dung giải nén, chuẩn LF; giới hạn index 4 MiB.

## Fixture và owner cần xử lý

[ring_b_nw.mjs](../../tools/data/ring_b_nw.mjs) xuất `buildRingBSector(options)`, `verifyRingBInputs`, `validateCsvRow`, `probeRingBUpstream`. CLI nhận `--csv`, `--out`, `--check`, `--resume`; hiện từ chối bàn giao và check, trả exit 1 cùng owner. `--resume` chỉ tái kiểm checkpoint lỗi có cùng fingerprint; chưa có khả năng resume sector hợp lệ.

TASK 1 đã thử `buildRingASector({ownedKeys:[key],ring:'B',out})` trước: R1a yêu cầu `input,out,scratch`, chỉ chấp nhận input ring-A và 146 khóa, không hỗ trợ lời gọi một ô ring-B. Không sửa R1a.

Fallback dùng `resolveRingRegion({ring:'B'})`, mở rộng `owns` chỉ giới hạn khóa mà không lọc feature context; gọi `measureCell` → `buildCityxGfx` trên một ô tổng hợp `-16,-16`, một nhà, một đường bridge=yes, một alley, một polygon nước. Nhà có schema deep-valid, geometry hữu hạn và ID/hash ổn định giữa hai lượt fixture. Tuy nhiên `decoded.meshes` rỗng: không ground, roads, alleys, water hoặc bridge deck. `measureCell` tạo `meshes:{}`; nhánh `rows + baseCells` của builder chỉ giữ mesh có sẵn. Đây là thiếu năng lực **XB8c1**, không phải lỗi Mac và không được miễn để GO. Shared `partitionRing` cũng chỉ trả rows/context/summary, chưa xuất callback lấy mẫu cao độ cho partial-WORLD. Không tự dựng mesh hoặc đoán cao độ ngoài hợp đồng upstream.

R1a có 142 cổng cell facing OWN trên 20 ô kề. Tất cả chỉ có point `[x,z]`; không có height hoặc endpoint/height tolerance được ghi. Giữ ID/way/edge và nghĩa vụ đảo chiều trong evidence để owner **R1a** bổ sung; không nhận seam PASS. Cổng R2b/R2c và mép 10 km chưa được sinh/kiểm để giao R2e.

## Phần còn thiếu

Chưa partition CSV hoặc sinh sector thật sau cổng capability thất bại. Không tạo placeholder, đổi khóa, nới validator hoặc sửa generator/classifier/terrain/roadnet/kit dùng chung. Chưa có full squares, explicit empty-cell ground, graph/water payload, rows.proposed, kiểm nước/cầu, thống kê partial-WORLD/fallback, 520 dòng chi phí hữu hạn, p95/ratio/far-cell-over hoặc audit XB1R trên toàn OWN. Không nhận fit hoặc runtime readiness.

Sau khi upstream đủ năng lực, phải chạy lại hai lượt độc lập đủ 104 ô, schema/geometry/deck/water/graph/rows, seam cao độ và tolerance, chi phí 5 profile, XB1R với halo toàn cục 60 m, rồi mới ghi index và giao payload R2e. Không thêm runtime import/fetch hoặc nối gameplay. Báo cáo và bằng chứng: [R2a_REPORT.md](../R2a_REPORT.md), `jobs-out/R2a/`.
