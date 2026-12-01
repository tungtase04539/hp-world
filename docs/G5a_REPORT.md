# G5aF — dữ liệu, luật chung và frame vận tải

G5aF triển khai các module sản phẩm còn thiếu của vòng 1: generator, bảng dữ liệu, năm helper thuần, frame ghép kit G14, CSS và công cụ QA. Không sửa runtime hiện hữu, ba test vòng 1 hoặc `docs/v2/G5_TRANSPORT.md`. Thêm `g5a_boundary.test.mjs` và `g5a_ports.test.mjs` để kiểm các biên tin cậy và thu hồi quyền sở hữu mà ba test cũ chưa kiểm.

## Mốc và nguồn

- Base trong hộp: `6372abe03d598b81c4f7ce72d270196289051d31` (snapshot phẳng, có sẵn tài liệu và ba test đỏ vòng 1). `/work/base` là worktree của đúng mốc này.
- Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` đầu tiên; sau đó `CLAUDE.md`, các phần liên quan của `KNOWLEDGE.md`, `APPROACH_G5.md`, `COMMON.md`, `BASE_FACTS.md`, D5 và hợp đồng G14 đính kèm.
- **Không được cung cấp** `C:/Users/Admin/hp-world-work/phaseD/jobs/G5a.md`: không có bản dưới `/work/attach` hay `phaseD/jobs` trong repo. Không nhận đã đọc nguyên bản. Bảng A1–A4 trong self-review được ánh xạ từ yêu cầu G5aF và APPROACH §7.1; tên nguyên văn của A1–A4 vẫn cần đối chiếu trên host.
- SHA256SUMS đính kèm đạt toàn bộ; log `attachment_hashes.txt`. `PROVENANCE.json` ghi nguồn noibo `762e2c8849b6c88beb38cafecf6a2dd42cfb6fb8`; đây là revision do gói đầu vào khai báo, khác với commit snapshot trong hộp. Generator ghi thêm hash bytes và Git blob thực của map đang đọc.
- G14 thật `js/ui/v2kit.js` chưa có. Dùng đúng contract `kit.render.* -> HTMLElement`, `kit.update(el,props)` trong excerpt; double chỉ nằm trong test/stage QA. G5g vẫn phải thử kit thật.

## Sản phẩm và API

### 1. Generator và bảng

`tools/v2/gen_g5_data.mjs` kiểm hash mọi input trước khi ghi; chỉ ghi `content/v2/jobs_transport.json`. Lệnh `--check` so byte và không tạo thư mục hay sửa tệp. Regenerate vào thư mục khác cho cùng byte. Layout SVG chỉ được đọc metadata/hash, không đưa artwork vào sản phẩm.

```sh
node tools/v2/gen_g5_data.mjs --input /work/attach/G5a-in --out-root /work/repo
node tools/v2/gen_g5_data.mjs --input /work/attach/G5a-in --out-root /work/repo --check
node tools/v2/gen_g5_data.mjs --input /work/attach/G5a-in --out-root /work/repo --check
```

Bảng cuối 654,467 byte; phần roads **241,563 byte**, dưới 400 KiB. SHA256 bảng `9cf7f839d1b645f6b4671464f522fc7e26de494b7b4482d0c896fc36c7d41fa6`. Có 1,427 đường, 23 stop, 120 front, 4 pickup. RDP giữ endpoint và mọi vertex chung; sai số tối đa 1 m; giữ chiều -1/0/1. SCC được tính lại sau mỗi lần loại polyline vượt thành phần, tránh chọn mạng chỉ liên thông nhờ đường đã loại.

Có 301 đường được chọn; 21 stop, 94 front và cả 4 pickup đủ điều kiện. `stop.k7.chua_hang`, `stop.k7.ho_sen` và 26 front còn lại giữ nguyên trong kho dữ liệu nhưng `selectable:false`; chi tiết ở `anchor_selection.json`. G5c/d phải dùng cờ này và tìm đường có hướng trước khi cấp nhiệm vụ. Không coi offset từ cửa ra đường là đường xe chạy. Số nhà là địa chỉ **hư cấu trong game**, duy nhất trong từng phố, không phải số khảo sát.

Dữ liệu có bốn job, rank/vehicle/stop configs, tolerances D5, gauges, controls, props, sounds, budget, bốn preset camera. Taxi dùng E thay T để không chiếm phím chat. Nhãn rank lấy tên VI/EN G0; nhãn đạo cụ và phản hồi D5 được bổ sung bản dịch, không đổi giá trị thiết kế. `existing:false` của cue không cấp phép phát âm thanh mới. G3 tiếp tục sở hữu các prop port được tham chiếu.

### 2. Helper thuần

`js/shared/v2/jobs/transport/common.js` xuất đúng năm hàm frozen:

| Export | Đầu vào | Kết quả |
|---|---|---|
| `transportRandom(seed=1)` | seed nguyên hữu hạn | PRNG frozen, cùng LCG với G0 harness |
| `telemetryMetrics(events,task,table)` | log và task lưu bởi host, bảng đã parse | `{ok:true,metrics}` hoặc `{ok:false,code,index?}` |
| `validateTransportEvents(events,task,context)` | thêm `{table,position,finishRequest?,replayTrailer?}` đáng tin | metrics sau kiểm finish/replay hoặc lỗi |
| `routeEta(distanceM,vmax,defaults)` | mét, m/s, cấu hình | giây thật; input lỗi trả 0 |
| `qualityFromScore(s)` | điểm chuẩn hóa | 0.8–1.25; input lỗi trả 0.8 |

Không load JSON, DOM, I/O, clock hay random môi trường. Kết quả lồng nhau frozen; không sửa hoặc freeze input của caller. Kiểm toàn bộ thứ tự log trước khi tính interval; giới hạn byte là UTF-8 của JSON thực. Kiểm tốc độ theo cả từng mẫu và khoảng một giây, giữ slack hiện hữu của wire. Vận tốc/heading khai báo phải phù hợp với vị trí; suy ra phanh, nghiêng, ổ gà quét theo đoạn, đi ngược chiều, quá tốc và đỗ xe. Va chạm/vi phạm khai báo chỉ là tín hiệu phạt; đèn đỏ không được tính vào phạt.

Các thao tác hand/drop/stamp/hitch/tie/meter trùng hoặc sai trình tự bị từ chối. Solver rơ-moóc được truyền vào; không có solver thì finish fail closed. Replay nhận bản sao frozen; lỗi, Promise, thiếu mẫu, pose sai hoặc góc móc cộng giả một vòng đều bị từ chối. Không sao chép solver của G5b. Đỗ rơ-moóc chỉ verified khi solver cung cấp parking pose. G2/G5g vẫn phải nối trusted finish context vào đường re-score thật; fixture không chứng nhận online.

### 3. Frame và QA

`createTransportFrame(host,ports)` ở `js/jobs4/transport/frame.js` trả API frozen `{mount,update,resize,slot,setCamera,dispose,element,layout}`. Không tạo DOM trước mount. Ghép một MiniGameFrame, QualityMeter, ShiftTimer bằng port G14; cập nhật các Element qua kit.update. Các slot D5, C1/C2 và keycaps là DOM; không thêm geometry, light, asset hay mirror pass.

Drive bounds là tọa độ thật do host cung cấp; frame không di chuyển hoặc chiếm steering/throttle. C1 56 px, C2 44 px, gap 8 px; nằm ít nhất 12 px trên vùng lái. Hỗ trợ safe area, tay trái, portrait và landscape. Nếu số đo host/control đến khác lượt, HUD ẩn tới lần resize hợp lệ thay vì che điều khiển. Phím contextual bị chặn khi chat/modal/editable mất focus, lặp hoặc có modifier; Tab trong nút HUD vẫn điều hướng focus. Camera fit dùng cả hai chiều; reduced motion cắt ngay; reverse trong 30 m tự trở về lựa chọn thủ công khi ra khỏi ngữ cảnh. Memory do port host quản lý.

Camera/control/bounds/listener đều được thu hồi khi hủy, dispose hoặc mount dở bị lỗi. Dispose là terminal/idempotent. Element của caller được tách khi còn nằm trong frame; không hủy resource hay kéo Element đã được caller chuyển sang host khác. CSS chỉ tác động `.g5t-*`, dùng token UI v3, night/reduced-motion/solid-glass.

`tools/qa/g5a_shots.mjs` dùng `/opt/box/game-shot.mjs` làm chủ **một Chromium**; nối CDP để chụp stage và lấy diag từ cùng world. Stage minh họa HUD với double G14 và bản đồ 2D từ roads thật, không phải hình chứng nhận gameplay/kit G14 thật. Độ phân giải 1280×720, 390×844, 844×390 theo yêu cầu G5aF; world chỉ 640×360. Không dùng số CPU/SwiftShader để kết luận hiệu năng.

## Kiểm chứng

Bằng chứng ngoài repo: `/work/evidence/g5a/`; các lần lỗi thử đầu được giữ nguyên, không ghi đè thành PASS.

| Cổng | Kết quả / bằng chứng |
|---|---|
| Hash input + REQUIRES | Đạt; `attachment_hashes.txt`, `requires.txt` |
| Generator check hai lần | Đạt; bytes và mtimeNs không đổi, `generator_final.json`; data tests còn kiểm stale output và regenerate độc lập |
| G5a focused | **28/28 đạt**, 0 skip/TODO, exit 0; `focused_final.txt`, `focused_final_exit.json` |
| Base red witness | Ba file vòng 1: 19 lỗi thật do thiếu module/bảng; `base_fail.txt`. Sau full suites base, chỉ chép hai file test mới: **28/28 lỗi thật** (0 pass/skip/TODO), exit 1; `base_fail_final.txt`, `focused_final_exit.json`. Giữ cả witness cũ `base_fail_all.txt` |
| Frame fake kit + flag-off | 5/5 test frame gốc và 5/5 port test mới; `focused_final.txt`; byte parity runtime, SPEED/ACCEL/VMODE/SEATS, tạo/update xe và ride lifecycle bằng base |
| Full client base | 2,878 tests: 2,728 pass, 23 fail, 119 skip, 8 TODO; `client_base.txt` |
| Full client cuối | **2,887 tests: 2,760 pass, 3 fail, 116 skip, 8 TODO**, exit 1; `client_final.txt`, `client_compare.json`. Không có lỗi mới/test biến mất; thêm 9 test; cả 19 lỗi G5a cũ chuyển sang pass. Ba lỗi kế thừa có diagnostics giống base sau chuẩn hóa đường dẫn/bỏ duration |
| Full server base/cuối | Cả hai **1,469 tests: 1,452 pass, 1 fail, 16 skip, 0 TODO**, exit 1, concurrency 1; `server_base.txt`, `server_final.txt`, `suites_final.json`. Không có lỗi mới/test biến mất/thay đổi trạng thái; lỗi `/probe` có cùng diagnostics |
| Brand CLI base/nhánh | Đạt cả hai, exit 0; `brand_base.json`, `brand_branch.json`, `brand_exit.json` |
| Waterbfs base/nhánh | Đạt cả hai, exit 0; `waterbfs_base.txt`, `waterbfs_branch.txt` |
| Herokit preflight | Cùng lỗi thiếu `audit/herokit_keep_v1.json`, exit 1; `diag_herokit_base.txt`, `diag_herokit_branch.txt` |
| Ảnh / live qua CDP | PASS 5/5 layouts, thao tác C1/C2 và throttle thật; lifecycle/reverse/input suppression đạt, 0 pageerror/console error/request failure; `shots.json`. Ba PNG đúng 1280×720, 390×844, 844×390; world 640×360 đã vào game; đã xem bằng mắt, `image_review.md` |
| Stock diag qua cùng CDP | Hai root đều exit 1 **chỉ vì thiếu `audit/herokit_keep_v1.json`**; assertion stock giữ nguyên, SHA256 `dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674`; `diag_base.txt`, `diag_branch.txt`. Live invariants 0 vấn đề; TIER 1 / SwiftShader, `diag_live.json`. Đây không phải PASS cho full stock gate |
| Provides, allowlist, clean git | PASS; `final_audit.json`: 12 REQUIRES, 7 Provides; 11 tệp mới và chỉ một sửa đổi là mục nối cuối KNOWLEDGE; không sửa runtime có sẵn, không symlink/asset/dependency trong patch; Git sạch sau commit cuối |

Các lệnh suite theo gói đầu vào:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g5a_*.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
cd server && node --test --test-reporter=tap --test-concurrency=1 test/*.test.js
node tools/qa/g5a_shots.mjs --root /work/repo --base-root /work/base --out /work/evidence/g5a
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs --json
node /work/attach/G5a-in/check_contracts.mjs requires /work/repo
node /work/attach/G5a-in/check_contracts.mjs provides /work/repo
```

