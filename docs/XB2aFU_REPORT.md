# XB2aFU — vòng sửa sau review XB2a

Base: snapshot `fc20fe2`, noibo đã có XB2a. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước khi khảo sát; đủ bốn tiền điều kiện. Phạm vi chỉ kit/material emit/tool/test/docs được giao, không nối game, không đổi budget/share/radius hay JSON DESIGN. API đã hứa cho XB2b/XB2c giữ nguyên tên và chữ ký. Tài liệu nguồn: `docs/gfx/XB2_KITS.md`, báo cáo XB2a và XD2-f123/f456/f789/F10-12 + D3-K trong attach XB2-in. Attach không có tệp riêng tên `XB2a.md`; cách hiểu literal theo yêu cầu công việc và các nguồn có sẵn.

## Cap: trước và sau

Mẫu số toàn lõi là **44.056**, trong đó **43.919** nhà được gán kit. Số trước lấy từ báo cáo XB2a đã merge (giữ nguyên báo cáo lịch sử). Số sau là triangle **thực sau clipping**, kiểm bằng `tools/gfx/kit_cost.mjs --core-caps`. F123: `cap` vẫn là min(lod0Tris, Σ module.tris ở profile thấp) + allowance mặt tiền đã có; `capTris=moduleTris`, shell nằm riêng. Các family khác vẫn kiểm toàn nhà. `tris=shellTris+moduleTris` luôn dùng cho ngân sách cảnh. Đây là sửa phạm vi tính, không tăng trần.

| Profile | Trước: over/44.056 | Trước % | Sau: over/44.056 | Sau % | ≤0,5% |
| --- | --- | --- | --- | --- | --- |
| T3 | 128 | 0,29054 | 20 | 0,04540 | Đạt |
| T2 | 124 | 0,28146 | 23 | 0,05221 | Đạt |
| T2M | 13.822 | 31,37371 | 110 | 0,24968 | Đạt |
| T1 | 3.129 | 7,10232 | 79 | 0,17932 | Đạt |

Clipping cho module sở hữu mặt trước rồi cắt shell quanh nó; index coverage giữ polygon lồi gốc một lần, thay vì cắt tiếp theo mọi mảnh đã vỡ. Bỏ điểm thẳng hàng dư trước triangulation và bỏ mặt sau của jamb/sill nằm chìm trong tường. Miter lõm/tự gập ở cạnh RB rất ngắn được chia thành polygon lồi trước phép trừ; signed area tính quanh gốc cục bộ để tránh mất chính xác. Không ép mất part đã giữ ở tier thấp để qua cap.

Danh sách đầy đủ mọi nhà còn over-cap nằm ở phụ lục cuối và JSON ngoài repo. Không tính chúng là đạt riêng lẻ chỉ vì tỷ lệ toàn tập đạt.

## Token, openings và đèn

`f12.container`, `f12.hoarding` và shutter đang lấy token tôn mạ có metalness cao; ảnh token trở thành gần đen. Winding/normal qua kiểm tra. Fallback chuyển các phần sơn sang row dielectric sẵn có và màu trung bình riêng; `x.matte` giữ fallback fibrocement trung tính. `budget.tokenFallbacks=false` trả về row catalogue để dùng art đã ingest; không sửa catalogue hay nới số material/program.

Opening token dùng lại mặt cửa sổ hiện có làm mặt nội thất/emit, albedo tuyến tính khoảng **0,201** (`#7B7C7D`), bỏ pane opaque trùng. T1 reveal phẳng cả cửa kit, slot D3-K và kiosk. Đường art T3/T2/T2M vẫn có thể dùng card lùi 0,05 m bằng `budget.windowTokens=false`; T1 dùng mặt nhìn thấy vì cut là opaque. Emit opaque phải **ghi depth**: probe cận cảnh đã bắt được lỗi tường trong/sau vẽ đè khi depthWrite=false. Màu cửa sổ không thừa kế tint sơn tường nữa.

Villa dùng làm văn phòng tắt cửa sổ và đèn phụ lúc 19:00. Có unit rules/gain cho crown/bar/obstacle, temple hall/lantern/candle/flood/festival, civic flood/canopy và soffit petrol. Đèn obstacle 1 Hz, duty 50%, T1 sáng đều. Hall 0,35, festival 0,6; lễ nhận `festival`, `gameDay % 15 == 0` hoặc `tetWindow`. Cleaning floors dùng identity toàn nhà qua massing split. Đèn phụ không nhân curtain của cửa sổ. F10 TV lấy tần số ổn định 0,5–2 Hz; f123 giữ 0,3 Hz.

Mặt sign backlit/front-lit dùng đúng geometry cũ; LED chase 0,6 m/s trên T2M/T2/T3, T1 đứng yên. `kitFX` được giữ nguyên qua batch/merged. `shopLightGrid` trả record spill lux×0,6 và sign backlit 0,5×scheme bg, tối đa 3 splat/front; T1 giữ pool card. Petrol trả một area record radius 0,9×đường chéo, lịch 05:30–22:30 hoặc 30% mở 24h. Record vẫn inert, không cấp PointLight, không có importer game.

## Placement và phần còn mở

Mái hip footprint lồi (kể cả thang/ngũ giác, hai winding và cạnh thẳng hàng liên tiếp) dùng straight skeleton giải tích equal-speed: giao các mặt phẳng offset của cạnh, không lấy mẫu. Các cạnh collinear cùng plane chỉ sở hữu một facet; regression diện tích 80 m² không còn lặp thành 96 m². Có kiểm area phủ và độ dốc mặt theo cạnh gốc. Footprint lõm vẫn dùng fallback ghi rõ `finite-edge-distance-fallback`; chưa có tổng quát sự kiện tách wavefront, không nhận là straight skeleton.

