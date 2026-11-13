# R2c — vanh B phia tay nam

Hợp đồng đích là `hp.ring-b.sector/1`, quadrant `sw`, tile 450 m,
playableRadius 10000 m. R2cR ngày 2026-11-13 chưa phát index hoặc payload:
RSURF không hỗ trợ hai cầu layer 2 thuộc các hình vuông OWN. Đây là bản
bàn giao fixture và hợp đồng; chưa có production driver `buildRingBSector`.

OWN lấy từ R0 sectors: `ring==='B' && world!=='out' && rMin>6000 && x<0 && z>=0`.
Sắp theo số `(z,x)`, nối LF và một LF cuối: 183 key, 166 in, 17 partial,
SHA-256 `33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b`.
Disjoint cả bốn inventory vành A. Hợp với 13 key sourceRing-B của R1c là
196 key SW in/partial; 20 OWN key kề R1c. R1 giữ toàn bộ B-border `rMin<=6000`.

## Nguồn bề mặt và seam

Theo [RSURF.md](RSURF.md), gọi trực tiếp `ringTerrain`, `ringSurfaceCell` rồi
`processRingCell({key,rowsDir,contextDir,ringData,workDir,retain:true,surface})`.
Wrapper `measureRingCell` nhận rows đã nạp. Hàm gốc `measureCell` chưa nhận
surface: không được truyền tham số bị bỏ qua, fork shared builder hoặc gọi
`buildRingASector`. Giữ halo toàn cục 60 m từ `partitionRing` + `readHalo`,
không lọc context theo quadrant. Worker pool tương lai không vượt CPUS và
mỗi key có workDir riêng. Linux dùng adapter với cgroup/tmpfs thật.

Theo [RSEAM.md](RSEAM.md), đọc `content/cityx/ring_seam/sw.json`, kiểm
`sources.seamsSha256` với R1c seams, `surfaceSha256` với BASE surface.mjs,
`host=[]` và 116 FACING port có hai mặt road/alley/deck thật. Giữ hướng
`a=fromKey`, `b=toKey`; OWN có thể ở cả hai phía. Phân class bằng
`portSurfaceKind`, sample 0.02 m vào trong cell, so R2 với cả pin OWN-side
và phía R1. Dùng nguyên export `RING_SEAM_TOLERANCE` cho height và endpoint;
không tự định nghĩa hoặc nới tolerance. Reverse obligations giữ source way.
Cổng quadrant và mép 10 km cần y, giao R2e, chưa được nhận là đã nối.

## Chặn R2cR

R0 census có đúng 37 cầu giao OWN, gồm hai way `894916681`, `894916682`
(Cầu Đa Độ), `br:'yes', layer:2`. Cả hai chạm `-1,22` và `-2,22`, là OWN
in-WORLD. Các hình vuông phủ z=9900..10350 m; tim hai cầu ở z>10171 m.
Phạm vi sinh là cả hình vuông, nên không được lọc theo radius 10000 để bỏ cầu.
`ringSurfaceCell` trả `cell:null`, `unsupported:[{wayId,reason:'layer > 1'}]`
cho cả hai key. Chủ sở hữu capability: **RSURF**; không phải RSEAM.

Fixture tối thiểu trong `tests/ring_b_sw.test.mjs` lấy nguyên hai graph way
R0, giữ layer và polyline, không tạo deck thay thế. Test yêu cầu ground +
roads để giữ chặn đỏ cho đến khi upstream hỗ trợ. Fixture supported
`-14,10` qua RSURF đã có ground và deck hữu hạn cho way `425523898`;
fixture RSEAM đã kiểm đủ 116 port. Bằng chứng và số đo thật nằm trong
`/work/evidence/precondition.json`, `rsurf-unsupported.json` và các TAP.

## Điều kiện để chạy lại

RSURF phải hỗ trợ nguyên hai cầu và trả cell đầy đủ cho hai key trên.
RSEAM cần tái pin nếu surface.mjs đổi. Sau đó chạy lại P1–P3, toàn bộ 183 key
hai lượt độc lập, deep schema/finite geometry/37 decks, inventory determinism,
915 cost rows và strictAudit XB1R với halo đầy đủ. Không coi fixture một ô
hoặc projection là bằng chứng đã sinh 183 ô.

Payload nằm ngoài Git trong `/work/evidence/ring_b/sw/`: manifest frozen
`hp.gfx.cityx/1`, cells, graph/water gzip. Chỉ sector/seams/rows.proposed
được commit dưới `content/cityx/ring_b/sw/`, tổng <=4 MiB, ASCII filenames,
SHA nội dung giải nén chuẩn LF. Index ghi CSV/tool/surface/sidecar/BASE SHAs,
counts, WORLD share và fallback từng ô; thời gian chỉ nằm trong evidence.
R2e một mình tổng hợp/stream/kích hoạt rows. Interim O0 giữ OFF, `claim:"none"`;
không đổi budget, LOD, mật độ hoặc thêm runtime/Pages import.
