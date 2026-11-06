# XB4aFUFU — flash và chất lượng mây (2026-11-06)

Các sửa runtime, 41 test focused, gate root theo tên, probe năm profile và
waterbfs đã đạt. KTX2 vẫn
PARTIAL: 9/32 variant không đạt gate mask 34 dB; giữ nguyên cách ly cả 5 cặp.
Bằng chứng ở `/work/evidence/xb4afufu/`; mọi đường dẫn bằng chứng bên dưới tính
trong thư mục đó. Không push, deploy, mạng, cài phụ thuộc hay dùng tác tử con.

## Đầu vào, phạm vi và API

Primer được đọc trước. Snapshot đối chiếu là cây tệp đầu vào sau XB4aFU, cố định
ở `/work/xb4afufu-baseline`; candidate kiểm thử ở `/work/xb4afufu-candidate`.
Không dùng lịch sử, ref, ancestry hoặc commit-id để xác nhận tiền điều kiện.
Bốn tiền điều kiện nội dung đều đạt: report XB4aFU kết thúc bằng STATUS PARTIAL,
KNOWLEDGE có mục XB4aFU, sky2 có `gfx4a_bolt`, và clouds.js tồn tại. SHA-256 của
22/22 đầu vào khớp (`inputs.json`). Đầu vào `/work/attach/XB4-in/` và
`/work/attach/XB4a-in/` chỉ đọc.

Chỉ 19 đường dẫn trong allowlist thay đổi; không thêm raster, KTX2, asset,
phụ thuộc hoặc symlink. KNOWLEDGE giữ nguyên toàn bộ byte prefix của snapshot,
chỉ nối một mục `## XB4aFUFU (2026-11-06)` ở cuối. Audit và diff theo nội dung:
`scope.json`, `diff-stat.txt`, `review/base/`, `review/candidate/`.

Fixture `tests/fixtures/gfx_xb4a/api_snapshot.json` lưu 25 export gốc (20 runtime,
5 công cụ), regex và danh sách tham số nguyên vẹn, thêm kiểm `setFlash`.
Static suite đạt 3/3 (`tests/task7-api.log`). Các chữ ký `installSky2`, `keyBlend`,
`lightAt`, `weatherLight`, `fogDensityMul`, `sunDirectionAt`, `createClouds`,
`createCloudShadow`, `createSky2` và `setFlash` giữ nguyên. Bản mô tả XB4a gốc
chứa từng dòng `PROVIDES:` và `XB4a-FOLLOWUP.md` không được đính kèm; không nhận
là đã chạy regex nguyên văn chưa có. Guard dùng toàn bộ export/chữ ký thật của
snapshot. Yêu cầu của lượt này là hợp đồng áp dụng.
`api-audit.json` đối chiếu fixture với toàn bộ export thật của snapshot:
25/25, không thiếu/thừa entry, regex và tham số đều giữ nguyên.

## Thay đổi theo nhiệm vụ

1. **Flash:** thay `step` bằng squared smoothstep trong góc azimuth 40°, nhân
   Gaussian theo chiều cao, đỉnh ở elevation 30°. Peak giữ +6 scene-linear;
   cùng flash đi vào in-scatter của mây thấp và veil, JS mirror theo cùng công
   thức. `setFlash(intensity, azimuthRad=0)` vẫn đặt cường độ tức thời, clamp
   như trước. `flash.js` cung cấp envelope JS thuần: attack 40 ms, release
   160 ms, xung hai 0,30–0,45 lần xung đầu, bắt đầu sau 240–280 ms theo seed.
   Probe dùng `createFlashDriver`; clock real/server do caller cấp theo ENV5
   §8e. Không tự nối game hoặc thay clock thời tiết.
2. **Chân trời:** mọi tap dome/ray/self-shadow/veil dùng
   `clamp(log2(1/max(sin(el),.05))*1.25,0,log2(resolution))`; veil tối thiểu mip 1.
   Density fade bằng smoothstep Y=0,025→0,20. Helper shader vẫn nhận `lod`;
   CPU mirror dùng `cloudViewAt`. Mip penumbra bóng đất giữ quy tắc vật lý.
3. **Fallback:** trên grid=min(256,resolution), dùng octave tuần hoàn 64/128
   cells, trọng số 0,25/1, loại mọi octave trên grid/2. Bỏ histogram stretch,
   tâm raw 0,45/gain 1,15, giữ smoothstep coverage. Seed/API không đổi.