Base full client có bốn lỗi ngoài G5a: thiếu chuỗi fleet trong audit i18n; census E10 báo path hộp của `gfx_street_data` và `g5a_data`; pin shader E15; kiểm allocation nametag. Final còn ba lỗi đầu, đúng cùng diagnostics. Lỗi allocation nametag không lặp lại; không quy kết G5a đã sửa vì runtime liên quan giữ nguyên. Không sửa test vòng 1 để giấu census, không sửa các tệp ngoài allowlist. Server base và final cùng lỗi `/probe answers PING, closes on anything else, enforces the per-socket limits`, cùng diagnostics. `suite_compare.json` đối chiếu toàn bộ tên test: **0 lỗi mới, 0 test biến mất, 0 diagnostics kế thừa thay đổi** ở cả hai suite; server không đổi trạng thái test nào. Các full suites vẫn exit 1, không nhận là full PASS.

Ba test chuyển skip→pass là `N1 lite male/female hold and release after clip update` và hai `H7/H6: male/female launch and all holds reach within 5 cm, then fishing resumes without stuck overlay`. Điều kiện skip nguyên bản ở `tests/j12a_hold.test.mjs:21` và `tests/j12bH_pose.test.mjs:15` kiểm `assets_lite/N1_Nam.glb`: asset được cấp trong nhánh, không có ở clean base. Không coi ba lượt này là thay đổi G5a hoặc bằng chứng parity asset giữa hai tree; không chép thêm asset vào base. Không tính skip/TODO là pass.

