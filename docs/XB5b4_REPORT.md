# XB5b4 — Pass 6 parked bike rows và kit adapter

Đã triển khai producer/adapter độc lập, chưa hook game. Gate cuối của box là **PARTIAL**: diag exit 1 vì dispatch base thiếu `audit/herokit_keep_v1.json`; brands không phân tích được đoạn KNOWLEDGE kế thừa; selector có hai lỗi cũng tái hiện trên base. Phần producer/adapter đạt test riêng và probe Chromium. Không sửa upstream ngoài allowlist. Coverage X8 trên C2/C3 và tổng world budget chưa thuộc chứng nhận của phần độc lập này.

## Base, input và phạm vi

- Archive root/base: `b768f5e3598aa3bca196d14f4c95bc388e58a43c`; không có branch/lịch sử noibo trong box.
- FACTS pin noibo `e0509617455658afc03999eab206c68284b02186`. So sánh dispatch trong `source-pins.json`; hai chênh lệch có sẵn là `KNOWLEDGE.md` và `tools/gfx/street_rules.mjs` sau dependency XB5b1. Tất cả source còn lại khớp FACTS, gồm models/vehicles/brand scanner/diag và ba XD3 JSON.
- SHA256SUMS: COMMON `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0`; CONTRACTS `5cf08715a2d8f75574a242272c0e3c33ce313e525eea27b2d590a150b68a3ac5`; FACTS `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede`; XD3_SPEC `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e`; check `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e`.
- `sha256sum -c SHA256SUMS`, check inputs 5/5 và REQUIRES 12/12 đã đạt **trước khi sửa**. Không dựng speculative upstream APIs.
- Tệp đổi: `js/gfx/street/parked.js`, `js/gfx/street/parked_render.js`, `tests/gfx_xb5b4_contract.test.mjs`, hai fixture tự tạo `tests/fixtures/gfx_xb5b4/{scene,browser}.mjs`, báo cáo này, `docs/gfx/XB5b4_API.md`, một section append ở EOF `KNOWLEDGE.md`.
- Không thay pass 1/2, cờ, hooks, kits/models/vehicles, generated data, source pins, test cũ hoặc assets. Không dependency install, subagent, push hay deploy.

## 1. Producer

`parkedPass={id:6,name:'bikes',run(state)}` dùng bays/choices canonical và private occupancy. Cầu nối `prepareParkedInput` đưa density đo vào side/bay snapshot: explicit zero thắng legacy vb/query; dữ liệu không biết dùng nguồn XD3 và được đếm. `.5` là calibration reference, `rho/.5*.5=rho`, không giảm mật độ thêm lần nữa. Có peak 1,3/m, use/family/overlay/hour, night `.15`, ngoại lệ drink_night/always và residential inverted curve 07–21 h.

Pitch triangular, góc/jitter/facing/gaps đọc từ `STREET_KIT.bike_row`. Khoảng hở được tính bằng footprint xoay; source void/obstacle có thể ngắt hàng sớm. Giữ cửa 1,2 m, lối đi, pano/body/carriageway, disc cột/cây và blocker của pass trước. Không bước qua known-zero neighbour hoặc boundary ô sở hữu.

Biệt thự chỉ đặt xe trong toàn bộ footprint của bay cổng có anchor; không có cổng thì reject `villa-gate-only`. Civic/warehouse/pagoda giữ mật độ nguồn và cửa cổng thông thoáng. Theo JSON, giới hạn cổng civic áp dụng cho biển/quán, giới hạn trục pagoda áp dụng cho dây; pass 6 không dựng các nhóm đó hoặc bịa trục mới.

`state.bikes` chứa xe được reserve; `state.bikeRows` không rỗng, có member IDs/footprints/bounds. Summary `count:0` đi cùng group, từng thành viên chịu cap đúng một lần; không thêm unknown bike item vào 67-item kit. Shared trim giữ nested ID subsets và transforms; stable seq chỉ ở finish.

Main/repeat/shuffle/worker 1/2/4 cho cùng **toàn bộ canonical plan** hash `c41ff9cc1a01c83bdd702da11bbb7e8a836ebde6e753cbcb682d51535f59ed85`, 467 xe / 46 hàng trong fixture 4 ô. Test đảo danh sách bay thực theo thứ tự ô, không chỉ đảo filter. Worker nhận cùng canonical input; không đọc placements của worker trước. `measurements.json` ghi các hash và counts.