Đã đặt thêm balcony/console/pilaster/string course/parapet của French shop, quoin/veranda villa, cornice/fin/stair civic, crown members, burner/stone lantern/gate members/ridge ornament của temple. Các selector collective=6, highrise pattern=3/.5 spandrel, cap divisor=3,8 m và selector shop/roof/clutter/night bổ sung có tên/citation hoặc nhãn provisional trong `KIT_RENDER`. Module expressions giữ nguyên trong JSON nguồn.

Còn mở: compound nhiều hall và helper roof/stupa tổng quát; parcel boundary cho villa, French retrofit/projecting wings; subtype crown silhouettes đầy đủ; warehouse yard, civic pavilions, market dressing, scaffold/crane/yard F12; phân bố decal/clutter đầy đủ. Một số prose đèn cũ vẫn mở: leakage/bulb tầng trệt, altar F4, nhiệt độ màu chi tiết, warehouse auxiliary lights, facade/gate/curtain F11, full subkit F12. Light-grid ingestion/propagation do XB4c; không thể nghiệm thu art/atlas chưa ingest bằng token. Hai numeric-p bị ghi đè ở JSON DESIGN vẫn giữ recovery như XB2a. Không sửa nguồn ngoài allowlist.

## Kiểm chứng và bằng chứng

Evidence root: `/work/evidence/xb2afu/`. Node 24.21.0, Chromium 156, Playwright-core 1.48.2, SwiftShader CPU. Chỉ dùng browser cho chức năng/shader/ảnh/count; không kết luận FPS, frame-time hay hiệu năng GPU. Các ảnh đã xem trực tiếp: kit sheet trước/sau, street T3, close-up đêm T3/T1.

Các tệp `cost.json` lớn trong evidence đã nén thành `cost.json.gz`; tên trong lệnh dưới là đường dẫn lúc sinh số đo. `final/compressed-json.json` lưu kích thước và SHA-256 bản thô; giải nén gzip khôi phục đúng byte.