Witness base giữ đủ stack và exit thật. Mỗi file G5a có lỗi sản phẩm tương ứng, không phải lỗi không tìm thấy tên test:

| File test | Dòng test thất bại trên base | Nguyên nhân |
|---|---|---|
| `g5a_common` | `G5a regression: fixed swept telemetry derives braking, lean and a pothole through common.js` | `ERR_MODULE_NOT_FOUND`: `js/shared/v2/jobs/transport/common.js` |
| `g5a_data` | `G5a regression: generator --check verifies the actual generated owner G5 table without writing` | Thiếu `tools/v2/gen_g5_data.mjs`; các assertion dữ liệu sau đó cũng lỗi vì bảng chưa có |
| `g5a_frame` | `G5a regression: actual frame mounts the G14 Element kit, updates slots and disposes ownership exactly once` | `ERR_MODULE_NOT_FOUND`: `js/jobs4/transport/frame.js` |
| `g5a_boundary` (mới) | `G5a boundary: absent or malformed stored evidence fails without changing caller inputs` | `ERR_MODULE_NOT_FOUND`: common |
| `g5a_ports` (mới) | `G5a port: original D5 landscape control bounds leave eight pixels below the gauge` | `ERR_MODULE_NOT_FOUND`: frame |

Browser giữ hai lần thử lỗi tại `browser_attempt1/` và `browser_attempt2/`: lượt đầu phát hiện host chặn click throttle và nhãn C2 bị cắt; lượt hai phát hiện gauge chỉ cách steering 4 px với bounds D5. Đã sửa lease pointer-events, glyph C2 và chiều cao gauge, thêm regression port; lượt cuối đạt cả năm bố cục. PNG HUD minh họa frame với kit double, không phải bốn plugin game đã tích hợp. Stock diag dùng launcher CDP thay riêng `openGame`, dựa readiness/error thật từ helper; không thay assertion hoặc giả trạng thái sẵn sàng. Cả hai root kiểm cùng world của nhánh vì runtime base/nhánh byte-identical; không có lượt boot base riêng.