Self-review tìm thêm edge case hai bay ở hai ô cùng một evidence slot: bản cũ main đếm 100, tổng shard đếm 101. `shared-slot-red.tap` exit 1 trên hash 2 worker; bản sửa cho bay đầu canonical sở hữu counter trước khi lọc shard. `shared-slot-green.tap` exit 0, kiểm main/repeat/shuffle và worker 1/2/4 trên cả fixture thường lẫn fixture shared-slot. Geometry/placement không thay vì sửa này.

Fixture shared-slot cuối: 208 xe/39 hàng, 100 evidence slots, hash mọi lượt `6bb4a40b87154965b1c1035789ee59d7a0396d01f1dff3e6e62f8745a34f86f8`.

Geometry fixture có 140 xe / 16 hàng sau blocker; khoảng hở min tới cột 0,562970 m, tới cây 0,829585 m, giữa hàng 0,936666 m. Các ứng viên bị loại được ghi riêng: spacing, tree/pole, door, prior occupancy. Nested scale/pitch/roll/yaw có sai số vertex lớn nhất 0,000002634 m so với ma trận độc lập; shared clearance reject body đã biến đổi vượt carriage boundary.

Cap fixture group 7 thành viên: T3 3997 mid / 1500 near; T2 2996/1000; T2M 1197/300; T1 595/150; T0 294/0. Số thiếu dưới cap là phần lẻ của group nguyên tử, không có row summary tính như xe thứ hai. Giờ 0/7/12/20/23 và night/always/residential có bảng hệ số và số xe trong `measurements.json`.

Đọc thật ROADS_DT/RB/view evidence trên road index 0–7 lúc 12 h, không tạo facade giả: 8 input complete, 465 bays; 4 xe / 4 hàng trên road 2 và 5, còn lại bị density/clearance hoặc không có bay. Phần lớn rejection là `row-depth`: ví dụ vỉa S rộng 3,5 m, lane 1,2 m và nửa shop bay còn trống không đủ cho depth 1,9 m. Đây là **giới hạn coverage thực**, không phải world/X8 PASS. XB5b8 cần đối chiếu canonical cross-section/door-half policy trước activation; task này không sửa layout/clearance/geometry upstream. Xem `real-roads-final.json` và script tái lập `real_roads.mjs`.

## 2. Adapter

`buildParkedRows` thực thi COMMON visual ABI, với `ready`, batch meshes, update, frameStats, dispose. Nó nhận renderer inject/rendererReady; khi thiếu renderer cho card profile, ready pending và submitted/calls/visible IDs đều 0. Lỗi bất đồng bộ hoặc dispose trước ready không publish muộn. Có unregister warm và context loss/rebake.

52/30/8/7/3 là mix scooter/underbone/manual_sport/ebike/bicycle, tất cả có đường geometry thực. Stock near riderless, stock far `{rider:false}`; underbone far thay shell; manual tự dựng có tank/engine/exhaust; e-bike có pedal frame/battery/hub; bicycle clone geometry hiện có cộng pedals. Không G5 truck, rider hoặc simulation. Mẫu 1833 xe: 959/535/148/126/65. Sơn chỉ `BIKE_PAINT`; tất cả word có `OPT.PARKED` và shader lamp gate=0.

Helmet trên yên, raincoat khi wet, cover đêm là mảnh tự dựng theo seed. Mirror helmet có trong stock near/manual/e-bike; stock far và bicycle thiếu silhouette phụ kiện này, không tuyên bố đủ mọi extra ở mọi LOD. Mọi geometry, kể cả mirror/lean/extras, nằm trong planning envelope; kit mirror width được thu nhỏ khi vượt `.6 m`.

Near 40/40/25/20/0 m, source far threshold 120 m cho T3/T2/T2M; T1 cull 80 m và không card; T0 chỉ mid tới 50 m. Row chỉ chuyển card khi toàn bộ thành viên cùng band far; rows vắt biên dùng kit của từng member. Mỗi ô ≤1 merged near+mid batch +1 card batch, không draw/material mỗi xe. Cap near là eligibility band của cùng identity.

Fixture 5 loại: near **5004 submitted triangles** (active thấp hơn vì gate tắt), mid **1510**, far **10**; mỗi trường hợp 1 main call. Test mixed near/mid/far trong một ô = 2 calls, không duplicate IDs. Shadow mặc định 0; tùy chọn shadow được đếm vào full pipeline. Toàn bộ index của gated/collapsed geometry đều được nộp và tính.