4. **Partial manifest:** sampler render luôn bind array fallback 9 lớp sau
   `ready`, kể cả không bao giờ gọi `prepare()`. Source authored compact dùng
   sampler readback riêng `gfx4a_decodeArray`; prepare ghép authored và các gap
   thành 9 lớp. Manifest đủ 9 lớp vẫn giữ compressed array và ownership cũ.
5. **Style khi fade:** sau partial readback, chọn authored reference theo
   khoảng cách coverage, cộng 0,15 nếu khác class. Chỉ khi lệch mean/stddev
   trên 10% mới affine-match fallback; authored và fallback-only giữ nguyên.
   Moment tích phân chính xác trên ô bilinear tuần hoàn, có tương quan láng
   giềng. Reference phẳng được bỏ qua; `info().styleMatches` ghi before,
   target, after và scale. Probe thêm raw endpoints/mix 0,5 và scene thật của
   chuyển overcast→cold ở 0/30/60 giây, dùng chương trình đã warm.
6. **KTX2:** thử thêm effort 0/1 và mipfilter X0e đã expose: catmullrom,
   lanczos6, lanczos12, blackman, gaussian, bell, b-spline ở E5/Q255. Mỗi variant
   trượt có tối đa 19 attempt. Verifier, reference RGBA8, X0e và gate 34 dB tại
   L0/L2 giữ nguyên; một variant trượt vẫn cách ly cả row.

## Test trước sửa và sau sửa

Mọi hồi quy chức năng mới của nhiệm vụ 1–6 đều đỏ trước triển khai, xanh sau sửa.
Log đầy đủ `tests/taskN-red.log`, `tests/taskN-green.log`:

| Nhiệm vụ | Hồi quy mới đỏ | Nhóm kiểm sau sửa |
|---|---:|---:|
| Flash/envelope/driver | 3 | flash + install: 6/6 |
| LOD/density chân trời | 2 | horizon + flash + install: 8/8 |
| Grain/eye edges/fade | 1 | cloud + grain: 11/11 |
| Depth/prepare riêng | 2 | cloud + partial: 12/12 |
| Style/calibration | 2 | cloud + partial + style: 14/14 |
| Quarantine/extra options | 1 | tex: 3/3 |

Candidate fallback 96 cells từng chỉ có 3 patches, được loại thay vì nới gate
(`tests/task3-attempt-48.log`). Lần probe `probe_verified/` phát hiện contrast
T1/T0 lệch 10,6265% khi chỉ match texel-centre. Hồi quy quarter-texel đỏ trước
sửa, xanh sau cách tính moment bilinear (`tests/task5-filter-{red,green}.log`).
Giữ cả bằng chứng trượt; `probe_final/` là kết quả cuối thay cho các run cũ.

## Grain và các cổng fallback

Metric là mean absolute Laplacian bốn láng giềng tuần hoàn của coverage mask C8,
lấy toàn tile 256² ở cùng seed/protocol. Fixture số snapshot có hash source;
`fallback-snapshot.json` giữ số thô trước sửa. T3 và T2 có cùng kết quả:

| Seed | Laplacian XB4aFU | Laplacian cuối | Giảm | Patches trên C8 | Best eye edges |
|---|---:|---:|---:|---:|---:|
| 1480733761 | 1,092190011 | 0,655542895 | 39,98% | 13 | 2 |
| 19 | 1,087049108 | 0,659252846 | 39,35% | 6 | 4 |

Patch gate giữ nguyên: ≥5 thành phần 4-neighbour, mỗi thành phần ≥4 pixel trên
khung top-down 512²/600 m. Node eye edges ≥2; mean fade step lớn nhất
0,022339276/s <0,05/s. Diagnostics trong `tests/task3-green.log` và
`tests/final-focused.log`. Probe fallback-only T3/T2 đều đạt, mỗi profile có
13 patches; dome/ground fade max 0,025234656/0,025942859 mỗi giây. Puddle vẫn
được decode authored trong bước 7, không thay cả manifest bằng fallback.

## Probe cuối và khung giữa fade