## Defaults, nguồn và câu hỏi owner

Toàn bộ **56 hàng inventory** có path/value/source/status ở `provenance.defaults` và `defaults.json` trong evidence. Không coi các proposal này là quyết định owner mới.

- Giữ nguyên từng giá trị `defaults.json` đính kèm: rain brake 0.85; hot 180/360 s; cửa sổ giao -30/+60 s; cửa 6 m; hiệu quả 1.15; taxi 40 km/h; tank 120/120/300/300 km; weak accel 0.7; wear 0.5/km +2/bump trên 4 m/s; repair 600/point; push 1.2 m/s; job-provided charge=false; taxi lease 60 min; xe ôm rental 0; fare 5000+7000/km, làm tròn 1000. Route factor 1.3, ETA speed 0.7, minimum-duration speed 1.05; weights như contract.
- Cap mới 11.1/13.89/13.89 m/s = min D7 và wire class; loaded multiplier 0.8/0.85/0.8 từ D7. Không sửa SPEED hay validator.
- Biên log: 1000/3 ms; tel reaction ≥250 ms, tolerance 1 ms; beat reaction ≥120 ms; 2,000 events; 256 bytes/event; request 256 KiB; finish 30 m. Đây là contract, không phải tuning mới.
- Tolerance đo đề xuất G5a cần calibration với capture thật: sai số speed 4 m/s; heading 50°; stationary 0.05 m/3°; gắn road gần nhất 20 m; tốc độ đỗ 0.2 m/s; gravity 9.81 m/s²; replay 0.5 m/3°/3°. Truy cập anchor tối đa 40 m là đề xuất; RDP 1 m và roads 400 KiB từ APPROACH.
- Frame: preset/camera margin 1.08, blend 350 ms (door 300), fade occluder 0.25, reverse radius 30 m, keycaps hết sau 3 ca, inset 12/24 px, gap 8/12 px, C1/C2 56/44 px theo D5/APPROACH. `frame.layout` ghi rõ kích thước đề xuất để chữ không chồng; JSON là inventory đầy đủ cho các số này.
- D5 tolerance không sửa: phanh >4.5 m/s², nghiêng >28°, ổ gà >15 km/h; đỗ .25 m/3° và .6 m/8°; slip 5 trường, 0–2 lỗi; booking ±60 s. Các số thiết kế này ở `transportDetails.*.tolerances`.
- G9 vẫn là chủ fuel/condition/repair/tow. Snapshot hiện tại `js/shared/v2/fleet.js` trả `not_available` 501 cho `fuel`, `repair`, `report_use`; chưa có chính sách running costs thực để đối chiếu/re-export. G5a chỉ lưu proposal; G5e/G9 giải quyết trước khi bật chi phí thật. G11 sở hữu bonus khách thật trên cap, G2 sở hữu tiền/XP.