Atlas 2048² color 16 MiB + depth dự toán 16 MiB, 4 hướng/tile 128×32, capacity 256 hàng; T2M 1024² capacity 64. Capacity/resource/budget overflow là lỗi và dispose, không cắt nội dung bắt buộc. Một texture/target do adapter sở hữu; không file dưới assets. `kitMaterial` dùng cache chung; không acquire XB3 texture library vì vertex kit không có ABI pool texture đó.

`PARKED_LIMITS` suy từ source budget/share/session: calls session 2 = 29/24/14/11/6, triangles = 420k/280k/126k/70k/null; không bịa T0 triangle share. Test ngưỡng street total 57 calls / 900000 tris và world 6000000 tris đạt đúng biên, +1 fail/dispose. Đếm total với số inject hợp lệ; thiếu số sibling/world chỉ là reservation check, các cờ verified=false. **Toàn world và combined passes chưa được đo trong task này.**

## 3. Red/green và gates

Red commit `a20b707`: viết test trước implementation, copy đúng test vào pristine `git archive BASE` tại `/work/base-red`. `red.tap` exit 1: 3 assertion thất bại vì thiếu parkedPass/factory; không phải module loader/environment failure. Setup attempt thiếu thư mục archive được giữ ở `red-setup-error.log` và **không** dùng làm red proof. Bản test cuối cũng đỏ 15/15 cùng lý do (`red-final.log`, TAP; hash bản copy ở `red-copied.json`); chỉ copy named test và fixture scene nhỏ tự tạo. `red-final.tap` là snapshot 14 test trước đó, đã được bản 15 test thay thế.

Green candidate có 15 test, không skip/TODO, gồm imported callable/behavior, full hashes/workers (cả shared-slot), evidence 0/known, canonical reservations, giờ và ngoại lệ, family gate, caps/groups, transformed clearance, source paths/types/paint/lamp, LOD exclusivity, atlas/lifecycle/failures/budget. Bản cuối lưu `final-green-tap.log` (TAP) và `final-green-exact.log`; exact commands/exits ở `final-gates.json`. Riêng family test được thêm trước bản sửa: `family-red.tap` exit 1 vì xe lọt vào bay ngoài cổng, `family-green.tap` exit 0 sau sửa.

Selector preflight `full=false`, 55/1192 tệp; chỉ chạy tập đã chọn, không whole suite. Dòng exact cuối (`final-selector.log`, exit 1):

```text
TEST_SELECT pass=406 fail=2 files=55 ms=408984 skip=17
```

Hai lỗi là inherited dưới đây; 17 skip nằm trong test cũ vì input/môi trường riêng, named test XB5b4 không skip. Các log `post-review-*` là lượt kiểm trước sửa counter shared-slot; gate cuối được chạy lại sau sửa và lưu trong `final-*`.

| Lệnh/gate | Kết quả đã biết |
|---|---|
| `timeout 30s node /work/attach/XB5b4-in/check.mjs inputs` | 5/5, exit 0 |
| `timeout 30s node /work/attach/XB5b4-in/check.mjs requires` | 12/12, exit 0 trước sửa |
| New contract test, timeout 900 s, loader + serial | 15/15, exit 0; `final-green-exact.log`, `final-green-tap.log` |
| `check.mjs provides` | 2/2 và imported behavioral proof |
| `check.mjs scope --base BASE`, `git diff --check` | Exit 0; đúng allowlist, KNOWLEDGE append-only |
| `check.mjs brands --base BASE` | **Exit 1**, lỗi lexer KNOWLEDGE giống base; supplemental scan 0 hit |
| `timeout 1200s node /work/attach/primer/test_select.mjs --base BASE --run` | **Exit 1**, 406 pass/2 inherited fail/17 inherited skip, 55 files |
| `CHROME_PATH=/usr/bin/chromium timeout 600s node tools/diag.mjs --software --quality lite --port 18279` | **exit 1**, inherited audit thiếu |

Hai lỗi selector kế thừa, đối chứng bằng `inherited-base.tap` (exit 1, 3 pass/2 fail, không skip; exact command ở `inherited-command.json`) trên cây archive BASE với `GIT_WORK_TREE=/work/base-red`, `GIT_DIR=/work/repo/.git` và index riêng lấy bằng `git read-tree BASE`:

- `E10 every pinned Git, host or box input declares its environment contract`: cùng 11 tệp test cũ thiếu environment gate; không có tệp XB5b4 trong danh sách.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cùng cạnh import kế thừa `js/gfx/street/input.js -> js/gfx/kits/plan.js` từ dependency XB5b1.