Chạy tuần tự một Chromium SwiftShader, độ phân giải probe 512²; không dùng số
này để kết luận màu hiển thị, thời gian khung hay hiệu năng GPU. Kết quả cuối
`probe_final/probe.json`, bảng rút gọn `probe-summary.json`; fallback-only ở
`probe_fallback_t3/`, `probe_fallback_t2/`. Contact sheets, source masks và khung
scene giữa fade đã được xem.

Năm profile T3/T2/T2M/T1/T0 đều PASS tất cả gate cũ bước 3–7, thêm styleFade.
Toàn bộ run cuối và hai run fallback có **0 shader/GL/page/request error**,
**0 program mới sau warm-up**; riêng styleFade thêm 0 program. Identity mặc
định tại K05/C8/overcast/thunderstorm/K12 có mean/p95 ΔE=0/0; K07 vẫn ghi riêng
intended design delta. Các gate JS/GPU mirror, shadow, transition, format,
mip/resolution và authored/merged array đều đạt.

| Profile | Mean source lệch | Contrast source lệch | Patches | Eye edges | Dome fade max/s | Ground fade max/s |
|---|---:|---:|---:|---:|---:|---:|
| T3/T2 | 0,032686% | 0,328724% | 22 | 9 | 0,027428137 | 0,027450980 |
| T2M | 0,001530% | 1,775793% | 23 | 9 | 0,027431114 | 0,027450980 |
| T1/T0 | 0,004834% | 1,349243% | 26 | 9 | ≤0,027436949 | 0,027450980 |

Mean/contrast ở đây đo luminance numeric mask trên cùng full-tile sampling
frame, trước các thay đổi coverage/lighting có chủ ý của weather. Cả hai gate
style giữ ≤10%; mean midpoint phải cách trung bình endpoints ≤1/255.

T3 cold theo moment bilinear: trước mean/std=0,451381167/0,177808328, target
0,722670275/0,111574977, sau 0,722658748/0,111551794; scale=0,627501413.
Readback raw authored mean/std=0,722938732/0,111423696, fallback=
0,723175034/0,111057420, midpoint=0,722922426/0,078722198. Sai số midpoint mean
0,000134457 <1/255. Contrast midpoint có thể giảm vì hai mask khác pha.

Scene T3 overcast→cold ở 0/30/60 giây có transition=0/0,5/1, mean/std lần lượt
0,433292661/0,341090692; 0,449785836/0,360633155;
0,458503762/0,371258397. Đây là readback composition để kiểm chuyển liên tục;
coverage và lighting vẫn nội suy weather thật. Các số cuối này thay toàn bộ
số texel-centre của `probe_style_t3/` và `probe_verified/`.

## KTX2 carry-over

Lần encode đầu tái lập XB4aFU: 16 nguồn/32 variant, 113 attempt, 23 variant đạt,
9 trượt, publication 11 row/22 file, 5 cặp quarantine. Retry 5 row có vấn đề
chạy 172 encode; sau ghép giữ 194 attempt duy nhất (113 cũ +81 mới), không
variant nào mới đạt. `ktx2/xd6_rows.json` giữ đầy đủ lựa chọn encoding, kể cả
quarantine; `encode-extra-results.json` giữ riêng retry. Audit
`encode-audit.json` kiểm 32/32 hash/byte, reference không đổi, row approval và
gate L0/L2≥34 dB. Exit 1 của encoder là do QC trượt được giữ nguyên.

| Variant còn trượt | L0 PSNR dB | L2 PSNR dB |
|---|---:|---:|
| cloud_cloudy FULL | 35,8440 | 31,2568 |
| cloud_cloudy LITE | 34,5884 | 30,0889 |
| cloud_showers FULL | 35,2043 | 31,3985 |
| cloud_showers LITE | 34,7202 | 31,6367 |
| cloud_thunderstorm FULL | 35,1840 | 31,3956 |
| cloud_thunderstorm LITE | 34,7934 | 31,3394 |
| cloud_cold FULL | 36,0699 | 31,2967 |
| cloud_cold LITE | 34,4335 | 30,2227 |
| fx_lightning_bolts LITE | 38,1087 | 33,5031 |

FULL lightning đạt vẫn cách ly cùng LITE. Không hạ ngưỡng, publish, repin hay
sửa X0e. Tất cả raster/KTX2 chỉ ở evidence; 11 row đã đạt được giữ khi ghép
retry, không dùng subset manifest thay cho bản đầy đủ.