### Inventory đầy đủ (56 dòng)

Bảng dưới chép đúng inventory của JSON đã sinh; cột status phân biệt contract, nguồn D5/D7 và proposal cần owner calibration. Giá trị object ghi đầy đủ để giữ mọi số mặc định trong báo cáo.

| Path trong bảng | Giá trị | Nguồn / status |
|---|---|---|
| `rainBrakeMultiplier` | `0.85` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `hotSeconds` | `[180,360]` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `deliveryWindowSeconds` | `[-30,60]` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `doorRadiusM` | `6` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `routeEfficiencyFullRatio` | `1.15` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `taxiOverspeedKmh` | `40` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `tankRangeKm` | `{"motorbike":120,"ba_gac":120,"car":300,"small_truck":300}` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `weakAccelMultiplier` | `0.7` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `wearPerKm` | `0.5` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `wearPerBump` | `2` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `bumpThresholdMs` | `4` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `repairPerPoint` | `600` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `pushSpeedMs` | `1.2` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `jobProvidedFuelWearCharged` | `false` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `taxiLeaseMinutes` | `60` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `xeOmRentalPrice` | `0` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `rideFareBase` | `5000` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `rideFarePerKm` | `7000` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `rideFareRoundTo` | `1000` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `qualityWeights` | `{"xe_om":[0.5,0.3,0.2],"giao_hang":[0.5,0.3,0.2],"taxi":[0.5,0.3,0.2],"xe_tai":[0.3,0.5,0.2]}` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `routeDistanceFactor` | `1.3` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `etaSpeedFactor` | `0.7` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `minimumDurationSpeedFactor` | `1.05` | defaults.json / APPROACH_G5 §5 — default; G9 policy wins running costs |
| `vehicles` | `{"ba_gac":{"maxSpeedMs":11.1,"accel":1.4,"brake":3,"turnRadiusM":3.4,"loadedSpeedMul":0.8,"lean":0,"note":"no lean (three wheels); body roll ≤ 3° visual only","wireKind":"motorbike","vmax":11.1},"small_truck":{"maxSpeedMs":16.7,"accel":1.6,"brake":4,"turnRadiusM":5.6,"loadedSpeedMul":0.85,"wireKind":"car","vmax":13.89},"container_tractor":{"maxSpeedMs":15.3,"accel":0.9,"brake":3.2,"turnRadiusM":7.2,"loadedSpeedMul":0.8,"wireKind":"car","vmax":13.89}}` | D7 vehicles.json handling; shared/constants.js SPEED; APPROACH_G5 §5.8 — default; G9 policy wins running costs |
| `telemetry.minIntervalMs` | `333.3333333333333` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.minReactionMs` | `250` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.reactionToleranceMs` | `1` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.minBeatReactionMs` | `120` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.maxEvents` | `2000` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.maxEventBytes` | `256` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.maxRequestBytes` | `262144` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.finishRadiusM` | `30` | COMMON.md / G5_TRANSPORT event contract — contract |
| `telemetry.speedToleranceMps` | `4` | G5a measurement proposal — default; owner review |
| `telemetry.headingToleranceDeg` | `50` | G5a measurement proposal — default; owner review |
| `telemetry.stationaryDistanceM` | `0.05` | G5a measurement proposal — default; owner review |
| `telemetry.stationaryHeadingToleranceDeg` | `3` | G5a measurement proposal — default; owner review |
| `telemetry.wrongWayRoadRadiusM` | `20` | G5a measurement proposal — default; owner review |
| `telemetry.parkSpeedMps` | `0.2` | G5a measurement proposal — default; owner review |
| `telemetry.gravityMps2` | `9.81` | G5a measurement proposal — default; owner review |
| `telemetry.replayPositionToleranceM` | `0.5` | G5a measurement proposal — default; owner review |
| `telemetry.replayHeadingToleranceDeg` | `3` | G5a measurement proposal — default; owner review |
| `telemetry.replayArticulationToleranceDeg` | `3` | G5a measurement proposal — default; owner review |
| `data` | `{"simplifyM":1,"roadsMaxBytes":409600,"maxAccessM":40}` | APPROACH_G5 §3.3; G5a access-radius proposal — default; G9 policy wins running costs |
| `frame.cameras` | `{"cam.chase_vehicle":{"type":"chase","target":"vehicle","reuse":"existing vehicle chase cam (js/vehicles.js)","note":"Transport jobs keep the player's normal driving camera. Only the deltas listed per job apply."},"cam.reverse_high":{"type":"chase-rear","target":"trailer.rear","backM":9,"upM":12,"pitchDeg":-50,"fovV":50,"note":"Replaces mirror views. No render-to-texture mirrors (cost on T1)."},"cam.door":{"type":"focus","target":"task.door","distM":1.8,"heightM":1.6,"pitchDeg":-10,"fovV":50,"blendMs":300},"cam.cockpit":{"type":"attached","parent":"vehicle.driverEye","pitchDeg":-6,"fovV":62,"note":"Taxi Thợ+ option: dashboard and meter prop visible."}}` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.blendMs` | `350` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.fitMargin` | `1.08` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.occluderOpacity` | `0.25` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.reverseRadiusM` | `30` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.keycapShifts` | `3` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.minInsetPx` | `12` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.pcInsetPx` | `24` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.gapPx` | `8` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.driveGapPx` | `12` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.primaryPx` | `56` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.secondaryPx` | `44` | D5 §1.1–1.4 / APPROACH_G5 §5.7 — design |
| `frame.layout` | `{"pcJobW":280,"phoneJobW":240,"pcTimerW":132,"phoneTimerW":112,"pcRowH":40,"phoneRowH":36,"stepW":200,"leaveW":104,"qualityW":132,"pcQualityH":176,"phoneQualityH":44,"pcGaugeW":176,"pcGaugeH":180,"landGaugeW":170,"landGaugeH":66,"portGaugeH":72,"hintW":300,"hintH":40,"keycapsW":440,"keycapsH":28,"pcHintBottom":92,"pcKeysBottom":44,"landHintBottom":78}` | G5a responsive label-space proposal; D5 §1.2/1.4 — default; owner review |