`check.mjs brands` gọi nguyên `scanBrandText` và SVG/network/emoji guard, nhưng dừng ở `KNOWLEDGE.md: Unterminated string at 2397377`. Quét nguyên văn BASE cũng lỗi đúng offset đó. `review_brands.mjs` dùng chính scanner/allowlist không sửa đổi, so đối chứng và quét từng tệp: hai module mới, fixtures, test, hai docs và phần EOF thêm mới đều 0 hit; hai module không có SVG/network/emoji forbidden construct. `brand-review.json` ghi lỗi gốc và kết quả riêng; supplemental exit 0 **không thay thế** brands gate exit 1. Host/scanner owner xử lý Markdown lexer kế thừa; không nối ký tự để che lỗi hoặc sửa phần KNOWLEDGE cũ.

## Browser và gate bị chặn

Chỉ một Chromium process/session, unmodified diag; static server owned/bounded đóng trong finally. `PW_PATH=/work/evidence/xb5b4/diag_pw.mjs` bọc launch với no-sandbox/900×450/serviceWorkers block; sau khi diag kiểm game, wrapper tái dùng cùng browser để mở probe adapter. Không lọc lỗi hoặc đổi kết quả diag. `run_diag.py`, `diag-command.json`, `diag.log`, `server.log` giữ toàn bộ đường chạy. `tools/diag.mjs` và `launch.mjs` không sửa.

Game có đủ vehicles/walkers, các traffic invariants báo 0, không lỗi JS. Renderer thực: tier **1**, ANGLE Vulkan SwiftShader. Giá trị ms trong raw diag không được dùng làm chứng nhận performance/GPU.

Probe đọc pixel atlas thật: **1740 pixel alpha / 1452 pixel có màu** ở ảnh đọc 512²; draw/triangles từ renderer khớp frameStats 5004/1510/10, warm registrations 2, programs thực 3 và **0 chương trình mới** sau warm. `browser-probe.json`, `browser-far.json`, `adapter-near.png`, `adapter-far.png`; ảnh đã được xem. Đây là ảnh adapter, không phải C2/C3 game acceptance. Browser kiểm phần rendering của implementation; các guard readiness/cost/zero inactive stats bổ sung sau đó được kiểm bằng Node, không mở browser lần hai.

Browser dispose: 32/32 owned geometries, 1/1 target, 1/1 material được trả; owned buffers/textures/canvases/registrations/listeners về 0. Renderer còn 1 internal/shared texture và 2 shared programs, không dispose thư viện chung. Node còn chứng minh dispose trước async ready, bake throw, atlas overflow và context lost/restored; ledger ghi đầy đủ trong `measurements.json`.

Diag exit 1 vì `git show HEAD:audit/herokit_keep_v1.json` không tồn tại. `git cat-file -e BASE:audit/herokit_keep_v1.json` cũng exit 128 (`diag-base-audit.log`), xác nhận inherited missing input. Đường audit/generator nằm ngoài allowlist; host phải cung cấp artifact/provenance đúng, rồi chạy lại diag. Không tự chạy generator hoặc tạo audit giả.

## Handoff

XB5b8: dùng bridge density, canonical tree/pole/umbrella facts, shared full-T3 ordering sau XB5b9; kiểm actual all-cell budgets/calls/shadows và coverage bị row-depth, không coi caps là số bắt buộc phải đặt bằng mọi giá. XB5b6: tổng hợp chi phí adapter, không đưa xe vào legacy 67-item cull model. Final XB5b: C2/C3 source-hour X8 và golden matrix; các báo cáo cũ không đóng gate.

DeferredToGateB: real GPU timing/VRAM/color/night, inherited wire alias + flag-off T3/T1, combined gfx2, 8 scenes 4060/890M phone, phone bench với OLED Care off theo COMMON, owner review. Chưa chạy/passed trong box. Self-review cuối: `/work/evidence/xb5b4/self_review.md`.

Sau commit, `timeout 1200s node /work/attach/primer/accept_check.mjs --tag XB5b4 --tests-timeout-sec 1200 --out /work/evidence/xb5b4/accept-check.json` exit 0: `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`. Với PARTIAL, checker không chạy lại tests/Provides; các kết quả độc lập ở trên vẫn là nguồn gate, không biến lỗi kế thừa thành PASS. Code cuối ở commit `d65d90e`; report/API được commit riêng, cây được kiểm sạch trước bàn giao.

STATUS: PARTIAL: diag thiếu audit từ base; brands lỗi lexer KNOWLEDGE kế thừa; selector có hai lỗi kế thừa. Coverage/tổng world và C2/C3 cần composition owner.