## Nghiệm thu Node và đối chiếu snapshot

```sh
node --import ./tests/net/register.mjs --test tests/gfx_xb4a_*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
```

Focused snapshot 29/29 trong 25,427 s; focused cuối **41/41**, không skip/todo,
wall 23,740 s (<90 s). Lệnh cuối giữ concurrency mặc định đúng yêu cầu;
`tests/final-focused.{log,json}` chứa command, exit và kết quả. Code/test/tool
của cây làm việc được đối chiếu byte với candidate đã kiểm, chỉ tài liệu hoàn
thiện sau đó.

Whole **root** suite chạy cùng lệnh serial, cùng reporter, trên hai cây cố định:
369 tệp snapshot →374 tệp candidate (`tests/*.test.mjs`, không đệ quy). Đây là
phạm vi whole-root đối chiếu XB4aFU, không nhận là đã chạy các suite server hoặc
mọi thư mục con. `tests/{snapshot,final}-root.{log,json}` lưu command/exit và
mọi event; `tests/comparison.json` so từng tên có đủ hierarchy và tên tệp.

| Cây | Tổng test | PASS | FAIL | SKIP | TODO | Wall s |
|---|---:|---:|---:|---:|---:|---:|
| Snapshot | 2301 | 2185 | 10 | 105 | 1 | 941,224 |
| Candidate | 2313 | 2198 | 9 | 105 | 1 | 991,750 |

**Gate theo tên PASS:** 0 lỗi mới, 0 tên cũ bị thiếu, 12/12 tên mới PASS. Exit
của cả hai lệnh root vẫn là 1 do lỗi có sẵn. Các lỗi theo tên được giữ:

| Tệp | Tên test | Snapshot | Candidate |
|---|---|---|---|
| `a9_trees.test.mjs` | `J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract` | FAIL | FAIL |
| `d5_brand.test.mjs` | `all shipped VI/EN keys and text are complete and intact` | FAIL | FAIL |
| `e10_hermetic_census.test.mjs` | `E10 every pinned Git, host or box input declares its environment contract` | FAIL | FAIL |
| `e15_vehicle_lamps.test.mjs` | `E15 allowed shader statements are pinned; interfaces and texture reads equal base` | FAIL | FAIL |
| `e3b_buildings.test.mjs` | `E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích` | FAIL | FAIL |
| `gfx_capture_gate.test.mjs` | `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures` | FAIL | FAIL |
| `gfx_patch_audit.test.mjs` | `X0a all static shader targets exist` | FAIL | FAIL |
| `j11_phone_fit.test.mjs` | `every J11 CSS rule excludes the desktop HUD` | FAIL | FAIL |
| `j12b_spots.test.mjs` | `two generator runs produce byte-identical checked-in outputs` | FAIL | FAIL |
| `j13b_ai.test.mjs` | `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms` | FAIL | PASS |

`a16a_facade.test.mjs :: facade texture memory acceptance: actual runtime TIER
2-3 must fit 22 MiB` là TODO từ snapshot, vẫn TODO, không tính vào 9/10 FAIL.
Budget CPU `j13b_ai` chỉ trượt ở snapshot; source liên quan không đổi, không
quy kết lần PASS cuối cho sửa sky. Giữ cả raw lỗi và số đo gốc. 105 SKIP giữ
nguyên số lượng, không được coi là kiểm chứng các đầu vào chưa có. Lần baseline
live-tree bị ngắt (`tests/interrupted-live-root.*`) không dùng để chấm gate.

Waterbfs **5/5**: Cửa sông Cấm, Bến Nghiêng Đồ Sơn, Hòn Dấu, Bến Cát Bà, Vịnh
Lan Hạ đều tới được; `waterbfs.log`, `water_debug.png`.

Bảy nhiệm vụ được tách thành bảy commit, thông điệp tiếng Việt và trailer
Co-Authored-By theo yêu cầu. Không thay module tích hợp game/XB4H; không dùng
SwiftShader để suy chất lượng art trên GPU thật. Điểm còn thiếu để phê duyệt
đầy đủ texture authored là 9 variant KTX2 nói trên.

STATUS: PARTIAL: 9/32 variant KTX2 dưới gate 34 dB, 5 cặp tiếp tục quarantine.