## Bàn giao tích hợp

G5c/d có thể import helper/frame và dùng bảng ngay; đọc shape task/log và trusted-finish binding trong `docs/v2/G5_TRANSPORT.md`. Host phải load bảng một lần, inject kit/settings/camera/controls/clock quan sát; đưa actual safe-area/drive bounds vào resize. Chọn route có hướng và chỉ chọn anchor/road selectable. G5b cung cấp replay solver, G5g kiểm kit G14 và đường G2 finish thật. I1 sở hữu boot, runner, fetch/asset manifest và keyboard/control arbitration. Không có import G5 mới vào boot mặc định.

Commits sản phẩm: `f14f1f8` (item 1), `d1c5541` (item 2), `240060b` (rà soát song ngữ/replay), `df67087` (item 3: frame, CSS, QA, port tests). `b8db733` lưu checkpoint báo cáo/client/QA và knowledge khi server còn chạy; commit chốt báo cáo này bổ sung full comparison và inventory đủ 56 dòng. `final_audit.json` ghi SHA cuối, danh sách commit, manifest chứng minh các byte sản phẩm đã kiểm ở `df67087` giữ nguyên, Git sạch và dung lượng evidence dưới 40 MiB. Không push.

STATUS: PARTIAL: toàn bộ sản phẩm G5aF đã giao và commit, G5a 28/28 cùng browser đạt, không có hồi quy trong full suites; còn 3 lỗi client và 1 lỗi server kế thừa, stock diag thiếu hero keep, nguyên bản G5a.md chưa được cung cấp. Đây là các giới hạn kiểm chứng còn lại, không phải mã sản phẩm chờ merge.