- Nền: **36/36** test xanh (`before/tests.log`); probe cũ không có gate tương phản/cận cảnh; cost views nền exit 0. Các tỷ lệ over-cap nền toàn lõi là số XB2a lịch sử, không trộn với subset 47 views.
- Lệnh suite: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2a_*.test.mjs`; **45/45 đạt**, 0 fail/skip/cancel (`final/tests.log`, exit 0). Chín test follow-up kiểm scope cap/count thật, clipping/miter, tone/reveal, fallback F12, skeleton, placement/orientation và lịch/animation/grid; mỗi band dùng 10.000 identity, sai số ≤1,5 điểm phần trăm.
- `node tools/gfx/kit_plan.mjs --core --out /work/evidence/xb2afu/plan-run{1,2}.js`: mỗi lần kiểm **44.056**, mismatch=0; hai tệp byte-equal và giống plan đang commit, SHA-256 `9ecc213e6b7c854ade88e5a8404db336d01e5e4b66c7f568040313968ad0c594`.
- `node tools/gfx/kit_hashes.mjs --out /work/evidence/xb2afu/final/hash{1,2}.json`: hai lần độc lập byte-equal và giống fixture đã cập nhật, 2.485 byte, SHA-256 `fdf818ac24f00ef039313d04f0d5e6482499a7126922d2c51c166dedbf5148b9`. Fixture được sinh lại từ tool, không sửa hash bằng tay.
- `node tools/gfx/kit_cost.mjs --all --out /work/evidence/xb2afu/final/cost.json`: **exit 0**, cả năm profile đạt, 39 view chuẩn/mở rộng + 8 golden, main và analytic shadows; chưa tính LOD1/2, chưa phải shadow GPU pass. Bảng cuối bên dưới.
- `node tools/gfx/kit_cost.mjs --core-caps --out /work/evidence/xb2afu/core-caps-final.json`: toàn lõi, mọi profile, kiểm nesting actual part keys; count-only đi cùng đường clipping/triangulation với upload, test so với buffers thật. **exit 0**, cả bốn profile ≤0,5%; 0 lỗi nesting qua ba cặp tier trên 43.919 nhà được gán kit. Mỗi profile có 3.954 mái hip dùng skeleton lồi và 574 footprint dùng fallback lõm đã gắn nhãn.
- `node tools/qa/gfx/xb2a_probe.mjs --sheet --out /work/evidence/xb2afu/final/probe`: **exit 0**, 0 pageerror/request/shader error. Mỗi bộ **240.000** window-hour và family-rule comparisons thật GLSL có **0** state/colour/curtain mismatch; bộ family gồm 14 trường hợp. Batched/merged có max pixel diff=0 và count parity đạt. Programs T3/T2/T2M/T1/T0 = **8/8/8/5/4**, delta sau warm=0. Cả **28/28 elevation** qua percentile 2–98 foreground range >0,03, bỏ background. Cận cảnh T3/T1 eyeR=12 m đều có cửa sổ logical-lit và pixel sáng hơn khi tắt emit; xem bảng dưới.
- Rà cuối crown: dải emit dùng frame của từng mặt nhà, không dùng chung frame mặt trước. Soffit là fixture, không nhân hệ số curtain. `final/review-counts.json` kiểm toàn bộ 79 công trình lõi thuộc hai family bị ảnh hưởng × 4 profile: counts/cap/part keys không đổi. Sửa collinear skeleton không có candidate đổi facet trong footprint lõi (`final/collinear-counts.json`); regression tổng hợp có test diện tích. Đối chiếu này xác nhận audit toàn lõi dùng đúng số triangle của bản cuối; suite cuối đã chạy lại sau sửa.
- Static isolation kiểm pure modules (kể cả skeleton), importer ngoài khối mới, brands; diff chỉ trong allowlist, KNOWLEDGE append-only. Đối chiếu nội dung base giữ nguyên **30 chữ ký hàm export** (`final/source-manifest.json`), gồm các API đã hứa cho XB2b/XB2c. Không cài dependency, không thêm asset/symlink hay tệp bị cấm.

Các vòng lỗi trung gian được giữ trong evidence: shader close-up trước sửa depth, clip face tự gập, audit trước coalescing/loại mặt khuất. Chúng không phải kết quả cuối.

### Ngân sách 47 góc nhìn

Worst calls và worst triangles có thể thuộc hai góc nhìn khác nhau; bytes là tổng buffer của view lớn nhất, không phải resident toàn thành phố. Limits giữ nguyên `budget.js`; T0 chỉ so tổng vì không có kit share.

| Profile | Worst calls / limit | Worst tris / limit | Max bytes/view |
| --- | --- | --- | --- |
| T3 | 51 / 227,5 | 388.504 / 2.100.000 | 17.565.750 |
| T2 | 40 / 175 | 242.400 / 1.400.000 | 10.826.037 |
| T2M | 22 / 91 | 52.816 / 630.000 | 4.329.717 |
| T1 | 10 / 63 | 11.056 / 350.000 | 1.785.255 |
| T0 | 0 / 120 | 0 / 400.000 | 0 |

### Probe tương phản và đèn cận cảnh

F12 T3/T1 có range **0,041110 / 0,043631** (trước gần đen); đây cũng là hai range thấp nhất của sheet, đều trên 0,03. T3 giữ 64 tris, T1 còn 58 tris sau flatten reveal. Mọi range/pixel count nằm trong `final/probe/probe.json → sheetLegend`, ảnh `kit_sheet.png` đã xem trực tiếp.

| Profile | eyeR | Luminance emit bật | Emit tắt | Chênh lệch | Cửa sổ sáng thấy được |
| --- | --- | --- | --- | --- | --- |
| T3 | 12 m | 179,4046 | 51,0722 | 128,3324 | Có |
| T1 | 12 m | 179,4046 | 51,0722 | 128,3324 | Có |

Luminance là số đo chức năng pixel 8-bit của cùng scene/camera trên SwiftShader, không phải chứng nhận màu/quang học phần cứng. Ảnh `T3_night_close.png` và `T1_night_close.png` nằm trong `final/probe/`.

## Danh sách over-cap toàn lõi

Nguồn: `core-caps-final.json → coreCaps.profiles[].overCap`; index bắt đầu từ 0. Mọi ngoại lệ đều được liệt kê, không cắt danh sách. Scope `modules` chỉ tính module; scope `building` tính tổng nhà. Cap thập phân được hiển thị tối đa 6 chữ số sau dấu chấm; JSON giữ đủ precision.

Lý do `S`: shell tự nó đã vượt cap frontage; `M`: module mandatory/nested và clipping vượt module cap; `B`: tổng shell + module mandatory/nested sau clipping vượt cap nhà. Các ngoại lệ giữ nguyên cap gốc.

### T3 — 20/44056 (0.04540%)

civic: 18, collective_old: 1, tube_90s: 1. Nesting failures: 0.

| Index | Building ID | Family | Total tris | Shell tris | Module tris | Cap tris | Cap | Scope | Lý do |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 312 | `rb:27780:-1016:-8332` | civic | 12316 | 3386 | 8930 | 12316 | 7787.078841 | building | B |
| 467 | `rb:37077:-728:-7635` | civic | 3248 | 1194 | 2054 | 3248 | 2710.586493 | building | B |
| 663 | `rb:34380:8099:-7158` | civic | 38608 | 13526 | 25082 | 38608 | 34831.030145 | building | B |
| 879 | `rb:25854:15859:-6289` | civic | 9104 | 3326 | 5778 | 9104 | 1860.305318 | building | S |
| 1914 | `rb:37304:15969:-3402` | civic | 31443 | 16673 | 14770 | 31443 | 22442.041421 | building | B |
| 2060 | `rb:30805:-1666:-3020` | civic | 1868 | 1390 | 478 | 1868 | 1845.537615 | building | B |
| 2477 | `rb:26764:1798:-2346` | civic | 23720 | 8214 | 15506 | 23720 | 17327.863375 | building | B |
| 2887 | `rb:24596:6007:-1645` | collective_old | 40850 | 13034 | 27816 | 40850 | 35000 | building | B |
| 3228 | `rb:50691:-52:-1284` | tube_90s | 7752 | 3380 | 4372 | 4372 | 2600 | modules | M |
| 4952 | `rb:43933:7517:2286` | civic | 3880 | 1778 | 2102 | 3880 | 3500.766664 | building | B |
| 5968 | `rb:49616:-9454:4691` | civic | 43603 | 22801 | 20802 | 43603 | 8462.996954 | building | S |
| 6782 | `rb:65293:6558:5716` | civic | 10496 | 7750 | 2746 | 10496 | 7362.680867 | building | S |
| 7093 | `rb:52790:7922:6878` | civic | 17404 | 4506 | 12898 | 17404 | 7475.009046 | building | B |
| 9878 | `rb:51513:9466:13436` | civic | 38111 | 27721 | 10390 | 38111 | 10671.893872 | building | S |
| 14760 | `rb:54636:9172:-4665` | civic | 1580 | 1158 | 422 | 1580 | 1390.496253 | building | B |
| 18325 | `rb:44139:757:-2431` | civic | 14114 | 4982 | 9132 | 14114 | 13378.501825 | building | B |
| 20127 | `rb:62103:5335:-1217` | civic | 5741 | 2015 | 3726 | 5741 | 2966.490505 | building | B |
| 21766 | `rb:13035:3625:170` | civic | 4776 | 1734 | 3042 | 4776 | 2434.504711 | building | B |
| 30939 | `rb:36540:5263:6358` | civic | 41383 | 14401 | 26982 | 41383 | 13635.512921 | building | S |
| 33260 | `rb:22449:-7062:8412` | civic | 3914 | 1422 | 2492 | 3914 | 3434.487181 | building | B |

### T2 — 23/44056 (0.05221%)

civic: 21, collective_old: 1, tube_90s: 1. Nesting failures: 0.

| Index | Building ID | Family | Total tris | Shell tris | Module tris | Cap tris | Cap | Scope | Lý do |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 312 | `rb:27780:-1016:-8332` | civic | 11164 | 3386 | 7778 | 11164 | 7787.078841 | building | B |
| 467 | `rb:37077:-728:-7635` | civic | 3248 | 1194 | 2054 | 3248 | 2360.586493 | building | B |
| 599 | `rb:34524:-957:-7046` | civic | 14448 | 5338 | 9110 | 14448 | 12925.418647 | building | B |
| 663 | `rb:34380:8099:-7158` | civic | 38608 | 13526 | 25082 | 38608 | 34831.030145 | building | B |
| 879 | `rb:25854:15859:-6289` | civic | 9104 | 3326 | 5778 | 9104 | 1860.305318 | building | S |
| 1334 | `rb:65423:-9043:-4512` | civic | 3118 | 1134 | 1984 | 3118 | 2900 | building | B |
| 1914 | `rb:37304:15969:-3402` | civic | 31443 | 16673 | 14770 | 31443 | 22442.041421 | building | B |
| 2060 | `rb:30805:-1666:-3020` | civic | 1868 | 1390 | 478 | 1868 | 1845.537615 | building | B |
| 2477 | `rb:26764:1798:-2346` | civic | 23720 | 8214 | 15506 | 23720 | 17327.863375 | building | B |
| 2887 | `rb:24596:6007:-1645` | collective_old | 40814 | 13030 | 27784 | 40814 | 33250 | building | B |
| 3228 | `rb:50691:-52:-1284` | tube_90s | 7744 | 3380 | 4364 | 4364 | 2600 | modules | M |
| 4952 | `rb:43933:7517:2286` | civic | 3880 | 1778 | 2102 | 3880 | 3500.766664 | building | B |
| 5968 | `rb:49616:-9454:4691` | civic | 43603 | 22801 | 20802 | 43603 | 8462.996954 | building | S |
| 6782 | `rb:65293:6558:5716` | civic | 10496 | 7750 | 2746 | 10496 | 7362.680867 | building | S |
| 7093 | `rb:52790:7922:6878` | civic | 15740 | 4506 | 11234 | 15740 | 7475.009046 | building | B |
| 9878 | `rb:51513:9466:13436` | civic | 38111 | 27721 | 10390 | 38111 | 10671.893872 | building | S |
| 14760 | `rb:54636:9172:-4665` | civic | 1580 | 1158 | 422 | 1580 | 1390.496253 | building | B |
| 18325 | `rb:44139:757:-2431` | civic | 14114 | 4982 | 9132 | 14114 | 13378.501825 | building | B |
| 20127 | `rb:62103:5335:-1217` | civic | 5741 | 2015 | 3726 | 5741 | 2616.490505 | building | B |
| 21766 | `rb:13035:3625:170` | civic | 4776 | 1734 | 3042 | 4776 | 2434.504711 | building | B |
| 26604 | `rb:12685:-9669:3770` | civic | 2972 | 1088 | 1884 | 2972 | 2967.498749 | building | B |
| 30939 | `rb:36540:5263:6358` | civic | 41383 | 14401 | 26982 | 41383 | 11885.512921 | building | S |
| 33260 | `rb:22449:-7062:8412` | civic | 3840 | 1406 | 2434 | 3840 | 3084.487181 | building | B |

### T2M — 110/44056 (0.24968%)

civic: 80, fr_shop: 6, tube_90s: 16, tube_new: 1, tube_old: 7. Nesting failures: 0.

| Index | Building ID | Family | Total tris | Shell tris | Module tris | Cap tris | Cap | Scope | Lý do |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 210 | `rb:6243:-2785:-8618` | civic | 433 | 287 | 146 | 433 | 369.16417 | building | B |
| 312 | `rb:27780:-1016:-8332` | civic | 8860 | 3386 | 5474 | 8860 | 3028.308438 | building | S |
| 335 | `rb:48053:3537:-7840` | civic | 5653 | 1147 | 4506 | 5653 | 3845.416854 | building | B |
| 405 | `rb:6579:14086:-8213` | civic | 3967 | 1381 | 2586 | 3967 | 3366.651901 | building | B |
| 467 | `rb:37077:-728:-7635` | civic | 3248 | 1194 | 2054 | 3248 | 1085.228081 | building | S |
| 468 | `rb:36731:-687:-7577` | civic | 840 | 320 | 520 | 840 | 752.701319 | building | B |
| 599 | `rb:34524:-957:-7046` | civic | 13988 | 5246 | 8742 | 13988 | 5862.662807 | building | B |
| 623 | `rb:61155:2028:-6975` | tube_90s | 256 | 104 | 152 | 152 | 144 | modules | M |
| 663 | `rb:34380:8099:-7158` | civic | 38608 | 13526 | 25082 | 38608 | 13545.400612 | building | B |
| 720 | `rb:15412:14882:-6780` | civic | 554 | 552 | 2 | 554 | 359.072894 | building | S |
| 827 | `rb:14345:6270:-6449` | civic | 16535 | 12053 | 4482 | 16535 | 8384.714461 | building | S |
| 846 | `rb:1594:10593:-5949` | civic | 21498 | 11408 | 10090 | 21498 | 14000 | building | B |
| 879 | `rb:25854:15859:-6289` | civic | 9104 | 3326 | 5778 | 9104 | 723.452068 | building | S |
| 958 | `rb:46536:1342:-5566` | fr_shop | 118 | 86 | 32 | 32 | 30 | modules | M |
| 1056 | `rb:55261:-16043:-5081` | tube_old | 327 | 131 | 196 | 196 | 192 | modules | M |
| 1334 | `rb:65423:-9043:-4512` | civic | 3012 | 1110 | 1902 | 3012 | 1295 | building | B |
| 1914 | `rb:37304:15969:-3402` | civic | 31443 | 16673 | 14770 | 31443 | 8727.460552 | building | S |
| 2060 | `rb:30805:-1666:-3020` | civic | 1868 | 1390 | 478 | 1868 | 717.709073 | building | S |
| 2267 | `rb:37250:-15817:-2514` | tube_90s | 294 | 145 | 149 | 149 | 144 | modules | M |
| 2473 | `rb:43887:-25:-2525` | civic | 2073 | 777 | 1296 | 2073 | 1277.678574 | building | B |
| 2477 | `rb:26764:1798:-2346` | civic | 23720 | 8214 | 15506 | 23720 | 6738.613535 | building | S |
| 2594 | `rb:59746:15247:-2377` | civic | 6500 | 4706 | 1794 | 6500 | 3241.09389 | building | S |
| 3228 | `rb:50691:-52:-1284` | tube_90s | 7728 | 3380 | 4348 | 4348 | 2600 | modules | M |
| 3830 | `rb:3049:557:196` | civic | 3889 | 1455 | 2434 | 3889 | 2283.61758 | building | B |
| 3972 | `rb:38780:17217:194` | civic | 9186 | 3244 | 5942 | 9186 | 6482.184961 | building | B |
| 4402 | `rb:58197:-14301:1251` | tube_90s | 293 | 147 | 146 | 146 | 144 | modules | M |
| 4539 | `rb:42012:-4133:1297` | tube_old | 286 | 92 | 194 | 194 | 192 | modules | M |
| 4735 | `rb:36126:-10483:2372` | tube_old | 258 | 112 | 146 | 146 | 144 | modules | M |
| 4952 | `rb:43933:7517:2286` | civic | 3880 | 1778 | 2102 | 3880 | 1361.409258 | building | S |
| 5112 | `rb:39973:-3583:2574` | civic | 838 | 380 | 458 | 838 | 690.531434 | building | B |
| 5113 | `rb:55996:-3537:2543` | civic | 2097 | 809 | 1288 | 2097 | 1464.447694 | building | B |
| 5968 | `rb:49616:-9454:4691` | civic | 43603 | 22801 | 20802 | 43603 | 3291.165482 | building | S |
| 6307 | `rb:2605:-9447:5234` | civic | 15420 | 11204 | 4216 | 15420 | 12116.604939 | building | B |
| 6488 | `rb:6891:3759:5094` | civic | 1220 | 444 | 776 | 1220 | 1125.449938 | building | B |
| 6530 | `rb:10394:13249:5419` | civic | 22324 | 7958 | 14366 | 22324 | 14000 | building | B |
| 6664 | `rb:49032:-6364:6113` | civic | 8106 | 3604 | 4502 | 8106 | 8052.205328 | building | B |
| 6782 | `rb:65293:6558:5716` | civic | 10496 | 7750 | 2746 | 10496 | 2863.264782 | building | S |
| 6790 | `rb:61523:12119:5832` | civic | 19276 | 10226 | 9050 | 19276 | 10895.974116 | building | B |
| 7091 | `rb:59879:6870:6734` | civic | 14197 | 10275 | 3922 | 14197 | 14000 | building | B |
| 7093 | `rb:52790:7922:6878` | civic | 12412 | 4506 | 7906 | 12412 | 2906.947962 | building | S |
| 7269 | `rb:32959:-3067:7188` | civic | 1373 | 741 | 632 | 1373 | 701.965829 | building | S |
| 7736 | `rb:36325:9462:8022` | civic | 5409 | 1343 | 4066 | 5409 | 3552.501547 | building | B |
| 8832 | `rb:10482:8194:10519` | civic | 12397 | 4415 | 7982 | 12397 | 10433.764004 | building | B |
| 9280 | `rb:5817:9190:11485` | civic | 5590 | 820 | 4770 | 5590 | 3471.75226 | building | B |
| 9616 | `rb:62108:1430:13208` | civic | 6236 | 2960 | 3276 | 6236 | 6112.416345 | building | B |
| 9878 | `rb:51513:9466:13436` | civic | 38111 | 27721 | 10390 | 38111 | 4150.18095 | building | S |
| 11868 | `rb:15347:8501:-8155` | tube_90s | 289 | 109 | 180 | 180 | 170 | modules | M |
| 12291 | `rb:31250:264:-7230` | fr_shop | 85 | 55 | 30 | 30 | 28 | modules | M |
| 12739 | `rb:23088:-1478:-7140` | tube_old | 409 | 263 | 146 | 146 | 144 | modules | M |
| 12758 | `rb:28960:-375:-6608` | civic | 1454 | 540 | 914 | 1454 | 707.00095 | building | B |
| 13278 | `rb:47428:-2724:-6021` | fr_shop | 133 | 63 | 70 | 70 | 66 | modules | M |
| 13309 | `rb:22371:-1092:-6098` | civic | 4674 | 2152 | 2522 | 4674 | 2901.50246 | building | B |
| 13472 | `rb:33306:5581:-6307` | civic | 6544 | 2286 | 4258 | 6544 | 2618.006025 | building | B |
| 13480 | `rb:61659:4989:-6038` | civic | 3548 | 1266 | 2282 | 3548 | 3043.250843 | building | B |
| 14081 | `rb:21469:4556:-5520` | civic | 4850 | 654 | 4196 | 4850 | 4697.000624 | building | B |
| 14095 | `rb:36857:5007:-5410` | civic | 4328 | 3150 | 1178 | 4328 | 3779.998586 | building | B |
| 14401 | `rb:62576:-9252:-4948` | civic | 1280 | 942 | 338 | 1280 | 1207.499497 | building | B |
| 14476 | `rb:1800:-5710:-4865` | civic | 1368 | 742 | 626 | 1368 | 1279.254569 | building | B |
| 14477 | `rb:65527:-5301:-5022` | civic | 2206 | 1004 | 1202 | 2206 | 2068.497838 | building | B |
| 14541 | `rb:62501:172:-4773` | civic | 1387 | 511 | 876 | 1387 | 1181.249931 | building | B |
| 14672 | `rb:11306:5068:-4683` | civic | 919 | 347 | 572 | 919 | 733.248078 | building | B |
| 14724 | `rb:47577:8452:-5102` | tube_old | 248 | 102 | 146 | 146 | 144 | modules | M |
| 14760 | `rb:54636:9172:-4665` | civic | 1580 | 1158 | 422 | 1580 | 540.748543 | building | S |
| 15276 | `rb:56431:-8994:-4505` | civic | 2274 | 1232 | 1042 | 2274 | 908.25799 | building | S |
| 15719 | `rb:42822:9342:-4104` | civic | 10340 | 3650 | 6690 | 10340 | 4443.24586 | building | B |
| 15723 | `rb:19780:8880:-4282` | fr_shop | 94 | 62 | 32 | 32 | 30 | modules | M |
| 16278 | `rb:14434:-4227:-3702` | tube_90s | 333 | 157 | 176 | 176 | 170 | modules | M |
| 16408 | `rb:7141:1931:-3669` | fr_shop | 170 | 108 | 62 | 62 | 58 | modules | M |
| 18325 | `rb:44139:757:-2431` | civic | 14114 | 4982 | 9132 | 14114 | 5202.75071 | building | B |
| 18327 | `rb:54695:517:-2298` | civic | 3435 | 1181 | 2254 | 3435 | 2206.749512 | building | B |
| 18353 | `rb:47771:2602:-2490` | fr_shop | 94 | 64 | 30 | 30 | 28 | modules | M |
| 18996 | `rb:51465:-7542:-1652` | tube_new | 292 | 116 | 176 | 176 | 170 | modules | M |
| 19147 | `rb:42434:-2476:-1600` | civic | 2306 | 1212 | 1094 | 2306 | 1833.999079 | building | B |
| 19241 | `rb:7909:721:-1927` | civic | 4422 | 2020 | 2402 | 4422 | 3258.499556 | building | B |
| 20127 | `rb:62103:5335:-1217` | civic | 5741 | 2015 | 3726 | 5741 | 1184.746307 | building | S |
| 20846 | `rb:65467:953:-621` | tube_90s | 386 | 238 | 148 | 148 | 144 | modules | M |
| 21766 | `rb:13035:3625:170` | civic | 4776 | 1734 | 3042 | 4776 | 946.751832 | building | S |
| 21772 | `rb:65142:4122:-65` | civic | 6166 | 2200 | 3966 | 6166 | 6042.751666 | building | B |
| 21785 | `rb:19329:4735:22` | civic | 5476 | 2874 | 2602 | 5476 | 5174.748907 | building | B |
| 22296 | `rb:61545:-15160:637` | tube_90s | 361 | 211 | 150 | 150 | 144 | modules | M |
| 22465 | `rb:1143:-8889:520` | civic | 5606 | 1956 | 3650 | 5606 | 3375.751339 | building | B |
| 23508 | `rb:59141:-6528:1287` | tube_old | 266 | 70 | 196 | 196 | 192 | modules | M |
| 24362 | `rb:47631:-7881:2157` | civic | 2060 | 772 | 1288 | 2060 | 1347.499558 | building | B |
| 24647 | `rb:21136:7518:2380` | civic | 1156 | 290 | 866 | 1156 | 705.253995 | building | B |
| 25383 | `rb:20462:6921:3002` | civic | 1035 | 565 | 470 | 1035 | 629.998325 | building | B |
| 26136 | `rb:13197:2887:3554` | civic | 730 | 416 | 314 | 730 | 678.998212 | building | B |
| 26604 | `rb:12685:-9669:3770` | civic | 2898 | 1072 | 1826 | 2898 | 1321.249514 | building | B |
| 26605 | `rb:2377:-9253:3687` | civic | 1558 | 586 | 972 | 1558 | 1466.505783 | building | B |
| 26606 | `rb:59895:-9193:3689` | civic | 2519 | 927 | 1592 | 2519 | 1406.998122 | building | B |
| 26831 | `rb:33237:-3980:4305` | tube_90s | 414 | 218 | 196 | 196 | 192 | modules | M |
| 27499 | `rb:57024:-9130:4571` | civic | 10256 | 3566 | 6690 | 10256 | 5720.753209 | building | B |
| 30449 | `rb:27023:-7741:6815` | tube_90s | 355 | 205 | 150 | 150 | 144 | modules | M |
| 30913 | `rb:27568:4261:6574` | tube_90s | 359 | 185 | 174 | 174 | 170 | modules | M |
| 30939 | `rb:36540:5263:6358` | civic | 41383 | 14401 | 26982 | 41383 | 5458.255025 | building | S |
| 31598 | `rb:11156:-4376:7457` | civic | 1742 | 960 | 782 | 1742 | 1254.752303 | building | B |
| 31662 | `rb:10632:-2245:7506` | civic | 4264 | 1862 | 2402 | 4264 | 3382.747128 | building | B |
| 31879 | `rb:35779:4228:7224` | civic | 4922 | 554 | 4368 | 4922 | 4642.749126 | building | B |
| 31889 | `rb:46329:3685:7096` | civic | 1944 | 726 | 1218 | 1944 | 1431.504757 | building | B |
| 32892 | `rb:59890:6308:7963` | civic | 2312 | 510 | 1802 | 2312 | 1154.997373 | building | B |
| 32893 | `rb:7040:6323:7915` | civic | 1107 | 427 | 680 | 1107 | 899.494619 | building | B |
| 33260 | `rb:22449:-7062:8412` | civic | 3840 | 1406 | 2434 | 3840 | 1366.745015 | building | S |
| 34379 | `rb:5609:-1043:9418` | civic | 3302 | 1172 | 2130 | 3302 | 2023.000778 | building | B |
| 34544 | `rb:15097:4178:9388` | tube_90s | 416 | 222 | 194 | 194 | 192 | modules | M |
| 35255 | `rb:51030:-940:9649` | civic | 7466 | 3892 | 3574 | 7466 | 6522.248065 | building | B |
| 37712 | `rb:12983:-9964:11904` | tube_90s | 380 | 205 | 175 | 175 | 170 | modules | M |
| 38809 | `rb:29033:-7825:12145` | tube_90s | 349 | 203 | 146 | 146 | 144 | modules | M |
| 39493 | `rb:46434:7696:12491` | tube_old | 257 | 159 | 98 | 98 | 96 | modules | M |
| 40120 | `rb:51510:943:13042` | civic | 2724 | 1474 | 1250 | 2724 | 1335.251891 | building | S |
| 41441 | `rb:24357:-6976:13967` | tube_90s | 439 | 290 | 149 | 149 | 144 | modules | M |
| 42787 | `rb:18843:-4479:15643` | tube_90s | 317 | 169 | 148 | 148 | 144 | modules | M |

### T1 — 79/44056 (0.17932%)

civic: 76, f12_roadside: 1, fr_shop: 2. Nesting failures: 0.

| Index | Building ID | Family | Total tris | Shell tris | Module tris | Cap tris | Cap | Scope | Lý do |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 210 | `rb:6243:-2785:-8618` | civic | 359 | 317 | 42 | 359 | 184.582085 | building | S |
| 312 | `rb:27780:-1016:-8332` | civic | 7420 | 3386 | 4034 | 7420 | 1514.154219 | building | S |
| 335 | `rb:48053:3537:-7840` | civic | 3009 | 1775 | 1234 | 3009 | 1922.708427 | building | B |
| 405 | `rb:6579:14086:-8213` | civic | 3287 | 1381 | 1906 | 3287 | 1683.325951 | building | B |
| 467 | `rb:37077:-728:-7635` | civic | 1537 | 1049 | 488 | 1537 | 592.61404 | building | S |
| 468 | `rb:36731:-687:-7577` | civic | 414 | 262 | 152 | 414 | 376.35066 | building | B |
| 599 | `rb:34524:-957:-7046` | civic | 6831 | 4759 | 2072 | 6831 | 3181.331404 | building | S |
| 663 | `rb:34380:8099:-7158` | civic | 18429 | 12487 | 5942 | 18429 | 6772.700306 | building | S |
| 720 | `rb:15412:14882:-6780` | civic | 554 | 552 | 2 | 554 | 179.536447 | building | S |
| 827 | `rb:14345:6270:-6449` | civic | 6935 | 5653 | 1282 | 6935 | 4192.357231 | building | S |
| 846 | `rb:1594:10593:-5949` | civic | 8924 | 7370 | 1554 | 8924 | 7000 | building | S |
| 878 | `rb:1642:15064:-6133` | civic | 499 | 497 | 2 | 499 | 286.615852 | building | S |
| 879 | `rb:25854:15859:-6289` | civic | 4126 | 2756 | 1370 | 4126 | 361.726034 | building | S |
| 1334 | `rb:65423:-9043:-4512` | civic | 1446 | 994 | 452 | 1446 | 697.5 | building | S |
| 1914 | `rb:37304:15969:-3402` | civic | 13221 | 10947 | 2274 | 13221 | 4363.730276 | building | S |
| 2060 | `rb:30805:-1666:-3020` | civic | 848 | 710 | 138 | 848 | 358.854536 | building | S |
| 2473 | `rb:43887:-25:-2525` | civic | 999 | 667 | 332 | 999 | 688.839287 | building | B |
| 2477 | `rb:26764:1798:-2346` | civic | 11232 | 7558 | 3674 | 11232 | 3369.306767 | building | S |
| 2594 | `rb:59746:15247:-2377` | civic | 2660 | 2146 | 514 | 2660 | 1620.546945 | building | S |
| 3830 | `rb:3049:557:196` | civic | 1888 | 1232 | 656 | 1888 | 1241.80879 | building | B |
| 3972 | `rb:38780:17217:194` | civic | 4356 | 2956 | 1400 | 4356 | 3241.09248 | building | B |
| 4952 | `rb:43933:7517:2286` | civic | 1940 | 1378 | 562 | 1940 | 680.704629 | building | S |
| 5112 | `rb:39973:-3583:2574` | civic | 718 | 380 | 338 | 718 | 345.265717 | building | S |
| 5113 | `rb:55996:-3537:2543` | civic | 1083 | 751 | 332 | 1083 | 782.223847 | building | B |
| 5968 | `rb:49616:-9454:4691` | civic | 17967 | 14765 | 3202 | 17967 | 1645.582741 | building | S |
| 6307 | `rb:2605:-9447:5234` | civic | 6390 | 5184 | 1206 | 6390 | 6058.30247 | building | B |
| 6488 | `rb:6891:3759:5094` | civic | 620 | 378 | 242 | 620 | 612.724969 | building | B |
| 6530 | `rb:10394:13249:5419` | civic | 10634 | 7230 | 3404 | 10634 | 7000 | building | S |
| 6664 | `rb:49032:-6364:6113` | civic | 4056 | 2854 | 1202 | 4056 | 4026.102664 | building | B |
| 6782 | `rb:65293:6558:5716` | civic | 4616 | 3830 | 786 | 4616 | 1431.632391 | building | S |
| 6790 | `rb:61523:12119:5832` | civic | 7990 | 6596 | 1394 | 7990 | 5447.987058 | building | S |
| 7093 | `rb:52790:7922:6878` | civic | 10332 | 4506 | 5826 | 10332 | 1453.473981 | building | S |
| 7269 | `rb:32959:-3067:7188` | civic | 801 | 631 | 170 | 801 | 350.982915 | building | S |
| 7736 | `rb:36325:9462:8022` | civic | 2985 | 1887 | 1098 | 2985 | 1776.250773 | building | S |
| 8832 | `rb:10482:8194:10519` | civic | 5895 | 4003 | 1892 | 5895 | 5216.882002 | building | B |
| 9280 | `rb:5817:9190:11485` | civic | 2724 | 1442 | 1282 | 2724 | 1735.87613 | building | B |
| 9616 | `rb:62108:1430:13208` | civic | 3338 | 2438 | 900 | 3338 | 3056.208172 | building | B |
| 9878 | `rb:51513:9466:13436` | civic | 15851 | 12881 | 2970 | 15851 | 2075.090475 | building | S |
| 11658 | `rb:50411:-1512:-7955` | f12_roadside | 2742 | 100 | 2642 | 2742 | 2000 | building | B |
| 12125 | `rb:31135:-5809:-7653` | civic | 2856 | 1174 | 1682 | 2856 | 2158.623322 | building | B |
| 12758 | `rb:28960:-375:-6608` | civic | 672 | 454 | 218 | 672 | 353.500475 | building | S |
| 13278 | `rb:47428:-2724:-6021` | fr_shop | 125 | 63 | 62 | 62 | 58 | modules | M |
| 13309 | `rb:22371:-1092:-6098` | civic | 2406 | 1732 | 674 | 2406 | 1450.75123 | building | S |
| 13472 | `rb:33306:5581:-6307` | civic | 3056 | 2046 | 1010 | 3056 | 1309.003012 | building | S |
| 13480 | `rb:61659:4989:-6038` | civic | 1656 | 1114 | 542 | 1656 | 1521.625421 | building | B |
| 13489 | `rb:56732:6094:-6235` | civic | 2296 | 950 | 1346 | 2296 | 1830.49738 | building | B |
| 14093 | `rb:4902:5018:-5572` | civic | 1497 | 655 | 842 | 1497 | 1317.752286 | building | B |
| 14477 | `rb:65527:-5301:-5022` | civic | 1146 | 824 | 322 | 1146 | 1134.248919 | building | B |
| 14541 | `rb:62501:172:-4773` | civic | 1157 | 511 | 646 | 1157 | 640.624965 | building | B |
| 14672 | `rb:11306:5068:-4683` | civic | 769 | 347 | 422 | 769 | 366.624039 | building | B |
| 14760 | `rb:54636:9172:-4665` | civic | 680 | 558 | 122 | 680 | 270.374271 | building | S |
| 15276 | `rb:56431:-8994:-4505` | civic | 986 | 824 | 162 | 986 | 454.128995 | building | S |
| 15719 | `rb:42822:9342:-4104` | civic | 4900 | 3314 | 1586 | 4900 | 2221.62293 | building | S |
| 16408 | `rb:7141:1931:-3669` | fr_shop | 170 | 108 | 62 | 62 | 58 | modules | M |
| 18325 | `rb:44139:757:-2431` | civic | 6658 | 4496 | 2162 | 6658 | 2601.375355 | building | S |
| 18327 | `rb:54695:517:-2298` | civic | 1626 | 1036 | 590 | 1626 | 1203.374756 | building | B |
| 19147 | `rb:42434:-2476:-1600` | civic | 952 | 782 | 170 | 952 | 916.99954 | building | B |
| 19241 | `rb:7909:721:-1927` | civic | 2254 | 1612 | 642 | 2254 | 1629.249778 | building | B |
| 20110 | `rb:22089:3272:-1174` | civic | 1584 | 686 | 898 | 1584 | 1085.248891 | building | B |
| 20127 | `rb:62103:5335:-1217` | civic | 2676 | 1792 | 884 | 2676 | 642.373154 | building | S |
| 21766 | `rb:13035:3625:170` | civic | 2284 | 1570 | 714 | 2284 | 473.375916 | building | S |
| 22465 | `rb:1143:-8889:520` | civic | 2616 | 1750 | 866 | 2616 | 1687.875669 | building | S |
| 24362 | `rb:47631:-7881:2157` | civic | 1030 | 698 | 332 | 1030 | 723.749779 | building | B |
| 24647 | `rb:21136:7518:2380` | civic | 628 | 426 | 202 | 628 | 352.626998 | building | S |
| 25383 | `rb:20462:6921:3002` | civic | 459 | 385 | 74 | 459 | 314.999162 | building | S |
| 25384 | `rb:11150:6986:2781` | civic | 1812 | 802 | 1010 | 1812 | 1592.500963 | building | B |
| 26136 | `rb:13197:2887:3554` | civic | 356 | 306 | 50 | 356 | 339.499106 | building | B |
| 26604 | `rb:12685:-9669:3770` | civic | 1400 | 966 | 434 | 1400 | 710.624757 | building | S |
| 26606 | `rb:59895:-9193:3689` | civic | 1245 | 841 | 404 | 1245 | 753.499061 | building | S |
| 27499 | `rb:57024:-9130:4571` | civic | 4816 | 3230 | 1586 | 4816 | 2860.376604 | building | S |
| 30939 | `rb:36540:5263:6358` | civic | 19634 | 13242 | 6392 | 19634 | 2979.127512 | building | S |
| 31598 | `rb:11156:-4376:7457` | civic | 768 | 646 | 122 | 768 | 677.376151 | building | B |
| 31662 | `rb:10632:-2245:7506` | civic | 2184 | 1542 | 642 | 2184 | 1691.373564 | building | B |
| 31889 | `rb:46329:3685:7096` | civic | 932 | 642 | 290 | 932 | 715.752379 | building | B |
| 32892 | `rb:59890:6308:7963` | civic | 1316 | 814 | 502 | 1316 | 627.498687 | building | S |
| 32893 | `rb:7040:6323:7915` | civic | 573 | 385 | 188 | 573 | 449.747309 | building | B |
| 33260 | `rb:22449:-7062:8412` | civic | 1852 | 1274 | 578 | 1852 | 733.372507 | building | S |
| 34379 | `rb:5609:-1043:9418` | civic | 1544 | 1038 | 506 | 1544 | 1011.500389 | building | S |
| 40120 | `rb:51510:943:13042` | civic | 1148 | 954 | 194 | 1148 | 667.625945 | building | S |

STATUS: PASS — các cổng kỹ thuật XB2aFU; phạm vi placement/art còn mở được liệt kê ở trên.
